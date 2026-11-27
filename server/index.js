import express from 'express'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createDb } from './db.js'
import { createAuth, hashPassword, verifyPassword } from './auth.js'
import { createStarterState } from './seed.js'
import { sanitizeState } from './validate.js'
import {
  buildContext,
  buildInsights,
  buildSuggestions,
  generateReply,
  getAssistantConfig,
  isAiEnabled,
} from './assistant.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

// Carrega o .env local, quando existir (Node 20.12+). Variáveis já definidas
// no ambiente têm prioridade.
try {
  const envFile = path.join(rootDir, '.env')
  if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envFile)
  }
} catch {
  // .env opcional: segue com as variáveis do ambiente.
}

const distDir = path.join(rootDir, 'dist')
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(rootDir, 'data')

const PORT = Number(process.env.PORT) || 3001
const HOST = process.env.HOST || '0.0.0.0'
// Com o build presente, o servidor já está em modo produção (o Vite não aceita
// NODE_ENV=production dentro do .env, então não exigimos essa variável).
const IS_PROD =
  process.env.NODE_ENV === 'production' || fs.existsSync(path.join(distDir, 'index.html'))
const COOKIE_NAME = 'fluxo_session'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const db = createDb(path.join(dataDir, 'fluxo.db'))
const auth = createAuth(db)

// Hash descartável para igualar o tempo de resposta quando o e-mail não existe.
const DUMMY_HASH = await hashPassword('fluxo-dummy-password')

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email }
}

function readCookie(req, name) {
  const header = req.headers.cookie
  if (!header) return null
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim())
      } catch {
        return null
      }
    }
  }
  return null
}

function isSecureRequest(req) {
  return req.secure || req.headers['x-forwarded-proto'] === 'https'
}

function sessionCookie(req, token, maxAgeSeconds) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ]
  if (isSecureRequest(req)) parts.push('Secure')
  return parts.join('; ')
}

function clearCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
}

// ---- Limite simples de tentativas de login/cadastro por IP ----
const attempts = new Map()
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000
const ATTEMPT_LIMIT = 30

function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'desconhecido'
  const now = Date.now()
  let bucket = attempts.get(ip)
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + ATTEMPT_WINDOW_MS }
    attempts.set(ip, bucket)
  }
  bucket.count += 1
  if (bucket.count > ATTEMPT_LIMIT) {
    res
      .status(429)
      .json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' })
    return
  }
  next()
}

// ---- Limite de mensagens do assistente por usuário ----
const assistantBuckets = new Map()
const ASSISTANT_WINDOW_MS = 60 * 60 * 1000
const ASSISTANT_LIMIT = 60

function assistantRateLimit(req, res, next) {
  const key = req.user.id
  const now = Date.now()
  let bucket = assistantBuckets.get(key)
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + ASSISTANT_WINDOW_MS }
    assistantBuckets.set(key, bucket)
  }
  bucket.count += 1
  if (bucket.count > ASSISTANT_LIMIT) {
    res.status(429).json({
      error: 'Você atingiu o limite de mensagens por hora. Tente novamente mais tarde.',
      code: 'assistant_limit',
    })
    return
  }
  next()
}

const cleanupTimer = setInterval(() => {
  const now = Date.now()
  for (const [ip, bucket] of attempts) {
    if (bucket.resetAt < now) attempts.delete(ip)
  }
  for (const [id, bucket] of assistantBuckets) {
    if (bucket.resetAt < now) assistantBuckets.delete(id)
  }
  auth.pruneExpiredSessions()
}, 60 * 1000)
cleanupTimer.unref()

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  next()
})

app.use(express.json({ limit: '8mb' }))

app.use((req, res, next) => {
  req.user = null
  req.sessionToken = null
  const token = readCookie(req, COOKIE_NAME)
  if (token) {
    const user = auth.getUserByToken(token)
    if (user) {
      req.user = user
      req.sessionToken = token
    }
  }
  next()
})

function requireAuth(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: 'Sessão expirada. Entre novamente.', code: 'unauthorized' })
    return
  }
  next()
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, uptime: Math.round(process.uptime()) })
})

// ---------------------------------- Auth ----------------------------------

app.post('/api/auth/register', authRateLimit, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  if (name.length < 1 || name.length > 60) {
    res.status(400).json({ error: 'Informe seu nome.', code: 'name' })
    return
  }
  if (!EMAIL_RE.test(email) || email.length > 254) {
    res.status(400).json({ error: 'Informe um e-mail válido.', code: 'email' })
    return
  }
  if (password.length < 8 || password.length > 200) {
    res.status(400).json({ error: 'A senha precisa ter ao menos 8 caracteres.', code: 'password' })
    return
  }
  if (auth.findUserByEmail(email)) {
    res.status(409).json({ error: 'Já existe uma conta com este e-mail.', code: 'email_taken' })
    return
  }

  let user
  try {
    user = await auth.createUser({ name, email, password })
  } catch (error) {
    if (String(error?.code).startsWith('SQLITE_CONSTRAINT')) {
      res.status(409).json({ error: 'Já existe uma conta com este e-mail.', code: 'email_taken' })
      return
    }
    throw error
  }

  auth.saveState(user.id, createStarterState(name))
  const { token, maxAgeSeconds } = auth.createSession(user.id)
  res.setHeader('Set-Cookie', sessionCookie(req, token, maxAgeSeconds))
  res.status(201).json({ user: publicUser(user) })
})

app.post('/api/auth/login', authRateLimit, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  const user = auth.findUserByEmail(email)
  const valid = user
    ? await verifyPassword(password, user.password_hash)
    : await verifyPassword(password, DUMMY_HASH)

  if (!user || !valid) {
    res.status(401).json({ error: 'E-mail ou senha inválidos.', code: 'invalid_credentials' })
    return
  }

  const { token, maxAgeSeconds } = auth.createSession(user.id)
  res.setHeader('Set-Cookie', sessionCookie(req, token, maxAgeSeconds))
  res.json({ user: publicUser(user) })
})

app.post('/api/auth/logout', (req, res) => {
  if (req.sessionToken) auth.deleteSession(req.sessionToken)
  res.setHeader('Set-Cookie', clearCookie())
  res.json({ ok: true })
})

app.get('/api/auth/me', (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Não autenticado.', code: 'unauthorized' })
    return
  }
  res.json({ user: publicUser(req.user) })
})

// ---------------------------------- Dados ---------------------------------

app.get('/api/state', requireAuth, (req, res) => {
  const row = auth.getState(req.user.id)
  if (!row) {
    const state = createStarterState(req.user.name)
    const updatedAt = auth.saveState(req.user.id, state)
    res.json({ state, updatedAt })
    return
  }
  try {
    res.json({ state: JSON.parse(row.data), updatedAt: row.updated_at })
  } catch {
    res.json({ state: createStarterState(req.user.name), updatedAt: row.updated_at })
  }
})

app.put('/api/state', requireAuth, (req, res) => {
  const clean = sanitizeState(req.body?.state)
  if (!clean) {
    res.status(400).json({ error: 'Os dados enviados são inválidos.', code: 'invalid_state' })
    return
  }
  const updatedAt = auth.saveState(req.user.id, clean)
  res.json({ updatedAt })
})

// ------------------------------- Assistente -------------------------------

function readUserState(user) {
  const row = auth.getState(user.id)
  if (!row) return createStarterState(user.name)
  try {
    return sanitizeState(JSON.parse(row.data)) ?? createStarterState(user.name)
  } catch {
    return createStarterState(user.name)
  }
}

app.get('/api/assistant/overview', requireAuth, (req, res) => {
  const state = readUserState(req.user)
  const context = buildContext(state)
  res.json({
    enabled: isAiEnabled(),
    model: isAiEnabled() ? getAssistantConfig().model : null,
    insights: buildInsights(context),
    suggestions: buildSuggestions(context),
    generatedAt: new Date().toISOString(),
  })
})

app.post('/api/assistant/chat', requireAuth, assistantRateLimit, async (req, res) => {
  const raw = Array.isArray(req.body?.messages) ? req.body.messages : null
  if (!raw) {
    res.status(400).json({ error: 'Envie a conversa no campo "messages".', code: 'invalid_messages' })
    return
  }

  const messages = raw
    .filter(
      (message) =>
        message &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string',
    )
    .map((message) => ({ role: message.role, content: message.content.trim().slice(0, 4000) }))
    .filter((message) => message.content.length > 0)
    .slice(-12)

  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    res.status(400).json({ error: 'A última mensagem precisa ser sua.', code: 'invalid_messages' })
    return
  }

  const state = readUserState(req.user)
  const context = buildContext(state)
  const result = await generateReply({ messages, context })

  res.json({
    ...result,
    insights: buildInsights(context),
    suggestions: buildSuggestions(context),
  })
})

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' })
})

// ------------------------------ Front-end ------------------------------

const hasBuild = fs.existsSync(path.join(distDir, 'index.html'))

if (hasBuild) {
  app.use(
    express.static(distDir, {
      index: false,
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache')
      },
    }),
  )

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(path.join(distDir, 'index.html'))
  })
} else {
  app.get('/', (req, res) => {
    res
      .type('text/plain')
      .send(
        'API do Fluxo está rodando.\n\nRode "npm run build" e reinicie para servir a interface, ou use "npm run dev" durante o desenvolvimento.',
      )
  })
}

// ------------------------------ Erros ------------------------------

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Os dados enviados são grandes demais.' })
    return
  }
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'JSON inválido.' })
    return
  }
  console.error('[fluxo] erro inesperado:', error)
  res.status(500).json({ error: 'Erro interno do servidor.' })
})

// ------------------------------ Start ------------------------------

function lanAddresses() {
  const result = []
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list ?? []) {
      if (item.family === 'IPv4' && !item.internal) result.push(item.address)
    }
  }
  return result
}

const server = app.listen(PORT, HOST, () => {
  console.log('\n  Fluxo · controle financeiro')
  console.log(`  → Local:   http://localhost:${PORT}`)
  for (const address of lanAddresses()) {
    console.log(`  → Rede:    http://${address}:${PORT}`)
  }
  console.log(`  → Dados:   ${path.join(dataDir, 'fluxo.db')}`)
  console.log(`  → Ambiente: ${IS_PROD ? 'produção' : 'desenvolvimento'}\n`)
})

function shutdown() {
  server.close(() => {
    try {
      db.close()
    } catch {
      // ignore
    }
    process.exit(0)
  })
  setTimeout(() => process.exit(0), 3000).unref()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

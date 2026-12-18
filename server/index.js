import express from 'express'
import fs from 'node:fs'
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

const onVercel = process.env.VERCEL === '1'
const distDir = path.join(rootDir, onVercel ? 'public' : 'dist')
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(rootDir, 'data')

const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  onVercel ||
  fs.existsSync(path.join(distDir, 'index.html'))
const COOKIE_NAME = 'fluxo_session'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const db = await createDb(path.join(dataDir, 'fluxo.db'))
const auth = await createAuth(db)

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

if (!onVercel) {
  const cleanupTimer = setInterval(() => {
    const now = Date.now()
    for (const [ip, bucket] of attempts) {
      if (bucket.resetAt < now) attempts.delete(ip)
    }
    for (const [id, bucket] of assistantBuckets) {
      if (bucket.resetAt < now) assistantBuckets.delete(id)
    }
    auth.pruneExpiredSessions().catch(() => {})
  }, 60 * 1000)
  cleanupTimer.unref()
}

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

app.use(async (req, res, next) => {
  req.user = null
  req.sessionToken = null
  try {
    const token = readCookie(req, COOKIE_NAME)
    if (token) {
      const user = await auth.getUserByToken(token)
      if (user) {
        req.user = user
        req.sessionToken = token
      }
    }
    next()
  } catch (error) {
    next(error)
  }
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
  if (await auth.findUserByEmail(email)) {
    res.status(409).json({ error: 'Já existe uma conta com este e-mail.', code: 'email_taken' })
    return
  }

  let user
  try {
    user = await auth.createUser({ name, email, password })
  } catch (error) {
    const message = String(error?.code || error?.message || '')
    if (message.includes('UNIQUE') || message.startsWith('SQLITE_CONSTRAINT')) {
      res.status(409).json({ error: 'Já existe uma conta com este e-mail.', code: 'email_taken' })
      return
    }
    throw error
  }

  await auth.saveState(user.id, createStarterState(name))
  const { token, maxAgeSeconds } = await auth.createSession(user.id)
  // Limpeza oportunista: no Vercel não há timer de manutenção entre invocações.
  auth.pruneExpiredSessions().catch(() => {})
  res.setHeader('Set-Cookie', sessionCookie(req, token, maxAgeSeconds))
  res.status(201).json({ user: publicUser(user) })
})

app.post('/api/auth/login', authRateLimit, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  const user = await auth.findUserByEmail(email)
  const valid = user
    ? await verifyPassword(password, user.password_hash)
    : await verifyPassword(password, DUMMY_HASH)

  if (!user || !valid) {
    res.status(401).json({ error: 'E-mail ou senha inválidos.', code: 'invalid_credentials' })
    return
  }

  const { token, maxAgeSeconds } = await auth.createSession(user.id)
  // Limpeza oportunista: no Vercel não há timer de manutenção entre invocações.
  auth.pruneExpiredSessions().catch(() => {})
  res.setHeader('Set-Cookie', sessionCookie(req, token, maxAgeSeconds))
  res.json({ user: publicUser(user) })
})

app.post('/api/auth/logout', async (req, res) => {
  await auth.deleteSession(req.sessionToken)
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

app.get('/api/state', requireAuth, async (req, res) => {
  const row = await auth.getState(req.user.id)
  if (!row) {
    const state = createStarterState(req.user.name)
    const updatedAt = await auth.saveState(req.user.id, state)
    res.json({ state, updatedAt })
    return
  }
  try {
    const parsed = JSON.parse(row.data)
    // Sanitiza também na leitura: estados antigos ou corrompidos não devem
    // derrubar o cliente. Se nada aproveitável sobrar, entrega o estado inicial.
    const clean = sanitizeState(parsed)
    res.json({ state: clean ?? createStarterState(req.user.name), updatedAt: row.updated_at })
  } catch {
    res.json({ state: createStarterState(req.user.name), updatedAt: row.updated_at })
  }
})

app.put('/api/state', requireAuth, async (req, res) => {
  const clean = sanitizeState(req.body?.state)
  if (!clean) {
    res.status(400).json({ error: 'Os dados enviados são inválidos.', code: 'invalid_state' })
    return
  }
  const updatedAt = await auth.saveState(req.user.id, clean)
  res.json({ updatedAt })
})

// ------------------------------- Assistente -------------------------------

async function readUserState(user) {
  const row = await auth.getState(user.id)
  if (!row) return createStarterState(user.name)
  try {
    return sanitizeState(JSON.parse(row.data)) ?? createStarterState(user.name)
  } catch {
    return createStarterState(user.name)
  }
}

app.get('/api/assistant/overview', requireAuth, async (req, res) => {
  const state = await readUserState(req.user)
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

  const state = await readUserState(req.user)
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

const indexFile = path.join(distDir, 'index.html')

if (fs.existsSync(indexFile)) {
  // No Vercel, builds diferentes podem ter a mesma data e tamanho. Com send()
  // o ETag depende do conteúdo, sem validar o HTML antigo pela data do arquivo.
  const indexHtml = fs.readFileSync(indexFile, 'utf8')
  const sendIndex = (req, res) => {
    res.set('Cache-Control', 'no-store').type('html').send(indexHtml)
  }

  app.get(['/', '/index.html'], sendIndex)
  app.use(express.static(distDir, { index: false, maxAge: '1h' }))

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    // Um asset com hash antigo não existe na versão atual. Não entregue o
    // index.html com status 200/MIME text/html no lugar do JavaScript/CSS:
    // isso causa tela em branco quando o navegador usa um HTML em cache.
    if (req.path.startsWith('/assets/')) {
      res.status(404).type('text/plain').send('Asset não encontrado.')
      return
    }
    sendIndex(req, res)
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

export { db }
export default app

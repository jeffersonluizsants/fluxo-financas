import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import app, { db } from './index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

const PORT = Number(process.env.PORT) || 3001
const HOST = process.env.HOST || '0.0.0.0'
const distDir = path.join(rootDir, process.env.VERCEL === '1' ? 'public' : 'dist')
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(rootDir, 'data')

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
  console.log(
    `  → Dados:   ${process.env.TURSO_DATABASE_URL ? 'Turso (remoto)' : path.join(dataDir, 'fluxo.db')}`,
  )
  console.log(`  → Interface: ${fs.existsSync(path.join(distDir, 'index.html')) ? distDir : 'somente API'}\n`)
})

function shutdown() {
  server.close(() => {
    Promise.resolve(db.close())
      .catch(() => {})
      .finally(() => process.exit(0))
  })
  setTimeout(() => process.exit(0), 3000).unref()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

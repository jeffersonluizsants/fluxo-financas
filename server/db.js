import fs from 'node:fs'
import path from 'node:path'

/**
 * Camada de dados com uma única API assíncrona.
 *
 * - Local / Docker / Render: SQLite em arquivo (better-sqlite3).
 * - Vercel: libSQL remoto (Turso), já que o filesystem do serveless é temporário.
 *
 *   TURSO_DATABASE_URL=libsql://sua-db.turso.io
 *   TURSO_AUTH_TOKEN=...
 */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS states (
    user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data       TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`

async function createLocalDb(file) {
  // Import dinâmico: no Vercel (Turso) o módulo nativo não é necessário.
  const { default: Database } = await import('better-sqlite3')
  fs.mkdirSync(path.dirname(file), { recursive: true })

  const raw = new Database(file)
  raw.pragma('journal_mode = WAL')
  raw.pragma('synchronous = NORMAL')
  raw.pragma('foreign_keys = ON')

  return {
    async execute(sql, args = []) {
      const statement = raw.prepare(sql)
      if (/^\s*(select|with|pragma)\b/i.test(sql)) {
        return { rows: statement.all(...args), changes: 0 }
      }
      const info = statement.run(...args)
      return { rows: [], changes: info.changes }
    },
    async close() {
      raw.close()
    },
  }
}

async function createRemoteDb() {
  // No Vercel use o subpath /web: ele fala HTTP, sem WebSocket nem módulo nativo.
  const { createClient } = await import('@libsql/client/web')
  const client = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  })

  return {
    async execute(sql, args = []) {
      const result = await client.execute({ sql, args })
      return { rows: result.rows ?? [], changes: result.rowsAffected ?? 0 }
    },
    async close() {
      client.close()
    },
  }
}

export async function createDb(file) {
  const db = process.env.TURSO_DATABASE_URL ? await createRemoteDb() : await createLocalDb(file)

  for (const sql of SCHEMA.split(';').map((part) => part.trim()).filter(Boolean)) {
    await db.execute(sql)
  }

  return db
}

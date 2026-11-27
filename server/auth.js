import crypto from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(crypto.scrypt)

const SESSION_MS = 30 * 24 * 60 * 60 * 1000

function newId() {
  return crypto.randomUUID()
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const hash = await scrypt(password, salt, 64)
  return `s2$${salt.toString('hex')}$${hash.toString('hex')}`
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false
  const [scheme, saltHex, hashHex] = stored.split('$')
  if (scheme !== 's2' || !saltHex || !hashHex) return false
  try {
    const salt = Buffer.from(saltHex, 'hex')
    const expected = Buffer.from(hashHex, 'hex')
    const actual = await scrypt(password, salt, expected.length)
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

export function createAuth(db) {
  const insertUser = db.prepare(
    'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
  )
  const selectUserByEmail = db.prepare('SELECT * FROM users WHERE email = ?')
  const selectUserById = db.prepare('SELECT * FROM users WHERE id = ?')

  const insertSession = db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
  )
  const selectSession = db.prepare(`
    SELECT u.id, u.email, u.name, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `)
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token = ?')
  const deleteExpired = db.prepare('DELETE FROM sessions WHERE expires_at < ?')

  const upsertState = db.prepare(`
    INSERT INTO states (user_id, data, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
  `)
  const selectState = db.prepare('SELECT data, updated_at FROM states WHERE user_id = ?')

  return {
    findUserByEmail(email) {
      return selectUserByEmail.get(email)
    },

    findUserById(id) {
      return selectUserById.get(id)
    },

    async createUser({ name, email, password }) {
      const user = {
        id: newId(),
        email,
        name,
        password_hash: await hashPassword(password),
        created_at: new Date().toISOString(),
      }
      insertUser.run(user.id, user.email, user.name, user.password_hash, user.created_at)
      return user
    },

    verifyPassword,

    createSession(userId) {
      const token = crypto.randomBytes(32).toString('base64url')
      const now = Date.now()
      insertSession.run(
        token,
        userId,
        new Date(now).toISOString(),
        new Date(now + SESSION_MS).toISOString(),
      )
      return { token, maxAgeSeconds: Math.floor(SESSION_MS / 1000) }
    },

    getUserByToken(token) {
      if (!token) return null
      const row = selectSession.get(token)
      if (!row) return null
      if (new Date(row.expires_at).getTime() < Date.now()) {
        deleteSession.run(token)
        return null
      }
      return { id: row.id, email: row.email, name: row.name }
    },

    deleteSession(token) {
      if (token) deleteSession.run(token)
    },

    pruneExpiredSessions() {
      deleteExpired.run(new Date().toISOString())
    },

    saveState(userId, state) {
      const now = new Date().toISOString()
      upsertState.run(userId, JSON.stringify(state), now)
      return now
    },

    getState(userId) {
      return selectState.get(userId)
    },
  }
}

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

export async function createAuth(db) {
  const one = async (sql, args = []) => (await db.execute(sql, args)).rows[0] ?? null
  const run = (sql, args = []) => db.execute(sql, args)

  return {
    findUserByEmail(email) {
      return one('SELECT * FROM users WHERE email = ?', [email])
    },

    findUserById(id) {
      return one('SELECT * FROM users WHERE id = ?', [id])
    },

    async createUser({ name, email, password }) {
      const user = {
        id: newId(),
        email,
        name,
        password_hash: await hashPassword(password),
        created_at: new Date().toISOString(),
      }
      await run(
        'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
        [user.id, user.email, user.name, user.password_hash, user.created_at],
      )
      return user
    },

    verifyPassword,

    async createSession(userId) {
      const token = crypto.randomBytes(32).toString('base64url')
      const now = Date.now()
      await run('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [
        token,
        userId,
        new Date(now).toISOString(),
        new Date(now + SESSION_MS).toISOString(),
      ])
      return { token, maxAgeSeconds: Math.floor(SESSION_MS / 1000) }
    },

    async getUserByToken(token) {
      if (!token) return null
      const row = await one(
        `SELECT u.id, u.email, u.name, u.password_hash, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`,
        [token],
      )
      if (!row) return null
      if (new Date(row.expires_at).getTime() < Date.now()) {
        await this.deleteSession(token)
        return null
      }
      return { id: row.id, email: row.email, name: row.name, password_hash: row.password_hash }
    },

    deleteSession(token) {
      if (!token) return Promise.resolve()
      return run('DELETE FROM sessions WHERE token = ?', [token])
    },

    pruneExpiredSessions() {
      return run('DELETE FROM sessions WHERE expires_at < ?', [new Date().toISOString()])
    },

    async saveState(userId, state) {
      const now = new Date().toISOString()
      await run(
        `INSERT INTO states (user_id, data, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
        [userId, JSON.stringify(state), now],
      )
      return now
    },

    getState(userId) {
      return one('SELECT data, updated_at FROM states WHERE user_id = ?', [userId])
    },
  }
}

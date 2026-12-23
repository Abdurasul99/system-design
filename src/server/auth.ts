import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Account } from '../shared/types.ts'
import type { Db } from './db.ts'

/** Created by the database migration. Without a login page (on your own computer) everybody is the owner. */
export const OWNER_ID = 1
export const SESSION_DAYS = 30
const WINDOW_MINUTES = 15
// Per login and address, so a stranger cannot easily lock the real person out; the other two stop distributed guessing.
// Attempts that were already blocked do not count for the whole login: one address adds at most `pair` to it.
const MAX_FAILURES = { pair: 5, address: 30, login: 50 }

const derive = promisify<string, Buffer, number, object, Buffer>(scrypt)
const COST = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 }
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  return `${salt.toString('base64')}:${(await derive(password, salt, 32, COST)).toString('base64')}`
}
async function matches(password: string, stored: string): Promise<boolean> {
  const [salt = '', hash = ''] = stored.split(':')
  const expected = Buffer.from(hash, 'base64')
  // An empty hash (no password yet, unknown login) takes the same time as a real one.
  const actual = await derive(password, Buffer.from(salt, 'base64'), 32, COST)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

/** Three groups without look-alike characters, easy to read out loud. */
export function randomPassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => letters[randomInt(letters.length)]).join('')).join('-')
}

interface Row { id: number; login: string; is_admin: boolean; active: boolean; daily_budget_usd: number | null; created_at: string }
const toAccount = (row: Row): Account => ({ id: row.id, login: row.login, isAdmin: row.is_admin, active: row.active, dailyBudgetUsd: row.daily_budget_usd, createdAt: row.created_at })
const COLUMNS = 'u.id, u.login, u.is_admin, u.active, u.daily_budget_usd, u.created_at'

export class Accounts {
  constructor(private readonly db: Db) {}

  async get(id: number): Promise<Account | null> {
    const [row] = await this.db.query<Row>(`SELECT ${COLUMNS} FROM users u WHERE u.id = $1`, [id])
    return row ? toAccount(row) : null
  }

  async list(): Promise<Account[]> {
    return (await this.db.query<Row>(`SELECT ${COLUMNS} FROM users u ORDER BY u.id`)).map(toAccount)
  }

  /** Returns a session token, or why there is none. */
  async login(login: string, password: string, address: string): Promise<{ token: string } | { error: 'wrong_login' | 'too_many_attempts' }> {
    // The attempt is stored before the password is checked, so parallel guesses are counted too.
    await this.db.query("DELETE FROM login_attempts WHERE at < now() - interval '1 day'")
    await this.db.query('INSERT INTO login_attempts (login, address) VALUES ($1, $2)', [login, address])
    const [tries] = await this.db.query<{ pair: number; address: number; login: number }>(`
      WITH recent AS (SELECT login, address FROM login_attempts WHERE (login = $1 OR address = $2) AND at > now() - $3 * interval '1 minute')
      SELECT count(*) FILTER (WHERE login = $1 AND address = $2)::int AS pair, count(*) FILTER (WHERE address = $2)::int AS address,
        (SELECT coalesce(sum(least(n, $4::int)), 0)::int FROM (SELECT count(*) AS n FROM recent WHERE login = $1 GROUP BY address) AS each_address) AS login
      FROM recent`, [login, address, WINDOW_MINUTES, MAX_FAILURES.pair])
    if (tries!.pair > MAX_FAILURES.pair || tries!.address > MAX_FAILURES.address || tries!.login > MAX_FAILURES.login) return { error: 'too_many_attempts' }
    const [user] = await this.db.query<{ id: number; password_hash: string }>('SELECT id, password_hash FROM users WHERE login = $1 AND active', [login])
    if (!await matches(password, user?.password_hash ?? '') || !user) return { error: 'wrong_login' }
    await this.db.query('DELETE FROM login_attempts WHERE login = $1 AND address = $2', [login, address])
    await this.db.query('DELETE FROM sessions WHERE expires_at < now()')
    const token = randomBytes(32).toString('base64url')
    // Only a fingerprint is stored: a leaked database does not let anyone in.
    await this.db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + $3 * interval '1 day')", [sha256(token), user.id, SESSION_DAYS])
    return { token }
  }

  async bySession(token: string | undefined): Promise<Account | null> {
    if (!token) return null
    const [row] = await this.db.query<Row>(`SELECT ${COLUMNS} FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`, [sha256(token)])
    return row ? toAccount(row) : null
  }

  async logout(token: string) {
    await this.db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)])
  }

  /** Returns null when the login is taken. */
  async create(login: string): Promise<{ account: Account; password: string } | null> {
    const password = randomPassword()
    const [row] = await this.db.query<Row>(`INSERT INTO users AS u (login, password_hash, daily_budget_usd) VALUES ($1, $2, 1) ON CONFLICT (login) DO NOTHING RETURNING ${COLUMNS}`, [login, await hashPassword(password)])
    return row ? { account: toAccount(row), password } : null
  }

  async update(id: number, change: { active: boolean; dailyBudgetUsd: number | null }) {
    await this.db.query('UPDATE users SET active = $2, daily_budget_usd = $3 WHERE id = $1', [id, change.active, change.dailyBudgetUsd])
    if (!change.active) await this.db.query('DELETE FROM sessions WHERE user_id = $1', [id])
  }

  /** Signs the account out everywhere except in the browser that made the change. */
  async setPassword(id: number, password: string, keepToken = '') {
    await this.db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [id, await hashPassword(password)])
    await this.db.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [id, sha256(keepToken)])
  }

  async checkPassword(id: number, password: string): Promise<boolean> {
    const [row] = await this.db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [id])
    return matches(password, row?.password_hash ?? '')
  }

  async setLogin(id: number, login: string) {
    await this.db.query('UPDATE users SET login = $2 WHERE id = $1', [id, login])
  }
}

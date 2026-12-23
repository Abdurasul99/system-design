import { rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { Accounts, OWNER_ID, randomPassword } from './auth.ts'
import { config, ROOT } from './config.ts'
import { openDb } from './db.ts'

// Sets the owner's login and a new random password: npm run account -- <login>. Also the way back in after a forgotten password.
const login = process.argv[2]?.toLowerCase() ?? ''
if (!/^[a-z0-9._-]{3,32}$/.test(login)) throw new Error('Usage: npm run account -- <login>  (3-32 characters: a-z, 0-9, dot, dash, underscore)')
const db = await openDb({ url: config.databaseUrl, folder: config.dbFolder })
try {
  const accounts = new Accounts(db)
  const password = randomPassword()
  await accounts.setLogin(OWNER_ID, login)
  await accounts.setPassword(OWNER_ID, password)
  // Readable by the owner only; `mode` works just for new files, so an older copy goes first.
  const file = path.join(ROOT, 'login.txt')
  rmSync(file, { force: true })
  writeFileSync(file, `Login:    ${login}\r\nPassword: ${password}\r\n`, { mode: 0o600, flag: 'wx' })
  console.log('Done. The login and password are in login.txt (ignored by git).')
} finally {
  await db.close()
}

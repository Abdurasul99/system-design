import { config } from './config.ts'
import { openDb } from './db.ts'
import { QuestionStore } from './questions.ts'
import { seed } from './seed.ts'

// Creates the tables and loads the starter questions. Safe to run again: existing data stays.
if (!config.databaseUrl) throw new Error('DATABASE_URL is empty. Paste the connection string from the Neon dashboard into .env.')
const db = await openDb({ url: config.databaseUrl, folder: null })
try {
  const store = new QuestionStore(db)
  console.log('Connected. Loading the starter questions...')
  await seed(store)
  const companies = await store.companies()
  console.log(`Ready: ${companies.reduce((sum, company) => sum + company.total, 0)} questions from ${companies.length} companies.`)
} finally {
  await db.close()
}

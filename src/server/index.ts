import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { Ai } from './ai/client.ts'
import { config, isLoopback } from './config.ts'
import { openDb } from './db.ts'
import { QuestionStore } from './questions.ts'
import { fetchJson } from './jobs/sources.ts'
import { seed } from './seed.ts'

const db = await openDb({ url: config.databaseUrl, folder: config.dbFolder })
const store = new QuestionStore(db)
await seed(store)
const ai = new Ai(db, config.ai, config.dailyBudgetUsd)
const app = await createApp({ db, store, ai, requireLogin: !isLoopback(config.host), vacancies: fetchJson })
serve({ fetch: app.fetch, port: config.port, hostname: config.host }, () => {
  console.log(`System Design Lab: http://${isLoopback(config.host) ? 'localhost' : config.host}:${config.port}`)
  console.log(db.kind === 'remote' ? 'Database: remote PostgreSQL (DATABASE_URL)' : `Database: local PostgreSQL in ${config.dbFolder}`)
  if (!ai.configured) console.log('AI is off: add DEEPSEEK_API_KEY to .env and restart.')
})

import type { IncomingMessage, ServerResponse } from 'node:http'
import { getRequestListener } from '@hono/node-server'
import { waitUntil } from '@vercel/functions'
import { createApp } from './app.ts'
import { Ai } from './ai/client.ts'
import { config } from './config.ts'
import { openDb } from './db.ts'
import { QuestionStore } from './questions.ts'
import { fetchJson } from './jobs/sources.ts'
import { seed } from './seed.ts'

// Entry point for Vercel, which stops a function after 300 seconds.
async function start() {
  if (!config.databaseUrl) throw new Error('Set DATABASE_URL.')
  const db = await openDb({ url: config.databaseUrl, folder: null })
  const store = new QuestionStore(db)
  await seed(store)
  const ai = new Ai(db, config.ai, config.dailyBudgetUsd)
  const app = await createApp({ db, store, ai, requireLogin: true, serverless: { limitMs: 285_000, keepAlive: waitUntil }, vacancies: fetchJson })
  return getRequestListener(app.fetch)
}

let listener: ReturnType<typeof start> | undefined
export default async function handler(request: IncomingMessage, response: ServerResponse) {
  // A failed start (for example, a sleeping database) is tried again on the next request.
  listener ??= start().catch(error => { listener = undefined; throw error })
  return (await listener)(request, response)
}

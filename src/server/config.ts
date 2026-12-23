import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { claude, deepseek } from './ai/client.ts'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const envFile = path.join(ROOT, '.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)
// An empty value copied from .env.example must not shadow another credential source.
if (process.env.ANTHROPIC_API_KEY === '') delete process.env.ANTHROPIC_API_KEY

const budget = Number(process.env.AI_DAILY_BUDGET_USD || 5)
if (!Number.isFinite(budget) || budget < 0) throw new Error('AI_DAILY_BUDGET_USD must be a non-negative number')

export const config = {
  port: Number(process.env.PORT || 8787),
  host: process.env.HOST || '127.0.0.1',
  /** DeepSeek is used when it has a key; without it the site looks for a Claude key. */
  ai: process.env.DEEPSEEK_API_KEY ? deepseek(process.env.DEEPSEEK_API_KEY.trim(), process.env.DEEPSEEK_MODEL || undefined) : claude(process.env.ANTHROPIC_MODEL || undefined),
  dailyBudgetUsd: budget,
  databaseUrl: process.env.DATABASE_URL || '',
  dbFolder: process.env.DB_FOLDER || path.join(ROOT, 'data', 'postgres'),
}

export const isLoopback = (host: string) => ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host)

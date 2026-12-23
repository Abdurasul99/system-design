import { z } from 'zod'
import { frameSchema, sceneSchema, type Drawing, type Scene } from './scene.ts'

/** In the order of the buttons; the first one is what a new visitor sees. */
export const LANGS = ['en', 'ru', 'ko'] as const
export type Lang = (typeof LANGS)[number]
/** Texts are written as "ru|en|ko". A text without translations is the same in every language. */
export const textIn = (text: string | string[], lang: Lang): string => {
  const parts = typeof text === 'string' ? text.split('|') : text
  return parts[{ ru: 0, en: 1, ko: 2 }[lang]] ?? parts[0] ?? ''
}

export const CATEGORIES = ['system_design', 'coding', 'low_level_design', 'technical', 'behavioral'] as const
export type Category = (typeof CATEGORIES)[number]

export type ProgressStatus = 'new' | 'learning' | 'ready'

/** `report`: one candidate's account. `compiled`: a guide or digest without a traceable candidate. */
export const EVIDENCE = ['report', 'compiled'] as const
export type Evidence = (typeof EVIDENCE)[number]

export interface QuestionSource {
  url: string
  title: string
  reportedAt: string | null
  evidence: Evidence
  role: string
  level: string
  round: string
}

/** A LeetCode problem to train on. `same`: the task itself; otherwise only the technique matches. */
export interface Practice { id: number; title: string; url: string; difficulty: 'Easy' | 'Medium' | 'Hard'; paid: boolean; same: boolean }

export interface Question {
  id: number
  company: string
  category: Category
  title: string
  prompt: string
  topics: string[]
  roles: string[]
  levels: string[]
  timesReported: number
  lastReportedAt: string | null
  sources: QuestionSource[]
  status: ProgressStatus
  streak: number
  dueAt: string | null
  /** When the person last said how it went */
  reviewedAt: string | null
  hasGuide: boolean
  leetcode: Practice | null
  /** Other companies with the same question */
  alsoAt: string[]
}

export interface CompanySummary {
  name: string
  total: number
  byCategory: Record<Category, number>
  /** The newest report: a day or a month */
  latest: string | null
  /** The patterns that come up most, ids from shared/patterns.ts */
  patterns: string[]
}

export interface Account { id: number; login: string; isAdmin: boolean; active: boolean; /** null: only the budget of the whole site applies */ dailyBudgetUsd: number | null; createdAt: string }
/** `local`: the app runs on this computer without a login. */
export interface Me extends Account { local: boolean }

export interface Target {
  company: string
  role: string
  level: string
  interviewDate: string | null
  /** Time for preparation per day; targets saved before this field existed have none */
  minutes?: number
}

// ---- What the AI must return. The same schemas validate its answers on the server. ----

export const researchSchema = z.object({
  process: z.string().describe('How the interview loop is organised, in the requested language. Empty string if unknown.'),
  rounds: z.array(z.object({
    name: z.string().describe('Short round name, 1-4 words'),
    detail: z.string().describe('What happens in this round, one or two sentences'),
  })),
  advice: z.array(z.string()).describe('Advice that candidates themselves gave'),
  questions: z.array(z.object({
    title: z.string().describe('Canonical short English title, e.g. "Design a rate limiter"'),
    prompt: z.string().describe('The task as reported, paraphrased in the requested language, with reported constraints and follow-ups'),
    category: z.enum(CATEGORIES),
    round: z.string(),
    role: z.string(),
    level: z.string().describe('Empty string if not reported'),
    topics: z.array(z.string()).describe('2-4 lowercase kebab-case English topics'),
    reported_at: z.string().nullable().describe('YYYY-MM-DD or YYYY-MM; null if the source gives no date'),
    source_url: z.string(),
    evidence: z.enum(EVIDENCE),
  })),
})
export type ResearchResult = z.infer<typeof researchSchema>

export const guideSchema = z.object({
  goal: z.string().describe('What the interviewer is really checking'),
  clarify: z.array(z.object({ question: z.string(), why: z.string() })).describe('3-5 clarifying questions'),
  scene: sceneSchema.describe('The solution as an animation. Include one failure and its recovery when it makes sense'),
  estimates: z.array(z.object({ label: z.string(), formula: z.string(), result: z.string() })).describe('Back-of-the-envelope numbers; empty when not relevant'),
  sections: z.array(z.object({ title: z.string(), body: z.string() })).describe('3-6 parts of the full solution in the order to present them'),
  frames: z.array(frameSchema).describe('Coding tasks only: 4-9 frames that trace the algorithm on one small input. Empty otherwise'),
  code: z.object({ language: z.string(), source: z.string(), time: z.string(), space: z.string() }).nullable(),
  mistakes: z.array(z.string()).describe('Typical reasons candidates fail this question'),
  followups: z.array(z.object({ question: z.string(), answer: z.string() })),
  script: z.string().describe('How to open the answer out loud in about one minute'),
})
export type Guide = Omit<z.infer<typeof guideSchema>, 'scene'> & { scene: Scene | null }

export interface ChatMessage { role: 'user' | 'assistant'; content: string; drawings: Drawing[] }
export interface ChatState { messages: ChatMessage[]; configured: boolean; provider: string }

export const scorecardSchema = z.object({
  scores: z.array(z.object({
    skill: z.string(),
    score: z.number().int().describe('1 = no hire, 2 = weak, 3 = hire, 4 = strong hire'),
    evidence: z.string().describe('What the candidate actually said or missed'),
  })),
  verdict: z.enum(['no_hire', 'borderline', 'hire', 'strong_hire']),
  summary: z.string(),
  strengths: z.array(z.string()),
  gaps: z.array(z.object({ gap: z.string(), fix: z.string() })),
})
export type Scorecard = z.infer<typeof scorecardSchema>

export interface CompanyBrief {
  company: string
  role: string
  process: string
  rounds: { name: string; detail: string }[]
  advice: string[]
  updatedAt: string
}

export interface SearchRun {
  id: number
  company: string
  role: string
  level: string
  months: number
  status: 'running' | 'done' | 'failed'
  error: string | null
  found: number
  added: number
  rejected: number
  costUsd: number
  startedAt: string
}

export type SearchEvent =
  | { type: 'query'; text: string }
  | { type: 'page'; text: string }
  | { type: 'stage'; text: 'searching' | 'extracting' }
  | { type: 'finished'; run: SearchRun }

export interface MockSession {
  id: number
  question: Question
  lang: Lang
  startedAt: string
  finishedAt: string | null
  messages: { role: 'user' | 'assistant'; content: string }[]
  scorecard: Scorecard | null
}

export interface AiStatus {
  configured: boolean
  model: string
  spentTodayUsd: number
  dailyBudgetUsd: number
}

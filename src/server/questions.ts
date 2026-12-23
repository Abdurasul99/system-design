import {
  CATEGORIES, type Category, type CompanyBrief, type CompanySummary, type Evidence, type Guide, type Lang, type Question,
} from '../shared/types.ts'
import { OWNER_ID } from './auth.ts'
import type { Db } from './db.ts'
import { countPatterns } from '../shared/patterns.ts'
import { sameQuestion, titleKey } from './dedupe.ts'
import { practiceFor } from './leetcode.ts'

export interface QuestionInput {
  company: string
  category: Category
  title: string
  prompts: Partial<Record<Lang, string>>
  topics: string[]
  report: { url: string; siteTitle: string; reportedAt: string | null; evidence: Evidence; role: string; level: string; round: string }
}

export interface QuestionFilter {
  company?: string
  category?: Category
  text?: string
  role?: string
  /** Keep questions reported within this many months. Undated ones stay, because their age is unknown. */
  months?: number
  dueOnly?: boolean
}

interface Row {
  id: number; company: string; category: Category; title: string; prompt: string | null; topics: string[]
  status: Question['status']; streak: number; due_at: string | null; reviewed_at: string | null; has_guide: boolean; also_at: string[]
  reports: { url: string; site_title: string; reported_at: string | null; evidence: Evidence; role: string; level: string; round: string }[]
}
const REVIEW_LADDER_DAYS = [1, 3, 7, 14, 30]

export function monthsAgo(months: number, from = new Date()): string {
  const date = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - months, 1))
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(from.getUTCDate(), lastDay))
  return date.toISOString().slice(0, 10)
}

/** "2026-03" counts as the end of March, so a month-only date is not dropped too early. */
export const comparableDate = (date: string) => (date.length === 7 ? `${date}-31` : date)

const companyKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

export class QuestionStore {
  constructor(private readonly db: Db, private readonly userId = OWNER_ID) {}

  /** Questions and guides are shared; progress belongs to one account. */
  for(userId: number) { return new QuestionStore(this.db, userId) }

  /** Adds a question, or attaches the report to the same question that is already stored. */
  save(input: QuestionInput): Promise<{ id: number; added: boolean }> {
    return this.db.transaction(async tx => {
      // The update keeps the company row locked until commit, so two parallel saves cannot both add the same question.
      const [company] = await tx.query<{ id: number; name: string }>(
        'INSERT INTO companies (name, name_key) VALUES ($1, $2) ON CONFLICT (name_key) DO UPDATE SET name = companies.name RETURNING id, name',
        [input.company.trim().replace(/\s+/g, ' '), companyKey(input.company)])
      const candidates = await tx.query<{ id: number; title: string; search_text: string }>(
        'SELECT id, title, search_text FROM questions WHERE company_id = $1 AND category = $2', [company!.id, input.category])
      const existing = candidates.find(row => titleKey(row.title) === titleKey(input.title))
        ?? candidates.find(row => sameQuestion(row.title, input.title))
      const { ru = null, en = null, ko = null } = input.prompts
      const { url, siteTitle, reportedAt, evidence, role, level, round } = input.report
      const topics = [...new Set(input.topics.map(topic => topic.toLowerCase().trim()).filter(Boolean))]
      // Lower-cased here, not in SQL, because lower() depends on the database locale for Cyrillic.
      const words = [company!.name, input.title, ru, en, ko, ...topics, role, level].filter(Boolean).join(' ').toLowerCase()
      let id: number
      if (existing) {
        id = existing.id
        await tx.query(`
          UPDATE questions SET prompt_ru = coalesce(prompt_ru, $2), prompt_en = coalesce(prompt_en, $3), prompt_ko = coalesce(prompt_ko, $4),
            topics = ARRAY(SELECT DISTINCT unnest(topics || $5::text[])),
            search_text = CASE WHEN strpos(search_text, $6) > 0 THEN search_text ELSE search_text || ' ' || $6 END
          WHERE id = $1`, [id, ru, en, ko, topics, words])
      } else {
        const [row] = await tx.query<{ id: number }>(`
          INSERT INTO questions (company_id, category, title, title_key, prompt_ru, prompt_en, prompt_ko, topics, search_text)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [company!.id, input.category, input.title.trim(), titleKey(input.title), ru, en, ko, topics, words])
        id = row!.id
      }
      await tx.query(
        'INSERT INTO reports (question_id, url, site_title, reported_at, evidence, role, level, round) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',
        [id, url, siteTitle, reportedAt, evidence, role, level, round])
      return { id, added: !existing }
    })
  }

  list(filter: QuestionFilter, lang: Lang): Promise<Question[]> {
    const where: string[] = []
    const values: (string | number)[] = []
    const bind = (value: string | number) => `$${values.push(value) + 2}`
    if (filter.company) where.push(`c.name_key = ${bind(companyKey(filter.company))}`)
    if (filter.category) where.push(`q.category = ${bind(filter.category)}`)
    for (const word of (filter.text ?? '').toLowerCase().split(/\s+/).filter(Boolean)) where.push(`strpos(q.search_text, ${bind(word)}) > 0`)
    if (filter.role) where.push(`EXISTS (SELECT 1 FROM reports r WHERE r.question_id = q.id AND strpos(lower(r.role || ' ' || r.level), ${bind(filter.role.toLowerCase())}) > 0)`)
    if (filter.months) {
      where.push(`EXISTS (SELECT 1 FROM reports r WHERE r.question_id = q.id AND
        (r.reported_at IS NULL OR CASE length(r.reported_at) WHEN 7 THEN r.reported_at || '-31' ELSE r.reported_at END >= ${bind(monthsAgo(filter.months))}))`)
    }
    if (filter.dueOnly) where.push('p.due_at <= now()')
    return this.load(where, values, lang)
  }

  async get(id: number, lang: Lang): Promise<Question | null> {
    return (await this.byIds([id], lang))[0] ?? null
  }

  byIds(ids: number[], lang: Lang): Promise<Question[]> {
    return this.load(['q.id = ANY($3::int[])'], [ids], lang)
  }

  /** One round trip for everything: the database may be on another continent. */
  private async load(where: string[], values: (string | number | number[])[], lang: Lang): Promise<Question[]> {
    const rows = await this.db.query<Row>(`
      SELECT q.id, c.name AS company, q.category, q.title, q.topics,
        coalesce(q.prompt_${lang}, q.prompt_en, q.prompt_ru, q.prompt_ko) AS prompt,
        coalesce(p.status, 'new') AS status, coalesce(p.streak, 0) AS streak, p.due_at, p.updated_at AS reviewed_at,
        EXISTS (SELECT 1 FROM guides g WHERE g.question_id = q.id AND g.lang = $1) AS has_guide,
        ARRAY(SELECT DISTINCT c2.name FROM questions q2 JOIN companies c2 ON c2.id = q2.company_id WHERE q2.title_key = q.title_key AND q2.category = q.category AND q2.company_id <> q.company_id ORDER BY 1) AS also_at,
        (SELECT json_agg(r ORDER BY r.reported_at DESC NULLS LAST, r.id) FROM reports r WHERE r.question_id = q.id) AS reports
      FROM questions q JOIN companies c ON c.id = q.company_id LEFT JOIN progress p ON p.question_id = q.id AND p.user_id = $2
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`, [lang, this.userId, ...values])
    const unique = (list: string[]) => [...new Set(list.filter(Boolean))]
    const questions = rows.map((row): Question => ({
      id: row.id, company: row.company, category: row.category, title: row.title, prompt: row.prompt ?? '', topics: row.topics,
      roles: unique(row.reports.map(report => report.role)),
      levels: unique(row.reports.map(report => report.level)),
      timesReported: row.reports.length,
      lastReportedAt: row.reports[0]?.reported_at ?? null,
      sources: row.reports.map(({ url, site_title, reported_at, evidence, role, level, round }) => ({ url, title: site_title, reportedAt: reported_at, evidence, role, level, round })),
      status: row.status, streak: row.streak, dueAt: row.due_at, reviewedAt: row.reviewed_at, hasGuide: row.has_guide,
      leetcode: row.category === 'behavioral' ? null : practiceFor(row.title), alsoAt: row.also_at,
    }))
    return questions.sort((a, b) =>
      b.timesReported - a.timesReported
      || comparableDate(b.lastReportedAt ?? '').localeCompare(comparableDate(a.lastReportedAt ?? ''))
      || a.id - b.id)
  }

  async companies(): Promise<CompanySummary[]> {
    const rows = await this.db.query<{ name: string; category: Category; topics: string[]; latest: string | null }>(`
      SELECT c.name, q.category, q.topics, (SELECT max(r.reported_at) FROM reports r WHERE r.question_id = q.id) AS latest
      FROM questions q JOIN companies c ON c.id = q.company_id`)
    const groups = new Map<string, typeof rows>()
    for (const row of rows) groups.set(row.name, [...groups.get(row.name) ?? [], row])
    return [...groups].map(([name, own]): CompanySummary => ({
      name, total: own.length,
      byCategory: Object.fromEntries(CATEGORIES.map(category => [category, own.filter(row => row.category === category).length])) as Record<Category, number>,
      latest: own.map(row => row.latest).filter(date => date !== null).sort((a, b) => comparableDate(b).localeCompare(comparableDate(a)))[0] ?? null,
      patterns: countPatterns(own).slice(0, 3).map(pattern => pattern.id),
    })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
  }

  /** Spaced repetition: each success moves the next review further away, a failure brings it back to tomorrow. */
  async review(id: number, success: boolean, now = new Date()) {
    const [current] = await this.db.query<{ streak: number }>('SELECT streak FROM progress WHERE question_id = $1 AND user_id = $2', [id, this.userId])
    const streak = success ? (current?.streak ?? 0) + 1 : 0
    const days = REVIEW_LADDER_DAYS[Math.min(streak, REVIEW_LADDER_DAYS.length - 1)]!
    const due = new Date(now.getTime() + days * 86_400_000).toISOString()
    await this.db.query(`
      INSERT INTO progress (question_id, status, streak, due_at, updated_at, user_id) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (user_id, question_id) DO UPDATE SET status = excluded.status, streak = excluded.streak, due_at = excluded.due_at, updated_at = excluded.updated_at`,
    [id, streak >= 2 ? 'ready' : 'learning', streak, due, now.toISOString(), this.userId])
  }

  async guide(id: number, lang: Lang): Promise<Guide | null> {
    const [row] = await this.db.query<{ body: Guide }>('SELECT body FROM guides WHERE question_id = $1 AND lang = $2', [id, lang])
    return row?.body ?? null
  }

  async saveGuide(id: number, lang: Lang, guide: Guide) {
    await this.db.query('INSERT INTO guides (question_id, lang, body) VALUES ($1,$2,$3) ON CONFLICT (question_id, lang) DO UPDATE SET body = excluded.body, created_at = now()',
      [id, lang, JSON.stringify(guide)])
  }

  async briefs(company: string, lang: Lang): Promise<CompanyBrief[]> {
    const rows = await this.db.query<{ name: string; role: string; updated_at: string; body: Pick<CompanyBrief, 'process' | 'rounds' | 'advice'> }>(`
      SELECT c.name, b.role, b.body, b.updated_at FROM briefs b JOIN companies c ON c.id = b.company_id
      WHERE c.name_key = $1 AND b.lang = $2 ORDER BY b.updated_at DESC`, [companyKey(company), lang])
    return rows.map(row => ({ ...row.body, company: row.name, role: row.role, updatedAt: row.updated_at }))
  }

  async saveBrief(company: string, role: string, lang: Lang, body: Pick<CompanyBrief, 'process' | 'rounds' | 'advice'>) {
    await this.db.query(`
      WITH company AS (
        INSERT INTO companies (name, name_key) VALUES ($1, $2) ON CONFLICT (name_key) DO UPDATE SET name = companies.name RETURNING id
      )
      INSERT INTO briefs (company_id, role, lang, body) SELECT id, $3, $4, $5::jsonb FROM company
      ON CONFLICT (company_id, role, lang) DO UPDATE SET body = excluded.body, updated_at = now()`,
    [company.trim().replace(/\s+/g, ' '), companyKey(company), role, lang, JSON.stringify(body)])
  }

  async setting<T>(key: string): Promise<T | null> {
    const [row] = await this.db.query<{ value: T }>('SELECT value FROM settings WHERE key = $1', [key])
    return row?.value ?? null
  }

  async saveSetting(key: string, value: unknown) {
    await this.db.query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, JSON.stringify(value)])
  }
}

import { existsSync } from 'node:fs'
import path from 'node:path'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { compress } from 'hono/compress'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { CATEGORIES, LANGS, type Account, type ChatMessage, type ChatState, type Lang, type MockSession, type Question, type SearchEvent, type SearchRun, type Target } from '../shared/types.ts'
import { DAY_MINUTES, type LessonDays } from '../shared/plan.ts'
import { createGuide, interviewerTurn, scoreMock } from './ai/coach.ts'
import { toAiError, type Ai } from './ai/client.ts'
import { research } from './ai/research.ts'
import { tutorTurn } from './ai/tutor.ts'
import { Accounts, OWNER_ID, randomPassword, SESSION_DAYS } from './auth.ts'
import { isLoopback, ROOT } from './config.ts'
import type { Db } from './db.ts'
import { jobRoutes } from './jobs/routes.ts'
import type { Fetch } from './jobs/sources.ts'
import { JobStore } from './jobs/store.ts'
import { noteRoutes } from './notes.ts'
import type { QuestionStore } from './questions.ts'

const lang = z.enum(LANGS).catch(LANGS[0])
const name = z.string().trim().min(1).max(80)
const optionalName = z.string().trim().max(80)

const searchBody = z.object({ company: name, role: name, level: optionalName.default(''), months: z.number().int().min(1).max(36).default(12), lang })
const targetBody = z.object({ company: optionalName, role: optionalName, level: optionalName, interviewDate: z.iso.date().nullable(), minutes: z.number().int().min(10).max(240).default(DAY_MINUTES) })
const lessonsBody = z.record(z.string().regex(/^\d{1,3}$/), z.union([z.iso.date(), z.literal('')])).refine(days => Object.keys(days).length <= 200)
const listQuery = z.object({
  lang, company: optionalName.optional(), category: z.enum(CATEGORIES).optional(), text: z.string().max(200).optional(), role: optionalName.optional(),
  months: z.coerce.number().int().min(1).max(36).optional(), due: z.literal('1').optional(),
})

const loginName = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,32}$/)
/** Digits that fit into the database's integer; anything else is an address that does not exist. */
const toId = (text: string) => (/^\d{1,9}$/.test(text) ? Number(text) : null)
const newPassword = z.string().min(10).max(200)
const SESSION_COOKIE = 'session'

const AI_STATUS = { no_key: 503, bad_key: 503, web_disabled: 503, no_credits: 402, budget: 429, rate_limit: 429, unavailable: 502, refused: 422, incomplete: 502, failed: 502 } as const

interface SearchRow {
  id: number; company: string; role: string; level: string; months: number; status: SearchRun['status']; error: string | null
  found: number; added: number; rejected: number; cost_usd: number; started_at: string
}
interface MockRow { id: number; question_id: number; lang: Lang; started_at: string; finished_at: string | null; scorecard: MockSession['scorecard']; messages: MockSession['messages'] }

export interface AppDeps {
  db: Db; store: QuestionStore; ai: Ai
  /** Off on your own computer: only this machine can connect and everybody is the owner. */
  requireLogin: boolean
  /** Set on hosts that stop a request after a while and may run several copies of the app. */
  serverless?: { limitMs: number; keepAlive: (work: Promise<unknown>) => void }
  /** Reads the open vacancies of companies. Without it only what is stored is shown. */
  vacancies?: Fetch
}

/** What the browser allows the worker that runs the person's code: nothing from other sites, not even with `import`. The same text is in scripts/vercel.mjs. */
export const WORKER_POLICY = "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self'"

export async function createApp({ db, store, ai, requireLogin, serverless, vacancies }: AppDeps) {
  const app = new Hono<{ Variables: { account: Account } }>()
  const accounts = new Accounts(db)

  app.onError((error, c) => {
    if (error instanceof z.ZodError) return c.json({ error: 'invalid', detail: z.prettifyError(error) }, 400)
    if (error instanceof SyntaxError) return c.json({ error: 'invalid', detail: 'Malformed JSON' }, 400)
    // PostgreSQL cannot store the zero character; no real text contains it.
    if (['22021', '22P05'].includes((error as { code?: string }).code ?? '')) return c.json({ error: 'invalid' }, 400)
    console.error(error)
    return c.json({ error: 'internal' }, 500)
  })

  app.use('/api/*', async (c, next) => {
    // Without a login only this computer may call the API. The Host check also stops DNS rebinding.
    if (!requireLogin && !isLoopback(new URL(c.req.url).hostname)) return c.json({ error: 'forbidden' }, 403)
    // Requests that change data or spend money need a JSON content type, which other sites cannot send without CORS approval.
    if (c.req.method !== 'GET' && !c.req.header('content-type')?.startsWith('application/json')) return c.json({ error: 'invalid' }, 415)
    // Answers are for `fetch` and for a person who opens an address, never for `import` in code that somebody runs on the site.
    if (!['empty', 'document', undefined].includes(c.req.header('sec-fetch-dest'))) return c.json({ error: 'forbidden' }, 403)
    c.header('cache-control', 'no-store')
    if (c.req.path === '/api/login' || c.req.path === '/api/cron/vacancies') return next()
    const account = requireLogin ? await accounts.bySession(getCookie(c, SESSION_COOKIE)) : await accounts.get(OWNER_ID)
    if (!account) return c.json({ error: 'unauthorized' }, 401)
    c.set('account', account)
    await next()
  })

  // ---- Accounts ----
  const addressOf = (c: Context) => (serverless
    ? c.req.header('x-real-ip') // Set by the host itself, a visitor cannot forge it.
    : (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress) ?? ''
  app.post('/api/login', async c => {
    const body = z.object({ login: z.string().trim().toLowerCase().max(100), password: z.string().max(200) }).parse(await c.req.json())
    const result = await accounts.login(body.login, body.password, addressOf(c))
    if ('error' in result) return c.json(result, result.error === 'wrong_login' ? 401 : 429)
    // Scripts on the page cannot read the cookie, and other sites cannot send it with their requests.
    setCookie(c, SESSION_COOKIE, result.token, { httpOnly: true, secure: !isLoopback(new URL(c.req.url).hostname), sameSite: 'Lax', path: '/', maxAge: SESSION_DAYS * 86_400 })
    return c.json({ ok: true })
  })
  app.post('/api/logout', async c => {
    await accounts.logout(getCookie(c, SESSION_COOKIE) ?? '')
    deleteCookie(c, SESSION_COOKIE, { path: '/' })
    return c.json({ ok: true })
  })
  app.get('/api/me', c => c.json({ ...c.var.account, local: !requireLogin }))
  app.post('/api/password', async c => {
    const body = z.object({ current: z.string().max(200), next: newPassword }).parse(await c.req.json())
    if (!await accounts.checkPassword(c.var.account.id, body.current)) return c.json({ error: 'wrong_password' }, 403)
    await accounts.setPassword(c.var.account.id, body.next, getCookie(c, SESSION_COOKIE))
    return c.json({ ok: true })
  })

  app.use('/api/users/*', async (c, next) => (c.var.account.isAdmin ? next() : c.json({ error: 'forbidden' }, 403)))
  app.get('/api/users', async c => c.json(await accounts.list()))
  app.post('/api/users', async c => {
    const { login } = z.object({ login: loginName }).parse(await c.req.json())
    const created = await accounts.create(login)
    return created ? c.json(created, 201) : c.json({ error: 'login_taken' }, 409)
  })
  // The owner is changed on the account page or with `npm run account`, so nobody can lock the owner out here.
  const otherAccount = async (id: string) => { const own = toId(id); return own !== null && own !== OWNER_ID ? accounts.get(own) : null }
  app.put('/api/users/:id', async c => {
    const body = z.object({ active: z.boolean(), dailyBudgetUsd: z.number().min(0).max(1000).nullable() }).parse(await c.req.json())
    const account = await otherAccount(c.req.param('id'))
    if (!account) return c.json({ error: 'not_found' }, 404)
    await accounts.update(account.id, body)
    return c.json(await accounts.get(account.id))
  })
  app.post('/api/users/:id/password', async c => {
    const account = await otherAccount(c.req.param('id'))
    if (!account) return c.json({ error: 'not_found' }, 404)
    const password = randomPassword()
    await accounts.setPassword(account.id, password)
    return c.json({ account, password })
  })

  const aiFailure = (error: unknown) => {
    const { code, message } = toAiError(error)
    console.error(`AI request failed: ${code}: ${message}`)
    return { body: { error: code }, status: AI_STATUS[code] }
  }
  const findQuestion = (id: string, language: Lang, userId: number) => { const own = toId(id); return own === null ? null : store.for(userId).get(own, language) }

  app.get('/api/status', async c => c.json(await ai.for(c.var.account).status()))
  app.get('/api/companies', async c => c.json(await store.companies()))
  app.get('/api/companies/:name/briefs', async c => c.json(await store.briefs(c.req.param('name'), lang.parse(c.req.query('lang')))))

  app.get('/api/target', async c => c.json(await store.setting<Target>(`target:${c.var.account.id}`)))
  app.put('/api/target', async c => {
    const target = targetBody.parse(await c.req.json())
    await store.saveSetting(`target:${c.var.account.id}`, target)
    return c.json(target)
  })

  app.get('/api/lessons', async c => c.json(await store.setting<LessonDays>(`lessons:${c.var.account.id}`)))
  app.put('/api/lessons', async c => {
    const days = lessonsBody.parse(await c.req.json())
    await store.saveSetting(`lessons:${c.var.account.id}`, days)
    return c.json(days)
  })

  // ---- Questions ----
  app.get('/api/questions', async c => {
    const query = listQuery.parse(c.req.query())
    return c.json(await store.for(c.var.account.id).list({ ...query, dueOnly: query.due === '1' }, query.lang))
  })
  app.get('/api/questions/:id', async c => {
    const language = lang.parse(c.req.query('lang'))
    const question = await findQuestion(c.req.param('id'), language, c.var.account.id)
    if (!question) return c.json({ error: 'not_found' }, 404)
    return c.json({ question, guide: await store.guide(question.id, language) })
  })
  app.post('/api/questions/:id/review', async c => {
    const body = z.object({ success: z.boolean(), lang }).parse(await c.req.json())
    const question = await findQuestion(c.req.param('id'), body.lang, c.var.account.id)
    if (!question) return c.json({ error: 'not_found' }, 404)
    const own = store.for(c.var.account.id)
    await own.review(question.id, body.success)
    return c.json(await own.get(question.id, body.lang))
  })

  // Two clicks on the same button must not pay for the same guide twice.
  const guidesInProgress = new Map<string, ReturnType<typeof createGuide>>()
  app.post('/api/questions/:id/guide', async c => {
    const body = z.object({ lang }).parse(await c.req.json())
    const question = await findQuestion(c.req.param('id'), body.lang, c.var.account.id)
    if (!question) return c.json({ error: 'not_found' }, 404)
    // Another person may have ordered it since this page was opened.
    const stored = await store.guide(question.id, body.lang)
    if (stored) return c.json(stored)
    const key = `${question.id}:${body.lang}`
    try {
      let pending = guidesInProgress.get(key)
      if (!pending) {
        pending = createGuide(ai.for(c.var.account), question, body.lang).finally(() => guidesInProgress.delete(key))
        guidesInProgress.set(key, pending)
      }
      const guide = await pending
      await store.saveGuide(question.id, body.lang, guide)
      return c.json(guide)
    } catch (error) {
      const failure = aiFailure(error)
      return c.json(failure.body, failure.status)
    }
  })

  // ---- AI search: runs in the background, so leaving the page does not lose a paid search ----
  const live = new Map<number, { events: SearchEvent[]; listeners: Set<() => void>; stop: AbortController }>()
  const starting = new Set<number>()
  const readRuns = async (userId: number, id: number | null = null): Promise<SearchRun[]> => {
    if (serverless) {
      await db.query("UPDATE searches SET status = 'failed', error = 'interrupted' WHERE status = 'running' AND started_at < now() - $1 * interval '1 millisecond'", [serverless.limitMs + 30_000])
    }
    const rows = await db.query<SearchRow>('SELECT * FROM searches WHERE user_id = $2 AND ($1::int IS NULL OR id = $1) ORDER BY id DESC LIMIT 20', [id, userId])
    return rows.map(row => ({
      id: row.id, company: row.company, role: row.role, level: row.level, months: row.months, status: row.status, error: row.error,
      found: row.found, added: row.added, rejected: row.rejected, costUsd: row.cost_usd, startedAt: row.started_at,
    }))
  }
  // Searches live in this process, so whatever is still marked as running died with the previous one.
  if (!serverless) await db.query("UPDATE searches SET status = 'failed', error = 'interrupted' WHERE status = 'running'")

  app.get('/api/searches', async c => c.json(await readRuns(c.var.account.id)))
  app.post('/api/searches', async c => {
    const body = searchBody.parse(await c.req.json())
    const userId = c.var.account.id
    if (starting.has(userId)) return c.json({ error: 'busy' }, 409)
    starting.add(userId)
    try {
      const running = (await readRuns(userId)).find(run => run.status === 'running')
      if (running) return c.json({ error: 'busy', id: running.id }, 409)
      const [row] = await db.query<{ id: number }>('INSERT INTO searches (company, role, level, months, user_id) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [body.company, body.role, body.level, body.months, userId])
      const { id } = row!
      const job = { events: [] as SearchEvent[], listeners: new Set<() => void>(), stop: new AbortController() }
      live.set(id, job)
      const emit = (event: SearchEvent) => { job.events.push(event); for (const wake of job.listeners) wake() }
      // The stop button may reach another copy of the app, so the shared database is checked as well.
      const watch = setInterval(() => {
        db.query('SELECT 1 FROM searches WHERE id = $1 AND status = $2', [id, 'running'])
          .then(rows => { if (!rows.length) job.stop.abort() }, () => {})
      }, 5000)
      const run = async () => {
        try {
          const signal = serverless ? AbortSignal.any([job.stop.signal, AbortSignal.timeout(serverless.limitMs)]) : job.stop.signal
          const result = await research(ai.for(c.var.account), store, { ...body, quick: Boolean(serverless) }, emit, signal)
          await db.query("UPDATE searches SET status = 'done', found = $1, added = $2, rejected = $3, cost_usd = $4 WHERE id = $5 AND status = 'running'",
            [result.found, result.added, result.rejected, result.cost, id])
        } catch (error) {
          const late = serverless && Date.now() - Date.parse(started!.startedAt) >= serverless.limitMs
          const code = job.stop.signal.aborted ? 'cancelled' : late ? 'too_long' : aiFailure(error).body.error
          await db.query("UPDATE searches SET status = 'failed', error = $1 WHERE id = $2 AND status = 'running'", [code, id])
        } finally {
          clearInterval(watch)
        }
      }
      const [started] = await readRuns(userId, id)
      const work = run()
        .then(() => readRuns(userId, id))
        .then(([finished]) => emit({ type: 'finished', run: finished! }))
        .catch(error => {
          console.error(error)
          emit({ type: 'finished', run: { ...started!, status: 'failed', error: 'failed' } })
        })
        .finally(() => live.delete(id))
      serverless?.keepAlive(work)
      return c.json(started, 202)
    } finally {
      starting.delete(userId)
    }
  })
  app.post('/api/searches/:id/cancel', async c => {
    const id = toId(c.req.param('id'))
    if (id === null || !(await readRuns(c.var.account.id, id)).length) return c.json({ error: 'not_found' }, 404)
    live.get(id)?.stop.abort()
    await db.query("UPDATE searches SET status = 'failed', error = 'cancelled' WHERE id = $1 AND status = 'running'", [id])
    return c.json({ ok: true })
  })
  app.get('/api/searches/:id/events', async c => {
    const id = toId(c.req.param('id'))
    if (id === null) return c.json({ error: 'not_found' }, 404)
    const job = live.get(id)
    const [run] = await readRuns(c.var.account.id, id)
    if (!run) return c.json({ error: 'not_found' }, 404)
    return streamSSE(c, async stream => {
      // Another copy of the app does the work: report only the result, straight from the database.
      let current = run
      while (!job && current.status === 'running' && !stream.aborted) {
        await stream.sleep(2000)
        current = (await readRuns(c.var.account.id, id))[0]!
        await stream.write(': keep-alive\n\n')
      }
      if (!job) return void await stream.writeSSE({ data: JSON.stringify({ type: 'finished', run: current }) })
      let sent = 0
      while (!stream.aborted) {
        while (sent < job.events.length) {
          const event = job.events[sent++]!
          await stream.writeSSE({ data: JSON.stringify(event) })
          if (event.type === 'finished') return
        }
        await new Promise<void>(resolve => {
          const wake = () => { clearTimeout(timer); job.listeners.delete(wake); resolve() }
          const timer = setTimeout(wake, 15_000)
          job.listeners.add(wake)
        })
        if (sent === job.events.length) await stream.write(': keep-alive\n\n')
      }
    })
  })

  // ---- Mock interviews ----
  const OPENING = {
    ru: (title: string, prompt: string) => `Здравствуйте! Сегодня разберём такую задачу: **${title}**.\n\n${prompt}\n\nС чего начнёте? Можете сначала задать уточняющие вопросы.`,
    en: (title: string, prompt: string) => `Hi! Today's problem is **${title}**.\n\n${prompt}\n\nHow would you start? Feel free to ask clarifying questions first.`,
    ko: (title: string, prompt: string) => `안녕하세요! 오늘의 문제는 **${title}**입니다.\n\n${prompt}\n\n어떻게 시작하시겠어요? 먼저 요구사항을 질문하셔도 됩니다.`,
  }
  const readMocks = async (userId: number, id: number | null = null): Promise<MockSession[]> => {
    const rows = await db.query<MockRow>(`
      SELECT m.*, coalesce((SELECT json_agg(json_build_object('role', s.role, 'content', s.content) ORDER BY s.id)
        FROM mock_messages s WHERE s.mock_id = m.id AND $1::int IS NOT NULL), '[]') AS messages
      FROM mocks m WHERE m.user_id = $2 AND ($1::int IS NULL OR m.id = $1) ORDER BY m.id DESC LIMIT 50`, [id, userId])
    const questions = new Map<string, Question>()
    await Promise.all(LANGS.map(async language => {
      const ids = rows.filter(row => row.lang === language).map(row => row.question_id)
      if (ids.length) for (const question of await store.for(userId).byIds(ids, language)) questions.set(`${language}:${question.id}`, question)
    }))
    return rows.map(row => ({
      id: row.id, question: questions.get(`${row.lang}:${row.question_id}`)!, lang: row.lang,
      startedAt: row.started_at, finishedAt: row.finished_at, messages: row.messages, scorecard: row.scorecard,
    }))
  }
  const readMock = async (userId: number, id: string): Promise<MockSession | null> => { const own = toId(id); return own === null ? null : (await readMocks(userId, own))[0] ?? null }
  const busyMocks = new Set<number>()

  // The list leaves the conversations out; they are loaded when a session is opened.
  app.get('/api/mocks', async c => c.json(await readMocks(c.var.account.id)))
  app.get('/api/mocks/:id', async c => {
    const mock = await readMock(c.var.account.id, c.req.param('id'))
    return mock ? c.json(mock) : c.json({ error: 'not_found' }, 404)
  })
  app.post('/api/mocks', async c => {
    const body = z.object({ questionId: z.number().int().min(1).max(999_999_999), lang }).parse(await c.req.json())
    const question = await store.get(body.questionId, body.lang)
    if (!question) return c.json({ error: 'not_found' }, 404)
    // Without the AI nobody would answer in the new interview.
    if (!ai.configured) return c.json({ error: 'no_key' }, 503)
    const id = await db.transaction(async tx => {
      const [row] = await tx.query<{ id: number }>('INSERT INTO mocks (question_id, lang, user_id) VALUES ($1,$2,$3) RETURNING id', [question.id, body.lang, c.var.account.id])
      await tx.query("INSERT INTO mock_messages (mock_id, role, content) VALUES ($1, 'assistant', $2)", [row!.id, OPENING[body.lang](question.title, question.prompt)])
      return row!.id
    })
    return c.json(await readMock(c.var.account.id, String(id)), 201)
  })
  app.post('/api/mocks/:id/messages', async c => {
    const { content } = z.object({ content: z.string().trim().min(1).max(20_000) }).parse(await c.req.json())
    const mock = await readMock(c.var.account.id, c.req.param('id'))
    if (!mock) return c.json({ error: 'not_found' }, 404)
    if (mock.finishedAt) return c.json({ error: 'finished' }, 409)
    if (busyMocks.has(mock.id)) return c.json({ error: 'busy' }, 409)
    busyMocks.add(mock.id)
    return streamSSE(c, async stream => {
      const abort = new AbortController()
      stream.onAbort(() => abort.abort())
      try {
        const reply = await interviewerTurn(ai.for(c.var.account), mock.question, mock.lang, [...mock.messages, { role: 'user', content }],
          delta => void stream.writeSSE({ data: JSON.stringify({ type: 'text', text: delta }) }), abort.signal)
        // Both turns are stored together, so a failed request can simply be sent again.
        await db.query("INSERT INTO mock_messages (mock_id, role, content) VALUES ($1, 'user', $2), ($1, 'assistant', $3)", [mock.id, content, reply])
        await stream.writeSSE({ data: JSON.stringify({ type: 'done' }) })
      } catch (error) {
        await stream.writeSSE({ data: JSON.stringify({ type: 'error', error: aiFailure(error).body.error }) })
      } finally {
        busyMocks.delete(mock.id)
      }
    })
  })
  app.post('/api/mocks/:id/finish', async c => {
    const mock = await readMock(c.var.account.id, c.req.param('id'))
    if (!mock) return c.json({ error: 'not_found' }, 404)
    if (mock.scorecard) return c.json(mock)
    if (!mock.messages.some(message => message.role === 'user')) return c.json({ error: 'empty' }, 409)
    if (busyMocks.has(mock.id)) return c.json({ error: 'busy' }, 409)
    busyMocks.add(mock.id)
    try {
      const minutes = Math.max(1, Math.round((Date.now() - Date.parse(mock.startedAt)) / 60_000))
      const scorecard = await scoreMock(ai.for(c.var.account), mock.question, mock.lang, mock.messages, minutes)
      await db.query('UPDATE mocks SET finished_at = now(), scorecard = $1 WHERE id = $2', [JSON.stringify(scorecard), mock.id])
      await store.for(c.var.account.id).review(mock.question.id, scorecard.verdict === 'hire' || scorecard.verdict === 'strong_hire')
      return c.json(await readMock(c.var.account.id, String(mock.id)))
    } catch (error) {
      const failure = aiFailure(error)
      return c.json(failure.body, failure.status)
    } finally {
      busyMocks.delete(mock.id)
    }
  })

  // ---- Assistant ----
  const CHAT_SHOWN = 60
  const CHAT_REMEMBERED = 16
  const busyChats = new Set<number>()
  const readChat = async (userId: number) => (await db.query<ChatMessage>('SELECT role, content, drawings FROM chat_messages WHERE user_id = $1 ORDER BY id DESC LIMIT $2', [userId, CHAT_SHOWN])).reverse()
  app.get('/api/chat', async c => c.json({ messages: await readChat(c.var.account.id), configured: ai.configured, provider: ai.provider.name } satisfies ChatState))
  app.post('/api/chat/clear', async c => {
    await db.query('DELETE FROM chat_messages WHERE user_id = $1', [c.var.account.id])
    return c.json({ ok: true })
  })
  app.post('/api/chat', async c => {
    const body = z.object({ content: z.string().trim().min(1).max(4000), lang, questionId: z.number().int().min(1).max(999_999_999).nullable().default(null), about: z.string().trim().max(2000).default(''), /** Which drawing is on the canvas, counted from the newest */ drawing: z.number().int().min(0).max(200).default(0) }).parse(await c.req.json())
    const account = c.var.account
    if (busyChats.has(account.id)) return c.json({ error: 'busy' }, 409)
    busyChats.add(account.id)
    return streamSSE(c, async stream => {
      const abort = new AbortController()
      stream.onAbort(() => abort.abort())
      const send = (event: object) => stream.writeSSE({ data: JSON.stringify(event) })
      try {
        const own = store.for(account.id)
        const [history, open] = await Promise.all([readChat(account.id), body.questionId ? own.get(body.questionId, body.lang) : null])
        const canvas = history.flatMap(message => message.drawings).at(-1 - body.drawing) ?? null
        const reply = await tutorTurn(ai.for(account), own, body.lang, [...history.slice(-CHAT_REMEMBERED), { role: 'user', content: body.content }], { open, about: body.about, canvas }, event => void send(event), abort.signal)
        // Both turns are stored together, so a failed request can simply be sent again.
        await db.query("INSERT INTO chat_messages (user_id, role, content, drawings) VALUES ($1, 'user', $2, '[]'), ($1, 'assistant', $3, $4)", [account.id, body.content, reply.content, JSON.stringify(reply.drawings)])
        await send({ type: 'done' })
      } catch (error) {
        await send({ type: 'error', error: aiFailure(error).body.error })
      } finally {
        busyChats.delete(account.id)
      }
    })
  })

  const jobs = new JobStore(db, vacancies)
  noteRoutes(app, { db, jobs, ai, aiFailure })
  jobRoutes(app, { jobs, ai, keepAlive: serverless?.keepAlive ?? (() => {}), aiFailure, toId })

  app.all('/api/*', c => c.json({ error: 'not_found' }, 404))
  const dist = path.join(ROOT, 'dist')
  app.use('/assets/*', async (c, next) => { await next(); if (c.req.path.startsWith('/assets/worker-')) c.res.headers.set('content-security-policy', WORKER_POLICY) })
  if (existsSync(dist)) app.use('/*', compress(), serveStatic({ root: path.relative(process.cwd(), dist) || '.' }))
  return app
}

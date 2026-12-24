// Starts the real site on a free port with an in-memory database and a simulated AI, and drives it with the installed Chrome.
import type { DesignReview } from '../../src/shared/design.ts'
import type { StoryIdea, StoryReview } from '../../src/shared/story.ts'
import { createHash, randomBytes } from 'node:crypto'
import { serve } from '@hono/node-server'
import type Anthropic from '@anthropic-ai/sdk'
import { chromium, type Browser, type Page } from 'playwright-core'
import { createApp } from '../../src/server/app.ts'
import { Ai, claude } from '../../src/server/ai/client.ts'
import { Accounts, OWNER_ID } from '../../src/server/auth.ts'
import { openDb } from '../../src/server/db.ts'
import type { Fetch } from '../../src/server/jobs/sources.ts'
import { QuestionStore } from '../../src/server/questions.ts'
import { seed } from '../../src/server/seed.ts'
import { tidyScene, type SceneInput } from '../../src/shared/scene.ts'
import type { Guide, Lang } from '../../src/shared/types.ts'
import { usage } from '../helpers.ts'

export const LOGIN = 'tester'
export const PASSWORD = 'tester-password'

const LONG = 'Balancer with a very long name and averyveryverylongunbreakablewordinsideit'
const step = (title: string, text: string, ...moments: SceneInput['steps'][number]['moments']) => ({ title, text, moments })
const PAYMENT: SceneInput = {
  title: 'Payment',
  parts: [['client', 'Client', 'phone', 0, 0], ['api', 'API', 'server', 1, 0], ['queue', 'Queue', 'queue', 2, 0], ['db', 'Database', 'db', 1, 1], ['long', LONG, 'box', 2, 1]].map(([id, name, picture, column, row]) => ({ id, name, picture, column, row }) as SceneInput['parts'][number]),
  steps: [
    step('Request', 'The client sends a request through a load balancer.', { say: 'The client pays $20.', from: 'client', to: 'api', label: 'POST /pay' }, { say: 'The API stores it.', from: 'api', to: 'db', label: '$20', changes: [{ part: 'db', data: [{ name: 'order 7', value: '$20', tone: 'ok' }], load: 40 }], counters: [{ name: 'Answer in', value: '80 ms' }] }),
    step('Load', 'Ten times more people come.', { say: 'The queue fills up.', traffic: [{ from: 'client', to: 'api', amount: 6 }], changes: [{ part: 'queue', waiting: 20 }, { part: 'long', status: 'a status that is far too long' }] }),
    step('Failure', 'The database does not answer.', { say: 'The database is down.', from: 'api', to: 'db', label: 'timeout 30 s', tone: 'fail', changes: [{ part: 'db', down: true, tone: 'fail' }] }),
  ],
}
const GUIDE_INPUT = {
  goal: 'Clear requirements first', clarify: [{ question: 'How many users?', why: 'It sets the scale' }], scene: PAYMENT,
  estimates: [{ label: 'Requests', formula: '1000000 / 86400', result: '12/s' }], sections: [{ title: 'API', body: 'POST /pay\nGET /pay/:id' }],
  frames: [{ caption: 'Start with an empty window', rows: [{ label: 'Input', cells: Array.from({ length: 24 }, (_, index) => ({ value: String(index * 1000), tone: 'idle' as const })) }, { label: 'Result', cells: [] }] }],
  code: { language: 'python', source: 'def pay(amount):\n    return "a very long line that has to scroll inside its own box and not widen the page at all"', time: 'O(n)', space: 'O(1)' },
  mistakes: ['No numbers'], followups: [{ question: 'What if the queue dies?', answer: 'Retry from the outbox.' }], script: 'First I would clarify the scale.',
}
export const GUIDE: Guide = { ...GUIDE_INPUT, scene: tidyScene(PAYMENT) }
const CARD = { scores: [{ skill: 'Requirements', score: 3, evidence: 'Asked about users' }, { skill: 'Failures', score: 1, evidence: 'Never came up' }], verdict: 'borderline', summary: 'Good start', strengths: ['Clear speech'], gaps: [{ gap: 'No numbers', fix: 'Estimate first' }] }
const FOUND = {
  process: 'Three rounds', rounds: [{ name: 'Phone', detail: 'Coding' }, { name: 'Onsite', detail: 'System design' }], advice: ['Ask questions'],
  questions: [{ title: 'Design a transfer limit service', prompt: 'Limits per day', category: 'system_design', round: 'Onsite', role: 'Backend Engineer', level: 'Senior', topics: ['payments'], reported_at: new Date().toISOString().slice(0, 7), source_url: 'https://forum.test/toss', evidence: 'report' }],
}
const PAGE = { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://forum.test/toss', title: 'Toss interview', encrypted_content: 'x' }] }

const SEARCH_FRAMES = { title: 'Binary search', frames: [1, 2].map(left => ({ caption: `The window starts at ${left}`, rows: [{ label: 'Array', cells: [3, 5, 7, 9].map((value, index) => ({ value: String(value), tone: index === left ? 'active' : 'idle' })) }] })) }

const STORY_REVIEW: StoryReview = { verdict: 'Interviewers will remember the index.', fixes: [{ part: 'result', problem: 'There is no number.', ask: 'How long did the page take before?' }], followups: ['Why not a cache?'] }
const DESIGN_REVIEW: DesignReview = { covered: [1, 3, 99], comment: 'The numbers are clear, the peak is missing.', ask: 'What happens on a sale day?' }
const STORY_IDEAS: StoryIdea[] = [{ title: 'Faster REST API', quote: 'Built REST APIs with Node.js, TypeScript and PostgreSQL', ask: 'What was slow before you changed it?', themes: ['proud', 'tradeoff'] }, { title: 'Invented', quote: 'Led a team of twenty engineers', ask: 'Who?', themes: ['initiative'] }]
const CV_FACTS = { company: 'Example Mobility', title: 'Backend Developer', since: '2024-06', school: 'Example University', degree: "Bachelor's Degree", discipline: 'Computer Science' }
/** Answers every question of a form: the first option of a list, or a sentence. */
function filledIn(messages: { content: unknown }[]) {
  const prompt = JSON.stringify(messages[0]!.content), text = typeof messages[0]!.content === 'string' ? messages[0]!.content : (messages[0]!.content as { text: string }[]).map(part => part.text).join('')
  if (/Karimov|example\.com|1234-5678/i.test(prompt)) throw new Error('the AI got contacts from the CV')
  const questions = JSON.parse(/<questions>\n([\s\S]+)\n<\/questions>/.exec(text)![1]!) as { n: number; question: string; options?: string[] }[]
  return questions.map(({ n, question, options }) => ({ n, ...(/programming languages/.test(question) ? { answer: ['JavaScript, TypeScript'], quote: 'JavaScript, TypeScript' } : { answer: /leave this/i.test(question) ? [] : [options?.[0] ?? 'I build Node.js services and want to work on yours.'], quote: '' }) }))
}

/** The interviewer of a coding problem finds the fact that shares the most words with the question. */
function interviewer(messages: { content: unknown }[]) {
  const content = messages[0]!.content, text = typeof content === 'string' ? content : (content as { text: string }[]).map(part => part.text).join('')
  const question = /<question>\n([\s\S]*)\n<\/question>/.exec(text)![1]!, facts = /<facts>\n([\s\S]*)\n<\/facts>/.exec(text)![1]!.split('\n')
  if (/hash map|хеш/i.test(question)) return { about: 'solution', facts: [], answer: '' }
  if (/weather|погод/i.test(question)) return { about: 'other', facts: [], answer: '' }
  const found = facts.findIndex(fact => (/long|длин/i.test(question) ? /How long/ : /zero|нул/i.test(question) ? /zero/ : /empty|пуст/i.test(question) ? /empty/ : /^never$/).test(fact))
  return { about: 'task', facts: found < 0 ? [] : [found + 1], answer: found < 0 ? 'Assume whatever is simplest.' : '' }
}

type Block = { type: string; text?: string; name?: string; id?: string; input?: unknown }
const says = (text: string): Block[] => [{ type: 'text', text }]
const calls = (name: string, input: unknown): Block[] => [{ type: 'tool_use', id: 'c1', name, input }]
/** The study assistant: draws when it is asked to draw, looks into the database when a company is named. */
function assistant(messages: { role: string; content: string | { type: string; text?: string; content?: string }[] }[]): Block[] {
  const last = messages.at(-1)!.content
  const parts = typeof last === 'string' ? [{ type: 'text', text: last, content: undefined }] : last
  const result = parts.find(part => part.type === 'tool_result')?.content
  if (result?.startsWith('{')) { const [first] = (JSON.parse(result) as { questions: { title: string; link: string }[] }).questions; return says(`Start with [${first!.title}](${first!.link}).`) }
  if (result) return says('The drawing shows it.')
  const question = parts[0]!.text ?? ''
  if (/Amazon/.test(question)) return calls('find_questions', { company: 'Amazon' })
  if (/Бинарный поиск/.test(question)) return calls('draw_algorithm', SEARCH_FRAMES)
  if (/Нарисуй|Не понял/.test(question)) return calls('draw_system', { ...PAYMENT, title: /проще/i.test(question) ? 'Simple payment' : 'Payment' })
  return says(`About: ${parts.map(part => part.text).join(' ').slice(0, 300)}`)
}
/** Answers by the kind of request, so screens can be used in any order. `ai.fail` makes the next request fail, `ai.delay` is the time of an answer. */
export const ai = { fail: false, delay: 30 }
const simulated = { beta: { messages: { stream(params: { system: string; messages: Parameters<typeof assistant>[0] }) {
  const handlers: Record<string, (value: unknown, snapshot?: unknown) => void> = {}
  const wait = (part: number) => new Promise(resolve => setTimeout(resolve, ai.delay * part))
  return {
    on(event: string, handler: (value: unknown, snapshot?: unknown) => void) { handlers[event] = handler; return this },
    async finalMessage() {
      if (ai.fail) { await wait(1); ai.fail = false; throw new Error('simulated failure') }
      const { system } = params
      const content: Block[] = system.includes('research real job-interview') ? [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'toss interview' } }, PAGE, ...says('dossier')]
        : system.includes('research dossier') ? says(JSON.stringify(FOUND)) : system.includes('prepare a candidate') ? says(JSON.stringify(GUIDE_INPUT)) : system.includes('grade a mock') ? says(JSON.stringify(CARD))
          : system.includes('checks one stage of a system design answer') ? says(JSON.stringify(DESIGN_REVIEW))
          : system.includes('reads a prepared answer') ? says(JSON.stringify(STORY_REVIEW)) : system.includes('remember real events') ? says(JSON.stringify({ ideas: STORY_IDEAS }))
          : system.includes('interviewer in a coding interview') ? says(JSON.stringify(interviewer(params.messages))) : system.includes('job application') ? says(JSON.stringify({ answers: filledIn(params.messages) })) : system.includes('copy facts from a CV') ? says(JSON.stringify(CV_FACTS))
          : system.includes('study assistant') ? assistant(params.messages) : says('How many **users** do you expect? `1000` or more?')
      const drawing = content.find(block => block.name === 'draw_system')?.input as SceneInput | undefined
      if (drawing) {
        // The model writes the parts first and then the steps; the page is told about it on the way.
        const drafts = [{ title: drawing.title, parts: drawing.parts.slice(0, 3) }, { ...drawing, steps: [] }, { ...drawing, steps: drawing.steps.slice(0, 2) }]
        for (const input of drafts) {
          await wait(1 / 3)
          handlers.streamEvent?.({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta' } }, { content: [{ type: 'tool_use', name: 'draw_system', input }] })
        }
      }
      await wait(drawing ? 1 / 3 : 1)
      for (const block of content) { handlers.contentBlock?.(block); if (block.type === 'text') handlers.text?.(block.text) }
      return { model: 'claude-opus-5-6', usage, container: null, stop_reason: content.some(block => block.type === 'tool_use') ? 'tool_use' : 'end_turn', content }
    },
  }
} } } }

export async function startSite(options: { vacancies?: Fetch } = {}) {
  const db = await openDb({ folder: null })
  const store = new QuestionStore(db)
  await seed(store)
  const accounts = new Accounts(db)
  await accounts.setLogin(OWNER_ID, LOGIN)
  await accounts.setPassword(OWNER_ID, PASSWORD)
  const app = await createApp({ db, store, ai: new Ai(db, claude(), 50, simulated as unknown as Anthropic), requireLogin: true, ...options })
  const server = await new Promise<{ url: string; close: () => void }>(resolve => {
    const listener = serve({ fetch: app.fetch, port: 0 }, info => resolve({ url: `http://localhost:${info.port}/`, close: () => { (listener as import('node:http').Server).closeAllConnections(); listener.close() } }))
  })
  const browser = await chromium.launch({ channel: process.env.E2E_BROWSER ?? 'chrome', headless: true, args: ['--use-fake-device-for-media-stream'] })
  /** A new person who is already signed in. Signing in itself is tested in account.e2e.ts; hashing a password here would only cost time. */
  const person = async (login: string) => {
    const token = randomBytes(32).toString('base64url')
    await db.query("WITH made AS (INSERT INTO users (login, password_hash, daily_budget_usd) VALUES ($1, '', 10) RETURNING id) INSERT INTO sessions (token_hash, user_id, expires_at) SELECT $2, id, now() + interval '1 day' FROM made", [login, createHash('sha256').update(token).digest('hex')])
    return stateFor(token)
  }
  const stateFor = (token: string): State => ({ cookies: [{ name: 'session', value: token, domain: 'localhost', path: '/', expires: Date.now() / 1000 + 86_400, httpOnly: true, secure: false, sameSite: 'Lax' }], origins: [] })
  return { db, store, accounts, browser, person, url: server.url, async stop() { await browser.close(); server.close(); await db.close() } }
}
export type State = Awaited<ReturnType<import('playwright-core').BrowserContext['storageState']>>
export type Site = Awaited<ReturnType<typeof startSite>>

/** A page that collects everything the browser complains about. Expected refusals of the API are not complaints. */
export async function openPage(browser: Browser, options: { width?: number; height?: number; state?: State; timezone?: string; motion?: boolean; /** What this visitor chose earlier; null for somebody new. Most checks look for the Russian texts. */ lang?: Lang | null } = {}) {
  const context = await browser.newContext({ viewport: { width: options.width ?? 1440, height: options.height ?? 900 }, reducedMotion: options.motion ? 'no-preference' : 'reduce', ...(options.state ? { storageState: options.state } : {}), ...(options.timezone ? { timezoneId: options.timezone } : {}) })
  if (options.lang !== null) await context.addInitScript(lang => { if (!location.protocol.startsWith('http')) return; const old = JSON.parse(localStorage.getItem('systemlab') ?? '{}'); if (!old.lang) localStorage.setItem('systemlab', JSON.stringify({ ...old, lang })) }, options.lang ?? 'ru')
  // Counts the requests that are still running, see settled().
  await context.addInitScript(() => {
    const counter = window as unknown as { running: number }
    const original = window.fetch
    counter.running = 0
    window.fetch = async (...args) => { counter.running++; try { return await original(...args) } finally { setTimeout(() => counter.running--, 0) } }
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  // Several browsers start at the same time, and the first page of each has to wait for its turn.
  page.setDefaultNavigationTimeout(25_000)
  const complaints: string[] = []
  page.on('pageerror', error => complaints.push(`page error: ${error.message}`))
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) complaints.push(`console: ${message.text()}`) })
  page.on('response', response => { if (response.status() >= 500 && !response.url().includes('/api/questions/') || response.status() === 404 && !response.url().includes('/api/')) complaints.push(`${response.status()} ${response.url()}`) })
  return { page, context, complaints }
}

export async function signIn(page: Page, url: string, login = LOGIN, password = PASSWORD) {
  await page.goto(url)
  await page.locator('[name=login]').fill(login)
  await page.locator('[name=password]').fill(password)
  await page.locator('.login .primary').click()
  await page.locator('.main-nav').waitFor()
}

/** Waits until the page has asked for everything it needs and has drawn it. */
export async function settled(page: Page) {
  await page.waitForFunction(() => (window as unknown as { running: number }).running === 0)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.waitForFunction(() => (window as unknown as { running: number }).running === 0)
}

/** A problem opens with the questions; the editor is its last step. */
export async function editor(page: Page) {
  await page.locator('.solve-steps, .cm-content').first().waitFor()
  const code = page.locator('.solve-steps button').nth(3)
  if (await code.count() && await code.getAttribute('aria-current') === null) await code.click()
  await page.locator('.cm-content').waitFor()
}
/** Replaces everything in the editor at once, as if pasted, and runs the tests. */
export async function solve(page: Page, code: string, language: 'JavaScript' | 'Python' = 'JavaScript') {
  await editor(page)
  if (await page.getByRole('button', { name: language, exact: true }).getAttribute('aria-pressed') !== 'true') {
    await page.getByRole('button', { name: language, exact: true }).click()
    await editor(page)
  }
  await page.locator('.cm-content').click()
  await page.keyboard.press('Control+a')
  await page.evaluate(text => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    document.querySelector('.cm-content')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  }, code)
  await page.keyboard.press('Control+Enter')
}

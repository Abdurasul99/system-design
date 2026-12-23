import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import Anthropic from '@anthropic-ai/sdk'
import { WORKER_POLICY } from '../../src/server/app.ts'
import { Ai, claude, costUsd } from '../../src/server/ai/client.ts'
import { urlKey, verify } from '../../src/server/ai/research.ts'
import { practiceFor } from '../../src/server/leetcode.ts'
import { countPatterns, PATTERNS } from '../../src/shared/patterns.ts'
import { sameQuestion } from '../../src/server/dedupe.ts'
import { monthsAgo } from '../../src/server/questions.ts'
import { ACCOUNTS, seed } from '../../src/server/seed.ts'
import type { CompanySummary, Guide, MockSession, Question, SearchEvent, SearchRun, Target } from '../../src/shared/types.ts'
import { events, GUIDE_PARTS, guideInput, guideReplies, sceneInput, setup, text, usage } from '../helpers.ts'

test('dedupe joins rewordings and keeps variants apart', async t => {
  for (const [a, b] of [['Design a rate limiter', 'Rate Limiter'], ['Number of Islands', 'Number of Island'], ['Design an online banking system', 'Online Banking']] as const) assert.ok(sameQuestion(a, b), `${a} = ${b}`)
  for (const [a, b] of [['Word Search', 'Word Search II'], ['Design a parking lot', 'Design a chat'], ['Design Twitter', 'Design Twitter ads billing'], ['3 Sum', '4 Sum']] as const) assert.ok(!sameQuestion(a, b), `${a} != ${b}`)
})

test('the seed has valid dates, links and no accidental merges', async t => {
  const { store, db } = await setup(t)
  const entries = ACCOUNTS.flatMap(account => account.questions.map(question => ({ account, question })))
  for (const { account, question } of entries) {
    assert.equal(new URL(account.url).protocol, 'https:')
    if (account.date) assert.match(account.date, /^2026-\d{2}(-\d{2})?$/)
    assert.ok(question[3] && question[4], question[2])
  }
  const distinct = new Set(entries.map(({ account, question }) => `${account.company}|${question[0]}|${question[2]}`))
  assert.equal((await store.list({}, 'ru')).length, distinct.size)
  await seed(store)
  assert.equal((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM reports'))[0]!.n, entries.length)
})

test('filters: Cyrillic text in any case, company, category, period and role', async t => {
  const { store } = await setup(t)
  assert.ok((await store.list({ text: 'ПАРКОВКУ' }, 'ru')).some(question => question.title === 'Design a parking lot'))
  assert.ok((await store.list({ company: 'uber', category: 'system_design' }, 'en')).every(question => question.company === 'Uber' && question.category === 'system_design'))
  assert.equal((await store.list({ text: "%' OR 1=1 --" }, 'en')).length, 0)
  await store.save({ company: 'Old', category: 'coding', title: 'Ancient task', prompts: { en: 'x' }, topics: [], report: { url: 'https://a.test/', siteTitle: 'a', reportedAt: '2019-01-01', evidence: 'report', role: 'SWE', level: '', round: '' } })
  assert.equal((await store.list({ company: 'Old', months: 12 }, 'en')).length, 0)
  assert.equal((await store.list({ company: 'Old' }, 'en')).length, 1)
  assert.ok((await store.list({ role: 'security' }, 'en')).length >= 1)
})

test('a repeated question gains a report instead of a duplicate', async t => {
  const { store } = await setup(t)
  const islands = (await store.list({ company: 'Capital One', text: 'banking' }, 'en'))[0]!
  assert.equal(islands.timesReported, 2)
  assert.equal(islands.lastReportedAt, '2026-11-30')
})

test('spaced repetition: success moves the review away, failure brings it back', async t => {
  const { store } = await setup(t)
  const { id } = (await store.list({}, 'en'))[0]!
  const now = new Date('2026-12-22T10:00:00Z')
  await store.review(id, true, now)
  assert.deepEqual([(await store.get(id, 'en'))!.status, (await store.get(id, 'en'))!.dueAt], ['learning', '2026-12-25T10:00:00.000Z'])
  await store.review(id, true, now)
  assert.equal((await store.get(id, 'en'))!.status, 'ready')
  await store.review(id, false, now)
  assert.deepEqual([(await store.get(id, 'en'))!.status, (await store.get(id, 'en'))!.dueAt], ['learning', '2026-12-23T10:00:00.000Z'])
})

test('month arithmetic does not overflow short months', async t => {
  assert.equal(monthsAgo(12, new Date('2026-12-22T00:00:00Z')), '2025-12-22')
  assert.equal(monthsAgo(1, new Date('2026-03-31T00:00:00Z')), '2026-02-28')
})

test('verification rejects made-up pages, stale, future and broken dates', async t => {
  const pages = new Map([[urlKey('https://www.site.test/post/?utm_source=x'), { url: 'https://site.test/post', title: 'Post' }]])
  const base = { title: 'Design X', prompt: 'p', category: 'system_design' as const, round: '', role: '', level: '', topics: [], evidence: 'report' as const }
  const check = (source_url: string, reported_at: string | null) => verify([{ ...base, source_url, reported_at }], pages, 12, new Date('2026-12-22T00:00:00Z')).accepted.length
  assert.equal(check('https://site.test/post/', '2026-05'), 1)
  assert.equal(check('https://site.test/post', null), 1)
  assert.equal(check('https://site.test/post', '2025-12'), 1)
  assert.equal(check('https://invented.test/post', '2026-05'), 0)
  assert.equal(check('https://site.test/post', '2024-05-01'), 0)
  assert.equal(check('https://site.test/post', '2027-01-01'), 0)
  assert.equal(check('https://site.test/post', 'May 2026'), 0)
  assert.equal(check('javascript:alert(1)', null), 0)
})

test('verification refuses sites that publish invented interviews, even when the search returned them', () => {
  const page = (url: string) => [urlKey(url), { url, title: 'Interview at Coupang' }] as const
  const urls = ['https://www.lockedinai.com/company-details/x', 'https://heynatively.com/companies/toss', 'https://notlockedinai.com/post']
  const found = urls.map(source_url => ({ source_url, reported_at: null, title: 'Design X', prompt: 'p', category: 'system_design' as const, round: '', role: '', level: '', topics: [], evidence: 'report' as const }))
  const { accepted, rejected } = verify(found, new Map(urls.map(page)), 12)
  assert.deepEqual([accepted.map(question => question.source_url), rejected], [['https://notlockedinai.com/post'], 2])
})

test('AI search: resumes a paused turn, streams progress, stores verified questions and cost', async t => {
  const page = { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://forum.test/toss', title: 'Toss interview', encrypted_content: 'x' }] }
  const today = new Date().toISOString().slice(0, 10)
  const question = { title: 'Design a transfer limit service', prompt: 'Спроектируй лимиты', category: 'system_design', round: 'Onsite', role: 'Backend', level: 'Senior', topics: ['payments'], reported_at: today, source_url: 'https://forum.test/toss', evidence: 'report' }
  const paused = { content: [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'toss 면접 후기' } }, page], stop_reason: 'pause_turn' }
  const { json, call, requests } = await setup(t, [
    paused, text('dossier'),
    text({ process: 'Два этапа', rounds: [{ name: 'Tech', detail: 'd' }], advice: [], questions: [question, { ...question, title: 'Invented', source_url: 'https://nowhere.test' }] }),
  ])
  const run = await json<SearchRun>('POST', '/api/searches', { company: 'Toss', role: 'Backend', lang: 'ru' })
  const seen = await events(await call('GET', `/api/searches/${run.id}/events`)) as SearchEvent[]
  assert.equal(seen.filter(event => event.type === 'query' && event.text === 'toss 면접 후기').length, 1)
  const last = seen.at(-1)!
  assert.ok(last.type === 'finished')
  assert.deepEqual([last.run.status, last.run.found, last.run.added, last.run.rejected], ['done', 1, 1, 1])
  assert.ok(Math.abs(last.run.costUsd - 3 * (0.004 + 0.02 + 0.01)) < 1e-9)
  assert.deepEqual(requests[1]!.messages[1], { role: 'assistant', content: paused.content })
  const [stored] = await json<Question[]>('GET', '/api/questions?company=Toss&lang=ru')
  assert.equal(stored!.sources[0]!.url, 'https://forum.test/toss')
  assert.equal((await json<{ process: string }[]>('GET', '/api/companies/toss/briefs?lang=ru'))[0]!.process, 'Два этапа')
})

test('AI search failure is reported and a later search can start', async t => {
  const { json, call } = await setup(t, [{ content: [], stop_reason: 'refusal' }])
  const run = await json<SearchRun>('POST', '/api/searches', { company: 'X', role: 'Y' })
  const last = (await events(await call('GET', `/api/searches/${run.id}/events`))).at(-1)
  assert.deepEqual([last.run.status, last.run.error], ['failed', 'refused'])
  const again = await json<SearchRun>('POST', '/api/searches', { company: 'X', role: 'Y' })
  assert.equal(again.status, 'running')
  await events(await call('GET', `/api/searches/${again.id}/events`))
})

test('guides: broken steps are dropped, a schema miss is retried, the result is cached', async t => {
  const scene = { ...sceneInput, steps: [...sceneInput.steps, { title: 'Empty', text: '', moments: [] }] }
  const { json, call, requests } = await setup(t, [text('{"goal":'), ...Array.from({ length: GUIDE_PARTS }, () => text({ ...guideInput, scene }))])
  assert.equal((await call('POST', '/api/questions/1/guide', { lang: 'ru' })).status, 200)
  assert.equal(requests.length, GUIDE_PARTS + 1)
  const { guide } = await json<{ guide: Guide }>('GET', '/api/questions/1?lang=ru')
  assert.deepEqual([guide.goal, guide.scene!.parts.length, guide.scene!.steps.length, guide.scene!.steps[0]!.moments[0]!.go], ['g', 2, 1, 'api>cache'])
  assert.equal((await json<{ guide: Guide | null }>('GET', '/api/questions/1?lang=en')).guide, null)
})

test('guides: when one part fails, nothing half-finished is stored and it can be drawn again', async t => {
  const { json, call } = await setup(t, [text(guideInput), new Error('network'), text(guideInput), ...guideReplies()])
  assert.ok((await call('POST', '/api/questions/1/guide', { lang: 'ru' })).status >= 500)
  assert.equal((await json<{ guide: Guide | null }>('GET', '/api/questions/1?lang=ru')).guide, null)
  assert.equal((await call('POST', '/api/questions/1/guide', { lang: 'ru' })).status, 200)
})

test('the daily budget stops new requests', async t => {
  const { call } = await setup(t, [...guideReplies(), ...guideReplies()], { budget: 0.01 })
  assert.equal((await call('POST', '/api/questions/1/guide', { lang: 'ru' })).status, 200)
  const refused = await call('POST', '/api/questions/2/guide', { lang: 'ru' })
  assert.deepEqual([refused.status, await refused.json()], [429, { error: 'budget' }])
  assert.equal(costUsd('unknown-model', usage as never), 0.008 + 0.04 + 0.01)
})

test('the daily budget: simultaneous requests cannot all pass the same check', async t => {
  const { call, requests } = await setup(t, [...guideReplies(), ...guideReplies(), ...guideReplies()], { budget: 0.01 })
  const answers = await Promise.all([1, 2, 3].map(id => call('POST', `/api/questions/${id}/guide`, { lang: 'ru' })))
  assert.deepEqual([answers.map(answer => answer.status).sort(), requests.length <= GUIDE_PARTS], [[200, 429, 429], true])
})

test('the daily budget: a stopped request keeps its reserve, one that was turned away costs nothing', async t => {
  const { db } = await setup(t)
  const cost = async (error: Error) => {
    const client = { beta: { messages: { stream: () => ({ on() { return this }, finalMessage: async () => { throw error } }) } } } as unknown as Anthropic
    await assert.rejects(new Ai(db, claude(), 5, client).stream('chat', { max_tokens: 10, messages: [] }))
    return (await db.query<{ cost_usd: number }>('SELECT cost_usd FROM ai_usage ORDER BY id DESC LIMIT 1'))[0]!.cost_usd
  }
  assert.deepEqual([await cost(new Anthropic.APIUserAbortError()), await cost(new Error('network'))], [0.2, 0])
})

test('mock interview: reply is stored, a failed turn is not, the scorecard updates progress', async t => {
  const card = { scores: [{ skill: 's', score: 9, evidence: 'e' }], verdict: 'hire', summary: '', strengths: [], gaps: [] }
  const { json, call } = await setup(t, [text('What scale?'), new Error('network'), text(card)])
  const mock = await json<MockSession>('POST', '/api/mocks', { questionId: 1, lang: 'ru' })
  assert.equal((await call('POST', `/api/mocks/${mock.id}/finish`, {})).status, 409)
  assert.deepEqual((await events(await call('POST', `/api/mocks/${mock.id}/messages`, { content: 'Hi' }))).map(event => event.type), ['text', 'done'])
  assert.equal((await events(await call('POST', `/api/mocks/${mock.id}/messages`, { content: 'Lost' }))).at(-1).type, 'error')
  assert.deepEqual((await json<MockSession>('GET', `/api/mocks/${mock.id}`)).messages.map(message => message.role), ['assistant', 'user', 'assistant'])
  const finished = await json<MockSession>('POST', `/api/mocks/${mock.id}/finish`, {})
  assert.equal(finished.scorecard!.scores[0]!.score, 4)
  assert.equal(finished.question.status, 'learning')
  assert.equal((await call('POST', `/api/mocks/${mock.id}/messages`, { content: 'More' })).status, 409)
})

test('access: foreign hosts, missing token, form posts and bad input are refused', async t => {
  const open = await setup(t)
  assert.equal((await open.app.request('http://evil.test/api/questions')).status, 403)
  // Code that somebody runs in the trainer must not read the account with `import`.
  assert.deepEqual(await Promise.all(['script', 'json', 'worker', 'empty', 'document'].map(async kind => (await open.app.request('http://localhost/api/me', { headers: { 'sec-fetch-dest': kind } })).status)), [403, 403, 403, 200, 200])
  assert.equal((await open.app.request('http://localhost/api/searches', { method: 'POST', body: 'company=x', headers: { 'content-type': 'text/plain' } })).status, 415)
  assert.equal((await open.call('POST', '/api/searches', { company: '', role: 'x' })).status, 400)
  assert.equal((await open.call('GET', '/api/questions/abc')).status, 404)
})

test('serverless: a search over the time limit fails, one from another copy is followed and can be stopped', async t => {
  const slow = await setup(t, [text('dossier')], { limitMs: 5 })
  const run = await slow.json<SearchRun>('POST', '/api/searches', { company: 'X', role: 'Y' })
  // The fake client ignores the signal, so only the stored state is compared with a stopped run.
  assert.ok(['too_long', 'failed'].includes((await events(await slow.call('GET', `/api/searches/${run.id}/events`))).at(-1).run.error))
  const { db, call, json } = await setup(t, [], { limitMs: 60_000 })
  await db.query("INSERT INTO searches (company, role, level, months, user_id) VALUES ('A','B','',12,1)")
  assert.equal((await call('POST', '/api/searches', { company: 'X', role: 'Y' })).status, 409)
  const following = call('GET', '/api/searches/1/events').then(events)
  await call('POST', '/api/searches/1/cancel', {})
  assert.equal((await following).at(-1).run.error, 'cancelled')
  await db.query("INSERT INTO searches (company, role, level, months, user_id, started_at) VALUES ('A','B','',12,1, now() - interval '1 hour')")
  assert.equal((await json<SearchRun[]>('GET', '/api/searches'))[0]!.error, 'interrupted')
})

test('LeetCode links, companies in common and patterns cover the stored questions', async t => {
  const { store } = await setup(t)
  const all = await store.list({}, 'en')
  const islands = all.find(question => question.company === 'Uber' && question.title === 'Number of Islands')!
  assert.deepEqual([islands.leetcode?.id, islands.leetcode?.same, islands.leetcode?.url, islands.alsoAt], [200, true, 'https://leetcode.com/problems/number-of-islands/', ['Amazon']])
  assert.deepEqual([practiceFor('Design a parking lot')?.same, practiceFor('Super Prime Cuts')], [false, null])
  assert.deepEqual(all.filter(question => !countPatterns([question]).length).map(question => question.title), [])
  assert.equal(new Set(PATTERNS.flatMap(pattern => pattern.topics)).size, PATTERNS.flatMap(pattern => pattern.topics).length)
})

test('companies: every one has its count, newest report and top patterns', async t => {
  const { json, store } = await setup(t)
  const companies = await json<CompanySummary[]>('GET', '/api/companies')
  const amazon = companies.find(entry => entry.name === 'Amazon')!
  const own = await store.list({ company: 'Amazon' }, 'en')
  assert.equal(amazon.total, own.length)
  assert.equal(Object.values(amazon.byCategory).reduce((sum, count) => sum + count, 0), own.length)
  assert.equal(amazon.latest, own.map(question => question.lastReportedAt ?? '').sort().at(-1))
  assert.deepEqual(amazon.patterns, countPatterns(own).slice(0, 3).map(pattern => pattern.id))
  assert.ok(companies.every((entry, index) => index === 0 || companies[index - 1]!.total >= entry.total))
})

test('the target keeps the time per day, and lessons are kept in the account', async t => {
  const { json } = await setup(t)
  assert.equal(await json('GET', '/api/lessons'), null)
  assert.equal((await json<Target>('PUT', '/api/target', { company: 'Toss', role: '', level: '', interviewDate: null, minutes: 90 })).minutes, 90)
  assert.equal((await json<Target>('PUT', '/api/target', { company: 'Toss', role: '', level: '', interviewDate: null })).minutes, 40)
  await json('PUT', '/api/lessons', { 28: '2026-12-23', 3: '' })
  assert.deepEqual(await json('GET', '/api/lessons'), { 3: '', 28: '2026-12-23' })
})

test('a review remembers when it was made', async t => {
  const { store } = await setup(t)
  const { id } = (await store.list({}, 'en'))[0]!
  assert.equal((await store.get(id, 'en'))!.reviewedAt, null)
  await store.review(id, true)
  assert.ok(Math.abs(Date.parse((await store.get(id, 'en'))!.reviewedAt!) - Date.now()) < 60_000)
})

test('the worker that runs code of people gets the same limits on both hosts', () => {
  assert.ok(readFileSync('scripts/vercel.mjs', 'utf8').includes(WORKER_POLICY))
  assert.doesNotMatch(WORKER_POLICY, /https?:|\*|data:|blob:/)
})

// The API together with a real (in-memory) PostgreSQL: wrong input, limits and simultaneous requests.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { createApp } from '../../src/server/app.ts'
import { Ai, claude } from '../../src/server/ai/client.ts'
import type { MockSession, Question } from '../../src/shared/types.ts'
import { events, GUIDE_PARTS, guideReplies, setup, text } from '../helpers.ts'

describe('wrong input never breaks the server', () => {
  // These requests change nothing, so one database serves them all.
  let site: Awaited<ReturnType<typeof setup>>
  before(async () => { site = await setup() })
  after(() => site.db.close())

  for (const [method, path, body, status] of [
    ['GET', '/api/questions/99999999999', undefined, 404], ['GET', '/api/questions/-1', undefined, 404], ['GET', '/api/searches/99999999999/events', undefined, 404],
    ['POST', '/api/searches/99999999999/cancel', {}, 404], ['GET', '/api/mocks/1e3', undefined, 404], ['POST', '/api/mocks', { questionId: 99999999999 }, 400], ['POST', '/api/mocks', { questionId: 5000 }, 404],
    ['POST', '/api/questions/1/review', {}, 400], ['PUT', '/api/target', { company: 'x'.repeat(81), role: '', level: '', interviewDate: null }, 400],
    ['PUT', '/api/target', { company: 'A', role: '', level: '', interviewDate: '2026-02-31' }, 400], ['PUT', '/api/target', { company: 'A', role: '', level: '', interviewDate: null, minutes: 5 }, 400],
    ['PUT', '/api/lessons', { first: '2026-12-01' }, 400], ['PUT', '/api/lessons', { 3: 'yesterday' }, 400], ['PUT', '/api/lessons', [], 400], ['POST', '/api/chat', { content: '   ' }, 400], ['POST', '/api/chat', { content: 'x', drawing: -1 }, 400], ['GET', '/api/questions?category=nonsense', undefined, 400], ['GET', '/api/questions?months=99', undefined, 400],
    ['GET', '/api/questions?text=%00', undefined, 400], ['GET', '/api/nope', undefined, 404], ['POST', '/api/users', { login: 'a b' }, 400], ['PUT', '/api/users/99999999999', { active: true, dailyBudgetUsd: 1 }, 404],
  ] as const) {
    test(`${method} ${path} ${body ? JSON.stringify(body).slice(0, 40) : ''} gives ${status}`, async () => {
      // Arrange
      const { call } = site
      // Act
      const response = await call(method, path, body)
      // Assert
      assert.equal(response.status, status)
      assert.equal(typeof (await response.json() as { error: string }).error, 'string')
    })
  }

  test('broken JSON gives 400', async () => {
    // Arrange
    const { app } = site
    // Act
    const response = await app.request('http://localhost/api/target', { method: 'PUT', body: '{"company":', headers: { 'content-type': 'application/json' } })
    // Assert
    assert.equal(response.status, 400)
  })
})

describe('the same thing twice', () => {
  test('parallel saves of one question store it once with both reports', async t => {
    // Arrange
    const { store } = await setup(t)
    const save = (url: string) => store.save({ company: 'Toss', category: 'coding', title: 'Two Sum', prompts: { en: 'x' }, topics: [], report: { url, siteTitle: 's', reportedAt: '2026-12-01', evidence: 'report', role: 'SWE', level: '', round: '' } })
    // Act
    await Promise.all([save('https://a.test/1'), save('https://a.test/2'), save('https://a.test/1')])
    // Assert
    const stored = await store.list({ company: 'toss' }, 'en')
    assert.deepEqual([stored.length, stored[0]!.timesReported], [1, 2])
  })

  test('two clicks on "draw" pay once', async t => {
    // Arrange
    const { call, requests } = await setup(t, guideReplies())
    // Act
    const answers = await Promise.all([call('POST', '/api/questions/1/guide', { lang: 'ru' }), call('POST', '/api/questions/1/guide', { lang: 'ru' })])
    // Assert
    assert.deepEqual([answers.map(answer => answer.status), requests.length], [[200, 200], GUIDE_PARTS])
  })

  test('a walkthrough that somebody already ordered is free', async t => {
    // Arrange
    const { call, requests } = await setup(t, guideReplies())
    await call('POST', '/api/questions/1/guide', { lang: 'ru' })
    // Act
    const again = await call('POST', '/api/questions/1/guide', { lang: 'ru' })
    // Assert
    assert.deepEqual([again.status, requests.length], [200, GUIDE_PARTS])
  })

  test('a second answer during a reply is refused', async t => {
    // Arrange
    const { call, json } = await setup(t, [text('Why?')])
    const mock = await json<MockSession>('POST', '/api/mocks', { questionId: 1, lang: 'en' })
    // Act
    const [first, second] = await Promise.all([call('POST', `/api/mocks/${mock.id}/messages`, { content: 'one' }), call('POST', `/api/mocks/${mock.id}/messages`, { content: 'two' })])
    // Assert
    assert.deepEqual([first.status, second.status].sort(), [200, 409])
    await Promise.all([first, second].filter(answer => answer.ok).map(events))
  })
})

describe('without an AI key', () => {
  test('an interview that nobody would lead is not started', async t => {
    // Arrange
    const saved = { ...process.env }
    for (const name of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_PROFILE']) delete process.env[name]
    t.after(() => { Object.assign(process.env, saved) })
    const { db, store } = await setup(t)
    const app = await createApp({ db, store, ai: new Ai(db, claude(), 5), requireLogin: false })
    // Act
    const response = await app.request('http://localhost/api/mocks', { method: 'POST', body: '{"questionId":1}', headers: { 'content-type': 'application/json' } })
    // Assert
    assert.deepEqual([response.status, await response.json()], [503, { error: 'no_key' }])
    assert.equal((await db.query('SELECT 1 FROM mocks')).length, 0)
  })
})

describe('languages', () => {
  let site: Awaited<ReturnType<typeof setup>>
  before(async () => { site = await setup() })
  after(() => site.db.close())

  for (const lang of ['ru', 'en', 'ko'] as const) {
    test(`every stored question has a text in ${lang}`, async () => {
      // Arrange
      const { json } = site
      // Act
      const list = await json<Question[]>('GET', `/api/questions?lang=${lang}`)
      // Assert
      assert.ok(list.length > 90)
      assert.deepEqual(list.filter(question => !question.prompt).map(question => question.title), [])
      if (lang !== 'ru') assert.deepEqual(list.filter(question => /[а-яё]/i.test(question.prompt)).map(question => question.title), [])
    })
  }
})

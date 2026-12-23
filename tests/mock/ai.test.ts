// The AI is replaced by scripted answers: no key, no money, the same result every time.
import assert from 'node:assert/strict'
import { describe, test, type TestContext } from 'node:test'
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { Ai, AiError, claude, toAiError } from '../../src/server/ai/client.ts'
import { interviewerTurn, scoreMock } from '../../src/server/ai/coach.ts'
import type { Db } from '../../src/server/db.ts'
import type { Question } from '../../src/shared/types.ts'
import { fakeClient, text, usage } from '../helpers.ts'

/** A database that only knows how much was spent. */
function setup(t: TestContext, replies: Parameters<typeof fakeClient>[0], spent = { all: 0, own: 0 }, ownLimit: number | null = null) {
  const query = t.mock.fn(async (sql: string, _values?: unknown[]) => (sql.startsWith('INSERT') ? [{ id: 1 }] : [spent]))
  const db = { query, transaction: (work: (tx: unknown) => unknown) => work({ query }) } as unknown as Db
  const { client, requests } = fakeClient(replies)
  const create = (own: Anthropic) => new Ai(db, claude(), 5, own, { id: 7, dailyBudgetUsd: ownLimit })
  /** What was written into the table of costs, in order: first the reserve, then what it really was. */
  const written = (start: 'INSERT' | 'UPDATE') => query.mock.calls.filter(call => call.arguments[0].startsWith(start)).map(call => call.arguments[1]!)
  const finalCost = () => {
    const last = query.mock.calls.at(-1)!.arguments, cost = last[1]![2] as number
    return last[0].includes('greatest') ? Math.max(cost, written('INSERT')[0]![2] as number) : cost
  }
  return { ai: create(client), create, written, finalCost, requests }
}
/** A model that breaks off: before the first word when there is no `begun`. */
const breaksOff = (error: Error, begun?: object) => ({ beta: { messages: { stream: () => ({ on() { return this }, currentMessage: begun, finalMessage: async () => { throw error } }) } } }) as unknown as Anthropic
const question = { company: 'Uber', category: 'coding', title: 'Islands', prompt: 'Count them', roles: ['Backend'], levels: [] } as unknown as Question
const has = (code: string) => (error: unknown) => error instanceof AiError && error.code === code
const schema = z.object({ ok: z.boolean() })
const ask = { system: 's', prompt: 'p', effort: 'low' as const }

describe('AI client with a mocked model', () => {
  test('every answer is paid for by the right account', async t => {
    // Arrange
    const { ai, written } = setup(t, [text('hi')])
    // Act
    await ai.stream('mock', { max_tokens: 10, messages: [] })
    // Assert
    const [reserve] = written('INSERT')
    assert.deepEqual([reserve![0], reserve![4], written('UPDATE')], ['mock', 7, [[1, 'claude-opus-5-6', 0.034]]])
  })

  const letters = { usage: { ...usage, output_tokens: 1 }, content: [{ type: 'text', text: 'a'.repeat(90_000) }] }
  for (const [name, error, begun, least, most] of [
    ['stopped before the first word', new Anthropic.APIUserAbortError(), undefined, 0.1, 0.5],
    ['stopped after a long answer', new Anthropic.APIUserAbortError(), letters, 0.6, 1],
    ['cut off by the network in the middle', new Error('terminated'), letters, 0.6, 1],
    ['refused by the service', Anthropic.APIError.generate(429, {}, 'slow down', new Headers()), undefined, 0, 0],
  ] as const) {
    test(`a request ${name} costs between $${least} and $${most}`, async t => {
      // Arrange
      const { create, finalCost } = setup(t, [])
      // Act
      await assert.rejects(create(breaksOff(error, begun)).stream('chat', { max_tokens: 10, messages: [] }))
      // Assert
      const cost = finalCost()
      assert.ok(cost >= least && cost <= most, `cost ${cost}`)
    })
  }

  for (const [name, spent, own] of [['the site', { all: 5, own: 0 }, null], ['the account', { all: 1, own: 1 }, 1]] as const) {
    test(`nothing is sent when ${name} has reached its limit`, async t => {
      // Arrange
      const { ai, requests } = setup(t, [text('hi')], spent, own)
      // Act
      const call = ai.stream('mock', { max_tokens: 10, messages: [] })
      // Assert
      await assert.rejects(call, has('budget'))
      assert.equal(requests.length, 0)
    })
  }

  for (const [reason, code] of [['refusal', 'refused'], ['max_tokens', 'incomplete'], ['schema_enforcement_failed', 'incomplete']] as const) {
    test(`stop reason "${reason}" is reported as "${code}" and still paid for`, async t => {
      // Arrange
      const { ai, written } = setup(t, [{ content: [], stop_reason: reason }])
      // Act
      const call = ai.stream('mock', { max_tokens: 10, messages: [] })
      // Assert
      await assert.rejects(call, has(code))
      assert.equal(written('UPDATE').at(-1)![2], 0.034)
    })
  }

  test('a broken JSON answer is asked for once more', async t => {
    // Arrange
    const { ai, requests } = setup(t, [text('{"ok":'), text({ ok: true })])
    // Act
    const { data } = await ai.json('guide', schema, ask)
    // Assert
    assert.deepEqual([data, requests.length], [{ ok: true }, 2])
  })

  test('two broken answers are an error, not an endless loop', async t => {
    // Arrange
    const { ai, requests } = setup(t, [text('no'), text('no'), text({ ok: true })])
    // Act
    const call = ai.json('guide', schema, ask)
    // Assert
    await assert.rejects(call, has('incomplete'))
    assert.equal(requests.length, 2)
  })

  test('the interviewer hears the whole conversation, starting with a user turn', async t => {
    // Arrange
    const { ai, requests } = setup(t, [text('Why?')])
    const heard: string[] = []
    // Act
    const reply = await interviewerTurn(ai, question, 'ru', [{ role: 'assistant', content: 'Hello' }, { role: 'user', content: 'BFS' }], delta => heard.push(delta))
    // Assert
    assert.deepEqual([reply, heard], ['Why?', ['Why?']])
    assert.deepEqual(requests[0]!.messages.map((message: { role: string }) => message.role), ['user', 'assistant', 'user'])
    assert.match(requests[0]!.system, /Speak Russian/)
  })

  test('scores outside the scale are pulled back into it', async t => {
    // Arrange
    const card = { scores: [{ skill: 'a', score: 9, evidence: '' }, { skill: 'b', score: -1, evidence: '' }], verdict: 'hire', summary: '', strengths: [], gaps: [] }
    const { ai } = setup(t, [text(card)])
    // Act
    const { scores } = await scoreMock(ai, question, 'en', [], 5)
    // Assert
    assert.deepEqual(scores.map(entry => entry.score), [4, 1])
  })

  const failure = (status: number, message: string) => Anthropic.APIError.generate(status, { error: { message } }, message, new Headers())
  for (const [error, code] of [
    [failure(401, 'invalid x-api-key'), 'bad_key'], [failure(429, 'slow down'), 'rate_limit'], [failure(500, 'oops'), 'unavailable'],
    [failure(400, 'Your credit balance is too low'), 'no_credits'], [failure(400, 'web search is not enabled'), 'web_disabled'], [new Error('Could not resolve authentication method'), 'no_key'], [new Error('?'), 'failed'],
  ] as const) {
    test(`service answer "${(error as Error).message}" means "${code}"`, () => {
      // Arrange: the error above
      // Act
      const result = toAiError(error)
      // Assert
      assert.equal(result.code, code)
    })
  }
})

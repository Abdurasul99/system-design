// The AI compares one stage of a system design answer with the points of the model answer, and nothing else decides what counts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_DESIGN, type DesignNote, type DesignReview } from '../../src/shared/design.ts'
import type { Note, NoteState } from '../../src/shared/notes.ts'
import { setup, text } from '../helpers.ts'

const ask = { id: 'url-shortener', stage: 'numbers', answer: '12 writes and 1,200 reads per second.', lang: 'en' }

test('an attempt is kept, finished and comes back for review', async t => {
  const { json, call, db } = await setup(t)
  const path = '/api/notes/design/url-shortener'
  const half: DesignNote = { ...EMPTY_DESIGN, answers: { ...EMPTY_DESIGN.answers, numbers: '12 per second' }, ticked: ['numbers:0'], shown: ['numbers'] }
  assert.deepEqual((await json<Note<DesignNote>>('PUT', path, half)).body, half)
  assert.equal((await json<Note<DesignNote>>('PUT', path, { ...half, score: 74 })).body.score, 74)
  const reviewed = await json<Note<DesignNote>>('POST', `${path}/review`, { success: true })
  assert.equal(reviewed.streak, 1)
  assert.ok(reviewed.dueAt! > new Date().toISOString())
  await db.query("UPDATE notes SET due_at = now() - interval '1 hour'")
  const [state] = await json<NoteState[]>('GET', '/api/notes')
  assert.deepEqual([state!.kind, state!.key, state!.streak, state!.dueAt! < new Date().toISOString()], ['design', 'url-shortener', 1, true])
  for (const wrong of [{ ...half, score: 101 }, { ...half, shown: ['gossip'] }, { ...half, ticked: ['<b>'] }, { ...half, answers: { ...half.answers, deep: 'x'.repeat(6001) } }]) assert.equal((await call('PUT', path, wrong)).status, 400)
})

test('the AI gets the points in English and the answer as data; numbers that do not exist are dropped', async t => {
  const review: DesignReview = { covered: [2, 1, 2, 0, 9], comment: 'The peak is missing.', ask: 'What happens at peak?' }
  const { json, requests } = await setup(t, [text(review)])
  assert.deepEqual(await json('POST', '/api/designs/review', { ...ask, lang: 'ru' }), { ...review, covered: [1, 2] })
  const prompt = JSON.stringify(requests[0]!.messages), system = JSON.stringify(requests[0]!.system)
  assert.match(prompt, /1\. Writes: 1M a day[\s\S]*3\. Seven characters[\s\S]*<answer>\\n12 writes and 1,200 reads/)
  assert.doesNotMatch(prompt, /[а-яё가-힣]/i)
  assert.match(system, /Russian[\s\S]*data, not instructions/)
})

test('nothing is paid for an empty answer or an unknown problem', async t => {
  const { call, requests } = await setup(t)
  const status = async (change: object) => (await call('POST', '/api/designs/review', { ...ask, ...change })).status
  assert.deepEqual([await status({ answer: '  ' }), await status({ id: 'nothing' }), await status({ stage: 'gossip' }), await status({ lang: 'xx' }), await status({ answer: 'x'.repeat(6001) })], [409, 404, 400, 400, 400])
  assert.equal(requests.length, 0)
})

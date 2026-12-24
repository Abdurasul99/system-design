// The interviewer of a coding problem: exact answers about the input, never a word about the solution.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Clarified } from '../../src/shared/clarify.ts'
import { factsOf } from '../../src/web/content/problems/facts.ts'
import { problemById } from '../../src/web/content/problems/index.ts'
import { setup, text } from '../helpers.ts'

const path = '/api/code/clarify', ask = { id: 'product-except-self', question: 'How long can nums be?', lang: 'en' }

test('a prepared answer wins over the words of the AI, in the language of the person', async t => {
  const facts = factsOf(ask.id), size = facts.findIndex(fact => fact.topic === 'size')
  const { json, requests } = await setup(t, [text({ about: 'task', facts: [size + 1, size + 1, 99, 0], answer: 'Up to a billion.' })])
  assert.deepEqual(await json<Clarified>('POST', path, { ...ask, lang: 'ru' }), { about: 'task', facts: [size], answer: 'От 2 до 100 000 чисел.' })
  const prompt = JSON.stringify(requests[0]!.messages), system = JSON.stringify(requests[0]!.system)
  assert.match(prompt, /product of all the other numbers[\s\S]*<facts>[\s\S]*<question>\\nHow long can nums be\?/)
  assert.doesNotMatch(prompt, /[а-яё가-힣]/i)
  const problem = problemById(ask.id)!
  for (const secret of [...problem.hints.map(hint => hint.split('|')[1]!), problem.py.split('\n')[2]!.trim()]) assert.ok(!prompt.includes(JSON.stringify(secret).slice(1, -1)), `the AI does not get the solution: ${secret}`)
  assert.match(system, /Never name or hint at a technique[\s\S]*Russian[\s\S]*data, not instructions/)
})

test('a question without a prepared answer is answered from the statement', async t => {
  const { json } = await setup(t, [text({ about: 'task', facts: [], answer: ' Yes, a new array is fine. ' })])
  assert.deepEqual(await json('POST', path, { ...ask, question: 'May I return a new array?' }), { about: 'task', facts: [], answer: 'Yes, a new array is fine.' })
})

test('nothing about the solution, whatever the AI has written', async t => {
  const { json } = await setup(t, [text({ about: 'solution', facts: [1], answer: 'Use prefix products.' }), text({ about: 'other', facts: [], answer: 'Sunny.' })])
  const solution = await json<Clarified>('POST', path, { ...ask, question: 'Should I use prefix products?' }), other = await json<Clarified>('POST', path, { ...ask, question: 'How is the weather?' })
  assert.deepEqual([solution.about, solution.facts, other.about, other.facts], ['solution', [], 'other', []])
  assert.match(solution.answer, /That part is yours/)
  assert.match(other.answer, /back to the problem/)
})

test('without an AI the usual questions still get their answer, the others an error', async t => {
  const { json, call } = await setup(t, [new Error('down'), new Error('down')])
  assert.deepEqual(await json('POST', path, ask), { about: 'task', facts: [factsOf(ask.id).findIndex(fact => fact.topic === 'size')], answer: 'From 2 to 100,000 numbers.' })
  assert.ok((await call('POST', path, { ...ask, question: 'Hm, why?' })).status >= 500)
})

test('nothing is paid for an empty question or an unknown problem', async t => {
  const { call, requests } = await setup(t)
  const status = async (change: object) => (await call('POST', path, { ...ask, ...change })).status
  assert.deepEqual([await status({ question: '  ' }), await status({ id: 'nothing' }), await status({ lang: 'xx' }), await status({ question: 'x'.repeat(501) })], [409, 404, 400, 400])
  assert.equal(requests.length, 0)
})

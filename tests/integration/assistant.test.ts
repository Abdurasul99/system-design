// The assistant together with the database: its tools, its drawings and what is remembered.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ChatState } from '../../src/shared/types.ts'
import { events, sceneInput, setup, text, toolCall } from '../helpers.ts'

test('chat: the drawing is shown while it is written, stored, and given back as the canvas of the next question', async t => {
  const { call, json, requests } = await setup(t, [
    toolCall('draw_system', sceneInput, { title: 'Cache', parts: sceneInput.parts, steps: [] }), text('The cache keeps a copy.'),
    text('Because it is in memory.'),
  ])
  const first = await events(await call('POST', '/api/chat', { content: 'How does a cache work?', lang: 'en', about: 'Lesson: caching' }))
  assert.deepEqual(first.map(event => event.type + (event.type === 'drawing' ? `:${event.done}` : '')), ['drawing:false', 'drawing:true', 'text', 'done'])
  assert.deepEqual([first[0].drawing.scene.parts.length, first[0].drawing.scene.steps.length, first[1].drawing.scene.steps.length], [2, 0, 1])
  assert.match(JSON.stringify(requests[0]!.messages), /on_the_screen.*Lesson: caching/)
  assert.equal(requests[1]!.messages.at(-1).content[0].type, 'tool_result')
  await events(await call('POST', '/api/chat', { content: 'Why is it fast?', lang: 'en' }))
  assert.match(JSON.stringify(requests[2]!.messages.at(-1)), /on_the_canvas/)
  const { messages } = await json<ChatState>('GET', '/api/chat')
  assert.deepEqual(messages.map(message => [message.role, message.drawings.length]), [['user', 0], ['assistant', 1], ['user', 0], ['assistant', 0]])
  await call('POST', '/api/chat/clear', {})
  assert.equal((await json<ChatState>('GET', '/api/chat')).messages.length, 0)
})

test('chat: the answer about a company comes from the database; a failed answer is not stored', async t => {
  const { call, json, requests } = await setup(t, [toolCall('find_questions', { company: 'Amazon', pattern: 'trees' }), text('Trees come up often.'), new Error('network')])
  const seen = await events(await call('POST', '/api/chat', { content: 'What does Amazon ask about trees?' }))
  assert.deepEqual(seen.map(event => event.type), ['looking', 'text', 'done'])
  const result = JSON.parse(requests[1]!.messages.at(-1).content[0].content)
  assert.ok(result.found > 0 && result.questions.every((entry: { company: string; link: string }) => entry.company === 'Amazon' && entry.link.startsWith('#/questions/')))
  assert.equal((await events(await call('POST', '/api/chat', { content: 'Lost' }))).at(-1).type, 'error')
  assert.equal((await json<ChatState>('GET', '/api/chat')).messages.length, 2)
})

test('chat: a tool that is called forever is stopped after six rounds', async t => {
  const { call, requests } = await setup(t, [...Array.from({ length: 6 }, () => toolCall('find_questions', { company: 'Nobody' })), text('never')])
  assert.equal((await events(await call('POST', '/api/chat', { content: 'x' }))).at(-1).type, 'done')
  assert.deepEqual([requests.length, requests.at(-1)!.tool_choice], [6, { type: 'none' }])
})

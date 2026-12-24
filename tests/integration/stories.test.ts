// The AI helps with stories: it reads only the story or the CV without contacts, and an invented place in the CV does not get through.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Note, NoteState } from '../../src/shared/notes.ts'
import { EMPTY_STORY, type Story, type StoryIdea, type StoryReview } from '../../src/shared/story.ts'
import { setup, text } from '../helpers.ts'
import { base64, CV } from '../jobs.ts'

const story: Story = { ...EMPTY_STORY, title: 'Slow report', themes: ['incident'], action: 'I added an index.' }

test('a story is kept with its themes, and an unknown theme is refused', async t => {
  const { json, call } = await setup(t)
  const saved = await json<Note<Story>>('PUT', '/api/notes/story/s-0000000a', story)
  assert.deepEqual([saved.body, saved.dueAt], [story, null])
  assert.equal((await call('PUT', '/api/notes/story/s-0000000a', { ...story, themes: ['gossip'] })).status, 400)
  assert.equal((await json<Note<{ text: string }>>('PUT', '/api/notes/answer/about-me', { text: 'I build services.' })).body.text, 'I build services.')
})

test('the state of stories and prepared answers says what is due', async t => {
  const { json, db } = await setup(t)
  for (const [kind, key, body] of [['story', 's-0000000a', story], ['story', 's-0000000b', story], ['answer', 'about-me', { text: 'x' }]] as const) { await json('PUT', `/api/notes/${kind}/${key}`, body); await json('POST', `/api/notes/${kind}/${key}/review`, { success: false }) }
  const due = async () => (await json<NoteState[]>('GET', '/api/notes')).filter(note => note.dueAt! <= new Date().toISOString()).map(note => note.key).sort()
  assert.deepEqual(await due(), [])
  await db.query("UPDATE notes SET due_at = now() - interval '1 hour' WHERE kind = 'story'")
  assert.deepEqual(await due(), ['s-0000000a', 's-0000000b'])
})

test('the AI reads a story like an interviewer', async t => {
  const review: StoryReview = { verdict: 'A clear story.', fixes: [{ part: 'result', problem: 'No number.', ask: 'How long did it take before?' }], followups: ['Why an index?'] }
  const { json, call, requests } = await setup(t, [text(review)])
  assert.deepEqual(await json('POST', '/api/stories/review', { story, lang: 'en' }), review)
  assert.match(JSON.stringify(requests[0]), /I added an index\.[\s\S]*/)
  assert.match(JSON.stringify(requests[0]!.system), /Never invent/)
  assert.equal((await call('POST', '/api/stories/review', { story: { ...story, action: ' ' }, lang: 'en' })).status, 409)
  assert.equal((await call('POST', '/api/stories/review', { story, lang: 'xx' })).status, 400)
  assert.equal(requests.length, 1)
})

test('ideas come from the CV, without contacts and without invented places', async t => {
  const idea = (quote: string): StoryIdea => ({ title: 'Cache', quote, ask: 'What was slow before?', themes: ['proud'] })
  const { json, requests } = await setup(t, [text({ ideas: [idea('PostgreSQL, Redis cache, Docker on AWS'), idea('Led a team of twenty engineers')] })])
  assert.deepEqual(await json('POST', '/api/stories/ideas', { lang: 'en' }), { error: 'no_cv' })
  await json('PUT', '/api/jobs/cv', { name: 'cv.txt', data: base64(CV) })
  assert.deepEqual((await json<StoryIdea[]>('POST', '/api/stories/ideas', { lang: 'en' })).map(found => found.quote), ['PostgreSQL, Redis cache, Docker on AWS'])
  assert.doesNotMatch(JSON.stringify(requests), /Aziz|Karimov|1234-5678|example\.com/i)
})

test('a failure of the AI is told in a way the page understands', async t => {
  const { call } = await setup(t, [new Error('down')])
  const quiet = console.error; console.error = () => {}
  try { assert.ok((await call('POST', '/api/stories/review', { story, lang: 'en' })).status >= 500) } finally { console.error = quiet }
})

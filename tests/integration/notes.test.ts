// What a person writes while practising is kept in the account, is private and comes back for review.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CodeNote, Note, NoteState } from '../../src/shared/notes.ts'
import { setup } from '../helpers.ts'

const body = (python: string): Pick<CodeNote, 'language' | 'python' | 'javascript'> => ({ language: 'python', python, javascript: '' })
const days = (date: string | null) => Math.round((Date.parse(date!) - Date.now()) / 86_400_000)

test('a solution is stored, changed and removed', async t => {
  const { json, call } = await setup(t)
  assert.deepEqual(await json('GET', '/api/notes/code'), [])
  const first = await json<Note<CodeNote>>('PUT', '/api/notes/code/two-sum', body('a'))
  assert.deepEqual([first.key, first.body.python, first.streak, first.dueAt, first.reviewedAt], ['two-sum', 'a', 0, null, null])
  await json('PUT', '/api/notes/code/two-sum', body('b'))
  const all = await json<Note<CodeNote>[]>('GET', '/api/notes/code')
  assert.deepEqual(all.map(note => note.body.python), ['b'])
  assert.equal((await call('POST', '/api/notes/code/two-sum/delete', {})).status, 200)
  assert.equal((await call('POST', '/api/notes/code/two-sum/delete', {})).status, 404)
  assert.deepEqual(await json('GET', '/api/notes/code'), [])
})

test('a solved task comes back later and later, a failed one tomorrow', async t => {
  const { json, db } = await setup(t)
  await json('PUT', '/api/notes/code/two-sum', body('a'))
  const review = (success: boolean) => json<Note<CodeNote>>('POST', '/api/notes/code/two-sum/review', { success })
  const once = await review(true)
  assert.deepEqual([once.streak, days(once.dueAt)], [1, 3])
  const sameEvening = await review(true)
  assert.deepEqual([sameEvening.streak, days(sameEvening.dueAt)], [1, 3], 'solving it twice in a row is one repetition')
  await db.query("UPDATE notes SET reviewed_at = now() - interval '3 days'")
  assert.equal((await review(true)).streak, 2)
  const failed = await review(false)
  assert.deepEqual([failed.streak, days(failed.dueAt)], [0, 1])
  assert.equal((await review(true)).streak, 1, 'after a failure the next success counts at once')
  // Editing the text does not touch the plan.
  assert.equal((await json<Note<CodeNote>>('PUT', '/api/notes/code/two-sum', body('c'))).streak, 1)
})

test('nobody sees or changes the notes of another person', async t => {
  const { json, db } = await setup(t)
  const [other] = await db.query<{ id: number }>("INSERT INTO users (login, password_hash) VALUES ('other', '') RETURNING id")
  await db.query("INSERT INTO notes (user_id, kind, key, body) VALUES ($1, 'code', 'two-sum', $2)", [other!.id, JSON.stringify(body('secret'))])
  assert.deepEqual(await json('GET', '/api/notes/code'), [])
  assert.deepEqual(await json('POST', '/api/notes/code/two-sum/review', { success: true }), { error: 'not_found' })
  assert.deepEqual(await json('POST', '/api/notes/code/two-sum/delete', {}), { error: 'not_found' })
  await json('PUT', '/api/notes/code/two-sum', body('mine'))
  const [untouched] = await db.query<{ body: CodeNote; reviewed_at: string | null }>('SELECT body, reviewed_at FROM notes WHERE user_id = $1', [other!.id])
  assert.deepEqual([untouched!.body.python, untouched!.reviewed_at], ['secret', null])
  await db.query('DELETE FROM users WHERE id = $1', [other!.id])
  assert.equal((await json<unknown[]>('GET', '/api/notes/code')).length, 1, 'an account takes only its own notes with it')
})

test('wrong names, texts that are too long and too many notes are refused', async t => {
  const { call, db } = await setup(t)
  for (const [method, path, value, status] of [
    ['GET', '/api/notes/nonsense', undefined, 404], ['GET', '/api/notes/constructor', undefined, 404], ['PUT', '/api/notes/nonsense/a', body(''), 404], ['PUT', '/api/notes/code/Two%20Sum', body(''), 404],
    ['PUT', `/api/notes/code/${'x'.repeat(61)}`, body(''), 404], ['PUT', '/api/notes/code/a', { language: 'cobol' }, 400], ['PUT', '/api/notes/code/a', body('x'.repeat(20_001)), 400],
    ['POST', '/api/notes/code/a/review', { success: true }, 404], ['POST', '/api/notes/code/a/review', {}, 400], ['POST', '/api/notes/nonsense/a/review', { success: true }, 404],
  ] as const) assert.equal((await call(method, path, value)).status, status, `${method} ${path.slice(0, 60)}`)
  await db.query("INSERT INTO notes (user_id, kind, key, body) SELECT 1, 'code', 'n-' || n, '{}' FROM generate_series(1, 300) n")
  assert.equal((await call('PUT', '/api/notes/code/one-more', body(''))).status, 400)
  assert.equal((await call('PUT', '/api/notes/code/n-5', body('still fine'))).status, 200)
})

test('the plan of the day gets what was practised, without the texts', async t => {
  const { json, db } = await setup(t)
  const part = { situation: 's', task: 't', action: 'a', result: 'r', lesson: 'l' }
  await json('PUT', '/api/notes/code/two-sum', body('secret solution'))
  await json('POST', '/api/notes/code/two-sum/review', { success: true })
  await json('PUT', '/api/notes/story/s-0000000a', { title: 'Outage', themes: ['incident'], ...part })
  await json('PUT', '/api/notes/story/s-0000000b', { title: 'Begun', themes: [], ...part, lesson: ' \n ' })
  const [other] = await db.query<{ id: number }>("INSERT INTO users (login, password_hash) VALUES ('other', '') RETURNING id")
  await db.query("INSERT INTO notes (user_id, kind, key, body) VALUES ($1, 'code', 'trie', '{}')", [other!.id])
  const states = await json<NoteState[]>('GET', '/api/notes')
  assert.deepEqual(states.map(({ kind, key, title, themes, complete, streak }) => [kind, key, title, themes, complete, streak]), [
    ['story', 's-0000000b', 'Begun', [], false, 0], ['story', 's-0000000a', 'Outage', ['incident'], true, 0], ['code', 'two-sum', null, null, false, 1]])
  assert.ok(states[2]!.dueAt && states[2]!.reviewedAt)
  assert.ok(!JSON.stringify(states).includes('secret'))
})

test('a finished round is kept; a damaged one is refused', async t => {
  const { json, call } = await setup(t)
  const round = { seconds: 1500, results: [{ id: 'two-sum', passed: 6, total: 6 }, { id: 'trie', passed: 1, total: 4 }] }
  await json('PUT', '/api/notes/round/r-0000000a', round)
  assert.deepEqual((await json<Note<unknown>[]>('GET', '/api/notes/round')).map(note => note.body), [round])
  for (const wrong of [{ ...round, seconds: -1 }, { ...round, results: [] }, { ...round, results: [{ id: '<b>', passed: 1, total: 1 }] }]) assert.equal((await call('PUT', '/api/notes/round/r-0000000b', wrong)).status, 400)
})

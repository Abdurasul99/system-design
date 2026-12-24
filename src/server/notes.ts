import type { Hono } from 'hono'
import { z } from 'zod'
import { STAGES } from '../shared/design.ts'
import { isNamed } from '../shared/jobs.ts'
import { NOTE_KEY, NOTES, type Note, type NoteKind, type NoteState } from '../shared/notes.ts'
import { nextReview } from '../shared/plan.ts'
import { PARTS, storySchema } from '../shared/story.ts'
import { LANGS, type Account } from '../shared/types.ts'
import { designById } from '../web/content/designs/index.ts'
import { problemById } from '../web/content/problems/index.ts'
import { clarify, clarifyAlone } from './ai/clarify.ts'
import type { Ai } from './ai/client.ts'
import { reviewDesign } from './ai/designs.ts'
import { reviewStory, storyIdeas } from './ai/stories.ts'
import type { Db } from './db.ts'
import type { JobRoutesDeps } from './jobs/routes.ts'

interface Row { key: string; body: unknown; streak: number; due_at: string | null; reviewed_at: string | null; updated_at: string }
const toNote = (row: Row): Note<unknown> => ({ key: row.key, body: row.body, streak: row.streak, dueAt: row.due_at, reviewedAt: row.reviewed_at, updatedAt: row.updated_at })
const COLUMNS = 'key, body, streak, due_at, reviewed_at, updated_at'
const MOST_NOTES = 300
/** Solving the same task twice in one evening is one repetition. */
const SAME_SITTING_MS = 12 * 3_600_000

export function noteRoutes(app: Hono<{ Variables: { account: Account } }>, { db, jobs, ai, aiFailure }: { db: Db; ai: Ai } & Pick<JobRoutesDeps, 'jobs' | 'aiFailure'>) {
  const kindOf = (text: string): NoteKind | null => (Object.hasOwn(NOTES, text) ? text as NoteKind : null)
  const find = async (user: number, kind: NoteKind, key: string) => (await db.query<Row>(`SELECT ${COLUMNS} FROM notes WHERE user_id = $1 AND kind = $2 AND key = $3`, [user, kind, key]))[0]

  /** What was practised and when, without the texts: the plan of the day is made from it. */
  app.get('/api/notes', async c => {
    const rows = await db.query<Omit<Row, 'body'> & Pick<NoteState, 'kind' | 'title' | 'themes' | 'complete'>>(`
      SELECT kind, key, streak, due_at, reviewed_at, updated_at, body->>'title' AS title, body->'themes' AS themes,
        kind = 'story' AND NOT EXISTS (SELECT 1 FROM unnest($2::text[]) part WHERE coalesce(body->>part, '') !~ '\\S') AS complete
      FROM notes WHERE user_id = $1 ORDER BY updated_at DESC`, [c.var.account.id, [...PARTS]])
    return c.json(rows.map(({ kind, title, themes, complete, ...row }): NoteState => { const { body: _body, ...note } = toNote({ ...row, body: null }); return { kind, title, themes, complete, ...note } }))
  })
  app.get('/api/notes/:kind', async c => {
    const kind = kindOf(c.req.param('kind'))
    if (!kind) return c.json({ error: 'not_found' }, 404)
    return c.json((await db.query<Row>(`SELECT ${COLUMNS} FROM notes WHERE user_id = $1 AND kind = $2 ORDER BY updated_at DESC`, [c.var.account.id, kind])).map(toNote))
  })
  app.put('/api/notes/:kind/:key', async c => {
    const kind = kindOf(c.req.param('kind')), key = c.req.param('key')
    if (!kind || !NOTE_KEY.test(key)) return c.json({ error: 'not_found' }, 404)
    const body = NOTES[kind].parse(await c.req.json())
    const [row] = await db.query<Row>(`
      INSERT INTO notes (user_id, kind, key, body)
      SELECT $1, $2, $3, $4 WHERE EXISTS (SELECT 1 FROM notes WHERE user_id = $1 AND kind = $2 AND key = $3) OR (SELECT count(*) FROM notes WHERE user_id = $1 AND kind = $2) < $5::int
      ON CONFLICT (user_id, kind, key) DO UPDATE SET body = excluded.body, updated_at = now() RETURNING ${COLUMNS}`, [c.var.account.id, kind, key, JSON.stringify(body), MOST_NOTES])
    return row ? c.json(toNote(row)) : c.json({ error: 'invalid' }, 400)
  })
  app.post('/api/notes/:kind/:key/review', async c => {
    const kind = kindOf(c.req.param('kind')), key = c.req.param('key')
    const { success } = z.object({ success: z.boolean() }).parse(await c.req.json())
    const note = kind && await find(c.var.account.id, kind, key)
    if (!note) return c.json({ error: 'not_found' }, 404)
    const now = new Date()
    if (success && note.streak > 0 && note.reviewed_at && now.getTime() - Date.parse(note.reviewed_at) < SAME_SITTING_MS) return c.json(toNote(note))
    const { streak, dueAt } = nextReview(note.streak, success, now)
    const [row] = await db.query<Row>(`UPDATE notes SET streak = $4, due_at = $5, reviewed_at = $6 WHERE user_id = $1 AND kind = $2 AND key = $3 RETURNING ${COLUMNS}`, [c.var.account.id, kind, key, streak, dueAt, now.toISOString()])
    return row ? c.json(toNote(row)) : c.json({ error: 'not_found' }, 404)
  })
  app.post('/api/notes/:kind/:key/delete', async c => {
    const kind = kindOf(c.req.param('kind'))
    const gone = kind ? await db.query('DELETE FROM notes WHERE user_id = $1 AND kind = $2 AND key = $3 RETURNING 1', [c.var.account.id, kind, c.req.param('key')]) : []
    return gone.length ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
  })

  // ---- Coding ----
  const lang = z.enum(LANGS)
  app.post('/api/code/clarify', async c => {
    const body = z.object({ id: z.string(), question: z.string().max(500), lang }).parse(await c.req.json())
    const problem = problemById(body.id), question = body.question.trim()
    if (!problem) return c.json({ error: 'not_found' }, 404)
    if (!question) return c.json({ error: 'empty_answer' }, 409)
    try { return c.json(await clarify(ai.for(c.var.account), problem, question, body.lang, c.req.raw.signal)) } catch (error) {
      // The usual questions are answered without an AI too.
      const alone = clarifyAlone(problem, question, body.lang)
      if (alone) return c.json(alone)
      const failure = aiFailure(error)
      return c.json(failure.body, failure.status)
    }
  })

  // ---- System design ----
  app.post('/api/designs/review', async c => {
    const body = z.object({ id: z.string(), stage: z.enum(STAGES), answer: z.string().max(6000), lang }).parse(await c.req.json())
    const design = designById(body.id)
    if (!design) return c.json({ error: 'not_found' }, 404)
    if (!body.answer.trim()) return c.json({ error: 'empty_answer' }, 409)
    try { return c.json(await reviewDesign(ai.for(c.var.account), design, body.stage, body.answer, body.lang, c.req.raw.signal)) } catch (error) { const failure = aiFailure(error); return c.json(failure.body, failure.status) }
  })

  // ---- Stories ----
  app.post('/api/stories/review', async c => {
    const body = z.object({ story: storySchema, lang }).parse(await c.req.json())
    if (!body.story.action.trim()) return c.json({ error: 'empty_story' }, 409)
    try { return c.json(await reviewStory(ai.for(c.var.account), body.story, body.lang, c.req.raw.signal)) } catch (error) { const failure = aiFailure(error); return c.json(failure.body, failure.status) }
  })
  app.post('/api/stories/ideas', async c => {
    const body = z.object({ lang }).parse(await c.req.json())
    const person = await jobs.applicant(c.var.account.id)
    if (!person) return c.json({ error: 'no_cv' }, 409)
    // Without the name nobody could take it out of the text before the AI sees it.
    if (!isNamed(person.contacts)) return c.json({ error: 'no_facts' }, 409)
    try { return c.json(await storyIdeas(ai.for(c.var.account), person, body.lang, c.req.raw.signal)) } catch (error) { const failure = aiFailure(error); return c.json(failure.body, failure.status) }
  })
}

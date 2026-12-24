// What a person has written while practising: solutions, designs and stories. All of it is kept in one table.
import { z } from 'zod'
import { designSchema } from './design.ts'
import { storySchema } from './story.ts'

const text = (most: number) => z.string().max(most)

/** The parts of a coding interview. */
export const CODE_STEPS = ['ask', 'plan', 'cost', 'code'] as const
export const codeSchema = z.object({
  language: z.enum(['python', 'javascript']), python: text(20_000).default(''), javascript: text(20_000).default(''),
  /** Solutions from before the steps existed open with the code. */
  step: z.enum(CODE_STEPS).default('code'),
  /** Questions to the interviewer with their answers. `facts`: which of the questions worth asking were met. */
  asked: z.array(z.object({ q: text(500), a: text(2500), facts: z.array(z.number().int().min(0).max(20)).max(10).default([]) })).max(40).default([]),
  plan: text(6000).default(''), time: text(60).default(''), memory: text(60).default(''),
  /** Which repetition the questions and the plan belong to: `reviewedAt` of the time before, empty for the first one */
  attempt: text(40).default(''),
})
export type CodeNote = z.infer<typeof codeSchema>

/** A prepared answer, for example "tell me about yourself" */
export const answerSchema = z.object({ text: text(6000).default('') })

/** A finished practice round: the tests every problem has passed */
export const roundSchema = z.object({
  seconds: z.number().int().min(0).max(24 * 3600),
  results: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,60}$/), passed: z.number().int().min(0).max(100), total: z.number().int().min(1).max(100) })).min(1).max(4),
})
export type RoundNote = z.infer<typeof roundSchema>

export const NOTES = { code: codeSchema, design: designSchema, story: storySchema, answer: answerSchema, round: roundSchema } as const
export type NoteKind = keyof typeof NOTES
export type NoteBody<Kind extends NoteKind> = z.infer<(typeof NOTES)[Kind]>
export interface Note<Body> {
  key: string
  body: Body
  /** Successful repetitions in a row; 0 after a failure */
  streak: number
  dueAt: string | null
  /** When it was last solved or given up; null while it is only a draft */
  reviewedAt: string | null
  updatedAt: string
}
/** A note without its text, enough for the plan of the day. */
export interface NoteState extends Omit<Note<unknown>, 'body'> { kind: NoteKind; /** Only stories have a title, themes and an end */ title: string | null; themes: string[] | null; complete: boolean }
export const NOTE_KEY = /^[a-z0-9-]{1,60}$/

export type Progress = 'new' | 'draft' | 'again' | 'solved'
export const progressOf = (note: Pick<Note<unknown>, 'reviewedAt' | 'streak'> | undefined): Progress => (!note ? 'new' : !note.reviewedAt ? 'draft' : note.streak ? 'solved' : 'again')
export const isDue = (note: Pick<Note<unknown>, 'dueAt'> | undefined, now = new Date()) => Boolean(note?.dueAt && note.dueAt <= now.toISOString())

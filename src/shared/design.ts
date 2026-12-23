// Practice of system design interviews: the stages and what is remembered of an attempt.
import { z } from 'zod'

export const STAGES = ['clarify', 'numbers', 'contract', 'scheme', 'deep'] as const
export type Stage = (typeof STAGES)[number]
/** Minutes of a usual 45-minute interview */
export const STAGE_MINUTES: Record<Stage, number> = { clarify: 5, numbers: 5, contract: 8, scheme: 15, deep: 12 }

const answer = z.string().max(6000).default('')
export const designSchema = z.object({
  answers: z.object({ clarify: answer, numbers: answer, contract: answer, scheme: answer, deep: answer }).default({ clarify: '', numbers: '', contract: '', scheme: '', deep: '' }),
  /** Points the person has named, for example "scheme:2" */
  ticked: z.array(z.string().regex(/^[a-z]{4,8}:\d{1,2}$/)).max(80).default([]),
  /** Stages whose model answer has been opened */
  shown: z.array(z.enum(STAGES)).max(STAGES.length).default([]),
  /** Percent of the finished attempt; null while the person is still working on it */
  score: z.number().int().min(0).max(100).nullable().default(null),
})
export type DesignNote = z.infer<typeof designSchema>
export const EMPTY_DESIGN: DesignNote = designSchema.parse({})
/** From this percent of the points on, the problem counts as solved. */
export const PASSED = 70

export const designReviewSchema = z.object({
  covered: z.array(z.number().int()).describe('Numbers of the points that the answer really contains, also in other words'),
  comment: z.string().describe('One or two sentences: the strongest thing in the answer and the most important gap'),
  ask: z.string().describe('The next question of the interviewer'),
})
export type DesignReview = z.infer<typeof designReviewSchema>

// From an application to a plan of preparation.
import type { Application } from '../shared/jobs.ts'
import { daysUntil } from '../shared/plan.ts'
import type { Target } from '../shared/types.ts'
import { api } from './api.ts'

export type Interview = Pick<Application, 'company' | 'title' | 'interviewOn'>
const LONGEST_NAME = 80
const cut = (text: string) => text.slice(0, LONGEST_NAME).trim()

/** Is the plan already made for this interview? */
export const isPlanned = (target: Target | null, interview: Interview) => target !== null && target.company.toLowerCase() === cut(interview.company).toLowerCase() && (!interview.interviewOn || target.interviewDate === interview.interviewOn)
/** The day is over and nobody has said how it went. */
export const isOver = (interview: Interview) => (daysUntil(interview.interviewOn || null) ?? 0) < 0

/** Makes the plan for this interview. What was practised before stays, and so does the time per day. */
export async function prepareFor(interview: Interview) {
  const old = await api<Target | null>('GET', '/target')
  await api('PUT', '/target', { company: cut(interview.company), role: cut(interview.title), level: '', interviewDate: interview.interviewOn || null, ...(old?.minutes ? { minutes: old.minutes } : {}) })
}

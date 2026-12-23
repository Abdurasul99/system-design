import { CATEGORIES, type Category, type Question, type Target } from './types.ts'

/** How long one question takes, as in a real interview. */
export const MINUTES: Record<Category, number> = { system_design: 40, low_level_design: 40, coding: 30, technical: 20, behavioral: 15 }
export const REVIEW_MINUTES = 10, LESSON_MINUTES = 5, DAY_MINUTES = 40
/** A day may run over by this much; otherwise a 40-minute question would never fit next to a lesson. */
const SLACK = 10

const REVIEW_LADDER_DAYS = [1, 3, 7, 14, 30]
/** Spaced repetition: each success moves the next review further away, a failure brings it back to tomorrow. */
export function nextReview(current: number, success: boolean, now = new Date()) {
  const streak = success ? current + 1 : 0
  const days = REVIEW_LADDER_DAYS[Math.min(streak, REVIEW_LADDER_DAYS.length - 1)]!
  return { streak, dueAt: new Date(now.getTime() + days * 86_400_000).toISOString() }
}

export type Task = { minutes: number; done: boolean } & ({ kind: 'lesson'; lesson: number } | { kind: 'review' | 'new'; question: Question })
export interface DayPlan {
  /** `eve` and `today` bring nothing new. `passed`: the date is over. */
  phase: 'learn' | 'eve' | 'today' | 'passed'
  daysLeft: number | null
  tasks: Task[]
  /** Reviews that did not fit into today */
  postponed: number
  /** `seen`: practised at least once; `ready`: repeated with success. */
  readiness: { category: Category; seen: number; ready: number; total: number }[]
  /** `reachable`: how many of the unseen questions fit before the interview; `days`: how long all of them take. */
  pace: { unseen: number; reachable: number; days: number }
}
/** Finished lessons with the local day on which they were finished; an empty text when that is unknown. */
export type LessonDays = Record<number, string>

export const localDay = (date: Date) => date.toLocaleDateString('sv')
const midnight = (day: string) => Date.parse(`${day}T00:00:00Z`)

export function daysUntil(date: string | null, now = new Date()): number | null {
  return date ? Math.round((midnight(date) - midnight(localDay(now))) / 86_400_000) : null
}

// Words that say nothing about the kind of work.
const COMMON = new Set(['engineer', 'developer', 'software', 'senior', 'junior', 'middle', 'staff', 'principal', 'lead'])
function forRole(role: string) {
  const words = role.toLowerCase().split(/[^\p{L}\d+#]+/u).filter(word => word.length > 1 && !COMMON.has(word))
  return (question: Question) => words.some(word => question.roles.some(name => name.toLowerCase().includes(word)))
}

interface Library { lessons: LessonDays; lessonFor: (question: Question) => number | null; lessonOrder: readonly number[] }

/** Today's work inside the time the person has: what is done already, reviews, one lesson, then new questions of the least practised types. */
export function planDay(questions: Question[], target: Pick<Target, 'interviewDate' | 'minutes' | 'role'>, library: Library, now = new Date()): DayPlan {
  const daysLeft = daysUntil(target.interviewDate, now)
  const phase = daysLeft === null || daysLeft > 1 ? 'learn' : daysLeft === 1 ? 'eve' : daysLeft === 0 ? 'today' : 'passed'
  const budget = target.minutes ?? DAY_MINUTES
  const today = localDay(now)
  const suits = forRole(target.role)

  const readiness = CATEGORIES.map(category => {
    const own = questions.filter(question => question.category === category)
    return { category, total: own.length, ready: own.filter(question => question.status === 'ready').length, seen: own.filter(question => question.status !== 'new').length }
  }).filter(entry => entry.total > 0)

  const tasks: Task[] = questions
    .filter(question => question.reviewedAt && localDay(new Date(question.reviewedAt)) === today)
    .sort((a, b) => a.reviewedAt!.localeCompare(b.reviewedAt!))
    .map(question => (question.streak > 1 ? { kind: 'review', question, minutes: REVIEW_MINUTES, done: true } : { kind: 'new', question, minutes: MINUTES[question.category], done: true }))
  let spent = tasks.reduce((sum, task) => sum + task.minutes, 0)
  const add = (task: Task) => { tasks.push(task); spent += task.minutes }

  const due = questions.filter(question => question.dueAt && question.dueAt <= now.toISOString()).sort((a, b) => a.dueAt!.localeCompare(b.dueAt!))
  let postponed = 0
  if (phase === 'learn' || phase === 'eve') {
    for (const question of due) {
      if (spent === 0 || spent + REVIEW_MINUTES <= budget) add({ kind: 'review', question, minutes: REVIEW_MINUTES, done: false })
      else postponed++
    }
  }

  // The least practised type first, then in turn, so days differ. Questions of the own position come first inside a type.
  const unseen = questions.filter(question => question.status === 'new').sort((a, b) => Number(suits(b)) - Number(suits(a)))
  const queues = [...readiness].sort((a, b) => a.seen / a.total - b.seen / b.total).map(entry => unseen.filter(question => question.category === entry.category))
  const inTurn: Question[] = []
  for (let round = 0; inTurn.length < unseen.length; round++) for (const queue of queues) if (queue[round]) inTurn.push(queue[round]!)

  if (phase === 'learn') {
    const finished = Object.entries(library.lessons).filter(([, day]) => day === today).map(([index]) => Number(index))
    const fresh: Question[] = []
    let time = spent + LESSON_MINUTES
    for (const question of inTurn) {
      if (time + MINUTES[question.category] > budget + SLACK) continue
      fresh.push(question)
      time += MINUTES[question.category]
    }
    // Even a very short day brings something new.
    if (tasks.length === 0 && fresh.length === 0 && inTurn[0]) fresh.push(inTurn[0])

    const open = (index: number | null): index is number => index !== null && !(index in library.lessons)
    const lesson = finished.length ? undefined : [...fresh.map(library.lessonFor), ...library.lessonOrder].find(open)
    for (const index of finished) tasks.unshift({ kind: 'lesson', lesson: index, minutes: LESSON_MINUTES, done: true })
    if (lesson !== undefined && (fresh.length > 0 || questions.length === 0)) add({ kind: 'lesson', lesson, minutes: LESSON_MINUTES, done: false })
    for (const question of fresh) add({ kind: 'new', question, minutes: MINUTES[question.category], done: false })
  }

  // Part of every day goes to reviews and lessons, and the last day brings nothing new.
  const perDay = Math.max(10, budget - 10)
  const free = daysLeft === null ? Infinity : Math.max(0, daysLeft - 1) * perDay
  let total = 0, reachable = 0
  for (const question of inTurn) {
    total += MINUTES[question.category]
    if (total <= free) reachable++
  }
  return { phase, daysLeft, tasks, postponed, readiness, pace: { unseen: unseen.length, reachable, days: Math.ceil(total / perDay) } }
}

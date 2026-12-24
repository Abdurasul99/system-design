import { CATEGORIES, type Category, type ProgressStatus, type Question, type Target } from './types.ts'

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

/** A task of the trainer that needs no company: a coding problem, a design or a story. */
export interface Drill { /** For example "code:two-sum" */ id: string; category: Category; title: string; href: string; minutes: number }
/** Everything the trainer has. */
export interface NewDrill extends Drill { status: ProgressStatus; lesson: number | null }
/** What the person has practised there. `minutes`: for one more repetition; `last`: how it was the last time. */
export interface PastDrill extends Drill { dueAt: string | null; doneAt: string | null; last: { again: boolean; minutes: number } }

export type Task = { minutes: number; done: boolean } & ({ kind: 'lesson'; lesson: number } | { kind: 'review' | 'new'; question: Question } | { kind: 'drill'; again: boolean; drill: Drill })
export interface DayPlan {
  /** `eve` and `today` bring nothing new. `passed`: the date is over. */
  phase: 'learn' | 'eve' | 'today' | 'passed'
  daysLeft: number | null
  tasks: Task[]
  /** Reviews that did not fit into today */
  postponed: number
  /** `seen`: practised at least once; `ready`: repeated with success; `general`: tasks of the trainer, because the company has no questions of this type. */
  readiness: { category: Category; seen: number; ready: number; total: number; general: boolean }[]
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

interface Library {
  lessons: LessonDays; lessonFor: (question: Question) => number | null; lessonOrder: readonly number[]
  drills: NewDrill[]; past: PastDrill[]
  /** The task of the trainer that is the same as this question */
  drillFor: (question: Question) => string | null
}

/**
 * Today's work inside the time the person has: what is done already, reviews, one lesson, then new questions of the least practised types.
 * Questions of the company come first; the trainer fills in where the company has none, so the day is never empty.
 */
export function planDay(questions: Question[], target: Pick<Target, 'interviewDate' | 'minutes' | 'role'>, library: Library, now = new Date()): DayPlan {
  const daysLeft = daysUntil(target.interviewDate, now)
  const phase = daysLeft === null || daysLeft > 1 ? 'learn' : daysLeft === 1 ? 'eve' : daysLeft === 0 ? 'today' : 'passed'
  const budget = target.minutes ?? DAY_MINUTES
  const today = localDay(now)
  const suits = forRole(target.role)
  // The same task must not come twice, once from the company and once from the trainer.
  const own = new Set(questions.map(library.drillFor))
  const drills = library.drills.filter(drill => !own.has(drill.id))

  const readiness = CATEGORIES.map(category => {
    const asked = questions.filter(question => question.category === category)
    const list: { status: ProgressStatus }[] = asked.length ? asked : drills.filter(drill => drill.category === category)
    return { category, total: list.length, ready: list.filter(entry => entry.status === 'ready').length, seen: list.filter(entry => entry.status !== 'new').length, general: !asked.length }
  }).filter(entry => entry.total > 0)

  const isToday = (at: string | null): at is string => at !== null && localDay(new Date(at)) === today
  const answered = questions.filter(question => isToday(question.reviewedAt))
  // A problem that was opened from a question is marked in both places.
  const counted = new Set(answered.map(library.drillFor))
  const tasks: Task[] = [
    ...answered.map((question): [string, Task] => [question.reviewedAt!, question.streak > 1 ? { kind: 'review', question, minutes: REVIEW_MINUTES, done: true } : { kind: 'new', question, minutes: MINUTES[question.category], done: true }]),
    ...library.past.filter(drill => isToday(drill.doneAt) && !counted.has(drill.id)).map((drill): [string, Task] => [drill.doneAt!, { kind: 'drill', again: drill.last.again, drill, minutes: drill.last.minutes, done: true }]),
  ].sort(([a], [b]) => a.localeCompare(b)).map(([, task]) => task)
  let spent = tasks.reduce((sum, task) => sum + task.minutes, 0)
  const add = (task: Task) => { tasks.push(task); spent += task.minutes }

  const isDue = (entry: { dueAt: string | null }) => entry.dueAt !== null && entry.dueAt <= now.toISOString()
  const dueQuestions = questions.filter(isDue), dueIds = new Set(dueQuestions.map(library.drillFor))
  const due = [
    ...dueQuestions.map((question): [string, Task] => [question.dueAt!, { kind: 'review', question, minutes: REVIEW_MINUTES, done: false }]),
    ...library.past.filter(drill => isDue(drill) && !dueIds.has(drill.id)).map((drill): [string, Task] => [drill.dueAt!, { kind: 'drill', again: true, drill, minutes: drill.minutes, done: false }]),
  ].sort(([a], [b]) => a.localeCompare(b))
  let postponed = 0
  if (phase === 'learn' || phase === 'eve') {
    for (const [, task] of due) {
      if (spent === 0 || spent + task.minutes <= budget) add(task)
      else postponed++
    }
  }

  // The least practised type first, then in turn, so days differ. Questions of the own position come first inside a type.
  interface Fresh { minutes: number; lesson: number | null; /** Belongs to the way to this interview, not to the reserve of the trainer */ planned: boolean; task: Task }
  const unseen = questions.filter(question => question.status === 'new').sort((a, b) => Number(suits(b)) - Number(suits(a)))
  const queues = [...readiness].sort((a, b) => a.seen / a.total - b.seen / b.total).map(({ category, general }): Fresh[] => [
    ...unseen.filter(question => question.category === category).map(question => ({ minutes: MINUTES[category], lesson: library.lessonFor(question), planned: true, task: { kind: 'new' as const, question, minutes: MINUTES[category], done: false } })),
    ...drills.filter(drill => drill.category === category && drill.status === 'new').map(drill => ({ minutes: drill.minutes, lesson: drill.lesson, planned: general, task: { kind: 'drill' as const, again: false, drill, minutes: drill.minutes, done: false } })),
  ])
  const longest = Math.max(0, ...queues.map(queue => queue.length))
  const inTurn = Array.from({ length: longest }, (_, round) => queues.flatMap(queue => queue[round] ?? [])).flat()

  if (phase === 'learn') {
    const finished = Object.entries(library.lessons).filter(([, day]) => day === today).map(([index]) => Number(index))
    const fresh: Fresh[] = []
    let time = spent + LESSON_MINUTES
    for (const entry of inTurn) {
      // Whatever never fits into such a short day gets a day of its own when its turn comes.
      const alone = entry === inTurn[0] && tasks.length === 0 && entry.minutes + LESSON_MINUTES > budget + SLACK
      if (!alone && time + entry.minutes > budget + SLACK) continue
      fresh.push(entry)
      time += entry.minutes
    }

    const open = (index: number | null): index is number => index !== null && !(index in library.lessons)
    const lesson = finished.length ? undefined : [...fresh.map(entry => entry.lesson), ...library.lessonOrder].find(open)
    for (const index of finished) tasks.unshift({ kind: 'lesson', lesson: index, minutes: LESSON_MINUTES, done: true })
    if (lesson !== undefined && (fresh.length > 0 || questions.length === 0)) add({ kind: 'lesson', lesson, minutes: LESSON_MINUTES, done: false })
    for (const entry of fresh) add(entry.task)
  }

  // Part of every day goes to reviews and lessons, and the last day brings nothing new.
  const perDay = Math.max(10, budget - 10)
  const free = daysLeft === null ? Infinity : Math.max(0, daysLeft - 1) * perDay
  const planned = inTurn.filter(entry => entry.planned)
  let total = 0, reachable = 0
  for (const entry of planned) {
    total += entry.minutes
    if (total <= free) reachable++
  }
  return { phase, daysLeft, tasks, postponed, readiness, pace: { unseen: planned.length, reachable, days: Math.ceil(total / perDay) } }
}

import type { Question } from '../../shared/types.ts'
import { caseBriefs, caseData, reports } from './companies.js'
import { COURSE } from './course.ts'
import { movieFromPaths, type LessonText, type Movie, type Tone } from './movie.ts'
import { LIKENESS, MOVIES } from './movies.ts'
import { TOPICS } from './topics.ts'

export interface Lesson extends LessonText { /** An everyday picture, shown before the animation */ like: string; movie: Movie }

/** The position in this list is the lesson's address and its key in the saved progress, so new lessons go to the end. */
export const LESSONS: Lesson[] = [
  ...COURSE.map((text, index) => ({ ...text, like: LIKENESS[index]!, movie: MOVIES[index]! })),
  ...TOPICS.map(({ nodes, meter, steps, ...text }) => ({ ...text, steps: steps.map(({ title, text: body }) => ({ title, text: body })), movie: { nodes, steps: steps.map(step => step.beats), ...(meter ? { meter } : {}) } })),
]

/** The order in which the lessons are studied. */
export const LESSON_GROUPS: { name: string; lessons: number[] }[] = [
  { name: 'С чего начать|Where to start|시작하기', lessons: [17, 18] },
  { name: 'Кирпичики системы|Building blocks|구성 요소', lessons: [0, 19, 20, 1, 21, 2, 14, 22, 9, 23, 3, 24] },
  { name: 'Чтобы не падало|Keeping it running|안정성', lessons: [28, 25, 26, 27, 15] },
  { name: 'PostgreSQL', lessons: [4, 5, 6, 7, 8] },
  { name: 'Готовые системы|Whole systems|완성된 시스템', lessons: [10, 11, 12, 13, 16] },
]
export const LESSON_ORDER = LESSON_GROUPS.flatMap(group => group.lessons)
export const nextLesson = (index: number) => LESSON_ORDER[(LESSON_ORDER.indexOf(index) + 1) % LESSON_ORDER.length]!

interface CaseData { index: number; company: string; date: string; category: string; related: number; nodes: string; question: string; steps: string[] }
export interface Case extends Omit<CaseData, 'nodes' | 'steps'> { brief: string; link: string; movie: Movie; steps: LessonText['steps'] }

const TROUBLE = /timeout|429|409|503|deny|offline|unknown|stale|expired|≠|10:30/i
const toneOf = (tag: string): Tone => (TROUBLE.test(tag) ? 'fail' : 'ok')
/** The first sentence of every language becomes the title, the rest stays as the explanation. */
function titled(texts: string[]) {
  const parts = texts.map(text => /^(.{12,90}?[^\d]\.)\s+(.+)$/s.exec(text))
  return parts.every(Boolean) ? { title: parts.map(part => part![1]!.slice(0, -1)).join('|'), text: parts.map(part => part![2]!).join('|') } : { title: '', text: texts.join('|') }
}
/** A stored step looks like "1>2 top 20|ru|en|ko": the way, what travels, and the explanation. */
export const CASES: Case[] = (caseData as CaseData[]).map(({ nodes, steps, ...record }) => {
  const rows = steps.map(line => line.split('|') as [string, ...string[]])
  return {
    ...record, brief: (caseBriefs as string[])[record.index]!, link: (reports as string[])[record.index]!,
    movie: movieFromPaths(nodes.split(','), rows.map(([head]) => { const [way = '', ...tag] = head.split(' '); return { path: way.split('>').map(Number), tag: tag.join(' '), tone: toneOf(tag.join(' ')) } })),
    steps: rows.map(([, ...texts]) => titled(texts)),
  }
})

// Order matters: the first matching topic decides which lesson illustrates a question.
const TOPIC_LESSON: [string, number][] = [
  ['rate-limiting', 28], ['idempotency', 11], ['payments', 10], ['websocket', 21], ['messaging', 13], ['cdn', 14], ['search', 22], ['storage', 22], ['booking', 6], ['transactions', 6], ['concurrency', 6],
  ['saga', 12], ['caching', 2], ['ttl', 2], ['queues', 3], ['notifications', 3], ['streaming', 16], ['telemetry', 16], ['sharding', 23], ['partitioning', 23], ['replication', 9], ['consistency', 15],
  ['indexes', 5], ['sql', 4], ['data-modeling', 4], ['load-balancing', 1], ['monitoring', 25], ['reliability', 27], ['security', 26], ['feed', 2], ['api', 20], ['llm', 3], ['http', 0], ['distributed-computing', 23],
]
export function lessonFor(question: Pick<Question, 'topics' | 'category'>): number | null {
  if (question.category === 'behavioral' || question.category === 'coding') return null
  return TOPIC_LESSON.find(([topic]) => question.topics.includes(topic))?.[1] ?? null
}

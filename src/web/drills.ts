// The trainer as tasks for the plan of the day.
import type { NoteKind, NoteState } from '../shared/notes.ts'
import type { NewDrill, PastDrill } from '../shared/plan.ts'
import type { Category, ProgressStatus, Question } from '../shared/types.ts'
import { designFor } from './content/designs/links.ts'
import { ANSWER_DRILLS, CODE_DRILLS, DESIGN_DRILLS, STORY_DRILLS } from './content/drills.ts'
import { PROBLEM_OF } from './content/problems/links.ts'

const CODE_MINUTES = { Easy: 15, Medium: 25, Hard: 40 }
const DESIGN_MINUTES = 45, STORY_MINUTES = 20
/** A round is not repeated itself: its problems are, and they have notes of their own. */
type Practised = Exclude<NoteKind, 'round'>
/** One more time: the problem again, a design without looking, a story aloud. */
const AGAIN: Record<Practised, number> = { code: 15, design: 20, story: 5, answer: 5 }
const CATEGORY: Record<Practised, Category> = { code: 'coding', design: 'system_design', story: 'behavioral', answer: 'behavioral' }

const statusOf = (note: NoteState | undefined): ProgressStatus => (!note?.reviewedAt ? 'new' : note.streak > 1 ? 'ready' : 'learning')

export function drillsOf(notes: NoteState[]): { drills: NewDrill[]; past: PastDrill[] } {
  const known = new Map(notes.map(note => [`${note.kind}:${note.key}`, note]))
  const make = (kind: 'code' | 'design', key: string, title: string, minutes: number, lesson: number | null): NewDrill =>
    ({ id: `${kind}:${key}`, category: CATEGORY[kind], title, href: `#/practice/${kind}/${key}`, minutes, lesson, status: statusOf(known.get(`${kind}:${key}`)) })
  // What was begun and not finished comes before anything new.
  const begunFirst = (list: NewDrill[]) => list.sort((a, b) => Number(known.has(b.id)) - Number(known.has(a.id)))
  const code = begunFirst(CODE_DRILLS.map(([id, title, level]) => make('code', id, title, CODE_MINUTES[level], null)))
  const design = begunFirst(DESIGN_DRILLS.map(([id, title, , lesson]) => make('design', id, title, DESIGN_MINUTES, lesson)))

  const stories = notes.filter(note => note.kind === 'story')
  // One story can answer several themes, so the themes are counted, not the stories.
  const themes = STORY_DRILLS.map(([theme, title]): NewDrill => {
    const own = stories.filter(note => note.themes?.includes(theme)), ready = own.filter(note => note.complete), begun = own.find(note => !note.complete)
    return { id: `theme:${theme}`, category: 'behavioral', title, href: `#/practice/stories/${begun?.key ?? `new?theme=${theme}`}`, minutes: STORY_MINUTES, lesson: null, status: !ready.length ? 'new' : ready.some(note => note.streak > 0) ? 'ready' : 'learning' }
  })

  const titles = new Map([...[...code, ...design].map((drill): [string, NewDrill] => [drill.id, drill]), ...ANSWER_DRILLS.map(([id, title]): [string, { title: string }] => [`answer:${id}`, { title }])])
  const past = notes.flatMap((note): PastDrill[] => {
    if (note.kind === 'round') return []
    const id = `${note.kind}:${note.key}`, drill = titles.get(id), title = note.kind === 'story' ? note.title || 'Моя история|My story|내 이야기' : drill?.title
    // Notes of tasks that the trainer no longer has.
    if (title === undefined) return []
    const minutes = AGAIN[note.kind], told = note.kind === 'story' || note.kind === 'answer'
    const written = note.kind === 'story' && note.complete && note.updatedAt > (note.reviewedAt ?? '')
    const again = !written && (told || note.streak > 1)
    return [{
      id, category: CATEGORY[note.kind], title, minutes, dueAt: note.dueAt, doneAt: written ? note.updatedAt : note.reviewedAt,
      href: told ? `#/practice/stories/rehearse?${note.kind}=${note.key}` : `#/practice/${note.kind}/${note.key}`,
      last: { again, minutes: again ? minutes : written ? STORY_MINUTES : (drill as NewDrill).minutes },
    }]
  })
  return { drills: [...design, ...code, ...themes], past }
}

/** The task of the trainer that is the same as a stored question. */
export function drillFor(question: Question): string | null {
  const problem = question.leetcode?.same ? PROBLEM_OF[question.leetcode.id] : undefined
  if (question.category === 'coding' && problem) return `code:${problem}`
  const design = designFor(question)
  return design && `design:${design}`
}

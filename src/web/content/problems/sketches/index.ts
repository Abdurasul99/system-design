import type { Problem } from '../../../code/problem.ts'
import type { Lesson } from '../../../code/sketch.ts'
import type { T } from '../../../i18n.tsx'
import { ARRAYS } from './arrays.ts'
import { CHOICES } from './search.ts'
import { STRUCTURES } from './structures.ts'

export const SKETCHES = { ...ARRAYS, ...STRUCTURES, ...CHOICES }
/** The drawings of a problem, made with one of its own cases. */
export function lessonOf(problem: Problem, t: T): Lesson | null {
  const sketch = SKETCHES[problem.id], [args] = problem.cases[sketch?.of ?? 0] ?? []
  return sketch && args ? sketch.draw(t, args) : null
}

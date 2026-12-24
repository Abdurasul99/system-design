// Which techniques need work first.
import { progressOf, type NoteState } from '../shared/notes.ts'

interface Group { problems: { id: string }[] }
export interface Weakness<G extends Group> { group: G; solved: number; /** Tried without success, or solved only after a look at the solution */ failed: G['problems'][number][] }

/** Failed ones first, then begun ones, then new ones in the order of the course; what is complete comes last. */
export function byWeakness<G extends Group>(groups: G[], notes: NoteState[]): Weakness<G>[] {
  const known = new Map(notes.filter(note => note.kind === 'code').map(note => [note.key, note]))
  const list = groups.map(group => ({
    group, solved: group.problems.filter(problem => progressOf(known.get(problem.id)) === 'solved').length,
    failed: group.problems.filter(problem => progressOf(known.get(problem.id)) === 'again'),
  }))
  const rank = ({ group, solved, failed }: Weakness<G>) => (failed.length ? 0 : solved === group.problems.length ? 3 : solved ? 1 : 2)
  return list.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? b.failed.length - a.failed.length : 0))
}

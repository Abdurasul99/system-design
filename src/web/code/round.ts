// A practice round: two problems the person has not solved, in the time of a real interview.
import { progressOf, type CodeNote, type Note } from '../../shared/notes.ts'
import type { Language, Problem } from './problem.ts'

export const ROUND_MINUTES = 45
/** A round that is going on. It is kept in the browser, so a reload does not lose it and does not stop the clock either. */
export interface Round { startedAt: string; problems: [string, string]; language: Language; code: Record<string, Partial<Record<Language, string>>> }

export const secondsLeft = (round: Pick<Round, 'startedAt'>, now = Date.now()) => Math.max(0, Math.round((Date.parse(round.startedAt) + ROUND_MINUTES * 60_000 - now) / 1000))

export function readRound(text: string | null, known: (id: string) => boolean): Round | null {
  try {
    const round = JSON.parse(text ?? 'null') as Round | null
    return round && Number.isFinite(Date.parse(round.startedAt)) && round.problems.length === 2 && round.problems.every(known) && typeof round.code === 'object' ? round : null
  } catch { return null }
}

/** From this many solved problems on, a hard one may come. */
const READY_FOR_HARD = 20
/**
 * An easier problem first and a harder one second, of two different techniques, as companies do it.
 * New problems of techniques the person has already met come first, then all other new ones, then those that were solved longest ago.
 */
export function pickRound(groups: { id: string; problems: Problem[] }[], notes: Pick<Note<CodeNote>, 'key' | 'reviewedAt' | 'streak'>[], random = Math.random): [Problem, Problem] {
  const noteOf = (problem: Problem) => notes.find(note => note.key === problem.id)
  const solved = notes.filter(note => progressOf(note) === 'solved').length
  const all = groups.flatMap(group => {
    const met = group.problems.some(problem => noteOf(problem)?.reviewedAt)
    return group.problems.map(problem => ({ problem, group: group.id, rank: noteOf(problem)?.reviewedAt ? 2 : met ? 0 : 1, at: noteOf(problem)?.reviewedAt ?? '', chance: random() }))
  }).filter(entry => entry.problem.level !== 'Hard' || solved >= READY_FOR_HARD)
    .sort((a, b) => a.rank - b.rank || a.at.localeCompare(b.at) || a.chance - b.chance)
  // Early on there are few techniques the person has met, and an easy problem of a new one is better than two of the same.
  const first = all.find(entry => entry.problem.level === 'Easy' && entry.rank < 2) ?? all[0]!
  const others = all.filter(entry => entry.group !== first.group && entry.problem.level !== 'Easy')
  const second = others.find(entry => entry.problem.level === 'Hard' && entry.rank < 2 && entry.chance < 0.5) ?? others[0]!
  return [first.problem, second.problem]
}

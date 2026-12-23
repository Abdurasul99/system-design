import type { Group, Problem } from '../../code/problem.ts'
import { HASHING, POINTERS, SEARCH, STACK, WINDOW } from './arrays.ts'
import { BACKTRACKING, DYNAMIC } from './search.ts'
import { DESIGN, GRAPHS, HEAP, LISTS, TREES } from './structures.ts'

/** The order in which they are studied: each group uses only what came before. */
export const GROUPS: Group[] = [HASHING, POINTERS, WINDOW, STACK, SEARCH, LISTS, HEAP, TREES, GRAPHS, DESIGN, BACKTRACKING, DYNAMIC]
export const PROBLEMS: Problem[] = GROUPS.flatMap(group => group.problems)
export const problemById = (id: string | undefined) => PROBLEMS.find(problem => problem.id === id)
export const groupOf = (problem: Problem) => GROUPS.find(group => group.problems.includes(problem))!

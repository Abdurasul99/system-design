// Compares the time and memory a person has named with those of the best solution, without telling the answer.
import type { Problem } from './problem.ts'

/** What most answers are. Anything else can be typed. */
export const COSTS = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(2ⁿ)'] as const
/** `near`: the right kind of answer, but the problem has several sizes that should all be named. */
export type CostVerdict = 'same' | 'near' | 'slower' | 'less' | 'unknown'

const RANK: Record<string, number> = { 1: 0, logn: 1, n: 2, nlogn: 3, 'n^2': 4, 'n^3': 5, '2^n': 6, 'n2^n': 6, 'n!': 7 }
/** Costs of several sizes: how they compare with the common ones, and other ways to write them. */
const SPECIAL: Record<string, { ranks: number[]; same?: string[] }> = {
  '81': { ranks: [0], same: ['1'] }, 'h': { ranks: [2], same: ['n', 'height'] }, 'k': { ranks: [2] }, 'n+m': { ranks: [2], same: ['m+n'] },
  'nklogk': { ranks: [2] }, 'nk': { ranks: [2], same: ['kn'] }, 'nk^2': { ranks: [2], same: ['k^2n'] }, 'nlogm': { ranks: [3], same: ['nlogmax'] }, 'nlogk': { ranks: [3] },
  'rowscolumns': { ranks: [2, 4], same: ['nm', 'mn', 'rc', 'rowscols', 'cells'] }, 'courses+needs': { ranks: [2], same: ['v+e', 'e+v', 'n+m', 'm+n', 'n+e'] }, 'elogv': { ranks: [3], same: ['eloge', '(v+e)logv', '(e+v)logv'] }, 'v+e': { ranks: [2], same: ['e+v', 'n+e', 'n+m'] },
  'capacity': { ranks: [2] }, 'userslimit': { ranks: [2] }, 'n2^n': { ranks: [6] }, '2^target': { ranks: [6], same: ['n^target'] }, 'target': { ranks: [2] }, 'cells3^k': { ranks: [6], same: ['cells4^k', 'nm3^k', 'mn3^k', 'nm4^k', 'mn4^k'] },
  'amountcoins': { ranks: [4], same: ['nm', 'mn', 'coinsamount', 'namount', 'amountn'] }, 'amount': { ranks: [2] }, 'nwordsk': { ranks: [4], same: ['nmk', 'n^3'] },
}
/** The alphabet is limited, so both answers are heard and both are right. */
const EXTRA: Record<string, string[]> = { 'longest-unique-substring': ['1', 'n'], 'min-window': ['1', 'n'] }

/** "O(n · k log k)" and "o(N*k*log k)" are the same answer. */
const plain = (text: string) => text.toLowerCase().replaceAll('²', '^2').replaceAll('³', '^3').replaceAll('ⁿ', '^n').replace(/^\s*[oо]\s*\((.*)\)\s*$/, '$1').replaceAll('**', '^').replace(/[\s·*×]/g, '')

export function judgeCost(problem: Pick<Problem, 'id' | 'cost'>, which: 0 | 1, given: string): CostVerdict {
  const best = plain(problem.cost[which]), said = plain(given), special = SPECIAL[best]
  if (said === best || special?.same?.includes(said) || (which === 1 && EXTRA[problem.id]?.includes(said))) return 'same'
  const rank = RANK[said], ranks = special?.ranks ?? (RANK[best] === undefined ? [] : [RANK[best]])
  if (rank === undefined || !ranks.length) return 'unknown'
  return ranks.includes(rank) ? 'near' : rank > Math.max(...ranks) ? 'slower' : 'less'
}

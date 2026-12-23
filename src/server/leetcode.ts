import type { Practice } from '../shared/types.ts'
import data from './leetcode-data.ts'

const key = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '')
const problems = data.split('\n').map(line => {
  const [id, title, slug, difficulty, paid] = line.split('\t') as [string, string, string, Practice['difficulty'], string?]
  return { id: Number(id), title, url: `https://leetcode.com/problems/${slug}/`, difficulty, paid: paid === '1' }
})
const byTitle = new Map(problems.map(problem => [key(problem.title), problem]))
const byId = new Map(problems.map(problem => [problem.id, problem]))

// Candidates rarely quote the official title. Checked by hand against the wording of each question.
const SAME: Record<string, number> = {
  'Delete duplicate folders in a file system': 1948, 'K closest points to a reference point': 973, 'Dot product of sparse vectors': 1570,
  'LRU cache for query results': 146, 'Design an in-memory Twitter': 355,
}
/** Not the same task, but the same technique: useful training. */
const SIMILAR: Record<string, number> = {
  'Transform one string into another': 1657, 'Currency exchange rate conversion': 399, 'Disjoint Set Union on a 2D grid': 305, 'Minimum platforms for a train schedule': 253,
  'Add course batches with prerequisites': 210, 'Implement a sliding window rate limiter': 362, 'Top View of a Binary Tree': 314,
  'Lowest common ancestor in an N-ary tree': 236, 'In-memory database with TTL and time travel': 981, 'Banking system in stages': 2043,
  'Design an expense-splitting service (Splitwise)': 465, 'Design a parking lot': 1603, 'Design an in-memory cache with TTL and eviction': 146,
  'Design a Unix find-like file search API': 588, 'Merge hierarchical trees by name': 617, 'Social graph with snapshots': 1146,
  'Minimum-length substring with K distinct characters': 340, 'Earliest arrival by train schedule': 743, 'Design a real-time leaderboard': 1244,
  'Design a ticket reservation system with holds': 1845, 'Design a delivery slot booking system (Amazon Fresh)': 729, 'Most frequent value across 10 workers': 347,
}

export function practiceFor(title: string): Practice | null {
  const same = byTitle.get(key(title)) ?? byId.get(SAME[title] ?? 0)
  if (same) return { ...same, same: true }
  const similar = byId.get(SIMILAR[title] ?? 0)
  return similar ? { ...similar, same: false } : null
}

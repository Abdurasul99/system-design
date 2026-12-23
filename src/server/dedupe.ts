// Decides whether two reports describe the same question. Pure functions, no database.
const NOISE = new Set([
  'a', 'an', 'the', 'of', 'for', 'to', 'in', 'on', 'and', 'or', 'with', 'like', 'style', 'design', 'build', 'implement',
  'create', 'system', 'service', 'app', 'application', 'platform', 'problem', 'question', 'simple', 'basic', 'find', 'variation',
])

export function titleTokens(title: string): string[] {
  const words = title.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)
  const stems = words.map(word => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word))
  const meaningful = stems.filter(word => !NOISE.has(word))
  // "Design a system" has nothing left; keep the raw words instead of an empty key.
  return [...new Set(meaningful.length ? meaningful : stems)].sort()
}

export const titleKey = (title: string) => titleTokens(title).join(' ')

/** Same question when the shorter title's words nearly all appear in the longer one. Single-word titles must match exactly. */
export function sameQuestion(first: string, second: string): boolean {
  const a = titleTokens(first)
  const b = titleTokens(second)
  const shared = a.filter(word => b.includes(word)).length
  if (shared === a.length && shared === b.length) return true
  if (Math.min(a.length, b.length) < 2) return false
  // Numbers and roman numerals separate variants: "Word Search II" is not "Word Search".
  const variants = (words: string[]) => words.filter(word => /^\d+$|^i{1,3}$|^iv$|^[2-4]d$/.test(word)).join()
  if (variants(a) !== variants(b)) return false
  return shared / new Set([...a, ...b]).size >= 0.7
}

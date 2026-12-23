import { localDay, type LessonDays } from '../shared/plan.ts'
import { LANGS, type Lang } from '../shared/types.ts'
import { api } from './api.ts'
import { LESSONS } from './content/catalog.ts'

// The key and "completed" are those of the first version of the site, so finished lessons are not lost.
const KEY = 'systemlab'
interface Stored { /** Set only when somebody chooses a language. The older "language" was stored on every visit and says nothing about a choice. */ lang?: unknown; completed?: unknown; days?: unknown; /** The account these lessons were last synchronised with */ account?: unknown }
function load(): Stored {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return value && typeof value === 'object' ? value : {}
  } catch { return {} }
}
const save = (change: Stored) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...change })) } catch { /* private mode: progress lasts until the tab closes */ } }

export function loadLessons(): LessonDays {
  const { completed, days } = load()
  const known = (days && typeof days === 'object' ? days : {}) as Record<string, unknown>
  const done = Array.isArray(completed) ? completed.filter((index): index is number => Number.isInteger(index) && index >= 0 && index < LESSONS.length) : []
  return Object.fromEntries(done.map(index => [index, typeof known[index] === 'string' ? known[index] : '']))
}
const store = (days: LessonDays, account?: number) => save({ completed: Object.keys(days).map(Number), days, ...(account === undefined ? {} : { account }) })

export function setLesson(index: number, done: boolean) {
  const days = loadLessons()
  if (done) days[index] ??= localDay(new Date())
  else delete days[index]
  store(days)
  // The account keeps a copy for other devices. Without a connection the browser still has it.
  void api('PUT', '/lessons', days).catch(() => {})
}

/** After signing in: lessons finished in this browser before it knew the account are added to it; from then on the account decides. */
export async function syncLessons(account: number) {
  const remote = await api<LessonDays | null>('GET', '/lessons')
  const { account: known } = load()
  const local = known === undefined || (known === account && !remote) ? loadLessons() : {}
  const merged = { ...local, ...remote }
  store(merged, account)
  if (Object.keys(merged).length > Object.keys(remote ?? {}).length) await api('PUT', '/lessons', merged)
}

export const loadLang = (): Lang => { const { lang } = load(); return LANGS.find(known => known === lang) ?? LANGS[0] }
export const saveLang = (lang: Lang) => save({ lang })

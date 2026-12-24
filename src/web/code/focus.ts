// The time you have worked on a problem. It is kept per attempt in this browser: another page or a reload does not start it again.

/** `over`: solved, or given up by looking at the solution. */
export interface Clock { attempt: string; ms: number; over: 'solved' | 'looked' | null }
/** For so long you think on your own, then the AI may help. */
export const AI_AFTER_MINUTES = 25
/** A computer that slept did not work on the problem. A tab in the background is only asked about once a minute, so this has to be longer. */
const LONGEST_STEP_MS = 90_000

export const newClock = (attempt: string): Clock => ({ attempt, ms: 0, over: null })
/** The stored clock, unless it belongs to an older attempt. */
export function readClock(text: string | null, attempt: string): Clock {
  try {
    const clock = JSON.parse(text ?? 'null') as Partial<Clock> | null
    if (clock?.attempt === attempt && typeof clock.ms === 'number' && clock.ms >= 0) return { attempt, ms: clock.ms, over: clock.over === 'solved' || clock.over === 'looked' ? clock.over : null }
  } catch { /* damaged: start again */ }
  return newClock(attempt)
}
export const later = (clock: Clock, passed: number): Clock => (clock.over ? clock : { ...clock, ms: clock.ms + Math.min(Math.max(0, passed), LONGEST_STEP_MS) })
/** Minutes until the AI may help, 0 when it may. */
export const minutesToAi = (clock: Clock) => (clock.over ? 0 : Math.max(0, Math.ceil(AI_AFTER_MINUTES - clock.ms / 60_000)))
export const shown = (ms: number) => { const seconds = Math.floor(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` }

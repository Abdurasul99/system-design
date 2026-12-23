import { z } from 'zod'

// An animated drawing written by the AI. It is checked and tidied here, on the server and in the tests alike;
// the page turns it into the same kind of movie as the lessons (content/movie.ts).

export const PICTURES = ['phone', 'browser', 'user', 'server', 'db', 'cache', 'queue', 'balancer', 'gateway', 'worker', 'globe', 'bucket', 'shield', 'card', 'page', 'chart', 'bell', 'clock', 'car', 'box', 'key', 'spark', 'thief', 'search'] as const

const tone = z.enum(['ok', 'fail', 'wait']).nullish()
const changeSchema = z.object({
  part: z.string().describe('id of the part that changes'),
  status: z.string().nullish().describe('Badge on the part, at most 14 characters; an empty string removes it'),
  tone: z.enum(['ok', 'fail', 'wait', '']).nullish().describe('Colour of the part: ok green, fail red, wait yellow, empty string neutral'),
  load: z.number().nullish().describe('How busy the part is, 0-100'),
  waiting: z.number().nullish().describe('How many messages wait inside, 0-24. For queues'),
  data: z.array(z.object({ name: z.string(), value: z.string(), tone })).nullish().describe('What the part stores now, all rows: at most 3, name at most 10 characters, value at most 9. Replaces the rows shown before'),
  down: z.boolean().nullish().describe('true: the part is broken; false: it works again'),
})
const momentSchema = z.object({
  say: z.string().describe('Subtitle: one short sentence, at most 90 characters, about what is seen right now'),
  from: z.string().nullish().describe('id of the part that sends'),
  to: z.string().nullish().describe('id of the part that receives'),
  label: z.string().nullish().describe('What travels, a real value, at most 16 characters, for example GET /p/42'),
  tone,
  changes: z.array(changeSchema).nullish().describe('How parts look after it has arrived'),
  traffic: z.array(z.object({ from: z.string(), to: z.string(), amount: z.number() })).nullish().describe('Constant traffic between two parts: 1 little, 6 a lot, 0 stops it'),
  counters: z.array(z.object({ name: z.string(), value: z.string() })).nullish().describe('Numbers above the drawing, for example Answer in = 200 ms'),
})
const partSchema = z.object({
  id: z.string().describe('Short latin id, for example api'),
  name: z.string().describe('At most 16 characters'),
  picture: z.enum(PICTURES).catch('box'),
  column: z.number().describe('0-3, from left to right along the way of the request'),
  row: z.number().describe('0-2, parts of one kind stand below each other'),
})
const stepSchema = z.object({
  title: z.string().describe('At most 6 words'),
  text: z.string().describe('Two or three plain sentences: what happened and why, with numbers'),
  moments: z.array(momentSchema).describe('2-4 moments that play one after another'),
})
export const sceneSchema = z.object({
  title: z.string().describe('At most 6 words'),
  parts: z.array(partSchema).describe('2-7 parts, each in its own cell'),
  steps: z.array(stepSchema).describe('3-5 steps; every step continues the picture of the previous one'),
})
export type SceneInput = z.infer<typeof sceneSchema>

export type SceneTone = 'ok' | 'fail' | 'wait' | ''
export interface SceneLook { mark?: string; tone?: SceneTone; load?: number; pile?: number; rows?: [name: string, value: string, tone: SceneTone][]; off?: boolean }
export interface SceneMoment { say: string; go?: string; tag?: string; tone?: SceneTone; set: Record<string, SceneLook>; flow: Record<string, number>; meter: Record<string, string> }
export interface Scene {
  title: string
  parts: { id: string; name: string; picture: (typeof PICTURES)[number]; at: [column: number, row: number] }[]
  steps: { title: string; text: string; moments: SceneMoment[] }[]
}

export const frameSchema = z.object({
  caption: z.string().describe('What changed and why, one or two sentences'),
  rows: z.array(z.object({
    label: z.string(),
    cells: z.array(z.object({ value: z.string(), tone: z.enum(['idle', 'active', 'good', 'bad', 'muted']).catch('idle') })),
  })),
})
export type Frame = z.infer<typeof frameSchema>

/** What the assistant draws: a system in motion or an algorithm changing its data. */
export interface Drawing { title: string; scene: Scene | null; frames: Frame[] }

const COLUMNS = 4, ROWS = 3
const cut = (text: string, length: number) => {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= length ? clean : `${clean.slice(0, length - 1).trimEnd()}…`
}
const whole = (value: number, low: number, high: number) => Math.min(high, Math.max(low, Math.round(value)))

/** Gives every part its own cell. A taken cell moves the part to the nearest free one. */
function placeParts(parts: SceneInput['parts']): Scene['parts'] {
  const taken = new Set<string>()
  const placed = parts.map(part => {
    const wanted = [whole(part.column, 0, COLUMNS - 1), whole(part.row, 0, ROWS - 1)] as const
    const free = Array.from({ length: COLUMNS * ROWS }, (_, index) => [index % COLUMNS, Math.floor(index / COLUMNS)] as const).filter(cell => !taken.has(cell.join()))
    const distance = ([column, row]: readonly [number, number]) => Math.abs(column - wanted[0]) * 1.5 + Math.abs(row - wanted[1])
    const [column, row] = free.reduce((best, cell) => (distance(cell) < distance(best) ? cell : best))
    taken.add(`${column},${row}`)
    return { id: part.id, name: cut(part.name, 20), picture: part.picture, at: [column, row] as [number, number] }
  })
  // An empty column or row would only make the others smaller.
  const used = (axis: 0 | 1) => [...new Set(placed.map(part => part.at[axis]))].sort((a, b) => a - b)
  const [columns, rows] = [used(0), used(1)]
  return placed.map(part => ({ ...part, at: [columns.indexOf(part.at[0]), rows.indexOf(part.at[1])] }))
}

/** Makes a playable scene out of what the AI wrote: anything that points at a missing part is left out. Null when nothing is left to play. */
export function tidyScene(input: SceneInput): Scene | null {
  const unique = input.parts.filter((part, index) => /^[\w-]+$/.test(part.id) && input.parts.findIndex(other => other.id === part.id) === index).slice(0, 8)
  if (unique.length < 2) return null
  const known = new Set(unique.map(part => part.id))
  const steps = input.steps.slice(0, 7).map(step => ({
    title: cut(step.title, 80), text: cut(step.text, 600),
    moments: step.moments.slice(0, 6).map((moment): SceneMoment => {
      const travels = moment.from && moment.to && known.has(moment.from) && known.has(moment.to)
      const set: Record<string, SceneLook> = {}
      for (const change of moment.changes ?? []) {
        if (!known.has(change.part)) continue
        set[change.part] = {
          ...set[change.part],
          ...(typeof change.status === 'string' ? { mark: cut(change.status, 18) } : {}),
          ...(typeof change.tone === 'string' ? { tone: change.tone } : {}),
          ...(typeof change.load === 'number' ? { load: whole(change.load, 0, 100) } : {}),
          ...(typeof change.waiting === 'number' ? { pile: whole(change.waiting, 0, 24) } : {}),
          ...(change.data ? { rows: change.data.slice(0, 4).map(row => [cut(row.name, 14), cut(row.value, 12), row.tone ?? ''] as [string, string, SceneTone]) } : {}),
          ...(typeof change.down === 'boolean' ? { off: change.down } : {}),
        }
      }
      return {
        say: cut(moment.say, 130),
        // A packet without a word on it cannot be followed by the eye.
        ...(travels ? { go: `${moment.from}>${moment.to}`, tag: cut(moment.label || '•', 20), tone: moment.tone ?? 'ok' } : {}),
        set,
        flow: Object.fromEntries((moment.traffic ?? []).filter(way => way.from !== way.to && known.has(way.from) && known.has(way.to)).map(way => [`${way.from}>${way.to}`, whole(way.amount, 0, 8)])),
        meter: Object.fromEntries((moment.counters ?? []).slice(0, 3).map(counter => [cut(counter.name, 24), cut(counter.value, 14)])),
      }
    }),
  })).filter(step => step.moments.length > 0)
  return { title: cut(input.title, 80), parts: placeParts(unique), steps }
}

/** What is ready of a scene that is still being written. The last part and the last step may be half done, so they wait. */
export function partialScene(written: unknown): Scene | null {
  const { title, parts, steps } = (written ?? {}) as { title?: unknown; parts?: unknown; steps?: unknown }
  if (!Array.isArray(parts)) return null
  const ready = steps === undefined ? parts.slice(0, -1) : parts
  const input = {
    title: typeof title === 'string' ? title : '',
    parts: ready.flatMap(part => partSchema.safeParse(part).data ?? []),
    steps: (Array.isArray(steps) ? steps.slice(0, -1) : []).flatMap(step => stepSchema.safeParse(step).data ?? []),
  }
  return tidyScene(input)
}

export function tidyFrames(frames: Frame[]): Frame[] {
  return frames.slice(0, 12).map(frame => ({
    caption: cut(frame.caption, 400),
    rows: frame.rows.slice(0, 5).map(row => ({ label: cut(row.label, 30), cells: row.cells.slice(0, 14).map(cell => ({ ...cell, value: cut(cell.value, 14) })) })),
  })).filter(frame => frame.rows.length > 0)
}

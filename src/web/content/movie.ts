// The script format of the lesson animations. Everything here is data and pure functions; components/Movie.tsx draws it.
// Texts are "ru|en|ko"; a text without "|" is the same in every language.
import type { PICTURES, Scene } from '../../shared/scene.ts'

export type Tone = 'ok' | 'fail' | 'wait' | ''
export type IconName = (typeof PICTURES)[number]
export type Row = [name: string, value: string, tone?: Tone]

/** What can be seen on a node. Every beat may change any part of it. */
export interface Look { rows?: Row[]; mark?: string; tone?: Tone; load?: number; pile?: number; off?: boolean; hidden?: boolean; chart?: number[]; limit?: number }
export interface MovieNode extends Look { id: string; icon: IconName | null; name: string; at: [column: number, row: number] }

/** One moment: something may travel along `go` ("a>b" or "a>b>c"), then the nodes change. */
export interface Beat {
  say: string
  go?: string
  tag?: string
  tone?: Tone
  set?: Record<string, Look>
  /** Constant traffic: how many dots are on the way at once; 0 stops it. */
  flow?: Record<string, number>
  meter?: Record<string, string>
}
export interface Movie { nodes: MovieNode[]; steps: Beat[][]; meter?: Record<string, string> }

export interface LessonText {
  title: string; summary: string
  steps: { title: string; text: string }[]
  term: [name: string, text: string]
  quiz: [question: string, options: string[], correct: number, reason: string]
  more: [question: string, answer: string]
  code?: string
  links?: string[]
}

export const node = (id: string, icon: IconName | null, name: string, column: number, row = 0, look: Look = {}): MovieNode => ({ id, icon, name, at: [column, row], ...look })
export const hop = (go: string, tag: string, say: string, set: Record<string, Look> = {}, more: Pick<Beat, 'tone' | 'flow' | 'meter'> = {}): Beat => ({ go, tag, say, set, ...more })
export const now = (say: string, set: Record<string, Look> = {}, more: Pick<Beat, 'flow' | 'meter'> = {}): Beat => ({ say, set, ...more })

export interface Picture { looks: Record<string, Look>; flow: Record<string, number>; meter: Record<string, string> }

/** The state of the stage at one moment. Steps continue each other, so any step can be opened directly. */
export function pictureAt(movie: Movie, step: number, beat: number, arrived: boolean): Picture {
  const looks: Record<string, Look> = Object.fromEntries(movie.nodes.map(({ id, icon: _icon, name: _name, at: _at, ...look }) => [id, look]))
  let flow: Record<string, number> = {}
  let meter = { ...movie.meter }
  movie.steps.slice(0, step + 1).forEach((beats, stepIndex) => beats.forEach((entry, beatIndex) => {
    const reached = stepIndex < step || beatIndex < beat || (beatIndex === beat && arrived)
    if (!reached) return
    for (const [id, look] of Object.entries(entry.set ?? {})) looks[id] = { ...looks[id], ...look }
    flow = { ...flow, ...entry.flow }
    meter = { ...meter, ...entry.meter }
  }))
  return { looks, flow: Object.fromEntries(Object.entries(flow).filter(([, count]) => count > 0)), meter }
}

export interface Room { rows: number; mark: boolean; load: boolean; pile: number; chart: boolean }

/** The most a node ever shows. The space is kept from the start, so nothing jumps while the movie plays. */
export function roomFor(movie: Movie, id: string): Room {
  const looks: Look[] = [movie.nodes.find(entry => entry.id === id)!, ...movie.steps.flat().flatMap(beat => beat.set?.[id] ?? [])]
  return {
    rows: Math.max(0, ...looks.map(look => look.rows?.length ?? 0)), mark: looks.some(look => look.mark), load: looks.some(look => look.load !== undefined),
    pile: Math.max(0, ...looks.map(look => look.pile ?? 0)), chart: looks.some(look => look.chart),
  }
}

/** Every pair of nodes between which something ever travels. */
export function wires(movie: Movie): [string, string][] {
  const pairs = new Map<string, [string, string]>()
  for (const beat of movie.steps.flat()) {
    for (const route of [beat.go ?? '', ...Object.keys(beat.flow ?? {})]) {
      const stops = route.split('>')
      stops.slice(1).forEach((to, index) => { const from = stops[index]!; if (from && from !== to) pairs.set([from, to].sort().join('>'), [from, to]) })
    }
  }
  return [...pairs.values()]
}

export const TRAVEL_MS = 1500
/** How long a moment stays: enough to follow the packet and to read the sentence calmly. */
export function beatMs(beat: Beat, text: string) {
  const travel = beat.go ? TRAVEL_MS * Math.max(1, beat.go.split('>').length - 1) * (beat.go.split('>').length > 2 ? 0.75 : 1) : 0
  return { travel, rest: Math.max(1000, 1100 + text.length * 50 - travel) }
}

const GUESSES: [RegExp, IconName][] = [
  [/redis|memcache|cache|кэш|캐시/i, 'cache'], [/queue|kafka|broker|mqtt|очеред|брокер|큐|브로커|outbox/i, 'queue'],
  [/postgres|sql|\bdb\b|database|база|бд|데이터베이스|table|ledger|dynamo|mongo/i, 'db'], [/balancer|балансировщик|밸런서/i, 'balancer'],
  [/gateway|proxy|шлюз|прокси|게이트웨이/i, 'gateway'], [/worker|consumer|воркер|обработчик|워커|scheduler|планировщик/i, 'worker'],
  [/\bcdn\b|\bdns\b|edge|internet|интернет/i, 'globe'], [/\bs3\b|storage|blob|хранилищ|файл|files?|저장소/i, 'bucket'],
  [/\bllm\b|\bgpu\b|model|модел|\bии\b|모델/i, 'spark'], [/auth|guard|вход|авториз|인증/i, 'shield'], [/pay|bank|wallet|платеж|платёж|банк|кошел|결제|지갑/i, 'card'],
  [/search|index|поиск|индекс|검색/i, 'search'], [/client|user|mobile|phone|app\b|клиент|пользоват|покупател|телефон|클라이언트|사용자|휴대폰/i, 'phone'],
  [/service|server|\bapi\b|сервис|сервер|서비스|서버/i, 'server'],
]
/** A picture for a node that only has a name, for example one named by the AI. */
export const iconFor = (name: string): IconName | null => GUESSES.find(([pattern]) => pattern.test(name))?.[1] ?? null

interface Path { path: number[]; tag: string; tone: Tone }
/** Turns a plain list of steps, as the AI or a company case has it, into a movie. */
export function movieFromPaths(names: string[], steps: Path[]): Movie {
  const pictures = names.map(iconFor)
  const known = pictures.filter(Boolean).length * 2 >= names.length
  const calm = Object.fromEntries(names.map((_, index) => [`n${index}`, { tone: '' as Tone, mark: '' }]))
  return {
    nodes: names.map((name, index) => node(`n${index}`, known ? pictures[index] ?? 'box' : null, name, index)),
    steps: steps.map(({ path, tag, tone }) => [{ go: path.map(stop => `n${stop}`).join('>'), tag, tone, say: '', set: { ...calm, [`n${path.at(-1)}`]: { tone, mark: tag } } }]),
  }
}

/** A drawing by the AI is written in one language, so a "|" in its texts must not be taken for a border between languages. */
const plain = (text: string) => text.replaceAll('|', '¦')
export function movieFromScene(scene: Scene): Movie {
  const words = (record: Record<string, string>) => Object.fromEntries(Object.entries(record).map(([name, value]) => [plain(name), plain(value)]))
  return {
    nodes: scene.parts.map(part => ({ id: part.id, icon: part.picture, name: plain(part.name), at: part.at })),
    steps: scene.steps.length ? scene.steps.map(step => step.moments.map(moment => ({
      ...moment, say: plain(moment.say), ...(moment.tag ? { tag: plain(moment.tag) } : {}), meter: words(moment.meter),
      set: Object.fromEntries(Object.entries(moment.set).map(([id, look]) => [id, { ...look, ...(look.mark ? { mark: plain(look.mark) } : {}), ...(look.rows ? { rows: look.rows.map(([name, value, tone]): Row => [plain(name), plain(value), tone]) } : {}) }])),
    }))) : [[{ say: '' }]],
  }
}

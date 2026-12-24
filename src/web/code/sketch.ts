// Drawings that explain a coding problem. The third one is recorded while the real algorithm runs, so it cannot disagree with the code.
import type { T } from '../i18n.tsx'
import type { Json } from './problem.ts'

export type Tone = 'idle' | 'active' | 'good' | 'bad' | 'muted'
/** `under`: the name of a pointer or a remark below the cell. An empty value is an empty box. */
export interface Cell { value: string; tone: Tone; under: string }
export type Block =
  | { kind: 'row'; label: string; cells: Cell[]; /** A linked list */ arrows: boolean }
  | { kind: 'grid'; label: string; rows: Cell[][] }
  /** Level by level, null where there is no node */
  | { kind: 'tree'; nodes: (Cell | null)[] }
  /** Places in percent of the drawing */
  | { kind: 'graph'; nodes: (Cell & { id: string; x: number; y: number })[]; edges: { from: string; to: string; label: string; tone: Tone; arrow: boolean }[] }
  | { kind: 'bars'; cells: Cell[]; /** Water between two walls */ water: [from: number, to: number, level: number] | null }
  | { kind: 'spans'; label: string; end: number; spans: { from: number; to: number; tone: Tone }[]; at: number | null }
  /** A calculation in one line */
  | { kind: 'note'; text: string; tone: Tone }
export interface Frame { say: string; blocks: Block[] }
/** `one` and `two` belong to the first two hints, `walk` to the third. `answer` is what the recorded run has found. */
export interface Lesson { one: Block[]; two: Block[]; walk: Frame[]; answer: Json }
/** `of`: which case of the problem is drawn. For a class the arguments are its calls. */
export interface Sketch { of: number; draw: (t: T, args: Json[]) => Lesson }

export const sketch = <Args extends unknown[]>(draw: (t: T, ...args: Args) => Lesson, of = 0): Sketch => ({ of, draw: (t, args) => draw(t, ...structuredClone(args) as unknown as Args) })

type Look = (index: number) => Tone | false | undefined
type Under = Record<number, string | undefined>
const cell = (value: unknown, tone?: Tone | false, under?: string): Cell => ({ value: value === null || value === undefined ? '' : String(value), tone: tone || 'idle', under: under ?? '' })
const cells = (values: Iterable<unknown>, tone: Look = () => false, under: Under = {}) => [...values].map((value, index) => cell(value, tone(index), under[index]))
export const row = (label: string, values: Iterable<unknown>, tone?: Look, under?: Under): Block => ({ kind: 'row', label, cells: cells(values, tone, under), arrows: false })
export const list = (label: string, values: Iterable<unknown>, tone?: Look, under?: Under): Block => ({ kind: 'row', label, cells: cells(values, tone, under), arrows: true })
export const grid = (rows: unknown[][], tone: (r: number, c: number) => Tone | false | undefined = () => false, label = ''): Block => ({ kind: 'grid', label, rows: rows.map((line, r) => line.map((value, c) => cell(value, tone(r, c)))) })
/** Tones and remarks by the value of the node; the values in a drawing do not repeat. */
export const tree = (values: (string | number | null)[], tone: Record<string, Tone> = {}, under: Record<string, string> = {}): Block => ({ kind: 'tree', nodes: values.map(value => (value === null ? null : cell(value, tone[value], under[value]))) })
export const bars = (values: number[], tone?: Look, under?: Under, water: [number, number, number] | null = null): Block => ({ kind: 'bars', cells: cells(values, tone, under), water })
export const spans = (label: string, end: number, pairs: number[][], tone: Look = () => false, at: number | null = null): Block => ({ kind: 'spans', label, end, spans: pairs.map(([from, to], index) => ({ from: from!, to: to!, tone: tone(index) || 'idle' })), at })
export const note = (text: string, tone: Tone = 'idle'): Block => ({ kind: 'note', text, tone })
export type Place = [id: string, x: number, y: number]
export const graph = (places: Place[], edges: (readonly [from: string | number, to: string | number, label?: string | number, tone?: Tone | false])[], tone: Record<string, Tone> = {}, under: Record<string, string> = {}, arrow = true): Block =>
  ({ kind: 'graph', nodes: places.map(([id, x, y]) => ({ id, x, y, ...cell(id, tone[id], under[id]) })), edges: edges.map(([from, to, label, look]) => ({ from: String(from), to: String(to), label: String(label ?? ''), tone: look || 'idle', arrow })) })

/** Names of pointers under their cells; two in one place stand together. */
export function at(pointers: Record<string, number>): Under {
  const under: Under = {}
  for (const [name, index] of Object.entries(pointers)) under[index] = under[index] ? `${under[index]} ${name}` : name
  return under
}

/** Where the nodes of a tree stand: from left to right in order, from top to bottom by level. In a list of levels only real nodes have children. */
export function placesOf(nodes: (Cell | null)[]): { x: number; y: number; parent: number }[] {
  const parent = nodes.map(() => -1), left = nodes.map(() => -1), right = nodes.map(() => -1), level = nodes.map(() => 0)
  let next = 1
  for (let index = 0; index < nodes.length; index++) {
    if (!nodes[index]) continue
    for (const side of [left, right]) if (next < nodes.length) { parent[next] = index; level[next] = level[index]! + 1; side[index] = next++ }
  }
  let place = 0
  const x = nodes.map(() => 0)
  const walk = (index: number) => { if (index < 0 || !nodes[index]) return; walk(left[index]!); x[index] = place++; walk(right[index]!) }
  walk(nodes.length ? 0 : -1)
  return nodes.map((_, index) => ({ x: x[index]!, y: level[index]!, parent: parent[index]! }))
}

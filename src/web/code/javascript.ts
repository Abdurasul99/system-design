// Runs a solution in JavaScript. Used by the worker, and by the tests in Node.
import type { Job, Json, Problems, Report } from './problem.ts'

class ListNode { constructor(public val: Json = 0, public next: ListNode | null = null) {} }
class TreeNode { constructor(public val: Json = 0, public left: TreeNode | null = null, public right: TreeNode | null = null) {} }

const listFrom = (values: Json[]) => values.reduceRight<ListNode | null>((next, value) => new ListNode(value, next), null)
function treeFrom(values: Json[]): TreeNode | null {
  if (values.length === 0 || values[0] === null) return null
  const root = new TreeNode(values[0])
  const waiting = [root]
  for (let index = 1; index < values.length;) {
    const node = waiting.shift()!
    for (const side of ['left', 'right'] as const) {
      const value = values[index++]
      if (value !== undefined && value !== null) waiting.push(node[side] = new TreeNode(value))
    }
  }
  return root
}
/** A list that runs in a circle would never end. */
const MOST_NODES = 200_000
function arrayFromList(node: ListNode | null): Json[] {
  const values: Json[] = []
  for (; node; node = node.next) { values.push(node.val); if (values.length > MOST_NODES) throw new Error('The list runs in a circle') }
  return values
}
function arrayFromTree(root: TreeNode | null): Json[] {
  const values: Json[] = []
  const waiting: (TreeNode | null)[] = [root]
  for (let index = 0; index < waiting.length; index++) {
    const node = waiting[index]
    values.push(node ? node.val : null)
    if (node) waiting.push(node.left ?? null, node.right ?? null)
    if (values.length > MOST_NODES) throw new Error('The tree runs in a circle')
  }
  while (values.length && values.at(-1) === null) values.pop()
  return values
}

const given = (value: Json, type: string | undefined): unknown => (type === 'list' ? listFrom(value as Json[]) : type === 'tree' ? treeFrom(value as Json[]) : value)
/** What the solution returned, as plain data: -0 becomes 0, a Set an array, nothing null. */
function plain(value: unknown): Json {
  if (value === undefined || value === null) return null
  if (value instanceof ListNode) return arrayFromList(value)
  if (value instanceof TreeNode) return arrayFromTree(value)
  if (value instanceof Set) return [...value].map(plain)
  if (value instanceof Map) return [...value].map(plain)
  if (ArrayBuffer.isView(value)) return Array.from(value as unknown as ArrayLike<unknown>, plain)
  if (Array.isArray(value)) return Array.from(value, plain)
  if (typeof value === 'number') return Number.isFinite(value) ? value + 0 : String(value)
  if (typeof value === 'boolean' || typeof value === 'string') return value
  return String(value)
}
const returned = (value: unknown, type: string): Json => ((type === 'list' || type === 'tree') && (value === null || value === undefined) ? [] : plain(value))

/** The browser adds two lines before the code. */
const LINES_BEFORE = 2
function explain(error: unknown): Problems {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  const line = error instanceof Error ? /<anonymous>:(\d+):\d+/.exec(error.stack ?? '')?.[1] : undefined
  return { message, line: line ? Number(line) - LINES_BEFORE : null }
}

const MOST_PRINTED = 2000
const show = (value: unknown) => (typeof value === 'string' ? value : value instanceof ListNode || value instanceof TreeNode || (value !== null && typeof value === 'object') ? JSON.stringify(plain(value) === '[object Object]' ? value : plain(value)) : String(value))

export async function runJavaScript(job: Job, report: (report: Report) => void) {
  let printed = ''
  const print = (...values: unknown[]) => { if (printed.length < MOST_PRINTED) printed = `${printed}${values.map(show).join(' ')}\n`.slice(0, MOST_PRINTED) }
  const console = { log: print, info: print, debug: print, warn: print, error: print, table: print }
  let solution: unknown
  try {
    // eslint-disable-next-line no-new-func -- the whole purpose: the person's own code, in a worker without the page and the network.
    solution = new Function('ListNode', 'TreeNode', 'console', `"use strict";${job.code}\n;return typeof ${job.name} === 'undefined' ? undefined : ${job.name}`)(ListNode, TreeNode, console)
  } catch (error) { return report({ type: 'broken', error: explain(error) }) }
  if (typeof solution !== 'function') return report({ type: 'broken', error: { message: `ReferenceError: ${job.name} is not defined`, line: null } })
  for (const [index, args] of job.cases.entries()) {
    printed = ''
    report({ type: 'start', index })
    const started = performance.now()
    try {
      let got: Json
      if (job.methods) {
        const [first, ...calls] = args as [string, ...Json[]][]
        const object = new (solution as new (...rest: Json[]) => Record<string, (...rest: Json[]) => unknown>)(...first!.slice(1))
        const answers: Json[] = [null]
        for (const [method, ...rest] of calls) answers.push(plain(await object[method]!(...rest)))
        got = answers
      } else {
        const values = args.map((value, position) => given(value, job.types[position]))
        const value = await (solution as (...rest: unknown[]) => unknown)(...values)
        // The task changes its input instead of returning something.
        got = job.returns === 'void' ? plain(values[0]) : returned(value, job.returns)
      }
      report({ type: 'result', index, got, printed, ms: performance.now() - started })
    } catch (error) { report({ type: 'result', index, error: explain(error), printed, ms: performance.now() - started }) }
  }
  report({ type: 'end' })
}

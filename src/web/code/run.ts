import { isRight, jobFor, type Case, type Json, type Language, type Problem, type Problems, type Report } from './problem.ts'
import { PYTHON_FOLDER } from './python.ts'

export interface Outcome {
  /** One entry per case that was reached */
  results: { ok: boolean; got?: Json; error?: Problems; printed: string; ms: number }[]
  /** The code could not be read at all */
  broken: Problems | null
  /** The case that did not finish in time */
  late: number | null
  passed: boolean
}

/** One case may take this long. The browser runs Python several times slower than a computer does. */
const LIMIT_MS: Record<Language, number> = { javascript: 2500, python: 8000 }
/** Python is about 5 MB and is loaded once; on a slow line this takes a while. */
const LOADING_MS = 90_000

const workers: Partial<Record<Language, Worker>> = {}
function workerFor(language: Language) { return workers[language] ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) }
/** The only way to stop code that runs in circles. */
function drop(language: Language) { workers[language]?.terminate(); delete workers[language] }

export function run(problem: Problem, language: Language, code: string, cases: Case[], onLoading: () => void, signal?: AbortSignal): Promise<Outcome> {
  return new Promise(resolve => {
    const worker = workerFor(language)
    const outcome: Outcome = { results: [], broken: null, late: null, passed: false }
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = () => {
      clearTimeout(timer)
      worker.onmessage = worker.onerror = null
      signal?.removeEventListener('abort', cancel)
      resolve({ ...outcome, passed: outcome.results.length === cases.length && outcome.results.every(result => result.ok) })
    }
    const cancel = () => { drop(language); finish() }
    const watch = (ms: number, late: number | null) => { clearTimeout(timer); timer = setTimeout(() => { drop(language); if (late === null) outcome.broken = { message: 'timeout', line: null }; outcome.late = late; finish() }, ms) }
    signal?.addEventListener('abort', cancel)
    worker.onerror = event => { outcome.broken = { message: event.message || 'worker', line: null }; drop(language); finish() }
    worker.onmessage = ({ data: report }: MessageEvent<Report>) => {
      if (report.type === 'loading') onLoading()
      if (report.type === 'start') watch(LIMIT_MS[language], report.index)
      if (report.type === 'result') {
        const { type: _type, index, ...result } = report
        const ok = !result.error && isRight(problem, result.got, cases[index]![1])
        outcome.results.push({ ...result, ok })
      }
      if (report.type === 'broken') outcome.broken = report.error
      if (report.type === 'broken' || report.type === 'end') finish()
    }
    watch(LOADING_MS, null)
    worker.postMessage(jobFor(problem, language, code, cases, new URL(PYTHON_FOLDER, document.baseURI).href))
  })
}

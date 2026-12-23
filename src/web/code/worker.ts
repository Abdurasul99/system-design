// The place where the person's code runs: away from the page, without the network, and it can be stopped at any time.
import { runJavaScript } from './javascript.ts'
import type { Job, Report } from './problem.ts'
import { preparePython, runPython, type Python } from './python.ts'

const post = postMessage as (report: Report) => void

/** The site is out of reach for the code, for example for one copied from somewhere. Other sites are closed by the policy that the server sends with this file, also for `import`. */
function closeTheDoors() {
  for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'Worker', 'SharedWorker', 'BroadcastChannel', 'indexedDB', 'caches', 'importScripts', 'Request', 'cookieStore', 'FontFace', 'webkitRequestFileSystem', 'webkitRequestFileSystemSync']) {
    for (let place: object | null = globalThis; place; place = Object.getPrototypeOf(place) as object | null) {
      if (Object.hasOwn(place, name)) Object.defineProperty(place, name, { value: undefined, configurable: false, writable: false })
    }
  }
}

let python: Promise<Python> | null = null
async function load(folder: string) {
  const { loadPyodide } = await import(/* @vite-ignore */ `${folder}pyodide.mjs`) as { loadPyodide: (options: { indexURL: string }) => Promise<Python> }
  return preparePython(await loadPyodide({ indexURL: folder }))
}

let closed = false
onmessage = async ({ data: job }: MessageEvent<Job>) => {
  try {
    if (job.language === 'python') {
      if (!python) post({ type: 'loading' })
      python ??= load(job.python)
      await python
    }
    if (!closed) { closeTheDoors(); closed = true }
    // From here on it is the person's code that takes the time, also outside of the function.
    post({ type: 'start', index: 0 })
    if (job.language === 'python') runPython(await python!, job, post)
    else await runJavaScript(job, post)
  } catch (error) { post({ type: 'broken', error: { message: error instanceof Error ? error.message : String(error), line: null } }) }
}

import { readFileSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { PYTHON_FILES, PYTHON_FOLDER, PYTHON_VERSION } from './src/web/code/python.ts'

/** Python for the coding problems is served by the site itself, in a folder named after its version, so browsers may keep it forever. */
function python(): Plugin {
  const source = 'node_modules/pyodide'
  const { version } = JSON.parse(readFileSync(`${source}/package.json`, 'utf8')) as { version: string }
  if (version !== PYTHON_VERSION) throw new Error(`Set PYTHON_VERSION in src/web/code/python.ts to ${version}.`)
  const TYPES: Record<string, string> = { '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.zip': 'application/zip' }
  return {
    name: 'python',
    configureServer(server) {
      server.middlewares.use(`/${PYTHON_FOLDER}`, (request, response, next) => {
        const name = (request.url ?? '').slice(1).split('?')[0]!
        if (!PYTHON_FILES.includes(name)) return next()
        response.setHeader('content-type', TYPES[path.extname(name)]!)
        response.end(readFileSync(`${source}/${name}`))
      })
    },
    generateBundle() { for (const name of PYTHON_FILES) this.emitFile({ type: 'asset', fileName: `${PYTHON_FOLDER}${name}`, source: readFileSync(`${source}/${name}`) }) },
  }
}

export default defineConfig({
  plugins: [react(), python()],
  base: './',
  worker: { format: 'es' },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8787' } },
})

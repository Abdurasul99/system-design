// Packs the built site and the API into the folder that `vercel deploy --prebuilt` uploads.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

const out = '.vercel/output'
const api = `${out}/functions/api.func`
rmSync(out, { recursive: true, force: true })
mkdirSync(api, { recursive: true })
cpSync('dist', `${out}/static`, { recursive: true })
await build({
  entryPoints: ['src/server/vercel.ts'], outfile: `${api}/index.mjs`, bundle: true, platform: 'node', format: 'esm', target: 'node22',
  external: ['@electric-sql/pglite', 'pg-native'],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
})
writeFileSync(`${api}/.vc-config.json`, JSON.stringify({
  runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 300, regions: ['fra1'],
}))
writeFileSync(`${out}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/api/(.*)', dest: '/api' },
    { handle: 'filesystem' },
  ],
  // Once a day the vacancies are collected even when nobody opens the site.
  crons: [{ path: '/api/cron/vacancies', schedule: '0 21 * * *' }],
}))

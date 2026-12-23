// Packs the built site and the API into the folder that `vercel deploy --prebuilt` uploads.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { pack } from './pack.mjs'

const out = '.vercel/output'
const api = `${out}/functions/api.func`
rmSync(out, { recursive: true, force: true })
mkdirSync(api, { recursive: true })
cpSync('dist', `${out}/static`, { recursive: true })
await pack('src/server/vercel.ts', `${api}/index.mjs`)
// A server that cannot even be loaded must not be published. Loading does not connect to anything.
if (typeof (await import(pathToFileURL(`${api}/index.mjs`).href)).default !== 'function') throw new Error('The packed server has no handler.')
writeFileSync(`${api}/.vc-config.json`, JSON.stringify({
  runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 300, regions: ['fra1'],
}))
writeFileSync(`${out}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    // The person's code runs in this worker. The same text is in src/server/app.ts.
    { src: '/assets/worker-(.*)', headers: { 'content-security-policy': "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self'" }, continue: true },
    { src: '/api/(.*)', dest: '/api' },
    { handle: 'filesystem' },
  ],
  // Once a day the vacancies are collected even when nobody opens the site.
  crons: [{ path: '/api/cron/vacancies', schedule: '0 21 * * *' }],
}))

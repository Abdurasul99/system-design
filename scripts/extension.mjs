// Packs the browser extension for the download button on the "Jobs" page.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zipSync } from 'fflate'

const folder = 'job-applications'
writeFileSync('dist/extension.zip', zipSync({ [folder]: Object.fromEntries(readdirSync('extension').map(name => [name, new Uint8Array(readFileSync(`extension/${name}`))])) }))

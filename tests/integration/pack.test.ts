import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { pack } from '../../scripts/pack.mjs'
import type * as cv from '../../src/server/jobs/cv.ts'
import { PDF } from '../jobs.ts'

test('the file for Vercel can be loaded without node_modules, and the packed reader understands a PDF', async t => {
  // Arrange: outside the project, where no library can be found by accident.
  const folder = mkdtempSync(path.join(tmpdir(), 'packed-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const load = async (entry: string, name: string) => { const file = path.join(folder, name); await pack(entry, file); return await import(pathToFileURL(file).href) as unknown }

  // The handler is not called: it would connect to the database of the settings.
  assert.equal(typeof (await load('src/server/vercel.ts', 'server.mjs') as { default: unknown }).default, 'function')
  const { readCv } = await load('src/server/jobs/cv.ts', 'cv.mjs') as typeof cv
  assert.equal(await readCv(new TextEncoder().encode(PDF), 'pdf'), 'Backend Developer\nNode.js, PostgreSQL')
})

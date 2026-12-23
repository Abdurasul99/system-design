import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

// The background script runs with an empty browser: only its rules about addresses are used here.
const nothing = { addListener() {} }
const context = vm.createContext({ URL, chrome: { runtime: { getManifest: () => ({ host_permissions: ['https://site.test/*'] }), onMessage: nothing }, tabs: { onRemoved: nothing } } })
vm.runInContext(`${readFileSync('extension/background.js', 'utf8')}\nglobalThis.isItsForm = isItsForm; globalThis.isConfirmation = isConfirmation`, context)
const { isItsForm, isConfirmation } = context as unknown as Record<'isItsForm' | 'isConfirmation', (own: object, address: string) => boolean>
const own = (formUrl: string, submitted = false) => ({ vacancy: { formUrl }, ...(submitted ? { submitted: {} } : {}) })

const GREENHOUSE = 'https://job-boards.greenhouse.io/embed/job_app?for=gitlab&token=11', LEVER = 'https://jobs.lever.co/octo/aa-1/apply', ASHBY = 'https://jobs.ashbyhq.com/Le%20gora/bb-2/application'
test('the CV goes only to the form that was opened', () => {
  for (const [form, address] of [
    [GREENHOUSE, GREENHOUSE], [GREENHOUSE, 'https://job-boards.greenhouse.io/gitlab/jobs/11?gh_src=x'], [GREENHOUSE, 'https://boards.greenhouse.io/gitlab/jobs/11'], [LEVER, `${LEVER}?source=x`], [ASHBY, 'https://jobs.ashbyhq.com/le%20gora/bb-2/application'],
  ] as const) assert.ok(isItsForm(own(form), address), address)
  for (const [form, address] of [
    [GREENHOUSE, 'https://job-boards.greenhouse.io/embed/job_app?for=other&token=11'], [GREENHOUSE, 'https://job-boards.greenhouse.io/other/jobs/99?for=gitlab&token=11'], [GREENHOUSE, 'https://job-boards.greenhouse.io/embed/job_app?for=other&token=99&for=gitlab&token=11'],
    [GREENHOUSE, 'https://job-boards.greenhouse.io/gitlab/other/11'], [GREENHOUSE, 'https://job-boards.greenhouse.io.evil.test/gitlab/jobs/11'], [GREENHOUSE, 'https://jobs.lever.co/gitlab/11'],
    [LEVER, 'https://jobs.lever.co/other/aa-1/apply'], [LEVER, 'https://jobs.lever.co/octo/aa-2/apply'], [LEVER, 'https://jobs.lever.co/octo%2Faa-1/x'], [LEVER, 'https://jobs.lever.co/%E0%A4%A/aa-1'], [ASHBY, 'https://jobs.ashbyhq.com/'],
  ] as const) assert.ok(!isItsForm(own(form), address), address)
})
test('a page after sending counts only when something was sent', () => {
  const thanks = 'https://job-boards.greenhouse.io/embed/job_app/confirmation'
  assert.ok(isConfirmation(own(GREENHOUSE, true), thanks))
  assert.ok(!isConfirmation(own(GREENHOUSE), thanks))
  assert.ok(!isConfirmation(own(GREENHOUSE, true), 'https://jobs.lever.co/octo/aa-1/thanks'))
  assert.ok(!isConfirmation(own(GREENHOUSE, true), GREENHOUSE))
})

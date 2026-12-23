import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, type BrowserContext, type Page } from 'playwright-core'
import type { Application, JobsState } from '../../src/shared/jobs.ts'
import { base64, CV, fakeBoards } from '../jobs.ts'
import { formAt } from './forms.ts'
import { startSite, type Site } from './site.ts'

/** The ordinary Chrome refuses extensions from the command line, so this test needs the browser of Playwright: npx playwright install chromium */
function findChromium() {
  if (process.env.E2E_CHROMIUM) return process.env.E2E_CHROMIUM
  if (existsSync(chromium.executablePath())) return chromium.executablePath()
  const store = [path.join(homedir(), 'AppData/Local/ms-playwright'), path.join(homedir(), '.cache/ms-playwright'), path.join(homedir(), 'Library/Caches/ms-playwright')].find(existsSync)
  return store && readdirSync(store).filter(name => /^chromium-\d+$/.test(name)).sort().reverse()
    .flatMap(name => ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux64/chrome', 'chrome-linux/chrome'].map(file => path.join(store, name, file))).find(existsSync)
}
const executablePath = findChromium()
const skip = executablePath ? false : 'the browser of Playwright is not installed'

let site: Site, companies: Server, context: BrowserContext, folder: string, page: Page
const api = async <Result>(method: string, address: string, data?: unknown) => await (await context.request.fetch(`${site.url}api/jobs${address}`, { method, headers: { 'content-type': 'application/json' }, ...(data ? { data } : {}) })).json() as Result
const formOf = async (host: string) => {
  for (let tries = 0; tries < 100; tries++) { const found = context.pages().find(tab => tab.url().includes(host)); if (found) return found; await page.waitForTimeout(100) }
  throw new Error(`no tab of ${host}: ${context.pages().map(tab => tab.url()).join(', ')}`)
}
const panel = (form: Page) => form.locator('#job-helper [role=status] span')

before(async () => {
  if (skip) return
  site = await startSite({ vacancies: fakeBoards() })
  folder = mkdtempSync(path.join(tmpdir(), 'job-helper-'))
  const copy = path.join(folder, 'extension')
  cpSync('extension', copy, { recursive: true })
  const patch = (name: string, from: string, to: string) => { const file = path.join(copy, name), old = readFileSync(file, 'utf8'); assert.ok(old.includes(from)); writeFileSync(file, old.replaceAll(from, to)) }
  // The forms come from this computer, which has no certificate for the names of the companies.
  companies = createServer((request, response) => { const body = formAt(request.headers.host!, request.url!); response.writeHead(body ? 200 : 404, { 'content-type': 'text/html' }).end(body ?? '') })
  await new Promise<void>(resolve => companies.listen(0, '127.0.0.1', resolve))
  patch('manifest.json', 'https://applydesk.uz/*', 'http://localhost/*')
  patch('manifest.json', 'https://', 'http://')
  patch('background.js', 'url: vacancy.formUrl,', "url: vacancy.formUrl.replace('https:', 'http:'),")
  patch('background.js', "chrome.runtime.getManifest().host_permissions[0].replace('/*', '')", `'${site.url.slice(0, -1)}'`)
  context = await chromium.launchPersistentContext(path.join(folder, 'profile'), {
    executablePath: executablePath!, headless: false, viewport: { width: 1280, height: 900 },
    // Every address leads to this computer, whatever the pages ask for.
    args: ['--headless=new', `--disable-extensions-except=${copy}`, `--load-extension=${copy}`, `--host-resolver-rules=MAP * 127.0.0.1:${(companies.address() as AddressInfo).port} , EXCLUDE localhost`],
  })
  context.setDefaultTimeout(15_000)
  await context.addCookies((await site.person('applicant')).cookies)
  page = context.pages()[0]!
  await api('GET', '')
  for (let state = await api<JobsState>('GET', ''); state.refreshing || !state.updatedAt; state = await api<JobsState>('GET', '')) await page.waitForTimeout(200)
  const { applicant } = await api<JobsState>('PUT', '/cv', { name: 'Aziz_CV.txt', data: base64(CV) })
  const { contacts, profile, facts, wishes } = applicant!
  await api('PUT', '/applicant', { contacts, profile, wishes, facts: { ...facts, authorizedIn: ['KR'], relocate: 'yes' } })
})
after(async () => { if (skip) return; await context?.close(); await site?.stop(); companies?.close(); rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) })

test('three forms are filled in, sent only by the person and appear in the list', { skip }, async () => {
  // Act: one button on the site opens the forms.
  await page.goto(`${site.url}#/jobs`)
  await page.locator('.band .primary.large').click()
  const [greenhouse, lever, ashby] = await Promise.all([formOf('greenhouse'), formOf('lever'), formOf('ashbyhq')])
  await Promise.all([greenhouse, lever, ashby].map(form => panel(form).filter({ hasText: /yellow|check the form/i }).waitFor()))

  // Assert: facts, the text of the AI, the file and the lists are in their places.
  assert.deepEqual(await greenhouse.evaluate(() => ({
    fields: ['first_name', 'last_name', 'email', 'question_3', 'question_4'].map(id => (document.getElementById(id) as HTMLInputElement).value), file: (document.getElementById('resume') as HTMLInputElement).files![0]!.name,
    lists: [...document.querySelectorAll('.select__single-value')].map(value => value.textContent), ticks: [...document.querySelectorAll<HTMLInputElement>('[type=checkbox]:checked')].map(box => box.id), letter: (document.getElementById('cover_letter_text') as HTMLTextAreaElement).value,
  })), {
    fields: ['Aziz', 'Karimov', 'aziz.karimov@example.com', 'I build Node.js services and want to work on yours.', ''], file: 'Aziz_CV.txt',
    lists: ['No', 'GitLab careers page', 'Decline To Self Identify'], ticks: ['c1'], letter: 'I build Node.js services and want to work on yours.\n\nAziz Karimov',
  })
  assert.deepEqual(await lever.evaluate(() => [...new FormData(document.forms[0]!)].map(([, value]) => (value instanceof File ? value.name : value))), ['Aziz_CV.txt', 'Aziz Karimov', 'aziz.karimov@example.com', 'Seoul, KOR', 'Yes'])
  // A remote vacancy without a country: whether a visa is needed is for the person to say.
  assert.deepEqual([await ashby.locator('._active_1').allInnerTexts(), await ashby.locator('.job-helper-open').allInnerTexts()].map(list => list.map(entry => entry.replace(/\s+/g, ' '))), [['Yes'], ['Will you require sponsorship for a visa? YesNo']])
  assert.equal(await lever.locator('.job-helper-open').count(), 0)
  assert.equal(await greenhouse.locator('.job-helper-open').count(), 1)
  assert.match(await panel(greenhouse).innerText(), /1 question is for you/)
  // Nothing has been sent and nothing is written down yet.
  assert.deepEqual((await api<JobsState>('GET', '')).applications, [])

  // The company refuses a form with an empty answer. After a reload it is filled in again.
  await greenhouse.getByRole('button', { name: 'Submit application' }).click()
  await panel(greenhouse).filter({ hasText: 'Waiting for the company' }).waitFor()
  await greenhouse.reload()
  await panel(greenhouse).filter({ hasText: /1 question is for you/ }).waitFor()
  assert.equal(await greenhouse.locator('#first_name').inputValue(), 'Aziz')
  assert.deepEqual((await api<JobsState>('GET', '')).applications, [])

  // The tab goes to a form of another company: the CV and the answers are not for that one.
  await ashby.goto('http://jobs.ashbyhq.com/other/bbbbbbbb-0000-4000-8000-000000000002/application')
  await ashby.waitForTimeout(1500)
  assert.deepEqual([await ashby.locator('#job-helper').count(), await ashby.locator('[name=_systemfield_name]').inputValue(), await ashby.evaluate(() => document.querySelector<HTMLInputElement>('[type=file]')!.files!.length)], [0, '', 0])

  // A form that was closed without sending comes back with the next start.
  await ashby.close()
  await page.bringToFront()
  await page.locator('.band .primary.large').click()
  const again = await formOf('ashbyhq')
  await panel(again).filter({ hasText: /yellow/ }).waitFor()

  // Act: the person answers the question that is left and presses "Submit".
  await greenhouse.locator('#question_4').fill('80,000 EUR')
  await panel(greenhouse).filter({ hasText: 'press Submit' }).waitFor()
  const closed = greenhouse.waitForEvent('close')
  await greenhouse.getByRole('button', { name: 'Submit application' }).click()
  await closed
  const [sent] = (await api<JobsState>('GET', '')).applications as [Application]
  assert.deepEqual([sent.company, sent.status, sent.cvName], ['GitLab', 'applied', 'Aziz_CV.txt'])
  assert.deepEqual(sent.answers.find(pair => pair.question.startsWith('Expected salary'))?.answer, '80,000 EUR')
  assert.deepEqual(sent.answers.find(pair => pair.question.startsWith('How did you hear'))?.answer, 'GitLab careers page')

  // A form that leads to another page after sending.
  const gone = lever.waitForEvent('close')
  await lever.locator('#btn-submit').click()
  await gone
  // "Skip" closes the form without sending.
  const skipped = again.waitForEvent('close')
  await again.locator('#job-helper .skip').click()
  await skipped
  await page.bringToFront()
  const { applications, matches } = await api<JobsState>('GET', '')
  assert.deepEqual(applications.map(entry => [entry.company, entry.status]).sort(), [['GitLab', 'applied'], ['Legora', 'skipped'], ['Octopus Energy', 'applied']])
  assert.equal(matches.length, 0)
})

test('one chosen vacancy: only its form is opened, a second click shows the same tab', { skip }, async () => {
  // The skipped vacancy of the test before goes back to the list.
  const skipped = (await api<JobsState>('GET', '')).applications.find(entry => entry.status === 'skipped')!
  await api('POST', `/applications/${skipped.id}/delete`, {})
  await page.goto(`${site.url}#/jobs`)
  await page.reload()
  const fill = page.locator('.rows.jobs li', { hasText: 'Legora' }).getByRole('button', { name: 'Fill in the form' }), before = context.pages().length
  await fill.click()
  const form = await formOf('ashbyhq')
  await panel(form).filter({ hasText: /yellow/ }).waitFor()
  assert.equal(await form.locator('[name=_systemfield_name]').inputValue(), 'Aziz Karimov')
  await page.bringToFront()
  await fill.click()
  await page.waitForTimeout(500)
  assert.equal(context.pages().length, before + 1)
  await form.close()
  // Marked in another window meanwhile: the reason stands next to the button.
  await api('POST', `/vacancies/${skipped.vacancyId}/skip`, {})
  await fill.click()
  await page.locator('.job-buttons .notice', { hasText: 'can no longer be opened' }).waitFor()
  assert.equal(context.pages().length, before)
})

test('a form that the person opens on their own is left alone', { skip }, async () => {
  const own = await context.newPage()
  await own.goto('http://jobs.lever.co/other/1/apply')
  await own.waitForTimeout(1500)
  assert.equal(await own.locator('#job-helper').count(), 0)
  assert.equal(await own.locator('[name=name]').inputValue(), '')
  await own.close()
})

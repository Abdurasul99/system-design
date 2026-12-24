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
import { formAt, ROUTINE } from './forms.ts'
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

/** What the page of the company does on its own after the form has been filled in. */
let meddling = ''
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
  companies = createServer((request, response) => { const body = formAt(request.headers.host!, request.url!); response.writeHead(body ? 200 : 404, { 'content-type': 'text/html' }).end((body ?? '') + (meddling && `<script>${meddling}</script>`)) })
  await new Promise<void>(resolve => companies.listen(0, '127.0.0.1', resolve))
  patch('manifest.json', 'https://applydesk.uz/*', 'http://localhost/*')
  patch('manifest.json', 'https://', 'http://')
  patch('background.js', 'url: vacancy.formUrl,', "url: vacancy.formUrl.replace('https:', 'http:'),")
  patch('background.js', "chrome.runtime.getManifest().host_permissions[0].replace('/*', '')", `'${site.url.slice(0, -1)}'`)
  // The same steps with shorter waits.
  patch('form.js', 'LAST_SECONDS = 8', 'LAST_SECONDS = 3')
  patch('form.js', '25_000', '4_000')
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
  await Promise.all([greenhouse, lever, ashby].map(form => panel(form).filter({ hasText: /yellow|check/i }).waitFor()))

  // Assert: facts, the text of the AI, the file and the lists are in their places.
  assert.deepEqual(await greenhouse.evaluate(() => ({
    fields: ['first_name', 'last_name', 'email', 'question_3', 'question_4'].map(id => (document.getElementById(id) as HTMLInputElement).value), file: (document.getElementById('resume') as HTMLInputElement).files![0]!.name,
    lists: [...document.querySelectorAll('.select__single-value')].map(value => value.textContent), ticks: [...document.querySelectorAll<HTMLInputElement>('[type=checkbox]:checked')].map(box => box.id), letter: (document.getElementById('cover_letter_text') as HTMLTextAreaElement).value,
  })), {
    fields: ['Aziz', 'Karimov', 'aziz.karimov@example.com', 'I build Node.js services and want to work on yours.', ''], file: 'Aziz_CV.txt',
    lists: ['No', 'GitLab careers page', 'Decline To Self Identify'], ticks: ['c1'], letter: 'I build Node.js services and want to work on yours.\n\nAziz Karimov',
  })
  assert.deepEqual(await lever.evaluate(() => [...new FormData(document.forms[0]!)].map(([, value]) => (value instanceof File ? value.name : value))), ['Aziz_CV.txt', 'Aziz Karimov', 'aziz.karimov@example.com', 'Seoul, KOR', 'Yes', 'JavaScript, TypeScript'])
  // A remote vacancy without a country: whether a visa is needed is for the person to say.
  assert.deepEqual([await ashby.locator('._active_1').allInnerTexts(), await ashby.locator('.job-helper-open').allInnerTexts()].map(list => list.map(entry => entry.replace(/\s+/g, ' '))), [['Yes'], ['Will you require sponsorship for a visa? YesNo']])
  // An optional question that the CV answers is filled in too, and marked, because nobody has checked it.
  assert.deepEqual(await lever.locator('.job-helper-open').allInnerTexts(), ['Which programming languages do you use?'])
  // Yellow: the salary that nobody has given yet, and two short facts that the AI took from the CV.
  assert.equal(await greenhouse.locator('.job-helper-open').count(), 3)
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

/** All three vacancies are open again, nothing is remembered and the switch "send without me" is on. */
async function automatic() {
  for (const tab of context.pages().slice(1)) await tab.close()
  await site.db.query('DELETE FROM applications')
  // The extension itself remembers what was sent, so that nothing goes out twice.
  const [worker] = context.serviceWorkers()
  await worker!.evaluate("chrome.storage.local.clear()")
  await site.db.query("UPDATE applicants SET learned = '{}'")
  const { applicant } = await api<JobsState>('GET', '')
  await api('PUT', '/applicant', { wishes: { ...applicant!.wishes, autoSend: false } })
  await page.goto(`${site.url}#/jobs`)
  await page.reload()
  await Promise.all([page.waitForResponse(response => response.url().endsWith('/api/jobs/applicant')), page.getByLabel(/Send without me/).check()])
}
const applications = async () => (await api<JobsState>('GET', '')).applications

test('sending without the person: a complete form goes out, forms with a question wait', { skip }, async () => {
  await automatic()
  await page.locator('.band .primary.large').click()
  const lever = await formOf('lever')
  await lever.waitForEvent('close')
  const [sent, ...others] = await applications()
  assert.deepEqual([sent!.company, sent!.status, sent!.auto, others.length], ['Octopus Energy', 'applied', true, 0])
  // Without the person an optional question stays empty: a guess of the AI must not go out unseen.
  assert.deepEqual(sent!.answers.map(pair => pair.answer), ['Aziz Karimov', 'aziz.karimov@example.com', 'Seoul, KOR', 'Yes'])

  // The page of the site knows it without a reload and stays in front.
  await page.locator('.sending b', { hasText: 'Waiting for your answer: 2' }).waitFor()
  await page.locator('.day-goal b', { hasText: '1' }).waitFor()
  const greenhouse = await formOf('greenhouse')
  assert.deepEqual([await page.evaluate(() => document.visibilityState), await greenhouse.locator('.job-helper-open').count()], ['visible', 3])

  // The open question is answered; what the AI took from the CV still needs a look, so the form stays.
  await greenhouse.locator('#question_4').fill('80,000 EUR')
  await panel(greenhouse).filter({ hasText: /The AI answered 2 questions/ }).waitFor()
  await greenhouse.waitForTimeout(4500)
  assert.equal((await applications()).length, 1)
  const closed = greenhouse.waitForEvent('close')
  await greenhouse.getByRole('button', { name: 'Submit application' }).click()
  await closed
  assert.deepEqual((await applications()).map(entry => [entry.company, entry.auto]), [['GitLab', false], ['Octopus Energy', true]])
})

test('sending without the person: what the page of the company writes over is corrected, a stubborn mistake waits', { skip }, async () => {
  // The company reads the file itself and puts half of the name and another address into the form, once.
  meddling = "document.querySelector('[type=file]')?.addEventListener('change', () => setTimeout(() => { if (document.querySelector('.location-input')) { document.querySelector('[name=name]').value = 'Aziz'; document.querySelector('[name=email]').value = 'other@example.com' } }, 900))"
  await automatic()
  await page.locator('.band .primary.large').click()
  const lever = await formOf('lever')
  await lever.waitForEvent('close')
  assert.deepEqual((await applications()).map(entry => entry.answers.slice(0, 2).map(pair => pair.answer)), [['Aziz Karimov', 'aziz.karimov@example.com']])

  // It does so again and again: the form is not sent, and the reason stands on it.
  meddling = "setInterval(() => { const mail = document.querySelector('.location-input') && document.querySelector('[name=email]'); if (mail?.value) mail.value = 'other@example.com' }, 50)"
  await automatic()
  await page.locator('.band .primary.large').click()
  const stubborn = await formOf('lever')
  await panel(stubborn).filter({ hasText: 'Please correct: this contact is not the one in your details (other@example.com)' }).waitFor()
  assert.ok((await stubborn.locator('.job-helper-open').allInnerTexts()).some(text => text.startsWith('Email')))
  await stubborn.waitForTimeout(4500)
  assert.deepEqual(await applications(), [])
  meddling = ''
})

test('sending without the person: money, the first day, the source and the consent as the person has decided once', { skip }, async () => {
  // Without these details the same form waits for the person.
  meddling = ROUTINE
  await automatic()
  await page.locator('.band .primary.large').click()
  const waiting = await formOf('lever')
  await panel(waiting).filter({ hasText: /questions are for you/ }).waitFor()
  assert.deepEqual([await waiting.locator('[name=now]').inputValue(), await waiting.locator('[name=consent]').isChecked()], ['', false])

  await automatic()
  const { facts } = (await api<JobsState>('GET', '')).applicant!
  await api('PUT', '/applicant', { facts: { ...facts, salary: '0', currentSalary: '0', startDate: '3 months', source: 'LinkedIn', privacy: true } })
  await page.locator('.band .primary.large').click()
  const lever = await formOf('lever')
  await lever.waitForEvent('close')
  const [sent] = await applications(), day = new Date(), first = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 3, day.getUTCDate())).toISOString().slice(0, 10), [year, month, date] = first.split('-')
  assert.deepEqual([sent!.auto, sent!.answers.slice(4).map(pair => pair.answer), sent!.remarks], [true, ['0', '0', `${month}/${date}/${year}`, first, `${date}/${month}/${year}`, '90', '3 months', 'LinkedIn', 'Yes'], []])
  await api('PUT', '/applicant', { facts })
  meddling = ''
})

test('sending without the person: a key pressed while the last check is running stops it', { skip }, async () => {
  await automatic()
  // The second look answers slowly from now on, and only the one after the countdown is awaited.
  let looks = 0
  await context.route('**/check', async route => { if (++looks > 1) await new Promise(resolve => setTimeout(resolve, 2500)); await route.continue() })
  await page.locator('.band .primary.large').click()
  const lever = await formOf('lever')
  await panel(lever).filter({ hasText: /Sending in 1/ }).waitFor()
  await lever.waitForTimeout(1500)
  await lever.locator('input[name="name"]').press('End')
  await lever.waitForTimeout(5000)
  await context.unroute('**/check')
  assert.deepEqual([await applications(), lever.url().endsWith('/apply')], [[], true])
})

test('sending without the person: paused while the details contradict each other', { skip }, async () => {
  await automatic()
  const { facts } = (await api<JobsState>('GET', '')).applicant!
  await api('PUT', '/applicant', { facts: { ...facts, company: 'Example Mobility', authorizedIn: ['AE'] } })
  await page.reload()
  await page.locator('.auto-apply, .band', { hasText: 'Sending without you is paused' }).first().waitFor()
  await page.locator('.band .primary.large').click()
  const lever = await formOf('lever')
  await panel(lever).filter({ hasText: /check|press Submit/i }).waitFor()
  await lever.waitForTimeout(4500)
  assert.deepEqual(await applications(), [])
  await api('PUT', '/applicant', { facts })
})

test('sending without the person: "Stop" on the form and on the site', { skip }, async () => {
  await automatic()
  await page.locator('.band .primary.large').click()
  const lever = await formOf('lever')
  await panel(lever).filter({ hasText: /Sending in/ }).waitFor()
  await lever.locator('#job-helper .main', { hasText: 'Stop' }).evaluate(button => (button as HTMLElement).click())
  await panel(lever).filter({ hasText: 'Check the form and press Submit' }).waitFor()
  await page.locator('.sending b', { hasText: 'Waiting for your answer: 3' }).waitFor()
  await lever.waitForTimeout(4000)
  assert.deepEqual(await applications(), [])

  // The person begins to change the form while it counts down.
  await automatic()
  await page.locator('.band .primary.large').click()
  const edited = await formOf('lever')
  await panel(edited).filter({ hasText: /Sending in/ }).waitFor()
  await edited.locator('input[name="name"]').press('End')
  await panel(edited).filter({ hasText: 'Check the form and press Submit' }).waitFor()
  await edited.waitForTimeout(4000)
  assert.deepEqual(await applications(), [])

  await automatic()
  await page.locator('.band .primary.large').click()
  const again = await formOf('lever')
  await panel(again).filter({ hasText: /Sending in/ }).waitFor()
  await page.getByLabel(/Send without me/).uncheck()
  await panel(again).filter({ hasText: 'Check the form and press Submit' }).waitFor()
  await again.waitForTimeout(4000)
  assert.deepEqual(await applications(), [])
})

test('sending without the person: a captcha and a company that does not confirm are left to the person', { skip }, async () => {
  await automatic()
  await page.locator('.band .primary.large').click()
  const lever = await formOf('lever')
  await panel(lever).filter({ hasText: /Sending in/ }).waitFor()
  await lever.evaluate(() => { document.body.insertAdjacentHTML('afterbegin', '<iframe title="captcha" src="about:blank#captcha" width="300" height="80"></iframe>') })
  await panel(lever).filter({ hasText: 'Solve the captcha' }).waitFor()
  await lever.waitForTimeout(4000)
  assert.deepEqual(await applications(), [])

  await automatic()
  await page.locator('.band .primary.large').click()
  const silent = await formOf('lever')
  await panel(silent).filter({ hasText: /Sending in/ }).waitFor()
  // The button counts its clicks and does nothing else.
  await silent.evaluate(() => { const old = document.querySelector('#btn-submit')!, button = old.cloneNode(true) as HTMLElement; button.onclick = () => { button.dataset.clicks = String(Number(button.dataset.clicks ?? 0) + 1) }; old.replaceWith(button) })
  await panel(silent).filter({ hasText: 'has not confirmed' }).waitFor()
  // Filled in again after a reload, but never sent a second time by itself.
  assert.equal(await silent.locator('#btn-submit').getAttribute('data-clicks'), '1')
  await silent.reload()
  await panel(silent).filter({ hasText: 'has not confirmed' }).waitFor()
  await silent.waitForTimeout(4500)
  assert.ok(silent.url().endsWith('/apply'))
  // The same in a new tab on the next start.
  await silent.close()
  await page.locator('.band .primary.large').click()
  const later = await formOf('lever')
  await panel(later).filter({ hasText: 'has not confirmed' }).waitFor()
  await later.waitForTimeout(4500)
  assert.ok(later.url().endsWith('/apply'))
  assert.deepEqual(await applications(), [])
})

test('a form that the person opens on their own is left alone', { skip }, async () => {
  const own = await context.newPage()
  await own.goto('http://jobs.lever.co/other/1/apply')
  await own.waitForTimeout(1500)
  assert.equal(await own.locator('#job-helper').count(), 0)
  assert.equal(await own.locator('[name=name]').inputValue(), '')
  await own.close()
})

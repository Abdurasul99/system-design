// Every screen in three languages and seven sizes: nothing may stick out, be cut off, stay untranslated or be unreadable.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import type { Page } from 'playwright-core'
import { EXTENSION, type JobsState } from '../../src/shared/jobs.ts'
import { JobStore } from '../../src/server/jobs/store.ts'
import { base64, CV, fakeBoards, THREE_BOARDS } from '../jobs.ts'
import { problemById } from '../../src/web/content/problems/index.ts'
import { editor, GUIDE, openPage, settled, signIn, solve, startSite, type Site, type State } from './site.ts'

const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
type Screen = [name: string, hash: string, act?: (page: Page) => Promise<unknown>]

const LONG_NAME = 'A company with a very long name and averyverylongunbreakablewordinsideit'
let site: Site
const states: Record<'fresh' | 'busy', State> = {} as never
let screens: Record<string, Screen[]>
async function start() {
  site = await startSite()
  const id = async (title: string) => (await site.store.list({}, 'en')).find(question => question.title === title)!.id
  const [coding, system, story] = await Promise.all([id('Rotting Oranges'), id('Design ChatGPT'), id('Conflict with a product manager')])
  for (const lang of ['ru', 'en', 'ko'] as const) await site.store.saveGuide(coding, lang, GUIDE)
  await site.store.saveBrief('Uber', 'Backend', 'ru', { process: 'Процесс', rounds: [{ name: 'Phone', detail: 'x' }, { name: 'Onsite', detail: 'y' }], advice: ['a'] })
  states.fresh = await site.person('fresh')
  const { page, context } = await openPage(site.browser)
  await signIn(page, site.url)
  states.busy = await context.storageState()
  const post = (method: string, path: string, body: unknown) => page.evaluate(async ([method, path, body]) => {
    const response = await fetch(path as string, { method: method as string, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    return response.headers.get('content-type')?.includes('json') ? await response.json() as { id: number } : (await response.text(), { id: 0 })
  }, [method, path, body])
  await post('PUT', '/api/target', { company: 'Amazon', role: 'Software Development Engineer', level: 'SDE II', interviewDate: '2099-01-10' })
  await post('POST', `/api/questions/${coding}/review`, { success: true, lang: 'en' })
  const [open, done] = [await post('POST', '/api/mocks', { questionId: system, lang: 'en' }), await post('POST', '/api/mocks', { questionId: coding, lang: 'en' })]
  await post('POST', `/api/mocks/${done.id}/messages`, { content: `A long word ${'x'.repeat(90)}` })
  await post('POST', `/api/mocks/${done.id}/finish`, {})
  await new JobStore(site.db, fakeBoards(), THREE_BOARDS).refresh()
  const { applicant, matches } = await post('PUT', '/api/jobs/cv', { name: `CV_${'x'.repeat(60)}.txt`, data: base64(CV) }) as unknown as JobsState
  await post('PUT', '/api/jobs/applicant', { contacts: applicant!.contacts, profile: applicant!.profile, wishes: applicant!.wishes, facts: { ...applicant!.facts, authorizedIn: ['KR'] } })
  await post('POST', `/api/jobs/vacancies/${matches[0]!.id}/sent`, { answers: [{ question: 'Why us?', answer: `A long word ${'x'.repeat(90)}` }, { question: 'Expected salary', answer: '0' }], typed: [{ question: 'What is your nationality?', answer: 'Uzbek' }] })
  const told = { title: 'The report that took a minute', themes: ['incident', 'proud'], situation: 'The report took a minute.', task: 'I had to fix it in a week.', action: Array(14).fill('I measured the query, found a missing index and added it myself.').join(' '), result: 'It takes 2 seconds now.', lesson: 'I measure first.' }
  await post('PUT', '/api/notes/story/s-0000000a', told)
  await post('PUT', '/api/notes/story/s-0000000b', { title: `averylongword${'x'.repeat(80)}`, themes: ['conflict', 'pushback', 'feedback'], situation: 'We argued.', action: 'We talked and we decided.', result: 'Fine.' })
  await post('PUT', '/api/notes/answer/about-me', { text: 'Backend developer. '.repeat(10) })
  for (const key of ['story/s-0000000a', 'answer/about-me']) await post('POST', `/api/notes/${key}/review`, { success: false })
  await post('PUT', '/api/notes/design/url-shortener', { answers: { clarify: `A long word ${'x'.repeat(90)}` }, ticked: ['clarify:0', 'numbers:1'], shown: ['clarify', 'numbers', 'contract', 'scheme', 'deep'], score: 74 })
  await post('POST', '/api/notes/design/url-shortener/review', { success: true })
  await post('PUT', '/api/notes/round/r-0000000a', { seconds: 1500, results: [{ id: 'two-sum', passed: 6, total: 6 }, { id: 'longest-unique-substring', passed: 1, total: 4 }] })
  await post('PUT', '/api/notes/design/chat', { ticked: ['clarify:0', 'clarify:1', 'clarify:2'], shown: ['clarify'] })
  await site.db.query("UPDATE notes SET due_at = now() - interval '1 hour'")
  const byHand = await post('POST', '/api/jobs/applications', { company: LONG_NAME, title: 'Senior Backend Engineer, Payments and Platform Infrastructure (Remote)' })
  await post('PUT', `/api/jobs/applications/${byHand.id}`, { status: 'interview', note: 'Friday 15:00' })
  /** The model answer stays open once somebody has looked at it. */
  const compare = async (page: Page) => { if (await page.locator('.stage-answer .primary').count()) await page.locator('.stage-answer .primary').click() }
  const step = (index: number) => (page: Page) => page.locator('.steps button').nth(index).click()
  screens = {
    'a new person': [['welcome', ''], ['position and date', '', page => page.locator('.company-card').first().click()],
      // Only the answer is pretended, so the first visit stays the first visit for the other sizes.
      ['a plan without a company', '', async page => { await page.route('**/api/target', route => route.fulfill({ json: { company: '', role: '', level: '', interviewDate: null, minutes: 120 } }), { times: 1 }); await page.reload(); await page.locator('.day').waitFor() }], ['assistant', 'learn', page => page.locator('.ask-ai').click()], ['no interviews', 'practice/interviews'], ['no solutions', 'practice/code'], ['the overview of a new person', 'practice'], ['no CV', 'jobs'], ['own account', 'account']],
    companies: [['companies', 'companies'], ['every company', 'companies', page => page.locator('.finder > .secondary').click()], ['company page', 'companies/Uber'], ['a company with an application', `companies/${encodeURIComponent(matches[0]!.company)}`], ['a long name', `companies/${encodeURIComponent(LONG_NAME)}`], ['company without questions', 'companies/Netflix']],
    'plan and questions': [
      ['today', ''], ['unknown company', 'companies/Zzz%20Corp'], ['target form', '', page => page.locator('.title-row .secondary').click()], ['questions', 'questions'], ['company', 'questions?company=Uber'],
      ['AI search', 'questions?company=Meta&role=SWE'], ['nothing found', 'questions?company=Stripe&category=behavioral'], ['missing question', 'questions/99999'],
    ],
    'one question': [
      ['understand', `questions/${coding}`], ['see', `questions/${coding}`, step(1)], ['answer', `questions/${coding}`, async page => { await step(2)(page); await page.locator('.reveal summary').click() }], ['check', `questions/${coding}`, step(3)],
      ['system design', `questions/${system}`, step(1)], ['no walkthrough', `questions/${system}`, step(3)], ['behavioral', `questions/${story}`, step(1)], ['behavioral answer', `questions/${story}`, step(2)],
    ],
    'practice and account': [['interview', `practice/${open.id}`], ['score', `practice/${done.id}`], ['list', 'practice/interviews'], ['the overview', 'practice'],
      ['missing interview', 'practice/999'], ['account', 'account']],
    'a problem like an interview': [
      ['questions to the interviewer', 'practice/code/meeting-rooms', async page => { const input = page.locator('.talk-form input'); await input.fill(`How long is it? ${'x'.repeat(90)}`); await page.keyboard.press('Enter'); await page.locator('.talk dd').first().waitFor(); await input.fill('A hash map?'); await page.keyboard.press('Enter'); await page.locator('.talk-aside').waitFor() }],
      ['the plan', 'practice/code/network-delay', async page => { await page.locator('.solve-steps button').nth(1).click(); await page.locator('.interview textarea').fill(`1. ${'x'.repeat(90)}`); await page.locator('.interview summary').click() }],
      ['time and memory', 'practice/code/k-closest', async page => { await page.locator('.solve-steps button').nth(2).click(); await page.locator('.cost-pick button').nth(3).click(); await page.locator('.cost-pick').nth(1).locator('input').fill('O(n · k)') }],
    ],
    coding: [
      ['problems', 'practice/code'],
      ['a problem', 'practice/code/word-ladder', async page => { await editor(page); for (let hint = 0; hint < 3; hint++) await page.locator('.solve-task > button').click(); for (const summary of await page.locator('.solve-task summary').all()) await summary.click() }],
      ['a wrong answer', 'practice/code/valid-sudoku', async page => { await solve(page, 'function isValidSudoku(board) { console.log("x".repeat(300)); return board }'); await page.locator('.verdict.bad').waitFor() }],
      ['wrong calls', 'practice/code/lru-cache', async page => { await solve(page, 'class LRUCache { get() { return 5 } put() {} }'); await page.locator('.verdict.bad').waitFor() }],
      ['a solved problem', 'practice/code/jump-game', async page => { await solve(page, problemById('jump-game')!.js); await page.locator('.solved > p b').waitFor() }],
      ['missing problem', 'practice/code/nothing'],
      ['the rules of a round', 'practice/code/round'],
      // The same round for every size: only the browser knows about it.
      ['a round', 'practice/code/round', async page => { await pretendRound(page, 5); await solve(page, 'let x'); await page.locator('.verdict.bad').waitFor(); await page.getByRole('button', { name: /Закончить раунд|Finish the round|라운드 끝내기/ }).click() }],
      ['a round to go back to', 'practice/code', page => pretendRound(page, 41)],
      ['the result of a round', 'practice/code/round', async page => { await page.route('**/api/notes/**', route => (route.request().method() === 'GET' ? route.fallback() : route.fulfill({ json: {} }))); await pretendRound(page, 50); await page.locator('.round-result').waitFor(); await page.unroute('**/api/notes/**'); await page.evaluate(() => Object.keys(localStorage).filter(name => name.endsWith('-round')).forEach(name => localStorage.removeItem(name))) }],
    ],
    design: [
      ['problems', 'practice/design'],
      ['first stage', 'practice/design/notifications'],
      ['numbers', 'practice/design/video-platform', async page => { await step(1)(page); await compare(page); await page.locator('.model summary').click() }],
      ['wrong number', 'practice/design', page => page.locator('.calculator input').first().fill('many')],
      ['calls and tables', 'practice/design/job-scheduler', async page => { await step(2)(page); await compare(page) }],
      ['diagram', 'practice/design/news-feed', async page => { await step(3)(page); await compare(page) }],
      ['checked by the AI', 'practice/design/kv-store', async page => { await step(4)(page); await page.locator('.stage-answer textarea').fill(`A ring ${'x'.repeat(90)}`); await page.locator('.stage-answer .secondary').click(); await page.locator('.story-review').waitFor() }],
      ['unfinished result', 'practice/design/chat', step(5)],
      ['finished', 'practice/design/url-shortener', page => page.locator('.design-result > .links button').click()],
      ['missing design', 'practice/design/nothing'],
    ],
    stories: [
      ['bank', 'practice/stories', async page => { for (const summary of await page.locator('.themes summary').all()) await summary.click() }],
      ['ideas', 'practice/stories', async page => { await page.locator('.ideas .secondary').click(); await page.locator('.story-cards blockquote').waitFor() }],
      ['new story', 'practice/stories/s-0000000c?theme=conflict'],
      ['story', 'practice/stories/s-0000000a', async page => { await page.locator('aside .secondary').click(); await page.locator('.story-review').waitFor(); await page.locator('aside .links > .link').click() }],
      ['weak story', 'practice/stories/s-0000000b'], ['missing story', 'practice/stories/nothing'],
      ['rehearsal', 'practice/stories/rehearse?theme=conflict'],
      ['answering', 'practice/stories/rehearse?story=s-0000000a', page => page.locator('.rehearse .primary').click()],
      ['after the answer', 'practice/stories/rehearse?story=s-0000000a', async page => { await page.locator('.rehearse .primary').click(); await page.locator('.rehearse .clock').waitFor(); await page.locator('.rehearse .primary').click(); await page.locator('.rehearse summary').click() }],
      ['prepared answer', 'practice/stories/rehearse?answer=about-me', async page => { await page.locator('.rehearse .primary').click(); await page.locator('.rehearse .clock').waitFor(); await page.locator('.rehearse .primary').click() }],
    ],
    jobs: [
      ['vacancies', 'jobs'],
      ['the visa question', 'jobs', async page => {
        await page.route('**/api/jobs', async route => { const response = await route.fetch(), state = await response.json(); state.applicant.facts.authorizedIn = null; await route.fulfill({ response, json: state }) }, { times: 1 })
        await page.reload()
        await page.locator('.ready-ask select').selectOption('KR')
      }],
      ['the check of the details', 'jobs', async page => {
        await page.route('**/api/jobs', async route => { const response = await route.fetch(), state = await response.json(); state.problems = [{ code: 'permit', home: 'KR', citizen: 'UZ', given: ['AE'] }, { code: 'salary', zeros: 5 }, { code: 'notice', said: ['2-3 month', '03/01/2027'] }, { code: 'years', years: 4, developer: 2.3, other: 1.9, right: 3 }, { code: 'skills', names: ['C#'] }]; await route.fulfill({ response, json: state }) }, { times: 1 })
        await page.reload()
        await page.locator('.checkup li').nth(4).waitFor()
      }],
      // Only the answer is pretended, so the vacancy stays for the other sizes.
      ['undo', 'jobs', async page => {
        await page.route('**/skip', route => route.fulfill({ json: { id: 1, status: 'skipped', company: 'A company with a very long name', title: 'Senior Backend Engineer, Payments and Platform Infrastructure (Remote)' } }), { times: 1 })
        await page.locator('.job-buttons .link').last().click()
        await page.locator('.undo').waitFor()
      }],
      ['filter', 'jobs', page => page.locator('.job-filter summary').click()],
      ['how the fit is calculated', 'jobs', async page => { await page.locator('.criteria summary').click(); for (const summary of await page.locator('.fit-why summary').all()) await summary.click() }],
      // As if the extension were installed and two forms were waiting.
      ['forms in progress', 'jobs', async page => {
        await page.evaluate(version => { document.documentElement.dataset.helper = version; location.hash = '#/jobs/applications' }, EXTENSION)
        await page.locator('.add-by-hand').waitFor()
        await page.evaluate(() => { location.hash = '#/jobs' })
        await page.locator('.auto-send input').waitFor()
        await page.evaluate(() => postMessage({ type: 'jobs:progress', progress: { running: true, auto: true, sent: 3, goal: 50, working: 3, waiting: 2 } }, location.origin))
        await page.locator('.sending').waitFor()
      }], ['applications', 'jobs/applications'],
      ['what was sent', 'jobs/applications', async page => { for (const summary of await page.locator('.sent-details summary').all()) await summary.click() }], ['add by hand', 'jobs/applications', page => page.locator('.add-by-hand').click()], ['details', 'jobs/profile'], ['remembered answers', 'jobs/profile', page => page.locator('.learned summary').click()],
    ],
    learning: [
      ['stages', 'learn'], ['LLD', 'learn/stages/low-level-design'], ['lessons', 'learn/lessons'], ['lesson', 'learn/lessons/3'], ['new lesson', 'learn/lessons/23'], ['algorithm', 'learn/algorithms/hashing'], ['cases', 'learn/cases'], ['case', 'learn/cases/5'],
      ['no case', 'learn/cases', page => page.locator('input[type=search]').fill('zzzz')], ['glossary', 'learn/glossary'],
    ],
  }
}

async function pretendRound(page: Page, minutes: number) {
  await page.evaluate(async minutes => {
    const { id } = await (await fetch('/api/me')).json() as { id: number }
    localStorage.setItem(`lab-${id}-round`, JSON.stringify({ startedAt: new Date(Date.now() - minutes * 60_000).toISOString(), problems: ['lru-cache', 'word-ladder'], language: 'javascript', code: {} }))
  }, minutes)
  await page.reload()
  await page.locator('main h1').first().waitFor()
}

/** Runs inside the page. */
const inspect = (lang: string) => {
  const problems: string[] = []
  const root = document.documentElement
  if (root.scrollWidth > root.clientWidth) problems.push(`the page is ${root.scrollWidth - root.clientWidth}px too wide`)
  const main = document.querySelector('main')!
  if (main.innerText.trim().length < 40) problems.push(`almost empty: "${main.innerText}"`)
  const broken = /undefined|NaN|\[object|Invalid Date/.exec(main.innerText)
  if (broken) problems.push(`shows "${broken[0]}"`)
  const russian = lang === 'RU' ? null : /[^\n]{0,30}[а-яё]{3,}[^\n]{0,30}/i.exec(main.innerText)
  if (russian) problems.push(`not translated: "${russian[0]}"`)
  for (const image of document.images) if (image.complete && !image.naturalWidth) problems.push(`broken picture ${image.src.slice(0, 80)}`)
  for (const element of main.querySelectorAll<HTMLElement>('button, .button, .chips a, h1, .tag, .status')) {
    if (element.clientWidth && element.scrollWidth > element.clientWidth + 2) problems.push(`cut off: "${element.innerText.slice(0, 40)}"`)
  }
  for (const row of main.querySelectorAll('.tabs, .chips, .companies, .canvas-tabs')) {
    const active = row.querySelector('[aria-current],[aria-pressed=true]')?.getBoundingClientRect()
    if (active && (active.right < 20 || active.left > root.clientWidth - 20)) problems.push('the chosen item is out of sight')
  }
  return [...new Set(problems)]
}

async function visit(group: string, state: 'fresh' | 'busy', [width, height]: readonly [number, number]) {
  const { page, context, complaints } = await openPage(site.browser, { width, height, state: states[state] })
  const problems: string[] = []
  for (const lang of ['RU', 'EN', '한']) {
    for (const [name, hash, act] of screens[group]!) {
      const at = `${name}, ${lang}`
      // A new address with the same page would keep its state, so the page is opened from scratch.
      await page.goto('about:blank')
      await page.goto(`${site.url}#/${hash}`)
      await page.getByRole('button', { name: lang, exact: true }).click()
      await page.locator('main h1').first().waitFor()
      await settled(page)
      try { await act?.(page); await settled(page) } catch (error) { problems.push(`${at}: ${(error as Error).message.split('\n')[0]}`) }
      problems.push(...(await page.evaluate(inspect, lang)).map(problem => `${at}: ${problem}`))
      if (lang === 'RU' && (width === 1440 || width === 390)) {
        await page.evaluate(axe)
        const violations = await page.evaluate(async () => (await (window as unknown as { axe: { run: (...options: unknown[]) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe
          .run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(entry => `${entry.id} at ${entry.nodes.map(node => node.target.join(' ')).slice(0, 3).join(', ')}`))
        problems.push(...violations.map(problem => `${at}: accessibility: ${problem}`))
      }
    }
  }
  await context.close()
  return [...problems, ...new Set(complaints)]
}

/** Registers the test of one group. Every group is a file of its own, so they run at the same time. */
export function testScreens(group: string) {
  before(start)
  after(() => site.stop())
  test(`screens: ${group}`, async () => {
    // Arrange
    const sizes = [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 568], [844, 390]] as const
    // Act
    const results = await Promise.all(sizes.map(async size => (await visit(group, group === 'a new person' ? 'fresh' : 'busy', size)).map(problem => `${size.join('x')} ${problem}`)))
    // Assert
    assert.deepEqual(results.flat(), [])
  })
}

// A practice round in the browser: two problems, the clock, the hidden tests at the end and what is remembered.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { PROBLEMS, problemById } from '../../src/web/content/problems/index.ts'
import { editor, openPage, settled, solve, startSite, type Site } from './site.ts'

let site: Site
before(async () => { site = await startSite() })
after(() => site.stop())

async function begin(login: string) {
  const opened = await openPage(site.browser, { state: await site.person(login) })
  const { page } = opened
  await page.goto(`${site.url}#/practice/code`)
  await page.locator('.round-offer a').click()
  await page.getByRole('button', { name: 'Начать раунд' }).click()
  await editor(page)
  return opened
}
const shown = async (page: Page) => { const title = await page.locator('h1').innerText(); return PROBLEMS.find(problem => problem.title === title)! }
const tab = async (page: Page, index: number) => { await page.locator('.round-tabs button').nth(index).click(); await editor(page) }
const finish = async (page: Page) => { await page.getByRole('button', { name: 'Закончить раунд' }).click(); await page.getByRole('button', { name: 'Да, проверить обе задачи' }).click() }
const minutesAgo = (page: Page, minutes: number) => page.evaluate(minutes => {
  const key = Object.keys(localStorage).find(name => name.endsWith('-round'))!
  localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), startedAt: new Date(Date.now() - minutes * 60_000).toISOString() }))
}, minutes)
const stored = (key: string, login: string) => site.db.query<{ streak: number; reviewed_at: string | null; body: { javascript: string } }>("SELECT n.streak, n.reviewed_at, n.body FROM notes n JOIN users u ON u.id = n.user_id WHERE n.key = $1 AND u.login = $2 AND n.kind = 'code'", [key, login])

describe('a practice round', { concurrency: 2 }, () => {
  test('one solved, one not: the result, the history and the repetition agree', async () => {
    // Arrange
    const { page, complaints } = await begin('round-one')
    const first = await shown(page)
    assert.equal(await page.locator('.ask-ai').count(), 0, 'nobody helps in a round')
    assert.equal(await page.getByText('Подсказки').count(), 0)
    // Act: the examples only, then a reload in the middle, then the second problem stays empty.
    await solve(page, problemById(first.id)!.js)
    await page.locator('.verdict.good').waitFor()
    const examples = await page.locator('.verdict').innerText()
    await page.reload()
    await editor(page)
    const kept = await page.locator('.cm-content').innerText()
    await tab(page, 1)
    const second = await shown(page)
    await finish(page)
    await page.locator('.round-result').waitFor()
    // Assert
    assert.match(examples, new RegExp(`Пройдено тестов: ${first.methods ? 1 : 2} из ${first.methods ? 1 : 2}`))
    assert.ok(kept.includes(first.methods ? 'class' : 'function'), kept)
    assert.match(await page.locator('.round-result h1').innerText(), /Решена одна из двух/)
    const [won, lost] = [(await stored(first.id, 'round-one'))[0]!, (await stored(second.id, 'round-one'))[0]!]
    assert.deepEqual([won.streak, lost.streak, won.reviewed_at !== null, lost.reviewed_at !== null], [1, 0, true, true])
    await page.locator('.round-result .button.primary').click()
    await page.locator('h1', { hasText: second.title }).waitFor()
    await page.goto(`${site.url}#/practice/code/round`)
    await page.locator('.round-past li').waitFor()
    assert.match(await page.locator('.round-past li').innerText(), /решено 1 из 2/)
    // Both problems count as work of today.
    await page.goto(`${site.url}#/`)
    await page.getByRole('button', { name: 'Начать без компании' }).click()
    await page.locator('.day .done').first().waitFor()
    assert.deepEqual((await page.locator('.day .done > div > a').allInnerTexts()).sort(), [first.title, second.title].sort())
    assert.deepEqual(complaints, [])
    await page.context().close()
  })

  test('when the time is over, the solutions are checked as they are', async () => {
    // Arrange
    const { page, complaints } = await begin('round-late')
    await solve(page, (await shown(page)).js)
    await page.locator('.verdict.good').waitFor()
    await tab(page, 1)
    const second = await shown(page)
    await solve(page, second.js)
    await page.locator('.verdict.good').waitFor()
    await minutesAgo(page, 50)
    // Act: the person comes back later.
    await page.goto('about:blank')
    await page.goto(`${site.url}#/practice/code`)
    const offer = await page.locator('.round-offer').innerText()
    await page.locator('.round-offer a').click()
    await page.locator('.round-result').waitFor()
    // Assert
    assert.match(offer, /Время вышло/)
    assert.match(await page.locator('.round-result .day-end').innerText(), /Обе задачи решены[\s\S]*45:00/)
    assert.equal((await stored(second.id, 'round-late'))[0]!.streak, 1)
    await page.getByRole('button', { name: 'Ещё раунд' }).click()
    await editor(page)
    assert.notEqual((await shown(page)).id, second.id)
    assert.match(await page.locator('.round-head .clock').innerText(), /^4[45]:/)
    assert.deepEqual(complaints, [])
    await page.context().close()
  })

  test('a solution that worked before is not replaced by one that does not', async () => {
    // Arrange: everything is solved, so the oldest ones come.
    const state = await site.person('round-old')
    const [user] = await site.db.query<{ id: number }>("SELECT id FROM users WHERE login = 'round-old'")
    for (const [index, problem] of PROBLEMS.entries()) await site.db.query("INSERT INTO notes (user_id, kind, key, body, streak, reviewed_at, due_at) VALUES ($1, 'code', $2, $3, 1, now() - $4 * interval '1 day', now() + interval '9 days')", [user!.id, problem.id, JSON.stringify({ language: 'javascript', python: '', javascript: '// it worked' }), 60 - index])
    const { page, complaints } = await openPage(site.browser, { state })
    await page.goto(`${site.url}#/practice/code/round`)
    await page.getByRole('button', { name: 'Начать раунд' }).click()
    await editor(page)
    const first = await shown(page)
    // Act
    await solve(page, 'let broken = ')
    await page.locator('.verdict.bad').waitFor()
    await finish(page)
    await page.locator('.round-result').waitFor()
    await settled(page)
    // Assert
    assert.match(await page.locator('.round-result h1').innerText(), /Пока ни одной задачи/)
    const [note] = await stored(first.id, 'round-old')
    assert.deepEqual([note!.streak, note!.body.javascript], [0, '// it worked'])
    assert.deepEqual(complaints, [])
    await page.context().close()
  })
})

// A system design problem from the first question to the result, the way a person works through it.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import type { DesignNote } from '../../src/shared/design.ts'
import { ai, openPage, settled, startSite, type Site } from './site.ts'

let site: Site
before(async () => { site = await startSite() })
after(() => site.stop())

let people = 0
async function start(hash: string) {
  const login = `designer-${++people}`, state = await site.person(login)
  const opened = await openPage(site.browser, { state }), { page } = opened
  const go = async (to: string) => { await page.goto('about:blank'); await page.goto(`${site.url}#/${to}`); await page.locator('main h1').first().waitFor(); await settled(page) }
  await go(hash)
  const saved = () => page.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/api/notes/design/'))
  const note = async (key: string) => (await site.db.query<{ body: DesignNote; streak: number; due_at: string | null }>('SELECT body, streak, due_at FROM notes n JOIN users u ON u.id = n.user_id WHERE u.login = $1 AND n.key = $2', [login, key]))[0]
  return { ...opened, go, saved, note, next: () => page.locator('.step-next button').last().click(), compare: () => page.getByRole('button', { name: 'Сверить с образцом' }).click() }
}

describe('system design', { concurrency: 2 }, () => {
  test('all five stages, the score and the next review', async () => {
    const { page, go, next, compare, saved, note, complaints } = await start('practice/design')
    assert.match(await page.locator('.course-progress').innerText(), /0 \/ 12/)
    assert.match(await page.locator('.course li', { hasText: 'Leaderboard' }).innerText(), /похожее спрашивали в/)
    await page.locator('.next-up .primary').click()
    await page.locator('h1', { hasText: 'URL shortener' }).waitFor()

    await page.getByLabel('Мой ответ').fill('Сколько ссылок в день?')
    assert.equal(await page.locator('.model').count(), 0, 'the model answer is hidden at first')
    await compare()
    for (const box of await page.locator('.ticks input').all()) await box.check()
    assert.match(await page.locator('.model h2').innerText(), /4 \/ 4/)
    await next()

    // Numbers: the AI ticks what it has found, and the calculator can be played with.
    assert.match(await page.locator('.given').innerText(), /10\s000\s000/)
    await page.getByLabel('Мой ответ').fill('12 записей в секунду.')
    await page.getByRole('button', { name: 'Пусть проверит ИИ' }).click()
    await page.locator('.story-review', { hasText: 'What happens on a sale day?' }).waitFor()
    assert.deepEqual(await page.locator('.ticks input').evaluateAll(boxes => boxes.map(box => (box as HTMLInputElement).checked)), [true, false, true])
    await page.locator('.model summary').click()
    const calculator = page.locator('.calculator')
    assert.match(await calculator.innerText(), /1\s200/)
    await calculator.getByLabel('Людей в день').fill('1 000 000 000')
    assert.match(await calculator.innerText(), /120\s000[\s\S]*не поместится/)
    await calculator.getByLabel('Людей в день').fill('много')
    assert.match(await calculator.innerText(), /нужно число[\s\S]*Впиши числа/)
    await next()

    await compare()
    assert.match(await page.locator('.model pre').innerText(), /GET \/\{code\} -> 302/)
    for (const box of await page.locator('.ticks input').all()) await box.check()
    await next()
    await compare()
    await page.locator('.model .player').waitFor()
    assert.doesNotMatch(await page.locator('.model').innerText(), /\|/)
    for (const box of await page.locator('.ticks input').all()) await box.check()
    const kept = saved()
    await next()
    await kept

    // Leaving in the middle loses nothing: the page opens at the stage that is left.
    await go('practice/design/url-shortener')
    assert.match(await page.locator('.steps [aria-current=step]').innerText(), /Выбор и сбои/)
    await page.getByText('Тебя спросят про').waitFor()
    await next()
    assert.match(await page.locator('.design-result').innerText(), /74%[\s\S]*пока считаются нулём: Выбор и сбои/)
    await page.getByRole('button', { name: 'Завершить попытку' }).click()
    await page.locator('h2', { hasText: 'Хороший ответ: 74%' }).waitFor()
    await page.getByText('Повторим').waitFor()
    const row = (await note('url-shortener'))!
    assert.deepEqual([row.body.score, row.streak, row.body.answers.numbers], [74, 1, '12 записей в секунду.'])
    await page.getByRole('link', { name: /Следующая: Rate limiter/ }).click()
    await page.locator('h1', { hasText: 'Rate limiter' }).waitFor()
    assert.match(await page.locator('.steps [aria-current=step]').innerText(), /Вопросы/)

    await go('practice/design')
    assert.match(await page.locator('.course-progress').innerText(), /1 \/ 12/)
    assert.match(await page.locator('.course li').first().innerText(), /в прошлый раз 74%/)

    // Weeks later: the day page and the list call for it, and the page offers a new attempt first.
    await site.db.query("UPDATE notes SET due_at = now() - interval '1 hour' WHERE key = 'url-shortener'")
    await go('practice/design')
    assert.match(await page.locator('.next-up').innerText(), /Пора повторить \(1\): URL shortener/)
    await page.locator('.next-up .primary').click()
    await page.getByText('Это прошлая попытка').waitFor()
    await page.locator('.design-result .primary', { hasText: 'Решить с чистого листа' }).waitFor()
    assert.deepEqual(complaints, [])
  })

  test('a weak attempt comes back tomorrow, and a new attempt starts empty', async () => {
    const { page, next, compare, saved, note, complaints } = await start('practice/design/payments')
    await compare()
    await page.locator('.ticks input').first().check()
    await page.locator('.steps button').last().click()
    await page.getByRole('button', { name: 'Завершить попытку' }).click()
    await page.locator('h2', { hasText: 'Есть что подтянуть: 5%' }).waitFor()
    const row = (await note('payments'))!
    assert.equal(row.streak, 0)
    assert.ok(new Date(row.due_at!).getTime() - Date.now() < 36 * 3_600_000)
    // A finished attempt is history: its ticks cannot be changed any more.
    await page.locator('.stage-scores .link').first().click()
    assert.ok(await page.locator('.ticks input').first().isDisabled())
    await page.locator('.steps button').last().click()
    await page.getByRole('button', { name: 'Решить с чистого листа' }).click()
    const kept = saved()
    await page.getByRole('button', { name: 'Да, стереть ответы и начать' }).click()
    await kept
    assert.match(await page.locator('.steps [aria-current=step]').innerText(), /Вопросы/)
    assert.equal(await page.locator('.model').count(), 0)
    await next()
    assert.match(await page.locator('.steps [aria-current=step]').innerText(), /Числа/)
    assert.deepEqual(complaints, [])
  })

  test('a question from the base leads here and back; a failed AI does not stop the work', async () => {
    const { page, go } = await start('today')
    const { id } = (await site.store.list({}, 'en')).find(question => question.title === 'Design a real-time leaderboard')!
    await go(`questions/${id}`)
    await page.locator('.steps button').nth(2).click()
    await page.getByRole('link', { name: 'Решать по этапам' }).click()
    await page.locator('h1', { hasText: 'Leaderboard' }).waitFor()
    await page.getByLabel('Мой ответ').fill('Как быстро нужен результат?')
    ai.fail = true
    await page.getByRole('button', { name: 'Пусть проверит ИИ' }).click()
    await page.locator('.stage-answer .notice').waitFor()
    assert.equal(await page.getByLabel('Мой ответ').inputValue(), 'Как быстро нужен результат?')
    assert.equal(await page.locator('.model').count(), 0)
    assert.equal(await page.locator('.back').getAttribute('href'), `#/questions/${id}`)
    await go('practice/design/nothing')
    await page.getByRole('link', { name: 'Все задачи' }).waitFor()
  })
})

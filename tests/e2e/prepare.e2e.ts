// Functional tests: choosing a company, the plan for today and the list of questions.
import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { problemById } from '../../src/web/content/problems/index.ts'
import { openPage, solve, startSite, type Site } from './site.ts'

let site: Site
let page: Page
let complaints: string[]
let people = 0
before(async () => { site = await startSite() })
after(() => site.stop())
// Every test gets its own person, so the tests do not depend on each other.
beforeEach(async () => {
  ;({ page, complaints } = await openPage(site.browser, { timezone: 'Asia/Seoul', state: await site.person(`person${people++}`) }))
  await page.goto(site.url)
})
afterEach(() => page.context().close())
const go = (hash: string) => page.goto(`${site.url}#/${hash}`)
const setTarget = async (company: string, date = '') => {
  await page.locator('.finder input').fill(company)
  await page.locator('.finder button', { hasText: company }).first().click()
  await page.locator('[name=role]').fill('Backend Engineer')
  if (date) await page.locator('[name=date]').fill(date)
  await page.getByRole('button', { name: 'Составить план' }).click()
}
/** Like the page itself: with the session of this person. */
const send = (method: string, path: string, body: object) => page.evaluate(async ([method, path, body]) => { const { ok, status } = await fetch(path as string, { method: method as string, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!ok) throw new Error(`${path}: ${status}`) }, [method, path, body] as const)
const localDay = (days: number) => { const date = new Date(Date.now() + days * 86_400_000); return date.toLocaleDateString('sv', { timeZone: 'Asia/Seoul' }) }
const questionId = async (company: string, title: string) => (await site.store.list({ company }, 'en')).find(question => question.title === title)!.id

const tasks = async () => await page.locator('.day').waitFor() ?? page.locator('.day li').evaluateAll(rows => rows.map(row => `${row.className} ${row.querySelector('a')!.textContent}`.trim()))

describe('plan for today', () => {
  test('a chosen company gives a plan, and "Start" opens its first task', async () => {
    // Arrange
    await setTarget('Amazon', localDay(12))
    const next = await page.locator('.day .now a').first().innerText()
    // Act
    await page.locator('.day .now .button').click()
    // Assert
    await page.locator('h1', { hasText: next }).waitFor()
    assert.deepEqual(complaints, [])
  })

  test('finished work is ticked off, also on another device, until the day is over', async () => {
    // Arrange
    await setTarget('Amazon', localDay(12))
    const [lesson, question] = await tasks()
    // Act
    await page.locator('.day .now .button').click()
    await page.getByRole('button', { name: 'Отметить пройденным' }).click()
    await go('')
    await page.locator('.day .done').waitFor()
    await page.locator('.day .now .button').click()
    await page.locator('.steps button').nth(3).click()
    await page.getByRole('button', { name: 'Да, решил сам' }).click()
    await page.locator('p[role=status]').waitFor()
    const phone = await openPage(site.browser, { width: 390, timezone: 'Asia/Seoul', state: { ...await page.context().storageState(), origins: [] } })
    await phone.page.goto(site.url)
    await phone.page.locator('.day-end').waitFor()
    const done = await phone.page.locator('.day .done > div > a').allInnerTexts()
    await phone.page.getByRole('button', { name: 'Есть силы, ещё 30 минут' }).click()
    // Assert
    await phone.page.locator('.day .now').waitFor()
    assert.deepEqual(done.map(title => `now ${title}`).slice(0, 1).concat(done.slice(1)), [lesson, question])
    assert.deepEqual([...complaints, ...phone.complaints], [])
    await phone.context.close()
  })

  test('the days left are counted in the time zone of the reader', async () => {
    // Arrange
    const date = localDay(5)
    // Act
    await setTarget('Amazon', date)
    // Assert
    assert.equal(await page.locator('.countdown b').innerText(), '5 дней')
  })

  test('a date in the past is called past, not today', async () => {
    // Arrange
    const date = localDay(-3)
    // Act
    await setTarget('Amazon', date)
    // Assert
    assert.match(await page.locator('.day-end').innerText(), /Дата интервью прошла/)
    assert.deepEqual([await page.locator('.countdown').count(), await page.locator('.day').count()], [0, 0])
  })

  test('the day before brings nothing new, only a calm list that remembers its ticks', async () => {
    // Arrange
    await setTarget('Amazon', localDay(1))
    // Act
    await page.locator('.calm input').nth(1).check()
    await page.reload()
    // Assert
    await page.locator('.calm').waitFor()
    assert.deepEqual(await page.locator('.calm input').evaluateAll(boxes => boxes.map(box => (box as HTMLInputElement).checked)), [false, true, false, false, false])
    assert.equal(await page.locator('.day').count(), 0)
  })

  test('more time per day gives a longer plan', async () => {
    // Arrange
    await setTarget('Amazon', localDay(12))
    const before = (await tasks()).length
    // Act
    await page.getByRole('button', { name: 'Изменить цель' }).click()
    await page.locator('[name=minutes]').selectOption('120')
    await page.getByRole('button', { name: 'Составить план' }).click()
    await page.locator('.target-form').waitFor({ state: 'detached' })
    // Assert
    await page.waitForFunction(count => document.querySelectorAll('.day li').length > count, before)
  })

  test('without a company the day is made of common tasks, and a solved one is ticked off', async () => {
    // Arrange
    await page.getByRole('button', { name: 'Начать без компании' }).click()
    const [lesson, design] = await tasks()
    await page.getByRole('button', { name: 'Выбрать компанию или дату' }).click()
    await page.locator('[name=minutes]').selectOption('90')
    await page.getByRole('button', { name: 'Составить план' }).click()
    await page.locator('.day li').nth(2).waitFor()
    // Act
    await page.locator('.day a', { hasText: 'Two Sum' }).click()
    await solve(page, problemById('two-sum')!.js)
    await page.locator('.solved').waitFor()
    await go('')
    await page.locator('.day .done').waitFor()
    // Assert
    assert.deepEqual([lesson, design], ['now Кэш и TTL', 'URL shortener'])
    assert.equal(await page.locator('.day .done > div > a').innerText(), 'Two Sum')
    assert.equal(await page.locator('.way-to li', { hasText: 'Кодинг' }).locator('.ring').innerText(), '1/48')
    assert.equal(await page.locator('h1').innerText(), 'Подготовка к интервью')
    assert.deepEqual(complaints, [])
  })

  test('a story from the plan opens with its theme and keeps its address', async () => {
    // Arrange
    await go('practice/stories/new?theme=mistake')
    // Act
    await page.waitForURL(/stories\/s-[0-9a-f]{8}\?theme=mistake$/)
    // Assert
    await page.locator('.story').waitFor()
    assert.deepEqual(complaints, [])
  })

  test('an interview from the applications becomes the plan with one click', async () => {
    // Arrange
    const send = (method: string, path: string, data: object) => page.request.fetch(`${site.url}${path}`, { method, data })
    const add = async (company: string, interviewOn: string) => { const { id } = await (await send('POST', 'api/jobs/applications', { company, title: 'Server Developer' })).json(); await send('PUT', `api/jobs/applications/${id}`, { status: 'interview', interviewOn }) }
    await add('Kakao', localDay(9))
    await add('Toss', localDay(-2))
    await page.reload()
    // Act
    await page.getByRole('button', { name: 'Готовиться к Kakao' }).click()
    // Assert
    await page.locator('.day').waitFor()
    assert.deepEqual([await page.locator('h1').innerText(), await page.locator('.countdown b').innerText(), await page.locator('.target .lead').innerText()], ['Kakao', '9 дней', 'Server Developer'])
    assert.ok((await tasks()).length > 1, 'there are no stored questions of this company, but there is a plan')
    assert.deepEqual(await page.locator('.calls div > b').allInnerTexts(), ['Toss'], 'only the interview that is over still waits for its result')
    assert.deepEqual(complaints, [])
  })

  test('changing the target can be cancelled', async () => {
    // Arrange
    await setTarget('Uber')
    await page.getByRole('button', { name: 'Изменить цель' }).click()
    // Act
    await page.getByRole('button', { name: 'Отмена' }).click()
    // Assert
    assert.equal(await page.locator('.panel.form').count(), 0)
    assert.match(await page.locator('h1').innerText(), /Uber/)
  })

  test('a company without questions leads to the search with the fields filled in', async () => {
    // Arrange
    await setTarget('Kakao')
    // Act
    await page.locator('.empty .primary').click()
    // Assert
    await page.locator('.ai-search').waitFor()
    assert.deepEqual([await page.locator('[name=company]').inputValue(), await page.locator('[name=role]').inputValue()], ['Kakao', 'Backend Engineer'])
  })
})

describe('companies', () => {
  test('the search finds a company, and its page shows what it asks', async () => {
    // Arrange
    await go('companies')
    await page.locator('.company-card').first().waitFor()
    // Act
    await page.locator('.finder input').fill('ube')
    await page.keyboard.press('Enter')
    // Assert
    await page.locator('h1', { hasText: 'Uber' }).waitFor()
    const own = await site.store.list({ company: 'Uber' }, 'en')
    assert.match(await page.locator('.target .lead').innerText(), new RegExp(`Вопросов: ${own.length}`))
    assert.deepEqual([await page.locator('.rows li').count(), await page.locator('.bars li').count() > 2], [5, true])
    await page.locator('.bars a').first().click()
    await page.locator('.patterns [aria-pressed=true]').waitFor()
    assert.deepEqual(complaints, [])
  })

  test('a company the person has applied to: on top, with its vacancy, first tasks and a filled form', async () => {
    // Arrange
    await send('POST', '/api/jobs/applications', { company: 'Example Rail', title: 'Node.js Developer' }); await send('POST', '/api/jobs/applications', { company: 'Uber', title: 'Backend Engineer' })
    const [{ id }] = await site.db.query<{ id: number }>("SELECT id FROM applications WHERE company = 'Example Rail'") as [{ id: number }]
    await send('PUT', `/api/jobs/applications/${id}`, { status: 'interview', interviewOn: localDay(9) })
    // Act
    await go('companies')
    await page.locator('.my-companies li').first().waitFor()
    // Assert
    assert.deepEqual(await page.locator('.my-companies a>span:last-child>b').allInnerTexts(), ['Example Rail', 'Uber'], 'an interview comes first')
    await page.locator('.my-companies a').first().click()
    await page.locator('.my-application', { hasText: 'Node.js Developer' }).waitFor()
    assert.deepEqual([await page.locator('.start-with li').count(), await page.locator('.ai-search [name=role]').inputValue()], [5, 'Node.js Developer'])
    await page.getByRole('button', { name: 'Готовиться к этому интервью' }).click()
    assert.deepEqual([await page.locator('.target-form [name=role]').inputValue(), await page.locator('.target-form [name=date]').inputValue()], ['Node.js Developer', localDay(9)])
    // The search still finds everybody, and the own list does not stand in its way.
    await go('companies'); await page.locator('.my-companies').waitFor(); await page.locator('.finder input').fill('netfl')
    await page.locator('.company-names a', { hasText: 'Netflix' }).waitFor()
    assert.equal(await page.locator('.my-companies').count(), 0)
    assert.deepEqual(complaints, [])
  })

  test('the overview of practice puts the weakest technique first and leads to it', async () => {
    // Arrange
    for (const [problem, success] of [['two-sum', true], ['level-order', false]] as const) { await send('PUT', `/api/notes/code/${problem}`, { language: 'python', python: 'x', javascript: '' }); await send('POST', `/api/notes/code/${problem}/review`, { success }) }
    // Act
    await go('practice')
    await page.locator('.techniques li').first().waitFor()
    // Assert
    assert.match(await page.locator('.techniques li').nth(0).innerText(), /Деревья[\s\S]*Binary Tree Level Order[\s\S]*0 \/ 4/)
    assert.match(await page.locator('.techniques li').nth(1).innerText(), /Начато[\s\S]*1 \/ 6/)
    assert.match(await page.locator('.parts section').first().innerText(), /1 \/ 48/)
    await page.locator('.techniques a').first().click()
    await page.waitForFunction(() => { const top = document.getElementById('group-trees')?.getBoundingClientRect().top; return top !== undefined && top >= 0 && top < 200 })
    assert.deepEqual(complaints, [])
  })

  test('"Prepare for this interview" leads to the plan', async () => {
    // Arrange
    await go('companies/Google')
    // Act
    await page.getByRole('button', { name: 'Готовиться к этому интервью' }).click()
    await page.getByRole('button', { name: 'Составить план' }).click()
    // Assert
    await page.locator('.day').waitFor()
    assert.equal(await page.locator('h1').innerText(), 'Google')
    await go('companies/Google')
    await page.getByRole('link', { name: 'Открыть мой план' }).waitFor()
  })

  test('an unknown company opens with the AI search, and the found questions stay', async () => {
    // Arrange
    await go('companies')
    // Act
    await page.locator('.finder input').fill('Toss & Co/50%')
    await page.locator('.unknown-company').click()
    await page.locator('h1', { hasText: 'Toss & Co/50%' }).waitFor()
    await page.locator('[name=role]').fill('Backend')
    await page.locator('.ai-search .primary').click()
    // Assert
    await page.locator('.rows a', { hasText: 'Design a transfer limit service' }).waitFor()
    assert.deepEqual(complaints, [])
  })
})

describe('questions', () => {
  test('company, position, type and pattern narrow the list down', async () => {
    // Arrange
    await go('questions')
    await page.locator('.rows').first().waitFor()
    const counts = [await page.locator('.rows li').count()]
    const count = async (check: () => Promise<unknown>) => { await check(); counts.push(await page.locator('.rows li').count()) }
    // Act
    await page.locator('.companies button', { hasText: 'Amazon' }).click()
    await count(() => page.locator('h1', { hasText: 'Amazon' }).waitFor().then(() => page.locator('.rows .company').waitFor({ state: 'detached' })))
    await page.getByLabel('Позиция и уровень').selectOption('Software Development Engineer, SDE II')
    await count(() => page.waitForURL(/who=/))
    await page.getByRole('button', { name: /^Кодинг/ }).click()
    await count(() => page.waitForURL(/category=coding/))
    await page.locator('.patterns button').first().click()
    await count(() => page.waitForURL(/pattern=/))
    // Assert
    assert.deepEqual(counts, [...counts].sort((a, b) => b - a))
    assert.equal(new Set(counts).size, counts.length, counts.join())
    assert.ok(counts.at(-1)! > 0)
  })

  test('the back button returns to the same filters', async () => {
    // Arrange
    await go('questions?company=Uber&category=coding')
    await page.locator('.rows .row-main a').first().click()
    await page.locator('.steps').waitFor()
    // Act
    await page.goBack()
    // Assert
    await page.locator('h1', { hasText: 'Uber' }).waitFor()
    assert.equal(await page.locator('.chips [aria-pressed=true]').innerText(), 'Кодинг 4')
  })

  test('the text search understands Russian in any case and explains an empty result', async () => {
    // Arrange
    await go('questions')
    const search = page.locator('input[type=search]')
    // Act
    await search.fill('ПАРКОВКУ')
    await page.waitForFunction(() => document.querySelectorAll('.rows li').length === 1)
    const title = await page.locator('.rows .row-main a').innerText()
    await search.fill('qqqqq')
    // Assert
    assert.equal(title, 'Design a parking lot')
    assert.match(await page.locator('.empty').innerText(), /Ничего не нашлось/)
  })

  test('damaged filters in the address do not break the page', async () => {
    // Arrange
    const address = 'questions?months=abc&category=zzz&pattern=zzz&sort=1&company=%20'
    // Act
    await go(address)
    // Assert
    await page.locator('.rows, .empty').first().waitFor()
    assert.equal(await page.locator('.notice').count(), 0)
    assert.deepEqual(complaints, [])
  })

  test('the LeetCode link leads to the right problem in a new tab', async () => {
    // Arrange
    await go(`questions/${await questionId('Amazon', 'Rotting Oranges')}`)
    // Act
    const link = page.locator('.asked .leetcode')
    // Assert
    assert.deepEqual([await link.getAttribute('href'), await link.getAttribute('target')], ['https://leetcode.com/problems/rotting-oranges/', '_blank'])
  })

  test('an address that does not exist offers a way back', async () => {
    // Arrange
    await go('questions/99999')
    // Act
    await page.locator('.missing .primary').click()
    // Assert
    await page.locator('.rows').first().waitFor()
  })
})

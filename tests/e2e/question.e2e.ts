// Functional tests: preparing one question, the AI search and the mock interview.
import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { ai, openPage, startSite, type Site } from './site.ts'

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
const questionId = async (company: string, title: string) => (await site.store.list({ company }, 'en')).find(question => question.title === title)!.id

describe('one question', () => {
  test('four steps, a draft that survives a reload, and a review for tomorrow', async () => {
    // Arrange
    await go(`questions/${await questionId('Uber', 'Number of Islands')}`)
    // Act
    await page.locator('.step-next button').click()
    await page.locator('.player').first().waitFor()
    await page.locator('.step-next button').click()
    await page.locator('textarea').fill('Flood fill every island')
    await page.reload()
    await page.locator('.steps button').nth(2).click()
    const draft = await page.locator('textarea').inputValue()
    await page.locator('.step-next button').click()
    await page.getByRole('button', { name: /Пока трудно/ }).click()
    const review = await page.locator('p[role=status] b').innerText()
    // Assert
    assert.equal(draft, 'Flood fill every island')
    assert.equal(review, new Date(Date.now() + 86_400_000).toLocaleDateString('ru', { timeZone: 'Asia/Seoul', day: 'numeric', month: 'long', year: 'numeric' }))
    assert.deepEqual(complaints, [])
  })

  test('the AI draws a walkthrough; a failure is shown next to the button', async () => {
    // Arrange
    await go(`questions/${await questionId('OpenAI', 'Design ChatGPT')}`)
    await page.locator('.steps button').nth(1).click()
    const draw = page.getByRole('button', { name: 'Нарисовать разбор' })
    // Act
    ai.fail = true
    await draw.click()
    const failure = await page.locator('.ai-search .notice').innerText()
    await draw.click()
    // Assert
    assert.match(failure, /Не получилось/)
    await page.getByRole('heading', { name: 'Как это работает' }).waitFor()
    await draw.waitFor({ state: 'detached' })
  })
})

describe('AI search', () => {
  test('finds, stores and shows questions of a new company', async () => {
    // Arrange
    await go('questions?company=Toss&role=Backend')
    // Act
    await page.locator('.ai-search .primary').click()
    // Assert
    await page.locator('.ai-search .success').waitFor()
    await page.locator('.rows a', { hasText: 'Design a transfer limit service' }).waitFor()
    await page.locator('details.panel', { hasText: 'Three rounds' }).waitFor()
    assert.deepEqual(complaints, [])
  })

  test('a failed search says so and can be repeated', async () => {
    // Arrange
    await go('questions?company=Naver&role=Backend')
    ai.fail = true
    // Act
    await page.locator('.ai-search .primary').click()
    // Assert
    await page.locator('.ai-search .notice').waitFor()
    assert.equal(await page.locator('.ai-search .primary').isEnabled(), true)
  })
})

describe('mock interview', () => {
  const start = async () => {
    await go(`questions/${await questionId('Uber', 'Design a circuit breaker')}`)
    await page.locator('.steps button').nth(3).click()
    await page.getByRole('button', { name: 'Начать интервью' }).click()
    await page.locator('.composer').waitFor()
  }

  test('answer, hint and score; the result is at the top and in the list', async () => {
    // Arrange
    await start()
    // Act
    await page.locator('.composer textarea').fill('Three states')
    await page.keyboard.press('Control+Enter')
    await page.waitForFunction(() => document.querySelectorAll('.bubble').length === 3 && !document.querySelector('.typing'))
    await page.getByRole('button', { name: 'Подсказка' }).click()
    await page.waitForFunction(() => document.querySelectorAll('.bubble').length === 5)
    await page.getByRole('button', { name: 'Закончить и получить оценку' }).click()
    await page.locator('.scorecard').waitFor()
    // Assert
    await page.waitForFunction(() => scrollY === 0)
    assert.match(await page.locator('.scorecard').innerText(), /На грани[\s\S]*No numbers/)
    assert.equal(await page.locator('.composer').count(), 0)
    await go('practice/interviews')
    await page.locator('.card').first().waitFor()
    assert.equal(await page.locator('.card').count(), 1)
    assert.deepEqual(complaints, [])
  })

  test('a lost reply keeps the text of the answer', async () => {
    // Arrange
    await start()
    ai.fail = true
    // Act
    await page.locator('.composer textarea').fill('Do not lose me')
    await page.getByRole('button', { name: 'Ответить' }).click()
    // Assert
    await page.locator('.mock .notice').waitFor()
    assert.equal(await page.locator('.composer textarea').inputValue(), 'Do not lose me')
    assert.equal(await page.locator('.bubble').count(), 1)
  })

  test('another person cannot open the interview', async () => {
    // Arrange
    await start()
    const address = page.url()
    const stranger = await openPage(site.browser, { state: await site.person('stranger') })
    // Act
    await stranger.page.goto(address)
    // Assert
    await stranger.page.locator('.missing').waitFor()
    await stranger.context.close()
  })
})

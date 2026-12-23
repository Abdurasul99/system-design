// Functional tests of the assistant: the conversation, the canvas and the drawings.
import assert from 'node:assert/strict'
import { after, afterEach, before, describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { ai, openPage, startSite, type Site } from './site.ts'

let site: Site
let people = 0
before(async () => { site = await startSite() })
after(() => site.stop())
afterEach(async () => { ai.delay = 30; await Promise.all(site.browser.contexts().map(context => context.close())) })
/** Every test gets its own person, so the conversations do not mix. */
const open = async (options: { width?: number; height?: number; hash?: string } = {}) => {
  const opened = await openPage(site.browser, { ...options, state: await site.person(`person${people++}`) })
  await opened.page.goto(`${site.url}#/${options.hash ?? 'learn'}`)
  await opened.page.locator('.ask-ai').click()
  await opened.page.locator('.helper-form').waitFor()
  return opened
}
const ask = async (page: Page, text: string) => {
  await page.locator('.helper-form textarea').fill(text)
  await page.keyboard.press('Enter')
}
const answered = (page: Page, count: number) => page.waitForFunction(count => document.querySelectorAll('.bubble').length === count * 2 && !document.querySelector('.typing'), count)

describe('drawing on the canvas', () => {
  test('the canvas opens by itself, the drawing grows while it is written and can be played', async () => {
    // Arrange
    const { page, complaints } = await open()
    ai.delay = 1800
    // Act
    await ask(page, 'Нарисуй оплату')
    await page.locator('.canvas .sketch').waitFor()
    const early = await page.locator('.canvas .node').count()
    await page.locator('.canvas .controls').waitFor()
    await answered(page, 1)
    // Assert
    assert.ok(early >= 2 && early < 5, `parts in the first sketch: ${early}`)
    assert.equal(await page.locator('.canvas .node').count(), 5)
    assert.equal(await page.locator('.canvas .controls .muted').textContent(), '1 / 3')
    assert.match(await page.locator('.bubble.assistant').innerText(), /The drawing shows it/)
    assert.deepEqual(complaints, [])
  })

  test('a wish draws again, and the earlier drawing stays one click away', async () => {
    // Arrange
    const { page } = await open()
    await ask(page, 'Нарисуй оплату')
    await answered(page, 1)
    // Act
    await page.locator('.canvas .wishes button', { hasText: 'Проще' }).click()
    await answered(page, 2)
    const tabs = await page.locator('.canvas-tabs button').allInnerTexts()
    await page.locator('.canvas-tabs button').first().click()
    // Assert
    assert.deepEqual(tabs, ['Payment', 'Simple payment'])
    assert.equal(await page.locator('.canvas-tabs [aria-pressed=true]').innerText(), 'Payment')
  })

  test('a click on a part asks about exactly that part of this drawing', async () => {
    // Arrange
    const { page } = await open()
    await ask(page, 'Нарисуй оплату')
    await answered(page, 1)
    // Act
    await page.locator('.canvas .node', { hasText: 'Queue' }).click()
    await answered(page, 2)
    // Assert
    assert.match(await page.locator('.bubble.user').last().innerText(), /«Queue»/)
    assert.match(await page.locator('.bubble.assistant').last().innerText(), /on_the_canvas/)
  })

  test('an algorithm is drawn as frames and offers other wishes', async () => {
    // Arrange
    const { page } = await open()
    // Act
    await ask(page, 'Бинарный поиск')
    await answered(page, 1)
    // Assert
    assert.equal(await page.locator('.canvas .frames .cell').count(), 4)
    assert.ok((await page.locator('.canvas .wishes button').allInnerTexts()).includes('Покажи код'))
  })

  test('a topic from the empty canvas is drawn', async () => {
    // Arrange
    const { page } = await open()
    await page.getByRole('button', { name: 'Открыть большой холст' }).click()
    // Act
    await page.locator('.canvas-start button', { hasText: 'CDN' }).click()
    await answered(page, 1)
    // Assert
    assert.equal(await page.locator('.canvas .node').count(), 5)
  })
})

describe('conversation', () => {
  test('a stored question is found and its link opens it', async () => {
    // Arrange
    const { page } = await open()
    // Act
    await ask(page, 'Что спрашивает Amazon?')
    await answered(page, 1)
    const link = page.locator('.bubble.assistant a')
    const title = await link.innerText()
    await link.click()
    // Assert
    await page.locator('h1', { hasText: title }).waitFor()
  })

  test('the conversation is still there after a reload, until it is started over', async () => {
    // Arrange
    const { page } = await open()
    await ask(page, 'Нарисуй оплату')
    await answered(page, 1)
    // Act
    await page.reload()
    await page.locator('.ask-ai').click()
    await page.locator('.bubble').nth(1).waitFor()
    await page.getByRole('button', { name: 'Начать заново' }).click()
    // Assert
    await page.locator('.helper-start').waitFor()
    assert.equal(await page.locator('.bubble').count(), 0)
  })

  test('a failed answer keeps the text, and sending again works', async () => {
    // Arrange
    const { page } = await open()
    ai.fail = true
    // Act
    await ask(page, 'Do not lose me')
    await page.locator('.helper .notice').waitFor()
    const kept = await page.locator('.helper-form textarea').inputValue()
    await page.locator('.helper-form .primary').click()
    await answered(page, 1)
    // Assert
    assert.deepEqual([kept, await page.locator('.helper .notice').count()], ['Do not lose me', 0])
  })

  test('"I do not get it" in a lesson sends the step the reader is looking at', async () => {
    // Arrange
    const { page } = await openPage(site.browser, { state: await site.person('confused') })
    await page.goto(`${site.url}#/learn/lessons/2`)
    const step = await page.locator('.player-title').innerText()
    // Act
    await page.locator('.unclear').click()
    await answered(page, 1)
    // Assert
    assert.ok((await page.locator('.bubble.user').innerText()).startsWith('Не понял'))
    assert.ok(step.length > 5)
    assert.equal(await page.locator('.canvas .node').count(), 5)
  })
})

describe('window', () => {
  test('large, small, closed: the page behind is locked only while it is covered', async () => {
    // Arrange
    const { page } = await open()
    const locked = () => page.locator('main').evaluate(main => (main as HTMLElement).inert)
    // Act
    await page.getByRole('button', { name: 'Открыть большой холст' }).click()
    const large = await locked()
    await page.getByRole('button', { name: 'Уменьшить окно' }).click()
    const small = await locked()
    await page.locator('.helper-form textarea').press('Escape')
    // Assert
    await page.locator('.helper').waitFor({ state: 'detached' })
    assert.deepEqual([large, small, await locked()], [true, false, false])
  })

  test('on a phone the drawing is played inside the conversation', async () => {
    // Arrange
    const { page, complaints } = await open({ width: 390, height: 780 })
    // Act
    await ask(page, 'Нарисуй оплату')
    await answered(page, 1)
    // Assert
    assert.deepEqual([await page.locator('.canvas').count(), await page.locator('.bubble .node').count()], [0, 5])
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0)
    assert.deepEqual(complaints, [])
  })

  for (const [width, height] of [[2560, 1300], [1440, 900], [1024, 768], [1000, 560], [844, 390], [768, 1024], [390, 844], [320, 568], [280, 653]] as const) {
    test(`everything can be reached at ${width}x${height}`, async () => {
      // Arrange
      const { page } = await open({ width, height })
      // Act
      await ask(page, 'Нарисуй оплату')
      await answered(page, 1)
      // Assert
      const outside = await page.evaluate(() => {
        const found = [...document.querySelectorAll<HTMLElement>('.helper, .helper-form, .helper-form textarea, .helper-form button, .helper-bar button, .canvas-bar button')].filter(element => {
          const box = element.getBoundingClientRect()
          return box.width > 0 && (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1)
        }).map(element => element.className || element.tagName)
        for (const box of document.querySelectorAll<HTMLElement>('.helper, .helper-list, .canvas-area')) if (box.scrollWidth > box.clientWidth + 1) found.push(`${box.className} is too wide`)
        return found
      })
      assert.deepEqual(outside, [])
    })
  }
})

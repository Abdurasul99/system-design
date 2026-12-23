// Functional tests of the lessons: every animation is played to the end.
import assert from 'node:assert/strict'
import { after, afterEach, before, describe, test } from 'node:test'
import { openPage, startSite, type Site, type State } from './site.ts'

let site: Site
let state: State
before(async () => {
  site = await startSite()
  state = await site.person('student')
})
after(() => site.stop())
afterEach(() => Promise.all(site.browser.contexts().map(context => context.close())))
const open = (width = 1440) => openPage(site.browser, { state, width })

describe('player', () => {
  test('a lesson plays its moments, stops at the end of the step and goes on when asked', async () => {
    // Arrange
    const { page } = await openPage(site.browser, { state, motion: true })
    await page.clock.install()
    await page.goto(`${site.url}#/learn/lessons/2`)
    const main = page.locator('.controls .primary')
    const seen = new Set<string>()
    // Act
    await page.getByRole('button', { name: 'Пауза' }).waitFor()
    for (let second = 0; second < 60 && !/Дальше/.test(await main.innerText()); second++) {
      seen.add(await page.locator('.subtitles .on').innerText())
      await page.clock.runFor(1000)
    }
    const at = await page.locator('.controls .muted').textContent()
    await main.click()
    // Assert
    assert.ok(seen.size >= 2, [...seen].join(' / '))
    assert.match(at!, /^1 \//)
    assert.match((await page.locator('.controls .muted').textContent())!, /^2 \//)
  })

  test('plays by itself, pauses and changes speed', async () => {
    // Arrange
    const { page } = await open()
    await page.goto(`${site.url}#/learn/algorithms/lru`)
    // Act
    await page.getByRole('button', { name: 'Скорость' }).click()
    await page.getByRole('button', { name: 'Скорость' }).click()
    await page.getByRole('button', { name: 'Запустить' }).click()
    await page.waitForFunction(() => document.querySelector('.controls .muted')?.textContent?.startsWith('2 /'))
    await page.getByRole('button', { name: 'Пауза' }).click()
    await page.waitForTimeout(2000)
    // Assert
    assert.match((await page.locator('.controls .muted').textContent())!, /^2 \//)
  })
})

describe('lesson', () => {
  test('a wrong answer can be corrected and the finished lesson is remembered', async () => {
    // Arrange
    const { page } = await open()
    await page.goto(`${site.url}#/learn/lessons/28`)
    const answers = page.locator('section.panel .links button')
    // Act
    for (let index = 0; index < await answers.count(); index++) await answers.nth(index).click()
    await page.getByRole('button', { name: 'Отметить пройденным' }).click()
    await page.goto(`${site.url}#/learn/lessons`)
    await page.reload()
    // Assert
    assert.equal(await page.locator('.course-progress b').innerText(), '1 / 29')
  })

  test('a technical word opens a plain explanation', async () => {
    // Arrange
    const { page } = await open()
    await page.goto(`${site.url}#/learn/algorithms/bfs`)
    // Act
    await page.locator('.term').first().click()
    // Assert
    assert.ok((await page.locator('.term-note').innerText()).length > 20)
  })

  test('the interface works with the keyboard alone', async () => {
    // Arrange
    const { page } = await open()
    await page.goto(`${site.url}#/learn/stages`)
    // Act
    await page.getByRole('button', { name: 'Далее', exact: true }).focus()
    await page.keyboard.press('Enter')
    // Assert
    assert.match((await page.locator('.controls .muted').textContent())!, /^2 \//)
  })
})

// Plays every moment of every lesson and case in three languages and looks for texts that do not fit into their part.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { CASES, LESSONS } from '../../src/web/content/catalog.ts'
import { openPage, startSite, type Site, type State } from './site.ts'

let site: Site
let state: State
before(async () => {
  site = await startSite()
  state = await site.person('reader')
})
after(() => site.stop())

/** Runs inside the page. */
const inspect = () => {
  const problems: string[] = []
  const stage = document.querySelector('.stage')!.getBoundingClientRect()
  const nodes = [...document.querySelectorAll<HTMLElement>('.node:not(.gone)')]
  const boxes = nodes.map(node => node.getBoundingClientRect())
  for (const [index, node] of nodes.entries()) {
    const name = node.querySelector('strong')!.textContent
    const box = boxes[index]!
    if (box.left < stage.left - 1 || box.right > stage.right + 1) problems.push(`"${name}" sticks out`)
    for (const other of boxes.slice(index + 1)) if (box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1) problems.push(`"${name}" covers another part`)
    for (const part of node.querySelectorAll<HTMLElement>('strong, .node-mark, .node-mark span, .node-rows > span, .node-rows b, .node-rows span span')) if (part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline') problems.push(`cut off: "${part.innerText}"`)
    for (const row of node.querySelectorAll<HTMLElement>('.node-rows > span')) if (row.offsetHeight > 32) problems.push(`two lines: "${row.innerText}"`)
    const mark = node.querySelector<HTMLElement>('.node-mark')
    if (mark && mark.offsetHeight > 28) problems.push(`two lines: "${mark.innerText}"`)
  }
  for (const packet of document.querySelectorAll<HTMLElement>('.packet')) if (packet.offsetWidth > stage.width * 0.9) problems.push(`too long: "${packet.innerText}"`)
  return problems
}

const addresses = [...LESSONS.map((_, index) => `#/learn/lessons/${index}`), ...CASES.map(entry => `#/learn/cases/${entry.index}`)]
for (const width of [1280, 390]) {
  test(`every text of the animations fits at ${width}px`, async () => {
    // Arrange
    const found = new Set<string>()
    // Act
    await Promise.all(['RU', 'EN', '한'].map(async lang => {
      const { page, complaints } = await openPage(site.browser, { width, state, motion: true })
      await page.clock.install()
      await page.goto(site.url)
      await page.addStyleTag({ content: '*{animation-duration:.01ms!important;animation-delay:0s!important;transition:none!important}' })
      await page.getByRole('button', { name: lang, exact: true }).click()
      for (const address of addresses) {
        await page.evaluate(hash => { location.hash = hash }, address)
        await page.waitForFunction(hash => location.hash === hash && document.querySelector('.stage .node'), address)
        const steps = await page.locator('.track button').count()
        for (let step = 0; step < steps; step++) {
          await page.locator('.track button').nth(step).click()
          for (let moment = 0; moment < 14; moment++) {
            for (const problem of await page.evaluate(inspect)) found.add(`${lang} ${address}: ${problem}`)
            if (!await page.locator('.controls .primary', { hasText: /Пауза|Pause|일시/ }).count()) break
            await page.clock.runFor(moment % 2 ? 9000 : 2250)
          }
        }
      }
      for (const complaint of complaints) found.add(complaint)
    }))
    // Assert
    assert.deepEqual([...found].sort(), [])
  })
}

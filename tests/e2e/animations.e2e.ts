// Every animation of the site is opened step by step, on a computer and on a phone.
import assert from 'node:assert/strict'
import { after, afterEach, before, test } from 'node:test'
import { PATTERNS } from '../../src/web/content/algorithms.ts'
import { CASES, LESSONS } from '../../src/web/content/catalog.ts'
import { PLAYBOOKS } from '../../src/web/content/playbooks.ts'
import { openPage, startSite, type Site, type State } from './site.ts'

let site: Site
let state: State
before(async () => {
  site = await startSite()
  state = await site.person('student')
})
after(() => site.stop())
afterEach(() => Promise.all(site.browser.contexts().map(context => context.close())))
const open = (width: number) => openPage(site.browser, { state, width })

// The drawing chooses between a row and a column of parts by its width. No width may make it hesitate.
test('a lesson survives every window width, and a phone that is turned', async () => {
  // Arrange
  const { page, complaints } = await open(1440)
  const lost: string[] = []
  // Act
  for (const lesson of [2, 3, 18]) {
    await page.goto(`${site.url}#/learn/lessons/${lesson}`)
    for (let width = 1300; width > 290; width -= 6) {
      await page.setViewportSize({ width, height: 420 })
      if (!await page.evaluate(() => new Promise<boolean>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(document.querySelector('.stage .node') !== null)))))) { lost.push(`lesson ${lesson} at ${width}px`); break }
    }
  }
  // Assert
  assert.deepEqual([...lost, ...complaints], [])
})

for (const [name, addresses] of [
  ['29 lessons', LESSONS.map((_, index) => `lessons/${index}`)], ['42 cases', CASES.map((_, index) => `cases/${index}`)],
  ['10 algorithms', PATTERNS.map(pattern => `algorithms/${pattern.id}`)], ['4 interview stages', PLAYBOOKS.map(playbook => `stages/${playbook.id}`)],
] as const) {
  for (const width of [1440, 390]) {
    test(`${name}: every step opens without errors or sideways scrolling at ${width}px`, async () => {
      // Arrange
      const { page, complaints } = await open(width)
      const problems: string[] = []
      // Act
      for (const address of addresses) {
        await page.goto(`${site.url}#/learn/${address}`)
        await page.waitForFunction(() => document.querySelector('.controls .muted')?.textContent?.startsWith('1 /'))
        const steps = await page.locator('.track button').count()
        for (let step = 1; step <= steps; step++) {
          const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          const shown = await page.locator('.controls .muted').textContent()
          if (extra > 0 || shown !== `${step} / ${steps}`) problems.push(`${address} step ${step}: ${shown}, ${extra}px too wide`)
          if (step < steps) await page.getByRole('button', { name: 'Далее', exact: true }).click()
        }
      }
      // Assert
      assert.deepEqual([...problems, ...complaints], [])
    })
  }
}

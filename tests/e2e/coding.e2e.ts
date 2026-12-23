// Solving problems in the browser: the editor, both languages, mistakes, code that never ends, and what is remembered.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { problemById } from '../../src/web/content/problems/index.ts'
import { editor, openPage, settled, solve, startSite, type Site } from './site.ts'

let site: Site
before(async () => { site = await startSite() })
after(() => site.stop())

let people = 0
async function start(hash = 'practice/code/two-sum', given?: Awaited<ReturnType<Site['person']>>) {
  const state = given ?? await site.person(`coder-${++people}`)
  const opened = await openPage(site.browser, { state })
  const go = async (to: string) => { await opened.page.goto('about:blank'); await opened.page.goto(`${site.url}#/${to}`); await opened.page.locator('main h1').first().waitFor(); await settled(opened.page) }
  await go(hash)
  const verdict = async () => { await opened.page.locator('.verdict').waitFor({ timeout: 40_000 }); return opened.page.locator('.verdict').innerText() }
  return { ...opened, state, go, verdict }
}
const notes = (key: string) => site.db.query<{ streak: number; reviewed_at: string | null; body: { language: string; python: string } }>('SELECT streak, reviewed_at, body FROM notes WHERE key = $1 ORDER BY updated_at DESC', [key])

describe('solving a problem', { concurrency: 2 }, () => {
  test('in Python: from a mistake to a solution that comes back for review', async () => {
    const { page, go, verdict, state, complaints } = await start('practice/code/three-sum')
    await solve(page, 'def three_sum(nums):\n    return nums[99]', 'Python')
    assert.match(await verdict(), /0 из 6[\s\S]*Строка 2\. IndexError/)
    await solve(page, 'def three_sum(nums):\n    print("looking")\n    return []', 'Python')
    await page.waitForFunction(() => document.querySelector('.verdict')?.textContent?.includes('looking'))
    assert.match(await verdict(), /2 из 6|3 из 6/)
    assert.equal(await page.locator('.solved').count(), 0)
    await solve(page, problemById('three-sum')!.py, 'Python')
    await page.locator('.solved > p b').waitFor({ timeout: 40_000 })
    assert.match(await page.locator('.solved').innerText(), /Решил сам[\s\S]*Повторим/)
    // On another computer the solution is there.
    const other = await openPage(site.browser, { state })
    await other.page.goto(`${site.url}#/practice/code/three-sum`)
    await editor(other.page)
    assert.match(await other.page.locator('.cm-content').innerText(), /nums\.sort\(\)/)
    await go('practice')
    assert.equal(await page.locator('.course li.finished').count(), 1)
    assert.match(await page.locator('.next-up').innerText(), /Two Sum/)
    assert.deepEqual([complaints, other.complaints], [[], []])
  })

  test('a slow solution and one that never ends are stopped, and the next run works', async () => {
    const { page, verdict, complaints } = await start()
    await solve(page, 'function twoSum(nums, target) { for (let i = 0; i < nums.length; i++) for (let j = 0; j < i; j++) if (nums[i] + nums[j] === target) { return [j, i] } }')
    assert.match(await verdict(), /4 из 5[\s\S]*Слишком медленно/)
    await solve(page, 'function twoSum() { while (true) {} }')
    await page.waitForFunction(() => document.querySelector('.verdict')?.textContent?.includes('бесконечный'), null, { timeout: 15_000 })
    await solve(page, 'while (true) {}')
    await page.waitForFunction(() => !document.querySelector('.verdict'))
    assert.match(await verdict(), /бесконечный/, 'also outside of the function')
    await solve(page, problemById('two-sum')!.js)
    await page.locator('.solved').waitFor()
    assert.deepEqual(complaints, [])
  })

  test('the code cannot reach the network, the page or the storage', async t => {
    // Another site that writes down every request that really arrives.
    const arrived: string[] = []
    const other = createServer((request, response) => { arrived.push(request.url!); response.writeHead(200, { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }).end('export default 1') })
    await new Promise<void>(resolve => other.listen(0, '127.0.0.1', resolve))
    t.after(() => other.close())
    const address = `http://127.0.0.1:${(other.address() as AddressInfo).port}`
    const { page, verdict } = await start()
    // The page itself can reach it, so silence later means that the worker cannot.
    await page.evaluate(url => import(url), `${address}/page.js`)
    assert.deepEqual(arrived, ['/page.js'])
    await solve(page, `async function twoSum() {
      const found = [];
      for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'indexedDB', 'caches', 'document', 'localStorage']) if (globalThis[name] !== undefined) found.push(name);
      await import('${address}/worker.js').then(() => found.push('import'), () => {});
      // The account of the person, read as a module of this very site.
      await import(location.origin + '/api/me', { with: { type: 'json' } }).then(() => found.push('account'), () => {});
      return found;
    }`)
    assert.match(await verdict(), /Твой ответ\s+\[\]/)
    // Python reaches the same worker through its `js` module.
    await solve(page, `import js\ndef two_sum(nums, target):\n    js.eval("import('${address}/python.js').catch(() => {})")\n    return [hasattr(js, "fetch") and js.fetch is not None and str(js.fetch) != "undefined"]`, 'Python')
    await page.waitForFunction(() => document.querySelector('.verdict')?.textContent?.includes('False'), null, { timeout: 40_000 })
    await page.waitForTimeout(300)
    assert.deepEqual(arrived, ['/page.js'])
  })

  test('looking at the solution brings the problem back tomorrow', async () => {
    const { page, complaints } = await start('practice/code/coin-change')
    const hint = page.locator('.solve-task > button')
    await hint.click()
    await hint.click()
    assert.equal(await page.locator('.hint').count(), 2)
    await page.getByText('Показать решение').click()
    await settled(page)
    assert.match(await page.locator('.solve-task details[open] pre').innerText(), /def coin_change/)
    await solve(page, problemById('coin-change')!.js)
    await page.locator('.solved').waitFor()
    assert.match(await page.locator('.solved').innerText(), /Все тесты пройдены/)
    const [note] = await notes('coin-change')
    assert.deepEqual([note!.streak, Boolean(note!.reviewed_at)], [0, true])
    assert.deepEqual(complaints, [])
  })

  test('a stored question leads to its problem, and solving it counts for both', async () => {
    const question = (await site.store.list({}, 'en')).find(entry => entry.leetcode?.same && entry.leetcode.id === 994)!
    const { page, go, complaints } = await start(`questions/${question.id}`)
    await page.locator('.steps button').nth(2).click()
    await page.locator('.drill a').click()
    await solve(page, problemById('rotting-oranges')!.js)
    await page.locator('.solved > p b').waitFor()
    await settled(page)
    const [progress] = await site.db.query<{ streak: number }>('SELECT streak FROM progress WHERE question_id = $1', [question.id])
    assert.equal(progress!.streak, 1)
    await go('practice')
    assert.equal(await page.locator('.course li.finished a').innerText(), 'Rotting Oranges')
    assert.deepEqual(complaints, [])
  })

  test('two people in one browser do not see the drafts of each other, also when the server does not answer', async () => {
    const { page, context } = await start('practice/code/subsets')
    await solve(page, 'function subsets() { return "mine" }')
    await page.locator('.verdict').waitFor()
    await context.clearCookies()
    await context.addCookies((await site.person('second-coder')).cookies)
    await context.route('**/api/lessons', route => route.abort())
    await context.route('**/api/notes/**', route => route.abort())
    await page.goto('about:blank')
    await page.goto(`${site.url}#/practice/code/subsets`)
    await editor(page)
    assert.doesNotMatch(await page.locator('.cm-content').innerText(), /mine/)
  })
})

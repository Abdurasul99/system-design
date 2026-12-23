// Preparing for behavioral interviews: from an idea in the CV to a story that was told aloud and comes back for review.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { base64, CV } from '../jobs.ts'
import { ai, openPage, settled, startSite, type Site } from './site.ts'

let site: Site
before(async () => { site = await startSite() })
after(() => site.stop())

let people = 0
async function start(hash = 'practice/stories', given?: Awaited<ReturnType<Site['person']>>) {
  const state = given ?? await site.person(`teller-${++people}`)
  const opened = await openPage(site.browser, { state }), { page } = opened
  const go = async (to: string) => { await page.goto('about:blank'); await page.goto(`${site.url}#/${to}`); await page.locator('main h1').first().waitFor(); await settled(page) }
  await go(hash)
  const saved = () => page.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/api/notes/'))
  return { ...opened, state, go, saved, field: (name: string) => page.locator('.field', { hasText: name }).locator('textarea, input') }
}

describe('stories', { concurrency: 2 }, () => {
  test('a story is written, checked, told aloud and planned for review', async () => {
    const { page, go, field, saved, state, complaints } = await start()
    assert.match(await page.locator('.course-progress').innerText(), /0 \/ 12/)
    await page.locator('.next-up .primary').click()
    await field('Название для себя').fill('Медленный отчёт')
    await field('Ситуация').fill('Отчёт открывался целую минуту.')
    await field('Что ты сделал').fill('Мы нашли причину и мы добавили индекс.')
    assert.match(await page.locator('.checks').innerText(), /Ещё нет: твоя задача, итог, что понял\.[\s\S]*Слишком много «мы»/)
    await field('Твоя задача').fill('Мне дали неделю.')
    await field('Что ты сделал').fill(Array(18).fill('Я замерил запрос, нашёл пропущенный индекс и сам добавил его.').join(' '))
    await field('Итог').fill('Стало быстрее.')
    assert.match(await page.locator('.checks').innerText(), /В итоге нет числа/)
    await field('Итог').fill('Теперь 2 секунды.')
    const kept = saved()
    await field('Что понял').fill('Сначала измеряю.')
    await kept
    assert.equal(await page.locator('.checks li:not(.ok)').count(), 0)

    // The AI asks, and tells that its answer is about an older text once the story changes.
    await page.getByRole('button', { name: 'Спросить ИИ-интервьюера' }).click()
    await page.locator('.story-review', { hasText: 'How long did the page take before?' }).waitFor()
    await field('Итог').fill('Теперь 2 секунды, было 60.')
    await page.locator('.story-review', { hasText: 'Это о прошлой версии' }).waitFor()

    // Aloud, with the voice recorded in the browser only.
    const sent: string[] = []
    page.on('request', request => { if (request.method() !== 'GET') sent.push(new URL(request.url()).pathname) })
    await page.context().grantPermissions(['microphone'])
    await page.getByRole('link', { name: 'Рассказать вслух' }).click()
    await page.getByLabel(/Записать голос/).check()
    await page.getByRole('button', { name: 'Начать отвечать' }).click()
    await page.locator('.rehearse .clock', { hasText: '0:01' }).waitFor()
    await page.getByRole('button', { name: 'Я закончил' }).click()
    await page.waitForFunction(() => { const sound = document.querySelector('audio'); return sound && sound.readyState > 0 })
    assert.match(await page.locator('.rehearse').innerText(), /Коротко[\s\S]*А теперь тебя спросят/)
    await page.getByRole('button', { name: 'Рассказал уверенно' }).click()
    await page.getByText('Напомню позже').waitFor()
    assert.deepEqual(sent.filter(path => !path.includes('/api/notes/story/')), [])
    const [note] = await site.db.query<{ streak: number; body: { result: string } }>("SELECT streak, body FROM notes WHERE kind = 'story' ORDER BY updated_at DESC LIMIT 1")
    assert.deepEqual([note!.streak, note!.body.result], [1, 'Теперь 2 секунды, было 60.'])

    // The theme is covered, and the day page tells when the story is due.
    await go('practice/stories')
    assert.match(await page.locator('.course-progress').innerText(), /1 \/ 12/)
    assert.match(await page.locator('.story-cards li').innerText(), /Медленный отчёт[\s\S]*готова/)
    await site.db.query("UPDATE notes SET due_at = now() - interval '1 hour' WHERE kind = 'story'")
    await go('practice/stories')
    assert.match(await page.locator('.next-up').innerText(), /Пора рассказать ещё раз: Медленный отчёт/)
    const other = await openPage(site.browser, { state })
    await other.page.goto(`${site.url}#/practice/stories`)
    await other.page.getByRole('link', { name: 'Медленный отчёт' }).first().waitFor()
    assert.deepEqual([complaints, other.complaints], [[], []])
  })

  test('ideas from the CV: only real places, and a chosen one becomes a story', async () => {
    const { page, go, field, complaints } = await start()
    await page.getByRole('button', { name: 'Найти истории в моём резюме' }).click()
    await page.locator('.ideas .notice', { hasText: 'Сначала загрузи резюме' }).waitFor()
    await page.evaluate(async data => { await fetch('/api/jobs/cv', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'cv.txt', data }) }) }, base64(CV))
    await page.getByRole('button', { name: 'Найти истории в моём резюме' }).click()
    await page.locator('.ideas blockquote').waitFor()
    assert.deepEqual(await page.locator('.ideas blockquote').allInnerTexts(), ['Built REST APIs with Node.js, TypeScript and PostgreSQL'])
    await go('practice/stories')
    await page.getByRole('button', { name: 'Записать эту историю' }).click()
    assert.equal(await field('Название для себя').inputValue(), 'Faster REST API')
    assert.match(await page.locator('.recall').innerText(), /What was slow before/)
    assert.equal(await page.locator('.picks [aria-pressed=true]').count(), 2)
    await go('practice/stories')
    assert.equal(await page.locator('.ideas blockquote').count(), 0, 'an idea that was used is gone')
    // The refusal before the upload is the only complaint of the browser.
    assert.ok(complaints.every(line => line.includes('409')), complaints.join('\n'))
  })

  test('a prepared answer is kept, a story can be deleted, a behavioral question leads to the stories', async () => {
    const { page, go, saved, complaints } = await start()
    await page.locator('summary', { hasText: 'Рассказ о себе' }).click()
    const kept = saved()
    await page.getByLabel('Мои тезисы').first().fill('Пишу сервисы на Node.js.')
    await kept
    await go('practice/stories/rehearse?answer=about-me')
    assert.equal(await page.locator('h1').innerText(), 'Расскажи о себе.')
    const { id } = (await site.store.list({}, 'en')).find(question => question.title === 'Conflict with a product manager')!
    await go(`questions/${id}`)
    await page.locator('.steps button').nth(2).click()
    await page.getByText('пока нет', { exact: false }).waitFor()
    const written = await page.evaluate(async () => (await fetch('/api/notes/story/s-0000000d', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Спор о сроках', themes: ['conflict'], action: 'Я показал замеры.' }) })).status)
    assert.equal(written, 200)
    await go(`questions/${id}`)
    await page.locator('.steps button').nth(2).click()
    await page.locator('.drill a', { hasText: 'Спор о сроках' }).click()
    await page.locator('.story .links .link').click()
    await page.getByRole('button', { name: 'Да, удалить историю' }).click()
    await page.locator('.next-up').waitFor()
    assert.equal(await page.locator('.story-cards').count(), 0)
    assert.deepEqual(await site.db.query("SELECT key FROM notes WHERE key = 's-0000000d'"), [])
    assert.deepEqual(complaints, [])
  })

  test('without a microphone and with a failed AI the work goes on', async () => {
    const { page, go, field } = await start('practice/stories/s-0000000e?theme=mistake')
    await field('Что ты сделал').fill('Я признал ошибку.')
    ai.fail = true
    await page.getByRole('button', { name: 'Спросить ИИ-интервьюера' }).click()
    await page.locator('.story .notice').waitFor()
    assert.equal(await field('Что ты сделал').inputValue(), 'Я признал ошибку.')
    await go('practice/stories/rehearse')
    await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no microphone')) })
    await page.getByLabel(/Записать голос/).check()
    await page.getByRole('button', { name: 'Начать отвечать' }).click()
    await page.getByText('Микрофон недоступен').waitFor()
    await page.getByRole('button', { name: 'Я закончил' }).click()
    await page.getByRole('button', { name: 'Следующий вопрос' }).click()
    await page.getByRole('button', { name: 'Начать отвечать' }).waitFor()
  })
})

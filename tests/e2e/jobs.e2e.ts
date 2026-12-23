import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { JobStore } from '../../src/server/jobs/store.ts'
import { CV, fakeBoards, THREE_BOARDS } from '../jobs.ts'
import { openPage, settled, startSite, type Site } from './site.ts'
import { EXTENSION } from '../../src/shared/jobs.ts'

let site: Site
before(async () => {
  site = await startSite()
  await new JobStore(site.db, fakeBoards(), THREE_BOARDS).refresh()
  await site.db.query(`INSERT INTO vacancies (source, board, external_id, company, title, location, url, form_url, role, years, skills, countries, limits, remote, body)
    VALUES ('greenhouse','x','1','Google','Backend Engineer','Seoul, South Korea','https://a.test/','https://a.test/','backend',2,'{Node.js,PostgreSQL,Docker}','{KR}','{}',false,'')`)
})
after(() => site.stop())
const file = (name = 'Aziz_CV.txt', content = CV) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(content) })
const open = async (login: string, withCv = true) => {
  const opened = await openPage(site.browser, { state: await site.person(login) })
  await opened.page.goto(`${site.url}#/jobs`)
  if (withCv) { await opened.page.setInputFiles('input[type=file]', file()); await opened.page.locator('.rows.jobs li').first().waitFor(); await settled(opened.page) }
  return opened
}

test('one step: after the upload the suitable vacancies are on the screen', async () => {
  const { page, context, complaints } = await open('upload', false)
  await page.locator('.drop').waitFor()
  await page.setInputFiles('input[type=file]', file())
  await page.locator('.rows.jobs li').first().waitFor()
  assert.match(await page.locator('h1').innerText(), /^3 вакансии подходят/)
  assert.deepEqual((await page.locator('.job-place b').allInnerTexts()).sort(), ['GitLab', 'Legora', 'Octopus Energy'])
  for (const score of await page.locator('.job-score').allInnerTexts()) assert.ok(parseInt(score) >= 70, score)
  // What the CV does not say is asked for, everything else is already there.
  assert.deepEqual(await page.locator('.ready-steps li').evaluateAll(steps => steps.map(step => step.className)), ['done', 'now', '', ''])
  // Automatic applying can be found before everything is ready: its name, what is left to do and the switch.
  const auto = page.getByRole('region', { name: 'Автоматическая подача' })
  assert.match(await auto.innerText(), /Осталось 2 шага, потом здесь появится кнопка запуска/)
  assert.ok((await auto.boundingBox())!.y < 500)
  assert.equal(await auto.getByLabel(/Отправлять без меня/).isChecked(), false)
  assert.match(await page.locator('.ready-ask').innerText(), /В каких странах ты можешь работать без визы/)
  await page.locator('.job-tabs a', { hasText: 'Моя анкета' }).click()
  await settled(page)
  assert.equal(await page.getByLabel('Имя латиницей').inputValue(), 'Aziz')
  assert.equal(await page.getByLabel('Последняя компания').inputValue(), 'Example Mobility')
  // The question can be answered without leaving the list.
  await page.locator('.job-tabs a', { hasText: 'Вакансии' }).click()
  assert.ok(await page.locator('.ready-ask .primary').isDisabled())
  await page.getByLabel('Выбрать страну').selectOption('KR')
  await page.locator('.ready-ask .primary').click()
  await page.locator('.install').waitFor()
  assert.deepEqual(await page.locator('.ready-steps li').evaluateAll(steps => steps.map(step => step.className)), ['done', 'done', 'now', ''])
  // The switch can be turned on before the extension is there, and it stays on.
  assert.match(await auto.innerText(), /Остался 1 шаг[\s\S]+Скачать расширение[\s\S]+выбрать в ней папку job-applications/)
  await Promise.all([page.waitForResponse(response => response.url().endsWith('/api/jobs/applicant')), auto.getByLabel(/Отправлять без меня/).check()])
  await page.reload()
  await page.locator('.install').waitFor()
  assert.equal(await auto.getByLabel(/Отправлять без меня/).isChecked(), true)
  // As soon as the extension answers, the button stands in the same place.
  await page.evaluate(version => { document.documentElement.dataset.helper = version; location.hash = '#/jobs/applications' }, EXTENSION)
  await page.locator('.add-by-hand').waitFor()
  await auto.getByRole('button', { name: 'Запустить автоподачу' }).waitFor()
  assert.deepEqual(complaints, [])
  await context.close()
})

test('a file that is no CV gets a reason and the page stays usable', async () => {
  const { page, context } = await open('wrong-file', false)
  await page.setInputFiles('input[type=file]', file('photo.png', 'PNG'))
  assert.match(await page.locator('.notice').innerText(), /PDF, DOCX или TXT/)
  await page.setInputFiles('input[type=file]', { ...file(), buffer: Buffer.alloc(3_100_000, 'x') })
  await page.locator('.notice', { hasText: 'больше 3 МБ' }).waitFor()
  await page.setInputFiles('input[type=file]', file())
  await page.locator('.rows.jobs li').first().waitFor()
  assert.equal(await page.locator('.notice', { hasText: '3 МБ' }).count(), 0)
  await context.close()
})

test('the filter: FAANG is off until the person turns it on, the threshold works at once', async () => {
  const { page, context } = await open('filter')
  assert.match(await page.locator('.job-counts').innerText(), /Скрыто у FAANG: 1/)
  await page.locator('.job-filter summary').click()
  await page.getByLabel(/Не отправлять резюме в FAANG/).uncheck()
  await page.locator('.job-place b', { hasText: 'Google' }).waitFor()
  await page.getByLabel(/Не отправлять резюме в FAANG/).check()
  await page.locator('.job-place b', { hasText: 'Google' }).waitFor({ state: 'detached' })
  await page.getByLabel('Европа').uncheck()
  await page.locator('.job-place b', { hasText: 'Octopus' }).waitFor({ state: 'detached' })
  await page.getByLabel(/Скрыть компании/).fill('gitlab')
  await page.getByLabel(/Скрыть компании/).blur()
  await page.locator('.job-place b', { hasText: 'GitLab' }).waitFor({ state: 'detached' })
  await page.reload()
  await page.locator('.rows.jobs li').first().waitFor()
  assert.deepEqual(await page.locator('.job-place b').allInnerTexts(), ['Legora'])
  await context.close()
})

test('quick changes on a slow connection: none of them is lost', async () => {
  const { page, context } = await open('quick')
  await context.route('**/api/jobs/appli**', async route => { await new Promise(resolve => setTimeout(resolve, 500)); await route.continue() })
  await page.locator('.job-filter summary').click()
  const faang = page.getByLabel(/Не отправлять резюме в FAANG/)
  await faang.uncheck()
  await faang.check()
  await page.getByLabel('Европа').uncheck()
  await page.getByLabel('Совпадение не ниже').selectOption('80')
  await page.waitForResponse(response => response.url().endsWith('/jobs/applicant') && response.request().postDataJSON().wishes.minFit === 80)
  await settled(page)
  await page.reload()
  await page.locator('.job-filter summary').click()
  assert.deepEqual([await faang.isChecked(), await page.getByLabel('Европа').isChecked(), await page.getByLabel('Совпадение не ниже').inputValue()], [true, false, '80'])

  // A note is saved when the field is left, and here it is left by choosing a status.
  await page.locator('.rows.jobs li').first().getByRole('button', { name: 'Уже отправил' }).click()
  await page.locator('.job-tabs a', { hasText: 'Мои заявки' }).click()
  const row = page.locator('.rows.jobs li').first()
  await row.getByPlaceholder('Заметка').fill('Позвонить')
  await row.getByRole('combobox').focus()
  await row.getByRole('combobox').selectOption('reply')
  await page.waitForTimeout(1500)
  await page.reload()
  await row.waitFor()
  assert.deepEqual([await row.getByRole('combobox').inputValue(), await row.getByPlaceholder('Заметка').inputValue()], ['reply', 'Позвонить'])
  await context.close()
})

test('the rules of the matching are on the page, with the reason for every percentage', async () => {
  const { page, context, complaints } = await open('criteria')
  assert.match(await page.locator('.criteria summary').innerText(), /должность 30, опыт 30, технологии 40, всего 100/)
  await page.locator('.criteria summary').click()
  assert.match(await page.locator('.criteria').innerText(), /Не хватает полгода: 27, года: 21, двух лет: 12, трёх: 5[\s\S]+Не выше 65%: нет ни одного из нужных языков/)
  for (const row of await page.locator('.rows.jobs li').all()) {
    await row.locator('.fit-why summary').click()
    const points = (await row.locator('.fit-why dd b').allInnerTexts()).map(Number)
    assert.equal(`${points.reduce((sum, value) => sum + value, 0)}%`, await row.locator('.job-score').innerText())
  }
  assert.deepEqual(complaints, [])
  await context.close()
})

test('a wrong click is taken back at once or later in the list of applications', async () => {
  const { page, context, complaints } = await open('undo')
  const row = page.locator('.rows.jobs li', { hasText: 'GitLab' }), all = await page.locator('.rows.jobs li').count()
  for (const mark of ['Не подходит', 'Уже отправил']) {
    await row.getByRole('button', { name: mark }).click()
    await row.waitFor({ state: 'detached' })
    assert.match(await page.locator('.undo').innerText(), /GitLab/)
    await page.getByRole('button', { name: 'Вернуть' }).click()
    await row.waitFor()
    assert.deepEqual([await page.locator('.undo').count(), await page.locator('.rows.jobs li').count(), await page.locator('.day-goal b').innerText()], [0, all, '0'])
  }
  await row.getByRole('button', { name: 'Не подходит' }).click()
  await page.getByRole('button', { name: 'Закрыть' }).click()
  await page.locator('.job-tabs a', { hasText: 'Мои заявки' }).click()
  await page.locator('.chips button', { hasText: 'Не подходит' }).click()
  await row.locator('summary').click()
  await row.getByRole('button', { name: /вернуть в вакансии/ }).click()
  await row.waitFor({ state: 'detached' })
  await page.locator('.job-tabs a', { hasText: 'Вакансии' }).click()
  await row.waitFor()
  assert.deepEqual(complaints, [])
  await context.close()
})

test('the filter leaves out one country of a region', async () => {
  const { page, context } = await open('except')
  await page.locator('.job-filter summary').click()
  await page.getByLabel('Исключить страну').selectOption('GB')
  await page.locator('.job-place b', { hasText: 'Octopus' }).waitFor({ state: 'detached' })
  assert.match(await page.locator('.job-filter summary').innerText(), /кроме: United Kingdom/)
  await page.getByRole('button', { name: 'Убрать: United Kingdom' }).click()
  await page.locator('.job-place b', { hasText: 'Octopus' }).waitFor()
  await context.close()
})

test('tracking: a sent application, its status and note stay after a reload', async () => {
  const { page, context, complaints } = await open('tracking')
  const row = page.locator('.rows.jobs li', { hasText: 'GitLab' })
  await row.getByRole('button', { name: 'Уже отправил' }).click()
  await page.locator('.rows.jobs li', { hasText: 'GitLab' }).waitFor({ state: 'detached' })
  assert.equal(await page.locator('.day-goal b').innerText(), '1')
  await page.locator('.rows.jobs li', { hasText: 'Legora' }).getByRole('button', { name: 'Не подходит' }).click()
  await page.locator('.rows.jobs li', { hasText: 'Legora' }).waitFor({ state: 'detached' })
  await page.locator('.job-tabs a', { hasText: 'Мои заявки' }).click()
  await row.getByRole('combobox').selectOption('interview')
  await row.getByPlaceholder('Заметка').fill('Пятница, 15:00')
  await row.getByPlaceholder('Заметка').blur()
  await settled(page)
  await page.reload()
  await row.waitFor()
  assert.deepEqual([await row.getByRole('combobox').inputValue(), await row.getByPlaceholder('Заметка').inputValue()], ['interview', 'Пятница, 15:00'])
  assert.equal(await row.getByRole('link', { name: 'Подготовиться к интервью' }).getAttribute('href'), '#/companies/GitLab')
  assert.deepEqual(await page.locator('.chips button').allInnerTexts(), ['Все 1', 'Интервью 1', 'Не подходит 1'])
  // An application that was sent on another site.
  await page.locator('.add-by-hand').click()
  await page.getByLabel('Компания').fill('Wanted Lab')
  await page.getByLabel('Должность').fill('Backend Developer')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await page.locator('.rows.jobs li', { hasText: 'Wanted Lab' }).waitFor()
  assert.equal(await page.locator('.day-goal b').innerText(), '2')
  assert.deepEqual(complaints, [])
  await context.close()
})

test('the switch above does not throw away what is being typed in the details', async () => {
  const { page, context } = await open('typing')
  await page.locator('.job-tabs a', { hasText: 'Моя анкета' }).click()
  await page.getByLabel('Последняя компания').fill('Not saved yet')
  await page.locator('.cv-file').getByRole('button', { name: 'Удалить' }).click()
  await Promise.all([page.waitForResponse(response => response.url().endsWith('/api/jobs/applicant')), page.getByLabel(/Отправлять без меня/).check()])
  await settled(page)
  assert.equal(await page.getByLabel('Последняя компания').inputValue(), 'Not saved yet')
  assert.ok(await page.getByRole('button', { name: /Да, удалить/ }).isVisible())
  await context.close()
})

test('the CV can be replaced and deleted, the applications stay', async () => {
  const { page, context } = await open('delete')
  await page.locator('.rows.jobs li').first().getByRole('button', { name: 'Уже отправил' }).click()
  await page.locator('.job-tabs a', { hasText: 'Моя анкета' }).click()
  await page.setInputFiles('input[type=file]', file('Second.txt'))
  await page.locator('.cv-file strong', { hasText: 'Second.txt' }).waitFor()
  await page.locator('.cv-file').getByRole('button', { name: 'Удалить' }).click()
  await page.getByRole('button', { name: /Да, удалить/ }).click()
  await page.locator('.drop-text strong', { hasText: 'Выбери файл' }).waitFor()
  assert.equal(await page.locator('.rows.jobs li').count(), 1)
  await context.close()
})

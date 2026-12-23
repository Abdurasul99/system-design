// Functional tests: a person signs in, changes the password and manages accounts, in a real browser.
import assert from 'node:assert/strict'
import { after, afterEach, before, describe, test } from 'node:test'
import { LOGIN, openPage, signIn, startSite, type Site } from './site.ts'

let site: Site
before(async () => { site = await startSite() })
after(() => site.stop())
afterEach(() => Promise.all(site.browser.contexts().map(context => context.close())))

describe('language', () => {
  test('a new visitor sees English, also when an older version of the site has stored Russian on its own', async () => {
    // Arrange
    const { page, context } = await openPage(site.browser, { lang: null })
    await context.addInitScript(() => localStorage.setItem('systemlab', JSON.stringify({ language: 0, completed: [1] })))
    // Act
    await signIn(page, site.url)
    // Assert
    assert.equal(await page.locator('html').getAttribute('lang'), 'en')
    assert.deepEqual(await page.locator('.main-nav a').allInnerTexts(), ['Today', 'Companies', 'Questions', 'Practice', 'Learn', 'Jobs'])
    assert.doesNotMatch(await page.locator('body').innerText(), /[а-яё]/i)
  })

  test('a chosen language is remembered', async () => {
    // Arrange
    const { page } = await openPage(site.browser, { lang: null })
    await page.goto(site.url)
    // Act
    await page.getByRole('button', { name: '한', exact: true }).click()
    await page.reload()
    // Assert
    await page.locator('.login').waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'ko')
  })
})

describe('signing in', () => {
  test('a wrong password is explained and nothing is shown', async () => {
    // Arrange
    const { page } = await openPage(site.browser)
    await page.goto(site.url)
    // Act
    await page.locator('[name=login]').fill(LOGIN)
    await page.locator('[name=password]').fill('wrong-password')
    await page.keyboard.press('Enter')
    // Assert
    assert.match(await page.locator('.login .notice').innerText(), /Неверный логин или пароль/)
    assert.equal(await page.locator('.main-nav').count(), 0)
  })

  test('the opened address is kept after signing in, and a reload does not sign out', async () => {
    // Arrange
    const { page, complaints } = await openPage(site.browser)
    // Act
    await signIn(page, `${site.url}#/questions?company=Uber`)
    await page.reload()
    // Assert
    await page.locator('h1', { hasText: 'Uber' }).waitFor()
    assert.deepEqual(complaints, [])
  })

  test('the password can be shown', async () => {
    // Arrange
    const { page } = await openPage(site.browser)
    await page.goto(site.url)
    // Act
    await page.locator('.login .check input').check()
    // Assert
    assert.equal(await page.locator('[name=password]').getAttribute('type'), 'text')
  })

  test('signing out closes the site, also in another tab', async () => {
    // Arrange
    const { page, context } = await openPage(site.browser)
    await signIn(page, site.url)
    const other = await context.newPage()
    await other.goto(`${site.url}#/questions`)
    await other.locator('.rows').first().waitFor()
    // Act
    await page.goto(`${site.url}#/account`)
    await page.locator('.title-row .secondary').click()
    await page.locator('.login').waitFor()
    await other.locator('.companies button', { hasText: 'Stripe' }).click()
    // Assert
    await other.locator('.login').waitFor()
  })

  const SIZES = [[2560, 1300], [1920, 945], [1440, 780], [1366, 650], [1280, 600], [920, 500], [768, 1024], [430, 932], [390, 844], [390, 664], [360, 640], [320, 568], [280, 653], [844, 390], [667, 375], [600, 400]] as const
  for (const message of [false, true]) {
    test(`the page fits on every screen without scrolling${message ? ', also with an error' : ''}`, async () => {
      // Arrange
      const { page } = await openPage(site.browser)
      await page.goto(site.url)
      if (message) {
        await page.locator('[name=login]').fill('nobody')
        await page.locator('[name=password]').fill('wrong-password')
        await page.keyboard.press('Enter')
        await page.locator('.login .notice').waitFor()
      }
      const problems: string[] = []
      // Act
      for (const lang of ['RU', 'EN', '한']) {
        await page.getByRole('button', { name: lang, exact: true }).click()
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height })
          const extra = await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - document.documentElement.clientWidth])
          if (extra.some(value => value > 0)) problems.push(`${lang} ${width}x${height}: ${extra}`)
        }
      }
      // Assert
      assert.deepEqual(problems, [])
    })
  }
})

describe('account page', () => {
  test('the owner creates a person, who signs in and sees no management', async () => {
    // Arrange
    const owner = await openPage(site.browser)
    await signIn(owner.page, `${site.url}#/account`)
    // Act
    await owner.page.locator('section [name=login]').fill('friend')
    await owner.page.getByRole('button', { name: 'Создать аккаунт' }).click()
    const password = await owner.page.locator('.success code').nth(1).innerText()
    const friend = await openPage(site.browser)
    await signIn(friend.page, `${site.url}#/account`, 'friend', password)
    // Assert
    assert.equal(await friend.page.locator('h1').innerText(), 'friend')
    assert.equal(await friend.page.locator('.people').count(), 0)
    assert.deepEqual([...owner.complaints, ...friend.complaints], [])
  })

  test('a taken login is explained', async () => {
    // Arrange
    const { page } = await openPage(site.browser)
    await signIn(page, `${site.url}#/account`)
    // Act
    await page.locator('section [name=login]').fill(LOGIN)
    await page.getByRole('button', { name: 'Создать аккаунт' }).click()
    // Assert
    assert.match(await page.locator('.notice').innerText(), /Такой логин уже есть/)
  })

  test('a disabled person is thrown out and can be enabled again', async () => {
    // Arrange
    const made = (await site.accounts.create('guest'))!
    const guest = await openPage(site.browser)
    await signIn(guest.page, site.url, 'guest', made.password)
    const { page } = await openPage(site.browser)
    await signIn(page, `${site.url}#/account`)
    const row = page.locator('.people li', { hasText: 'guest' })
    // Act
    await row.getByRole('button', { name: 'Отключить' }).click()
    await row.getByRole('button', { name: 'Включить' }).waitFor()
    await guest.page.reload()
    // Assert
    await guest.page.locator('.login').waitFor()
  })

  test('the password is changed only with the current one', async () => {
    // Arrange
    const made = (await site.accounts.create('changer'))!
    const { page } = await openPage(site.browser)
    await signIn(page, `${site.url}#/account`, 'changer', made.password)
    const change = async (current: string) => {
      await page.locator('[name=current]').fill(current)
      await page.locator('[name=next]').fill('brand-new-password')
      await page.getByRole('button', { name: 'Сменить пароль' }).click()
    }
    // Act
    await change('not-the-password')
    const refusal = await page.locator('[role=status].notice').innerText()
    await change(made.password)
    await page.locator('[role=status].success').waitFor()
    // Assert
    assert.match(refusal, /Текущий пароль неверный/)
    const again = await openPage(site.browser)
    await signIn(again.page, site.url, 'changer', 'brand-new-password')
  })
})


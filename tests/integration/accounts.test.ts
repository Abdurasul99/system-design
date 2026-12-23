import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Accounts, OWNER_ID } from '../../src/server/auth.ts'
import type { Account, MockSession, Question } from '../../src/shared/types.ts'
import { guideReplies, setup, text } from '../helpers.ts'

/** Signs in and returns a caller that sends the session cookie. */
async function signIn(site: Awaited<ReturnType<typeof setup>>, login: string, password: string) {
  const response = await site.call('POST', '/api/login', { login, password })
  const cookie = response.headers.get('set-cookie')?.split(';')[0] ?? ''
  return { response, cookie, call: (method: string, path: string, body?: unknown) => site.call(method, path, body, { cookie }) }
}

test('login: every address needs it, sessions end on logout, password change and disabling', async t => {
  const site = await setup(t, [], { login: true })
  const accounts = new Accounts(site.db)
  for (const path of ['/api/me', '/api/questions', '/api/users', '/api/searches/1/events', '/api/nope']) assert.equal((await site.call('GET', path)).status, 401, path)
  assert.equal((await signIn(site, 'owner', '')).response.status, 401, 'no password set yet')
  await accounts.setPassword(OWNER_ID, 'first-password')
  const owner = await signIn(site, ' OWNER ', 'first-password')
  assert.match(owner.response.headers.get('set-cookie')!, /HttpOnly.*SameSite=Lax/)
  assert.equal(((await (await owner.call('GET', '/api/me')).json()) as Account).login, 'owner')
  assert.ok(!JSON.stringify(await site.db.query('SELECT * FROM users')).includes('first-password'))
  assert.ok(!JSON.stringify(await site.db.query('SELECT * FROM sessions')).includes(owner.cookie.split('=')[1]!))
  const other = await signIn(site, 'owner', 'first-password')
  assert.equal((await owner.call('POST', '/api/password', { current: 'wrong', next: 'second-password' })).status, 403)
  assert.equal((await owner.call('POST', '/api/password', { current: 'first-password', next: 'second-password' })).status, 200)
  assert.deepEqual([(await owner.call('GET', '/api/me')).status, (await other.call('GET', '/api/me')).status], [200, 401])
  await owner.call('POST', '/api/logout', {})
  assert.equal((await owner.call('GET', '/api/me')).status, 401)
  const again = await signIn(site, 'owner', 'second-password')
  const { account, password } = await (await again.call('POST', '/api/users', { login: 'Friend' })).json() as { account: Account; password: string }
  assert.equal((await again.call('POST', '/api/users', { login: 'friend' })).status, 409)
  const friend = await signIn(site, 'friend', password)
  assert.equal((await friend.call('GET', '/api/me')).status, 200)
  assert.equal((await again.call('PUT', `/api/users/${account.id}`, { active: false, dailyBudgetUsd: 1 })).status, 200)
  assert.equal((await friend.call('GET', '/api/me')).status, 401)
  assert.equal((await signIn(site, 'friend', password)).response.status, 401)
  assert.equal((await again.call('PUT', `/api/users/${OWNER_ID}`, { active: false, dailyBudgetUsd: 1 })).status, 404)
})

test('login: repeated guesses are blocked, even with the right password', async t => {
  const site = await setup(t, [], { login: true })
  await new Accounts(site.db).setPassword(OWNER_ID, 'first-password')
  const statuses = []
  for (let attempt = 0; attempt < 6; attempt++) statuses.push((await signIn(site, 'owner', `guess-${attempt}`)).response.status)
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429])
  assert.equal((await signIn(site, 'owner', 'first-password')).response.status, 429)
  await site.db.query("UPDATE login_attempts SET at = at - interval '16 minutes'")
  assert.equal((await signIn(site, 'owner', 'first-password')).response.status, 200)
})

test('login: one stranger who keeps guessing cannot lock the real person out, many addresses together are stopped', async t => {
  const site = await setup(t, [], { login: true })
  const accounts = new Accounts(site.db)
  await accounts.setPassword(OWNER_ID, 'first-password')
  for (let attempt = 0; attempt < 60; attempt++) await accounts.login('owner', 'guess', 'stranger')
  assert.ok('token' in await accounts.login('owner', 'first-password', 'home'))
  await site.db.query("INSERT INTO login_attempts (login, address) SELECT 'owner', 'robot-' || (n % 10) FROM generate_series(1, 50) n")
  assert.deepEqual(await accounts.login('owner', 'first-password', 'home'), { error: 'too_many_attempts' })
})

test('accounts do not see or change each other, and have their own AI limit', async t => {
  const site = await setup(t, [...guideReplies(), ...guideReplies()], { login: true })
  const accounts = new Accounts(site.db)
  await accounts.setPassword(OWNER_ID, 'first-password')
  const made = (await accounts.create('friend'))!
  const owner = await signIn(site, 'owner', 'first-password')
  const friend = await signIn(site, 'friend', made.password)
  const read = async <T>(person: typeof owner, path: string) => await (await person.call('GET', path)).json() as T
  await owner.call('POST', '/api/questions/1/review', { success: true, lang: 'ru' })
  await owner.call('PUT', '/api/target', { company: 'Uber', role: 'Backend', level: '', interviewDate: null })
  const mock = await (await owner.call('POST', '/api/mocks', { questionId: 1, lang: 'ru' })).json() as MockSession
  await site.db.query("INSERT INTO searches (company, role, level, months, user_id, status) VALUES ('A','B','',12,1,'done')")
  assert.equal((await read<{ question: Question }>(owner, '/api/questions/1?lang=ru')).question.status, 'learning')
  assert.equal((await read<{ question: Question }>(friend, '/api/questions/1?lang=ru')).question.status, 'new')
  assert.equal(await read(friend, '/api/target'), null)
  assert.deepEqual([await read(friend, '/api/mocks'), await read(friend, '/api/searches')], [[], []])
  for (const [method, path] of [['GET', `/api/mocks/${mock.id}`], ['POST', `/api/mocks/${mock.id}/finish`], ['GET', '/api/searches/1/events'], ['POST', '/api/searches/1/cancel']] as const) {
    assert.equal((await friend.call(method, path, method === 'GET' ? undefined : {})).status, 404, path)
  }
  for (const [method, path] of [['GET', '/api/users'], ['POST', '/api/users'], ['PUT', '/api/users/2'], ['POST', '/api/users/2/password']] as const) {
    assert.equal((await friend.call(method, path, method === 'GET' ? undefined : { login: 'intruder' })).status, 403, path)
  }
  await accounts.update(made.account.id, { active: true, dailyBudgetUsd: 0.01 })
  assert.equal((await friend.call('POST', '/api/questions/1/guide', { lang: 'ru' })).status, 200)
  assert.equal((await friend.call('POST', '/api/questions/2/guide', { lang: 'ru' })).status, 429)
  assert.equal((await owner.call('POST', '/api/questions/2/guide', { lang: 'ru' })).status, 200)
})

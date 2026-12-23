import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import { EXTENSION, isOlder, OLDEST_EXTENSION } from '../../src/shared/jobs.ts'

// The background script runs with an empty browser: only its rules about addresses are used here.
const nothing = { addListener() {} }
const context = vm.createContext({ URL, chrome: { runtime: { getManifest: () => ({ host_permissions: ['https://site.test/*'] }), onMessage: nothing, onInstalled: nothing }, tabs: { onRemoved: nothing } } })
vm.runInContext(`${readFileSync('extension/background.js', 'utf8')}\nglobalThis.isItsForm = isItsForm; globalThis.isConfirmation = isConfirmation`, context)
const { isItsForm, isConfirmation } = context as unknown as Record<'isItsForm' | 'isConfirmation', (own: object, address: string) => boolean>
const own = (formUrl: string, submitted = false) => ({ vacancy: { formUrl }, ...(submitted ? { submitted: {} } : {}) })

const GREENHOUSE = 'https://job-boards.greenhouse.io/embed/job_app?for=gitlab&token=11', LEVER = 'https://jobs.lever.co/octo/aa-1/apply', ASHBY = 'https://jobs.ashbyhq.com/Le%20gora/bb-2/application'
test('the CV goes only to the form that was opened', () => {
  for (const [form, address] of [
    [GREENHOUSE, GREENHOUSE], [GREENHOUSE, 'https://job-boards.greenhouse.io/gitlab/jobs/11?gh_src=x'], [GREENHOUSE, 'https://boards.greenhouse.io/gitlab/jobs/11'], [LEVER, `${LEVER}?source=x`], [ASHBY, 'https://jobs.ashbyhq.com/le%20gora/bb-2/application'],
  ] as const) assert.ok(isItsForm(own(form), address), address)
  for (const [form, address] of [
    [GREENHOUSE, 'https://job-boards.greenhouse.io/embed/job_app?for=other&token=11'], [GREENHOUSE, 'https://job-boards.greenhouse.io/other/jobs/99?for=gitlab&token=11'], [GREENHOUSE, 'https://job-boards.greenhouse.io/embed/job_app?for=other&token=99&for=gitlab&token=11'],
    [GREENHOUSE, 'https://job-boards.greenhouse.io/gitlab/other/11'], [GREENHOUSE, 'https://job-boards.greenhouse.io.evil.test/gitlab/jobs/11'], [GREENHOUSE, 'https://jobs.lever.co/gitlab/11'],
    [LEVER, 'https://jobs.lever.co/other/aa-1/apply'], [LEVER, 'https://jobs.lever.co/octo/aa-2/apply'], [LEVER, 'https://jobs.lever.co/octo%2Faa-1/x'], [LEVER, 'https://jobs.lever.co/%E0%A4%A/aa-1'], [ASHBY, 'https://jobs.ashbyhq.com/'],
  ] as const) assert.ok(!isItsForm(own(form), address), address)
})
test('the page asks for the version that it offers for download', () => {
  assert.equal(JSON.parse(readFileSync('extension/manifest.json', 'utf8')).version, EXTENSION)
  assert.ok(isOlder('1.9.0', '1.10.0') && !isOlder('1.10.0', '1.9.0') && !isOlder(EXTENSION, EXTENSION) && !isOlder(EXTENSION, OLDEST_EXTENSION))
})
test('a page after sending counts only when something was sent', () => {
  const thanks = 'https://job-boards.greenhouse.io/embed/job_app/confirmation'
  assert.ok(isConfirmation(own(GREENHOUSE, true), thanks))
  assert.ok(!isConfirmation(own(GREENHOUSE), thanks))
  assert.ok(!isConfirmation(own(GREENHOUSE, true), 'https://jobs.lever.co/octo/aa-1/thanks'))
  assert.ok(!isConfirmation(own(GREENHOUSE, true), GREENHOUSE))
})

const area = (store: object) => ({ get: async () => structuredClone(store), set: async (value: object) => void Object.assign(store, structuredClone(value)) })
/** The background script with a small browser and a small site around it. The site always has more vacancies. */
function browser() {
  const tabs = new Map<number, { url: string; active: boolean }>(), listeners: ((id: number) => void)[] = [], saved: { state?: object } = {}, kept = {}
  const site = { autoSend: true, sent: 0, next: 0, clock: 0, answer: Promise.resolve() as Promise<unknown> }, installed: ((about: { reason: string }) => Promise<void>)[] = [], done: string[] = [], posted: [string, unknown][] = []
  const chrome = {
    runtime: { getManifest: () => ({ host_permissions: ['https://site.test/*'] }), onMessage: nothing, onInstalled: { addListener: (listener: typeof installed[number]) => installed.push(listener) } },
    storage: { session: area(saved), local: area(kept) },
    tabs: {
      onRemoved: { addListener: (listener: (id: number) => void) => listeners.push(listener) }, sendMessage: async () => {},
      create: async ({ url, active }: { url: string; active: boolean }) => { const id = 100 + tabs.size + site.next; tabs.set(id, { url, active }); return { id } },
      get: async (id: number) => { if (!tabs.has(id)) throw new Error('no tab'); return tabs.get(id) }, update: async (id: number, change: object) => void done.push(`update ${id} ${JSON.stringify(change)}`),
      query: async ({ url }: { url: string }) => [...tabs].filter(([, tab]) => tab.url.startsWith(url.replace('*', ''))).map(([id]) => ({ id })), reload: async (id: number) => void done.push(`reload ${id}`),
      remove: async (id: number) => { tabs.delete(id); for (const listener of listeners) listener(id) },
    },
  }
  const fetch = async (address: string, more?: { body?: string }) => {
    const url = new URL(address), json = (value: unknown) => ({ ok: true, json: async () => value })
    if (!url.pathname.endsWith('/next')) { posted.push([url.pathname, more?.body ? JSON.parse(more.body) : null]); return json({}) }
    await site.answer
    return json({ autoSend: site.autoSend, sent: site.sent, perDay: 50, vacancies: Array.from({ length: Number(url.searchParams.get('count')) }, () => { const id = ++site.next; return { id, company: 'Octo', title: 'Engineer', formUrl: `https://jobs.lever.co/octo/v-${id}/apply` } }) })
  }
  class Clock extends Date { static override now() { return site.clock } }
  const world = vm.createContext({ URL, chrome, fetch, structuredClone, Date: Clock, setTimeout })
  vm.runInContext(`${readFileSync('extension/background.js', 'utf8')}\nglobalThis.handlers = handlers`, world)
  const { handlers } = world as unknown as { handlers: Record<string, (message: object, sender: object) => Promise<Record<string, unknown>>> }
  const plain = <Value>(value: Value): Value => value && JSON.parse(JSON.stringify(value))
  return {
    site, tabs, done, posted, install: (reason: string) => installed[0]!({ reason }),
    fromSite: async (type: string, message = {}) => plain(await handlers[type]!(message, { url: 'https://site.test/', tab: { id: 1 } })),
    fromForm: async (id: number, type: string, message = {}) => plain(await handlers[type]!(message, { url: tabs.get(id)!.url, tab: { id } })),
  }
}
const start = { lang: 'en', vacancy: null }

test('forms that were opened by hand do not hold up automatic sending, and stay with the person', async () => {
  const { site, tabs, fromSite, fromForm } = browser()
  site.autoSend = false
  await fromSite('start', { ...start, auto: false })
  const byHand = [...tabs.keys()]
  assert.equal(byHand.length, 3)
  site.autoSend = true
  await fromSite('start', { ...start, auto: true })
  assert.deepEqual([tabs.size, (await fromSite('status')).working, (await fromSite('status')).waiting], [6, 3, 3])
  assert.deepEqual(await fromForm(byHand[0]!, 'maySend'), { ok: false })
})

test('a form gets the permission to be sent once, and only while the switch is on', async () => {
  const { site, tabs, fromSite, fromForm } = browser()
  await fromSite('start', { ...start, auto: true })
  const [first, second, third] = [...tabs.keys()] as [number, number, number]
  assert.deepEqual([await fromForm(first, 'maySend'), await fromForm(first, 'maySend')], [{ ok: true }, { ok: false }])
  assert.equal((await fromForm(first, 'hello')).auto, false)
  // Turned off on another device.
  site.autoSend = false
  assert.deepEqual(await fromForm(second, 'maySend'), { ok: false })
  site.autoSend = true
  // The goal of the day is reached.
  site.sent = 50
  assert.deepEqual(await fromForm(second, 'maySend'), { ok: false })
  site.sent = 0
  await fromSite('stop')
  assert.deepEqual(await fromForm(third, 'maySend'), { ok: false })
})

test('what a form contained is written down only for its own vacancy', async () => {
  const { tabs, fromSite, fromForm } = browser()
  await fromSite('start', { ...start, auto: true })
  const [first] = [...tabs.keys()] as [number]
  assert.deepEqual(await fromForm(first, 'submitting', { answers: [], typed: [], auto: true }), { ok: true })
  tabs.get(first)!.url = 'https://jobs.lever.co/other/v-1/apply'
  assert.deepEqual(await fromForm(first, 'submitting', { answers: [], typed: [], auto: true }), { ok: false })
})

test('waiting and stuck forms let the next ones in, up to a limit', async () => {
  const { site, tabs, fromSite, fromForm } = browser()
  await fromSite('start', { ...start, auto: true })
  assert.equal(tabs.size, 3)
  await fromForm([...tabs.keys()][0]!, 'waiting')
  assert.equal(tabs.size, 4)
  await fromSite('status')
  assert.equal(tabs.size, 4)
  site.clock += 6 * 60_000
  assert.deepEqual([(await fromSite('status')).waiting, tabs.size], [4, 7])
  for (let round = 0; round < 12; round++) { site.clock += 6 * 60_000; await fromSite('status') }
  const { working, waiting } = await fromSite('status')
  assert.deepEqual([working, waiting], [0, 10])
})

test('a vacancy that was sent once is never sent again without the person, even in a new tab', async () => {
  const { site, tabs, fromSite, fromForm } = browser()
  await fromSite('start', { ...start, auto: true })
  const [first, second] = [...tabs.keys()] as [number, number]
  assert.deepEqual(await fromForm(first, 'maySend'), { ok: true })
  // The second one was sent by the person, and the company did not confirm it either.
  await fromForm(second, 'submitting', { answers: [], typed: [], auto: false })
  for (const id of [...tabs.keys()]) tabs.delete(id)
  site.next = 0
  await fromSite('start', { ...start, auto: true })
  const [again, andAgain, untouched] = [...tabs.keys()] as [number, number, number]
  assert.deepEqual([await fromForm(again, 'maySend'), await fromForm(andAgain, 'maySend'), await fromForm(untouched, 'maySend')], [{ ok: false }, { ok: false }, { ok: true }])
  assert.deepEqual([(await fromForm(again, 'hello')).auto, (await fromForm(again, 'hello')).tried], [false, true])
})

test('the switch on the page counts, even when the setting on the site says something else', async () => {
  const { tabs, fromSite, fromForm } = browser()
  await fromSite('start', { ...start, auto: false })
  assert.equal((await fromSite('status')).auto, false)
  for (const id of [...tabs.keys()]) assert.deepEqual(await fromForm(id, 'maySend'), { ok: false })
})

test('after the installation the open page of the site notices the extension without a click', async () => {
  const { tabs, done, install } = browser()
  await install('install')
  assert.deepEqual(done, [], 'no page of the site is open')
  tabs.set(7, { url: 'https://site.test/#/jobs', active: false }).set(8, { url: 'https://other.test/', active: true })
  await install('install')
  assert.deepEqual(done, ['reload 7', 'update 7 {"active":true}'])
  done.length = 0
  await install('update')
  assert.deepEqual(done, ['reload 7'])
})

test('a slow answer of the site mixes nothing up: the last answers are kept, a new form is recognised', async () => {
  const { site, tabs, posted, fromSite, fromForm } = browser()
  await fromSite('start', { ...start, auto: true })
  const [first, second] = [...tabs.keys()] as [number, number]
  const answers = (answer: string) => ({ answers: [{ question: 'Salary', answer }], typed: [], auto: false })
  await fromForm(first, 'submitting', answers('refused by the company'))
  // Another form asks for the next vacancy, and the site takes its time.
  let release = () => {}
  site.answer = new Promise<void>(resolve => { release = resolve })
  const waiting = fromForm(second, 'waiting'), noted = fromForm(first, 'submitting', answers('80,000 EUR')), sent = fromForm(first, 'sent')
  setTimeout(release, 30)
  await Promise.all([waiting, noted, sent])
  assert.deepEqual(posted.filter(([path]) => path.endsWith('/sent')).map(([, body]) => (body as { answers: unknown }).answers), [[{ question: 'Salary', answer: '80,000 EUR' }]])

  // The page of a new tab may be faster than the note about it.
  site.answer = new Promise<void>(resolve => setTimeout(resolve, 30))
  const known = new Set(tabs.keys()), more = fromForm([...tabs.keys()].at(-1)!, 'waiting')
  while ([...tabs.keys()].every(id => known.has(id))) await new Promise(resolve => setTimeout(resolve, 1))
  assert.ok(await fromForm([...tabs.keys()].find(id => !known.has(id))!, 'hello'))
  await more
})

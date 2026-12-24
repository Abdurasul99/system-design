// Keeps the queue: opens forms, talks to the site and remembers which tab belongs to which vacancy.
const SITE = chrome.runtime.getManifest().host_permissions[0].replace('/*', '')
/** The site sends nothing without you through an extension that is too old to have its forms checked. */
const VERSION = chrome.runtime.getManifest().version
/** The next forms are filled in while you check the current one. */
const OPEN_AT_ONCE = 3
/** Forms that need you do not hold up the others, but more than this would only fill the window. */
const WAIT_AT_MOST = 10
/** A form that says nothing for so long is stuck: a page without a confirmation, a sign-in, no internet. */
const STUCK_MS = 5 * 60_000

const FORMS = /^(?:job-boards(?:\.eu)?\.(greenhouse)\.io|boards\.(greenhouse)\.io|jobs(?:\.eu)?\.(lever)\.co|jobs\.(ashbyhq)\.com)$/
const decode = part => { try { return decodeURIComponent(part ?? '') } catch { return null } }
/** Which vacancy of which company an address belongs to, or null. */
function vacancyAt(address) {
  const url = new URL(address), system = FORMS.exec(url.hostname)?.slice(1).find(Boolean)
  if (!system) return null
  const [, first, second, third] = url.pathname.split('/')
  // The address after "?" counts only on the one page that uses it; elsewhere anybody could add it.
  const embedded = system === 'greenhouse' && /^\/embed\/job_app\/?$/.test(url.pathname), one = name => { const all = url.searchParams.getAll(name); return all.length === 1 ? all[0] : null }
  const [company, id] = embedded ? [one('for'), one('token')] : system !== 'greenhouse' ? [first, second].map(decode) : second === 'jobs' ? [first, third].map(decode) : []
  return { system, key: company && id ? JSON.stringify([company.toLowerCase(), id.toLowerCase()]) : null }
}
/** The tab may have gone elsewhere: the CV and the answers are only for the form that was opened. */
function isItsForm(own, address) {
  const here = vacancyAt(address), form = vacancyAt(own.vacancy.formUrl)
  return Boolean(here?.key && here.system === form.system && here.key === form.key)
}
/** After sending, some companies show a page whose address no longer names the vacancy. */
const isConfirmation = (own, address) => Boolean(own.submitted && vacancyAt(address)?.system === vacancyAt(own.vacancy.formUrl).system && /\/(confirmation|thanks)\b/.test(new URL(address).pathname))

// `wanted`: the switch on the page where you pressed the button. `auto`: that and the setting on the site agree, so complete forms are sent without you. In `tabs`, `waiting` is a form that needs you and `tried` one that was already sent once.
const emptyState = { running: false, wanted: false, auto: false, lang: 'en', goal: 0, sent: 0, tabs: {}, seen: [], home: null }
const load = async () => ({ ...emptyState, ...(await chrome.storage.session.get('state')).state })
// Changes wait for each other: two tabs may report at the same moment.
let last = Promise.resolve()
const change = work => {
  const next = last.then(async () => { const state = await load(); const result = await work(state); await chrome.storage.session.set({ state }); tellSite(state); return result })
  last = next.catch(() => {})
  return next
}
/** The state after everything that was reported before: a form that was just opened, answers that were just written down. */
const current = async () => { await last; return load() }

/** Forms from the time before automatic sending are yours, too. */
const isWaiting = (state, own) => Boolean(own.waiting || (state.auto && !own.auto))
/** Vacancies whose form was sent once, whether the company confirmed it or not. Kept after the tab and the browser are closed. */
const attempted = async () => (await chrome.storage.local.get('attempted')).attempted ?? []
const noteAttempt = async id => { const ids = await attempted(); if (!ids.includes(id)) await chrome.storage.local.set({ attempted: [...ids, id].slice(-3000) }) }
const progressOf = state => {
  const tabs = Object.values(state.tabs), waiting = tabs.filter(own => isWaiting(state, own)).length
  return { running: state.running, auto: state.auto, sent: state.sent, goal: state.goal, working: tabs.length - waiting, waiting }
}
/** The page of the site shows how far it is, also when it stays in the background. */
const tellSite = state => { if (state.home) void chrome.tabs.sendMessage(state.home, { type: 'progress', progress: progressOf(state) }).catch(() => {}) }

async function api(method, path, body) {
  // The cookie of the site goes along because the extension may open the site; no password is stored here.
  const response = await fetch(`${SITE}/api/jobs/${path}`, { method, credentials: 'include', ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }).catch(() => null)
  if (!response) throw new Error('offline')
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? 'failed')
  return response
}
const post = async (path, body = {}) => (await api('POST', path, body)).json()

function startOfDay() { const day = new Date(); day.setHours(0, 0, 0, 0); return day.toISOString() }

/** Call inside `change`. */
async function openMore(state) {
  const { working, waiting } = progressOf(state)
  const need = waiting < WAIT_AT_MOST ? OPEN_AT_ONCE - working : 0
  if (!state.running || need < 1) return
  const answer = await (await api('GET', `next?count=${need}&skip=${state.seen.slice(-600).join(',')}&since=${encodeURIComponent(startOfDay())}&v=${VERSION}`)).json()
  state.sent = answer.sent
  state.auto = state.wanted && answer.autoSend === true
  // Pressing the button again after the goal of the day means "a few more".
  if (!state.goal) state.goal = answer.sent < answer.perDay ? answer.perDay : answer.sent + 10
  const left = state.goal - state.sent - Object.keys(state.tabs).length
  for (const vacancy of answer.vacancies.slice(0, Math.max(0, left))) await openForm(state, vacancy)
  if (state.auto && !Object.keys(state.tabs).length) state.running = false
}
/** Call inside `change`. Answers whether the form was opened. */
async function openForm(state, vacancy, active = false) {
  state.seen.push(vacancy.id)
  if (!vacancy.formUrl.startsWith('https://') || !vacancyAt(vacancy.formUrl)?.key) return false
  const tab = await chrome.tabs.create({ url: vacancy.formUrl, active })
  // A form that you have chosen yourself waits for your look at it.
  state.tabs[tab.id] = { auto: state.auto && !active, tried: (await attempted()).includes(vacancy.id), at: Date.now(), vacancy: { id: vacancy.id, company: vacancy.company, title: vacancy.title, formUrl: vacancy.formUrl } }
  return true
}
/** One form that you have chosen in the list. Forms that are already open stay as they are. */
async function openChosen(state, id) {
  const [opened] = Object.entries(state.tabs).find(([, own]) => own.vacancy.id === id) ?? []
  if (opened) { await chrome.tabs.update(Number(opened), { active: true }); return null }
  const answer = await (await api('GET', `next?count=1&only=${id}&since=${encodeURIComponent(startOfDay())}&v=${VERSION}`)).json()
  Object.assign(state, { sent: answer.sent, goal: state.running && state.goal ? state.goal : answer.perDay })
  return answer.vacancies.length && await openForm(state, answer.vacancies[0], true) ? null : 'no_vacancy'
}
async function showNext(state, looking = true) {
  if (state.auto) {
    // You may be busy in another tab. Only the place of a form that you were looking at is taken by the next one.
    const next = Object.entries(state.tabs).find(([, own]) => isWaiting(state, own))?.[0] ?? state.home
    if (looking && next) await chrome.tabs.update(Number(next), { active: true }).catch(() => {})
    return
  }
  const [next] = Object.keys(state.tabs)
  if (next) return void await chrome.tabs.update(Number(next), { active: true }).catch(() => {})
  // Nothing left: back to the list of what was sent.
  state.running = false
  if (state.home) await chrome.tabs.update(state.home, { active: true }).catch(() => {})
}

const fromSite = sender => new URL(sender.url).origin === SITE
const handlers = {
  wait: ({ ms }) => new Promise(resolve => setTimeout(resolve, Math.min(Number(ms) || 0, 5000), {})),
  async start({ lang, vacancy, auto }, sender) {
    if (!fromSite(sender)) return { error: 'failed' }
    return change(async state => {
      for (const id of Object.keys(state.tabs)) if (!await chrome.tabs.get(Number(id)).catch(() => null)) delete state.tabs[id]
      if (Number.isSafeInteger(vacancy)) {
        Object.assign(state, { lang, home: sender.tab.id })
        return { error: await openChosen(state, vacancy) }
      }
      Object.assign(state, { running: true, wanted: auto === true, auto: auto === true, lang, goal: 0, home: sender.tab.id, seen: Object.values(state.tabs).map(tab => tab.vacancy.id) })
      await openMore(state)
      const any = Object.keys(state.tabs).length > 0
      if (any && !state.auto) await showNext(state)
      if (!any) state.running = false
      return { error: any ? null : 'no_vacancies' }
    })
  },
  status: (_, sender) => change(async state => {
    if (!fromSite(sender)) return null
    const stuck = Object.values(state.tabs).filter(own => !isWaiting(state, own) && state.auto && Date.now() - own.at > STUCK_MS)
    for (const own of stuck) own.waiting = true
    if (stuck.length) await openMore(state).catch(() => {})
    return progressOf(state)
  }),
  /** Forms that are already open stay: you can send them yourself. */
  stop: (_, sender) => change(state => {
    if (!fromSite(sender)) return null
    state.running = state.wanted = false
    for (const own of Object.values(state.tabs)) own.auto = false
    return progressOf(state)
  }),
  show: (_, sender) => change(async state => {
    if (!fromSite(sender)) return null
    const [next] = Object.entries(state.tabs).sort(([, a], [, b]) => Number(isWaiting(state, b)) - Number(isWaiting(state, a)))[0] ?? []
    if (next) await chrome.tabs.update(Number(next), { active: true }).catch(() => {})
    return progressOf(state)
  }),
  async hello(_, sender) {
    const state = await current(), own = state.tabs[sender.tab.id]
    return own && (isItsForm(own, sender.url) || isConfirmation(own, sender.url)) ? { ...own, auto: Boolean(own.auto && !own.tried), unattended: Boolean(own.auto), lang: state.lang, sent: state.sent, goal: state.goal } : null
  },
  async answers({ fields }, sender) {
    const own = (await current()).tabs[sender.tab.id]
    return own && isItsForm(own, sender.url) ? post(`vacancies/${own.vacancy.id}/answers`, { fields, alone: Boolean(own.auto && !own.tried) }) : null
  },
  /** The second look: the site compares what stands in the form with your CV and your details. */
  async check({ answers }, sender) {
    const own = (await current()).tabs[sender.tab.id]
    return own && isItsForm(own, sender.url) ? post(`vacancies/${own.vacancy.id}/check`, { answers }) : null
  },
  async cv(_, sender) {
    const own = (await current()).tabs[sender.tab.id]
    if (!own || !isItsForm(own, sender.url)) return null
    const response = await api('GET', 'cv')
    const bytes = new Uint8Array(await response.arrayBuffer())
    let text = ''
    for (let at = 0; at < bytes.length; at += 32768) text += String.fromCharCode(...bytes.subarray(at, at + 32768))
    return { base64: btoa(text), type: response.headers.get('content-type'), name: decodeURIComponent(/filename\*=UTF-8''([^;]+)/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'CV.pdf') }
  },
  /** The last word before a form is sent without you. Each vacancy gets it once, so nothing is ever sent twice. */
  maySend: (_, sender) => change(async state => {
    const own = state.tabs[sender.tab.id]
    if (!state.running || !own?.auto || own.tried || !isItsForm(own, sender.url)) return { ok: false }
    // The switch on the site may have been turned off, also on another device.
    const now = await (await api('GET', `next?count=1&since=${encodeURIComponent(startOfDay())}&v=${VERSION}`)).json()
    if (!now.autoSend || now.sent >= state.goal) return { ok: false }
    await noteAttempt(own.vacancy.id)
    own.tried = true
    return { ok: true }
  }),
  /** Something is left for you. The other forms go on meanwhile. */
  waiting: (_, sender) => change(async state => {
    const own = state.tabs[sender.tab.id]
    if (!own || own.waiting) return {}
    own.waiting = true
    await openMore(state).catch(() => {})
    return {}
  }),
  /** The vacancy has no form any more. */
  drop: async (_, sender) => ((await current()).tabs[sender.tab.id]?.auto ? leave(sender.tab.id) : null),
  /** "Submit" was pressed: what the form contained is kept until the company confirms it. */
  async submitting({ answers, typed, auto }, sender) {
    return change(async state => {
      const own = state.tabs[sender.tab.id]
      if (!own || !isItsForm(own, sender.url)) return { ok: false }
      await noteAttempt(own.vacancy.id)
      own.submitted = { answers, typed, auto: auto === true, at: Date.now() }
      return { ok: true }
    })
  },
  async sent(_, sender) {
    const own = (await current()).tabs[sender.tab.id]
    if (!own?.submitted) return null
    const { answers, typed, auto } = own.submitted
    await post(`vacancies/${own.vacancy.id}/sent`, { answers, typed, auto })
    return leave(sender.tab.id)
  },
  async skip(_, sender) {
    const own = (await current()).tabs[sender.tab.id]
    if (!own) return null
    await post(`vacancies/${own.vacancy.id}/skip`)
    return leave(sender.tab.id)
  },
}
/** Removes a finished form and goes on with the next one. */
const leave = tabId => change(async state => {
  const looking = Boolean((await chrome.tabs.get(tabId).catch(() => null))?.active)
  delete state.tabs[tabId]
  await showNext(state, looking)
  await chrome.tabs.remove(tabId).catch(() => {})
  await openMore(state).catch(() => {})
  if (!state.auto && state.running && Object.keys(state.tabs).length === 1) await showNext(state)
  return {}
})

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const handler = Object.hasOwn(handlers, message?.type) ? handlers[message.type] : null
  if (!handler || !sender.tab || sender.frameId !== 0) return false
  handler(message, sender).then(respond, error => respond({ error: error.message }))
  return true
})
// A closed form was not sent. It comes again with the next start.
chrome.tabs.onRemoved.addListener(tabId => void change(async state => {
  if (!state.tabs[tabId]) return
  delete state.tabs[tabId]
  await openMore(state).catch(() => {})
}))
// Right after the installation the open page of the site does not know about the extension yet.
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const [page] = await chrome.tabs.query({ url: `${SITE}/*` })
  if (!page) return
  await chrome.tabs.reload(page.id)
  if (reason === 'install') await chrome.tabs.update(page.id, { active: true })
})

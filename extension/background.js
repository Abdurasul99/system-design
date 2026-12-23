// Keeps the queue: opens forms, talks to the site and remembers which tab belongs to which vacancy.
const SITE = chrome.runtime.getManifest().host_permissions[0].replace('/*', '')
/** The next forms are filled in while you check the current one. */
const OPEN_AT_ONCE = 3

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

const emptyState = { running: false, lang: 'en', goal: 0, sent: 0, tabs: {}, seen: [], home: null }
const load = async () => ({ ...emptyState, ...(await chrome.storage.session.get('state')).state })
// Changes wait for each other: two tabs may report at the same moment.
let last = Promise.resolve()
const change = work => {
  const next = last.then(async () => { const state = await load(); const result = await work(state); await chrome.storage.session.set({ state }); return result })
  last = next.catch(() => {})
  return next
}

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
  const need = OPEN_AT_ONCE - Object.keys(state.tabs).length
  if (!state.running || need < 1) return
  const answer = await (await api('GET', `next?count=${need}&skip=${state.seen.slice(-600).join(',')}&since=${encodeURIComponent(startOfDay())}`)).json()
  state.sent = answer.sent
  // Pressing the button again after the goal of the day means "a few more".
  if (!state.goal) state.goal = answer.sent < answer.perDay ? answer.perDay : answer.sent + 10
  const left = state.goal - state.sent - Object.keys(state.tabs).length
  for (const vacancy of answer.vacancies.slice(0, Math.max(0, left))) await openForm(state, vacancy)
}
/** Call inside `change`. Answers whether the form was opened. */
async function openForm(state, vacancy, active = false) {
  state.seen.push(vacancy.id)
  if (!vacancy.formUrl.startsWith('https://') || !vacancyAt(vacancy.formUrl)?.key) return false
  const tab = await chrome.tabs.create({ url: vacancy.formUrl, active })
  state.tabs[tab.id] = { vacancy: { id: vacancy.id, company: vacancy.company, title: vacancy.title, formUrl: vacancy.formUrl } }
  return true
}
/** One form that you have chosen in the list. Forms that are already open stay as they are. */
async function openChosen(state, id) {
  const [opened] = Object.entries(state.tabs).find(([, own]) => own.vacancy.id === id) ?? []
  if (opened) { await chrome.tabs.update(Number(opened), { active: true }); return null }
  const answer = await (await api('GET', `next?count=1&only=${id}&since=${encodeURIComponent(startOfDay())}`)).json()
  Object.assign(state, { sent: answer.sent, goal: state.running && state.goal ? state.goal : answer.perDay })
  return answer.vacancies.length && await openForm(state, answer.vacancies[0], true) ? null : 'no_vacancy'
}
async function showNext(state) {
  const [next] = Object.keys(state.tabs)
  if (next) return void await chrome.tabs.update(Number(next), { active: true }).catch(() => {})
  // Nothing left: back to the list of what was sent.
  state.running = false
  if (state.home) await chrome.tabs.update(state.home, { active: true }).catch(() => {})
}

const handlers = {
  wait: ({ ms }) => new Promise(resolve => setTimeout(resolve, Math.min(Number(ms) || 0, 5000), {})),
  async start({ lang, vacancy }, sender) {
    if (new URL(sender.url).origin !== SITE) return { error: 'failed' }
    return change(async state => {
      for (const id of Object.keys(state.tabs)) if (!await chrome.tabs.get(Number(id)).catch(() => null)) delete state.tabs[id]
      if (Number.isSafeInteger(vacancy)) {
        Object.assign(state, { lang, home: sender.tab.id })
        return { error: await openChosen(state, vacancy) }
      }
      Object.assign(state, { running: true, lang, goal: 0, home: sender.tab.id, seen: Object.values(state.tabs).map(tab => tab.vacancy.id) })
      await openMore(state)
      const any = Object.keys(state.tabs).length > 0
      if (any) await showNext(state)
      else state.running = false
      return { error: any ? null : 'no_vacancies' }
    })
  },
  async hello(_, sender) {
    const state = await load(), own = state.tabs[sender.tab.id]
    return own && (isItsForm(own, sender.url) || isConfirmation(own, sender.url)) ? { ...own, lang: state.lang, sent: state.sent, goal: state.goal } : null
  },
  async answers({ fields }, sender) {
    const own = (await load()).tabs[sender.tab.id]
    return own && isItsForm(own, sender.url) ? post(`vacancies/${own.vacancy.id}/answers`, { fields }) : null
  },
  async cv(_, sender) {
    const own = (await load()).tabs[sender.tab.id]
    if (!own || !isItsForm(own, sender.url)) return null
    const response = await api('GET', 'cv')
    const bytes = new Uint8Array(await response.arrayBuffer())
    let text = ''
    for (let at = 0; at < bytes.length; at += 32768) text += String.fromCharCode(...bytes.subarray(at, at + 32768))
    return { base64: btoa(text), type: response.headers.get('content-type'), name: decodeURIComponent(/filename\*=UTF-8''([^;]+)/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'CV.pdf') }
  },
  /** You have pressed "Submit": what the form contained is kept until the company confirms it. */
  async submitting({ answers, typed }, sender) {
    await change(state => { const own = state.tabs[sender.tab.id]; if (own && isItsForm(own, sender.url)) own.submitted = { answers, typed, at: Date.now() } })
    return {}
  },
  async sent(_, sender) {
    const own = (await load()).tabs[sender.tab.id]
    if (!own?.submitted) return null
    const { answers, typed } = own.submitted
    await post(`vacancies/${own.vacancy.id}/sent`, { answers, typed })
    return leave(sender.tab.id)
  },
  async skip(_, sender) {
    const own = (await load()).tabs[sender.tab.id]
    if (!own) return null
    await post(`vacancies/${own.vacancy.id}/skip`)
    return leave(sender.tab.id)
  },
}
/** Removes a finished form and goes on with the next one. */
const leave = tabId => change(async state => {
  delete state.tabs[tabId]
  await showNext(state)
  await chrome.tabs.remove(tabId).catch(() => {})
  await openMore(state).catch(() => {})
  if (state.running && Object.keys(state.tabs).length === 1) await showNext(state)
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

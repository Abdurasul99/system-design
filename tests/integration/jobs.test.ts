import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Accounts } from '../../src/server/auth.ts'
import { JobStore } from '../../src/server/jobs/store.ts'
import { signature, type Applicant, type Application, type Applied, type JobNews, type JobsState, type Remark } from '../../src/shared/jobs.ts'
import { setup, text } from '../helpers.ts'
import { base64, CV, fakeBoards, published, THREE_BOARDS } from '../jobs.ts'

const cv = { name: 'Aziz CV.txt', data: base64(CV) }
const about = ({ contacts, profile, facts, wishes }: Applicant) => ({ contacts, profile, facts, wishes })
/** A site with collected vacancies and an uploaded CV that is ready for sending. */
async function ready(t: import('node:test').TestContext, replies: Parameters<typeof setup>[1] = []) {
  const site = await setup(t, replies)
  await new JobStore(site.db, fakeBoards(), THREE_BOARDS).refresh()
  const state = await site.json<JobsState>('PUT', '/api/jobs/cv', cv)
  await site.call('PUT', '/api/jobs/applicant', { ...about(state.applicant!), facts: { ...state.applicant!.facts, authorizedIn: ['KR'] } })
  return { ...site, state }
}

test('collecting: only work of developers, texts only for new vacancies, closed ones disappear', async t => {
  const { db } = await setup(t)
  const boards = published(), get = fakeBoards(boards), store = new JobStore(db, get, THREE_BOARDS)
  assert.equal(await store.refresh(), true)
  const titles = async () => (await db.query<{ title: string }>('SELECT title FROM vacancies WHERE NOT closed ORDER BY title')).map(row => row.title)
  assert.deepEqual(await titles(), ['Backend Developer', 'Backend Developer', 'Backend Engineer', 'Principal Backend Engineer', 'Software Engineer, Backend'])
  assert.equal(await store.refresh(), false, 'fresh vacancies are not read again')
  // Act: seven hours later one vacancy is gone and one is new.
  await db.query("UPDATE settings SET value = jsonb_build_object('startedAt', now() - interval '7 hours', 'updatedAt', now() - interval '7 hours') WHERE key = 'vacancies'")
  boards.gitlab.splice(1, 1, { ...boards.gitlab[0]!, id: 15, title: 'Backend Engineer, Payments' })
  get.asked.length = 0
  assert.equal(await store.refresh(), true)
  assert.deepEqual(get.asked.filter(url => url.includes('gitlab')).map(url => url.split('/boards/')[1]), ['gitlab/jobs', 'gitlab/jobs/15'])
  assert.deepEqual(await titles(), ['Backend Developer', 'Backend Developer', 'Backend Engineer', 'Backend Engineer, Payments', 'Software Engineer, Backend'])
})

test('collecting: after a change of the rules every open vacancy is read again', async t => {
  const { db } = await setup(t)
  const store = new JobStore(db, fakeBoards(), THREE_BOARDS)
  await store.refresh()
  const read = () => db.query('SELECT external_id, role, years, skills, countries, closed FROM vacancies ORDER BY source, external_id')
  const right = await read(), ids = await db.query('SELECT id FROM vacancies ORDER BY id')
  await db.query("UPDATE vacancies SET rules = 0, role = 'qa', years = 9, skills = '{}', countries = '{}'")
  await db.query("UPDATE settings SET value = value || jsonb_build_object('startedAt', now() - interval '7 minutes', 'rules', 0) WHERE key = 'vacancies'")
  assert.equal(await store.isStale(), true)
  assert.equal(await store.refresh(), true)
  assert.deepEqual(await read(), right)
  // The numbers stay: applications point to them.
  assert.deepEqual(await db.query('SELECT id FROM vacancies ORDER BY id'), ids)
  assert.equal(await store.isStale(), false)
})

test('collecting: a letter that is cut in half or empty does not lose the whole company', async t => {
  const { db } = await setup(t)
  const boards = published()
  // The stored text ends in the middle of this sign, which PostgreSQL refuses.
  boards.octoenergy[0]!.description = `<p>${'a'.repeat(3999)}\u{1F680} Node.js</p>`
  boards.octoenergy[0]!.text = 'Software Engineer, Backend\u0000'
  await new JobStore(db, fakeBoards(boards), THREE_BOARDS).refresh()
  const [row] = await db.query<{ title: string; body: string }>("SELECT title, body FROM vacancies WHERE company = 'Octopus Energy'")
  assert.equal(row!.title, 'Software Engineer, Backend')
  assert.ok(row!.body.length > 3900)
})

test('the page reads only vacancies of the own and of related professions, and still says how many there are', async t => {
  const { db, json, state } = await ready(t)
  await db.query("INSERT INTO vacancies (source, board, company, external_id, title, location, url, form_url, body, role, skills, countries, limits, remote) VALUES ('lever', 'x', 'X', 'x1', 'Embedded Engineer', 'Seoul', 'https://x.test', 'https://x.test', '', 'embedded', '{}', '{KR}', '{}', false)")
  const asked: unknown[][] = [], store = new JobStore({ ...db, query: (async (sql: string, values?: Parameters<typeof db.query>[1]) => { const rows = await db.query(sql, values); if (sql.includes('role = ANY')) asked.push([values, rows.length]); return rows }) as typeof db.query }, fakeBoards(), THREE_BOARDS)
  const [{ id }] = await db.query<{ id: number }>('SELECT user_id AS id FROM applicants') as [{ id: number }]
  const seen = await store.overview(id)
  assert.equal(seen.counts.all, state.counts.all + 1)
  assert.deepEqual([asked.length, asked[0]![1]], [1, state.counts.all])
  assert.deepEqual(seen.matches.map(match => match.id), (await json<JobsState>('GET', '/api/jobs')).matches.map(match => match.id))
  // Read once for the same professions, again for others.
  await store.overview(id)
  assert.equal(asked.length, 1)
  await store.saveAbout(id, { wishes: { roles: ['embedded'] } })
  assert.deepEqual([(await store.overview(id)).matches.length + (await store.overview(id)).counts.below, asked.length], [1, 2])
})

test('collecting: a company that does not answer keeps its vacancies, two servers do not collect together', async t => {
  const { db } = await setup(t)
  const get = fakeBoards(), store = new JobStore(db, get, THREE_BOARDS)
  assert.deepEqual((await Promise.all([store.refresh(), new JobStore(db, get, THREE_BOARDS).refresh()])).sort(), [false, true])
  await db.query("UPDATE settings SET value = jsonb_build_object('startedAt', now() - interval '7 hours', 'updatedAt', now() - interval '7 hours') WHERE key = 'vacancies'")
  const quiet = console.error; console.error = () => {}
  try { await new JobStore(db, async () => { throw new Error('503') }, THREE_BOARDS).refresh() } finally { console.error = quiet }
  assert.equal((await db.query('SELECT id FROM vacancies WHERE NOT closed')).length, 5)
})

test('matches appear with the answer to the upload', async t => {
  const { state } = await ready(t)
  assert.equal(state.applicant?.contacts.firstName, 'Aziz')
  assert.deepEqual(state.matches.map(match => match.company).sort(), ['GitLab', 'Legora', 'Octopus Energy'])
  assert.ok(state.matches.every(match => match.fit.score >= 70))
  assert.deepEqual({ below: state.counts.below, blocked: state.counts.blocked }, { below: 1, blocked: 1 })
})

test('files that are no CV are refused with a reason', async t => {
  const { call } = await setup(t)
  const put = async (name: string, data: string) => { const response = await call('PUT', '/api/jobs/cv', { name, data }); return [response.status, (await response.json() as { error: string }).error] }
  assert.deepEqual(await put('photo.png', base64('\x89PNG')), [400, 'cv_type'])
  assert.deepEqual(await put('CV.pdf', base64('%PDF-1.4 broken')), [422, 'cv_unreadable'])
  assert.deepEqual(await put('CV.docx', base64('PK\x03\x04broken')), [422, 'cv_unreadable'])
  assert.deepEqual(await put('CV.txt', 'not base64!'), [400, 'invalid'])
  assert.deepEqual(await put('CV.txt', base64('x'.repeat(3_000_100))), [400, 'invalid'])
})

test('the CV comes back unchanged and always as a download', async t => {
  const { call } = await ready(t)
  const response = await call('GET', '/api/jobs/cv')
  assert.equal(await response.text(), CV)
  assert.equal(response.headers.get('content-disposition'), "attachment; filename*=UTF-8''Aziz%20CV.txt")
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
})

test('a newer CV keeps corrected contacts, answers and wishes', async t => {
  const { json, state } = await ready(t)
  const mine = about(state.applicant!)
  await json('PUT', '/api/jobs/applicant', { ...mine, contacts: { ...mine.contacts, phone: '+82 10-9999-9999' }, facts: { ...mine.facts, visa: 'E-7' }, wishes: { ...mine.wishes, minFit: 80 } })
  const { applicant } = await json<JobsState>('PUT', '/api/jobs/cv', { name: 'new.txt', data: base64(CV.replace('Redis cache', 'Redis cache, Terraform')) })
  assert.deepEqual([applicant!.contacts.phone, applicant!.facts.visa, applicant!.wishes.minFit, applicant!.cvName], ['+82 10-9999-9999', 'E-7', 80, 'new.txt'])
  assert.ok(applicant!.profile.skills.includes('Terraform'))
})

test('the extension gets forms only when the details are complete', async t => {
  const { json, call, state } = await ready(t)
  const next = await json<{ vacancies: { formUrl: string; company: string; id: number }[]; sent: number; perDay: number }>('GET', '/api/jobs/next?count=2')
  assert.equal(next.vacancies.length, 2)
  assert.deepEqual([next.sent, next.perDay], [0, 50])
  const rest = await json<typeof next>('GET', `/api/jobs/next?count=5&skip=${next.vacancies.map(entry => entry.id).join(',')}`)
  assert.equal(rest.vacancies.length, 1)
  assert.deepEqual([...next.vacancies, ...rest.vacancies].map(entry => new URL(entry.formUrl).host).sort(), ['job-boards.greenhouse.io', 'jobs.ashbyhq.com', 'jobs.lever.co'])
  await call('PUT', '/api/jobs/applicant', { ...about(state.applicant!), facts: { ...state.applicant!.facts, authorizedIn: null } })
  assert.equal((await call('GET', '/api/jobs/next')).status, 409)
})

test('answers: facts first, the AI only for open questions and without contacts', async t => {
  const { json, requests, state } = await ready(t, [text({ answers: [{ n: 0, answer: ['I build Node.js services.'] }, { n: 1, answer: ['Maybe'] }, { n: 2, answer: ['Dear [name]'] }] })])
  const { id } = state.matches.find(match => match.company === 'GitLab')!
  const field = (id: string, label: string, options: string[] = [], type = options.length ? 'one' : 'text') => ({ id, label, options, type, required: true })
  const { answers, error } = await json<{ answers: Record<string, string[]>; error: null }>('POST', `/api/jobs/vacancies/${id}/answers`, { fields: [
    field('name', 'First Name'), field('visa', 'Do you require sponsorship?', ['Yes', 'No']), field('why', 'Why this team?', [], 'long'), field('pick', 'Favourite editor?', ['Vim', 'Emacs']), field('greet', 'Anything else?', [], 'long'), field('law', 'I certify that this is true', ['I agree']),
  ] })
  assert.equal(error, null)
  // An option that does not exist and a text with a gap are not used.
  assert.deepEqual(answers, { name: ['Aziz'], visa: ['No'], why: ['I build Node.js services.'] })
  assert.equal(requests.length, 1)
  assert.doesNotMatch(JSON.stringify(requests), /Aziz|Karimov|1234-5678|example\.com/i)
  assert.doesNotMatch(JSON.stringify(requests), /First Name|I certify/)
})

test('saving one part leaves the others alone, also while the AI is reading the CV', async t => {
  const { json, state } = await ready(t, [text({ company: 'Example Mobility', title: '', since: '', school: '', degree: '', discipline: '' })])
  const { wishes, contacts } = state.applicant!
  await Promise.all([json('POST', '/api/jobs/cv/facts'), json('PUT', '/api/jobs/applicant', { wishes: { ...wishes, minFit: 90 } }), json('PUT', '/api/jobs/applicant', { contacts: { ...contacts, city: 'Busan' } })])
  const { applicant } = await json<JobsState>('GET', '/api/jobs')
  assert.deepEqual([applicant!.wishes.minFit, applicant!.contacts.city, applicant!.facts.company, applicant!.facts.authorizedIn, applicant!.wishes.hideFaang], [90, 'Busan', 'Example Mobility', ['KR'], true])
})

test('the AI does not get a CV whose owner has no name yet', async t => {
  const { call, json, requests, state } = await ready(t)
  await call('PUT', '/api/jobs/applicant', { ...about(state.applicant!), contacts: { ...state.applicant!.contacts, lastName: '' } })
  assert.equal((await call('POST', '/api/jobs/cv/facts')).status, 409)
  const { answers } = await json<{ answers: object }>('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/answers`, { fields: [{ id: 'a', label: 'Email', type: 'text', options: [], required: true }, { id: 'b', label: 'Why us?', type: 'long', options: [], required: true }] })
  assert.deepEqual(answers, { a: ['aziz.karimov@example.com'] })
  assert.equal(requests.length, 0)
})

test('answers: without the AI the known part is still filled in', async t => {
  const { json, state } = await ready(t, [new Error('down')])
  const quiet = console.error; console.error = () => {}
  try {
    const reply = await json<{ answers: object; error: string }>('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/answers`, { fields: [{ id: 'a', label: 'Email', type: 'text', options: [], required: true }, { id: 'b', label: 'Why us?', type: 'long', options: [], required: true }] })
    assert.deepEqual(reply.answers, { a: ['aziz.karimov@example.com'] })
    assert.ok(reply.error)
  } finally { console.error = quiet }
})

test('sent once: what was sent is kept, a repeated message changes nothing, the vacancy leaves the list', async t => {
  const { call, json, state } = await ready(t)
  const { id, company } = state.matches[0]!
  const sent = { answers: [{ question: 'Why us?', answer: 'Because' }], typed: [{ question: 'Expected salary per year', answer: '80,000 EUR' }] }
  const first = await call('POST', `/api/jobs/vacancies/${id}/sent`, sent)
  assert.equal(first.status, 201)
  const again = await call('POST', `/api/jobs/vacancies/${id}/sent`, { answers: [{ question: 'Why us?', answer: 'Something else' }] })
  assert.equal(again.status, 200)
  const now = await json<JobsState>('GET', '/api/jobs')
  assert.ok(!now.matches.some(match => match.id === id))
  assert.equal(now.applications.length, 1)
  const [entry] = now.applications
  assert.deepEqual([entry!.company, entry!.status, entry!.cvName, entry!.answers], [company, 'applied', 'Aziz CV.txt', sent.answers])
  assert.ok(Date.now() - Date.parse(entry!.appliedAt) < 60_000)
  // What the person typed themselves answers the same question of the next company.
  const { answers } = await json<{ answers: object }>('POST', `/api/jobs/vacancies/${now.matches[0]!.id}/answers`, { fields: [{ id: 'pay', label: 'Expected salary per year *', type: 'text', options: [], required: true }] })
  assert.deepEqual(answers, { pay: ['80,000 EUR'] })
})

test('what the person has decided once answers the form, and a page opened before the update does not take it away', async t => {
  const { json, state } = await ready(t)
  const { facts } = state.applicant!, save = (next: object) => json<JobsState>('PUT', '/api/jobs/applicant', { facts: { ...facts, ...next } })
  await save({ salary: '0', currentSalary: '0', startDate: '3 months', source: 'LinkedIn', privacy: true })
  // The older page knows nothing about the two newest details.
  const { currentSalary, source, ...older } = (await json<JobsState>('GET', '/api/jobs')).applicant!.facts
  assert.deepEqual([currentSalary, source], ['0', 'LinkedIn'])
  const after = await json<JobsState>('PUT', '/api/jobs/applicant', { facts: older })
  assert.deepEqual([after.applicant!.facts.currentSalary, after.applicant!.facts.source, after.problems.filter(({ code }) => code === 'salary' || code === 'notice')], ['0', 'LinkedIn', []])

  const field = (id: string, label: string, more = {}) => ({ id, label, type: 'text', options: [], required: true, ...more }), address = `/api/jobs/vacancies/${state.matches[0]!.id}`
  const { answers, guessed } = await json<{ answers: Record<string, string[]>; guessed: string[] }>('POST', `${address}/answers`, { alone: true, fields: [
    field('now', 'Current salary'), field('wish', 'Expected salary', { format: 'number' }), field('start', 'When can you start?', { format: 'date' }), field('from', 'How did you hear about us?'), field('data', 'I agree to the processing of my personal data', { type: 'tick' }),
  ] })
  assert.match(answers.start![0]!, /^\d{4}-\d\d-\d\d$/)
  assert.deepEqual([{ ...answers, start: [] }, guessed], [{ now: ['0'], wish: ['0'], start: [], from: ['LinkedIn'], data: ['yes'] }, []])
  assert.deepEqual(await json('POST', `${address}/check`, { answers: [{ question: 'Current salary', answer: '0' }, { question: 'Expected salary', answer: '0' }] }), { remarks: [] })
})

test('the first page hears about today, the answers and the interviews in the order of their dates', async t => {
  const { call, json, state, db } = await ready(t)
  const since = new Date(Date.now() - 3_600_000).toISOString(), news = () => json<JobNews>('GET', `/api/jobs/news?since=${since}`)
  const before = await news()
  assert.deepEqual([before.fit, before.sent, before.perDay, before.replies, before.interviews], [state.matches.length, 0, 50, 0, []])
  const add = async (company: string, change: object) => { const { id } = await json<Application>('POST', '/api/jobs/applications', { company, title: 'Backend' }); return json<Application>('PUT', `/api/jobs/applications/${id}`, change) }
  await add('No date', { status: 'interview' })
  const later = await add('Later', { status: 'interview', interviewOn: '2027-02-01' })
  await add('Sooner', { status: 'interview', interviewOn: '2027-01-10' })
  await add('Reply', { status: 'reply' })
  await call('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/skip`, {})
  const old = await add('Yesterday', {})
  await db.query("UPDATE applications SET applied_at = now() - interval '1 day' WHERE id = $1", [old.id])
  const after = await news()
  assert.deepEqual([after.fit, after.sent, after.replies, after.interviews.map(entry => [entry.company, entry.interviewOn])], [state.matches.length - 1, 4, 1, [['Sooner', '2027-01-10'], ['Later', '2027-02-01'], ['No date', '']]])
  // Another change leaves the date alone, and it can be taken back.
  assert.equal((await json<Application>('PUT', `/api/jobs/applications/${later.id}`, { note: 'x' })).interviewOn, '2027-02-01')
  assert.equal((await json<Application>('PUT', `/api/jobs/applications/${later.id}`, { interviewOn: '' })).interviewOn, '')
  assert.equal((await call('PUT', `/api/jobs/applications/${later.id}`, { interviewOn: '2027-02-31' })).status, 400)
  assert.equal((await call('GET', '/api/jobs/news?since=today')).status, 400)
})

test('the first page of somebody without a CV has no vacancies to talk about', async t => {
  const { json } = await setup(t)
  assert.deepEqual(await json('GET', '/api/jobs/news?since=2026-12-24T00:00:00.000Z'), { fit: null, fresh: 0, sent: 0, perDay: 50, replies: 0, interviews: [] })
})

test('the pages of the companies: what a vacancy asks for next to the CV, without the answers', async t => {
  const { json, db } = await ready(t)
  const { matches } = await json<JobsState>('GET', '/api/jobs'), [first, second] = matches
  await json('POST', `/api/jobs/vacancies/${first!.id}/sent`, { answers: [{ question: 'Why us?', answer: 'Because.' }] }); await json('POST', `/api/jobs/vacancies/${second!.id}/skip`, {})
  await json('POST', '/api/jobs/applications', { company: 'Elsewhere', title: 'Developer' })
  // The text of a closed vacancy is gone, its technologies are not.
  await db.query("UPDATE vacancies SET closed = true, body = '' WHERE id = $1", [first!.id])
  const list = await json<Applied[]>('GET', '/api/jobs/applied')
  assert.deepEqual(list.map(entry => entry.company).sort(), ['Elsewhere', first!.company].sort(), 'a skipped vacancy is no application')
  const own = list.find(entry => entry.company === first!.company)!, other = list.find(entry => entry.company === 'Elsewhere')!
  assert.deepEqual([own.have, own.lack, own.status, 'answers' in own], [first!.fit.have, first!.fit.lack, 'applied', false])
  assert.deepEqual([other.have, other.lack], [[], []])
})

test('tracking: status, note, an application from elsewhere, a skipped vacancy that was sent after all', async t => {
  const { call, json, state } = await ready(t)
  const own = await json<Application>('POST', '/api/jobs/applications', { company: 'Wanted Lab', title: 'Backend', url: 'https://www.wanted.co.kr/wd/1' })
  const changed = await json<Application>('PUT', `/api/jobs/applications/${own.id}`, { status: 'interview', note: ' Friday 15:00 ' })
  assert.deepEqual([changed.status, changed.note], ['interview', 'Friday 15:00'])
  // Two fields changed at the same moment do not undo each other.
  await Promise.all([call('PUT', `/api/jobs/applications/${own.id}`, { note: 'Monday' }), call('PUT', `/api/jobs/applications/${own.id}`, { status: 'offer' })])
  const both = (await json<JobsState>('GET', '/api/jobs')).applications.find(entry => entry.id === own.id)!
  assert.deepEqual([both.status, both.note], ['offer', 'Monday'])
  assert.equal((await call('POST', '/api/jobs/applications', { company: 'X', title: 'Y', url: 'javascript:alert(1)' })).status, 400)
  assert.equal((await call('PUT', '/api/jobs/applications/999', { status: 'offer', note: '' })).status, 404)
  const { id } = state.matches[0]!
  assert.equal((await json<Application>('POST', `/api/jobs/vacancies/${id}/skip`, {})).status, 'skipped')
  assert.ok(!(await json<JobsState>('GET', '/api/jobs')).matches.some(match => match.id === id))
  assert.equal((await json<Application>('POST', `/api/jobs/vacancies/${id}/sent`, { answers: [] })).status, 'applied')
  assert.equal((await json<Application>('POST', `/api/jobs/vacancies/${id}/skip`, {})).status, 'applied')
})

test('a mark set by hand can be taken back, a real application cannot', async t => {
  const { call, json, state } = await ready(t)
  const first = state.matches[0]!, second = state.matches[1]!
  const shown = async () => (await json<JobsState>('GET', '/api/jobs')).matches.map(match => match.id)
  for (const what of ['skip', 'sent']) {
    const mark = await json<Application>('POST', `/api/jobs/vacancies/${first.id}/${what}`, what === 'sent' ? { answers: [] } : {})
    assert.ok(!(await shown()).includes(first.id))
    assert.equal((await call('POST', `/api/jobs/applications/${mark.id}/delete`, {})).status, 200)
    assert.ok((await shown()).includes(first.id))
    assert.equal((await call('POST', `/api/jobs/applications/${mark.id}/delete`, {})).status, 404)
  }
  const real = await json<Application>('POST', `/api/jobs/vacancies/${second.id}/sent`, { answers: [{ question: 'Name', answer: 'Aziz' }] })
  assert.equal((await call('POST', `/api/jobs/applications/${real.id}/delete`, {})).status, 404)
  assert.ok(!(await shown()).includes(second.id))
})

test('one chosen vacancy: only that one, and only while it is on the list', async t => {
  const { json, state } = await ready(t)
  const { id } = state.matches[2]!
  const next = () => json<{ vacancies: { id: number }[] }>('GET', `/api/jobs/next?count=1&only=${id}&skip=${id}`)
  assert.deepEqual((await next()).vacancies.map(entry => entry.id), [id])
  await json('POST', `/api/jobs/vacancies/${id}/skip`, {})
  assert.deepEqual((await next()).vacancies, [])
})

test('wishes saved before a new one existed still work', async t => {
  const { json, db } = await ready(t)
  await db.query("UPDATE applicants SET wishes = wishes - 'exceptCountries'")
  const state = await json<JobsState>('GET', '/api/jobs')
  assert.deepEqual([state.applicant!.wishes.exceptCountries, state.matches.length], [[], 3])
  const without = await json<JobsState>('PUT', '/api/jobs/applicant', { wishes: { ...state.applicant!.wishes, exceptCountries: ['GB'] } })
  assert.ok(without.matches.length < 3 || !without.matches.some(match => match.countries.includes('GB')))
})

test('sending without the person: off until it is turned on, and no other setting touches it', async t => {
  const { json, state } = await ready(t)
  const id = state.matches[0]!.id
  assert.equal(state.applicant!.wishes.autoSend, false)
  const next = (version = '&v=1.4.1') => json<{ autoSend: boolean }>('GET', `/api/jobs/next?count=1${version}`)
  assert.equal((await next()).autoSend, false)
  // Both are saved at the same moment from two pages that do not know of each other.
  await Promise.all([json('PUT', '/api/jobs/applicant', { wishes: { autoSend: true } }), json('PUT', '/api/jobs/applicant', { wishes: { minFit: 80 } })])
  assert.equal((await next()).autoSend, true)
  // An older extension does not have its forms checked, so it only fills them in.
  assert.deepEqual([(await next('')).autoSend, (await next('&v=1.4.0')).autoSend, (await next('&v=1.10.0')).autoSend], [false, false, true])
  const { wishes } = (await json<JobsState>('GET', '/api/jobs')).applicant!
  assert.deepEqual([wishes.minFit, wishes.autoSend, wishes.hideFaang], [80, true, true])
  assert.equal((await json<Application>('POST', `/api/jobs/vacancies/${id}/sent`, { answers: [{ question: 'Name', answer: 'Aziz' }], auto: true })).auto, true)
})

test('answers: a short fact that the AI took from the CV is marked, a letter is not', async t => {
  const { json, state } = await ready(t, [text(JSON.stringify({ answers: [{ n: 0, answer: ['3'] }, { n: 1, answer: ['I build services.'] }, { n: 2, answer: [] }] }))])
  const field = (id: string, label: string, type: string) => ({ id, label, type, options: [], required: true })
  const reply = await json<{ answers: Record<string, string[]>; guessed: string[] }>('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/answers`, { fields: [field('mail', 'Email', 'text'), field('years', 'Years of experience with Node.js', 'text'), field('why', 'Why us?', 'long'), field('other', 'Something the CV does not say', 'text')] })
  assert.deepEqual(reply.guessed, ['years'])
  assert.deepEqual(Object.keys(reply.answers).sort(), ['mail', 'why', 'years'])
})

test('the check: a form is compared with the CV, and contradictions in the details stop the sending without the person', async t => {
  const { call, json, state } = await ready(t), { id } = state.matches[0]!
  const check = (question: string, answer: string) => json<{ remarks: Remark[] }>('POST', `/api/jobs/vacancies/${id}/check`, { answers: [{ question: 'Name', answer: 'Aziz Karimov' }, { question, answer }] })
  assert.deepEqual((await check('Email', 'aziz.karimov@example.com')).remarks, [])
  assert.deepEqual((await check('Email', 'other@example.com')).remarks, [{ index: 1, code: 'contact', words: 'other@example.com' }])
  assert.deepEqual((await check('Why us?', 'I have led Kubernetes migrations for nine years and would like to continue this at your company.')).remarks.map(({ code, words }) => [code, words]), [['claim', 'nine years, Kubernetes']])
  assert.equal((await call('POST', '/api/jobs/vacancies/999999/check', { answers: [] })).status, 404)

  // Only another country is named as open, although the person works in Korea.
  const change = (facts: object) => json<JobsState>('PUT', '/api/jobs/applicant', { facts: { ...state.applicant!.facts, company: 'Example Mobility', ...facts }, wishes: { autoSend: true } })
  const next = () => json<{ autoSend: boolean }>('GET', '/api/jobs/next?count=1&v=1.4.1')
  const wrong = await change({ authorizedIn: ['AE'] }), permit = wrong.problems.find(problem => problem.code === 'permit')!
  assert.deepEqual([permit, (await next()).autoSend], [{ code: 'permit', home: 'KR', citizen: null, given: ['AE'] }, false])
  const kept = await change({ authorizedIn: ['AE'], confirmed: [signature(permit)] })
  assert.deepEqual([kept.problems.some(problem => problem.code === 'permit'), (await next()).autoSend], [false, true])
})

test('a mistake that went out is shown on its application', async t => {
  const { json, state } = await ready(t)
  await json('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/sent`, { answers: [{ question: 'Name', answer: 'Aziz Karimov' }, { question: 'Expected salary', answer: '0' }] })
  await json('POST', `/api/jobs/vacancies/${state.matches[1]!.id}/sent`, { answers: [{ question: 'Name', answer: 'Aziz Karimov' }] })
  const { applications, problems, learned } = await json<JobsState>('GET', '/api/jobs')
  assert.deepEqual(applications.map(entry => entry.remarks).sort((a, b) => a.length - b.length), [[], [{ index: 1, code: 'salary', words: '0' }]])
  assert.deepEqual([problems.find(problem => problem.code === 'salary'), learned], [{ code: 'salary', zeros: 1 }, {}])
})

test('remembered answers can be corrected and forgotten', async t => {
  const { call, json, state } = await ready(t)
  await json('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/sent`, { answers: [], typed: [{ question: 'What is your nationality?', answer: 'Uzbek' }, { question: 'Do you have a driving licence?', answer: 'No' }, { question: 'Expected salary', answer: '0' }] })
  const { learned } = await json<JobsState>('GET', '/api/jobs'), [first, second] = Object.keys(learned).sort() as [string, string]
  assert.deepEqual(Object.values(learned).sort(), ['No', 'Uzbek'])
  assert.deepEqual((await json<JobsState>('PUT', '/api/jobs/learned', { question: first, answer: ' Yes ' })).learned, { ...learned, [first]: 'Yes' })
  assert.deepEqual((await json<JobsState>('PUT', '/api/jobs/learned', { question: first, answer: null })).learned, { [second]: learned[second] })
  assert.equal((await call('PUT', '/api/jobs/learned', { question: first, answer: 'x' })).status, 404)
  assert.equal((await call('PUT', '/api/jobs/learned', { question: second, answer: '' })).status, 400)
})

test('a text of the AI that claims more than the CV: a second attempt, then the person decides', async t => {
  const letter = (words: string) => text(JSON.stringify({ answers: [{ n: 0, answer: [words] }] })), fields = [{ id: 'why', label: 'Why us?', type: 'long', options: [], required: true }]
  const good = 'I build Node.js services with PostgreSQL at Example Mobility.', bad = 'I ran Kubernetes for 12 years.'
  const { json, state } = await ready(t, [letter(bad), letter(good), letter(bad), letter(bad)])
  const ask = () => json<{ answers: Record<string, string[]>; guessed: string[] }>('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/answers`, { fields })
  assert.deepEqual(await ask().then(({ answers, guessed }) => [answers.why, guessed]), [[good], []])
  assert.deepEqual(await ask().then(({ answers, guessed }) => [answers.why, guessed]), [[bad], ['why']])
})

test('a city that was read as the name of the country is read again', async t => {
  const { json, db } = await ready(t)
  await db.query("UPDATE applicants SET contacts = jsonb_set(contacts, '{city}', '\"South Korea\"')")
  assert.equal((await json<JobsState>('GET', '/api/jobs')).applicant!.contacts.city, 'Seoul')
})

test('a hidden company never gets the CV, not even by its direct address', async t => {
  const { call, json, db, state } = await ready(t)
  const [google] = await db.query<{ id: number }>(`INSERT INTO vacancies (source, board, external_id, company, title, location, url, form_url, role, skills, countries, limits, remote, body)
    VALUES ('greenhouse','x','1','Google','Backend Engineer','Seoul','https://a.test','https://a.test','backend','{Node.js,PostgreSQL,Docker}','{KR}','{}',false,'') RETURNING id`)
  for (const what of ['sent', 'answers']) assert.equal((await call('POST', `/api/jobs/vacancies/${google!.id}/${what}`, { answers: [], fields: [] })).status, 403)
  // Turning the filter off is the person's decision and works at once.
  const mine = about(state.applicant!)
  const open = await json<JobsState>('PUT', '/api/jobs/applicant', { ...mine, wishes: { ...mine.wishes, hideFaang: false, hidden: ['GitLab'] } })
  assert.equal(open.applicant!.wishes.hideFaang, false)
  assert.equal((await call('POST', `/api/jobs/vacancies/${google!.id}/sent`, { answers: [] })).status, 201)
  assert.ok(!open.matches.some(match => match.company === 'GitLab'))
})

test('facts from the CV fill only empty fields', async t => {
  const { json, call, state } = await ready(t, [text({ company: 'Example Mobility', title: 'Backend Developer', since: 'June 2024', school: 'Example University', degree: "Bachelor's Degree", discipline: '[private]' })])
  await call('PUT', '/api/jobs/applicant', { ...about(state.applicant!), facts: { ...state.applicant!.facts, title: 'Tech Lead' } })
  const { applicant } = await json<JobsState>('POST', '/api/jobs/cv/facts')
  const { company, title, since, school, discipline } = applicant!.facts
  assert.deepEqual({ company, title, since, school, discipline }, { company: 'Example Mobility', title: 'Tech Lead', since: '', school: 'Example University', discipline: '' })
})

test('accounts do not see each other, the timer of the host works without a login', async t => {
  const { app, db } = await setup(t, [], { login: true, vacancies: fakeBoards({}) })
  const accounts = new Accounts(db)
  const cookies: string[] = []
  for (const login of ['first', 'second']) {
    const { password } = (await accounts.create(login))!
    const response = await app.request('http://localhost/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ login, password }) })
    cookies.push(response.headers.get('set-cookie')!.split(';')[0]!)
  }
  const call = (who: number | null, method: string, path: string, body?: unknown) => app.request(`http://localhost/api${path}`, { method, headers: { 'content-type': 'application/json', ...(who === null ? {} : { cookie: cookies[who]! }) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  assert.equal((await call(0, 'PUT', '/jobs/cv', cv)).status, 200)
  const { id } = await (await call(0, 'POST', '/jobs/applications', { company: 'A', title: 'B' })).json() as Application
  assert.equal((await call(1, 'GET', '/jobs/cv')).status, 404)
  const other = await (await call(1, 'GET', '/jobs')).json() as JobsState
  assert.deepEqual([other.applicant, other.applications.length], [null, 0])
  assert.equal((await call(1, 'PUT', `/jobs/applications/${id}`, { status: 'offer', note: '' })).status, 404)
  for (const [method, path] of [['GET', '/jobs'], ['GET', '/jobs/cv'], ['GET', '/jobs/next'], ['PUT', '/jobs/cv']] as const) assert.equal((await call(null, method, path, method === 'GET' ? undefined : cv)).status, 401, path)
  assert.equal((await call(null, 'GET', '/cron/vacancies')).status, 202)
})

test('deleting the CV removes everything read from it and keeps the list of applications', async t => {
  const { db, json, state } = await ready(t)
  await json('POST', `/api/jobs/vacancies/${state.matches[0]!.id}/sent`, { answers: [] })
  const left = await json<JobsState>('POST', '/api/jobs/cv/delete')
  assert.deepEqual([left.applicant, left.matches.length, left.applications.length], [null, 0, 1])
  assert.equal((await db.query('SELECT user_id FROM applicants')).length, 0)
})

test('answers follow the CV: optional questions too, but a short one only with a proof', async t => {
  const reply = text({ answers: [
    { n: 0, answer: ['TypeScript, Python'], quote: 'JavaScript, TypeScript, Python' }, { n: 1, answer: ['Bachelors (BSc)'], quote: 'Bachelor of Computer Science' },
    { n: 2, answer: ['5'], quote: 'Kubernetes for five years' }, { n: 3, answer: ['Node.js services like yours are what I build.'], quote: '' }, { n: 4, answer: ['Redis', 'Docker'], quote: 'Redis cache, Docker on AWS' },
  ] })
  const { json, requests, state } = await ready(t, [reply, reply])
  const path = `/api/jobs/vacancies/${state.matches[0]!.id}/answers`
  const field = (id: string, label: string, type: string, options: string[] = [], required = false) => ({ id, label, type, options, required })
  const fields = [field('languages', 'Which programming languages do you use?', 'text'), field('degree', 'Degree', 'one', ['High school', 'Bachelors (BSc)']), field('k8s', 'Years with Kubernetes', 'text'), field('why', 'Why do you want to join?', 'long'), field('tools', 'Tools you know', 'many', ['Redis', 'Docker', 'Scala']), field('news', 'Send me news', 'tick', ['yes']), field('gender', 'Gender', 'text')]
  const seen = await json<{ answers: Record<string, string[]>; guessed: string[] }>('POST', path, { fields, alone: false })
  assert.deepEqual(seen.answers, { languages: ['TypeScript, Python'], degree: ['Bachelors (BSc)'], why: ['Node.js services like yours are what I build.'], tools: ['Redis', 'Docker'] })
  // Whoever sends the form sees which short answers come from the AI.
  assert.deepEqual(seen.guessed.sort(), ['degree', 'languages', 'tools'])
  assert.doesNotMatch(JSON.stringify(requests), /Gender|Send me news/)
  // Nobody looks at this form, so an optional short answer stays empty and does not hold the form back.
  await json('POST', path, { fields, alone: true })
  const asked = JSON.stringify(requests.at(-1))
  assert.match(asked, /Why do you want to join/)
  assert.doesNotMatch(asked, /Years with Kubernetes|Tools you know/)
})

test('a newer CV replaces what the older one said, and nothing that was corrected by hand', async t => {
  const said = { company: 'Example Mobility', title: 'Backend Developer', since: '2024-06', school: 'Example University', degree: "Bachelor's Degree", discipline: 'Computer Science' }
  const { json, state } = await ready(t, [text(said), text({ ...said, company: 'New Bank', title: 'Senior Developer', since: '2026-01', school: '' })])
  assert.equal((await json<JobsState>('POST', '/api/jobs/cv/facts')).applicant!.facts.company, 'Example Mobility')
  const { applicant } = await json<JobsState>('GET', '/api/jobs')
  await json('PUT', '/api/jobs/applicant', { facts: { ...applicant!.facts, title: 'Tech Lead', visa: 'E-7' } })
  const moved = await json<JobsState>('PUT', '/api/jobs/cv', { name: 'new.txt', data: base64(CV.replace('+82 10-1234-5678', '+82 10-8888-7777')) })
  assert.notEqual(moved.applicant!.contacts.phone, state.applicant!.contacts.phone)
  assert.match(moved.applicant!.contacts.phone.replace(/\D/g, ''), /1088887777$/)
  const { company, title, since, school, visa } = (await json<JobsState>('POST', '/api/jobs/cv/facts')).applicant!.facts
  assert.deepEqual({ company, title, since, school, visa }, { company: 'New Bank', title: 'Tech Lead', since: '2026-01', school: 'Example University', visa: 'E-7' })
  assert.ok(!('factsRead' in moved.applicant!))
})

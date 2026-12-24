import type { Hono } from 'hono'
import { z } from 'zod'
import { APPLICATION_STATUSES, CHECKS_FROM, contactsIn, DEFAULT_WISHES, EMPTY_FACTS, FIELD_TYPES, fitOf, isHidden, isNamed, isOlder, missingFacts, profileIn, REGIONS, ROLES, SKILLS, stopsSending } from '../../shared/jobs.ts'
import type { Account } from '../../shared/types.ts'
import type { Ai } from '../ai/client.ts'
import { answerForm, factsIn, toLearn } from './answers.ts'
import { CV_LIMIT_BYTES, kindOf, MIME, readCv } from './cv.ts'
import { reviewAnswers } from './review.ts'
import type { JobStore } from './store.ts'

const short = z.string().trim().max(200)
const webAddress = z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)])
const about = z.object({
  contacts: z.object({ firstName: short, lastName: short, email: z.union([z.literal(''), z.email()]), phone: short, city: short, country: short, linkedin: webAddress, github: webAddress, website: webAddress }),
  profile: z.object({ roles: z.array(z.enum(ROLES)).min(1).max(ROLES.length), skills: z.array(z.string().refine(name => SKILLS.includes(name))).max(SKILLS.length), years: z.number().min(0).max(40), languages: z.array(short).max(20) }),
  facts: z.object({
    authorizedIn: z.array(z.string().regex(/^[A-Z]{2}$/)).max(60).nullable(), visa: short, salary: short, startDate: short, /** A page opened before an update does not send these: they stay as they are. */ currentSalary: short.optional(), source: short.optional(), relocate: z.enum(['', 'yes', 'no']),
    company: short, title: short, since: z.string().regex(/^(\d{4}-\d{2})?$/), school: short, degree: short, discipline: short, privacy: z.boolean(), confirmed: z.array(z.string().max(2000)).max(40).default([]),
  }),
  wishes: z.object({ regions: z.array(z.enum(REGIONS)).max(REGIONS.length), roles: z.array(z.enum(ROLES)).max(ROLES.length), minFit: z.number().int().min(40).max(100), perDay: z.number().int().min(1).max(200), perCompany: z.number().int().min(1).max(20), hideFaang: z.boolean(), hidden: z.array(short).max(300), exceptCountries: z.array(z.string().regex(/^[A-Z]{2}$/)).max(60), autoSend: z.boolean() }).partial(),
})
const pairs = z.array(z.object({ question: z.string().max(2000), answer: z.string().max(20_000) })).max(150).refine(list => list.reduce((sum, pair) => sum + pair.answer.length, 0) <= 100_000)

export interface JobRoutesDeps { jobs: JobStore; ai: Ai; keepAlive: (work: Promise<unknown>) => void; aiFailure: (error: unknown) => { body: { error: string }; status: 402 | 422 | 429 | 502 | 503 }; toId: (text: string) => number | null }

export function jobRoutes(app: Hono<{ Variables: { account: Account } }>, { jobs, ai, keepAlive, aiFailure, toId }: JobRoutesDeps) {
  const refresh = () => keepAlive(jobs.refresh().catch(error => console.error(error)))
  // Called by the timer of the host. It only repeats what opening the page does, and does nothing when the vacancies are fresh.
  app.get('/api/cron/vacancies', async c => { refresh(); return c.json({ ok: true }, 202) })

  app.get('/api/jobs', async c => {
    if (await jobs.isStale()) refresh()
    return c.json(await jobs.overview(c.var.account.id))
  })
  app.get('/api/jobs/applied', async c => c.json(await jobs.applied(c.var.account.id)))
  app.get('/api/jobs/news', async c => {
    const { since } = z.object({ since: z.iso.datetime() }).parse(c.req.query())
    if (await jobs.isStale()) refresh()
    return c.json(await jobs.news(c.var.account.id, since))
  })

  // ---- CV ----
  app.put('/api/jobs/cv', async c => {
    const body = z.object({ name: z.string().trim().min(1).max(150), data: z.base64().max(Math.ceil(CV_LIMIT_BYTES * 4 / 3) + 4) }).parse(await c.req.json())
    const file = new Uint8Array(Buffer.from(body.data, 'base64'))
    const kind = kindOf(file, body.name)
    if (!kind) return c.json({ error: 'cv_type' }, 400)
    // A damaged file makes the reader fail; a scanned page has no letters in it.
    const text = await readCv(file, kind).catch(() => '')
    if (text.length < 100) return c.json({ error: 'cv_unreadable' }, 422)
    const old = await jobs.applicant(c.var.account.id)
    const found = contactsIn(text)
    // The newest CV counts. Only what the person has corrected by hand stays.
    const before = old && contactsIn(old.cvText)
    const contacts = old && before ? Object.fromEntries((Object.keys(found) as (keyof typeof found)[]).map(field => [field, old.contacts[field] === before[field] ? found[field] || old.contacts[field] : old.contacts[field] || found[field]])) as unknown as typeof found : found
    await jobs.saveCv(c.var.account.id, { name: body.name, base64: body.data, text }, { contacts, profile: profileIn(text), facts: old?.facts ?? EMPTY_FACTS, wishes: old?.wishes ?? DEFAULT_WISHES })
    return c.json(await jobs.overview(c.var.account.id))
  })
  /** Work and education for the forms. What the person has written there stays; what an older CV said does not. */
  app.post('/api/jobs/cv/facts', async c => {
    const person = await jobs.applicant(c.var.account.id)
    if (!person) return c.json({ error: 'no_cv' }, 409)
    if (!isNamed(person.contacts)) return c.json({ error: 'no_facts' }, 409)
    try {
      const found = await factsIn(ai.for(c.var.account), person, c.req.raw.signal)
      // The AI takes some seconds; what the person has changed meanwhile counts.
      const { facts, factsRead } = await jobs.applicant(c.var.account.id) ?? person
      const read = Object.fromEntries(Object.entries(found).filter(([, value]) => value))
      await jobs.saveRead(c.var.account.id, Object.fromEntries(Object.entries(read).filter(([field]) => { const own = facts[field as keyof typeof found]; return !own || own === factsRead[field] })), read)
    } catch (error) { const { body, status } = aiFailure(error); return c.json(body, status) }
    return c.json(await jobs.overview(c.var.account.id))
  })
  app.get('/api/jobs/cv', async c => {
    const cv = await jobs.cvFile(c.var.account.id)
    if (!cv) return c.json({ error: 'not_found' }, 404)
    const file = Buffer.from(cv.base64, 'base64')
    // Always a download: a file from outside must not run as a page of this site.
    return c.body(new Uint8Array(file), 200, { 'content-type': MIME[kindOf(file, cv.name) ?? 'txt'], 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(cv.name)}`, 'x-content-type-options': 'nosniff' })
  })
  app.post('/api/jobs/cv/delete', async c => { await jobs.forget(c.var.account.id); return c.json(await jobs.overview(c.var.account.id)) })
  app.put('/api/jobs/applicant', async c => {
    const saved = await jobs.saveAbout(c.var.account.id, about.partial().parse(await c.req.json()))
    return saved ? c.json(await jobs.overview(c.var.account.id)) : c.json({ error: 'no_cv' }, 409)
  })

  app.put('/api/jobs/learned', async c => {
    const { question, answer } = z.object({ question: z.string().min(1).max(300), answer: z.string().trim().min(1).max(200).nullable() }).parse(await c.req.json())
    return await jobs.relearn(c.var.account.id, question, answer) ? c.json(await jobs.overview(c.var.account.id)) : c.json({ error: 'not_found' }, 404)
  })

  // ---- For the browser extension ----
  app.get('/api/jobs/next', async c => {
    const query = z.object({ count: z.coerce.number().int().min(1).max(10).default(3), skip: z.string().regex(/^[\d,]*$/).max(4000).default(''), since: z.iso.datetime().optional(), only: z.coerce.number().int().positive().optional(), v: z.string().regex(/^\d+(\.\d+){1,3}$/).default('0.0') }).parse(c.req.query())
    const { applicant, matches, applications, problems } = await jobs.overview(c.var.account.id)
    if (!applicant) return c.json({ error: 'no_cv' }, 409)
    if (missingFacts(applicant).length) return c.json({ error: 'no_facts' }, 409)
    const open = new Set(query.skip.split(',').filter(Boolean).map(Number))
    const next = matches.filter(match => (query.only ? match.id === query.only : !open.has(match.id))).slice(0, query.count)
    const forms = await Promise.all(next.map(match => jobs.vacancy(match.id)))
    return c.json({
      vacancies: forms.flatMap(form => (form ? [{ id: form.id, company: form.company, title: form.title, formUrl: form.formUrl }] : [])),
      sent: applications.filter(entry => entry.status !== 'skipped' && (!query.since || entry.appliedAt >= query.since)).length, perDay: applicant.wishes.perDay,
      // Nothing goes out without a look while the details contradict each other, or from an extension that does not have its forms checked.
      autoSend: applicant.wishes.autoSend && !problems.some(stopsSending) && !isOlder(query.v, CHECKS_FROM),
    })
  })
  /** The vacancy and the person, when an application may be written at all. */
  const open = async (userId: number, id: string) => {
    const own = toId(id)
    const [person, vacancy] = await Promise.all([jobs.applicant(userId), own === null ? null : jobs.vacancy(own)])
    if (!vacancy) return { error: 'not_found', status: 404 } as const
    if (!person) return { error: 'no_cv', status: 409 } as const
    // The filter also holds here, so a hidden company never gets the CV by accident.
    return isHidden(person.wishes, vacancy.company) ? { error: 'hidden_company', status: 403 } as const : { person, vacancy }
  }
  app.post('/api/jobs/vacancies/:id/answers', async c => {
    // Older versions of the extension do not say whether somebody looks at the form.
    const { fields, alone } = z.object({ fields: z.array(z.object({ id: z.string().min(1).max(300), label: z.string().max(2000), type: z.enum(FIELD_TYPES), options: z.array(z.string().max(500)).max(400), required: z.boolean(), format: z.enum(['date', 'number']).optional() })).max(150), alone: z.boolean().optional() }).parse(await c.req.json())
    const found = await open(c.var.account.id, c.req.param('id'))
    if ('error' in found) return c.json({ error: found.error }, found.status)
    const { answers, guessed, error } = await answerForm(ai.for(c.var.account), fields, found.person, found.vacancy, { alone: alone ?? found.person.wishes.autoSend, signal: c.req.raw.signal })
    return c.json({ answers, guessed, error: error ? aiFailure(error).body.error : null })
  })
  /** The second look at a form, with everything that really stands in its fields. */
  app.post('/api/jobs/vacancies/:id/check', async c => {
    const { answers } = z.object({ answers: pairs }).parse(await c.req.json())
    const found = await open(c.var.account.id, c.req.param('id'))
    return 'error' in found ? c.json({ error: found.error }, found.status) : c.json({ remarks: reviewAnswers(answers, found.person, found.vacancy) })
  })
  app.post('/api/jobs/vacancies/:id/sent', async c => {
    const body = z.object({ answers: pairs, typed: pairs.default([]), auto: z.boolean().default(false) }).parse(await c.req.json())
    const found = await open(c.var.account.id, c.req.param('id'))
    if ('error' in found) return c.json({ error: found.error }, found.status)
    const { person, vacancy } = found
    await jobs.learn(c.var.account.id, toLearn(body.typed, person, vacancy))
    const { application, changed } = await jobs.record(c.var.account.id, { vacancyId: vacancy.id, company: vacancy.company, title: vacancy.title, location: vacancy.location, url: vacancy.url, status: 'applied', fit: fitOf(person.profile, person.facts, vacancy).score, cvName: person.cvName, answers: body.answers, auto: body.auto })
    return c.json(application, changed ? 201 : 200)
  })
  app.post('/api/jobs/vacancies/:id/skip', async c => {
    const own = toId(c.req.param('id')), vacancy = own === null ? null : await jobs.vacancy(own)
    if (!vacancy) return c.json({ error: 'not_found' }, 404)
    const { application } = await jobs.record(c.var.account.id, { vacancyId: vacancy.id, company: vacancy.company, title: vacancy.title, location: vacancy.location, url: vacancy.url, status: 'skipped', fit: null, cvName: '', answers: [] })
    return c.json(application)
  })

  // ---- Applications ----
  app.post('/api/jobs/applications', async c => {
    const body = z.object({ company: short.min(1), title: short.min(1), url: webAddress.default('') }).parse(await c.req.json())
    const { application } = await jobs.record(c.var.account.id, { vacancyId: null, location: '', status: 'applied', fit: null, cvName: '', answers: [], ...body })
    return c.json(application, 201)
  })
  app.post('/api/jobs/applications/:id/delete', async c => {
    const id = toId(c.req.param('id'))
    return id !== null && await jobs.unmark(c.var.account.id, id) ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
  })
  app.put('/api/jobs/applications/:id', async c => {
    const body = z.object({ status: z.enum(APPLICATION_STATUSES).nullable().default(null), note: z.string().trim().max(2000).nullable().default(null), interviewOn: z.union([z.literal(''), z.iso.date()]).nullable().default(null) }).parse(await c.req.json())
    const id = toId(c.req.param('id')), changed = id === null ? null : await jobs.change(c.var.account.id, id, body.status, body.note, body.interviewOn)
    return changed ? c.json(changed) : c.json({ error: 'not_found' }, 404)
  })
}

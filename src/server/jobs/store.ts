import type { Applicant, Application, ApplicationStatus, Applied, Facts, JobNews, JobsState, Vacancy, VacancyRole, Wishes } from '../../shared/jobs.ts'
import { contactsIn, DEFAULT_WISHES, EMPTY_FACTS, fitOf, FRESH_DAYS, isCountry, matchAll, relatedRoles, rolesOf, RULES } from '../../shared/jobs.ts'
import type { Db } from '../db.ts'
import { BOARDS } from './boards.ts'
import { problemsOf, reviewAnswers } from './review.ts'
import { describeFound, readBoard, readTexts, type Fetch } from './sources.ts'

interface VacancyRow { id: number; company: string; title: string; location: string; url: string; role: Vacancy['role']; years: number | null; skills: string[]; countries: string[]; limits: string[]; remote: boolean; visa_help: boolean; posted_at: string | null }
interface ApplicantRow extends Pick<Applicant, 'contacts' | 'profile' | 'facts' | 'wishes'> { learned: Record<string, string>; facts_read: Record<string, string>; cv_name: string; cv_text: string; updated_at: string }
interface ApplicationRow { id: number; auto: boolean; vacancy_id: number | null; company: string; title: string; location: string; url: string; status: ApplicationStatus; fit: number | null; cv_name: string; answers: Application['answers']; note: string; applied_at: string; status_at: string; interview_on: string }
export interface OpenVacancy extends Vacancy { formUrl: string; body: string; board: string }

const toVacancy = (row: VacancyRow): Vacancy => ({ id: row.id, company: row.company, title: row.title, location: row.location, url: row.url, role: row.role, years: row.years, skills: row.skills, countries: row.countries, limits: row.limits, remote: row.remote, visaHelp: row.visa_help, postedAt: row.posted_at })
const COLUMNS = 'id, company, title, location, url, role, years, skills, countries, limits, remote, visa_help, posted_at'
const BODY_LIMIT = 4000
const STALE_HOURS = 6
const CACHE_MS = 10 * 60_000

export class JobStore {
  /** Thousands of rows that change a few times per day: not worth reading for every click. */
  /** Open vacancies by profession. The whole list is several megabytes, and most of it is never shown to one person. */
  private readonly open = new Map<string, { at: number; version: string | null; list: Vacancy[]; all: number }>()

  constructor(private readonly db: Db, private readonly get: Fetch | undefined, private readonly boards = BOARDS) {}

  // ---- Vacancies ----
  private async state() {
    const [row] = await this.db.query<{ value: { startedAt: string; updatedAt: string | null; rules?: number } }>("SELECT value FROM settings WHERE key = 'vacancies'")
    return row?.value ?? null
  }
  /** Reads all boards again when the last time was long ago. Only one server does it at a time. */
  async refresh(signal = AbortSignal.timeout(270_000)): Promise<boolean> {
    if (!this.get) return false
    const startedAt = new Date().toISOString()
    const claimed = await this.db.query(`
      INSERT INTO settings (key, value) VALUES ('vacancies', jsonb_build_object('startedAt', $1::text, 'updatedAt', NULL))
      ON CONFLICT (key) DO UPDATE SET value = settings.value || jsonb_build_object('startedAt', $1::text)
      WHERE (settings.value->>'startedAt')::timestamptz < now() - interval '6 minutes'
        AND (coalesce((settings.value->>'updatedAt')::timestamptz, 'epoch') < now() - $2 * interval '1 hour' OR coalesce((settings.value->>'rules')::int, 1) <> $3)
      RETURNING key`, [startedAt, STALE_HOURS, RULES])
    if (!claimed.length) return false
    const queue = [...this.boards]
    const work = async () => {
      for (let board = queue.shift(); board; board = queue.shift()) {
        // A company that moved elsewhere or does not answer keeps its old vacancies until the next time.
        await this.readOne(board, signal).catch(error => console.error(`Vacancies of ${board!.company} were not read: ${(error as Error).message}`))
      }
    }
    await Promise.all(Array.from({ length: 12 }, work))
    await this.db.query("UPDATE settings SET value = value || jsonb_build_object('updatedAt', $1::text, 'rules', $2::int) WHERE key = 'vacancies'", [new Date().toISOString(), RULES])
    return true
  }
  private async readOne({ source, board, company }: (typeof BOARDS)[number], signal: AbortSignal) {
    const found = await readBoard(source, board, this.get!, signal)
    // What was read by older rules is read again.
    const known = new Set((await this.db.query<{ external_id: string }>('SELECT external_id FROM vacancies WHERE source = $1 AND board = $2 AND NOT closed AND rules = $3', [source, board, RULES])).map(row => row.external_id))
    const fresh = found.filter(entry => !known.has(entry.externalId))
    const asked = fresh.filter(entry => entry.text === null).map(entry => entry.externalId)
    const texts = asked.length ? await readTexts(board, asked, this.get!, signal) : new Map<string, string>()
    const rows = fresh.flatMap(entry => {
      const text = entry.text ?? texts.get(entry.externalId)
      // Without its text a vacancy would look as if it asked for nothing. It is asked for again next time.
      if (text === undefined) return []
      const about = describeFound(entry, text)
      return about && entry.formUrl ? [{ external_id: entry.externalId, title: entry.title.trim(), location: entry.location, url: entry.url || entry.formUrl, form_url: entry.formUrl, posted_at: entry.postedAt, body: text.slice(0, BODY_LIMIT), ...about }] : []
    })
    // PostgreSQL takes neither an empty character nor half of an emoji, which is what cutting a text can leave.
    const clean = (_: string, value: unknown) => (typeof value === 'string' ? value.replaceAll('\0', '').toWellFormed().trim() : value)
    if (rows.length) {
      await this.db.query(`
        INSERT INTO vacancies (source, board, company, rules, external_id, title, location, url, form_url, posted_at, body, role, years, skills, countries, limits, remote, visa_help)
        SELECT $1, $2, $3, $5, x.external_id, x.title, x.location, x.url, x.form_url, x.posted_at, x.body, x.role, x.years, x.skills, x.countries, x.limits, x.remote, x.visa_help
        FROM jsonb_to_recordset($4::jsonb) AS x(external_id text, title text, location text, url text, form_url text, posted_at timestamptz, body text, role text, years integer, skills text[], countries text[], limits text[], remote boolean, visa_help boolean)
        ON CONFLICT (source, board, external_id) DO UPDATE SET closed = false, rules = excluded.rules, company = excluded.company, title = excluded.title, location = excluded.location, url = excluded.url, form_url = excluded.form_url, posted_at = excluded.posted_at, body = excluded.body,
          role = excluded.role, years = excluded.years, skills = excluded.skills, countries = excluded.countries, limits = excluded.limits, remote = excluded.remote, visa_help = excluded.visa_help`, [source, board, company, JSON.stringify(rows, clean), RULES])
    }
    // Kept as a mark, so the same vacancy is recognised when it comes back.
    await this.db.query("UPDATE vacancies SET closed = true, body = '' WHERE source = $1 AND board = $2 AND NOT closed AND NOT (external_id = ANY($3))", [source, board, found.map(entry => entry.externalId)])
  }
  private async vacancies(version: string | null, roles: VacancyRole[]) {
    for (const [key, entry] of this.open) if (entry.version !== version || Date.now() - entry.at >= CACHE_MS) this.open.delete(key)
    const key = roles.join(), kept = this.open.get(key)
    if (kept) return kept
    const [rows, [count]] = await Promise.all([
      this.db.query<VacancyRow>(`SELECT ${COLUMNS} FROM vacancies WHERE NOT closed AND role = ANY($1)`, [roles]),
      this.db.query<{ all: number }>('SELECT count(*)::int AS all FROM vacancies WHERE NOT closed'),
    ])
    const entry = { at: Date.now(), version, list: rows.map(toVacancy), all: count!.all }
    this.open.set(key, entry)
    return entry
  }
  async vacancy(id: number): Promise<OpenVacancy | null> {
    const [row] = await this.db.query<VacancyRow & { form_url: string; body: string; board: string }>(`SELECT ${COLUMNS}, form_url, body, board FROM vacancies WHERE id = $1`, [id])
    return row ? { ...toVacancy(row), formUrl: row.form_url, body: row.body, board: row.board } : null
  }

  // ---- The person ----
  async applicant(userId: number): Promise<(Applicant & { learned: Record<string, string>; cvText: string; factsRead: Record<string, string> }) | null> {
    const [row] = await this.db.query<ApplicantRow>('SELECT contacts, profile, facts, facts_read, wishes, learned, cv_name, cv_text, updated_at FROM applicants WHERE user_id = $1', [userId])
    if (!row) return null
    // An older reading of the CV took "South Korea, Suwon" for a city with the name of the country.
    const contacts = isCountry(row.contacts.city) ? { ...row.contacts, city: contactsIn(row.cv_text).city } : row.contacts
    return { contacts, profile: row.profile, facts: { ...EMPTY_FACTS, ...row.facts }, wishes: { ...DEFAULT_WISHES, ...row.wishes }, learned: row.learned, factsRead: row.facts_read, cvName: row.cv_name, cvText: row.cv_text, updatedAt: row.updated_at }
  }
  async cvFile(userId: number) {
    const [row] = await this.db.query<{ cv_name: string; cv_file: string }>('SELECT cv_name, cv_file FROM applicants WHERE user_id = $1', [userId])
    return row ? { name: row.cv_name, base64: row.cv_file } : null
  }
  async saveCv(userId: number, cv: { name: string; base64: string; text: string }, about: Pick<Applicant, 'contacts' | 'profile' | 'facts' | 'wishes'>) {
    await this.db.query(`
      INSERT INTO applicants (user_id, contacts, profile, facts, wishes, cv_name, cv_file, cv_text) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (user_id) DO UPDATE SET contacts = $2, profile = $3, facts = $4, wishes = $5, cv_name = $6, cv_file = $7, cv_text = $8, updated_at = now()`,
    [userId, JSON.stringify(about.contacts), JSON.stringify(about.profile), JSON.stringify(about.facts), JSON.stringify(about.wishes), cv.name, cv.base64, cv.text])
  }
  /** Parts that are not given stay as they are, so two changes at the same moment do not undo each other. The same holds for every single wish and fact. */
  async saveAbout(userId: number, about: { [Part in 'contacts' | 'profile']?: Applicant[Part] | undefined } & { facts?: { [Fact in keyof Facts]?: Facts[Fact] | undefined } | undefined } & { wishes?: { [Wish in keyof Wishes]?: Wishes[Wish] | undefined } | undefined }) {
    const part = (value: unknown) => (value === undefined ? null : JSON.stringify(value))
    return (await this.db.query("UPDATE applicants SET contacts = coalesce($2::jsonb, contacts), profile = coalesce($3::jsonb, profile), facts = facts || coalesce($4::jsonb, '{}'), wishes = wishes || coalesce($5::jsonb, '{}'), updated_at = now() WHERE user_id = $1 RETURNING user_id",
      [userId, part(about.contacts), part(about.profile), part(about.facts), part(about.wishes)])).length > 0
  }
  /** `facts`: what changes in the details; `read`: everything the CV says, to recognise it later. */
  async saveRead(userId: number, facts: Record<string, string>, read: Record<string, string>) {
    await this.db.query('UPDATE applicants SET facts = facts || $2::jsonb, facts_read = facts_read || $3::jsonb WHERE user_id = $1', [userId, JSON.stringify(facts), JSON.stringify(read)])
  }
  async learn(userId: number, answers: Record<string, string>) {
    if (Object.keys(answers).length) await this.db.query('UPDATE applicants SET learned = learned || $2::jsonb WHERE user_id = $1', [userId, JSON.stringify(answers)])
  }
  /** A remembered answer that the person has corrected, or does not want to give again. */
  async relearn(userId: number, question: string, answer: string | null) {
    return (await this.db.query(answer === null ? 'UPDATE applicants SET learned = learned - $2::text WHERE user_id = $1 AND learned ? $2::text RETURNING user_id' : 'UPDATE applicants SET learned = jsonb_set(learned, ARRAY[$2::text], to_jsonb($3::text)) WHERE user_id = $1 AND learned ? $2::text RETURNING user_id', answer === null ? [userId, question] : [userId, question, answer])).length > 0
  }
  /** The CV with everything read from it. The list of sent applications stays. */
  async forget(userId: number) {
    await this.db.query('DELETE FROM applicants WHERE user_id = $1', [userId])
  }

  // ---- Applications ----
  async applications(userId: number, id: number | null = null): Promise<Application[]> {
    const rows = await this.db.query<ApplicationRow>('SELECT * FROM applications WHERE user_id = $1 AND ($2::int IS NULL OR id = $2) ORDER BY applied_at DESC, id DESC', [userId, id])
    return rows.map(row => ({ id: row.id, vacancyId: row.vacancy_id, company: row.company, title: row.title, location: row.location, url: row.url, status: row.status, fit: row.fit, cvName: row.cv_name, answers: row.answers, note: row.note, appliedAt: row.applied_at, statusAt: row.status_at, interviewOn: row.interview_on, auto: row.auto, remarks: [] }))
  }
  /** `changed`: false when this vacancy had already been sent; the first record of what was sent is never overwritten. */
  async record(userId: number, entry: Pick<Application, 'vacancyId' | 'company' | 'title' | 'location' | 'url' | 'status' | 'fit' | 'cvName' | 'answers'> & { auto?: boolean }): Promise<{ application: Application; changed: boolean }> {
    const [row] = await this.db.query<{ id: number }>(`
      INSERT INTO applications (user_id, vacancy_id, company, title, location, url, status, fit, cv_name, answers, auto) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      ON CONFLICT (user_id, vacancy_id) DO UPDATE SET status = $7, cv_name = $9, answers = $10, auto = $11, applied_at = now(), status_at = now() WHERE applications.status = 'skipped' AND $7 <> 'skipped'
      RETURNING id`, [userId, entry.vacancyId, entry.company, entry.title, entry.location, entry.url, entry.status, entry.fit, entry.cvName, JSON.stringify(entry.answers), entry.auto ?? false])
    const id = row?.id ?? (await this.db.query<{ id: number }>('SELECT id FROM applications WHERE user_id = $1 AND vacancy_id = $2', [userId, entry.vacancyId]))[0]!.id
    return { application: (await this.applications(userId, id))[0]!, changed: Boolean(row) }
  }
  /** Only a mark set by hand can be taken back. What was really sent to a company stays in the list. */
  async unmark(userId: number, id: number) {
    return (await this.db.query("DELETE FROM applications WHERE user_id = $1 AND id = $2 AND answers = '[]'::jsonb RETURNING id", [userId, id])).length > 0
  }
  async change(userId: number, id: number, status: ApplicationStatus | null, note: string | null, interviewOn: string | null = null) {
    await this.db.query('UPDATE applications SET status_at = CASE WHEN status = coalesce($3::text, status) THEN status_at ELSE now() END, status = coalesce($3::text, status), note = coalesce($4::text, note), interview_on = coalesce($5::text, interview_on) WHERE user_id = $1 AND id = $2', [userId, id, status, note, interviewOn])
    return (await this.applications(userId, id))[0] ?? null
  }

  // ---- Everything for the page ----
  async overview(userId: number): Promise<JobsState> {
    const [person, applications, state] = await Promise.all([this.applicant(userId), this.applications(userId), this.state()])
    const refreshing = state !== null && Date.now() - Date.parse(state.startedAt) < 6 * 60_000 && Date.parse(state.updatedAt ?? '1970-01-01') < Date.parse(state.startedAt)
    const base = { applications, updatedAt: state?.updatedAt ?? null, refreshing }
    if (!person) return { applicant: null, matches: [], counts: { all: 0, fit: 0, below: 0, blocked: 0, faang: 0 }, problems: [], learned: {}, ...base }
    const { learned, cvText: _text, factsRead: _read, ...applicant } = person
    const { list, all } = await this.vacancies(base.updatedAt, relatedRoles(rolesOf(applicant))), { matches, counts } = matchAll(applicant, list, applications)
    return { applicant, matches, counts: { ...counts, all }, problems: problemsOf(person, applications), learned, ...base, applications: await this.reviewed(person, applications) }
  }
  /** Looks at every form that was sent the way the check looks at a new one. */
  private async reviewed(person: Parameters<typeof reviewAnswers>[1], applications: Application[]): Promise<Application[]> {
    const ids = applications.flatMap(entry => (entry.vacancyId && entry.status !== 'skipped' ? [entry.vacancyId] : []))
    const texts = new Map(ids.length ? (await this.db.query<{ id: number; body: string; countries: string[] }>('SELECT id, body, countries FROM vacancies WHERE id = ANY($1)', [ids])).map(row => [row.id, row]) : [])
    return applications.map(entry => {
      const vacancy = entry.vacancyId === null ? undefined : texts.get(entry.vacancyId)
      if (!vacancy || entry.status === 'skipped') return entry
      // The text of a closed vacancy is gone, and without it a true sentence about the company would look invented.
      const remarks = reviewAnswers(entry.answers, person, { company: entry.company, title: entry.title, countries: vacancy.countries, body: vacancy.body })
      return { ...entry, remarks: vacancy.body ? remarks : remarks.filter(remark => remark.code !== 'claim') }
    })
  }
  /** Where the person has applied, without the answers. A closed vacancy still knows its technologies. */
  async applied(userId: number): Promise<Applied[]> {
    const [person, applications] = await Promise.all([this.applicant(userId), this.applications(userId)])
    const sent = applications.filter(entry => entry.status !== 'skipped'), ids = sent.flatMap(entry => entry.vacancyId ?? [])
    const vacancies = new Map(person && ids.length ? (await this.db.query<Pick<Vacancy, 'id' | 'title' | 'role' | 'years' | 'skills' | 'countries' | 'limits'>>('SELECT id, title, role, years, skills, countries, limits FROM vacancies WHERE id = ANY($1)', [ids])).map(row => [row.id, row]) : [])
    return sent.map(({ id, vacancyId, company, title, url, status, interviewOn, appliedAt }) => {
      const vacancy = vacancies.get(vacancyId ?? 0), { have, lack } = person && vacancy ? fitOf(person.profile, person.facts, vacancy) : { have: [], lack: [] }
      return { id, company, title, url, status, interviewOn, appliedAt, have, lack }
    })
  }
  /** The short version for the first page. `since`: the beginning of the day where the person is. */
  async news(userId: number, since: string): Promise<JobNews> {
    const { applicant, matches, applications } = await this.overview(userId)
    const recent = new Date(Date.now() - FRESH_DAYS * 86_400_000).toISOString()
    return {
      fit: applicant && matches.length, fresh: matches.filter(match => match.postedAt && match.postedAt >= recent).length, perDay: (applicant?.wishes ?? DEFAULT_WISHES).perDay,
      sent: applications.filter(entry => entry.status !== 'skipped' && entry.appliedAt >= since).length, replies: applications.filter(entry => entry.status === 'reply').length,
      interviews: applications.filter(entry => entry.status === 'interview').sort((a, b) => (a.interviewOn || '9').localeCompare(b.interviewOn || '9')).map(({ id, company, title, interviewOn }) => ({ id, company, title, interviewOn })),
    }
  }
  isStale = async () => { const state = await this.state(); return (state?.rules ?? 1) !== RULES || Date.now() - Date.parse(state?.updatedAt ?? '1970-01-01') > STALE_HOURS * 3_600_000 }
}

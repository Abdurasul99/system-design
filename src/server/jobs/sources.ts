import { setTimeout } from 'node:timers/promises'
import { describeVacancy, plainText, roleOf } from '../../shared/jobs.ts'
import type { Source } from './boards.ts'

export interface Found { externalId: string; title: string; location: string; url: string; formUrl: string; postedAt: string | null; remote: boolean; /** null: has to be asked for separately */ text: string | null }
export type Fetch = (url: string, signal: AbortSignal) => Promise<unknown>

export const fetchJson: Fetch = async (url, signal) => {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]) })
    if (response.ok) return response.json()
    // "Too many requests": the site asks to slow down, so this board waits and tries again.
    if (response.status !== 429 || attempt > 4) throw new Error(`${response.status} ${url}`)
    await setTimeout(Math.min(30, Number(response.headers.get('retry-after')) || 5 * attempt) * 1000, undefined, { signal })
  }
}

type Any = Record<string, any>
const date = (value: unknown) => { const time = value ? new Date(value as string | number) : null; return time && !Number.isNaN(time.getTime()) ? time.toISOString() : null }
/** Only web addresses: these links are shown on a page and opened in a browser. */
const web = (value: unknown) => (typeof value === 'string' && /^https:\/\//.test(value) ? value : '')
const TEXT_LIMIT = 12_000
const cut = (html: string) => plainText(html).slice(0, TEXT_LIMIT)

const GREENHOUSE = 'https://boards-api.greenhouse.io/v1/boards'
/** The vacancies of one company that are meant for developers. */
export async function readBoard(source: Source, board: string, get: Fetch, signal: AbortSignal): Promise<Found[]> {
  const own = encodeURIComponent(board)
  if (source === 'greenhouse') {
    const { jobs } = await get(`${GREENHOUSE}/${own}/jobs`, signal) as { jobs: Any[] }
    return jobs.filter(job => roleOf(job.title)).map(job => ({
      externalId: String(job.id), title: job.title, location: job.location?.name ?? '', url: web(job.absolute_url), postedAt: date(job.first_published ?? job.updated_at), remote: false, text: null,
      // The form alone, without the design of the company's own site: it looks the same everywhere.
      formUrl: `https://job-boards.greenhouse.io/embed/job_app?for=${own}&token=${encodeURIComponent(job.id)}`,
    }))
  }
  if (source === 'lever') {
    const jobs = await get(`https://api.lever.co/v0/postings/${own}?mode=json`, signal) as Any[]
    return jobs.filter(job => roleOf(job.text)).map(job => ({
      externalId: job.id, title: job.text, location: (job.categories?.allLocations ?? [job.categories?.location]).filter(Boolean).join('; '), url: web(job.hostedUrl), formUrl: web(job.applyUrl), postedAt: date(job.createdAt), remote: job.workplaceType === 'remote',
      text: cut([job.description, ...(job.lists ?? []).map((list: Any) => `<p>${list.text}</p>${list.content}`), job.additional].join('\n')),
    }))
  }
  const { jobs } = await get(`https://api.ashbyhq.com/posting-api/job-board/${own}`, signal) as { jobs: Any[] }
  return jobs.filter(job => job.isListed !== false && roleOf(job.title)).map(job => ({
    externalId: job.id, title: job.title, location: [job.location, ...(job.secondaryLocations ?? []).map((place: Any) => place.location)].filter(Boolean).join('; '), url: web(job.jobUrl), formUrl: web(job.applyUrl), postedAt: date(job.publishedAt), remote: Boolean(job.isRemote), text: cut(job.descriptionHtml ?? ''),
  }))
}
/** The texts of many vacancies at once are one large answer, of a few are several small ones. */
export async function readTexts(board: string, ids: string[], get: Fetch, signal: AbortSignal): Promise<Map<string, string>> {
  const own = encodeURIComponent(board)
  const jobs = ids.length > 6 ? (await get(`${GREENHOUSE}/${own}/jobs?content=true`, signal) as { jobs: Any[] }).jobs
    : await Promise.all(ids.map(id => get(`${GREENHOUSE}/${own}/jobs/${encodeURIComponent(id)}`, signal) as Promise<Any>))
  const wanted = new Set(ids)
  return new Map(jobs.filter(job => wanted.has(String(job.id))).map(job => [String(job.id), cut(job.content ?? '')]))
}
export const describeFound = (found: Found, text: string) => describeVacancy(found.title, found.location, text, found.remote)

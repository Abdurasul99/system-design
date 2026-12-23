// An invented person and invented vacancies. Nothing here belongs to a real applicant.
import type { BOARDS } from '../src/server/jobs/boards.ts'
import type { Fetch } from '../src/server/jobs/sources.ts'

export const CV = `AZIZ KARIMOV
Backend Developer
Seoul, South Korea | +82 10-1234-5678 | aziz.karimov@example.com | linkedin.com/in/aziz-karimov | github.com/azizk

SUMMARY
Backend developer with experience in Node.js services and PostgreSQL.

WORK EXPERIENCE
Example Mobility Co., Ltd - Backend Developer
Jun 2024 - Present
- Built REST APIs with Node.js, TypeScript and PostgreSQL, Redis cache, Docker on AWS
Sample Soft - Junior Developer
2023.10 - 2024.05
- Python, Django, unit tests

EDUCATION
Example University, Bachelor of Computer Science
Sep 2018 - Jun 2022

SKILLS
JavaScript, TypeScript, Python, SQL, Node.js, React, PostgreSQL, Redis, Docker, AWS, Git, Kafka
LANGUAGES
English, Korean`
const stream = 'BT /F1 12 Tf 72 700 Td (Backend Developer) Tj 0 -20 Td (Node.js, PostgreSQL) Tj ET'
/** A real one-page PDF with two lines of text. */
export const PDF = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length ${stream.length}>>stream\n${stream}\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF`
/** Three companies are enough for most tests; the site itself reads several hundred. */
export const THREE_BOARDS: typeof BOARDS = [{ source: 'greenhouse', board: 'gitlab', company: 'GitLab' }, { source: 'lever', board: 'octoenergy', company: 'Octopus Energy' }, { source: 'ashby', board: 'legora', company: 'Legora' }]
export const base64 = (content: string | Uint8Array) => Buffer.from(content as string).toString('base64')

const good = '<p>You build <b>Node.js</b> and TypeScript services with PostgreSQL, Redis, Docker and AWS.</p><p>2+ years of professional experience.</p>'
const now = new Date().toISOString()
/** `boards`: what the companies publish at the moment; a test may change it between two readings. */
export const published = () => ({
  gitlab: [
    { id: 11, title: 'Backend Engineer', location: { name: 'Seoul, South Korea' }, absolute_url: 'https://about.gitlab.com/jobs/11', first_published: now, content: good },
    { id: 12, title: 'Principal Backend Engineer', location: { name: 'Seoul, South Korea' }, absolute_url: 'https://about.gitlab.com/jobs/12', first_published: now, content: '<p>12+ years of professional experience with Scala, Hadoop, Flink and Cassandra.</p>' },
    { id: 13, title: 'Account Executive', location: { name: 'Seoul, South Korea' }, absolute_url: 'https://about.gitlab.com/jobs/13', first_published: now, content: good },
    { id: 14, title: 'Backend Developer', location: { name: 'Berlin, Germany' }, absolute_url: 'https://about.gitlab.com/jobs/14', first_published: now, content: `${good}<p>We cannot sponsor visas.</p>` },
  ],
  octoenergy: [{ id: 'aaaaaaaa-0000-4000-8000-000000000001', text: 'Software Engineer, Backend', categories: { location: 'London, UK' }, hostedUrl: 'https://jobs.lever.co/octoenergy/aaaaaaaa-0000-4000-8000-000000000001', applyUrl: 'https://jobs.lever.co/octoenergy/aaaaaaaa-0000-4000-8000-000000000001/apply', createdAt: Date.now(), description: good, lists: [] }],
  legora: [{ id: 'bbbbbbbb-0000-4000-8000-000000000002', title: 'Backend Developer', location: 'Remote', isRemote: true, isListed: true, jobUrl: 'https://jobs.ashbyhq.com/legora/bbbbbbbb-0000-4000-8000-000000000002', applyUrl: 'https://jobs.ashbyhq.com/legora/bbbbbbbb-0000-4000-8000-000000000002/application', publishedAt: now, descriptionHtml: good }],
})
export function fakeBoards(boards: Record<string, any[]> = published()): Fetch & { asked: string[] } {
  const asked: string[] = []
  const get = async (url: string) => {
    asked.push(url)
    const [, board = '', id] = /(?:boards|postings|job-board)\/([^/?]+)(?:\/jobs\/([^/?]+))?/.exec(url) ?? []
    const jobs = boards[board] ?? []
    if (url.includes('lever.co')) return jobs
    if (id) return jobs.find(job => String(job.id) === id)
    return { jobs: url.includes('greenhouse') && !url.includes('content=true') ? jobs.map(({ content: _content, ...job }) => job) : jobs }
  }
  return Object.assign(get, { asked })
}

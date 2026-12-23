// System design problems: complete texts, diagrams that can be played, and numbers that agree with the calculator.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { designSchema, EMPTY_DESIGN, STAGE_MINUTES, STAGES } from '../../src/shared/design.ts'
import { advice, sized } from '../../src/web/components/LoadCalculator.tsx'
import { LESSONS } from '../../src/web/content/catalog.ts'
import { estimate, movieOf, pointsOf, type Load } from '../../src/web/content/designs/design.ts'
import { DESIGN_GROUPS, designById, DESIGNS } from '../../src/web/content/designs/index.ts'
import { designFor } from '../../src/web/content/designs/links.ts'
import { pick } from '../../src/web/i18n.tsx'
import { scoreOf } from '../../src/web/pages/Designs.tsx'

const load = (id: string) => designById(id)!.load

test('every problem is complete in three languages', () => {
  assert.equal(DESIGNS.length, 12)
  assert.equal(new Set(DESIGNS.map(design => design.id)).size, 12)
  const written = [...DESIGN_GROUPS.flatMap(group => [group.name, group.about]), ...DESIGNS.flatMap(design => [design.ask, ...design.next, ...STAGES.flatMap(stage => pointsOf(design, stage)).flat().filter(Boolean)])]
  for (const text of written) {
    const parts = text.split('|')
    assert.ok(parts.length === 3 && parts.every(part => part.trim() === part && part), text)
    assert.match(parts[0]!, /[а-яё]/i, text)
    assert.doesNotMatch(parts[1]!, /[а-яё가-힣]/i, text)
    assert.match(parts[2]!, /[가-힣]/, text)
  }
  for (const design of DESIGNS) {
    assert.match(design.id, /^[a-z-]{4,20}$/)
    assert.ok(LESSONS[design.lesson], design.id)
    assert.deepEqual([design.clarify.length, design.numbers.length, design.contract.length, design.scheme.length, design.deep.length, design.next.length], [4, 3, 3, 5, 4, 2], design.id)
    assert.ok(design.api.length >= 3 && design.api.every(line => !line.includes('|')), design.id)
  }
  assert.equal(STAGES.reduce((sum, stage) => sum + STAGE_MINUTES[stage], 0), 45)
})

test('every diagram can be played, uses all of its parts and has no two parts in one place', () => {
  for (const design of DESIGNS) {
    const movie = movieOf(design), used = new Set(design.scheme.flatMap(step => step.way.split('>').map(Number)))
    assert.deepEqual([...used].sort((a, b) => a - b), design.nodes.map((_, index) => index), design.id)
    assert.equal(new Set(movie.nodes.map(node => node.at.join())).size, movie.nodes.length, design.id)
    for (const [, name] of design.nodes) assert.ok([1, 3].includes(name.split('|').length), name)
    for (const { tag, way } of design.scheme) assert.ok(tag.length <= 16 && way.includes('>'), `${design.id}: ${tag}`)
    assert.ok(Math.max(...movie.nodes.map(node => node.at[0])) <= 3 && Math.max(...movie.nodes.map(node => node.at[1])) <= 2, design.id)
  }
})

describe('the numbers', () => {
  /** What the texts say, in millions of records a day, writes and reads per second, peak of reads, and terabytes in all. */
  const said: [string, number, number, number, number, number][] = [
    ['url-shortener', 1, 12, 1200, 3500, 0.9], ['rate-limiter', 1000, 11_600, 11_600, 35_000, 0], ['leaderboard', 50, 580, 2900, 8700, 1.8], ['news-feed', 10, 116, 5800, 17_000, 18],
    ['typeahead', 100, 1160, 5800, 17_000, 1.8], ['video-platform', 0.5, 6, 2900, 8700, 36_500], ['chat', 2000, 23_000, 23_000, 70_000, 730], ['notifications', 100, 1160, 1160, 3500, 18],
    ['job-scheduler', 10, 116, 232, 700, 3.65], ['payments', 1, 12, 58, 174, 5.1], ['ticket-booking', 0.2, 2.3, 232, 700, 0.11], ['kv-store', 1000, 11_600, 116_000, 350_000, 365],
  ]
  test('in the model answers agree with the calculator', () => {
    assert.deepEqual(said.map(([id]) => id).sort(), DESIGNS.map(design => design.id).sort())
    for (const [id, millions, writes, reads, peak, terabytes] of said) {
      const got = estimate(load(id))
      for (const [name, is, expected] of [['a day', got.perDay / 1e6, millions], ['writes', got.writes, writes], ['reads', got.reads, reads], ['peak', got.peakReads, peak], ['TB', got.totalBytes / 1e12, terabytes]] as const) {
        assert.ok(Math.abs(is - expected) <= expected * 0.04, `${id}, ${name}: ${is} and not ${expected}`)
      }
    }
  })

  test('lead to advice that fits the problem', () => {
    const english = (value: Load) => advice(value).map(text => pick(text, 'en')).join(' ')
    assert.match(english(load('payments')), /^One ordinary database is enough/)
    assert.match(english(load('ticket-booking')), /^One ordinary database is enough/)
    assert.match(english(load('chat')), /queue or split.*does not fit on one server/)
    assert.match(english(load('url-shortener')), /^There are many reads/)
    assert.match(english(load('video-platform')), /through a CDN/)
    for (const design of DESIGNS) assert.doesNotMatch(english(design.load), /undefined|NaN/)
  })

  test('are written in units that people read', () => {
    const t = (text: string) => pick(text, 'en')
    assert.deepEqual([0, 500, 1000, 1500, 200_000_000, 1e14, 3.65e16, 5e21].map(bytes => sized(bytes, 'en', t)), ['0 bytes', '500 bytes', '1 KB', '1.5 KB', '200 MB', '100 TB', '37 PB', '5,000 EB'])
  })
})

test('a stored question finds its problem, and a different one finds nothing', () => {
  const found = (title: string, category = 'system_design') => designFor({ title, category } as Parameters<typeof designFor>[0])
  const pairs = { 'Design a URL-shortening service': 'url-shortener', 'Design a distributed rate limiter': 'rate-limiter', 'Design top-K trending songs': 'leaderboard', 'Design a buyer-seller chat': 'chat', 'Design a stock price notification system': 'notifications', 'ML Job Scheduler': 'job-scheduler', 'Design an online banking system': 'payments', 'Design CoWIN, a vaccine appointment platform': 'ticket-booking', 'Design a distributed key-value store': 'kv-store', 'Design a typeahead search service': 'typeahead', 'Design a video upload system': 'video-platform', 'Design Instagram': 'news-feed' }
  for (const [title, id] of Object.entries(pairs)) { assert.equal(found(title), id, title); assert.ok(designById(id), id) }
  for (const title of ['Design ChatGPT', 'Design an IAM system', 'Design the architecture of an AI chatbot', 'Design a file system for Azure Storage', 'Design an online chess platform']) assert.equal(found(title), null, title)
  assert.equal(found('Design a rate limiter', 'coding'), null)
})

test('the score counts the named points of this problem only', () => {
  const design = designById('url-shortener')!
  assert.equal(scoreOf(design, EMPTY_DESIGN), 0)
  assert.equal(scoreOf(design, { ...EMPTY_DESIGN, ticked: ['clarify:0', 'clarify:0', 'clarify:9', 'other:1', 'deep:3'] }), Math.round(200 / 19))
  assert.equal(scoreOf(design, { ...EMPTY_DESIGN, ticked: STAGES.flatMap(stage => pointsOf(design, stage).map((_, index) => `${stage}:${index}`)) }), 100)
  assert.deepEqual(designSchema.parse({ answers: { numbers: '12/s' } }).answers, { clarify: '', numbers: '12/s', contract: '', scheme: '', deep: '' })
})

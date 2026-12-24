import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { costUsd } from '../../src/server/ai/client.ts'
import { urlKey, verify } from '../../src/server/ai/research.ts'
import { hashPassword, randomPassword } from '../../src/server/auth.ts'
import { sameQuestion, titleKey } from '../../src/server/dedupe.ts'
import { practiceFor } from '../../src/server/leetcode.ts'
import { comparableDate, monthsAgo } from '../../src/server/questions.ts'
import { countPatterns, hasPattern } from '../../src/shared/patterns.ts'
import type { NoteState } from '../../src/shared/notes.ts'
import { daysUntil, planDay, type LessonDays, type NewDrill, type PastDrill } from '../../src/shared/plan.ts'
import { partialScene, tidyFrames, tidyScene } from '../../src/shared/scene.ts'
import type { Question } from '../../src/shared/types.ts'
import { movieFromScene } from '../../src/web/content/movie.ts'
import { ANSWER_DRILLS, CODE_DRILLS, DESIGN_DRILLS, STORY_DRILLS } from '../../src/web/content/drills.ts'
import { PREPARED, THEME_INFO } from '../../src/web/content/behavioral.ts'
import { DESIGNS } from '../../src/web/content/designs/index.ts'
import { PROBLEMS } from '../../src/web/content/problems/index.ts'
import { drillFor, drillsOf } from '../../src/web/drills.ts'
import { companyList, findCompanies } from '../../src/web/pages/Companies.tsx'
import { sceneInput } from '../helpers.ts'

const question = (change: Partial<Question>): Question => ({
  id: 1, company: 'Amazon', category: 'coding', title: 'T', prompt: 'P', topics: [], roles: [], levels: [], timesReported: 1, lastReportedAt: null,
  sources: [], status: 'new', streak: 0, dueAt: null, reviewedAt: null, hasGuide: false, leetcode: null, alsoAt: [], ...change,
})

describe('dates', () => {
  test('monthsAgo stays inside a short month', () => {
    // Arrange
    const lastOfMarch = new Date('2026-03-31T00:00:00Z')
    // Act
    const result = monthsAgo(1, lastOfMarch)
    // Assert
    assert.equal(result, '2026-02-28')
  })

  test('a month without a day counts as the end of that month', () => {
    // Arrange
    const reports = ['2026-05', '2026-05-30', '2026-06-01']
    // Act
    const newestFirst = [...reports].sort((a, b) => comparableDate(b).localeCompare(comparableDate(a)))
    // Assert
    assert.deepEqual(newestFirst, ['2026-06-01', '2026-05', '2026-05-30'])
  })

  for (const [date, expected] of [['2026-12-22', 0], ['2026-12-23', 1], ['2027-01-01', 10], ['2026-12-20', -2], [null, null]] as const) {
    test(`days until ${date} are ${expected}`, () => {
      // Arrange
      const lateEvening = new Date('2026-12-22T23:59:00')
      // Act
      const days = daysUntil(date, lateEvening)
      // Assert
      assert.equal(days, expected)
    })
  }
})

describe('day plan', () => {
  const now = new Date('2026-12-22T09:00:00Z')
  const plan = (list: Question[], { date = null, minutes = 40, role = '', lessons = {}, drills = [], past = [] }: { date?: string | null; minutes?: number; role?: string; lessons?: LessonDays; drills?: NewDrill[]; past?: PastDrill[] } = {}) =>
    planDay(list, { interviewDate: date, minutes, role }, { lessons, lessonFor: entry => (entry.category === 'system_design' ? 5 : null), lessonOrder: [17, 18, 0], drills, past, drillFor: entry => (entry.title === 'T' ? null : entry.title) }, now)
  const kinds = (tasks: ReturnType<typeof plan>['tasks']) => tasks.map(task => `${task.kind === 'drill' ? `${task.again ? 'again ' : ''}${task.drill.id}` : `${task.kind}${task.kind === 'lesson' ? task.lesson : task.question.id}`}${task.done ? '+' : ''}`)
  const coding = (count: number, from = 1) => Array.from({ length: count }, (_, index) => question({ id: from + index }))

  test('an empty list gives only a lesson and does not hang', () => {
    // Arrange
    const none: Question[] = []
    // Act
    const result = plan(none, { date: '2027-01-10' })
    // Assert
    assert.deepEqual([kinds(result.tasks), result.readiness, result.pace], [['lesson17'], [], { unseen: 0, reachable: 0, days: 0 }])
  })

  test('a day is a review, a lesson and new questions, and fits into the time', () => {
    // Arrange
    const list = [...coding(5), question({ id: 9, status: 'learning', streak: 1, dueAt: '2026-12-21T00:00:00Z' })]
    // Act
    const result = plan(list, { minutes: 60 })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['review9', 'lesson17', 'new1'])
    assert.ok(result.tasks.reduce((sum, task) => sum + task.minutes, 0) <= 70)
  })

  test('the oldest overdue review comes first and the rest waits for another day', () => {
    // Arrange
    const list = Array.from({ length: 6 }, (_, index) => question({ id: index + 1, status: 'learning', streak: 1, dueAt: `2026-12-${20 - index}T00:00:00Z` }))
    // Act
    const result = plan(list, { minutes: 20 })
    // Assert
    assert.deepEqual([kinds(result.tasks), result.postponed], [['review6', 'review5'], 4])
  })

  test('work done today counts, so the day comes to an end', () => {
    // Arrange
    const list = [question({ id: 1, status: 'learning', streak: 1, dueAt: '2026-12-25T00:00:00Z', reviewedAt: '2026-12-22T08:00:00Z' }), ...coding(4, 2)]
    // Act
    const result = plan(list, { minutes: 30, lessons: { 17: '2026-12-22' } })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['lesson17+', 'new1+'])
  })

  test('a type that was never practised goes before the one that was, and days are mixed', () => {
    // Arrange
    const list = [question({ id: 1, status: 'ready', streak: 2 }), ...coding(4, 2), question({ id: 20, category: 'system_design' })]
    // Act
    const result = plan(list, { minutes: 90 })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['lesson5', 'new20', 'new2'])
  })

  test('questions of the own position come first', () => {
    // Arrange
    const list = [question({ id: 1, roles: ['Frontend Engineer'] }), question({ id: 2, roles: ['Backend Engineer'] })]
    // Act
    const result = plan(list, { role: 'Backend Developer' })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['lesson17', 'new2'])
  })

  for (const [date, phase, expected] of [['2026-12-23', 'eve', ['review9']], ['2026-12-22', 'today', []], ['2026-12-01', 'passed', []]] as const) {
    test(`interview on ${date}: nothing new any more`, () => {
      // Arrange
      const list = [...coding(5), question({ id: 9, status: 'learning', streak: 1, dueAt: '2026-12-21T00:00:00Z' })]
      // Act
      const result = plan(list, { date })
      // Assert
      assert.deepEqual([result.phase, kinds(result.tasks)], [phase, expected])
    })
  }

  test('even the shortest day brings one question', () => {
    // Arrange
    const list = [question({ id: 1, category: 'system_design' })]
    // Act
    const result = plan(list, { minutes: 10, lessons: { 5: '', 17: '', 18: '', 0: '' } })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['new1'])
  })

  test('the pace is honest about what does not fit', () => {
    // Arrange
    const list = coding(10)
    // Act
    const { pace } = plan(list, { date: '2026-12-25', minutes: 40 })
    // Assert: two learning days of 30 minutes, 300 minutes of work
    assert.deepEqual(pace, { unseen: 10, reachable: 2, days: 10 })
  })

  test('readiness tells practised questions from the ones that are ready', () => {
    // Arrange
    const list = [question({ id: 1, status: 'ready' }), question({ id: 2, status: 'learning' }), question({ id: 3, category: 'behavioral' })]
    // Act
    const { readiness } = plan(list)
    // Assert
    assert.deepEqual(readiness, [{ category: 'coding', seen: 2, ready: 1, total: 2, general: false }, { category: 'behavioral', seen: 0, ready: 0, total: 1, general: false }])
  })

  // ---- Tasks of the trainer ----
  const drill = (id: string, change: Partial<NewDrill> = {}): NewDrill => ({ id, category: 'coding', title: id, href: '#', minutes: 15, lesson: null, status: 'new', ...change })
  const done = (id: string, change: Partial<PastDrill> = {}): PastDrill => ({ id, category: 'coding', title: id, href: '#', minutes: 10, dueAt: null, doneAt: null, last: { again: false, minutes: 15 }, ...change })

  test('without a company the trainer fills the day and the way', () => {
    // Arrange
    const drills = [drill('design:a', { category: 'system_design', minutes: 45, lesson: 7 }), drill('code:a'), drill('code:b', { status: 'learning' })]
    // Act
    const result = plan([], { drills })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['lesson7', 'design:a'])
    assert.deepEqual(result.readiness.map(entry => [entry.category, entry.seen, entry.total, entry.general]), [['system_design', 0, 1, true], ['coding', 1, 2, true]])
    assert.deepEqual(result.pace, { unseen: 2, reachable: 2, days: 2 })
  })

  test('the trainer adds what the company has no questions about, and its questions come first', () => {
    // Arrange
    const drills = [drill('code:a'), drill('theme:a', { category: 'behavioral', minutes: 20 })]
    // Act
    const result = plan(coding(1), { drills, minutes: 90 })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['lesson17', 'new1', 'theme:a', 'code:a'])
    assert.equal(result.pace.unseen, 2, 'the problem of the trainer is a reserve: the company has its own coding questions')
  })

  test('a task that the company also asks comes once', () => {
    // Arrange
    const same = question({ id: 1, title: 'code:a', dueAt: '2026-12-21T00:00:00Z', status: 'learning', streak: 1 })
    // Act
    const [due, solved] = [plan([same], { drills: [drill('code:a')], past: [done('code:a', { dueAt: '2026-12-21T00:00:00Z' })] }),
      plan([{ ...same, dueAt: '2026-12-25T00:00:00Z', reviewedAt: '2026-12-22T08:00:00Z' }], { drills: [drill('code:a')], past: [done('code:a', { doneAt: '2026-12-22T08:00:00Z' })], lessons: { 17: '', 18: '', 0: '' } })]
    // Assert
    assert.deepEqual([kinds(due.tasks), kinds(solved.tasks)], [['review1'], ['new1+']])
  })

  test('reviews of both kinds stand in the order of their dates, and what is done today stays in the list', () => {
    // Arrange
    const past = [done('story:a', { dueAt: '2026-12-20T00:00:00Z' }), done('code:b', { doneAt: '2026-12-22T07:00:00Z' }), done('code:c', { doneAt: '2026-12-22T06:00:00Z', last: { again: true, minutes: 10 } })]
    // Act
    const result = plan([question({ id: 9, status: 'learning', streak: 1, dueAt: '2026-12-21T00:00:00Z' })], { past, minutes: 60 })
    // Assert
    assert.deepEqual(kinds(result.tasks), ['again code:c+', 'code:b+', 'again story:a', 'review9'])
  })

  test('a task that never fits into a short day gets a day of its own', () => {
    // Arrange
    const drills = [drill('design:a', { category: 'system_design', minutes: 45 }), drill('code:a')]
    // Act
    const [first, later] = [plan([], { drills, minutes: 20 }), plan([], { drills: [{ ...drills[0]!, status: 'learning' }, drills[1]!], minutes: 20 })]
    // Assert
    assert.deepEqual([kinds(first.tasks), kinds(later.tasks)], [['lesson17', 'design:a'], ['lesson17', 'code:a']])
  })
})

describe('the trainer as a plan', () => {
  const at = '2026-12-22T08:00:00.000Z'
  const note = (kind: NoteState['kind'], key: string, change: Partial<NoteState> = {}): NoteState => ({ kind, key, title: null, themes: null, complete: false, streak: 0, dueAt: null, reviewedAt: null, updatedAt: at, ...change })

  test('the short lists for the first page are the same as the tasks', () => {
    // Assert
    assert.deepEqual(CODE_DRILLS, PROBLEMS.map(entry => [entry.id, entry.title, entry.level]))
    assert.deepEqual(DESIGN_DRILLS, DESIGNS.map(entry => [entry.id, entry.title, entry.level, entry.lesson]))
    assert.deepEqual(STORY_DRILLS, THEME_INFO.map(entry => [entry.id, entry.name]))
    assert.deepEqual(ANSWER_DRILLS, PREPARED.map(entry => [entry.id, entry.name]))
  })

  test('a begun task comes before new ones, a finished one is no longer new', () => {
    // Arrange
    const notes = [note('code', 'trie'), note('code', 'two-sum', { reviewedAt: at, streak: 1, dueAt: at }), note('design', 'chat', { reviewedAt: at, streak: 2 })]
    // Act
    const { drills, past } = drillsOf(notes)
    // Assert
    const fresh = (category: string) => drills.filter(entry => entry.category === category && entry.status === 'new')
    assert.deepEqual([fresh('coding')[0]!.id, fresh('coding').length, fresh('system_design').length], ['code:trie', CODE_DRILLS.length - 1, DESIGN_DRILLS.length - 1])
    assert.equal(drills.find(entry => entry.id === 'design:chat')!.status, 'ready')
    assert.deepEqual(past.map(entry => [entry.id, entry.minutes, entry.dueAt, entry.doneAt, entry.last]), [
      ['code:trie', 15, null, null, { again: false, minutes: 25 }], ['code:two-sum', 15, at, at, { again: false, minutes: 15 }], ['design:chat', 20, null, at, { again: true, minutes: 20 }]])
  })

  test('one story closes several themes, an unfinished one is continued', () => {
    // Arrange
    const notes = [note('story', 's-0000000a', { title: 'Outage', themes: ['incident', 'proud'], complete: true, streak: 1, reviewedAt: '2026-12-20T08:00:00.000Z' }), note('story', 's-0000000b', { title: '', themes: ['conflict'] })]
    // Act
    const { drills, past } = drillsOf(notes)
    // Assert
    const theme = (id: string) => drills.find(entry => entry.id === `theme:${id}`)!
    assert.deepEqual([theme('incident').status, theme('proud').status, theme('conflict').status], ['ready', 'ready', 'new'])
    assert.deepEqual([theme('conflict').href, theme('mistake').href], ['#/practice/stories/s-0000000b', '#/practice/stories/new?theme=mistake'])
    assert.deepEqual(past.map(entry => [entry.title, entry.doneAt, entry.last]), [['Outage', at, { again: false, minutes: 20 }], ['Моя история|My story|내 이야기', null, { again: true, minutes: 5 }]])
  })

  test('a note of a task that was taken out of the trainer is left out', () => {
    // Act
    const { past } = drillsOf([note('code', 'no-longer-here', { dueAt: at })])
    // Assert
    assert.deepEqual(past, [])
  })

  test('a stored question knows its task in the trainer only when it is the same task', () => {
    // Arrange
    const leetcode = { id: 1, title: 'Two Sum', url: '', difficulty: 'Easy' as const, paid: false }
    // Act
    const found = [question({ leetcode: { ...leetcode, same: true } }), question({ leetcode: { ...leetcode, same: false } }), question({ category: 'system_design', title: 'Design WhatsApp' }), question({ category: 'behavioral' })].map(drillFor)
    // Assert
    assert.deepEqual(found, ['code:two-sum', null, 'design:chat', null])
  })
})

describe('finding a company', () => {
  const stored = [{ name: 'Toss', total: 2, byCategory: {} as never, latest: null, patterns: [] }]

  test('the list has every company once, the ones with questions first', () => {
    // Arrange
    // Act
    const list = companyList(stored)
    // Assert
    assert.equal(list[0]!.name, 'Toss')
    assert.equal(new Set(list.map(entry => entry.name.toLowerCase())).size, list.length)
    assert.ok(list.length > 500)
  })

  test('names that start with the text come before names that contain it', () => {
    // Arrange
    const list = companyList(stored)
    // Act
    const [first, nothing] = [findCompanies(list, ' MIC')[0]!.name, findCompanies(list, 'qqqq')]
    // Assert
    assert.deepEqual([first.startsWith('Mic'), nothing], [true, []])
  })
})

describe('drawings by the AI', () => {
  const part = (id: string, column: number, row = 0) => ({ id, name: id, picture: 'server' as const, column, row })

  test('two parts in one cell are moved apart and empty columns are removed', () => {
    // Arrange
    const input = { ...sceneInput, parts: [part('a', 0), part('b', 0), part('c', 3), part('d', 99, -5)] }
    // Act
    const { parts } = tidyScene(input)!
    // Assert
    const cells = parts.map(entry => entry.at.join())
    assert.equal(new Set(cells).size, 4)
    const columns = new Set(parts.map(entry => entry.at[0]))
    assert.deepEqual([...columns].sort(), [...columns].map((_, index) => index))
  })

  test('whatever points at a missing part is left out', () => {
    // Arrange
    const moment = { say: 's', from: 'api', to: 'ghost', label: 'x', changes: [{ part: 'ghost', status: 'hi' }, { part: 'api', load: 400, waiting: -3 }], traffic: [{ from: 'api', to: 'ghost', amount: 2 }] }
    // Act
    const [step] = tidyScene({ ...sceneInput, steps: [{ title: 't', text: 'x', moments: [moment] }] })!.steps
    // Assert
    assert.deepEqual(step!.moments[0], { say: 's', set: { api: { load: 100, pile: 0 } }, flow: {}, meter: {} })
  })

  test('one part is not a scene', () => {
    // Arrange
    const input = { ...sceneInput, parts: [part('a', 0), part('a', 1)] }
    // Act
    const scene = tidyScene(input)
    // Assert
    assert.equal(scene, null)
  })

  test('while a scene is being written only finished parts and steps are shown', () => {
    // Arrange
    const [step] = sceneInput.steps
    const drafts = [undefined, { title: 'x' }, { parts: [part('a', 0)] }, { parts: [part('a', 0), part('b', 1), { id: 'c' }] }, { parts: sceneInput.parts, steps: [step, { title: 'half' }] }]
    // Act
    const shown = drafts.map(partialScene).map(scene => scene && [scene.parts.length, scene.steps.length])
    // Assert
    assert.deepEqual(shown, [null, null, null, [2, 0], [2, 1]])
  })

  test('long frames are cut and empty ones dropped', () => {
    // Arrange
    const frames = [{ caption: 'c'.repeat(900), rows: [{ label: 'l', cells: Array.from({ length: 40 }, () => ({ value: 'v'.repeat(40), tone: 'idle' as const })) }] }, { caption: 'empty', rows: [] }]
    // Act
    const tidy = tidyFrames(frames)
    // Assert
    assert.deepEqual([tidy.length, tidy[0]!.caption.length, tidy[0]!.rows[0]!.cells.length, tidy[0]!.rows[0]!.cells[0]!.value.length], [1, 400, 14, 14])
  })

  test('a "|" in a drawing is not taken for a border between languages', () => {
    // Arrange
    const scene = tidyScene({ ...sceneInput, parts: [{ ...part('a', 0), name: 'x|y|z' }, part('b', 1)] })!
    // Act
    const movie = movieFromScene(scene)
    // Assert
    assert.equal(movie.nodes[0]!.name, 'x¦y¦z')
  })
})

describe('duplicates and patterns', () => {
  test('a title of filler words only still has a key', () => {
    // Arrange
    const title = 'Design a system'
    // Act
    const key = titleKey(title)
    // Assert
    assert.notEqual(key, '')
  })

  test('different numbers mean different questions', () => {
    // Arrange
    const [first, second] = ['Meeting Rooms', 'Meeting Rooms II']
    // Act
    const same = sameQuestion(first, second)
    // Assert
    assert.equal(same, false)
  })

  test('the most asked pattern is first and a question is counted once per pattern', () => {
    // Arrange
    const list = [question({ topics: ['graphs', 'bfs'] }), question({ topics: ['graphs'] }), question({ topics: ['heap'] })]
    // Act
    const [top] = countPatterns(list)
    // Assert
    assert.deepEqual([top!.id, top!.count], ['graphs', 2])
  })

  test('an unknown pattern in the address matches nothing', () => {
    // Arrange
    const entry = question({ topics: ['graphs'] })
    // Act
    const found = hasPattern(entry, 'no-such-pattern')
    // Assert
    assert.equal(found, false)
  })
})

describe('LeetCode', () => {
  for (const [title, id, same] of [['two sum', 1, true], ['LRU cache for query results', 146, true], ['Minimum platforms for a train schedule', 253, false]] as const) {
    test(`"${title}" leads to problem ${id}`, () => {
      // Arrange: the list is part of the code
      // Act
      const practice = practiceFor(title)
      // Assert
      assert.deepEqual([practice?.id, practice?.same], [id, same])
      assert.match(practice!.url, /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/)
    })
  }

  test('no guess is made for an unknown task', () => {
    // Arrange
    const title = 'constructor'
    // Act
    const practice = practiceFor(title)
    // Assert
    assert.equal(practice, null)
  })
})

describe('protection', () => {
  test('the same password gets a different hash every time', async () => {
    // Arrange
    const password = 'correct horse'
    // Act
    const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)])
    // Assert
    assert.notEqual(first, second)
    assert.ok(!first.includes(password))
  })

  test('generated passwords are long and have no look-alike characters', () => {
    // Arrange
    const count = 200
    // Act
    const passwords = Array.from({ length: count }, randomPassword)
    // Assert
    assert.equal(new Set(passwords).size, count)
    for (const password of passwords) assert.match(password, /^[a-hjkmnp-z2-9]{5}(-[a-hjkmnp-z2-9]{5}){2}$/)
  })

  test('links that are not web pages have no key', () => {
    // Arrange
    const links = ['javascript:alert(1)', 'file:///etc/passwd', 'not a link', '']
    // Act
    const keys = links.map(urlKey)
    // Assert
    assert.deepEqual(keys, ['', '', '', ''])
  })

  test('a question whose link has no key is never accepted', () => {
    // Arrange
    const found = [{ title: 'T', prompt: 'P', category: 'coding' as const, round: '', role: '', level: '', topics: [], evidence: 'report' as const, reported_at: null, source_url: 'nonsense' }]
    // Act
    const { accepted, rejected } = verify(found, new Map(), 12)
    // Assert
    assert.deepEqual([accepted.length, rejected], [0, 1])
  })
})

describe('AI answers', () => {
  test('cost adds up tokens, cache and web searches', () => {
    // Arrange
    const usage = { input_tokens: 1_000_000, output_tokens: 1_000_000, cache_read_input_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000, server_tool_use: { web_search_requests: 2 } }
    // Act
    const cost = costUsd('claude-opus-5-6', usage as never)
    // Assert
    assert.ok(Math.abs(cost - (4 + 20 + 0.2 + 5 + 0.02)) < 1e-9, String(cost))
  })
})

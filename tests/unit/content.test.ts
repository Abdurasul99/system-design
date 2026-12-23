import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ACCOUNTS } from '../../src/server/seed.ts'
import { PATTERNS, patternFor } from '../../src/web/content/algorithms.ts'
import { aliases, allBrands, brandOf, plainLabel } from '../../src/web/content/brands.ts'
import { CASES, LESSON_ORDER, LESSONS, lessonFor, nextLesson } from '../../src/web/content/catalog.ts'
import { directory } from '../../src/web/content/companies.js'
import { dictionary } from '../../src/web/content/glossary.js'
import { pictureAt, wires, type Movie } from '../../src/web/content/movie.ts'
import { explainPieces, PLAIN } from '../../src/web/content/plain.ts'
import { PLAYBOOKS } from '../../src/web/content/playbooks.ts'
import { CATEGORY_LABEL, ERROR_TEXT, pick } from '../../src/web/i18n.tsx'

const LANGS = ['ru', 'en', 'ko'] as const
const BROKEN = /undefined|NaN|\[object Object\]|Infinity/

const threeTexts = (text: string, where: string) => {
  const parts = text.split('|')
  assert.ok(parts.length === 1 || (parts.length === 3 && parts.every(part => part.trim())), `${where}: ${text}`)
  assert.doesNotMatch(text, BROKEN, where)
}
/** Every sentence and every label of an animation. */
const textsOf = ({ nodes, steps, meter }: Movie) => [
  ...nodes.map(node => node.name), ...Object.entries(meter ?? {}).flat(),
  ...[...nodes, ...steps.flat().flatMap(beat => Object.values(beat.set ?? {}))].flatMap(look => [look.mark ?? '', ...(look.rows ?? []).flatMap(row => row.slice(0, 2) as string[])]),
  ...steps.flat().flatMap(beat => [beat.say, beat.tag ?? '', ...Object.entries(beat.meter ?? {}).flat()]),
].filter(Boolean)

test('the library is complete and every lesson is studied once', () => {
  assert.deepEqual([LESSONS.length, CASES.length], [29, 42])
  assert.deepEqual([...LESSON_ORDER].sort((a, b) => a - b), LESSONS.map((_, index) => index))
  assert.equal(new Set((directory as string[][]).map(row => row[0])).size, 500)
  for (const row of dictionary as string[][]) assert.equal(row.filter(text => text.trim()).length, 4)
  const visited = new Set<number>()
  for (let index = LESSON_ORDER[0]!; !visited.has(index); index = nextLesson(index)) visited.add(index)
  assert.equal(visited.size, LESSONS.length)
})

test('every lesson has all its texts in three languages', () => {
  for (const [index, lesson] of LESSONS.entries()) {
    const texts = [lesson.title, lesson.summary, lesson.like, ...lesson.steps.flatMap(step => [step.title, step.text]), ...lesson.term, lesson.quiz[0], ...lesson.quiz[1], lesson.quiz[3], ...lesson.more, ...textsOf(lesson.movie)]
    for (const text of texts) threeTexts(text, `lesson ${index}`)
    assert.equal(lesson.steps.length, lesson.movie.steps.length, `lesson ${index}`)
    assert.ok(lesson.steps.length >= 4 && lesson.quiz[1].length >= 3 && lesson.quiz[1][lesson.quiz[2]], `lesson ${index}`)
  }
  for (const entry of CASES) for (const text of [entry.question, entry.brief, ...entry.steps.flatMap(step => [step.title, step.text]), ...textsOf(entry.movie)]) threeTexts(text, `case ${entry.index}`)
})

test('every animation can be played: nothing points at a missing part and something changes in every step', () => {
  for (const [name, movie] of [...LESSONS.map((lesson, index) => [`lesson ${index}`, lesson.movie] as const), ...CASES.map(entry => [`case ${entry.index}`, entry.movie] as const)]) {
    const ids = new Set(movie.nodes.map(node => node.id))
    assert.equal(ids.size, movie.nodes.length, name)
    assert.equal(new Set(movie.nodes.map(node => node.at.join())).size, movie.nodes.length, `${name}: two parts in one place`)
    for (const [index, beats] of movie.steps.entries()) {
      const where = `${name}, step ${index}`
      assert.ok(beats.length > 0, where)
      for (const beat of beats) {
        const used = [...(beat.go?.split('>') ?? []), ...Object.keys(beat.set ?? {}), ...Object.keys(beat.flow ?? {}).flatMap(way => way.split('>'))]
        for (const id of used) assert.ok(ids.has(id), `${where}: ${id}`)
        assert.ok(used.length > 0 || beat.meter || beat.say, where)
      }
      assert.notDeepEqual(pictureAt(movie, index, beats.length - 1, true), index ? pictureAt(movie, index - 1, movie.steps[index - 1]!.length - 1, true) : null, `${where} changes nothing`)
    }
    assert.ok(movie.nodes.length === 1 || wires(movie).length > 0, name)
  }
})

test('algorithm animations end with the correct answer in every language', () => {
  const answer: Record<string, (rows: { label: string; cells: { value: string }[] }[]) => unknown> = {
    'sliding-window': rows => rows[2]!.cells[0]!.value === '4',
    'binary-search': rows => rows[1]!.cells[1]!.value === '5',
    bfs: rows => rows.every(row => row.cells.every(cell => cell.value !== 'o')),
    'topological-sort': rows => rows[2]!.cells.map(cell => cell.value).join() === 'Git,SQL,API,Cache,Deploy',
    'union-find': rows => rows[2]!.cells[0]!.value === '3',
    'top-k': rows => rows[1]!.cells.map(cell => cell.value).join() === '7,8,9',
    lru: rows => rows[1]!.cells.map(cell => cell.value).join() === 'C=3,A=1,D=4',
    stack: rows => rows[1]!.cells.length === 0,
    dp: rows => rows[2]!.cells[6]!.value === '2',
    hashing: rows => rows[1]!.cells[0]!.value === '8 → 0',
  }
  for (const pattern of PATTERNS) {
    for (const lang of LANGS) {
      const frames = pattern.frames(text => pick(text, lang))
      assert.equal(Boolean(answer[pattern.id]!(frames.at(-1)!.rows)), true, `${pattern.id}: ${JSON.stringify(frames.at(-1)!.rows)}`)
      assert.doesNotMatch(JSON.stringify(frames), BROKEN)
      assert.equal(frames.every(frame => frame.caption.length > 10 && !frame.caption.includes('|')), true, pattern.id)
    }
  }
})

test('every interface text has three languages', () => {
  const texts = [
    ...PLAIN.map(term => term.text), ...Object.values(CATEGORY_LABEL), ...Object.values(ERROR_TEXT), ...PATTERNS.flatMap(pattern => [pattern.name, pattern.when]),
    ...PLAYBOOKS.flatMap(playbook => [playbook.name, ...playbook.checklist, ...playbook.flow.flatMap(stage => [stage.title, stage.text])]),
  ]
  for (const text of texts) assert.equal(text.split('|').filter(part => part.trim()).length, 3, text)
  for (const playbook of PLAYBOOKS) for (const stage of playbook.flow) assert.equal(Math.max(stage.from, stage.to) < playbook.nodes.length, true)
})

test('questions are matched with a fitting lesson and technique', () => {
  assert.equal(lessonFor({ category: 'system_design', topics: ['websocket', 'consistency'] }), 21)
  assert.equal(lessonFor({ category: 'behavioral', topics: ['payments'] }), null)
  assert.equal(patternFor(['graphs', 'union-find'])!.id, 'union-find')
  assert.equal(patternFor(['graphs', 'dijkstra'])!.id, 'bfs')
  assert.equal(patternFor(['debugging']), undefined)
})

test('plain-language terms are found once, in any language, without changing the text', () => {
  const terms = (text: string) => explainPieces(text).filter(piece => piece.term).map(piece => piece.term!.id)
  assert.deepEqual(terms('Кэш и очередь. Ещё один кэш.'), ['cache', 'queue'])
  assert.deepEqual(terms('Put a load balancer before the replicas'), ['balancer', 'replica'])
  assert.deepEqual(terms('캐시와 큐'), ['cache', 'queue'])
  assert.deepEqual(terms('Гонка за временем, indexed'), ['race'])
  const text = 'Kafka хранит, CDN раздаёт, TTL истекает'
  assert.equal(explainPieces(text).map(piece => piece.text).join(''), text)
})

test('every company of a case or of the stored questions has its own sign, and a company without one always gets the same letters', () => {
  for (const name of [...CASES.map(entry => entry.company), ...ACCOUNTS.map(account => account.company)]) assert.ok(brandOf(name), name)
  for (const [alias, name] of Object.entries(aliases)) assert.equal(brandOf(alias.toUpperCase()), brandOf(name), alias)
  for (const name of allBrands) {
    const brand = brandOf(name)!
    assert.match(brand.label, /^#[0-9a-f]{6}$/, name)
    assert.match(brand.box ?? '0 0 24 24', /^(-?[\d.]+ ){3}[\d.]+$/, name)
    assert.ok(brand.art.startsWith('<') ? !/<script|\son\w+=|href="http/i.test(brand.art) : /^[Mm][-\d. ]/.test(brand.art) && brand.fill, name)
  }
  assert.deepEqual(plainLabel('Ford Motor'), plainLabel('Ford Motor'))
  assert.equal(plainLabel('Ford Motor').letters, 'FM')
  assert.equal(plainLabel('토스').letters, '토')
  assert.equal(plainLabel('...').letters, '.')
})

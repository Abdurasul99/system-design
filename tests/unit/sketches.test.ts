// The drawings next to the hints: made by the real algorithm, on a real case, in three languages.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isRight } from '../../src/web/code/problem.ts'
import { placesOf, tree, type Block, type Lesson } from '../../src/web/code/sketch.ts'
import { PROBLEMS } from '../../src/web/content/problems/index.ts'
import { lessonOf, SKETCHES } from '../../src/web/content/problems/sketches/index.ts'

const LANGS = ['ru', 'en', 'ko'] as const
const draw = (problem: (typeof PROBLEMS)[number], lang: number): Lesson => lessonOf(problem, text => { const parts = String(text).split('|'); assert.equal(parts.length, 3, String(text)); return parts[lang]! })!
const wordsOf = (block: Block): string[] => {
  switch (block.kind) {
    case 'note': return [block.text]
    case 'row': return [block.label, ...block.cells.flatMap(cell => [cell.value, cell.under])]
    case 'grid': return [block.label, ...block.rows.flat().map(cell => cell.value)]
    case 'tree': return block.nodes.flatMap(node => (node ? [node.value, node.under] : []))
    case 'graph': return [...block.nodes.flatMap(node => [node.value, node.under]), ...block.edges.map(edge => edge.label)]
    case 'bars': return block.cells.flatMap(cell => [cell.value, cell.under])
    case 'spans': return [block.label]
  }
}

test('every problem has its drawings, and no drawing is left without a problem', () => {
  assert.deepEqual(Object.keys(SKETCHES).sort(), PROBLEMS.map(problem => problem.id).sort())
})

for (const problem of PROBLEMS) test(`drawing: ${problem.id}`, () => {
  const [, expected] = problem.cases[SKETCHES[problem.id]!.of]!, before = JSON.stringify(problem.cases)
  const lessons = LANGS.map((_, lang) => draw(problem, lang))
  assert.equal(JSON.stringify(problem.cases), before, 'the case itself is not changed')
  for (const [lang, { one, two, walk, answer }] of lessons.entries()) {
    assert.ok(isRight(problem, answer, expected), `the drawing ends with ${JSON.stringify(answer)}, right is ${JSON.stringify(expected)}`)
    assert.ok(one.length && two.length, 'both hints have a picture')
    assert.ok(walk.length >= 2 && walk.length <= 14, `${walk.length} steps`)
    for (const { say, blocks } of walk) {
      assert.ok(say.length > 15 && say.length < 330, `${say.length}: ${say}`)
      assert.ok(blocks.length > 0 && blocks.length <= 6)
    }
    const words = [...one, ...two, ...walk.flatMap(frame => frame.blocks)].flatMap(wordsOf).concat(walk.map(frame => frame.say)).join(' ')
    assert.doesNotMatch(words, /undefined|NaN|\[object|null/)
    if (LANGS[lang] !== 'ru') assert.doesNotMatch(words, /[а-яё]/i)
    if (LANGS[lang] === 'en') assert.doesNotMatch(words, /[가-힣]/)
    // Every step shows something new.
    assert.equal(new Set(walk.map(frame => JSON.stringify(frame))).size, walk.length)
    for (const block of [...one, ...two, ...walk.flatMap(frame => frame.blocks)]) {
      if (block.kind === 'spans') for (const span of block.spans) assert.ok(span.from <= span.to && span.to <= block.end, JSON.stringify(block))
      if (block.kind === 'graph') { const ids = block.nodes.map(node => node.id); for (const edge of block.edges) assert.ok(ids.includes(edge.from) && ids.includes(edge.to)) }
    }
  }
})

test('a tree is drawn like its list of levels says', () => {
  const block = tree([3, 9, 20, null, null, 15, 7]) as Extract<Block, { kind: 'tree' }>
  assert.deepEqual(placesOf(block.nodes).filter((_, index) => block.nodes[index]), [{ x: 1, y: 0, parent: -1 }, { x: 0, y: 1, parent: 0 }, { x: 3, y: 1, parent: 0 }, { x: 2, y: 2, parent: 2 }, { x: 4, y: 2, parent: 2 }])
  assert.deepEqual(placesOf([]), [])
})

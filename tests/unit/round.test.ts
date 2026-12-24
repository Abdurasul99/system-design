// Rules of a practice round: which problems come, and how a round survives a reload.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { pickRound, readRound, ROUND_MINUTES, secondsLeft } from '../../src/web/code/round.ts'
import { groupOf, GROUPS, problemById, PROBLEMS } from '../../src/web/content/problems/index.ts'

const at = '2026-12-20T00:00:00.000Z'
const solved = (ids: string[], when = at) => ids.map(key => ({ key, streak: 1, reviewedAt: when }))
/** The same numbers every time */
const dice = (seed: number) => () => { seed = (seed * 16_807) % 2_147_483_647; return seed / 2_147_483_647 }
const rounds = (notes: ReturnType<typeof solved>) => Array.from({ length: 200 }, (_, index) => pickRound(GROUPS, notes, dice(index + 1)))

describe('choosing the problems', () => {
  test('an easy one first, then a harder one of another technique', () => {
    // Act
    const all = rounds([])
    // Assert
    assert.ok(all.every(([first, second]) => first.level === 'Easy' && second.level === 'Medium' && groupOf(first) !== groupOf(second)))
    assert.ok(new Set(all.map(([, second]) => second.id)).size > 15, 'the rounds differ')
  })

  test('solved problems do not come while there are new ones', () => {
    // Arrange
    const known = PROBLEMS.slice(0, 30).map(problem => problem.id)
    // Act
    const all = rounds(solved(known))
    // Assert
    assert.ok(all.flat().every(problem => !known.includes(problem.id)))
  })

  test('a new problem of a technique the person has met is preferred', () => {
    // Arrange
    const notes = solved(['two-sum', 'reverse-list'])
    // Act
    const all = rounds(notes)
    // Assert
    assert.ok(all.every(([, second]) => ['hashing', groupOf(problemById('reverse-list')!).id].includes(groupOf(second).id)))
  })

  test('hard problems come only to those who have solved many', () => {
    // Arrange
    const many = PROBLEMS.filter(problem => problem.level !== 'Hard').slice(0, 24).map(problem => problem.id)
    // Act
    const hard = (notes: ReturnType<typeof solved>) => rounds(notes).filter(([, second]) => second.level === 'Hard').length
    // Assert
    assert.equal(hard(solved(many.slice(0, 10))), 0)
    assert.ok(hard(solved(many)) > 0)
  })

  test('when everything is solved, the oldest ones come back', () => {
    // Arrange
    const notes = [...solved(PROBLEMS.map(problem => problem.id).filter(id => !['trie', 'coin-change'].includes(id)), '2026-12-23T00:00:00.000Z'), ...solved(['trie', 'coin-change'])]
    // Act
    const [first, second] = pickRound(GROUPS, notes, dice(5))
    // Assert
    assert.deepEqual([first.id, second.id].sort(), ['coin-change', 'trie'])
  })
})

describe('a round that is going on', () => {
  const round = { startedAt: at, problems: ['two-sum', 'trie'], language: 'python', code: {} }
  const known = (id: string) => problemById(id) !== undefined

  test('it is found again after a reload', () => {
    assert.deepEqual(readRound(JSON.stringify(round), known), round)
  })
  for (const [name, text] of [['nothing', null], ['broken text', '{"startedAt'], ['a problem that is gone', JSON.stringify({ ...round, problems: ['two-sum', 'gone'] })], ['no time', JSON.stringify({ ...round, startedAt: 'x' })], ['another shape', '[]']] as const) {
    test(`${name} is no round`, () => assert.equal(readRound(text, known), null))
  }
  test('the clock goes on and stops at zero', () => {
    const start = Date.parse(at)
    assert.deepEqual([0, 60, ROUND_MINUTES * 60, 9999].map(seconds => secondsLeft(round, start + seconds * 1000)), [2700, 2640, 0, 0])
  })
})

// The parts of a coding interview that need no page: the clock, the lock of the AI, time and memory, and what the interviewer knows.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { codeSchema } from '../../src/shared/notes.ts'
import { COSTS, judgeCost } from '../../src/web/code/cost.ts'
import { AI_AFTER_MINUTES, later, minutesToAi, newClock, readClock, shown } from '../../src/web/code/focus.ts'
import { factsOf, matching, TOPICS } from '../../src/web/content/problems/facts.ts'
import { problemById, PROBLEMS } from '../../src/web/content/problems/index.ts'

const MINUTE = 60_000
describe('the clock of a problem', () => {
  test('goes on where it stopped, also after a reload', () => {
    let clock = newClock('')
    for (let second = 0; second < 600; second++) clock = later(clock, 1000)
    const again = readClock(JSON.stringify(clock), '')
    assert.deepEqual([shown(again.ms), shown(later(again, 5000).ms)], ['10:00', '10:05'])
  })
  test('starts again only for a new repetition', () => {
    const old = JSON.stringify({ attempt: '', ms: 5 * MINUTE, over: 'solved' })
    assert.deepEqual(readClock(old, ''), { attempt: '', ms: 5 * MINUTE, over: 'solved' })
    assert.deepEqual(readClock(old, '2026-12-20T00:00:00Z'), newClock('2026-12-20T00:00:00Z'))
  })
  test('a computer that slept has not worked, and a clock that went back takes nothing away', () => {
    assert.equal(later(newClock(''), 8 * 60 * MINUTE).ms, 90_000)
    assert.equal(later({ attempt: '', ms: 4000, over: null }, -50_000).ms, 4000)
  })
  test('nothing is counted once it is solved', () => { assert.equal(later({ attempt: '', ms: 4000, over: 'solved' }, 1000).ms, 4000) })
  test('damaged storage starts at zero', () => { for (const text of ['{', 'null', '5', '{"attempt":"","ms":"9"}', '{"attempt":"","ms":-5}', null]) assert.deepEqual(readClock(text, ''), newClock('')) })
  test('the AI opens after 25 minutes, or as soon as the problem is over', () => {
    const after = (minutes: number, over: 'solved' | 'looked' | null = null) => minutesToAi({ attempt: '', ms: minutes * MINUTE, over })
    assert.equal(AI_AFTER_MINUTES, 25)
    assert.deepEqual([after(0), after(0.1), after(24), after(24.99), after(25), after(90), after(3, 'solved'), after(3, 'looked')], [25, 25, 1, 1, 0, 0, 0, 0])
  })
})

test('a solution from before the steps opens with the code', () => {
  assert.deepEqual(codeSchema.parse({ language: 'python', python: 'x' }), { language: 'python', python: 'x', javascript: '', step: 'code', asked: [], plan: '', time: '', memory: '', attempt: '' })
})

describe('time and memory', () => {
  const judge = (id: string, which: 0 | 1, given: string) => judgeCost(problemById(id)!, which, given)
  test('the best answer is right however it is written, for every problem', () => {
    for (const problem of PROBLEMS) for (const which of [0, 1] as const) {
      const best = problem.cost[which]
      for (const text of [best, best.toLowerCase().replaceAll(' ', ''), best.replaceAll(' · ', '*').replaceAll('²', '^2').replaceAll('ⁿ', '^n')]) assert.equal(judgeCost(problem, which, text), 'same', `${problem.id}: ${text}`)
      // Every button gets an answer, so nobody is left with "cannot compare" for a common one.
      for (const cost of COSTS) assert.notEqual(judgeCost(problem, which, cost), 'unknown', `${problem.id}: ${cost}`)
    }
  })
  test('slower, too good to be true, and several sizes', () => {
    assert.deepEqual([judge('two-sum', 0, 'O(n²)'), judge('two-sum', 0, 'O(1)'), judge('two-sum', 1, 'O(n²)'), judge('two-sum', 0, 'fast')], ['slower', 'less', 'slower', 'unknown'])
    assert.deepEqual([judge('k-closest', 0, 'O(n log n)'), judge('number-of-islands', 0, 'O(n)'), judge('number-of-islands', 0, 'O(n²)'), judge('number-of-islands', 0, 'O(m*n)')], ['near', 'near', 'near', 'same'])
    assert.deepEqual([judge('valid-sudoku', 0, 'O(1)'), judge('tree-diameter', 1, 'O(n)'), judge('longest-unique-substring', 1, 'O(1)'), judge('course-schedule', 0, 'O(V + E)')], ['same', 'same', 'same', 'same'])
  })
})

describe('what the interviewer knows', () => {
  for (const problem of PROBLEMS) test(problem.id, () => {
    const facts = factsOf(problem.id)
    assert.ok(facts.length >= 3 && facts.length <= 6, `${facts.length} facts`)
    assert.ok(facts.some(fact => fact.topic === 'size' || fact.topic === 'calls'), 'the length of the input is always worth asking')
    for (const { ask, answer } of facts) for (const text of [ask, answer]) {
      const [ru, en, ko, ...more] = text.split('|')
      assert.ok(ru && en && ko && !more.length, text)
      assert.match(ko, /[가-힣\d]/); assert.doesNotMatch(en + ko, /[а-яё]/i); assert.doesNotMatch(ru + en, /[가-힣]/)
      assert.ok(Math.max(ru.length, en.length) < 170, text)
    }
    // The technique stays the work of the person.
    assert.doesNotMatch(facts.map(fact => fact.answer.split('|')[1]).join(' '), /\b(hash|heap|stack of|two pointers|binary search\b(?! tree)|sliding|dynamic|recurs(?!ion is fine)|breadth|depth-first|greedy|backtrack|sort (it|them|first))/i)
    // The test with a large input is not larger than what was promised.
    if (problem.speed) {
      const [args] = problem.speed(), longest = problem.methods ? args.length : Math.max(...args.map(value => (Array.isArray(value) || typeof value === 'string' ? value.length : 0)))
      const promised = facts.flatMap(fact => (fact.topic === 'size' || fact.topic === 'calls' ? (fact.answer.split('|')[1]!.match(/\d[\d,]*/g) ?? []).map(number => Number(number.replaceAll(',', ''))) : []))
      assert.ok(Math.max(...promised) >= longest * 0.95, `${longest} in the tests, ${promised.join(', ')} promised`)
    }
  })

  test('the usual questions are understood without an AI, in three languages', () => {
    const first = (id: string, question: string) => { const facts = factsOf(id); return matching(facts, question).map(index => facts[index]!.topic ?? facts[index]!.ask.split('|')[1]) }
    for (const [question, topic] of [
      ['How long can the array be?', 'size'], ['what is the max length of nums', 'size'], ['Какой длины массив?', 'size'], ['배열의 길이는 얼마인가요?', 'size'],
      ['Can there be negative numbers?', 'values'], ['Бывают отрицательные числа?', 'values'], ['음수도 있나요?', 'values'],
      ['Are there duplicates?', 'repeats'], ['Числа могут повторяться?', 'repeats'], ['중복이 있나요?', 'repeats'],
      ['Is the array sorted?', 'order'], ['Массив отсортирован?', 'order'], ['정렬되어 있나요?', 'order'],
    ] as const) assert.ok(first('two-sum', question).includes(topic), `${question} → ${first('two-sum', question)}`)
    assert.deepEqual(first('longest-consecutive', 'Can the input be empty?'), ['empty'])
    assert.deepEqual(first('number-of-islands', 'Do cells connect diagonally at the corners?'), ['Do cells connect at the corners?'])
    assert.deepEqual(first('two-sum', 'How is the weather in Seoul?'), [])
    assert.ok(Object.keys(TOPICS).length > 5)
  })
})

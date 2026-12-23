// The check of a story works in three languages and never needs an AI.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { isQuoteOf } from '../../src/server/ai/quotes.ts'
import { checkStory, EMPTY_STORY, secondsToSay, THEME_IDS, themesOf, type Story } from '../../src/shared/story.ts'
import { PREPARED, THEME_INFO } from '../../src/web/content/behavioral.ts'

const failed = (story: Partial<Story>) => checkStory({ ...EMPTY_STORY, ...story }).filter(check => !check.ok).map(check => check.id)
const long = (sentence: string, times: number) => Array(times).fill(sentence).join(' ')

describe('checking a story', () => {
  test('nothing is said about an empty story', () => assert.deepEqual(checkStory(EMPTY_STORY), []))

  test('a good story passes in English, Russian and Korean', () => {
    assert.deepEqual(failed({ situation: 'The report took a minute.', task: 'I had to fix it in a week.', action: long('I measured the query, found a missing index and added it myself.', 14), result: 'It takes 2 seconds now.', lesson: 'I measure first.' }), [])
    assert.deepEqual(failed({ situation: 'Отчёт грузился минуту.', task: 'Мне дали неделю.', action: long('Я замерил запрос, нашёл пропущенный индекс и сам добавил его в базу.', 14), result: 'Теперь отчёт открывается вдвое быстрее.', lesson: 'Сначала я измеряю.' }), [])
    assert.deepEqual(failed({ situation: '보고서가 1분 걸렸습니다.', task: '일주일 안에 고쳐야 했습니다.', action: long('제가 쿼리를 측정하고 빠진 인덱스를 찾아 직접 추가했습니다.', 18), result: '지금은 2초입니다.', lesson: '먼저 측정합니다.' }), [])
  })

  test('every weakness is named', () => {
    assert.deepEqual(failed({ situation: 'It was slow.' }), ['complete'])
    assert.deepEqual(failed({ situation: long('Our company had a very long history.', 6), task: 'We had to fix it.', action: 'We added an index and we were happy.', result: 'It became faster.', lesson: 'Good.' }), ['length', 'setup', 'own', 'number'])
    assert.deepEqual(failed({ situation: 'Было медленно.', task: 'Надо починить.', action: long('Мы нашли причину, и наша команда всё исправила.', 30), result: 'Стало лучше.', lesson: 'Да.' }), ['own', 'number'])
    assert.deepEqual(failed({ situation: '느렸습니다.', task: '고쳐야 했습니다.', action: long('우리 팀이 원인을 찾았고 우리는 함께 고쳤습니다.', 20), result: '좋아졌습니다.', lesson: '네.' }), ['own', 'number'])
  })

  test('letters inside of other words are not "I" and not "we"', () => {
    assert.ok(failed({ action: 'We did it with a mini iPhone in Miami' }).includes('own'))
    assert.ok(!failed({ action: 'I used a sewer pipe, was used, focus' }).includes('own'))
  })

  test('time to say a text', () => {
    assert.equal(secondsToSay(long('word', 130)), 60)
    assert.equal(secondsToSay(''), 0)
    assert.equal(secondsToSay('가'.repeat(290)), 60)
  })
})

test('questions of the database find their themes', () => {
  assert.deepEqual(themesOf('Conflict with a product manager'), ['conflict', 'pushback'])
  assert.deepEqual(themesOf('Missed deadline'), ['mistake', 'deadline'])
  assert.deepEqual(themesOf('Something you owned broke in production'), ['incident'])
  assert.deepEqual(themesOf('Reverse a linked list'), [])
})

test('every theme and every prepared answer has all its texts in three languages', () => {
  assert.deepEqual(THEME_INFO.map(info => info.id).sort(), [...THEME_IDS].sort())
  const texts = [...THEME_INFO.flatMap(info => [info.name, ...info.asks, info.checks, info.trap, ...info.next, info.recall]), ...PREPARED.flatMap(entry => [entry.name, entry.ask, ...entry.plan, entry.trap])]
  for (const text of texts) {
    const parts = text.split('|')
    assert.ok(parts.length === 3 && parts.every(part => part.trim()), text)
    assert.ok(!/[а-яё]/i.test(parts[1]! + parts[2]!), `Russian letters: ${text}`)
    assert.match(parts[2]!, /[가-힣]/)
  }
  assert.ok(THEME_INFO.every(info => info.asks.length >= 2 && info.next.length === 2))
  assert.equal(new Set(PREPARED.map(entry => entry.id)).size, PREPARED.length)
})

test('a quote counts only when the words really stand there', () => {
  const cv = 'Built REST APIs with Node.js,\nTypeScript and PostgreSQL'
  assert.ok(isQuoteOf('REST APIs with Node.js, TypeScript', cv))
  assert.ok(isQuoteOf('postgresql', cv))
  for (const wrong of ['', ' ', '.', 'Java', 'Script and', 'REST APIs with Go']) assert.ok(!isQuoteOf(wrong, cv), wrong)
})

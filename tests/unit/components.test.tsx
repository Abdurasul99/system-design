import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Lang, Practice } from '../../src/shared/types.ts'
import { Company, formatDate, Missing, Notice, Rich, Safe } from '../../src/web/components/ui.tsx'
import { LangContext } from '../../src/web/i18n.tsx'
import { loadEstimate } from '../../src/web/pages/Learn.tsx'
import { LeetCodeLink, position, siteOf } from '../../src/web/pages/Questions.tsx'

const render = (node: ReactNode, lang: Lang = 'en') => renderToStaticMarkup(<LangContext value={lang}>{node}</LangContext>)

describe('components', () => {
  test('AI text cannot insert HTML into the page', () => {
    // Arrange
    const text = '<img src=x onerror=alert(1)> **bold** `code`\n```html\n<script>1</script>\n```'
    // Act
    const html = render(<Rich text={text} />)
    // Assert
    assert.doesNotMatch(html, /<img|<script/)
    assert.match(html, /<b>bold<\/b>.*<code>code<\/code>.*<pre[^>]*>&lt;script&gt;/s)
  })

  test('an unclosed code block still renders', () => {
    // Arrange
    const text = 'Look:\n```python\nprint(1)'
    // Act
    const html = render(<Rich text={text} />)
    // Assert
    assert.match(html, /<pre[^>]*>print\(1\)<\/pre>/)
  })

  test('an unknown error code shows the general message, never the code', () => {
    // Arrange
    const code = 'something_new'
    // Act
    const html = render(<Notice code={code} />)
    // Assert
    assert.match(html, /Something went wrong/)
    assert.doesNotMatch(html, /something_new/)
  })

  test('a company without a sign gets its first letters', () => {
    // Arrange
    const name = 'Zebra Corp'
    // Act
    const html = render(<Company name={name} />)
    // Assert
    assert.match(html, /aria-hidden="true"><b class="sign">ZC<\/b><\/span>Zebra Corp/)
  })

  test('a similar LeetCode task is labelled as similar and opens safely', () => {
    // Arrange
    const practice: Practice = { id: 253, title: 'Meeting Rooms II', url: 'https://leetcode.com/problems/meeting-rooms-ii/', difficulty: 'Medium', paid: true, same: false }
    // Act
    const html = render(<LeetCodeLink practice={practice} />)
    // Assert
    assert.match(html, /rel="noopener noreferrer".*Similar: LeetCode 253.*Medium.*subscribers only/)
  })

  test('a part that breaks is replaced by a message, not by a blank page', () => {
    // Arrange
    const parts = [new Safe({ children: 'content' }), new Safe({ children: 'content', silent: true })]
    const before = parts.map(part => render(part.render()))
    // Act
    for (const part of parts) part.state = Safe.getDerivedStateFromError()
    const [page, silent] = parts.map(part => render(part.render()))
    // Assert
    assert.deepEqual([before, silent], [['content', 'content'], ''])
    assert.match(page!, /Something broke on this page.*Open again/s)
  })

  for (const [lang, expected] of [['ru', 'Здесь ничего нет'], ['en', 'Nothing here'], ['ko', '아무것도 없습니다']] as const) {
    test(`the missing page speaks ${lang}`, () => {
      // Arrange
      const page = <Missing href="#/questions" label="Вопросы|Questions|질문" />
      // Act
      const html = render(page, lang)
      // Assert
      assert.ok(html.includes(expected) && html.includes('href="#/questions"'))
    })
  }
})

describe('small helpers of the screens', () => {
  test('a reported day does not move with the time zone', () => {
    // Arrange
    const day = '2026-12-06'
    // Act
    const shown = formatDate(day, 'en')
    // Assert
    assert.equal(shown, 'December 6, 2026')
  })

  test('a moment is shown as the local day of the reader', () => {
    // Arrange
    const moment = '2026-12-23T23:30:00.000Z'
    const local = new Date(moment).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })
    // Act
    const shown = formatDate(moment, 'en')
    // Assert
    assert.equal(shown, local)
  })

  test('an unknown position is left out', () => {
    // Arrange
    const source = { role: 'Not reported', level: '' }
    // Act
    const shown = position(source)
    // Assert
    assert.equal(shown, '')
  })

  test('a source is named by its site', () => {
    // Arrange
    const url = 'https://www.fastprep.io/a/b?c=1'
    // Act
    const site = siteOf(url)
    // Assert
    assert.equal(site, 'fastprep.io')
  })

  test('the load model has no backlog while capacity is enough', () => {
    // Arrange
    const [input, rate, workers, bytes] = [500, 400, 1, 200] as const
    // Act
    const [slow, fast] = [loadEstimate(input, rate, workers, bytes), loadEstimate(input, rate, workers + 1, bytes)]
    // Assert
    assert.deepEqual([slow.backlog, fast.backlog, fast.gigabytes], [6000, 0, '8.64'])
  })
})

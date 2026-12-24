// What the tests say about a solution. Shared by a single problem and by the practice round.
import { argumentsOf, isRight, nameIn, type Case, type Json, type Language, type Problem } from '../code/problem.ts'
import type { Outcome } from '../code/run.ts'
import { useT } from '../i18n.tsx'

/** A value the way the chosen language writes it. A table gets one line per row. */
export function written(value: Json | undefined, language: Language): string {
  const one = (entry: Json): string => {
    if (entry === null) return language === 'python' ? 'None' : 'null'
    if (typeof entry === 'boolean') return language === 'python' ? (entry ? 'True' : 'False') : String(entry)
    if (Array.isArray(entry)) return `[${entry.map(one).join(', ')}]`
    if (typeof entry === 'object') return (entry.oneOf as Json[]).map(one).join(' / ')
    return JSON.stringify(entry)
  }
  if (value === undefined) return ''
  const table = Array.isArray(value) && value.length > 1 && value.every(row => Array.isArray(row) && row.length > 1) && one(value).length > 44
  const text = table ? `[\n${(value as Json[]).map(row => `  ${one(row)}`).join(',\n')}\n]` : one(value)
  return text.length > 420 ? `${text.slice(0, 400)}…` : text
}
const call = (entry: Json, language: Language) => { const [method, ...rest] = entry as [string, ...Json[]]; return `${nameIn(language, method)}(${rest.map(value => written(value, language)).join(', ')})` }

/** The input of a test: named values, or the calls of a class with their answers up to the first wrong one. */
export function Input({ problem, language, of: [args, expected], got }: { problem: Problem; language: Language; of: Case; got?: Json | undefined }) {
  const { t } = useT()
  if (!problem.methods) return <pre tabIndex={0}>{argumentsOf(problem).map((param, index) => `${nameIn(language, param.name)} = ${written(args[index]!, language)}`).join('\n')}</pre>
  const answers = expected as Json[], given = Array.isArray(got) ? got : null
  const wrong = given ? answers.findIndex((answer, index) => !isRight({}, given[index], answer)) : -1
  const shown = args.slice(0, Math.min(wrong < 0 ? args.length : wrong + 1, 14))
  return (
    <pre tabIndex={0}>{shown.map((entry, index) => {
      const answer = answers[index]!
      return `${call(entry, language)}${index === wrong ? `  →  ${written(given![index], language)}   ${t('нужно|expected|정답')}: ${written(answer, language)}` : answer === null ? '' : `  →  ${written(answer, language)}`}`
    }).join('\n')}{shown.length < args.length ? '\n…' : ''}</pre>
  )
}

export function Cost({ problem }: { problem: Problem }) {
  const { t } = useT()
  return <details className="cost"><summary>{t('Время и память лучшего решения|Time and memory of the best solution|최적 풀이의 시간과 메모리')}</summary><p>{t('Время|Time|시간')} <b>{problem.cost[0]}</b>, {t('память|memory|메모리')} <b>{problem.cost[1]}</b></p></details>
}

/** The first test that failed is shown in full; one mistake at a time is enough. */
export function Verdict({ problem, language, outcome, cases }: { problem: Problem; language: Language; outcome: Outcome; cases: Case[] }) {
  const { t } = useT()
  const { results, broken, late } = outcome
  const at = (line: number | null) => (line ? t(`Строка ${line}. |Line ${line}. |${line}행. `) : '')
  if (broken) {
    const text = broken.message === 'timeout' ? t('Не удалось загрузить Python. Проверь интернет и попробуй ещё раз, или реши на JavaScript.|Python could not be loaded. Check your connection and try again, or solve it in JavaScript.|Python을 불러오지 못했습니다. 연결을 확인하고 다시 시도하거나 JavaScript로 푸세요.') : `${at(broken.line)}${broken.message}`
    return <div className="verdict bad"><b>{t('Код не запустился|The code did not start|코드가 실행되지 않았습니다')}</b><pre tabIndex={0}>{text}</pre></div>
  }
  const wrong = results.findIndex(result => !result.ok)
  const shown = wrong >= 0 ? wrong : late
  const result = wrong >= 0 ? results[wrong]! : undefined
  const isSpeed = shown !== null && shown >= problem.cases.length
  const passed = results.filter(entry => entry.ok).length
  return (
    <div className={outcome.passed ? 'verdict good' : 'verdict bad'}>
      <p><b>{t(`Пройдено тестов: ${passed} из ${cases.length}|Tests passed: ${passed} of ${cases.length}|통과한 테스트: ${cases.length}개 중 ${passed}개`)}</b>
        <span className="dots tests" aria-hidden="true">{cases.map((_, index) => <i key={index} className={results[index]?.ok ? 'on s4' : results[index] || index === late ? 'on s1' : ''} />)}</span></p>
      {shown !== null && shown >= 0 && (
        <>
          {result?.error ? <p>{t('Ошибка|Error|오류')}: <code>{at(result.error.line)}{result.error.message}</code></p>
            : late === shown ? <p>{isSpeed ? t('Слишком медленно на большом входе. Ответы верные, но нужен приём быстрее.|Too slow on a large input. The answers are right, but you need a faster technique.|큰 입력에서 너무 느립니다. 답은 맞지만 더 빠른 기법이 필요합니다.') : t('Код не остановился. Похоже на бесконечный цикл.|The code did not stop. It looks like an endless loop.|코드가 멈추지 않았습니다. 무한 루프 같습니다.')}</p>
              : <p>{isSpeed ? t('Ошибка на большом входе.|Wrong on a large input.|큰 입력에서 틀렸습니다.') : t('На этом примере ответ другой:|This example has a different answer:|이 예시에서 답이 다릅니다:')}</p>}
          {!isSpeed && <Input problem={problem} language={language} of={cases[shown]!} got={result?.got} />}
          {result && !result.error && !problem.methods && !isSpeed && <dl><div><dt>{t('Твой ответ|Your answer|내 답')}</dt><dd><code>{written(result.got, language)}</code></dd></div><div><dt>{t('Правильный|Correct|정답')}</dt><dd><code>{written(cases[shown]![1], language)}</code></dd></div></dl>}
          {result?.printed && <><p>{t('Ты напечатал|You printed|출력')}:</p><pre tabIndex={0}>{result.printed}</pre></>}
        </>
      )}
      {outcome.passed && results.some(entry => entry.printed) && <><p>{t('Ты напечатал|You printed|출력')}:</p><pre tabIndex={0}>{results.find(entry => entry.printed)!.printed}</pre></>}
    </div>
  )
}

import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react'
import { isDue, progressOf, type CodeNote, type Note } from '../../shared/notes.ts'
import type { Question } from '../../shared/types.ts'
import { api, errorCode, useApi } from '../api.ts'
import { argumentsOf, isRight, LANGUAGES, nameIn, starter, type Case, type Json, type Language, type Problem } from '../code/problem.ts'
import { run, type Outcome } from '../code/run.ts'
import { AskContext } from '../components/players.tsx'
import { Company, Explain, formatDate, Icon, Missing, Notice } from '../components/ui.tsx'
import { groupOf, GROUPS, problemById, PROBLEMS } from '../content/problems/index.ts'
import { useT } from '../i18n.tsx'
import { readDraft, saveDraft } from '../progress.ts'

const Editor = lazy(() => import('../components/Editor.tsx'))

type Notes = Note<CodeNote>[]
const LEVEL = { Easy: 'лёгкая|easy|쉬움', Medium: 'средняя|medium|보통', Hard: 'сложная|hard|어려움' }

/** Which companies asked a problem, from the reports of candidates in the database. */
const askedAt = (questions: Question[] | null, problem: Problem) => [...new Set((questions ?? []).filter(question => question.leetcode?.same && question.leetcode.id === problem.leetcode).map(question => question.company))]

export default function Coding({ id, params }: { id: string | undefined; params: URLSearchParams }) {
  const problem = problemById(id)
  if (id && !problem) return <Missing href="#/practice/code" label="Все задачи|All problems|모든 문제" />
  return problem ? <Solve key={problem.id} problem={problem} question={/^\d{1,9}$/.test(params.get('question') ?? '') ? params.get('question') : null} /> : <List />
}

function List() {
  const { t, lang } = useT()
  const notes = useApi<Notes>('/notes/code')
  const questions = useApi<Question[]>(`/questions?lang=${lang}&category=coding`)
  const noteOf = (problem: Problem) => notes.data?.find(note => note.key === problem.id)
  const solved = PROBLEMS.filter(problem => progressOf(noteOf(problem)) === 'solved').length
  const due = PROBLEMS.filter(problem => isDue(noteOf(problem)))
  const next = due[0] ?? PROBLEMS.find(problem => progressOf(noteOf(problem)) !== 'solved' && !noteOf(problem)?.dueAt)
  return (
    <>
      <h1>{t('Задачи, которые спрашивают чаще всего|The problems asked most often|가장 자주 나오는 문제')}</h1>
      <p className="lead">{t(`${PROBLEMS.length} задач на ${GROUPS.length} приёмов. Решаешь прямо здесь на Python или JavaScript, ответ сразу проверяют тесты.|${PROBLEMS.length} problems for ${GROUPS.length} techniques. Solve them right here in Python or JavaScript; tests check your answer at once.|기법 ${GROUPS.length}가지, 문제 ${PROBLEMS.length}개. 여기서 Python이나 JavaScript로 풀면 테스트가 바로 확인합니다.`)}</p>
      <Notice code={notes.error} />
      <div className="course-progress"><b>{solved} / {PROBLEMS.length}</b><span role="img" aria-label={`${solved} / ${PROBLEMS.length}`}><i style={{ width: `${(solved / PROBLEMS.length) * 100}%` }} /></span></div>
      {notes.data && next && (
        <div className="empty action next-up">
          <span>{due.length ? t(`Пора повторить (${due.length}): |Time to review (${due.length}): |복습할 시간 (${due.length}): `) : t('Следующая: |Next: |다음: ')}<b>{next.title}</b></span>
          <a className="button primary" href={`#/practice/code/${next.id}`}><Icon name="play" />{t('Решать|Solve|풀기')}</a>
        </div>
      )}
      {GROUPS.map(group => (
        <section key={group.id} className="course">
          <div className="course-side"><h2>{t(group.name)}</h2><p>{t(group.sign)}</p></div>
          <ol>
            {group.problems.map(problem => {
              const note = noteOf(problem), progress = progressOf(note), companies = askedAt(questions.data, problem)
              return (
                <li key={problem.id} className={progress === 'solved' ? 'finished' : problem === next ? 'here' : ''}>
                  <span className="station">{progress === 'solved' ? <Icon name="check" /> : PROBLEMS.indexOf(problem) + 1}</span>
                  <div>
                    <a href={`#/practice/code/${problem.id}`}>{problem.title}</a>
                    {progress === 'solved' && <span className="sr-only">{t('Решена|Solved|풀었음')}</span>}
                    <p className="meta">
                      <span className={`grade ${problem.level.toLowerCase()}`}>{t(LEVEL[problem.level])}</span>
                      {isDue(note) ? <span>{t('пора повторить|time to review|복습할 시간')}</span> : progress === 'again' ? <span>{t('вернёмся завтра|back tomorrow|내일 다시')}</span> : progress === 'draft' ? <span>{t('начата|started|시작함')}</span> : null}
                      {companies.length > 0 && <span>{t('спрашивали в|asked at|출제:')} {companies.join(', ')}</span>}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </>
  )
}

/** A value the way the chosen language writes it. A table gets one line per row. */
function written(value: Json | undefined, language: Language): string {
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
function Input({ problem, language, of: [args, expected], got }: { problem: Problem; language: Language; of: Case; got?: Json | undefined }) {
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

const SAVE_AFTER_MS = 1500
interface Draft { at: string; note: CodeNote }
/** The newer of what this browser and the account remember. */
function remembered(name: string, note: Note<CodeNote> | undefined): CodeNote | null {
  try {
    const draft = JSON.parse(readDraft(name) ?? 'null') as Draft | null
    if (draft && (!note || draft.at > note.updatedAt)) return draft.note
  } catch { /* a damaged draft */ }
  return note?.body ?? null
}

function Solve({ problem, question }: { problem: Problem; question: string | null }) {
  const notes = useApi<Notes>('/notes/code')
  // Without the server the problem can still be solved; the draft stays in the browser.
  if (!notes.data && !notes.error) return <div className="waiting" aria-hidden="true"><span /><span /></div>
  return <Workplace problem={problem} question={question} notes={notes.data ?? []} />
}

const GOAL_MINUTES = { Easy: 15, Medium: 25, Hard: 40 }
function Timer({ minutes }: { minutes: number }) {
  const { t } = useT()
  const [start] = useState(Date.now)
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const seconds = Math.max(0, Math.floor((now - start) / 1000))
  return <time className={seconds >= minutes * 60 ? 'clock late' : 'clock'} aria-label={t('Время на задачу|Time for the problem|문제 시간')}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} / {minutes}:00</time>
}

function Workplace({ problem, question, notes }: { problem: Problem; question: string | null; notes: Notes }) {
  const { t, lang } = useT()
  const ask = useContext(AskContext)
  const draftName = `code-${problem.id}`
  const [note, setNote] = useState(() => notes.find(entry => entry.key === problem.id))
  const [code, setCode] = useState<CodeNote>(() => {
    const old = remembered(draftName, note)
    // The language of the last solution is probably the language of the next one.
    const language = old?.language ?? notes[0]?.body.language ?? 'python'
    return { language, python: old?.python || starter(problem, 'python'), javascript: old?.javascript || starter(problem, 'javascript') }
  })
  const [version, setVersion] = useState(0)
  const [hints, setHints] = useState(0)
  const [looked, setLooked] = useState(false)
  const [state, setState] = useState<'idle' | 'loading' | 'running'>('idle')
  const [outcome, setOutcome] = useState<{ of: Outcome; cases: Case[]; language: Language } | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined)
  const stop = useRef<AbortController | null>(null)
  const result = useRef<HTMLDivElement>(null)
  const questions = useApi<Question[]>(`/questions?lang=${lang}&category=coding`)
  const { language } = code
  const group = groupOf(problem)
  const companies = askedAt(questions.data, problem)
  const position = PROBLEMS.indexOf(problem)
  const after = PROBLEMS.slice(position + 1).concat(PROBLEMS.slice(0, position)).find(entry => progressOf(notes.find(known => known.key === entry.id)) !== 'solved')

  const save = (body: CodeNote) => api<Note<CodeNote>>('PUT', `/notes/code/${problem.id}`, body)
  const latest = useRef(code)
  function change(next: CodeNote) {
    latest.current = next
    setCode(next)
    saveDraft(draftName, JSON.stringify({ at: new Date().toISOString(), note: next } satisfies Draft))
    clearTimeout(saving.current)
    saving.current = setTimeout(() => { saving.current = undefined; save(latest.current).then(setNote, () => {}) }, SAVE_AFTER_MS)
  }
  useEffect(() => () => {
    stop.current?.abort()
    if (saving.current === undefined) return
    clearTimeout(saving.current)
    void save(latest.current).catch(() => {})
    // Only when the page is left.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** What the attempt means for the plan: solved alone moves the task further away, a look at the solution brings it back tomorrow. */
  async function review(success: boolean) {
    try {
      clearTimeout(saving.current)
      saving.current = undefined
      await save(latest.current)
      setNote(await api<Note<CodeNote>>('POST', `/notes/code/${problem.id}/review`, { success }))
      if (question) await api('POST', `/questions/${question}/review`, { success, lang })
      setFailure(null)
    } catch (error) { setFailure(errorCode(error)) }
  }
  const counted = useRef(false)
  async function check() {
    if (state !== 'idle') return
    const cases = [...problem.cases, ...(problem.speed ? [problem.speed()] : [])]
    stop.current = new AbortController()
    setState('running')
    setOutcome(null)
    const of = await run(problem, language, latest.current[language], cases, () => setState('loading'), stop.current.signal)
    if (stop.current.signal.aborted) return
    setState('idle')
    setOutcome({ of, cases, language })
    requestAnimationFrame(() => result.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
    if (of.passed && !counted.current) { counted.current = true; await review(!looked) }
  }
  function look() {
    if (looked) return
    setLooked(true)
    if (!counted.current) { counted.current = true; void review(false) }
  }
  const about = `${problem.title}\n${t(problem.text)}\n\n${language}:\n${code[language]}`.slice(0, 1900)

  return (
    <>
      <a className="back" href={question ? `#/questions/${question}` : '#/practice/code'}>← {question ? t('К вопросу|Back to the question|질문으로') : t('Все задачи|All problems|모든 문제')}</a>
      <div className="title-row"><h1>{problem.title}</h1><Timer minutes={GOAL_MINUTES[problem.level]} /></div>
      <div className="solve">
        <div className="solve-task">
          <p className="meta"><span className={`grade ${problem.level.toLowerCase()}`}>{t(LEVEL[problem.level])}</span>{companies.map(name => <Company key={name} name={name} />)}</p>
          <Explain className="prompt" text={t(problem.text)} />
          {problem.cases.slice(0, problem.methods ? 1 : 2).map((entry, index) => (
            <div key={index} className="example">
              <Input problem={problem} language={language} of={entry} />
              {!problem.methods && <p>{t('Ответ|Answer|답')}: <code>{written(entry[1], language)}</code></p>}
            </div>
          ))}
          <h2>{t('Подсказки|Hints|힌트')}</h2>
          {problem.hints.slice(0, hints).map((hint, index) => <p key={index} className="hint"><b>{index + 1}</b>{t(hint)}</p>)}
          {hints < 3
            ? <button className="secondary" onClick={() => setHints(hints + 1)}>{hints === 0 ? t('Дай подсказку|Give me a hint|힌트 주기') : t(`Ещё подсказка (${3 - hints})|One more hint (${3 - hints})|힌트 더 보기 (${3 - hints})`)}</button>
            : <p className="muted">{t('Это вся идея. Попробуй записать её кодом.|That is the whole idea. Try to write it as code.|이것이 전체 아이디어입니다. 코드로 써 보세요.')}</p>}
          <details className="technique"><summary>{t('Как узнать приём|How to recognise the technique|기법 알아보기')}: {t(group.name)}</summary>
            <p>{t(group.sign)}</p><p><a href={`#/learn/algorithms/${group.learn}`}>{t('Посмотреть анимацию|Watch the animation|애니메이션 보기')}</a></p></details>
          <details onToggle={event => { if (event.currentTarget.open) look() }}><summary>{t('Показать решение|Show the solution|풀이 보기')}</summary>
            <p>{t(problem.hints[2])}</p>
            <pre tabIndex={0}>{language === 'python' ? problem.py : problem.js}</pre>
            <Cost problem={problem} />
          </details>
        </div>
        <div className="solve-code">
          <div className="solve-bar">
            <div className="chips" role="group" aria-label={t('Язык|Language|언어')}>{LANGUAGES.map(entry => <button key={entry.id} aria-pressed={entry.id === language} disabled={state !== 'idle'} onClick={() => { change({ ...latest.current, language: entry.id }); setOutcome(null) }}>{entry.name}</button>)}</div>
            <button className="link" disabled={state !== 'idle' || code[language] === starter(problem, language)} onClick={() => { change({ ...latest.current, [language]: starter(problem, language) }); setVersion(version + 1); setOutcome(null) }}>{t('Начать заново|Start over|처음부터')}</button>
          </div>
          <Suspense fallback={<div className="editor" />}>
            <Editor key={`${language}:${version}`} language={language} initial={code[language]} label={t('Твоё решение|Your solution|내 풀이')} onChange={text => change({ ...latest.current, [language]: text })} onRun={() => void check()} />
          </Suspense>
          <div className="links">
            <button className="primary" disabled={state !== 'idle'} onClick={() => void check()}><Icon name="play" />{state === 'idle' ? t('Проверить|Run the tests|테스트 실행') : t('Проверяю…|Running…|실행 중…')}</button>
            {ask && <button className="secondary" onClick={() => ask(t('Посмотри моё решение: верное ли направление и где слабое место? Готовый код не пиши, дай подсказку.|Look at my solution: is the direction right and where is the weak spot? Do not write the code, give me a hint.|내 풀이를 봐 주세요. 방향이 맞나요, 약한 부분은 어디인가요? 코드를 쓰지 말고 힌트만 주세요.'), about)}><Icon name="spark" />{t('Спросить ИИ|Ask AI|AI에게 질문')}</button>}
            <span className="muted">{t('Ctrl+Enter: проверить. Esc, затем Tab: выйти из редактора.|Ctrl+Enter runs the tests. Esc, then Tab leaves the editor.|Ctrl+Enter로 실행, Esc 다음 Tab으로 편집기에서 나갑니다.')}</span>
          </div>
          <div ref={result} aria-live="polite">
            {state === 'loading' && <p className="muted">{t('Загружаю Python, около 5 МБ. Это нужно один раз.|Loading Python, about 5 MB. This happens once.|Python(약 5MB)을 불러오는 중입니다. 한 번만 필요합니다.')}</p>}
            {outcome && <Verdict problem={problem} language={outcome.language} outcome={outcome.of} cases={outcome.cases} />}
            {outcome?.of.passed && (
              <div className="solved">
                <h2>{looked ? t('Все тесты пройдены|All tests passed|모든 테스트 통과') : t('Решил сам, все тесты пройдены|Solved on your own, all tests passed|직접 풀었고 모든 테스트를 통과했습니다')}</h2>
                <p>{t('Теперь скажи вслух, сколько времени и памяти нужно твоему решению, и сравни.|Now say out loud how much time and memory your solution takes, and compare.|이제 풀이의 시간과 메모리를 소리 내어 말하고 비교해 보세요.')}</p>
                <Cost problem={problem} />
                {note?.dueAt && <p>{t('Повторим|We will repeat it on|복습 날짜')}: <b>{formatDate(note.dueAt, lang)}</b></p>}
                {after && <a className="button primary" href={`#/practice/code/${after.id}`}>{t('Следующая|Next|다음')}: {after.title}<Icon name="next" /></a>}
              </div>
            )}
          </div>
          <Notice code={failure} />
        </div>
      </div>
    </>
  )
}

function Cost({ problem }: { problem: Problem }) {
  const { t } = useT()
  return <details className="cost"><summary>{t('Время и память лучшего решения|Time and memory of the best solution|최적 풀이의 시간과 메모리')}</summary><p>{t('Время|Time|시간')} <b>{problem.cost[0]}</b>, {t('память|memory|메모리')} <b>{problem.cost[1]}</b></p></details>
}

/** The first test that failed is shown in full; one mistake at a time is enough. */
function Verdict({ problem, language, outcome, cases }: { problem: Problem; language: Language; outcome: Outcome; cases: Case[] }) {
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

import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react'
import type { Clock } from '../code/focus.ts'
import { isDue, progressOf, type CodeNote, type Note } from '../../shared/notes.ts'
import type { Question } from '../../shared/types.ts'
import { api, errorCode, useApi } from '../api.ts'
import { LANGUAGES, starter, type Case, type Language, type Problem } from '../code/problem.ts'
import { run, type Outcome } from '../code/run.ts'
import { CostStep, inMinutes, LOCK_NOTE, MyPlan, Plan, Questions, SolveClock, STEP_NAMES } from '../components/Interview.tsx'
import { AiLockContext, AskContext } from '../components/players.tsx'
import { LEVEL } from '../components/practice.tsx'
import { Cost, Input, Verdict, written } from '../components/verdict.tsx'
import { Company, Explain, formatDate, Icon, Missing, Notice } from '../components/ui.tsx'
import { groupOf, GROUPS, problemById, PROBLEMS } from '../content/problems/index.ts'
import { useT } from '../i18n.tsx'
import { useNote } from '../notes.ts'
import { ROUND_MINUTES, secondsLeft } from '../code/round.ts'
import RoundPage, { left, roundNow } from './Round.tsx'

const Editor = lazy(() => import('../components/Editor.tsx'))
const HintSketch = lazy(() => import('../components/HintSketch.tsx'))

type Notes = Note<CodeNote>[]

/** Which companies asked a problem, from the reports of candidates in the database. */
const askedAt = (questions: Question[] | null, problem: Problem) => [...new Set((questions ?? []).filter(question => question.leetcode?.same && question.leetcode.id === problem.leetcode).map(question => question.company))]

export default function Coding({ id, params }: { id: string | undefined; params: URLSearchParams }) {
  const problem = problemById(id)
  if (id === 'round') return <RoundPage />
  if (id && !problem) return <Missing href="#/practice/code" label="Все задачи|All problems|모든 문제" />
  return problem ? <Solve key={problem.id} problem={problem} question={/^\d{1,9}$/.test(params.get('question') ?? '') ? params.get('question') : null} /> : <List group={params.get('group')} />
}

function List({ group: wanted }: { group: string | null }) {
  const { t, lang } = useT()
  const notes = useApi<Notes>('/notes/code')
  const questions = useApi<Question[]>(`/questions?lang=${lang}&category=coding`)
  const noteOf = (problem: Problem) => notes.data?.find(note => note.key === problem.id)
  const solved = PROBLEMS.filter(problem => progressOf(noteOf(problem)) === 'solved').length
  const due = PROBLEMS.filter(problem => isDue(noteOf(problem)))
  const next = due[0] ?? PROBLEMS.find(problem => progressOf(noteOf(problem)) !== 'solved' && !noteOf(problem)?.dueAt)
  // From the overview: straight to the technique, once everything above it has its height.
  useEffect(() => { if (wanted && notes.data) document.getElementById(`group-${wanted}`)?.scrollIntoView() }, [wanted, notes.data])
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
      <RoundOffer />
      {GROUPS.map(group => (
        <section key={group.id} id={`group-${group.id}`} className="course">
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

/** The way into a practice round, or back into the one that is going on. */
function RoundOffer() {
  const { t } = useT()
  const [going] = useState(roundNow)
  const seconds = going ? secondsLeft(going) : 0
  return (
    <div className="empty action round-offer">
      <p><b>{going ? t('Раунд ещё идёт|Your round is still going on|라운드가 진행 중입니다') : t('Пробный раунд|Practice round|모의 라운드')}</b>
        <span>{going ? (seconds ? t(`Осталось ${left(seconds)}.|${left(seconds)} left.|${left(seconds)} 남음.`) : t('Время вышло, осталось проверить решения.|Time is up; your solutions are waiting to be checked.|시간이 끝났습니다. 풀이를 채점하세요.')) : t(`${ROUND_MINUTES} минут, две незнакомые задачи, без подсказок. Так проходит первое интервью по кодингу.|${ROUND_MINUTES} minutes, two new problems, no hints. This is how a first coding interview goes.|${ROUND_MINUTES}분, 새 문제 두 개, 힌트 없음. 첫 코딩 면접이 이렇게 진행됩니다.`)}</span></p>
      <a className={going ? 'button primary' : 'button secondary'} href="#/practice/code/round">{going ? t('Вернуться|Go back|돌아가기') : t('Попробовать|Try it|해 보기')}</a>
    </div>
  )
}

function Solve({ problem, question }: { problem: Problem; question: string | null }) {
  const notes = useApi<Notes>('/notes/code')
  // Without the server the problem can still be solved; the draft stays in the browser.
  if (!notes.data && !notes.error) return <div className="waiting" aria-hidden="true"><span /><span /></div>
  return <Workplace problem={problem} question={question} notes={notes.data ?? []} />
}

const GOAL_MINUTES = { Easy: 15, Medium: 25, Hard: 40 }

function Workplace({ problem, question, notes }: { problem: Problem; question: string | null; notes: Notes }) {
  const { t, lang } = useT()
  const ask = useContext(AskContext), lockAi = useContext(AiLockContext)
  const stored = notes.find(entry => entry.key === problem.id)
  const { note, body: code, latest, change, review: reviewNote } = useNote('code', problem.id, stored, old => {
    // A repetition begins like an interview again: with questions, a plan and a new clock.
    const attempt = isDue(stored) ? stored!.reviewedAt ?? '' : old?.attempt ?? '', again = old?.attempt !== attempt
    return {
      // The language of the last solution is probably the language of the next one.
      language: old?.language ?? notes[0]?.body.language ?? 'python', python: old?.python || starter(problem, 'python'), javascript: old?.javascript || starter(problem, 'javascript'),
      ...(old && !again ? { step: old.step, asked: old.asked, plan: old.plan, time: old.time, memory: old.memory } : { step: 'ask', asked: [], plan: '', time: '', memory: '' }), attempt,
    }
  })
  /** Solved or given up earlier and not due yet: nothing is measured and the AI is open. */
  const [idle] = useState(() => Boolean(stored?.reviewedAt) && !isDue(stored))
  const [over, setOver] = useState<Clock['over']>(null)
  const [aiIn, setAiIn] = useState(0)
  useEffect(() => { lockAi(aiIn); return () => lockAi(0) }, [aiIn, lockAi])
  const { step } = code
  const edit = (part: Partial<CodeNote>) => change({ ...latest.current, ...part })
  const [version, setVersion] = useState(0)
  const [hints, setHints] = useState(0)
  const [looked, setLooked] = useState(false)
  const [state, setState] = useState<'idle' | 'loading' | 'running'>('idle')
  const [outcome, setOutcome] = useState<{ of: Outcome; cases: Case[]; language: Language } | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const stop = useRef<AbortController | null>(null)
  const result = useRef<HTMLDivElement>(null)
  const questions = useApi<Question[]>(`/questions?lang=${lang}&category=coding`)
  const { language } = code
  const group = groupOf(problem)
  const companies = askedAt(questions.data, problem)
  const position = PROBLEMS.indexOf(problem)
  const after = PROBLEMS.slice(position + 1).concat(PROBLEMS.slice(0, position)).find(entry => progressOf(notes.find(known => known.key === entry.id)) !== 'solved')

  useEffect(() => () => stop.current?.abort(), [])

  /** What the attempt means for the plan: solved alone moves the task further away, a look at the solution brings it back tomorrow. */
  async function review(success: boolean) {
    try {
      await reviewNote(success)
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
    if (of.passed) setOver('solved')
    if (of.passed && !counted.current) { counted.current = true; await review(!looked) }
  }
  function look() {
    if (looked) return
    setLooked(true)
    setOver('looked')
    if (!counted.current) { counted.current = true; void review(false) }
  }
  const about = `${problem.title}\n${t(problem.text)}\n\n${language}:\n${code[language]}`.slice(0, 1900)

  return (
    <>
      <a className="back" href={question ? `#/questions/${question}` : '#/practice/code'}>← {question ? t('К вопросу|Back to the question|질문으로') : t('Все задачи|All problems|모든 문제')}</a>
      <div className="title-row"><h1>{problem.title}</h1><SolveClock id={problem.id} attempt={code.attempt} over={over} idle={idle} goal={GOAL_MINUTES[problem.level]} onLeft={setAiIn} /></div>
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
          {problem.hints.slice(0, hints).map((hint, index) => <div key={index} className="hint"><b>{index + 1}</b><p>{t(hint)}</p><Suspense fallback={<div className="sketch" />}><HintSketch problem={problem} hint={index} /></Suspense></div>)}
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
          <nav className="steps solve-steps" aria-label={t('Шаги интервью|Steps of the interview|면접 단계')}>
            {STEP_NAMES.map(([id, label], index) => <button key={id} aria-current={id === step ? 'step' : undefined} className={index < STEP_NAMES.findIndex(([known]) => known === step) ? 'past' : ''} onClick={() => edit({ step: id })}><i>{index + 1}</i><span>{t(label)}</span></button>)}
          </nav>
          {step === 'ask' && <Questions problem={problem} code={code} onChange={edit} onStep={next => edit({ step: next })} />}
          {step === 'plan' && <Plan problem={problem} code={code} onChange={edit} onStep={next => edit({ step: next })} />}
          {step === 'cost' && <CostStep problem={problem} code={code} onChange={edit} onStep={next => edit({ step: next })} />}
          {step === 'code' && <>
          <MyPlan code={code} />
          <div className="solve-bar">
            <div className="chips" role="group" aria-label={t('Язык|Language|언어')}>{LANGUAGES.map(entry => <button key={entry.id} aria-pressed={entry.id === language} disabled={state !== 'idle'} onClick={() => { change({ ...latest.current, language: entry.id }); setOutcome(null) }}>{entry.name}</button>)}</div>
            <button className="link" disabled={state !== 'idle' || code[language] === starter(problem, language)} onClick={() => { change({ ...latest.current, [language]: starter(problem, language) }); setVersion(version + 1); setOutcome(null) }}>{t('Начать заново|Start over|처음부터')}</button>
          </div>
          <Suspense fallback={<div className="editor" />}>
            <Editor key={`${language}:${version}`} language={language} initial={code[language]} label={t('Твоё решение|Your solution|내 풀이')} onChange={text => change({ ...latest.current, [language]: text })} onRun={() => void check()} />
          </Suspense>
          <div className="links">
            <button className="primary" disabled={state !== 'idle'} onClick={() => void check()}><Icon name="play" />{state === 'idle' ? t('Проверить|Run the tests|테스트 실행') : t('Проверяю…|Running…|실행 중…')}</button>
            {aiIn > 0 && <button className="secondary" disabled title={t(LOCK_NOTE)}><Icon name="spark" />{t(inMinutes(aiIn))}</button>}
            {ask && <button className="secondary" onClick={() => ask(t('Посмотри моё решение: верное ли направление и где слабое место? Готовый код не пиши, дай подсказку.|Look at my solution: is the direction right and where is the weak spot? Do not write the code, give me a hint.|내 풀이를 봐 주세요. 방향이 맞나요, 약한 부분은 어디인가요? 코드를 쓰지 말고 힌트만 주세요.'), about)}><Icon name="spark" />{t('Спросить ИИ|Ask AI|AI에게 질문')}</button>}
            <span className="muted">{t('Ctrl+Enter: проверить. Esc, затем Tab: выйти из редактора.|Ctrl+Enter runs the tests. Esc, then Tab leaves the editor.|Ctrl+Enter로 실행, Esc 다음 Tab으로 편집기에서 나갑니다.')}</span>
          </div>
          <div ref={result} aria-live="polite">
            {state === 'loading' && <p className="muted">{t('Загружаю Python, около 5 МБ. Это нужно один раз.|Loading Python, about 5 MB. This happens once.|Python(약 5MB)을 불러오는 중입니다. 한 번만 필요합니다.')}</p>}
            {outcome && <Verdict problem={problem} language={outcome.language} outcome={outcome.of} cases={outcome.cases} />}
            {outcome?.of.passed && (
              <div className="solved">
                <h2>{looked ? t('Все тесты пройдены|All tests passed|모든 테스트 통과') : t('Решил сам, все тесты пройдены|Solved on your own, all tests passed|직접 풀었고 모든 테스트를 통과했습니다')}</h2>
                {(code.time || code.memory) && <p>{t('Твоя оценка|Your estimate|내 예상')}: {t('время|time|시간')} <b>{code.time || '?'}</b>, {t('память|memory|메모리')} <b>{code.memory || '?'}</b></p>}
                <p>{t('Теперь скажи вслух, сколько времени и памяти нужно твоему решению, и сравни.|Now say out loud how much time and memory your solution takes, and compare.|이제 풀이의 시간과 메모리를 소리 내어 말하고 비교해 보세요.')}</p>
                <Cost problem={problem} />
                {note?.dueAt && <p>{t('Повторим|We will repeat it on|복습 날짜')}: <b>{formatDate(note.dueAt, lang)}</b></p>}
                {after && <a className="button primary" href={`#/practice/code/${after.id}`}>{t('Следующая|Next|다음')}: {after.title}<Icon name="next" /></a>}
              </div>
            )}
          </div>
          </>}
          <Notice code={failure} />
        </div>
      </div>
    </>
  )
}

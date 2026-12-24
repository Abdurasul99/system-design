import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { progressOf, type CodeNote, type Note, type RoundNote } from '../../shared/notes.ts'
import { api, errorCode, useApi } from '../api.ts'
import { LANGUAGES, starter, type Case, type Language, type Problem } from '../code/problem.ts'
import { pickRound, readRound, ROUND_MINUTES, secondsLeft, type Round } from '../code/round.ts'
import { run, type Outcome } from '../code/run.ts'
import { LEVEL } from '../components/practice.tsx'
import { Input, Verdict, written } from '../components/verdict.tsx'
import { Explain, formatDate, Icon, Notice } from '../components/ui.tsx'
import { groupOf, GROUPS, problemById } from '../content/problems/index.ts'
import { useT } from '../i18n.tsx'
import { readDraft, saveDraft } from '../progress.ts'

const Editor = lazy(() => import('../components/Editor.tsx'))
const DRAFT = 'round'
const known = (id: string) => problemById(id) !== undefined
export const roundNow = () => readRound(readDraft(DRAFT), known)
export const left = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

interface Checked { problem: Problem; language: Language; cases: Case[]; outcome: Outcome }
interface Finished { seconds: number; checked: Checked[]; failure: string | null }

export default function RoundPage() {
  const codes = useApi<Note<CodeNote>[]>('/notes/code'), rounds = useApi<Note<RoundNote>[]>('/notes/round')
  const [round, setRound] = useState(roundNow)
  const [finished, setFinished] = useState<Finished | null>(null)
  const { t } = useT()
  if ((!codes.data && !codes.error) || (!rounds.data && !rounds.error)) return <div className="waiting" aria-hidden="true"><span /><span /></div>
  const notes = codes.data ?? []
  const keep = (next: Round | null) => { saveDraft(DRAFT, next && JSON.stringify(next)); setRound(next) }
  const begin = () => {
    const problems = pickRound(GROUPS, notes)
    setFinished(null)
    keep({ startedAt: new Date().toISOString(), problems: [problems[0].id, problems[1].id], language: notes[0]?.body.language ?? 'python', code: {} })
    scrollTo(0, 0)
  }
  return (
    <>
      {!round && <a className="back" href="#/practice/code">← {t('Все задачи|All problems|모든 문제')}</a>}
      {round ? <Going round={round} notes={notes} onChange={keep} onFinish={result => { keep(null); setFinished(result); codes.reload(); rounds.reload(); scrollTo(0, 0) }} />
        : finished ? <Result {...finished} onAgain={begin} /> : <Rules rounds={rounds.data ?? []} error={codes.error ?? rounds.error} onBegin={begin} />}
    </>
  )
}

const solvedIn = (results: { passed: number; total: number }[]) => results.filter(entry => entry.passed === entry.total).length

function Rules({ rounds, error, onBegin }: { rounds: Note<RoundNote>[]; error: string | null; onBegin: () => void }) {
  const { t, lang } = useT()
  return (
    <div className="round-rules">
      <h1>{t('Пробный раунд|Practice round|모의 라운드')}</h1>
      <p className="lead">{t(`${ROUND_MINUTES} минут и две незнакомые задачи, как на первом интервью по кодингу.|${ROUND_MINUTES} minutes and two problems you have not seen, as in a first coding interview.|첫 코딩 면접처럼 ${ROUND_MINUTES}분 동안 처음 보는 문제 두 개를 풉니다.`)}</p>
      <Notice code={error} />
      <ul>
        <li>{t('Приём не назван, подсказок и ИИ нет. Их не будет и на интервью.|The technique is not named, and there are no hints and no AI. The interview has none either.|기법 이름도, 힌트도, AI도 없습니다. 실제 면접에도 없습니다.')}</li>
        <li>{t('Можно запускать свой код на примерах. Скрытые тесты проверят его только в конце.|You can run your code on the examples. The hidden tests check it only at the end.|예시로 코드를 실행할 수 있습니다. 숨은 테스트는 마지막에만 확인합니다.')}</li>
        <li>{t('Говори вслух: что понял, какой план, сколько это займёт времени и памяти.|Talk aloud: what you understood, your plan, how much time and memory it takes.|소리 내어 말하세요: 이해한 것, 계획, 필요한 시간과 메모리.')}</li>
        <li>{t('Часы не останавливаются, даже если закрыть страницу.|The clock does not stop, even when you close the page.|페이지를 닫아도 시간은 계속 흐릅니다.')}</li>
      </ul>
      <button className="primary large" onClick={onBegin}><Icon name="play" />{t('Начать раунд|Start the round|라운드 시작')}</button>
      {rounds.length > 0 && (
        <section>
          <h2>{t('Прошлые раунды|Past rounds|지난 라운드')}</h2>
          <ul className="round-past">{rounds.slice(0, 8).map(note => (
            <li key={note.key}><span>{formatDate(note.updatedAt, lang)}</span><b>{t(`решено ${solvedIn(note.body.results)} из ${note.body.results.length}|${solvedIn(note.body.results)} of ${note.body.results.length} solved|${note.body.results.length}개 중 ${solvedIn(note.body.results)}개 해결`)}</b>
              <span>{t(`за ${Math.max(1, Math.round(note.body.seconds / 60))} мин|in ${Math.max(1, Math.round(note.body.seconds / 60))} min|${Math.max(1, Math.round(note.body.seconds / 60))}분`)}</span>
              <span>{note.body.results.map(entry => problemById(entry.id)?.title ?? entry.id).join(', ')}</span></li>
          ))}</ul>
        </section>
      )}
    </div>
  )
}

function Going({ round, notes, onChange, onFinish }: { round: Round; notes: Note<CodeNote>[]; onChange: (round: Round) => void; onFinish: (result: Finished) => void }) {
  const { t } = useT()
  const [open, setOpen] = useState(0)
  const [seconds, setSeconds] = useState(() => secondsLeft(round))
  const [state, setState] = useState<'idle' | 'loading' | 'running' | 'finishing'>('idle')
  const [tried, setTried] = useState<Record<string, Checked>>({})
  const [asking, setAsking] = useState(false)
  const latest = useRef(round)
  const stop = useRef(new AbortController())
  const problems = round.problems.map(id => problemById(id)!), problem = problems[open]!
  const { language } = round
  const codeOf = (entry: Problem) => latest.current.code[entry.id]?.[latest.current.language] ?? starter(entry, latest.current.language)
  const change = (part: Partial<Round>) => { latest.current = { ...latest.current, ...part }; onChange(latest.current) }
  useEffect(() => {
    // A new controller for every visit: the old one has already been used to stop the work.
    stop.current = new AbortController()
    const { current } = stop
    return () => current.abort()
  }, [])
  useEffect(() => { const timer = setInterval(() => setSeconds(secondsLeft(latest.current)), 1000); return () => clearInterval(timer) }, [])

  const check = async (entry: Problem, cases: Case[]): Promise<Checked> => ({ problem: entry, language: latest.current.language, cases, outcome: await run(entry, latest.current.language, codeOf(entry), cases, () => setState(now => (now === 'finishing' ? now : 'loading')), stop.current.signal) })
  /** Only the examples that are on the screen: the hidden tests wait for the end. */
  async function tryOut() {
    if (state !== 'idle') return
    const { signal } = stop.current
    setState('running')
    const checked = await check(problem, examplesOf(problem))
    if (signal.aborted) return
    setTried(now => ({ ...now, [problem.id]: checked }))
    setState('idle')
  }
  const finishing = useRef(false)
  async function finish() {
    if (finishing.current) return
    finishing.current = true
    const { signal } = stop.current, spent = ROUND_MINUTES * 60 - secondsLeft(latest.current)
    setState('finishing')
    const checked: Checked[] = []
    for (const entry of problems) {
      checked.push(await check(entry, [...entry.cases, ...(entry.speed ? [entry.speed()] : [])]))
      if (signal.aborted) { finishing.current = false; return }
    }
    let failure: string | null = null
    try { await record(checked, spent, latest.current, notes) } catch (error) { failure = errorCode(error) }
    if (!signal.aborted) onFinish({ seconds: spent, checked, failure })
  }
  // When the time is over the solutions are checked as they are. A run on the examples ends first: both use the same worker.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (seconds === 0 && state === 'idle') void finish() }, [seconds, state])

  const result = tried[problem.id]
  return (
    <>
      <div className="title-row round-head">
        <div className="chips round-tabs" role="group" aria-label={t('Задачи|Problems|문제')}>{problems.map((entry, index) => <button key={entry.id} aria-pressed={index === open} disabled={state === 'finishing'} onClick={() => setOpen(index)}>{t(`Задача ${index + 1}|Problem ${index + 1}|문제 ${index + 1}`)}</button>)}</div>
        <time className={seconds <= 300 ? 'clock late' : 'clock'} role="timer" aria-label={t('Осталось|Time left|남은 시간')}>{left(seconds)}</time>
      </div>
      <h1>{problem.title}</h1>
      <div className="solve">
        <div className="solve-task">
          <p className="meta"><span className={`grade ${problem.level.toLowerCase()}`}>{t(LEVEL[problem.level])}</span></p>
          <Explain className="prompt" text={t(problem.text)} />
          {examplesOf(problem).map((entry, index) => (
            <div key={`${problem.id}-${index}`} className="example">
              <Input problem={problem} language={language} of={entry} />
              {!problem.methods && <p>{t('Ответ|Answer|답')}: <code>{written(entry[1], language)}</code></p>}
            </div>
          ))}
        </div>
        <div className="solve-code">
          <div className="solve-bar"><div className="chips" role="group" aria-label={t('Язык|Language|언어')}>{LANGUAGES.map(entry => <button key={entry.id} aria-pressed={entry.id === language} disabled={state !== 'idle'} onClick={() => { change({ language: entry.id }); setTried({}) }}>{entry.name}</button>)}</div></div>
          <Suspense fallback={<div className="editor" />}>
            <Editor key={`${problem.id}:${language}`} language={language} initial={codeOf(problem)} label={t('Твоё решение|Your solution|내 풀이')} onRun={() => void tryOut()}
              onChange={text => { if (!finishing.current) change({ code: { ...latest.current.code, [problem.id]: { ...latest.current.code[problem.id], [language]: text } } }) }} />
          </Suspense>
          <div className="links">
            <button className="secondary" disabled={state !== 'idle'} onClick={() => void tryOut()}><Icon name="play" />{state === 'loading' || state === 'running' ? t('Проверяю…|Running…|실행 중…') : t('Проверить на примерах|Run the examples|예시로 실행')}</button>
            {asking ? <><button className="primary" disabled={state !== 'idle'} onClick={() => void finish()}>{t('Да, проверить обе задачи|Yes, check both problems|네, 두 문제 모두 채점')}</button><button className="link" onClick={() => setAsking(false)}>{t('Ещё подумаю|Not yet|아직')}</button></>
              : <button className="primary" disabled={state !== 'idle'} onClick={() => setAsking(true)}>{t('Закончить раунд|Finish the round|라운드 끝내기')}</button>}
          </div>
          <div aria-live="polite">
            {state === 'loading' && <p className="muted">{t('Загружаю Python, около 5 МБ. Это нужно один раз.|Loading Python, about 5 MB. This happens once.|Python(약 5MB)을 불러오는 중입니다. 한 번만 필요합니다.')}</p>}
            {state === 'finishing' && <p><b>{seconds === 0 ? t('Время вышло. Проверяю обе задачи скрытыми тестами…|Time is up. Checking both problems with the hidden tests…|시간이 끝났습니다. 숨은 테스트로 두 문제를 확인하는 중…') : t('Проверяю обе задачи скрытыми тестами…|Checking both problems with the hidden tests…|숨은 테스트로 두 문제를 확인하는 중…')}</b></p>}
            {result && state === 'idle' && <Verdict problem={problem} language={result.language} outcome={result.outcome} cases={result.cases} />}
          </div>
        </div>
      </div>
    </>
  )
}
const examplesOf = (problem: Problem) => problem.cases.slice(0, problem.methods ? 1 : 2)

/** The round goes to the history, and its problems into the usual repetition: solved ones come back later, the others tomorrow. */
async function record(checked: Checked[], seconds: number, round: Round, notes: Note<CodeNote>[]) {
  for (const { problem, outcome } of checked) {
    const path = `/notes/code/${problem.id}`, old = notes.find(note => note.key === problem.id)
    // A solution that worked before is not replaced by one that does not.
    if (outcome.passed || progressOf(old) !== 'solved') await api('PUT', path, { ...old?.body, step: 'code', language: round.language, python: old?.body.python ?? '', javascript: old?.body.javascript ?? '', ...round.code[problem.id] })
    await api('POST', `${path}/review`, { success: outcome.passed })
  }
  const body: RoundNote = { seconds, results: checked.map(({ problem, outcome, cases }) => ({ id: problem.id, passed: outcome.results.filter(entry => entry.ok).length, total: cases.length })) }
  await api('PUT', `/notes/round/r-${crypto.randomUUID().slice(0, 8)}`, body)
}

const VERDICT = [
  ['Пока ни одной задачи|No problem solved yet|아직 푼 문제가 없습니다', 'Для первых раундов это обычно. Разбери обе задачи без часов: завтра они сами придут на повторение.|That is common in the first rounds. Work through both without the clock: tomorrow they come back for review.|처음에는 흔한 일입니다. 시간 제한 없이 두 문제를 살펴보세요. 내일 복습으로 다시 나옵니다.'],
  ['Решена одна из двух|One of two solved|두 문제 중 하나 해결', 'На интервью всё решило бы, как ты объяснял ход мыслей. Вторую разбери сейчас, пока помнишь, где застрял.|In an interview it would depend on how you explained your thinking. Work through the other one now, while you remember where you got stuck.|면접이라면 사고 과정을 어떻게 설명했는지가 중요했을 것입니다. 막힌 곳을 기억할 때 나머지 문제를 살펴보세요.'],
  ['Обе задачи решены|Both problems solved|두 문제 모두 해결', 'С таким результатом обычно зовут дальше. Проверь ещё себя: сможешь вслух назвать время и память каждого решения?|This usually takes you to the next stage. One more check: can you say the time and memory of each solution aloud?|이 정도면 보통 다음 단계로 갑니다. 한 가지 더: 각 풀이의 시간과 메모리를 소리 내어 말할 수 있나요?'],
] as const

function Result({ seconds, checked, failure, onAgain }: Finished & { onAgain: () => void }) {
  const { t } = useT()
  const solved = checked.filter(entry => entry.outcome.passed).length
  const [title, advice] = VERDICT[solved]!
  return (
    <div className="round-result">
      <div className="day-end"><h1>{t(title)}</h1><p>{t(advice)}</p><p>{t('Время|Time|시간')}: <b>{left(seconds)}</b> / {ROUND_MINUTES}:00</p></div>
      <Notice code={failure} />
      {checked.map(({ problem, language, cases, outcome }) => (
        <section key={problem.id}>
          <h2>{problem.title}</h2>
          <Verdict problem={problem} language={language} outcome={outcome} cases={cases} />
          <p>{t('Приём|Technique|기법')}: <b>{t(groupOf(problem).name)}</b>. {t(groupOf(problem).sign)}</p>
          <div className="links"><a className={outcome.passed ? 'button secondary' : 'button primary'} href={`#/practice/code/${problem.id}`}>{outcome.passed ? t('Открыть задачу|Open the problem|문제 열기') : t('Разобрать задачу|Work through it|문제 살펴보기')}</a><a className="button secondary" href={`#/learn/algorithms/${groupOf(problem).learn}`}>{t('Посмотреть анимацию|Watch the animation|애니메이션 보기')}</a></div>
        </section>
      ))}
      <div className="links"><button className="secondary" onClick={onAgain}><Icon name="play" />{t('Ещё раунд|Another round|한 번 더')}</button></div>
    </div>
  )
}

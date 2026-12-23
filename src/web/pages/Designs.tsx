import { useContext, useMemo, useRef, useState, type RefObject } from 'react'
import { EMPTY_DESIGN, PASSED, STAGE_MINUTES, STAGES, type DesignNote, type DesignReview, type Stage } from '../../shared/design.ts'
import { isDue, progressOf, type Note } from '../../shared/notes.ts'
import type { Question } from '../../shared/types.ts'
import { api, errorCode, useApi } from '../api.ts'
import { LoadCalculator, rounded, sized } from '../components/LoadCalculator.tsx'
import { MoviePlayer } from '../components/Movie.tsx'
import { AskContext } from '../components/players.tsx'
import { LEVEL, Saved, Timer } from '../components/practice.tsx'
import { Icon, Missing, Notice, formatDate } from '../components/ui.tsx'
import { LESSONS } from '../content/catalog.ts'
import { movieOf, pointsOf, type Design } from '../content/designs/design.ts'
import { DESIGN_GROUPS, DESIGNS, designById } from '../content/designs/index.ts'
import { designFor } from '../content/designs/links.ts'
import { useT } from '../i18n.tsx'
import { useNote } from '../notes.ts'

type Notes = Note<DesignNote>[]
const HOME = '#/practice/design'

const INFO: Record<Stage, { name: string; what: string; say: string }> = {
  clarify: {
    name: 'Вопросы|Questions|질문', what: 'Пока ничего не рисуй. Запиши вопросы, от ответа на которые меняется решение: кто пользуется, что важнее, что можно не делать.|Draw nothing yet. Write down the questions whose answers change the design: who uses it, what matters most, what can be left out.|아직 그리지 마세요. 답에 따라 설계가 달라지는 질문을 적으세요. 누가 쓰는지, 무엇이 중요한지, 무엇을 빼도 되는지.',
    say: '«Прежде чем рисовать, уточню несколько вещей. Что для нас важнее: скорость или точность?»|“Before I draw, let me check a few things. What matters more to us: speed or exactness?”|"그리기 전에 몇 가지 확인하겠습니다. 속도와 정확성 중 무엇이 더 중요한가요?"',
  },
  numbers: {
    name: 'Числа|Numbers|수치', what: 'Посчитай в уме или на бумаге: запросы в секунду, пик и место. День округляй до 100 000 секунд. Потом скажи, что из этих чисел следует.|Work it out in your head or on paper: requests per second, the peak and the space. Take a day as 100,000 seconds. Then say what follows from the numbers.|암산이나 종이로 계산하세요. 초당 요청, 피크, 저장량. 하루는 10만 초로 잡습니다. 그리고 그 수치가 무엇을 뜻하는지 말하세요.',
    say: '«Получается около 20 000 чтений в секунду и 200 записей. Значит, сначала ускоряем чтение».|“That is about 20,000 reads and 200 writes per second. So we speed up reading first.”|"초당 읽기 약 20,000건, 쓰기 200건입니다. 따라서 읽기부터 빠르게 하겠습니다."',
  },
  contract: {
    name: 'API и данные|API and data|API와 데이터', what: 'Запиши 3-4 запроса и таблицы с ключами. Отдельно подумай, что будет, если запрос придёт дважды.|Write 3-4 calls and the tables with their keys. Think separately about what happens when a request comes twice.|요청 3~4개와 키가 있는 테이블을 적으세요. 같은 요청이 두 번 오면 어떻게 되는지도 생각하세요.',
    say: '«Ключ таблицы такой, потому что чаще всего мы ищем вот так».|“This is the key of the table because this is how we search most often.”|"가장 자주 이렇게 조회하므로 테이블 키를 이렇게 정했습니다."',
  },
  scheme: {
    name: 'Схема|Diagram|구조도', what: 'Проведи один запрос от нажатия кнопки до ответа и запиши путь по шагам. Для каждой части назови причину, зачем она нужна.|Take one request from the click to the answer and write its way step by step. For every part name the reason why it is there.|요청 하나를 클릭부터 응답까지 단계별로 적으세요. 각 부분이 왜 필요한지 이유를 말하세요.',
    say: '«Начну с простого: клиент, сервис, база. Кэш добавлю, потому что чтений в сто раз больше».|“I start simple: client, service, database. I add a cache because there are a hundred times more reads.”|"단순하게 시작합니다. 클라이언트, 서비스, DB. 읽기가 백 배 많으니 캐시를 추가합니다."',
  },
  deep: {
    name: 'Выбор и сбои|Trade-offs|절충과 장애', what: 'Интервьюер выбирает места и копает глубже. Объясни своё решение, его цену и что случится, если что-то сломается.|The interviewer picks places and digs deeper. Explain your choice, its price and what happens when something breaks.|면접관이 한 부분을 깊이 묻습니다. 선택과 그 대가, 고장 나면 어떻게 되는지 설명하세요.',
    say: '«Я выбираю X, потому что нам важнее Y. Плачу за это Z».|“I choose X because Y matters more to us. The price is Z.”|"우리에게는 Y가 더 중요하므로 X를 선택합니다. 대가는 Z입니다."',
  },
}

const tickedIn = (design: Design, note: DesignNote, stage: Stage) => pointsOf(design, stage).filter((_, index) => note.ticked.includes(`${stage}:${index}`)).length
/** Percent of all the points of the model answer that the person has named. */
export function scoreOf(design: Design, note: DesignNote): number {
  const all = STAGES.reduce((sum, stage) => sum + pointsOf(design, stage).length, 0)
  return Math.round((STAGES.reduce((sum, stage) => sum + tickedIn(design, note, stage), 0) / all) * 100)
}
const scoreStyle = (score: number) => `grade${score >= PASSED ? '' : score >= 40 ? ' medium' : ' hard'}`

export default function Designs({ id, params }: { id: string | undefined; params: URLSearchParams }) {
  const design = designById(id)
  if (id && !design) return <Missing href={HOME} label="Все задачи|All problems|모든 문제" />
  return design ? <Solve key={design.id} design={design} question={/^\d{1,9}$/.test(params.get('question') ?? '') ? params.get('question') : null} /> : <List />
}

function List() {
  const { t, lang } = useT()
  const notes = useApi<Notes>('/notes/design')
  const questions = useApi<Question[]>(`/questions?lang=${lang}&category=system_design`)
  const noteOf = (design: Design) => notes.data?.find(note => note.key === design.id)
  const solved = DESIGNS.filter(design => progressOf(noteOf(design)) === 'solved').length
  const due = DESIGNS.filter(design => isDue(noteOf(design)))
  const next = due[0] ?? DESIGNS.find(design => progressOf(noteOf(design)) !== 'solved' && !noteOf(design)?.dueAt)
  return (
    <>
      <h1>{t('System design по этапам|System design, stage by stage|단계별 시스템 설계')}</h1>
      <p className="lead">{t(`${DESIGNS.length} задач, которые спрашивают чаще всего. Отвечаешь сам, как на интервью, а потом сверяешь каждый этап с образцом.|The ${DESIGNS.length} problems asked most often. Answer on your own as in the interview, then compare every stage with a model answer.|가장 자주 나오는 문제 ${DESIGNS.length}개. 면접처럼 직접 답한 뒤 단계마다 모범 답안과 비교합니다.`)}</p>
      <Notice code={notes.error} />
      <div className="course-progress"><b>{solved} / {DESIGNS.length}</b><span role="img" aria-label={`${solved} / ${DESIGNS.length}`}><i style={{ width: `${(solved / DESIGNS.length) * 100}%` }} /></span></div>
      {notes.data && next && (
        <div className="empty action next-up">
          <span>{due.length ? t(`Пора повторить (${due.length}): |Time to review (${due.length}): |복습할 시간 (${due.length}): `) : t('Следующая: |Next: |다음: ')}<b>{next.title}</b></span>
          <a className="button primary" href={`${HOME}/${next.id}`}><Icon name="play" />{t('Решать|Solve|풀기')}</a>
        </div>
      )}
      {DESIGN_GROUPS.map(group => (
        <section key={group.name} className="course">
          <div className="course-side"><h2>{t(group.name)}</h2><p>{t(group.about)}</p></div>
          <ol>
            {group.designs.map(design => {
              const note = noteOf(design), progress = progressOf(note)
              const companies = [...new Set((questions.data ?? []).filter(question => designFor(question) === design.id).map(question => question.company))]
              return (
                <li key={design.id} className={progress === 'solved' ? 'finished' : design === next ? 'here' : ''}>
                  <span className="station">{progress === 'solved' ? <Icon name="check" /> : DESIGNS.indexOf(design) + 1}</span>
                  <div>
                    <a href={`${HOME}/${design.id}`}>{design.title}</a>
                    {progress === 'solved' && <span className="sr-only">{t('Решена|Solved|풀었음')}</span>}
                    <p className="meta">
                      <span className={`grade ${design.level.toLowerCase()}`}>{t(LEVEL[design.level])}</span>
                      {typeof note?.body.score === 'number' ? <span>{t(`в прошлый раз ${note.body.score}%|last time ${note.body.score}%|지난번 ${note.body.score}%`)}</span> : progress !== 'new' && <span>{t('начата|started|시작함')}</span>}
                      {isDue(note) && <span>{t('пора повторить|time to review|복습할 시간')}</span>}
                      {companies.length > 0 && <span>{t('похожее спрашивали в|something similar asked at|비슷한 문제 출제:')} {companies.join(', ')}</span>}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      <section className="bank">
        <div className="course-side"><h2>{t('Калькулятор нагрузки|Load calculator|부하 계산기')}</h2><p>{t('Для любой задачи: впиши числа и посмотри, что из них следует.|For any problem: fill in the numbers and see what follows from them.|어떤 문제든 숫자를 넣고 무엇을 뜻하는지 보세요.')}</p></div>
        <div><LoadCalculator load={DESIGNS[0]!.load} /></div>
      </section>
    </>
  )
}

function Solve({ design, question }: { design: Design; question: string | null }) {
  const notes = useApi<Notes>('/notes/design')
  // Without the server the problem can still be solved; the draft stays in the browser.
  if (!notes.data && !notes.error) return <div className="waiting" aria-hidden="true"><span /><span /></div>
  return <Board design={design} question={question} notes={notes.data ?? []} />
}

type Step = Stage | 'result'
const STEPS: readonly Step[] = [...STAGES, 'result']

function Board({ design, question, notes }: { design: Design; question: string | null; notes: Notes }) {
  const { t } = useT()
  const ask = useContext(AskContext)
  const { note, body, latest, change, review, state } = useNote('design', design.id, notes.find(entry => entry.key === design.id), old => old ?? EMPTY_DESIGN)
  const [step, setStep] = useState<Step>(() => (body.score !== null ? 'result' : STAGES.find(stage => !body.shown.includes(stage)) ?? 'result'))
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const top = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const go = (to: Step) => { setStep(to); setFailure(null); requestAnimationFrame(() => { top.current?.scrollIntoView({ block: 'start' }); heading.current?.focus({ preventScroll: true }) }) }
  const nameOf = (entry: Step) => t(entry === 'result' ? 'Итог|Result|결과' : INFO[entry].name)
  const about = `${design.title}\n${t(design.ask)}${step === 'result' ? '' : `\n\n${nameOf(step)}:\n${body.answers[step]}`}`.slice(0, 1900)

  /** The result goes into the plan: a good one moves the problem further away, a weak one brings it back tomorrow. */
  async function finish() {
    const score = scoreOf(design, latest.current)
    setBusy(true)
    setFailure(null)
    change({ ...latest.current, score })
    try { await review(score >= PASSED) } catch (error) { change({ ...latest.current, score: null }); setFailure(errorCode(error)) } finally { setBusy(false) }
  }
  function again() {
    change(EMPTY_DESIGN)
    setAttempt(attempt + 1)
    go('clarify')
  }

  return (
    <>
      <a className="back" href={question ? `#/questions/${question}` : HOME}>← {question ? t('К вопросу|Back to the question|질문으로') : t('Все задачи|All problems|모든 문제')}</a>
      <div className="title-row"><h1>{design.title}</h1><Timer key={attempt} minutes={45} /></div>
      <p className="prompt">{t(design.ask)}</p>
      <nav className="steps many" ref={top} aria-label={t('Этапы интервью|Stages of the interview|면접 단계')}>
        {STEPS.map((entry, index) => {
          const seen = entry === 'result' ? body.score !== null : body.shown.includes(entry)
          return <button key={entry} aria-current={entry === step ? 'step' : undefined} className={seen ? 'past' : ''} onClick={() => go(entry)}><i>{index + 1}</i><span>{nameOf(entry)}{entry !== 'result' && <small>{STAGE_MINUTES[entry]} {t('мин|min|분')}</small>}</span></button>
        })}
      </nav>
      {step === 'result'
        ? <Result design={design} body={body} note={note} busy={busy} heading={heading} nameOf={nameOf} onOpen={go} onFinish={() => void finish()} onAgain={again} failure={failure} notes={notes} />
        : <Work key={`${step}:${attempt}`} design={design} stage={step} body={body} latest={latest} change={change} state={state} heading={heading} />}
      <div className="links step-next">
        {ask && <button className="secondary" onClick={() => ask(t('Помоги с этим этапом: направь меня вопросом, но готовый ответ не пиши.|Help me with this stage: guide me with a question, but do not write the answer.|이 단계를 도와주세요. 답을 쓰지 말고 질문으로 이끌어 주세요.'), about)}><Icon name="spark" />{t('Спросить ИИ|Ask the AI|AI에게 질문')}</button>}
        {step !== 'result' && <button className={body.shown.includes(step) ? 'primary' : 'secondary'} onClick={() => go(STEPS[STEPS.indexOf(step) + 1]!)}>{t('Дальше|Next|다음')}: {nameOf(STEPS[STEPS.indexOf(step) + 1]!)}<Icon name="next" /></button>}
      </div>
    </>
  )
}

interface WorkProps { design: Design; stage: Stage; body: DesignNote; latest: { readonly current: DesignNote }; change: (next: DesignNote) => void; state: 'saved' | 'waiting' | 'failed'; heading: RefObject<HTMLHeadingElement | null> }
function Work({ design, stage, body, latest, change, state, heading }: WorkProps) {
  const { t, lang } = useT()
  const [review, setReview] = useState<{ of: string; data: DesignReview } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const answer = body.answers[stage], shown = body.shown.includes(stage), closed = body.score !== null
  const opened = (note: DesignNote) => (note.shown.includes(stage) ? note.shown : [...note.shown, stage])
  async function check() {
    setBusy(true)
    setProblem(null)
    try {
      const data = await api<DesignReview>('POST', '/designs/review', { id: design.id, stage, answer, lang })
      setReview({ of: answer, data })
      const now = latest.current
      change({ ...now, shown: opened(now), ticked: closed ? now.ticked : [...new Set([...now.ticked, ...data.covered.map(number => `${stage}:${number - 1}`)])] })
    } catch (error) { setProblem(errorCode(error)) } finally { setBusy(false) }
  }
  return (
    <section className="stage-work">
      <div className="stage-task">
        <h2 ref={heading} tabIndex={-1}>{t(INFO[stage].name)}</h2>
        <p>{t(INFO[stage].what)}</p>
        {stage === 'numbers' && <Given design={design} />}
        {stage === 'deep' && <><h3>{t('Тебя спросят про|You will be asked about|이런 점을 묻습니다')}</h3><ul className="plan-points">{design.deep.map(([title]) => <li key={title}>{t(title)}</li>)}</ul></>}
      </div>
      <aside><h3>{t('Как это звучит|How it sounds|이렇게 말하세요')}</h3><blockquote>{t(INFO[stage].say)}</blockquote></aside>
      <div className="stage-answer">
        <label className="field">{t('Мой ответ|My answer|내 답변')}<textarea rows={stage === 'clarify' ? 5 : 8} maxLength={6000} value={answer} onChange={event => change({ ...latest.current, answers: { ...latest.current.answers, [stage]: event.target.value } })} /></label>
        <div className="links">
          {!shown && <button className="primary" onClick={() => change({ ...latest.current, shown: opened(latest.current) })}><Icon name="check" />{t('Сверить с образцом|Compare with the model answer|모범 답안과 비교')}</button>}
          <button className="secondary" disabled={busy || !answer.trim()} onClick={() => void check()}><Icon name="spark" />{busy ? t('Читаю…|Reading…|읽는 중…') : t('Пусть проверит ИИ|Let the AI check it|AI에게 확인받기')}</button>
          <span className="muted"><Saved state={state} /></span>
        </div>
        <Notice code={problem} />
        {review && (
          <div className="story-review" role="status">
            {review.of !== answer && <p className="muted">{t('Это о прошлой версии текста.|This is about the previous version.|이전 글에 대한 의견입니다.')}</p>}
            <p><b>{review.data.comment}</b></p>
            {review.data.ask && <p>{t('Интервьюер спросит:|The interviewer would ask:|면접관의 다음 질문:')} <i>{review.data.ask}</i></p>}
          </div>
        )}
      </div>
      {shown && <Model design={design} stage={stage} body={body} locked={closed} onTick={(key, on) => change({ ...latest.current, ticked: on ? [...latest.current.ticked, key] : latest.current.ticked.filter(entry => entry !== key) })} />}
    </section>
  )
}

/** What the interviewer lets the person assume. */
function Given({ design: { load } }: { design: Design }) {
  const { t, lang } = useT()
  const show = (value: number) => (value < 1 ? value.toLocaleString(lang) : rounded(value, lang)), size = (value: number) => sized(value, lang, t)
  const facts: [string, string][] = [
    ['Людей в день|People a day|하루 사용자', show(load.users)], ['Записей от человека в день|Records per person a day|1인당 하루 기록', show(load.actions)], ['Чтений на запись|Reads for each record|기록당 읽기', show(load.reads)], ['Размер записи|Size of a record|기록 크기', size(load.bytes)],
    ...(load.sent ? [['Размер одного ответа|Size of one answer|응답 크기', size(load.sent)] as [string, string]] : []), ...(load.years ? [['Храним, лет|Years kept|보관 기간(년)', show(load.years)] as [string, string]] : []),
  ]
  return <><h3>{t('Интервьюер даёт такие числа|The interviewer gives you these numbers|면접관이 주는 수치')}</h3><dl className="given">{facts.map(([name, value]) => <div key={name}><dt>{t(name)}</dt><dd>{value}</dd></div>)}</dl></>
}

function Model({ design, stage, body, locked, onTick }: { design: Design; stage: Stage; body: DesignNote; locked: boolean; onTick: (key: string, on: boolean) => void }) {
  const { t } = useT()
  const points = pointsOf(design, stage)
  const movie = useMemo(() => movieOf(design), [design])
  return (
    <div className="model">
      <h2>{t('Образец|Model answer|모범 답안')} <span className={scoreStyle((tickedIn(design, body, stage) / points.length) * 100)}>{tickedIn(design, body, stage)} / {points.length}</span></h2>
      {stage === 'scheme' && <MoviePlayer movie={movie} texts={design.scheme.map(({ title, text }) => ({ title: t(title), text: t(text) }))} topic={design.title} />}
      {stage === 'contract' && <pre tabIndex={0}>{design.api.join('\n')}</pre>}
      <fieldset className="ticks">
        <legend>{t('Отметь то, что было в твоём ответе|Tick what your answer contained|내 답변에 있던 것을 표시하세요')}</legend>
        {points.map(([title, text], index) => {
          const key = `${stage}:${index}`
          return <label key={key} className="check"><input type="checkbox" checked={body.ticked.includes(key)} disabled={locked} onChange={event => onTick(key, event.target.checked)} /><span>{title && <b>{t(title)}</b>} {t(text)}</span></label>
        })}
      </fieldset>
      {stage === 'numbers' && <details><summary>{t('Проверить калькулятором и поменять числа|Check with the calculator and change the numbers|계산기로 확인하고 숫자 바꿔 보기')}</summary><LoadCalculator load={design.load} /></details>}
    </div>
  )
}

interface ResultProps { design: Design; body: DesignNote; note: Note<DesignNote> | undefined; notes: Notes; busy: boolean; failure: string | null; heading: RefObject<HTMLHeadingElement | null>; nameOf: (step: Step) => string; onOpen: (step: Step) => void; onFinish: () => void; onAgain: () => void }
function Result({ design, body, note, notes, busy, failure, heading, nameOf, onOpen, onFinish, onAgain }: ResultProps) {
  const { t, lang } = useT()
  const [asking, setAsking] = useState(false)
  const score = body.score ?? scoreOf(design, body), closed = body.score !== null
  const left = STAGES.filter(stage => !body.shown.includes(stage)), due = closed && isDue(note)
  const position = DESIGNS.indexOf(design)
  const after = DESIGNS.slice(position + 1).concat(DESIGNS.slice(0, position)).find(entry => progressOf(notes.find(known => known.key === entry.id)) !== 'solved')
  return (
    <section className="design-result">
      <h2 ref={heading} tabIndex={-1}>{closed ? (score >= PASSED ? t('Хороший ответ|A good answer|좋은 답변입니다') : t('Есть что подтянуть|There is something to work on|보완할 부분이 있습니다')) : t('Что получилось|How it went|결과')}: {score}%</h2>
      <dl className="stage-scores">{STAGES.map(stage => {
        const done = tickedIn(design, body, stage), all = pointsOf(design, stage).length
        return <div key={stage}><dt><button className="link" onClick={() => onOpen(stage)}>{nameOf(stage)}</button></dt><dd><span className="bar"><i style={{ width: `${(done / all) * 100}%` }} /></span><b>{done} / {all}</b></dd></div>
      })}</dl>
      {!closed && <>
        {left.length > 0 && <p className="muted">{t('Ещё не сверены с образцом и пока считаются нулём:|Not compared with the model answer yet, so they count as zero:|아직 모범 답안과 비교하지 않아 0점으로 계산됩니다:')} {left.map(nameOf).join(', ')}.</p>}
        <div className="links"><button className="primary" disabled={busy || left.length === STAGES.length} onClick={onFinish}><Icon name="check" />{t('Завершить попытку|Finish the attempt|시도 마치기')}</button>
          <span className="muted">{t(`От ${PASSED}% задача засчитана, и повторение будет позже.|From ${PASSED}% the problem counts as solved and comes back later.|${PASSED}% 이상이면 해결로 인정되고 나중에 복습합니다.`)}</span></div>
      </>}
      <Notice code={failure} />
      {due ? <p>{t('Это прошлая попытка. Пора решить задачу ещё раз, не подглядывая.|This is the last attempt. It is time to solve the problem again without looking.|지난번 시도입니다. 이제 보지 않고 다시 풀 때입니다.')}</p>
        : closed && note?.dueAt && <p>{t('Повторим|We will repeat it on|복습 날짜')}: <b>{formatDate(note.dueAt, lang)}</b></p>}
      <h3>{t('Что могут спросить дальше|What they may ask next|이어서 나올 수 있는 질문')}</h3>
      <ul>{design.next.map(line => <li key={line}>{t(line)}</li>)}</ul>
      <p>{t('Урок с анимацией по главной идее:|The lesson with an animation about the main idea:|핵심 아이디어를 다룬 애니메이션 학습:')} <a href={`#/learn/lessons/${design.lesson}`}>{t(LESSONS[design.lesson]!.title)}</a></p>
      <div className="links">
        {closed && after && !due && <a className="button primary" href={`${HOME}/${after.id}`}>{t('Следующая|Next|다음')}: {after.title}<Icon name="next" /></a>}
        {(closed || body.shown.length > 0) && (asking
          ? <><button className="secondary wrong" onClick={onAgain}>{t('Да, стереть ответы и начать|Yes, erase the answers and start|네, 답변을 지우고 시작')}</button><button className="link" onClick={() => setAsking(false)}>{t('Отмена|Cancel|취소')}</button></>
          : <button className={due ? 'primary' : 'secondary'} onClick={() => setAsking(true)}><Icon name="again" />{t('Решить с чистого листа|Solve again from scratch|처음부터 다시 풀기')}</button>)}
      </div>
    </section>
  )
}

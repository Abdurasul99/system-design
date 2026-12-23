import { useState } from 'react'
import { FlowPlayer, MoviePlayer } from '../components/Movie.tsx'
import { FramePlayer } from '../components/players.tsx'
import { Company, Explain, formatDate, Icon, Strip } from '../components/ui.tsx'
import { PATTERNS, type Pattern } from '../content/algorithms.ts'
import { CASES, LESSON_GROUPS, LESSON_ORDER, LESSONS, nextLesson, type Lesson } from '../content/catalog.ts'
import { directory } from '../content/companies.js'
import { dictionary } from '../content/glossary.js'
import { PLAIN } from '../content/plain.ts'
import { PLAYBOOKS, type Playbook } from '../content/playbooks.ts'
import { useT } from '../i18n.tsx'
import { loadLessons, setLesson } from '../progress.ts'

const TABS = [
  ['stages', 'Этапы интервью|Interview stages|면접 단계'], ['lessons', 'System design'], ['algorithms', 'Алгоритмы|Algorithms|알고리즘'],
  ['cases', 'Кейсы компаний|Company cases|기업 사례'], ['glossary', 'Словарь|Glossary|용어'],
] as const

export function Learn({ tab, item }: { tab: string; item: string | undefined }) {
  const { t } = useT()
  const active = TABS.find(([id]) => id === tab)?.[0] ?? 'stages'
  const position = Number(item)
  const has = (list: unknown[]) => item !== undefined && Number.isInteger(position) && position >= 0 && position < list.length
  return (
    <>
      <div className="band slim"><Strip className="tabs" label={t('Разделы|Sections|섹션')}>{TABS.map(([id, label]) => <a key={id} href={`#/learn/${id}`} aria-current={id === active ? 'page' : undefined}>{t(label)}</a>)}</Strip></div>
      {active === 'stages' && <Stages selected={item} />}
      {active === 'lessons' && (has(LESSONS) ? <LessonPage key={position} index={position} /> : <LessonList />)}
      {active === 'algorithms' && <Algorithms selected={item} />}
      {active === 'cases' && (has(CASES) ? <Case key={position} index={position} /> : <CaseList />)}
      {active === 'glossary' && <Glossary />}
    </>
  )
}

function Stages({ selected }: { selected: string | undefined }) {
  const { t } = useT()
  const playbook = PLAYBOOKS.find(entry => entry.id === selected) ?? PLAYBOOKS[0]!
  return (
    <>
      <h1>{t('Как проходит интервью|How an interview unfolds|면접은 이렇게 진행됩니다')}</h1>
      <Strip className="chips" label={t('Этапы интервью|Interview stages|면접 단계')}>{PLAYBOOKS.map(entry => <a key={entry.id} href={`#/learn/stages/${entry.id}`} aria-current={entry === playbook ? 'true' : undefined}>{t(entry.name)}</a>)}</Strip>
      <p className="lead">{t(`Обычно ${playbook.minutes} минут. Нажми «Запустить» и посмотри, что делать на каждом этапе.|Usually ${playbook.minutes} minutes. Press Play to see what to do at each stage.|보통 ${playbook.minutes}분입니다. 재생을 눌러 단계별로 할 일을 보세요.`)}</p>
      <PlaybookView key={playbook.id} playbook={playbook} />
    </>
  )
}

export function PlaybookView({ playbook }: { playbook: Playbook }) {
  const { t } = useT()
  return (
    <>
      <FlowPlayer nodes={playbook.nodes.map(t)} flow={playbook.flow.map(stage => ({ ...stage, label: t(stage.label), title: t(stage.title), text: t(stage.text) }))} topic={t(playbook.name)} />
      <ul className="checklist">{playbook.checklist.map(line => <li key={line}><Icon name="check" />{t(line)}</li>)}</ul>
    </>
  )
}

export function PatternView({ pattern }: { pattern: Pattern }) {
  const { t } = useT()
  return (
    <>
      <Explain text={t(pattern.when)} />
      <FramePlayer frames={pattern.frames(t)} topic={t(pattern.name)} />
      <details><summary>{t('Код на Python|Python code|파이썬 코드')} · {pattern.cost}</summary><pre tabIndex={0}>{pattern.code}</pre></details>
    </>
  )
}

/** The animation of a lesson or a case. */
function Animation({ of: { movie, steps }, topic }: { of: Pick<Lesson, 'movie' | 'steps'>; topic: string }) {
  const { t } = useT()
  return <MoviePlayer movie={movie} topic={topic} texts={steps.map(step => ({ title: t(step.title), text: t(step.text) }))} />
}

export function LessonScene({ index }: { index: number }) {
  const { t } = useT()
  const lesson = LESSONS[index]!
  return <><p>{t(lesson.summary)} <a href={`#/learn/lessons/${index}`}>{t('Весь урок|Full lesson|전체 학습')}: {t(lesson.title)}</a></p><Animation of={lesson} topic={t(lesson.title)} /></>
}

function LessonList() {
  const { t } = useT()
  const done = Object.keys(loadLessons()).map(Number)
  const next = LESSON_ORDER.find(index => !done.includes(index))
  return (
    <>
      <h1>{t('Уроки system design|System design lessons|시스템 설계 학습')}</h1>
      <div className="course-progress"><b>{done.length} / {LESSONS.length}</b><span role="img" aria-label={`${done.length} / ${LESSONS.length}`}><i style={{ width: `${(done.length / LESSONS.length) * 100}%` }} /></span></div>
      {LESSON_GROUPS.map(group => (
        <section key={group.name} className="course">
          <h2>{t(group.name)}</h2>
          <ol>
            {group.lessons.map(index => {
              const lesson = LESSONS[index]!
              const finished = done.includes(index)
              return (
                <li key={index} className={finished ? 'finished' : index === next ? 'here' : ''}>
                  <span className="station">{finished ? <Icon name="check" /> : LESSON_ORDER.indexOf(index) + 1}</span>
                  <div>
                    <a href={`#/learn/lessons/${index}`}>{t(lesson.title)}</a>
                    {finished && <span className="sr-only">{t('Пройдено|Completed|학습 완료')}</span>}
                    {index === next && <span className="tag">{t('ты здесь|you are here|지금 여기')}</span>}
                    <p>{t(lesson.summary)}</p>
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

function LessonPage({ index }: { index: number }) {
  const { t } = useT()
  const [done, setDone] = useState(() => index in loadLessons())
  const lesson = LESSONS[index]!
  const next = nextLesson(index)
  return (
    <>
      <a className="back" href="#/learn/lessons">← {t('Все уроки|All lessons|모든 학습')}</a>
      <h1>{t(lesson.title)}</h1>
      <Explain className="lead" text={t(lesson.summary)} />
      <p className="like"><Icon name="spark" />{t(lesson.like)}</p>
      <Animation of={lesson} topic={t(lesson.title)} />
      <Quiz quiz={lesson.quiz} />
      <h2>{lesson.term[0]}</h2><Explain text={t(lesson.term[1])} />
      <details className="reveal"><summary>{t(lesson.more[0])}</summary><p>{t(lesson.more[1])}</p></details>
      {lesson.code && <details className="reveal"><summary>{t('Пример кода|Code example|코드 예시')}</summary><pre tabIndex={0}>{lesson.code}</pre></details>}
      {WITH_LOAD_MODEL.includes(index) && <LoadModel />}
      {lesson.links?.map(link => <p key={link}><a target="_blank" rel="noopener noreferrer" href={link}>{new URL(link).hostname}{new URL(link).pathname}</a></p>)}
      <div className="links lesson-end">
        <button className="secondary" aria-pressed={done} onClick={() => { setLesson(index, !done); setDone(!done) }}><Icon name="check" />{done ? t('Пройдено|Completed|학습 완료') : t('Отметить пройденным|Mark complete|완료 표시')}</button>
        <a className="button primary" href={`#/learn/lessons/${next}`} onClick={() => { if (!done) setLesson(index, true) }}>{t('Следующий урок|Next lesson|다음 학습')}: {t(LESSONS[next]!.title)}</a>
      </div>
    </>
  )
}

function Quiz({ quiz: [question, options, correct, reason] }: { quiz: Lesson['quiz'] }) {
  const { t } = useT()
  const [answer, setAnswer] = useState<number | null>(null)
  return (
    <section className="panel">
      <h2>{t(question)}</h2>
      <div className="links">{options.map((option, position) => <button key={position} className={`secondary ${answer === position ? (position === correct ? 'right' : 'wrong') : ''}`} onClick={() => setAnswer(position)}>{t(option)}</button>)}</div>
      <p aria-live="polite">{answer !== null && (answer === correct ? t('Верно. |Correct. |정답입니다. ') + t(reason) : t('Не так, попробуй ещё раз.|Not quite, try again.|다시 시도하세요.'))}</p>
    </section>
  )
}

/** Lessons about how much a system can take. */
const WITH_LOAD_MODEL = [1, 3, 16, 18]
const LOAD_INPUTS = [
  ['Поступает в секунду|Incoming per second|초당 유입량', 5000, 500], ['Один обработчик в секунду|One worker handles per second|워커당 초당 처리량', 1500, 400],
  ['Обработчики|Workers|워커 수', 20, 1], ['Байт на событие|Bytes per event|이벤트당 바이트', 2000, 200],
] as const

export const loadEstimate = (input: number, rate: number, workers: number, bytes: number) =>
  ({ capacity: rate * workers, backlog: Math.max(0, input - rate * workers) * 60, gigabytes: (input * bytes * 0.0000864).toFixed(2) })

function LoadModel() {
  const { t } = useT()
  const [values, setValues] = useState<number[]>(LOAD_INPUTS.map(entry => entry[2]))
  const result = loadEstimate(...values as [number, number, number, number])
  return (
    <details className="panel"><summary>{t('Модель нагрузки: подвигай числа|Load model: try your own numbers|부하 모델: 숫자를 바꿔보세요')}</summary>
      {LOAD_INPUTS.map(([label, max], index) => <label key={label} className="slider"><span>{t(label)} <b>{values[index]}</b></span><input type="range" min="1" max={max} value={values[index]} onChange={event => setValues(values.map((value, position) => (position === index ? Number(event.target.value) : value)))} /></label>)}
      <p>{t('Мощность|Capacity|처리 용량')}: <b>{result.capacity}/s</b>. {t('Очередь через минуту|Backlog after a minute|1분 뒤 대기량')}: <b>{result.backlog}</b>. {t('Данных в сутки|Data per day|하루 데이터')}: <b>{result.gigabytes} GB</b>.</p>
    </details>
  )
}

function Algorithms({ selected }: { selected: string | undefined }) {
  const { t } = useT()
  const pattern = PATTERNS.find(entry => entry.id === selected) ?? PATTERNS[0]!
  return (
    <>
      <h1>{t('Приёмы для кодинга|Coding techniques|코딩 기법')}</h1>
      <p className="lead">{t('Большинство задач решается одним из этих приёмов. Смотри, как меняются данные на каждом шаге.|Most problems can be solved with one of these techniques. Watch the data change at every step.|대부분의 문제는 이 기법들로 풀립니다. 단계마다 데이터가 어떻게 바뀌는지 보세요.')}</p>
      <Strip className="chips" label={t('Алгоритмы|Algorithms|알고리즘')}>{PATTERNS.map(entry => <a key={entry.id} href={`#/learn/algorithms/${entry.id}`} aria-current={entry === pattern ? 'true' : undefined}>{t(entry.name)}</a>)}</Strip>
      <h2>{t(pattern.name)}</h2>
      <PatternView key={pattern.id} pattern={pattern} />
    </>
  )
}

const FIELDS: Record<string, string> = {
  AI: 'ИИ|AI|AI', Fintech: 'Деньги|Money|금융', Infrastructure: 'Инфраструктура|Infrastructure|인프라', Commerce: 'Магазины|Commerce|커머스', Social: 'Соцсети|Social|소셜', Media: 'Видео|Video|영상',
}

function CaseList() {
  const { t, lang } = useT()
  const [text, setText] = useState('')
  const [field, setField] = useState('')
  const query = text.trim().toLowerCase()
  const found = CASES.filter(record => `${record.company} ${record.question} ${record.brief}`.toLowerCase().includes(query) && (!field || record.category === field)).sort((a, b) => b.date.localeCompare(a.date))
  const sector = query ? (directory as [string, string][]).filter(entry => entry[0].toLowerCase().includes(query)).slice(0, 12) : []
  return (
    <>
      <h1>{t('Кейсы компаний|Company cases|기업 사례')}</h1>
      <p className="lead">{t('42 анимированных разбора. Решения и числа учебные.|42 animated walkthroughs. Designs and numbers are illustrative.|애니메이션 풀이 42개. 설계와 수치는 학습용입니다.')}</p>
      <label className="search"><Icon name="search" /><input type="search" value={text} onChange={event => setText(event.target.value)} placeholder={t('Компания или задача|Company or problem|기업 또는 문제')} /></label>
      <Strip group className="chips" label={t('Область|Field|분야')}>
        <button aria-pressed={!field} onClick={() => setField('')}>{t('Все|All|전체')} {CASES.length}</button>
        {Object.entries(FIELDS).map(([id, label]) => <button key={id} aria-pressed={field === id} onClick={() => setField(field === id ? '' : id)}>{t(label)} {CASES.filter(record => record.category === id).length}</button>)}
      </Strip>
      <div className="cards">{found.map(record => (
        <a key={record.index} className="card" href={`#/learn/cases/${record.index}`}>
          <Company name={record.company} /><strong>{t(record.question)}</strong>
          <span className="card-meta"><span>{t(LESSONS[record.related]!.title)}</span><span>{formatDate(record.date, lang)}</span></span>
        </a>
      ))}</div>
      {found.length === 0 && sector.length === 0 && <p className="empty">{t('Ничего не нашлось. Попробуй другое слово.|Nothing found. Try another word.|결과가 없습니다. 다른 단어로 찾아보세요.')}</p>}
      {found.length === 0 && sector.length > 0 && <section><h2>Fortune 500</h2><p>{t('Готового кейса нет, но ИИ может поискать вопросы этой компании.|No case yet, but the AI can look for this company’s questions.|사례는 없지만 AI가 이 회사의 질문을 찾아볼 수 있습니다.')}</p><div className="links">{sector.map(([name]) => <a key={name} className="button secondary" href={`#/questions?company=${encodeURIComponent(name)}`}>{name}</a>)}</div></section>}
    </>
  )
}

function Case({ index }: { index: number }) {
  const { t, lang } = useT()
  const record = CASES[index]!
  return (
    <>
      <a className="back" href="#/learn/cases">← {t('Все кейсы|All cases|모든 사례')}</a>
      <p className="meta"><Company name={record.company} /><span>{formatDate(record.date, lang)}</span><a target="_blank" rel="noopener noreferrer" href={record.link}>{new URL(record.link).hostname.replace('www.', '')}</a></p>
      <h1>{t(record.question)}</h1>
      <Explain className="lead" text={t(record.brief)} />
      <Animation of={record} topic={`${record.company}: ${t(record.question)}`} />
      <div className="links"><a className="button secondary" href={`#/learn/lessons/${record.related}`}>{t('Урок по теме|Related lesson|관련 학습')}: {t(LESSONS[record.related]!.title)}</a><a className="button primary" href={`#/questions?company=${encodeURIComponent(record.company)}`}>{t('Вопросы|Questions|질문')} {record.company}</a></div>
    </>
  )
}

function Glossary() {
  const { t } = useT()
  const [text, setText] = useState('')
  const query = text.trim().toLowerCase()
  // "Term: explanation" is stored as one text.
  const plain = PLAIN.map(entry => { const [term = '', ...rest] = t(entry.text).split(': '); return [term, rest.join(': ')] as const })
  const exact = (dictionary as string[][]).map(entry => [entry[0]!, t(entry.slice(1))] as const)
  const match = (list: (readonly [string, string])[]) => list.filter(entry => entry.join(' ').toLowerCase().includes(query))
  const groups = [[t('Простыми словами|In plain words|쉬운 설명'), match(plain)], [t('Коротко и точно|In short|짧고 정확하게'), match(exact)]] as const
  return (
    <>
      <h1>{t('Словарь|Glossary|용어 사전')}</h1>
      <label className="search"><Icon name="search" /><input type="search" value={text} onChange={event => setText(event.target.value)} placeholder={t('Слово: кэш, реплика, DNS…|A word: cache, replica, DNS…|용어: 캐시, 복제본, DNS…')} /></label>
      {groups.map(([name, list]) => list.length > 0 && (
        <section key={name}><h2>{name}</h2><dl className="glossary">{list.map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl></section>
      ))}
      {groups.every(([, list]) => list.length === 0) && <p className="empty">{t('Такого слова нет. Попробуй другое.|No such word. Try another.|해당 용어가 없습니다. 다른 단어로 찾아보세요.')}</p>}
    </>
  )
}

import { useState, type FormEvent, type ReactNode } from 'react'
import { DAY_MINUTES, localDay, planDay, type DayPlan, type Task } from '../../shared/plan.ts'
import type { JobNews } from '../../shared/jobs.ts'
import type { NoteState } from '../../shared/notes.ts'
import type { Category, CompanySummary, Lang, Question, Target } from '../../shared/types.ts'
import { api, errorCode, useApi } from '../api.ts'
import { SystemWorld } from '../components/SystemWorld.tsx'
import { formatDate, Icon, Logo, Pass, Notice } from '../components/ui.tsx'
import { LESSON_ORDER, LESSONS, lessonFor } from '../content/catalog.ts'
import { drillFor, drillsOf } from '../drills.ts'
import { CATEGORY_LABEL, useT } from '../i18n.tsx'
import { isOver, isPlanned, prepareFor, type Interview } from '../prepare.ts'
import { loadLessons } from '../progress.ts'
import { CompanyFinder } from './Companies.tsx'

/** Extra minutes the person has asked for today. They are gone tomorrow. */
const extraKey = () => `lab-extra-${localDay(new Date())}`
const MORE_MINUTES = 30

export function Today() {
  const { t, lang } = useT()
  const target = useApi<Target | null>('/target')
  const [editing, setEditing] = useState(false)
  const [extra, setExtra] = useState(() => Number(sessionStorage.getItem(extraKey())) || 0)
  const company = target.data?.company ?? ''
  // Without a company the plan is made of the tasks that are asked everywhere.
  const questions = useApi<Question[]>(target.loading || !company ? null : `/questions?lang=${lang}&months=12&company=${encodeURIComponent(company)}`)
  const notes = useApi<NoteState[]>(target.loading || !target.data ? null : '/notes')
  // The start of the day where the person is, so "today" means the same as on the page of applications.
  const news = useApi<JobNews>(`/jobs/news?since=${new Date(new Date().setHours(0, 0, 0, 0)).toISOString()}`).data

  if (target.error) return <><h1>{t('Подготовка к интервью|Interview preparation|면접 준비')}</h1><Notice code={target.error} /><p>{t('Уроки, алгоритмы и кейсы работают и без сервера.|Lessons, algorithms and cases work without the server.|학습, 알고리즘, 사례는 서버 없이도 볼 수 있습니다.')} <a href="#/learn">{t('Открыть обучение|Open lessons|학습 열기')}</a></p></>
  if (target.loading) return <Waiting />
  const saved = () => { setEditing(false); target.reload() }
  if (!target.data) return <Welcome interviews={(news?.interviews ?? []).filter(entry => !isOver(entry))} onSaved={saved} />

  const { role, level, interviewDate } = target.data
  const minutes = target.data.minutes ?? DAY_MINUTES
  const position = [role, level].filter(Boolean).join(', ')
  const all = company ? questions.data ?? [] : []
  // The plan appears once everything is there: a task that is done already must not be offered for a moment.
  const loaded = (!company || questions.data !== null) && (notes.data !== null || notes.error !== null)
  const plan = planDay(all, { interviewDate, role, minutes: minutes + extra }, { lessons: loadLessons(), lessonFor, lessonOrder: LESSON_ORDER, ...drillsOf(notes.data ?? []), drillFor })
  const more = () => { sessionStorage.setItem(extraKey(), String(extra + MORE_MINUTES)); setExtra(extra + MORE_MINUTES) }
  return (
    <>
      <div className="band">
        <div className="title-row">
          <div className="target">
            {company && <span className="hung"><Pass name={company} /></span>}
            <div><h1>{company || t('Подготовка к интервью|Interview preparation|면접 준비')}</h1><p className="lead">{position || (!company && t('Самые частые задачи всех компаний|The tasks that companies ask most often|여러 회사가 가장 자주 묻는 문제'))}</p></div>
          </div>
          <div className="target-side">
            <Countdown plan={plan} date={interviewDate} />
            {!editing && <button className="secondary" onClick={() => setEditing(true)}>{company ? t('Изменить цель|Change target|목표 변경') : t('Выбрать компанию или дату|Choose a company or a date|회사나 날짜 정하기')}</button>}
          </div>
        </div>
        {editing && <TargetForm initial={target.data} onSaved={saved} onCancel={() => setEditing(false)} />}
        <Notice code={(company && questions.error) || notes.error} />
        {company && questions.data && all.length === 0 && (
          <div className="empty">
            <h2>{t(`Вопросов ${company} в базе ещё нет|No ${company} questions yet|${company} 질문이 아직 없습니다`)}</h2>
            <p>{t('ИИ найдёт их на форумах, проверит ссылки и сложит сюда. А пока ниже план из задач, которые спрашивают везде.|The AI will find them on forums, check the links and store them here. Until then, the plan below has the tasks that are asked everywhere.|AI가 포럼에서 찾아 링크를 확인하고 저장합니다. 그동안 아래 계획은 어디서나 묻는 문제로 구성됩니다.')}</p>
            <a className="button primary" href={`#/questions?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}`}><Icon name="search" />{t('Найти вопросы|Find questions|질문 찾기')}</a>
          </div>
        )}
      </div>
      {news && <Calls interviews={news.interviews.filter(entry => isOver(entry) || !isPlanned(target.data, entry))} onSaved={saved} />}
      {loaded && (plan.phase === 'today' || plan.phase === 'eve') && <Calm phase={plan.phase} />}
      {loaded && plan.phase === 'passed' && <div className="day-end"><h2>{t('Дата интервью прошла|The interview date has passed|면접 날짜가 지났습니다')}</h2><p>{t('Прошло хорошо или нет, это опыт. Поставь новую дату или другую компанию, и план обновится.|Whatever the result, it was good experience. Set a new date or company and the plan will update.|결과가 어떻든 경험입니다. 새 날짜나 다른 회사를 정하면 계획이 갱신됩니다.')}</p></div>}
      {loaded && plan.tasks.length > 0 && <Day plan={plan} />}
      {loaded && plan.phase === 'learn' && plan.tasks.length > 0 && plan.tasks.every(task => task.done) && (
        <div className="day-end">
          <h2>{t('На сегодня всё|Done for today|오늘은 끝났습니다')}</h2>
          <p>{t('Отдохни: пройденное укладывается в голове именно в перерыве. Повторение само придёт в нужный день.|Take a rest: that is when things sink in. Reviews will come up on the right day.|쉬세요. 쉬는 동안 머릿속에 정리됩니다. 복습은 알맞은 날에 다시 나옵니다.')}</p>
          {plan.pace.unseen > 0 && <button className="secondary" onClick={more}>{t(`Есть силы, ещё ${MORE_MINUTES} минут|I can do ${MORE_MINUTES} more minutes|${MORE_MINUTES}분 더 할 수 있어요`)}</button>}
        </div>
      )}
      {loaded && news && news.fit !== null && <Applying news={news} />}
      {loaded && plan.readiness.length > 0 && <Way plan={plan} date={interviewDate} company={company} minutes={minutes} />}
    </>
  )
}

const inWords = (day: string, lang: Lang) => new Date(`${day}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long' })

/** Companies from the list of applications that have asked for an interview and have no plan yet. */
function Calls({ interviews, onSaved }: { interviews: JobNews['interviews']; onSaved: () => void }) {
  const { t, lang } = useT()
  const [problem, setProblem] = useState<string | null>(null)
  if (!interviews.length) return null
  const prepare = (interview: Interview) => prepareFor(interview).then(onSaved, error => setProblem(errorCode(error)))
  return (
    <section className="calls">
      <h2>{t('Интервью из твоих заявок|Interviews from your applications|지원한 회사의 면접')}</h2>
      <ul>{interviews.map(entry => (
        <li key={entry.id}>
          <Logo name={entry.company} />
          <div><b>{entry.company}</b><span>{entry.title}</span></div>
          <span className="calls-day">{entry.interviewOn ? inWords(entry.interviewOn, lang) : <a href="#/jobs/applications">{t('Указать дату|Add the date|날짜 입력')}</a>}</span>
          {isOver(entry) ? <a className="button secondary" href="#/jobs/applications">{t('Отметить, как прошло|Say how it went|결과 기록하기')}</a>
            : <button className="secondary" onClick={() => prepare(entry)}>{t('Составить план|Build my plan|계획 만들기')}</button>}
        </li>
      ))}</ul>
      <Notice code={problem} />
    </section>
  )
}
/** One line about the applications: is there something to do today? */
function Applying({ news }: { news: JobNews }) {
  const { t } = useT()
  return (
    <div className="empty action applying">
      <p><b>{t(`Заявок сегодня: ${news.sent} из ${news.perDay}|Applications today: ${news.sent} of ${news.perDay}|오늘 지원: ${news.sent} / ${news.perDay}`)}</b>
        <span>{t(`Подходит вакансий: ${news.fit}${news.fresh ? `, из них новых за два дня: ${news.fresh}` : ''}.|Vacancies that fit: ${news.fit}${news.fresh ? `, new in the last two days: ${news.fresh}` : ''}.|맞는 공고: ${news.fit}개${news.fresh ? `, 최근 이틀 새 공고 ${news.fresh}개` : ''}.`)}{news.replies > 0 && <> {t(`Ждут твоего ответа: ${news.replies}.|Waiting for your answer: ${news.replies}.|내 답변을 기다리는 회사: ${news.replies}곳.`)}</>}</span></p>
      <a className="button secondary" href={news.replies ? '#/jobs/applications' : '#/jobs'}>{news.replies ? t('Открыть заявки|Open my applications|내 지원 열기') : t('К вакансиям|See the vacancies|공고 보기')}</a>
    </div>
  )
}

/** Keeps the page from jumping while the plan is loading. */
const Waiting = () => <div className="band waiting" aria-hidden="true"><span /><span /></div>

function Countdown({ plan, date }: { plan: DayPlan; date: string | null }) {
  const { t, lang } = useT()
  if (!date || plan.daysLeft === null || plan.phase === 'passed') return null
  const days = plan.daysLeft
  const word = lang === 'ru' ? (days % 10 === 1 && days % 100 !== 11 ? 'день' : [2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days % 100) ? 'дня' : 'дней') : lang === 'en' ? (days === 1 ? 'day' : 'days') : '일'
  return <p className="countdown">{days === 0 ? <b>{t('Сегодня|Today|오늘')}</b> : <b>{days}<small> {word}</small></b>}<span>{t('до интервью|until the interview|면접까지')}, <span className="nowrap">{inWords(date, lang)}</span></span></p>
}

/** What a task of the trainer is about; a stored question shows its own text instead. */
const DRILL: Partial<Record<Category, string>> = {
  coding: 'Решаешь прямо здесь на Python или JavaScript, ответ сразу проверяют тесты.|Solve it right here in Python or JavaScript; tests check your answer at once.|여기서 Python이나 JavaScript로 풀면 테스트가 바로 확인합니다.',
  system_design: 'Пять этапов, как на интервью. Ответы сохраняются, так что закончить можно и завтра.|Five stages, as in the interview. Your answers are saved, so you can also finish tomorrow.|면접처럼 다섯 단계로 진행합니다. 답변이 저장되니 내일 이어서 해도 됩니다.',
  behavioral: 'Запиши одну свою историю на эту тему: пять коротких частей с подсказками.|Write one story of your own on this theme: five short parts with prompts.|이 주제로 내 이야기 하나를 써 보세요. 짧은 다섯 부분이고 안내가 있습니다.',
}
const DRILL_AGAIN: Partial<Record<Category, string>> = {
  coding: 'Реши ещё раз с чистого листа, не открывая старое решение.|Solve it once more from scratch, without opening the old solution.|이전 풀이를 보지 말고 처음부터 다시 풀어 보세요.',
  system_design: 'Пройди этапы ещё раз по памяти и сравни с прошлым разом.|Go through the stages again from memory and compare with the last time.|기억만으로 단계를 다시 진행하고 지난번과 비교해 보세요.',
  behavioral: 'Расскажи вслух и сверь с тем, что записал.|Tell it aloud and compare with what you wrote.|소리 내어 말하고 적어 둔 것과 비교해 보세요.',
}
const KIND = { lesson: 'Урок с анимацией|Animated lesson|애니메이션 학습', review: 'Повторение|Review|복습' }

/** The checklist of the day. One task is highlighted: the next one. */
function Day({ plan }: { plan: DayPlan }) {
  const { t } = useT()
  const { tasks } = plan
  const next = tasks.findIndex(task => !task.done)
  const left = tasks.filter(task => !task.done).reduce((sum, task) => sum + task.minutes, 0)
  const about = (task: Task): { href: string; kind: string; title: string; text: string } => {
    if (task.kind === 'lesson') return { href: `#/learn/lessons/${task.lesson}`, kind: t(KIND.lesson), title: t(LESSONS[task.lesson]!.title), text: t(LESSONS[task.lesson]!.summary) }
    if (task.kind === 'drill') return { href: task.drill.href, kind: task.again ? t(KIND.review) : t(CATEGORY_LABEL[task.drill.category]), title: t(task.drill.title), text: t((task.again ? DRILL_AGAIN : DRILL)[task.drill.category] ?? '') }
    return { href: `#/questions/${task.question.id}`, kind: task.kind === 'new' ? t(CATEGORY_LABEL[task.question.category]) : t(KIND.review), title: task.question.title, text: task.question.prompt }
  }
  return (
    <section className="day">
      <div className="day-head">
        <h2>{t('План на сегодня|Today’s plan|오늘의 계획')}</h2>
        <p>{left > 0 ? t(`Осталось около ${left} минут|About ${left} minutes left|약 ${left}분 남음`) : t('Всё сделано|All done|모두 완료')}</p>
      </div>
      <ol>
        {tasks.map((task, index) => {
          const { href, kind, title, text } = about(task)
          return (
            <li key={href} className={task.done ? 'done' : index === next ? 'now' : ''}>
              <span className="day-mark" aria-hidden="true">{task.done ? <Icon name="check" /> : index + 1}</span>
              <div>
                <span className="day-kind">{kind}</span>
                <a href={href}>{title}</a>
                {task.done && <span className="sr-only">{t('Сделано|Done|완료')}</span>}
                {index === next && <p>{text}</p>}
              </div>
              <span className="day-time">{t(`${task.minutes} мин|${task.minutes} min|${task.minutes}분`)}</span>
              {index === next && <a className="button primary large" href={href} aria-label={`${t('Начать|Start|시작')}: ${title}`}><Icon name="play" />{t('Начать|Start|시작')}</a>}
            </li>
          )
        })}
      </ol>
      {plan.postponed > 0 && <p className="muted">{t(`Повторений отложено на другие дни: ${plan.postponed}. Сегодняшнего времени на них не хватит, и это нормально.|Reviews moved to other days: ${plan.postponed}. There is no time for them today, and that is fine.|다른 날로 옮긴 복습: ${plan.postponed}개. 오늘 다 하지 않아도 괜찮습니다.`)}</p>}
    </section>
  )
}

const CALM = {
  eve: ['Завтра интервью. Сегодня только спокойное|The interview is tomorrow. Keep today calm|내일이 면접입니다. 오늘은 차분하게', [
    'Повтори две-три задачи, которые уже решал. Новых не бери.|Redo two or three problems you have already solved. No new ones.|이미 풀어 본 문제 두세 개만 복습하고 새 문제는 보지 마세요.',
    'Расскажи о себе вслух за две минуты.|Introduce yourself out loud in two minutes.|2분 안에 자기소개를 소리 내어 해 보세요.',
    'Запиши три вопроса, которые задашь интервьюеру.|Write down three questions for the interviewer.|면접관에게 물어볼 질문 세 개를 적으세요.',
    'Проверь камеру, микрофон и ссылку на встречу.|Check the camera, the microphone and the meeting link.|카메라, 마이크, 회의 링크를 확인하세요.',
    'Ложись вовремя. Сон поможет больше, чем ещё одна задача.|Go to bed on time. Sleep helps more than one more problem.|제시간에 주무세요. 문제 하나보다 잠이 더 도움이 됩니다.',
  ]],
  today: ['Интервью сегодня. Ты готов|The interview is today. You are ready|오늘이 면접입니다. 준비됐어요', [
    'Поешь и налей воды.|Eat something and pour a glass of water.|식사하고 물을 준비하세요.',
    'За 15 минут открой ссылку и проверь звук.|Open the link 15 minutes early and check your sound.|15분 전에 링크를 열고 소리를 확인하세요.',
    'Положи рядом лист и ручку.|Put paper and a pen next to you.|종이와 펜을 옆에 두세요.',
    'Первые пять минут задавай вопросы, а не решай.|Spend the first five minutes asking questions, not solving.|처음 5분은 풀지 말고 질문하세요.',
    'Застрял? Скажи вслух, что уже знаешь и что проверяешь.|Stuck? Say out loud what you know and what you are checking.|막혔나요? 아는 것과 확인 중인 것을 말로 하세요.',
  ]],
} as const

function Calm({ phase }: { phase: 'eve' | 'today' }) {
  const { t } = useT()
  const key = `lab-calm-${phase}-${localDay(new Date())}`
  const [ticked, setTicked] = useState<string[]>(() => (sessionStorage.getItem(key) ?? '').split(',').filter(Boolean))
  const toggle = (id: string) => { const next = ticked.includes(id) ? ticked.filter(entry => entry !== id) : [...ticked, id]; sessionStorage.setItem(key, next.join()); setTicked(next) }
  const [title, items] = CALM[phase]
  return <section className="calm"><h2>{t(title)}</h2><div className="checks">{items.map((item, index) => <label key={item} className="check"><input type="checkbox" checked={ticked.includes(String(index))} onChange={() => toggle(String(index))} />{t(item)}</label>)}</div></section>
}

const TRAINER: Partial<Record<Category, string>> = { coding: '#/practice/code', system_design: '#/practice/design', behavioral: '#/practice/stories' }
/** The whole way to the interview: how much of every question type is ready, and an honest word about the pace. */
function Way({ plan, date, company, minutes }: { plan: DayPlan; date: string | null; company: string; minutes: number }) {
  const { t, lang } = useT()
  const { unseen, reachable, days } = plan.pace
  const finish = new Date(Date.now() + days * 86_400_000).toLocaleDateString(lang, { day: 'numeric', month: 'long' })
  const pace = plan.phase !== 'learn' ? '' : unseen === 0 ? (company ? t('Все вопросы этой компании пройдены. Дальше повторение и частые задачи других компаний.|You have been through all the questions of this company. Next come reviews and tasks that other companies ask often.|이 회사의 질문은 모두 풀었습니다. 이제 복습과 다른 회사가 자주 묻는 문제를 풉니다.') : t('Новых задач не осталось: теперь только повторение.|No new tasks left: only reviews from now on.|새 문제가 없습니다. 이제 복습만 하면 됩니다.'))
    : !date ? t(`По ${minutes} минут в день ты пройдёшь все вопросы к ${finish}.|At ${minutes} minutes a day you will finish all the questions by ${finish}.|하루 ${minutes}분이면 ${finish}까지 모든 질문을 끝냅니다.`)
      : reachable >= unseen ? t(`По ${minutes} минут в день успеешь всё, и ещё останется запас.|At ${minutes} minutes a day you will finish everything with time to spare.|하루 ${minutes}분이면 여유 있게 모두 끝낼 수 있습니다.`)
        : t(`По ${minutes} минут в день до интервью успеешь новых вопросов: ${reachable} из ${unseen}. Сначала идут самые частые, поэтому этого хватит на главное.|At ${minutes} minutes a day you will get through ${reachable} of ${unseen} new questions. The most frequent come first, so the main ones are covered.|하루 ${minutes}분이면 새 질문 ${unseen}개 중 ${reachable}개를 봅니다. 자주 나오는 것부터라 핵심은 챙길 수 있습니다.`)
  return (
    <section className="way-to">
      <h2>{t('Весь путь|Your progress|전체 진행')}</h2>
      {pace && <p>{pace}</p>}
      <ol>
        {plan.readiness.map(entry => (
          <li key={entry.category}>
            <a href={entry.general ? TRAINER[entry.category] : `#/questions?company=${encodeURIComponent(company)}&category=${entry.category}`}>
              <Ring seen={entry.seen / entry.total} ready={entry.ready / entry.total}>{entry.seen}/{entry.total}</Ring>
              <span>{t(CATEGORY_LABEL[entry.category])}{company && entry.general && <small>{t('общие задачи|common tasks|공통 문제')}</small>}</span>
            </a>
          </li>
        ))}
      </ol>
      <p className="muted">{t('Число: сколько вопросов ты уже разобрал. Тёмная дуга: сколько из них решил и при повторении.|The number shows how many questions you have worked through. The dark arc shows how many of them you also solved on review.|숫자는 풀어 본 질문 수, 진한 호는 복습에서도 푼 질문입니다.')}</p>
      <div className="links">{company ? <a className="button secondary" href={`#/companies/${encodeURIComponent(company)}`}><Icon name="building" />{t(`Всё о ${company}|All about ${company}|${company} 살펴보기`)}</a>
        : <a className="button secondary" href="#/companies"><Icon name="building" />{t('Что спрашивают в компаниях|What companies ask|회사별로 묻는 것')}</a>}</div>
    </section>
  )
}

function Ring({ seen, ready, children }: { seen: number; ready: number; children: ReactNode }) {
  const arc = (value: number, className: string) => value > 0 && <circle cx="36" cy="36" r="31" pathLength="1" strokeDasharray={`${value} 1`} className={className} />
  return (
    <span className="ring">
      <svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="31" />{arc(seen, 'ring-seen')}{arc(ready, 'ring-value')}</svg>
      <span>{children}</span>
    </span>
  )
}

function Welcome({ interviews, onSaved }: { interviews: Interview[]; onSaved: () => void }) {
  const { t } = useT()
  const [company, setCompany] = useState('')
  const pick = (name: string) => { setCompany(name); scrollTo(0, 0) }
  const [problem, setProblem] = useState<string | null>(null)
  /** Somebody who applies everywhere has no company yet, but the plan can begin today. */
  const begin = () => api('PUT', '/target', { company: '', role: '', level: '', interviewDate: null }).then(onSaved, error => setProblem(errorCode(error)))
  return (
    <>
      <div className={`band welcome ${company ? 'chosen' : ''}`}>
        <div>
          <h1 className="hero">{company ? t(`Готовимся к ${company}|Preparing for ${company}|${company} 면접 준비`) : t('К какому интервью готовимся?|Which interview are you preparing for?|어떤 면접을 준비하나요?')}</h1>
          <p className="lead">{company ? t('Скажи, на какую позицию, когда интервью и сколько минут в день у тебя есть.|Tell us the position, the date and how many minutes a day you have.|직무, 날짜, 하루에 쓸 수 있는 시간을 알려 주세요.') : t('Выбери компанию. Покажем, что там спрашивают, и разложим подготовку по дням.|Choose a company. We will show what it asks and spread the preparation over the days you have.|회사를 고르세요. 무엇을 묻는지 보여주고 준비를 날짜별로 나눠 드립니다.')}</p>
          {!company && <div className="begin">
            {interviews.slice(0, 2).map(entry => <button key={entry.company + entry.title} className="primary large" onClick={() => prepareFor(entry).then(onSaved, error => setProblem(errorCode(error)))}><Icon name="play" />{t(`Готовиться к ${entry.company}|Prepare for ${entry.company}|${entry.company} 준비하기`)}</button>)}
            <button className="secondary large" onClick={begin}>{t('Начать без компании|Start without a company|회사 없이 시작하기')}</button>
          </div>}
          <Notice code={problem} />
        </div>
        <SystemWorld />
      </div>
      {company
        ? <TargetForm key={company} initial={{ company, role: '', level: '', interviewDate: null }} onSaved={onSaved} onCancel={() => setCompany('')} />
        : <CompanyFinder onPick={pick} />}
    </>
  )
}

const DAY_CHOICES = [20, 40, 60, 90, 120]
export function TargetForm({ initial, onSaved, onCancel }: { initial: Target; onSaved: () => void; onCancel?: () => void }) {
  const { t } = useT()
  const companies = useApi<CompanySummary[]>('/companies')
  const [error, setError] = useState<string | null>(null)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '').trim()
    try {
      await api('PUT', '/target', { company: field('company'), role: field('role'), level: field('level'), interviewDate: field('date') || null, minutes: Number(field('minutes')) })
      onSaved()
    } catch (failure) { setError(errorCode(failure)) }
  }
  return (
    <form className="panel form target-form" onSubmit={submit}>
      <label>{t('Компания, если уже есть|Company, if you have one|회사(정해졌다면)')}<input name="company" defaultValue={initial.company} placeholder="Amazon" maxLength={80} list="companies" /></label>
      <label>{t('Позиция|Position|직무')}<input name="role" defaultValue={initial.role} placeholder="Backend Engineer" maxLength={80} /></label>
      <label>{t('Уровень|Level|레벨')}<input name="level" defaultValue={initial.level} placeholder="SDE II, L4, Middle" maxLength={80} /></label>
      <label>{t('Дата интервью|Interview date|면접 날짜')}<input name="date" type="date" defaultValue={initial.interviewDate ?? ''} /></label>
      <label>{t('Время в день|Time per day|하루 시간')}<select name="minutes" defaultValue={initial.minutes ?? DAY_MINUTES}>{DAY_CHOICES.map(value => <option key={value} value={value}>{t(`${value} минут|${value} minutes|${value}분`)}</option>)}</select></label>
      <div className="form-end">
        <button className="primary">{t('Составить план|Build my plan|계획 만들기')}</button>
        {onCancel && <button type="button" className="secondary" onClick={onCancel}>{t('Отмена|Cancel|취소')}</button>}
        <span className="muted">{t('Дату и уровень можно добавить позже.|You can add the date and level later.|날짜와 레벨은 나중에 추가해도 됩니다.')}</span>
      </div>
      <datalist id="companies">{companies.data?.map(entry => <option key={entry.name} value={entry.name} />)}</datalist>
      <Notice code={error} />
    </form>
  )
}

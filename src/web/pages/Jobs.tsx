import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { APPLICATION_STATUSES, CHECKS_FROM, COUNTRY_NAMES, EXTENSION, isNamed, isNothing, isOlder, LIMITS, missingFacts, OLDEST_EXTENSION, POINTS, REGIONS, ROLES, SKILLS, SKILLS_ENOUGH, stopsSending, YEARS_POINTS, YEARS_UNKNOWN, type Applicant, type Application, type ApplicationStatus, type FitLimit, type JobsState, type Match, type Region, type Role, type Wishes } from '../../shared/jobs.ts'
import { api, ApiError, errorCode } from '../api.ts'
import { Checkup, REMARK } from '../components/checkup.tsx'
import { formatDate, Icon, Logo, Notice, Strip } from '../components/ui.tsx'
import { APPLICATION_STATUS, useT } from '../i18n.tsx'
import { prepareFor } from '../prepare.ts'

const TABS = [['', 'Вакансии|Vacancies|채용 공고'], ['applications', 'Мои заявки|My applications|내 지원'], ['profile', 'Моя анкета|My details|내 정보']] as const
const REGION: Record<Region, string> = {
  korea: 'Корея|Korea|한국', asia: 'Азия|Asia|아시아', europe: 'Европа|Europe|유럽', us: 'США|United States|미국', americas: 'Канада и Латинская Америка|Canada and Latin America|캐나다·중남미', anywhere: 'Удалённо из любой страны|Remote from anywhere|전 세계 원격', other: 'Другие страны|Other countries|기타 국가',
}
const ROLE: Record<Role, string> = {
  backend: 'Backend', frontend: 'Frontend', fullstack: 'Full stack', mobile: 'Мобильные приложения|Mobile|모바일', data: 'Данные|Data|데이터', ml: 'Data Science, ML, ИИ|Data science, ML, AI|데이터 사이언스·ML·AI', devops: 'DevOps, SRE', security: 'Безопасность|Security|보안', qa: 'Тестирование|QA|QA', embedded: 'Embedded',
}
const FACT: Record<string, string> = {
  firstName: 'имя|first name|이름', lastName: 'фамилия|last name|성', email: 'почта|e-mail|이메일', phone: 'телефон|phone|전화번호', city: 'город|city|도시', country: 'страна|country|국가', authorizedIn: 'где можно работать без визы|where you may work without a visa|비자 없이 일할 수 있는 국가',
}
const CV_LIMIT = 3_000_000
const PAGE = 30

const isToday = (moment: string) => new Date(moment).toDateString() === new Date().toDateString()
/** The version of the browser extension, when it is installed. It leaves its mark on the page before the page is drawn. */
const helperVersion = () => document.documentElement.dataset.helper
const helperReady = () => { const version = helperVersion(); return version !== undefined && !isOlder(version, OLDEST_EXTENSION) }

/** Shows each part of a page only when the vacancies and the CV have arrived. */
export function Jobs({ tab = '' }: { tab?: string | undefined }) {
  const { t } = useT()
  const [state, setState] = useState<JobsState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => api<JobsState>('GET', '/jobs').then(next => { setState(next); setError(null) }, problem => setError(errorCode(problem))), [])
  useEffect(() => {
    void load()
    // You come back from the tab of a company: what was sent there has to be here already.
    const back = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [load])
  const collecting = state?.refreshing ?? false
  useEffect(() => {
    if (!collecting) return
    const timer = setInterval(() => void load(), 5000)
    return () => clearInterval(timer)
  }, [collecting, load])

  /** Every change answers with the whole new state, so the numbers always agree with each other. */
  const run = async (work: () => Promise<JobsState | void>) => {
    try { const next = await work(); if (next) setState(next); else await load(); setError(null); return true } catch (problem) { setError(errorCode(problem)); return false }
  }
  const [reading, setReading] = useState(false)
  const upload = async (file: File) => {
    if (!await send(file)) return false
    // The vacancies are already on the screen; the job and the university are read from the CV meanwhile.
    readFacts()
    return true
  }
  const readFacts = () => { setReading(true); void api<JobsState>('POST', '/jobs/cv/facts').then(setState, () => {}).finally(() => setReading(false)) }
  const send = (file: File) => run(async () => {
    if (file.size > CV_LIMIT) throw new ApiError('cv_large')
    return api<JobsState>('PUT', '/jobs/cv', { name: file.name, data: await toBase64(file) })
  })

  if (!state) return <><div className="band"><h1>{t('Работа|Jobs|채용')}</h1>{!error && <div className="waiting" aria-hidden="true"><span /><span /></div>}</div><Notice code={error} /></>
  const { applicant, matches, applications } = state
  if (!applicant) return <Start onFile={upload} error={error} applications={applications} run={run} />
  const sent = applications.filter(entry => entry.status !== 'skipped' && isToday(entry.appliedAt)).length
  const active = TABS.find(([id]) => id === tab)?.[0] ?? ''
  return (
    <>
      <div className="band">
        <div className="title-row">
          <h1>{matches.length ? t(`${count(matches.length, 'вакансия подходит', 'вакансии подходят', 'вакансий подходят')} твоему резюме|${matches.length} ${matches.length === 1 ? 'vacancy fits' : 'vacancies fit'} your CV|내 이력서에 맞는 공고 ${matches.length}개`) : state.refreshing ? t('Собираю вакансии|Collecting vacancies|공고를 모으는 중') : t('Подходящих вакансий пока нет|No suitable vacancies yet|아직 맞는 공고가 없습니다')}</h1>
          <Goal sent={sent} goal={applicant.wishes.perDay} />
        </div>
        <Apply applicant={applicant} matches={matches.length} sent={sent} run={run} reload={load} paused={state.problems.some(stopsSending)} />
      </div>
      <Notice code={error} />
      {tab !== 'applications' && <Checkup applicant={applicant} problems={state.problems} onSave={parts => run(() => save(parts))} choose={(values, onChange) => <Several label={t('Страны|Countries|국가')} add={t('Добавить страну|Add a country|국가 추가')} values={values} all={CODES} nameOf={code => COUNTRY_NAMES[code]!} onChange={onChange} />} />}
      <Strip className="tabs job-tabs" label={t('Разделы|Sections|섹션')}>{TABS.map(([id, label]) => <a key={id} href={`#/jobs${id && `/${id}`}`} aria-current={id === active ? 'page' : undefined}>{t(label)}{id === 'applications' && <span className="muted"> {applications.filter(entry => entry.status !== 'skipped').length}</span>}</a>)}</Strip>
      {active === '' && <Vacancies state={state} applicant={applicant} run={run} />}
      {active === 'applications' && <Applications list={applications} run={run} />}
      {active === 'profile' && <><CvFile applicant={applicant} run={run} onFile={upload} />
        {/* Starts anew only when these details were saved: a change of the filter or of the switch above must not throw away what is being typed. */}
        <Details key={JSON.stringify([applicant.contacts, applicant.profile, applicant.facts])} applicant={applicant} reading={reading} run={run} onNamed={readFacts} />
        <Learned answers={state.learned} run={run} /></>}
    </>
  )
}
type Run = (work: () => Promise<JobsState | void>) => Promise<boolean>
/** Russian has three forms: 1 вакансия, 2 вакансии, 5 вакансий. */
function count(number: number, one: string, few: string, many: string) {
  const last = number % 10, teen = number % 100 > 10 && number % 100 < 15
  return `${number} ${!teen && last === 1 ? one : !teen && last > 1 && last < 5 ? few : many}`
}
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
  reader.onerror = () => reject(new Error('unreadable'))
  reader.readAsDataURL(file)
})
/** Only the changed parts are sent; the server keeps the others. */
const save = (parts: Partial<Pick<Applicant, 'contacts' | 'profile' | 'facts'>> & { wishes?: Partial<Wishes> }) => api<JobsState>('PUT', '/jobs/applicant', parts)

// ---- Before there is a CV ----

function Drop({ onFile, children }: { onFile: (file: File) => Promise<boolean>; children: ReactNode }) {
  const { t } = useT()
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const take = async (file: File | undefined) => { if (!file || busy) return; setBusy(true); await onFile(file); setBusy(false) }
  const drop = (event: DragEvent) => { event.preventDefault(); setOver(false); void take(event.dataTransfer.files[0]) }
  return (
    <label className={over ? 'drop over' : 'drop'} aria-busy={busy} onDragOver={event => { event.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <input type="file" className="sr-only" accept=".pdf,.docx,.txt" disabled={busy} onChange={event => { void take(event.target.files?.[0]); event.target.value = '' }} />
      <span className="drop-sheet" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="drop-text">{busy ? <strong role="status">{t('Читаю резюме и подбираю вакансии…|Reading your CV and matching vacancies…|이력서를 읽고 공고를 찾는 중…')}</strong> : children}</span>
    </label>
  )
}
function Start({ onFile, error, applications, run }: { onFile: (file: File) => Promise<boolean>; error: string | null; applications: Application[]; run: Run }) {
  const { t } = useT()
  return (
    <>
      <div className="band">
        <h1>{t('Загрузи резюме, вакансии найдутся сами|Upload your CV, the vacancies find you|이력서를 올리면 맞는 공고를 찾아 드립니다')}</h1>
        <Drop onFile={onFile}><strong>{t('Выбери файл или перетащи его сюда|Choose a file or drop it here|파일을 선택하거나 여기에 놓으세요')}</strong><span>{t('PDF, DOCX или TXT, до 3 МБ|PDF, DOCX or TXT, up to 3 MB|PDF, DOCX, TXT, 최대 3MB')}</span></Drop>
        <Notice code={error} />
      </div>
      <ol className="job-way">
        <li><strong>{t('Подбор|Matching|매칭')}</strong><p>{t('Резюме сравнивается с открытыми вакансиями сотен компаний. Видно только то, что подходит на 70% и больше.|Your CV is compared with open vacancies of hundreds of companies. You see only those with a fit of 70% or more.|수백 개 회사의 공고와 이력서를 비교해 적합도 70% 이상만 보여 줍니다.')}</p></li>
        <li><strong>{t('Заполнение|Filling in|작성')}</strong><p>{t('Расширение для Chrome открывает анкеты компаний одну за другой и заполняет их. ИИ пишет ответы на открытые вопросы.|A Chrome extension opens the companies’ forms one after another and fills them in. The AI answers the open questions.|Chrome 확장 프로그램이 회사 지원서를 차례로 열어 작성하고, 서술형 질문은 AI가 답합니다.')}</p></li>
        <li><strong>{t('Отправка|Sending|제출')}</strong><p>{t('Ты проверяешь анкету и нажимаешь Submit или включаешь отправку без тебя. Заявка сама попадает в список: компания, дата, что было отправлено.|You check the form and press Submit, or turn on sending without you. The application appears in your list by itself: company, date and what was sent.|확인 후 Submit을 누르거나 자동 제출을 켜세요. 회사, 날짜, 보낸 내용이 목록에 자동으로 기록됩니다.')}</p></li>
      </ol>
      <p className="muted">{t('Резюме хранится в твоём аккаунте, удалить его можно в любой момент. ИИ получает его текст без имени, телефона, почты и адреса.|The CV is kept in your account and you can delete it at any time. The AI gets its text without your name, phone, e-mail and address.|이력서는 내 계정에만 저장되며 언제든 삭제할 수 있습니다. AI에는 이름, 전화번호, 이메일, 주소를 뺀 내용만 전달됩니다.')}</p>
      {applications.length > 0 && <Applications list={applications} run={run} named />}
    </>
  )
}

// ---- The goal of the day and the start ----

function Goal({ sent, goal }: { sent: number; goal: number }) {
  const { t } = useT()
  return (
    <div className="day-goal"><p><b>{sent}</b> {t(`из ${goal} заявок сегодня|of ${goal} sent today|/ ${goal}건 오늘 지원`)}</p>
      <div className="day-goal-bar" role="progressbar" aria-label={t('Заявки за сегодня|Applications today|오늘 지원')} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(sent, goal)}><i style={{ width: `${Math.min(100, 100 * sent / goal)}%` }} /></div>
    </div>
  )
}
/** Asks the extension to open forms: of one vacancy, or of all of them one after another. */
function useStart(vacancy: number | null, auto = false) {
  const { lang } = useT()
  const [problem, setProblem] = useState<string | null>(null)
  useEffect(() => {
    const listen = (event: MessageEvent) => { if (event.source === window && event.data?.type === 'jobs:started' && (event.data.vacancy ?? null) === vacancy) setProblem(event.data.error) }
    addEventListener('message', listen)
    return () => removeEventListener('message', listen)
  }, [vacancy])
  return { problem, start: () => { setProblem(null); postMessage({ type: 'jobs:start', lang, vacancy, auto }, location.origin) } }
}
interface Progress { running: boolean; auto: boolean; sent: number; goal: number; working: number; waiting: number }
/** How far the extension is with its forms. It reports every change by itself. */
function useProgress(onSent: () => void) {
  const [progress, setProgress] = useState<Progress | null>(null)
  const sent = useRef<number | null>(null)
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source !== window || event.data?.type !== 'jobs:progress') return
      const next = event.data.progress as Progress
      setProgress(next)
      if (sent.current !== null && next.sent !== sent.current) onSent()
      sent.current = next.sent
    }
    addEventListener('message', listen)
    const ask = () => postMessage({ type: 'jobs:status' }, location.origin)
    ask()
    // The question also lets the extension notice a form that is stuck.
    const timer = setInterval(ask, 20_000)
    return () => { clearInterval(timer); removeEventListener('message', listen) }
  }, [onSent])
  return progress
}
/** `paused`: the details contradict each other, so nothing goes out without a look. */
function Apply({ applicant, matches, sent, run, reload, paused }: { applicant: Applicant; matches: number; sent: number; run: Run; reload: () => void; paused: boolean }) {
  const { t } = useT()
  const progress = useProgress(reload)
  const { autoSend } = applicant.wishes
  const [on, setOn] = useState(autoSend)
  useEffect(() => setOn(autoSend), [autoSend])
  const helper = helperReady(), old = helper && isOlder(helperVersion()!, CHECKS_FROM)
  const alone = on && !paused && !old
  const { problem, start } = useStart(null, alone)
  const missing = missingFacts(applicant)
  const left = Number(missing.length > 0) + Number(!helper)
  const ask = (type: 'jobs:stop' | 'jobs:show') => postMessage({ type }, location.origin)
  const busy = progress !== null && progress.working + progress.waiting > 0
  // The block has the same place and the same name from the first visit on, so nobody has to look for it.
  return (
    <section className="empty ready" aria-labelledby="auto-title">
      <div><h2 id="auto-title">{t('Автоматическая подача|Automatic applying|자동 지원')}</h2>
        <p>{left ? t(`${left === 1 ? 'Остался 1 шаг' : `Осталось ${left} шага`}, потом здесь появится кнопка запуска.|${left === 1 ? 'One step' : `${left} steps`} to go, then the start button appears here.|${left}단계만 마치면 여기에 시작 버튼이 나타납니다.`) : on && !alone ? <b>{paused ? t('Отправка без тебя на паузе: сначала проверь анкету ниже. Формы откроются заполненными, Submit нажимаешь ты.|Sending without you is paused: check your details below first. The forms open filled in, you press Submit.|자동 제출이 일시 중지되었습니다. 먼저 아래 정보를 확인하세요. 지원서는 작성된 채 열리고 Submit은 직접 누릅니다.') : t('Отправка без тебя работает с новой версией расширения: она сверяет каждую форму с резюме перед отправкой. Обнови его ниже.|Sending without you needs the new version of the extension: it compares every form with your CV before sending. Update it below.|자동 제출에는 새 버전의 확장 프로그램이 필요합니다. 제출 전에 모든 지원서를 이력서와 비교합니다. 아래에서 업데이트하세요.')}</b> : on ? t('Расширение откроет анкеты, заполнит их и отправит.|The extension opens the forms, fills them in and sends them.|확장 프로그램이 지원서를 열어 작성하고 제출합니다.') : t('Расширение откроет и заполнит анкеты. Отправлять их будешь ты или оно само, выбери ниже.|The extension opens the forms and fills them in. Who sends them, you or the extension, you choose below.|확장 프로그램이 지원서를 열어 작성합니다. 직접 제출할지 자동으로 제출할지 아래에서 고르세요.')}</p></div>
      {left > 0 && <ol className="ready-steps" aria-label={t('Что нужно для отправки|What sending needs|지원에 필요한 단계')}>
        <Step done>{t('Резюме загружено|CV uploaded|이력서 업로드')}</Step>
        <Step done={!missing.length} now={missing.length > 0}>{t('Ответы для анкет|Answers for the forms|지원서 정보')}</Step>
        <Step done={helper} now={!missing.length}>{t('Расширение для Chrome|Chrome extension|Chrome 확장 프로그램')}</Step>
        <Step>{t('Запуск|Start|시작')}</Step>
      </ol>}
      {missing.join() === 'authorizedIn' ? <RightToWork applicant={applicant} run={run} />
        : missing.length ? <div className="ready-next"><p>{t('Для анкет не хватает|The forms also need|지원서에 더 필요한 정보')}: {missing.map(field => t(FACT[field]!)).join(', ')}.</p><a className="button primary" href="#/jobs/profile">{t('Дополнить анкету|Complete my details|정보 입력하기')}</a></div>
        : !helper ? <Install outdated={helperVersion() !== undefined} />
        : isOlder(helperVersion()!, EXTENSION) && <details className="update"><summary>{t('Обнови расширение: новая версия сверяет каждую форму с резюме перед отправкой|Update the extension: the new version compares every form with your CV before it is sent|확장 프로그램 업데이트: 새 버전은 제출 전에 모든 지원서를 이력서와 비교합니다')}</summary><Install outdated /></details>}
      <label className="check auto-send"><input type="checkbox" checked={on} onChange={event => {
        const next = event.target.checked
        setOn(next)
        // Turning it off counts at once, also for a form that is about to be sent.
        if (!next) ask('jobs:stop')
        void run(() => save({ wishes: { autoSend: next } })).then(done => { if (!done) setOn(autoSend) })
      }} />
        <span><b>{t('Отправлять без меня|Send without me|나 대신 제출하기')}</b> {t('Расширение само нажмёт Submit, когда анкета заполнена полностью и сошлась с резюме. Письма ИИ ты увидишь уже потом, в «Мои заявки». Капчу, согласие с условиями и вопросы, на которые нет ответа в «Моя анкета», оно оставит тебе.|The extension presses Submit itself when a form is complete. The texts of the AI go out without your check; you see them later in “My applications”. It leaves you captchas, terms to agree to and questions that “My details” does not answer.|지원서가 모두 작성되면 확장 프로그램이 Submit을 누릅니다. AI가 쓴 글은 확인 없이 제출되며 “내 지원”에서 볼 수 있습니다. 캡차, 약관 동의, “내 정보”에 답이 없는 질문은 직접 처리합니다.')}</span></label>
      {!left && <div className="links">
        <button className="primary large" disabled={!matches} onClick={start}><Icon name="send" />{sent >= applicant.wishes.perDay ? t('Ещё 10 заявок|10 more applications|10건 더 지원') : alone ? t('Запустить автоподачу|Start automatic applying|자동 지원 시작') : t('Начать отправку|Start applying|지원 시작')}</button>
        <span className="muted">{alone ? t('Анкеты откроются в соседних вкладках и уйдут сами. Не закрывай Chrome.|The forms open in other tabs and are sent by themselves. Keep Chrome open.|지원서가 다른 탭에서 열리고 자동으로 제출됩니다. Chrome을 닫지 마세요.') : t('Анкеты откроются уже заполненными. Submit нажимаешь ты.|The forms open already filled in. You press Submit.|작성된 지원서가 열리면 Submit을 직접 누르세요.')}</span>
        <Notice code={problem} />
      </div>}
      <div role="status">{busy && <div className="sending"><p>{progress.working > 0 && <span>{t(`В работе анкет: ${progress.working}.|Forms in progress: ${progress.working}.|작성 중: ${progress.working}건.`)} </span>}{progress.waiting > 0 && <b>{t(`Ждут твоего ответа: ${progress.waiting}.|Waiting for your answer: ${progress.waiting}.|내 답변 대기: ${progress.waiting}건.`)}</b>}</p>
      <button className="secondary" onClick={() => ask('jobs:show')}>{progress.waiting > 0 ? t('Ответить|Answer|답변하기') : t('Показать|Show|보기')}</button>
      {progress.running && progress.auto && <button className="link" onClick={() => ask('jobs:stop')}>{t('Остановить|Stop|중지')}</button>}</div>}</div>
    </section>
  )
}
function Step({ done = false, now = false, children }: { done?: boolean; now?: boolean; children: ReactNode }) {
  const { t } = useT()
  return <li className={done ? 'done' : now ? 'now' : ''} aria-current={now ? 'step' : undefined}>{done && <Icon name="check" />}<span>{children}{done && <span className="sr-only"> {t('готово|done|완료')}</span>}</span></li>
}
const WORKS_ON_A_PHONE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
/** The one question every form asks and no CV answers, so it is asked right here. */
function RightToWork({ applicant, run }: { applicant: Applicant; run: Run }) {
  const { t } = useT()
  const [countries, setCountries] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const store = async (authorizedIn: string[]) => { setBusy(true); await run(() => save({ facts: { ...applicant.facts, authorizedIn } })); setBusy(false) }
  return (
    <div className="ready-ask">
      <p><b>{t('В каких странах ты можешь работать без визы от компании?|Where can you work without a visa from the company?|회사의 비자 지원 없이 일할 수 있는 나라는 어디인가요?')}</b> {t('Обычно это страна гражданства или постоянного проживания. Об этом спрашивает почти каждая анкета.|Usually the country of your citizenship or permanent residence. Almost every form asks this.|보통 국적이나 영주권이 있는 나라입니다. 거의 모든 지원서에서 묻습니다.')}</p>
      <Several label={t('Страны|Countries|국가')} add={t('Выбрать страну|Choose a country|국가 선택')} values={countries} all={CODES} nameOf={code => COUNTRY_NAMES[code]!} onChange={setCountries} />
      <div className="links"><button className="primary" disabled={busy || !countries.length} onClick={() => store(countries)}>{t('Сохранить|Save|저장')}</button>
        <button className="link" disabled={busy} onClick={() => store([])}>{t('Моей страны нет в списке или виза нужна везде|My country is not listed or I need a visa everywhere|목록에 없거나 모든 나라에서 비자가 필요함')}</button></div>
    </div>
  )
}
function Install({ outdated }: { outdated: boolean }) {
  const { t } = useT()
  if (WORKS_ON_A_PHONE) return <p>{t('Анкеты заполняет расширение для Chrome, оно работает на компьютере. Открой там applydesk.uz, а здесь пока отбери вакансии.|The forms are filled in by a Chrome extension that works on a computer. Open applydesk.uz there; here you can already sort the vacancies.|지원서 작성은 컴퓨터용 Chrome 확장 프로그램이 합니다. 컴퓨터에서 applydesk.uz를 여세요. 여기서는 공고를 골라 둘 수 있습니다.')}</p>
  return (
    <div className="install">
      <div><p>{outdated ? <><b>{t('Вышла новая версия расширения.|There is a new version of the extension.|확장 프로그램의 새 버전이 있습니다.')}</b> {t('Скачай её, распакуй поверх старой папки и нажми круглую стрелку на карточке расширения в chrome://extensions.|Download it, unpack it over the old folder and press the round arrow on its card in chrome://extensions.|다운로드해 기존 폴더에 덮어쓰고 chrome://extensions의 확장 프로그램 카드에서 새로고침 화살표를 누르세요.')}</> : <><b>{t('Осталось поставить расширение.|One thing left: the extension.|확장 프로그램만 설치하면 됩니다.')}</b> {t('Это 2 минуты. Оно заполняет анкеты на сайтах компаний. Нужен Chrome на компьютере.|It takes 2 minutes. It fills in the forms on the companies’ sites. You need Chrome on a computer.|2분이면 됩니다. 회사 사이트의 지원서를 대신 작성합니다. 컴퓨터용 Chrome이 필요합니다.')}</>}</p></div>
      <ol>
        <li><a className="button primary" href="extension.zip" download>{t('Скачать расширение|Download the extension|확장 프로그램 받기')}</a> {t('и распаковать архив.|and unpack the archive.|후 압축을 푸세요.')}</li>
        <li>{t('Открыть в Chrome адрес|Open this address in Chrome:|Chrome에서 다음 주소를 여세요:')} <code>chrome://extensions</code></li>
        <li>{t('Включить справа вверху «Режим разработчика».|Turn on “Developer mode” in the top right corner.|오른쪽 위 “개발자 모드”를 켜세요.')}</li>
        <li>{t('Нажать «Загрузить распакованное расширение», открыть распакованную папку и выбрать в ней папку|Press “Load unpacked”, open the unpacked folder and choose the folder inside it:|“압축해제된 확장 프로그램 로드”를 누르고 압축을 푼 폴더 안에서 다음 폴더를 선택하세요:')} <code>job-applications</code>
          <p className="muted">{t('Chrome пишет «Manifest file is missing»? Значит, выбрана внешняя папка, зайди на один уровень глубже.|Does Chrome say “Manifest file is missing”? Then the outer folder was chosen: go one level deeper.|“Manifest file is missing” 오류가 나오면 바깥 폴더를 선택한 것입니다. 한 단계 안쪽 폴더를 선택하세요.')}</p></li>
        <li>{t('Эта страница обновится сама. Если нет:|This page reloads by itself. If it does not:|이 페이지는 저절로 새로고침됩니다. 그렇지 않으면')} <button className="link" onClick={() => location.reload()}>{t('обновить|reload it|새로고침')}</button></li>
      </ol>
    </div>
  )
}

// ---- Vacancies ----

function Vacancies({ state, applicant, run }: { state: JobsState; applicant: Applicant; run: Run }) {
  const { t, lang } = useT()
  const [text, setText] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [marked, setMarked] = useState<Application | null>(null)
  const { matches, counts, updatedAt } = state
  const { wishes } = applicant
  const found = matches.filter(match => `${match.company} ${match.title} ${match.location} ${match.fit.have.join(' ')}`.toLowerCase().includes(text.trim().toLowerCase()))
  const days = Math.floor(matches.length / wishes.perDay)
  const fillable = helperReady() && !missingFacts(applicant).length
  return (
    <>
      <Filter applicant={applicant} run={run} />
      <Criteria applicant={applicant} />
      <p className="job-counts">{t(
        `Сравнили ${counts.all}. Ниже ${wishes.minFit}%: ${counts.below}. Не подходят из-за визы, гражданства или языка: ${counts.blocked}.${wishes.hideFaang ? ` Скрыто у FAANG: ${counts.faang}.` : ''} Остальные в других регионах или по другой профессии.|Compared ${counts.all}. Below ${wishes.minFit}%: ${counts.below}. Closed by visa, citizenship or language: ${counts.blocked}.${wishes.hideFaang ? ` Hidden at FAANG: ${counts.faang}.` : ''} The rest are in other regions or professions.|비교한 공고 ${counts.all}개. ${wishes.minFit}% 미만 ${counts.below}개, 비자·국적·언어 조건 ${counts.blocked}개${wishes.hideFaang ? `, 숨긴 FAANG ${counts.faang}개` : ''}. 나머지는 다른 지역이나 직무입니다.`)}
        {updatedAt && <> {t('Обновлено|Updated|업데이트')} {new Date(updatedAt).toLocaleString(lang, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.</>}</p>
      {matches.length > 0 && days < 10 && <p className="notice">{t(`При ${wishes.perDay} заявках в день этого хватит примерно на ${days < 1 ? 'один день' : `${count(days, 'день', 'дня', 'дней')}`}. Чтобы вакансий стало больше, добавь регионы или снизь порог в фильтре.|At ${wishes.perDay} a day this lasts about ${days < 1 ? 'one day' : `${days} ${days === 1 ? 'day' : 'days'}`}. To get more, add regions or lower the threshold in the filter.|하루 ${wishes.perDay}건이면 약 ${Math.max(1, days)}일분입니다. 더 보려면 필터에서 지역을 추가하거나 기준을 낮추세요.`)}</p>}
      {matches.length > PAGE && <label className="search"><Icon name="search" /><input type="search" value={text} aria-label={t('Поиск по вакансиям|Search vacancies|공고 검색')} placeholder={t('Компания, должность, город, технология|Company, position, city, technology|회사, 직무, 도시, 기술')} onChange={event => { setText(event.target.value); setShown(PAGE) }} /></label>}
      {!found.length && !state.refreshing && <p className="empty">{matches.length ? t('По этому запросу ничего нет.|Nothing matches this search.|검색 결과가 없습니다.') : t('Добавь регионы или снизь порог в фильтре. Проверь и технологии в анкете: по ним считается совпадение.|Add regions or lower the threshold in the filter. Check the technologies in your details too: the fit depends on them.|필터에서 지역을 추가하거나 기준을 낮추세요. 내 정보의 기술 목록도 확인하세요.')}</p>}
      <ul className="rows jobs">{found.slice(0, shown).map(match => <Vacancy key={match.id} match={match} own={applicant.profile.years} fillable={fillable} run={run} onMarked={setMarked} />)}</ul>
      {found.length > shown && <button className="secondary" onClick={() => setShown(shown + PAGE)}>{t('Показать ещё|Show more|더 보기')}</button>}
      <div role="status" className="undo-place">{marked && <div className="undo"><p>{t(APPLICATION_STATUS[marked.status])}: <b>{marked.company}</b>, {marked.title}</p>
        <button className="secondary" onClick={() => { void run(async () => { await api('POST', `/jobs/applications/${marked.id}/delete`) }).then(done => { if (done) setMarked(null) }) }}>{t('Вернуть|Undo|되돌리기')}</button>
        <button className="icon-only" aria-label={t('Закрыть|Close|닫기')} onClick={() => setMarked(null)}><Icon name="close" /></button></div>}</div>
    </>
  )
}
/** Open for longer than this: often nobody reads the applications any more. */
const OLD_MS = 180 * 86_400_000
function Vacancy({ match, own, fillable, run, onMarked }: { match: Match; own: number; fillable: boolean; run: Run; onMarked: (application: Application) => void }) {
  const { t, lang } = useT()
  const [busy, setBusy] = useState(false)
  const act = async (what: 'sent' | 'skip') => { setBusy(true); await run(async () => { onMarked(await api<Application>('POST', `/jobs/vacancies/${match.id}/${what}`, what === 'sent' ? { answers: [] } : {})) }); setBusy(false) }
  const { problem, start } = useStart(match.id)
  const { fit, years } = match
  return (
    <li className="with-logo">
      <Logo name={match.company} />
      <div className="row-main">
        <a href={match.url} target="_blank" rel="noopener noreferrer">{match.title}</a>
        <span className="job-place"><b>{match.company}</b> {match.location}</span>
        {match.postedAt && <span className="muted">{formatDate(match.postedAt, lang)}{Date.now() - Date.parse(match.postedAt) > OLD_MS && t(', открыта давно|, open for a long time|, 오래된 공고')}</span>}
        {match.visaHelp && <span className="tag">{t('Помогают с визой или переездом|Help with visa or relocation|비자·이주 지원')}</span>}
      </div>
      <div className="job-fit"><b className="job-score">{fit.score}%</b>
        <p>{fit.have.length > 0 && <span className="have">{fit.have.slice(0, 8).join(', ')}</span>}{fit.lack.length > 0 && <span>{t('Нет в резюме|Not in your CV|이력서에 없음')}: {fit.lack.slice(0, 5).join(', ')}</span>}
          <span>{years === null ? t('Опыт в вакансии не указан|Years of experience are not stated|요구 경력이 적혀 있지 않음') : years === -1 ? t('Для студентов и выпускников|For students and graduates|학생·졸업 예정자 대상') : years === 0 ? t('Опыт не обязателен|No experience needed|경력 무관') : t(`Нужен опыт от ${years} ${years === 1 ? 'года' : 'лет'}|${years}+ ${years === 1 ? 'year' : 'years'} of experience needed|요구 경력: ${years}년 이상`)}</span></p>
        <Why match={match} own={own} />
      </div>
      <div className="row-practice job-buttons">
        {fillable ? <button className="secondary" onClick={start}><Icon name="send" />{t('Заполнить анкету|Fill in the form|지원서 작성')}</button>
          : <a className="button secondary" href={match.url} target="_blank" rel="noopener noreferrer">{t('Открыть вакансию|Open the vacancy|공고 열기')}</a>}
        <button className="link" disabled={busy} onClick={() => act('sent')}>{t('Уже отправил|I have applied|이미 지원함')}</button>
        <button className="link" disabled={busy} onClick={() => act('skip')}>{t('Не подходит|Not for me|관심 없음')}</button>
        <Notice code={problem} />
      </div>
    </li>
  )
}
/** Where the percentage of one vacancy comes from. */
function Why({ match: { fit, years }, own }: { match: Match; own: number }) {
  const { t } = useT()
  const asked = fit.have.length + fit.lack.length
  const rows = [
    [t('Должность|Position|직무'), fit.parts.role, POINTS.role, fit.parts.role === POINTS.role ? t('совпадает с твоей|the same as yours|내 직무와 같음') : t('близкая к твоей|close to yours|내 직무와 비슷함')],
    [t('Опыт|Experience|경력'), fit.parts.years, POINTS.years, years === null ? t(`не указан, у тебя ${own}|not stated, you have ${own}|명시되지 않음, 나는 ${own}년`) : years < 0 ? t('для студентов и выпускников|for students and graduates|학생·졸업 예정자 대상') : t(`нужно лет: ${years}, у тебя ${own}|${years} years needed, you have ${own}|${years}년 필요, 나는 ${own}년`)],
    [t('Технологии|Technologies|기술'), fit.parts.skills, POINTS.skills, asked ? t(`есть ${fit.have.length} из ${asked}|you know ${fit.have.length} of ${asked}|${asked}개 중 ${fit.have.length}개 보유`) : t('в тексте не названы|not named in the text|본문에 없음')],
  ] as const
  return (
    <details className="fit-why"><summary>{t(`Почему ${fit.score}%|Why ${fit.score}%|${fit.score}%인 이유`)}</summary>
      <dl>{rows.map(([name, points, most, reason]) => <div key={name}><dt>{name}</dt><dd><b>{points}</b> {t(`из ${most}|of ${most}|/ ${most}`)}, {reason}</dd></div>)}</dl>
      {fit.limit && fit.score === LIMITS[fit.limit] && <p>{t(`Не выше ${LIMITS[fit.limit]}%|At most ${LIMITS[fit.limit]}%|최대 ${LIMITS[fit.limit]}%`)}: {t(LIMIT[fit.limit])}.</p>}
    </details>
  )
}
const LIMIT: Record<FitLimit, string> = {
  graduates: 'программа для студентов и выпускников, а у тебя уже есть опыт|a programme for students and graduates, and you already have experience|학생·졸업 예정자 프로그램인데 이미 경력이 있음', title: 'технологии из названия вакансии нет в твоём резюме|the technology in the title is not in your CV|제목에 있는 기술이 이력서에 없음',
  level: 'не хватает больше двух лет опыта|more than two years of experience are missing|경력이 2년 넘게 부족함', main: 'главный язык вакансии не из твоего резюме|the main language of the vacancy is not in your CV|공고의 주 언어가 이력서에 없음', language: 'нет ни одного из нужных языков программирования|none of the required programming languages is in your CV|필요한 프로그래밍 언어가 이력서에 하나도 없음',
}
/** The rules of the matching in plain words, with the numbers that the calculation really uses. */
function Criteria({ applicant: { profile, wishes } }: { applicant: Applicant }) {
  const { t } = useT()
  const [, half, one, two, three] = YEARS_POINTS.map(([, points]) => points)
  const roles = (wishes.roles.length ? wishes.roles : profile.roles).map(role => t(ROLE[role])).join(', ')
  return (
    <details className="panel criteria">
      <summary>{t('Как считается совпадение|How the fit is calculated|적합도 계산 방법')} <span className="muted">{t(`должность ${POINTS.role}, опыт ${POINTS.years}, технологии ${POINTS.skills}, всего 100|position ${POINTS.role}, experience ${POINTS.years}, technologies ${POINTS.skills}, 100 in total|직무 ${POINTS.role}, 경력 ${POINTS.years}, 기술 ${POINTS.skills}, 합계 100`)}</span></summary>
      <dl className="points">
        <div><dt><b>{POINTS.role}</b> {t('Должность|Position|직무')}</dt><dd>{t(`Полный балл, если вакансия твоего направления (${roles}). Меньше, если близкая: например, просто Software Engineer. Чужие профессии не показываются.|Full points when the vacancy is your kind of work (${roles}). Fewer when it is close, for example just Software Engineer. Other professions are not shown.|내 직무(${roles})와 같으면 만점, Software Engineer처럼 비슷하면 감점됩니다. 다른 직무는 표시하지 않습니다.`)}</dd></div>
        <div><dt><b>{POINTS.years}</b> {t('Опыт|Experience|경력')}</dt><dd>{t(`Сколько лет просит вакансия и сколько у тебя (${profile.years}). Хватает: ${POINTS.years}. Не хватает полгода: ${half}, года: ${one}, двух лет: ${two}, трёх: ${three}. Если в тексте срок не указан: ${YEARS_UNKNOWN}.|The years the vacancy asks for against yours (${profile.years}). Enough: ${POINTS.years}. Half a year short: ${half}, one year: ${one}, two: ${two}, three: ${three}. Not stated in the text: ${YEARS_UNKNOWN}.|공고의 요구 경력과 내 경력(${profile.years}년)을 비교합니다. 충분하면 ${POINTS.years}, 반년 부족 ${half}, 1년 ${one}, 2년 ${two}, 3년 ${three}, 명시되지 않으면 ${YEARS_UNKNOWN}점입니다.`)}</dd></div>
        <div><dt><b>{POINTS.skills}</b> {t('Технологии|Technologies|기술')}</dt><dd>{t(`Какую часть технологий из текста вакансии ты знаешь. Полный балл уже с ${Math.round(SKILLS_ENOUGH * 100)}%: всё из длинного списка не знает никто. Git, Agile и алгоритмы не считаются недостающими.|Which part of the technologies in the text you know. ${Math.round(SKILLS_ENOUGH * 100)}% is enough for full points: nobody knows everything on a long list. Git, Agile and algorithms never count as missing.|공고에 나온 기술 중 내가 아는 비율입니다. 긴 목록을 다 아는 사람은 없으므로 ${Math.round(SKILLS_ENOUGH * 100)}%면 만점입니다. Git, Agile, 알고리즘은 부족한 기술로 세지 않습니다.`)}</dd></div>
      </dl>
      <h2>{t('Что ограничивает процент|What limits the percentage|적합도 상한')}</h2>
      <ul>{(Object.keys(LIMITS) as FitLimit[]).map(limit => <li key={limit}>{t(`Не выше ${LIMITS[limit]}%|At most ${LIMITS[limit]}%|최대 ${LIMITS[limit]}%`)}: {t(LIMIT[limit])}.</li>)}</ul>
      <h2>{t('Что не показывается совсем|What is not shown at all|표시하지 않는 공고')}</h2>
      <p>{t('Вакансии, где компания не даёт визу, а она тебе нужна. Вакансии только для граждан США. Вакансии с обязательным языком, которого нет в резюме. FAANG и скрытые тобой компании и страны.|Vacancies whose company gives no visa when you need one. Vacancies for US citizens only. Vacancies that require a language your CV does not name. FAANG and the companies and countries you have hidden.|비자가 필요한데 지원하지 않는 공고, 미국 시민 전용 공고, 이력서에 없는 언어가 필수인 공고, FAANG과 직접 숨긴 회사·국가의 공고입니다.')}</p>
      <h2>{t('Порядок в списке|The order of the list|정렬 순서')}</h2>
      <p>{t('Сначала высокий процент, свежие вакансии, страны, где тебе не нужна виза, и компании, которые обещают помочь с визой. Вторая вакансия той же компании стоит ниже.|High percentages, fresh vacancies, countries where you need no visa and companies that promise help with it come first. The second vacancy of the same company stands lower.|적합도가 높고 최근이며, 비자가 필요 없는 나라이거나 비자를 지원하는 회사의 공고가 먼저 나옵니다. 같은 회사의 두 번째 공고는 뒤로 갑니다.')}</p>
      <p className="muted">{t('Это оценка сайта, а не гарантия: у каждой компании свои правила отбора. Технологии и опыт можно исправить в «Моя анкета».|This is an estimate of the site and not a guarantee: every company screens by its own rules. You can correct technologies and experience in “My details”.|사이트의 추정치이며 보장은 아닙니다. 회사마다 기준이 다릅니다. 기술과 경력은 “내 정보”에서 수정할 수 있습니다.')}</p>
    </details>
  )
}
function Checks<Value extends string>({ legend, names, chosen, onChange }: { legend: string; names: Record<Value, string>; chosen: Value[]; onChange: (next: Value[]) => void }) {
  const { t } = useT()
  return <fieldset className="checks"><legend>{legend}</legend>{(Object.keys(names) as Value[]).map(value => <label key={value} className="check"><input type="checkbox" checked={chosen.includes(value)} onChange={event => onChange(event.target.checked ? [...chosen, value] : chosen.filter(entry => entry !== value))} />{t(names[value])}</label>)}</fieldset>
}
function Filter({ applicant, run }: { applicant: Applicant; run: Run }) {
  const { t } = useT()
  // A choice is visible at once. Quick choices are saved one after another, and each saves only itself.
  const [wishes, setWishes] = useState(applicant.wishes)
  const latest = useRef(wishes), stored = useRef(wishes), line = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(0)
  useEffect(() => {
    stored.current = applicant.wishes
    if (!waiting.current) setWishes(latest.current = applicant.wishes)
  }, [applicant.wishes])
  const change = (part: Partial<Wishes>) => {
    setWishes(latest.current = { ...latest.current, ...part })
    waiting.current++
    line.current = line.current.then(() => run(() => save({ wishes: part }))).then(done => {
      waiting.current--
      if (!done) setWishes(latest.current = stored.current)
    })
  }
  const number = (field: 'perDay' | 'perCompany', max: number) => ({ type: 'number', min: 1, max, defaultValue: wishes[field], onBlur: (event: { target: HTMLInputElement }) => { const value = Math.round(Number(event.target.value)); if (value >= 1 && value <= max) { if (value !== wishes[field]) void change({ [field]: value }) } else event.target.value = String(wishes[field]) } })
  return (
    <details className="panel job-filter">
      <summary>{t('Фильтр|Filter|필터')} <span className="muted">{t(`от ${wishes.minFit}%|${wishes.minFit}% and more|${wishes.minFit}% 이상`)}{wishes.hideFaang && t(', без FAANG|, without FAANG|, FAANG 제외')}, {REGIONS.filter(region => wishes.regions.includes(region)).map(region => t(REGION[region])).join(', ') || t('регионы не выбраны|no regions chosen|지역 미선택')}{wishes.exceptCountries.length > 0 && `${t(', кроме: |, except: |, 제외: ')}${wishes.exceptCountries.map(code => COUNTRY_NAMES[code]).join(', ')}`}</span></summary>
      <label className="check"><input type="checkbox" checked={wishes.hideFaang} onChange={event => change({ hideFaang: event.target.checked })} />{t('Не отправлять резюме в FAANG и MAANG: Meta, Apple, Amazon, Netflix, Google, Microsoft и их компании|Do not send my CV to FAANG and MAANG: Meta, Apple, Amazon, Netflix, Google, Microsoft and their companies|FAANG·MAANG에는 지원하지 않기: Meta, Apple, Amazon, Netflix, Google, Microsoft 및 계열사')}</label>
      <Checks legend={t('Где работать|Where to work|근무 지역')} names={REGION} chosen={wishes.regions} onChange={regions => change({ regions })} />
      <Several label={t('Кроме стран|Except these countries|제외할 국가')} add={t('Исключить страну|Exclude a country|국가 제외')} values={wishes.exceptCountries} all={CODES} nameOf={code => COUNTRY_NAMES[code]!} onChange={exceptCountries => change({ exceptCountries })} />
      <div className="form">
        <label>{t('Совпадение не ниже|Fit at least|최소 적합도')}<select value={wishes.minFit} onChange={event => change({ minFit: Number(event.target.value) })}>{[...new Set([50, 60, 70, 80, 90, wishes.minFit])].sort((a, b) => a - b).map(value => <option key={value} value={value}>{value}%</option>)}</select></label>
        <label>{t('Заявок в день|Applications per day|하루 지원 수')}<input {...number('perDay', 200)} /></label>
        <label>{t('В одну компанию за 30 дней, не больше|Per company in 30 days, at most|회사당 30일 최대')}<input {...number('perCompany', 20)} /></label>
        <label>{t('Скрыть компании, через запятую|Hide companies, separated by commas|숨길 회사 (쉼표로 구분)')}<input defaultValue={wishes.hidden.join(', ')} onBlur={event => { const hidden = [...new Set(event.target.value.split(',').map(name => name.trim()).filter(Boolean))]; if (hidden.join() !== wishes.hidden.join()) void change({ hidden }) }} /></label>
      </div>
    </details>
  )
}

// ---- What was sent ----

/** `named`: the page has no tab above that says what this list is. */
function Applications({ list, run, named = false }: { list: Application[]; run: Run; named?: boolean }) {
  const { t } = useT()
  const [status, setStatus] = useState<ApplicationStatus | 'wrong' | ''>('')
  const [shown, setShown] = useState(PAGE)
  const [adding, setAdding] = useState(false)
  const sent = list.filter(entry => entry.status !== 'skipped')
  const wrong = sent.filter(entry => entry.remarks.length)
  const found = status === 'wrong' ? wrong : status ? list.filter(entry => entry.status === status) : sent
  return (
    <section>
      <h2 className={named ? '' : 'sr-only'}>{t('Мои заявки|My applications|내 지원')}</h2>
      {adding && (
        <form className="panel form" onSubmit={event => {
          event.preventDefault()
          const data = Object.fromEntries(new FormData(event.currentTarget))
          void run(async () => { await api('POST', '/jobs/applications', data) }).then(done => { if (done) setAdding(false) })
        }}>
          <label>{t('Компания|Company|회사')}<input name="company" required maxLength={200} /></label>
          <label>{t('Должность|Position|직무')}<input name="title" required maxLength={200} /></label>
          <label>{t('Ссылка|Link|링크')}<input name="url" type="url" placeholder="https://" /></label>
          <button className="primary">{t('Добавить|Add|추가')}</button>
        </form>
      )}
      {list.length > 0 && <Strip group className="chips" label={t('Статус|Status|상태')}>
        <button aria-pressed={!status} onClick={() => setStatus('')}>{t('Все|All|전체')} {sent.length}</button>
        {APPLICATION_STATUSES.map(value => { const number = list.filter(entry => entry.status === value).length; return number > 0 && <button key={value} aria-pressed={status === value} onClick={() => { setStatus(value); setShown(PAGE) }}>{t(APPLICATION_STATUS[value])} {number}</button> })}
        {wrong.length > 0 && <button aria-pressed={status === 'wrong'} onClick={() => { setStatus('wrong'); setShown(PAGE) }}>{t('С ошибкой|With a mistake|오류 있음')} {wrong.length}</button>}
      </Strip>}
      {!adding && <button className="link add-by-hand" onClick={() => setAdding(true)}>{t('Добавить заявку, отправленную в другом месте|Add an application sent elsewhere|다른 곳에서 지원한 내역 추가')}</button>}
      {!found.length && <p className="empty">{t('Здесь появится каждая отправленная заявка: компания, дата, резюме и ответы.|Every application you send appears here: company, date, CV and answers.|제출한 지원이 여기에 표시됩니다: 회사, 날짜, 이력서, 답변.')}</p>}
      <ul className="rows jobs">{found.slice(0, shown).map(entry => <Sent key={entry.id} entry={entry} run={run} />)}</ul>
      {found.length > shown && <button className="secondary" onClick={() => setShown(shown + PAGE)}>{t('Показать ещё|Show more|더 보기')}</button>}
    </section>
  )
}
/** Answers that were typed into a form once. They are given again, so a wrong one has to be found and corrected. */
function Learned({ answers, run }: { answers: Record<string, string>; run: Run }) {
  const { t } = useT()
  const list = Object.entries(answers).sort(([a], [b]) => a.localeCompare(b))
  if (!list.length) return null
  const change = (question: string, answer: string | null) => run(() => api<JobsState>('PUT', '/jobs/learned', { question, answer }))
  return (
    <details className="panel learned">
      <summary>{t('Запомненные ответы|Remembered answers|기억한 답변')} <span className="muted">{list.length}. {t('Их ты дал в анкетах, и сайт повторяет их в следующих|You gave them in forms, and the site repeats them in the next ones|지원서에 입력한 답변을 다음 지원서에도 사용합니다')}</span></summary>
      <ul>{list.map(([question, answer]) => (
        <li key={question}><label>{question.replaceAll('{company}', '…')}<input defaultValue={answer} maxLength={200} onBlur={event => { const next = event.target.value.trim(); if (!next) event.target.value = answer; else if (next !== answer) void change(question, next) }} /></label>
          <button className="icon-only" aria-label={`${t('Забыть|Forget|삭제')}: ${question}`} onClick={() => void change(question, null)}><Icon name="close" /></button></li>
      ))}</ul>
    </details>
  )
}
function Sent({ entry, run }: { entry: Application; run: Run }) {
  const { t, lang } = useT()
  const [asking, setAsking] = useState(false)
  const [day, setDay] = useState(entry.interviewOn)
  const remove = () => run(async () => { await api('POST', `/jobs/applications/${entry.id}/delete`) })
  const change = (part: { status?: ApplicationStatus; note?: string; interviewOn?: string }) => run(async () => { await api('PUT', `/jobs/applications/${entry.id}`, part) })
  return (
    <li className="with-logo">
      <Logo name={entry.company} />
      <div className="row-main">
        {entry.url ? <a href={entry.url} target="_blank" rel="noopener noreferrer">{entry.title}</a> : <strong>{entry.title}</strong>}
        <span className="job-place"><b>{entry.company}</b> {entry.location}</span>
        {entry.remarks.length > 0 && <div className="remarks">{entry.remarks.map((remark, index) => <p key={index}>{t(REMARK[remark.code])}: <strong>{remark.words}</strong></p>)}</div>}
        <details className="sent-details"><summary>{t('Что отправлено|What was sent|보낸 내용')}</summary>
          {entry.cvName ? <p>{t('Резюме|CV|이력서')}: {entry.cvName}</p> : <p>{t('Эта заявка отмечена вручную, ответы не записаны.|This application was added by hand, the answers were not recorded.|직접 추가한 지원이라 답변 기록이 없습니다.')}</p>}
          {!entry.answers.length && (asking ? <p className="links"><button className="secondary wrong" onClick={remove}>{t('Да, удалить запись|Yes, delete this record|네, 기록을 삭제')}</button><button className="link" onClick={() => setAsking(false)}>{t('Отмена|Cancel|취소')}</button></p>
            // A mark comes back with one click; a note or a record from elsewhere would be lost for good.
            : <button className="link" onClick={() => (entry.vacancyId && !entry.note ? remove() : setAsking(true))}>{entry.vacancyId ? t('Убрать отметку и вернуть в вакансии|Remove the mark and return it to the vacancies|표시를 지우고 공고로 되돌리기') : t('Удалить запись|Delete this record|기록 삭제')}</button>)}
          {entry.answers.length > 0 && <dl>{entry.answers.map((pair, index) => <div key={index}><dt>{pair.question}</dt><dd>{pair.answer}</dd></div>)}</dl>}
        </details>
      </div>
      <div className="row-facts"><span>{formatDate(entry.appliedAt, lang)}</span>{entry.fit !== null && <span>{t('Совпадение|Fit|적합도')} {entry.fit}%</span>}
        {entry.auto && <span>{t('Отправлено без тебя|Sent without you|자동 제출')}</span>}
        {entry.status === 'interview' && <a href={`#/companies/${encodeURIComponent(entry.company)}`}>{t('Что там спрашивают|What they ask there|무엇을 묻는지 보기')}</a>}</div>
      <div className="job-status">
        <select aria-label={`${t('Статус|Status|상태')}: ${entry.company}, ${entry.title}`} className={`is-${entry.status}`} value={entry.status} onChange={event => change({ status: event.target.value as ApplicationStatus })}>{APPLICATION_STATUSES.map(value => <option key={value} value={value}>{t(APPLICATION_STATUS[value])}</option>)}</select>
        <input aria-label={`${t('Заметка|Note|메모')}: ${entry.company}, ${entry.title}`} placeholder={t('Заметка|Note|메모')} maxLength={2000} defaultValue={entry.note} onBlur={event => { if (event.target.value.trim() !== entry.note) void change({ note: event.target.value }) }} />
        {entry.status === 'interview' && <>
          <label>{t('Дата интервью|Interview date|면접 날짜')}<input type="date" value={day} onChange={event => {
            const next = event.target.value
            setDay(next)
            // While the year is being typed, it is 0002 and then 0020 for a moment.
            if (!next || next > '2020') void change({ interviewOn: next })
          }} /></label>
          <button className="primary" onClick={() => void run(async () => { await prepareFor({ ...entry, interviewOn: day }); location.hash = '#/' })}><Icon name="today" />{t('Составить план|Build my plan|계획 만들기')}</button>
        </>}
      </div>
    </li>
  )
}

// ---- What the forms ask ----

const CODES = Object.keys(COUNTRY_NAMES).sort((a, b) => COUNTRY_NAMES[a]!.localeCompare(COUNTRY_NAMES[b]!))
/** Chosen values as buttons that remove them, and a list to add more. */
function Several({ label, add, values, all, nameOf = value => value, onChange }: { label: string; add: string; values: string[]; all: string[]; nameOf?: (value: string) => string; onChange: (next: string[]) => void }) {
  const { t } = useT()
  return (
    <fieldset className="several"><legend>{label}</legend>
      {values.map(value => <button key={value} type="button" className="chosen" aria-label={`${t('Убрать|Remove|삭제')}: ${nameOf(value)}`} onClick={() => onChange(values.filter(entry => entry !== value))}>{nameOf(value)}<Icon name="close" /></button>)}
      <select aria-label={add} value="" onChange={event => onChange([...values, event.target.value])}><option value="">{add}</option>{all.filter(value => !values.includes(value)).map(value => <option key={value} value={value}>{nameOf(value)}</option>)}</select>
    </fieldset>
  )
}
function CvFile({ applicant, run, onFile }: { applicant: Applicant; run: Run; onFile: (file: File) => Promise<boolean> }) {
  const { t, lang } = useT()
  const [asking, setAsking] = useState(false)
  return (
    <div className="panel cv-file">
      <div><strong>{applicant.cvName}</strong><span className="muted">{t('Компаниям уходит этот файл без изменений.|Companies get exactly this file.|회사에는 이 파일이 그대로 전달됩니다.')} {formatDate(applicant.updatedAt, lang)}</span></div>
      <Drop onFile={onFile}><strong>{t('Заменить резюме|Replace the CV|이력서 교체')}</strong></Drop>
      <div className="links">
        <a className="button secondary" href="api/jobs/cv" download={applicant.cvName}>{t('Скачать|Download|다운로드')}</a>
        {asking ? <><button className="secondary wrong" onClick={() => run(() => api<JobsState>('POST', '/jobs/cv/delete'))}>{t('Да, удалить резюме и анкету|Yes, delete the CV and details|네, 이력서와 정보를 삭제')}</button><button className="link" onClick={() => setAsking(false)}>{t('Отмена|Cancel|취소')}</button></>
          : <button className="link" onClick={() => setAsking(true)}>{t('Удалить|Delete|삭제')}</button>}
      </div>
    </div>
  )
}
function Details({ applicant, reading, run, onNamed }: { applicant: Applicant; reading: boolean; run: Run; onNamed: () => void }) {
  const { t } = useT()
  const [draft, setDraft] = useState(applicant)
  const [invalid, setInvalid] = useState(false)
  const { contacts, profile, facts } = draft
  const missing = missingFacts(draft) as string[]
  const parts = ({ contacts, profile, facts }: Applicant) => JSON.stringify([contacts, profile, facts])
  const changed = parts(draft) !== parts(applicant)
  const contact = (field: keyof typeof contacts, label: string, type = 'text', autoComplete = 'off') => (
    <label>{t(label)}<input type={type} autoComplete={autoComplete} maxLength={type === 'url' ? 500 : 200} aria-invalid={missing.includes(field) || undefined} value={contacts[field]} {...(type === 'url' ? { placeholder: 'https://' } : {})} onChange={event => setDraft({ ...draft, contacts: { ...contacts, [field]: event.target.value } })} /></label>
  )
  const fact = (field: 'visa' | 'salary' | 'currentSalary' | 'source' | 'startDate' | 'company' | 'title' | 'since' | 'school' | 'degree' | 'discipline', label: string, more: { type?: string; placeholder?: string } = {}) => (
    <label>{t(label)}<input type={more.type ?? 'text'} maxLength={200} placeholder={more.placeholder ? t(more.placeholder) : undefined} value={facts[field]} onChange={event => setDraft({ ...draft, facts: { ...facts, [field]: event.target.value } })} /></label>
  )
  return (
    <>
      {reading && <p className="success" role="status">{t('Читаю из резюме работу и учёбу, это несколько секунд…|Reading your work and education from the CV, a few seconds…|이력서에서 경력과 학력을 읽는 중입니다…')}</p>}
      <form className="details" noValidate inert={reading} onSubmit={event => {
        event.preventDefault()
        // The browser shows which field is wrong and why.
        const right = event.currentTarget.reportValidity()
        setInvalid(!right)
        // The CV is read only after the name is known, because the name has to be taken out of it first.
        if (right) void run(() => save({ contacts: draft.contacts, profile: draft.profile, facts: draft.facts })).then(done => { if (done && !isNamed(applicant.contacts) && isNamed(draft.contacts)) onNamed() })
      }}>
        <section><h2>{t('Контакты|Contacts|연락처')}</h2><div className="form">
          {contact('firstName', 'Имя латиницей|First name|이름 (영문)', 'text', 'given-name')}{contact('lastName', 'Фамилия латиницей|Last name|성 (영문)', 'text', 'family-name')}{contact('email', 'Почта|E-mail|이메일', 'email', 'email')}{contact('phone', 'Телефон с кодом страны|Phone with country code|전화번호 (국가 번호 포함)', 'tel', 'tel')}
          {contact('city', 'Город|City|도시')}{contact('country', 'Страна (по-английски)|Country|국가 (영문)', 'text', 'country-name')}{contact('linkedin', 'LinkedIn', 'url')}{contact('github', 'GitHub', 'url')}{contact('website', 'Сайт или портфолио|Website or portfolio|웹사이트·포트폴리오', 'url')}
        </div></section>
        <section><h2>{t('Право на работу|Right to work|취업 자격')}</h2>
          <p className="muted">{t('Почти каждая анкета спрашивает об этом. Отвечай честно: по этим ответам компании отсеивают первыми.|Almost every form asks about this. Answer truthfully: companies screen by it first.|거의 모든 지원서에서 묻는 내용입니다. 정확히 답하세요.')}</p>
          <Several label={t('Страны, где тебе не нужна виза от работодателя|Countries where you need no visa from the employer|고용주의 비자 지원이 필요 없는 국가')} add={t('Добавить страну|Add a country|국가 추가')} values={facts.authorizedIn ?? []} all={CODES} nameOf={code => COUNTRY_NAMES[code]!} onChange={authorizedIn => setDraft({ ...draft, facts: { ...facts, authorizedIn } })} />
          <label className="check"><input type="checkbox" checked={facts.authorizedIn?.length === 0} onChange={event => setDraft({ ...draft, facts: { ...facts, authorizedIn: event.target.checked ? [] : null } })} />{t('Таких стран нет, виза нужна везде|There are none, I need a visa everywhere|없음. 모든 국가에서 비자 필요')}</label>
          <div className="form">{fact('visa', 'Виза сейчас|Current visa|현재 비자', { placeholder: 'Например: E-7, до 2028|For example: E-7 until 2028|예: E-7, 2028년까지' })}
            <label>{t('Готов переехать|Ready to relocate|이주 가능')}<select value={facts.relocate} onChange={event => setDraft({ ...draft, facts: { ...facts, relocate: event.target.value as typeof facts.relocate } })}><option value="">{t('Отвечу сам в анкете|I will answer in the form|지원서에서 직접 답변')}</option><option value="yes">{t('Да|Yes|예')}</option><option value="no">{t('Нет|No|아니요')}</option></select></label>
            {fact('startDate', 'Когда можешь начать|When you can start|입사 가능 시기', { placeholder: 'Например: 3 months|For example: 3 months|예: 3 months' })}{fact('salary', 'Ожидаемая зарплата|Expected salary|희망 연봉', { placeholder: 'Пусто: отвечу сам|Empty: I will answer myself|비우면 직접 답변' })}
            {fact('currentSalary', 'Зарплата сейчас|Current salary|현재 연봉', { placeholder: 'Пусто: отвечу сам|Empty: I will answer myself|비우면 직접 답변' })}{fact('source', 'Откуда узнал о вакансии|How you heard about the job|지원 경로', { placeholder: 'Пусто: сайт компании|Empty: the careers page|비우면 회사 채용 페이지' })}</div>
          {facts.salary && isNothing(facts.salary) && <p className="muted">{t('Компании увидят «0» так, как написано. Если анкеты начнут отсеивать автоматически, поменяй на Negotiable.|Companies will see “0” exactly as written. If forms get rejected automatically, change it to Negotiable.|회사에는 “0”이 그대로 전달됩니다. 자동으로 탈락하는 일이 생기면 Negotiable로 바꾸세요.')}</p>}
        </section>
        <section><h2>{t('Работа и учёба|Work and education|경력과 학력')}</h2><div className="form">
          {fact('company', 'Последняя компания|Latest company|최근 회사')}{fact('title', 'Должность там|Position there|직책')}{fact('since', 'Работаешь там с|There since|입사 시기', { type: 'month' })}{fact('school', 'Университет|University|대학교')}{fact('degree', 'Степень, как в анкетах|Degree, as forms write it|학위', { placeholder: "Bachelor's Degree" })}{fact('discipline', 'Специальность|Field of study|전공', { placeholder: 'Computer Science' })}
        </div></section>
        <section><h2>{t('По чему идёт подбор|What the matching uses|매칭 기준')}</h2>
          <p className="muted">{t('Это прочитано из резюме. Исправь, если что-то определилось неверно.|This was read from your CV. Correct it if something is wrong.|이력서에서 읽은 내용입니다. 틀린 부분은 수정하세요.')}</p>
          <div className="form years"><label>{t('Лет коммерческого опыта|Years of paid experience|실무 경력 (년)')}<input type="number" min={0} max={40} step={0.5} required value={Number.isNaN(profile.years) ? '' : profile.years} onChange={event => setDraft({ ...draft, profile: { ...profile, years: event.target.valueAsNumber } })} /></label></div>
          <Checks legend={t('Кем ты работаешь|Your roles|직무')} names={ROLE} chosen={profile.roles} onChange={roles => { if (roles.length) setDraft({ ...draft, profile: { ...profile, roles: ROLES.filter(role => roles.includes(role)) } }) }} />
          <Several label={t('Технологии|Technologies|기술')} add={t('Добавить технологию|Add a technology|기술 추가')} values={profile.skills} all={SKILLS} onChange={skills => setDraft({ ...draft, profile: { ...profile, skills } })} />
        </section>
        <section><h2>{t('Согласия|Consents|동의')}</h2>
          <label className="check"><input type="checkbox" checked={facts.privacy} onChange={event => setDraft({ ...draft, facts: { ...facts, privacy: event.target.checked } })} />{t('Соглашаться за меня на обработку моих персональных данных для заявки и отмечать «Я прочитал уведомление о данных». Рассылки, арбитраж и другие согласия я отмечаю сам.|Agree for me to the processing of my personal data for the application and tick “I have read the privacy notice”. I decide about mailings, arbitration and other consents myself.|지원을 위한 개인정보 처리에 대신 동의하고 “개인정보 처리 안내를 읽었습니다”를 체크하기. 광고 수신, 중재 및 기타 동의는 직접 합니다.')}</label>
        </section>
        <div className="save-bar"><button className="primary" disabled={!changed}>{t('Сохранить анкету|Save my details|정보 저장')}</button>
          <span role="status" className="muted">{invalid ? t('Исправь отмеченное поле.|Correct the marked field.|표시된 항목을 수정하세요.') : changed ? t('Есть несохранённые изменения.|There are unsaved changes.|저장하지 않은 변경 사항이 있습니다.') : t('Всё сохранено.|Everything is saved.|모두 저장되었습니다.')}</span></div>
      </form>
    </>
  )
}

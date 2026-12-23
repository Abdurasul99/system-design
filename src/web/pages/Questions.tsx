import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CATEGORIES, type AiStatus, type Category, type CompanyBrief, type CompanySummary, type Practice, type Question, type QuestionSource, type SearchEvent, type SearchRun, type Target } from '../../shared/types.ts'
import { countPatterns, hasPattern, PATTERNS } from '../../shared/patterns.ts'
import { api, ApiError, errorCode, stream, useApi } from '../api.ts'
import { FlowPlayer } from '../components/Movie.tsx'
import { Company, formatDate, groupBy, Icon, Logo, Notice, Strip } from '../components/ui.tsx'
import { CATEGORY_LABEL, errorText, useT } from '../i18n.tsx'

export const STATUS_LABEL = { new: 'Новый|New|새 질문', learning: 'Учу|Learning|학습 중', ready: 'Готов|Ready|준비됨' }

export function LeetCodeLink({ practice }: { practice: Practice }) {
  const { t } = useT()
  return (
    <a className="leetcode" href={practice.url} target="_blank" rel="noopener noreferrer" title={practice.title}>
      <span>{practice.same ? 'LeetCode' : t('Похожая: LeetCode|Similar: LeetCode|유사: LeetCode')} {practice.id}</span>
      <span className={`level ${practice.difficulty.toLowerCase()}`}>{t({ Easy: 'Лёгкая|Easy|쉬움', Medium: 'Средняя|Medium|보통', Hard: 'Сложная|Hard|어려움' }[practice.difficulty])}</span>
      {practice.paid && <span className="muted">{t('по подписке|subscribers only|유료')}</span>}
    </a>
  )
}

/** An unknown position is stored as "Not reported" by some sources; that is not worth showing. */
export const position = (source: Pick<QuestionSource, 'role' | 'level'>) => [source.role, source.level].filter(part => part && part !== 'Not reported').join(', ')
export const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')

export function QuestionRows({ questions, showCompany = true }: { questions: Question[]; showCompany?: boolean }) {
  const { t, lang } = useT()
  return (
    <ul className="rows">
      {questions.map(question => {
        const latest = question.sources[0]!
        return (
          <li key={question.id} className={showCompany ? 'with-logo' : ''}>
            {showCompany && <Logo name={question.company} />}
            <div className="row-main">
              {(showCompany || question.status !== 'new') && <p className="row-top">{showCompany && <span className="company-name">{question.company}</span>}{question.status !== 'new' && <span className={`status ${question.status}`}>{t(STATUS_LABEL[question.status])}</span>}</p>}
              <a href={`#/questions/${question.id}`}>{question.title}</a>
              <span>{question.prompt}</span>
            </div>
            <div className="row-facts">
              <b>{position(latest) || t('Позиция не указана|Position not given|직무 미상')}</b>
              <span>{[t(CATEGORY_LABEL[question.category]), latest.round !== 'Not reported' && latest.round].filter(Boolean).join(', ')}</span>
              <span>{question.lastReportedAt ? formatDate(question.lastReportedAt, lang) : t('дата неизвестна|date unknown|날짜 미상')}, {siteOf(latest.url)}</span>
            </div>
            <div className="row-practice">
              {question.leetcode ? <LeetCodeLink practice={question.leetcode} /> : question.category === 'coding' && <span className="muted">{t('На LeetCode не нашли|Not found on LeetCode|LeetCode에 없음')}</span>}
              {question.timesReported > 1 && <mark>{t(`спрашивали: ${question.timesReported}|asked ${question.timesReported} times|${question.timesReported}회 출제`)}</mark>}
              {question.alsoAt.length > 0 && <mark>{t('ещё в|also at|다른 회사:')} {question.alsoAt.join(', ')}</mark>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

const PERIODS = [3, 6, 12, 0]
const monthOf = (question: Question) => question.lastReportedAt?.slice(0, 7) ?? ''

export function Questions({ params }: { params: URLSearchParams }) {
  const { t, lang } = useT()
  const [text, setText] = useState(params.get('text') ?? '')
  const [query, setQuery] = useState(text)
  useEffect(() => { const timer = setTimeout(() => setQuery(text), 250); return () => clearTimeout(timer) }, [text])
  const [searching, setSearching] = useState(params.has('role'))
  const [filtering, setFiltering] = useState(false)
  const company = params.get('company') ?? ''
  const category = (CATEGORIES as readonly string[]).includes(params.get('category') ?? '') ? params.get('category') as Category : null
  const months = PERIODS.includes(Number(params.get('months') ?? 12)) ? Number(params.get('months') ?? 12) : 12
  const who = params.get('who') ?? ''
  const pattern = PATTERNS.find(entry => entry.id === params.get('pattern'))
  const often = params.get('sort') === 'often'
  const change = (values: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    location.hash = `#/questions?${next}`
  }
  const search = new URLSearchParams({ lang, text: query, company, ...(months ? { months: String(months) } : {}) })
  const questions = useApi<Question[]>(`/questions?${search}`)
  const companies = useApi<CompanySummary[]>('/companies')
  const briefs = useApi<CompanyBrief[]>(company ? `/companies/${encodeURIComponent(company)}/briefs?lang=${lang}` : null)

  const all = questions.data ?? []
  const people = groupBy(all.flatMap(question => [...new Set(question.sources.map(position))]).filter(Boolean), name => name).sort((a, b) => b[1].length - a[1].length)
  const asked = all.filter(question => !who || question.sources.some(source => position(source) === who))
  const typed = asked.filter(question => !category || question.category === category)
  const patterns = countPatterns(typed)
  // The server sorts by frequency; the newest first is what shows how interviews change.
  const shown = typed.filter(question => !pattern || hasPattern(question, pattern.id))
  const newest = [...shown].sort((a, b) => comparable(b).localeCompare(comparable(a)))
  const groups = often ? [['', shown] as const] : groupBy(newest, monthOf)

  const used = [who, months !== 12, often].filter(Boolean).length

  return (
    <>
      <div className="band">
        <div className="title-row">
          <h1>{company ? t(`Что спрашивают в ${company}|What ${company} asks|${company} 면접 질문`) : t('Что спрашивают на интервью|What interviews ask|면접에서 나오는 질문')}</h1>
          <button className="secondary" aria-expanded={searching} onClick={() => setSearching(!searching)}><Icon name="spark" />{t('Найти свежие с ИИ|Find new ones with AI|AI로 새 질문 찾기')}</button>
        </div>
        <Strip className="companies" label={t('Компании|Companies|회사')}>
          <button aria-pressed={!company} onClick={() => change({ company: '', who: '', pattern: '' })}><b>{t('Все|All|전체')}</b><span>{companies.data?.reduce((sum, entry) => sum + entry.total, 0)}</span></button>
          {companies.data?.map(entry => <button key={entry.name} aria-pressed={company.toLowerCase() === entry.name.toLowerCase()} onClick={() => change({ company: entry.name, who: '', pattern: '' })}><Company name={entry.name} /><span>{entry.total}</span></button>)}
        </Strip>
        {searching && <AiSearch key={`${company}:${params.get('role') ?? ''}`} company={company} role={params.get('role') ?? ''} onFinished={found => {
          companies.reload(); questions.reload(); briefs.reload()
          if (found) location.hash = `#/questions?company=${encodeURIComponent(found)}`
        }} />}
      </div>
      <datalist id="companies">{companies.data?.map(entry => <option key={entry.name} value={entry.name} />)}</datalist>

      <div className="filters">
        <label className="search"><Icon name="search" /><input type="search" value={text} onChange={event => setText(event.target.value)} placeholder={t('Поиск: кэш, парковка, граф…|Search: cache, parking, graph…|검색: 캐시, 주차장, 그래프…')} /></label>
        {/* A phone has no room for three lists above the questions, so there they open with a button. */}
        <button className="secondary filter-toggle" aria-expanded={filtering} aria-controls="filter-lists" onClick={() => setFiltering(!filtering)}><Icon name="filter" />{t('Фильтры|Filters|필터')}{used > 0 && <span className="count">{used}</span>}</button>
        <div id="filter-lists" className={filtering ? 'filter-lists open' : 'filter-lists'}>
        <select aria-label={t('Позиция и уровень|Position and level|직무와 레벨')} value={who} onChange={event => change({ who: event.target.value, pattern: '' })}>
          <option value="">{t('Любая позиция|Any position|모든 직무')}</option>
          {who && !people.some(([name]) => name === who) && <option value={who}>{who}</option>}
          {people.map(([name, list]) => <option key={name} value={name}>{name} ({list.length})</option>)}
        </select>
        <select aria-label={t('Период|Period|기간')} value={months} onChange={event => change({ months: event.target.value })}>
          {PERIODS.map(value => <option key={value} value={value}>{value ? t(`За ${value} мес.|Last ${value} months|최근 ${value}개월`) : t('За всё время|Any time|전체 기간')}</option>)}
        </select>
        <select aria-label={t('Порядок|Order|정렬')} value={often ? 'often' : ''} onChange={event => change({ sort: event.target.value })}>
          <option value="">{t('Сначала свежие|Newest first|최신순')}</option><option value="often">{t('Сначала частые|Most asked first|자주 나온 순')}</option>
        </select>
        </div>
      </div>
      <Strip group className="chips" label={t('Тип вопроса|Question type|질문 유형')}>
        <button aria-pressed={!category} onClick={() => change({ category: '', pattern: '' })}>{t('Все типы|All types|모든 유형')} {asked.length}</button>
        {CATEGORIES.map(entry => [entry, asked.filter(question => question.category === entry).length] as const).filter(([entry, count]) => count > 0 || entry === category)
          .map(([entry, count]) => <button key={entry} aria-pressed={category === entry} onClick={() => change({ category: entry, pattern: '' })}>{t(CATEGORY_LABEL[entry])} {count}</button>)}
      </Strip>

      {patterns.length > 0 && (
        <section className="patterns">
          <h2>{t('Что повторяется чаще всего|What comes up most|가장 자주 나오는 주제')}</h2>
          <Strip group className="pattern-list" label={t('Темы|Topics|주제')}>{patterns.slice(0, 8).map(entry => <button key={entry.id} aria-pressed={entry.id === pattern?.id} onClick={() => change({ pattern: entry.id === pattern?.id ? '' : entry.id })}><strong>{entry.count}</strong><span>{t(entry.label)}</span></button>)}</Strip>
          {pattern?.learn && <a className="button secondary" href={`#/learn/${pattern.learn}`}><Icon name="play" />{t('Посмотреть, как это решать|See how to solve these|풀이 방법 보기')}</a>}
        </section>
      )}

      {company && briefs.data?.[0]?.company.toLowerCase() === company.toLowerCase() && <Brief brief={briefs.data[0]} />}
      <Notice code={questions.error} />
      {questions.data && shown.length === 0 && <p className="empty">{t('Ничего не нашлось. Сними часть фильтров или найди свежие вопросы с ИИ.|Nothing found. Remove some filters or find new questions with AI.|결과가 없습니다. 필터를 줄이거나 AI로 새 질문을 찾으세요.')}</p>}
      {groups.map(([month, list]) => (
        <section key={month} className="month">
          <h2>{often ? t('Все вопросы|All questions|모든 질문') : month ? formatDate(month, lang) : t('Дата неизвестна|Date unknown|날짜 미상')} <span className="muted">{list.length}</span></h2>
          <QuestionRows questions={list} showCompany={!company} />
        </section>
      ))}
      {shown.length > 0 && <p className="muted">{t('Вопросы собраны из рассказов кандидатов, компании их не подтверждали.|Questions come from candidates’ accounts and are not confirmed by the companies.|지원자 후기에서 모은 질문이며 회사가 확인한 것은 아닙니다.')}</p>}
    </>
  )
}
export const comparable = (question: Question) => (question.lastReportedAt?.length === 7 ? `${question.lastReportedAt}-00` : question.lastReportedAt ?? '')

export function Brief({ brief }: { brief: CompanyBrief }) {
  const { t, lang } = useT()
  const nodes = brief.rounds.slice(0, 6)
  return (
    <details className="panel" open>
      <summary>{t('Как проходит интервью|How the loop works|면접 진행 방식')}: {brief.company}, {brief.role} <span className="muted">{formatDate(brief.updatedAt, lang)}</span></summary>
      {brief.process && <p>{brief.process}</p>}
      {nodes.length > 1 && <FlowPlayer nodes={nodes.map(round => round.name)} flow={nodes.map((round, index) => ({ from: Math.max(0, index - 1), to: index, label: `${index + 1} / ${nodes.length}`, title: round.name, text: round.detail, outcome: 'ok' }))} />}
      {brief.advice.length > 0 && <><h3>{t('Советы кандидатов|Advice from candidates|지원자 조언')}</h3><ul>{brief.advice.map(line => <li key={line}>{line}</li>)}</ul></>}
    </details>
  )
}

export function AiSearch({ company, role, onFinished }: { company: string; role: string; onFinished: (company: string | null) => void }) {
  const { t, lang } = useT()
  const status = useApi<AiStatus>('/status')
  const target = useApi<Target | null>('/target')
  const [run, setRun] = useState<SearchRun | null>(null)
  const [events, setEvents] = useState<SearchEvent[]>([])
  const [error, setError] = useState<string | null>(null)
  const watching = useRef<AbortController | null>(null)
  const finished = useRef(onFinished)
  finished.current = onFinished

  async function watch(id: number) {
    watching.current?.abort()
    const control = new AbortController()
    watching.current = control
    setEvents([])
    let done = false
    try {
      while (!done && !control.signal.aborted) await stream<SearchEvent>('GET', `/searches/${id}/events`, event => {
        if (control.signal.aborted) return
        setEvents(list => [...list, event])
        if (event.type === 'finished') {
          done = true
          setRun(event.run)
          status.reload()
          if (event.run.status === 'done') finished.current(event.run.found ? event.run.company : null)
        }
      }, undefined, control.signal)
    } catch (failure) { if (!control.signal.aborted) setError(errorCode(failure)) }
  }
  // A search keeps running on the server, so coming back to the page shows it again.
  useEffect(() => {
    api<SearchRun[]>('GET', '/searches').then(([latest]) => {
      if (!latest) return
      if (latest.status === 'running') { setRun(latest); void watch(latest.id) }
      else if (latest.company === company && Date.now() - Date.parse(latest.startedAt) < 3_600_000) setRun(latest)
    }, () => {})
    return () => watching.current?.abort()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError(null)
    try {
      const started = await api<SearchRun>('POST', '/searches', { company: form.get('company'), role: form.get('role'), level: form.get('level'), months: Number(form.get('months')), lang })
      setRun(started)
      void watch(started.id)
    } catch (failure) { setError(failure instanceof ApiError ? failure.code : 'failed') }
  }
  const running = run?.status === 'running'
  if (target.loading && !target.error) return null
  // The saved role and level belong to the target company, not to whichever company is being looked at.
  const own = !company || company === target.data?.company ? target.data : null
  return (
    <section className="ai-search">
      <h2><Icon name="spark" />{t('Найти новые вопросы с ИИ|Find new questions with AI|AI로 새 질문 찾기')}</h2>
      <p>{t('ИИ читает форумы и блоги кандидатов, проверяет дату и ссылку и складывает вопросы в базу.|The AI reads candidate forums and blogs, checks the date and link, and stores the questions.|AI가 지원자 포럼과 블로그를 읽고 날짜와 링크를 확인해 질문을 저장합니다.')}</p>
      <form className="form" onSubmit={submit}>
        <label>{t('Компания|Company|회사')}<input name="company" required maxLength={80} list="companies" placeholder="Toss" defaultValue={company || target.data?.company} /></label>
        <label>{t('Позиция|Position|직무')}<input name="role" required maxLength={80} placeholder="Backend Engineer" defaultValue={role || own?.role} /></label>
        <label>{t('Уровень|Level|레벨')}<input name="level" maxLength={80} placeholder={t('любой|any|전체')} defaultValue={own?.level} /></label>
        <label>{t('Период|Period|기간')}<select name="months" defaultValue="12">{[6, 12, 24].map(value => <option key={value} value={value}>{t(`${value} мес.|${value} months|${value}개월`)}</option>)}</select></label>
        <button className="primary" disabled={running}><Icon name="search" />{running ? t('Ищу…|Searching…|검색 중…') : t('Искать|Search|검색')}</button>
      </form>
      {status.data && !status.data.configured && <Notice code="no_key" />}
      {status.data?.configured && <p className="muted">{t('Потрачено на ИИ сегодня|AI spend today|오늘 AI 사용액')}: ${status.data.spentTodayUsd.toFixed(2)} / ${status.data.dailyBudgetUsd}</p>}
      <Notice code={error} />
      {running && (
        <div className="progress-log" aria-live="polite">
          <p><b>{run.company}, {run.role}</b> <button className="link" onClick={() => void api('POST', `/searches/${run.id}/cancel`)}>{t('Остановить|Stop|중지')}</button></p>
          <ul>
            {events.slice(-6).map((event, index) => event.type !== 'finished' && (
              <li key={`${events.length}-${index}`}>{event.type === 'query' ? `${t('Ищу|Searching|검색')}: ${event.text}` : event.type === 'page' ? `${t('Читаю|Reading|읽는 중')}: ${event.text.replace(/^https?:\/\/(www\.)?/, '').slice(0, 90)}` : event.text === 'searching' ? t('Начинаю поиск по форумам|Starting the forum search|포럼 검색 시작') : t('Проверяю ссылки и записываю в базу|Checking links and saving|링크 확인 후 저장 중')}</li>
            ))}
          </ul>
        </div>
      )}
      {run && !running && (run.status === 'failed'
        ? <p className="notice" role="alert">{errorText(run.error ?? 'failed', t)}</p>
        : <p className="success" role="status">{t(`${run.company}: подтверждено вопросов ${run.found}, новых ${run.added}, отброшено без надёжной ссылки или даты ${run.rejected}. Стоимость $${run.costUsd.toFixed(2)}.|${run.company}: ${run.found} verified, ${run.added} new, ${run.rejected} dropped for a missing link or date. Cost $${run.costUsd.toFixed(2)}.|${run.company}: 확인 ${run.found}개, 신규 ${run.added}개, 링크·날짜 문제로 제외 ${run.rejected}개. 비용 $${run.costUsd.toFixed(2)}.`)}</p>)}
    </section>
  )
}

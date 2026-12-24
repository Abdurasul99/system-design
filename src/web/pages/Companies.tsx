import { useState } from 'react'
import { countPatterns, PATTERNS } from '../../shared/patterns.ts'
import type { CompanyBrief, CompanySummary, Question, Target } from '../../shared/types.ts'
import type { Applied } from '../../shared/jobs.ts'
import { useApi } from '../api.ts'
import { MyApplications, MyCompanies, StartWith } from '../components/Applied.tsx'
import { formatDate, Icon, Logo, Notice, Pass } from '../components/ui.tsx'
import { CASES } from '../content/catalog.ts'
import { directory } from '../content/companies.js'
import { useT } from '../i18n.tsx'
import { TargetForm } from './Today.tsx'
import { AiSearch, Brief, comparable, QuestionRows } from './Questions.tsx'

export interface Entry { name: string; stored: CompanySummary | null; cases: number }

/** Everyone we know something about: stored questions first, then companies with a worked case, then the directory. */
export function companyList(stored: CompanySummary[]): Entry[] {
  const list = new Map<string, Entry>()
  const add = (name: string, change: Partial<Entry>) => { const key = name.toLowerCase(); list.set(key, { name, stored: null, cases: 0, ...list.get(key), ...change }) }
  for (const entry of stored) add(entry.name, { stored: entry })
  for (const { company } of CASES) add(company, { cases: (list.get(company.toLowerCase())?.cases ?? 0) + 1 })
  for (const [name] of directory as [string, string][]) add(name, {})
  return [...list.values()].sort((a, b) => (b.stored?.total ?? 0) - (a.stored?.total ?? 0) || b.cases - a.cases || a.name.localeCompare(b.name))
}
/** Names that start with the text come before names that only contain it. */
export function findCompanies(list: Entry[], text: string) {
  const wanted = text.trim().toLowerCase()
  if (!wanted) return list
  const rank = (name: string) => (name.startsWith(wanted) ? 0 : name.split(/[\s.&-]+/).some(word => word.startsWith(wanted)) ? 1 : name.includes(wanted) ? 2 : 3)
  return list.map(entry => [rank(entry.name.toLowerCase()), entry] as const).filter(([place]) => place < 3).sort((a, b) => a[0] - b[0]).map(([, entry]) => entry)
}
const labelOf = (id: string) => PATTERNS.find(pattern => pattern.id === id)?.label ?? id

const SHORT = 24
/** Search and cards. `onPick` turns the cards into a choice, as on the first visit; otherwise they lead to the company. */
export function CompanyFinder({ onPick }: { onPick?: (name: string) => void }) {
  const { t, lang } = useT()
  const companies = useApi<CompanySummary[]>('/companies')
  const [text, setText] = useState('')
  const [all, setAll] = useState(false)
  // Nothing is shown before the companies have arrived: the cards would change places under the finger.
  const list = companies.data || companies.error ? companyList(companies.data ?? []) : []
  const found = findCompanies(list, text)
  // On the first visit any of them can be chosen; later a card is only for a company with questions.
  const known = found.filter(entry => entry.stored || (onPick && entry.cases)), worked = onPick ? [] : found.filter(entry => !entry.stored && entry.cases), others = found.filter(entry => !entry.stored && !entry.cases)
  const exact = list.length === 0 || list.some(entry => entry.name.toLowerCase() === text.trim().toLowerCase())
  const choose = (name: string) => { if (onPick) onPick(name); else location.hash = `#/companies/${encodeURIComponent(name)}` }
  const wrap = (name: string, className: string, content: React.ReactNode) => (onPick
    ? <button key={name} type="button" className={className} onClick={() => choose(name)}>{content}</button>
    : <a key={name} className={className} href={`#/companies/${encodeURIComponent(name)}`}>{content}</a>)
  return (
    <div className="finder">
      <label className="search big"><Icon name="search" /><input type="search" value={text} maxLength={80} aria-label={t('Название компании|Company name|회사 이름')} placeholder={t('Название: Amazon, Toss, Stripe…|Name: Amazon, Toss, Stripe…|이름: Amazon, Toss, Stripe…')}
        onChange={event => { setText(event.target.value); setAll(false) }} onKeyDown={event => { if (event.key !== 'Enter') return; event.preventDefault(); const name = found[0]?.name ?? text.trim(); if (text.trim() && list.length) choose(name) }} /></label>
      <Notice code={companies.error} />
      {text.trim() && !exact && wrap(text.trim(), 'unknown-company', <><Icon name="spark" /><span><b>{text.trim()}</b> {onPick ? t('выбрать эту компанию|choose this company|이 회사 선택') : t('нет в списке: ИИ поищет вопросы в интернете|is not in the list: the AI will search for its questions|목록에 없음: AI가 질문을 찾습니다')}</span></>)}
      {!onPick && !text && <MyCompanies />}
      {known.length > 0 && (
        <div className="company-cards">
          {known.slice(0, all || text ? undefined : onPick ? 12 : SHORT).map(entry => wrap(entry.name, 'company-card', <>
            <Pass name={entry.name} />
            <span className="company-card-name"><strong>{entry.name}</strong>
              <span>{entry.stored ? t(`Вопросов: ${entry.stored.total}|Questions: ${entry.stored.total}|질문 ${entry.stored.total}개`) : t('Есть разбор интервью|Animated case|면접 사례 있음')}{entry.stored?.latest && <>, <span className="nowrap">{formatDate(entry.stored.latest.slice(0, 7), lang)}</span></>}</span></span>
            {entry.stored && entry.stored.patterns.length > 0 && <span className="company-card-patterns">{entry.stored.patterns.map(id => <span key={id}>{t(labelOf(id))}</span>)}</span>}
          </>))}
        </div>
      )}
      {worked.length > 0 && (
        <section>
          <h2>{t('Есть разбор интервью с анимацией|With an animated interview case|애니메이션 면접 사례가 있는 회사')}</h2>
          <div className="company-names">{worked.map(entry => wrap(entry.name, '', <><Logo name={entry.name} />{entry.name}</>))}</div>
        </section>
      )}
      {!onPick && others.length > 0 && (text || all) && (
        <section>
          <h2>{t('Вопросов пока нет, но их найдёт ИИ|No questions yet, but the AI can find some|아직 질문이 없지만 AI가 찾을 수 있습니다')}</h2>
          <div className="company-names">{others.slice(0, all ? undefined : SHORT).map(entry => wrap(entry.name, '', <><Logo name={entry.name} />{entry.name}</>))}</div>
        </section>
      )}
      {onPick && text && others.length > 0 && <div className="company-names">{others.slice(0, 12).map(entry => wrap(entry.name, '', <><Logo name={entry.name} />{entry.name}</>))}</div>}
      {!all && list.length > 0 && (onPick ? !text && known.length > 12 : (text ? others.length > SHORT : true)) && <button type="button" className="secondary" onClick={() => setAll(true)}>{t(`Показать все: ${onPick ? known.length : found.length}|Show all: ${onPick ? known.length : found.length}|모두 보기: ${onPick ? known.length : found.length}`)}</button>}
    </div>
  )
}

export function Companies() {
  const { t } = useT()
  return (
    <>
      <div className="band">
        <h1>{t('Найди свою компанию|Find your company|회사 찾기')}</h1>
        <p className="lead">{t('Посмотри, что там спрашивают и как проходит интервью, и собери план подготовки.|See what they ask and how the interview goes, then build your plan.|무엇을 묻고 어떻게 진행되는지 보고 준비 계획을 세우세요.')}</p>
      </div>
      <CompanyFinder />
    </>
  )
}

const ROWS = 5
export function CompanyPage({ name }: { name: string }) {
  const { t, lang } = useT()
  const query = `company=${encodeURIComponent(name)}`
  const questions = useApi<Question[]>(`/questions?lang=${lang}&${query}`)
  const briefs = useApi<CompanyBrief[]>(`/companies/${encodeURIComponent(name)}/briefs?lang=${lang}`)
  const target = useApi<Target | null>('/target')
  const applied = useApi<Applied[]>('/jobs/applied').data?.filter(entry => entry.company.toLowerCase() === name.toLowerCase()) ?? []
  const [preparing, setPreparing] = useState(false)
  const [searching, setSearching] = useState(false)
  const all = questions.data ?? []
  const title = all[0]?.company ?? CASES.find(entry => entry.company.toLowerCase() === name.toLowerCase())?.company ?? name
  const cases = CASES.filter(entry => entry.company.toLowerCase() === name.toLowerCase())
  const newest = [...all].sort((a, b) => comparable(b).localeCompare(comparable(a)))
  const patterns = countPatterns(all).slice(0, 6)
  const mine = target.data?.company.toLowerCase() === title.toLowerCase()
  // The application whose interview comes next fills in the plan.
  const wanted = applied.find(entry => entry.status === 'interview') ?? applied.find(entry => entry.status !== 'rejected')
  if (questions.loading && !questions.error) return null
  const search = <AiSearch company={title} role={mine ? target.data?.role ?? '' : wanted?.title.slice(0, 80) ?? ''} onFinished={() => { questions.reload(); briefs.reload() }} />
  return (
    <>
      <div className="band">
        <a className="back" href="#/companies">← {t('Все компании|All companies|모든 회사')}</a>
        <div className="title-row">
          <div className="target">
            <Pass name={title} />
            <div><h1>{title}</h1><p className="lead">{all.length ? <>{t(`Вопросов: ${all.length}|Questions: ${all.length}|질문 ${all.length}개`)}{newest[0]?.lastReportedAt && <>, {t('последний|latest|최근')}: {formatDate(newest[0].lastReportedAt, lang)}</>}</> : t('Вопросов пока нет|No questions yet|아직 질문 없음')}</p></div>
          </div>
          {!preparing && (mine
            ? <a className="button primary large" href="#/"><Icon name="today" />{t('Открыть мой план|Open my plan|내 계획 열기')}</a>
            : <button className="primary large" onClick={() => setPreparing(true)}><Icon name="play" />{t('Готовиться к этому интервью|Prepare for this interview|이 면접 준비하기')}</button>)}
        </div>
        {preparing && <TargetForm initial={{ company: title, role: wanted?.title.slice(0, 80) ?? '', level: '', interviewDate: wanted?.interviewOn || null }} onSaved={() => { location.hash = '#/' }} onCancel={() => setPreparing(false)} />}
      </div>
      <Notice code={questions.error} />
      {applied.length > 0 && <MyApplications list={applied} />}
      {questions.data && all.length === 0 && <><StartWith />{search}</>}
      {patterns.length > 0 && (
        <section>
          <h2>{t('Что спрашивают чаще всего|Asked most often|가장 자주 묻는 것')}</h2>
          <ul className="bars">{patterns.map(pattern => (
            <li key={pattern.id}><a href={`#/questions?${query}&months=0&pattern=${pattern.id}`}><span>{t(pattern.label)}</span><i style={{ width: `${(pattern.count / patterns[0]!.count) * 100}%` }} /><b>{pattern.count}</b></a></li>
          ))}</ul>
        </section>
      )}
      {briefs.data?.[0] && <Brief brief={briefs.data[0]} />}
      {all.length > 0 && (
        <section>
          <h2>{t('Самые свежие вопросы|Newest questions|가장 최근 질문')}</h2>
          <QuestionRows questions={newest.slice(0, ROWS)} showCompany={false} />
          {all.length > ROWS && <a className="button secondary" href={`#/questions?${query}&months=0`}>{t(`Все вопросы: ${all.length}|All questions: ${all.length}|모든 질문: ${all.length}`)}</a>}
        </section>
      )}
      {cases.length > 0 && (
        <section>
          <h2>{t('Разбор с анимацией|Animated walkthrough|애니메이션 풀이')}</h2>
          <div className="links">{cases.map(entry => <a key={entry.index} className="button secondary" href={`#/learn/cases/${entry.index}`}><Icon name="play" />{t(entry.question)}</a>)}</div>
        </section>
      )}
      {all.length > 0 && (searching ? search : <button className="secondary" onClick={() => setSearching(true)}><Icon name="spark" />{t('Найти свежие с ИИ|Find new ones with AI|AI로 새 질문 찾기')}</button>)}
    </>
  )
}

// The companies somebody has applied to, on the pages of the companies.
import { useState } from 'react'
import type { Applied, ApplicationStatus } from '../../shared/jobs.ts'
import type { NoteState } from '../../shared/notes.ts'
import type { NewDrill } from '../../shared/plan.ts'
import { useApi } from '../api.ts'
import { LESSONS } from '../content/catalog.ts'
import { lessonsFor } from '../content/skills.ts'
import { drillsOf } from '../drills.ts'
import { APPLICATION_STATUS, CATEGORY_LABEL, useT } from '../i18n.tsx'
import { formatDate, Icon, Logo } from './ui.tsx'

/** What needs preparation comes first, refusals last. */
const ORDER: ApplicationStatus[] = ['interview', 'offer', 'reply', 'applied', 'rejected', 'skipped']
const byImportance = (a: Applied, b: Applied) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.interviewOn || '9').localeCompare(b.interviewOn || '9') || b.appliedAt.localeCompare(a.appliedAt)
/** One row for a company, with its most important application. */
export function companiesOf(list: Applied[]) {
  const found = new Map<string, Applied>()
  for (const entry of [...list].sort(byImportance)) if (!found.has(entry.company.toLowerCase())) found.set(entry.company.toLowerCase(), entry)
  return [...found.values()]
}
const State = ({ entry }: { entry: Applied }) => {
  const { t, lang } = useT()
  return <span className={`status is-${entry.status}`}>{t(APPLICATION_STATUS[entry.status])}{entry.status === 'interview' && entry.interviewOn && `, ${formatDate(entry.interviewOn, lang)}`}</span>
}

const SHORT = 6
export function MyCompanies() {
  const { t } = useT()
  const [all, setAll] = useState(false)
  const list = companiesOf(useApi<Applied[]>('/jobs/applied').data ?? [])
  if (!list.length) return null
  return (
    <section className="my-companies">
      <h2>{t('Куда ты подался|Where you have applied|지원한 회사')}</h2>
      <ul>{list.slice(0, all ? undefined : SHORT).map(entry => (
        <li key={entry.id}><a href={`#/companies/${encodeURIComponent(entry.company)}`}><Logo name={entry.company} /><span><b>{entry.company}</b><State entry={entry} /></span></a></li>
      ))}</ul>
      {!all && list.length > SHORT && <button type="button" className="secondary" onClick={() => setAll(true)}>{t(`Показать все: ${list.length}|Show all: ${list.length}|모두 보기: ${list.length}`)}</button>}
    </section>
  )
}

const LESSONS_SHOWN = 4
/** What the vacancy asks for next to what the CV has, and the lessons that close the gap. */
export function MyApplications({ list }: { list: Applied[] }) {
  const { t } = useT()
  const sorted = [...list].sort(byImportance)
  // What is missing is asked about most uncomfortably, so it is learned first.
  const lessons = lessonsFor([...new Set([...sorted.flatMap(entry => entry.lack), ...sorted.flatMap(entry => entry.have)])]).slice(0, LESSONS_SHOWN)
  return (
    <section className="my-applications">
      <h2>{sorted.length > 1 ? t('Твои заявки сюда|Your applications here|이 회사에 낸 지원') : t('Твоя заявка сюда|Your application here|이 회사에 낸 지원')}</h2>
      {sorted.map(entry => (
        <div key={entry.id} className="my-application">
          <p><b>{entry.url.startsWith('https://') ? <a href={entry.url} target="_blank" rel="noreferrer">{entry.title}</a> : entry.title}</b><State entry={entry} /></p>
          {entry.have.length > 0 && <p className="asks"><span>{t('Просят, и у тебя есть:|They ask for, and you have:|요구하고, 이력서에 있음:')}</span>{entry.have.map(skill => <span key={skill} className="chip have">{skill}</span>)}</p>}
          {entry.lack.length > 0 && <p className="asks"><span>{t('Просят, а в резюме нет:|They ask for, but your CV lacks:|요구하지만 이력서에 없음:')}</span>{entry.lack.map(skill => <span key={skill} className="chip">{skill}</span>)}</p>}
        </div>
      ))}
      {lessons.length > 0 && <>
        <h3>{t('Об этом могут спросить. Уроки с анимацией|They may ask about this. Animated lessons|물어볼 수 있는 내용. 애니메이션 학습')}</h3>
        <div className="links">{lessons.map(({ lesson, skills }) => <a key={lesson} className="button secondary" href={`#/learn/lessons/${lesson}`}><Icon name="play" />{t(LESSONS[lesson]!.title)}<small>{skills.join(', ')}</small></a>)}</div>
      </>}
    </section>
  )
}

/** One system design, three problems and one story: new ones first, then those that were done only once. */
export function firstTasks(drills: NewDrill[]) {
  const open = [...drills.filter(drill => drill.status === 'new'), ...drills.filter(drill => drill.status === 'learning')]
  return ([['system_design', 1], ['coding', 3], ['behavioral', 1]] as const).flatMap(([category, count]) => open.filter(drill => drill.category === category).slice(0, count))
}
/** Nobody has reported a question of this company yet, but the common tasks are known. */
export function StartWith() {
  const { t } = useT()
  const notes = useApi<NoteState[]>('/notes')
  if (!notes.data && !notes.error) return null
  return (
    <section className="start-with">
      <h2>{t('С чего начать, пока вопросов нет|Where to start until there are questions|질문이 없을 때 시작할 것')}</h2>
      <p className="muted">{t('Эти задачи спрашивают в большинстве компаний.|Most companies ask these.|대부분의 회사가 묻는 문제입니다.')}</p>
      <ul>{firstTasks(drillsOf(notes.data ?? []).drills).map(drill => <li key={drill.id}><span>{t(CATEGORY_LABEL[drill.category])}</span><a href={drill.href}>{t(drill.title)}</a><span>{t(`${drill.minutes} мин|${drill.minutes} min|${drill.minutes}분`)}</span></li>)}</ul>
    </section>
  )
}

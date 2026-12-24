// The whole practice on one page: four parts, what comes next in each, and the techniques with the weakest on top.
import { progressOf, type NoteState } from '../../shared/notes.ts'
import type { MockSession } from '../../shared/types.ts'
import { useApi } from '../api.ts'
import { Icon, Notice } from '../components/ui.tsx'
import { GROUPS } from '../content/problems/index.ts'
import { drillsOf } from '../drills.ts'
import { useT } from '../i18n.tsx'
import { byWeakness } from '../weakness.ts'

const PARTS = [
  { kind: 'code', name: 'Задачи по кодингу|Coding problems|코딩 문제', category: 'coding' },
  { kind: 'design', name: 'System design|System design|시스템 설계', category: 'system_design' },
  { kind: 'stories', name: 'Истории|Stories|이야기', category: 'behavioral' },
] as const

export default function Overview() {
  const { t } = useT()
  const notes = useApi<NoteState[]>('/notes'), mocks = useApi<MockSession[]>('/mocks')
  if (!notes.data && !notes.error) return <div className="waiting" aria-hidden="true"><span /><span /></div>
  const { drills, past } = drillsOf(notes.data ?? []), now = new Date().toISOString()
  const groups = byWeakness(GROUPS, notes.data ?? [])
  const finished = mocks.data?.filter(mock => mock.scorecard).length ?? 0
  return (
    <>
      <h1>{t('Тренировка|Practice|연습')}</h1>
      <p className="lead">{t('Четыре части интервью. В каждой видно, что дальше.|The four parts of an interview, each with its next step.|면접의 네 부분과 각각의 다음 단계입니다.')}</p>
      <Notice code={notes.error} />
      <div className="parts">
        {PARTS.map(({ kind, name, category }) => {
          const own = drills.filter(drill => drill.category === category), done = kind === 'stories' ? own.filter(drill => drill.status !== 'new').length : (notes.data ?? []).filter(note => note.kind === kind && progressOf(note) === 'solved').length
          const due = past.filter(drill => drill.category === category && drill.dueAt && drill.dueAt <= now), next = due[0] ?? own.find(drill => drill.status === 'new')
          return (
            <section key={kind}>
              <h2><a href={`#/practice/${kind}`}>{t(name)}</a></h2>
              <div className="course-progress"><b>{done} / {own.length}</b><span aria-hidden="true"><i style={{ width: `${(done / own.length) * 100}%` }} /></span></div>
              {next ? <p>{due.length ? t(`Пора повторить (${due.length}): |Time to review (${due.length}): |복습할 시간 (${due.length}): `) : t('Дальше: |Next: |다음: ')}<a href={next.href}>{t(next.title)}</a></p> : <p>{t('Новых больше нет. Повторения придут сами.|Nothing new is left. Reviews will come by themselves.|새로운 것은 없습니다. 복습은 때가 되면 나옵니다.')}</p>}
            </section>
          )
        })}
        <section>
          <h2><a href="#/practice/interviews">{t('Интервью с ИИ|AI interviews|AI 면접')}</a></h2>
          <div className="course-progress"><b>{t(`Пройдено: ${finished}|Finished: ${finished}|완료: ${finished}`)}</b></div>
          <p>{t('Дальше: |Next: |다음: ')}<a href="#/questions">{t('выбрать вопрос и ответить интервьюеру|pick a question and answer the interviewer|질문을 골라 면접관에게 답하기')}</a></p>
        </section>
      </div>
      <section className="techniques">
        <h2>{t('Приёмы в коде, слабые сверху|Coding techniques, weakest first|코딩 유형, 약한 것부터')}</h2>
        <ul>{groups.map(({ group, solved, failed }) => (
          <li key={group.id}><a href={`#/practice/code?group=${group.id}`}>
            <span><b>{t(group.name)}</b><small>{failed.length ? t(`Не вышло: |Did not work out: |못 푼 문제: `) + failed.map(problem => problem.title).join(', ') : solved === group.problems.length ? t('Всё решено|All solved|모두 풀었음') : solved ? t('Начато|Started|시작함') : t('Ещё не начато|Not started yet|아직 시작 전')}</small></span>
            <i className={failed.length ? 'weak' : ''} aria-hidden="true"><i style={{ width: `${(solved / group.problems.length) * 100}%` }} /></i>
            <span className="how-many">{solved} / {group.problems.length}</span>
          </a></li>
        ))}</ul>
        <a className="button secondary" href="#/practice/code/round"><Icon name="play" />{t('Пробный раунд: 45 минут, две задачи|Practice round: 45 minutes, two problems|모의 라운드: 45분, 두 문제')}</a>
      </section>
    </>
  )
}

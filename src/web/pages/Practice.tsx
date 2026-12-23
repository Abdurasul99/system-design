import { useEffect, useRef, useState } from 'react'
import type { MockSession } from '../../shared/types.ts'
import { api, errorCode, stream, useApi } from '../api.ts'
import { Company, formatDate, Icon, Missing, Notice, Rich } from '../components/ui.tsx'
import { playbookFor } from '../content/playbooks.ts'
import { useT } from '../i18n.tsx'

const VERDICT = {
  no_hire: 'Пока не готов|Not ready yet|아직 부족', borderline: 'На грани|Borderline|경계선', hire: 'Прошёл бы|Hire|합격 수준', strong_hire: 'Сильный ответ|Strong hire|우수',
}

export function PracticeList() {
  const { t, lang } = useT()
  const { data, error } = useApi<MockSession[]>('/mocks')
  return (
    <>
      <div className="band">
      <h1>{t('Тренировки|Mock interviews|모의 면접')}</h1>
      <p className="lead">{t('ИИ ведёт интервью как настоящий инженер: задаёт вопросы, спорит, просит числа. В конце ставит оценку и говорит, что исправить.|The AI runs a realistic interview: it asks questions, pushes back and wants numbers. At the end it scores you and tells you what to fix.|AI가 실제 면접관처럼 질문하고 반박하며 수치를 요구합니다. 끝나면 점수와 개선점을 알려줍니다.')}</p>
      </div>
      <Notice code={error} />
      {data?.length === 0 && <p className="empty action">{t('Тренировок ещё нет. Выбери вопрос и нажми «Начать интервью».|No sessions yet. Pick a question and press “Start the interview.”|아직 기록이 없습니다. 질문을 고르고 "면접 시작" 버튼을 누르세요.')} <a className="button primary" href="#/questions">{t('Открыть вопросы|Browse questions|질문 열기')}</a></p>}
      <div className="cards">
        {data?.map(mock => (
          <a key={mock.id} className="card" href={`#/practice/${mock.id}`}>
            <span className="card-top"><Company name={mock.question.company} />{mock.scorecard ? <span className={`status ${mock.scorecard.verdict.includes('strong') || mock.scorecard.verdict === 'hire' ? 'ready' : 'learning'}`}>{t(VERDICT[mock.scorecard.verdict])}</span> : <span className="status">{t('Не закончено|Unfinished|진행 중')}</span>}</span>
            <strong>{mock.question.title}</strong><span className="card-meta"><span>{formatDate(mock.startedAt, lang)}</span></span>
          </a>
        ))}
      </div>
    </>
  )
}

function Clock({ since }: { since: string }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const seconds = Math.max(0, Math.floor((now - Date.parse(since)) / 1000))
  const minutes = Math.floor(seconds / 60)
  return <time className={minutes >= 45 ? 'clock late' : 'clock'}>{minutes}:{String(seconds % 60).padStart(2, '0')} / 45:00</time>
}

export function Mock({ id }: { id: string }) {
  const { t } = useT()
  const { data: mock, error, reload } = useApi<MockSession>(`/mocks/${id}`)
  const draftKey = `lab-draft-${id}`
  const [draft, setDraft] = useState(() => localStorage.getItem(draftKey) ?? '')
  const [pending, setPending] = useState<{ question: string; reply: string } | null>(null)
  const [scoring, setScoring] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const edit = (value: string) => { setDraft(value); localStorage.setItem(draftKey, value) }
  const count = mock?.messages.length ?? 0
  const talking = Boolean(mock && !mock.scorecard && (count > 1 || pending))
  // A finished interview opens at the score, a new one at the task.
  useEffect(() => { if (talking) bottom.current?.scrollIntoView({ block: 'end' }); else scrollTo(0, 0) }, [talking, count, pending?.reply])
  // The streamed copy is removed only after the saved messages have arrived.
  useEffect(() => { setPending(null) }, [count])
  if (error === 'not_found') return <Missing href="#/practice" label="Открыть тренировки|Go to mock interviews|모의 면접 열기" />
  if (error) return <Notice code={error} />
  if (!mock) return null
  const playbook = playbookFor(mock.question.category)
  const busy = pending !== null || scoring

  async function send(content: string) {
    if (!content.trim() || busy) return
    setFailure(null)
    setPending({ question: content, reply: '' })
    try {
      let problem: string | null = 'unavailable'
      await stream<{ type: string; text?: string; error?: string }>('POST', `/mocks/${id}/messages`, event => {
        if (event.type === 'text') setPending(current => current && { ...current, reply: current.reply + event.text })
        if (event.type === 'done') problem = null
        if (event.type === 'error') problem = event.error ?? 'failed'
      }, { content })
      if (problem) { setFailure(problem); setPending(null); return }
      if (content === draft) edit('')
      reload()
    } catch (reason) { setFailure(errorCode(reason)); setPending(null) }
  }
  async function finish() {
    setScoring(true)
    setFailure(null)
    try { await api('POST', `/mocks/${id}/finish`); reload() } catch (reason) { setFailure(errorCode(reason)) } finally { setScoring(false) }
  }

  return (
    <div className="mock">
      <div>
        <a className="back" href={`#/questions/${mock.question.id}`}>← {t('К вопросу|Back to the question|질문으로')}</a>
        <div className="title-row"><h1>{mock.question.title}</h1>{!mock.finishedAt && <Clock since={mock.startedAt} />}</div>
        {mock.scorecard && <ScorecardView mock={mock} />}
        <div className="chat">
          {mock.messages.map((message, index) => <div key={index} className={`bubble ${message.role}`}><Rich text={message.content} /></div>)}
          {pending && <><div className="bubble user"><Rich text={pending.question} /></div><div className="bubble assistant">{pending.reply ? <Rich text={pending.reply} /> : <span className="typing">{t('Интервьюер думает…|The interviewer is thinking…|면접관이 생각 중…')}</span>}</div></>}
        </div>
        <Notice code={failure} />
        {!mock.scorecard && (
          <form className="composer" onSubmit={event => { event.preventDefault(); void send(draft) }}>
            <textarea value={draft} onChange={event => edit(event.target.value)} rows={3} maxLength={20_000} aria-label={t('Твой ответ|Your answer|답변')}
              placeholder={t('Отвечай так, как сказал бы вслух. Ctrl+Enter отправляет.|Answer as you would out loud. Ctrl+Enter sends.|실제로 말하듯 답하세요. Ctrl+Enter로 전송합니다.')}
              onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void send(draft) } }} />
            <div className="links">
              <button className="primary" disabled={busy || !draft.trim()}>{t('Ответить|Send|답변하기')}</button>
              <button type="button" className="secondary" disabled={busy} onClick={() => void send(t('Я застрял. Дай, пожалуйста, маленькую подсказку.|I am stuck. Please give me a small hint.|막혔습니다. 작은 힌트를 주세요.'))}>{t('Подсказка|Hint|힌트')}</button>
              <button type="button" className="secondary" disabled={busy || count < 2} onClick={finish}>{scoring ? t('Считаю оценку…|Scoring…|채점 중…') : t('Закончить и получить оценку|Finish and get my score|끝내고 평가받기')}</button>
            </div>
          </form>
        )}
        <div ref={bottom} className="chat-end" />
      </div>
      <aside className="panel">
        <h2>{t('Этапы|Stages|단계')}</h2>
        <ol>{playbook.flow.filter(stage => stage.outcome !== 'fail' || playbook.id !== 'behavioral').map(stage => <li key={stage.title}>{t(stage.title)}</li>)}</ol>
        <h2>{t('Проверь себя|Checklist|체크리스트')}</h2>
        {playbook.checklist.map(item => <label key={item} className="check"><input type="checkbox" />{t(item)}</label>)}
      </aside>
    </div>
  )
}

function ScorecardView({ mock }: { mock: MockSession }) {
  const { t } = useT()
  const card = mock.scorecard!
  return (
    <section className="scorecard panel">
      <h2>{t(VERDICT[card.verdict])}</h2>
      <p>{card.summary}</p>
      {card.scores.map(entry => (
        <div className="score" key={entry.skill}><b>{entry.skill}</b><span className="dots" role="img" aria-label={`${entry.score} / 4`}>{[1, 2, 3, 4].map(level => <i key={level} className={level <= entry.score ? `on s${entry.score}` : ''} />)}</span><span className="muted">{entry.evidence}</span></div>
      ))}
      {card.gaps.length > 0 && <><h3>{t('Что исправить|What to fix|개선할 점')}</h3><dl>{card.gaps.map(item => <div key={item.gap}><dt>{item.gap}</dt><dd>{item.fix}</dd></div>)}</dl></>}
      {card.strengths.length > 0 && <><h3>{t('Что получилось|What went well|잘한 점')}</h3><ul>{card.strengths.map(item => <li key={item}>{item}</li>)}</ul></>}
      <a className="button primary" href={`#/questions/${mock.question.id}`}><Icon name="book" />{t('Открыть разбор вопроса|Open the walkthrough|풀이 열기')}</a>
    </section>
  )
}

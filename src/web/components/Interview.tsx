// The parts of a coding interview before the code: questions about the task, the plan, time and memory. And the clock of the problem.
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import type { Clarified } from '../../shared/clarify.ts'
import type { CodeNote } from '../../shared/notes.ts'
import { api, errorCode } from '../api.ts'
import { COSTS, judgeCost, type CostVerdict } from '../code/cost.ts'
import { AI_AFTER_MINUTES, later, minutesToAi, newClock, readClock, shown, type Clock } from '../code/focus.ts'
import type { Problem } from '../code/problem.ts'
import { factsOf } from '../content/problems/facts.ts'
import { useT } from '../i18n.tsx'
import { readDraft, saveDraft } from '../progress.ts'
import { Icon, Notice } from './ui.tsx'

type Step = CodeNote['step']
export const STEP_NAMES: [Step, string][] = [['ask', 'Вопросы|Questions|질문'], ['plan', 'План|Plan|계획'], ['cost', 'Время и память|Time and memory|시간과 메모리'], ['code', 'Код|Code|코드']]
export const inMinutes = (minutes: number) => `ИИ через ${minutes} мин|AI in ${minutes} min|AI ${minutes}분 후`

/** Counts while the problem is open and goes on where it stopped. `idle`: solved earlier, so only the old time is shown. */
export function SolveClock({ id, attempt, over, idle, goal, onLeft }: { id: string; attempt: string; over: Clock['over']; idle: boolean; goal: number; onLeft: (minutes: number) => void }) {
  const { t } = useT()
  const name = `clock-${id}`
  const [clock, setClock] = useState(() => readClock(readDraft(name), attempt))
  const now = useRef(clock), told = useEffectEvent(onLeft)
  const keep = (next: Clock) => { now.current = next; saveDraft(name, JSON.stringify(next)); setClock(next) }
  const running = !idle && !clock.over && !over
  const count = useEffectEvent((passed: number) => keep(later(now.current, passed)))
  useEffect(() => {
    if (!running) return
    let last = Date.now()
    const step = () => { const moment = Date.now(); count(moment - last); last = moment }
    const timer = setInterval(step, 1000)
    return () => { clearInterval(timer); step() }
  }, [running])
  const finish = useEffectEvent((how: Clock['over']) => { if (how && !now.current.over) keep({ ...now.current, over: how }) })
  useEffect(() => { finish(over) }, [over])
  const left = idle || over ? 0 : minutesToAi(clock)
  useEffect(() => { told(left) }, [left])
  if (idle && clock.over !== 'solved') return null
  const late = clock.ms >= goal * 60_000 && !clock.over
  return (
    <div className="solve-clock">
      <time className={late ? 'clock late' : 'clock'} aria-label={t('Время на задачу|Time for the problem|문제 시간')}>{clock.over === 'solved' ? t(`Решено за ${shown(clock.ms)}|Solved in ${shown(clock.ms)}|${shown(clock.ms)} 만에 해결`) : `${shown(clock.ms)} / ${goal}:00`}</time>
      {running && clock.ms > 60_000 && <button className="link" onClick={() => keep(newClock(attempt))}>{t('Начать время заново|Restart the clock|시간 다시 시작')}</button>}
    </div>
  )
}

interface Part { problem: Problem; code: CodeNote; onChange: (part: Partial<CodeNote>) => void; onStep: (step: Step) => void }

export function Questions({ problem, code, onChange, onStep }: Part) {
  const { t, lang } = useT()
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  /** An answer that is not about the task is said, but not written down. */
  const [aside, setAside] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null), latest = useRef(code)
  useEffect(() => { latest.current = code }, [code])
  const facts = factsOf(problem.id), met = new Set(code.asked.flatMap(entry => entry.facts)).size
  /** Prepared answers exist in every language; only the words of the AI stay as they were written. */
  const inThisLanguage = (entry: CodeNote['asked'][number]) => { const known = entry.facts.map(index => facts[index]).filter(fact => fact !== undefined); return known.length ? known.map(fact => t(fact.answer)).join('\n') : entry.a }
  async function ask(event: FormEvent) {
    event.preventDefault()
    const q = question.trim()
    if (!q || asking) return
    setAsking(true); setAside(null); setFailure(null)
    try {
      const { about, facts: found, answer } = await api<Clarified>('POST', '/code/clarify', { id: problem.id, question: q, lang })
      if (about === 'task') onChange({ asked: [...latest.current.asked, { q, a: answer, facts: found }].slice(-40) })
      else setAside(answer)
      setQuestion('')
    } catch (error) { setFailure(errorCode(error)) }
    setAsking(false)
    field.current?.focus()
  }
  return (
    <section className="interview">
      <h2>{t('Спроси интервьюера|Ask the interviewer|면접관에게 질문하기')}</h2>
      <p className="muted">{t('Он ответит на любой вопрос об условии: длина входа, значения, крайние случаи. Решение не подскажет.|Any question about the task gets an answer: length of the input, values, edge cases. The solution is up to you.|입력의 길이, 값의 범위, 예외 상황 등 문제 조건은 무엇이든 답합니다. 풀이는 알려 주지 않습니다.')}</p>
      <div aria-live="polite">
        {code.asked.length > 0 && <dl className="talk">{code.asked.map((entry, index) => <div key={index}><dt>{entry.q}</dt><dd>{inThisLanguage(entry)}</dd></div>)}</dl>}
        {aside && <p className="talk-aside">{aside}</p>}
      </div>
      <form className="talk-form" onSubmit={event => void ask(event)}>
        <input ref={field} value={question} maxLength={500} onChange={event => setQuestion(event.target.value)} aria-label={t('Вопрос интервьюеру|Question to the interviewer|면접관에게 할 질문')} placeholder={t('Например: вход может быть пустым?|For example: can the input be empty?|예: 입력이 비어 있을 수 있나요?')} />
        <button className="secondary" disabled={asking || !question.trim()}>{asking ? t('Думает…|Thinking…|생각 중…') : t('Спросить|Ask|질문')}</button>
      </form>
      <Notice code={failure} />
      <div className="links">
        <button className="primary" onClick={() => onStep('plan')}>{t('Дальше: план|Next: the plan|다음: 계획')}<Icon name="next" /></button>
        <span className="muted">{t(`Важных вопросов задано: ${met} из ${facts.length}|Questions worth asking: ${met} of ${facts.length}|꼭 필요한 질문: ${facts.length}개 중 ${met}개`)}</span>
      </div>
    </section>
  )
}

export function Plan({ problem, code, onChange, onStep }: Part) {
  const { t } = useT()
  const met = new Set(code.asked.flatMap(entry => entry.facts)), missed = factsOf(problem.id).filter((_, index) => !met.has(index))
  return (
    <section className="interview">
      <h2>{t('Расскажи план|Tell your plan|계획 말하기')}</h2>
      <p className="muted">{t('Коротко, как вслух: какой приём и почему, шаги по порядку, что будет на крайних случаях.|Briefly, as if aloud: which technique and why, the steps in order, what happens in the edge cases.|소리 내어 말하듯 짧게: 어떤 기법을 왜 쓰는지, 순서대로 단계, 예외 상황에서의 동작.')}</p>
      <textarea rows={7} maxLength={6000} value={code.plan} onChange={event => onChange({ plan: event.target.value })} aria-label={t('Твой план|Your plan|내 계획')} placeholder={t('1. Иду по массиву слева направо…|1. I walk the array from left to right…|1. 배열을 왼쪽에서 오른쪽으로…')} />
      {missed.length > 0
        ? <details><summary>{t(`Что ещё стоило спросить (${missed.length})|What else was worth asking (${missed.length})|더 물어볼 만했던 것 (${missed.length})`)}</summary>
            <dl className="talk">{missed.map(fact => <div key={fact.ask}><dt>{t(fact.ask)}</dt><dd>{t(fact.answer)}</dd></div>)}</dl></details>
        : <p className="talk-all"><Icon name="check" />{t('Ты спросил всё важное.|You asked everything that matters.|중요한 것을 모두 물어봤습니다.')}</p>}
      <div className="links"><button className="primary" onClick={() => onStep('cost')}>{t('Дальше: время и память|Next: time and memory|다음: 시간과 메모리')}<Icon name="next" /></button></div>
    </section>
  )
}

const TIME: Record<CostVerdict, string> = {
  same: 'Как у лучшего решения.|Same as the best solution.|최적 풀이와 같습니다.',
  near: 'Почти. Здесь несколько размеров, назови их все.|Close. There are several sizes here, name them all.|거의 맞습니다. 여기에는 크기가 여러 개이니 모두 말해 보세요.',
  slower: 'Сработает, но можно быстрее. Поищи, какая работа повторяется.|It works, but it can be faster. Look for work that is repeated.|동작하지만 더 빠르게 할 수 있습니다. 반복되는 일을 찾아보세요.',
  less: 'Слишком оптимистично. Представь худший случай.|Too optimistic. Think of the worst case.|너무 낙관적입니다. 최악의 경우를 생각해 보세요.',
  unknown: 'Запомнил. Сравнишь с лучшим, когда решишь.|Noted. Compare it with the best one once you have solved it.|기록했습니다. 푼 뒤에 최적 풀이와 비교하세요.',
}
const MEMORY: Record<CostVerdict, string> = {
  ...TIME, slower: 'Хватит и меньшей памяти.|Less memory is enough.|더 적은 메모리로도 됩니다.',
}
const LESS_FOR_SLOW = 'Меньше, чем у самого быстрого решения. Для более медленного это возможно.|Less than the fastest solution needs. A slower one can manage with it.|가장 빠른 풀이보다 적습니다. 더 느린 풀이라면 가능합니다.'

function Pick({ label, value, verdict, tone, onChange }: { label: string; value: string; verdict: string | null; tone: CostVerdict | null; onChange: (value: string) => void }) {
  const { t } = useT()
  const own = (COSTS as readonly string[]).includes(value) ? '' : value
  return (
    <fieldset className="cost-pick">
      <legend>{label}</legend>
      <div>
        {COSTS.map(cost => <button key={cost} type="button" aria-pressed={cost === value} onClick={() => onChange(cost === value ? '' : cost)}>{cost}</button>)}
        <input value={own} maxLength={60} onChange={event => onChange(event.target.value)} aria-label={`${label}: ${t('свой вариант|your own|직접 입력')}`} placeholder={t('или своё: O(n · k)|or your own: O(n · k)|직접 입력: O(n · k)')} />
      </div>
      <p className={tone ?? ''} aria-live="polite">{verdict && <><Icon name={tone === 'same' ? 'check' : 'next'} />{verdict}</>}</p>
    </fieldset>
  )
}

export function CostStep({ problem, code, onChange, onStep }: Part) {
  const { t } = useT()
  const time = code.time.trim() ? judgeCost(problem, 0, code.time) : null, memory = code.memory.trim() ? judgeCost(problem, 1, code.memory) : null
  return (
    <section className="interview">
      <h2>{t('Время и память|Time and memory|시간과 메모리')}</h2>
      <p className="muted">{t('Оцени свой план до кода. n: размер входа.|Judge your plan before you write code. n is the size of the input.|코드를 쓰기 전에 계획을 평가하세요. n은 입력의 크기입니다.')}</p>
      <Pick label={t('Время|Time|시간')} value={code.time} tone={time} verdict={time && t(TIME[time])} onChange={value => onChange({ time: value })} />
      <Pick label={t('Дополнительная память|Extra memory|추가 메모리')} value={code.memory} tone={memory} verdict={memory && t(memory === 'less' && time !== 'same' && time !== 'near' ? LESS_FOR_SLOW : MEMORY[memory])} onChange={value => onChange({ memory: value })} />
      <div className="links"><button className="primary" onClick={() => onStep('code')}>{t('Дальше: код|Next: the code|다음: 코드')}<Icon name="next" /></button></div>
    </section>
  )
}

/** The plan stays within reach while the code is written. */
export function MyPlan({ code }: { code: CodeNote }) {
  const { t } = useT()
  if (!code.plan.trim() && !code.time.trim() && !code.memory.trim()) return null
  return (
    <details className="my-plan"><summary>{t('Мой план|My plan|내 계획')}</summary>
      {code.plan.trim() && <p>{code.plan}</p>}
      {(code.time || code.memory) && <p>{t('Время|Time|시간')}: <b>{code.time || '?'}</b>, {t('память|memory|메모리')}: <b>{code.memory || '?'}</b></p>}
    </details>
  )
}

export const LOCK_NOTE = `Первые ${AI_AFTER_MINUTES} минут думаешь сам. Потом можно спросить ИИ.|You think on your own for the first ${AI_AFTER_MINUTES} minutes. Then you can ask the AI.|처음 ${AI_AFTER_MINUTES}분은 스스로 생각하세요. 그다음 AI에게 물어볼 수 있습니다.`

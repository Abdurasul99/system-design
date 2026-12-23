import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Drawing } from '../../shared/scene.ts'
import type { ChatMessage, ChatState } from '../../shared/types.ts'
import { api, errorCode, stream } from '../api.ts'
import type { IconName } from '../content/movie.ts'
import { useT } from '../i18n.tsx'
import { DrawingPlayer, useMedia } from './Movie.tsx'
import { Picture } from './pictures.tsx'
import { AskContext } from './players.tsx'
import { Icon, Notice, Rich, Strip } from './ui.tsx'

type Event = { type: 'text'; text: string } | { type: 'looking' } | { type: 'drawing'; drawing: Drawing; done: boolean } | { type: 'done' } | { type: 'error'; error: string }

/** `small`: a window in the corner. `studio`: the conversation next to a large canvas. */
export type ChatMode = 'closed' | 'small' | 'studio'

const IDEAS = [
  'Какие паттерны чаще всего спрашивают в Amazon?|Which patterns does Amazon ask most?|Amazon은 어떤 패턴을 가장 자주 물어보나요?',
  'Нарисуй, как работает кэш|Draw how a cache works|캐시가 어떻게 동작하는지 그려줘',
  'Дай свежую задачу на графы|Give me a recent graph problem|최근 그래프 문제 하나 줘',
  'Как спроектировать сокращатель ссылок?|How do I design a URL shortener?|URL 단축기는 어떻게 설계하나요?',
]
const QUESTION_IDEAS = [
  'Объясни этот вопрос простыми словами|Explain this question in plain words|이 질문을 쉽게 설명해 줘',
  'Нарисуй решение этого вопроса|Draw the solution to this question|이 질문의 풀이를 그려줘',
  'Какие похожие вопросы есть в базе?|Are there similar questions in the database?|비슷한 질문이 있나요?',
]
/** What to draw on an empty canvas. */
const TOPICS: [IconName, string][] = [
  ['cache', 'Кэш|Cache|캐시'], ['queue', 'Очередь сообщений|Message queue|메시지 큐'], ['balancer', 'Балансировщик|Load balancer|로드 밸런서'], ['shield', 'Rate limiter'],
  ['globe', 'CDN'], ['db', 'Шардирование|Sharding|샤딩'], ['page', 'Сокращатель ссылок|URL shortener|URL 단축기'], ['bell', 'Уведомления|Notifications|알림 시스템'],
  ['search', 'Бинарный поиск|Binary search|이진 탐색'], ['key', 'LRU cache'], ['chart', 'Поиск в ширину (BFS)|Breadth-first search (BFS)|너비 우선 탐색(BFS)'], ['clock', 'Скользящее окно|Sliding window|슬라이딩 윈도우'],
]
type Wish = [label: string, message: string]
const SIMPLER: Wish = ['Проще|Simpler|더 쉽게', 'Нарисуй проще: меньше частей и простые числа|Draw it more simply: fewer parts and small numbers|더 쉽게 그려줘: 구성 요소는 적게, 숫자는 간단하게']
const TEST: Wish = ['Проверь меня|Test me|나를 테스트해 줘', 'Проверь, понял ли я: задавай по одному вопросу|Check that I understood: ask me one question at a time|내가 이해했는지 한 번에 하나씩 질문해 줘']
const SYSTEM_WISHES: Wish[] = [
  SIMPLER,
  ['Подробнее|More detail|더 자세히', 'Нарисуй подробнее: что ещё есть в настоящей системе?|Draw it in more detail: what else does a real system have?|더 자세히 그려줘: 실제 시스템에는 무엇이 더 있어?'],
  ['Покажи аварию|Show a failure|장애 보여줘', 'Нарисуй, что будет при аварии и как система восстановится|Draw what happens in a failure and how the system recovers|장애가 나면 어떻게 되고 어떻게 복구되는지 그려줘'],
  ['Нагрузка ×10|Load ×10|부하 10배', 'Нарисуй, что сломается первым, если нагрузка вырастет в 10 раз, и как это исправить|Draw what breaks first when the load grows tenfold and how to fix it|부하가 10배가 되면 무엇이 먼저 무너지고 어떻게 고치는지 그려줘'],
  TEST,
]
const ALGORITHM_WISHES: Wish[] = [
  SIMPLER,
  ['Другой пример|Another example|다른 예시', 'Нарисуй тот же алгоритм на другом примере|Draw the same algorithm with another example|같은 알고리즘을 다른 예시로 그려줘'],
  ['Покажи код|Show the code|코드 보여줘', 'Покажи код этого алгоритма на Python и его сложность|Show this algorithm in Python and explain its complexity|이 알고리즘의 Python 코드와 복잡도를 보여줘'],
  TEST,
]

/** A question sent from the page, together with the text the reader did not understand. */
export interface Asked { question: string; about: string }

interface Props { mode: ChatMode; setMode: (mode: ChatMode) => void; /** The question that is open on the page behind */ questionId: number | null; asked: Asked | null }
export function Chat({ mode, setMode, questionId, asked }: Props) {
  const { t, lang } = useT()
  const roomy = useMedia('(min-width: 1000px) and (min-height: 560px)')
  const phone = useMedia('(max-width: 700px)')
  const [state, setState] = useState<ChatState | null>(null)
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState<ChatMessage[] | null>(null)
  const [looking, setLooking] = useState(false)
  /** The drawing the AI is working on right now. */
  const [sketch, setSketch] = useState<Drawing | null>(null)
  /** The drawing chosen by hand; null is always the newest one. */
  const [picked, setPicked] = useState<number | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const request = useRef<AbortController | null>(null)
  // The canvas opens by itself for a drawing, until the reader has made the window small again.
  const keepSmall = useRef(false)
  const open = mode !== 'closed'
  const studio = mode === 'studio' && roomy

  const load = () => api<ChatState>('GET', '/chat').then(loaded => { setState(loaded); return loaded }, error => { setFailure(errorCode(error)); return null })
  useEffect(() => { if (open && !state) void load() }, [open])
  useEffect(() => { if (open) field.current?.focus({ preventScroll: true }) }, [open])
  useEffect(() => { if (mode === 'studio' && !roomy) setMode('small') }, [mode, roomy])
  useEffect(() => () => request.current?.abort(), [])
  const messages = [...(state?.messages ?? []), ...(pending ?? [])]
  const drawings = messages.flatMap(message => message.drawings)
  const shown = picked ?? drawings.length - 1
  const canvas = (picked === null ? sketch : null) ?? drawings[shown] ?? null
  // New text keeps the end in view, unless the reader has scrolled up.
  const following = useRef(true)
  useEffect(() => { if (following.current) list.current?.scrollTo(0, list.current.scrollHeight) })

  useEffect(() => { if (asked) void send(asked.question, asked.about) }, [asked])

  async function send(content: string, about = '') {
    if (!content.trim()) return
    if (pending) return setDraft(content)
    if (!state && !await load()) return
    const control = new AbortController()
    request.current = control
    following.current = true
    setFailure(null)
    setDraft('')
    const question: ChatMessage = { role: 'user', content: content.trim(), drawings: [] }
    let answer: ChatMessage = { role: 'assistant', content: '', drawings: [] }
    const show = (change: Partial<ChatMessage>) => { answer = { ...answer, ...change }; setLooking(false); setPending([question, answer]) }
    show({})
    let problem: string | null = 'unavailable'
    try {
      await stream<Event>('POST', '/chat', event => {
        if (event.type === 'text') show({ content: answer.content + event.text })
        if (event.type === 'looking') setLooking(true)
        if (event.type === 'drawing') {
          setPicked(null)
          setSketch(event.done ? null : event.drawing)
          if (event.done) show({ drawings: [...answer.drawings, event.drawing] })
          if (roomy && !keepSmall.current) setMode('studio')
        }
        if (event.type === 'done') problem = null
        if (event.type === 'error') problem = event.error
      }, { content: question.content, lang, questionId, about, drawing: Math.max(0, drawings.length - 1 - shown) }, control.signal)
    } catch (error) { problem = control.signal.aborted ? null : errorCode(error) }
    if (control.signal.aborted) return
    if (problem) { setFailure(problem); setDraft(question.content) }
    else setState(current => current && { ...current, messages: [...current.messages, question, answer] })
    setSketch(null)
    setLooking(false)
    setPending(null)
  }
  async function clear() {
    setFailure(null)
    try {
      await api('POST', '/chat/clear')
      setState(current => current && { ...current, messages: [] })
      setPicked(null)
    } catch (error) { setFailure(errorCode(error)) }
    field.current?.focus()
  }
  const resize = () => { keepSmall.current = mode === 'studio'; setMode(mode === 'studio' ? 'small' : 'studio') }
  const aboutPart = (name: string) => void send(t(`Расскажи про «${name}» на этой схеме: зачем он нужен и что будет, если он сломается?|Tell me about “${name}” in this drawing: why is it there, and what happens if it breaks?|이 그림의 "${name}"에 대해 알려줘: 왜 필요하고, 고장 나면 어떻게 돼?`))
  const busy = pending !== null
  const wishes = canvas && (canvas.scene ? SYSTEM_WISHES : ALGORITHM_WISHES)
  const chips = (entries: Wish[]) => <div className="wishes">{entries.map(([label, message]) => <button key={label} disabled={busy} onClick={() => void send(t(message))}>{t(label)}</button>)}</div>

  if (!open) return null
  let count = -1
  return (
    <section className={studio ? 'helper studio' : 'helper'} role="dialog" aria-label={t('Помощник|Assistant|도우미')} onKeyDown={event => { if (event.key === 'Escape') setMode('closed') }}>
      <div className="helper-talk">
        <div className="helper-bar">
          <h2><Icon name="spark" />{t('Помощник|Assistant|도우미')}</h2>
          {messages.length > 0 && !busy && <button className="link" onClick={clear}>{t('Начать заново|Start over|새로 시작')}</button>}
          {roomy && !studio && <button className="square" aria-label={t('Открыть большой холст|Open the large canvas|큰 캔버스 열기')} onClick={resize}><Icon name="wide" /></button>}
          {!studio && <button className="square" aria-label={t('Закрыть|Close|닫기')} onClick={() => setMode('closed')}><Icon name="close" /></button>}
        </div>
        <div className="helper-list" ref={list} tabIndex={0} aria-label={t('Сообщения|Messages|메시지')} aria-live="polite" aria-busy={busy}
          onScroll={event => { const box = event.currentTarget; following.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60 }}
          // The page behind has to be seen after a link to it was followed.
          onClick={event => { if (!(event.target as Element).closest('a[href^="#"]')) return; if (phone) setMode('closed'); else if (studio) resize() }}>
          {state && messages.length === 0 && (
            <div className="helper-start">
              <p>{t('Найду, что спрашивают компании, и нарисую, как всё устроено.|I look up what companies ask and draw how things work.|회사들이 무엇을 묻는지 찾고, 어떻게 동작하는지 그려 드립니다.')}</p>
              {(questionId ? QUESTION_IDEAS : IDEAS).map(idea => <button key={idea} disabled={!state.configured} onClick={() => void send(t(idea))}>{t(idea)}</button>)}
            </div>
          )}
          {messages.map((message, index) => (
            <div key={index} className={`bubble ${message.role}`}>
              {message.drawings.map(drawing => {
                const position = ++count
                return studio
                  ? <button key={position} className="drawing-card" aria-pressed={!sketch && position === shown} onClick={() => setPicked(position)}>
                    <Picture name={drawing.scene?.parts[1]?.picture ?? 'chart'} /><span><b>{drawing.title}</b><span>{t('Шагов|Steps|단계')}: {drawing.scene?.steps.length ?? drawing.frames.length}</span></span>
                  </button>
                  : <DrawingPlayer key={position} drawing={drawing} />
              })}
              {busy && index === messages.length - 1 && sketch && !studio && <DrawingPlayer drawing={sketch} more />}
              {message.content && <Rich text={message.content} />}
              {busy && index === messages.length - 1 && (sketch || !message.content) && (
                <span className="typing">{sketch ? t('Рисую на холсте…|Drawing on the canvas…|캔버스에 그리는 중…') : looking ? t('Ищу в базе вопросов…|Looking through the questions…|질문을 찾는 중…') : message.drawings.length ? t('Дописываю…|Finishing…|마무리 중…') : t('Думаю…|Thinking…|생각 중…')}</span>
              )}
            </div>
          ))}
          {!studio && !busy && wishes && messages.at(-1)?.drawings.length ? chips(wishes) : null}
          {state && !state.configured && <Notice code="no_key" />}
          <Notice code={failure} />
        </div>
        <form className="helper-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void send(draft) }}>
          <textarea ref={field} rows={1} maxLength={4000} value={draft} aria-label={t('Вопрос помощнику|Question for the assistant|도우미에게 질문')} placeholder={t('Что найти или нарисовать?|What should I find or draw?|무엇을 찾거나 그려 드릴까요?')}
            onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(draft) } }} />
          <button className="primary" aria-label={t('Отправить|Send|보내기')} disabled={!draft.trim() || busy || !state?.configured}><Icon name="send" /></button>
        </form>
        {state && <p className="helper-note">{t(`Отвечает ${state.provider}: может ошибаться. Личные данные сюда не пиши.|Answers come from ${state.provider} and can be wrong. Do not enter personal data.|${state.provider}가 답하며 틀릴 수 있습니다. 개인정보는 입력하지 마세요.`)}</p>}
      </div>
      {studio && (
        <div className="canvas">
          <div className="canvas-bar">
            {drawings.length > 1
              ? <Strip group className="canvas-tabs" label={t('Рисунки|Drawings|그림')}>{drawings.map((drawing, index) => <button key={index} aria-pressed={!(sketch && picked === null) && index === shown} onClick={() => setPicked(index)}>{drawing.title}</button>)}</Strip>
              : <h2 className="canvas-tabs">{canvas?.title}</h2>}
            <button className="square" aria-label={t('Уменьшить окно|Shrink the window|창 줄이기')} onClick={resize}><Icon name="wide" /></button>
            <button className="square" aria-label={t('Закрыть|Close|닫기')} onClick={() => setMode('closed')}><Icon name="close" /></button>
          </div>
          <div className="canvas-area" tabIndex={0} aria-label={t('Холст|Canvas|캔버스')} role="region">
            {canvas ? (
              <div className="canvas-sheet">
                <AskContext value={(question, about) => void send(question, about)}>
                  <DrawingPlayer key={canvas === sketch ? drawings.length : shown} drawing={canvas} more={canvas === sketch} {...(busy ? {} : { onPick: aboutPart })} />
                </AskContext>
                {canvas !== sketch && wishes && (
                  <div className="canvas-asks">
                    {chips(wishes)}
                    {canvas.scene && <div className="wishes parts"><span>{t('Расскажи про|Tell me about|이것이 궁금해요')}</span>{canvas.scene.parts.map(part => <button key={part.id} disabled={busy} onClick={() => aboutPart(part.name)}><Picture name={part.picture} />{part.name}</button>)}</div>}
                  </div>
                )}
              </div>
            ) : (
              <div className="canvas-start">
                <h2>{busy ? t('Придумываю рисунок…|Planning the drawing…|그림을 구상하는 중…') : t('Что нарисовать?|What should I draw?|무엇을 그려 드릴까요?')}</h2>
                {!busy && <div>{TOPICS.map(([picture, name]) => <button key={name} disabled={!state?.configured} onClick={() => void send(t(`Нарисуй и объясни: ${t(name)}|Draw and explain: ${t(name)}|그려서 설명해 줘: ${t(name)}`))}><Picture name={picture} />{t(name)}</button>)}</div>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

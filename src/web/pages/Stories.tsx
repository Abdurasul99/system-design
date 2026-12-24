import { useEffect, useRef, useState } from 'react'
import { isDue, NOTES, type NoteBody, type Note } from '../../shared/notes.ts'
import { checkStory, EMPTY_STORY, LONGEST, PARTS, secondsToSay, SHORTEST, THEME_IDS, type Check, type Part, type Story, type StoryIdea, type StoryReview, type Theme } from '../../shared/story.ts'
import { api, errorCode, useApi } from '../api.ts'
import { Saved } from '../components/practice.tsx'
import { Icon, Missing, Notice } from '../components/ui.tsx'
import { PREPARED, THEME_INFO, themeInfo, type Prepared } from '../content/behavioral.ts'
import { useT } from '../i18n.tsx'
import { useNote } from '../notes.ts'
import { readDraft, saveDraft } from '../progress.ts'

type StoryNote = Note<Story>
type AnswerNote = Note<NoteBody<'answer'>>

const HOME = '#/practice/stories'
const KEY = /^s-[0-9a-f]{8}$/
const newKey = () => `s-${crypto.randomUUID().slice(0, 8)}`
const newStory = (theme: Theme) => `${HOME}/${newKey()}?theme=${theme}`
const isTheme = (text: string | null): text is Theme => text !== null && (THEME_IDS as string[]).includes(text)
const isComplete = (story: Story) => PARTS.every(part => story[part].trim())
const spoken = (story: Story) => PARTS.map(part => story[part].trim()).filter(Boolean).join('\n\n')
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`

const PART: Record<Part, { name: string; hint: string }> = {
  situation: { name: 'Ситуация|Situation|상황', hint: 'Где это было и что шло не так? Одна-две фразы, без истории компании.|Where was it and what was going wrong? One or two sentences, without the history of the company.|어디서 무엇이 문제였나요? 회사 소개 없이 한두 문장으로.' },
  task: { name: 'Твоя задача|Your task|내 역할', hint: 'За что отвечал лично ты? Какой был срок или цель?|What were you personally responsible for? What was the goal or the deadline?|본인이 맡은 책임은? 목표나 기한은?' },
  action: { name: 'Что ты сделал|What you did|내가 한 일', hint: 'По шагам и от первого лица. Почему именно так и от чего ты отказался? Это самая длинная часть.|Step by step, in the first person. Why this way, and what did you reject? This is the longest part.|1인칭으로 단계별로. 왜 그렇게 했고 무엇을 포기했나요? 가장 긴 부분입니다.' },
  result: { name: 'Итог|Result|결과', hint: 'Что изменилось? Лучше число: было и стало.|What changed? Best with a number: before and after.|무엇이 달라졌나요? 전후 숫자가 있으면 가장 좋습니다.' },
  lesson: { name: 'Что понял|What you learned|배운 점', hint: 'Что ты с тех пор делаешь иначе?|What have you done differently since?|그 뒤로 무엇을 다르게 하나요?' },
}

export default function Stories({ item, params }: { item: string | undefined; params: URLSearchParams }) {
  const stories = useApi<StoryNote[]>('/notes/story'), answers = useApi<AnswerNote[]>('/notes/answer')
  if (item === 'new') return <NewStory theme={params.get('theme')} />
  if (item && item !== 'rehearse' && !KEY.test(item)) return <Missing href={HOME} label="Все истории|All stories|모든 이야기" />
  // Without the server the page still works; what is written stays in the browser.
  if ((!stories.data && !stories.error) || (!answers.data && !answers.error)) return <div className="waiting" aria-hidden="true"><span /><span /></div>
  const own = (stories.data ?? []).map(note => ({ ...note, body: NOTES.story.parse(note.body) }))
  const theme = params.get('theme')
  if (item === 'rehearse') return <Rehearse key={params.toString()} stories={own} answers={answers.data ?? []} params={params} />
  if (item) return <Editor key={item} id={item} stored={own.find(note => note.key === item)} theme={isTheme(theme) ? theme : null} />
  return <Bank stories={own} answers={answers.data ?? []} error={stories.error ?? answers.error} />
}

/** A link that begins a story, for example from the plan of the day. The address gets the key of the story, so a reload finds it again. */
function NewStory({ theme }: { theme: string | null }) {
  useEffect(() => { location.replace(isTheme(theme) ? newStory(theme) : HOME) }, [theme])
  return null
}

// ---- The bank ----

function Bank({ stories, answers, error }: { stories: StoryNote[]; answers: AnswerNote[]; error: string | null }) {
  const { t } = useT()
  const about = (theme: Theme) => stories.filter(note => note.body.themes.includes(theme))
  const covered = THEME_INFO.filter(({ id }) => about(id).some(note => isComplete(note.body)))
  const due = stories.find(note => isDue(note)), unfinished = stories.find(note => !isComplete(note.body)), open = THEME_INFO.find(({ id }) => !about(id).length)
  const [next] = useState(() => (open ? newStory(open.id) : `${HOME}/rehearse`))
  const step = due ? { text: 'Пора рассказать ещё раз: |Time to tell it again: |다시 말해 볼 시간: ', name: title(due.body, t), href: `${HOME}/rehearse?story=${due.key}`, label: 'Рассказать вслух|Tell it aloud|소리 내어 말하기' }
    : unfinished ? { text: 'Допиши историю: |Finish the story: |이야기 완성하기: ', name: title(unfinished.body, t), href: `${HOME}/${unfinished.key}`, label: 'Продолжить|Continue|이어서 쓰기' }
      : open ? { text: 'Следующая тема: |Next theme: |다음 주제: ', name: t(open.name), href: next, label: 'Написать историю|Write the story|이야기 쓰기' }
        : { text: 'Все темы закрыты. |All themes are covered. |모든 주제를 준비했습니다. ', name: t('Теперь тренируйся вслух|Now practise aloud|이제 소리 내어 연습하세요'), href: next, label: 'Начать репетицию|Start a rehearsal|연습 시작' }
  return (
    <>
      <h1>{t('Истории для behavioral-интервью|Stories for behavioral interviews|인성 면접용 이야기')}</h1>
      <p className="lead">{t('Здесь спрашивают не о коде, а о том, как ты работал. Пять-шесть своих историй закрывают почти любой вопрос: запиши их, проверь и расскажи вслух.|These interviews are not about code but about how you have worked. Five or six stories of your own answer almost any question: write them down, check them and tell them aloud.|코드가 아니라 일한 방식을 묻는 면접입니다. 내 이야기 대여섯 개면 거의 모든 질문에 답할 수 있습니다. 적고, 점검하고, 소리 내어 말해 보세요.')}</p>
      <Notice code={error} />
      <div className="course-progress"><b>{covered.length} / {THEME_INFO.length}</b><span role="img" aria-label={t(`Закрыто тем: ${covered.length} из ${THEME_INFO.length}|Themes covered: ${covered.length} of ${THEME_INFO.length}|준비한 주제: ${THEME_INFO.length}개 중 ${covered.length}개`)}><i style={{ width: `${(covered.length / THEME_INFO.length) * 100}%` }} /></span></div>
      <div className="empty action next-up"><span>{t(step.text)}<b>{step.name}</b></span><a className="button primary" href={step.href}><Icon name={due || !open ? 'play' : 'next'} />{t(step.label)}</a></div>

      <section className="bank">
        <div className="course-side"><h2>{t('Мои истории|My stories|내 이야기')}</h2><p>{t('Одна история может отвечать на несколько тем.|One story can answer several themes.|이야기 하나로 여러 주제에 답할 수 있습니다.')}</p></div>
        <div>
          {stories.length > 0 && <ul className="story-cards">{stories.map(note => <Card key={note.key} note={note} />)}</ul>}
          <Ideas used={stories} />
        </div>
      </section>

      <section className="bank">
        <div className="course-side"><h2>{t('О чём спрашивают|What they ask about|자주 묻는 주제')}</h2><p>{t('Двенадцать тем. Вопросы звучат по-разному, а проверяют одно и то же.|Twelve themes. The questions sound different but test the same things.|열두 가지 주제. 질문은 달라도 확인하는 것은 같습니다.')}</p></div>
        <div className="themes">{THEME_INFO.map(info => {
          const own = about(info.id), done = covered.includes(info)
          return (
            <details key={info.id} className={done ? 'finished' : ''}>
              <summary><span className="station">{done && <Icon name="check" />}</span><span>{t(info.name)}{done && <span className="sr-only"> {t('(готово)|(ready)|(준비됨)')}</span>}</span></summary>
              <div>
                <ul className="asks">{info.asks.map(ask => <li key={ask}>{t(ask)}</li>)}</ul>
                <dl className="advice">
                  <div><dt>{t('Что хотят увидеть|What they look for|확인하는 것')}</dt><dd>{t(info.checks)}</dd></div>
                  <div><dt>{t('Ловушка|The trap|함정')}</dt><dd>{t(info.trap)}</dd></div>
                  <div><dt>{t('Спросят следом|They will ask next|이어지는 질문')}</dt><dd>{info.next.map(ask => t(ask)).join(' ')}</dd></div>
                  <div><dt>{t('Как вспомнить|How to recall one|떠올리는 방법')}</dt><dd>{t(info.recall)}</dd></div>
                </dl>
                <div className="links">
                  {own.map(note => <a key={note.key} href={`${HOME}/${note.key}`}>{title(note.body, t)}</a>)}
                  <button className="secondary" onClick={() => { location.hash = newStory(info.id) }}>{t('Написать историю|Write a story|이야기 쓰기')}</button>
                  <a href={`${HOME}/rehearse?theme=${info.id}`}>{t('Ответить вслух|Answer aloud|소리 내어 답하기')}</a>
                </div>
              </div>
            </details>
          )
        })}</div>
      </section>

      <section className="bank">
        <div className="course-side"><h2>{t('Спросят почти наверняка|Almost certain questions|거의 확실한 질문')}</h2><p>{t('Эти ответы готовят заранее. Пиши тезисами: заученный текст слышно.|Prepare these answers in advance. Write key points: a memorised text is easy to hear.|미리 준비하는 답입니다. 핵심만 적으세요. 외운 글은 티가 납니다.')}</p></div>
        <div className="themes">{PREPARED.map(entry => <Answer key={entry.id} of={entry} stored={answers.find(note => note.key === entry.id)} />)}</div>
      </section>
    </>
  )
}
const title = (story: Story, t: (text: string) => string) => story.title.trim() || t('Без названия|Untitled|제목 없음')

function Card({ note }: { note: StoryNote }) {
  const { t } = useT()
  const { body } = note, seconds = secondsToSay(spoken(body))
  const remarks = checkStory(body).filter(check => !check.ok && check.id !== 'complete').length
  return (
    <li>
      <a href={`${HOME}/${note.key}`}>{title(body, t)}</a>
      {body.themes.length > 0 && <p>{body.themes.map(id => t(themeInfo(id).name)).join(', ')}</p>}
      <p className="meta">
        <span className={`grade${!isComplete(body) || remarks ? ' medium' : ''}`}>{!isComplete(body) ? t('не дописана|not finished|미완성') : remarks ? t(`замечаний: ${remarks}|to improve: ${remarks}|개선할 점 ${remarks}개`) : t('готова|ready|준비됨')}</span>
        {seconds > 0 && <span>{clock(seconds)} {t('вслух|aloud|분량')}</span>}
        {isDue(note) && <span>{t('пора повторить|time to repeat|복습할 시간')}</span>}
      </p>
    </li>
  )
}

/** Events of the CV that are worth a story. They stay in the browser, so nobody has to ask twice. */
function Ideas({ used }: { used: StoryNote[] }) {
  const { t, lang } = useT()
  const [ideas, setIdeas] = useState<StoryIdea[] | null>(() => { try { return JSON.parse(readDraft('story-ideas') ?? 'null') as StoryIdea[] | null } catch { return null } })
  const [state, setState] = useState<'idle' | 'busy' | string>('idle')
  const find = async () => {
    setState('busy')
    try {
      const found = await api<StoryIdea[]>('POST', '/stories/ideas', { lang })
      setIdeas(found)
      saveDraft('story-ideas', JSON.stringify(found))
      setState('idle')
    } catch (problem) { setState(errorCode(problem)) }
  }
  const write = async (idea: StoryIdea) => {
    const key = newKey()
    try { await api('PUT', `/notes/story/${key}`, { ...EMPTY_STORY, title: idea.title, themes: idea.themes, ask: idea.ask } satisfies Story); location.hash = `${HOME}/${key}` } catch (problem) { setState(errorCode(problem)) }
  }
  const left = ideas?.filter(idea => !used.some(note => note.body.ask === idea.ask))
  return (
    <div className="ideas">
      <div className="links">
        <button className="secondary" disabled={state === 'busy'} onClick={find}><Icon name="spark" />{state === 'busy' ? t('Читаю резюме…|Reading your CV…|이력서를 읽는 중…') : ideas ? t('Поискать ещё раз|Look again|다시 찾기') : t('Найти истории в моём резюме|Find stories in my CV|내 이력서에서 이야기 찾기')}</button>
        <span className="muted">{t('ИИ покажет места, где была история, и спросит, что там произошло. Сам он ничего не придумывает.|The AI points to places where a story is hidden and asks what happened there. It does not make anything up.|AI가 이야기가 될 만한 부분을 찾아 무슨 일이 있었는지 묻습니다. 지어내지 않습니다.')}</span>
      </div>
      <div role="status">{ideas?.length === 0 && state === 'idle' && <p className="muted">{t('В резюме не нашлось подходящих мест. Начни с любой темы ниже.|No suitable places in the CV. Start with any theme below.|이력서에서 알맞은 부분을 찾지 못했습니다. 아래 주제에서 시작하세요.')}</p>}</div>
      {state !== 'idle' && state !== 'busy' && (state === 'no_cv' || state === 'no_facts'
        ? <p className="notice" role="alert">{state === 'no_cv' ? t('Сначала загрузи резюме.|Upload your CV first.|먼저 이력서를 올리세요.') : t('Сначала впиши имя и фамилию: их нужно убрать из резюме до того, как его прочитает ИИ.|Enter your first and last name first: they are taken out of the CV before the AI reads it.|먼저 이름과 성을 입력하세요. AI가 읽기 전에 이력서에서 지워야 합니다.')} <a href={state === 'no_cv' ? '#/jobs' : '#/jobs/profile'}>{t('Перейти в «Работу»|Go to Jobs|채용으로 이동')}</a></p>
        : <Notice code={state} />)}
      {left && left.length > 0 && <ul className="story-cards">{left.map(idea => (
        <li key={idea.ask}><b>{idea.title}</b><blockquote>{idea.quote}</blockquote><p>{idea.ask}</p><button className="link" onClick={() => write(idea)}>{t('Записать эту историю|Write this story|이 이야기 쓰기')}</button></li>
      ))}</ul>}
    </div>
  )
}

function Answer({ of, stored }: { of: Prepared; stored: AnswerNote | undefined }) {
  const { t } = useT()
  const { body, change, state } = useNote('answer', of.id, stored, old => old ?? { text: '' })
  const seconds = secondsToSay(body.text), done = body.text.trim().length > 0
  return (
    <details className={done ? 'finished' : ''}>
      <summary><span className="station">{done && <Icon name="check" />}</span><span>{t(of.name)}</span></summary>
      <div>
        <ul className="asks"><li>{t(of.ask)}</li></ul>
        <ol className="plan-points">{of.plan.map(point => <li key={point}>{t(point)}</li>)}</ol>
        <dl className="advice"><div><dt>{t('Ловушка|The trap|함정')}</dt><dd>{t(of.trap)}</dd></div></dl>
        <label className="field">{t('Мои тезисы|My key points|내 핵심 메모')}<textarea rows={5} maxLength={6000} value={body.text} onChange={event => change({ text: event.target.value })} /></label>
        <div className="links"><a className="button secondary" href={`${HOME}/rehearse?answer=${of.id}`}><Icon name="play" />{t('Ответить вслух|Answer aloud|소리 내어 답하기')}</a>
          <span className="muted">{seconds > 0 && t(`Звучит ${clock(seconds)}, хорошо до ${clock(of.seconds)}. |Takes ${clock(seconds)} to say, good up to ${clock(of.seconds)}. |말하는 데 ${clock(seconds)}, ${clock(of.seconds)} 이내가 좋습니다. `)}<Saved state={state} /></span></div>
      </div>
    </details>
  )
}

// ---- One story ----

function Editor({ id, stored, theme }: { id: string; stored: StoryNote | undefined; theme: Theme | null }) {
  const { t, lang } = useT()
  const { note, body, change, remove, state } = useNote('story', id, stored, old => old ?? { ...EMPTY_STORY, themes: theme ? [theme] : [] })
  const [review, setReview] = useState<{ of: string; data: StoryReview } | null>(null)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const info = body.themes[0] ? themeInfo(body.themes[0]) : null
  const written = spoken(body)
  const attempt = async (work: () => Promise<void>) => { setBusy(true); setProblem(null); try { await work() } catch (failure) { setProblem(errorCode(failure)) } finally { setBusy(false) } }
  return (
    <>
      <a className="back" href={HOME}><Icon name="back" />{t('Все истории|All stories|모든 이야기')}</a>
      <div className="story">
        <div className="story-form">
          <h1>{t('Твоя история|Your story|내 이야기')}</h1>
          <label className="field big">{t('Название для себя|A name for yourself|나만의 제목')}<input maxLength={120} value={body.title} placeholder={t('Например: отчёт, который грузился минуту|For example: the report that took a minute|예: 1분 걸리던 보고서')} onChange={event => change({ ...body, title: event.target.value })} /></label>
          <fieldset className="picks"><legend>{t('На какие темы отвечает|Themes it answers|답할 수 있는 주제')}</legend><div className="chips">{THEME_INFO.map(entry => { const on = body.themes.includes(entry.id); return <button key={entry.id} type="button" aria-pressed={on} onClick={() => change({ ...body, themes: on ? body.themes.filter(other => other !== entry.id) : [...body.themes, entry.id] })}>{t(entry.name)}</button> })}</div></fieldset>
          {(body.ask || info) && <p className="recall"><b>{t('Чтобы вспомнить:|To recall it:|떠올리기:')}</b> {body.ask || t(info!.recall)}</p>}
          {PARTS.map(part => <label key={part} className="field">{t(PART[part].name)}<small>{t(PART[part].hint)}</small><textarea rows={part === 'action' ? 7 : 3} maxLength={4000} value={body[part]} onChange={event => change({ ...body, [part]: event.target.value })} /></label>)}
        </div>
        <aside>
          <h2>{t('Проверка|Check|점검')}</h2>
          {written ? <ul className="checks">{checkStory(body).map(check => <li key={check.id} className={check.ok ? 'ok' : ''}><Icon name={check.ok ? 'check' : 'again'} /><span>{remark(check, t)}</span></li>)}</ul> : <p className="muted">{t('Начни писать, и здесь появится проверка.|Start writing and the check appears here.|쓰기 시작하면 점검 결과가 나타납니다.')}</p>}
          <button className="secondary" disabled={busy || !body.action.trim()} onClick={() => attempt(async () => setReview({ of: written, data: await api<StoryReview>('POST', '/stories/review', { story: body, lang }) }))}><Icon name="spark" />{busy ? t('Читаю…|Reading…|읽는 중…') : t('Спросить ИИ-интервьюера|Ask the AI interviewer|AI 면접관에게 묻기')}</button>
          <Notice code={problem} />
          {review && <div className="story-review" role="status">
            {review.of !== written && <p className="muted">{t('Это о прошлой версии текста.|This is about the previous version.|이전 글에 대한 의견입니다.')}</p>}
            <p><b>{review.data.verdict}</b></p>
            {review.data.fixes.length > 0 && <ul>{review.data.fixes.map((fix, index) => <li key={index}><b>{t(PART[fix.part].name)}.</b> {fix.problem} <i>{fix.ask}</i></li>)}</ul>}
            {review.data.followups.length > 0 && <><h3>{t('Что спросят дальше|What they will ask next|이어서 나올 질문')}</h3><ul>{review.data.followups.map((ask, index) => <li key={index}>{ask}</li>)}</ul></>}
          </div>}
          <div className="links">
            {isComplete(body) && <a className="button primary" href={`${HOME}/rehearse?story=${id}`}><Icon name="play" />{t('Рассказать вслух|Tell it aloud|소리 내어 말하기')}</a>}
            {(note || written) && (asking
              ? <><button className="secondary wrong" onClick={() => attempt(async () => { await remove(); location.hash = HOME })}>{t('Да, удалить историю|Yes, delete the story|네, 삭제합니다')}</button><button className="link" onClick={() => setAsking(false)}>{t('Отмена|Cancel|취소')}</button></>
              : <button className="link" onClick={() => setAsking(true)}>{t('Удалить|Delete|삭제')}</button>)}
          </div>
          <p className="muted"><Saved state={state} /></p>
        </aside>
      </div>
    </>
  )
}
function remark({ id, ok, seconds = 0, missing = [] }: { id: Check; ok: boolean; seconds?: number; missing?: Part[] }, t: (text: string) => string) {
  const time = clock(seconds)
  switch (id) {
    case 'complete': return ok ? t('Все пять частей на месте.|All five parts are there.|다섯 부분이 모두 있습니다.') : `${t('Ещё нет:|Still missing:|아직 없음:')} ${missing.map(part => t(PART[part].name).toLowerCase()).join(', ')}.`
    case 'length': return ok ? t(`Звучит ${time}. Хорошая длина.|Takes ${time} to say. A good length.|말하는 데 ${time}. 알맞은 길이입니다.`)
      : seconds < SHORTEST ? t(`Звучит ${time}. Коротко: расскажи, как ты принимал решение.|Takes ${time} to say. Short: tell how you made the decision.|말하는 데 ${time}. 짧습니다. 어떻게 결정했는지 말하세요.`) : t(`Звучит ${time}. Длинно: уложись в ${clock(LONGEST)}, остальное спросят.|Takes ${time} to say. Long: stay under ${clock(LONGEST)}, they will ask for the rest.|말하는 데 ${time}. 깁니다. ${clock(LONGEST)} 안에 끝내세요. 나머지는 질문이 나옵니다.`)
    case 'setup': return ok ? t('Действий больше, чем предыстории.|More action than background.|배경보다 행동이 많습니다.') : t('Предыстория длиннее действий. Сократи её до двух фраз.|The background is longer than the action. Cut it to two sentences.|배경이 행동보다 깁니다. 두 문장으로 줄이세요.')
    case 'own': return ok ? t('Видно, что сделал именно ты.|It is clear what you did yourself.|본인이 한 일이 분명합니다.') : t('Слишком много «мы». Напиши, что сделал именно ты.|Too much “we.” Write what you did yourself.|"우리"가 너무 많습니다. 본인이 한 일을 쓰세요.')
    case 'number': return ok ? t('В итоге есть число.|The result has a number.|결과에 숫자가 있습니다.') : t('В итоге нет числа. Что можно было измерить: время, ошибки, деньги, людей?|The result has no number. What could be measured: time, errors, money, people?|결과에 숫자가 없습니다. 시간, 오류, 비용, 사람 중 무엇을 잴 수 있었나요?')
  }
}

// ---- Rehearsal ----

interface Turn { ask: string; points: string[]; next: string[]; most: number; theme: Theme | null; note: { kind: 'story' | 'answer'; key: string; text: string; name: string } | null }
/** A question that was not asked a moment ago. */
function nextTurn(stories: StoryNote[], answers: AnswerNote[], params: URLSearchParams, before: string | null): Turn {
  const prepared = PREPARED.find(entry => entry.id === params.get('answer'))
  if (prepared) {
    const text = answers.find(note => note.key === prepared.id)?.body.text.trim()
    return { ask: prepared.ask, points: prepared.plan, next: [], most: prepared.seconds, theme: null, note: text ? { kind: 'answer', key: prepared.id, text, name: prepared.name } : null }
  }
  const wanted = stories.find(note => note.key === params.get('story')), theme = params.get('theme')
  const themes = isTheme(theme) ? [theme] : wanted?.body.themes.length ? wanted.body.themes : THEME_IDS
  const all = themes.flatMap(id => themeInfo(id).asks.map(ask => ({ id, ask }))), fresh = all.filter(({ ask }) => ask !== before)
  const { id, ask } = (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))]!
  const own = wanted ?? stories.filter(note => note.body.themes.includes(id) && isComplete(note.body)).sort((a, b) => (a.reviewedAt ?? '').localeCompare(b.reviewedAt ?? ''))[0]
  return { ask, points: PARTS.map(part => PART[part].name), next: themeInfo(id).next, most: LONGEST, theme: id, note: own ? { kind: 'story', key: own.key, text: spoken(own.body), name: own.body.title } : null }
}

function Rehearse({ stories, answers, params }: { stories: StoryNote[]; answers: AnswerNote[]; params: URLSearchParams }) {
  const { t } = useT()
  const [turn, setTurn] = useState(() => nextTurn(stories, answers, params, null))
  const [phase, setPhase] = useState<'before' | 'telling' | 'after'>('before')
  const [seconds, setSeconds] = useState(0)
  const [voice, setVoice] = useState(false)
  const [ticked, setTicked] = useState<string[]>([])
  const [verdict, setVerdict] = useState<boolean | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { sound, silent, record, finish, forget } = useRecorder()
  const single = Boolean(params.get('answer'))
  useEffect(() => {
    if (phase !== 'telling') return
    const start = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 250)
    return () => clearInterval(timer)
  }, [phase])
  async function begin() { setSeconds(0); if (voice) await record(); setPhase('telling') }
  function again() { forget(); setTicked([]); setVerdict(null); setProblem(null); setSeconds(0); setTurn(nextTurn(stories, answers, params, turn.ask)); setPhase('before') }
  async function rate(success: boolean) {
    setProblem(null)
    try { if (turn.note) await api('POST', `/notes/${turn.note.kind}/${turn.note.key}/review`, { success }); setVerdict(success) } catch (failure) { setProblem(errorCode(failure)) }
  }
  const short = seconds < Math.min(SHORTEST, turn.most / 2), long = seconds > turn.most
  return (
    <>
      <a className="back" href={HOME}><Icon name="back" />{t('Все истории|All stories|모든 이야기')}</a>
      <section className="rehearse">
        <h1>{t(turn.ask)}</h1>
        {phase === 'before' && <>
          <p className="lead">{t(`Ответь вслух, как на интервью: до ${clock(turn.most)}. Подумать полминуты можно и там.|Answer aloud as in the interview: up to ${clock(turn.most)}. Taking half a minute to think is fine there too.|면접처럼 소리 내어 답하세요. ${clock(turn.most)} 이내입니다. 실제로도 30초쯤 생각해도 됩니다.`)}</p>
          <label className="check"><input type="checkbox" checked={voice} onChange={event => setVoice(event.target.checked)} />{t('Записать голос, чтобы потом послушать себя. Запись никуда не отправляется.|Record my voice to listen to it afterwards. The recording is not sent anywhere.|나중에 들어 보도록 녹음하기. 녹음은 어디에도 전송되지 않습니다.')}</label>
          <div className="links"><button className="primary large" onClick={begin}><Icon name="play" />{t('Начать отвечать|Start answering|답변 시작')}</button>{!single && <button className="link" onClick={again}>{t('Другой вопрос|Another question|다른 질문')}</button>}</div>
        </>}
        {phase === 'telling' && <>
          <time className={long ? 'clock late' : 'clock'}>{clock(seconds)}</time>
          {silent && <p className="muted">{t('Микрофон недоступен, запись не идёт. Отвечай без неё.|The microphone is not available, nothing is recorded. Answer without it.|마이크를 사용할 수 없어 녹음되지 않습니다. 그대로 답하세요.')}</p>}
          <button className="primary large" autoFocus onClick={() => { finish(); setPhase('after') }}>{t('Я закончил|I am done|끝났습니다')}</button>
        </>}
        {phase === 'after' && <>
          <p className="lead"><b>{clock(seconds)}.</b> {short ? t('Коротко. Интервьюеру придётся вытягивать подробности.|Short. The interviewer will have to pull the details out of you.|짧습니다. 면접관이 자세한 내용을 캐물어야 합니다.') : long ? t('Длинно. Сократи предысторию и оставь подробности для вопросов.|Long. Cut the background and keep the details for the questions.|깁니다. 배경을 줄이고 자세한 내용은 질문을 위해 남기세요.') : t('Хорошая длина.|A good length.|알맞은 길이입니다.')}</p>
          {sound && <audio controls src={sound} aria-label={t('Моя запись|My recording|내 녹음')} />}
          <fieldset className="ticks"><legend>{t('Что из этого прозвучало?|Which of these did you say?|다음 중 무엇을 말했나요?')}</legend>{turn.points.map(point => <label key={point} className="check"><input type="checkbox" checked={ticked.includes(point)} onChange={event => setTicked(event.target.checked ? [...ticked, point] : ticked.filter(other => other !== point))} />{t(point)}</label>)}</fieldset>
          {turn.next.length > 0 && <div className="empty"><b>{t('А теперь тебя спросят:|Now they ask:|이제 이렇게 묻습니다:')}</b> {t(turn.next[ticked.length % turn.next.length]!)}</div>}
          {turn.note ? <details><summary>{t('Сравнить с тем, что я записал|Compare with what I wrote|적어 둔 글과 비교하기')}</summary><p className="body">{turn.note.text}</p></details>
            : turn.theme ? <p>{t('На эту тему у тебя пока нет готовой истории.|You have no finished story for this theme yet.|이 주제의 완성된 이야기가 아직 없습니다.')} <button className="link" onClick={() => { location.hash = newStory(turn.theme!) }}>{t('Записать её сейчас|Write it now|지금 쓰기')}</button></p>
              : <p><a href={HOME}>{t('Записать тезисы для этого ответа|Write key points for this answer|이 답변의 핵심 메모 쓰기')}</a></p>}
          <Notice code={problem} />
          {verdict === null && turn.note ? <div className="links"><button className="primary" onClick={() => rate(true)}>{t('Рассказал уверенно|I told it well|자신 있게 말했어요')}</button><button className="secondary" onClick={() => rate(false)}>{t('Повторить завтра|Repeat tomorrow|내일 다시')}</button></div>
            : <div className="links">{verdict !== null && <p className="success" role="status">{verdict ? t('Отлично. Напомню позже, чтобы история не забылась.|Great. I will remind you later so you do not forget it.|좋습니다. 잊지 않도록 나중에 알려 드릴게요.') : t('Хорошо, вернёмся к ней завтра.|Fine, we come back to it tomorrow.|좋아요, 내일 다시 해 봅시다.')}</p>}<button className={verdict === null ? 'secondary' : 'primary'} onClick={again}>{single ? t('Ещё раз|Once more|한 번 더') : t('Следующий вопрос|Next question|다음 질문')}</button></div>}
        </>}
      </section>
    </>
  )
}

/** Records the voice into the memory of this page and nowhere else. */
function useRecorder() {
  const [sound, setSound] = useState<string | null>(null)
  const [silent, setSilent] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const address = useRef<string | null>(null)
  const gone = useRef(false)
  const forget = () => { if (address.current) URL.revokeObjectURL(address.current); address.current = null; if (!gone.current) setSound(null) }
  const finish = () => { if (recorder.current?.state === 'recording') recorder.current.stop() }
  async function record() {
    setSilent(false)
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (gone.current) return microphone.getTracks().forEach(track => track.stop())
      const parts: Blob[] = [], next = new MediaRecorder(microphone)
      next.addEventListener('dataavailable', event => parts.push(event.data))
      next.addEventListener('stop', () => {
        microphone.getTracks().forEach(track => track.stop())
        if (gone.current) return
        address.current = URL.createObjectURL(new Blob(parts, { type: next.mimeType }))
        setSound(address.current)
      })
      recorder.current = next
      next.start()
    } catch { setSilent(true) }
  }
  useEffect(() => { gone.current = false; return () => { gone.current = true; finish(); forget() } }, [])
  return { sound, silent, record, finish, forget }
}

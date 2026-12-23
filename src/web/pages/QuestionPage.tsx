import { useState } from 'react'
import type { Guide, MockSession, Question } from '../../shared/types.ts'
import { api, errorCode, useApi } from '../api.ts'
import { DrawingPlayer } from '../components/Movie.tsx'
import { FramePlayer } from '../components/players.tsx'
import { StoryHint } from '../components/StoryHint.tsx'
import { Company, Explain, formatDate, Icon, Missing, Notice } from '../components/ui.tsx'
import { patternFor } from '../content/algorithms.ts'
import { lessonFor } from '../content/catalog.ts'
import { playbookFor } from '../content/playbooks.ts'
import { designFor } from '../content/designs/links.ts'
import { problemFor } from '../content/problems/links.ts'
import { CATEGORY_LABEL, useT } from '../i18n.tsx'
import { readDraft, saveDraft } from '../progress.ts'
import { LeetCodeLink, position, siteOf } from './Questions.tsx'
import { LessonScene, PatternView, PlaybookView } from './Learn.tsx'

const STEPS = ['Понять|Understand|이해하기', 'Увидеть|See it work|동작 보기', 'Ответить|Answer|답변하기', 'Проверить себя|Check yourself|점검하기']

export function QuestionPage({ id }: { id: string }) {
  const { t, lang } = useT()
  const { data, error, reload } = useApi<{ question: Question; guide: Guide | null }>(`/questions/${id}?lang=${lang}`)
  const [busy, setBusy] = useState<'guide' | 'mock' | 'review' | null>(null)
  const [step, setStep] = useState(0)
  const [failure, setFailure] = useState<{ kind: typeof busy; code: string } | null>(null)
  if (error === 'not_found') return <Missing href="#/questions" label="Открыть вопросы|Browse questions|질문 열기" />
  if (error) return <Notice code={error} />
  if (!data) return null
  const { question, guide } = data
  const lesson = lessonFor(question)
  const playbook = playbookFor(question.category)
  const drill = question.category === 'coding' ? problemFor(question.leetcode) : null
  const design = designFor(question)
  const pattern = question.category === 'coding' ? patternFor(question.topics) : undefined

  async function act(kind: NonNullable<typeof busy>, work: () => Promise<void>) {
    setBusy(kind)
    setFailure(null)
    try { await work() } catch (problem) { setFailure({ kind, code: errorCode(problem) }) } finally { setBusy(null) }
  }
  // An error is shown next to the button that caused it.
  const problem = (kind: typeof busy) => <Notice code={failure?.kind === kind ? failure.code : null} />
  const review = (success: boolean) => act('review', async () => { await api('POST', `/questions/${id}/review`, { success, lang }); reload() })

  return (
    <>
      <div className="band">
      <a className="back" href={`#/questions?company=${encodeURIComponent(question.company)}`}>← {t('Все вопросы|All questions|모든 질문')} {question.company}</a>
      <p className="meta"><Company name={question.company} /><span>{t(CATEGORY_LABEL[question.category])}</span>{question.roles.slice(0, 2).map(role => <span key={role}>{role}</span>)}{question.levels.map(level => <span key={level}>{level}</span>)}</p>
      <h1>{question.title}</h1>
      <nav className="steps" aria-label={t('Шаги подготовки|Preparation steps|준비 단계')}>
        {STEPS.map((label, index) => <button key={label} aria-current={index === step ? 'step' : undefined} className={index < step ? 'past' : ''} onClick={() => setStep(index)}><i>{index + 1}</i>{t(label)}</button>)}
      </nav>
      </div>
      {step === 0 && (
        <>
          <Explain className="prompt" text={question.prompt} />
          {guide && <p className="goal"><b>{t('Что проверяют|What they check|평가 포인트')}:</b> {guide.goal}</p>}
          <div className="asked">
            <h2>{t('Кого, когда и где спрашивали|Who was asked, when and where|누가, 언제, 어디서 받았나')}</h2>
            <div className="table"><table>
              <thead><tr><th>{t('Когда|When|언제')}</th><th>{t('Позиция|Position|직무')}</th><th>{t('Этап|Round|단계')}</th><th>{t('Источник|Source|출처')}</th></tr></thead>
              <tbody>{question.sources.map((source, index) => (
                <tr key={index}>
                  <td>{source.reportedAt ? formatDate(source.reportedAt, lang) : t('не указано|not given|미상')}</td>
                  <td>{position(source) || t('не указана|not given|미상')}</td>
                  <td>{source.round}</td>
                  <td><a href={source.url} target="_blank" rel="noopener noreferrer">{siteOf(source.url)}</a>{source.evidence === 'compiled' && <span className="muted"> {t('сборник, не рассказ одного кандидата|a digest, not one candidate’s report|개인 후기가 아닌 모음 글')}</span>}</td>
                </tr>
              ))}</tbody>
            </table></div>
            {question.alsoAt.length > 0 && <p>{t('Такой же вопрос был в|The same question came up at|같은 질문이 나온 회사:')} <b>{question.alsoAt.join(', ')}</b></p>}
            {question.leetcode && <p className="links"><LeetCodeLink practice={question.leetcode} /><span className="muted">{question.leetcode.same ? t('Та же задача: можно решить прямо там.|The same problem: you can solve it there.|같은 문제입니다. 바로 풀어 보세요.') : t(`«${question.leetcode.title}»: не та же задача, но приём тот же.|“${question.leetcode.title}”: a different problem, the same technique.|"${question.leetcode.title}": 다른 문제지만 기법은 같습니다.`)}</span></p>}
          </div>
          <h2>{t('Спроси, прежде чем решать|Ask before you solve|풀기 전에 질문하기')}</h2>
          {guide?.clarify.length
            ? <dl>{guide.clarify.map(item => <div key={item.question}><dt>{item.question}</dt><dd>{item.why}</dd></div>)}</dl>
            : <Explain text={t(playbook.flow[0]!.text)} />}
        </>
      )}

      {step === 1 && (
        <>
          {guide && guide.frames.length > 0 && <><h2>{t('Алгоритм по шагам|The algorithm step by step|단계별 알고리즘')}</h2><FramePlayer frames={guide.frames} topic={question.title} /></>}
          {guide?.scene && guide.scene.steps.length > 0 && <><h2>{guide.frames.length ? t('Ход мысли|Line of reasoning|사고 과정') : t('Как это работает|How it works|동작 방식')}</h2><DrawingPlayer drawing={{ title: question.title, scene: guide.scene, frames: [] }} /></>}
          {pattern && <><h2>{t('Приём, который здесь помогает|The technique that helps here|여기에 필요한 기법')}: {t(pattern.name)}</h2><PatternView pattern={pattern} /></>}
          {lesson !== null && <><h2>{t('Механизм в основе задачи|The mechanism behind it|문제의 핵심 원리')}</h2><LessonScene index={lesson} /></>}
          {!guide && !pattern && lesson === null && <><h2>{t(playbook.name)}</h2><PlaybookView playbook={playbook} /></>}
          {!guide && (
            <div className="ai-search">
              <h2><Icon name="spark" />{t('Анимация именно этого вопроса|An animation for this exact question|이 질문만을 위한 애니메이션')}</h2>
              <p>{t('ИИ нарисует решение по шагам: схему, расчёты, частые ошибки и дополнительные вопросы.|The AI draws the solution step by step: diagram, estimates, common mistakes and follow-ups.|AI가 구조도, 계산, 흔한 실수, 후속 질문을 단계별로 그려줍니다.')}</p>
              <button className="primary" disabled={busy !== null} onClick={() => act('guide', async () => { await api('POST', `/questions/${id}/guide`, { lang }); reload(); scrollTo(0, 0) })}>{busy === 'guide' ? t('Рисую разбор…|Drawing…|그리는 중…') : t('Нарисовать разбор|Draw the walkthrough|풀이 그리기')}</button>
              {busy === 'guide' && <p className="muted" role="status">{t('Обычно это занимает 1–2 минуты. Разбор сохранится, страницу можно оставить открытой.|This usually takes 1–2 minutes. The walkthrough will be saved; keep the page open.|보통 1~2분 걸립니다. 풀이는 저장되니 페이지를 열어 두세요.')}</p>}
              {problem('guide')}
            </div>
          )}
        </>
      )}

      {step === 2 && (
        <>
          {drill && (
            <div className="empty action drill">
              <span>{question.leetcode!.same
                ? t('Эту задачу можно решить прямо здесь: редактор, Python или JavaScript и тесты.|You can solve this problem right here: an editor, Python or JavaScript, and tests.|이 문제는 여기서 바로 풀 수 있습니다. 편집기, Python 또는 JavaScript, 그리고 테스트가 있습니다.')
                : t(`Сначала разомнись на похожей задаче: «${question.leetcode!.title}». Приём тот же.|Warm up with a similar problem first: “${question.leetcode!.title}.” The technique is the same.|먼저 비슷한 문제 "${question.leetcode!.title}"로 몸을 푸세요. 기법은 같습니다.`)}</span>
              <a className="button primary" href={`#/practice/code/${drill}${question.leetcode!.same ? `?question=${question.id}` : ''}`}><Icon name="play" />{t('Решать с тестами|Solve with tests|테스트로 풀기')}</a>
            </div>
          )}
          {design && (
            <div className="empty action drill">
              <span>{t('Похожую задачу можно разобрать по этапам, как на интервью: вопросы, числа, API, схема, сбои.|You can work through a similar problem stage by stage, as in the interview: questions, numbers, API, diagram, failures.|비슷한 문제를 면접처럼 단계별로 풀 수 있습니다. 질문, 수치, API, 구조도, 장애.')}</span>
              <a className="button primary" href={`#/practice/design/${design}?question=${question.id}`}><Icon name="play" />{t('Решать по этапам|Solve in stages|단계별로 풀기')}</a>
            </div>
          )}
          {question.category === 'behavioral' && <StoryHint question={question.title} />}
          <h2>{t('Сначала ответь сам|Answer it yourself first|먼저 직접 답하기')}</h2>
          <OwnAnswer id={id} />
          {guide
            ? <details className="reveal"><summary>{t('Показать решение|Show the solution|풀이 보기')}</summary><Solution guide={guide} /></details>
            : <><h2>{t('План ответа|Answer plan|답변 계획')}</h2><PlaybookView playbook={playbook} /></>}
        </>
      )}

      {step === 3 && (
        <>
          <h2>{t('Смог бы повторить это у доски?|Could you do it again at a whiteboard?|화이트보드 앞에서 다시 할 수 있나요?')}</h2>
          <div className="checks">{playbook.checklist.map(item => <label key={item} className="check"><input type="checkbox" />{t(item)}</label>)}</div>
          <div className="links">
            <button className="primary" disabled={busy !== null} onClick={() => review(true)}><Icon name="check" />{t('Да, решил сам|Yes, I solved it|네, 직접 풀었어요')}</button>
            <button className="secondary" disabled={busy !== null} onClick={() => review(false)}>{t('Пока трудно, повторить завтра|Still hard, try again tomorrow|아직 어려워요, 내일 다시')}</button>
          </div>
          {problem('review')}
          {question.dueAt && <p role="status">{t('Следующее повторение|Next review|다음 복습')}: <b>{formatDate(question.dueAt, lang)}</b> <a href="#/">{t('К плану на сегодня|Back to today|오늘 계획으로')}</a></p>}
          <div className="ai-search">
            <h2><Icon name="chat" />{t('Пройди этот вопрос как на интервью|Practice it like a real interview|실제 면접처럼 해보기')}</h2>
            <p>{t('ИИ задаёт вопросы, спорит и в конце ставит оценку.|The AI asks questions, challenges you and scores you at the end.|AI가 질문하고 반박한 뒤 점수를 줍니다.')}</p>
            <button className="primary" disabled={busy !== null} onClick={() => act('mock', async () => { const mock = await api<MockSession>('POST', '/mocks', { questionId: question.id, lang }); location.hash = `#/practice/${mock.id}` })}>{t('Начать интервью|Start the interview|면접 시작')}</button>
            {problem('mock')}
          </div>
          {guide && guide.mistakes.length > 0 && <><h2>{t('На чём заваливаются|Why candidates fail|자주 떨어지는 이유')}</h2><ul>{guide.mistakes.map(item => <li key={item}>{item}</li>)}</ul></>}
          {guide && guide.followups.length > 0 && <><h2>{t('Что спросят дальше|Likely follow-ups|이어지는 질문')}</h2>{guide.followups.map(item => <details key={item.question}><summary>{item.question}</summary><p className="body">{item.answer}</p></details>)}</>}
        </>
      )}

      {step < STEPS.length - 1 && <div className="step-next"><button className="primary large" onClick={() => { setStep(step + 1); scrollTo(0, 0) }}>{t('Дальше|Next|다음')}: {t(STEPS[step + 1]!)}<Icon name="next" /></button></div>}
    </>
  )
}

function OwnAnswer({ id }: { id: string }) {
  const { t } = useT()
  const [text, setText] = useState(() => readDraft(`answer-${id}`) ?? '')
  return <textarea rows={8} value={text} aria-label={t('Твой ответ|Your answer|내 답변')} placeholder={t('Напиши ход решения своими словами. Черновик сохраняется в этом браузере.|Write your reasoning in your own words. The draft stays in this browser.|풀이 과정을 자기 말로 적어보세요. 초안은 이 브라우저에 저장됩니다.')}
    onChange={event => { setText(event.target.value); saveDraft(`answer-${id}`, event.target.value) }} />
}

function Solution({ guide }: { guide: Guide }) {
  const { t } = useT()
  return (
    <>
      <h3>{t('Как начать вслух|What to say first|첫 1분 말하기')}</h3><blockquote>{guide.script}</blockquote>
      {guide.estimates.length > 0 && <><h3>{t('Расчёты|Estimates|계산')}</h3><div className="table"><table><tbody>{guide.estimates.map(item => <tr key={item.label}><th>{item.label}</th><td>{item.formula}</td><td><b>{item.result}</b></td></tr>)}</tbody></table></div></>}
      {guide.sections.map(item => <div key={item.title}><h3>{item.title}</h3><Explain className="body" text={item.body} /></div>)}
      {guide.code && <><h3>{t('Код|Code|코드')}</h3><pre tabIndex={0}>{guide.code.source}</pre><p className="muted">{t('Время|Time|시간')} {guide.code.time}, {t('память|memory|메모리')} {guide.code.space}</p></>}
    </>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { LANGS, type Lang, type Me } from '../shared/types.ts'
import { api, errorCode } from './api.ts'
import { Icon, Safe } from './components/ui.tsx'
import { ERROR_TEXT, LangContext, pick } from './i18n.tsx'
import { Chat, type Asked, type ChatMode } from './components/Chat.tsx'
import { useMedia } from './components/Movie.tsx'
import { inMinutes, LOCK_NOTE } from './components/Interview.tsx'
import { AiLockContext, AskContext } from './components/players.tsx'
import { AccountPage } from './pages/AccountPage.tsx'
import { Companies, CompanyPage } from './pages/Companies.tsx'
import { Jobs } from './pages/Jobs.tsx'
import { Learn } from './pages/Learn.tsx'
import { Login } from './pages/Login.tsx'
import { Mock } from './pages/Practice.tsx'
import { QuestionPage } from './pages/QuestionPage.tsx'
import { Questions } from './pages/Questions.tsx'
import { Today } from './pages/Today.tsx'
import { Training } from './pages/Training.tsx'
import { draftsOf, loadLang, saveLang, syncLessons } from './progress.ts'

const NAV = [
  ['', 'today', 'Сегодня|Today|오늘'], ['companies', 'building', 'Компании|Companies|회사'], ['questions', 'list', 'Вопросы|Questions|질문'], ['practice', 'chat', 'Тренировка|Practice|연습'], ['learn', 'book', 'Обучение|Learn|학습'], ['jobs', 'case', 'Работа|Jobs|채용'],
] as const

/** Links from the first version of the site keep working: ?case=5 and ?company=Stripe. */
function convertOldLink() {
  const old = new URLSearchParams(location.search)
  if (location.hash) return
  if (/^\d+$/.test(old.get('case') ?? '')) location.hash = `#/learn/cases/${old.get('case')}`
  else if (old.get('company')) location.hash = old.get('company') === 'all' ? '#/learn/cases' : `#/questions?company=${encodeURIComponent(old.get('company')!)}`
}
convertOldLink()

/** A name from an address; a broken one is shown as it is. */
const decode = (text: string) => { try { return decodeURIComponent(text) } catch { return text } }

function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const update = () => setHash(location.hash)
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?')
  return { parts: path.split('/').filter(Boolean), path, params: new URLSearchParams(query) }
}

export function App() {
  const [lang, setLang] = useState<Lang>(loadLang)
  const [me, setMe] = useState<Me | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [asked, setAsked] = useState<Asked | null>(null)
  const [chat, setChat] = useState<ChatMode>('closed')
  const [aiIn, setAiIn] = useState(0)
  const lockAi = useCallback((minutes: number) => { setAiIn(minutes); if (minutes) setChat('closed') }, [])
  const opener = useRef<HTMLButtonElement>(null)
  const phone = useMedia('(max-width: 700px)')
  const ask = useCallback((question: string, about: string) => { setAsked({ question, about }); setChat(mode => (mode === 'closed' ? 'small' : mode)) }, [])
  const { parts, path, params } = useRoute()
  const [page = '', item, detail] = parts
  const t = (text: string) => pick(text, lang)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  useEffect(() => { scrollTo(0, 0) }, [path])
  const section = NAV.find(([id]) => id === page)?.[2]
  useEffect(() => { document.title = me && section ? `${pick(section, lang)} | System Design Lab` : 'System Design Lab' }, [me, section, lang])
  useEffect(() => {
    const lock = () => { setMe(null); setProblem('unauthorized') }
    addEventListener('lab-unauthorized', lock)
    return () => removeEventListener('lab-unauthorized', lock)
  }, [])
  const load = useCallback(() => {
    api<Me>('GET', '/me').then(async account => {
      draftsOf(account.id)
      // Lessons also work without their copy in the account.
      await syncLessons(account.id).catch(() => {})
      setMe(account)
      setProblem(null)
    }, error => setProblem(errorCode(error)))
  }, [])
  useEffect(load, [load])

  // Not in a mock interview and not in a practice round: there you answer on your own.
  const interview = page === 'practice' && /^\d+$/.test(item ?? '')
  const helper = me !== null && !interview && !(page === 'practice' && detail === 'round')
  // On a phone and as a studio the assistant covers the page, so nothing behind it may take the focus or scroll.
  const covered = helper && (chat === 'studio' || (chat === 'small' && phone))
  useEffect(() => { document.documentElement.classList.toggle('covered', covered) }, [covered])
  const changeChat = useCallback((mode: ChatMode) => { setChat(mode); if (mode === 'closed') opener.current?.focus() }, [])

  return (
    <LangContext value={lang}>
      <header className={me ? '' : 'bare'}>
        <a className="brand" href="#/" aria-label="System Design Lab"><svg width="30" height="31" viewBox="0 0 36 36" aria-hidden="true"><path fill="#0a74d9" d="M1 24 18 15 35 24 18 34Z" /><path fill="#7cc4fb" stroke="#fff" strokeWidth="2" d="M0 17 18 7 36 17 18 28Z" /><path fill="#0a74d9" stroke="#fff" strokeWidth="2" d="M0 10 18 0 36 10 18 20Z" /></svg><span>System Design Lab</span></a>
        {me && <nav className="main-nav">{NAV.map(([id, icon, label]) => <a key={id} href={`#/${id}`} aria-current={page === id ? 'page' : undefined}><Icon name={icon} /><span>{t(label)}</span></a>)}</nav>}
        {helper && <button ref={opener} className="ask-ai" disabled={aiIn > 0} title={aiIn ? t(LOCK_NOTE) : undefined} aria-expanded={chat !== 'closed'} onClick={() => changeChat(chat === 'closed' ? 'small' : 'closed')}><Icon name="spark" /><span>{t(aiIn ? inMinutes(aiIn) : 'Спросить ИИ|Ask AI|AI에게 질문')}</span></button>}
        {me && <a className="account-link" href="#/account" aria-label={t('Аккаунт|Account|계정')} aria-current={page === 'account' ? 'page' : undefined}><Icon name="user" /><span>{me.login}</span></a>}
        <div className="languages" role="group" aria-label={t('Язык|Language|언어')}>{LANGS.map(code => <button key={code} aria-pressed={lang === code} onClick={() => { setLang(code); saveLang(code) }}>{{ ru: 'RU', en: 'EN', ko: '한' }[code]}</button>)}</div>
      </header>
      <AiLockContext value={lockAi}>
      <AskContext value={me && !aiIn ? ask : null}>
      <Safe key={path}>
      <main className={!me && problem === 'unauthorized' ? 'bare' : ''} inert={covered}>
        {!me ? (problem === 'unauthorized' ? <Login onDone={load} />
          : problem && <div className="empty"><p>{t(ERROR_TEXT[problem] ?? ERROR_TEXT.failed!)}</p><button className="primary" onClick={load}>{t('Повторить|Retry|다시 시도')}</button></div>
        ) : page === 'account' ? <AccountPage me={me} onLogout={() => { location.hash = ''; draftsOf(null); setMe(null); setProblem('unauthorized') }} />
          : page === 'companies' ? (item ? <CompanyPage key={item} name={decode(item)} /> : <Companies />)
          : page === 'questions' ? (item ? <QuestionPage key={item} id={item} /> : <Questions params={params} />)
          : page === 'practice' ? (interview ? <Mock key={item} id={item!} /> : <Training tab={item} item={detail} params={params} />)
          : page === 'jobs' ? <Jobs tab={item} />
            : page === 'learn' ? <Learn tab={item ?? 'stages'} item={detail} /> : <Today />}
      </main>
      </Safe>
      </AskContext>
      </AiLockContext>
      {helper && <Safe silent><Chat mode={chat} setMode={changeChat} questionId={page === 'questions' && /^\d{1,9}$/.test(item ?? '') ? Number(item) : null} asked={asked} /></Safe>}
    </LangContext>
  )
}

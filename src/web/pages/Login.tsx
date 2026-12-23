import { useState, type SubmitEvent } from 'react'
import { api, errorCode } from '../api.ts'
import { useMedia } from '../components/Movie.tsx'
import { Picture } from '../components/pictures.tsx'
import type { IconName } from '../content/movie.ts'
import { errorText, useT } from '../i18n.tsx'

/** What the server really does with a login, see server/auth.ts. The form is the first station of this drawing. */
const STATIONS: [IconName, string, string][] = [
  ['server', 'Сервер|Server|서버', 'Считает попытки. После пяти ошибок просит подождать.|Counts the attempts. After five wrong ones it asks you to wait.|시도 횟수를 셉니다. 다섯 번 틀리면 잠시 기다리게 합니다.'],
  ['db', 'База|Database|데이터베이스', 'Хранит не пароль, а его отпечаток. Пароль по нему не узнать.|Keeps a fingerprint, not the password. It cannot be turned back.|비밀번호가 아니라 지문만 저장합니다. 되돌릴 수 없습니다.'],
]

export function Login({ onDone }: { onDone: () => void }) {
  const { t } = useT()
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const [error, setError] = useState('')
  const [state, setState] = useState<'' | 'busy' | 'wrong' | 'done'>('')
  const [visible, setVisible] = useState(false)
  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setState('busy')
    setError('')
    try {
      await api('POST', '/login', { login: form.get('login'), password: form.get('password') })
      setState('done')
      // Long enough to see the way turn green.
      setTimeout(onDone, still ? 0 : 450)
    } catch (failure) {
      setError(errorCode(failure))
      setState('wrong')
    }
  }
  return (
    <div className={`login ${state}`}>
      <div className="login-head">
        <h1>{t('Спокойно готовься. Уверенно отвечай.|Prepare calmly. Answer with confidence.|차분히 준비하고 자신 있게 답하세요.')}</h1>
        <p>{t('Реальные вопросы компаний, живые схемы и план на каждый день.|Real company questions, living diagrams and a plan for every day.|실제 기업 질문, 살아 움직이는 그림, 그리고 매일의 계획.')}</p>
      </div>
      <div className="login-row">
        <form onSubmit={submit}>
          <label>{t('Логин|Login|아이디')}<input name="login" required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} /></label>
          <label>{t('Пароль|Password|비밀번호')}<input name="password" type={visible ? 'text' : 'password'} required autoComplete="current-password" /></label>
          <label className="check"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />{t('Показать пароль|Show password|비밀번호 표시')}</label>
          {error && <p className="notice" role="alert">{errorText(error, t)}</p>}
          <button className="primary large" disabled={state === 'busy' || state === 'done'}>{state === 'busy' ? t('Проверяю…|Checking…|확인 중…') : state === 'done' ? t('Открываю…|Opening…|여는 중…') : t('Войти|Sign in|로그인')}</button>
        </form>
        {STATIONS.map(([picture, name, text]) => (
          <div key={picture} className="login-stop">
            <span className="way" aria-hidden="true"><i /></span>
            <div><Picture name={picture} /><strong>{t(name)}</strong><p>{t(text)}</p></div>
          </div>
        ))}
      </div>
    </div>
  )
}

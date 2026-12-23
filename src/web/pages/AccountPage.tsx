import { useState, type SubmitEvent } from 'react'
import type { Account, Me } from '../../shared/types.ts'
import { api, errorCode, useApi } from '../api.ts'
import { errorText, useT } from '../i18n.tsx'

function PasswordForm() {
  const { t } = useT()
  const [result, setResult] = useState('')
  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    try {
      await api('POST', '/password', { current: data.get('current'), next: data.get('next') })
      form.reset()
      setResult('ok')
    } catch (failure) { setResult(errorCode(failure)) }
  }
  return (
    <form className="panel form" onSubmit={submit}>
      <label>{t('Текущий пароль|Current password|현재 비밀번호')}<input name="current" type="password" required autoComplete="current-password" /></label>
      <label>{t('Новый пароль, от 10 символов|New password, 10 characters or more|새 비밀번호 (10자 이상)')}<input name="next" type="password" required minLength={10} maxLength={200} autoComplete="new-password" /></label>
      <button className="primary">{t('Сменить пароль|Change password|비밀번호 변경')}</button>
      {result && <p className={result === 'ok' ? 'success' : 'notice'} role="status">{result === 'ok' ? t('Пароль изменён. На других устройствах нужно войти заново.|Password changed. You need to sign in again on other devices.|비밀번호를 변경했습니다. 다른 기기에서는 다시 로그인해야 합니다.') : errorText(result, t)}</p>}
    </form>
  )
}

function People() {
  const { t } = useT()
  const { data, error, reload } = useApi<Account[]>('/users')
  const [issued, setIssued] = useState<{ account: Account; password: string } | null>(null)
  const [failure, setFailure] = useState('')
  const run = async (work: () => Promise<unknown>) => {
    setFailure('')
    try { await work(); reload() } catch (problem) { setFailure(errorCode(problem)) }
  }
  const create = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    void run(async () => {
      setIssued(await api('POST', '/users', { login: new FormData(form).get('login') }))
      form.reset()
    })
  }
  const change = (account: Account, part: Partial<Account>) => run(() => api('PUT', `/users/${account.id}`, { active: account.active, dailyBudgetUsd: account.dailyBudgetUsd, ...part }))
  return (
    <section>
      <h2>{t('Люди|People|사용자')}</h2>
      <p>{t('Вопросы у всех общие, а прогресс, цель и пробные интервью у каждого свои.|Questions are shared by everyone. Progress, goals and mock interviews are personal.|질문은 공유되고 진도, 목표, 모의 면접은 개인별입니다.')}</p>
      <form className="panel form" onSubmit={create}>
        <label>{t('Логин: латиница и цифры, от 3 символов|Login: a–z and digits, at least 3 characters|아이디: 영문·숫자 3자 이상')}<input name="login" required pattern="[A-Za-z0-9._\-]{3,32}" autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
        <button className="primary">{t('Создать аккаунт|Create account|계정 만들기')}</button>
      </form>
      {(failure || error) && <p className="notice" role="alert">{errorText(failure || error!, t)}</p>}
      {issued && (
        <div className="success" role="status">
          <p>{t('Передай эти данные человеку. Пароль показан один раз.|Pass these details on. The password is shown only once.|이 정보를 전달하세요. 비밀번호는 한 번만 표시됩니다.')}</p>
          <p>{t('Логин|Login|아이디')}: <code>{issued.account.login}</code> {t('Пароль|Password|비밀번호')}: <code>{issued.password}</code></p>
        </div>
      )}
      <ul className="people">{data?.map(account => (
        <li key={account.id} className={account.active ? '' : 'off'}>
          <strong>{account.login}</strong>
          {account.isAdmin ? <span className="muted">{t('Администратор|Administrator|관리자')}</span> : <>
            <label>{t('ИИ в день, $|AI per day, $|하루 AI, $')}<input type="number" min="0" max="1000" step="0.5" placeholder="∞" title={t('Пусто: без личного лимита|Leave empty for no personal limit|비우면 개인 한도 없음')} defaultValue={account.dailyBudgetUsd ?? ''} onBlur={event => {
              const value = event.target.value === '' ? null : Number(event.target.value)
              if (value !== account.dailyBudgetUsd) void change(account, { dailyBudgetUsd: value })
            }} /></label>
            <button className="secondary" onClick={() => run(async () => setIssued(await api('POST', `/users/${account.id}/password`)))}>{t('Новый пароль|New password|새 비밀번호')}</button>
            <button className="secondary" onClick={() => change(account, { active: !account.active })}>{account.active ? t('Отключить|Disable|비활성화') : t('Включить|Enable|활성화')}</button>
          </>}
        </li>
      ))}</ul>
    </section>
  )
}

export function AccountPage({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const { t } = useT()
  const logout = async () => { try { await api('POST', '/logout') } finally { onLogout() } }
  return (
    <div className="account">
      <div className="band"><div className="title-row"><h1>{me.login}</h1>{!me.local && <button className="secondary" onClick={logout}>{t('Выйти|Sign out|로그아웃')}</button>}</div></div>
      {!me.local && <section><h2>{t('Пароль|Password|비밀번호')}</h2><PasswordForm /></section>}
      {me.isAdmin && <People />}
    </div>
  )
}

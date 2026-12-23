// Small parts that coding, system design and stories share.
import { useEffect, useState } from 'react'
import { useT } from '../i18n.tsx'

export const LEVEL = { Easy: 'лёгкая|easy|쉬움', Medium: 'средняя|medium|보통', Hard: 'сложная|hard|어려움' }

export function Timer({ minutes }: { minutes: number }) {
  const { t } = useT()
  const [start] = useState(Date.now)
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const seconds = Math.max(0, Math.floor((now - start) / 1000))
  return <time className={seconds >= minutes * 60 ? 'clock late' : 'clock'} aria-label={t('Время на задачу|Time for the problem|문제 시간')}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} / {minutes}:00</time>
}

/** Where the text is that is being written. */
export function Saved({ state }: { state: 'saved' | 'waiting' | 'failed' }) {
  const { t } = useT()
  return <span role="status">{state === 'failed' ? t('Нет связи: текст пока только в этом браузере.|No connection: the text is only in this browser for now.|연결이 없습니다. 글은 이 브라우저에만 있습니다.') : state === 'waiting' ? t('Сохраняю…|Saving…|저장 중…') : t('Сохраняется само.|Saved automatically.|자동으로 저장됩니다.')}</span>
}

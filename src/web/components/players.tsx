import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Guide } from '../../shared/types.ts'
import { useT } from '../i18n.tsx'
import { Explain, Icon } from './ui.tsx'

export interface Stepper {
  step: number; count: number; playing: boolean; speed: number
  go: (step: number) => void; toggle: () => void; cycleSpeed: () => void
  /** What the main button does. Without it the button plays all steps in a row. */
  main?: 'pause' | 'play' | 'next' | 'again' | 'wait'
  replay?: () => void
  /** How much of the current step has been shown, from 0 to 1. */
  part?: number
}

/** Opens the assistant with a question about what is on the screen. Null inside the assistant itself. */
export const AskContext = createContext<((question: string, about: string) => void) | null>(null)

/** Says for how many more minutes the assistant stays closed; 0 opens it. A coding problem uses it: first you think on your own. */
export const AiLockContext = createContext<(minutes: number) => void>(() => {})

const MAIN = { pause: 'Пауза|Pause|일시 정지', play: 'Запустить|Play|재생', next: 'Дальше|Next|다음', again: 'Повторить|Replay|다시 보기', wait: 'Рисую дальше…|Still drawing…|계속 그리는 중…' }

export function useStepper(count: number, stepMs: number): Stepper {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => (step >= count - 1 ? setPlaying(false) : setStep(step + 1)), stepMs / speed)
    return () => clearTimeout(timer)
  }, [playing, step, speed, count, stepMs])
  return {
    step: Math.min(step, Math.max(0, count - 1)), count, playing, speed,
    go(next) { setPlaying(false); setStep(Math.max(0, Math.min(count - 1, next))) },
    toggle() { if (!playing && step >= count - 1) setStep(0); setPlaying(!playing) },
    cycleSpeed() { setSpeed(speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1) },
  }
}

export function Player({ stepper, stage, title, text, topic }: { stepper: Stepper; stage: ReactNode; title: string; text: string; topic?: string | undefined }) {
  const { t } = useT()
  const ask = useContext(AskContext)
  const { step, count, playing, speed, go, toggle, cycleSpeed, replay, part = 1 } = stepper
  const main = stepper.main ?? (playing ? 'pause' : step === count - 1 ? 'again' : 'play')
  const name = [topic, title].filter(Boolean).join(': ') || text
  return (
    <section className="player">
      {stage}
      <div className="controls">
        <button className="primary" disabled={main === 'wait'} onClick={toggle}>
          <Icon name={main === 'wait' ? 'spark' : main} />{t(MAIN[main])}
        </button>
        {replay && <button className="square" aria-label={t('Показать шаг ещё раз|Show this step again|이 단계 다시 보기')} onClick={replay}><Icon name="again" /></button>}
        <button className="square" aria-label={t('Назад|Previous|이전')} disabled={step === 0} onClick={() => go(step - 1)}><Icon name="back" /></button>
        <button className="square" aria-label={t('Далее|Next|다음')} disabled={step === count - 1} onClick={() => go(step + 1)}><Icon name="next" /></button>
        <div className="track">
          {Array.from({ length: count }, (_, index) => (
            <button key={index} aria-label={`${t('Шаг|Step|단계')} ${index + 1}`} aria-current={index === step} className={index < step ? 'past' : index === step ? 'now' : ''} onClick={() => go(index)}><i style={{ width: `${index < step ? 100 : index === step ? part * 100 : 0}%` }} /></button>
          ))}
        </div>
        <span className="muted">{step + 1} / {count}</span>
        <button className="square" aria-label={t('Скорость|Speed|속도')} onClick={cycleSpeed}>{speed}×</button>
      </div>
      <div className="explain" aria-live={playing ? 'off' : 'polite'}>
        <span className="number">{step + 1}</span>
        <div key={step}>{title && <p className="player-title">{title}</p>}<Explain text={text} />
          {ask && <button className="unclear" onClick={() => ask(t(`Не понял. Объясни проще: ${name}|I don’t get it. Explain it more simply: ${name}|이해가 안 돼요. 더 쉽게 설명해 주세요: ${name}`), `${name}\n${text}`)}><Icon name="spark" />{t('Не понял? Объяснить проще|Not clear? Explain it more simply|어렵나요? 더 쉽게 설명')}</button>}
        </div>
      </div>
    </section>
  )
}

/** Shows how an algorithm changes its data, frame by frame. */
export function FramePlayer({ frames, topic }: { frames: Guide['frames']; topic?: string | undefined }) {
  const stepper = useStepper(frames.length, 3200)
  const frame = frames[stepper.step]
  if (!frame) return null
  return (
    <Player stepper={stepper} title="" text={frame.caption} topic={topic} stage={
      <div className="frames">
        {frame.rows.map((row, index) => (
          <div className="frame-row" key={index}>
            <span className="frame-label">{row.label}</span>
            <div className="frame-cells">
              {row.cells.map((cell, position) => <span key={`${position}:${cell.value}`} className={`cell ${cell.value ? cell.tone : 'none'}`}>{cell.value}</span>)}
              {row.cells.length === 0 && <span className="cell muted">∅</span>}
            </div>
          </div>
        ))}
      </div>
    } />
  )
}

import { Component, Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { brandOf, isWide, plainLabel, signOf } from '../content/brands.ts'
import { explainPieces, PLAIN } from '../content/plain.ts'
import { errorText, useT } from '../i18n.tsx'

const ICONS = {
  user: 'M12 4a4 4 0 1 0 .1 0M4 21q0-7 8-7t8 7',
  play: 'M6 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', search: 'M10 3a7 7 0 1 0 .1 0M15 15l6 6',
  check: 'M4 12l5 5 11-11', today: 'M3 5h18v16H3zM3 10h18M8 2v5M16 2v5', list: 'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
  send: 'M12 20V5M5 12l7-7 7 7', close: 'M5 5l14 14M19 5L5 19', wide: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  case: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  again: 'M4 12a8 8 0 1 0 3-6.2M4 3v5h5', building: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3',
  filter: 'M3 6h18M6 12h12M10 18h4', chat: 'M3 4h18v13H9l-6 4z', book: 'M3 4q6-2 9 1 3-3 9-1v16q-6-2-9 1-3-3-9-1zM12 5v16', spark: 'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z',
}
export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill={name === 'play' ? 'currentColor' : 'none'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>
)

/** The colour and the sign of a company, or its first letters when we have no sign. Decoration: the name is always written next to it. */
function labelOf(name: string) {
  const brand = brandOf(name)
  const plain = brand ? null : plainLabel(name)
  return {
    className: brand && isWide(brand) ? ' wide' : '',
    style: { '--label': brand?.label ?? plain!.label } as CSSProperties,
    sign: (part: string) => (brand ? <img className={part} src={signOf(brand)} alt="" /> : <b className={part}>{plain!.letters}</b>),
  }
}
export function Logo({ name }: { name: string }) {
  const { className, style, sign } = labelOf(name)
  return <span className={`logo${className}`} style={style} aria-hidden="true">{sign('sign')}</span>
}
/** The label as a visitor pass, with a hole for the strap: what you get at the reception on the day of the interview. */
export function Pass({ name }: { name: string }) {
  const { className, style, sign } = labelOf(name)
  return <span className={`pass${className}`} style={style} aria-hidden="true">{sign('pass-shade')}{sign('sign')}</span>
}

export const Company = ({ name }: { name: string }) => <span className="company"><Logo name={name} />{name}</span>

/** Text whose technical words can be tapped for an everyday explanation. */
export function Explain({ text, className }: { text: string; className?: string }) {
  const { t } = useT()
  const [open, setOpen] = useState<string | null>(null)
  const note = useId()
  const term = PLAIN.find(entry => entry.id === open)
  return (
    <>
      <p className={className}>{explainPieces(text).map((piece, index) => (piece.term
        ? <button key={index} type="button" className="term" aria-expanded={open === piece.term.id} aria-controls={note} onClick={() => setOpen(open === piece.term!.id ? null : piece.term!.id)}>{piece.text}</button>
        : piece.text))}</p>
      <div id={note} aria-live="polite">{term && text.match(term.match) && <p className="term-note">{t(term.text)}</p>}</div>
    </>
  )
}

export function Notice({ code }: { code: string | null }) {
  const { t } = useT()
  return code ? <p className="notice" role="alert">{errorText(code, t)}</p> : null
}

/** The AI may link only to pages of this site and to LeetCode, whatever a web page has told it to write. */
const SAFE_LINK = /^(#\/[\w\-/?=&%+.,]*|https:\/\/leetcode\.com\/[\w\-/]*)$/

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*(?:[^*]|\*(?!\*))+\*\*|`[^`]+`|\[[^\]\n]+\]\([^)\s]+\))/).map((part, index) => {
    if (part.startsWith('**') && part.length > 4) return <b key={index}>{inline(part.slice(2, -2))}</b>
    if (part.startsWith('`') && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (!link) return part
    const [, label = '', address = ''] = link
    if (!SAFE_LINK.test(address)) return label
    return address.startsWith('#') ? <a key={index} href={address}>{label}</a> : <a key={index} href={address} target="_blank" rel="noopener noreferrer">{label}</a>
  })
}
// Headings become bold lines and list marks become dots.
const tidy = (text: string) => text.replace(/^#{1,6}\s+(.+)$/gm, (_, line: string) => `**${line.replaceAll('**', '')}**`).replace(/^(\s*)[-*]\s+/gm, '$1• ')

/** Minimal formatting for AI messages: code blocks, inline code, bold, lists and safe links. Everything else stays plain text. */
export function Rich({ text }: { text: string }) {
  return (
    <div className="rich">
      {text.split(/```/).map((block, index) => (index % 2
        ? <pre key={index} tabIndex={0}>{block.replace(/^[\w+#-]*\n/, '')}</pre>
        : <Fragment key={index}>{inline(tidy(block))}</Fragment>))}
    </div>
  )
}

/** For an address that leads nowhere. */
export function Missing({ href, label }: { href: string; label: string }) {
  const { t } = useT()
  return (
    <div className="empty missing">
      <h1>{t('Здесь ничего нет|Nothing here|아무것도 없습니다')}</h1>
      <p>{t('Ссылка устарела или в адресе опечатка.|The link is outdated or mistyped.|링크가 오래되었거나 주소가 잘못되었습니다.')}</p>
      <a className="button primary" href={href}>{t(label)}</a>
    </div>
  )
}

/** A row that scrolls sideways on a phone. The chosen item is always brought into view. */
export function Strip({ className, label, group = false, children }: { className: string; label: string; group?: boolean; children: ReactNode }) {
  const row = useRef<HTMLElement>(null)
  const shown = useRef<Element | null>(null)
  useEffect(() => {
    const active = row.current?.querySelector<HTMLElement>('[aria-current],[aria-pressed=true]') ?? null
    if (!active || active === shown.current) return
    shown.current = active
    const { left, width } = active.getBoundingClientRect()
    const box = row.current!.getBoundingClientRect()
    row.current!.scrollLeft += left - box.left - (box.width - width) / 2
  })
  const Tag = group ? 'div' : 'nav'
  return <Tag ref={row as never} className={className} aria-label={label} role={group ? 'group' : undefined}>{children}</Tag>
}

/** Groups in the order of first appearance. Map.groupBy is missing in iPhones before iOS 17.4. */
export function groupBy<Item>(list: Item[], keyOf: (item: Item) => string): [string, Item[]][] {
  const groups = new Map<string, Item[]>()
  for (const item of list) {
    const key = keyOf(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return [...groups]
}

/** A day or a month as reported; a moment in time is shown in the time zone of the reader. */
export const formatDate = (date: string, lang: string) =>
  (date.length > 10 ? new Date(date) : new Date(`${date.length === 7 ? `${date}-01` : date}T12:00:00`)).toLocaleDateString(lang, date.length === 7 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' })

/** A mistake in one part of the page must not leave the whole page blank. `silent` parts simply disappear. */
export class Safe extends Component<{ children: ReactNode; silent?: boolean }, { broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  override render() {
    if (!this.state.broken) return this.props.children
    return this.props.silent ? null : <main><Broken onRetry={() => this.setState({ broken: false })} /></main>
  }
}
function Broken({ onRetry }: { onRetry: () => void }) {
  const { t } = useT()
  return (
    <div className="empty" role="alert">
      <h1>{t('Эта страница сломалась|Something broke on this page|이 페이지에 문제가 생겼습니다')}</h1>
      <p>{t('Прогресс сохранён. Открой страницу ещё раз или перейди в другой раздел.|Your progress is saved. Open the page again or go to another section.|진행 상황은 저장되어 있습니다. 다시 열거나 다른 메뉴로 이동하세요.')}</p>
      <button className="primary" onClick={onRetry}>{t('Открыть ещё раз|Open again|다시 열기')}</button>
    </div>
  )
}

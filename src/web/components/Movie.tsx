import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { beatMs, movieFromPaths, movieFromScene, pictureAt, roomFor, wires, type Beat, type Look, type Movie, type MovieNode, type Room } from '../content/movie.ts'
import type { Drawing } from '../../shared/scene.ts'
import { useT } from '../i18n.tsx'
import { Picture } from './pictures.tsx'
import { FramePlayer, Player, type Stepper } from './players.tsx'

export function useMedia(query: string) {
  return useSyncExternalStore(
    notify => { const media = matchMedia(query); media.addEventListener('change', notify); return () => media.removeEventListener('change', notify) },
    () => matchMedia(query).matches, () => false,
  )
}

interface Moment { step: number; beat: number; arrived: boolean; running: boolean }

/** Plays one step at a time and then waits: the reader decides when to go on. */
function useMovie(movie: Movie, stage: RefObject<HTMLElement | null>, more: boolean) {
  const { t } = useT()
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const [speed, setSpeed] = useState(1)
  const [moment, setMoment] = useState<Moment>({ step: 0, beat: 0, arrived: false, running: false })
  const { step, beat, arrived, running } = moment
  const beats = movie.steps[step]!
  const last = beat === beats.length - 1
  const open = (next: number) => setMoment(still
    ? { step: next, beat: movie.steps[next]!.length - 1, arrived: true, running: false }
    : { step: next, beat: 0, arrived: !movie.steps[next]![0]!.go, running: true })

  // The first step starts by itself, but only when it can be seen.
  const started = useRef(false)
  useEffect(() => {
    if (!stage.current || started.current) return
    const watcher = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting) || started.current) return
      started.current = true
      watcher.disconnect()
      open(0)
    }, { threshold: 0.35 })
    watcher.observe(stage.current)
    return () => watcher.disconnect()
  }, [])

  useEffect(() => {
    if (!running) return
    const { travel, rest } = beatMs(beats[beat]!, t(beats[beat]!.say))
    const timer = setTimeout(() => setMoment(current => {
      if (!current.arrived) return { ...current, arrived: true }
      if (last) return { ...current, running: false }
      return { ...current, beat: beat + 1, arrived: !beats[beat + 1]!.go }
    }), (arrived ? rest : travel) / speed)
    return () => clearTimeout(timer)
  }, [moment, speed])

  const count = movie.steps.length
  const ended = !running && last && arrived
  const stepper: Stepper = {
    step, count, speed, playing: running, part: (beat + (arrived ? 1 : 0.5)) / beats.length,
    go: next => { started.current = true; open(Math.max(0, Math.min(count - 1, next))) },
    toggle: () => {
      started.current = true
      if (running) setMoment({ ...moment, running: false })
      else if (!ended) setMoment({ ...moment, running: true })
      else if (step < count - 1) open(step + 1)
      else if (!more) open(0)
    },
    cycleSpeed: () => setSpeed(speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.5 : 1),
    main: running ? 'pause' : !ended ? 'play' : step < count - 1 ? 'next' : more ? 'wait' : 'again',
    replay: () => open(step),
  }
  return { stepper, moment, beat: beats[beat]! }
}

interface Spot { x: number; y: number; w: number; h: number }
interface Layout { narrow: boolean; width: number; height: number; spots: Record<string, Spot> }

/** The point where the line from the middle of `from` towards `to` leaves the card. */
function edge(from: Spot, to: Spot, gap = 5) {
  const dx = to.x - from.x, dy = to.y - from.y
  const scale = Math.min(dx ? (from.w / 2 + gap) / Math.abs(dx) : Infinity, dy ? (from.h / 2 + gap) / Math.abs(dy) : Infinity, 0.5)
  return { x: from.x + dx * scale, y: from.y + dy * scale }
}

const clamp = (value: number, spot: Spot) => Math.max(spot.x - spot.w / 2 + 16, Math.min(spot.x + spot.w / 2 - 16, value))
/** On a phone the cards stand above each other, so a line leaves through the bottom and arrives at the top, as upright as it can. */
function ports(a: Spot, b: Spot): [{ x: number; y: number }, { x: number; y: number }] | null {
  const down = Math.sign(b.y - a.y)
  if (Math.abs(b.y - a.y) < (a.h + b.h) / 2 + 8) return null
  const x = a.w > b.w ? clamp(b.x, a) : a.x
  return [{ x, y: a.y + down * (a.h / 2 + 4) }, { x: clamp(x, b), y: b.y - down * (b.h / 2 + 4) }]
}

/** A line between two cards. When another card is in the way, the line goes around it. */
function segment(layout: Layout, from: string, to: string) {
  const a = layout.spots[from]!, b = layout.spots[to]!
  const [start, end] = (layout.narrow && ports(a, b)) || [edge(a, b), edge(b, a)]
  const blocked = Object.entries(layout.spots).some(([id, spot]) => id !== from && id !== to && Array.from({ length: 19 }, (_, index) => (index + 1) / 20)
    .some(part => Math.abs(start.x + (end.x - start.x) * part - spot.x) < spot.w / 2 && Math.abs(start.y + (end.y - start.y) * part - spot.y) < spot.h / 2))
  if (!blocked) return { start, rest: `L${end.x} ${end.y}` }
  // Sideways for a column of cards, above or below for a row of cards.
  const column = Math.abs(b.y - a.y) > Math.abs(b.x - a.x)
  const forward = column ? b.y > a.y : b.x > a.x
  const from2 = column ? { x: a.x + (forward ? 1 : -1) * a.w / 2, y: a.y } : { x: a.x, y: a.y - (forward ? 1 : -1) * a.h / 2 }
  const to2 = column ? { x: b.x + (forward ? 1 : -1) * b.w / 2, y: b.y } : { x: b.x, y: b.y - (forward ? 1 : -1) * b.h / 2 }
  const out = (forward ? 1 : -1) * (layout.narrow ? 30 : 58)
  return { start: from2, rest: column ? `C${from2.x + out} ${from2.y} ${to2.x + out} ${to2.y} ${to2.x} ${to2.y}` : `C${from2.x} ${from2.y - out} ${to2.x} ${to2.y - out} ${to2.x} ${to2.y}` }
}

function routeOf(layout: Layout, go: string) {
  const stops = go.split('>')
  const parts = stops.slice(1).map((to, index) => segment(layout, stops[index]!, to))
  return parts.map((part, index) => `${index ? 'L' : 'M'}${part.start.x} ${part.start.y}${part.rest}`).join('')
}

interface StageProps { movie: Movie; moment: Moment; beat: Beat; speed: number; box?: RefObject<HTMLDivElement | null>; label: string; onPick?: ((name: string) => void) | undefined }
export function Stage({ movie, moment, beat, speed, box, label, onPick }: StageProps) {
  const { t } = useT()
  const grid = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [layout, setLayout] = useState<Layout | null>(null)
  const picture = pictureAt(movie, moment.step, moment.beat, moment.arrived)
  const rooms = useMemo(() => Object.fromEntries(movie.nodes.map(entry => [entry.id, roomFor(movie, entry.id)])), [movie])
  const lines = useMemo(() => wires(movie), [movie])
  const columns = Math.max(...movie.nodes.map(entry => entry.at[0])) + 1
  const meters = useMemo(() => [...new Set([...Object.keys(movie.meter ?? {}), ...movie.steps.flat().flatMap(entry => Object.keys(entry.meter ?? {}))])], [movie])

  // The cards are laid out by the browser; the lines need to know where they ended up.
  useLayoutEffect(() => {
    const measure = () => {
      const area = grid.current
      if (!area) return
      // Measured on the box around the drawing: its width does not depend on the answer, while the padding inside does.
      setNarrow(area.parentElement!.clientWidth - 40 < columns * 188)
      const spots: Record<string, Spot> = {}
      for (const card of area.querySelectorAll<HTMLElement>('[data-node]')) {
        const cell = card.offsetParent as HTMLElement
        spots[card.dataset.node!] = { x: card.offsetLeft + card.offsetWidth / 2 + (cell === area ? 0 : cell.offsetLeft), y: card.offsetTop + card.offsetHeight / 2 + (cell === area ? 0 : cell.offsetTop), w: card.offsetWidth, h: card.offsetHeight }
      }
      const next = { narrow, width: area.clientWidth, height: area.clientHeight, spots }
      setLayout(current => (JSON.stringify(current) === JSON.stringify(next) ? current : next))
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(grid.current!)
    for (const card of grid.current!.querySelectorAll('[data-node]')) watcher.observe(card)
    return () => watcher.disconnect()
  }, [movie, narrow])

  const place = ({ at: [column, row] }: MovieNode): { style: CSSProperties; lone: boolean } => {
    const [x, y] = narrow ? [row, column] : [column, row]
    const lone = narrow && movie.nodes.every(other => other.at[0] === column ? other.at[1] === row : Math.abs(other.at[0] - column) >= 1)
    return { lone, style: { gridColumn: lone ? '1 / -1' : `${x * 2 + 1} / span 2`, gridRow: `${y * 2 + 1} / span 2` } }
  }
  const tracks = Math.max(...movie.nodes.map(entry => entry.at[narrow ? 1 : 0])) * 2 + 2
  const travelling = beat.go && !moment.arrived
  const stops = beat.go?.split('>') ?? []
  const inPlace = stops.length === 2 && stops[0] === stops[1]
  const travel = `${beatMs(beat, '').travel / speed}ms`
  const known = (route: string) => layout !== null && route.split('>').every(id => layout.spots[id])

  return (
    <div ref={box} className={`stage ${narrow ? 'narrow' : ''}`} role="img" aria-label={label}>
      {meters.length > 0 && <div className="meters">{meters.map(name => <div key={name}><span>{t(name)}</span><b key={picture.meter[name]}>{t(picture.meter[name] ?? '…')}</b></div>)}</div>}
      <div ref={grid} className="stage-grid" style={{ gridTemplateColumns: `repeat(${tracks}, minmax(0, 1fr))` }}>
        {layout && (
          <svg className="wires" width={layout.width} height={layout.height} aria-hidden="true">
            {lines.filter(pair => pair.every(id => layout.spots[id] && !picture.looks[id]?.hidden)).map(([from, to]) => <path key={`${from}>${to}`} d={routeOf(layout, `${from}>${to}`)} className="wire" />)}
            {Object.keys(picture.flow).filter(known).map(route => <path key={route} d={routeOf(layout, route)} className="wire busy" />)}
            {beat.go && !inPlace && known(beat.go) && <path key={`${moment.step}:${moment.beat}`} d={routeOf(layout, beat.go)} pathLength={1} className={`wire live ${beat.tone || 'ok'}`} style={{ animationDuration: travel }} />}
          </svg>
        )}
        {movie.nodes.map(entry => {
          const { style, lone } = place(entry)
          return <Card key={entry.id} node={entry} look={picture.looks[entry.id]!} room={rooms[entry.id]!} style={style} lone={lone}
            onPick={onPick}
            role={stops.at(-1) === entry.id && moment.arrived ? 'reached' : stops[0] === entry.id && travelling ? 'sending' : ''} />
        })}
        {layout && Object.entries(picture.flow).filter(([route]) => known(route)).flatMap(([route, count]) => Array.from({ length: count }, (_, index) => (
          <i key={`${route}:${index}:${count}`} className="dot" aria-hidden="true" style={{ offsetPath: `path("${routeOf(layout, route)}")`, animationDuration: `${1.9 / speed}s`, animationDelay: `${(-1.9 / speed) * (index / count)}s` }} />
        )))}
        {travelling && beat.tag && known(beat.go!) && (inPlace
          ? <span className={`packet still ${beat.tone || 'ok'}`} style={{ left: layout!.spots[stops[0]!]!.x, top: layout!.spots[stops[0]!]!.y - layout!.spots[stops[0]!]!.h / 2 }}>{t(beat.tag)}</span>
          : <span key={`${moment.step}:${moment.beat}`} className={`packet ${beat.tone || 'ok'} ${stops.length > 2 ? 'through' : ''}`} style={{ offsetPath: `path("${routeOf(layout!, beat.go!)}")`, animationDuration: travel }}>{t(beat.tag)}</span>)}
      </div>
      {movie.steps.flat().some(entry => entry.say) && (
        <div className="subtitles">{movie.steps.flatMap((beats, step) => beats.map((entry, index) => <p key={`${step}:${index}`} className={step === moment.step && index === moment.beat ? 'on' : ''}>{t(entry.say)}</p>))}</div>
      )}
    </div>
  )
}

const PILE = 24
function Card({ node, look, room, style, lone, role, onPick }: { node: MovieNode; look: Look; room: Room; style: CSSProperties; lone: boolean; role: string; onPick?: ((name: string) => void) | undefined }) {
  const { t } = useT()
  const rows = look.rows ?? []
  const parts: ReactNode[] = []
  if (room.mark) parts.push(<span key="mark" className="node-mark">{look.mark ? <span key={look.mark}>{t(look.mark)}</span> : null}</span>)
  if (room.load) parts.push(<span key="load" className={`node-load ${(look.load ?? 0) > 85 ? 'hot' : ''}`}><i style={{ width: `${Math.min(100, look.load ?? 0)}%` }} /><b>{look.load ?? 0}%</b></span>)
  if (room.chart) parts.push(<Chart key="chart" values={look.chart ?? []} limit={look.limit} />)
  if (room.pile) parts.push(<span key="pile" className="node-pile" style={{ '--lines': Math.ceil(Math.min(PILE, room.pile) / 8) } as CSSProperties}>{Array.from({ length: Math.min(PILE, look.pile ?? 0) }, (_, index) => <i key={index} style={{ '--at': index } as CSSProperties} />)}</span>)
  if (room.rows) parts.push(
    <span key="rows" className="node-rows" style={{ '--rows': room.rows } as CSSProperties}>
      {rows.map(([name, value, tone], index) => <span key={`${index}:${name}:${value}:${tone ?? ''}`} className={tone ?? ''}><span>{t(name)}</span><b>{t(value)}</b></span>)}
    </span>)
  return (
    <div className={`cell-of ${lone ? 'lone' : ''}`} style={style}>
      <div data-node={node.id} className={`node ${look.tone ?? ''} ${look.off ? 'off' : ''} ${look.hidden ? 'gone' : ''} ${role} ${onPick ? 'pick' : ''}`} {...(onPick ? { onClick: () => onPick(t(node.name)) } : {})}>
        <span className="node-head">{node.icon && <Picture name={node.icon} />}<strong>{t(node.name)}</strong></span>
        {parts.length > 0 && <span className="node-body">{parts}</span>}
      </div>
    </div>
  )
}

function Chart({ values, limit }: { values: number[]; limit: number | undefined }) {
  const x = (index: number) => (index / Math.max(1, values.length - 1)) * 100
  return (
    <svg className="node-chart" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">
      {limit !== undefined && <line x1="0" x2="100" y1={50 - limit / 2} y2={50 - limit / 2} className="limit" />}
      <polyline points={values.map((value, index) => `${x(index)},${50 - value / 2}`).join(' ')} className={limit !== undefined && (values.at(-1) ?? 0) > limit ? 'over' : ''} />
    </svg>
  )
}

interface MovieProps { movie: Movie; texts: { title: string; text: string }[]; topic?: string | undefined; /** Further steps are still being drawn */ more?: boolean; onPick?: ((name: string) => void) | undefined }
export function MoviePlayer({ movie, texts, topic, more = false, onPick }: MovieProps) {
  const box = useRef<HTMLDivElement>(null)
  const { stepper, moment, beat } = useMovie(movie, box, more)
  const { title, text } = texts[moment.step]!
  return <Player stepper={stepper} title={title} text={text} topic={topic} stage={<Stage movie={movie} moment={moment} beat={beat} speed={stepper.speed} box={box} label={title} onPick={onPick} />} />
}

interface Flow { nodes: string[]; flow: { from: number; to: number; label: string; title: string; text: string; outcome: 'ok' | 'fail' | 'wait' }[] }
/** The same animation for a diagram that is only a list of steps, for example the stages of an interview. */
export function FlowPlayer({ nodes, flow, topic }: Flow & { topic?: string | undefined }) {
  const movie = useMemo(() => movieFromPaths(nodes, flow.map(step => ({ path: [step.from, step.to], tag: step.label, tone: step.outcome }))), [JSON.stringify([nodes, flow])])
  if (flow.length === 0) return null
  return <MoviePlayer movie={movie} texts={flow} topic={topic} />
}

const RESTING: Moment = { step: 0, beat: 0, arrived: true, running: false }
/** Something the AI has drawn. While it is still drawing (`more`), the finished parts are already here and the finished steps can be played. */
export function DrawingPlayer({ drawing, topic, more = false, onPick }: { drawing: Drawing; topic?: string | undefined; more?: boolean; onPick?: (name: string) => void }) {
  const { scene, frames } = drawing
  const movie = useMemo(() => scene && movieFromScene(scene), [JSON.stringify(scene)])
  if (!scene || !movie) return <FramePlayer frames={frames} topic={topic ?? drawing.title} />
  if (scene.steps.length > 0) return <MoviePlayer movie={movie} texts={scene.steps} topic={topic ?? drawing.title} more={more} onPick={onPick} />
  return <section className="player sketch"><Stage movie={movie} moment={RESTING} beat={movie.steps[0]![0]!} speed={1} label={drawing.title} /></section>
}

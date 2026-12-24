import type { Block, Cell, Frame } from '../code/sketch.ts'
import { placesOf } from '../code/sketch.ts'
import { Player, useStepper } from './players.tsx'

/** One drawing: a few rows, a board, a tree. */
export function Blocks({ blocks }: { blocks: Block[] }) {
  return <div className="sketch">{blocks.map((block, index) => <One key={index} block={block} />)}</div>
}
/** The whole idea step by step on a real example. */
export function Walk({ frames, topic }: { frames: Frame[]; topic: string }) {
  const stepper = useStepper(frames.length, 4200)
  const frame = frames[stepper.step]
  return frame ? <Player stepper={stepper} title="" text={frame.say} topic={topic} stage={<Blocks blocks={frame.blocks} />} /> : null
}

const Box = ({ of }: { of: Cell }) => <span className="spot"><b className={`cell ${of.value ? of.tone : 'none'}`}>{of.value}</b>{of.under && <small>{of.under}</small>}</span>
/** What a reader that sees no picture is told. */
const inWords = (cells: (Cell | null)[]) => cells.flatMap(cell => (cell ? [`${cell.value}${cell.under ? ` (${cell.under})` : ''}`] : [])).join(', ')
const LEVEL = 74, STEP = 58, RADIUS = 21

function One({ block }: { block: Block }) {
  switch (block.kind) {
    case 'note': return <p className={`sketch-note ${block.tone}`}>{block.text}</p>
    case 'row': return (
      <div className={block.arrows ? 'sketch-row arrows' : 'sketch-row'}>
        {block.label && <span className="frame-label">{block.label}</span>}
        <div>{block.cells.map((cell, index) => <Box key={index} of={cell} />)}{block.cells.length === 0 && <span className="spot"><b className="cell none" /></span>}</div>
      </div>
    )
    case 'grid': return (
      <div className="sketch-row">
        {block.label && <span className="frame-label">{block.label}</span>}
        <div className={block.rows.length > 6 ? 'sketch-grid small' : 'sketch-grid'} style={{ gridTemplateColumns: `repeat(${block.rows[0]?.length ?? 1}, auto)` }}>{block.rows.flatMap((line, r) => line.map((cell, c) => <b key={`${r}:${c}`} className={`cell ${cell.tone}`}>{cell.value}</b>))}</div>
      </div>
    )
    case 'bars': {
      const top = Math.max(...block.cells.map(cell => Number(cell.value)), 1), { water } = block
      return (
        <div className="sketch-bars">{block.cells.map((cell, index) => (
          <span key={index} className={water && index >= water[0] && index < water[1] ? 'spot wet' : 'spot'} style={water ? { '--water': `${(water[2] / top) * 120}px` } as React.CSSProperties : undefined}>
            <i className={`bar ${cell.tone}`} style={{ height: `${Math.max(3, (Number(cell.value) / top) * 120)}px` }} /><b>{cell.value}</b><small>{cell.under || ' '}</small>
          </span>
        ))}</div>
      )
    }
    case 'spans': return (
      <div className="sketch-row">
        {block.label && <span className="frame-label">{block.label}</span>}
        <div className="sketch-spans">
          {block.at !== null && <i style={{ left: `${(block.at / block.end) * 100}%` }} />}
          {block.spans.map((span, index) => <span key={index} className={`cell ${span.tone}`} style={{ marginLeft: `${(span.from / block.end) * 100}%`, width: `${Math.max(1, ((span.to - span.from) / block.end) * 100)}%` }}><b>{span.from}–{span.to}</b></span>)}
        </div>
      </div>
    )
    case 'tree': {
      const places = placesOf(block.nodes), shown = places.filter((_, index) => block.nodes[index])
      const width = Math.max(...shown.map(place => place.x), 0) * STEP + 2 * RADIUS + 24, height = Math.max(...shown.map(place => place.y), 0) * LEVEL + 2 * RADIUS + 26
      const x = (index: number) => places[index]!.x * STEP + RADIUS + 12, y = (index: number) => places[index]!.y * LEVEL + RADIUS + 3
      return (
        <svg className="sketch-picture" viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width * 1.15 }} role="img" aria-label={inWords(block.nodes)}>
          {block.nodes.map((node, index) => node && places[index]!.parent >= 0 && <line key={index} x1={x(places[index]!.parent)} y1={y(places[index]!.parent)} x2={x(index)} y2={y(index)} />)}
          {block.nodes.map((node, index) => node && <g key={index} className={node.tone}><circle cx={x(index)} cy={y(index)} r={RADIUS} /><text x={x(index)} y={y(index)}>{node.value}</text>{node.under && <text className="small" x={x(index)} y={y(index) + RADIUS + 14}>{node.under}</text>}</g>)}
        </svg>
      )
    }
    case 'graph': {
      const width = 380, down = 1.38, height = 72 + Math.max(...block.nodes.map(node => node.y)) * down, of = (id: string) => { const node = block.nodes.find(entry => entry.id === id)!; return { x: 30 + (node.x / 100) * (width - 60), y: 26 + node.y * down } }
      return (
        <svg className="sketch-picture" viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width * 1.1 }} role="img" aria-label={`${inWords(block.nodes)}. ${block.edges.map(edge => `${edge.from} ${edge.arrow ? '→' : '–'} ${edge.to}${edge.label ? ` ${edge.label}` : ''}`).join(', ')}`}>
          {block.edges.map((edge, index) => {
            const from = of(edge.from), to = of(edge.to), length = Math.hypot(to.x - from.x, to.y - from.y) || 1, dx = (to.x - from.x) / length, dy = (to.y - from.y) / length
            // Two arrows between the same nodes run side by side.
            const shift = block.edges.some(other => other.from === edge.to && other.to === edge.from) ? 8 : 0, end = RADIUS + (edge.arrow ? 7 : 0)
            const x1 = from.x + dx * RADIUS - dy * shift, y1 = from.y + dy * RADIUS + dx * shift, x2 = to.x - dx * end - dy * shift, y2 = to.y - dy * end + dx * shift
            return (
              <g key={index} className={`edge ${edge.tone}`}><line x1={x1} y1={y1} x2={x2} y2={y2} />
                {edge.arrow && <path d={`M${x2 + dx * 6} ${y2 + dy * 6}L${x2 - dx * 5 - dy * 6} ${y2 - dy * 5 + dx * 6}L${x2 - dx * 5 + dy * 6} ${y2 - dy * 5 - dx * 6}Z`} />}
                {edge.label && <text className="small" x={(x1 + x2) / 2 - dy * 13} y={(y1 + y2) / 2 + dx * 13}>{edge.label}</text>}</g>
            )
          })}
          {block.nodes.map(node => { const { x, y } = of(node.id); const wide = Math.max(RADIUS, node.value.length * 4.8 + 10); return <g key={node.id} className={node.tone}><rect x={x - wide} y={y - RADIUS} width={wide * 2} height={RADIUS * 2} rx={RADIUS} /><text x={x} y={y}>{node.value}</text>{node.under && <text className="small" x={x} y={y + RADIUS + 14}>{node.under}</text>}</g> })}
        </svg>
      )
    }
  }
}

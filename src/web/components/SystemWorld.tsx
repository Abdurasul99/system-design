import type { CSSProperties, ReactNode } from 'react'

// An isometric model of a web system. x runs to the lower right, y to the lower left, z up; one unit is SCALE pixels.
const SCALE = 40
type Point = [x: number, y: number, z?: number]
const project = ([x, y, z = 0]: Point) => [(x - y) * 0.866 * SCALE, (x + y) * 0.5 * SCALE - z * SCALE] as const
const points = (list: Point[]) => list.map(point => project(point).map(value => value.toFixed(1)).join(',')).join(' ')
const route = (list: Point[]) => `M${list.map(point => project(point).map(value => value.toFixed(1)).join(' ')).join('L')}`

const TONES = {
  white: ['#ffffff', '#d9edfd', '#b9ddf9'],
  sky: ['#8fd2ff', '#53b4f7', '#3a9fe9'],
  blue: ['#47aef8', '#1486e6', '#0a6fd0'],
} as const
type Tone = keyof typeof TONES
interface Box { x: number; y: number; z?: number; w: number; d: number; h: number; tone: Tone }

function Block({ x, y, z = 0, w, d, h, tone }: Box) {
  const [top, left, right] = TONES[tone]
  const roof = z + h
  return (
    <>
      <polygon fill={left} points={points([[x, y + d, roof], [x + w, y + d, roof], [x + w, y + d, z], [x, y + d, z]])} />
      <polygon fill={right} points={points([[x + w, y, roof], [x + w, y + d, roof], [x + w, y + d, z], [x + w, y, z]])} />
      <polygon fill={top} points={points([[x, y, roof], [x + w, y, roof], [x + w, y + d, roof], [x, y + d, roof]])} />
    </>
  )
}

const Shadow = ({ x, y, w, d }: Omit<Box, 'h' | 'tone'>) => <polygon fill="#0a74d9" opacity=".12" points={points([[x, y + d], [x + w, y + d], [x + w, y], [x + w + 0.9, y + 0.45], [x + w + 0.9, y + d + 0.45], [x + 0.9, y + d + 0.45]])} />

function Rise({ order, children }: { order: number; children: ReactNode }) {
  return <g className="world-rise" style={{ '--order': order } as CSSProperties}>{children}</g>
}

/** Units in a rack with gaps between them and a lamp on each. */
function Server({ x, y, units, tone }: { x: number; y: number; units: number; tone: Tone }) {
  return (
    <>
      <Shadow x={x} y={y} w={1.7} d={1.7} />
      {Array.from({ length: units }, (_, level) => level).map(level => {
        const z = level * 0.72
        const [lampX, lampY] = project([x + 0.28, y + 1.7, z + 0.3])
        return (
          <g key={level}>
            <Block x={x} y={y} z={z} w={1.7} d={1.7} h={0.6} tone={tone} />
            <polygon fill={tone === 'white' ? '#8fc6f0' : '#bfe4ff'} points={points([[x + 0.65, y + 1.7, z + 0.36], [x + 1.45, y + 1.7, z + 0.36], [x + 1.45, y + 1.7, z + 0.24], [x + 0.65, y + 1.7, z + 0.24]])} />
            <circle className="world-lamp" style={{ '--order': level + x + y } as CSSProperties} cx={lampX} cy={lampY} r="3.4" fill={tone === 'white' ? '#1486e6' : '#ffffff'} />
          </g>
        )
      })}
    </>
  )
}

function Database({ x, y }: { x: number; y: number }) {
  const [cx, ground] = project([x, y])
  const rx = 1.15 * 1.2247 * SCALE
  const ry = 1.15 * 0.7071 * SCALE
  return (
    <>
      <ellipse cx={cx + 24} cy={ground + 14} rx={rx} ry={ry} fill="#0a74d9" opacity=".12" />
      {[0, 1, 2].map(level => {
        const base = ground - level * 38
        const [top, left] = TONES[level === 1 ? 'white' : 'blue']
        return (
          <g key={level}>
            <path fill={left} d={`M${cx - rx} ${base - 31}V${base}A${rx} ${ry} 0 0 0 ${cx + rx} ${base}V${base - 31}Z`} />
            <ellipse cx={cx} cy={base - 31} rx={rx} ry={ry} fill={top} />
          </g>
        )
      })}
    </>
  )
}

function Screen({ x, y, d, h }: { x: number; y: number; d: number; h: number }) {
  const face = (from: number, to: number, low: number, high: number): Point[] => [[x + 0.3, y + from, high], [x + 0.3, y + to, high], [x + 0.3, y + to, low], [x + 0.3, y + from, low]]
  return (
    <>
      <Shadow x={x} y={y} w={0.3} d={d} />
      <Block x={x} y={y} w={0.3} d={d} h={h} tone="white" />
      <polygon fill="#1486e6" points={points(face(0.14, d - 0.14, 0.2, h - 0.2))} />
      {[0.5, 0.85, 1.2].map((drop, index) => <polygon key={drop} fill="#bfe4ff" points={points(face(0.3, d - (index === 1 ? 0.3 : 0.6), h - drop - 0.14, h - drop))} />)}
    </>
  )
}

const TO_BALANCER: Point[][] = [[[1.2, 5.1], [4, 5.1]], [[1.2, 1.8], [2.4, 1.8], [2.4, 5.1], [4, 5.1]], [[1.2, 8.3], [2.4, 8.3], [2.4, 5.1], [4, 5.1]]]
const TO_DATA: Point[][] = [
  [[4, 5.1], [11.6, 5.1]],
  [[4, 5.1], [5.7, 5.1], [5.7, 1.3], [9.9, 1.3], [9.9, 5.1], [11.6, 5.1]],
  [[4, 5.1], [5.7, 5.1], [5.7, 9.1], [9.9, 9.1], [9.9, 5.1], [11.6, 5.1]],
]
// Every request comes from one screen, takes one server and ends in the database.
const TRIPS = [[0, 1], [1, 0], [2, 2], [0, 2], [1, 1], [2, 0]].map(([from, to]) => route([...TO_BALANCER[from!]!, ...TO_DATA[to!]!]))

export function SystemWorld() {
  return (
    <svg className="world" viewBox="-405 -72 850 560" aria-hidden="true">
      <Block x={-0.4} y={-0.4} z={-0.45} w={13.8} d={11.4} h={0.45} tone="white" />
      <g fill="none" stroke="#a5d6fb" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">{[...TO_BALANCER, ...TO_DATA].map(line => <path key={route(line)} d={route(line)} />)}</g>
      <g className="world-packets">{TRIPS.map((path, index) => (
        <g key={path}><Block x={-0.17} y={-0.17} w={0.34} d={0.34} h={0.34} tone="blue" /><animateMotion dur="7s" begin={`${index * 1.17 - 7}s`} repeatCount="indefinite" path={path} /></g>
      ))}</g>
      <Rise order={0}><Screen x={0.9} y={0.9} d={1.8} h={2.2} /></Rise>
      <Rise order={1}><Screen x={0.9} y={4.5} d={1.2} h={2.5} /></Rise>
      <Rise order={4}><Server x={7} y={0.45} units={3} tone="white" /></Rise>
      <Rise order={2}><Screen x={0.9} y={7.3} d={2} h={1.7} /></Rise>
      <Rise order={3}><Shadow x={3.4} y={4.3} w={1.2} d={1.6} /><Block x={3.4} y={4.3} w={1.2} d={1.6} h={0.55} tone="blue" /><Block x={3.65} y={4.55} z={0.55} w={0.7} d={1.1} h={0.4} tone="sky" /></Rise>
      <Rise order={5}><Server x={7} y={4.25} units={4} tone="blue" /></Rise>
      <Rise order={6}><Server x={7} y={8.25} units={3} tone="white" /></Rise>
      <Rise order={7}><Database x={11.8} y={5.1} /></Rise>
    </svg>
  )
}

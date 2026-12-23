// A system design problem, cut into the five stages of the interview. Texts are "ru|en|ko".
import type { Stage } from '../../../shared/design.ts'
import { node, type IconName, type Look, type Movie } from '../movie.ts'

export interface Load { /** People a day */ users: number; /** Records one person creates in a day */ actions: number; /** Reads for every record */ reads: number; /** Size of a record */ bytes: number; /** Size of what one read returns, when it is not one record */ sent?: number; /** How long records are kept; 0 when they live only for minutes */ years: number }
export interface Design {
  id: string
  title: string
  level: 'Easy' | 'Medium' | 'Hard'
  /** The lesson that shows the main idea */
  lesson: number
  /** What the interviewer says */
  ask: string
  load: Load
  clarify: [question: string, answer: string][]
  numbers: string[]
  api: string[]
  contract: string[]
  /** Parts of the diagram and where they stand */
  nodes: [icon: IconName, name: string, column: number, row: number][]
  /** `way`: the numbers of the parts on the way, for example "0>1" */
  scheme: { way: string; tag: string; tone?: 'fail' | 'wait'; title: string; text: string }[]
  /** A choice with its price, or a failure with its answer */
  deep: [title: string, text: string][]
  next: string[]
}

/** What a good answer contains, stage by stage. */
export function pointsOf(design: Design, stage: Stage): [title: string, text: string][] {
  if (stage === 'clarify') return design.clarify
  if (stage === 'scheme') return design.scheme.map(step => [step.title, step.text])
  if (stage === 'deep') return design.deep
  return design[stage].map(text => ['', text])
}

/** The diagram of the model answer as an animation. */
export function movieOf({ nodes, scheme }: Design): Movie {
  const calm: Record<string, Look> = Object.fromEntries(nodes.map((_, index) => [`n${index}`, { tone: '', mark: '' }]))
  return {
    nodes: nodes.map(([icon, name, column, row], index) => node(`n${index}`, icon, name, column, row)),
    steps: scheme.map(step => {
      const look: Look = { tone: step.tone ?? 'ok', mark: step.tag }, stops = step.way.split('>').map(stop => `n${stop}`)
      return [{ go: stops.join('>'), tag: step.tag, tone: look.tone, say: '', set: { ...calm, [stops.at(-1)!]: look } }]
    }),
  }
}

/** Requests, space and traffic. An interview does the same with 100 000 seconds a day instead of 86 400. */
export function estimate({ users, actions, reads, bytes, sent = bytes, years }: Load) {
  const perDay = users * actions, writes = perDay / 86_400, read = writes * reads
  return { perDay, writes, reads: read, peakWrites: writes * 3, peakReads: read * 3, dayBytes: perDay * bytes, totalBytes: perDay * bytes * 365 * years, traffic: read * sent }
}

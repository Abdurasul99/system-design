import { useMemo } from 'react'
import type { Problem } from '../code/problem.ts'
import { lessonOf } from '../content/problems/sketches/index.ts'
import { useT } from '../i18n.tsx'
import { Blocks, Walk } from './Sketch.tsx'

/** The picture of a hint: a still one for the first two, the whole run for the third. */
export default function HintSketch({ problem, hint }: { problem: Problem; hint: number }) {
  const { t, lang } = useT()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lesson = useMemo(() => lessonOf(problem, t), [problem, lang])
  if (!lesson) return null
  return hint === 2 ? <Walk frames={lesson.walk} topic={problem.title} /> : <Blocks blocks={hint ? lesson.two : lesson.one} />
}

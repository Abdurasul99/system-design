// Stories for behavioral interviews: the themes they answer and what can be checked in a story without an AI.
import { z } from 'zod'

/** Theme -> its meaning for the AI, and the stored questions that belong to it. */
export const THEMES = {
  conflict: ['Disagreement or conflict with a colleague', /conflict|disagree|co-?worker|credit taken/i],
  pushback: ['Pushing back on a manager, a lead or a product decision', /push back|manager|architect|given direction|product decision/i],
  mistake: ['Own mistake or failure', /mistake|fail|lost .*trust|missed deadline|weakness/i],
  incident: ['Something broke in production and the person took ownership', /broke in production|incident|outage|you owned/i],
  deadline: ['Tight deadline and priorities', /deadline|priorit|delaying/i],
  feedback: ['Critical feedback', /feedback|weakness/i],
  learning: ['Learning something new quickly', /learn/i],
  ambiguity: ['Unclear goals or requirements', /ambigu|unclear/i],
  influence: ['Convincing people without having authority over them', /influenc|across teams|cross-functional/i],
  proud: ['The project the person is proud of, the hardest technical work', /proud|most complex|complex .*project|past projects/i],
  tradeoff: ['A hard trade-off, quality against speed', /trade-?off|quality/i],
  initiative: ['Doing more than was asked, helping others', /outside immediate|initiative|mentor|team experience|daily ai|future workplace/i],
} as const satisfies Record<string, readonly [string, RegExp]>
export type Theme = keyof typeof THEMES
export const THEME_IDS = Object.keys(THEMES) as [Theme, ...Theme[]]
export const themesOf = (title: string) => THEME_IDS.filter(id => THEMES[id][1].test(title))

export const PARTS = ['situation', 'task', 'action', 'result', 'lesson'] as const
export type Part = (typeof PARTS)[number]
const part = z.string().max(4000).default('')
/** `ask`: questions that help to recall the event, when the AI has suggested it */
export const storySchema = z.object({ title: z.string().max(120).default(''), themes: z.array(z.enum(THEME_IDS)).max(THEME_IDS.length).default([]), ask: z.string().max(600).default(''), situation: part, task: part, action: part, result: part, lesson: part })
export type Story = z.infer<typeof storySchema>
export const EMPTY_STORY: Story = { title: '', themes: [], ask: '', situation: '', task: '', action: '', result: '', lesson: '' }

/** Seconds needed to say a text calmly: about 130 words a minute, in Korean about 290 syllables. */
export function secondsToSay(text: string): number {
  const syllables = text.match(/[가-힣]/g)?.length ?? 0
  const words = text.replace(/[가-힣]+/g, ' ').match(/[\p{L}\d][\p{L}\d'’.,-]*/gu)?.length ?? 0
  return Math.round(syllables / 290 * 60 + words / 130 * 60)
}
export const SHORTEST = 75, LONGEST = 180

const count = (text: string, words: RegExp) => text.match(words)?.length ?? 0
// `\b` does not know Cyrillic and Korean letters.
const WE = /(?<!\p{L})(?:we|us|our|ours|мы|нас|нам|нами|наш\p{L}*)(?!\p{L})|우리|저희/giu
const I = /(?<!\p{L})(?:i|i'm|i’m|i'd|i’d|i've|i’ve|me|my|mine|я|меня|мне|мной|мо[йяёеиюим]\p{L}*)(?!\p{L})|제가|저는|저의|제 |내가|나는/giu
/** Numbers as digits or as words that only make sense with a measure. */
const NUMBER = /\d|(?<!\p{L})(?:half|twice|double[ds]?|triple[ds]?|zero|вдвое|втрое|вчетверо|половин\p{L}*|ноль|нуля)(?!\p{L})|절반|두 배|세 배/iu

export type Check = 'complete' | 'length' | 'setup' | 'own' | 'number'
/** Only checks that make sense for what is written so far. */
export function checkStory(story: Story): { id: Check; ok: boolean; seconds?: number; missing?: Part[] }[] {
  const all = PARTS.map(name => story[name]).join(' ')
  if (!all.trim()) return []
  const missing = PARTS.filter(name => !story[name].trim())
  const seconds = secondsToSay(all), setup = secondsToSay(`${story.situation} ${story.task}`), action = secondsToSay(story.action)
  return [
    { id: 'complete', ok: missing.length === 0, missing },
    ...(missing.length < 3 ? [{ id: 'length' as const, ok: seconds >= SHORTEST && seconds <= LONGEST, seconds }] : []),
    ...(story.action.trim() ? [{ id: 'setup' as const, ok: action >= setup }, { id: 'own' as const, ok: count(story.action, WE) <= count(story.action, I) }] : []),
    ...(story.result.trim() ? [{ id: 'number' as const, ok: NUMBER.test(story.result) }] : []),
  ]
}

export const storyReviewSchema = z.object({
  verdict: z.string().describe('One honest sentence: what an interviewer remembers after this story'),
  fixes: z.array(z.object({ part: z.enum(PARTS), problem: z.string(), ask: z.string().describe('A question that helps the person to recall the missing fact') })).max(4),
  followups: z.array(z.string()).max(4),
})
export type StoryReview = z.infer<typeof storyReviewSchema>
export const storyIdeasSchema = z.object({
  ideas: z.array(z.object({
    title: z.string().describe('Up to 8 words'),
    quote: z.string().describe('The words of the CV it is based on, copied exactly'),
    ask: z.string().describe('Two or three questions about what happened there'),
    themes: z.array(z.enum(THEME_IDS)).min(1).max(3),
  })).max(8),
})
export type StoryIdea = z.infer<typeof storyIdeasSchema>['ideas'][number]

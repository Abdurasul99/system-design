import type { Question } from '../../../shared/types.ts'

/** Title of a stored question -> our problem. Kept apart from the problems, which are loaded only when somebody practises. */
const DESIGN_OF: [RegExp, string][] = [
  [/url[- ]short|tiny ?url|short(?:en)? (?:link|url)/i, 'url-shortener'], [/rate limit|throttl|frequency cap/i, 'rate-limiter'], [/leader ?board|top[- ]?k\b|top \d+ |ranking system/i, 'leaderboard'],
  [/news ?feed|social feed|timeline|\btwitter\b|instagram/i, 'news-feed'], [/type-?ahead|auto-?complete|search suggest/i, 'typeahead'], [/\bvideo|youtube|netflix|streaming platform/i, 'video-platform'],
  [/whats ?app|messenger|\bchat\b|chat (?:app|system|service)|messaging (?:app|system|service)/i, 'chat'], [/notification|\balerts?\b/i, 'notifications'], [/schedul|\bcron\b|job queue|task queue/i, 'job-scheduler'],
  [/payment|\bbank(?:ing)?\b|\bwallet\b|\bledger\b|money transfer/i, 'payments'], [/\bbooking\b|\bticket|reservation|cowin|\bappointment|\bhotel\b|\bseats?\b/i, 'ticket-booking'], [/key[- ]value|\bkv\b|distributed cache|in-memory (?:store|database|cache)/i, 'kv-store'],
]
export const designFor = (question: Pick<Question, 'title' | 'category'>) => (question.category === 'system_design' ? DESIGN_OF.find(([pattern]) => pattern.test(question.title))?.[1] ?? null : null)

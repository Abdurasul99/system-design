// Compares a text that an AI has written about a person with the CV. No AI here: a rule does not talk itself into anything.
import { skillsIn } from '../../shared/jobs.ts'

export interface Sources { cv: string; /** What the vacancy says about the company and the work */ vacancy: string; skills: string[]; years: number }

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen']
const NUMBER = /(?<![\d.,])\d{1,15}(?:[.,]\d{1,15}){0,6}/g
/** No answer to a question is longer than this, and a cover letter is much shorter. */
const MOST = 8000
const plainNumber = (text: string) => text.replace(/,(?=\d{3}(?!\d))/g, '').replace(',', '.')
/** "10k" and "10,000" are the same number. */
const numbersIn = (text: string) => new Set([...text.matchAll(/(?<![\d.,])(\d{1,15}(?:[.,]\d{1,15}){0,6})(\s?[kK]\b)?/g)].flatMap(([, digits, thousand]) => (thousand ? [plainNumber(digits!), String(Number(plainNumber(digits!)) * 1000)] : [plainNumber(digits!)])))
const wordsIn = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? [])
const sentencesIn = (text: string) => text.split(/(?<=[.!?。])\s+|\n+/).filter(Boolean)
/** "I have done this and would like to go on at your company": the polite end must not hide the claim at the beginning. */
const partsOf = (sentence: string) => sentence.split(/[;:]|,\s+(?=(?:and|but|so|which|while|I)\b)|\s+(?:and|but|so|while|because)\s+(?=(?:I|would|want|am|hope|look)\b)/)
/** Says openly that something is new for the person. */
const NEW = /\bhaven['’]t\b|\bhave not\b|\bnot (?:yet )?(?:used|worked)|\bno (?:\w+ )?experience|\blearn|\bnew to me\b|아직|배우/i
/** Speaks about the company or about a wish ... */
const THEIRS = /\byour\b|\bwould like\b|\bwant to\b|귀사/i
/** ... unless it also says what the person has done. */
const DONE = /\bI(?:['’]ve| have)?\s+(?:\w+ly\s+)?(?!noticed|liked|admired|enjoyed|followed)(?:\w+ed|led|built|ran|run|wrote|use|know|bring|have)\b|\bmy (?:experience|work|background)\b/i
const isNoClaim = (part: string) => NEW.test(part) || (THEIRS.test(part) && !DONE.test(part))
/** These stand in most vacancies and in few CVs, although everybody knows them. */
const EVERYDAY = new Set(['Git', 'Agile', 'Testing', 'Data structures', 'Distributed systems', 'REST', 'ETL', 'Embedded', 'LLM', 'Machine learning', 'Microservices', 'Security'])

/** Everything in the text that neither the CV nor the vacancy confirms, in the words of the text. */
export function unproven(raw: string, { cv, vacancy, skills, years }: Sources): string[] {
  // A page may put anything into a field, so the length is limited and every pattern below runs in linear time.
  const text = raw.slice(0, MOST).replace(/[^\S\n]+/g, ' ')
  const found = new Set<string>()
  const known = new Set([...skillsIn(cv), ...skills, ...EVERYDAY]), numbers = numbersIn(`${cv}\n${vacancy}`), words = wordsIn(`${cv}\n${vacancy}`)
  for (const sentence of sentencesIn(text)) {
    for (const part of partsOf(sentence)) {
      for (const [phrase, digits, word] of part.matchAll(/(?:(?<![\d.])(\d{1,3}(?:\.\d{1,2})?)|\b([a-z]{3,8})) ?\+? ?(?:years?|년)(?![a-z])/gi)) {
        const claimed = digits ? Number(digits) : NUMBER_WORDS.indexOf(word!.toLowerCase())
        if (claimed > years + 0.5 && claimed < 60 && !isNoClaim(part) && !cv.includes(phrase)) found.add(phrase.trim())
      }
      if (!isNoClaim(part)) for (const skill of skillsIn(part)) if (!known.has(skill)) found.add(skill)
    }
    for (const [digits] of sentence.matchAll(NUMBER)) if (!numbers.has(plainNumber(digits)) && Number(plainNumber(digits)) !== years) found.add(digits)
    // An employer that nobody has heard of. The words may stand in another order than in the CV.
    for (const [, name] of sentence.matchAll(/\b(?:at|joined)\s+((?:[A-Z][\w&'’-]*)(?:\s+[A-Z][\w&'’-]*)*)/g)) if ([...wordsIn(name!.replace(/['’]s\b/g, ''))].some(word => word.length > 2 && !words.has(word))) found.add(name!)
  }
  for (const [gap] of text.matchAll(/\[[^\]\n]{2,40}\]|\{\{[^}]*\}\}|lorem ipsum|\bas an ai (?:language )?(?:model|assistant)\b/gi)) found.add(gap)
  if (/\b(?:ph\.?\s?d|doctorate)\b/i.test(text) && !/\b(?:ph\.?\s?d|doctorate)\b/i.test(cv)) found.add('PhD')
  return [...found]
}

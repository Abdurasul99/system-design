// The second pair of eyes: looks at a filled-in form the way it goes to the company, and at the details behind it.
// No AI: every answer is compared with the CV, the details and the vacancy by rules that can be read and tested.
import { countedYears, countriesIn, isCountry, isNothing, signature, skillsIn, workIn, type Applicant, type Application, type Problem, type Remark, type Vacancy } from '../../shared/jobs.ts'
import { ABOUT_PAY, knownAnswer, PLACE, wishedPay, type Person } from './answers.ts'
import { unproven } from './claims.ts'

type Pair = { question: string; answer: string }
type About = Pick<Vacancy, 'company' | 'title' | 'countries'> & { body?: string }

const digits = (text: string) => text.replace(/\D/g, '')
const address = (text: string) => { const plain = text.toLowerCase().replace(/^https?:\/\/(?:www\.)?/, ''); let end = plain.length; while (plain[end - 1] === '/') end--; return plain.slice(0, end) }
const CYRILLIC = /[а-яё]{3,}/i, HANGUL = /[가-힣]{2,}/
/** Technologies that name a whole job. "AWS" in a title is one tool of many. */
const CRAFT = new Set(['Java', 'Kotlin', 'Swift', 'Objective-C', 'Go', 'Rust', 'C++', 'C#', 'PHP', 'Ruby', 'Scala', 'Elixir', 'Dart', 'Python', 'JavaScript', 'TypeScript', 'React', 'React Native', 'Vue', 'Angular', 'Flutter', 'Android', 'iOS', 'Django', 'Spring', 'ROS', 'Embedded'])

export function reviewAnswers(pairs: Pair[], person: Person, vacancy: About): Remark[] {
  const { contacts, facts } = person
  const remarks: Remark[] = [], add = (index: number, code: Remark['code'], words: string) => { if (!remarks.some(remark => remark.index === index)) remarks.push({ index, code, words: words.slice(0, 200) }) }
  const sources = { cv: person.cvText, vacancy: `${vacancy.company} ${vacancy.title}\n${vacancy.body ?? ''}`, skills: person.profile.skills, years: person.profile.years }
  pairs.forEach(({ question, answer }, index) => {
    const label = question.replace(/\s+/g, ' ').trim(), given = answer.trim()
    if (!given) return
    if (ABOUT_PAY.test(label) && isNothing(given)) {
      // A zero that the person has written into the details is a decision, any other one is a gap.
      const wish = wishedPay(label, facts)
      if (!wish || !isNothing(wish)) add(index, 'salary', given)
      return
    }
    if (/^(?:your |confirm |personal )*e-? ?mail/i.test(label) && contacts.email && given.toLowerCase() !== contacts.email.toLowerCase()) return add(index, 'contact', given)
    // The country code may stand in a field of its own, so only the end counts.
    if (/phone|mobile|contact number/i.test(label) && digits(given).length >= 7 && contacts.phone && digits(given).slice(-7) !== digits(contacts.phone).slice(-7)) return add(index, 'contact', given)
    if (given.length < 500) for (const [name, own] of [['linkedin.com', contacts.linkedin], ['github.com', contacts.github]] as const) if (own && address(given).startsWith(name) && address(given) !== address(own)) return add(index, 'contact', given)
    if (PLACE.test(label) && given.length < 120) {
      const parts = given.split(',').map(part => part.trim())
      if (new Set(parts).size < parts.length) return add(index, 'place', given)
      // A list of towns has offered another one with a similar name.
      const town = parts.length > 1 ? parts[0]!.toLowerCase() : '', own = contacts.city.toLowerCase()
      if (town && !isCountry(town) && !(own && (town.startsWith(own) || own.startsWith(town))) && !person.cvText.toLowerCase().includes(town)) return add(index, 'place', given)
    }
    if (/permanent residen/i.test(label) && facts.authorizedIn) {
      const other = countriesIn(given).filter(code => !facts.authorizedIn!.includes(code))
      if (other.length) return add(index, 'permit', given)
    }
    const yes = /^(yes|no)\b/i.exec(given)?.[1]?.toLowerCase()
    if (yes) {
      const right = knownAnswer({ id: '', label: question, type: 'one', options: ['Yes', 'No'], required: true }, person, vacancy)?.[0]?.toLowerCase()
      if (right && right !== yes && /authori[sz]|sponsor|visa|right to work|permit/i.test(label)) return add(index, 'permit', given)
    }
    if (CYRILLIC.test(given) && !CYRILLIC.test(question)) return add(index, 'language', given.slice(0, 60))
    if (given.length > 80 && HANGUL.test(given) && !HANGUL.test(`${question} ${vacancy.title}`)) return add(index, 'language', given.slice(0, 60))
    if (given.length > 80) { const words = unproven(given, sources); if (words.length) add(index, 'claim', words.join(', ')) }
  })
  const named = skillsIn(vacancy.title).filter(skill => CRAFT.has(skill)), own = new Set([...skillsIn(person.cvText)])
  if (named.length && !named.some(skill => own.has(skill))) add(-1, 'title', named.join(', '))
  return remarks
}

/** What to correct before the next form, the most harmful first. */
export function problemsOf(person: Person & Pick<Applicant, 'facts'>, applications: Pick<Application, 'answers'>[], now = new Date()): Problem[] {
  const { contacts, facts, profile, learned, cvText } = person, problems: Problem[] = []
  const said = (what: RegExp) => Object.entries(learned).filter(([question]) => what.test(question)).map(([, answer]) => answer)

  if (facts.authorizedIn) {
    const [home = null] = countriesIn(contacts.country), [citizen = null] = said(/citizen|nationality/).flatMap(answer => countriesIn(answer.replace(/uzbek\b/i, 'Uzbekistan')))
    // Somebody who already works in the country or is its citizen usually may work there.
    const missing = [facts.company ? home : null, citizen].some(code => code && !facts.authorizedIn!.includes(code))
    if (missing) problems.push({ code: 'permit', home, citizen, given: facts.authorizedIn })
  }
  const zeros = applications.filter(entry => entry.answers.some(({ question, answer }) => ABOUT_PAY.test(question) && isNothing(answer))).length
  if (!facts.salary) problems.push({ code: 'salary', zeros })
  if (!facts.startDate) problems.push({ code: 'notice', said: [...new Set(said(/notice period|start (?:a new role|date|work)|when can you start|availab/))].slice(0, 4) })
  const work = workIn(cvText, now), right = countedYears(work)
  if (work.other >= 6 && work.developer >= 6 && profile.years >= right + 1) problems.push({ code: 'years', years: profile.years, developer: Math.round(work.developer / 1.2) / 10, other: Math.round(work.other / 1.2) / 10, right })
  const names = profile.skills.filter(skill => !skillsIn(cvText).includes(skill))
  if (names.length) problems.push({ code: 'skills', names })
  return problems.filter(problem => !facts.confirmed.includes(signature(problem)))
}

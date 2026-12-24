import assert from 'node:assert/strict'
import { test } from 'node:test'
import { strToU8, zipSync } from 'fflate'
import { knownAnswer, learnKey, toLearn, type Person } from '../../src/server/jobs/answers.ts'
import { kindOf, readCv } from '../../src/server/jobs/cv.ts'
import {
  contactsIn, countriesIn, regionsOf, DEFAULT_WISHES, EMPTY_CONTACTS, EMPTY_FACTS, fitOf, isFaang, isNamed, isHidden, LIMITS, limitsIn, matchAll, missingFacts, plainText, POINTS, profileIn, roleOf, skillsIn, withoutContacts, workIn, yearsIn,
  type FormField, type Vacancy,
} from '../../src/shared/jobs.ts'
import { CV, PDF } from '../jobs.ts'

const NOW = new Date('2026-12-23')
const contacts = contactsIn(CV), profile = profileIn(CV, NOW)
const facts = { ...EMPTY_FACTS, authorizedIn: ['KR'] }
let id = 0
const vacancy = (part: Partial<Vacancy> = {}): Vacancy => ({ id: ++id, company: 'Example', title: `Backend Engineer ${id}`, location: 'Seoul', url: '', role: 'backend', years: 2, skills: ['Node.js', 'PostgreSQL', 'Docker'], countries: ['KR'], remote: false, limits: [], visaHelp: false, postedAt: null, ...part })

test('technologies: whole names, not parts of other words', () => {
  for (const [text, has, not] of [
    ['JavaScript only', 'JavaScript', 'Java'], ['Java and Kotlin', 'Java', 'JavaScript'], ['written in Go, Rust', 'Go', 'C'], ['C/C++ and Linux', 'C', 'C#'], ['Node.js services', 'Node.js', 'Next.js'],
  ] as const) { const found = skillsIn(text); assert.ok(found.includes(has), `${has} in "${text}"`); assert.ok(!found.includes(not), `no ${not} in "${text}"`) }
  assert.ok(!skillsIn('We go to the office and go above and beyond. Go live quickly').includes('Go'))
})

test('titles: only work of developers', () => {
  for (const [title, role] of [['Senior Backend Engineer', 'backend'], ['Full-Stack Developer', 'fullstack'], ['백엔드 개발자', 'backend'], ['Machine Learning Engineer', 'ml'], ['Software Engineer II', 'software'], ['Sales Engineer', null], ['Product Designer', null], ['Mechanical Engineer', null], ['Recruiter', null],
    ['Full Stack Data Scientist', 'ml'], ['Analytics Engineer', 'data'], ['DevOps Engineer, Frontend', 'devops'], ['DevSecOps Engineer II', 'devops'], ['Systems Engineer III', 'devops'], ['Distributed Systems Engineer', 'software'], ['Developer Relations Engineer', null], ['Developer Advocate', null], ['Implementation Consultant, Software', null], ['Senior CPQ Developer', null]] as const) assert.equal(roleOf(title), role, title)
})

test('years: the number of the text, corrected by the title', () => {
  for (const [title, text, years] of [
    ['Backend Engineer', '3+ years of professional experience', 3], ['Backend Engineer', 'at least 2 to 4 years of software experience', 2], ['Backend Engineer', 'Our company was founded 10 years ago', null], ['백엔드 개발자', '경력 3년 이상 개발 경험', 3],
    ['Principal Engineer', '3+ years of experience', 6], ['Senior Engineer', '', 5], ['Software Engineer Intern', '5 years of experience', -1], ['Junior Developer', '', 0],
  ] as const) assert.equal(yearsIn(title, text), years, `${title}: ${text}`)
})

test('places and what closes the door', () => {
  assert.deepEqual(countriesIn('Berlin, Germany; Seoul'), ['KR', 'DE'])
  assert.deepEqual(countriesIn('Remote'), [])
  assert.ok(limitsIn('We are unable to sponsor visas').includes('no_visa'))
  assert.ok(limitsIn('An active security clearance is required').includes('us_person'))
  assert.ok(limitsIn('Fluent German is a must').includes('language:German'))
  assert.deepEqual(limitsIn('German is a plus. Fluent English or German'), [])
})

test('a description loses its HTML, also when it was escaped twice', () => {
  assert.equal(plainText('&lt;p&gt;R&amp;amp;D &lt;b&gt;team&lt;/b&gt;&lt;/p&gt;&lt;li&gt;one&lt;/li&gt;'), 'R&D team\none')
  assert.equal(plainText('<script>alert(1)</script><p>Hi&nbsp;there</p>'), 'Hi there')
})

test('places without a country: an area is not the whole world', () => {
  const at = (location: string) => regionsOf({ countries: countriesIn(location), remote: true, location })
  assert.deepEqual([at('Remote'), at('Remote, Global'), at('Remote, EMEA'), at('Remote, APAC'), at('Remote, AMER'), at('Americas')], [['anywhere'], ['anywhere'], ['europe'], ['asia'], ['us', 'americas'], ['us', 'americas']])
  assert.deepEqual([at('Michigan-Remote'), at('Seoul, South Korea')], [['us'], ['korea']])
})

test('words that only look like a technology', () => {
  for (const [text, not] of [['redistribution of income', 'Redis'], ['a rectangular table', 'Angular'], ['you are embedded in a product team', 'Embedded']] as const) assert.ok(!skillsIn(text).includes(not), text)
  for (const [text, has] of [['Redis, Kafka', 'Redis'], ['Angular 17', 'Angular'], ['embedded Linux', 'Embedded'], ['Golang developer', 'Go'], ['golang', 'Go']] as const) assert.ok(skillsIn(text).includes(has), text)
})

test('fit: what everything else does not make up for', () => {
  const score = (part: Partial<Vacancy>, own = profile) => fitOf(own, facts, vacancy(part)).score
  // The technology of the title and one common programming language.
  assert.ok(score({ title: 'Ruby on Rails Engineer', skills: ['Ruby', 'PostgreSQL', 'Docker', 'Node.js'] }) < 70)
  assert.ok(score({ skills: ['Ruby', 'PostgreSQL', 'Docker', 'Redis'] }) < 70)
  assert.ok(score({ title: 'Engineer (PHP, Node.js)', skills: ['PHP', 'Node.js', 'PostgreSQL', 'Docker'] }) >= 70)
  // A programme for graduates is closed for somebody with three years of work and open for a student.
  assert.ok(score({ years: yearsIn('Software Engineer, New Grad', '') }) < 70)
  assert.ok(score({ years: yearsIn('Graduate Software Engineer', '') }, { ...profile, years: 0 }) >= 70)
  // A text that keeps silent about the years is not a full match.
  assert.ok(score({ years: null }) < score({ years: 2 }))
  // "Git" and "algorithms" stand in every text: they neither help much nor count as missing.
  assert.deepEqual(fitOf(profile, facts, vacancy({ skills: ['Node.js', 'Data structures', 'Distributed systems'] })).lack, [])
  assert.ok(score({ skills: ['Data structures', 'Distributed systems'], years: null }) < 70)
})

test('the percentage is the sum of its parts, and a limit has a reason', () => {
  for (const part of [{}, { years: null }, { years: 5 }, { skills: ['Scala'] }, { role: 'software' as const }]) {
    const { score, parts, limit } = fitOf(profile, facts, vacancy(part))
    assert.equal(score, limit ? Math.min(LIMITS[limit], parts.role + parts.years + parts.skills) : parts.role + parts.years + parts.skills, JSON.stringify(part))
    assert.ok(parts.role <= POINTS.role && parts.years <= POINTS.years && parts.skills <= POINTS.skills)
  }
  const limitOf = (part: Partial<Vacancy>) => fitOf(profile, facts, vacancy(part)).limit
  assert.deepEqual([limitOf({}), limitOf({ years: -1 }), limitOf({ title: 'Ruby Engineer' }), limitOf({ years: 8 }), limitOf({ skills: ['Ruby', 'Docker', 'Redis'] })], [null, 'graduates', 'title', 'level', 'language'])
  assert.equal(POINTS.role + POINTS.years + POINTS.skills, 100)
})

test('the order: fresh vacancies and countries without a visa first, companies take turns', () => {
  const at = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString()
  const order = (list: Vacancy[], wishes = {}) => matchAll({ profile, facts, contacts, wishes: { ...DEFAULT_WISHES, ...wishes } }, list, [], NOW.getTime()).matches.map(match => match.company)
  const abroad = { countries: ['DE'], location: 'Berlin' }
  assert.deepEqual(order([vacancy({ company: 'Old', ...abroad, postedAt: at(900) }), vacancy({ company: 'Fresh', ...abroad, postedAt: at(2) }), vacancy({ company: 'Home', postedAt: at(20) })]), ['Home', 'Fresh', 'Old'])
  assert.deepEqual(order([vacancy({ company: 'A', postedAt: at(1) }), vacancy({ company: 'A', postedAt: at(1) }), vacancy({ company: 'B', postedAt: at(20) })]), ['A', 'B', 'A'])
  // A country can be left out although its region stays; a vacancy that also exists elsewhere remains.
  assert.deepEqual(order([vacancy({ company: 'Berlin', ...abroad }), vacancy({ company: 'Both', countries: ['DE', 'PL'] }), vacancy({ company: 'Seoul' })], { exceptCountries: ['DE'] }).sort(), ['Both', 'Seoul'])
})

test('fit: a suitable vacancy passes 70, another level or craft does not', () => {
  const score = (part: Partial<Vacancy>) => fitOf(profile, facts, vacancy(part))
  assert.equal(score({}).score, 100)
  assert.ok(score({ years: 8 }).score < 80 && score({ years: 8 }).score < score({ years: 4 }).score)
  assert.ok(score({ years: 6, skills: ['Scala', 'Hadoop', 'Flink', 'Cassandra'] }).score < 70)
  assert.deepEqual(score({ skills: ['Node.js', 'Scala'] }).lack, ['Scala'])
  assert.equal(score({ role: 'embedded' }).blocked, 'role')
  assert.equal(score({ limits: ['no_visa'], countries: ['DE'] }).blocked, 'no_visa')
  assert.equal(score({ limits: ['no_visa'] }).blocked, null)
  assert.equal(score({ limits: ['us_person'], countries: ['US'] }).blocked, 'us_person')
  assert.equal(score({ limits: ['language:German'] }).blocked, 'language:German')
  assert.equal(score({ limits: ['language:Korean'] }).blocked, null)
  // One known technology in a short text is not a reason to be sure.
  assert.ok(score({ skills: [], years: null }).score < 80)
})

test('FAANG and hidden companies: the whole name counts', () => {
  for (const name of ['Google', 'Google DeepMind', 'Meta', 'Amazon Web Services', 'Netflix', 'Apple', 'Microsoft', 'Twitch', 'LinkedIn']) assert.ok(isFaang(name), name)
  for (const name of ['Metabase', 'MetaMask', 'Appleton', 'GitLab', 'Amplitude', 'Pineapple']) assert.ok(!isFaang(name), name)
  assert.ok(isHidden({ hideFaang: false, hidden: ['git-lab', 'Stripe '] }, 'stripe'))
  assert.ok(!isHidden({ hideFaang: false, hidden: [''] }, 'Google'))
})

test('the list: threshold, regions, limits per company, nothing twice', () => {
  const applicant = { profile, facts, wishes: { ...DEFAULT_WISHES, perCompany: 2 } }
  const same = { title: 'Backend Engineer', company: 'Twice' }
  const [sent, old] = [vacancy({ company: 'Sent' }), vacancy({ company: 'Old' })]
  const list = [vacancy(), vacancy(), vacancy(), vacancy({ ...same, location: 'Seoul' }), vacancy({ ...same, location: 'Busan' }), vacancy({ countries: ['US'] }), vacancy({ years: 9, skills: ['Scala', 'Hadoop', 'Spark'] }), vacancy({ company: 'Google' }), sent, old, vacancy({ company: 'Sent' }), vacancy({ company: 'Sent' })]
  const at = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString()
  const { matches, counts } = matchAll(applicant, list, [{ vacancyId: sent.id, company: 'Sent', status: 'applied', appliedAt: at(3) }, { vacancyId: old.id, company: 'Old', status: 'skipped', appliedAt: at(3) }], NOW.getTime())
  const companies = matches.map(match => match.company)
  assert.equal(companies.filter(name => name === 'Example').length, 2)
  assert.equal(companies.filter(name => name === 'Twice').length, 1)
  assert.equal(companies.filter(name => name === 'Sent').length, 1)
  assert.ok(!companies.includes('Google') && !companies.includes('Old'))
  assert.deepEqual({ below: counts.below, faang: counts.faang, fit: counts.fit }, { below: 1, faang: 1, fit: 4 })
  assert.equal(matchAll({ ...applicant, wishes: { ...applicant.wishes, hideFaang: false } }, list, []).matches.filter(match => match.company === 'Google').length, 1)
})

test('a CV: contacts, years, roles', () => {
  assert.deepEqual(contacts, { firstName: 'Aziz', lastName: 'Karimov', email: 'aziz.karimov@example.com', phone: '+82 10-1234-5678', city: 'Seoul', country: 'South Korea', linkedin: 'https://linkedin.com/in/aziz-karimov', github: 'https://github.com/azizk', website: '' })
  assert.equal(profile.years, 3)
  assert.ok(profile.roles.includes('backend'))
  assert.deepEqual(profile.languages, ['English', 'Korean'])
  // Study does not count and two jobs at the same time count once.
  assert.deepEqual(workIn('Опыт работы\nА\n01.2024 - 12.2024\nКурсы\n01.2020 - 12.2022', NOW), { developer: 11, other: 0 })
  assert.deepEqual(workIn('경력사항\nA\n2024.01 - 2024.12\n프로젝트\n2020.01 - 2022.12', NOW), { developer: 11, other: 0 })
  assert.deepEqual(workIn('EXPERIENCE\nA\nJan 2024 - Dec 2024\nB\nJun 2024 - Dec 2024\nEDUCATION\nX University\n2018 - 2022', NOW), { developer: 11, other: 0 })
  assert.deepEqual(missingFacts({ contacts: { ...contacts, phone: ' ' }, facts: EMPTY_FACTS }), ['phone', 'authorizedIn'])
})

test('the AI never sees who the person is', () => {
  const clean = withoutContacts(`${CV}\nAddress: 12 Example street\nDate of birth: 1999-01-01\nKarimov Aziz, t.me/azizk, www.azizk.dev`, contacts)
  assert.doesNotMatch(clean, /aziz|karimov|1234-5678|example\.com|Example street|1999-01-01|Seoul/i)
  assert.match(clean, /Example Mobility[\s\S]+Node\.js/)
  // A name that was not recognised stands above the first heading, and lines in other languages count too.
  assert.doesNotMatch(withoutContacts('홍길동\nГон Гиль Дон\nBackend Developer\n경력\nA사\n주소: 서울시 강남구\nАдрес: Сеул, Каннам', EMPTY_CONTACTS), /홍길동|Гиль|강남|Каннам/)
  // A name below the first lines, in a CV that is Korean or Russian from top to bottom.
  const korean = withoutContacts('이력서\n\n\n\n\n\n성명: 홍길동\n경력사항\nA사, 백엔드 개발자\n홍길동은 Node.js를 사용', { ...EMPTY_CONTACTS, firstName: 'Gildong', lastName: 'Hong' })
  assert.match(korean, /A사/)
  assert.doesNotMatch(korean, /성명|이력서|홍길동/)
  assert.match(korean, /Node\.js/)
  for (const head of ['홍길동', '홍 길 동', '이름: 홍길동', 'Hong Gildong (홍길동)\n이름 : 홍길동', '홍길동 (Hong Gildong)', '홍길동 | 백엔드 개발자', '홍길동 - 백엔드 개발자', '백엔드 개발자   홍길동']) assert.doesNotMatch(withoutContacts(`${head}\nBackend\n경력\nA사\n홍길동이 만든 서비스, 홍길동님`, EMPTY_CONTACTS), /홍길동/, head)
  const russian = withoutContacts('Гон Гиль Дон\nСеул\n\n\nОпыт работы\nКомпания А\nГон Гиль Дон писал на Node.js\nФИО: Гон Гиль Дон', { ...EMPTY_CONTACTS, firstName: 'Gildong', lastName: 'Hong' })
  assert.match(russian, /Компания А/)
  assert.doesNotMatch(russian, /Гиль|Гон|Дон/)
  assert.doesNotMatch(withoutContacts('John Smith\njust a text without headings', EMPTY_CONTACTS), /John/)
  for (const [head, surname] of [['И.И. Иванов', 'Иванов'], ['Иванов И. И.', 'Иванов'], ['J.R. Smith', 'Smith'], ['J.R.Smith Jones', 'Jones'], ["Seán O'Brien-Lee", "O'Brien-Lee"]] as const) assert.ok(!withoutContacts(`${head}\nBackend\nExperience\nCompany A\nProject led by ${surname}, Node.js`, EMPTY_CONTACTS).includes(surname), head)
  // A confirmed name is never cut short, however many words it has and however many names the text seems to hold.
  const longName = { ...EMPTY_CONTACTS, firstName: 'Maria da Conceicao', lastName: 'Alves dos Santos Pereira Quintela', city: 'Porto' }
  const crowded = `Experience\nCompany A\n${Array.from({ length: 40 }, (_, n) => `name: Aa${n} Bb${n} Cc${n} Dd${n} Ee${n}`).join('\n')}\nQuintela wrote Node.js services in Porto with Pereira`
  assert.doesNotMatch(withoutContacts(crowded, longName), /Quintela|Pereira|Porto/)
  assert.equal(contactsIn('Node.js React\nJ.R. Smith').lastName, 'Smith')
  assert.ok(!isNamed({ ...contacts, lastName: ' ' }))
})

test('a CV made to keep the server busy is read in a moment', async () => {
  const xml = (text: string) => zipSync({ 'word/document.xml': strToU8(text) })
  const long = (part: string, size = 2_900_000) => part.repeat(Math.ceil(size / part.length))
  const names = (label: string) => Array.from({ length: 6000 }, (_, n) => `${label}: A${n.toString(36)} B${n.toString(36)} C${n.toString(36)}`).join('\n')
  for (const part of [names('name'), names('이름'), Array.from({ length: 9000 }, (_, n) => `가${String.fromCharCode(0xac00 + n)}나`).join('|'), '<', '<a', ' ', '1 ', 'a', 'jan', 'jan ', '2020 ', '2020-', 'a@', 'a.', 'a-', '+1 ', '(1', 'A ', 'http://', 'github.com/', '\n ', '\t', 'Seoul, ', '1'.padEnd(5000), 'address ', '年', 'years of ']) {
    for (const [kind, file] of [['txt', strToU8(long(part) + 'x')], ['docx', xml(long(part, 4_900_000) + 'x')]] as const) {
      const started = performance.now(), text = await readCv(file, kind)
      const found = contactsIn(text)
      profileIn(text, NOW); withoutContacts(text, { ...found, firstName: 'Aziz', lastName: Array.from({ length: 60 }, (_, n) => `K${n}`).join(' ') })
      const took = performance.now() - started
      assert.ok(took < 1500, `${JSON.stringify(part.slice(0, 12))} as ${kind}: ${Math.round(took)} ms`)
    }
  }
})

test('files: PDF, DOCX and TXT by their content, not by their name', async () => {
  const docx = zipSync({ 'word/document.xml': strToU8('<w:document><w:p><w:r><w:t>AZIZ</w:t></w:r><w:r><w:tab/><w:t>R&amp;D</w:t></w:r></w:p><w:p><w:t>Node.js</w:t></w:p></w:document>'), 'word/_rels/document.xml.rels': strToU8('<Relationship Target="https://github.com/azizk"/><Relationship Target="styles.xml"/>') })
  assert.equal(kindOf(docx, 'CV.docx'), 'docx')
  assert.equal(await readCv(docx, 'docx'), 'AZIZ\tR&D\nNode.js\n\nhttps://github.com/azizk')
  const pdf = strToU8(PDF)
  assert.equal(kindOf(pdf, 'whatever.txt'), 'pdf')
  assert.equal(await readCv(pdf, 'pdf'), 'Backend Developer\nNode.js, PostgreSQL')
  assert.equal(kindOf(strToU8('MZ program'), 'CV.pdf'), null)
  assert.equal(kindOf(docx, 'photos.zip'), null)
})

const person: Person = { contacts, profile, facts: { ...facts, visa: 'E-7', salary: '', startDate: 'One month after an offer', relocate: 'yes', company: 'Example Mobility', title: 'Backend Developer', since: '2024-06', degree: "Bachelor's Degree", privacy: true }, learned: {}, cvText: CV }
const korea = { company: 'GitLab', title: 'Backend Engineer', countries: ['KR'] }, germany = { ...korea, countries: ['DE'] }
const YES_NO = ['Yes', 'No']
const ask = (label: string, options: string[] = [], where = korea, more: Partial<FormField> = {}) => knownAnswer({ id: 'x', label, options, type: options.length ? 'one' : 'text', required: true, ...more }, person, where)

test('answers from facts: contacts, permits, dates', () => {
  for (const [label, options, where, answer] of [
    ['First Name', [], korea, ['Aziz']], ['Preferred Last Name', [], korea, ['Karimov']], ['Full name', [], korea, ['Aziz Karimov']], ['Email', [], korea, ['aziz.karimov@example.com']], ['LinkedIn Profile', [], korea, ['https://linkedin.com/in/aziz-karimov']],
    ['Country', ['Japan +81', 'South Korea +82'], korea, ['South Korea +82']], ['What is your current country of residence?', ['Japan', 'South Korea'], korea, ['South Korea']],
    ['Are you legally authorized to work in the country of this job?', YES_NO, korea, ['Yes']], ['Are you legally authorized to work in Germany?', YES_NO, korea, ['No']],
    ['Will you now or in the future require sponsorship for a visa?', YES_NO, korea, ['No']], ['Will you now or in the future require sponsorship for a visa?', YES_NO, germany, ['Yes']],
    ['Will you require visa sponsorship to remain in your current location?', YES_NO, germany, ['No']], ['Can you work without sponsorship?', YES_NO, germany, ['No']],
    ['In what countries do you have the unrestricted right to work?', [], germany, ['South Korea']],
    ['How did you hear about GitLab?', ['LinkedIn', 'GitLab careers page'], korea, ['GitLab careers page']], ['Have you previously worked at GitLab?', YES_NO, korea, ['No']],
    ['Start date month', ['June', 'July'], korea, ['June']], ['Start date year', [], korea, ['2024']], ['When could you start?', [], korea, ['One month after an offer']], ['Are you open to relocation?', YES_NO, korea, ['Yes']],
    ['Gender', ['Male', 'Female', 'Decline To Self Identify'], korea, ['Decline To Self Identify']],
    ['I have read the privacy notice', ['Acknowledge'], korea, ['Acknowledge']],
  ] as const) assert.deepEqual(ask(label, [...options], where as typeof korea), answer, label)
})

test('left to the person: promises, citizenship, two questions in one', () => {
  for (const [label, options, where] of [
    ['I certify that my answers are accurate', ['I agree'], korea], ['I agree to the arbitration agreement and privacy policy', ['I agree'], korea], ['I have read the privacy notice and certify that this is accurate', ['Yes'], korea],
    ['Is your country of citizenship one of the following countries?', YES_NO, korea], ['Are you bound by a non-compete?', YES_NO, korea], ['Did you use AI tools to write this application?', YES_NO, korea],
    ['Are you authorized to work in Germany and will you need sponsorship?', YES_NO, germany], ['What is your expected salary?', [], korea], ['Will you require sponsorship?', YES_NO, { ...korea, countries: ['KR', 'DE'] }], ['Gender', ['Male', 'Female'], korea],
  ] as const) assert.equal(ask(label, [...options], where as typeof korea), null, label)
  assert.equal(ask('Describe a system you are proud of', [], korea, { type: 'long' }), undefined)
})

test('what was typed once is remembered, but not promises, private matters and texts about one company', () => {
  assert.equal(learnKey('Why GitLab? *', 'GitLab'), learnKey('Why Stripe?', 'Stripe'))
  const learned = toLearn([
    { question: 'Notice about your expected salary', answer: '80,000 EUR' }, { question: 'Are you bound by a non-compete?', answer: 'No' }, { question: 'Why GitLab?', answer: 'I use it daily' }, { question: 'Gender', answer: 'Male' },
    { question: 'I certify that this is accurate', answer: 'Yes' }, { question: 'First Name', answer: 'Aziz' }, { question: 'Favourite product', answer: 'GitLab CI' }, { question: 'Tell us more', answer: 'x'.repeat(300) }, { question: 'Will you require sponsorship?', answer: 'No' },
  ], person, { ...korea, countries: ['KR', 'DE'] })
  assert.deepEqual(learned, { 'notice about your expected salary': '80,000 EUR', 'are you bound by a non compete': 'No' })
})

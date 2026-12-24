// The second look at a form: what an AI, a page of a company or an old answer may get wrong. The person and the companies are invented.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { answerForm, knownAnswer, toLearn, waitIn, type Person } from '../../src/server/jobs/answers.ts'
import { unproven } from '../../src/server/jobs/claims.ts'
import { problemsOf, reviewAnswers } from '../../src/server/jobs/review.ts'
import { contactsIn, countedYears, EMPTY_FACTS, helpsWithVisa, isCountry, isNothing, mainLanguage, profileIn, signature, skillsIn, studyIn, workIn, type FormField } from '../../src/shared/jobs.ts'

const NOW = new Date('2026-12-24')
const CV = `Lola Karimova
South Korea, Suwon | lola.karimova@example.com | +82 10-1111-2222 | https://www.linkedin.com/in/lola-karimova-12ab34 | https://lola.example.net/en/cv
PROFESSIONAL EXPERIENCE
Example Robots Inc. | Korea | Software Engineer (Sep 2024 – Present)
• Node.js backend with MQTT parsing and PostgreSQL, ~495 messages/s with 0.3–0.5 s lag.
Sample Mobile | Uzbekistan | Senior System Administrator (Aug 2022 – July 2024)
• PHP forms on a platform for 10,000+ requests per day.
EDUCATION
M.Sc. in IT Business | Sample University, Suwon (Sep 2023 – Feb 2024)
TECHNICAL SKILLS
Python, JavaScript, PHP, SQL, Node.js, PostgreSQL, Kafka, Docker, AWS, Linux
LANGUAGES
English, Korean`
const contacts = contactsIn(CV)
const person: Person = { contacts, profile: { ...profileIn(CV, NOW), years: 3 }, facts: { ...EMPTY_FACTS, authorizedIn: ['UZ'], company: 'Example Robots Inc.', since: '2024-09', school: 'Sample University' }, learned: {}, cvText: CV }
const london = { company: 'Example Rail', title: 'Backend Engineer', countries: ['GB'], body: 'We move 5 million people and use Kubernetes and Go.' }
const look = (question: string, answer: string, where = london, who = person) => reviewAnswers([{ question, answer }], who, where).map(({ code }) => code)[0] ?? null

describe('reading the CV', () => {
  test('the country is no town, in whatever order they stand', () => {
    assert.deepEqual([contacts.city, contacts.country], ['Suwon', 'South Korea'])
    assert.equal(contactsIn(CV.replace('South Korea, Suwon', 'Suwon, South Korea')).city, 'Suwon')
    assert.deepEqual([isCountry('south korea '), isCountry('Singapore'), isCountry('Suwon')], [true, false, false])
  })

  test('the end of a web address is no technology, the name of GitHub still says Git', () => {
    assert.ok(!skillsIn(CV).includes('C#'))
    assert.ok(skillsIn('C# and .NET').includes('C#'))
    assert.ok(skillsIn('https://github.com/lola').includes('Git'))
  })

  test('work next to programming counts half', () => {
    const work = workIn(CV, NOW)
    assert.deepEqual([work, countedYears(work)], [{ developer: 27, other: 23 }, 3])
    assert.deepEqual(workIn('EXPERIENCE\nExample\nSupport Engineer\nJan 2024 - Dec 2024', NOW), { developer: 11, other: 0 })
  })

  test('the dates of the studies are not the dates of the job', () => {
    assert.deepEqual(studyIn(CV, 'Sample University'), ['2023-09', '2024-02'])
    assert.equal(studyIn(CV, 'Another University'), null)
    assert.equal(studyIn(CV, ''), null)
  })
})

describe('what is wrong in a form', () => {
  for (const [name, question, answer, code] of [
    ['a zero as the salary', 'What are your salary expectations?', '0', 'salary'], ['a zero with a currency', 'Expected annual salary', '0 USD', 'salary'], ['a real salary', 'Desired salary', '60,000 EUR', null],
    ['another e-mail', 'Email', 'someone@example.com', 'contact'], ['the own e-mail in capitals', 'Email', 'Lola.Karimova@Example.com', null],
    ['a link that the page has cut', 'LinkedIn URL', 'https://www.linkedin.com/in/lola-karimova', 'contact'], ['the same link with a slash', 'LinkedIn URL', 'linkedin.com/in/lola-karimova-12ab34/', null],
    ['another phone', 'Phone', '+82 10-9999-9999', 'contact'], ['the phone without the country code', 'Phone', '010 1111 2222', null],
    ['the country twice', 'Location', 'South Korea, South Korea', 'place'], ['a village from the list', 'Location (City)', 'So-ri, South Korea', 'place'], ['the own town as the list writes it', 'Location (City)', 'Suwon-si, Gyeonggi-do, South Korea', null], ['the country alone', 'Current location', 'South Korea', null],
    ['a permit that the person does not have', 'Are you legally authorized to work in the United Kingdom?', 'Yes', 'permit'], ['the right answer about sponsorship', 'Will you require visa sponsorship?', 'Yes', null], ['the wrong answer about sponsorship', 'Will you require visa sponsorship?', 'No', 'permit'],
    ['a residence that the details do not know', 'Countries where you hold a right to permanent residency', 'South Korea', 'permit'],
    ['Russian in an English form', 'Why do you want to join us?', 'Хочу развиваться в вашей компании', 'language'],
  ] as const) test(name, () => assert.equal(look(question, answer), code))

  test('a technology in the title that the CV does not name', () => {
    assert.deepEqual(reviewAnswers([], person, { ...london, title: 'Engineer - .NET Backend' }), [{ index: -1, code: 'title', words: 'C#' }])
    assert.deepEqual(reviewAnswers([], person, { ...london, title: 'Backend Engineer (PHP, React)' }), [])
  })

  test('an open question is no mistake', () => assert.deepEqual(reviewAnswers([{ question: 'Expected salary', answer: '' }], person, london), []))
})

describe('a text of the AI against the CV', () => {
  const sources = { cv: CV, vacancy: `${london.company}\n${london.body}`, skills: person.profile.skills, years: 3 }
  test('everything from the CV and the vacancy may be said', () => {
    const letter = 'At Example Robots I built a Node.js backend with MQTT parsing and PostgreSQL that handled 495 messages per second with 0.3–0.5 s lag. Earlier, at Sample Mobile, I wrote PHP forms for 10k requests per day. I have 3 years of experience. I would like to help Example Rail move 5 million people, and I have not used Kubernetes in production yet.'
    assert.deepEqual(unproven(letter, sources), [])
  })
  test('a claim at the end of a very long text is found too', () => {
    const words = 'I like clear interfaces and calm releases. '.repeat(400)
    assert.deepEqual(reviewAnswers([{ question: 'Why us?', answer: `${words}I have 19 years of experience with COBOL.` }], person, london).map(remark => remark.code), ['claim'])
  })
  test('a text made to keep the server busy is checked in a moment', () => {
    for (const part of ['1', '1,', '1.', 'a', 'a ', ' ', '/', 'I ', 'at A ', 'at Aa', '[', '{{', 'and I ', '. ', 'years ', 'x.net/', '+', 'a.']) {
      // How the time grows says more than the time itself: another program may be busy too. Four times the text takes 4 times as long, or 16 times with a slow pattern.
      const least = (size: number) => Math.min(...[1, 2, 3].map(() => {
        const text = part.repeat(Math.ceil(size / part.length)), started = performance.now()
        reviewAnswers([{ question: 'Why us?', answer: text }, { question: 'LinkedIn', answer: `linkedin.com${text}` }, { question: 'Expected salary', answer: text }, { question: 'Location', answer: text }], person, london)
        return performance.now() - started
      }))
      const slow = () => { const [short, long] = [least(5000), least(20_000)]; return long > 60 && long / short > 9 }
      assert.ok(!(slow() && slow() && slow()), `${JSON.stringify(part)}: the time grows faster than the text`)
    }
  })
  for (const [name, text, found] of [
    ['a number', 'I raised the throughput to 2,000 messages per second.', ['2,000']], ['a technology of the vacancy', 'I run Kubernetes clusters every day.', ['Kubernetes']], ['more years', 'I have five years of backend experience.', ['five years']],
    ['a claim before a polite end', 'I have led Kubernetes migrations for nine years and would like to continue this at your company.', ['nine years', 'Kubernetes']], ['a claim next to "your"', 'I have built Go services like your platform.', ['Go']],
    ['years as a number', 'I bring 6+ years of experience.', ['6+ years', '6']], ['an employer', 'I worked at Example Bank as a developer.', ['Example Bank']], ['a gap', 'Dear [Hiring Manager], I am a developer.', ['[Hiring Manager]']], ['a degree', 'I hold a PhD in computer science.', ['PhD']],
  ] as const) test(`invented: ${name}`, () => assert.deepEqual(unproven(text, sources), [...found]))
})

describe('answers that were right once', () => {
  const field = (label: string, more: Partial<FormField> = {}): FormField => ({ id: label, label, type: 'text', options: [], required: true, ...more })
  const none = { configured: false } as never
  const fill = async (fields: FormField[], learned: Record<string, string> = {}, facts = {}) => (await answerForm(none, fields, { ...person, learned, facts: { ...person.facts, ...facts } }, { ...london, body: '' })).answers

  test('a zero is neither remembered nor given again', async () => {
    assert.deepEqual(['0', '0.00', '0 USD', '-', 'n/a', ''].map(isNothing), Array(6).fill(true))
    assert.deepEqual(['60000', '10', 'Negotiable', '100,000 KRW'].map(isNothing), Array(4).fill(false))
    assert.deepEqual(toLearn([{ question: 'What is your desired salary?', answer: '0' }, { question: 'Education History', answer: '2024' }, { question: 'Would you require a visa for employment here?', answer: 'Yes' }, { question: 'End date year', answer: '2024' }], person, london), {})
    assert.deepEqual(await fill([field('What is your desired salary?')], { 'what is your desired salary': '0' }), {})
  })

  test('the wish is not given as the present salary', async () => {
    assert.deepEqual(await fill([field('Expected salary'), field('What is your current annual salary?')], {}, { salary: '60,000 EUR' }), { 'Expected salary': ['60,000 EUR'] })
  })

  test('one notice period for all companies wins over what was typed somewhere', async () => {
    assert.deepEqual(await fill([field('What is your notice period?')], { 'what is your notice period': '2-3 month' }, { startDate: '1 month' }), { 'What is your notice period?': ['1 month'] })
  })

  // What a person who sends many forms has decided once. The questions stand in real forms like this.
  const decided = { salary: '0', currentSalary: '0', startDate: '3 months', source: 'LinkedIn', privacy: true }
  const given = (label: string, options: string[] = [], more: Partial<FormField> = {}, facts = {}) => knownAnswer(field(label, { options, type: options.length ? 'one' : 'text', ...more }), { ...person, facts: { ...person.facts, ...decided, ...facts } }, london, NOW)
  const tick = { type: 'tick' as const }

  for (const [label, options, more, answer] of [
    ['What is your current total annual salary? (incl. currency)', [], {}, '0'], ['What is your expected monthly base salary for this role? Please enter the amount and indicate the currency', [], {}, '0'], ['What are your salary expectations?', [], { format: 'number' }, '0'],
    ['Desired salary', ['Under 50,000', '50,000 - 80,000', 'Prefer not to say'], {}, 'Prefer not to say'], ['Desired salary', ['0 - 50,000', '50,000 - 80,000'], {}, null], ['Is the salary range of 80,000 - 90,000 acceptable?', ['Yes', 'No'], {}, null], ['Are you comfortable with a salary within this range?', [], {}, null], ['Expected salary currency', [], {}, null],
    ['When would you be available to start? (earliest date or approximate timeframe)', [], {}, '3 months'], ['When can you start a new role?', [], { format: 'date' }, '2027-03-24'], ['What is your current notice period?', [], {}, '3 months'], ['Notice period', ['Immediately', '1 month', '3 months', 'More than 3 months'], {}, '3 months'],
    ['Notice period', ['0-1 month', '1-3 months', '3-6 months'], {}, '1-3 months'], ['Notice period', ['30 days', '60 days', '90 days', '90+ days or more'], {}, '90 days'], ['Notice period', ['1 month', '13 months', 'Less than 3 months'], {}, null],
    ['Notice period (in days)', [], { format: 'number' }, '90'], ['Notice period in weeks', [], {}, '13'], ['Notice period', [], { format: 'number' }, null], ['When did you start at your current company?', [], {}, undefined], ['What is your availability for an interview?', [], {}, undefined], ['Start date', [], { part: 'work' }, null], ['I can begin on the start date', [], tick, null],
    ['How did you hear about FuriosaAI?', ['LinkedIn', 'Company website', 'Other'], {}, 'LinkedIn'], ['How did you hear about this job?', [], {}, 'LinkedIn'], ['Where did you find this vacancy?', ['Linked In', 'Indeed'], {}, 'Linked In'], ['How did you hear about us?', ['LinkedIn job post', 'LinkedIn message from a recruiter'], {}, 'LinkedIn job post'],
    ['How did you hear about us?', ['Referral', 'Job board', 'Other'], {}, 'Job board'], ['How did you hear about us?', ['Referral', 'University', 'Other'], {}, 'Other'], ['How did you learn Python?', [], {}, undefined],
    ['Do you consent to the Processing of Personal Information in the link below? Yes', [], tick, 'yes'], ['I agree to the processing of my personal data', ['I agree', 'I do not agree'], {}, 'I agree'], ['개인정보 수집 및 이용에 동의합니까?', ['동의하지 않음', '동의함'], {}, '동의함'], ['I acknowledge that I have read the Candidate Privacy Notice', ['I acknowledge'], {}, 'I acknowledge'],
    ['Do you agree to the processing of your personal data, including education and work experience?', ['Yes', 'No'], {}, 'Yes'], ['I agree that my personal data is processed and shared with partner companies', [], tick, null], ['I consent to the transfer of my personal data outside the EU', [], tick, null], ['I agree to store my personal data for future opportunities', ['Yes', 'No'], {}, null],
    ['Do you agree that your personal data is given to other companies?', ['Yes', 'No'], {}, null], ['Do you agree to the processing of your personal data by automated decisions?', ['Yes', 'No'], {}, null], ['개인정보 국외 이전에 동의합니까?', ['동의함', '동의하지 않음'], {}, null], ['민감정보를 포함한 개인정보 처리에 동의합니까?', ['동의함', '동의하지 않음'], {}, null],
    ['I agree to the processing of my personal data for marketing', ['Yes', 'No'], {}, null], ['개인정보 제3자 제공에 동의합니까?', ['동의함', '동의하지 않음'], {}, null], ['I agree to the privacy policy and certify that my answers are accurate', [], tick, null], ['Do you have experience with GDPR?', ['Yes', 'No'], {}, undefined], ['Email me about new jobs', [], tick, null],
  ] as [string, string[], Partial<FormField>, string | null | undefined][]) test(`decided once: ${label} ${options.join(' / ') || more.format || more.type || ''}`, () => assert.deepEqual(given(label, options, more), typeof answer === 'string' ? [answer] : answer))

  test('nothing is agreed to without the permission of the person', () => assert.equal(given('Do you consent to the processing of your personal data?', ['Yes', 'No'], {}, { privacy: false }), null))

  test('a consent is never taken from an older answer', async () => {
    const wide = field('Do you agree that your personal data is shared with partners?', { type: 'one', options: ['Yes', 'No'] }), plain = field('Do you agree to the processing of your personal data, including work experience?', { type: 'one', options: ['Yes', 'No'] })
    const old = { 'do you agree that your personal data is shared with partners': 'Yes', 'do you agree to the processing of your personal data including work experience': 'Yes' }
    assert.deepEqual([await fill([wide, plain], old, { privacy: false }), await fill([wide], old, { privacy: true })], [{}, {}])
    assert.deepEqual(toLearn([wide, plain].map(({ label }) => ({ question: label, answer: 'Yes' })), person, london), {})
  })

  test('a zero of the person is no mistake, a zero against the details is one', () => {
    const who = { ...person, facts: { ...person.facts, ...decided } }
    assert.deepEqual([look('Expected salary', '0', london, who), look('What is your current annual salary?', '0', london, who), look('Expected salary', '0', london, { ...who, facts: { ...who.facts, salary: '60,000 EUR' } })], [null, null, 'salary'])
    assert.ok(!problemsOf(who, [{ answers: [{ question: 'Expected salary', answer: '0' }] }], NOW).some(({ code }) => code === 'salary' || code === 'notice'))
  })

  test('the salary now and the wished one in one question', () => {
    assert.deepEqual(given('Current and expected salary'), ['0'])
    assert.equal(given('Current and expected salary', [], {}, { salary: '60,000 EUR' }), null)
  })

  test('how long until the first day', () => {
    assert.deepEqual(['3 months', '2-3 weeks', 'Three months after an offer', 'Immediately', '2027-03-01', 'Negotiable'].map(waitIn), [{ count: 3, unit: 'month' }, { count: 3, unit: 'week' }, { count: 3, unit: 'month' }, { count: 0, unit: 'day' }, null, null])
    assert.deepEqual([given('When can you start?', [], { format: 'date' }, { startDate: '2 weeks' }), given('When can you start?', [], { format: 'date' }, { startDate: '2027-05-01' }), given('When can you start?', [], { format: 'date' }, { startDate: 'Negotiable' })], [['2027-01-07'], ['2027-05-01'], null])
  })

  test('dates under the university are the dates of the studies, under the company those of the job', async () => {
    const year = (id: string, label: string) => field(label, { id, type: 'one', options: ['2022', '2023', '2024'] })
    const answers = await fill([field('School'), year('a', 'Start date year'), year('b', 'End date year'), field('Company name'), year('c', 'Start date year'), year('d', 'End date year')], { 'end date year': '2024' })
    assert.deepEqual(answers, { School: ['Sample University'], a: ['2023'], b: ['2024'], 'Company name': ['Example Robots Inc.'], c: ['2024'] })
  })

  test('five fields with one name: school, from and to', async () => {
    const months = ['January', 'February', 'September'], years = ['2023', '2024'], history = (id: string, options: string[]) => field('Education History', { id, options, type: options.length ? 'one' : 'text' })
    assert.deepEqual(await fill([history('s', []), history('m1', months), history('y1', years), history('m2', months), history('y2', years)]), { s: ['Sample University'], m1: ['September'], y1: ['2023'], m2: ['February'], y2: ['2024'] })
  })

  test('messages on the phone are declined', () => {
    assert.deepEqual(knownAnswer(field('Phone number', { type: 'one', options: ['Yes - I consent to receiving text messages', 'No - I do not consent to receiving text messages'] }), person, london), ['No - I do not consent to receiving text messages'])
  })
})

describe('the check of the details', () => {
  const sent = [{ answers: [{ question: 'Expected salary', answer: '0' }, { question: 'Current salary', answer: '0' }] }, { answers: [{ question: 'Expected salary', answer: '50,000' }] }]
  const wrong: Person = { ...person, profile: { ...person.profile, years: 4, skills: [...person.profile.skills, 'C#'] }, facts: { ...person.facts, authorizedIn: ['AE'] }, learned: { 'what is your nationality': 'uzbekistan', 'what is your notice period': '2-3 month', 'what is your current notice period': '1 month' } }

  test('every contradiction is named with what is needed to correct it', () => {
    assert.deepEqual(problemsOf(wrong, sent, NOW), [
      { code: 'permit', home: 'KR', citizen: 'UZ', given: ['AE'] }, { code: 'salary', zeros: 1 }, { code: 'notice', said: ['2-3 month', '1 month'] },
      { code: 'years', years: 4, developer: 2.3, other: 1.9, right: 3 }, { code: 'skills', names: ['C#'] },
    ])
  })

  test('what the person has confirmed is not asked again, until it changes', () => {
    const [permit] = problemsOf(wrong, sent, NOW), confirmed = [signature(permit!)]
    const codes = (authorizedIn: string[]) => problemsOf({ ...wrong, facts: { ...wrong.facts, authorizedIn, confirmed } }, sent, NOW).map(problem => problem.code)
    assert.ok(!codes(['AE']).includes('permit'))
    assert.ok(codes(['SG']).includes('permit'))
  })

  test('complete details are quiet', () => {
    assert.deepEqual(problemsOf({ ...person, facts: { ...person.facts, authorizedIn: ['KR', 'UZ'], salary: 'Negotiable', startDate: '1 month' } }, sent, NOW), [])
  })
})

describe('reading a vacancy', () => {
  test('the main language is the one named again and again', () => {
    assert.equal(mainLanguage('Senior Java Developer', 'Java 17, Spring. Some Python scripts.'), 'Java')
    assert.equal(mainLanguage('Software Engineer', 'We use Python, Go, Java or TypeScript.'), null)
    assert.equal(mainLanguage('Backend Engineer', 'Node.js and TypeScript services, React for the admin page, a bit of Python.'), 'JavaScript')
  })
  for (const [text, helps] of [
    ['We offer visa sponsorship and relocation support.', true], ['Visa sponsorship: We do sponsor visas!', true], ['Relocation package provided', true],
    ['We are not able to provide visa support.', false], ['Visa sponsorship is not available for this role.', false], ['You must have authorization related to certain U.S. visa categories, or support future H-1B sponsorship.', false], ['We help our clients.', false],
  ] as const) test(`help with the visa: ${text}`, () => assert.equal(helpsWithVisa(text), helps))
})

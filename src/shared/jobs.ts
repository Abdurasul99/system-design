/** Matching a CV with vacancies. No AI here: it costs nothing, gives the same answer every time and the CV stays on the server. */

export const ROLES = ['backend', 'frontend', 'fullstack', 'mobile', 'data', 'ml', 'devops', 'security', 'qa', 'embedded'] as const
export type Role = (typeof ROLES)[number]
/** `software`: the title does not say which kind. */
export type VacancyRole = Role | 'software'
export const REGIONS = ['korea', 'asia', 'europe', 'us', 'americas', 'anywhere', 'other'] as const
export type Region = (typeof REGIONS)[number]
/** After an application was sent. `skipped`: the person did not want this vacancy. */
export const APPLICATION_STATUSES = ['applied', 'reply', 'interview', 'offer', 'rejected', 'skipped'] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export interface Contacts { firstName: string; lastName: string; email: string; phone: string; city: string; country: string; linkedin: string; github: string; website: string }
export interface Profile { roles: Role[]; skills: string[]; /** Years of paid work */ years: number; languages: string[] }
/** What forms ask and a CV rarely says. An empty text means "not answered yet": such a question is left to the person. */
export interface Facts {
  /** Countries where no visa support is needed; null: not answered yet */
  authorizedIn: string[] | null
  visa: string; /** What the person wants to earn. A zero is sent only when the person wrote it here. */ salary: string; currentSalary: string; startDate: string; relocate: '' | 'yes' | 'no'
  /** The answer to "How did you hear about us?" */
  source: string
  company: string; title: string; since: string
  school: string; degree: string; discipline: string
  /** Agree for me to the processing of my personal data for the application, and tick "I have read the privacy notice" */
  privacy: boolean
  /** Remarks of the check that the person has looked at and wants to keep as they are, see `signature` */
  confirmed: string[]
}
export interface Wishes { regions: Region[]; roles: Role[]; minFit: number; perDay: number; perCompany: number; hideFaang: boolean; hidden: string[]; /** Countries the person does not want, although their region is chosen */ exceptCountries: string[]; /** The extension presses "Submit" itself when nothing in the form is left for the person */ autoSend: boolean }
export interface Applicant { contacts: Contacts; profile: Profile; facts: Facts; wishes: Wishes; cvName: string; updatedAt: string }

export interface Vacancy {
  id: number; company: string; title: string; location: string; url: string
  role: VacancyRole; years: number | null; skills: string[]; countries: string[]; remote: boolean
  /** What closes the door: `no_visa`, `us_person`, `language:German`. `main:Java`: most of the work is done in this language. */
  limits: string[]
  /** The text promises help with the visa or the move */
  visaHelp: boolean
  postedAt: string | null
}
/** Why a vacancy cannot get a high score, whatever else fits */
export type FitLimit = 'graduates' | 'title' | 'level' | 'language' | 'main'
export interface Fit { score: number; /** What the score consists of */ parts: { role: number; years: number; skills: number }; limit: FitLimit | null; have: string[]; lack: string[]; /** Why it is not suitable at all */ blocked: string | null }
export interface Match extends Vacancy { fit: Fit }
export interface Application {
  id: number; vacancyId: number | null; company: string; title: string; location: string; url: string; status: ApplicationStatus
  fit: number | null; cvName: string; answers: { question: string; answer: string }[]; note: string; appliedAt: string; statusAt: string
  /** The day of the interview, "2027-01-10"; empty while it is not known */
  interviewOn: string
  /** Sent by the extension without a look of the person */
  auto: boolean
  /** Mistakes in what was sent */
  remarks: Remark[]
}
/** An application on the pages of the companies: what its vacancy asks for, next to the CV. */
export interface Applied extends Pick<Application, 'id' | 'company' | 'title' | 'url' | 'status' | 'interviewOn' | 'appliedAt'> { have: string[]; lack: string[] }
/**
 * What is wrong with an answer: an empty salary, a contact or a place that is not the person's, a permit against the details,
 * something the CV does not say, a text in another language, a technology in the title that the CV does not name.
 */
export const REMARKS = ['salary', 'contact', 'place', 'permit', 'claim', 'language', 'title'] as const
/** `index`: which answer it is about, -1 for the whole application. `words`: what exactly. */
export interface Remark { index: number; code: (typeof REMARKS)[number]; words: string }
/** Something in the details that would send wrong answers or bring refusals. A permit stops the sending without the person. */
export type Problem =
  | { code: 'permit'; home: string | null; citizen: string | null; given: string[] }
  | { code: 'salary'; zeros: number }
  | { code: 'notice'; said: string[] }
  | { code: 'years'; years: number; developer: number; other: number; right: number }
  | { code: 'skills'; names: string[] }
/** The same remark is not made again after the person has said that all is right. New facts make a new remark. */
/** A zero stands for "I do not want to say", but a company reads a zero. */
export const isNothing = (answer: string) => /^[^\p{L}\d]*0+(?:[.,]0+)?(?:\s*[a-z]{3})?[^\p{L}\d]*$/iu.test(answer) || /^[\s.\-–—_/]*$|^n\/?a$/i.test(answer.trim())
export const signature = (problem: Problem) => JSON.stringify(problem)
export const stopsSending = (problem: Problem) => problem.code === 'permit'
/** What the first page tells about the applications. */
export interface JobNews {
  /** Vacancies that fit; null before there is a CV */
  fit: number | null
  /** How many of them the companies have opened in the last two days */
  fresh: number
  sent: number; perDay: number; replies: number
  interviews: Pick<Application, 'id' | 'company' | 'title' | 'interviewOn'>[]
}
export const FRESH_DAYS = 2
export interface JobsState {
  applicant: Applicant | null
  matches: Match[]
  /** How many vacancies were compared and why the others are not shown */
  counts: { all: number; fit: number; below: number; blocked: number; faang: number }
  applications: Application[]
  problems: Problem[]
  /** Answers that were typed into a form once and are given again: question -> answer */
  learned: Record<string, string>
  /** When the vacancies were last collected, and whether it is happening now */
  updatedAt: string | null; refreshing: boolean
}
/** A question of an application form as the browser extension reads it. */
export const FIELD_TYPES = ['text', 'long', 'one', 'many', 'tick'] as const
export interface FormField {
  id: string; label: string; type: (typeof FIELD_TYPES)[number]; options: string[]; required: boolean
  /** Under which heading it stands, where the label alone does not say it */
  part?: 'study' | 'work'
  /** Which one it is among several with the same label and the same kind of options */
  nth?: number
  /** What the field accepts, where it is more than plain text */
  format?: 'date' | 'number' | undefined
}

// ---- Technologies ----

// A name and how it is written in texts. Short names that are also ordinary words need a stricter pattern.
const TECH: [string, RegExp][] = ([
  ['JavaScript', 'javascript|\\bjs\\b|es6'], ['TypeScript', 'typescript'], ['Python', 'python'], ['Java', '\\bjava\\b(?!\\s*script)'], ['Kotlin', 'kotlin'], ['Swift', '\\bswift\\b|swiftui'], ['Objective-C', 'objective-?c'],
  ['Go', '\\b[Gg]o[Ll]ang\\b|\\bGo\\b(?=[,;/)]|\\s+(?:and|or|developer|engineer|services?|microservices|programming|language|experience)\\b)|(?<=[,/(]\\s?)\\bGo\\b(?=[\\s.,/)]|$)|(?<=\\b(?:in|with|or|and|like|using) )Go\\b(?! (?:to|the|above|beyond|live|from))'],
  ['Rust', '\\bRust\\b'], ['C++', 'c\\+\\+'], ['C#', 'c#|\\.net\\b'], ['C', '\\bC\\b(?=\\s*(?:,|/)\\s*C\\+\\+)|\\bC (?:language|programming)'], ['PHP', '\\bphp\\b|laravel|symfony'], ['Ruby', '\\bruby\\b|\\brails\\b'], ['Scala', '\\bscala\\b'], ['Elixir', 'elixir'], ['Dart', '\\bdart\\b'], ['SQL', '\\bsql\\b'], ['Bash', '\\bbash\\b|shell script'],
  ['Node.js', 'node\\.?js|\\bnode\\b'], ['NestJS', 'nest\\.?js'], ['Express', 'express\\.?js|\\bExpress\\b(?=[,/)])'], ['Django', 'django'], ['Flask', '\\bflask\\b'], ['FastAPI', 'fastapi'], ['Spring', '\\bspring\\b(?!\\s*20)'],
  ['React', '\\breact\\b(?!\\s*native)|react\\.?js'], ['React Native', 'react native'], ['Next.js', 'next\\.?js'], ['Vue', '\\bvue(?:\\.?js)?\\b'], ['Angular', '\\bangular'], ['Svelte', 'svelte'], ['Flutter', 'flutter'], ['Android', 'android'], ['iOS', '\\bios\\b'], ['HTML', '\\bhtml5?\\b'], ['CSS', '\\bcss3?\\b|\\bsass\\b|tailwind'], ['Redux', 'redux'], ['Three.js', 'three\\.?js|webgl'], ['jQuery', 'jquery'],
  ['PostgreSQL', 'postgres'], ['MySQL', 'mysql|mariadb'], ['MongoDB', 'mongo'], ['Redis', '\\bredis\\b'], ['Elasticsearch', 'elastic ?search|opensearch'], ['Cassandra', 'cassandra|scylla'], ['DynamoDB', 'dynamo'], ['Oracle', 'oracle (?:db|database)|pl/sql'], ['SQL Server', 'sql server|mssql'], ['SQLite', 'sqlite'], ['ClickHouse', 'clickhouse'], ['Snowflake', '\\bsnowflake\\b'], ['BigQuery', 'bigquery'],
  ['Kafka', 'kafka'], ['RabbitMQ', 'rabbitmq'], ['MQTT', '\\bmqtt\\b'], ['gRPC', 'grpc'], ['GraphQL', 'graphql'], ['REST', '\\brest(?:ful)?\\b(?= ?-?(?:api|service|endpoint|ful|,|/|\\)))|restful'], ['WebSocket', 'web ?sockets?'], ['Microservices', 'micro-?services?'],
  ['Docker', 'docker|containeri[sz]'], ['Kubernetes', 'kubernetes|\\bk8s\\b|\\beks\\b|\\bgke\\b'], ['AWS', '\\baws\\b|amazon web services|\\bec2\\b|\\bs3\\b'], ['GCP', '\\bgcp\\b|google cloud'], ['Azure', '\\bazure\\b'], ['Terraform', 'terraform'], ['Ansible', 'ansible'], ['Linux', '\\blinux\\b|\\bunix\\b|ubuntu'], ['Nginx', 'nginx'], ['CI/CD', 'ci ?/ ?cd|continuous (?:integration|delivery|deployment)|github actions|gitlab ci'], ['Jenkins', 'jenkins'], ['Git', '\\bgit\\b|github|gitlab|bitbucket'], ['Prometheus', 'prometheus'], ['Grafana', 'grafana'], ['Datadog', 'datadog'], ['Serverless', 'serverless|\\blambda\\b'],
  ['Spark', '\\bspark\\b'], ['Airflow', 'airflow'], ['dbt', '\\bdbt\\b'], ['Hadoop', 'hadoop'], ['Flink', 'flink'], ['ETL', '\\betl\\b|data pipelines?'], ['Pandas', 'pandas|numpy'], ['PyTorch', 'pytorch'], ['TensorFlow', 'tensorflow|keras'], ['Machine learning', 'machine learning|deep learning|\\bml\\b'], ['LLM', '\\bllms?\\b|large language model|generative ai|\\brag\\b'], ['Computer vision', 'computer vision|opencv'],
  ['ROS', '\\bros ?2?\\b(?=[,;/)\\s])'], ['Embedded', 'embedded (?:software|systems?|linux|devices?|c\\b|engineer|develop)|firmware|\\brtos\\b'], ['Testing', 'unit test|test automation|\\bjest\\b|pytest|junit|integration tests?'], ['Selenium', 'selenium'], ['Playwright', 'playwright'], ['Cypress', 'cypress'], ['Security', 'penetration test|appsec|owasp'], ['Distributed systems', 'distributed systems?'], ['Data structures', 'data structures|algorithms'], ['Agile', '\\bagile\\b|\\bscrum\\b'], ['Figma', 'figma'],
] as [string, string][]).map(([name, pattern]) => [name, new RegExp(pattern, name === 'Go' || name === 'C' || name === 'Rust' || name === 'Express' ? '' : 'i')])
export const SKILLS = TECH.map(([name]) => name)
/** The languages somebody writes programs in every day, and the frameworks that stand for one: without any of them the work cannot be done from the first week. */
const CODE = new Set(['JavaScript', 'TypeScript', 'Python', 'Java', 'Kotlin', 'Swift', 'Objective-C', 'Go', 'Rust', 'C++', 'C#', 'C', 'PHP', 'Ruby', 'Scala', 'Elixir', 'Dart', 'Node.js', 'NestJS', 'React', 'Next.js', 'Vue', 'Angular', 'Svelte', 'React Native', 'Flutter', 'Django', 'Flask', 'FastAPI', 'Spring'])
/** The end of an address, as in "example.net/en", is no technology. */
const ADDRESS = /:\/\/|^www\.|\.(?:com|net|org|io|dev|me|app|uz|kr|ru)\//i, SITES = /github|gitlab|bitbucket/i
export function skillsIn(text: string): string[] {
  const plain = text.replace(/[^\s|,;()<>]+/g, word => (ADDRESS.test(word) ? SITES.exec(word)?.[0] ?? ' ' : word))
  return TECH.filter(([, pattern]) => pattern.test(plain)).map(([name]) => name)
}
/** Knowing one of a family is enough to start with the others. */
const FAMILIES: Record<string, string[]> = {
  JavaScript: ['JavaScript', 'TypeScript', 'Node.js', 'NestJS', 'React', 'Next.js', 'Vue', 'Angular', 'Svelte', 'React Native'], Python: ['Python', 'Django', 'Flask', 'FastAPI'], Java: ['Java', 'Spring', 'Kotlin'], 'C#': ['C#'], 'C++': ['C++', 'C'],
  PHP: ['PHP'], Ruby: ['Ruby'], Go: ['Go'], Rust: ['Rust'], Scala: ['Scala'], Swift: ['Swift', 'Objective-C'], Dart: ['Dart', 'Flutter'], Elixir: ['Elixir'],
}
/** The language that a vacancy is really about: it is named again and again, the others once. */
export function mainLanguage(title: string, text: string): string | null {
  const times = (part: string, names: string[]) => TECH.filter(([name]) => names.includes(name)).reduce((sum, [, pattern]) => sum + [...part.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))].length, 0)
  const [first, second] = Object.entries(FAMILIES).map(([name, names]) => ({ name, score: times(text, names) + 3 * times(title, names) })).sort((a, b) => b.score - a.score)
  return first!.score >= 3 && first!.score >= 2 * second!.score ? first!.name : null
}

// ---- Reading a vacancy ----

/** Goes up with every change of the rules below: the stored vacancies are then read again. */
export const RULES = 3

const NOT_A_DEVELOPER = /\b(sales|account|channel|implementation|rpa|marketing|recruit\w*|customer|support|success|solutions?|field|pre-?sales|partner|mechanical|electrical|civil|structural|manufacturing|hardware|industrial|process|chemical|optical|thermal|propulsion|facilities|technician|product manager|program manager|project manager|designer|counsel|legal|finance|analyst|accountant|writer|intern program|director|head of|vp|vice president|chief|president|manager|management|asic|fpga|rtl|silicon|analog|circuit|packaging|quality engineer|supplier|commissioning|network operations|network engineer|salesforce|sap|abap|servicenow|netsuite|workday|devrel|developer (?:relations|advoca\w+|outreach|evangelis\w+|marketing)|evangelist|consultant|consulting|talent|compliance|trainer|instructor|enablement|curriculum|cpq|pigment|anaplan|guidewire|peoplesoft|playable ads)\b/i
const ROLE_OF: [VacancyRole, RegExp][] = [
  // A "Full Stack Data Scientist" is a scientist first, a "DevOps Engineer, Frontend" runs servers.
  ['ml', /scientist|data science|researcher/i], ['data', /data analy|analytics engineer/i], ['devops', /dev(?:sec)?ops|site reliability|\bsre\b/i],
  ['fullstack', /full[\s-]?stack|풀스택/i], ['frontend', /front[\s-]?end|\bweb (?:developer|engineer)|\bui engineer|프론트/i], ['mobile', /\bios\b|android|\bmobile\b|react native|flutter/i],
  ['ml', /machine learning|\bml\b|\bai\b|deep learning|computer vision|\bnlp\b|\bllm|applied scientist|research (?:engineer|scientist)|perception/i],
  ['security', /security|appsec|보안|취약점/i], ['qa', /\bqa\b|\bsdet\b|\btest(?:ing)?\b|quality assurance/i], ['embedded', /embedded|firmware|kernel|robotics|compiler|\bgpu\b|autonom|\bdrivers?\b/i],
  ['backend', /back[\s-]?end|server|\bapi\b|백엔드|서버/i], ['data', /data (?:engineer|platform|infrastructure|scientist)|analytics engineer|database/i],
  ['devops', /(?<!distributed )systems? (?:engineer|administrator)\b|devops|reliability|\bsre\b|cloud engineer|infrastructure engineer|platform engineer|production engineer|kubernetes/i],
  ['software', /software|developer|programmer|개발자|member of (?:the )?technical staff|\bengineer\b/i],
]
export function roleOf(title: string): VacancyRole | null {
  if (NOT_A_DEVELOPER.test(title)) return null
  const role = ROLE_OF.find(([, pattern]) => pattern.test(title))?.[0] ?? null
  // "Engineer II" of a company that also builds machines says too little; a developer's title names the craft.
  return role === 'software' && !/software|developer|programmer|개발자|technical staff|distributed systems|engineer(?:ing)?,? (?:i{1,3}|iv|platform|product|infrastructure|payments|core)\b/i.test(title) ? null : role
}
/** Years of work that a title implies when the text gives no number; -1: for students and fresh graduates only. */
function yearsOfTitle(title: string) {
  if (/\b(intern|internship|working student|student worker|campus|co-op|apprentice\w*|trainee|new ?grads?|graduates?)\b|인턴/i.test(title)) return -1
  if (/\b(junior|jr|entry|associate|early career)\b|신입/i.test(title)) return 0
  if (/\b(staff|principal|distinguished|architect|fellow)\b/i.test(title)) return 8
  if (/\b(lead)\b/i.test(title)) return 7
  if (/\b(senior|sr|시니어)\b|\b(iv|v)\b/i.test(title)) return 5
  return null
}
const WORK = /experience|professional|industry|software|engineering|develop|build|work|hands|programming|경력|경험|개발|실무|relevant|related/i
export function yearsIn(title: string, text: string): number | null {
  const implied = yearsOfTitle(title)
  if (implied === -1) return -1
  // Some texts ask a principal engineer for three years; nobody is invited with that.
  const least = implied === null ? 0 : implied >= 7 ? 6 : implied >= 5 ? 3 : 0
  for (const match of text.matchAll(/(?<![\d.])(\d{1,2})\s*(?:\+|plus|or more)?\s*(?:(?:-|–|—|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)|(\d{1,2})\s*년\s*이상/gi)) {
    const years = Number(match[1] ?? match[2])
    // "10 years on the market" is about the company.
    if (years <= 15 && WORK.test(text.slice(match.index + match[0].length, match.index + match[0].length + 70)) && !/\b(over the (?:last|past)|founded|for (?:over|more than|the past)|company|ago)\b[^.]{0,25}$/i.test(text.slice(Math.max(0, match.index - 40), match.index))) return Math.max(years, least)
  }
  return implied
}

// The code of a country, its region and how it appears in the location of a vacancy.
const COUNTRIES: [string, string, Region, RegExp][] = ([
  ['KR', 'South Korea', 'korea', 'korea|seoul|pangyo|seongnam|busan|서울|판교|대한민국'], ['JP', 'Japan', 'asia', 'japan|tokyo|osaka'], ['SG', 'Singapore', 'asia', 'singapore'], ['IN', 'India', 'asia', 'india\\b|bengaluru|bangalore|hyderabad|mumbai|pune|gurgaon|gurugram|delhi|chennai|noida'], ['CN', 'China', 'asia', 'china|beijing|shanghai|shenzhen'], ['HK', 'Hong Kong', 'asia', 'hong kong'], ['TW', 'Taiwan', 'asia', 'taiwan|taipei'], ['VN', 'Vietnam', 'asia', 'vietnam|hanoi|ho chi minh'], ['TH', 'Thailand', 'asia', 'thailand|bangkok'], ['MY', 'Malaysia', 'asia', 'malaysia|kuala lumpur'], ['ID', 'Indonesia', 'asia', 'indonesia|jakarta'], ['PH', 'Philippines', 'asia', 'philippines|manila'], ['AE', 'United Arab Emirates', 'asia', 'emirates|dubai|abu dhabi|\\buae\\b'], ['SA', 'Saudi Arabia', 'asia', 'saudi|riyadh'], ['IL', 'Israel', 'asia', 'israel|tel aviv'], ['KZ', 'Kazakhstan', 'asia', 'kazakhstan|almaty|astana'], ['UZ', 'Uzbekistan', 'asia', 'uzbekistan|tashkent'], ['TR', 'Türkiye', 'asia', 'turkey|türkiye|istanbul'],
  ['GB', 'United Kingdom', 'europe', 'united kingdom|\\buk\\b|london|england|manchester|edinburgh|scotland|belfast|bristol|cambridge, (?:uk|eng)'], ['IE', 'Ireland', 'europe', 'ireland|dublin'], ['DE', 'Germany', 'europe', 'germany|berlin|munich|münchen|hamburg|cologne|frankfurt'], ['FR', 'France', 'europe', 'france|paris'], ['NL', 'Netherlands', 'europe', 'netherlands|amsterdam|rotterdam'], ['ES', 'Spain', 'europe', 'spain|madrid|barcelona|valencia'], ['PT', 'Portugal', 'europe', 'portugal|lisbon|porto\\b'], ['IT', 'Italy', 'europe', 'italy|milan|rome\\b'], ['PL', 'Poland', 'europe', 'poland|warsaw|krakow|kraków|wroclaw'], ['CZ', 'Czechia', 'europe', 'czech|prague|brno'], ['RO', 'Romania', 'europe', 'romania|bucharest|cluj'], ['BG', 'Bulgaria', 'europe', 'bulgaria|sofia'], ['RS', 'Serbia', 'europe', 'serbia|belgrade'], ['HU', 'Hungary', 'europe', 'hungary|budapest'], ['GR', 'Greece', 'europe', 'greece|athens'], ['SE', 'Sweden', 'europe', 'sweden|stockholm|gothenburg'], ['NO', 'Norway', 'europe', 'norway|oslo'], ['DK', 'Denmark', 'europe', 'denmark|copenhagen|aarhus'], ['FI', 'Finland', 'europe', 'finland|helsinki'], ['EE', 'Estonia', 'europe', 'estonia|tallinn'], ['LT', 'Lithuania', 'europe', 'lithuania|vilnius'], ['LV', 'Latvia', 'europe', 'latvia|riga'], ['CH', 'Switzerland', 'europe', 'switzerland|zurich|zürich|geneva'], ['AT', 'Austria', 'europe', 'austria|vienna'], ['BE', 'Belgium', 'europe', 'belgium|brussels'], ['CY', 'Cyprus', 'europe', 'cyprus|limassol'], ['UA', 'Ukraine', 'europe', 'ukraine|kyiv'], ['EU', 'Europe', 'europe', '\\beurope\\b|\\bemea\\b|\\beu\\b'],
  ['CA', 'Canada', 'americas', 'canada|toronto|vancouver|montreal|montréal|ottawa|waterloo|calgary|ontario|british columbia'], ['BR', 'Brazil', 'americas', 'brazil|brasil|são paulo|sao paulo'], ['MX', 'Mexico', 'americas', '(?<!new )mexico|guadalajara'], ['AR', 'Argentina', 'americas', 'argentina|buenos aires'], ['CO', 'Colombia', 'americas', 'colombia\\b|bogot'], ['CL', 'Chile', 'americas', 'chile\\b|santiago'], ['CR', 'Costa Rica', 'americas', 'costa rica'],
  ['AU', 'Australia', 'other', 'australia|sydney|melbourne|brisbane'], ['NZ', 'New Zealand', 'other', 'new zealand|auckland|wellington'], ['ZA', 'South Africa', 'other', 'south africa|cape town|johannesburg'], ['EG', 'Egypt', 'other', 'egypt|cairo'], ['NG', 'Nigeria', 'other', 'nigeria|lagos'], ['KE', 'Kenya', 'other', 'kenya|nairobi'],
  ['US', 'United States', 'us', 'united states|\\busa?\\b|u\\.s\\.|new york|san francisco|bay area|seattle|austin|boston|chicago|los angeles|denver|atlanta|palo alto|mountain view|sunnyvale|menlo park|san jose(?!, cost)|san mateo|santa clara|washington|\\bnyc\\b|\\bsf\\b|texas|california|colorado|virginia|michigan|ohio\\b|illinois|florida|massachusetts|pennsylvania|minnesota|arizona|utah\\b|oregon|new jersey|carolina|tennessee|missouri|maryland|wisconsin|north america|,\\s*(?:AL|AZ|CA|CO|CT|DC|FL|GA|IL|IN|KY|MA|MD|MI|MN|MO|NC|NJ|NV|NY|OH|OR|PA|RI|TN|TX|UT|VA|WA|WI)\\b(?!, canada)'],
] as [string, string, Region, string][]).map(([code, name, region, pattern]) => [code, name, region, new RegExp(pattern, 'i')])
export const COUNTRY_NAMES: Record<string, string> = Object.fromEntries(COUNTRIES.map(([code, name]) => [code, name]))
export const countriesIn = (location: string) => COUNTRIES.filter(([, , , pattern]) => pattern.test(location)).map(([code]) => code)
/** "Remote, EMEA" names no country and is still not the whole world. */
const AREAS: [RegExp, Region[]][] = [[/\bamer\b|\bamericas?\b|\blatam\b/i, ['us', 'americas']], [/\bemea\b|\beurope(?:an)?\b|\beu\b/i, ['europe']], [/\bapac\b|\basia\b/i, ['asia']]]
export function regionsOf(vacancy: Pick<Vacancy, 'countries' | 'remote' | 'location'>): Region[] {
  const areas = vacancy.countries.length ? [] : AREAS.filter(([pattern]) => pattern.test(vacancy.location)).flatMap(([, regions]) => regions)
  if (areas.length) return areas
  if (!vacancy.countries.length) return [vacancy.remote ? 'anywhere' : 'other']
  return [...new Set(COUNTRIES.filter(([code]) => vacancy.countries.includes(code)).map(([, , region]) => region))]
}

const LANGUAGES = ['German', 'French', 'Spanish', 'Italian', 'Portuguese', 'Dutch', 'Japanese', 'Korean', 'Chinese', 'Mandarin', 'Cantonese', 'Polish', 'Turkish', 'Hebrew', 'Arabic', 'Thai', 'Vietnamese', 'Swedish', 'Russian', 'Ukrainian', 'Hungarian', 'Czech'] as const
const list = LANGUAGES.join('|')
const MUST_SPEAK = [new RegExp(`(?:fluen\\w+|native|proficien\\w+|business[- ]level|professional|excellent|strong)[^.\\n]{0,40}\\b(${list})\\b`, 'gi'), new RegExp(`\\b(${list})\\b[^.\\n]{0,25}(?:fluency|proficiency|is required|required|native|C1|C2)`, 'gi')]
export function limitsIn(text: string): string[] {
  const limits = new Set<string>()
  if (/\b(security clearance|top secret|TS\/SCI|U\.?S\.? persons?\b|(?:must be|require\w*)[^.]{0,30}U\.?S\.? citizen|ITAR)/i.test(text)) limits.add('us_person')
  if (/(?:not|unable to|cannot|can't|don't|doesn't|won't|no)\b[^.]{0,45}(?:sponsor|visa support)|without (?:the need for )?(?:visa |employer |current or future )?sponsorship/i.test(text)) limits.add('no_visa')
  for (const pattern of MUST_SPEAK) for (const match of text.matchAll(pattern)) {
    // "A plus" is a wish; "English or German" leaves a choice.
    const around = text.slice(match.index, match.index + match[0].length + 60)
    if (!/\b(plus|bonus|nice to have|preferred|advantage|desirable|or english)\b/i.test(around) && !/english or\b/i.test(around)) limits.add(`language:${match[1]![0]!.toUpperCase()}${match[1]!.slice(1).toLowerCase()}`)
  }
  return [...limits]
}

const HELP = /(?:visas?|work permits?|immigration|relocation)\b[^.\n]{0,50}\b(?:sponsor\w*|support\w*|assist\w*|help|packages?|provided|covered|offered|available)\b|\b(?:offer|provide|sponsor|support|cover|help\w* with|assist\w* with)\w*\b[^.\n]{0,40}\b(?:visas?|work permits?|relocation)\b/gi
/** The company says that it helps with the visa or the move. "We do not offer visa support" is no help. */
export const helpsWithVisa = (raw: string) => { const text = raw.replace(/\bU\.S\.(?:A\.)?/g, 'US'); return [...text.matchAll(HELP)].some(match => {
  const sentence = text.slice(Math.max(text.lastIndexOf('.', match.index), text.lastIndexOf('\n', match.index)) + 1, match.index + match[0].length + 30)
  return !/\b(?:no|not|unable|cannot|can't|don't|doesn't|won't|isn't|without|unfortunately|require|need|must)\b/i.test(sentence)
}) }

/** Descriptions arrive as HTML, sometimes escaped twice. */
export function plainText(html: string): string {
  const decode = (text: string) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, decimal: string, hex: string, name: string) => {
    if (decimal || hex) { const code = decimal ? Number(decimal) : parseInt(hex, 16); return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '' }
    return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', bull: '•', hellip: '…' } as Record<string, string>)[name.toLowerCase()] ?? all
  })
  const text = /&lt;\/?\w/.test(html) ? decode(html) : html
  return decode(text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<\/(?:p|div|li|h\d|tr|ul|ol)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replaceAll('\0', '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim()
}
/** Everything the matching needs, read once when the vacancy arrives. */
export function describeVacancy(title: string, location: string, text: string, remote = false) {
  const role = roleOf(title), main = mainLanguage(title, text), limits = limitsIn(text)
  return role && { role, years: yearsIn(title, text), skills: skillsIn(`${title}\n${text}`), countries: countriesIn(location), remote: remote || /remote|anywhere|worldwide/i.test(location), limits: main ? [...limits, `main:${main}`] : limits, visa_help: !limits.includes('no_visa') && helpsWithVisa(text) }
}

// ---- Comparing ----

const NEAR: Partial<Record<Role, Partial<Record<VacancyRole, number>>>> = {
  backend: { software: 27, fullstack: 25, data: 14, devops: 14 }, frontend: { software: 20, fullstack: 25, mobile: 10 }, fullstack: { software: 27, backend: 27, frontend: 27 },
  mobile: { software: 18, frontend: 14 }, data: { software: 16, backend: 16, ml: 16 }, ml: { data: 16, software: 14 }, devops: { software: 14, backend: 12 }, embedded: { software: 18 }, security: { devops: 12 }, qa: { software: 8 },
}
/** Texts of vacancies mention these in passing and CVs leave them out, so they never count against a person. */
const SOFT = new Set(['Git', 'Agile', 'Testing', 'Data structures', 'Distributed systems'])
/** Below this a vacancy is another profession. */
const SAME_CRAFT = 10
const closeness = (roles: Role[], role: VacancyRole) => Math.max(0, ...roles.map(own => (own === role ? POINTS.role : NEAR[own]?.[role] ?? 0)))
/** The professions whose vacancies can be shown to a person at all. */
export const relatedRoles = (roles: Role[]) => ([...ROLES, 'software'] as VacancyRole[]).filter(role => closeness(roles, role) >= SAME_CRAFT)
/** That is what a recruiter checks first; nobody outside the company knows the exact rule. The page explains it with the same numbers. */
export const POINTS = { role: 30, years: 30, skills: 40 } as const
/** Points for experience: this many years are missing at most. */
export const YEARS_POINTS = [[0, POINTS.years], [0.5, 27], [1, 21], [2, 12], [3, 5]] as const
/** The text does not say how many years are needed. */
export const YEARS_UNKNOWN = 24
/** Nobody knows everything on a long list, so this part of it counts as all. */
export const SKILLS_ENOUGH = 0.66
export const LIMITS: Record<FitLimit, number> = { graduates: 50, title: 60, level: 65, language: 65, main: 65 }
export function fitOf(profile: Profile, facts: Pick<Facts, 'authorizedIn'>, vacancy: Pick<Vacancy, 'title' | 'role' | 'years' | 'skills' | 'countries' | 'limits'>): Fit {
  const has = (skill: string) => profile.skills.includes(skill)
  const have = vacancy.skills.filter(has), lack = vacancy.skills.filter(skill => !has(skill) && !SOFT.has(skill)), asked = have.length + lack.length
  const role = closeness(profile.roles, vacancy.role)
  const language = vacancy.limits.find(limit => limit.startsWith('language:') && !profile.languages.includes(limit.slice(9)))
  const free = vacancy.countries.some(code => facts.authorizedIn?.includes(code))
  const blocked = role < SAME_CRAFT ? 'role' : vacancy.limits.includes('us_person') && !facts.authorizedIn?.includes('US') ? 'us_person' : vacancy.limits.includes('no_visa') && !free ? 'no_visa' : language ?? null
  // Without a number in the text the level is probably in the middle.
  const missing = (vacancy.years ?? 2) - profile.years
  const enough = YEARS_POINTS.find(([least]) => missing <= least)?.[1] ?? 0
  const years = vacancy.years === -1 ? (profile.years >= 1 ? 6 : POINTS.years) : vacancy.years === null || (vacancy.years === 0 && profile.years >= 3) ? Math.min(YEARS_UNKNOWN, enough) : enough
  // A text with one or two technologies says little about the rest.
  const known = asked < 3 ? (have.length ? 12 + have.length * 8 : asked ? 2 : 9) : Math.min(POINTS.skills, Math.round(POINTS.skills * have.length / asked / SKILLS_ENOUGH))
  const score = role + years + known
  // Some things are not made up for by all the others: a much higher level, a programme for graduates, the technology in the title, not one common programming language.
  const named = score > 60 ? skillsIn(vacancy.title).filter(skill => !SOFT.has(skill)) : []
  const code = vacancy.skills.filter(skill => CODE.has(skill))
  const main = vacancy.limits.find(limit => limit.startsWith('main:'))?.slice(5)
  const limit: FitLimit | null = vacancy.years === -1 && profile.years >= 2 ? 'graduates' : named.length && !named.some(has) ? 'title' : missing > 2 ? 'level' : code.length && !code.some(has) ? 'language' : main && !(FAMILIES[main] ?? [main]).some(has) ? 'main' : null
  return { score: limit ? Math.min(score, LIMITS[limit]) : score, parts: { role, years, skills: known }, limit, have, lack, blocked }
}

const key = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const FAANG = ['meta', 'facebook', 'instagram', 'whatsapp', 'apple', 'amazon', 'aws', 'twitch', 'netflix', 'google', 'alphabet', 'deepmind', 'youtube', 'waymo', 'microsoft', 'linkedin', 'github']
/** FAANG and MAANG with the companies that belong to them. Whole words, so MetaMask is not Meta. */
export const isFaang = (company: string) => FAANG.includes(key(company).split(' ')[0]!) || /^google|^meta platforms/.test(key(company))
export const isHidden = (wishes: Pick<Wishes, 'hideFaang' | 'hidden'>, company: string) => (wishes.hideFaang && isFaang(company)) || wishes.hidden.some(name => key(name) !== '' && key(name) === key(company))

const DAY_MS = 86_400_000
const RECENT_MS = 30 * DAY_MS
/** Old advertisements are answered less often: many of them stay open for years. */
function agePenalty(postedAt: string | null, now: number) {
  const days = postedAt ? (now - Date.parse(postedAt)) / DAY_MS : 100
  return days <= 14 ? 0 : days <= 30 ? 3 : days <= 90 ? 7 : days <= 180 ? 12 : days <= 365 ? 18 : 25
}
export const rolesOf = ({ profile, wishes }: Pick<Applicant, 'profile' | 'wishes'>) => (wishes.roles.length ? wishes.roles : profile.roles)
/** The best vacancies in the order to apply: at most a few per company, nothing that was already sent or skipped. */
export function matchAll(applicant: Pick<Applicant, 'profile' | 'facts' | 'wishes'> & Partial<Pick<Applicant, 'contacts'>>, vacancies: Vacancy[], applications: Pick<Application, 'vacancyId' | 'company' | 'status' | 'appliedAt'>[], now = Date.now()) {
  const { profile, facts, wishes } = applicant
  const done = new Set(applications.map(entry => entry.vacancyId))
  const perCompany = new Map<string, number>()
  for (const entry of applications) if (entry.status !== 'skipped' && now - Date.parse(entry.appliedAt) < RECENT_MS) perCompany.set(key(entry.company), (perCompany.get(key(entry.company)) ?? 0) + 1)
  const counts = { all: vacancies.length, fit: 0, below: 0, blocked: 0, faang: 0 }
  const wanted = { ...profile, roles: rolesOf(applicant) }
  const suitable: Match[] = []
  for (const vacancy of vacancies) {
    if (!regionsOf(vacancy).some(region => wishes.regions.includes(region))) continue
    if (vacancy.countries.length && vacancy.countries.every(code => wishes.exceptCountries.includes(code))) continue
    const fit = fitOf(wanted, facts, vacancy)
    if (fit.blocked === 'role') continue
    if (isHidden(wishes, vacancy.company)) { if (isFaang(vacancy.company)) counts.faang++; continue }
    if (fit.blocked) { counts.blocked++; continue }
    if (fit.score < wishes.minFit) { counts.below++; continue }
    if (!done.has(vacancy.id)) suitable.push({ ...vacancy, fit })
  }
  // Where an answer is most likely comes first: a good fit, a fresh advertisement, the country where the person lives or needs no visa.
  const home = new Set([...facts.authorizedIn ?? [], ...countriesIn(applicant.contacts?.country ?? '')])
  const rank = new Map(suitable.map(match => [match.id, match.fit.score - agePenalty(match.postedAt, now) + (match.countries.some(code => home.has(code)) ? 15 : match.visaHelp ? 10 : match.countries.length ? 0 : 6)]))
  const inOrder = (list: Match[]) => list.sort((a, b) => rank.get(b.id)! - rank.get(a.id)! || (b.postedAt ?? '').localeCompare(a.postedAt ?? '') || a.id - b.id)
  inOrder(suitable)
  const seen = new Set<string>()
  const matches = suitable.filter(({ id, company, title }) => {
    // The same job in five cities is one application.
    const same = `${key(company)}|${key(title)}`
    const used = perCompany.get(key(company)) ?? 0
    if (seen.has(same) || used >= wishes.perCompany) return false
    seen.add(same)
    perCompany.set(key(company), used + 1)
    // The second vacancy of a company waits a little, so its forms do not come one after another.
    rank.set(id, rank.get(id)! - 6 * used)
    return true
  })
  counts.fit = matches.length
  return { matches: inOrder(matches), counts }
}

// ---- Reading a CV ----

const EMAIL = /(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}/g
const PHONE = /(?:\+|\b00)\d[\d\s().-]{7,18}\d|\b0\d{1,2}[-.\s]\d{3,4}[-.\s]\d{4}\b|\(\d{3}\)\s?\d{3}[-.\s]\d{4}|\b\d{3}[-.]\d{3}[-.]\d{4}\b/g
const HEADING = /^(?:[\W\d_]*)(curriculum vitae|resume|résumé|cv|profile|summary|contact\w*|about(?: me)?)\W*$/i
const link = (text: string, site: string) => new RegExp(`(?:https?://)?(?:[a-z]{2,3}\\.)?${site}/[\\w%./-]+`, 'i').exec(text)?.[0].replace(/^(?!https?:)/, 'https://').replace(/[.,/]+$/, '') ?? ''
/** Two to four words; initials may stand together, as in "J.R. Smith". A word like "Node.js" is no name. */
const FULL_NAME = (word => new RegExp(`^${word}(?:\\s+${word}){1,3}$`, 'u'))("(?:(?:\\p{L}\\.){1,3}(?:\\p{Lu}[\\p{L}'’-]*)?|\\p{L}[\\p{L}'’-]*\\.?)")
const COUNTRY_WORDS = new Set([...Object.values(COUNTRY_NAMES), 'Korea', 'Republic of Korea', 'USA', 'US', 'UK', 'UAE', 'Turkey'].map(name => name.toLowerCase()).filter(name => !['singapore', 'hong kong'].includes(name)))
/** "South Korea" is no answer to the question about the city. */
export const isCountry = (place: string) => COUNTRY_WORDS.has(place.trim().toLowerCase())
export function contactsIn(text: string): Contacts {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean)
  const named = lines.slice(0, 8).map(line => line.split(/\s[|•·–—-]\s|\t|,|\s{3,}/)[0]!.trim()).find(line => !HEADING.test(line) && FULL_NAME.test(line) && !/engineer|developer|разработчик|programmer|university/i.test(line)) ?? ''
  const words = named.split(/\s+/).filter(Boolean).map(word => (word === word.toUpperCase() && /^[\p{Lu}'’.-]{3,}$/u.test(word) ? word[0] + word.slice(1).toLowerCase() : word))
  const place = lines.slice(0, 12).find(line => countriesIn(line).length && line.length < 160) ?? ''
  const [code] = countriesIn(place)
  // "Suwon, South Korea" and also "South Korea, Suwon"
  const [, before = '', after = ''] = (code && /([\p{L} -]{3,30}),\s*([\p{L} .-]{2,30})$/u.exec(place.split(/\s[|•·]\s/).find(part => countriesIn(part).length) ?? '')) || []
  const city = (isCountry(before) ? after : before).trim()
  return {
    firstName: words[0] ?? '', lastName: words.slice(1).join(' '), email: text.match(EMAIL)?.[0] ?? '', phone: text.match(PHONE)?.[0].trim() ?? '', city, country: code ? COUNTRY_NAMES[code]! : '',
    linkedin: link(text, 'linkedin\\.com/in'), github: link(text, 'github\\.com').split('/').slice(0, 4).join('/'), website: '',
  }
}

const MONTHS = ['jan|янв', 'feb|фев', 'mar|мар', 'apr|апр', 'may|май|мая', 'jun|июн', 'jul|июл', 'aug|авг', 'sep|сен', 'oct|окт', 'nov|ноя', 'dec|дек']
const POINT = `(?:(?:(${MONTHS.join('|')})[\\p{L}]{0,12}\\.?,?\\s+)?((?:19|20)\\d{2})(?:\\s*[./년-]\\s*(0?[1-9]|1[0-2])(?!\\d))?|(0?[1-9]|1[0-2])\\s*[./]\\s*((?:19|20)\\d{2}))`
const RANGE = new RegExp(`${POINT}월?\\s*(?:-|–|—|~|to|по|until)\\s*(?:${POINT}|(present|current|now|today|ongoing|настоящее время|н\\.\\s?в|сейчас|현재|재직))`, 'giu')
// \b and \w know only Latin letters, so the end of a word is written out.
const SECTION = /^[^\p{L}\p{N}]*(work|professional|employment|career|(?:профессиональный |трудовой )?опыт|경력(?:\s?사항)?|education|образование|학력(?:\s?사항)?|(?:technical |key |core )?skills|(?:ключевые |профессиональные |технические )?навыки|(?:보유\s?)?기술(?:\s?스택)?|projects?|проекты|프로젝트|certificat\p{L}*|сертификаты|자격증|courses?|курсы|languages|языки|언어|awards|publications|volunteer\p{L}*|training)(?![\p{L}\p{N}])/iu
/** Work that a company does not count as writing software */
const OTHER_WORK = /administrator|\badmin\b|support|help ?desk|technician|teacher|tutor|lecturer|manager|sales|marketing|operator|accountant|translator|assistant|администратор|поддержк|менеджер|преподаватель|учитель|оператор|관리자|강사|영업/i
const WORK_LINE = /engineer|developer|programmer|разработчик|программист|инженер|개발|엔지니어/i
/** Months of paid work: study, courses and projects do not count, overlapping jobs count once. `other`: months that were not spent as a developer. */
export function workIn(text: string, now = new Date()): { developer: number; other: number } {
  const worked = new Set<number>(), elsewhere = new Set<number>()
  let studying = false
  const lines = text.split('\n')
  lines.forEach((line, index) => {
    const heading = line.trim().length < 45 ? SECTION.exec(line)?.[1]?.toLowerCase() : undefined
    if (heading && !/\d{4}/.test(line)) studying = !/work|professional|employment|career|опыт|경력/.test(heading)
    if (studying || /universit|college|bachelor|master|degree|institut|school|университет|대학/i.test(`${line} ${lines[index + 1] ?? ''}`)) return
    // The position stands in the line with the dates or next to it.
    const about = OTHER_WORK.test(line) || WORK_LINE.test(line) ? line : `${lines[index - 1] ?? ''} ${lines[index + 1] ?? ''}`
    const months = OTHER_WORK.test(about) && !WORK_LINE.test(about) ? elsewhere : worked
    for (const match of line.matchAll(RANGE)) {
      const point = (at: number) => {
        const year = Number(match[at + 1] ?? match[at + 4])
        const named = match[at] ? MONTHS.findIndex(names => new RegExp(`^(?:${names})`, 'i').test(match[at]!)) : -1
        const month = named >= 0 ? named : Number(match[at + 2] ?? match[at + 3] ?? 1) - 1
        return year * 12 + month
      }
      const from = point(1), today = now.getFullYear() * 12 + now.getMonth()
      const to = Math.min(match[11] ? today : point(6), today)
      for (let month = from; month < Math.max(to, from + 1) && month - from < 600; month++) months.add(month)
    }
  })
  return { developer: worked.size, other: [...elsewhere].filter(month => !worked.has(month)).length }
}
/** From when to when somebody studied there, as the CV says it: ["2023-09", "2024-02"]. */
export function studyIn(text: string, school: string): [string, string] | null {
  if (!school.trim()) return null
  const lines = text.split('\n'), name = school.trim().toLowerCase()
  for (const [index, line] of lines.entries()) if (line.toLowerCase().includes(name)) {
    const match = [line, lines[index + 1] ?? '', lines[index - 1] ?? ''].map(part => [...part.matchAll(RANGE)][0]).find(Boolean)
    if (!match) continue
    const point = (at: number) => {
      const month = match[at] ? MONTHS.findIndex(names => new RegExp(`^(?:${names})`, 'i').test(match[at]!)) + 1 : Number(match[at + 2] ?? match[at + 3] ?? 0)
      const year = match[at + 1] ?? match[at + 4]
      return year ? `${year}${month ? `-${String(month).padStart(2, '0')}` : ''}` : ''
    }
    return [point(1), match[11] ? '' : point(6)]
  }
  return null
}
/** Years as a recruiter counts them: work next to programming counts half. */
export const countedYears = ({ developer, other }: { developer: number; other: number }) => Math.round((developer + other / 2) / 6) / 2
export function profileIn(text: string, now = new Date()): Profile {
  const skills = skillsIn(text)
  const stated = [...text.matchAll(/(\d{1,2}(?:[.,]\d)?)\s*\+?\s*(?:years?|лет|года?|년)(?=[^.\n]{0,40}(?:experience|опыт|경력|develop|engineer))/gi)].map(match => Number(match[1]!.replace(',', '.')))
  const years = Math.min(40, Math.max(countedYears(workIn(text, now)), ...stated, 0))
  const has = (...names: string[]) => names.filter(name => skills.includes(name)).length
  // What the person calls themselves comes first; the technologies decide when the CV does not say it.
  const told = ROLES.filter(role => ROLE_OF.some(([name, pattern]) => name === role && pattern.test(text.split('\n').filter(line => line.length < 90 && /engineer|developer|разработчик|개발/i.test(line)).join('\n'))))
  const back = has('Node.js', 'NestJS', 'Express', 'Django', 'Flask', 'FastAPI', 'Spring', 'PHP', 'Ruby', 'Go', 'Java', 'C#', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Kafka') >= 2, front = has('React', 'Next.js', 'Vue', 'Angular', 'Svelte') >= 1
  const roles = new Set<Role>(told)
  if (!roles.size || [...roles].every(role => ['backend', 'frontend', 'fullstack'].includes(role))) { if (back) roles.add('backend'); if (back && front) roles.add('fullstack'); if (front) roles.add('frontend') }
  if (!roles.size) roles.add(has('Android', 'iOS', 'Flutter', 'Swift', 'Kotlin') ? 'mobile' : has('PyTorch', 'TensorFlow') ? 'ml' : has('Embedded', 'ROS') ? 'embedded' : 'backend')
  const languages = ['English', ...LANGUAGES, 'Uzbek'].filter(name => new RegExp(`\\b${name}\\b`, 'i').test(text))
  return { roles: [...roles], skills, years, languages: languages.length ? languages : ['English'] }
}

/** Without a name nothing can be taken out of the CV reliably, so the AI does not get it. */
export const isNamed = (contacts: Contacts) => Boolean(contacts.firstName.trim() && contacts.lastName.trim())
const FIRST_PART = /^[^\p{L}\p{N}]*(?:summary|profile|objective|about(?: me)?|о себе|обо мне|цель|자기소개|소개)[^\p{L}\p{N}]*$/iu
/** The part of a CV above the first heading holds only the name and the contacts. */
function withoutHead(text: string) {
  const lines = text.split('\n')
  const start = lines.findIndex(line => line.trim().length < 45 && (SECTION.test(line) || FIRST_PART.test(line)))
  return start >= 0 ? lines.slice(start).join('\n') : lines.filter(line => line.trim()).slice(8).join('\n')
}
const NAME_LINE = /^[^\p{L}\n]*(?:(?:full |first |last )?name|имя|фамилия|отчество|фио|성명|이름)\s*[:：|][^\S\n]*(.*)$/gimu
/** The name as the CV itself spells it, which may be another alphabet than the forms use. */
function namesIn(text: string): string[] {
  const { firstName, lastName } = contactsIn(text)
  const korean = text.split('\n').slice(0, 15).flatMap(line => line.slice(0, 200).split(/[|•·,/()\t–—]|\s-\s|\s{3,}/)).map(part => part.trim()).filter(line => /^[가-힣](?:\s?[가-힣]){1,3}$/.test(line) && !SECTION.test(line) && !FIRST_PART.test(line) && !/이력서|개발자|엔지니어|신입|서울|부산|인천|대구|대전|광주|울산/.test(line.replace(/\s/g, '')))
  const told = [...text.matchAll(NAME_LINE)].slice(0, 5).map(match => match[1]!.split(/[,/|(]|\s{3,}/)[0]!.trim()).filter(name => name.length < 60)
  return [`${firstName} ${lastName}`, ...korean.slice(0, 5), ...told]
}
/** Takes everything out of a CV that says who the person is. */
export function withoutContacts(text: string, contacts: Contacts): string {
  const spellings = (words: string[]) => [words.join(' '), [...words].reverse().join(' '), [...words.slice(1), words[0]].join(' '), words.join(''), ...words]
  const wordsOf = (name: string) => name.trim().split(/\s+/)
  // Everything the person has confirmed is taken out whole. Only the guesses from the text are limited.
  const guessed = namesIn(text).flatMap(name => spellings(wordsOf(name).slice(0, 5))).slice(0, 100)
  const own = [...spellings(wordsOf(`${contacts.firstName} ${contacts.lastName}`)), ...guessed, contacts.email, contacts.phone, contacts.linkedin, contacts.github, contacts.website, isCountry(contacts.city) ? '' : contacts.city]
    .map(part => part.trim()).filter(part => part.length > 1).sort((a, b) => b.length - a.length)
  let clean = withoutHead(text).replace(EMAIL, '[email]').replace(PHONE, '[phone]').replace(/(?:https?:\/\/|www\.)\S+|\b(?:[a-z]{2,3}\.)?(?:linkedin|github|gitlab|t|facebook|instagram)\.(?:com|me)\/\S+/gi, '[link]')
  const patterns = [...new Set(own)].map(part => {
    // Korean adds endings to a name without a space.
    const end = !/^[가-힣]+$/.test(part) ? '(?![\\p{L}\\p{N}])' : part.length > 2 ? '' : '(?=(?:은|는|이|가|을|를|의|과|와|도|님|씨|에게)?(?![\\p{L}\\p{N}]))'
    return `${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${end}`
  })
  // One pass over the text, however many names there are.
  if (patterns.length) clean = clean.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${patterns.join('|')})`, 'giu'), '[private]')
  // The number of a house or a passport helps nobody to answer a question.
  return clean.replace(/\b[A-Z]{1,2}\d{7,8}\b/g, '[private]').replace(/^.*(?<!\p{L})(?:address|адрес|주소|date of birth|birth ?date|дата рождения|생년월일|passport|паспорт)(?!\p{L}).*$/gimu, '[private]')
    .replace(NAME_LINE, '[private]')
}

export const EMPTY_CONTACTS: Contacts = { firstName: '', lastName: '', email: '', phone: '', city: '', country: '', linkedin: '', github: '', website: '' }
export const EMPTY_FACTS: Facts = { authorizedIn: null, visa: '', salary: '', currentSalary: '', startDate: '', source: '', relocate: '', company: '', title: '', since: '', school: '', degree: '', discipline: '', privacy: false, confirmed: [] }
export const DEFAULT_WISHES: Wishes = { regions: ['korea', 'asia', 'europe', 'anywhere'], roles: [], minFit: 70, perDay: 50, perCompany: 3, hideFaang: true, hidden: [], exceptCountries: [], autoSend: false }
/** The newest version of the browser extension; the same number stands in extension/manifest.json. */
export const EXTENSION = '1.4.2'
/** Older ones no longer understand the site. Everything between the two still works. */
export const OLDEST_EXTENSION = '1.2.1'
/** From this version on every form is checked once more, by rules and not by an AI, before it is sent without the person. */
export const CHECKS_FROM = '1.4.1'
export const isOlder = (version: string, than: string) => version.localeCompare(than, 'en', { numeric: true }) < 0
/** What has to be known before the first form is opened. */
export const missingFacts = ({ contacts, facts }: Pick<Applicant, 'contacts' | 'facts'>) => [...(['firstName', 'lastName', 'email', 'phone', 'city', 'country'] as const).filter(field => !contacts[field].trim() || (field === 'city' && isCountry(contacts.city))), ...(facts.authorizedIn === null ? ['authorizedIn' as const] : [])]

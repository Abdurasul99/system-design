// How many requests and how much space: the arithmetic of the second stage of an interview.
import { useState } from 'react'
import { estimate, type Load } from '../content/designs/design.ts'
import { useT } from '../i18n.tsx'

type Field = keyof Load
const FIELDS: [Field, string][] = [
  ['users', 'Людей в день|People a day|하루 사용자'], ['actions', 'Записей от одного человека в день|Records per person a day|1인당 하루 기록 수'], ['reads', 'Чтений на одну запись|Reads for each record|기록당 읽기 횟수'],
  ['bytes', 'Размер записи, байт|Size of a record, bytes|기록 크기(바이트)'], ['sent', 'Размер одного ответа, байт|Size of one answer, bytes|응답 크기(바이트)'], ['years', 'Сколько лет храним|Years kept|보관 기간(년)'],
]

const LOCALE = { ru: 'ru-RU', en: 'en-US', ko: 'ko-KR' } as const
/** Two digits are enough: an estimate does not need more. */
export const rounded = (value: number, lang: keyof typeof LOCALE) => (value >= 100 ? Number(value.toPrecision(2)) : Number(value.toFixed(value < 10 ? 1 : 0))).toLocaleString(LOCALE[lang])
const UNITS = ['байт|bytes|바이트', 'КБ|KB|KB', 'МБ|MB|MB', 'ГБ|GB|GB', 'ТБ|TB|TB', 'ПБ|PB|PB', 'ЭБ|EB|EB']
export function sized(bytes: number, lang: keyof typeof LOCALE, t: (text: string) => string) {
  let unit = 0, value = bytes
  while (value >= 1000 && unit < UNITS.length - 1) { value /= 1000; unit++ }
  return `${value.toLocaleString(LOCALE[lang], { maximumFractionDigits: value < 10 ? 1 : 0 })} ${t(UNITS[unit]!)}`
}

/** What the numbers mean for the design. The borders are rough on purpose: they tell where to start thinking. */
export function advice(load: Load): string[] {
  const { peakWrites, peakReads, totalBytes, traffic } = estimate(load), found: string[] = []
  if (peakWrites > 5000) found.push('Столько записей обычная база не примет: нужны счёт в памяти, очередь или деление на части.|An ordinary database cannot take so many writes: count in memory, use a queue or split the data.|일반 DB가 받기에는 쓰기가 너무 많습니다. 메모리 집계, 큐, 분할이 필요합니다.')
  if (peakReads > 3000 && load.reads >= 5) found.push('Читают много и чаще, чем пишут: помогут кэш и копии базы для чтения.|There are many reads, more than writes: a cache and read replicas help.|읽기가 많고 쓰기보다 잦습니다. 캐시와 읽기 복제본이 도움이 됩니다.')
  if (totalBytes > 10e12) found.push('На один сервер это не поместится: дели данные или храни файлы отдельно.|This does not fit on one server: split the data or keep files in their own storage.|서버 한 대에 들어가지 않습니다. 데이터를 나누거나 파일을 따로 보관하세요.')
  if (traffic * 3 > 1e9) found.push('В пик уходит больше гигабайта в секунду: отдавай через CDN.|More than a gigabyte per second leaves at peak: serve it through a CDN.|피크에 초당 1GB 넘게 나갑니다. CDN으로 전달하세요.')
  if (!found.length) found.push('Хватит одной обычной базы. Скажи это вслух и не усложняй схему.|One ordinary database is enough. Say so and keep the design simple.|일반 DB 하나로 충분합니다. 그렇게 말하고 단순하게 설계하세요.')
  return found
}

export function LoadCalculator({ load }: { load: Load }) {
  const { t, lang } = useT()
  const [texts, setTexts] = useState(() => Object.fromEntries(FIELDS.map(([field]) => [field, String(load[field] ?? load.bytes)])) as Record<Field, string>)
  const number = (field: Field) => { const value = Number(texts[field].replace(/\s/g, '').replace(',', '.')); return Number.isFinite(value) && value >= 0 ? Math.min(value, 1e12) : NaN }
  const now = Object.fromEntries(FIELDS.map(([field]) => [field, number(field)])) as unknown as Required<Load>
  const wrong = FIELDS.some(([field]) => Number.isNaN(now[field]))
  const result = estimate(now), show = (value: number) => rounded(value, lang), size = (value: number) => sized(value, lang, t)
  const rows: [string, string, string][] = wrong ? [] : [
    ['Записей в секунду|Writes per second|초당 쓰기', show(result.writes), `${show(result.perDay)} ÷ 86 400`],
    ['Чтений в секунду|Reads per second|초당 읽기', show(result.reads), `${show(result.writes)} × ${show(now.reads)}`],
    ['В пик, втрое больше|At peak, three times more|피크(3배)', `${show(result.peakWrites)} + ${show(result.peakReads)}`, t('запись + чтение|writes + reads|쓰기 + 읽기')],
    ['Новых данных в день|New data a day|하루 새 데이터', size(result.dayBytes), `${show(result.perDay)} × ${size(now.bytes)}`],
    ...(now.years > 0 ? [['Всего данных|All data|전체 데이터', size(result.totalBytes), `${size(result.dayBytes)} × 365 × ${show(now.years)}`] as [string, string, string]] : []),
    ['Уходит к людям в секунду|Sent to people per second|초당 전송량', size(result.traffic), `${show(result.reads)} × ${size(now.sent)}`],
  ]
  return (
    <div className="calculator">
      <div className="calculator-in">{FIELDS.map(([field, label]) => (
        <label key={field}>{t(label)}<input inputMode="decimal" value={texts[field]} aria-invalid={Number.isNaN(now[field]) || undefined} onChange={event => setTexts({ ...texts, [field]: event.target.value })} />
          <small>{Number.isNaN(now[field]) ? t('нужно число|a number is needed|숫자를 입력하세요') : field === 'bytes' || field === 'sent' ? size(now[field]) : now[field] >= 1000 ? now[field].toLocaleString(LOCALE[lang]) : ' '}</small></label>
      ))}</div>
      <div aria-live="polite">
        {wrong ? <p className="muted">{t('Впиши числа, и здесь появится расчёт.|Fill in the numbers to see the estimate.|숫자를 입력하면 계산이 나옵니다.')}</p> : <>
          <dl>{rows.map(([name, value, formula]) => <div key={name}><dt>{t(name)}<small>{formula}</small></dt><dd>{value}</dd></div>)}</dl>
          <ul>{advice(now).map(line => <li key={line}>{t(line)}</li>)}</ul>
        </>}
      </div>
    </div>
  )
}

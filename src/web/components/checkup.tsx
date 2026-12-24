// What in the details would send wrong answers to companies, with the correction right next to it.
import { useState, type ReactNode } from 'react'
import { COUNTRY_NAMES, signature, type Applicant, type Facts, type JobsState, type Problem, type Remark } from '../../shared/jobs.ts'
import { useT } from '../i18n.tsx'

type Save = (parts: Partial<Pick<Applicant, 'profile' | 'facts'>>) => Promise<boolean>
/** `choose`: the list of countries of the page, so both places look the same. */
export function Checkup({ applicant, problems, onSave, choose }: { applicant: Applicant; problems: JobsState['problems']; onSave: Save; choose: (countries: string[], onChange: (next: string[]) => void) => ReactNode }) {
  const { t } = useT()
  if (!problems.length) return null
  return (
    <section className="panel checkup" aria-labelledby="checkup-title">
      <h2 id="checkup-title">{t(`Проверь анкету: ${problems.length}|Check your details: ${problems.length}|정보 확인: ${problems.length}`)}</h2>
      <p className="muted">{t('Сайт сравнил анкету с резюме и с тем, что уже отправлено. Это правила, а не ИИ.|The site compared your details with your CV and with what was sent. These are rules, not an AI.|내 정보를 이력서 및 이미 보낸 내용과 비교했습니다. AI가 아닌 규칙으로 확인합니다.')}</p>
      <ul>{problems.map(problem => <li key={problem.code}><One problem={problem} applicant={applicant} onSave={onSave} choose={choose} /></li>)}</ul>
    </section>
  )
}

const nameOf = (code: string) => COUNTRY_NAMES[code] ?? code
function One({ problem, applicant: { facts, profile }, onSave, choose }: { problem: Problem; applicant: Applicant; onSave: Save; choose: (countries: string[], onChange: (next: string[]) => void) => ReactNode }) {
  const { t } = useT()
  const [busy, setBusy] = useState(false)
  const [countries, setCountries] = useState(facts.authorizedIn ?? [])
  const store = async (parts: Parameters<Save>[0]) => { setBusy(true); await onSave(parts); setBusy(false) }
  const keep = (label: string) => <button className="link" disabled={busy} onClick={() => store({ facts: { ...facts, confirmed: [...facts.confirmed, signature(problem)].slice(-40) } })}>{t(label)}</button>
  const write = (field: 'salary' | 'startDate', label: string, placeholder: string) => (
    <form className="checkup-write" onSubmit={event => { event.preventDefault(); const value = String(new FormData(event.currentTarget).get('value')).trim(); if (value) void store({ facts: { ...facts, [field]: value } as Facts }) }}>
      <label>{t(label)}<input name="value" required maxLength={200} placeholder={placeholder} /></label><button className="primary" disabled={busy}>{t('Сохранить|Save|저장')}</button>
    </form>
  )
  switch (problem.code) {
    case 'permit': {
      const given = problem.given.map(nameOf).join(', ') || t('нигде|nowhere|없음'), home = problem.home && nameOf(problem.home), citizen = problem.citizen && nameOf(problem.citizen)
      return <>
        <h3>{t('Где ты можешь работать без визы от компании|Where you may work without a visa from the company|회사의 비자 지원 없이 일할 수 있는 나라')}</h3>
        <p>{t(`В анкете отмечено: ${given}.|Your details say: ${given}.|내 정보에는 ${given}(으)로 되어 있습니다.`)} {home && t(`Живёшь ты здесь: ${home}.|You live here: ${home}.|거주 국가: ${home}.`)} {citizen && t(`Гражданство: ${citizen}.|Citizenship: ${citizen}.|국적: ${citizen}.`)} <b>{t('Компаниям в остальных странах уходит «права на работу нет». Пока это не проверено, без тебя ничего не отправляется.|Companies in all other countries are told that you have no right to work. Nothing is sent without you until this is checked.|그 외 국가의 회사에는 “취업 자격 없음”으로 전달됩니다. 확인하기 전에는 자동으로 제출하지 않습니다.')}</b></p>
        {problem.home === 'KR' && <p className="muted">{t('Для Кореи: виза E-7 привязана к работодателю, новой компании придётся её оформлять, поэтому с E-7 Корею не отмечай. С F-2, F-4, F-5 и F-6 отмечай.|For Korea: an E-7 visa belongs to one employer and a new company has to arrange it, so do not add Korea with E-7. Add it with F-2, F-4, F-5 and F-6.|한국의 경우: E-7 비자는 고용주에 묶여 있어 새 회사가 절차를 밟아야 하므로 한국을 선택하지 마세요. F-2, F-4, F-5, F-6이면 선택하세요.')}</p>}
        {choose(countries, setCountries)}
        <div className="links"><button className="primary" disabled={busy || countries.join() === problem.given.join()} onClick={() => store({ facts: { ...facts, authorizedIn: countries, confirmed: [...facts.confirmed, signature({ ...problem, given: countries })].slice(-40) } })}>{t('Сохранить страны|Save the countries|국가 저장')}</button>{keep('Всё верно, так и оставить|This is right, keep it|맞습니다, 그대로 두기')}</div>
      </>
    }
    case 'salary': return <>
      <h3>{t('Какую зарплату называть|Which salary to name|희망 연봉')}</h3>
      <p>{problem.zeros > 0 ? t(`«0» ушёл в анкетах: ${problem.zeros}. Компания видит ноль, а не «обсудим». Напиши сумму с валютой или Negotiable. Если напишешь 0, сайт будет отправлять 0.|“0” went out in ${problem.zeros} ${problem.zeros === 1 ? 'form' : 'forms'}. The company reads a zero and not “let us talk”. Write an amount with its currency or Negotiable. If you write 0, the site sends 0.|지원서 ${problem.zeros}건에 “0”이 전달되었습니다. 회사에는 협의가 아니라 0으로 보입니다. 통화와 함께 금액을 쓰거나 Negotiable이라고 쓰세요. 0이라고 쓰면 0이 전달됩니다.`) : t('Пусто, поэтому анкеты с этим вопросом ждут тебя.|Empty, so forms with this question wait for you.|비어 있어서 이 질문이 있는 지원서는 내 답변을 기다립니다.')}</p>
      {write('salary', 'Ожидаемая зарплата|Expected salary|희망 연봉', 'Negotiable')}
    </>
    case 'notice': return <>
      <h3>{t('Когда ты можешь начать|When you can start|입사 가능 시기')}</h3>
      <p>{problem.said.length > 1 ? t(`Разным компаниям ушли разные ответы: ${problem.said.join('; ')}. Напиши один для всех.|Different companies got different answers: ${problem.said.join('; ')}. Write one for all.|회사마다 다른 답변이 전달되었습니다: ${problem.said.join('; ')}. 하나로 통일하세요.`) : t('Пусто, поэтому анкеты с этим вопросом ждут тебя.|Empty, so forms with this question wait for you.|비어 있어서 이 질문이 있는 지원서는 내 답변을 기다립니다.')}</p>
      {write('startDate', 'Срок выхода|Notice period|입사 가능 시기', 'One month after an offer')}
    </>
    case 'years': return <>
      <h3>{t('Сколько у тебя лет опыта|Your years of experience|경력 연수')}</h3>
      <p>{t(`Сейчас в анкете ${problem.years}. По резюме разработчиком ${problem.developer}, другой работой ${problem.other}: её сайт считает за половину. С лишними годами в список попадают вакансии, где нужен более опытный человек.|Your details say ${problem.years}. By your CV it is ${problem.developer} as a developer and ${problem.other} of other work, which the site counts half. With too many years the list fills with vacancies for more experienced people.|내 정보에는 ${problem.years}년입니다. 이력서 기준으로 개발자 ${problem.developer}년, 그 외 업무 ${problem.other}년이며 후자는 절반만 계산합니다. 경력이 부풀려지면 더 경력이 많은 사람을 찾는 공고가 섞입니다.`)}</p>
      <div className="links"><button className="primary" disabled={busy} onClick={() => store({ profile: { ...profile, years: problem.right } })}>{t(`Поставить ${problem.right}|Set it to ${problem.right}|${problem.right}년으로 변경`)}</button>{keep(`Оставить ${problem.years}|Keep ${problem.years}|${problem.years}년 유지`)}</div>
    </>
    case 'skills': return <>
      <h3>{t(`Навыки, которых нет в резюме: ${problem.names.join(', ')}|Skills your CV does not name: ${problem.names.join(', ')}|이력서에 없는 기술: ${problem.names.join(', ')}`)}</h3>
      <p>{t('Из-за них в список попадают вакансии, где первым делом спросят то, чего в резюме нет.|They bring vacancies that first ask for something your CV does not show.|이 때문에 이력서에 없는 기술을 먼저 묻는 공고가 목록에 섞입니다.')}</p>
      <div className="links"><button className="primary" disabled={busy} onClick={() => store({ profile: { ...profile, skills: profile.skills.filter(skill => !problem.names.includes(skill)) } })}>{t('Убрать|Remove|삭제')}</button>{keep('Оставить, я это знаю|Keep, I know this|유지, 알고 있는 기술입니다')}</div>
    </>
  }
}

export const REMARK: Record<Remark['code'], string> = {
  salary: 'В поле зарплаты ушло|The salary was sent as|연봉으로 전달된 값', contact: 'Ушёл не тот контакт, что в анкете|A contact other than yours was sent|내 정보와 다른 연락처가 전달됨', place: 'Город указан неверно|The town is wrong|도시가 잘못됨',
  permit: 'Право на работу расходится с анкетой|The right to work differs from your details|취업 자격이 내 정보와 다름', claim: 'Этого нет в резюме|Your CV does not say this|이력서에 없는 내용', language: 'Ответ на другом языке|The answer is in another language|다른 언어로 된 답변',
  title: 'В названии вакансии технология, которой нет в резюме|The title names a technology that is not in your CV|공고 제목의 기술이 이력서에 없음',
}

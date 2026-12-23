// On the form of a company: fills it in, shows what is left for you and notices when you have sent it. It never presses "Submit".
(async () => {
  const send = message => chrome.runtime.sendMessage(message).catch(() => ({ error: 'reload' }))
  const job = await send({ type: 'hello' })
  // Forms you open yourself are left alone.
  if (!job?.vacancy) return
  const TEXT = {
    en: { reading: 'Reading the form…', filling: 'Filling it in…', check: 'Check the form and press Submit.', left: count => `${count} ${count === 1 ? 'question is' : 'questions are'} for you: marked yellow.`, show: 'Show', skip: 'Skip this one', sent: 'Sent. The next one is opening…', none: 'This page has no form. The vacancy may be closed.', today: 'Today', wait: 'Waiting for the company to confirm…' },
    ru: { reading: 'Читаю форму…', filling: 'Заполняю…', check: 'Проверь форму и нажми Submit.', left: count => `Вопросов к тебе: ${count}. Они отмечены жёлтым.`, show: 'Показать', skip: 'Пропустить', sent: 'Отправлено. Открываю следующую…', none: 'На странице нет формы. Возможно, вакансию закрыли.', today: 'Сегодня', wait: 'Жду подтверждения от компании…' },
    ko: { reading: '양식을 읽는 중…', filling: '작성 중…', check: '확인 후 Submit을 누르세요.', left: count => `직접 답할 질문 ${count}개: 노란색으로 표시했습니다.`, show: '보기', skip: '건너뛰기', sent: '제출했습니다. 다음 양식을 여는 중…', none: '양식이 없습니다. 마감된 공고일 수 있습니다.', today: '오늘', wait: '회사의 확인을 기다리는 중…' },
  }
  const PROBLEM = {
    en: { unauthorized: 'Sign in on applydesk.uz and reload this page.', budget: 'The AI budget for today is used up: answer the open questions yourself.', no_credits: 'The AI account has no money left: answer the open questions yourself.', reload: 'The extension was updated: reload this page.', hidden_company: 'Your filter hides this company.', other: 'Something went wrong. Fill in the rest yourself or reload the page.' },
    ru: { unauthorized: 'Войди на applydesk.uz и обнови эту страницу.', budget: 'Дневной лимит ИИ закончился: ответь на оставшиеся вопросы сам.', no_credits: 'На счёте ИИ закончились деньги: ответь на оставшиеся вопросы сам.', reload: 'Расширение обновилось: обнови эту страницу.', hidden_company: 'Эта компания скрыта твоим фильтром.', other: 'Что-то пошло не так. Заполни остальное сам или обнови страницу.' },
    ko: { unauthorized: 'applydesk.uz에 로그인한 뒤 새로고침하세요.', budget: '오늘의 AI 한도를 다 썼습니다. 남은 질문은 직접 답하세요.', no_credits: 'AI 잔액이 없습니다. 남은 질문은 직접 답하세요.', reload: '확장 프로그램이 업데이트되었습니다. 새로고침하세요.', hidden_company: '필터로 숨긴 회사입니다.', other: '문제가 생겼습니다. 나머지를 직접 작성하거나 새로고침하세요.' },
  }
  const lang = Object.hasOwn(TEXT, job.lang) ? job.lang : 'en', t = TEXT[lang]
  const problem = code => PROBLEM[lang][code] ?? PROBLEM[lang].other

  // ---- The panel. A shadow root keeps the styles of the page out. ----
  const host = document.createElement('div')
  host.id = 'job-helper'
  const panel = host.attachShadow({ mode: 'open' })
  panel.innerHTML = `<style>
    :host{all:initial;position:fixed;z-index:2147483000;left:50%;bottom:18px;transform:translateX(-50%)}
    div{box-sizing:border-box;display:flex;align-items:center;gap:16px;width:min(760px,calc(100vw - 24px));padding:12px 14px 12px 18px;border-radius:18px;background:#0a2540;color:#fff;font:15px/1.4 system-ui,"Malgun Gothic",sans-serif;box-shadow:0 14px 40px -8px #0a254099}
    p{margin:0;flex:1;min-width:0}b{display:block;font-size:15.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}span{color:#cfe6fb}
    i{font-style:normal;white-space:nowrap;color:#cfe6fb;font-size:14px}button{flex:none;min-height:40px;padding:6px 14px;border:0;border-radius:11px;font:600 14.5px/1.2 inherit;font-family:inherit;cursor:pointer;background:#ffffff1f;color:#fff}button.main{background:#ffd34d;color:#3b2a00}button:focus-visible{outline:3px solid #6fbdfb;outline-offset:2px}[hidden]{display:none}
    @media(max-width:560px){i{display:none}div{gap:8px}}
  </style><div role="status"><p><b></b><span></span></p><i></i><button class="main" hidden></button><button class="skip"></button></div>`
  const [title, message, count, show, skip] = ['b', 'span', 'i', '.main', '.skip'].map(query => panel.querySelector(query))
  title.textContent = `${job.vacancy.company}: ${job.vacancy.title}`
  count.textContent = `${t.today} ${job.sent}/${job.goal}`
  show.textContent = t.show
  skip.textContent = t.skip
  if (/greenhouse/.test(location.host)) await formFields.until(() => document.documentElement.dataset.formReady, 20_000)
  document.documentElement.append(host)
  // A page that draws itself again takes the panel away.
  setInterval(() => { if (!host.isConnected) document.documentElement.append(host) }, 1000)
  const say = text => { message.textContent = text }
  skip.addEventListener('click', async () => { skip.disabled = true; const answer = await send({ type: 'skip' }); if (answer?.error) { say(problem(answer.error)); skip.disabled = false } })

  // ---- Has the company confirmed? ----
  let submittedAt = job.submitted?.at ?? 0
  const CONFIRMED = /thank(?:s| you) for (?:applying|your (?:application|interest|submission))|application (?:has been |was |is )?(?:successfully )?(?:submitted|received)|(?:received|got) your application|successfully (?:submitted|applied)/i
  async function watch() {
    for (;;) {
      if (submittedAt) {
        const gone = !formFields.form() || !document.querySelector('input[type=file], #resume')
        if (/\/(confirmation|thanks)\b/.test(location.pathname) || (gone && CONFIRMED.test(document.body.innerText)) || document.querySelector('[class*="ashby-application-form-success"]')) {
          say(t.sent)
          const answer = await send({ type: 'sent' })
          if (!answer?.error) return
          say(problem(answer.error))
          await formFields.wait(4000)
        }
      }
      await formFields.wait(400)
    }
  }
  void watch()
  if (submittedAt) {
    say(t.wait)
    // The page was loaded again and still shows the form: the company has not taken the application.
    if (!await formFields.until(() => formFields.form()?.querySelector('input[type=file]'), 6000)) return
    submittedAt = 0
  }

  // ---- Filling in ----
  say(t.reading)
  // The form is drawn by a script and grows for a moment.
  await formFields.until(() => formFields.form()?.querySelector('input[type=file]'), 15_000)
  await formFields.wait(500)
  const fields = await formFields.read()
  if (!fields.length) return void say(t.none)
  say(t.filling)
  const [cv, answer] = await Promise.all([send({ type: 'cv' }), send({ type: 'answers', fields: fields.filter(field => field.kind !== 'cv').map(({ id, label, type, options, required }) => ({ id, label, type, options: options.slice(0, 400).map(option => option.slice(0, 500)), required })) })])
  const answers = answer?.answers ?? {}, filled = new Map()
  const file = cv?.base64 ? new File([Uint8Array.from(atob(cv.base64), letter => letter.charCodeAt(0))], cv.name, { type: cv.type }) : null
  // The CV goes first: some forms read it and overwrite the names.
  for (const field of [...fields].sort((a, b) => (a.kind === 'cv' ? 0 : 1) - (b.kind === 'cv' ? 0 : 1))) {
    if (field.kind === 'cv' ? !file : !answers[field.id]?.length) continue
    try { if (await formFields.fill(field, answers[field.id] ?? [], file)) filled.set(field.id, formFields.valueOf(field)) } catch (error) { console.debug('Not filled in:', field.label, error) }
    if (field.kind === 'cv') await formFields.wait(600)
  }

  // ---- What is left for you ----
  const mark = document.createElement('style')
  mark.textContent = '.job-helper-open{outline:3px solid #f0a800!important;outline-offset:6px;border-radius:6px;background:#fff6d6!important}'
  document.head.append(mark)
  let open = []
  const check = () => {
    open = fields.filter(field => field.required && !(field.kind === 'cv' ? filled.has(field.id) : formFields.valueOf(field)))
    for (const field of fields) formFields.boxOf(field)?.classList.toggle('job-helper-open', open.includes(field))
    // The company usually answers within seconds; after that a mistake in the form is more likely.
    if (Date.now() - submittedAt < 6000) return void say(t.wait)
    show.hidden = !open.length
    const trouble = answer?.error || cv?.error
    say([trouble && problem(trouble), open.length ? t.left(open.length) : t.check].filter(Boolean).join(' '))
  }
  check()
  setInterval(check, 700)
  show.addEventListener('click', () => { const box = open[0] && formFields.boxOf(open[0]); box?.scrollIntoView({ block: 'center', behavior: 'smooth' }); box?.querySelector('input:not([type=hidden]), textarea, select, button')?.focus({ preventScroll: true }) })

  // ---- Only your own click counts as sending ----
  document.addEventListener('click', event => {
    const button = event.isTrusted && event.target instanceof Element ? event.target.closest('button, input[type=submit], a') : null
    if (!button || !/submit|apply|send|제출|지원/i.test(button.innerText || button.value || '') || button.closest('[class*="yesno"]')) return
    const all = fields.filter(field => field.kind !== 'cv').map(field => ({ field, question: field.label, answer: formFields.valueOf(field).slice(0, 19_000) })).filter(entry => entry.answer)
    const pair = ({ question, answer }) => ({ question, answer })
    submittedAt = Date.now()
    void send({ type: 'submitting', answers: all.map(pair), typed: all.filter(entry => filled.get(entry.field.id) !== entry.answer).map(pair) })
  }, true)
})()

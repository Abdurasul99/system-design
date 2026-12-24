// On the form of a company: fills it in, shows what is left for you and notices when you have sent it.
// It presses "Submit" itself only when you have turned that on and nothing is left for you: no open question, no guess of the AI, no captcha.
(async () => {
  const send = message => chrome.runtime.sendMessage(message).catch(() => ({ error: 'reload' }))
  const job = await send({ type: 'hello' })
  // Forms you open yourself are left alone.
  if (!job?.vacancy) return
  const TEXT = {
    en: { reading: 'Reading the form…', filling: 'Filling it in…', check: 'Check the form and press Submit.', left: count => `${count} ${count === 1 ? 'question is' : 'questions are'} for you: marked yellow.`, show: 'Show', skip: 'Skip this one', sent: 'Sent. The next one is opening…', none: 'This page has no form. The vacancy may be closed.', today: 'Today', wait: 'Waiting for the company to confirm…',
      soon: seconds => `Everything is filled in. Sending in ${seconds} s.`, stop: 'Stop', guessed: count => `The AI answered ${count === 1 ? 'one question' : `${count} questions`} from your CV: check and press Submit. The answer is remembered.`, captcha: 'Solve the captcha and press Submit.', refused: 'The company has not confirmed. Check the form and press Submit.', checking: 'Comparing the form with your CV…', wrong: (what, words) => `Please correct: ${what} (${words}).` },
    ru: { reading: 'Читаю форму…', filling: 'Заполняю…', check: 'Проверь форму и нажми Submit.', left: count => `Вопросов к тебе: ${count}. Они отмечены жёлтым.`, show: 'Показать', skip: 'Пропустить', sent: 'Отправлено. Открываю следующую…', none: 'На странице нет формы. Возможно, вакансию закрыли.', today: 'Сегодня', wait: 'Жду подтверждения от компании…',
      soon: seconds => `Всё заполнено. Отправлю через ${seconds} с.`, stop: 'Стоп', guessed: count => `ИИ ответил по резюме, вопросов: ${count}. Проверь и нажми Submit, ответ запомнится.`, captcha: 'Реши капчу и нажми Submit.', refused: 'Компания не подтвердила отправку. Проверь форму и нажми Submit.', checking: 'Сверяю форму с твоим резюме…', wrong: (what, words) => `Исправь: ${what} (${words}).` },
    ko: { reading: '양식을 읽는 중…', filling: '작성 중…', check: '확인 후 Submit을 누르세요.', left: count => `직접 답할 질문 ${count}개: 노란색으로 표시했습니다.`, show: '보기', skip: '건너뛰기', sent: '제출했습니다. 다음 양식을 여는 중…', none: '양식이 없습니다. 마감된 공고일 수 있습니다.', today: '오늘', wait: '회사의 확인을 기다리는 중…',
      soon: seconds => `모두 작성했습니다. ${seconds}초 후 제출합니다.`, stop: '중지', guessed: count => `AI가 이력서를 보고 답한 질문 ${count}개: 확인 후 Submit을 누르세요. 답변은 기억됩니다.`, captcha: '캡차를 풀고 Submit을 누르세요.', refused: '회사의 확인이 없습니다. 양식을 확인하고 Submit을 누르세요.', checking: '양식을 이력서와 비교하는 중…', wrong: (what, words) => `수정하세요: ${what} (${words}).` },
  }
  const PROBLEM = {
    en: { unauthorized: 'Sign in on applydesk.uz and reload this page.', budget: 'The AI budget for today is used up: answer the open questions yourself.', no_credits: 'The AI account has no money left: answer the open questions yourself.', reload: 'The extension was updated: reload this page.', hidden_company: 'Your filter hides this company.', other: 'Something went wrong. Fill in the rest yourself or reload the page.' },
    ru: { unauthorized: 'Войди на applydesk.uz и обнови эту страницу.', budget: 'Дневной лимит ИИ закончился: ответь на оставшиеся вопросы сам.', no_credits: 'На счёте ИИ закончились деньги: ответь на оставшиеся вопросы сам.', reload: 'Расширение обновилось: обнови эту страницу.', hidden_company: 'Эта компания скрыта твоим фильтром.', other: 'Что-то пошло не так. Заполни остальное сам или обнови страницу.' },
    ko: { unauthorized: 'applydesk.uz에 로그인한 뒤 새로고침하세요.', budget: '오늘의 AI 한도를 다 썼습니다. 남은 질문은 직접 답하세요.', no_credits: 'AI 잔액이 없습니다. 남은 질문은 직접 답하세요.', reload: '확장 프로그램이 업데이트되었습니다. 새로고침하세요.', hidden_company: '필터로 숨긴 회사입니다.', other: '문제가 생겼습니다. 나머지를 직접 작성하거나 새로고침하세요.' },
  }
  const REMARK = {
    en: { salary: 'the salary is empty', contact: 'this contact is not the one in your details', place: 'this is not your town', permit: 'the right to work differs from your details', claim: 'your CV does not say this', language: 'the answer is in another language', title: 'the title names a technology that is not in your CV' },
    ru: { salary: 'зарплата не указана', contact: 'контакт не такой, как в анкете', place: 'это не твой город', permit: 'право на работу расходится с анкетой', claim: 'этого нет в твоём резюме', language: 'ответ на другом языке', title: 'в названии технология, которой нет в резюме' },
    ko: { salary: '연봉이 비어 있음', contact: '내 정보와 다른 연락처', place: '내 도시가 아님', permit: '취업 자격이 내 정보와 다름', claim: '이력서에 없는 내용', language: '다른 언어로 된 답변', title: '제목의 기술이 이력서에 없음' },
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
  let submittedAt = job.submitted?.at ?? 0, confirmed = false
  const CONFIRMED = /thank(?:s| you) for (?:applying|your (?:application|interest|submission))|application (?:has been |was |is )?(?:successfully )?(?:submitted|received)|(?:received|got) your application|successfully (?:submitted|applied)/i
  async function watch() {
    for (;;) {
      if (submittedAt) {
        const gone = !formFields.form() || !document.querySelector('input[type=file], #resume')
        if (/\/(confirmation|thanks)\b/.test(location.pathname) || (gone && CONFIRMED.test(document.body.innerText)) || document.querySelector('[class*="ashby-application-form-success"]')) {
          confirmed = true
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
    if (!await formFields.until(() => formFields.form()?.querySelector('input[type=file]'), 6000)) { if (job.unattended && !confirmed) void send({ type: 'waiting' }); return }
    submittedAt = 0
  }

  // ---- Filling in ----
  say(t.reading)
  // The form is drawn by a script and grows for a moment.
  await formFields.until(() => formFields.form()?.querySelector('input[type=file]'), 15_000)
  await formFields.wait(500)
  const fields = await formFields.read()
  if (!fields.length) { say(t.none); if (job.unattended) void send({ type: 'drop' }); return }
  say(t.filling)
  const [cv, answer] = await Promise.all([send({ type: 'cv' }), send({ type: 'answers', fields: fields.filter(field => field.kind !== 'cv').map(({ id, label, type, options, required, format }) => ({ id, label, type, format, options: options.slice(0, 400).map(option => option.slice(0, 500)), required })) })])
  const answers = answer?.answers ?? {}, filled = new Map(), guessed = new Set(answer?.guessed ?? [])
  const file = cv?.base64 ? new File([Uint8Array.from(atob(cv.base64), letter => letter.charCodeAt(0))], cv.name, { type: cv.type }) : null
  // The CV goes first: some forms read it and overwrite the names.
  for (const field of [...fields].sort((a, b) => (a.kind === 'cv' ? 0 : 1) - (b.kind === 'cv' ? 0 : 1))) {
    if (field.kind === 'cv' ? !file : !answers[field.id]?.length) continue
    try { if (await formFields.fill(field, answers[field.id] ?? [], file)) filled.set(field.id, formFields.valueOf(field)) } catch (error) { console.debug('Not filled in:', field.label, error) }
    if (field.kind === 'cv') await formFields.wait(600)
  }
  /** Your own changes; whatever else happens to a field was done by the page. */
  const touched = new Set()
  document.addEventListener('input', event => { if (event.isTrusted) for (const field of fields) if (formFields.boxOf(field)?.contains(event.target)) touched.add(field.id) }, true)
  // Some companies read the CV themselves a moment later and write what they have understood over the right answers, for example half of a link.
  const lettersOf = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
  for (let round = 0; round < 3; round++) {
    await formFields.wait(700)
    for (const field of fields) {
      // The same date chosen twice in a calendar is taken away again.
      if (field.kind !== 'text' || !filled.has(field.id) || touched.has(field.id) || (field.format === 'date' && formFields.valueOf(field)) || lettersOf(formFields.valueOf(field)) === lettersOf(filled.get(field.id))) continue
      try { if (await formFields.fill(field, answers[field.id] ?? [], file)) filled.set(field.id, formFields.valueOf(field)) } catch (error) { console.debug('Not corrected:', field.label, error) }
    }
  }

  // ---- The second look: rules of the site compare the form with your CV, without an AI ----
  /** What the site has found, by field. A field that you have changed since is yours again. */
  let remarks = new Map(), whole = null
  async function inspect() {
    const all = fields.filter(field => field.kind !== 'cv').map(field => ({ field, question: field.label, answer: formFields.valueOf(field).slice(0, 19_000) })).filter(entry => entry.answer)
    const reply = await send({ type: 'check', answers: all.map(({ question, answer }) => ({ question, answer })) })
    if (!reply?.remarks) return false
    remarks = new Map(reply.remarks.filter(remark => remark.index >= 0).map(remark => [all[remark.index].field.id, { ...remark, value: all[remark.index].answer }]))
    whole = reply.remarks.find(remark => remark.index < 0) ?? null
    return true
  }
  say(t.checking)
  let inspected = await inspect()

  // ---- What is left for you ----
  const mark = document.createElement('style')
  mark.textContent = '.job-helper-open{outline:3px solid #f0a800!important;outline-offset:6px;border-radius:6px;background:#fff6d6!important}'
  document.head.append(mark)
  const LAST_SECONDS = 8
  /** Seconds until this form is sent without you; `sending`: it was sent and the company has not answered yet. */
  let open = [], countdown = 0, sending = false, refused = Boolean(job.tried)
  const trouble = answer?.error || cv?.error
  const wrong = () => fields.filter(field => remarks.has(field.id) && formFields.valueOf(field) === remarks.get(field.id).value)
  /** A short fact that the AI took from the CV and that nobody has looked at. */
  const doubtful = () => fields.filter(field => guessed.has(field.id) && filled.has(field.id) && formFields.valueOf(field) === filled.get(field.id))
  /** Proving that you are a person is up to you. */
  const captcha = () => ![...document.querySelectorAll('[name$="captcha-response"], [name="cf-turnstile-response"]')].some(area => area.value)
    && [...document.querySelectorAll('iframe[src*="captcha"], iframe[src*="turnstile"], iframe[title*="captcha" i]')].some(frame => { const { width, height } = frame.getBoundingClientRect(); return width > 100 && height > 50 && !frame.closest('.grecaptcha-badge') && frame.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) })
  const check = () => {
    open = fields.filter(field => field.required && !(field.kind === 'cv' ? filled.has(field.id) : formFields.valueOf(field)))
    const doubts = doubtful(), mistakes = wrong(), [mistake] = mistakes.length ? [remarks.get(mistakes[0].id)] : whole ? [whole] : []
    for (const field of fields) formFields.boxOf(field)?.classList.toggle('job-helper-open', open.includes(field) || doubts.includes(field) || mistakes.includes(field))
    // The company usually answers within seconds; after that a mistake in the form is more likely.
    if (confirmed) return
    if (sending || Date.now() - submittedAt < 6000) { show.hidden = true; return void say(captcha() ? t.captcha : t.wait) }
    show.hidden = !open.length && !doubts.length && !mistakes.length && !countdown
    show.textContent = countdown ? t.stop : t.show
    say(countdown ? t.soon(countdown) : [trouble && problem(trouble), mistake && t.wrong(REMARK[lang][mistake.code] ?? mistake.code, mistake.words.slice(0, 80)), open.length ? t.left(open.length) : captcha() ? t.captcha : refused ? t.refused : doubts.length ? t.guessed(doubts.length) : t.check].filter(Boolean).join(' '))
  }
  check()
  setInterval(check, 700)
  show.addEventListener('click', () => { if (countdown) { yours = true; countdown = 0; return void check() } const first = wrong()[0] ?? open[0] ?? doubtful()[0], box = first && formFields.boxOf(first); box?.scrollIntoView({ block: 'center', behavior: 'smooth' }); box?.querySelector('input:not([type=hidden]), textarea, select, button')?.focus({ preventScroll: true }) })

  // ---- Sending ----
  const SUBMIT = /submit|apply|send|제출|지원/i
  /** Written down before the click, because some forms lead to another page at once. */
  function noteAnswers(auto) {
    const all = fields.filter(field => field.kind !== 'cv').map(field => ({ field, question: field.label, answer: formFields.valueOf(field).slice(0, 19_000) })).filter(entry => entry.answer)
    const pair = ({ question, answer }) => ({ question, answer })
    submittedAt = Date.now()
    // A guess of the AI was marked in yellow. When you send it yourself it is confirmed and remembered like your own answer.
    return send({ type: 'submitting', auto, answers: all.map(pair), typed: auto ? [] : all.filter(entry => filled.get(entry.field.id) !== entry.answer || guessed.has(entry.field.id)).map(pair) })
  }
  const complete = () => { check(); return !trouble && inspected && !whole && !wrong().length && !open.length && !doubtful().length && !captcha() }
  const submitButton = () => { const found = [...document.querySelectorAll('button[type=submit], input[type=submit], #btn-submit, .ashby-application-form-submit-button')].filter(button => button.checkVisibility() && !button.disabled && SUBMIT.test(button.innerText || button.value || '')); return found.length === 1 ? found[0] : null }
  /** You have touched the page: nothing is sent without you any more, also while the last checks are still running. */
  let yours = false
  const values = () => JSON.stringify(fields.map(field => (field.kind === 'cv' ? '' : formFields.valueOf(field))))
  async function sendWithoutYou() {
    if (yours || !complete()) return
    for (countdown = LAST_SECONDS; countdown > 0; countdown--) {
      if (!complete()) { countdown = 0; return }
      await formFields.wait(1000)
      // "Stop" sets it to zero.
      if (countdown <= 0) return
    }
    countdown = 0
    // The page may have changed something during the countdown, so the last look is at the form as it is now.
    const checked = values()
    inspected = await inspect()
    if (yours || !complete() || !(await send({ type: 'maySend' }))?.ok) return
    sending = true
    // Without this note the application would be missing in the list.
    const noted = (await noteAnswers(true))?.ok, button = submitButton()
    // Between this line and the click nothing else can happen.
    if (!noted || !button || yours || values() !== checked) { sending = false; submittedAt = 0; return }
    button.click()
    await formFields.until(() => confirmed, 25_000)
    sending = false
    refused = !confirmed
  }
  if (job.unattended) void (job.auto ? sendWithoutYou() : Promise.resolve()).then(() => { check(); if (!confirmed) void send({ type: 'waiting' }) })

  // You have begun to look at the form or to change it: from here on it is yours.
  for (const type of ['pointerdown', 'keydown', 'input']) document.addEventListener(type, event => { if (!event.isTrusted) return; yours = true; if (countdown) { countdown = 0; check() } }, true)
  document.addEventListener('click', event => {
    const button = event.isTrusted && event.target instanceof Element ? event.target.closest('button, input[type=submit], a') : null
    if (!button || !SUBMIT.test(button.innerText || button.value || '') || button.closest('[class*="yesno"]')) return
    countdown = 0
    void noteAnswers(false)
  }, true)
})()

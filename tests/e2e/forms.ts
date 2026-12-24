// Application forms that behave like the real ones of Greenhouse, Lever and Ashby. Nothing in the tests ever reaches a real company.

const page = (body: string, script: string) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Apply</title><style>body{font:16px sans-serif;max-width:700px;margin:20px auto 160px}label,legend{display:block}fieldset,.field-wrapper,li{margin:14px 0}[role=option]{padding:4px}.dropdown-location{cursor:pointer}</style></head><body>${body}<script>${script}</script></body></html>`
const text = (id: string, label: string, required = true) => `<div class="field-wrapper"><label for="${id}">${label}${required ? '<span>*</span>' : ''}</label><input id="${id}" type="text" aria-required="${required}"></div>`
const menu = (id: string, label: string, options: string[]) => `<div class="field-wrapper"><div class="select__container"><label id="${id}-label" for="${id}">${label}<span>*</span></label><div class="select-shell" data-options='${JSON.stringify(options)}'><div class="select__control"><div class="select__value-container"><div class="select__placeholder">Select...</div><input id="${id}" class="select__input" role="combobox" aria-expanded="false" aria-required="true" aria-labelledby="${id}-label" autocomplete="off"></div></div></div></div></div>`

/** Sent as text and drawn again half a second later. Lists open when the mouse button goes up and only in a field that has the focus. */
const greenhouse = page(`<main><h1>Backend Engineer</h1><form id="application-form">
  ${text('first_name', 'First Name')}${text('last_name', 'Last Name')}${text('email', 'Email')}
  <div class="field-wrapper"><div class="upload-label" id="upload-label-resume">Resume/CV<span>*</span></div><input id="resume" type="file" style="position:absolute;opacity:0"><p id="file-name"></p></div>
  <div class="field-wrapper"><div class="upload-label" id="upload-label-cover_letter">Cover Letter</div><button type="button" id="manual">Enter manually</button><input id="cover_letter" type="file" style="position:absolute;opacity:0"></div>
  ${menu('question_1', 'Will you require sponsorship for a visa?', ['Yes', 'No'])}${menu('question_2', 'How did you hear about GitLab?', ['LinkedIn', 'GitLab careers page'])}
  ${text('question_3', 'Why do you want to work here?')}${text('question_4', 'Expected salary per year, leave this to me')}
  <fieldset class="checkbox" aria-required="true"><legend>How should we contact you?<span>*</span></legend><div><input type="checkbox" id="c1" name="c[]" value="7701"><label for="c1">Email</label></div><div><input type="checkbox" id="c2" name="c[]" value="7702"><label for="c2">Phone call</label></div></fieldset>
  ${menu('gender', 'Gender', ['Male', 'Female', 'Decline To Self Identify'])}
  <button type="submit">Submit application</button></form></main>`, `
  function start() {
    for (const shell of document.querySelectorAll('.select-shell')) {
      const input = shell.querySelector('input'), control = shell.querySelector('.select__control'), options = JSON.parse(shell.dataset.options)
      let focused = false
      const close = () => { input.setAttribute('aria-expanded', 'false'); shell.querySelector('.select__menu')?.remove() }
      input.addEventListener('focusin', () => { focused = true })
      input.addEventListener('focusout', () => { focused = false; close() })
      control.addEventListener('mousedown', () => input.focus())
      control.addEventListener('mouseup', () => {
        if (!focused) return
        if (shell.querySelector('.select__menu')) return close()
        input.setAttribute('aria-expanded', 'true')
        const list = document.createElement('div'); list.className = 'select__menu'
        for (const name of options) { const option = document.createElement('div'); option.setAttribute('role', 'option'); option.textContent = name; option.addEventListener('click', () => { shell.querySelector('.select__placeholder, .select__single-value').outerHTML = '<div class="select__single-value">' + name + '</div>'; close() }); list.append(option) }
        shell.append(list)
      })
    }
    document.querySelector('#manual').addEventListener('click', event => { event.target.outerHTML = '<textarea id="cover_letter_text"></textarea>' })
    document.querySelector('#resume').addEventListener('change', event => { document.querySelector('#file-name').textContent = event.target.files[0].name })
    document.querySelector('form').addEventListener('submit', event => {
      event.preventDefault()
      const values = [...document.querySelectorAll('.select__single-value')].map(value => value.textContent)
      if (values.length < 3 || !question_4.value) return
      sessionStorage.sent = JSON.stringify({ name: first_name.value, file: resume.files[0].name, letter: cover_letter_text.value, values })
      history.pushState({}, '', '/embed/job_app/confirmation'); document.querySelector('main').innerHTML = '<h1>Thank you for applying.</h1>'
    })
  }
  setTimeout(() => { const root = document.querySelector('main'); root.outerHTML = root.outerHTML; for (const input of document.querySelectorAll('input')) input.__reactProps$test = {}; start() }, 500)`)

const item = (label: string, field: string) => `<li class="application-question"><label><div class="application-label">${label}</div><div class="application-field">${field}</div></label></li>`
/** Plain HTML. The town has to be chosen from a list and disappears otherwise. */
const lever = page(`<form id="application-form"><ul>
  <li class="application-question"><label><div class="application-label">Resume/CV <span>✱</span></div><input id="resume-upload-input" name="resume" type="file" required></label></li>
  ${item('Full name <span>✱</span>', '<input name="name" type="text" required>')}${item('Email <span>✱</span>', '<input name="email" type="email" required>')}
  ${item('Current location <span>✱</span>', '<input class="location-input" name="location" type="text" required><div class="dropdown-results"></div>')}
  <li class="application-question custom-question"><div class="application-label">Will you require sponsorship for a visa?<span>✱</span></div><div class="application-field"><ul><li><label><input type="radio" name="cards[1]" value="Yes" required><span>Yes</span></label></li><li><label><input type="radio" name="cards[1]" value="No" required><span>No</span></label></li></ul></div></li>
  ${item('Which programming languages do you use?', '<input name="cards[2]" type="text">')}
  </ul><button id="btn-submit" type="button">Submit application</button></form>`, `
  const place = document.querySelector('.location-input'), list = document.querySelector('.dropdown-results')
  place.addEventListener('keydown', () => setTimeout(() => { list.innerHTML = '<div class="dropdown-location">Seoul, Villa Corzo, Chiapas, MEX</div><div class="dropdown-location">Seoul, KOR</div>' }, 200))
  place.addEventListener('blur', () => { if (list.children.length) { place.value = ''; list.innerHTML = '' } })
  list.addEventListener('mousedown', event => { place.value = event.target.textContent; list.innerHTML = '' })
  document.querySelector('#btn-submit').addEventListener('click', () => { if (document.forms[0].reportValidity()) location.href = location.pathname.replace('/apply', '/thanks') })`)

const entry = (label: string, field: string) => `<div class="_fieldEntry_1"><label class="ashby-application-form-question-title _required_1">${label}</label>${field}</div>`
/** No form element at all, and "yes" and "no" are buttons. */
const ashby = page(`<div id="root"><div class="ashby-application-form-container">
  ${entry('Name', '<input name="_systemfield_name" type="text" required>')}${entry('Email', '<input name="_systemfield_email" type="email" required>')}
  ${entry('Resume', '<input id="_systemfield_resume" type="file">')}
  ${entry('Will you require sponsorship for a visa?', '<div class="_yesno_1"><button class="ashby-application-form-input-yesno-option">Yes</button><button class="ashby-application-form-input-yesno-option">No</button><input type="checkbox" tabindex="-1" style="display:none"></div>')}
  ${entry('Are you open to relocation?', '<div class="_yesno_1"><button class="ashby-application-form-input-yesno-option">Yes</button><button class="ashby-application-form-input-yesno-option">No</button><input type="checkbox" tabindex="-1" style="display:none"></div>')}
  <button class="ashby-application-form-submit-button">Submit Application</button></div></div>`, `
  for (const button of document.querySelectorAll('[class*=yesno] button')) button.addEventListener('click', () => { for (const one of button.parentElement.children) one.classList.toggle('_active_1', one === button) })
  document.querySelector('.ashby-application-form-submit-button').addEventListener('click', () => { document.querySelector('#root').innerHTML = '<div class="ashby-application-form-success-container">Your application was successfully submitted.</div>' })`)

/** Questions about money, the first day, the source and personal data, added to the form of Lever. The calendar behaves like the one of Ashby: it writes the date in its own way and takes a date away that is chosen twice. */
export const ROUTINE = `if (document.querySelector('.location-input')) {
  const add = (label, field) => document.querySelector('#btn-submit').previousElementSibling.insertAdjacentHTML('beforeend', '<li class="application-question"><label><div class="application-label">' + label + ' <span>✱</span></div><div class="application-field">' + field + '</div></label></li>')
  add('What is your current total annual salary? (incl. currency)', '<input name="now" type="text" required>')
  add('What are your salary expectations?', '<input name="wish" type="number" required>')
  add('When can you start a new role?', '<input name="calendar" type="text" placeholder="Pick date..." required>')
  add('Earliest start date', '<input name="native" type="date" required>')
  add('Preferred start date', '<input name="european" type="text" placeholder="DD/MM/YYYY" required>')
  add('Notice period (days)', '<input name="days" type="number" required>')
  add('What is your current notice period?', '<input name="notice" type="text" required>')
  add('How did you hear about us?', '<select name="source" required><option value="">Select...</option><option>Company website</option><option>LinkedIn</option><option>Other</option></select>')
  add('Do you consent to the Processing of Personal Information in the link below?', '<input name="consent" type="checkbox" value="Yes" required>')
  const calendar = document.querySelector('[name=calendar]')
  let chosen = ''
  calendar.addEventListener('input', () => { const iso = /^(\\d{4})-(\\d\\d)-(\\d\\d)$/.exec(calendar.value), own = /^\\d\\d.\\d\\d.\\d{4}$/.test(calendar.value) ? calendar.value : '', next = iso ? iso[2] + '/' + iso[3] + '/' + iso[1] : own; chosen = next === chosen ? '' : next })
  calendar.addEventListener('blur', () => { calendar.value = chosen })
}`

export function formAt(host: string, pathname: string): string | null {
  if (host === 'job-boards.greenhouse.io') return greenhouse
  if (host === 'jobs.lever.co') return pathname.endsWith('/thanks') ? page('<h1>Application submitted!</h1>', '') : lever
  return host === 'jobs.ashbyhq.com' ? ashby : null
}

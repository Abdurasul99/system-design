// Reads the questions of an application form and fills them in. Knows how Greenhouse, Lever and Ashby build their forms.
globalThis.formFields = (() => {
  // Chrome slows down the clock of a tab that nobody looks at; the clock of the extension itself keeps going.
  const wait = ms => (document.hidden ? chrome.runtime.sendMessage({ type: 'wait', ms }).catch(() => {}) : new Promise(resolve => setTimeout(resolve, ms)))
  async function until(find, ms) {
    for (const end = Date.now() + ms; ;) { const found = find(); if (found || Date.now() > end) return found || null; await wait(40) }
  }
  const words = element => (element?.innerText ?? element?.textContent ?? '').replace(/[*✱]/g, '').replace(/\s+/g, ' ').trim()
  const shown = element => element.getClientRects().length > 0
  const same = (a, b) => a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase()
  const PLACEHOLDER = /^(?:select|choose|please|click here|--|$)/i

  const form = () => document.querySelector('#application-form, form.application--form, .ashby-application-form-container') ?? document.querySelector('[class*="ashby-application-form"]')?.closest('main, form, #root') ?? document.querySelector('form')
  /** The part of the page that holds one question with everything around it. */
  const boxOf = element => element.closest('fieldset, .application-question, [class*="_fieldEntry"], .field-wrapper, [role=radiogroup]') ?? element.parentElement
  const TITLE = 'legend, .application-label, .ashby-application-form-question-title, .upload-label'
  function labelOf(element) {
    const ids = element.getAttribute('aria-labelledby')?.split(/\s+/).map(id => words(document.getElementById(id))).join(' ').trim()
    const own = [...element.labels ?? []].map(label => words(label.querySelector('.application-label') ?? label)).find(Boolean)
    return ids || own || words(boxOf(element).querySelector(TITLE)) || element.getAttribute('aria-label') || element.placeholder || ''
  }
  const isRequired = (element, box) => element.required || element.getAttribute('aria-required') === 'true' || box?.getAttribute('aria-required') === 'true' || /[*✱]\s*$/.test((box?.querySelector(TITLE) ?? element.labels?.[0])?.textContent ?? '') || /_required_/.test(box?.querySelector('.ashby-application-form-question-title')?.className ?? '')

  /** A tab in the background gets no focus events, and lists of React open only after one. */
  function focusOn(element, on) {
    const [event, plain] = on ? ['focusin', 'focus'] : ['focusout', 'blur']
    let told = false
    const notice = () => { told = true }
    element.addEventListener(event, notice, { once: true })
    if (on) element.focus()
    else element.blur()
    element.removeEventListener(event, notice)
    if (told) return
    element.dispatchEvent(new FocusEvent(plain))
    element.dispatchEvent(new FocusEvent(event, { bubbles: true }))
  }

  // ---- Lists that open like a menu ----
  const press = element => { for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) element.dispatchEvent(new (type.startsWith('pointer') ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, view: window })) }
  const optionsOf = element => {
    const list = document.getElementById(element.getAttribute('aria-controls') ?? '') ?? element.closest('.select-shell, .select__container')?.querySelector('[class*="menu"]')
    return [...(list ?? document).querySelectorAll('[role=option]')].filter(shown)
  }
  async function openMenu(element) {
    if (element.getAttribute('aria-expanded') === 'true') return
    focusOn(element, true)
    const control = element.closest('[class*="control"]')
    // Some lists open when the button goes down, others when it comes up again.
    if (control) for (const type of ['mousedown', 'mouseup']) control.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, view: window }))
    else element.click()
    await until(() => element.getAttribute('aria-expanded') === 'true', 400)
  }
  async function closeMenu(element) {
    for (const type of ['keydown', 'keyup']) element.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }))
    focusOn(element, false)
    await wait(20)
  }
  function type(element, value) {
    const own = Object.getOwnPropertyDescriptor(element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')
    focusOn(element, true)
    // React notices only a change made through the original setter.
    own.set.call(element, value)
    element.dispatchEvent(new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }))
    element.dispatchEvent(new Event('change', { bubbles: true }))
  }

  // ---- Reading ----
  async function read() {
    const root = form()
    if (!root) return []
    const fields = [], grouped = new Set()
    const add = field => fields.push({ id: `f${fields.length}`, options: [], ...field, label: field.label.slice(0, 1900) })
    for (const element of root.querySelectorAll('input, textarea, select')) {
      const kind = element.type
      if (['hidden', 'submit', 'button', 'image', 'reset', 'password', 'search'].includes(kind) || element.disabled || /captcha/i.test(element.name + element.id)) continue
      if (kind === 'file') {
        const label = `${labelOf(element)} ${words(boxOf(element).querySelector(TITLE))} ${element.id} ${element.name}`
        if (/cover/i.test(label)) {
          const manual = [...boxOf(element).querySelectorAll('button')].find(button => /enter manually/i.test(button.innerText))
          if (manual) add({ kind: 'letter', element: manual, label: 'Cover letter', type: 'long', required: isRequired(element, boxOf(element)) })
        } else if (/resume|\bcv\b|lebenslauf/i.test(label) && !fields.some(field => field.kind === 'cv')) add({ kind: 'cv', element, label: 'CV', type: 'file', required: true })
        continue
      }
      if (kind === 'radio' || kind === 'checkbox') {
        const box = boxOf(element)
        if (grouped.has(box)) continue
        grouped.add(box)
        const buttons = [...box.querySelectorAll('[class*="yesno"] button')]
        if (buttons.length) { add({ kind: 'buttons', elements: buttons, label: words(box.querySelector(TITLE)), type: 'one', options: buttons.map(words), required: isRequired(element, box) }); continue }
        const elements = [...box.querySelectorAll(`input[type=${kind}]`)], names = elements.map(entry => words(entry.labels?.[0]) || entry.value)
        const title = words(box.querySelector(TITLE)) || box.getAttribute('aria-label') || ''
        if (kind === 'checkbox' && elements.length === 1) add({ kind: 'tick', element, label: [...new Set([title, names[0]])].filter(Boolean).join(' '), type: 'tick', required: isRequired(element, box) })
        else add({ kind: 'choice', elements, label: title, type: kind === 'radio' ? 'one' : 'many', options: names, required: isRequired(element, box) })
        continue
      }
      if (element.getAttribute('aria-hidden') === 'true' || !shown(element)) continue
      const base = { element, label: labelOf(element), required: isRequired(element, boxOf(element)) }
      if (element instanceof HTMLSelectElement) add({ ...base, kind: 'select', type: 'one', options: [...element.options].filter(option => option.value && !PLACEHOLDER.test(option.text.trim())).map(option => option.text.trim()) })
      else if (element.getAttribute('role') === 'combobox') {
        await openMenu(element)
        const options = await until(() => { const found = optionsOf(element); return found.length ? found : null }, 250) ?? []
        const several = Boolean(element.closest('[class*="control"]')?.querySelector('[class*="is-multi"]')) || options[0]?.closest('[role=listbox]')?.getAttribute('aria-multiselectable') === 'true'
        add({ ...base, kind: 'menu', type: options.length ? (several ? 'many' : 'one') : 'text', options: options.map(words) })
        await closeMenu(element)
      } else add({ ...base, kind: 'text', type: element instanceof HTMLTextAreaElement ? 'long' : 'text', format: kind === 'number' ? 'number' : kind === 'date' || /pick (?:a )?date|select (?:a )?date|[dmy]{2}[/.-][dmy]{2}/i.test(element.placeholder ?? '') ? 'date' : undefined })
    }
    return fields
  }

  // ---- Filling in ----
  async function pick(element, value) {
    await openMenu(element)
    let options = optionsOf(element)
    if (!options.some(option => same(words(option), value))) {
      // A list that searches: the beginning of the text is enough.
      type(element, value.split(',')[0])
      options = await until(() => { const found = optionsOf(element).filter(option => words(option).toLowerCase().includes(value.split(',')[0].trim().toLowerCase())); return found.length ? found : null }, 3500) ?? []
    }
    // "Suwon, South Korea": the list also knows other towns whose names contain these letters. Nothing is better than a wrong one.
    const [first = '', country = ''] = value.split(',').map(part => part.trim().toLowerCase()), begins = options.filter(entry => words(entry).toLowerCase().startsWith(first))
    const option = options.find(entry => same(words(entry), value)) ?? (country ? begins.find(entry => words(entry).toLowerCase().includes(country)) : begins[0] ?? (options.length === 1 ? options[0] : undefined))
    if (option) { option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, view: window })); option.click() }
    else type(element, '')
    await closeMenu(element)
    return Boolean(option)
  }
  // Lever writes "Seoul, KOR".
  const ISO3 = Object.fromEntries('South Korea=KOR,Japan=JPN,Singapore=SGP,India=IND,China=CHN,Hong Kong=HKG,Taiwan=TWN,Vietnam=VNM,Thailand=THA,Malaysia=MYS,Indonesia=IDN,Philippines=PHL,United Arab Emirates=ARE,Saudi Arabia=SAU,Israel=ISR,Kazakhstan=KAZ,Uzbekistan=UZB,Türkiye=TUR,United Kingdom=GBR,Ireland=IRL,Germany=DEU,France=FRA,Netherlands=NLD,Spain=ESP,Portugal=PRT,Italy=ITA,Poland=POL,Czechia=CZE,Romania=ROU,Bulgaria=BGR,Serbia=SRB,Hungary=HUN,Greece=GRC,Sweden=SWE,Norway=NOR,Denmark=DNK,Finland=FIN,Estonia=EST,Lithuania=LTU,Latvia=LVA,Switzerland=CHE,Austria=AUT,Belgium=BEL,Cyprus=CYP,Ukraine=UKR,Canada=CAN,Brazil=BRA,Mexico=MEX,Argentina=ARG,Colombia=COL,Chile=CHL,Costa Rica=CRI,Australia=AUS,New Zealand=NZL,South Africa=ZAF,Egypt=EGY,Nigeria=NGA,Kenya=KEN,United States=USA'.split(',').map(pair => pair.split('=')))
  async function pickPlace(element, value) {
    const [city = '', country = ''] = value.split(',').map(part => part.trim())
    type(element, city)
    element.dispatchEvent(new KeyboardEvent('keydown', { key: city.at(-1), bubbles: true }))
    const places = await until(() => { const found = [...document.querySelectorAll('.dropdown-location')].filter(shown); return found.length ? found : null }, 6000) ?? []
    const place = country && places.find(entry => words(entry).toLowerCase().includes(country.toLowerCase()) || words(entry).endsWith(`, ${ISO3[country]}`))
    if (place) press(place)
    focusOn(element, false)
    return Boolean(place)
  }
  /** The site answers 2027-03-24. A field that shows its own order gets that one. */
  function dateFor(element, text) {
    const [, year, month, day] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text) ?? [], order = /([dmy]+)([/.-])([dmy]+)\2([dmy]+)/i.exec(element.type === 'date' ? '' : element.placeholder)
    if (!year || !order) return text
    return [order[1], order[3], order[4]].map(part => ({ y: year, m: month, d: day })[part[0].toLowerCase()]).join(order[2])
  }
  async function fill(field, values, file) {
    const [value = ''] = values
    switch (field.kind) {
      case 'cv': {
        const transfer = new DataTransfer()
        transfer.items.add(file)
        field.element.files = transfer.files
        field.element.dispatchEvent(new Event('change', { bubbles: true }))
        return true
      }
      case 'letter': {
        // The button itself may disappear with the click.
        const box = boxOf(field.element)
        field.element.click()
        const area = await until(() => [...box.querySelectorAll('textarea')].find(shown) ?? [...document.querySelectorAll('textarea[id*="cover_letter"]')].find(shown), 1500)
        if (!area) return false
        field.area = area
        type(area, value)
        return true
      }
      case 'select': {
        const option = [...field.element.options].find(entry => same(entry.text, value))
        if (!option) return false
        field.element.value = option.value
        field.element.dispatchEvent(new Event('change', { bubbles: true }))
        return true
      }
      case 'menu': {
        let done = values.length > 0
        for (const one of values) done = await pick(field.element, one) && done
        return done
      }
      case 'buttons': { const button = field.elements.find(entry => same(words(entry), value)); button?.click(); return Boolean(button) }
      case 'tick': if (!field.element.checked) field.element.click(); return field.element.checked
      case 'choice': {
        const wanted = field.options.flatMap((option, index) => (values.some(one => same(one, option)) ? [field.elements[index]] : []))
        for (const element of wanted) if (!element.checked) element.click()
        return wanted.length > 0
      }
      default: {
        const text = field.element.type === 'number' ? /\d+(?:\.\d+)?/.exec(value)?.[0] : field.format === 'date' ? dateFor(field.element, value) : value
        if (!text || (field.element.type === 'date' && !/^\d{4}-\d\d-\d\d$/.test(text))) return false
        // The town in a Lever form counts only when it was chosen from the list under the field.
        if (field.element.matches('.location-input')) return pickPlace(field.element, text)
        type(field.element, field.element.maxLength > 0 ? text.slice(0, field.element.maxLength) : text)
        focusOn(field.element, false)
        // A calendar writes the date again in its own way.
        if (field.format === 'date') await wait(200)
        return true
      }
    }
  }
  /** What the field contains now, as a person would read it. */
  function valueOf(field) {
    switch (field.kind) {
      case 'cv': return field.element.files?.[0]?.name ?? ''
      case 'letter': return field.area?.value ?? ''
      case 'select': return field.element.selectedOptions[0]?.value ? field.element.selectedOptions[0].text.trim() : ''
      case 'menu': return [...field.element.closest('[class*="control"]')?.querySelectorAll('[class*="single-value"], [class*="multi-value__label"]') ?? []].map(words).join('\n') || field.element.value
      case 'buttons': return words(field.elements.find(button => button.getAttribute('aria-pressed') === 'true' || /_active_|_selected_/.test(button.className)))
      case 'tick': return field.element.checked ? 'Yes' : ''
      case 'choice': return field.options.filter((_, index) => field.elements[index].checked).join('\n')
      default: return field.element.value
    }
  }
  const placeOf = field => (field.area ?? field.element ?? field.elements[0])
  return { form, read, fill, valueOf, boxOf: field => boxOf(placeOf(field)), until, wait }
})()

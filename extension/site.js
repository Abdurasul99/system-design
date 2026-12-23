// On the site: tells the page that the extension is installed, passes on its buttons and brings back how far the forms are.
document.documentElement.dataset.helper = chrome.runtime.getManifest().version
const tell = message => postMessage(message, location.origin)
addEventListener('message', event => {
  if (event.source !== window || event.origin !== location.origin) return
  const { type, lang } = event.data ?? {}
  if (type === 'jobs:start') {
    // Without a vacancy: all of them, one after another.
    const vacancy = Number(event.data.vacancy) || null
    chrome.runtime.sendMessage({ type: 'start', lang: String(lang), vacancy, auto: event.data.auto === true }).then(
      answer => tell({ type: 'jobs:started', vacancy, error: answer?.error ?? null }),
      // The extension was updated while this page stayed open.
      () => tell({ type: 'jobs:started', vacancy, error: 'reload' }),
    )
  } else if (['jobs:status', 'jobs:stop', 'jobs:show'].includes(type)) {
    chrome.runtime.sendMessage({ type: type.slice(5) }).then(progress => { if (progress && !progress.error) tell({ type: 'jobs:progress', progress }) }, () => {})
  }
})
chrome.runtime.onMessage.addListener(message => { if (message?.type === 'progress') tell({ type: 'jobs:progress', progress: message.progress }) })

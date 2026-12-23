// On the site: tells the page that the extension is installed and passes on the "start" button.
document.documentElement.dataset.helper = chrome.runtime.getManifest().version
addEventListener('message', event => {
  if (event.source !== window || event.origin !== location.origin || event.data?.type !== 'jobs:start') return
  chrome.runtime.sendMessage({ type: 'start', lang: String(event.data.lang) }).then(
    answer => postMessage({ type: 'jobs:started', error: answer?.error ?? null }, location.origin),
    // The extension was updated while this page stayed open.
    () => postMessage({ type: 'jobs:started', error: 'reload' }, location.origin),
  )
})

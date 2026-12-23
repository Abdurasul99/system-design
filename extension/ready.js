// Greenhouse sends the page as text and brings it to life a moment later, sometimes by drawing all of it again.
// Whatever is changed before that is thrown away, so form.js waits for the mark that is set here.
// This file runs inside the page because only there the signs of React can be seen.
(async () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const alive = () => document.readyState === 'complete' && [...document.querySelectorAll('form input')].find(element => Object.keys(element).some(key => key.startsWith('__react')))
  for (let tries = 0; tries < 100; tries++) {
    const element = alive()
    await wait(element ? 700 : 100)
    // The same field is still there: the page has settled.
    if (element?.isConnected) break
  }
  document.documentElement.dataset.formReady = 'yes'
})()

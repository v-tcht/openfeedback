// Service worker — no persistent logic needed for MVP.
// Keeps the extension registered in the browser.
chrome.runtime.onInstalled.addListener(() => {
  console.log('OpenFeedback extension installed.')
})

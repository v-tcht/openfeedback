const DASHBOARD_URL = 'https://openfeedback.dev'

const projectIdInput = document.getElementById('projectId')
const injectBtn = document.getElementById('inject')
const removeBtn = document.getElementById('remove')
const msgEl = document.getElementById('msg')
const dashLink = document.getElementById('dashboard-link')

dashLink.href = DASHBOARD_URL

// Restore saved project ID
chrome.storage.sync.get(['projectId'], ({ projectId }) => {
  if (projectId) projectIdInput.value = projectId
})

function showMsg(text, type) {
  msgEl.textContent = text
  msgEl.className = `msg ${type}`
  setTimeout(() => { msgEl.textContent = ''; msgEl.className = '' }, 3000)
}

injectBtn.addEventListener('click', async () => {
  const projectId = projectIdInput.value.trim()
  if (!projectId) { showMsg('Enter a project ID first.', 'err'); return }

  // Save to storage
  chrome.storage.sync.set({ projectId })

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) { showMsg('No active tab.', 'err'); return }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: injectWidget,
      args: [projectId],
    })
    showMsg('Widget injected!', 'ok')
  } catch (e) {
    showMsg('Could not inject: ' + e.message, 'err')
  }
})

removeBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: removeWidget,
    })
    showMsg('Widget removed.', 'ok')
  } catch (e) {
    showMsg('Could not remove: ' + e.message, 'err')
  }
})

// These functions are serialised and injected into the target tab.
function injectWidget(projectId) {
  if (document.querySelector('[data-openfeedback-host]')) return Promise.resolve()

  const existing = document.getElementById('__openfeedback_loader__')
  if (existing) existing.remove()

  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.id = '__openfeedback_loader__'
    script.src = 'https://cdn.jsdelivr.net/npm/@openfeedback/core@1/dist/loader.js'
    script.onload = () => {
      window.OpenFeedback('init', { projectId })
      resolve()
    }
    script.onerror = () => reject(new Error('Failed to load OpenFeedback script'))
    document.head.appendChild(script)
  })
}

function removeWidget() {
  const host = document.querySelector('[data-openfeedback-host]')
  if (host) host.remove()
  const loader = document.getElementById('__openfeedback_loader__')
  if (loader) loader.remove()
}

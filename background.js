// background.js
// Service worker: слушаем webRequest и собираем домены

const domains = new Set()
let isStorageLoaded = false

// Загружаем из chrome.storage при старте (если есть)
async function loadFromStorage() {
  try {
    const data = await chrome.storage.local.get({ savedDomains: [] })
    data.savedDomains.forEach((d) => domains.add(d))
    isStorageLoaded = true
    console.log('[domain-sniffer] loaded', domains.size, 'domains from storage')
  } catch (e) {
    console.warn('[domain-sniffer] storage load failed', e)
    isStorageLoaded = true
  }
}

// Сохраняем в storage (debounce можно добавить при большой нагрузке)
function saveToStorage() {
  try {
    chrome.storage.local.set({ savedDomains: Array.from(domains) })
  } catch (e) {
    console.warn('[domain-sniffer] storage save failed', e)
  }
}

function addHostname(hostname) {
  if (!hostname) return
  if (!domains.has(hostname)) {
    domains.add(hostname)
    console.log('[domain-sniffer] new domain:', hostname)
    saveToStorage()
  }
}

// Вспомогательная функция — извлечь hostname безопасно
function getHostnameFromUrl(url) {
  try {
    return new URL(url).hostname
  } catch (e) {
    return null
  }
}

// Обработчик webRequest — используем onCompleted, чтобы фиксировать завершённые запросы
// Фильтр: все URL, все типы ресурсов
chrome.webRequest.onCompleted.addListener(
  (details) => {
    // details.url, details.type, details.initiator/initiatorDomain
    const hostname = getHostnameFromUrl(details.url)
    if (hostname) addHostname(hostname)
    // Также можно идти по initiator (старые Chrome) или originUrl, но это необязательно
  },
  { urls: ['<all_urls>'] },
  []
)

// Также слушаем onBeforeRequest, чтобы поймать запросы, которые быстро завершились
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    const hostname = getHostnameFromUrl(details.url)
    if (hostname) addHostname(hostname)
  },
  { urls: ['<all_urls>'] },
  []
)

// Обработка сообщений от popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'GET_DOMAINS') {
    // Ждём, пока данные загрузятся из storage
    if (!isStorageLoaded) {
      // возможно, storage ещё загружается; возвращаем после загрузки
      const check = setInterval(() => {
        if (isStorageLoaded) {
          clearInterval(check)
          sendResponse({ list: Array.from(domains).sort() })
        }
      }, 50)
      // Указываем, что ответ будет асинхронным
      return true
    } else {
      sendResponse({ list: Array.from(domains).sort() })
      return false
    }
  } else if (msg && msg.type === 'CLEAR_DOMAINS') {
    domains.clear()
    saveToStorage()
    sendResponse({ ok: true })
    return false
  }
})

// Инициализация
loadFromStorage()
console.log('[domain-sniffer] background service worker started')

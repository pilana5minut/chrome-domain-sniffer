// popup.js
const refreshBtn = document.getElementById('refresh')
const copyBtn = document.getElementById('copy')
const clearBtn = document.getElementById('clear')
const output = document.getElementById('output')

function show(text) {
  output.textContent = text
}

async function getDomains() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'GET_DOMAINS' }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ error: chrome.runtime.lastError.message })
      } else {
        resolve({ ok: true, list: response.list || [] })
      }
    })
  })
}

refreshBtn.addEventListener('click', async () => {
  show('Запрос доменов...')
  const res = await getDomains()
  if (res.error) {
    show('Ошибка: ' + res.error)
    return
  }
  const list = res.list
  if (!list.length) {
    show('(Нет доменов — обнови страницу сайта, где есть сетевые запросы)')
  } else {
    show(list.join('\n'))
  }
  // запомним в popup для копирования
  window.__domains = list
})

copyBtn.addEventListener('click', async () => {
  const domains = window.__domains || []
  if (!domains.length) {
    show('(Нет доменов для копирования)')
    return
  }
  const text = domains.map((d) => `domain:${d}`).join('\n')
  try {
    await navigator.clipboard.writeText(text)
    const prev = output.textContent
    show('Скопировано в буфер обмена.')
    setTimeout(() => {
      output.textContent = prev
    }, 1200)
  } catch (e) {
    show('Ошибка копирования: ' + String(e))
  }
})

clearBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'CLEAR_DOMAINS' }, (resp) => {
    if (chrome.runtime.lastError) {
      show('Ошибка: ' + chrome.runtime.lastError.message)
    } else {
      window.__domains = []
      show('(Список очищен)')
    }
  })
})

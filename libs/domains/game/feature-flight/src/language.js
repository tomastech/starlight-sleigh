import en from './locales/en.js'
import fr from './locales/fr.js'
import de from './locales/de.js'
import es from './locales/es.js'
import it from './locales/it.js'
import pt from './locales/pt.js'
import lt from './locales/lt.js'
import id from './locales/id.js'
import ru from './locales/ru.js'
import ar from './locales/ar.js'
import hi from './locales/hi.js'
import zh from './locales/zh.js'
import traditional from './locales/zh-TW.js'
import ja from './locales/ja.js'
import ko from './locales/ko.js'

export const languages = new Map([
  ['en', { name: 'English', messages: en }],
  ['fr', { name: 'Français', messages: fr }],
  ['es', { name: 'Español', messages: es }],
  ['de', { name: 'Deutsch', messages: de }],
  ['it', { name: 'Italiano', messages: it }],
  ['pt', { name: 'Português', messages: pt }],
  ['id', { name: 'Bahasa Indonesia', messages: id }],
  ['lt', { name: 'Lietuvių', messages: lt }],
  ['ru', { name: 'Русский', messages: ru }],
  ['ar', { name: 'العربية', messages: ar }],
  ['hi', { name: 'हिन्दी', messages: hi }],
  ['ja', { name: '日本語', messages: ja }],
  ['ko', { name: '한국어', messages: ko }],
  ['zh', { name: '简体中文', messages: zh }],
  ['zh-TW', { name: '繁體中文', messages: traditional }],
])

export function preferredLanguage(browser) {
  const tags = browser.languages?.length ? browser.languages : [browser.language]
  for (const tag of tags) {
    if (typeof tag !== 'string') continue
    try {
      const { language, script, region } = new Intl.Locale(tag)
      if (language === 'zh' && (script === 'Hant' || (!script && ['HK', 'MO', 'TW'].includes(region))))
        return 'zh-TW'
      if (languages.has(language)) return language
    } catch {}
  }
  return 'en'
}

const key = 'sleigh.language'

export function createLanguage(store, browser) {
  let choice = ''
  try {
    const saved = store?.getItem(key)
    if (languages.has(saved)) choice = saved
  } catch {}
  let code = choice || preferredLanguage(browser)
  let messages = languages.get(code).messages

  function t(id, values) {
    const message = messages[id]
    return values ? message.replace(/\{(\w+)\}/g, (_, field) => values[field]) : message
  }
  return {
    t,
    get code() {
      return code
    },
    get choice() {
      return choice
    },
    get detected() {
      return preferredLanguage(browser)
    },
    city: (place) => messages.cities[place.name] || place.name,
    country: (place) => messages.countries[place.country] || place.country,
    select(value) {
      choice = languages.has(value) ? value : ''
      code = choice || preferredLanguage(browser)
      messages = languages.get(code).messages
      try {
        if (choice) store.setItem(key, choice)
        else store.removeItem(key)
        return true
      } catch {
        return false
      }
    },
  }
}

export function translatePage(language) {
  const { code, t } = language
  document.documentElement.lang = code
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr'
  for (const node of document.querySelectorAll('[data-text]')) {
    const text = t(node.dataset.text)
    if (!text.includes('*')) node.textContent = text
    else
      node.replaceChildren(
        ...text.split('*').map((part, i) => {
          if (i % 2 === 0) return part
          const bold = document.createElement('strong')
          bold.textContent = part
          return bold
        }),
      )
  }
  for (const node of document.querySelectorAll('[data-label]')) {
    const name = t(node.dataset.label)
    node.setAttribute('aria-label', name)
    if (node.tagName === 'BUTTON') node.title = name
  }
}

export function languagePicker(language, $, choose) {
  const list = $('languageList')
  const automatic = $('automatic')
  automatic.addEventListener('click', () => choose(''))
  for (const [code, { name }] of languages) {
    const button = document.createElement('button')
    button.lang = code
    button.dir = 'auto'
    button.textContent = name
    button.addEventListener('click', () => choose(code))
    list.append(button)
  }
  return () => {
    const detected = $('detected')
    detected.lang = language.detected
    detected.textContent = languages.get(detected.lang).name
    automatic.setAttribute('aria-pressed', String(!language.choice))
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(language.choice === button.lang))
      button.classList.toggle('current', language.code === button.lang)
    }
  }
}

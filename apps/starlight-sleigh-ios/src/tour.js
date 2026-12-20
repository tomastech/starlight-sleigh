window.installTour = function ({ stamps, practice }) {
  const post = (kind, fields) => window.webkit.messageHandlers.sleigh.postMessage({ kind, ...fields })
  const element = (id) => document.getElementById(id)
  window.sleighPassport = {
    stamps,
    visit: (index) => post('visit', { index }),
    present: (details) => post('passport', details),
  }
  const labels = {
    en: ['Practice', 'Unranked flight', 'Finale'],
    fr: ['Vol libre', 'Vol hors classement', 'Finale'],
    de: ['Üben', 'Flug ohne Wertung', 'Finale'],
    es: ['Practicar', 'Vuelo sin clasificación', 'Final'],
    it: ['Allenati', 'Volo fuori classifica', 'Finale'],
    pt: ['Treinar', 'Voo sem classificação', 'Final'],
    lt: ['Treniruotė', 'Neįskaitinis skrydis', 'Finalas'],
    id: ['Latihan', 'Terbang tanpa peringkat', 'Final'],
    ru: ['Тренировка', 'Полёт вне зачёта', 'Финал'],
    ar: ['تدريب', 'رحلة بلا تصنيف', 'الختام'],
    hi: ['अभ्यास', 'बिना रैंक की उड़ान', 'समापन'],
    ja: ['練習', 'ランキング対象外', 'フィナーレ'],
    ko: ['연습', '순위에 반영되지 않는 비행', '피날레'],
    zh: ['练习', '不计排名的飞行', '终章'],
    'zh-TW': ['練習', '不計排名的飛行', '終章'],
  }
  const Clock = Date
  const finale = () => {
    const now = new Clock()
    return now.getMonth() === 11 && now.getDate() >= 25
  }
  let switching = false
  async function changeMode() {
    if (switching) return
    switching = true
    try {
      if (await post(practice ? 'return' : 'practice')) return
    } catch {}
    switching = false
  }
  if (practice) {
    const year = new Clock().getFullYear()
    window.Date = class extends Clock {
      constructor(...args) {
        super(...(args.length ? args : [year, 11, 24, 12]))
      }
    }
    const expire = () => {
      if (!finale() || new Clock().getFullYear() !== year) changeMode()
    }
    document.addEventListener('visibilitychange', expire)
    window.addEventListener('pageshow', expire)
    setInterval(expire, 1000)
  }

  document.addEventListener(
    'DOMContentLoaded',
    () => {
      const game = element('game')
      const world = element('world')
      const greeting = element('greeting').querySelector('h2')
      const tap = element('start').querySelector('.touch')
      for (const icon of game.querySelectorAll('button svg')) icon.setAttribute('aria-hidden', 'true')
      const activate = () => {
        if (world.getAttribute('role') === 'button' && !element('modal').open)
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
      }
      world.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.repeat) activate()
      })
      world.addEventListener('click', (event) => {
        if (event.detail === 0) activate()
      })
      const choice = document.createElement('button')
      choice.id = practice ? 'backToFinale' : 'practice'
      choice.className = 'pill'
      choice.addEventListener('click', (event) => {
        if (event.isTrusted && (practice || finale())) changeMode()
      })
      const badge = document.createElement('div')
      badge.id = 'unranked'
      if (practice) {
        game.classList.add('practice')
        element('home').append(choice)
        element('start').after(badge)
      } else element('exitPreview').after(choice)
      const style = document.createElement('style')
      style.textContent = `
      #game button, #game .round {min-height:44px;min-width:44px}
      #game :is(#launch,#celebrate,#giftAction) {left:0;right:0;margin-inline:auto;transform:none}
      #game section.panel {inset:2% 0 0;margin:auto;height:fit-content;transform:none;animation-name:panelIn}
      @keyframes panelIn {from {opacity:0;transform:translateY(11%) scale(.91)}}
      #game button:focus-visible, #game input:focus-visible {outline:3px solid #fff3ac;outline-offset:3px}
      #world:focus-visible {outline:3px solid #fff3ac;outline-offset:-5px}
      #practice,#backToFinale,#game #exitPreview {position:absolute;top:max(var(--edge),env(safe-area-inset-top));left:max(var(--edge),env(safe-area-inset-left));padding-inline:12px;font-size:14px;max-width:44vw;white-space:normal}
      #game.practice :is(#leaders,#preview,#rank,#clock,#bestLabel,.totals>div:last-child) {display:none}
      #unranked {margin-top:12px;font:bold clamp(14px,2vmin,22px) system-ui;color:var(--gold);text-shadow:0 2px 4px #000}
      #game.practice .totals {display:flex;justify-content:center}
      #game.practice #resultTag {letter-spacing:.06em}
      @media (max-width:555px) {
        #game[data-mode="run"] #hud {top:max(5%,env(safe-area-inset-top))}
        #combo {margin-bottom:calc(clamp(64px,18vw,82px) - 6px)}
      }
      @media (max-width:440px) {
        #tools {gap:4px}
        #tools .round {width:44px;height:44px}
        #clock {font-size:clamp(12px,3.55vw,15px)}
        #clock #watch {display:none}
        #greeting {top:max(12%,calc(env(safe-area-inset-top) + 52px))}
      }
      @media (max-width:360px) {
        #clock .units {font-size:9px}
        #clock {gap:0;transform-origin:left center;scale:.85}
      }
      @media (prefers-reduced-motion:reduce) {
        #game *, #game *::before, #game *::after {animation:none!important;transition:none!important;scroll-behavior:auto!important}
      }
    `
      document.head.append(style)
      let sceneLabel, unwrapLabel
      function translate() {
        const [fly, unranked, back] = labels[document.documentElement.lang] ?? labels.en
        choice.textContent = practice ? back : fly
        choice.setAttribute('aria-label', practice ? back : fly + ' · ' + unranked)
        badge.textContent = unranked
        sceneLabel = world.getAttribute('aria-label')
        if (unwrapLabel) unwrapLabel = greeting.textContent
        render()
      }
      function render() {
        const { mode, stage } = game.dataset
        const winners = mode === 'finale' && stage === 'winners' && element('exitPreview').hidden
        choice.hidden = practice ? mode !== 'title' : !winners
        const gift = mode === 'finale' && stage === 'gift'
        if (!gift) unwrapLabel = undefined
        else if (unwrapLabel === undefined) unwrapLabel = greeting.textContent
        else if (unwrapLabel !== greeting.textContent) unwrapLabel = null
        const label = mode === 'run' ? tap.textContent : unwrapLabel
        if (label) {
          world.setAttribute('role', 'button')
          world.tabIndex = 0
        } else {
          world.removeAttribute('role')
          world.removeAttribute('tabindex')
        }
        world.setAttribute('aria-label', label || sceneLabel)
        if (practice && (mode === 'over' || mode === 'crash'))
          element('resultTag').textContent = badge.textContent
      }
      translate()
      new MutationObserver(translate).observe(document.documentElement, { attributeFilter: ['lang'] })
      const observer = new MutationObserver(render)
      observer.observe(game, { attributeFilter: ['data-mode', 'data-stage'] })
      observer.observe(element('exitPreview'), { attributeFilter: ['hidden'] })
      observer.observe(greeting, { childList: true })
      let opener
      const modal = element('modal')
      game.addEventListener(
        'click',
        (event) => {
          const button = event.target.closest('button')
          if (!modal.open && button && !modal.contains(button)) opener = button
        },
        true,
      )
      modal.addEventListener('close', () => {
        if (opener?.checkVisibility?.() ?? opener?.offsetWidth) opener.focus({ preventScroll: true })
        opener = undefined
      })
    },
    { once: true },
  )
}

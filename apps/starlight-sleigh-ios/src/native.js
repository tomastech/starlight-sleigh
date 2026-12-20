window.installSleigh = function ({ progress, haptics, practice, pilot, gameCenter, lowPower }) {
  window.sleighRendering = lowPower
    ? { pixelRatio: 2, pixels: 2000000, scenery: 1.5 }
    : { pixelRatio: 3, pixels: 3900000, scenery: 2 }
  const post = (kind, fields) => window.webkit.messageHandlers.sleigh.postMessage({ kind, ...fields })
  const send = (kind, fields) => post(kind, fields).catch(() => {})
  const element = (id) => document.getElementById(id)
  if (pilot) {
    let flight = 0
    window.sleighPilot = {
      ...pilot,
      async begin(collected) {
        const id = ++flight
        const previous = gameCenter && !practice ? [...collected] : []
        const keys = await send('takeoff', { flight: id })
        if (flight !== id || !Array.isArray(keys)) return
        for (const key of previous) collected.delete(key)
        for (const key of keys) collected.add(key)
      },
      finish(result) {
        const id = flight
        post('landing', { flight: id, result })
          .then((report) => {
            if (!report || flight !== id || !['crash', 'over'].includes(element('game').dataset.mode))
              return
            const label = element('resultTag')
            label.textContent += ' · +' + report.xp + ' XP'
            if (report.levelUp) label.textContent += ' · ↑ ' + report.levelUp
            else if (report.badges) label.textContent += ' · ★ ' + report.badges
          })
          .catch(() => {})
      },
    }
  }
  try {
    if (navigator.audioSession) {
      navigator.audioSession.type = 'ambient'
      navigator.audioSession.addEventListener('statechange', () => {
        if (navigator.audioSession.state === 'interrupted') window.dispatchEvent(new Event('blur'))
      })
    }
  } catch {}

  function restore(storage) {
    const mute = 'sleigh.mute'
    const language = 'sleigh.language'
    const season = /^sleigh\.season\.\d{4}$/
    const point = (value) => (Number.isSafeInteger(value) && value >= 0 && value < 100000000 ? value : 0)
    const read = (value) => {
      try {
        return JSON.parse(value) || {}
      } catch {
        return {}
      }
    }
    const save = (key, value) => send('save', { key, value })
    for (const key of [language, mute]) {
      const value = progress[key]
      if (value === 'auto') storage.removeItem(key)
      else if (value !== undefined) storage.setItem(key, value)
      else if (storage.getItem(key) !== null) save(key, storage.getItem(key))
    }
    for (const [key, value] of Object.entries(progress)) {
      if (practice || !season.test(key)) continue
      const record = read(value)
      const local = read(storage.getItem(key))
      record.best = Math.max(point(local.best), point(record.best))
      record.rivals = record.rivals.map((score, i) => Math.max(point(score), point(local.rivals?.[i])))
      storage.setItem(key, JSON.stringify(record))
    }
    const { setItem, removeItem } = Storage.prototype
    Storage.prototype.setItem = function (key, value) {
      setItem.call(this, key, value)
      if (this === storage && (key === mute || key === language || (!practice && season.test(key))))
        save(key, value)
    }
    Storage.prototype.removeItem = function (key) {
      removeItem.call(this, key)
      if (this === storage && key === language) save(key, 'auto')
    }
  }

  if (progress) {
    try {
      restore(window.localStorage)
    } catch {}
  }

  const labels = {
    en: ['Haptic feedback', 'Could not export the card. Try again.'],
    fr: ['Retour haptique', 'Impossible d’exporter la carte. Réessaie.'],
    de: ['Haptisches Feedback', 'Die Karte ließ sich nicht exportieren. Versuch es noch mal.'],
    es: ['Respuesta háptica', 'No se pudo exportar la tarjeta. Inténtalo de nuevo.'],
    it: ['Feedback aptico', 'Impossibile esportare la cartolina. Riprova.'],
    pt: ['Resposta tátil', 'Não foi possível exportar o cartão. Tente de novo.'],
    lt: ['Vibracija', 'Nepavyko išsaugoti atviruko. Bandyk dar kartą.'],
    id: ['Umpan balik haptik', 'Kartu gagal diekspor. Coba lagi.'],
    ru: ['Тактильный отклик', 'Не удалось сохранить открытку. Попробуй ещё раз.'],
    ar: ['ردود فعل لمسية', 'تعذّر تصدير البطاقة. حاول مجددًا.'],
    hi: ['हैप्टिक फ़ीडबैक', 'कार्ड एक्सपोर्ट नहीं हो सका। फिर कोशिश करें।'],
    ja: ['触覚フィードバック', 'カードを書き出せませんでした。もう一度お試しください。'],
    ko: ['햅틱 피드백', '카드를 내보내지 못했어요. 다시 시도해 주세요.'],
    zh: ['触感反馈', '无法导出贺卡，请重试。'],
    'zh-TW': ['觸覺回饋', '無法匯出賀卡，請再試一次。'],
  }
  const localized = () => labels[document.documentElement.lang] ?? labels.en

  function settings() {
    const label = document.createElement('label')
    label.style.cssText =
      'min-height:44px;display:flex;align-items:center;justify-content:center;gap:12px;margin:6px auto 14px;color:var(--gold)'
    const title = document.createElement('span')
    const toggle = document.createElement('input')
    toggle.type = 'checkbox'
    toggle.setAttribute('switch', '')
    toggle.setAttribute('role', 'switch')
    toggle.checked = haptics
    toggle.style.accentColor = '#cb2139'
    const translate = () => {
      title.textContent = localized()[0]
      toggle.setAttribute('aria-label', title.textContent)
    }
    translate()
    new MutationObserver(translate).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang'],
    })
    toggle.addEventListener('change', async () => {
      toggle.disabled = true
      try {
        haptics = await post('haptics', { enabled: toggle.checked })
      } catch {
        haptics = false
      } finally {
        toggle.checked = haptics
        toggle.disabled = false
      }
    })
    label.append(title, toggle)
    element('gotIt').before(label)
  }

  function information() {
    const words = {
      en: ['Privacy & support', 'Use device language', 'this browser', 'this device'],
      fr: ['Confidentialité et assistance', 'Langue de l’appareil', 'ce navigateur', 'cet appareil'],
      de: ['Datenschutz und Hilfe', 'Gerätesprache verwenden', 'in diesem Browser', 'auf diesem Gerät'],
      es: ['Privacidad y ayuda', 'Usar el idioma del dispositivo', 'este navegador', 'este dispositivo'],
      it: [
        'Privacy e assistenza',
        'Usa la lingua del dispositivo',
        'in questo browser',
        'su questo dispositivo',
      ],
      pt: [
        'Privacidade e suporte',
        'Usar o idioma do dispositivo',
        'neste navegador',
        'neste dispositivo',
      ],
      lt: ['Privatumas ir pagalba', 'Naudoti įrenginio kalbą', 'šioje naršyklėje', 'šiame įrenginyje'],
      id: ['Privasi dan bantuan', 'Ikuti bahasa perangkat', 'peramban ini', 'perangkat ini'],
      ru: ['Конфиденциальность и помощь', 'Язык устройства', 'в этом браузере', 'на этом устройстве'],
      ar: ['الخصوصية والدعم', 'استخدام لغة الجهاز', 'في هذا المتصفح', 'على هذا الجهاز'],
      hi: ['गोपनीयता और सहायता', 'डिवाइस की भाषा इस्तेमाल करें', 'ब्राउज़र', 'डिवाइस'],
      ja: ['プライバシーとサポート', 'デバイスの言語を使う', 'ブラウザ', 'デバイス'],
      ko: ['개인정보 보호 및 지원', '기기 언어 사용', '브라우저', '기기'],
      zh: ['隐私与支持', '跟随设备语言', '当前浏览器中', '当前设备上'],
      'zh-TW': ['隱私權與支援', '使用裝置語言', '這個瀏覽器中', '這部裝置上'],
    }
    const privacy = element('privacy')
    const automatic = element('automatic').querySelector('[data-text="auto"]')
    const buttons = ['helpPage', 'localBoard'].map((id) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'flightInfo'
      button.style.cssText =
        'display:block;margin:4px auto;min-height:44px;color:var(--gold);text-decoration:underline'
      button.addEventListener('click', (event) => {
        if (!event.isTrusted || !element('modal').open) return
        send('information', {
          licenses: element('licenses').content.textContent,
          close: element('close').getAttribute('aria-label'),
        })
      })
      if (id === 'helpPage') element('gotIt').before(button)
      else element(id).append(button)
      return button
    })
    const translate = () => {
      const [title, auto, browser, device] = words[document.documentElement.lang] ?? words.en
      for (const button of buttons)
        button.textContent = document.documentElement.lang === 'en' ? title : title + ' · EN'
      if (automatic.textContent !== auto) automatic.textContent = auto
      const old = privacy.textContent
      const updated = old.replace(browser, device).replace('In diesem Browser', 'Auf diesem Gerät')
      if (updated !== old) privacy.textContent = updated
    }
    const observer = new MutationObserver(translate)
    observer.observe(document.documentElement, { attributeFilter: ['lang'] })
    for (const node of [privacy, automatic]) observer.observe(node, { childList: true })
    translate()
  }

  function feedback() {
    const game = element('game')
    const award = element('destinationAward')
    const effect = element('visitorEffect')
    const surge = element('surge')
    const gift = element('giftAction')
    const cue = (value) => {
      if (haptics && !document.hidden) send('cue', { value })
    }
    element('world').addEventListener(
      'pointerdown',
      (event) => {
        if (
          event.isPrimary &&
          event.button === 0 &&
          game.dataset.mode === 'run' &&
          !element('modal').open
        )
          cue('flap')
      },
      { passive: true },
    )
    const observer = new MutationObserver((changes) => {
      if (!haptics) return
      const changed = (node) => changes.some((change) => change.target === node)
      if (changed(game) && game.dataset.mode === 'crash' && game.hasAttribute('data-landing'))
        cue('crash')
      else if (changed(gift) && !gift.hidden && game.dataset.mode === 'finale') cue('gift')
      else if (game.dataset.mode === 'run') {
        if (changed(award) && !award.hidden && award.dataset.kind === 'treasure') cue('treasure')
        else if (changed(effect) && !effect.hidden) cue(effect.dataset.kind)
        else if (
          changed(surge) &&
          !surge.hidden &&
          changes.some((change) => change.target === surge && change.oldValue !== null)
        )
          cue('surge')
        else if (changed(element('score')) && changed(element('message'))) cue('pickup')
      }
    })
    observer.observe(game, { attributeFilter: ['data-mode'] })
    observer.observe(award, { attributeFilter: ['data-index'] })
    for (const node of [effect, surge, gift])
      observer.observe(node, { attributeFilter: ['hidden'], attributeOldValue: true })
    for (const id of ['score', 'message']) observer.observe(element(id), { childList: true })
  }

  function sharing() {
    const save = element('save')
    const share = element('share')
    let exporting = null
    let forwarding = false
    const begin = (event) => {
      if (forwarding && event.currentTarget === share) {
        forwarding = false
        return
      }
      if (!event.isTrusted || exporting || element('giftAction').hidden) {
        event.stopImmediatePropagation()
        return
      }
      const greeting = element('greeting')
      exporting = {
        summary: [
          greeting.querySelector('.eyebrow').textContent,
          element('personal').textContent,
          greeting.querySelector('h2').textContent,
        ]
          .join(', ')
          .replace(/\s*·\s*/g, ', '),
        language: document.documentElement.lang,
        save: save.textContent.trim(),
        share: share.textContent.trim(),
        close: element('close').getAttribute('aria-label'),
        failure: localized()[1],
      }
      if (event.currentTarget === save) {
        event.stopImmediatePropagation()
        forwarding = true
        try {
          share.click()
        } finally {
          forwarding = false
        }
      }
    }
    for (const button of [share, save]) button.addEventListener('click', begin, true)
    Object.defineProperties(navigator, {
      canShare: { value: () => exporting !== null },
      share: {
        value: async ({ files }) => {
          const details = exporting
          try {
            const file = files?.[0]
            if (
              !details ||
              files.length !== 1 ||
              file.type !== 'image/png' ||
              file.size > 8 * 1024 * 1024
            )
              throw Error()
            const image = await new Promise((resolve, reject) => {
              const reader = new FileReader()
              reader.onerror = reject
              reader.onload = () => resolve(reader.result.split(',')[1])
              reader.readAsDataURL(file)
            })
            const presented = await post('card', { image, ...details })
            if (!presented) throw Error()
          } finally {
            if (exporting === details) exporting = null
          }
        },
      },
    })
    new MutationObserver(() => {
      if (element('notice').textContent) exporting = null
    }).observe(element('notice'), { childList: true })
  }

  document.addEventListener(
    'DOMContentLoaded',
    () => {
      element('fullscreen').hidden = true
      if (gameCenter) {
        const button = document.createElement('button')
        button.textContent = 'Game Center'
        button.type = 'button'
        button.className = 'textLink'
        button.style.minHeight = '44px'
        button.addEventListener('click', (event) => {
          if (event.isTrusted && element('modal').open) send('gameCenter')
        })
        element('boardTabs').before(button)
      }
      settings()
      information()
      feedback()
      sharing()
    },
    { once: true },
  )
}

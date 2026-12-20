import { CONFIG, Flight } from '@sleigh/util'
import { calendar, createSeason } from '@sleigh/data-access'
import { createLanguage, languagePicker, translatePage } from './language.js'
import { createSound } from './sound.js'
import { drawLogo } from './logo.js'
import { friendsPanel, renderRows } from './friends.js'
import { createWorld, createFlightMap, route } from '@sleigh/ui-kit-scene'
import { flightPassport } from './passport.js'
import { destinationAward } from './destination-award.js'
import { flightJournal } from './journal.js'
import { createTreasures } from './treasures.js'

export function startGame() {
  const $ = (id) => document.getElementById(id)
  const show = (id, value) => {
    $(id).hidden = !value
  }
  const label = (id, value) => {
    $(id).textContent = value
  }
  const modal = $('modal'),
    game = $('game')
  const digits = [...document.querySelectorAll('.digits b')]
  let store
  try {
    store = window.localStorage
  } catch {}
  const language = createLanguage(store, navigator)
  const { t, city, country } = language
  translatePage(language)
  const sound = createSound(store, syncSound)
  const passport = flightPassport({ $, language, store, route, dialog, host: window.sleighPassport })
  const award = destinationAward({ $, language, route, sound })
  let now = calendar(new Date())
  let season = createSeason(store, now)
  let preview = false,
    world,
    navigation,
    locality,
    paused = false,
    dragPoint = null,
    inertia = 0,
    stamp = -1,
    previous = 0,
    time = 0,
    acc = 0
  let noticeTimer, feedbackTimer, friends
  const state = { mode: 'title', stage: 'winners', age: 0, giftAge: -1, yaw: 0, rows: [], result: null }
  const flight = new Flight(event)
  const journal = window.sleighPilot && flightJournal(window.sleighPilot)
  let treasures
  let flightNumber = 0
  const effect = $('visitorEffect')
  state.flight = flight
  function on(id, callback) {
    $(id).addEventListener('click', (e) => {
      e.preventDefault()
      e.currentTarget.blur()
      callback()
    })
  }
  function mode(name) {
    if (name !== 'run') {
      treasures?.hide()
      award.hide()
    }
    game.toggleAttribute('data-landing', name === 'crash' && !!flight.impact)
    state.mode = name
    game.dataset.mode = name
    state.age = 0
    paused = name === 'paused'
    show('passport', name === 'title')
  }
  function notify(text) {
    label('notice', text)
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => label('notice', ''), 3200)
  }
  function updateDigits() {
    const values = [now.days, now.hours, now.minutes, now.seconds]
    $('clock').classList.toggle('long', now.days >= 100)
    digits.forEach((b, i) => {
      b.textContent = String(values[i]).padStart(2, '0')
    })
    $('hand').style.transform = 'rotate(' + -now.seconds * 6 + 'deg)'
    $('clock').setAttribute(
      'aria-label',
      t('countdown', { d: now.days, h: now.hours, m: now.minutes, s: now.seconds }),
    )
  }
  function reset() {
    if (modal.open) modal.close()
    preview = false
    state.giftAge = -1
    state.yaw = 0
    dragPoint = null
    flight.reset()
    world.event('reset', flight)
    mode('title')
    label('record', season.best)
    label('notice', '')
    updateDigits()
  }
  function fly() {
    if (now.finale) {
      finale(false)
      return
    }
    flight.reset()
    flightNumber++
    locality = null
    journal?.start()
    if (journal?.unlocked) {
      treasures ??= createTreasures({
        game,
        world,
        flight,
        collected: journal.treasures,
        onCollect(index, glyph, contact) {
          journal.collect(index)
          award.show('treasure', index, glyph, journal.treasures.size, world.treasureBurst(contact))
        },
      })
      treasures.reset()
    }
    world.event('reset', flight)
    acc = 0
    effect.hidden = true
    mode('run')
    $('message').style.opacity = 0
    updateScore()
    flight.flap()
  }
  function updateScore() {
    label('score', flight.score)
    Array.from($('combo').children).forEach((el, i) => {
      el.classList.toggle('lit', i < flight.streak % 3 || flight.surge > 0)
    })
    show('surge', flight.surge > 0)
  }
  function feedback(msg) {
    label('message', msg)
    $('message').style.opacity = 1
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('score').animate?.([{ scale: 1.24 }, { scale: 1 }], { duration: 225 })
    clearTimeout(feedbackTimer)
    feedbackTimer = setTimeout(() => ($('message').style.opacity = 0), 740)
  }
  function event(action, g, points) {
    journal?.event(action, g, flight)
    if (action !== 'crash' || flight.impact)
      sound.play(action, action === 'collect' ? g.pickup : flight.impact?.kind)
    world.event(action, flight, g, points)
    if (action === 'crash') {
      mode('crash')
      const record = submitFlight()
      label('resultTag', record ? t('record') : t('complete'))
      label('runScore', flight.score)
      label('bestScore', season.best)
      $('rank').querySelector('span').textContent = t('rank', { n: season.result().rank })
    }
    if (action === 'near') feedback(t('near'))
    if (action === 'candy' || action === 'coal') {
      effect.dataset.kind = action
      effect.querySelector('span').textContent = t(action)
      effect.hidden = false
    }
    if (action === 'collect') {
      const item = t(g.pickup === 'star' ? 'christmasStar' : g.pickup)
      feedback(flight.streak > 1 ? t('streak', { n: flight.streak }) : item)
    }
    if (action === 'pass' && g.near) feedback(t('closeCall', { n: points }))
    if (action === 'pass' || action === 'collect' || action === 'surge') updateScore()
  }
  function pause() {
    if (state.mode !== 'run') return
    mode('paused')
    const { progress, from, to } = world.journey
    navigation.overview(progress)
    label('departure', city(from))
    label('destination', city(to))
    $('atlas').setAttribute(
      'aria-label',
      t('route', { from: city(from) + ', ' + country(from), to: city(to) + ', ' + country(to) }),
    )
  }
  function submitFlight() {
    journal?.finish(flight)
    friends?.submit(flight.score)
    return season.submit(flight.score)
  }
  function resume() {
    mode('run')
    previous = performance.now()
    acc = 0
  }
  function populate() {
    if (state.mode === 'finale') {
      state.rows = season
        .board(true)
        .map((row) => (row.me && row.name === 'You' ? { ...row, name: t('you') } : row))
      const result = season.result(true)
      const award = {
        'North Star': 'star',
        'Sleigh Ace': 'ace',
        'Sky Captain': 'captain',
        'Star Chaser': 'chaser',
        'Snow Voyager': 'voyager',
      }
      state.result = {
        ...result,
        name: result.name === 'You' ? t('you') : result.name,
        title: t(award[result.title]),
        champions: t('champions'),
        subtitle: t('subtitle'),
        pole: t('pole'),
        holiday: t('holiday'),
        pts: t('pts'),
      }
      label(
        'personal',
        state.result.name + '  ·  #' + state.result.rank + '  ·  ' + state.result.score + ' ' + t('pts'),
      )
    }
    renderRows($('rows'), season.board(state.mode === 'finale'), t, true)
    $('name').value = season.name === 'You' ? '' : season.name
    $('name').placeholder = t('you')
    label('privacy', season.saved ? t('privacy') : t('storage'))
  }
  function dialog(page, local = false) {
    const titles = {
      board: 'leaders',
      helpPage: 'help',
      languagePage: 'language',
      passportPage: 'passport',
    }
    for (const id of Object.keys(titles)) show(id, id === page)
    modal.setAttribute('aria-label', t(titles[page]))
    if (page === 'board') {
      populate()
      friends?.open(local)
    }
    modal.showModal()
    modal.scrollTop = 0
    $('close').focus({ preventScroll: true })
  }
  function greeting() {
    $('greeting').querySelector('.eyebrow').textContent =
      t(preview ? 'finale' : 'christmas') + '  ·  ' + now.year
    $('greeting').querySelector('h2').textContent =
      state.stage === 'winners'
        ? t('merry')
        : state.giftAge < 0
          ? t('unwrap')
          : state.giftAge < 3.5
            ? t('magic')
            : state.result.title
  }
  function stage(name) {
    state.stage = name
    game.dataset.stage = name
    state.age = 0
    state.giftAge = -1
    dragPoint = null
    inertia = state.yaw = 0
    show('celebrate', name === 'winners')
    show('passport', name === 'winners' && !preview)
    show('giftAction', false)
    greeting()
    if (name === 'winners') {
      sound.play('finale')
      world.event('finale', flight)
    }
  }
  function finale(test) {
    if (modal.open) modal.close()
    preview = test
    mode('finale')
    populate()
    show('exitPreview', test)
    stage('winners')
  }
  function reveal() {
    if (state.stage !== 'gift' || state.giftAge >= 0) return
    state.giftAge = 0
    sound.play('gift')
    greeting()
  }
  function tickClock() {
    const current = calendar(new Date())
    const changed = current.year !== now.year
    if (current.finale && !now.finale && !changed && ['run', 'paused'].includes(state.mode))
      submitFlight()
    now = current
    if (changed) {
      season = createSeason(store, now)
      reset()
    }
    season.update(now)
    updateDigits()
    if (now.finale && (state.mode !== 'finale' || preview)) finale(false)
    if (state.mode === 'finale' && !preview && !now.finale) reset()
  }
  function advance(dt) {
    const previousAge = state.age
    state.age += dt
    if (state.mode === 'run') {
      acc += dt
      const surge = flight.surge > 0
      const modifier = flight.modifier
      const slowed = modifier?.kind === 'coal' && !modifier.recovery
      while (acc >= 1 / 120 && !flight.crashed) {
        flight.step(1 / 120, world.scale)
        journal?.step(flight)
        acc -= 1 / 120
      }
      if (surge && !flight.surge) updateScore()
      if (slowed && modifier === flight.modifier && modifier.recovery) sound.play('coalRecovery')
      if (flight.modifier) {
        effect.lastElementChild.style.transform = 'scaleX(' + flight.modifier.fraction + ')'
      } else if (!effect.hidden) effect.hidden = true
      if (flight.surge) $('surge').lastElementChild.style.transform = 'scaleX(' + flight.surge / 5 + ')'
    } else if (state.mode === 'crash' || state.mode === 'over') {
      const landAt = flight.impact?.landAt ?? 0
      if (landAt && state.age >= landAt && previousAge < landAt) sound.play('snow')
      if (state.mode === 'crash' && state.age >= 0.32) game.dataset.mode = state.mode = 'over'
      if (state.age >= landAt + 0.38 && game.hasAttribute('data-landing'))
        game.removeAttribute('data-landing')
    } else if (state.mode === 'finale' && state.giftAge >= 0) {
      state.giftAge += dt
      if (state.giftAge >= 3.5 && $('giftAction').hidden) {
        greeting()
        show('giftAction', true)
        world.event('reward', flight)
      }
      if (!dragPoint) {
        state.yaw += inertia * dt
        inertia *= Math.exp(-5.4 * dt)
      }
    }
  }
  function soundtrack() {
    const pace = (flight.speed - CONFIG.initialSpeed) / (CONFIG.maxSpeed - CONFIG.initialSpeed || 1)
    const mode = game.hasAttribute('data-landing') ? 'crash' : state.mode
    const turbo = flight.modifier?.kind === 'candy' ? flight.modifier.level : 0
    sound.update(mode, pace, flight.surge > 0, document.hidden, turbo)
  }
  function navigate({ progress, from, to, blend }) {
    const place = blend < 0.5 ? from : to
    journal?.visit(route.indexOf(place))
    if (locality !== place) {
      locality = place
      label('city', city(place))
      label('country', country(place))
      const current = flightNumber
      passport.visit(place).then((stamp) => {
        if (stamp && state.mode === 'run' && current === flightNumber && locality === place)
          award.show('stamp', route.indexOf(place), stamp.glyph, stamp.count)
      })
    }
    navigation.update(progress)
    $('passage').style.setProperty('--along', (progress % 1) * 100 + '%')
  }
  function frame(ms) {
    const elapsed = Math.max(0, (ms - previous) / 1000)
    const dt = Math.min(0.066, elapsed)
    previous = ms
    if (Math.floor(Date.now() / 1000) !== stamp) {
      stamp = Math.floor(Date.now() / 1000)
      tickClock()
    }
    if (!paused) {
      advance(dt)
      time += dt
      world.fit(elapsed, state.mode === 'run')
      world.render(time, dt, state)
      if (state.mode === 'run') {
        award.update(dt)
        navigate(world.journey)
        treasures?.update(world.journey)
      }
    }
    soundtrack()
    requestAnimationFrame(frame)
  }
  function tap(key = false) {
    if (state.mode === 'title' || ((key || game.hasAttribute('data-landing')) && state.mode === 'over'))
      fly()
    else if (state.mode === 'run') flight.flap()
    else if (key && state.mode === 'paused') resume()
    else if (state.mode === 'finale') {
      if (key && state.stage === 'winners') stage('gift')
      else reveal()
    }
  }
  function icon(id, target, title) {
    $(id)
      .querySelector('use')
      .setAttribute('href', '#' + target)
    $(id).setAttribute('aria-label', title)
    $(id).title = title
  }
  function syncSound() {
    icon('sound', sound.enabled ? 'speaker' : 'silent', sound.enabled ? t('mute') : t('unmute'))
  }
  async function exportCard(share) {
    try {
      const card = world.card(state.result)
      const blob = await new Promise((resolve) => card.toBlob(resolve, 'image/png'))
      if (!blob) throw Error()
      const file = new File([blob], 'Starlight-Sleigh-' + now.year + '.png', { type: 'image/png' })
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: 'Starlight Sleigh', files: [file] })
        return
      }
      if (share && navigator.clipboard?.write && window.ClipboardItem) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          notify(t('copied'))
          return
        } catch {}
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      if (share) notify(t('downloaded'))
    } catch (e) {
      if (e.name !== 'AbortError') notify(t('exportError'))
    }
  }
  function syncFullscreen() {
    const active = !!document.fullscreenElement
    icon('fullscreen', active ? 'shrink' : 'expand', t(active ? 'exitFull' : 'fullscreen'))
  }
  function bind() {
    const refreshLanguages = languagePicker(language, $, (value) => {
      const saved = language.select(value)
      modal.close()
      translatePage(language)
      label('notice', '')
      syncSound()
      syncFullscreen()
      updateDigits()
      locality = null
      world.setCityNames(city)
      if (state.mode === 'finale') {
        populate()
        greeting()
      }
      if (!saved) notify(t('languageSession'))
    })
    on('language', () => {
      refreshLanguages()
      dialog('languagePage')
    })
    syncFullscreen()
    sound.unlock()
    syncSound()
    on('sound', () => {
      sound.toggle()
      syncSound()
    })
    on('start', fly)
    on('again', fly)
    on('return', reset)
    on('pauseGame', pause)
    on('resume', resume)
    on('quit', () => flight.crash())
    on('instructions', () => dialog('helpPage'))
    on('leaders', () => dialog('board'))
    for (const id of ['rank', 'finalBoard']) on(id, () => dialog('board', true))
    for (const id of ['close', 'gotIt']) on(id, () => modal.close())
    on('preview', () => finale(true))
    on('exitPreview', reset)
    on('open', () => stage('gift'))
    on('replay', () => stage('winners'))
    on('save', () => exportCard(false))
    on('share', () => exportCard(true))
    $('profile').addEventListener('submit', (e) => {
      e.preventDefault()
      season.rename($('name').value)
      populate()
      label('privacy', season.saved ? t('nameSaved') : t('nameSession'))
    })
    modal.addEventListener('click', (e) => {
      if (e.target !== modal) return
      const r = modal.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        modal.close()
    })
    if (!document.fullscreenEnabled) show('fullscreen', false)
    on('fullscreen', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await game.requestFullscreen()
      } catch {
        notify(t('noFull'))
      }
    })
    document.addEventListener('fullscreenchange', syncFullscreen)
    function unlock(e) {
      if (!e.target.closest?.('#sound')) sound.unlock()
    }
    window.addEventListener('keydown', (e) => {
      unlock(e)
      if (modal.open || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (state.mode === 'paused') resume()
        else if (state.mode === 'run') pause()
        else if (state.mode === 'over' || preview) reset()
        return
      }
      if (e.code === 'Space' && !e.target.closest?.('button,input')) {
        e.preventDefault()
        if (!e.repeat) tap(true)
      }
      if (
        state.mode === 'finale' &&
        state.giftAge >= 3.5 &&
        ['ArrowLeft', 'ArrowRight'].includes(e.code)
      )
        state.yaw += e.code === 'ArrowRight' ? 0.2 : -0.2
    })
    document.addEventListener('pointerdown', unlock, { capture: true })
    document.addEventListener('touchend', unlock, { capture: true, passive: true })
    const canvas = $('world')
    canvas.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || modal.open) return
      if (state.mode === 'finale' && state.giftAge >= 3.5) {
        dragPoint = { x: e.clientX, time: e.timeStamp }
        canvas.setPointerCapture(e.pointerId)
        inertia = 0
      } else tap()
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!dragPoint || !e.isPrimary) return
      const delta = ((e.clientX - dragPoint.x) * 7) / Math.min(600, window.innerWidth)
      state.yaw += delta
      inertia = Math.max(-7, Math.min(7, (delta * 1000) / Math.max(8, e.timeStamp - dragPoint.time)))
      dragPoint = { x: e.clientX, time: e.timeStamp }
    })
    canvas.addEventListener('lostpointercapture', () => (dragPoint = null))
    window.addEventListener('blur', pause)
    window.addEventListener('resize', () => {
      if (paused) world.render(time, 0, state)
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause()
      else {
        tickClock()
        previous = performance.now()
      }
      soundtrack()
    })
    window.addEventListener('storage', (e) => {
      if (e.key === null || e.key.startsWith('sleigh.passport.v1.')) passport.refresh()
      if (e.key === 'sleigh.season.' + now.year) {
        season = createSeason(store, now)
        label('record', season.best)
        if (modal.open || state.mode === 'finale') populate()
        if (state.mode === 'finale') greeting()
      }
    })
  }
  async function boot() {
    await Promise.all(
      ['400 100px "Berkshire Swash"', '800 20px Nunito', '800 40px Cinzel'].map((font) =>
        document.fonts.load(font),
      ),
    )
    drawLogo($('logo'))
    const rendering = window.sleighRendering
    world = createWorld($('world'), $('effects'), rendering)
    world.setCityNames(city)
    navigation = createFlightMap($('globe'), $('atlas'))
    if (rendering) navigation.update(0)
    friends = friendsPanel({ $, show, label, on, store, notify, language })
    bind()
    reset()
    if (now.finale || CONFIG.previewFinale) finale(!now.finale)
    previous = performance.now()
    frame(previous)
    show('loading', false)
    if (friends) {
      const readInvite = () => {
        if (friends.acceptLink() && ['title', 'over', 'finale'].includes(state.mode)) dialog('board')
      }
      window.addEventListener('hashchange', readInvite)
      readInvite()
    }
    if (!season.saved) notify(t('storage'))
  }
  return boot().catch((error) => {
    console.error(error)
    label('loading', t('webgl'))
  })
}

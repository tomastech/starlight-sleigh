import { CONFIG, Flight } from '@sleigh/util'
import { calendar, createSeason } from '@sleigh/data-access'
import { createSound } from './sound.js'
import { drawLogo } from './logo.js'
import { friendsPanel, renderRows } from './friends.js'
import { createWorld } from '@sleigh/ui-kit-scene'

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
  const sound = createSound(store)
  let now = calendar(new Date())
  let season = createSeason(store, now)
  let preview = false,
    world,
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
  state.flight = flight
  function on(id, callback) {
    $(id).addEventListener('click', (e) => {
      e.preventDefault()
      e.currentTarget.blur()
      callback()
    })
  }
  function mode(name) {
    state.mode = name
    game.dataset.mode = name
    state.age = 0
    paused = name === 'paused'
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
      values.map((v, i) => v + [' days', ' hours', ' minutes', ' seconds'][i]).join(' ') +
        ' until Christmas',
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
    world.event('reset', flight)
    acc = 0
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
    sound.play(action)
    world.event(action, flight, g, points)
    if (action === 'crash') {
      mode('crash')
      const record = submitFlight()
      label('resultTag', record ? 'New personal best!' : 'Flight complete')
      label('runScore', flight.score)
      label('bestScore', season.best)
      $('rank').querySelector('span').textContent =
        'North Pole rank  #' + season.result().rank + ' of 10'
    }
    if (action === 'near') feedback('Near miss!')
    if (action === 'collect') {
      const item = g.ornament ? 'Red ornament' : 'Jingle bell'
      feedback(flight.streak > 1 ? flight.streak + ' in a row!' : item)
    }
    if (action === 'pass' && g.near) feedback('Close call  +' + points)
    if (action === 'pass' || action === 'collect' || action === 'surge') updateScore()
  }
  function pause() {
    if (state.mode === 'run') mode('paused')
  }
  function submitFlight() {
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
      state.rows = season.board(true)
      state.result = season.result(true)
      label(
        'personal',
        state.result.name + '  ·  #' + state.result.rank + '  ·  ' + state.result.score + ' pts',
      )
    }
    const rows = state.mode === 'finale' ? state.rows : season.board()
    renderRows($('rows'), rows)
    $('name').value = season.name
    label(
      'privacy',
      season.saved
        ? 'Saved on this browser. Your rivals are simulated.'
        : 'Storage unavailable. Scores only last this session.',
    )
  }
  function dialog(board, local = false) {
    show('board', board)
    show('helpPage', !board)
    if (board) {
      populate()
      friends?.open(local)
    }
    modal.showModal()
    $('close').focus({ preventScroll: true })
  }
  function stage(name) {
    state.stage = name
    game.dataset.stage = name
    state.age = 0
    state.giftAge = -1
    dragPoint = null
    inertia = state.yaw = 0
    show('celebrate', name === 'winners')
    show('giftAction', false)
    $('greeting').querySelector('.eyebrow').textContent =
      (preview ? 'Finale preview' : 'Christmas Day') + '  ·  ' + now.year
    $('greeting').querySelector('h2').textContent =
      name === 'winners' ? 'Merry Christmas!' : 'Tap your gift'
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
    $('greeting').querySelector('h2').textContent = 'A little magic…'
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
    state.age += dt
    if (state.mode === 'run') {
      acc += dt
      const surge = flight.surge > 0
      while (acc >= 1 / 120 && !flight.crashed) {
        flight.step(1 / 120, world.scale)
        acc -= 1 / 120
      }
      if (surge && !flight.surge) updateScore()
      if (flight.surge) $('surge').firstElementChild.style.transform = 'scaleX(' + flight.surge / 5 + ')'
    } else if (state.mode === 'crash' && state.age >= 0.32) {
      game.dataset.mode = state.mode = 'over'
    } else if (state.mode === 'finale' && state.giftAge >= 0) {
      state.giftAge += dt
      if (state.giftAge >= 3.5 && $('giftAction').hidden) {
        $('greeting').querySelector('h2').textContent = state.result.title
        show('giftAction', true)
        world.event('reward', flight)
      }
      if (!dragPoint) {
        state.yaw += inertia * dt
        inertia *= Math.exp(-5.4 * dt)
      }
    }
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
      if (state.mode !== 'crash' || state.age > 0.09) {
        time += dt
        world.render(time, dt, state)
        world.fit(elapsed)
      }
    }
    requestAnimationFrame(frame)
  }
  function tap(key = false) {
    if (state.mode === 'title' || (key && state.mode === 'over')) fly()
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
    icon('sound', sound.enabled ? 'speaker' : 'silent', sound.enabled ? 'Mute sound' : 'Enable sound')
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
          notify('Card copied. Paste it into a message to share.')
          return
        } catch {}
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      if (share) notify('Sharing is unavailable here. Attach the downloaded card instead.')
    } catch (e) {
      if (e.name !== 'AbortError') notify('Could not export the card. Try again.')
    }
  }
  function bind() {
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
    on('instructions', () => dialog(false))
    on('leaders', () => dialog(true))
    for (const id of ['rank', 'finalBoard']) on(id, () => dialog(true, true))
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
      label(
        'privacy',
        season.saved
          ? 'Name saved on this browser.'
          : 'Storage unavailable. Name updated for this session.',
      )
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
        notify('Fullscreen is unavailable in this browser.')
      }
    })
    document.addEventListener('fullscreenchange', () =>
      icon(
        'fullscreen',
        document.fullscreenElement ? 'shrink' : 'expand',
        document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
      ),
    )
    window.addEventListener('keydown', (e) => {
      if (modal.open || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (state.mode === 'paused') resume()
        else if (state.mode === 'run') pause()
        else if (state.mode === 'over' || preview) reset()
        return
      }
      if (e.code === 'Space' && !e.target.closest?.('button,input')) {
        e.preventDefault()
        sound.unlock()
        if (!e.repeat) tap(true)
      }
      if (
        state.mode === 'finale' &&
        state.giftAge >= 3.5 &&
        ['ArrowLeft', 'ArrowRight'].includes(e.code)
      )
        state.yaw += e.code === 'ArrowRight' ? 0.2 : -0.2
    })
    document.addEventListener('pointerdown', () => sound.unlock(), { capture: true })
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
    })
    window.addEventListener('storage', (e) => {
      if (e.key === 'sleigh.season.' + now.year) {
        season = createSeason(store, now)
        label('record', season.best)
        if (modal.open || state.mode === 'finale') populate()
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
    world = createWorld($('world'), $('effects'))
    friends = friendsPanel({ $, show, label, on, store, notify })
    bind()
    reset()
    if (now.finale || CONFIG.previewFinale) finale(!now.finale)
    previous = performance.now()
    frame(previous)
    show('loading', false)
    if (friends) {
      const readInvite = () => {
        if (friends.acceptLink() && ['title', 'over', 'finale'].includes(state.mode)) dialog(true)
      }
      window.addEventListener('hashchange', readInvite)
      readInvite()
    }
    if (!season.saved) notify('Storage unavailable. Scores only last this session.')
  }
  return boot().catch((error) => {
    console.error(error)
    label(
      'loading',
      'The sleigh needs WebGL 2. Open the game in a browser with hardware acceleration enabled.',
    )
  })
}

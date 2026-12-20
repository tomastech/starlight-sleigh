import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import { chromium, webkit } from 'playwright'
import { tapes } from './tapes.js'

const adapter = readFileSync(new URL('../src/native.js', import.meta.url), 'utf8')
const game = pathToFileURL(resolve('Starlight Sleigh.html')).href

async function openFlight(t, viewport, options = {}) {
  const browser = await webkit.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({
    offline: true,
    isMobile: true,
    hasTouch: true,
    viewport,
    deviceScaleFactor: 3,
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && /webgl|shader/i.test(message.text())) errors.push(message.text())
  })
  await page.clock.setFixedTime(new Date(2026, 11, 14, 12))
  await page.addInitScript({
    content: adapter + '\ninstallSleigh({...(' + fixture + ')(), ...' + JSON.stringify(options) + '})',
  })
  await page.addInitScript(() => {
    let ms = 0
    let queue = []
    let seed = 42
    const random = Math.random
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    window.seedFlight = (value) => {
      seed = value
      Math.random = random
    }
    Object.defineProperty(performance, 'now', { value: () => ms })
    window.requestAnimationFrame = (fn) => queue.push(fn)
    window.stepFlight = (delta) => {
      ms += delta
      const callbacks = queue
      queue = []
      for (const fn of callbacks) fn(ms)
    }
    const gl = WebGL2RenderingContext.prototype
    const viewport = gl.viewport
    window.viewports = []
    gl.viewport = function (x, y, width, height) {
      if (width !== height && width !== window.viewports.at(-1)?.[0]) {
        window.viewports.push([width, height])
        if (window.viewports.length > 4) window.viewports.shift()
      }
      return viewport.call(this, x, y, width, height)
    }
    const create = gl.createProgram
    window.programs = 0
    gl.createProgram = function () {
      window.programs++
      return create.call(this)
    }
  })
  await page.goto(game)
  await page.waitForFunction(() => document.querySelector('#loading').hidden, null, { polling: 50 })
  return { page, errors }
}

test(
  'iPhone prepares the first flight at display resolution and only scales the scenery under load',
  { timeout: 45000 },
  async (t) => {
    const { page, errors } = await openFlight(t, { width: 390, height: 844 })
    const result = await page.evaluate(() => {
      const world = document.getElementById('world')
      const gl = world.getContext('webgl2')
      const count = window.programs
      const read = () => ({
        screen: [world.width, world.height],
        smoothed: gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'imageMap') !== null,
        overlay: document.getElementById('effects').width,
        passes: window.viewports.slice(),
      })
      const initial = read()
      const frame = window.stepFlight
      document.getElementById('start').click()
      frame(85)
      for (let i = 1; i < 24; i++) frame(1000 / 60)
      const transient = read()
      for (let i = 0; i < 24; i++) {
        if (i === 2 || i === 20) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
        frame(1000 / 30)
      }
      const flight = {
        initial,
        transient,
        after: read(),
        count,
        created: window.programs - count,
        mode: document.getElementById('game').dataset.mode,
      }
      for (let i = 0; i < 24; i++) frame(135)
      const stalled = read()
      for (let i = 0; i < 300; i++) frame(1000 / 60)
      return { ...flight, stalled, recovered: read() }
    })
    assert.deepEqual(errors, [])
    assert.ok(result.count > 0)
    const full = [1170, 2532]
    for (const phase of ['initial', 'transient', 'after', 'stalled', 'recovered']) {
      assert.deepEqual(result[phase].screen, full, phase)
      assert.equal(result[phase].smoothed, true, phase)
      assert.equal(result[phase].overlay, 780, phase)
      assert.deepEqual(result[phase].passes.slice(1), [full, [293, 633], full], phase)
    }
    assert.deepEqual(result.initial.passes[0], [780, 1688])
    assert.deepEqual(result.transient, result.initial)
    assert.deepEqual(result.after.passes[0], [585, 1266])
    assert.deepEqual(result.stalled.passes[0], [390, 844])
    assert.deepEqual(result.recovered, result.initial)
    assert.equal(result.mode, 'run')
    assert.equal(result.created, 0)
  },
)

test(
  'the first coal hit and recovery reuse the prepared WebGL programs',
  { timeout: 45000 },
  async (t) => {
    const { page, errors } = await openFlight(t, { width: 402, height: 874 })
    const tape = tapes[0]
    const [hit, , , score] = tape.events.find((event) => event[2] === 'coal')
    const [clear, , , recovered] = tape.events.filter(
      ([tick, , action]) => tick > hit && action === 'pass',
    )[1]
    const result = await page.evaluate(
      ({ seed, taps, hit, clear }) => {
        const element = (id) => document.getElementById(id)
        const gl = element('world').getContext('webgl2')
        const effect = element('visitorEffect')
        const prepared = window.programs
        window.seedFlight(seed)
        element('start').click()
        let tick = 0
        function advance(end) {
          while (tick < end) {
            if (tick && taps.includes(tick))
              window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
            const next = Math.min(end, tick + 7, taps.find((tap) => tap > tick) ?? end)
            window.stepFlight(((next - tick + (tick ? 0 : 0.125)) * 1000) / 120)
            tick = next
          }
        }
        advance(hit - 1)
        const before = effect.hidden
        const draw = gl.drawElementsInstanced
        let puffs = 0
        gl.drawElementsInstanced = function (...args) {
          const program = gl.getParameter(gl.CURRENT_PROGRAM)
          if (gl.getAttribLocation(program, 'drift') !== -1) puffs += args[4]
          return draw.apply(this, args)
        }
        advance(hit)
        gl.drawElementsInstanced = draw
        const contact = [!effect.hidden && effect.dataset.kind, Number(element('score').textContent)]
        advance(clear)
        return {
          prepared,
          created: window.programs - prepared,
          before,
          contact,
          puffs,
          after: [effect.hidden, element('game').dataset.mode, Number(element('score').textContent)],
        }
      },
      { seed: tape.seed, taps: tape.taps, hit, clear },
    )
    assert.deepEqual(errors, [])
    assert.ok(result.prepared > 0 && result.puffs > 0)
    assert.equal(result.before, true)
    assert.deepEqual(result.contact, ['coal', score])
    assert.deepEqual(result.after, [true, 'run', recovered])
    assert.equal(result.created, 0)
  },
)

test('a late takeoff cannot erase fresh catches or carry guest treasures into shared flights', async () => {
  const pending = []
  const postMessage = () => new Promise((resolve) => pending.push(resolve))
  const window = { webkit: { messageHandlers: { sleigh: { postMessage } } } }
  runInNewContext(adapter, { window, navigator: {}, document: { addEventListener() {} } })
  const pilot = { attempts: 10, treasures: Array.from({ length: 19 }, (_, i) => i) }
  for (const options of [{}, { gameCenter: true, practice: true }]) {
    window.installSleigh({ pilot, ...options })
    const collected = new Set(pilot.treasures)
    const start = window.sleighPilot.begin(collected)
    collected.add(19)
    pending.shift()([])
    await start
    assert.equal(collected.size, 20)
  }
  window.installSleigh({ pilot, gameCenter: true })
  const collected = new Set(pilot.treasures)
  const start = window.sleighPilot.begin(collected)
  collected.add(19)
  pending.shift()([2])
  await start
  assert.deepEqual(collected, new Set([2, 19]))
  const stale = window.sleighPilot.begin(collected)
  const current = window.sleighPilot.begin(collected)
  pending.pop()([])
  await current
  pending.pop()([2, 19])
  await stale
  assert.equal(collected.size, 0)
})

test(
  'the eleventh flight celebrates a reachable treasure without granting a score bonus',
  { timeout: 45000 },
  async (t) => {
    const { page, errors } = await openFlight(
      t,
      { width: 390, height: 844 },
      {
        pilot: { attempts: 9, treasures: [] },
        haptics: true,
        lowPower: true,
      },
    )
    const result = await page.evaluate(async () => {
      const element = (id) => document.getElementById(id)
      const frame = window.stepFlight
      for (let i = 0; i < 250; i++) frame(1000 / 60)
      const width = element('world').width
      element('start').click()
      for (let i = 0; i < 70; i++) frame(50)
      const hidden = !element('treasure')
      element('again').click()
      await Promise.resolve()
      const prepared = window.programs
      for (let i = 0; i < 289; i++) {
        if ([61, 172, 226].includes(i))
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
        frame(((i ? 1 : 1.125) * 1000) / 120)
      }
      const visible = (el) =>
        !!el?.getClientRects().length && !el.hidden && getComputedStyle(el).visibility === 'visible'
      const award = element('destinationAward')
      const capture = {
        visible: visible(award),
        kind: award.dataset.kind,
        index: award.dataset.index,
        receipt: award.textContent,
        pointerEvents: getComputedStyle(award).pointerEvents,
        animated: award.getAnimations({ subtree: true }).some((a) => a.playState === 'running'),
        markerHidden: element('treasure').hidden,
        created: window.programs - prepared,
      }
      await Promise.resolve()
      element('pauseGame').click()
      const paused = visible(element('destinationAward'))
      element('quit').click()
      const quit = visible(element('destinationAward'))
      for (let i = 0; i < 10; i++) frame(50)
      element('again').click()
      await Promise.resolve()
      await Promise.resolve()
      frame(50)
      return {
        hidden,
        width,
        capture,
        paused,
        quit,
        retry: [element('game').dataset.mode, element('treasure').hidden],
        cues: window.posts.filter((p) => p.kind === 'cue' && p.value === 'treasure').length,
        reports: window.posts.filter((p) => p.kind === 'landing'),
      }
    })
    assert.deepEqual(errors, [])
    assert.equal(result.width, 780)
    assert.equal(result.hidden, true)
    assert.equal(result.capture.visible, true)
    assert.equal(result.capture.kind, 'treasure')
    assert.equal(result.capture.index, '0')
    assert.match(result.capture.receipt, /Cagnes-sur-Mer/)
    assert.equal(result.capture.pointerEvents, 'none')
    assert.equal(result.capture.animated, true)
    assert.equal(result.capture.markerHidden, true)
    assert.equal(result.capture.created, 0)
    assert.equal(result.paused, false)
    assert.equal(result.quit, false)
    assert.deepEqual(result.retry, ['run', true])
    assert.equal(result.cues, 1)
    assert.equal(result.reports.length, 2)
    assert.deepEqual(result.reports[0].result.finds, [])
    assert.deepEqual(result.reports[1].result.finds, [0])
    assert.equal(result.reports[1].result.gates, 1)
    assert.ok(result.reports[1].result.score <= 7)
  },
)

function fixture() {
  const season = (best) => JSON.stringify({ name: 'Snow Pilot', best, rivals: Array(9).fill(240) })
  localStorage.setItem('sleigh.mute', '0')
  localStorage.setItem('sleigh.language', 'de')
  localStorage.setItem('sleigh.season.2024', '{')
  localStorage.setItem('sleigh.season.2025', season(81))
  localStorage.setItem(
    'sleigh.season.2026',
    JSON.stringify({
      name: 'Old Pilot',
      best: 412,
      rivals: [301, -1, 299.5, '345', 100000000],
    }),
  )
  window.posts = []
  const postMessage = async (message) => {
    window.posts.push(message)
    if (message.kind === 'takeoff') return []
    if (message.kind === 'landing') return { xp: 5, badges: 0 }
    return message.kind === 'haptics' ? message.enabled : true
  }
  window.webkit = { messageHandlers: { sleigh: { postMessage } } }
  return {
    haptics: false,
    progress: {
      'sleigh.language': 'auto',
      'sleigh.mute': '1',
      'sleigh.season.2024': season(92),
      'sleigh.season.2025': season(305),
      'sleigh.season.2026': season(350),
    },
  }
}

async function progress(page) {
  const state = await page.evaluate(() => {
    sessionStorage.setItem('sleigh.mute', '0')
    localStorage.setItem('sleigh.friends', 'fixture')
    return {
      language: localStorage.getItem('sleigh.language'),
      mute: localStorage.getItem('sleigh.mute'),
      seasons: [2024, 2025, 2026].map((year) =>
        JSON.parse(localStorage.getItem('sleigh.season.' + year)),
      ),
      saves: window.posts.filter((message) => message.kind === 'save'),
    }
  })
  assert.equal(state.language, null)
  assert.equal(state.mute, '1')
  assert.deepEqual(
    state.seasons.map((season) => season.best),
    [92, 305, 412],
  )
  const current = state.seasons[2]
  assert.equal(current.name, 'Snow Pilot')
  assert.deepEqual(current.rivals, [301, 240, 240, 240, 240, 240, 240, 240, 240])
  assert.equal(await page.textContent('#record'), '412')
  assert.deepEqual(
    state.saves.map((save) => save.key),
    ['sleigh.season.2026'],
  )
  assert.deepEqual(JSON.parse(state.saves[0].value), current)
  await page.tap('#sound')
  await page.tap('#sound')
  await page.tap('#language')
  await page.tap('#languageList [lang="fr"]')
  assert.equal(await page.getAttribute('html', 'lang'), 'fr')
  assert.equal(await page.getAttribute('[role="switch"]', 'aria-label'), 'Retour haptique')
  await page.tap('#language')
  await page.tap('#automatic')
  assert.equal(await page.getAttribute('html', 'lang'), 'en')
  assert.equal(await page.evaluate(() => localStorage.getItem('sleigh.language')), null)
  assert.deepEqual(
    await page.evaluate(() =>
      window.posts
        .filter((message) => message.kind === 'save')
        .slice(1)
        .map(({ key, value }) => [key, value]),
    ),
    [
      ['sleigh.mute', '0'],
      ['sleigh.mute', '1'],
      ['sleigh.language', 'fr'],
      ['sleigh.language', 'auto'],
    ],
  )
}

async function feedback(page) {
  const toggle = page.getByRole('switch', { name: 'Haptic feedback' })
  for (const enabled of [true, false]) {
    await page.tap('#instructions')
    assert.equal(await toggle.isChecked(), !enabled)
    await toggle.tap()
    assert.equal(await toggle.isChecked(), enabled)
    await page.tap('#gotIt')
    if (enabled) {
      await page.tap('#start')
      await page.tap('#pauseGame')
      await page.tap('#quit')
      await page.waitForSelector('#game[data-mode="over"]')
      await page.tap('#return')
    }
    await page.tap('#start')
    await page.touchscreen.tap(72, 340)
    await page.waitForSelector('#game[data-mode="over"]')
    await page.tap('#return')
    const messages = await page.evaluate(() =>
      window.posts.splice(0).filter((message) => message.kind !== 'save'),
    )
    assert.deepEqual(messages, [
      { kind: 'haptics', enabled },
      ...(enabled
        ? [
            { kind: 'cue', value: 'flap' },
            { kind: 'cue', value: 'crash' },
          ]
        : []),
    ])
  }
}

async function cards(page) {
  await page.tap('#preview')
  await page.tap('#open')
  await page.touchscreen.tap(72, 340)
  await page.waitForSelector('#save')
  const untrusted = await page.evaluate(() => {
    const clicks = []
    for (const id of ['save', 'share']) {
      const button = document.getElementById(id)
      button.addEventListener('click', () => clicks.push(id), { once: true })
      button.click()
    }
    return clicks
  })
  assert.deepEqual(untrusted, [])
  const shared = await page.evaluate(async () => {
    const file = new File(['fixture'], 'card.png', { type: 'image/png' })
    return navigator.share({ files: [file] }).then(
      () => true,
      () => false,
    )
  })
  assert.equal(shared, false)
  assert.equal(await page.evaluate(() => window.posts.some((message) => message.kind === 'card')), false)
  for (const [id, language, summary] of [
    ['save', 'en', 'Finale preview, 2026, Snow Pilot, #1, 412 pts, North Star'],
    ['share', 'ar', 'معاينة النهائي, 2026, Snow Pilot, #1, 412 نقطة, نجم الشمال'],
  ]) {
    if (language === 'ar') {
      await page.tap('#language')
      await page.tap('#languageList [lang="ar"]')
    }
    await page.tap('#' + id)
    await page.waitForFunction(() => window.posts.some((message) => message.kind === 'card'))
    const cards = await page.evaluate(() =>
      window.posts.splice(0).filter((message) => message.kind === 'card'),
    )
    assert.equal(cards.length, 1)
    assert.equal(cards[0].language, language)
    assert.equal(cards[0].summary, summary)
    const bytes = Buffer.from(cards[0].image, 'base64')
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(bytes.readUInt32BE(16), 1200)
    assert.equal(bytes.readUInt32BE(20), 1500)
  }
}

test(
  'offline iOS bridge merges progress, respects haptic consent and requires a tap to export',
  { timeout: 55000 },
  async (t) => {
    const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
    t.after(() => browser.close())
    const page = await browser.newPage({
      offline: true,
      locale: 'en-US',
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
      viewport: { width: 402, height: 874 },
      deviceScaleFactor: 0.5,
    })
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('download', () => errors.push('Unexpected download'))
    await page.route(/^https?:/, (route) => {
      errors.push('Unexpected network request')
      return route.abort()
    })
    await page.clock.setFixedTime(new Date(2026, 11, 14, 12))
    await page.addInitScript({ content: adapter + '\ninstallSleigh((' + fixture + ')())' })
    await page.goto(game)
    await page.waitForSelector('#loading', { state: 'hidden' })
    await progress(page)
    await feedback(page)
    await cards(page)
    assert.deepEqual(errors, [])
  },
)

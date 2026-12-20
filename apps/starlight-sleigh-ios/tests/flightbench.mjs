import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { devices, webkit } from 'playwright'
import { tapes } from './tapes.js'

const { values } = parseArgs({ options: { json: { type: 'boolean' } } })
const game = resolve('Starlight Sleigh.html')
const adapters = ['native.js', 'tour.js'].map((name) =>
  readFileSync(new URL('../src/' + name, import.meta.url), 'utf8'),
)
const { seed, taps } = tapes[0]
const flaps = taps.slice(1, 5)

function monitor({ seed, flaps }) {
  const postMessage = async ({ kind }) => {
    if (kind === 'takeoff') return []
    if (kind === 'landing') return { xp: 5 }
    return true
  }
  window.webkit = { messageHandlers: { sleigh: { postMessage } } }
  const guest = {
    progress: {},
    practice: false,
    stamps: [],
    haptics: false,
    pilot: { attempts: 0, treasures: [] },
  }
  window.installSleigh(guest)
  window.installTour(guest)
  const random = Math.random
  let state = 42
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296

  const counts = { createProgram: 0, compileShader: 0 }
  const proto = WebGL2RenderingContext.prototype
  for (const key of Object.keys(counts)) {
    const original = proto[key]
    proto[key] = function (...args) {
      if (this.canvas.id === 'world') counts[key]++
      return original.apply(this, args)
    }
  }
  const report = { flights: [] }
  window.flightBench = report
  document.addEventListener('DOMContentLoaded', () => {
    const byId = (id) => document.getElementById(id)
    const world = byId('world')
    const game = byId('game')
    let active, gl, previous
    const ready = () => {
      if (!byId('loading').hidden || gl) return
      report.readyMs = performance.now()
      report.prepared = { ...counts }
      Math.random = random
      gl = world.getContext('webgl2')
    }
    new MutationObserver(ready).observe(byId('loading'), {
      attributes: true,
      attributeFilter: ['hidden'],
    })
    ready()
    window.addEventListener(
      'pointerdown',
      (event) => {
        const control = event.target.closest('#start,#again')
        if (!control || !event.isTrusted || event.pointerType !== 'touch') return
        state = seed
        active = {
          control: control.id,
          input: performance.now(),
          before: { ...counts },
          frames: [],
          buffers: [],
          ticks: 0,
          flaps: 0,
        }
        report.flights.push(active)
      },
      true,
    )
    new MutationObserver(() => {
      if (!active) return
      if (game.dataset.mode === 'run') active.start = performance.now()
      else if (active.start) {
        active.mode = game.dataset.mode
        active.score = Number(byId('score').textContent)
        active.end = performance.now()
        active.after = { ...counts }
        active = null
      }
    }).observe(game, { attributes: true, attributeFilter: ['data-mode'] })
    new MutationObserver(() => {
      if (active?.start) active.firstUpdate ??= performance.now()
    }).observe(byId('passage'), { attributes: true, attributeFilter: ['style'] })
    function frame(stamp) {
      if (active?.start) {
        active.frames.push(stamp)
        const last = active.buffers.at(-1)
        const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
        if (!last || last[0] !== width || last[1] !== height) active.buffers.push([width, height])
        if (active.flaps < flaps.length && active.ticks >= flaps[active.flaps]) {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
          active.flaps++
        }
        active.ticks += (Math.min(66, stamp - (previous ?? stamp)) * 120) / 1000
      }
      previous = stamp
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
}

const round = (ms) => Math.round(ms * 10) / 10
function summarize(flight, index) {
  const { control, input, start, end, firstUpdate, frames, before, after, buffers, score } = flight
  assert.equal(control, index ? 'again' : 'start')
  assert.equal(flight.mode, 'crash')
  assert.ok(input <= start && start <= firstUpdate && firstUpdate <= end)
  assert.ok(frames.length > 1 && buffers.length && buffers.every(([w, h]) => w > 0 && h > 0))
  assert.ok(Number.isInteger(score) && score >= 0)
  assert.equal(flight.flaps, flaps.length, 'Flight ended before all scripted flaps')
  const gaps = frames.slice(1).map((stamp, i) => stamp - frames[i])
  const first = gaps.filter((_, i) => frames[i] - frames[0] < 1000)
  gaps.sort((a, b) => a - b)
  return {
    control,
    score,
    buffers,
    touchToFirstUpdateMs: round(firstUpdate - input),
    firstSecondMaxMs: round(Math.max(...first)),
    intervals: gaps.length,
    p95Ms: round(gaps[Math.ceil(gaps.length * 0.95) - 1]),
    maxMs: round(gaps.at(-1)),
    over33Ms: gaps.filter((ms) => ms > 33.4).length,
    programs: after.createProgram - before.createProgram,
    shaderCompiles: after.compileShader - before.compileShader,
  }
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const gameSha256 = hash(readFileSync(game))
const browser = await webkit.launch()
try {
  const page = await browser.newPage({
    ...devices['iPhone 14'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    offline: true,
    locale: 'en-US',
    reducedMotion: 'no-preference',
    serviceWorkers: 'block',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.route(/^https?:/, (route) => {
    errors.push('Unexpected network request')
    return route.abort()
  })
  await page.clock.setFixedTime(new Date(2026, 11, 14, 12))
  await page.addInitScript({
    content: [...adapters, '(' + monitor + ')(' + JSON.stringify({ seed, flaps }) + ')'].join(';\n'),
  })
  await page.goto(pathToFileURL(game).href)
  await page.waitForSelector('#loading', { state: 'hidden' })
  for (const id of ['start', 'again']) {
    await page.tap('#' + id)
    await page.waitForSelector('#game[data-mode="run"]')
    await page.waitForSelector('#game[data-mode="over"]:not([data-landing]) #again')
  }
  assert.deepEqual(errors, [])
  const { readyMs, prepared, flights } = await page.evaluate(() => window.flightBench)
  assert.ok(readyMs > 0 && prepared.createProgram > 0 && prepared.compileShader > 0)
  assert.equal(flights.length, 2)
  const report = {
    webkit: browser.version(),
    gameSha256,
    adaptersSha256: hash(adapters.join(';\n')),
    seed,
    flapTicks: flaps,
    readyMs: round(readyMs),
    prepared,
    flights: flights.map(summarize),
  }
  if (values.json) console.log(JSON.stringify(report))
  else {
    console.log(
      'Offline desktop WebKit',
      report.webkit,
      '· animation callbacks in ms · iPhone 14 viewport',
    )
    console.log('Game', gameSha256.slice(0, 12), '· adapters', report.adaptersSha256.slice(0, 12))
    console.log('Title ready in', report.readyMs, 'ms · prepared', prepared)
    console.table(
      report.flights.map((flight) => ({
        run: flight.control,
        score: flight.score,
        'tap to map': flight.touchToFirstUpdateMs,
        'first 1s max': flight.firstSecondMaxMs,
        p95: flight.p95Ms,
        max: flight.maxMs,
        '>33.4ms': flight.over33Ms,
        programs: flight.programs,
        compiles: flight.shaderCompiles,
        buffer: flight.buffers.map((size) => size.join('×')).join(' → '),
      })),
    )
  }
} finally {
  await browser.close()
}

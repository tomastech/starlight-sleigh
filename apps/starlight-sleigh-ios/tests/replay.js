import { tapes } from './tapes.js'
import { scenes } from './scenes.js'

const Clock = Date
let now = new Clock(2026, 11, 24, 23, 59, 55).getTime()
window.Date = class extends Clock {
  constructor(...args) {
    super(...(args.length ? args : [now]))
  }
  static now() {
    return now
  }
}
Object.defineProperty(navigator, 'languages', { configurable: true, value: ['fr-CA', 'en-US'] })
const media = window.matchMedia.bind(window)
window.matchMedia = (query) => {
  const match = media(query)
  if (query === '(prefers-reduced-motion: reduce)') {
    Object.defineProperty(match, 'matches', { value: window.reduceFixture })
  }
  return match
}
function checkMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  if (media(query).matches !== window.reduceFixture) {
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (rule.media?.mediaText === query) {
          rule.media.mediaText = window.reduceFixture ? 'all' : 'not all'
        }
      }
    }
  }
  const durations = getComputedStyle(el('start')).transitionDuration.split(',')
  expect(
    durations.every((value) => parseFloat(value) === 0) === window.reduceFixture,
    'Unexpected CSS motion',
  )
}

const paint = window.requestAnimationFrame.bind(window)
const painted = () => new Promise((resolve) => paint(resolve))
let ms = 0
let firstStep = true
let pending = []
Object.defineProperty(performance, 'now', { value: () => ms })
window.requestAnimationFrame = (callback) => pending.push(callback)
function frame(ticks = 1) {
  while (ticks > 0) {
    const steps = Math.min(ticks, 7)
    ms += ((steps + (firstStep ? 0.125 : 0)) * 1000) / 120
    firstStep = false
    const callbacks = pending
    pending = []
    for (const callback of callbacks) callback(ms)
    ticks -= steps
  }
}

function date(year, month, day, ...time) {
  now = new Clock(year, month - 1, day, ...time).getTime()
  frame()
}

function next(seed) {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0
}
let flightSeed = 42
Math.random = () => (flightSeed = next(flightSeed)) / 4294967296

const el = (id) => document.getElementById(id)
const text = (id) => el(id).textContent
const click = (id) => {
  if (['start', 'again', 'resume'].includes(id)) firstStep = true
  el(id).click()
}
let input = 0
async function touch(target) {
  const control = el(target)
  if (target !== 'world') firstStep = true
  if (target === 'again') await settlePanel('finish')
  const received = new Promise((resolve) => {
    control.addEventListener(target === 'world' ? 'pointerdown' : 'click', resolve, { once: true })
  })
  const signal = document.createElement('button')
  signal.textContent = 'Input ' + ++input
  signal.style.cssText = 'position:fixed;top:20%;right:0;z-index:9999;pointer-events:none'
  document.body.append(signal)
  if (window.touchWeb) await window.touchWeb(target)
  let timer
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('Missed input ' + input + ' on ' + target)), 12000)
  })
  const event = await Promise.race([received, expired]).finally(() => clearTimeout(timer))
  signal.remove()
  expect(
    event.isTrusted && (target !== 'world' || event.pointerType === 'touch'),
    'Expected a real touch',
  )
}
async function settlePanel(id) {
  await painted()
  await Promise.all(
    el(id)
      .getAnimations()
      .map((animation) => animation.finished),
  )
}
function expect(condition, message) {
  if (!condition) throw Error(message)
}
async function capture(name) {
  await painted()
  await painted()
  if (window.captureWeb) await window.captureWeb(name)
  else await window.webkit.messageHandlers.snapshot.postMessage(name)
}

async function fly(tape, retry, landscape) {
  flightSeed = tape.seed
  await touch(retry ? 'again' : 'start')
  const events = new Map()
  for (const [portraitTick, landscapeTick, action, score] of tape.events) {
    const tick = landscape ? landscapeTick : portraitTick
    if (!events.has(tick)) events.set(tick, { score, actions: [] })
    events.get(tick).actions.push(action)
  }
  const stops = new Set(tape.taps)
  for (const tick of events.keys()) {
    stops.add(tick - 1)
    stops.add(tick)
  }
  const trace = []
  const route = []
  let points = 0
  let previous = 0
  let feedback = ''
  let map
  const effect = el('visitorEffect')
  const game = el('game')
  for (const tick of [...stops].sort((a, b) => a - b)) {
    frame(tick - previous)
    previous = tick
    const event = events.get(tick)
    const actions = event?.actions ?? []
    const score = Number(text('score'))
    const check = (condition, message) =>
      expect(condition, tape.name + ' at tick ' + tick + ' ' + message)
    points = event?.score ?? points
    check(score === points, 'expected ' + points + ' points, got ' + score)
    check(
      game.dataset.mode === (actions.includes('crash') ? 'crash' : 'run'),
      'mode ' + game.dataset.mode,
    )
    const surge = !el('surge').hidden
    const visitor = effect.hidden ? null : effect.dataset.kind
    if (actions.includes('surge')) check(surge, 'missing Surge')
    for (const kind of ['candy', 'coal']) {
      if (actions.includes(kind)) check(visitor === kind, 'missing ' + kind)
    }
    if (actions.includes('near')) check(text('message') !== feedback, 'missing near miss')
    feedback = text('message')
    if (tick === 216) {
      const animated = el('score').getAnimations().length > 0
      check(animated !== window.reduceFixture, 'unexpected score animation')
    }
    if (route.at(-1)?.[1] !== text('city')) route.push([tick, text('city'), text('country')])
    trace.push([
      tick,
      score,
      game.dataset.mode,
      document.querySelectorAll('#combo .lit').length,
      feedback,
      surge,
      visitor,
      Math.round(parseFloat(el('passage').style.getPropertyValue('--along')) * 100),
    ])
    if (!retry && actions.includes('coal')) {
      await capture('flight')
      click('pauseGame')
      map = [text('departure'), text('destination'), el('atlas').getAttribute('aria-label')]
      check(map.every(Boolean) && game.dataset.mode === 'paused', 'missing map')
      await settlePanel('pauseMenu')
      await capture('map')
      click('resume')
    }
    if (tick && tape.taps.includes(tick)) await touch('world')
    if (trace.length % 10 === 0) await painted()
  }
  expect(game.hasAttribute('data-landing'), 'Missing collision')
  if (!retry) await capture('impact')
  frame(60)
  expect(game.hasAttribute('data-landing') !== retry, 'Unexpected landing duration')
  frame(180)
  expect(game.dataset.mode === 'over' && !game.hasAttribute('data-landing'), 'Landing did not finish')
  expect(Number(text('runScore')) === points, 'Incorrect score on landing')
  if (!retry) expect(route.length > 1, 'Route did not advance')
  return { trace, route, map, best: Number(text('bestScore')), score: points }
}

window.runParity = async (stage) => {
  for (let count = 0; !el('loading').hidden; count++) {
    expect(count < 600, 'Game did not boot')
    await painted()
  }
  let sceneSeed = 43
  Math.random = () => (sceneSeed = next(sceneSeed)) / 4294967296
  checkMotion()
  const viewport = [el('world').clientWidth, el('world').clientHeight]
  const landscape = viewport[0] > viewport[1]
  expect(
    viewport.join('x') === (window.reduceFixture ? '874x402' : '402x874'),
    'Unexpected viewport ' + viewport,
  )
  const flights = []
  if (stage === 'before') {
    expect(text('record') === '0', 'Expected a fresh profile')
    click('language')
    document.querySelector('#languageList [lang="en"]').click()
    frame(12)
    await capture('title')
    for (const tape of tapes) flights.push(await fly(tape, flights.length > 0, landscape))
    expect(
      flights[0].best === flights[0].score && flights[1].best === flights[0].score,
      'Retry changed record',
    )
    click('return')
  }
  const result = await scenes(stage, {
    click,
    text,
    frame,
    date,
    expect,
    capture,
    tap: () => touch('world'),
  })
  return { runId: window.parityId, viewport, flights, ...result }
}

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { tapes } from './tapes.js'

const game = pathToFileURL(resolve('Starlight Sleigh.html')).href
const cities = [
  'Cagnes-sur-Mer',
  'Zermatt',
  'Zurich',
  'Obeliai',
  'Bergen',
  'Edinburgh',
  'Québec',
  'New York',
  'Mexico City',
  'Oaxaca',
  'Cusco',
  'Valparaíso',
  'McMurdo',
  'Wellington',
  'Melbourne',
  'Kyoto',
  'Shanghai',
  'Jaipur',
  'Nairobi',
  'Marrakech',
]

function fixture() {
  let seed = 42
  const random = Math.random
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let ms = 0
  let pending = []
  let first = true
  Object.defineProperty(performance, 'now', { value: () => ms })
  window.requestAnimationFrame = (callback) => pending.push(callback)
  window.resetFlight = (value) => {
    Math.random = random
    seed = value
    first = true
  }
  window.advance = (ticks) => {
    while (ticks > 0) {
      const step = Math.min(ticks, 7)
      ms += ((step + (first ? 0.125 : 0)) * 1000) / 120
      first = false
      const callbacks = pending
      pending = []
      for (const callback of callbacks) callback(ms)
      ticks -= step
    }
    return document.getElementById('game').dataset.mode
  }
}

function bridge() {
  window.visits = []
  window.posts = []
  const postMessage = async (message) => {
    if (message.kind === 'visit') {
      window.visits.push([message.index, document.getElementById('city').textContent])
    }
    window.posts.push(message)
    return true
  }
  window.webkit = { messageHandlers: { sleigh: { postMessage } } }
}

async function openGame(browser, errors, native) {
  const page = await browser.newPage({
    offline: true,
    locale: 'en-US',
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    viewport: { width: 874, height: 402 },
    deviceScaleFactor: 0.25,
  })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(/^https?:/, (route) => {
    errors.push('Unexpected network request')
    return route.abort()
  })
  const practice = native?.practice ?? false
  await page.clock.setFixedTime(new Date(2026, 11, practice ? 31 : 14, 12))
  await page.addInitScript(fixture)
  if (native) {
    const scripts = ['native.js', 'tour.js'].map((name) =>
      readFileSync(new URL('../src/' + name, import.meta.url), 'utf8'),
    )
    await page.addInitScript({
      content: [
        ...scripts,
        '(' + bridge + ')()',
        'installSleigh(' + JSON.stringify({ haptics: false, practice, progress: {} }) + ')',
        'installTour(' + JSON.stringify({ stamps: native.stamps, practice }) + ')',
      ].join(';\n'),
    })
  }
  await page.goto(game)
  await page.waitForSelector('#loading', { state: 'hidden' })
  return page
}

async function fly(page, retry, tape = tapes[0]) {
  const { seed, taps, events } = tape
  const [, crash, , score] = events.at(-1)
  const advance = (n) => page.evaluate((ticks) => window.advance(ticks), n)
  await page.evaluate((value) => window.resetFlight(value), seed)
  await page.tap(retry ? '#again' : '#start')
  for (let i = 1; i < taps.length; i++) {
    assert.equal(await advance(taps[i] - taps[i - 1]), 'run', 'Flight at tick ' + taps[i])
    await page.touchscreen.tap(157, 161)
  }
  assert.equal(await advance(crash - taps.at(-1) - 1), 'run')
  assert.equal(await advance(1), 'crash')
  assert.equal(await advance(240), 'over')
  assert.equal(Number(await page.textContent('#runScore')), score)
}

test(
  'only a confirmed stamp celebrates, and reduced motion keeps the final seal still',
  { timeout: 45000 },
  async (t) => {
    const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
    t.after(() => browser.close())
    const errors = []
    const stamps = cities.slice(1).map((_, i) => i + 1)
    const page = await openGame(browser, errors, { stamps })
    const award = page.locator('#destinationAward')
    await page.evaluate(() => {
      window.sleighPassport.visit = async () => false
    })
    await page.tap('#start')
    await page.evaluate(() => window.advance(10))
    assert.ok(await award.isHidden())
    assert.equal(await page.evaluate(() => window.advance(480)), 'over')
    await page.evaluate(() => {
      window.sleighPassport.visit = () => new Promise((resolve) => (window.confirmStamp = resolve))
    })
    await page.tap('#again')
    await page.evaluate(() => window.advance(10))
    assert.ok(await award.isHidden())
    await page.evaluate(() => window.confirmStamp(true))
    assert.ok(await award.isVisible())
    assert.equal(await page.textContent('#awardCity'), cities[0])
    assert.equal(await page.textContent('#awardLabel'), 'World tour')
    assert.equal(await page.textContent('#awardCount'), '20 / 20')
    assert.equal(await award.evaluate((el) => el.getAnimations({ subtree: true }).length), 0)
    await page.tap('#pauseGame')
    assert.ok(await award.isHidden())
    assert.deepEqual(errors, [])
  },
)

test(
  'a scored practice flight earns stamps without reporting a best or a rank',
  { timeout: 60000 },
  async (t) => {
    const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
    t.after(() => browser.close())
    const errors = []
    const page = await openGame(browser, errors, { stamps: [0], practice: true })
    for (const id of ['clock', 'preview', 'bestLabel', 'leaders'])
      assert.equal(await page.isVisible('#' + id), false)
    await fly(page, false)
    assert.equal(await page.textContent('#resultTag'), 'Unranked flight')
    assert.equal(await page.isVisible('#bestScore'), false)
    assert.equal(await page.isVisible('#rank'), false)
    assert.deepEqual(await page.evaluate(() => window.visits.map(([i]) => i)), [1, 2, 3])
    assert.equal(
      await page.evaluate(() =>
        window.posts.some((p) => p.kind === 'save' && p.key.startsWith('sleigh.season.')),
      ),
      false,
    )
    await page.tap('#return')
    await page.tap('#backToFinale')
    assert.equal(await page.evaluate(() => window.posts.at(-1).kind), 'return')
    assert.deepEqual(errors, [])
  },
)

test(
  'a full offline tour stamps each stop once across retries and relaunch',
  { timeout: 120000 },
  async (t) => {
    const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
    t.after(() => browser.close())
    const errors = []
    const first = await openGame(browser, errors, { stamps: [] })
    assert.deepEqual(await first.evaluate(() => window.visits), [])
    assert.equal(await first.getAttribute('#passport', 'aria-description'), '0 / 20')
    await first.evaluate(() => document.getElementById('passport').click())
    assert.equal(
      await first.evaluate(() => window.posts.some((post) => post.kind === 'passport')),
      false,
    )
    await first.tap('#passport')
    assert.equal(await first.isVisible('#modal #passportPage'), false)
    const passports = await first.evaluate(() => window.posts.filter((post) => post.kind === 'passport'))
    assert.equal(passports.length, 1)
    assert.deepEqual(passports[0].cities, cities)
    await fly(first, false)
    const visits = await first.evaluate(() => window.visits)
    const route = cities.map((city, index) => [index, city])
    assert.deepEqual(visits, route.slice(0, 4))
    await first.close()
    const page = await openGame(browser, errors, { stamps: visits.map(([index]) => index) })
    assert.equal(await page.getAttribute('#passport', 'aria-description'), '4 / 20')
    for (let flight = 0; flight < 7; flight++) {
      await fly(page, flight > 0)
      const earned = await page.evaluate(() => window.visits)
      assert.deepEqual([...visits, ...earned], route.slice(0, 4 + flight * 3))
    }
    assert.equal(await page.textContent('#city'), 'Zermatt')
    await page.tap('#return')
    assert.equal(await page.getAttribute('#passport', 'aria-description'), '20 / 20')
    assert.equal(await page.textContent('#passport span'), '20')
    assert.deepEqual(errors, [])
  },
)

async function checkPassport(page, count) {
  if (count) assert.equal(await page.textContent('#passport span'), String(count))
  await page.tap('#passport')
  await page.waitForSelector('#modal #passportPage')
  assert.equal(await page.textContent('#passportProgress'), count + ' / ' + cities.length)
  const earned = (id) => page.locator(id).evaluate((element) => element.classList.contains('earned'))
  assert.equal(await earned('#firstStamp'), count > 0)
  assert.equal(await earned('#worldTour'), count === cities.length)
  assert.equal(await page.locator('#stamps li').count(), cities.length)
  assert.deepEqual(
    await page.locator('#stamps li.earned span').allTextContents(),
    cities.slice(0, count),
  )
  await page.tap('#close')
}

test(
  'the offline web passport keeps the first stamp and full tour achievements across reloads',
  { timeout: 120000 },
  async (t) => {
    const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
    t.after(() => browser.close())
    const errors = []
    const page = await openGame(browser, errors)
    await checkPassport(page, 0)
    await fly(page, false, tapes[1])
    await page.tap('#return')
    await checkPassport(page, 1)
    await page.reload()
    await page.waitForSelector('#loading', { state: 'hidden' })
    await checkPassport(page, 1)
    for (let flight = 0; flight < 7; flight++) await fly(page, flight > 0)
    assert.equal(await page.textContent('#city'), 'Zermatt')
    await page.tap('#return')
    await checkPassport(page, cities.length)
    await page.reload()
    await page.waitForSelector('#loading', { state: 'hidden' })
    await checkPassport(page, cities.length)
    assert.deepEqual(errors, [])
  },
)

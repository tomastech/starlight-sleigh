import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const game = pathToFileURL(resolve('Starlight Sleigh.html')).href
const scripts = ['native.js', 'tour.js'].map((name) =>
  readFileSync(new URL('../src/' + name, import.meta.url), 'utf8'),
)

function fixture(practice) {
  const local = Date
  let date = practice ? [2026, 11, 31, 12] : [2026, 11, 24, 23, 59, 59]
  window.setDay = (value) => {
    date = value
  }
  window.Date = class extends local {
    constructor(...args) {
      super(...(args.length ? args : date))
    }
    static now() {
      return new local(...date).getTime()
    }
  }
  window.posts = []
  const postMessage = async (message) => {
    window.posts.push(message)
    return true
  }
  window.webkit = { messageHandlers: { sleigh: { postMessage } } }
  if (!practice)
    localStorage.setItem('sleigh.season.2026', JSON.stringify({ name: 'Comet', best: 246, rivals: [] }))
}

async function launch(browser, errors, mode) {
  const page = await browser.newPage({
    offline: true,
    locale: 'en-US',
    hasTouch: true,
    isMobile: true,
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 0.5,
  })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  const practice = mode === 'practice'
  const setup = ['(' + fixture + ')(' + practice + ')']
  if (mode !== 'web') {
    const options = JSON.stringify({ practice, progress: {}, stamps: [], haptics: false })
    setup.push(...scripts, 'installSleigh(' + options + ')', 'installTour(' + options + ')')
  }
  await page.addInitScript({ content: setup.join(';\n') })
  await page.goto(game)
  await page.waitForSelector('#loading', { state: 'hidden' })
  return page
}

async function cutover(page, ios) {
  await page.tap('#preview')
  assert.equal(await page.isVisible('#practice'), false)
  await page.tap('#exitPreview')
  await page.tap('#start')
  if (ios) {
    const flight = page.getByRole('button', { name: 'Tap to Fly', exact: true })
    assert.equal(await flight.getAttribute('id'), 'world')
    await flight.press('Enter')
  }
  await page.tap('#pauseGame')
  await page.waitForSelector('#resume')
  await page.evaluate(() => window.setDay([2026, 11, 25]))
  await page.waitForSelector('#personal')
  assert.equal(await page.isVisible('#practice'), ios)
  const frozen = () =>
    page.evaluate(() => ({
      result: document.getElementById('personal').textContent,
      rows: document.getElementById('rows').textContent,
      season: JSON.parse(localStorage.getItem('sleigh.season.2026')),
    }))
  const christmas = await frozen()
  assert.match(christmas.result, /Comet.*#1.*246/)
  await page.tap('#open')
  if (ios) {
    assert.equal(await page.isVisible('#practice'), false)
    const gift = page.getByRole('button', { name: 'Tap your gift', exact: true })
    await gift.press('Enter')
    assert.equal(await gift.count(), 0)
  } else await page.keyboard.press('Space')
  await page.waitForSelector('#save')
  const award = await page.textContent('#greeting h2')
  await page.tap('#replay')
  await page.evaluate(() => window.setDay([2026, 11, 31, 23, 59, 59]))
  if (ios) {
    await page.evaluate(() => document.getElementById('practice').click())
    assert.equal(await page.evaluate(() => window.posts.some((p) => p.kind === 'practice')), false)
    await page.tap('#practice')
    assert.equal(await page.evaluate(() => window.posts.filter((p) => p.kind === 'practice').length), 1)
  }
  assert.deepEqual(await frozen(), christmas)
  await page.evaluate(() => window.setDay([2027, 0, 1]))
  await page.waitForSelector('#start')
  assert.equal(await page.isVisible('#practice'), false)
  assert.equal(await page.textContent('#record'), '0')
  const next = await page.evaluate(() => JSON.parse(localStorage.getItem('sleigh.season.2027')))
  assert.equal(next.best, 0)
  assert.deepEqual((await frozen()).season, christmas.season)
  await page.close()
  return { christmas, award, next }
}

test(
  'the iOS Christmas cutoff, awards, December 31 standings and January reset match the standalone game',
  { timeout: 90000 },
  async (t) => {
    const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
    t.after(() => browser.close())
    const errors = []
    const web = await cutover(await launch(browser, errors, 'web'), false)
    const ios = await cutover(await launch(browser, errors, 'ios'), true)
    assert.deepEqual(ios, web)
    const practice = await launch(browser, errors, 'practice')
    await practice.waitForSelector('#start')
    assert.equal(await practice.isVisible('#practice'), false)
    const session = await practice.context().newCDPSession(practice)
    await session.send('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Kiritimati' })
    await practice.evaluate(() => window.setDay([2026, 11, 31, 23, 59, 59]))
    await practice.tap('#start')
    await practice.tap('#pauseGame')
    await practice.waitForSelector('#resume')
    await practice.evaluate(() => {
      window.setDay([2027, 0, 1])
      document.dispatchEvent(new Event('visibilitychange'))
      document.dispatchEvent(new Event('visibilitychange'))
    })
    assert.equal(
      await practice.evaluate(() => window.posts.filter((p) => p.kind === 'return').length),
      1,
    )
    assert.equal(
      await practice.evaluate(() =>
        window.posts.some((p) => p.kind === 'save' && p.key.startsWith('sleigh.season.')),
      ),
      false,
    )
    assert.deepEqual(errors, [])
  },
)

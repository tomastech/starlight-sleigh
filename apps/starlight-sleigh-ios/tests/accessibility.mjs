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

function fixture() {
  window.passports = []
  window.information = []
  const postMessage = async (message) => {
    if (message.kind === 'passport') window.passports.push(message)
    if (message.kind === 'information') window.information.push(message)
    return true
  }
  window.webkit = { messageHandlers: { sleigh: { postMessage } } }
}

function targets(buttons, title) {
  const controls = title ? [...buttons, document.getElementById('clock')] : []
  return buttons.flatMap((button) => {
    const { x, y, width, height, right, bottom } = button.getBoundingClientRect()
    const center = document.elementFromPoint(x + width / 2, y + height / 2)
    const clipped = x < 0 || y < 0 || right > innerWidth || bottom > innerHeight
    const overlap = controls.find((other) => {
      const box = other.getBoundingClientRect()
      return other !== button && x < box.right && right > box.left && y < box.bottom && bottom > box.top
    })
    if (width < 44 || height < 44 || (title && (clipped || overlap || !button.contains(center))))
      return [{ id: button.id || button.lang, x, y, width, height, overlap: overlap?.id }]
    return []
  })
}

async function checkLanguages(page) {
  const passport = page.getByRole('button').and(page.locator('#passport'))
  await passport.evaluate((button) => button.click())
  assert.deepEqual(await page.evaluate(() => window.passports), [])
  await page.tap('#language')
  const choices = page.locator('#languageList button')
  const languages = await choices.evaluateAll((buttons) => buttons.map((b) => b.lang))
  assert.equal(new Set(languages).size, 15)
  const translations = new Set()
  const support = new Set()
  for (const language of languages) {
    assert.deepEqual(await page.locator('#modal button:visible').evaluateAll(targets, false), [])
    await page.tap('#languageList [lang="' + language + '"]')
    await page.waitForSelector('#language:focus')
    assert.equal(await page.getAttribute('html', 'lang'), language)
    support.add(await page.textContent('#helpPage .flightInfo'))
    assert.equal(
      await page.textContent('#helpPage .flightInfo'),
      await page.textContent('#localBoard .flightInfo'),
    )
    assert.ok(await page.textContent('#automatic [data-text="auto"]'))
    const buttons = page.locator('.round:visible, #start, #leaders, #preview, #passport')
    assert.deepEqual(await buttons.evaluateAll(targets, true), [], language)
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
    await passport.tap()
    const messages = await page.evaluate(() => window.passports.splice(0))
    assert.equal(messages.length, 1)
    const { kind, cities, title, hint, collected, missing, close } = messages[0]
    assert.equal(kind, 'passport')
    assert.equal(messages[0].language, language)
    assert.equal(cities.length, 20)
    assert.equal(new Set(cities).size, 20)
    assert.ok(
      [...cities, title, hint, collected, missing, close].every(
        (s) => typeof s === 'string' && s.trim(),
      ),
    )
    assert.equal(close, await page.getAttribute('#close', 'aria-label'))
    assert.equal(await passport.and(page.getByRole('button', { name: title, exact: true })).count(), 1)
    translations.add([title, hint, collected, missing].join('|'))
    await page.tap('#language')
  }
  assert.equal(translations.size, 15)
  assert.equal(support.size, 15)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#language:focus')
  await page.tap('#instructions')
  await page.waitForSelector('#close:focus')
  const info = page.locator('#helpPage .flightInfo')
  await info.evaluate((button) => button.click())
  assert.deepEqual(await page.evaluate(() => window.information), [])
  await info.tap()
  const messages = await page.evaluate(() => window.information)
  assert.equal(messages.length, 1)
  assert.match(messages[0].licenses, /Three\.js/)
  assert.match(messages[0].licenses, /SIL OPEN FONT LICENSE/i)
  assert.equal(messages[0].close, await page.getAttribute('#close', 'aria-label'))
  await page.locator('#modal').evaluate((modal) => {
    modal.scrollTop = 0
  })
  await page.tap('#close')
  await page.waitForSelector('#instructions:focus')
  await page.tap('#preview')
  await page.waitForSelector('#exitPreview')
  assert.equal(await passport.count(), 0)
  assert.equal(await page.isVisible('#passport'), false)
  await page.tap('#exitPreview')
  await passport.waitFor()
}

async function checkFlightLabels(page) {
  for (const width of [320, 375, 402, 440, 555]) {
    await page.setViewportSize({ width, height: Math.round(width * 2.17) })
    const gap = await page.evaluate(() => {
      document.getElementById('game').dataset.mode = 'run'
      document.getElementById('city').textContent = 'Cagnes-sur-Mer'
      document.getElementById('country').textContent = 'France'
      const feedback = document.getElementById('message')
      feedback.textContent = '+10'
      const surge = document.getElementById('surge')
      surge.hidden = false
      return (
        Math.min(feedback.getBoundingClientRect().top, surge.getBoundingClientRect().top) -
        document.getElementById('flightMap').getBoundingClientRect().bottom
      )
    })
    assert.ok(gap >= 2, 'Leave space for feedback below the city at ' + width + ' pt, gap ' + gap)
  }
}

test(
  'iOS title controls, focus and passport labels in all languages under reduced motion',
  { timeout: 90000 },
  async (t) => {
    const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
    t.after(() => browser.close())
    for (const viewport of [
      { width: 375, height: 667 },
      { width: 812, height: 375 },
    ]) {
      const page = await browser.newPage({
        viewport,
        offline: true,
        isMobile: true,
        hasTouch: true,
        locale: 'en-US',
        reducedMotion: 'reduce',
        deviceScaleFactor: 0.5,
      })
      page.setDefaultTimeout(10000)
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.clock.setFixedTime(new Date(2026, 11, 14, 12))
      await page.addInitScript({
        content: [
          ...scripts,
          '(' + fixture + ')()',
          'installSleigh({progress:{},haptics:false})',
          'installTour({stamps:[],practice:false})',
        ].join(';\n'),
      })
      await page.goto(game)
      await page.waitForSelector('#loading', { state: 'hidden' })
      await checkLanguages(page)
      if (viewport.width < viewport.height) await checkFlightLabels(page)
      assert.deepEqual(errors, [])
      await page.close()
    }
  },
)

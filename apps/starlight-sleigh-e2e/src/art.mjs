import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

await mkdir('test-results', { recursive: true })
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  await page.clock.setFixedTime(new Date(2026, 11, 13, 16, 5, 45))
  await page.goto(pathToFileURL(resolve('Starlight Sleigh.html')).href)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 6000 })
  const snap = async (name) => page.screenshot({ path: 'test-results/' + name + '.png' })
  await page.waitForTimeout(540)
  await snap('title')
  assert.deepEqual(errors, [])
  const fps = await page.evaluate(async () => {
    const times = []
    for (let i = 0; i < 100; i++) times.push(await new Promise((res) => requestAnimationFrame(res)))
    return Math.round(90000 / (times[99] - times[9]))
  })
  console.log('Title FPS', fps)
  await snap('title-mid')
  await page.setViewportSize({ width: 430, height: 932 })
  await page.waitForTimeout(420)
  await snap('title-mobile')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(340)
  await page.keyboard.press('Space')
  await page.waitForTimeout(590)
  await page.keyboard.press('Space')
  await page.waitForTimeout(320)
  await snap('art-play')
  assert.deepEqual(errors, [])
  await page.close()
  await checkStarlight('renew')
  await checkStarlight('expire')
  await checkStarlight('crash')
  await checkScenery()
} finally {
  await browser.close()
}

async function checkStarlight(scenario) {
  const reduced = scenario === 'expire'
  const page = await browser.newPage({
    viewport: { width: 1080, height: 608 },
    offline: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.install({ time: new Date(2026, 11, 13, 16, 5, 44) })
  await page.clock.pauseAt(new Date(2026, 11, 13, 16, 5, 45))
  await page.addInitScript(() => {
    Math.random = () => 0.501
  })
  await page.goto(pathToFileURL(resolve('Starlight Sleigh.html')).href)
  await page.waitForSelector('#loading', { state: 'hidden' })
  const boosts = Array.from({ length: 17 }, (_, i) => i * 19)
  if (scenario === 'expire') boosts[14] += 7
  if (scenario === 'crash') boosts.splice(6, 11, 99, 119, 139, 149)
  let frame = 0
  const sample = async (target, name, mode = 'run') => {
    while (frame < target) {
      if (boosts.includes(frame)) await page.keyboard.press('Space')
      frame++
      await page.clock.fastForward(frame % 3 === 0 ? 34 : 33)
    }
    assert.equal(await page.locator('#game').getAttribute('data-mode'), mode)
    await page.screenshot({ path: 'test-results/' + (reduced ? 'reduced-' : '') + name + '.png' })
    return page.locator('#effects').evaluate((canvas) => {
      const { width, height } = canvas
      const data = canvas.getContext('2d').getImageData(0, 0, width, height).data
      let pink = 0,
        gold = 0,
        ruby = 0,
        center = 0
      for (let y = Math.floor(height * 0.2); y < height * 0.7; y++) {
        for (let x = 0; x < width * 0.5; x++) {
          const i = (y * width + x) * 4
          if (data[i + 3] < 120 || data[i] < 195) continue
          if (x < width * 0.25) {
            if (data[i + 1] < 155 && data[i + 2] > 145) {
              pink++
              center += y / height
            }
          } else if (data[i + 1] < 120 && data[i + 2] > 48) ruby++
          else if (data[i + 1] < 210 && data[i + 2] < 80) gold++
        }
      }
      return { pink, gold, ruby, center: pink ? center / pink : 0 }
    })
  }
  if (scenario === 'crash') {
    const last = await sample(161, 'last-ornament', 'crash')
    assert.ok(last.ruby > 100)
    const landed = await sample(167, 'landed', 'over')
    assert.equal(landed.ruby, 0)
    assert.deepEqual(errors, [])
    await page.close()
    return
  }
  const surge = page.locator('#surge')
  const bell = await sample(58, 'bell')
  assert.ok(bell.gold > 300 && bell.pink === 0)
  assert.equal(await page.locator('#score').textContent(), '3')
  const ornament = await sample(163, 'ornament')
  assert.ok(ornament.ruby > 100 && ornament.pink > 150)
  assert.equal(await page.locator('#score').textContent(), '13')
  assert.ok(await surge.isVisible())
  if (reduced) {
    const expired = await sample(310, 'expired')
    assert.ok(await surge.isHidden())
    assert.equal(expired.pink, 0)
  } else {
    const climb = await sample(185, 'surge')
    const turn = await sample(193, 'surge-turn')
    assert.ok(climb.pink > 150 && turn.pink > 150)
    assert.ok(Math.abs(climb.center - turn.center) > 0.002)
    const renewed = await sample(299, 'surge-renewed')
    assert.ok(renewed.ruby > 100 && renewed.pink > 150)
    assert.equal(await page.locator('#message').textContent(), '6 in a row!')
    assert.ok(
      await surge
        .locator('div')
        .evaluate((bar) => bar.getBoundingClientRect().width > bar.offsetWidth * 0.9),
    )
  }
  assert.deepEqual(errors, [])
  await page.close()
}

async function checkScenery() {
  const page = await browser.newPage({
    viewport: { width: 960, height: 540 },
    offline: true,
    reducedMotion: 'reduce',
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.clock.install({ time: new Date(2026, 11, 13, 16, 5, 44) })
  await page.clock.pauseAt(new Date(2026, 11, 13, 16, 5, 45))
  await page.addInitScript(() => {
    Math.random = () => 0.5
    let settings
    Object.defineProperty(globalThis, 'STARLIGHT_CONFIG', {
      get: () => settings,
      set: (config) => {
        settings = { ...config, gravity: 0, flapForce: 0, initialSpeed: 120, maxSpeed: 120 }
      },
    })
  })
  await page.goto(pathToFileURL(resolve('Starlight Sleigh.html')).href)
  await page.waitForSelector('#loading', { state: 'hidden' })
  await page.keyboard.press('Space')
  const sky = async (name) => {
    await page.screenshot({ path: 'test-results/' + name + '.png' })
    const pixels = await page.screenshot({ clip: { x: 0, y: 190, width: 960, height: 25 } })
    return page.evaluate(async (png) => {
      const strip = await createImageBitmap(
        new Blob([Uint8Array.fromBase64(png)], { type: 'image/png' }),
      )
      const { width, height } = strip
      const context = new OffscreenCanvas(width, height).getContext('2d')
      context.drawImage(strip, 0, 0)
      const { data } = context.getImageData(0, 0, width, height)
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += data[i + 1] - data[i]
      return sum / (width * height)
    }, pixels.toString('base64'))
  }
  const advance = async (frames) => {
    for (let i = 0; i < frames; i++) await page.clock.fastForward(50)
    assert.equal(await page.locator('#game').getAttribute('data-mode'), 'run')
  }
  await advance(2)
  assert.ok((await sky('zermatt')) > 15)
  await advance(10)
  assert.ok((await sky('marrakech')) < -15)
  await advance(30)
  await sky('kyoto')
  await page.keyboard.press('p')
  const village = () => page.screenshot({ clip: { x: 0, y: 390, width: 960, height: 150 } })
  const paused = await village()
  await page.clock.fastForward(2000)
  assert.ok(paused.equals(await village()))
  await page.keyboard.press('p')
  await advance(80)
  assert.ok((await sky('alps-return')) > 15)
  assert.deepEqual(errors, [])
  await page.close()
}

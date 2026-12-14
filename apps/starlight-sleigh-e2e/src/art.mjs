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
    locale: 'en-US',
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
  if (scenario !== 'crash') {
    const poses = new Map([
      [81, 'wink'],
      [143, 'float'],
      [156, 'catch'],
    ])
    for (let frame = 1; frame <= 156; frame++) {
      await page.clock.fastForward(frame % 3 === 0 ? 34 : 33)
      if (!poses.has(frame)) continue
      assert.equal(await page.locator('#game').getAttribute('data-mode'), 'title')
      const name = (reduced ? 'reduced-' : '') + 'team-' + poses.get(frame)
      await page.screenshot({ path: 'test-results/' + name + '.png' })
    }
  }
  const boosts = Array.from({ length: scenario === 'renew' ? 32 : 17 }, (_, i) => i * 19)
  if (scenario === 'expire') boosts[11] += 11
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
      let rose = 0,
        gold = 0,
        ruby = 0,
        center = 0
      for (let y = Math.floor(height * 0.2); y < height * 0.7; y++) {
        for (let x = 0; x < width * 0.5; x++) {
          const i = (y * width + x) * 4
          if (data[i + 3] < 120 || data[i] < 195) continue
          if (x < width * 0.25) {
            if (data[i + 1] < 168 && data[i + 2] > 90 && Math.abs(data[i + 1] - data[i + 2]) < 39) {
              rose++
              center += y / height
            }
          } else if (data[i + 1] < 148 && data[i + 2] > 44 && data[i + 1] - data[i + 2] < 40) ruby++
          else if (data[i + 1] < 221 && data[i + 2] < 130 && data[i + 1] - data[i + 2] > 67) gold++
        }
      }
      return { rose, gold, ruby, center: rose ? center / rose : 0 }
    })
  }
  if (scenario === 'crash') {
    const last = await sample(161, 'last-ornament', 'crash')
    assert.ok(last.ruby > 100)
    const fall = await sample(167, 'fall', 'over')
    assert.equal(fall.ruby, 0)
    const finish = page.locator('#finish')
    assert.ok(await finish.isHidden())
    await sample(179, 'landing', 'over')
    assert.ok(await finish.isHidden())
    await sample(195, 'landed', 'over')
    assert.ok(await finish.isVisible())
    await page.keyboard.press('Space')
    await sample(231, 'low-approach')
    await sample(236, 'snow-impact', 'crash')
    await sample(247, 'snow-stop', 'over')
    assert.ok(await finish.isVisible())
    assert.deepEqual(errors, [])
    await page.close()
    return
  }
  const surge = page.locator('#surge')
  const effect = page.locator('#visitorEffect')
  await sample(43, 'robot-gift')
  const bell = await sample(58, 'bell')
  assert.ok(bell.gold > 300 && bell.rose === 0)
  assert.equal(await page.locator('#score').textContent(), '3')
  await sample(134, 'robot-repair')
  const ornament = await sample(163, 'ornament')
  assert.ok(ornament.ruby > 100 && ornament.rose > 150)
  assert.equal(await page.locator('#score').textContent(), '13')
  assert.ok(await surge.isVisible())
  assert.ok(await effect.isHidden())
  const climb = await sample(185, 'surge')
  assert.equal(await effect.innerText(), 'Candy boost')
  assert.ok(await effect.isVisible())
  if (reduced) {
    const expired = await sample(310, 'expired')
    assert.ok(await surge.isHidden())
    assert.equal(expired.rose, 0)
    await sample(358, 'settled', 'over')
    assert.ok(await page.locator('#finish').isVisible())
    assert.ok(await effect.isHidden())
  } else {
    const turn = await sample(193, 'surge-turn')
    assert.ok(climb.rose > 150 && turn.rose > 150)
    assert.ok(Math.abs(climb.center - turn.center) > 0.002)
    await sample(201, 'snowflake')
    assert.equal(await page.locator('#score').textContent(), '22')
    await sample(239, 'gingerbread')
    assert.equal(await page.locator('#score').textContent(), '34')
    const renewed = await sample(276, 'surge-renewed')
    assert.ok(renewed.ruby > 100 && renewed.rose > 150)
    assert.equal(await page.locator('#message').textContent(), '6 in a row!')
    assert.ok(
      await surge
        .locator('div')
        .evaluate((bar) => bar.getBoundingClientRect().width > bar.offsetWidth * 0.9),
    )
    await sample(320, 'robot-ice')
    await sample(340, 'after-candy')
    assert.ok(await effect.isHidden())
    await sample(455, 'coal-throw')
    assert.equal(await page.locator('#score').textContent(), '79')
    assert.ok(await effect.isHidden())
    await sample(482, 'coal')
    assert.equal(await effect.innerText(), 'Coal slowdown')
    assert.ok(await effect.isVisible())
    assert.ok(await surge.isVisible())
    const meter = () => effect.locator('i').evaluate((bar) => bar.style.transform)
    const remaining = await meter()
    await page.keyboard.press('p')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.clock.fastForward(250)
    await page.setViewportSize({ width: 1080, height: 608 })
    await page.clock.fastForward(4000)
    assert.ok(await effect.isHidden())
    await page.keyboard.press('p')
    assert.equal(await meter(), remaining)
    await sample(520, 'coal-passage')
    assert.notEqual(await meter(), remaining)
    await sample(556, 'coal-shake')
    assert.ok(await effect.isVisible())
    await sample(564, 'coal-recovery')
    assert.ok(await effect.isVisible())
    await sample(588, 'after-coal')
    assert.ok(await effect.isHidden())
  }
  assert.deepEqual(errors, [])
  await page.close()
}

async function checkScenery() {
  const page = await browser.newPage({
    locale: 'en-US',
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
    Math.random = () => 0.62
    let settings
    Object.defineProperty(globalThis, 'STARLIGHT_CONFIG', {
      get: () => settings,
      set: (config) => {
        settings = { ...config, gravity: 0, flapForce: 0, initialSpeed: 120, maxSpeed: 120, gapWidth: 9 }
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
  const place = async (city, country) => {
    assert.equal(await page.locator('#city').textContent(), city)
    assert.equal(await page.locator('#country').textContent(), country)
  }
  const globe = () => page.locator('#globe').evaluate((canvas) => canvas.toDataURL())
  await place('Cagnes-sur-Mer', 'France')
  assert.ok((await sky('cagnes')) > 15)
  const first = await globe()
  await advance(10)
  assert.ok((await sky('zermatt')) > 15)
  await advance(40)
  await place('Edinburgh', 'Scotland')
  assert.notEqual(await globe(), first)
  await page.keyboard.press('p')
  assert.ok(await page.locator('#atlas').isVisible())
  assert.equal(await page.locator('#departure').textContent(), 'Edinburgh')
  assert.equal(await page.locator('#destination').textContent(), 'Québec')
  const route = () => page.locator('#atlas').evaluate((canvas) => canvas.toDataURL())
  const village = () => page.screenshot({ clip: { x: 0, y: 390, width: 960, height: 150 } })
  const paused = await village()
  const stops = await route()
  await page.clock.fastForward(2000)
  assert.ok(paused.equals(await village()))
  assert.equal(await route(), stops)
  await page.keyboard.press('p')
  await advance(70)
  await place('McMurdo', 'Antarctica')
  await advance(30)
  await sky('kyoto')
  await advance(40)
  assert.ok((await sky('marrakech')) < -15)
  await advance(10)
  await place('Cagnes-sur-Mer', 'France')
  assert.ok((await sky('riviera-return')) > 15)
  assert.equal(await globe(), first)
  assert.deepEqual(errors, [])
  await page.close()
}

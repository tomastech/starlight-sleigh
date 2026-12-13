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
} finally {
  await browser.close()
}

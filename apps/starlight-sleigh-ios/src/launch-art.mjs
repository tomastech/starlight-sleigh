import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const destination = process.argv[2]
if (!destination) throw Error('Provide a review directory for the launch artwork.')
await mkdir(destination, { recursive: true })
const game = pathToFileURL(resolve('Starlight Sleigh.html')).href
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })

try {
  for (const [name, width, height, deviceScaleFactor] of [
    ['Phone', 402, 874, 3],
    ['Wide', 874, 402, 3],
    ['Tablet', 1024, 1024, 2],
  ]) {
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height },
      deviceScaleFactor,
      locale: 'en-US',
      hasTouch: true,
    })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.clock.setFixedTime(new Date(2026, 11, 14, 12))
    await page.addInitScript(() => {
      let seed = 42
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      window.requestAnimationFrame = () => 0
    })
    if (name === 'Tablet')
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          const style = document.createElement('style')
          style.textContent = `
          body {background:linear-gradient(#081825 0% 50%, #0a0f29 80%);height:100vh}
          #game {inset:13% 0}
          #shade {background:none}
          #world,#effects,#shade {mask-image:linear-gradient(transparent,#000 13% 88%,transparent)}
        `
          document.head.append(style)
        })
      })
    await page.goto(game)
    await page.waitForSelector('#loading', { state: 'hidden' })
    assert.equal(await page.getAttribute('#game', 'data-mode'), 'title')
    if (name === 'Phone') {
      const title = await page.locator('#logo').evaluate((canvas) => canvas.toDataURL())
      await writeFile(join(destination, 'LaunchTitle.png'), Buffer.from(title.split(',')[1], 'base64'))
    }
    await page.addStyleTag({ content: '#clock,#tools,#home,#notice {display:none!important}' })
    await page.screenshot({
      path: join(destination, 'Launch' + name + '.jpg'),
      type: 'jpeg',
      quality: 94,
    })
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}

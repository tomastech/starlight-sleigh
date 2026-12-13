import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const source = (await readFile(new URL('./sound.js', import.meta.url))).toString('base64')
  const peaks = await page.evaluate(async (data) => {
    const { createSound } = await import('data:text/javascript;base64,' + data)
    let context
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, 44100 * 4, 44100)
        context = this
      }
      resume() {
        return Promise.resolve()
      }
    }
    const peaks = {}
    for (const action of ['boost', 'near', 'pass', 'collect', 'surge', 'crash', 'finale', 'gift']) {
      const sound = createSound(null)
      sound.unlock()
      sound.play(action)
      const buffer = await context.startRendering()
      const samples = buffer.getChannelData(0)
      let peak = 0
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
      peaks[action] = Number(peak.toFixed(4))
    }
    return peaks
  }, source)
  console.log('Procedural audio peak levels', peaks)
  for (const peak of Object.values(peaks)) assert.ok(peak > 0.005 && peak < 1)
} finally {
  await browser.close()
}

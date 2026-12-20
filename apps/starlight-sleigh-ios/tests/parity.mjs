import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { compareFrames, frames } from './frames.mjs'

const game = pathToFileURL(resolve('Starlight Sleigh.html')).href
export async function compare(udid, args, app, out) {
  const script = (
    await build({
      entryPoints: ['apps/starlight-sleigh-ios/tests/replay.js'],
      write: false,
      bundle: true,
      format: 'iife',
      target: 'es2022',
      legalComments: 'none',
    })
  ).outputFiles[0].text
  const runId = randomUUID()
  const harness = 'window.parityId = ' + JSON.stringify(runId) + ';' + script
  writeFileSync(join(app, 'Parity.js'), harness)
  execFileSync(
    'xcodebuild',
    [
      ...args,
      '-parallel-testing-enabled',
      'NO',
      '-only-testing:FlightTests/FlightTests/testParityPortrait',
      '-only-testing:FlightTests/FlightTests/testParityLandscape',
      'test-without-building',
    ],
    { stdio: 'inherit' },
  )
  const data = execFileSync(
    'xcrun',
    ['simctl', 'get_app_container', udid, 'tech.tomas.StarlightSleigh.prototype.parity', 'data'],
    { encoding: 'utf8' },
  ).trim()
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
  try {
    for (const layout of ['portrait', 'landscape']) {
      const landscape = layout === 'landscape'
      const dir = join(out, layout)
      mkdirSync(dir, { recursive: true })
      const page = await browser.newPage({
        offline: true,
        viewport: landscape ? { width: 874, height: 402 } : { width: 402, height: 874 },
        isMobile: true,
        hasTouch: true,
        locale: 'fr-CA',
        reducedMotion: landscape ? 'reduce' : 'no-preference',
      })
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.exposeFunction('touchWeb', async (id) => {
        if (id === 'world') {
          const { width, height } = page.viewportSize()
          await page.touchscreen.tap(width * 0.18, height * 0.4)
        } else {
          const box = await page.locator('#' + id).boundingBox()
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
        }
      })
      await page.addInitScript({ content: 'window.reduceFixture = ' + landscape + ';' + harness })
      const captured = []
      await page.exposeFunction('captureWeb', async (name) => {
        assert.ok(frames.includes(name))
        await page.screenshot({ path: join(dir, 'web-' + name + '.png') })
        captured.push(name)
      })
      await page.goto(game)
      const run = async (stage) => {
        let timer
        const expired = new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error(layout + ' web replay stalled during ' + stage)), 120000)
        })
        try {
          const result = await Promise.race([page.evaluate((s) => window.runParity(s), stage), expired])
          assert.deepEqual(errors, [])
          return result
        } finally {
          clearTimeout(timer)
        }
      }
      const before = await run('before')
      await page.reload()
      const after = await run('after')
      assert.equal(before.best, after.best)
      assert.deepEqual(captured, frames)
      writeFileSync(join(dir, 'web.json'), JSON.stringify({ before, after }))
      const source = join(data, 'Documents', layout)
      const report = (stage) => JSON.parse(readFileSync(join(source, stage + '.json'), 'utf8'))
      const ios = { before: report('before'), after: report('after') }
      assert.equal(ios.before.runId, runId, 'Missing fresh flight report')
      assert.equal(ios.after.runId, runId, 'Missing fresh seasonal report')
      writeFileSync(join(dir, 'ios.json'), JSON.stringify(ios))
      assert.deepEqual(ios, JSON.parse(JSON.stringify({ before, after })))
      await page.close()
      const differences = await compareFrames(browser, source, dir, before.viewport)
      for (const [name, delta] of Object.entries(differences)) {
        assert.ok(delta < 0.06, layout + ' ' + name + ' image difference ' + delta)
      }
      console.log(
        layout,
        'matched scores',
        before.flights.map((f) => f.score),
        'and season. Image differences',
        differences,
      )
    }
    execFileSync('xcrun', ['simctl', 'uninstall', udid, 'tech.tomas.StarlightSleigh.prototype.parity'])
  } finally {
    await browser.close()
  }
}

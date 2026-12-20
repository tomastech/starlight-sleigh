import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { play } from './browser.mjs'

async function firstStamp(page) {
  const stamp = page.locator('#destinationAward[data-kind="stamp"][data-index="0"]')
  assert.ok(await stamp.isVisible(), 'Show the first passport stamp during flight')
  const badge = await stamp.evaluate((element) => ({
    text: element.textContent,
    pointerEvents: getComputedStyle(element).pointerEvents,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    animated: element
      .getAnimations({ subtree: true })
      .some((animation) => animation instanceof CSSAnimation && animation.playState === 'running'),
  }))
  assert.match(badge.text, /Cagnes-sur-Mer/)
  assert.match(badge.text, /(?<!\d)1 \/ 20(?!\d)/)
  assert.equal(badge.pointerEvents, 'none', 'Keep the flight controls responsive under the badge')
  if (!badge.reducedMotion) assert.ok(badge.animated, 'Animate the newly earned stamp')
}

async function flight(page) {
  const mode = async (value) => assert.equal(await page.getAttribute('#game', 'data-mode'), value)
  const frames = async (count) => {
    for (let i = 0; i < count; i++) await page.clock.fastForward(64)
  }
  const logo = await page.locator('#logo').boundingBox()
  const { width, height } = page.viewportSize()
  assert.ok(
    logo && logo.x >= 0 && logo.x + logo.width <= width && logo.y >= 0 && logo.y + logo.height <= height,
    'Keep the full logo in view on a compact phone',
  )
  assert.ok(await page.locator('#start').isVisible(), '@tap-to-fly')
  const award = page.locator('#destinationAward')
  assert.ok(await award.isHidden())
  await page.tap('#start')
  await mode('run')
  const awardFrames = 4
  await frames(awardFrames)
  await firstStamp(page)
  for (const delay of [10 - awardFrames, 10, 10]) {
    await frames(delay)
    await page.touchscreen.tap(width / 2, height / 2)
  }
  await frames(8)
  assert.equal(await page.textContent('#score'), '4', 'Collect the bell and clear gate one')
  await page.keyboard.press('p')
  await mode('paused')
  assert.ok(await award.isHidden(), 'Hide the stamp on pause')
  assert.ok(await page.locator('#atlas').isVisible())
  await page.tap('#resume')
  await mode('run')
  await frames(30)
  await mode('over')
  assert.ok(await award.isHidden(), 'Hide the stamp on landing')
  assert.equal(await page.textContent('#bestScore'), '4')
  assert.equal(await page.textContent('#passport span'), '1')
  await page.tap('#again')
  await mode('run')
  assert.equal(await page.textContent('#score'), '0')
  await frames(awardFrames)
  assert.ok(await award.isHidden(), 'Do not award the same stamp again on retry')
}

export function playCompact(name) {
  return play(name, null, flight)
}

if (import.meta.main) {
  const delivery = process.argv[2] === 'delivery'
  if (delivery) {
    assert.equal(process.argv.length, 3)
    execFileSync(process.execPath, ['scripts/build.mjs'], { stdio: ['ignore', 'ignore', 'inherit'] })
  }
  const { values } = parseArgs({
    args: delivery ? [] : process.argv.slice(2),
    options: { engine: { type: 'string', default: 'chromium' } },
  })
  const engines = ['chromium', 'webkit', 'firefox']
  assert.ok([...engines, 'all'].includes(values.engine), 'Expected --engine=chromium|webkit|firefox|all')
  for (const name of values.engine === 'all' ? engines : [values.engine]) {
    await playCompact(name)
    const actual = 'Compact touch flight earned 4 points and one stamp, paused and retried at zero'
    if (delivery) console.log(JSON.stringify({ actual }))
    else console.log(name, actual)
  }
}

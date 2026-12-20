import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { devices, webkit } from 'playwright'

const {
  values: { baseline },
} = parseArgs({ options: { baseline: { type: 'string' } } })
const output = '.nx/sleigh-detail'
const viewport = { width: 390, height: 844 }

function prepare(lowPower) {
  const postMessage = async ({ kind }) => (kind === 'takeoff' ? [] : true)
  window.webkit = { messageHandlers: { sleigh: { postMessage } } }
  window.installSleigh({ progress: {}, pilot: { attempts: 0, treasures: [] }, lowPower })
  let seed = 42,
    ms = 0,
    pending = []
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  Object.defineProperty(performance, 'now', { value: () => ms })
  window.requestAnimationFrame = (fn) => pending.push(fn)
  function advance(frames) {
    for (let i = 0; i < frames; i++) {
      ms += 1000 / 60
      const callbacks = pending
      pending = []
      for (const fn of callbacks) fn(ms)
    }
  }
  window.flyToBell = () => {
    advance(2)
    seed = 42
    document.getElementById('start').click()
    advance(37)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    advance(28)
    const gl = document.getElementById('world').getContext('webgl2')
    return {
      mode: document.getElementById('game').dataset.mode,
      width: gl.drawingBufferWidth,
      height: gl.drawingBufferHeight,
    }
  }
}

async function capture(browser, root, label, lowPower) {
  const body = readFileSync(join(root, 'Starlight Sleigh.html'))
  const adapter = readFileSync(join(root, 'apps/starlight-sleigh-ios/src/native.js'), 'utf8')
  const hash = createHash('sha256').update(body).update(adapter).digest('hex').slice(0, 12)
  const page = await browser.newPage({
    ...devices['iPhone 14'],
    viewport,
    deviceScaleFactor: 3,
    offline: true,
    serviceWorkers: 'block',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const url = 'https://sleigh.invalid/'
  await page.route('**/*', (route) => {
    if (route.request().url() === url) return route.fulfill({ contentType: 'text/html', body })
    errors.push('Unexpected request in the offline game')
    return route.abort()
  })
  await page.clock.setFixedTime(new Date(2026, 11, 14, 12))
  await page.addInitScript({ content: adapter + '\n;(' + prepare + ')(' + lowPower + ')' })
  await page.goto(url)
  await page.waitForFunction(() => document.getElementById('loading').hidden, null, { polling: 50 })
  const { mode, width, height } = await page.evaluate(() => window.flyToBell())
  assert.equal(mode, 'run')
  assert.ok(Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0)
  const png = await page.screenshot({ clip: { x: 0, y: 157, width: viewport.width, height: 365 } })
  await page.close()
  assert.deepEqual(errors, [])
  const caption = `${label} · ${width} × ${height} · ${hash}`
  console.log(caption)
  return { caption, image: png.toString('base64') }
}

function report(left, right) {
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Starlight Sleigh · Flight detail</title>
<style>
body{margin:4vh auto;width:min(920px,94vw);background:#0d1832;color:#fff4d5;font:15px/1.5 system-ui}
header,footer{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
h1{font:700 32px Georgia,serif;margin:0}
button{color:inherit;min-height:44px;background:#17284b;border:1px solid #eac16e;padding:8px 15px;font:inherit;border-radius:26px;cursor:pointer}
button[aria-pressed=true]{background:#ffe5a0;color:#101f3a}
#stage{--divider:50%;position:relative;overflow:hidden;border-radius:16px;aspect-ratio:1.55;margin:18px 0}
img{position:absolute;width:100%;top:50%;left:50%;transform:translate(-50%,-55%);user-select:none;pointer-events:none}
.sleigh img{width:312%;left:106%;transform:translate(-50%,-59.6%)}
.bell img{width:393%;left:4%;transform:translate(-50%,-74%)}
#right{position:absolute;inset:0;clip-path:inset(0 0 0 var(--divider))}
#line{position:absolute;inset:0 auto 0 var(--divider);width:2px;background:#ffe8b6;box-shadow:0 0 7px #03142b}
#line b{position:absolute;top:82%;transform:translate(-50%,-50%);background:#121c39;border:2px solid #ffd78c;border-radius:50%;width:40px;height:40px;display:grid;place-items:center;font-size:21px}
input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}
#stage:focus-within{outline:3px solid #ffeea4;outline-offset:3px}
p{color:#ced8e7}
</style>
<header><h1>Flight detail</h1><nav aria-label="View">
<button data-view="sleigh" aria-pressed="true">Sleigh</button>
<button data-view="bell" aria-pressed="false">Bell</button>
<button data-view="scene" aria-pressed="false">Scene</button></nav></header>
<div id="stage" class="sleigh">
<img alt="${left.caption}" src="data:image/png;base64,${left.image}">
<div id="right"><img alt="${right.caption}" src="data:image/png;base64,${right.image}"></div>
<div id="line"><b>↔</b></div>
<input type="range" min="0" max="100" value="50" aria-label="Reveal more of the left capture">
</div>
<footer><strong>Left · ${left.caption}</strong><strong>Right · ${right.caption}</strong></footer>
<p>Drag the divider or use the arrow keys to compare the same flight in offline WebKit. Each label shows the drawing buffer size and a fingerprint of the game and adapter. The simulated screen is 390 × 844 points at 3×.</p>
<script>
const stage=document.getElementById('stage'), slider=document.querySelector('input')
slider.oninput=()=>stage.style.setProperty('--divider',slider.value+'%')
const buttons=document.querySelectorAll('button')
for(const button of buttons) button.onclick=()=>{
  stage.className=button.dataset.view
  buttons.forEach(other=>other.setAttribute('aria-pressed', other===button))
}
</script></html>`
}

const browser = await webkit.launch()
try {
  const left = await capture(browser, baseline ?? '.', baseline ? 'Baseline' : 'Low power', !baseline)
  const right = await capture(browser, '.', 'Current', false)
  mkdirSync(output, { recursive: true, mode: 0o700 })
  const path = join(output, 'index.html')
  writeFileSync(path, report(left, right), { mode: 0o600 })
  console.log('Open', path)
} finally {
  await browser.close()
}

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { tapes } from './tapes.js'

function replay({ seed, taps }) {
  const paint = window.requestAnimationFrame.bind(window)
  const random = Math.random
  let time = 0
  let pending = []
  let state = 42
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  Object.defineProperty(performance, 'now', { value: () => time })
  window.requestAnimationFrame = (callback) => pending.push(callback)
  const wait = (id, event) =>
    new Promise((resolve) =>
      document.getElementById(id).addEventListener(event, resolve, { once: true }),
    )
  async function advance(ticks) {
    while (ticks > 0) {
      const step = Math.min(2, ticks)
      time += (step * 1000) / 120
      const frame = pending
      pending = []
      for (const callback of frame) callback(time)
      ticks -= step
      if (ticks % 24 < 2) await new Promise(paint)
    }
  }
  window.runParity = async () => {
    Math.random = random
    await advance(48)
    state = seed
    await wait('start', 'click')
    time += 1
    for (let i = 1; i < taps.length; i++) {
      const tick = taps[i]
      await advance(tick - taps[i - 1])
      if (tick === 88) {
        const award = document.getElementById('destinationAward')
        while (award.hidden) await new Promise(paint)
        const effects = award.getAnimations({ subtree: true })
        for (const effect of effects) {
          effect.pause()
          effect.currentTime = (tick * 1000) / 120
        }
        await wait('world', 'pointerdown')
        for (const effect of effects) effect.play()
      } else if (tick === 481 || tick === 851) await wait('world', 'pointerdown')
      else {
        if (tick === 2781) {
          await wait('resume', 'click')
          time += 1
        }
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
      }
    }
    await advance(360)
    await wait('return', 'click')
    await advance(60)
    await new Promise((resolve) => window.addEventListener('pagehide', resolve, { once: true }))
  }
}

const output = process.argv[2] && resolve(process.argv[2])
assert.ok(output && !existsSync(output), 'Specify a new private output directory')
const raw = mkdtempSync(join(tmpdir(), 'sleigh-captures-'))
const id = randomUUID()
const suffix = '.shots-' + id
const run = (tool, ...args) => execFileSync(tool, args, { stdio: 'inherit' })
const read = (tool, ...args) => execFileSync(tool, args, { encoding: 'utf8' }).trim()
const simulator = (...args) => read('xcrun', 'simctl', ...args)
const devices = [
  ['iphone', 'iPhone-17-Pro-Max', 1320, 2868],
  ['ipad', 'iPad-Pro-13-inch-M5-12GB', 2064, 2752],
].filter(([family]) => !process.argv[3] || process.argv[3] === family)
assert.ok(devices.length, 'Expected iphone or ipad')
const selection = ['surge', 'stamp', 'route', 'passport', 'medals', 'candy', 'title']
const images = []
console.log('Private test results', raw)
for (const [family, model, width, height] of devices) {
  const device = simulator(
    'create',
    'Sleigh-' + id + '-' + family,
    'com.apple.CoreSimulator.SimDeviceType.' + model,
  )
  assert.match(device, /^[A-F0-9-]{36}$/i)
  try {
    const derived = join(raw, family)
    const result = join(derived, 'Capture.xcresult')
    simulator('boot', device)
    const args = [
      '-quiet',
      '-project',
      'apps/starlight-sleigh-ios/StarlightSleigh.xcodeproj',
      '-scheme',
      'StarlightSleigh',
      '-configuration',
      'Debug',
      '-derivedDataPath',
      derived,
      '-destination',
      'platform=iOS Simulator,id=' + device,
      'CODE_SIGNING_ALLOWED=NO',
      'SLEIGH_TEST_SUFFIX=' + suffix,
      'SWIFT_ACTIVE_COMPILATION_CONDITIONS=DEBUG PARITY STORE_SHOTS GAME_CENTER',
    ]
    run('xcodebuild', ...args, 'build-for-testing')
    const app = join(derived, 'Build/Products/Debug-iphonesimulator/StarlightSleigh.app')
    assert.equal(
      read('plutil', '-extract', 'CFBundleIdentifier', 'raw', join(app, 'Info.plist')),
      'tech.tomas.StarlightSleigh.prototype' + suffix,
    )
    assert.ok(!existsSync(join(app, '_CodeSignature')))
    const game = 'Starlight Sleigh.html'
    assert.ok(readFileSync(game).equals(readFileSync(join(app, game))))
    writeFileSync(join(app, 'Parity.js'), '(' + replay + ')(' + JSON.stringify(tapes[0]) + ')')
    simulator('bootstatus', device)
    await delay(30000)
    run(
      'xcodebuild',
      ...args,
      '-parallel-testing-enabled',
      'NO',
      '-resultBundlePath',
      result,
      '-only-testing:FlightTests/FlightTests/testStoreShots',
      'test-without-building',
    )
    const attachments = join(derived, 'screens')
    read(
      'xcrun',
      'xcresulttool',
      'export',
      'attachments',
      '--path',
      result,
      '--output-path',
      attachments,
    )
    const manifest = JSON.parse(readFileSync(join(attachments, 'manifest.json')))
    const files = manifest.flatMap((test) => test.attachments)
    for (const [index, name] of selection.entries()) {
      const matches = files.filter((file) => file.suggestedHumanReadableName.split(/[._]/)[0] === name)
      assert.equal(matches.length, 1, name)
      const png = readFileSync(join(attachments, matches[0].exportedFileName))
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.equal(png.readUInt32BE(16), width)
      assert.equal(png.readUInt32BE(20), height)
      assert.equal(png[25], 2, 'Expected opaque RGB')
      images.push({ family, filename: '0' + (index + 1) + '-' + name + '.png', png })
    }
    console.log(family, selection.length, 'screens at', width, '×', height)
  } finally {
    try {
      simulator('shutdown', device)
    } finally {
      simulator('delete', device)
    }
  }
}
mkdirSync(output, { mode: 0o700 })
for (const [family] of devices) mkdirSync(join(output, family), { mode: 0o700 })
for (const { family, filename, png } of images)
  writeFileSync(join(output, family, filename), png, { mode: 0o600, flag: 'wx' })
console.log('Review captures in', output)

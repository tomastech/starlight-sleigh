import { chromium } from 'playwright'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const bundle = await build({
    entryPoints: [fileURLToPath(new URL('./sound.js', import.meta.url))],
    format: 'esm',
    bundle: true,
    write: false,
  })
  const source = Buffer.from(bundle.outputFiles[0].contents).toString('base64')
  const peaks = await page.evaluate(async (data) => {
    const { createSound } = await import('data:text/javascript;base64,' + data)
    let context,
      seconds = 4,
      now = 0
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, 44100 * seconds, 44100)
        context = this
      }
      get state() {
        return 'running'
      }
      get currentTime() {
        return now
      }
    }
    const peaks = {}
    const awards = {}
    let recovery
    const pickups = ['bell', 'ornament', 'snowflake', 'gingerbread', 'star']
    for (const action of [
      'boost',
      'toss',
      'candy',
      'coal',
      'coalRecovery',
      'near',
      'pass',
      'stamp',
      'treasure',
      'collect',
      ...pickups,
      'surge',
      'crash',
      'snow',
      'finale',
      'gift',
    ]) {
      const sound = createSound(null)
      sound.unlock()
      if (pickups.includes(action)) sound.play('collect', action)
      else sound.play(action)
      const buffer = await context.startRendering()
      const samples = buffer.getChannelData(0)
      if (action === 'coalRecovery') recovery = samples
      if (action === 'stamp' || action === 'treasure') awards[action] = samples
      let peak = 0
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
      peaks[action] = Number(peak.toFixed(4))
    }
    const interrupted = createSound(null)
    interrupted.unlock()
    interrupted.play('coalRecovery')
    now = 0.08
    interrupted.update('crash', 0, false)
    const cancelled = (await context.startRendering()).getChannelData(0)
    now = 0
    seconds = 16
    const sound = createSound(null)
    sound.unlock()
    for (let i = 0; i < seconds * 30; i++) {
      now = i / 30
      if (i === 90 || i === 135) sound.toggle()
      const mode = now < 5 ? 'title' : now < 7 ? 'paused' : 'run'
      sound.update(mode, Math.min(1, now / 12), now >= 12, now >= 9 && now < 11, 1)
      if (i === 108 || i === 168 || i === 288 || i === 396) sound.play('toss')
      if (i === 114 || i === 176 || i === 300 || i === 408) sound.play('candy')
      if (i === 122 || i === 189 || i === 311 || i === 438) sound.play('coal')
      if (i === 99 || i === 156 || i === 282 || i === 463) sound.play('coalRecovery')
      if (i === 111 || i === 226) sound.play('collect', 'snowflake')
      if (i === 173 || i === 247) sound.play('collect', 'gingerbread')
      if (i === 295 || i === 360) sound.play('collect', 'star')
      if (i === 103 || i === 170 || i === 302 || i === 360) sound.play('stamp')
      if (i === 108 || i === 173 || i === 305 || i === 365) sound.play('treasure')
      if (i >= 360 && i % 18 === 0) sound.play('boost')
      if (i === 360) sound.play('surge')
      if (i === 366) sound.play('collect')
    }
    const mix = (await context.startRendering()).getChannelData(0)
    const rms = (a, b, samples = mix) => {
      const part = samples.subarray(a * 44100, b * 44100)
      return Math.sqrt(part.reduce((sum, n) => sum + n * n, 0) / part.length)
    }
    peaks.mix = mix.reduce((p, n) => Math.max(p, Math.abs(n)), 0)
    seconds = 4
    async function flight(turbo, pace = 0.75) {
      now = 0
      const run = createSound(null)
      const random = Math.random
      let seed = 193
      try {
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
        run.unlock()
      } finally {
        Math.random = random
      }
      for (let frame = 0; frame < 120; frame++) {
        now = frame / 30
        const level = Math.min(1, now * 2, Math.max(0, (1.38 - now) * 3))
        run.update(now >= 3 ? 'over' : 'run', pace, false, false, turbo * (now >= 2.2 ? 1 : level))
      }
      return (await context.startRendering()).getChannelData(0)
    }
    const control = await flight(0)
    const delta = (await flight(1)).map((sample, i) => sample - control[i])
    const slowest = await flight(0, -1)
    const narrowRange = await flight(0, -18.93)
    return {
      peaks,
      awards: Object.values(awards).map((samples) => ({
        rise: rms(0.01, 0.13, samples),
        pop: rms(0.145, 0.2, samples),
        glint: rms(0.4, 0.455, samples),
        finish: rms(0.47, 0.53, samples),
        tail: rms(1, 1.25, samples),
      })),
      levels: {
        title: rms(0.1, 3),
        muted: rms(3.4, 4.4),
        paused: rms(5.4, 6.9),
        flight: rms(7.3, 9),
        hidden: rms(9.4, 10.9),
        surge: rms(12.1, 15.9),
        wind: rms(0.55, 1, delta),
        expired: rms(1.7, 2.1, delta),
        ended: rms(3.4, 3.9, delta),
        flutter: rms(0.01, 0.135, recovery),
        lift: rms(0.18, 0.34, recovery),
        settled: rms(0.8, 1, recovery),
        cancelled: rms(0.18, 0.8, cancelled),
        slowest: rms(0.5, 2.9, slowest),
        paceDifference: rms(
          0.5,
          2.9,
          narrowRange.map((sample, i) => sample - slowest[i]),
        ),
      },
    }
  }, source)
  console.log('Procedural audio levels', peaks)
  for (const peak of Object.values(peaks.peaks)) assert.ok(peak > 0.005 && peak < 1)
  const { toss, candy, coal } = peaks.peaks
  assert.ok(toss < Math.min(candy, coal))
  assert.equal(peaks.peaks.bell, peaks.peaks.collect)
  assert.equal(peaks.peaks.ornament, peaks.peaks.collect)
  for (const { rise, pop, glint, tail } of peaks.awards) {
    assert.ok(rise > 0.001 && pop > rise && glint > 0.001 && glint < pop)
    assert.ok(tail < 0.0001)
  }
  const [stamp, treasure] = peaks.awards
  assert.ok(treasure.finish > stamp.finish * 2)
  const { title, muted, paused, hidden, flight, surge, wind, expired, ended } = peaks.levels
  assert.ok(title > 0.005 && flight > 0.005 && surge > 0.005)
  assert.ok(muted < 0.0001 && paused < 0.0001 && hidden < 0.0001)
  assert.ok(wind > 0.001 && wind < flight)
  assert.ok(expired < 0.0001 && ended < 0.0001)
  const { flutter, lift, settled, cancelled } = peaks.levels
  assert.ok(flutter > 0.001 && flutter < lift && lift < flight)
  assert.ok(settled < 0.0001 && cancelled < 0.0001)
  assert.ok(peaks.levels.slowest > 0.005 && peaks.levels.paceDifference < 0.0001)
} finally {
  await browser.close()
}

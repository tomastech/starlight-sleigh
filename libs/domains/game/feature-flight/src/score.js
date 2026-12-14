const chords = {
  D: [38, 57, 62, 66],
  Fsharp: [42, 54, 57, 62],
  Bm: [35, 54, 59, 62],
  G: [31, 55, 59, 62],
  Em: [40, 55, 59, 64],
  A: [33, 52, 57, 61],
  A7: [33, 55, 61, 64],
  E: [40, 52, 59, 64],
}

const theme = [
  ['D', 78, 81, 0, 83],
  ['D', 81, 78, 74, 0],
  ['Bm', 78, 81, 83, 0],
  ['A7', 85, 0, 83, 81],
  ['G', 86, 79, 0, 0],
  ['A7', 76, 78, 79, 81],
  ['D', 78, 81, 0, 83],
  ['D', 81, 78, 74, 0],
  ['G', 79, 83, 85, 86],
  ['A', 85, 81, 76, 0],
  ['A', 76, 81, 0, 0],
  ['E', 73, 76, 81, 85],
  ['Bm', 86, 85, 83, 78],
  ['G', 79, 0, 83, 81],
  ['Em', 88, 0, 83, 79],
  ['A7', 81, 83, 85, 0],
  ['D', 86, 0, 81, 0],
  ['Fsharp', 78, 81, 86, 0],
  ['G', 83, 0, 85, 0],
  ['D', 86, 0, 0, 0],
  ['A', 85, 81, 76, 0],
  ['A7', 78, 86, 85, 81],
  ['D', 86, 0, 0, 0],
  ['D', 0, 0, 0, 0],
]

const frequency = (key) => 440 * 2 ** ((key - 69) / 12)

export function createScore(ctx, output, noise) {
  const bus = ctx.createGain()
  const duck = ctx.createGain()
  bus.gain.value = 0
  bus.connect(duck).connect(output)
  const pan = (amount) => {
    const channel = ctx.createStereoPanner()
    channel.pan.value = amount
    channel.connect(bus)
    return channel
  }
  const left = pan(-0.38)
  const right = pan(0.38)
  const echo = ctx.createDelay()
  const send = ctx.createGain()
  echo.delayTime.value = 0.293
  send.gain.value = 0.14
  left.connect(echo).connect(send).connect(bus)
  const wave = (...partials) =>
    ctx.createPeriodicWave(new Float32Array(partials.length + 1), new Float32Array([0, ...partials]))
  const string = wave(1, 0.39, 0.24, 0.08, 0.052, 0.018)
  const harp = wave(1, 0.61, 0.13, 0.058)
  const celesta = wave(1, 0.23, 0, 0.054)

  function note(channel, color, hz, start, level, attack, length, hold = 0) {
    const source = ctx.createOscillator()
    source.setPeriodicWave(color)
    source.frequency.value = hz
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(level, start + attack)
    if (hold) env.gain.linearRampToValueAtTime(level * 0.58, start + hold)
    env.gain.exponentialRampToValueAtTime(0.00006, start + length)
    source.connect(env).connect(channel)
    source.start(start)
    source.stop(start + length + 0.015)
  }

  function sleighBells(time, volume, offset) {
    const shake = ctx.createBufferSource()
    shake.buffer = noise
    const air = ctx.createBiquadFilter()
    air.type = 'highpass'
    air.frequency.value = 7100
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(volume * 0.035, time + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.00001, time + 0.16)
    shake.connect(air).connect(gain).connect(right)
    shake.start(time, offset, 0.17)
    note(left, celesta, 3519, time, volume * 0.006, 0.004, 0.14)
    note(right, celesta, 4480, time + 0.013, volume * 0.004, 0.003, 0.13)
  }

  let step = 0,
    next = 0,
    tempo = 108,
    level = 0
  function arrange(at, flying, surge) {
    const i = step % 4
    const bar = Math.floor(step / 4) % theme.length
    const answer = step >= 4 * theme.length
    const phrase = theme[bar]
    const chord = chords[phrase[0]]
    const eighth = 30 / tempo
    const lead = Number(phrase[i + 1])
    if (i === 0) {
      const bass = chord[0] + (bar === 1 || bar === 7 ? 7 : 0)
      note(bus, harp, frequency(bass), at, 0.123, 0.017, 4.7 * eighth)
      note(bus, string, frequency(bass + 12), at, 0.057, 0.032, 3.8 * eighth)
      for (let part = 1; part <= 3; part++) {
        const pitch = frequency(chord[part])
        note(
          part === 2 ? right : left,
          string,
          pitch * 0.998,
          at,
          0.029,
          0.86 * eighth,
          5.7 * eighth,
          3.54 * eighth,
        )
        note(right, celesta, pitch * 1.003, at, 0.019, 1.14 * eighth, 5.2 * eighth, 3.1 * eighth)
      }
    }
    if (lead && (!answer || i !== 1 || flying)) {
      const hz = frequency(lead - (answer ? 12 : 0))
      const weight = (i % 2 === 0 ? 1 : 0.78) * (lead > 83 ? 0.8 : 1)
      note(left, celesta, hz, at, weight * 0.077, 0.009, 4.9 * eighth)
      note(right, harp, hz * 0.501, at + 0.008, weight * 0.065, 0.013, 3.8 * eighth)
      note(right, celesta, hz * 2.013, at, weight * 0.019, 0.005, 1.32 * eighth)
    }
    if (i === 2 || (i % 2 && (flying || answer))) {
      const hz = frequency(chord[[1, 1, 2, 3][i]])
      note(right, harp, hz, at + 0.011, 0.051, 0.009, 2.4 * eighth)
      if (surge) note(left, celesta, hz * 4, at + eighth / 2, 0.039, 0.005, 1.9 * eighth)
    }
    if (i % 2 && (flying || (i === 3 && bar % 2 === 1)))
      sleighBells(at, surge ? 1 : flying ? 0.68 : 0.36, 0.19 * i)
    step = (step + 1) % (theme.length * 8)
  }
  function update(mode, pace, surge) {
    const now = ctx.currentTime
    const flying = mode === 'run'
    const target = flying ? 0.88 : mode === 'title' ? 1.15 : mode === 'over' ? 0.53 : 0
    if (target !== level) {
      level = target
      bus.gain.setTargetAtTime(level, now, level ? 0.075 : 0.035)
    }
    if (!level || ctx.state !== 'running') return
    const speed = Math.max(-1, Math.min(1.35, pace))
    const bpm = flying ? 132 + 24 * speed + (surge ? 10 : 0) : mode === 'title' ? 108 : 96
    if (next < now) next = now + 0.015
    while (next < now + 0.18) {
      tempo += (bpm - tempo) * 0.27
      arrange(next, flying, surge)
      next += 30 / tempo
    }
  }
  function accent() {
    const t = ctx.currentTime
    duck.gain.cancelScheduledValues(t)
    duck.gain.setTargetAtTime(0.48, t, 0.018)
    duck.gain.setTargetAtTime(1, t + 0.13, 0.16)
  }
  return { update, accent }
}

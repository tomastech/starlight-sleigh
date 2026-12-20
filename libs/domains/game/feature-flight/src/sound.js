import { createScore } from './score.js'

export function createSound(store, sync = () => {}) {
  let ctx,
    gain,
    noise,
    wind,
    coalCue,
    score,
    active = true,
    lastBell = -10,
    noteIndex = 0,
    enabled = true,
    pendingFanfare = false
  try {
    enabled = store.getItem('sleigh.mute') !== '1'
  } catch {}
  const unlock = () => {
    if (!enabled) return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        ctx.onstatechange = sync
        gain = ctx.createGain()
        gain.gain.value = active ? 0.46 : 0
        const comp = ctx.createDynamicsCompressor()
        gain.connect(comp).connect(ctx.destination)
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
        const channel = noise.getChannelData(0)
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
        score = createScore(ctx, gain, noise)
      }
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {})
      if (pendingFanfare) {
        pendingFanfare = false
        play('finale')
      }
    } catch {
      enabled = false
    }
  }
  function volume() {
    if (gain) gain.gain.setTargetAtTime(enabled && active ? 0.46 : 0, ctx.currentTime, 0.015)
  }
  function hushCoal() {
    if (!coalCue) return
    coalCue.gain.setTargetAtTime(0, ctx.currentTime, 0.009)
    coalCue = null
  }
  function rush(level) {
    if (!level && !wind) return
    const now = ctx.currentTime
    if (!wind) {
      const source = ctx.createBufferSource()
      const filter = ctx.createBiquadFilter()
      const envelope = ctx.createGain()
      source.buffer = noise
      source.loop = true
      source.playbackRate.value = 0.83
      filter.type = 'bandpass'
      filter.frequency.value = 260
      filter.Q.value = 0.83
      envelope.gain.value = 0
      source.connect(filter).connect(envelope).connect(gain)
      source.start(now)
      wind = { source, filter, envelope, level: 0 }
    }
    if (level === wind.level) return
    wind.level = level
    wind.filter.frequency.setTargetAtTime(260 + 870 * level, now, 0.078)
    wind.envelope.gain.setTargetAtTime(0.068 * level, now, level ? 0.069 : 0.017)
    if (!level) {
      wind.source.stop(now + 0.13)
      wind = null
    }
  }
  function update(mode, pace, surge, hidden = false, turboLevel = 0) {
    const audible = !hidden && mode !== 'paused'
    if (active !== audible) {
      active = audible
      volume()
    }
    if (!score) return
    if (!active || mode !== 'run') hushCoal()
    rush(enabled && active && mode === 'run' ? turboLevel : 0)
    score.update(enabled && active ? mode : 'silent', pace, surge)
  }
  function toggle() {
    enabled = !enabled || ctx?.state !== 'running'
    unlock()
    volume()
    if (!enabled) {
      rush(0)
      hushCoal()
    }
    if (enabled) play('ding')
    try {
      store.setItem('sleigh.mute', enabled ? '0' : '1')
    } catch {}
  }
  function play(action, kind = '') {
    if (action === 'finale' && !ctx && enabled) pendingFanfare = true
    if (!ctx || !enabled) return
    const now = ctx.currentTime
    let output = gain
    if (action === 'coal' || action === 'coalRecovery') {
      if (!active) return
      hushCoal()
      coalCue = ctx.createGain()
      coalCue.connect(gain)
      output = coalCue
    }
    function voice(hz, v, d, delay = 0, attack = 0.008, type = 'sine', end = hz) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = now + delay
      o.type = type
      o.frequency.setValueAtTime(hz, t)
      o.frequency.exponentialRampToValueAtTime(end, t + d)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(v, t + attack)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(g).connect(output)
      o.start(t)
      o.stop(t + d + 0.02)
    }
    function air(f1, f2, v, d, delay = 0) {
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        g = ctx.createGain(),
        t = now + delay
      source.buffer = noise
      source.loop = true
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(f1, t)
      filter.frequency.exponentialRampToValueAtTime(f2, t + d)
      filter.Q.value = 1.6
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(v, t + d * 0.23)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      source.connect(filter).connect(g).connect(output)
      source.start(t)
      source.stop(t + d + 0.01)
    }
    function bell(hz, delay = 0, v = 0.15, d = 1) {
      voice(hz, v, d, delay)
      voice(hz * 2.013, v * 0.4, d * 0.66, delay)
      voice(hz * 3.97, v * 0.21, d * 0.38, delay)
      voice(hz * 1.005, v * 0.53, d * 0.84, delay)
    }
    const sequence = (notes, spacing = 0.095, delay = 0, v = 0.12) =>
      notes.forEach((f, i) => {
        bell(f, delay + i * spacing, v, 1.3)
      })
    if (action === 'ding') bell(880, 0, 0.1, 0.6)
    if (action === 'stamp' || action === 'treasure') {
      if (!active) return
      const rare = action === 'treasure'
      voice(587, 0.055, 0.29)
      voice(880, 0.064, 0.31, 0.072)
      bell(1175, 0.142, rare ? 0.112 : 0.092, rare ? 0.76 : 0.58)
      if (rare) {
        voice(294, 0.064, 0.63, 0.134, 0.016, 'triangle')
        voice(1480, 0.077, 0.52, 0.263)
      }
      voice(1760, rare ? 0.055 : 0.037, 0.38, 0.392)
      if (rare) voice(2349, 0.041, 0.43, 0.466)
    }
    if (action === 'boost') {
      air(400, 2650, 0.42, 0.3)
      bell(740, 0, 0.055, 0.34)
      bell(1109, 0.046, 0.048, 0.29)
    }
    if (action === 'toss') {
      air(520, 1950, 0.15, 0.155)
      air(1750, 460, 0.12, 0.21, 0.052)
    }
    if (action === 'candy') {
      score.accent()
      voice(440, 0.11, 0.23, 0, 0.032, 'sine', 1760)
      air(780, 5200, 0.19, 0.41)
      bell(880, 0, 0.084, 0.27)
      bell(1175, 0.064, 0.097, 0.32)
      bell(1480, 0.118, 0.087, 0.41)
      bell(1760, 0.164, 0.085, 0.78)
    }
    if (action === 'coal') {
      score.accent()
      air(1250, 310, 0.29, 0.16)
      air(710, 175, 0.5, 0.41, 0.027)
      air(1700, 410, 0.17, 0.27, 0.084)
      voice(347, 0.19, 0.104, 0, 0.004, 'triangle', 164)
      voice(220, 0.27, 0.38, 0, 0.013, 'sine', 73)
      voice(196, 0.13, 0.16, 0.143, 0.009, 'triangle', 98)
    }
    if (action === 'coalRecovery') {
      air(830, 420, 0.15, 0.114)
      air(1420, 715, 0.146, 0.098, 0.072)
      air(2180, 1120, 0.115, 0.094, 0.129)
      voice(294, 0.074, 0.226, 0.128, 0.026, 'sine', 587)
      bell(740, 0.175, 0.049, 0.32)
      bell(1175, 0.251, 0.055, 0.479)
    }
    if (action === 'near') air(1950, 250, 0.73, 0.47)
    if (action === 'pass') bell(1109, 0.01, 0.067, 0.5)
    if (action === 'collect') {
      score.accent()
      if (now - lastBell > 2.65) noteIndex = 0
      const f = [659, 740, 880, 988, 1109, 1318, 1480, 1760][Math.min(7, noteIndex++)]
      lastBell = now
      if (kind === 'snowflake') {
        bell(f, 0, 0.113, 0.71)
        air(7900, 3100, 0.087, 0.33)
        voice(f * 3, 0.051, 0.33, 0.041)
        voice(f * 2, 0.079, 0.64, 0.103)
        voice(f * 2.008, 0.049, 0.55, 0.103)
      } else if (kind === 'gingerbread') {
        air(3450, 920, 0.16, 0.115)
        voice(f * 0.53, 0.19, 0.24, 0, 0.005, 'triangle', f * 0.48)
        bell(f, 0, 0.083, 0.25)
        voice(f * 0.77, 0.134, 0.26, 0.114, 0.008, 'triangle', f * 0.73)
        bell(f * 1.5, 0.114, 0.066, 0.42)
      } else if (kind === 'star') {
        bell(f, 0, 0.133, 1.1)
        voice(f * 0.5, 0.12, 0.93, 0, 0.036, 'triangle')
        bell(f * 1.5, 0.081, 0.092, 0.86)
        bell(f * 2, 0.179, 0.077, 1.28)
        voice(f * 3, 0.041, 0.64, 0.294)
      } else {
        bell(f)
        bell(f * 1.5, 0.075, 0.09)
      }
    }
    if (action === 'surge') sequence([659, 880, 1109, 1318, 1760], 0.075, 0.07)
    if (action === 'crash') {
      hushCoal()
      noteIndex = 0
      if (kind === 'ground') return play('snow')
      const ice = kind === 'ice'
      voice(ice ? 380 : 176, 0.47, 0.33, 0, 0.006, 'sine', 52)
      air(ice ? 6200 : 810, 240, 0.76, 0.31)
      if (kind === 'chimney') {
        voice(238, 0.21, 0.17, 0.034, 0.004, 'triangle', 115)
        bell(587, 0.092, 0.096, 0.52)
      }
      sequence(ice ? [2349, 1760, 1480, 988, 740] : [1175, 988, 740, 587, 392], 0.059, 0.025, 0.085)
      air(2900, 480, 0.43, 0.46, 0.117)
    }
    if (action === 'snow') {
      voice(139, 0.49, 0.32, 0, 0.012, 'sine', 46)
      air(1150, 190, 0.92, 0.42)
      air(5600, 1100, 0.39, 0.54, 0.042)
      sequence([440, 587, 740], 0.11, 0.19, 0.063)
    }
    if (action === 'finale' || action === 'gift') {
      const gift = action === 'gift'
      if (gift) {
        air(480, 6000, 0.36, 1.22)
        sequence([440, 554, 659, 880, 1109, 1318], 0.12)
        voice(148, 0.32, 0.4, 1.09, 0.01, 'sine', 390)
      }
      const start = gift ? 1.15 : 0
      const chords = [
        [196, 294, 392, 494],
        [220, 330, 440, 554],
        [147, 294, 370, 440, 587],
        [196, 247, 294, 392, 494],
      ]
      chords.forEach((chord, i) => {
        chord.forEach((f) => {
          for (const h of [0.996, 1.004]) voice(f * h, 0.068, 2.1, start + i * 0.54, 0.28, 'triangle')
        })
      })
      sequence(
        gift ? [587, 740, 880, 1175, 1480, 1760, 2349] : [784, 988, 1175, 1568, 1175, 1760, 1568],
        gift ? 0.106 : 0.18,
        start + 0.04,
      )
      sequence([784, 988, 1175, 1568], 0.09, start + 1.64, 0.1)
    }
  }
  return {
    unlock,
    update,
    toggle,
    play,
    get enabled() {
      return enabled && ctx?.state === 'running'
    },
  }
}

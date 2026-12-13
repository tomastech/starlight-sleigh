export function createSound(store) {
  let ctx,
    gain,
    noise,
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
        gain = ctx.createGain()
        gain.gain.value = 0.46
        const comp = ctx.createDynamicsCompressor()
        gain.connect(comp).connect(ctx.destination)
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
        const channel = noise.getChannelData(0)
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      if (pendingFanfare) {
        pendingFanfare = false
        play('finale')
      }
    } catch {
      enabled = false
    }
  }
  function toggle() {
    enabled = !enabled
    unlock()
    if (gain) gain.gain.setTargetAtTime(enabled ? 0.46 : 0, ctx.currentTime, 0.015)
    if (enabled) play('ding')
    try {
      store.setItem('sleigh.mute', enabled ? '0' : '1')
    } catch {}
  }
  function play(action) {
    if (action === 'finale' && !ctx && enabled) pendingFanfare = true
    if (!ctx || !enabled) return
    const now = ctx.currentTime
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
      o.connect(g).connect(gain)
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
      source.connect(filter).connect(g).connect(gain)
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
    if (action === 'boost') {
      air(400, 2650, 0.42, 0.3)
      bell(740, 0, 0.055, 0.34)
      bell(1109, 0.046, 0.048, 0.29)
    }
    if (action === 'near') air(1950, 250, 0.73, 0.47)
    if (action === 'pass') bell(1046, 0.01, 0.067, 0.5)
    if (action === 'collect') {
      if (now - lastBell > 2.65) noteIndex = 0
      const f = [659, 740, 880, 988, 1109, 1318, 1480, 1760][Math.min(7, noteIndex++)]
      lastBell = now
      bell(f)
      bell(f * 1.5, 0.075, 0.09)
    }
    if (action === 'surge') sequence([659, 880, 1109, 1318, 1760], 0.075, 0.07)
    if (action === 'crash') {
      voice(176, 0.53, 0.45, 0, 0.008, 'sine', 41)
      air(530, 140, 0.9, 0.42)
      sequence([1175, 932, 740, 587, 392], 0.056, 0.065)
      noteIndex = 0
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
    toggle,
    play,
    get enabled() {
      return enabled
    },
  }
}

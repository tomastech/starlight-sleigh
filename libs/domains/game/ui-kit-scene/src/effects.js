import { seeded } from './sky.js'
import { drawPickup } from './pickups.js'
import { createSurge } from './surge.js'
import { clamp, smooth } from '@sleigh/util-math'

function brush(color, flare = false) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const p = c.getContext('2d')
  const g = p.createRadialGradient(32, 32, 1, 32, 32, 32)
  g.addColorStop(0, '#fffff8')
  g.addColorStop(0.17, color + 'ef')
  g.addColorStop(0.42, color + '61')
  g.addColorStop(1, color + '00')
  p.fillStyle = g
  p.fillRect(0, 0, 64, 64)
  if (flare) {
    p.translate(32, 32)
    p.fillStyle = '#fffee2'
    p.beginPath()
    p.moveTo(0, -32)
    for (let i = 0; i < 4; i++) {
      p.quadraticCurveTo(2, -2, 32, 0)
      p.rotate(Math.PI / 2)
    }
    p.fill()
  }
  return c
}

export function createEffects(canvas) {
  const p = canvas.getContext('2d')
  const rand = seeded(83)
  const brushes = [
    '#ffab32',
    '#ffd349',
    '#ffe473',
    '#fff6cb',
    '#ff617e',
    '#79ffec',
    '#b790ff',
    '#fbfdff',
    '#97caff',
  ].map((col, i) => brush(col, i === 2 || i === 3))
  const flakes = Array.from({ length: 390 }, (_, i) => ({
    x: rand(),
    y: rand(),
    size: rand(),
    layer: i % 10 === 0 ? 2 : i % 3 === 0 ? 1 : 0,
  }))
  const glitter = Array.from({ length: 177 }, () => ({
    x: rand(),
    y: rand() - 0.5,
    s: rand(),
    phase: rand() * Math.PI * 2,
  }))
  const pool = Array.from({ length: 830 }, () => ({ life: 0 }))
  const pickups = []
  const surge = createSurge(p, dot, glitter)
  const strands = new Float32Array(49)
  let next = 0,
    w = 1,
    h = 1,
    lastFire = -1,
    lastSnow = 0,
    wind = 0
  function resize(width, height, dpr) {
    w = width
    h = height
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    p.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
    for (const q of pool) q.life = 0
  }
  function dot(x, y, size, alpha, color) {
    if (alpha <= 0) return
    p.globalAlpha = Math.min(alpha, 1)
    p.drawImage(brushes[color], x - size * 0.5, y - size * 0.5, size, size)
  }
  function collect(x, y, ornament, points) {
    pickups.push({ x: x / w, y: y / h, ornament, points, age: 0, phase: rand() * Math.PI * 2 })
  }
  function burst(x, y, n, type) {
    const c = (rand() * 6) | 0
    for (let i = 0; i < n; i++) {
      const q = pool[next++ % pool.length]
      const theta = Math.PI * 2 * rand(),
        r = (rand() * 0.78 + 0.22) * h
      const fire = type === 'fire',
        snow = type === 'snow',
        paper = type === 'paper'
      q.x = paper ? rand() * w : x
      q.y = paper ? -rand() * h : y
      q.dx = Math.cos(theta) * r * (fire ? 0.27 : 0.22) - (type === 'boost' ? h * 0.18 : 0)
      q.dy = paper
        ? h * (0.09 + rand() * 0.3)
        : Math.sin(theta) * r * (fire ? 0.27 : 0.23) - (snow ? h * 0.29 : 0)
      q.max = q.life = paper
        ? 6
        : fire
          ? 1.15 + rand() * 0.75
          : snow
            ? 0.5 + rand() * 0.45
            : 0.25 + rand() * 0.55
      q.size = (paper ? 7 : fire ? 7 : snow ? 14 : 10) * (rand() + 0.48) * clamp(h / 800, 0.67, 1.42)
      q.color = paper ? i % 7 : fire ? c : snow ? 7 : i % 4
      q.type = type
    }
  }
  function trail(t, { x, y, slope, size, near, idle }) {
    const length = idle ? x + 100 : Math.min(size * 2.7, w * 0.48)
    const drop = size * (idle ? 0.185 : 0.15)
    const bend = size * 0.14
    p.globalCompositeOperation = 'lighter'
    const grad = p.createLinearGradient(x - length, 0, x, 0)
    grad.addColorStop(0, '#ffb84900')
    grad.addColorStop(0.5, '#ffb633ad')
    grad.addColorStop(1, '#ffeb91f5')
    p.fillStyle = grad
    const base = (a) => {
      const d = length * a
      const drift = drop * (1 - Math.exp(-a * 3)) + size * 0.041 * Math.sin(a * 7 - t * 1.35) * a
      return y + slope * d * Math.exp(-d / bend) + drift * smooth(d / (bend * 1.45))
    }
    const steps = strands.length - 1
    for (let i = 0; i < 5; i++) {
      const width = i === 0 ? size * 0.049 : i === 1 ? size * 0.014 : 1.7 + size * 0.003
      p.beginPath()
      for (let j = 0; j <= steps; j++) {
        const a = (j / steps) ** 2
        const fan = size * (0.018 + a * 0.075) * smooth((length * a) / bend)
        strands[j] = base(a) + fan * Math.sin(t * 1.4 - i * 1.3 - a * 5)
        p.lineTo(x - length * a, strands[j] - width * 0.5 * (1 - a))
      }
      for (let j = steps; j >= 0; j--) {
        const a = (j / steps) ** 2
        p.lineTo(x - length * a, strands[j] + width * 0.5 * (1 - a))
      }
      p.globalAlpha = i === 0 ? 0.16 : i === 1 ? 0.51 : 0.98
      p.fill()
    }
    for (const f of glitter) {
      const a = (f.x + t * (0.24 + f.s * 0.24)) % 1
      const u = x - length * a
      const spread = size * (0.081 + 0.51 * a) * smooth((length * a) / bend)
      const v = base(a) + (f.y + Math.sin(f.phase + t * 1.8) * 0.16) * spread
      const glow = 0.5 + 0.5 * Math.sin(t * 4 + f.phase)
      const r = (f.s > 0.87 ? size * 0.06 : size * 0.023) * (0.32 + glow * 0.84)
      dot(u, v, Math.max(3, r), (1 - a) * (0.45 + glow), f.s > 0.87 ? 2 : f.s > 0.48 ? 0 : 1)
    }
    const flare = Math.max(10, size * 0.079) * (1 + 0.085 * Math.sin(t * 6))
    dot(x, y, flare * 1.8, 0.56, 0)
    dot(x, y, flare, 1, 2)
    if (near > 0) dot(x, y, size * 0.74, near, 8)
    p.globalCompositeOperation = 'source-over'
  }
  function draw(t, dt, state) {
    p.clearRect(0, 0, w, h)
    const unit = clamp(h / 850, 0.68, 1.45)
    wind += dt * (state.mode === 'run' ? 0.145 : 0.02)
    lastSnow += dt
    for (const f of flakes) {
      const z = f.layer
      const x =
        ((((f.x + Math.sin(t * 0.66 + f.size * 46) * 0.013 - wind * (0.36 + z * 0.74)) % 1) + 1) % 1) * w
      const y = ((f.y + lastSnow * (0.026 + 0.032 * z + f.size * 0.028)) % 1) * h
      if (z === 2) {
        dot(x, y, (f.size * 21 + 8) * unit, 0.19 + f.size * 0.35, 7)
      } else {
        p.globalAlpha = (0.24 + f.size * 0.6) * (z === 0 ? 0.67 : 1)
        p.fillStyle = '#f6fdff'
        p.beginPath()
        p.arc(x, y, (0.51 + z * 0.52 + f.size * 0.88) * unit, 0, Math.PI * 2)
        p.fill()
      }
    }
    if (state.trail && state.trail.surge < 0.5) trail(t, state.trail)
    surge(t, dt, w, h, state.trail, state.reduce)
    if (state.mode !== 'run' && state.mode !== 'crash') pickups.length = 0
    for (const hit of pickups) {
      hit.age += dt
      drawPickup(p, dot, hit, w, h, state.reduce)
    }
    while (pickups[0]?.age >= 0.9) pickups.shift()
    if (state.mode === 'finale' && t > lastFire) {
      lastFire = t + 0.53 + rand() * 0.48
      burst(
        (rand() < 0.5 ? 0.14 : 0.86) * w + (rand() - 0.5) * w * 0.15,
        h * (0.12 + rand() * 0.36),
        95,
        'fire',
      )
    }
    for (const q of pool) {
      if (q.life <= 0) continue
      q.life -= dt
      const a = clamp(q.life / q.max, 0, 1)
      if (q.type === 'paper') {
        q.x += dt * 70 * Math.sin(t * 3 + q.dx)
        q.y += q.dy * dt
        p.globalAlpha = clamp(a * 3, 0, 1)
        p.fillStyle = ['#e73145', '#ffb332', '#fef1a8', '#00d399', '#ad4dd9', '#3489ff', '#eb6e95'][
          q.color
        ]
        p.fillRect(q.x, q.y, q.size * Math.cos(t * 7 + q.dx), q.size * 0.66)
      } else {
        const fire = q.type === 'fire'
        if (fire) {
          p.globalAlpha = a * 0.72
          p.strokeStyle = ['#fff2a1', '#fff887', '#ff8099', '#ffe7db', '#ff508c', '#38fffb'][q.color]
          p.lineWidth = 1.5
          p.beginPath()
          p.moveTo(q.x, q.y)
          p.lineTo(q.x - q.dx * 0.084 * a, q.y - q.dy * 0.084 * a)
          p.stroke()
          q.dx *= Math.exp(-1.22 * dt)
          q.dy *= Math.exp(-1.22 * dt)
        }
        q.x += q.dx * dt
        q.y += q.dy * dt
        q.dy += dt * h * (q.type === 'snow' ? 0.88 : 0.129)
        dot(q.x, q.y, q.size * (a + 0.4), a * 1.42, q.color)
      }
    }
    if (state.impact > 0) {
      p.fillStyle = '#fffade'
      p.globalAlpha = state.impact * 0.44
      p.fillRect(0, 0, w, h)
    }
    if (state.bank) {
      const { x, y, r, stars } = state.bank
      p.globalAlpha = 1
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * Math.PI
        const u = x + r * Math.cos(a) * 1.46,
          v = y + r * (0.67 - 0.46 * Math.sin(a))
        const g = p.createLinearGradient(u, v - r * 0.48, u, v + r)
        g.addColorStop(0, '#fff')
        g.addColorStop(1, '#8ba9ed')
        p.fillStyle = g
        p.beginPath()
        p.arc(u, v, r * (0.57 + 0.064 * Math.sin(i * 15)), 0, Math.PI * 2)
        p.fill()
      }
      if (stars)
        for (let i = 0; i < 6; i++)
          dot(
            x + Math.sin(t * 7 + i * 1.048) * r,
            y - r * 0.73 + Math.cos(t * 7 + i * 1.048) * r * 0.24,
            r * 0.75,
            1,
            2,
          )
    }
    p.globalAlpha = 1
  }
  function clear() {
    pickups.length = 0
    for (const q of pool) q.life = 0
  }
  return { resize, draw, burst, collect, clear }
}

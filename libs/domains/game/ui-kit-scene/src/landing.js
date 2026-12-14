import { smooth } from '@sleigh/util-math'
import { seeded } from './sky.js'

const { PI, sin, cos, exp } = Math
const random = seeded(224)
const spray = Array.from({ length: 64 }, (_, i) => ({
  side: i % 2 ? 1 : -1,
  angle: random() * 2 * PI,
  speed: 0.39 + 0.61 * random(),
  rise: 0.26 + random() * 0.74,
  size: 0.016 + 0.061 * random() ** 2,
}))

function crystal(p, x, y, angle, size, ice) {
  p.save()
  p.translate(x, y)
  p.rotate(angle)
  p.scale(size, size)
  p.fillStyle = ice ? '#92ddff' : '#ffc669'
  p.beginPath()
  p.moveTo(0, -1.7)
  p.lineTo(-0.74, 0)
  p.lineTo(0.23, 1)
  p.lineTo(0.67, -0.29)
  p.fill()
  p.fillStyle = '#fffdf5'
  p.beginPath()
  p.moveTo(0, -1.7)
  p.lineTo(-0.74, 0)
  p.lineTo(0.23, 1)
  p.fill()
  p.restore()
}

function impact(p, dot, age, kind, reduce) {
  if (kind === 'ground' || age > 0.76) return
  const ice = kind === 'ice'
  const sky = kind === 'sky'
  const flare = smooth(1 - age / 0.41)
  const glow = sky ? 5 : ice ? 8 : 0
  dot(0, 0, reduce ? 1.28 : 2.16, flare * 0.63, glow)
  if (reduce) return
  const wave = 1 - exp(-age * 6.7)
  p.globalAlpha = 0.86 * flare
  p.lineWidth = 0.009 + flare * 0.038
  p.strokeStyle = ice ? '#c1faff' : sky ? '#89ffe9' : '#fff1aa'
  p.beginPath()
  p.ellipse(0, 0, 0.09 + 1.49 * wave, 0.07 + (sky ? 0.28 : 0.91) * wave, -0.11, 0, 2 * PI)
  p.stroke()
  const up = sky ? -0.61 : ice ? -0.29 : 1.55
  for (let i = 0; i < 30; i++) {
    const { angle, speed, size, rise } = spray[i]
    const t = age / (0.32 + speed * 0.44)
    if (t >= 1) continue
    const alpha = smooth((1 - t) * 2.1)
    const x = cos(angle) * speed * wave * 2.16 - age * 0.77
    const y = wave * (0.88 * sin(angle) - up * rise) + 2.91 * age * age
    if (!sky && i % 3 === 0) {
      p.globalAlpha = alpha
      crystal(p, x, y, angle + age * 6, 1.71 * size, ice)
    } else {
      dot(x, y, (sky ? 5.3 : 3.9) * size, alpha, i % 3 ? 7 : glow)
    }
  }
}

function descent(dot, { age, landed, heroX, heroY, r }) {
  const fall = smooth(age * 5) * smooth(-landed * 7)
  if (!fall) return
  for (let i = 0; i < 14; i++) {
    const { side, speed, rise } = spray[i]
    const t = (age * 2.6 + rise) % 1
    const x = heroX + side * r * (0.28 + 1.12 * speed)
    const y = heroY - r * (0.42 + 1.52 * t)
    dot(x, y, r * (0.18 + 0.23 * speed), fall * sin(PI * t), i % 4 ? 7 : 2)
  }
}

function eaves(p, dot, depth) {
  const opacity = p.globalAlpha
  const lip = 1.18
  p.fillStyle = '#522c37'
  p.fillRect(-2.87, lip, 5.74, depth)
  p.fillStyle = '#311e31'
  for (let x = -2.7; x < 2.8; x += 0.41) p.fillRect(x, lip, 0.045, depth)
  const windows = p.createLinearGradient(0, 1.95, 0, 2.94)
  windows.addColorStop(0, '#ffb253')
  windows.addColorStop(1, '#fff3ac')
  for (let i = -1; i < 2; i++) {
    const x = 1.81 * i
    p.fillStyle = '#2c1f33'
    p.fillRect(x - 0.55, 1.81, 1.1, 1.36)
    p.fillStyle = windows
    for (const dx of [-0.4, 0.045]) {
      p.fillRect(x + dx, 1.94, 0.355, 0.46)
      p.fillRect(x + dx, 2.47, 0.355, 0.54)
    }
    p.fillStyle = '#af644d'
    p.fillRect(x - 0.61, 3.08, 1.22, 0.09)
  }
  p.fillStyle = '#19223e'
  p.fillRect(-3.17, 1.02, 6.34, 0.53)
  p.fillStyle = '#63384a'
  p.fillRect(-3.09, 1.49, 6.18, 0.094)
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.369
    const radius = 0.056 + 0.032 * cos(i * 3.8)
    p.beginPath()
    p.moveTo(x - radius, 0.98)
    p.lineTo(x + radius, 0.98)
    p.lineTo(x, 1.34 + 0.22 * sin(5.1 * i))
    p.fillStyle = '#abd8f4'
    p.fill()
    dot(x + 0.12, 1.55, 0.47, 0.68 * opacity, i % 3 ? 0 : 5)
    dot(x + 0.12, 1.55, 0.17, opacity, 3)
  }
}

function bank(p, dot, depth, time, reduce) {
  const opacity = p.globalAlpha
  const swell = reduce ? 0 : 0.19 * sin(19 * time) * exp(-5 * time)
  const crest = -0.18 - swell
  eaves(p, dot, depth)
  p.globalAlpha = opacity
  const blue = p.createLinearGradient(0, crest, 0, 1.3)
  blue.addColorStop(0, '#fff4d8')
  blue.addColorStop(0.26, '#fcffff')
  blue.addColorStop(0.65, '#b8d7f0')
  blue.addColorStop(0.91, '#87a8d1')
  blue.addColorStop(1, '#6585be')
  p.fillStyle = blue
  p.beginPath()
  p.moveTo(-3.15, 1.12)
  p.bezierCurveTo(-3.53, 1.02, -3.32, 0.57, -3, 0.54)
  p.bezierCurveTo(-2.91, 0.25, -2.73, 0.19, -2.35, 0.26)
  p.bezierCurveTo(-2.33, 0.09, -2.11, -0.03, -1.88, 0.06)
  p.bezierCurveTo(-1.83, crest, -1.58, crest - 0.09, -1.44, crest + 0.05)
  p.bezierCurveTo(-1.31, crest + 0.06, -1.23, 0.02, -1.22, 0.07)
  p.bezierCurveTo(-0.88, 0.24, -0.59, 0.05, -0.28, 0.1)
  p.bezierCurveTo(0.21, -0.09, 0.41, 0.29, 0.91, 0.16)
  p.bezierCurveTo(1.05, 0.05, 1.18, 0.19, 1.38, 0.13)
  p.bezierCurveTo(1.52, crest, 1.84, crest - 0.13, 1.94, 0.05)
  p.bezierCurveTo(2.15, -0.01, 2.38, 0.18, 2.38, 0.35)
  p.bezierCurveTo(2.72, 0.29, 2.88, 0.36, 2.95, 0.55)
  p.bezierCurveTo(3.41, 0.56, 3.53, 1.11, 3.15, 1.12)
  for (let i = 0; i < 14; i++) {
    const x = 3.15 - i * 0.45
    p.quadraticCurveTo(x - 0.28, 1.32 + 0.21 * cos(i * 2.39), x - 0.45, 1.12)
  }
  p.fill()
  p.clip()
  for (const [x, y, rx, ry] of [
    [-2.4, 0.65, 1.1, 0.51],
    [2.4, 0.65, 1.32, 0.45],
    [-1.76, 0.49, 0.64, 0.64],
    [1.73, 0.3, 0.62, 0.56],
    [-0.37, 1.1, 2.04, 0.83],
    [1.38, 1.05, 1.22, 0.59],
  ]) {
    const g = p.createRadialGradient(x, y - ry, 0, x, y - ry, ry * 1.53)
    g.addColorStop(0, '#fffef1')
    g.addColorStop(0.45, '#ecfaffc4')
    g.addColorStop(1, '#76a1ce00')
    p.fillStyle = g
    p.beginPath()
    p.ellipse(x, y, rx, ry, -0.05, 0, 2 * PI)
    p.fill()
  }
  p.fillStyle = '#fcffffd9'
  p.beginPath()
  for (const { side, speed, rise, size } of spray) {
    const x = side * (speed - 0.39) * 5.2
    const y = (rise - 0.26) * 1.4
    p.moveTo(x, y)
    p.arc(x, y, size * 0.45, 0, 2 * PI)
  }
  p.fill()
  for (let i = 0; i < 10; i++) {
    const x = -2.92 + 0.64 * i
    const shine = reduce ? 0.7 : 0.65 + 0.32 * sin(4.5 * time + i * 9.1)
    dot(x, 0.68 + 0.27 * sin(i * 8), 0.21 + 0.15 * shine, shine * opacity, 3)
  }
}

function powder(p, dot, time) {
  if (time > 0.96) return
  const spread = 1 - exp(-6 * time)
  for (let i = 0; i < spray.length; i++) {
    const { side, rise, speed, size, angle } = spray[i]
    const life = time / (0.4 + 0.56 * rise)
    if (life >= 1) continue
    const alpha = smooth((1 - life) * 2.4)
    const x = side * (0.42 + speed * 0.92 + spread * (0.25 + 1.66 * speed))
    if (i < 20) {
      const y = -0.67 * rise * spread - 0.24 * life
      dot(x, y, 0.51 + spread * speed * 1.29, alpha * 0.66, i % 4 ? 7 : 8)
    } else {
      const y = -0.02 - 6.85 * time * rise + 7.8 * time * time
      p.fillStyle = i % 3 ? '#ffffff' : '#cbecff'
      p.globalAlpha = alpha
      p.beginPath()
      p.ellipse(x, y, size * 0.82, size * 1.24, angle + 6 * time, 0, 2 * PI)
      p.fill()
      if (i % 5 === 0) dot(x, y, size * 6, alpha, 7)
    }
  }
}

function stars(p, dot, time) {
  const fade = smooth((time - 0.17) * 5)
  if (!fade) return
  const turn = time * 3.35
  p.strokeStyle = '#ffe494'
  p.lineWidth = 0.019
  for (let i = 0; i < 3; i++) {
    const angle = turn + (2 * i * PI) / 3
    const x = -0.65 + 0.72 * cos(angle)
    const y = -1.17 + 0.13 * sin(angle)
    const depth = 1 + 0.22 * sin(angle)
    p.globalAlpha = 0.65 * fade
    p.beginPath()
    p.ellipse(-0.65, -1.17, 0.72, 0.13, 0, angle - 1.38, angle - 0.17)
    p.stroke()
    dot(x, y, 0.61 * depth, fade, 1)
    dot(x, y, 0.33 * depth, fade, 3)
  }
}

export function drawLanding(p, dot, state, reduce, height) {
  const { age, landed, kind, contactX, contactY, x, y, r } = state
  p.save()
  if (landed < 0 && !reduce) descent(dot, state)
  p.translate(contactX, contactY)
  p.scale(r, r)
  impact(p, dot, age, kind, reduce)
  p.restore()
  if (landed < -0.2) return
  p.save()
  p.translate(x, y)
  p.scale(r, r)
  const depth = (height - y) / r
  p.save()
  p.globalAlpha = reduce ? smooth((landed + 0.2) * 5) : 1
  if (!reduce && landed < 0) p.translate(0, (depth + 0.33) * smooth(-landed * 5))
  bank(p, dot, depth, Math.max(0, landed), reduce)
  p.restore()
  if (!reduce && landed >= 0) {
    powder(p, dot, landed)
    p.translate((state.heroX - x) / r, 0)
    stars(p, dot, landed)
  }
  p.restore()
}

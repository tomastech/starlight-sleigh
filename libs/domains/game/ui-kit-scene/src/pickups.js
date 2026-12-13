import { clamp, smooth } from '@sleigh/util-math'

const tau = Math.PI * 2
const gold = ['#fff8ae', '#ffb522', '#c65205']
const ruby = ['#ffd4cb', '#ff3867', '#a40747']
const ice = ['#e1ffff', '#51faff', '#057dbe']

function star(p, x, y, radius, angle, colors) {
  p.save()
  p.translate(x, y)
  p.rotate(angle)
  p.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.46 : radius
    p.lineTo(r * Math.sin((i * tau) / 10), -r * Math.cos((i * tau) / 10))
  }
  p.closePath()
  p.lineJoin = 'round'
  p.lineWidth = radius * 0.24
  p.strokeStyle = colors[2]
  p.stroke()
  p.fillStyle = colors[1]
  p.fill()
  p.fillStyle = colors[0]
  for (let i = 0; i < 5; i++) {
    p.beginPath()
    p.moveTo(0, 0)
    p.lineTo(0, -radius)
    p.lineTo(radius * 0.27, -radius * 0.37)
    p.fill()
    p.rotate(tau / 5)
  }
  p.restore()
}

function rays(p, age, size, palette, phase) {
  const progress = age / 0.39
  if (progress >= 1) return
  const wave = 1 - (1 - progress) ** 3
  p.save()
  p.rotate(phase)
  for (let i = 0; i < 18; i++) {
    const distance = size * (0.74 + 0.24 * Math.sin(i * 8)) * (0.35 + wave)
    const width = size * (i % 3 ? 0.025 : 0.061) * (1 - progress)
    const base = distance * wave
    p.globalAlpha = (1 - progress) ** 1.4
    p.fillStyle = i % 3 ? palette[1] : '#fff8c5'
    p.beginPath()
    p.moveTo(base, 0)
    p.lineTo(base + (distance - base) * 0.65, -width)
    p.lineTo(distance, 0)
    p.lineTo(base + (distance - base) * 0.65, width)
    p.fill()
    p.rotate(tau / 18)
  }
  p.globalAlpha = (1 - progress) * 0.86
  p.lineWidth = size * (0.012 + 0.048 * (1 - wave))
  p.strokeStyle = palette[0]
  p.beginPath()
  p.arc(0, 0, size * (0.16 + wave * 0.85), 0, tau)
  p.stroke()
  p.restore()
}

function reward(p, hit, size, palette, reduce, w, h) {
  const { age, points } = hit
  const pop = reduce ? 1 : 0.68 + 0.55 * smooth(age / 0.13) - 0.23 * smooth((age - 0.13) / 0.14)
  const lift = reduce ? 0.65 : 0.29 + 0.42 * (1 - Math.exp(-age * 11)) + age * 0.53
  const font = clamp(size * 0.39, 23, 50)
  const left = w * 0.5 - Math.max(92, Math.min(w, h) * 0.16) - font
  const high = hit.y * h < size * 1.25 + Math.max(168, h * 0.29)
  const shift = high ? Math.min(0, left - hit.x * w) : 0
  const below = hit.y * h < size * 1.25 + font * 2 || shift < -size * 0.85
  p.translate(below ? 0 : shift, (below ? 1 : -1) * size * lift)
  p.scale(pop, pop)
  p.globalAlpha = smooth((0.9 - age) / 0.24)
  p.lineJoin = 'round'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.font = '800 ' + font + 'px Nunito, sans-serif'
  const fill = p.createLinearGradient(0, -font * 0.3, 0, font * 0.34)
  fill.addColorStop(0, '#ffffff')
  fill.addColorStop(0.5, palette[0])
  fill.addColorStop(1, palette[1])
  p.strokeStyle = '#291332'
  p.lineWidth = font * 0.19
  p.strokeText('+' + points, 0, font * 0.05)
  p.strokeStyle = palette[2]
  p.lineWidth = font * 0.1
  p.strokeText('+' + points, 0, 0)
  p.fillStyle = fill
  p.fillText('+' + points, 0, 0)
}

export function drawPickup(p, dot, hit, w, h, reduce) {
  const { age, ornament, phase } = hit
  const size = clamp(Math.min(h * 0.15, w * 0.19), 53, 170) * (ornament ? 1.15 : 1)
  const palette = ornament ? ruby : gold
  p.save()
  p.translate(hit.x * w, hit.y * h)
  if (!reduce) {
    rays(p, age, size, palette, phase)
    const flash = Math.max(0, 1 - age / 0.24)
    dot(0, 0, size * 1.48, flash, ornament ? 4 : 0)
    dot(0, 0, size * flash, flash, 3)
  }
  const count = reduce ? 7 : ornament ? 56 : 44
  for (let i = 0; i < count; i++) {
    const a = (reduce ? (i * tau) / count : i * 2.17) + phase
    const t = age / (0.68 + 0.21 * Math.sin(i * 7 + phase))
    if (t >= 1) continue
    const reach = 1.04 + 0.38 * Math.cos(i * 3.68 + phase)
    const r = size * (reduce ? 0.45 : (1 - Math.exp(-t * 5)) * reach)
    const x = r * Math.cos(a) - (reduce ? 0 : size * t * 0.42)
    const y = r * Math.sin(a) + (reduce ? 0 : size * t * (t * 0.96 - 0.38))
    const fade = smooth((1 - t) * 2)
    const color = ornament && i % 3 ? 4 : 1
    if (reduce || i % 4 === 0) {
      const radius = size * (i % 3 ? 0.106 : 0.151) * (reduce ? 0.72 : smooth(t * 8) * (1 - t * 0.62))
      dot(x, y, radius * 4.7, fade * 0.75, color)
      p.globalAlpha = fade
      star(
        p,
        x,
        y,
        radius,
        reduce ? a : a + t * (i % 3 ? 4 : -5),
        color === 4 ? ruby : i % 5 ? gold : ice,
      )
    } else {
      if (i % 3 && t < 0.55) {
        const tail = size * (0.55 - t) ** 2 * reach
        p.globalAlpha = fade * 0.86
        p.lineWidth = size * (0.55 - t) * 0.045
        p.strokeStyle = color === 4 ? ruby[1] : gold[0]
        p.beginPath()
        p.moveTo(x, y)
        p.lineTo(x - tail * Math.cos(a), y - tail * Math.sin(a))
        p.stroke()
      }
      const twinkle = 0.75 + 0.25 * Math.sin(24 * t + a)
      dot(x, y, size * (i % 3 ? 0.105 : 0.29) * twinkle, fade, i % 3 ? color : 3)
    }
  }
  reward(p, hit, size, palette, reduce, w, h)
  p.restore()
}

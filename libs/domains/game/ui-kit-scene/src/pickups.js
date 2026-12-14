import { clamp, smooth } from '@sleigh/util-math'

const tau = Math.PI * 2
const gold = ['#fff2b6', '#ffbf52', '#a74f1b', '#ffc759']
const ruby = ['#ffb29c', '#df3438', '#8e1c2a', '#fc8063']
const ice = ['#f5fff3', '#a4e0ce', '#457772']
const frost = ['#edffff', '#69e9ff', '#124e75', '#62f0ff']
const biscuit = ['#fff1c8', '#f79847', '#702d24', '#ff994a']
const emerald = ['#fff59d', '#ffc52e', '#06604d', '#ffbc23']
const sprinkles = ['#ed1941', '#fff4ce', '#00b38a', '#fffdf8']

function star(p, x, y, radius, angle, colors, jewel = false) {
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
  p.lineWidth = radius * 0.13
  p.strokeStyle = colors[2]
  p.stroke()
  const enamel = p.createLinearGradient(0, -radius, 0, radius)
  enamel.addColorStop(0, colors[0])
  enamel.addColorStop(0.52, colors[1])
  enamel.addColorStop(1, colors[2])
  p.fillStyle = enamel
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
  if (jewel) {
    p.beginPath()
    p.arc(0, 0, radius * 0.32, 0, tau)
    p.fillStyle = '#008b68'
    p.fill()
    p.lineWidth = radius * 0.08
    p.strokeStyle = '#fff6a2'
    p.stroke()
    p.beginPath()
    p.arc(-radius * 0.087, -radius * 0.105, radius * 0.12, 0, tau)
    p.fillStyle = '#a4fff3'
    p.fill()
  }
  p.restore()
}

function snowflake(p, x, y, radius, angle) {
  p.save()
  p.translate(x, y)
  p.rotate(angle)
  p.scale(radius, radius)
  p.lineCap = 'round'
  p.beginPath()
  for (let i = 0; i < 6; i++) {
    p.moveTo(0, 0)
    p.lineTo(0, -1)
    p.moveTo(-0.25, -0.78)
    p.lineTo(0, -0.52)
    p.lineTo(0.25, -0.78)
    p.rotate(tau / 6)
  }
  p.lineWidth = 0.24
  p.strokeStyle = '#117598'
  p.stroke()
  p.lineWidth = 0.14
  p.strokeStyle = '#acffff'
  p.stroke()
  p.beginPath()
  p.arc(0, 0, 0.31, 0, tau)
  p.fillStyle = '#ffffff'
  p.fill()
  p.restore()
}

function heart(p) {
  p.beginPath()
  p.moveTo(0, 0.91)
  p.bezierCurveTo(-1.96, -0.38, -0.52, -1.42, 0, -0.56)
  p.bezierCurveTo(0.52, -1.42, 1.96, -0.38, 0, 0.91)
  p.closePath()
}

function cookie(p, x, y, radius, angle) {
  p.save()
  p.translate(x, y)
  p.rotate(angle)
  p.scale(radius, radius)
  heart(p)
  p.lineJoin = 'round'
  p.strokeStyle = biscuit[2]
  p.lineWidth = 0.22
  p.stroke()
  p.fillStyle = '#d87629'
  p.fill()
  p.scale(0.65, 0.65)
  heart(p)
  p.fillStyle = ruby[1]
  p.fill()
  p.strokeStyle = '#fffbe3'
  p.stroke()
  p.restore()
}

const treats = {
  snowflake: { palette: frost, brush: 5, count: 6, icon: snowflake },
  gingerbread: { palette: biscuit, brush: 0, count: 7, icon: cookie },
  star: { palette: emerald, brush: 2, count: 5, icon: star },
}

function celebrate(p, dot, hit, size, reduce, treat) {
  const { age, phase, pickup } = hit
  const { palette, count, brush, icon } = treat
  const jewel = pickup === 'star'
  const crumbs = pickup === 'gingerbread'
  const turn = jewel ? -tau * 0.15 : phase
  if (!reduce) {
    const flash = Math.max(0, 1 - age / 0.26)
    dot(0, 0, size * 1.47, 0.82 * flash, brush)
    dot(0, 0, size * flash, 0.8 * flash, jewel ? 5 : 3)
    rays(p, age, size, palette, turn)
  }
  for (let i = 0; i < count; i++) {
    const heading = turn + (i * tau) / count
    for (let j = reduce ? 0 : 6; j >= 0; j--) {
      const seed = i * 7.3 + j * 2.71 + phase
      const t = age / (j ? 0.65 + 0.2 * Math.sin(seed) : 0.87)
      if (t >= 1) continue
      const fade = smooth((1 - t) * 2.2)
      const reach = 1 - Math.exp(-5 * t)
      const drift = crumbs ? 1.6 * t * t - 0.59 * t : jewel ? -0.34 * t : 0.63 * t * t
      const sweep = jewel ? 1.48 * t : crumbs ? 0 : -0.33 * t
      const angle = heading + (reduce ? 0 : sweep + j * 0.084 * Math.sin(seed))
      const r = size * (reduce ? 0.59 : reach * (j ? 0.85 + 0.39 * Math.sin(seed) : 0.92))
      const x = r * Math.cos(angle) - (reduce ? 0 : 0.28 * size * t)
      const y = r * Math.sin(angle) + (reduce ? 0 : size * drift)
      if (!j) {
        const radius = size * (jewel ? 0.19 : 0.147) * (reduce ? 0.78 : smooth(t * 7) * (1 - 0.46 * t))
        dot(x, y, radius * 4.4, fade * 0.6, jewel ? 5 : brush)
        p.globalAlpha = fade
        icon(p, x, y, radius, reduce ? 0 : jewel ? sweep : Math.sin(seed) * t * 5, gold, jewel)
      } else if (crumbs && j % 3) {
        const length = size * 0.05 * (1 - t * 0.54)
        const tilt = seed + t * 8
        p.globalAlpha = fade
        p.beginPath()
        p.moveTo(x, y)
        p.lineTo(x + Math.cos(tilt) * length, y + Math.sin(tilt) * length)
        p.lineCap = 'round'
        p.strokeStyle = sprinkles[(i + j) % 4]
        p.lineWidth = length * 0.66
        p.stroke()
      } else {
        const spark = j % 3 === 0
        const width = size * (spark ? 0.26 : 0.135) * (0.8 + 0.2 * Math.cos(seed + t * 28))
        dot(x, y, width, fade, spark ? 3 : jewel ? 5 : brush)
      }
    }
  }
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
    p.globalAlpha = (1 - progress) ** 1.4 * 0.76
    p.fillStyle = i % 3 ? palette[1] : '#fff8c5'
    p.beginPath()
    p.moveTo(base, 0)
    p.lineTo(base + (distance - base) * 0.65, -width)
    p.lineTo(distance, 0)
    p.lineTo(base + (distance - base) * 0.65, width)
    p.fill()
    p.rotate(tau / 18)
  }
  p.globalAlpha = (1 - progress) * 0.6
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
  const gap = treats[hit.pickup] ? (reduce ? 0.34 : 0.48) : 0
  const lift = gap + (reduce ? 0.74 : 0.29 + 0.42 * (1 - Math.exp(-age * 11)) + age * 0.53)
  const font = clamp(size * 0.39, 23, 50)
  const left = w * 0.5 - Math.max(92, Math.min(w, h) * 0.16) - font
  const high = hit.y * h < size * (1.25 + gap) + Math.max(168, h * 0.29)
  const shift = high ? Math.min(0, left - hit.x * w) : 0
  const below = hit.y * h < size * (1.25 + gap) + font * 2 || shift < -size * 0.85
  const edge = font * pop * (points > 9 ? 1.15 : 0.85)
  const x = clamp(hit.x * w + (below ? 0 : shift), edge, w - edge)
  const y = clamp(hit.y * h + (below ? 1 : -1) * size * lift, font, h - font)
  p.translate(x - hit.x * w, y - hit.y * h)
  p.scale(pop, pop)
  p.globalAlpha = smooth((0.9 - age) / 0.24)
  p.lineJoin = 'round'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.direction = 'ltr'
  p.font = '800 ' + font + 'px Cinzel, Georgia, serif'
  const fill = p.createLinearGradient(0, -font * 0.3, 0, font * 0.34)
  fill.addColorStop(0, '#fffdf0')
  fill.addColorStop(0.46, '#fff4cc')
  fill.addColorStop(0.53, palette[0])
  fill.addColorStop(1, palette[3])
  p.shadowColor = '#10142ce0'
  p.shadowBlur = font * 0.19
  p.strokeStyle = '#221d31'
  p.lineWidth = font * 0.128
  p.strokeText('+' + points, 0, font * 0.043)
  p.shadowBlur = 0
  p.shadowColor = 'transparent'
  p.strokeStyle = palette[2]
  p.lineWidth = font * 0.083
  p.strokeText('+' + points, 0, 0)
  p.fillStyle = fill
  p.fillText('+' + points, 0, 0)
}

export function drawPickup(p, dot, hit, w, h, reduce) {
  const { age, pickup, phase } = hit
  const ornament = pickup === 'ornament'
  const size = clamp(Math.min(h * 0.15, w * 0.19), 53, 170) * (ornament ? 1.15 : 1)
  const treat = treats[pickup]
  const palette = treat?.palette ?? (ornament ? ruby : gold)
  p.save()
  p.translate(hit.x * w, hit.y * h)
  p.save()
  if (hit.drift && !reduce) {
    const drift = 1 - Math.exp(-age * 11)
    p.translate(size * drift * 0.31, size * drift * hit.drift * 0.72)
    p.scale(0.48, 0.48)
  }
  if (treat) celebrate(p, dot, hit, size, reduce, treat)
  else scatterStars(p, dot, age, size, phase, palette, ornament, reduce)
  p.restore()
  reward(p, hit, size, palette, reduce, w, h)
  p.restore()
}

function scatterStars(p, dot, age, size, phase, palette, ornament, reduce) {
  if (!reduce) {
    rays(p, age, size, palette, phase)
    const flash = Math.max(0, 1 - age / 0.24)
    dot(0, 0, size * 1.24, flash * 0.76, ornament ? 4 : 0)
    dot(0, 0, size * flash, flash * 0.83, 3)
  }
  const count = reduce ? 7 : ornament ? 56 : 44
  for (let i = 0; i < count; i++) {
    const a = (reduce ? (i * tau) / count : i * 2.17) + phase
    const t = age / (0.68 + 0.21 * Math.sin(i * 7 + phase))
    if (t >= 1) continue
    const reach = 1.04 + 0.38 * Math.cos(i * 3.68 + phase)
    const r = size * (reduce ? 0.48 : (1 - Math.exp(-t * 5)) * reach)
    const x = r * Math.cos(a) - (reduce ? 0 : size * t * 0.42)
    const y = r * Math.sin(a) + (reduce ? 0 : size * t * (t * 0.96 - 0.38))
    const fade = smooth((1 - t) * 2)
    const color = ornament && i % 3 ? 4 : 1
    if (reduce || i % 4 === 0) {
      const radius = size * (i % 3 ? 0.106 : 0.151) * (reduce ? 0.78 : smooth(t * 8) * (1 - t * 0.62))
      dot(x, y, radius * 4.7, fade * 0.53, color)
      p.globalAlpha = fade
      star(
        p,
        x,
        y,
        radius,
        reduce ? a : a + t * (i % 3 ? 4 : -5),
        color === 4 ? ruby : reduce || i % 5 ? gold : ice,
      )
    } else {
      if (i % 3 && t < 0.55) {
        const tail = size * (0.55 - t) ** 2 * reach
        p.globalAlpha = fade * 0.86
        p.lineWidth = size * (0.55 - t) * 0.045
        p.strokeStyle = color === 4 ? ruby[0] : gold[0]
        p.beginPath()
        p.moveTo(x, y)
        p.lineTo(x - tail * Math.cos(a), y - tail * Math.sin(a))
        p.stroke()
      }
      const twinkle = 0.75 + 0.25 * Math.sin(24 * t + a)
      dot(x, y, size * (i % 3 ? 0.105 : 0.29) * twinkle, fade, i % 3 ? color : 3)
    }
  }
}

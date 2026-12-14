import { mix, smooth } from '@sleigh/util-math'

const colors = ['#ec7977', '#ffcc63', '#80d8ba']
const glints = ['#ffd4af', '#fff4bd', '#e0fff3']
const widths = [0.155, 0.041, 0.009]
const opacity = [0.115, 0.92, 0.71]
const steps = 48

function wind(p, dot, glitter, t, w, h, power, pulse) {
  const scale = Math.min(h, w * 1.3)
  for (let i = 0; i < 38; i++) {
    const f = glitter[i]
    const u = (f.x + t * (0.68 + f.s * 0.94)) % 1
    const speed = f.s + pulse * 0.74
    const length = scale * (0.043 + speed * 0.16)
    const x = w - (w + length) * u
    const side = i % 2 ? 1 : -1
    const y = h * (0.5 + side * (0.19 + 0.28 * (f.y + 0.5) + 0.08 * u))
    const width = ((0.55 + speed * 1.35) * scale) / 680
    const alpha = power * (0.23 + speed * 0.26) * Math.sin(Math.PI * u)
    p.globalAlpha = alpha
    p.fillStyle = i % 3 ? '#ffebbc' : colors[i % 5 ? 2 : 0]
    p.beginPath()
    p.moveTo(x, y - width)
    p.lineTo(x + length, y - (side * 0.08 * h * length) / (w + length))
    p.lineTo(x, y + width)
    p.fill()
    dot(x, y, width * 9, alpha * 1.5, i % 4 ? 3 : 5)
  }
}

export function createSurge(p, dot, glitter) {
  const path = new Float32Array(steps + 1)
  const edge = new Float32Array(steps + 1)
  let height = 0
  return function draw(t, dt, w, h, trail, reduce) {
    if (!trail?.surge) {
      height = 0
      return
    }
    const { x, y, size, slope, surge } = trail
    const power = smooth(surge / 0.5)
    const pulse = reduce ? 0 : smooth((surge - 4.38) / 0.62)
    const length = Math.max(1, Math.min(x * 1.15, size * 5.2))
    if (height !== h || reduce) path.fill(y)
    height = h
    const travel = dt * steps * Math.max(1.94, 330 / length)
    for (let i = steps; i > 0; i--) {
      const index = i - travel
      const j = Math.floor(index)
      path[i] =
        index < 0 ? mix(y, path[0], i / travel) : mix(path[j], path[Math.min(j + 1, steps)], index - j)
    }
    path[0] = y
    const phase = reduce ? 0 : t * 9.8
    const spread = size * (reduce ? 0.16 : 0.32 + pulse * 0.19)
    p.save()
    for (let band = 0; band < 3; band++) {
      for (let layer = 0; layer < 3; layer++) {
        const tint = layer === 2 ? glints[band] : colors[band]
        const paint = p.createLinearGradient(x - length, 0, x, 0)
        paint.addColorStop(0, tint + '00')
        paint.addColorStop(0.46, tint + 'd0')
        paint.addColorStop(0.78, tint)
        paint.addColorStop(1, '#ffebae')
        p.fillStyle = paint
        p.globalCompositeOperation = layer === 0 ? 'lighter' : 'source-over'
        p.globalAlpha = power * opacity[layer]
        p.beginPath()
        for (let j = 0; j <= steps; j++) {
          const a = j / steps
          const d = a * length
          const wave = phase - a * 8.4 + band * 2.094
          const bend = smooth(d / (size * 0.64))
          const center = mix(y + slope * d, path[j], bend)
          const offset = spread * bend * (0.43 + a) * Math.sin(wave)
          const radius = size * widths[layer] * (1 - a) * (1.3 + pulse + 0.46 * Math.cos(wave))
          edge[j] = center + offset + radius
          p.lineTo(x - d, center + offset - radius)
        }
        for (let j = steps; j >= 0; j--) p.lineTo(x - (j * length) / steps, edge[j])
        p.fill()
      }
    }
    p.globalCompositeOperation = 'lighter'
    if (!reduce) wind(p, dot, glitter, t, w, h, power, pulse)
    for (const f of glitter) {
      const a = reduce ? f.x : (f.x + t * (1.35 + f.s * 1.2)) % 1
      const u = x - length * a
      const j = Math.floor(a * steps)
      const v = mix(path[j], path[j + 1], a * steps - j) + f.y * spread * (0.45 + a * 4)
      const shine = 0.68 + 0.32 * Math.cos(phase * 2 + f.phase)
      const r = (f.s > 0.9 ? 0.26 : 0.093) * size * shine
      dot(u, v, r, power * (1 - a) * shine * 1.48, f.s > 0.9 ? 3 : f.s > 0.6 ? 1 : f.s > 0.3 ? 5 : 4)
    }
    dot(x, y, size * (0.66 + pulse * 0.36), power * 0.55, 1)
    dot(x, y, size * (0.32 + pulse * 0.18), power, 3)
    p.restore()
  }
}

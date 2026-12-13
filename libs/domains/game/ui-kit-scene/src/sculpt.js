import * as T from 'three'

const { abs, min, max, sqrt } = Math
export const mix = (a, b, t) => a + (b - a) * t
export const clamp = (t) => max(0, min(1, t))
export const fade = (a, b, t) => {
  const x = clamp((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
export const ellipse = (x, y, z, rx, ry, rz) =>
  (sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry) + (z * z) / (rz * rz)) - 1) * min(rx, ry, rz)
export const merge = (a, b, k) => {
  const h = max(0, k - abs(a - b))
  return min(a, b) - (h * h * 0.25) / k
}

export function surface(field, lower, upper, h, shade) {
  const [x0, y0, z0] = lower
  const [nx, ny, nz] = upper.map((a, i) => Math.ceil((a - lower[i]) / h) + 1)
  const stride = nx * ny,
    size = stride * nz
  const samples = new Float32Array(size)
  const cells = new Int32Array(size)
  const points = [],
    indices = [],
    colors = []
  const offsets = [0, 1, nx, nx + 1, stride, stride + 1, stride + nx, stride + nx + 1]
  const axes = [1, nx, stride]
  for (let k = 0, v = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) samples[v++] = field(x0 + i * h, y0 + j * h, z0 + k * h)
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const p = i + j * nx + k * stride
        const inside = samples[p] < 0
        let n = 1
        while (n < 8 && samples[p + offsets[n]] < 0 === inside) n++
        if (n === 8) continue
        let x = 0,
          y = 0,
          z = 0,
          hits = 0
        for (let m = 0; m < 7; m++) {
          const q = p + offsets[m],
            a = samples[q]
          for (let d = 0; d < 3; d++) {
            if (m & (1 << d)) continue
            const b = samples[q + axes[d]]
            if (a < 0 === b < 0) continue
            const t = a / (a - b)
            x += d === 0 ? t : m & 1
            y += d === 1 ? t : (m >> 1) & 1
            z += d === 2 ? t : m >> 2
            hits++
          }
        }
        cells[p] = points.length / 3
        points.push(x0 + (i + x / hits) * h, y0 + (j + y / hits) * h, z0 + (k + z / hits) * h)
        for (let d = 0; d < 3; d++) {
          if (samples[p + axes[d]] < 0 === inside) continue
          const u = axes[(d + 1) % 3],
            v = axes[(d + 2) % 3]
          const a = cells[p],
            b = cells[p - u],
            c = cells[p - u - v],
            e = cells[p - v]
          if (inside) indices.push(a, b, c, a, c, e)
          else indices.push(a, e, c, a, c, b)
        }
      }
    }
  const sums = new Float32Array(points.length),
    counts = new Uint8Array(points.length / 3)
  for (let pass = 0; pass < 2; pass++) {
    sums.fill(0)
    counts.fill(0)
    for (let j = 0; j < indices.length; j += 3)
      for (let k = 0; k < 3; k++) {
        const a = indices[j + k],
          b = indices[j + ((k + 1) % 3)]
        counts[a]++
        for (let d = 0; d < 3; d++) sums[a * 3 + d] += points[b * 3 + d]
      }
    for (let i = 0; i < points.length; i++)
      points[i] = mix(points[i], sums[i] / (counts[(i / 3) | 0] || 1), 0.29)
  }
  if (shade)
    for (let i = 0; i < points.length; i += 3) {
      const pigment = shade(points[i], points[i + 1], points[i + 2])
      colors.push(pigment.r, pigment.g, pigment.b)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  if (shade) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

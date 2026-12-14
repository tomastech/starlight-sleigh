const snow = 0xe9f2ff
const wood = 0x442438
const brass = 0xe8a454
const paints = {
  riviera: [0xffc692, 0xef9474, 0xffda93, 0xe68867],
  stone: [0x938184, 0x7d848a, 0xac8875],
  brownstone: [0xa4463e, 0x994735, 0xc67355],
  baltic: [0xc98e39, 0x2e847a, 0xb44941],
  terrace: [0xd57950, 0xc36a4c, 0xe39c68],
  pavilion: [0xe89373, 0xc65356, 0xd88762],
  tiled: [0xb76349, 0xe2c3a0, 0x973b3c],
  veranda: [0x249ea3, 0xda6057, 0xe19b44, 0x537ec7],
  adobe: [0xffe6bc, 0x62c5bc, 0xf3b24d],
  station: [0xe4443c, 0xf39f24, 0x2a88b7],
}

function windowBay(b, style, x, y, z, width, height, detail) {
  const phase = b.random() + 0.1
  const light = phase > 0.5 ? 0xffc267 : 0xff973e
  const radius = width / 2
  b.pane(x, y, z, width + 0.09, height + 0.12, wood)
  b.pane(x, y, z + 0.012, width, height, light, 1, phase)
  if (style === 'terrace' || style === 'pavilion' || style === 'adobe') {
    const top = y + height / 2
    const arch = []
    for (let i = 0; i <= 10; i++) {
      const a = (i * Math.PI) / 10
      const r = style === 'pavilion' && i % 2 ? radius * 1.24 : radius
      arch.push([x + r * Math.cos(a), top + r * Math.sin(a), z + 0.018])
      if (i) b.line(arch[i - 1], arch[i], 0.065, wood)
    }
    const inset = arch.map(([u, v]) => [u, v, z + 0.012])
    b.face(light, 1, [[x, top, z + 0.012], ...inset], phase)
    if (style === 'adobe') {
      for (const s of [-1, 1]) b.pane(x + s * (radius + 0.12), y, z + 0.015, 0.14, height, 0x225673)
    }
  } else {
    b.pane(x, y + height * 0.14, z + 0.024, width, 0.036, wood)
  }
  const bars = style === 'tiled' ? 3 : 1
  for (let i = 1; i <= bars; i++)
    b.pane(x - radius + (i * width) / (bars + 1), y, z + 0.026, 0.034, height, wood)
  if (detail) b.block(x, y - height / 2 - 0.05, z + 0.09, width + 0.16, 0.066, 0.14, snow)
  b.glow(x, y, z + 0.09, width * 1.91, 0xff7722, 0.82)
}

function courtyard(b, style, w, h, color) {
  const dome = style === 'pavilion'
  const width = w * (dome ? 0.4 : 0.51)
  const top = h * (dome ? 0.61 : 0.84)
  b.block(0, top / 2, -0.21, width, top, width, color)
  windowBay(b, style, 0, top * 0.41, -0.19, width * 0.42, top * 0.38, false)
  b.block(0, top, -0.08, width + 0.25, 0.11, width + 0.28, dome ? brass : 0x187577)
  b.block(0, top + 0.076, -0.07, width + 0.26, 0.067, width + 0.29, snow)
  if (dome) {
    const crown = top + 0.1
    const rim = (j) => {
      const a = (j * Math.PI) / 12
      return [Math.cos(a) * width * 0.52, crown + Math.sin(a) * h * 0.31, -0.2]
    }
    for (let i = 0; i < 12; i++) {
      b.face(0xffbb7c, i % 2 ? 0.66 : 1, [[0, crown, -0.04], rim(i), rim(i + 1)])
    }
    b.pane(0, h + 0.1, -0.19, 0.045, 0.25, brass)
    b.circle(0, h + 0.2, -0.17, 0.056, brass, 8)
  }
  for (let i = -3; i <= 3; i++) {
    const x = (w * i) / 7
    const height = Math.abs(i) === 3 ? 0.36 : 0.2
    b.block(x, height / 2, 0.04, w / 11, height, 0.23, color)
    b.block(x, height, 0.065, w / 11 + 0.054, 0.063, 0.27, snow)
    if (i % 2) b.glow(x, -0.14, 0.16, 0.19, 0xffcc66, 0.96, 0.5)
  }
}

function tiledRoof(b, w, h, detail) {
  const depth = w * 0.56
  b.block(0, h * 0.48, -0.44, w * 0.52, h * 0.34, depth, wood)
  windowBay(b, 'tiled', 0, h * 0.49, -0.42, w * 0.34, h * 0.23, false)
  for (const tier of [0, 1]) {
    const base = h * tier * 0.65
    const width = w * (tier ? 0.4 : 0.61)
    const ridge = base + h * 0.32
    const front = 0.22 - tier * 0.36
    const back = front - 0.6
    b.block(0, ridge, back + 0.02, width, 0.083, depth, snow)
    const edge = (u) => [u * width, base + width * 0.18 * u ** 4, front]
    for (let i = -5; i < 5; i++) {
      const p = edge(i / 5)
      const q = edge((i + 1) / 5)
      b.face(0x6484aa, i % 2 ? 0.75 : 0.92, [
        p,
        q,
        [q[0] * 0.46, ridge, back],
        [p[0] * 0.46, ridge, back],
      ])
      b.line([p[0], p[1] - 0.08, front], [q[0], q[1] - 0.08, front], 0.12, 0x632438)
      b.line(p, q, 0.084, snow)
    }
    for (const s of [-1, 1]) {
      const [u, v] = edge(s)
      b.face(0x6889b5, s < 0 ? 1 : 0.68, [
        [u, v, front],
        [u * 0.46, ridge, back],
        [u * 0.46, ridge, back - depth],
        [u, v, back - depth],
      ])
      if (detail) {
        const x = s * width * 0.8
        b.pane(x, base - 0.17, front + 0.01, 0.049, 0.34, brass)
        b.circle(x, base - 0.17, front + 0.02, 0.103, 0xff5330, 10, 0.42)
        b.glow(x, base - 0.17, front + 0.03, 0.43, 0xff401e, 1.11)
      }
    }
  }
}

function veranda(b, w, h, color) {
  const peak = h * 0.74
  const half = w / 2
  b.face(color, 1, [
    [-half, 0, 0],
    [half, 0, 0],
    [0, peak, 0],
  ])
  windowBay(b, 'veranda', 0, peak * 0.35, 0.02, w * 0.23, peak * 0.43, true)
  for (const s of [-1, 1]) {
    const edge = s * (half + 0.13)
    const end = [edge, 0, 0.18]
    const top = [0, peak, 0.18]
    b.face(0xa6c9eb, s < 0 ? 1 : 0.65, [end, top, [0, peak, -w * 0.72], [edge, 0, -w * 0.72]])
    b.line(end, top, 0.14, snow)
    b.pane(s * (half - 0.09), -0.56, 0.25, 0.071, 1.24, snow)
    for (let i = 1; i < 6; i++)
      b.glow((edge * i) / 6, peak * (1 - i / 6) - 0.13, 0.23, 0.18, i % 2 ? 0xff595e : 0xffdf7c, 1, 0.5)
  }
  b.block(0, -1.13, 0.32, w + 0.16, 0.13, 0.34, wood)
  b.block(0, -0.75, 0.33, w + 0.12, 0.065, 0.08, snow)
  for (let i = -5; i <= 5; i++) b.pane((i * w) / 11, -0.93, 0.31, 0.049, 0.34, snow)
}

function clayRoof(b, w, h, detail) {
  const half = w / 2 + 0.17
  const ridge = half * 0.61
  const height = h * 0.61
  const back = -w * 0.35
  const count = detail ? 16 : 10
  const edge = (i) => (2 * i) / count - 1
  for (let i = 0; i < count; i++) {
    const u = edge(i),
      v = edge(i + 1)
    b.face(0xe56436, i % 2 ? 0.74 : 1.16, [
      [u * half, 0, 0.19],
      [v * half, 0, 0.19],
      [v * ridge, height, back],
      [u * ridge, height, back],
    ])
    const x = ((u + v) * half) / 2
    if (b.random() > 0.32) b.pane(x, 0, 0.2, (2 * half) / count, 0.09, snow)
    if (i % 3 === 1) b.glow(x, -0.08, 0.22, 0.18, 0xffc654, 0.9, 0.5)
  }
  for (const s of [-1, 1])
    b.face(0xc54434, 0.9, [
      [s * half, 0, 0.19],
      [s * ridge, height, back],
      [s * half, 0, -w * 0.72],
    ])
  b.block(0, height, back + 0.041, 2 * ridge, 0.088, 0.14, snow)
}

function station(b, w, h) {
  b.block(0, 0.08, 0.066, w + 0.14, 0.16, w * 0.75, snow)
  b.pane(0, -0.53, 0.006, w, 0.51, 0x152946)
  b.pane(0, -1, 0.006, w, 0.13, snow)
  const x = w * (b.random() - 0.5) * 0.56
  if (b.random() < 0.5) {
    b.block(x, 0.27, -0.15, 0.48, 0.24, 0.54, 0x45607b)
    b.circle(x, 0.56, -0.38, 0.41, 0x94b6d6)
    b.circle(x - 0.035, 0.64, -0.37, 0.35, snow)
  } else {
    b.pane(x, h / 2, -0.12, 0.045, h, snow)
    for (let i = 0; i < 3; i++) b.pane(x, h * (0.53 + 0.16 * i), -0.11, 0.87 - 0.17 * i, 0.048, 0x8aa8bf)
    b.glow(x, h, -0.1, 0.28, 0xff4545, 1.21, 0.5)
  }
}

function terraces(b, style, w, h, detail) {
  const oldTown = style === 'stone'
  const half = w * 0.5
  const slate = oldTown ? 0x4a4662 : 0x493946
  const top = oldTown ? 0.65 * h : 0.22 * h
  const ridge = oldTown ? 0.52 * half : half
  b.face(slate, 1, [
    [-half, 0, 0.08],
    [half, 0, 0.08],
    [ridge, top, -0.38],
    [-ridge, top, -0.38],
  ])
  b.block(0, top, -0.34, 2 * ridge + 0.09, 0.07, 0.63, snow)
  b.block(0, 0.01, 0.14, w + 0.21, 0.094, 0.22, snow)
  for (const k of [-1, 1]) {
    b.block(k * half * 0.72, 0.31, -0.27, 0.22, 0.93, 0.28, oldTown ? 0x877789 : 0xb76147)
    b.block(k * half * 0.72, 0.77, -0.27, 0.27, 0.11, 0.34, snow)
    if (oldTown) b.pane(k * half * 0.32, top * 0.37, 0.01, 0.23, 0.22, 0xffc157, 1, 0.6)
  }
  if (!detail) return
  b.block(0, -1.09, 0.38, w * 0.92, 0.082, 0.48, wood)
  b.pane(0, -0.77, 0.41, w * 0.92, 0.058, snow)
  for (let j = -7; j <= 7; j++) {
    const x = j * w * 0.064
    b.pane(x, -0.936, 0.404, 0.027, 0.33, slate)
    if (j % 2 === 0) b.glow(x, -0.772, 0.444, 0.12, j % 4 ? brass : 0xff664e, 1)
  }
}

export function regionalHouse(b, style, x, y, z, w, peak, angle, detail) {
  const palette = paints[style]
  const color = palette[Math.floor(b.random() * palette.length)]
  const eave = style === 'tiled' ? 0 : style === 'station' ? 0.42 : 0.24
  b.move(x, y + eave * peak, z, angle)
  b.block(0, -2, 0, w, 4, w * 0.7, color)
  b.block(0, -0.052, 0.092, w + 0.12, 0.112, w * 0.74, wood)
  const bays = style === 'station' ? 4 : w > 2.45 ? 3 : 2
  const bay = w / bays
  for (let i = 0; i < bays; i++) {
    const u = (i + 0.5) * bay - w / 2
    if (style === 'station') windowBay(b, style, u, -0.53, 0.02, bay * 0.65, 0.32, detail)
    else windowBay(b, style, u, -0.67, 0.02, bay * 0.49, 0.53, detail)
    if (style === 'riviera') {
      const louvre = i % 2 ? 0x277875 : 0x497891
      for (const k of [-1, 1]) {
        const x = u + bay * 0.363 * k
        b.pane(x, -0.659, 0.037, bay * 0.162, 0.62, louvre)
        if (detail)
          for (let j = 0; j < 4; j++) b.pane(x, -0.45 - 0.14 * j, 0.049, bay * 0.15, 0.023, 0x9ac4b2)
      }
      b.block(u, -0.976, 0.165, bay * 0.73, 0.071, 0.21, snow)
    }
  }
  if (detail) {
    for (const side of [-1, 1]) {
      const u = side * (w / 2 + 0.01)
      for (const offset of [0.19, 0.49]) {
        const v = -w * offset
        b.face(
          0xffad48,
          0.82,
          [
            [u, -0.86, v - 0.16, 0.55],
            [u, -0.39, v - 0.16],
            [u, -0.39, v + 0.16],
            [u, -0.86, v + 0.16, 0.55],
          ],
          offset,
        )
      }
    }
  }
  const h = peak * (1 - eave)
  if (style === 'station') station(b, w, h)
  else if (style === 'tiled') tiledRoof(b, w, h, detail)
  else if (style === 'veranda') veranda(b, w, h, color)
  else if (style === 'adobe' || style === 'riviera') clayRoof(b, w, h, detail)
  else if (style === 'stone' || style === 'brownstone') terraces(b, style, w, h, detail)
  else if (style === 'baltic') veranda(b, w, h, color)
  else courtyard(b, style, w, h, color)
}

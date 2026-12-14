const snow = 0xfff4e3
const slate = 0x38334e
const clay = 0xcf5037
const stone = 0xd8ad7b
const lamp = 0xffc867
const fir = 0x135853

function light(b, x, y, z, w, h, gothic = false) {
  const phase = b.random() + 0.1
  const shade = phase < 0.32 ? 0xf98843 : lamp
  b.pane(x, y, z, w + 0.05, h + 0.06, slate)
  b.pane(x, y, z + 0.008, w, h, shade, 0.95, phase)
  if (gothic) {
    const top = y + h / 2
    b.face(
      shade,
      1,
      [
        [x - w / 2, top, z + 0.009],
        [x + w / 2, top, z + 0.009],
        [x, top + w * 0.74, z + 0.009],
      ],
      phase,
    )
    b.pane(x, y, z + 0.014, 0.023, h, slate)
  }
  if (w >= 0.1) b.glow(x, y, z + 0.07, 2.45 * w, 0xff9239, 0.58)
}

function roof(b, x, y, z, w, h, color, top = 0.62) {
  const half = w / 2 + 0.063
  const a = [x - half, y, z + 0.04],
    c = [x + half, y, z + 0.04]
  const left = [x - half * top, y + h, z - 0.31],
    right = [x + half * top, y + h, z - 0.31]
  b.face(color, 1.28, [a, c, right, left])
  b.face(color, 0.64, [c, [c[0], y, z - 0.66], right])
  b.face(color, 0.8, [a, [a[0], y, z - 0.66], left])
  b.line(a, c, 0.049, snow)
  b.line(left, right, 0.054, snow)
}

function cottage(b, x, y, z, w, height, paint, tiles = clay) {
  b.move(x, y, z, -0.23)
  b.block(0, -0.8, 0, w, 1.6, 0.58, paint)
  roof(b, 0, 0, 0, w, height, tiles)
  for (const sign of [-1, 1]) {
    const u = sign * w * 0.222
    b.pane(u, -0.31, 0.01, w * 0.27, 0.22, 0x275764)
    light(b, u, -0.31, 0.019, w * 0.123, 0.177)
    light(b, u, -0.71, 0.014, w * 0.13, 0.18)
  }
}

function parapet(b, x, y, z, width, count, color) {
  b.block(x, y, z, width + 0.094, 0.139, 0.44, color)
  const step = width / count
  for (let i = 0; i < count; i++) {
    const u = x - width / 2 + (i + 0.5) * step
    b.block(u, y + 0.125, z, step * 0.61, 0.129, 0.18, color)
    b.pane(u, y + 0.19, z + 0.013, step * 0.735, 0.035, snow)
  }
}

function cypress(b, x, y, h) {
  b.move(x, y, 0.61)
  b.block(0, 0.17, 0, 0.062, 0.38, 0.058, slate)
  for (const sign of [-1, 1]) {
    b.face(fir, sign > 0 ? 1.21 : 0.56, [
      [0, 0.13, 0.09],
      [sign * 0.131, 0.28, 0],
      [sign * 0.084, h * 0.78, 0],
      [0, h, 0.037],
    ])
  }
}

export function cagnes(b) {
  b.move(0, 0, -0.62)
  for (const side of [-1, 1]) {
    b.face(0x379eb3, 1, [
      [side * 1.7, -3.32, 0, 0.24],
      [side * 6.66, -3.32, 0, 0.26],
      [side * 5.45, -1.96, 0, 1.35],
      [side * 1.7, -1.96, 0, 1.35],
    ])
    for (let i = 0; i < 18; i++) {
      const z = b.random()
      b.pane(
        side * (3.46 + b.random() * 1.97),
        -2.0 - z * 0.45,
        0.023,
        0.06 + 0.24 * b.random(),
        0.017,
        i % 3 ? 0x87edff : snow,
        1 - z * 0.6,
      )
    }
    b.face(0x225256, 0.94, [
      [3.64 * side, -3.03, 0.15],
      [7.74 * side, -3.03, 0.15],
      [6.88 * side, -2.14, 0.15],
      [5.87 * side, -1.71, 0.15],
      [5.35 * side, -1.92, 0.15],
    ])
    for (const [x, y, size] of [
      [4.39, -2.16, 0.83],
      [3.93, -2.09, 0.49],
    ]) {
      const u = x * side
      b.pane(u, y + 0.32 * size, 0.08, 0.019, 0.78 * size, slate)
      b.face(0xffefd7, 1.25, [
        [u + 0.032, y + 0.07, 0.11],
        [u + 0.27 * size, y + 0.07, 0.11],
        [u + 0.032, y + 0.7 * size, 0.11],
      ])
      b.face(0xe6654a, 1.1, [
        [u - 0.036, y + 0.07, 0.11],
        [u - 0.19 * size, y + 0.07, 0.11],
        [u - 0.036, y + 0.5 * size, 0.11],
      ])
      b.pane(u, y, 0.1, 0.61 * size, 0.071, slate)
      b.glow(u, y + 0.72 * size, 0.108, 0.13, lamp, 1.1)
    }
  }
  b.face(0x245442, 1, [
    [-4.8, -2.9, 0.12],
    [-2.16, -1.15, 0.12],
    [-0.23, -0.55, 0.12],
    [1.68, -0.94, 0.12],
    [4.19, -2.9, 0.12],
  ])
  b.move(-0.02, 0, 0, -0.29)
  b.block(0, -0.88, 0, 2.13, 1.56, 0.99, 0xe6ab6f)
  parapet(b, 0, -0.14, 0.022, 2.16, 11, 0xf2bc87)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.282
    b.pane(x, -0.34, 0.028, 0.085, 0.15, slate)
    light(b, x, -0.711, 0.021, 0.112, 0.216)
  }
  b.block(0.39, -0.158, 0.17, 0.67, 1.146, 0.71, 0xf0c196)
  parapet(b, 0.39, 0.407, 0.206, 0.72, 4, 0xffcf99)
  for (const x of [0.246, 0.513]) light(b, x, 0.151, 0.197, 0.106, 0.173)
  b.pane(0.358, 0.619, -0.069, 0.024, 0.508, slate)
  for (const [i, color] of [0x193d8e, snow, 0xe03636].entries())
    b.pane(0.426 + i * 0.128, 0.769 - i * 0.019, -0.058, 0.131, 0.207, color)
  b.move(-1.398, -1.139, -0.14, -0.27)
  b.block(0, 0.165, 0, 0.399, 1.21, 0.43, stone)
  light(b, 0, 0.558, 0.02, 0.146, 0.23, true)
  roof(b, 0, 0.77, 0, 0.394, 0.18, clay, 0.15)
  const limewash = [0xe99d68, 0xffcb86, 0xd66e56, 0xffdeac]
  for (let i = -4; i <= 4; i++) {
    cottage(
      b,
      i * 0.839,
      -0.919 - 0.267 * Math.abs(i) + 0.137 * Math.cos(i * 4.09),
      0.461 + b.random() * 0.14,
      0.83,
      0.211,
      limewash[(i + 4) % limewash.length],
    )
  }
  for (let i = -2; i <= 2; i++)
    cottage(
      b,
      0.93 * i + 0.18,
      -1.62 - 0.19 * Math.abs(i),
      0.726,
      0.905,
      0.26,
      limewash[(i + 2) % limewash.length],
    )
  cypress(b, -2.74, -2.22, 1.42)
  cypress(b, -2.38, -2.16, 1.19)
  cypress(b, 1.87, -1.93, 1.48)
  cypress(b, 2.14, -1.98, 1.11)
}

function keep(b, x, y, z, w, count) {
  b.move(x, y, z, -0.227)
  b.block(0, -0.54, 0, w, 1.08, 0.594, 0xb59074)
  roof(b, 0, 0, 0, w, 0.213, slate, 0.77)
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) / count - 0.5) * w
    if (i % 2 === 0) b.block(u, 0.209, -0.103, 0.08, 0.266, 0.12, slate)
    light(b, u, -0.202, 0.016, 0.088, 0.139)
    b.pane(u, -0.499, 0.02, 0.092, 0.17, slate)
  }
}

export function edinburgh(b) {
  b.move(0, 0, 0)
  const ridge = [
    [-4.04, -2.71],
    [-3.13, -2.18],
    [-2.73, -1.23],
    [-1.88, -1.13],
    [-1.21, -0.81],
    [-0.55, -0.657],
    [0.97, -0.936],
    [2.5, -1.06],
    [3.19, -1.46],
    [3.9, -2.64],
  ]
  for (let i = 1; i < ridge.length; i++) {
    const [x, y] = ridge[i - 1],
      [u, v] = ridge[i]
    const tip = [x - 0.22, -3.15, 0.63, 0.37]
    b.face(0x635265, 1, [[x, y, 0], [u, v, 0], tip])
    b.face(0x332d51, 1, [tip, [u, v, 0], [u - 0.22, -3.15, 0.63]])
    b.line([x, y, 0.02], [u, v, 0.02], 0.084, snow)
    if (i > 2 && i < 9) {
      const ledge = -1.42 - 0.31 * Math.abs(Math.sin(i * 5))
      b.face(0xaeafcd, 1, [
        [x - 0.07, ledge - 0.03, 0.45],
        [x + 0.13, ledge + 0.084, 0.45],
        [u - 0.03, ledge - 0.085, 0.45],
      ])
    }
  }
  keep(b, -2.06, -0.61, -0.32, 1.235, 4)
  keep(b, -0.565, -0.151, -0.21, 1.363, 5)
  keep(b, 1.368, -0.435, -0.36, 2.47, 9)
  b.move(0, 0, 0)
  b.block(0.372, -0.54, 0.048, 0.536, 1.216, 0.47, 0xbb926d)
  parapet(b, 0.372, 0.07, 0.07, 0.56, 3, stone)
  b.pane(0.35, 0.437, 0.08, 0.034, 0.736, slate)
  b.pane(0.65, 0.676, 0.08, 0.6, 0.299, 0x0757bd)
  for (const sign of [-1, 1])
    b.line([0.35, 0.676 + sign * 0.136, 0.093], [0.95, 0.676 - sign * 0.136, 0.093], 0.049, snow)
  b.block(0.053, -1.038, 0.14, 5.62, 0.413, 0.48, 0x826576)
  parapet(b, 0.053, -0.851, 0.164, 5.643, 21, 0xa38981)
  for (let i = 0; i < 8; i++) {
    const edge = (j) => [
      -1.28 + 0.834 * Math.cos((j * Math.PI) / 8),
      0.13 + 0.454 * Math.sin((j * Math.PI) / 8),
    ]
    const [x, z] = edge(i),
      [u, w] = edge(i + 1)
    b.face(0xa77865, 1 - i * 0.071, [
      [x, -1.42, z],
      [u, -1.42, w],
      [u, -0.512, w],
      [x, -0.512, z],
    ])
    b.line([x, -0.512, z], [u, -0.512, w], 0.065, snow)
    b.pane((x + u) / 2, -0.719, (z + w) / 2 + 0.04, 0.067, 0.113, i % 3 ? slate : lamp)
  }
}

function steeple(b, x, y, z, r, h, color) {
  const tip = [x, y + h, z - r]
  b.face(color, 1, [[x - r, y, z], [x + r, y, z], tip])
  b.face(color, 0.61, [[x + r, y, z], [x + r, y, z - r * 2], tip])
  b.line([x - r, y, z], tip, 0.041, snow)
  b.circle(x, y + h, z - r, 0.045, lamp, 8, 0.62)
}

function nave(b, w, eave, peak, paint) {
  const top = [0, peak, 0.01]
  b.block(0, eave - 0.94, 0, w * 2, 1.88, 2.45, paint)
  b.face(paint, 1, [[-w, eave, 0], [w, eave, 0], top])
  for (const sign of [-1, 1]) {
    const edge = [sign * w, eave, 0.01]
    b.face(slate, 1.21, [top, edge, [edge[0], eave, -2.45], [0, peak, -2.45]])
    b.line(top, edge, 0.063, snow)
  }
  b.block(0, peak, 0.025, 0.065, 0.051, 2.5, snow)
}

export function obeliai(b) {
  b.move(0, 0, 0, -0.229)
  const yellow = 0xf5c776
  nave(b, 1.065, -1.062, -0.31, yellow)
  for (const sign of [-1, 1]) {
    const x = sign * 0.858
    b.block(x, -1.37, 0.16, 0.5, 2.235, 0.62, yellow)
    for (const y of [-1.57, -0.974, -0.328]) b.block(x, y, 0.19, 0.56, 0.074, 0.67, snow)
    for (const side of [-1, 1]) {
      b.pane(x + side * 0.199, -1.29, 0.183, 0.044, 1.858, 0xffedc4)
      light(b, x + side * 0.084, -0.704, 0.197, 0.103, 0.309, true)
      steeple(b, x + side * 0.211, -0.29, 0.178, 0.061, 0.235, slate)
    }
    light(b, x, -1.29, 0.184, 0.128, 0.247, true)
    steeple(b, x, -0.272, 0.18, 0.236, 0.847, 0x335369)
    b.pane(x, 0.675, 0, 0.033, 0.228, slate)
    b.pane(x, 0.714, 0, 0.149, 0.032, slate)
  }
  b.pane(0, -0.296, 0, 0.039, 0.497, snow)
  b.circle(0, -0.944, 0.021, 0.175, slate)
  b.circle(0, -0.944, 0.033, 0.116, 0xff7c56, 12, 0.61)
  for (const x of [-0.26, 0, 0.26]) light(b, x, -1.625, 0.018, 0.137, 0.51, true)
  cottage(b, -1.88, -1.836, 0.26, 1.35, 0.36, 0xb86a42, slate)
  cottage(b, 1.996, -1.92, 0.34, 1.17, 0.437, 0xbc4d36, slate)
}

function dome(b, x) {
  const profile = [
    [0, 0.309],
    [0.235, 0.302],
    [0.352, 0.254],
    [0.439, 0.118],
    [0.492, 0.032],
  ]
  for (let i = 0; i < 8; i++) {
    const point = (k, level) => {
      const [h, r] = level
      return [x + Math.cos((k * Math.PI) / 4) * r, h + 0.074, Math.sin((k * Math.PI) / 4) * r - 0.24]
    }
    for (let j = 1; j < profile.length; j++) {
      const lo = profile[j - 1],
        hi = profile[j]
      b.face(0x435673, 0.83 + 0.36 * Math.cos(i), [
        point(i, lo),
        point(i + 1, lo),
        point(i + 1, hi),
        point(i, hi),
      ])
    }
  }
  b.pane(x, 0.61, -0.224, 0.031, 0.161, slate)
  b.circle(x, 0.692, -0.224, 0.049, lamp, 8, 0.61)
}

export function zurich(b) {
  b.move(-0.28, 0, 0, -0.301)
  nave(b, 0.905, -0.953, -0.481, 0xdbc69e)
  for (const sign of [-1, 1]) {
    const x = sign * 0.681
    b.block(x, -1.244, 0.146, 0.713, 2.552, 0.762, 0xd0c2ae)
    for (const y of [0.053, -0.657, -1.295]) b.block(x, y, 0.185, 0.76, 0.065, 0.809, snow)
    for (const y of [-0.335, -0.965])
      for (const u of [-0.151, 0, 0.151]) {
        b.pane(x + u, y, 0.17, 0.098, 0.324, slate)
        b.circle(x + u, y + 0.162, 0.17, 0.049, slate, 8)
        b.pane(x + u, y - 0.034, 0.184, 0.05, 0.228, lamp, 0.9, 0.35)
      }
    for (const u of [-0.307, 0.307]) b.block(x + u, 0.188, 0.128, 0.064, 0.34, 0.606, 0xefe1c5)
    dome(b, x)
  }
  b.circle(0, -1.138, 0.014, 0.188, slate)
  b.circle(0, -1.138, 0.025, 0.125, lamp, 14, 0.7)
  b.move(2.37, 0, -0.47, -0.24)
  b.block(0, -1.824, 0, 0.616, 1.831, 0.63, stone)
  b.circle(0, -1.248, 0.017, 0.244, slate)
  b.circle(0, -1.248, 0.029, 0.196, lamp, 16, 0.69)
  b.line([-0.108, -1.178, 0.042], [0, -1.248, 0.042], 0.034, slate)
  b.line([0, -1.248, 0.042], [0.055, -1.092, 0.042], 0.034, slate)
  steeple(b, 0, -0.934, 0.064, 0.357, 1.423, 0x177467)
  for (const [i, paint] of [
    0xf8c98a, 0xd89181, 0xd5e5be, 0xf0c280, 0xe29d76, 0xf4caac, 0xe7d0ac,
  ].entries()) {
    cottage(
      b,
      (i - 3) * 0.939,
      -1.78 + 0.11 * Math.cos(4 * i),
      0.68,
      0.93,
      0.36,
      paint,
      i % 2 ? clay : slate,
    )
  }
}

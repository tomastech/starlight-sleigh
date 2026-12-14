const { sin, cos, PI } = Math
const snow = 0xe9f7ff
const gold = 0xffb637
const lamp = 0xffcf78
const steel = 0x304469
const night = 0x142646
const glass = 0x347798
const stone = 0xdfbb95
const jade = 0x26867e
const sides = [-1, 1]

function beacon(b, x, y, z) {
  b.circle(x, y, z, 0.044, 0xff412c, 8, 0.53)
  b.glow(x, y, z + 0.022, 0.32, 0xff4326, 1, 0.5)
}

function towers(b, blocks) {
  for (const [x, top, width, color] of blocks) {
    b.move(x, 0, -0.78, -0.26)
    b.block(0, (top - 3.75) / 2, 0, width, top + 3.75, 0.58, color)
    b.block(0, top, 0.02, width + 0.045, 0.047, 0.62, snow)
    for (let y = top - 0.15; y > -2.96; y -= 0.176) {
      b.pane(0, y, 0.009, width * 0.93, 0.095, night)
      for (let i = -2; i <= 2; i++) {
        if (b.random() > 0.67) b.pane(i * width * 0.187, y, 0.016, width * 0.13, 0.066, lamp, 0.76, 0.51)
      }
    }
  }
}

export function newYork(b) {
  towers(b, [
    [-2.99, -1.69, 0.68, glass],
    [-2.25, -0.73, 0.71, steel],
    [-1.42, -1.17, 0.56, 0x637da1],
    [0.69, -1.46, 0.75, glass],
    [2.43, -0.98, 0.62, steel],
    [3.17, -1.84, 0.74, glass],
  ])
  b.move(-0.49, 0, 0.18, -0.31)
  for (const [bottom, top, width, z] of [
    [-3.74, -1.86, 1.35, 0],
    [-1.86, -1.47, 1.13, -0.066],
    [-1.47, -0.56, 0.89, -0.14],
    [-0.56, -0.34, 0.71, -0.22],
  ]) {
    const height = top - bottom
    const mid = (top + bottom) / 2
    b.block(0, mid, z, width, height, 0.76, 0xb6aea7)
    for (let i = -2; i <= 2; i++) {
      const x = i * width * 0.193
      b.pane(x, mid, z + 0.013, width * 0.113, height, steel)
      for (let y = top - 0.085; y > Math.max(bottom, -2.8); y -= 0.123) {
        if (b.random() > 0.41) b.pane(x, y, z + 0.024, width * 0.076, 0.061, lamp, 0.91, 0.3)
      }
    }
    b.block(0, top, z + 0.018, width + 0.042, 0.048, 0.79, snow)
  }
  for (const [i, tone] of [0x00b993, 0xffefd0, 0xff3048].entries()) {
    const y = -0.26 + i * 0.133,
      w = 0.56 - 0.106 * i
    b.block(0, y, -0.28, w, 0.13, w, tone)
    b.pane(0, y, -0.271, w * 0.89, 0.081, tone, 1, 0.37)
    b.glow(0, y, -0.26, 0.56, tone, 0.69)
  }
  b.block(0, 0.193, -0.33, 0.155, 0.31, 0.159, snow)
  b.pane(0, 0.498, -0.381, 0.046, 0.452, stone)
  beacon(b, 0, 0.725, -0.37)

  b.move(1.54, 0, -0.13, -0.21)
  b.block(0, -2.23, 0, 0.854, 2.52, 0.62, steel)
  b.pane(0, -1.412, 0.131, 0.854, 0.483, steel)
  for (let i = -2; i <= 2; i++) b.pane(i * 0.159, -1.997, 0.14, 0.059, 1.74, stone)
  for (let i = 0; i < 5; i++) {
    const r = 0.425 - i * 0.078,
      y = -1.173 + 0.25 * i,
      z = 0.12 - 0.021 * i
    b.circle(0, y, z, r, snow)
    b.circle(0, y, z + 0.006, r * 0.83, glass)
    for (const k of [-1, 0, 1]) {
      const a = k * 0.67
      b.face(
        lamp,
        1,
        [
          [r * 0.76 * sin(a), y + r * 0.76 * cos(a), z + 0.015],
          [r * 0.43 * sin(a - 0.32), y + r * 0.43 * cos(a - 0.32), z + 0.015],
          [r * 0.43 * sin(a + 0.32), y + r * 0.43 * cos(a + 0.32), z + 0.015],
        ],
        0.5,
      )
    }
  }
  b.pane(0, -0.015, -0.021, 0.041, 0.49, snow)
}

function shell(b, x, y, z, r, h, colors, round = false) {
  const sections = 12
  const point = (i, j) => {
    const a = PI * (i / sections - 0.5)
    const v = j / colors.length
    const lat = PI * (round ? v - 0.5 : v * 0.5)
    const w = r * cos(lat)
    return [x + w * sin(a), y + h * sin(lat), z + w * cos(a), 0.7 + 0.51 * cos(a + 0.57)]
  }
  for (const [j, color] of colors.entries()) {
    for (let i = 0; i < sections; i++) {
      const a = point(i, j),
        c = point(i, j + 1)
      b.face(color, 1, [a, point(i + 1, j), point(i + 1, j + 1), c])
      if (!round && i % 2 === 1)
        b.line([a[0], a[1], a[2] + 0.016], [c[0], c[1], c[2] + 0.016], 0.029, stone)
    }
  }
}

function pearl(b, y, r) {
  shell(b, 0, y, 0, r, r, [0x9a2c6e, 0xfb5583, 0x7d235d, 0xff77ac, 0xffb2cc], true)
  b.pane(0, y, r + 0.004, r * 1.98, r * 0.32, night)
  for (let k = -3; k <= 3; k++)
    b.pane(k * r * 0.272, y, r + 0.015, r * 0.135, r * 0.174, lamp, 0.92, 0.39)
  b.glow(-r * 0.39, y + r * 0.35, r + 0.028, r * 1.5, 0xff7580, 0.83)
}

export function shanghai(b) {
  towers(b, [
    [-2.41, -1.49, 0.73, steel],
    [-1.91, -2, 0.63, glass],
    [-0.21, -1.17, 0.52, 0x58799a],
    [1.83, -1.2, 0.66, steel],
  ])
  b.move(-1.135, 0, 0.094)
  b.block(0, -3.568, 0.062, 1.819, 0.56, 0.482, steel)
  b.block(0, -3.304, 0.077, 1.885, 0.062, 0.505, snow)
  for (const i of [-1, 0, 1]) {
    b.line([i * 0.768, -3.37, 0], [0, -1.65, 0], 0.128, snow)
    b.block(i * 0.123, -0.98, -0.064, 0.081, 1.74, 0.111, i ? stone : snow)
  }
  b.pane(0, 0.246, 0, 0.053, 0.919, snow)
  pearl(b, -1.75, 0.494)
  pearl(b, -0.258, 0.364)
  b.circle(0, 0.271, 0.035, 0.106, 0xff5399)
  beacon(b, 0, 0.71, 0.018)

  b.move(0.742, 0, -0.128)
  b.block(0, -3.549, 0.562, 1.242, 0.551, 1.137, steel)
  const point = (i, j) => {
    const u = j / 18
    const angle = (i * PI) / 6 + 1.97 * u
    const r = (0.589 - 0.228 * u) * (1 + 0.11 * cos(3 * angle - 5.91 * u))
    return [
      r * sin(angle),
      -3.342 + 3.99 * u + 0.083 * u * cos(angle),
      r * cos(angle),
      0.71 + 0.44 * cos(angle + 0.65),
    ]
  }
  for (let j = 0; j < 18; j++) {
    for (let i = 0; i < 12; i++) {
      const a = point(i, j),
        c = point(i + 1, j)
      b.face([0x8bcbd9, glass, 0x145884, steel][i % 4], 1, [a, c, point(i + 1, j + 1), point(i, j + 1)])
      b.line([a[0], a[1], a[2] + 0.009], [c[0], c[1], c[2] + 0.009], 0.028, j % 4 ? night : lamp)
    }
  }
  b.face(
    snow,
    1,
    Array.from({ length: 12 }, (_, i) => point(i, 18)),
  )
  b.move(2.46, 0, -0.47, -0.163)
  b.block(0, -2.091, 0, 0.821, 2.65, 0.495, glass)
  for (let i = 0; i < 13; i++) {
    const y = -0.966 - 0.161 * i
    b.pane(0, y, 0.012, 0.81, 0.042, steel)
    if (i % 3) b.pane(0.159 * (i % 4) - 0.24, y, 0.022, 0.178, 0.035, lamp, 0.78, 0.2)
  }
  for (const k of sides) b.line([k * 0.382, -0.88, 0], [k * 0.297, -0.224, 0], 0.123, steel)
  b.block(0, -0.238, 0.024, 0.728, 0.102, 0.425, snow)
  b.pane(0, -0.787, 0.018, 0.807, 0.057, lamp, 1, 0.22)
}

function arch(b, x, y, z, r) {
  b.circle(x, y, z, r, night)
  b.pane(x, y - r, z, r * 2, r * 2, night)
  b.circle(x, y, z + 0.009, r * 0.8, lamp, 16, 0.28)
  b.pane(x, y - r, z + 0.009, r * 1.6, r * 2, lamp, 0.98, 0.28)
  b.pane(x, y - r * 0.54, z + 0.019, 0.041, r * 2.88, steel)
  b.pane(x, y, z + 0.02, r * 1.86, 0.048, steel)
}

function finial(b, x, y, z) {
  b.block(x, y, z, 0.198, 0.19, 0.21, stone)
  b.block(x, y + 0.095, z + 0.026, 0.272, 0.048, 0.256, snow)
  b.pane(x, y + 0.21, z, 0.027, 0.26, gold)
  b.circle(x, y + 0.277, z + 0.013, 0.05, lamp, 8, 0.17)
  b.glow(x, y + 0.277, z + 0.024, 0.34, lamp, 0.92, 0.5)
}

export function melbourne(b) {
  towers(b, [
    [-3.035, -1.34, 0.66, glass],
    [-2.13, -0.73, 0.91, steel],
    [0.12, -0.55, 0.67, glass],
    [1.046, 0.46, 0.798, 0x18487d],
    [1.98, -0.76, 0.694, steel],
    [2.65, -0.41, 0.555, glass],
  ])
  b.move(1.046, 0, -0.78, -0.26)
  b.block(0, 0.193, 0.025, 0.817, 0.58, 0.59, gold)
  for (let i = 0; i < 4; i++) b.pane(0, 0.014 + 0.123 * i, 0.041, 0.813, 0.049, 0x905140)
  b.pane(0.309, -0.557, 0.056, 0.074, 2.079, 0xe53046, 1, 0.8)
  b.block(-0.174, 0.534, -0.077, 0.364, 0.113, 0.429, snow)
  b.move(0, 0, 0.021, -0.086)
  b.block(0, -2.62, 0, 5.91, 2.387, 0.907, 0xe69237)
  b.block(0, -1.344, 0.016, 5.94, 0.272, 0.917, jade)
  b.block(0, -1.19, 0.029, 5.98, 0.075, 0.933, snow)
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.442
    arch(b, x, -1.853, 0.023, 0.152)
    b.pane(x, -1.493, 0.024, 0.215, 0.067, 0xb03c32)
  }
  const x = -0.89
  b.block(x, -2.301, 0.26, 1.52, 2.594, 0.98, 0xfac369)
  arch(b, x, -1.794, 0.275, 0.478)
  for (const k of sides) {
    b.block(x + k * 0.627, -1.723, 0.345, 0.156, 1.548, 0.264, 0xde6335)
    b.block(x + k * 0.627, -0.903, 0.366, 0.222, 0.136, 0.298, snow)
  }
  b.block(x, -0.941, 0.345, 1.354, 0.146, 0.913, 0xd18c35)
  shell(b, x, -0.879, -0.092, 0.666, 0.646, [0x12646a, jade, 0x4ab7a0, snow])
  finial(b, x, -0.178, 0.012)
  b.circle(x, -1.096, 0.351, 0.239, steel)
  b.circle(x, -1.096, 0.361, 0.18, snow, 20, 0.35)
  b.line([x, -1.096, 0.371], [x - 0.084, -1.033, 0.371], 0.032, night)
  b.line([x, -1.096, 0.373], [x + 0.121, -1.021, 0.373], 0.029, night)
  for (let i = -3; i <= 3; i++) b.circle(x + i * 0.131, -1.982, 0.311, 0.05, snow, 10, 0.43)
  b.glow(x, -1.094, 0.379, 0.76, lamp, 0.67)
  b.block(2.375, -1.886, 0.175, 0.593, 2.196, 0.624, 0xf0af57)
  b.circle(2.375, -1.064, 0.193, 0.164, steel)
  b.circle(2.375, -1.064, 0.213, 0.127, lamp, 14, 0.23)
  shell(b, 2.375, -0.797, -0.061, 0.34, 0.344, [jade, 0x56b0a7, snow])
  finial(b, 2.375, -0.418, 0)
}

export function mexicoCity(b) {
  b.move(0, 0, 0, -0.131)
  b.block(0, -2.696, -0.274, 5.373, 2.22, 0.881, stone)
  b.block(0, -1.571, -0.219, 5.463, 0.127, 0.965, snow)
  for (const k of sides) {
    for (let i = 0; i < 4; i++) arch(b, k * (1.283 + i * 0.357), -1.955, -0.242, 0.127)
    b.block(k * 2.246, -1.577, -0.16, 0.822, 0.373, 0.725, stone)
    shell(b, k * 2.246, -1.386, -0.42, 0.475, 0.379, [0xb65325, gold, snow])
    finial(b, k * 2.246, -1.004, -0.34)
  }
  b.block(0, -1.068, -0.423, 2.355, 0.756, 0.792, 0xe2bb85)
  shell(b, 0, -0.705, -0.795, 1.176, 0.989, [0xaf321e, 0xdb4c15, 0xff8421, 0xffc332, 0xffda69, snow])
  b.block(0, -0.715, 0.387, 2.511, 0.124, 0.927, stone)
  b.block(0, -0.639, 0.399, 2.561, 0.049, 0.965, snow)
  finial(b, 0, 0.334, -0.548)
  b.block(0, -2.282, 0.422, 2.887, 2.497, 0.986, 0xffeed9)
  b.block(0, -1.033, 0.446, 2.985, 0.141, 1.033, stone)
  b.block(0, -0.935, 0.455, 3.012, 0.057, 1.084, snow)
  arch(b, 0, -1.928, 0.458, 0.756)
  for (const k of sides) {
    for (let j = 1; j <= 3; j++) {
      const a = (j * PI) / 8
      b.line([0, -1.928, 0.486], [k * 0.627 * sin(a), -1.928 + 0.627 * cos(a), 0.486], 0.046, steel)
    }
    for (const x of [0.908, 1.225]) {
      b.block(x * k, -2.041, 0.586, 0.202, 1.672, 0.243, 0xfff0cc)
      b.block(x * k, -1.232, 0.641, 0.296, 0.173, 0.29, stone)
    }
    b.pane(0.39 * k, -2.207, 0.493, 0.078, 0.575, steel)
  }
  b.circle(0, -1.928, 0.503, 0.123, steel)
  b.glow(0, -1.778, 0.546, 1.235, lamp, 0.64)
}

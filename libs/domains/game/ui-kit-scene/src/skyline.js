import { cagnes, edinburgh, obeliai, zurich } from './skyline-europe.js'
import { newYork, shanghai, melbourne, mexicoCity } from './skyline-cities.js'

const snow = 0xecf5ff
const slate = 0x304568
const copper = 0xb1443c
const warm = 0xffc364

function city(b) {
  for (const [i, h] of [1.73, 2.48, 1.5, 2.9, 2.2, 1.6].entries()) {
    b.move((i - 2.5) * 0.91, -3.58, -i * 0.06, -0.22)
    b.block(0, h / 2, 0, 0.88, h, 0.76, i % 2 ? slate : 0x426b86)
    for (let y = 0.25; y < h - 0.1; y += 0.19) {
      b.pane(0, y, 0.02, 0.82, 0.091, 0x193154)
      for (let j = -2; j <= 2; j++)
        if (b.random() > 0.68) b.pane(j * 0.16, y, 0.038, 0.11, 0.077, warm, 0.82, 0.3)
    }
    b.block(0, h, 0.02, 0.9, 0.065, 0.8, snow)
    if (i === 3) {
      b.pane(0, h + 0.29, -0.1, 0.04, 0.62, slate)
      b.glow(0, h + 0.6, -0.09, 0.22, 0xff463e, 1, 0.5)
    }
  }
}

function lighthouse(b) {
  b.move(0, -3.9, 0)
  for (let i = 0; i < 5; i++) {
    const y = i * 0.55
    const w = 0.62 - i * 0.052
    b.face(i % 2 ? copper : snow, 1, [
      [-w, y, 0],
      [w, y, 0, 0.63],
      [w - 0.052, y + 0.55, 0, 0.63],
      [-w + 0.052, y + 0.55, 0],
    ])
    if (i % 2 === 0) b.circle(0, y + 0.28, 0.02, 0.082, slate, 10)
  }
  b.block(0, 2.77, 0.09, 1.1, 0.13, 0.84, slate)
  b.pane(0, 3.06, 0.02, 0.62, 0.49, warm, 1, 0.32)
  for (const s of [-1, 1]) b.pane(0.302 * s, 3.06, 0.038, 0.083, 0.49, slate)
  b.face(copper, 1, [
    [-0.52, 3.3, 0.04],
    [0.52, 3.3, 0.04],
    [0, 3.71, -0.1],
  ])
  b.glow(0, 3.06, 0.1, 1.2, warm, 1.09)
}

function pagoda(b) {
  b.move(0, -3.88, 0)
  b.block(0, 1.68, 0, 0.84, 3.36, 0.86, copper)
  for (let i = 0; i < 5; i++) {
    const y = 1 + i * 0.59
    const w = 1.48 - i * 0.145
    for (const s of [-1, 1]) {
      b.pane(s * 0.23, y - 0.179, 0.015, 0.22, 0.19, warm, 0.93, 0.32)
      const tip = [s * w, y + 0.145, 0.094]
      const eave = [s * w * 0.61, y, 0.094]
      const ridge = [0, y + (i === 4 ? 0.51 : 0.31), 0.04]
      const corner = [s * w * 0.46, y + 0.16, 0.05]
      b.face(slate, 1, [tip, eave, corner])
      b.face(slate, 1, [eave, [0, y, 0.094], ridge, corner])
      b.line(tip, eave, 0.071, snow)
      b.line(eave, [0, y, 0.094], 0.071, snow)
      b.glow(s * w * 0.89, y + 0.031, 0.13, 0.16, warm, 0.9, 0.5)
    }
  }
  b.pane(0, 4.01, -0.08, 0.045, 0.74, slate)
  b.circle(0, 4.34, -0.06, 0.073, warm, 8)
}

function palms(b) {
  for (const [x, scale] of [
    [-1.6, 0.71],
    [0, 1],
    [0.95, 0.81],
  ]) {
    b.move(x, -4, 0, 0, scale)
    b.line([-0.37, 0, 0], [-0.08, 1.8, 0], 0.141, 0x6a3c36)
    b.line([-0.08, 1.78, 0], [0, 3.1, 0], 0.111, 0x805642)
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const w = side * [0.61, 1.21, 1.45, 0.93][k]
        const height = 0.62 - k * 0.41 + 0.16 * b.random()
        const frond = (t) => [w * t, 3.1 + height * t + 1.7 * t * (1 - t), k * 0.04]
        for (let i = 0; i < 9; i++) {
          const a = frond(i / 9)
          const c = frond((i + 1) / 9)
          const leaf = 0.25 * Math.sin(((i + 0.5) * Math.PI) / 9)
          b.line(a, c, 0.033, 0x88af8b)
          b.face(i % 2 ? 0x16665b : 0x287567, 1, [
            a,
            c,
            [c[0] + 0.12 * side, c[1] - leaf, c[2] + 0.02],
            [a[0] + 0.1 * side, a[1] - leaf * 0.84, a[2] + 0.02],
          ])
        }
      }
    }
  }
}

export const skyline = {
  city,
  lighthouse,
  pagoda,
  palms,
  cagnes,
  edinburgh,
  obeliai,
  zurich,
  newYork,
  shanghai,
  melbourne,
  mexicoCity,
}

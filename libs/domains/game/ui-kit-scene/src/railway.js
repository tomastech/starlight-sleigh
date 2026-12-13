const snow = 0xe9e9d8
const iron = 0x27365b

function stone({ face, pane }) {
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * 2.4
    const arc = (i, r) => [
      x - Math.cos((i * Math.PI) / 12) * r,
      -3.78 + Math.sin((i * Math.PI) / 12) * r,
      0.01,
    ]
    for (let i = 0; i < 12; i++) {
      const a = arc(i, 0.989),
        d = arc(i + 1, 0.989)
      face(0x23356c, 1, [a, d, [d[0], -2.638, 0], [a[0], -2.638, 0]])
      face(i % 2 ? 0x4c5791 : 0x586299, 1, [arc(i, 0.883), arc(i + 1, 0.883), d, a])
    }
    for (const s of [-1, 1]) {
      pane(x + s * 1.042, -3.946, 0, 0.316, 2.483, 0x273971)
      pane(x + s * 0.94, -3.781, 0.011, 0.133, 0.178, 0x586299)
    }
    pane(x, -2.819, 0.024, 0.158, 0.215, 0x899ac0)
  }
}

function trestle({ pane, line, glow }) {
  const cedar = 0xa65540
  for (let x = -5; x <= 5; x += 2) {
    for (const s of [-1, 1]) {
      line([x + s * 0.32, -2.7, 0], [x + s * 0.81, -5, 0], 0.145, cedar)
      line([x + s * 0.36, -2.82, 0.03], [x - s * 0.65, -4.13, 0.03], 0.089, 0xe9985d)
    }
    pane(x, -2.792, 0.05, 1.23, 0.12, cedar)
    pane(x, -4.162, 0.05, 1.68, 0.14, cedar)
    pane(x, -2.47, -0.26, 0.082, 0.49, cedar)
    pane(x, -2.189, -0.25, 0.123, 0.165, 0xffc763, 0.83, 0.15 * x + 1)
    pane(x, -2.08, -0.23, 0.211, 0.061, snow)
    glow(x, -2.18, -0.22, 0.38, 0xff943a, 0.72)
    if (x < 5) pane(x + 1, -2.348, -0.27, 2, 0.049, cedar)
  }
}

function truss({ pane, line }) {
  const steel = 0xc45142
  for (const x of [-3, 3]) {
    const chord = (i, lift, z) => [
      x - 2.94 + i * 0.735,
      -2.64 + 0.96 * Math.sin((i * Math.PI) / 8) + lift,
      z,
    ]
    for (let i = 0; i < 8; i++) {
      const a = chord(i, 0, -0.32)
      const b = chord(i + 1, 0, -0.32)
      line(a, b, 0.115, steel)
      line(chord(i, 0.072, -0.31), chord(i + 1, 0.072, -0.31), 0.042, snow)
      if (i) pane(a[0], (a[1] - 2.64) / 2, -0.34, 0.062, a[1] + 2.64, steel)
      const [top, base] = i < 4 ? [b, a] : [a, b]
      line([top[0], top[1], -0.35], [base[0], -2.64, -0.35], 0.053, 0x99394a)
    }
    for (const s of [-1, 1]) pane(x + s * 2.817, -3.79, 0, 0.366, 2.32, iron)
  }
}

function girder({ pane, line }) {
  pane(0, -2.857, 0, 12, 0.36, 0x286777)
  pane(0, -3.033, 0.02, 12, 0.06, 0x92b5bf)
  for (let i = 0; i < 20; i++) pane((i - 9.5) * 0.6, -2.857, 0.01, 0.085, 0.36, iron)
  for (const x of [-5.8, 0, 5.8]) {
    pane(x, -3.974, -0.04, 0.39, 2.1, iron)
    pane(x, -2.107, -0.33, 0.067, 1.344, 0x355765)
    pane(x, -1.571, -0.31, 0.39, 0.067, 0x60868e)
    pane(x, -1.528, -0.3, 0.392, 0.034, snow)
    if (x > 0) continue
    const wire = (t) => [x + 5.8 * t, -1.49 - 0.68 * t * (1 - t), -0.35]
    for (let i = 0; i < 8; i++) line(wire(i / 8), wire((i + 1) / 8), 0.027, iron)
  }
}

const spans = { stone, trestle, truss, girder }

export function bridge(b, style) {
  b.move(0, 0, 0)
  spans[style](b)
  b.pane(0, -2.69, 0.07, 12, 0.119, iron)
  b.pane(0, -2.646, 0.1, 12, 0.068, snow)
  for (let i = 0; i < 48; i++) b.pane((i - 23.5) / 4, -2.621, 0.18, 0.129, 0.057, 0x774a40)
  b.pane(0, -2.589, 0.22, 12, 0.05, 0xb5c9d6)
}

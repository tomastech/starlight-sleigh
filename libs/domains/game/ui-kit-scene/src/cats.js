import * as T from 'three'
import { ellipse, fade, merge, surface } from './sculpt.js'
import { animateKitten } from './kitten-motion.js'

const { sin, cos, abs, PI } = Math
const cream = 0xffeed1
const black = 0x130e18
const gold = 0xffbd3b
const pink = 0xf07879
const coats = [
  {
    main: 0x3e3d50,
    shade: 0x1e1d30,
    bib: 0xede2cd,
    iris: 0xb2f83f,
    chin: 0x827077,
    ribbon: 0xc0182d,
  },
  { main: 0xf9a444, shade: 0xad401e, bib: 0xffe7b6, chin: 0xffe4b7, ribbon: 0x157359, iris: 0x91d9ff },
  {
    main: 0xfbf0d4,
    shade: 0x673223,
    bib: 0xfff7e3,
    iris: 0x69c1ab,
    chin: 0xfff7e6,
    ribbon: 0xb6122a,
  },
]
const bead = new T.SphereGeometry(1, 18, 12)
const iris = glassIris()
const joint = (parent, x = 0, y = 0, z = 0) => {
  const group = new T.Group()
  group.position.set(x, y, z)
  parent.add(group)
  return group
}

function glassIris() {
  const shape = new T.SphereGeometry(1, 32, 18)
  const p = shape.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    const flare = fade(0.54, -0.8, y)
    const rays = 0.1 * cos(15 * Math.atan2(y, x))
    const tint = (0.39 + 1.2 * flare + rays) * fade(1, 0.87, Math.hypot(x, y))
    colors.push(tint, tint, tint + 0.16 * (1 - flare))
  }
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return shape
}

function pelt(index, coat) {
  const g = new T.SphereGeometry(1, 80, 66)
  const p = g.attributes.position
  const primary = new T.Color(coat.main)
  const dark = new T.Color(coat.shade)
  const bib = new T.Color(coat.bib)
  const blush = new T.Color(0xed8466)
  const current = new T.Color()
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const a = abs(x)
    const ridge = a * (1 + 0.33 * y) + 0.036 * sin(7 * y + a * 3)
    const cheek = Math.exp(-((y + 0.22) ** 2) * 7)
    const fluff = fade(0.77, 0.96, a) * fade(-0.69, -0.47, y) * fade(0.225, 0.011, y)
    const wave = cos((y - a * 0.23 + 0.136) * 27)
    const ruff = fluff * (0.008 + 0.021 * (0.5 + 0.5 * wave) ** 1.15)
    const eye = Math.exp(-(((a - 0.426) ** 2 + (y - 0.078) ** 2) * 23))
    current.copy(primary).multiplyScalar(0.92 + 0.125 * y)
    if (index === 2) {
      current.lerp(
        dark,
        fade(y * 0.19 + 0.22, y * 0.19 + 0.39, a + 0.264 * y) * fade(-0.23, -0.04, y) * 0.86,
      )
    }
    if (index !== 0) {
      for (let k = 0; k < 3; k++) {
        const stripe = abs(ridge - 0.33 * k)
        const w = 0.034 + (y - 0.42) * 0.039
        current.lerp(
          dark,
          (1 - fade(w * 0.68, w + 0.076, stripe)) * fade(0.179 + 0.093 * k, 0.414 + 0.107 * k, y),
        )
      }
      const stripes = 0.5 + 0.5 * wave
      current.lerp(dark, fade(0.53, 0.87, a) * fade(0.39, 0.98, stripes) * cheek * 0.95)
      current.lerp(blush, 0.54 * cheek * eye)
    }
    current.lerp(bib, (1 - fade(-0.52, -0.21, y)) * (1 - fade(0.2, 0.82, a)))
    current.multiplyScalar(1 - 0.38 * eye)
    colors.push(current.r, current.g, current.b)
    p.setXYZ(
      i,
      x * (0.335 * (1 + 0.109 * cheek) + ruff),
      y * 0.303 + ruff * (0.37 + 0.22 * sin(y * 13)),
      (z + 0.094 * cheek - (z > 0 ? 0.079 * eye : 0)) * 0.29,
    )
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

const pawPad = surface(
  (x, y, z) => {
    const palm = ellipse(x, y, z - 0.013, 0.101, 0.076, 0.098)
    const center = ellipse(x, y + 0.021, z - 0.082, 0.04, 0.055, 0.049)
    const sides = ellipse(abs(x) - 0.055, y + 0.018, z - 0.07, 0.041, 0.05, 0.046)
    return merge(palm, merge(center, sides, 0.006), 0.016)
  },
  [-0.13, -0.11, -0.109],
  [0.13, 0.11, 0.159],
  0.0105,
  (x, y, z) => {
    const toe = Math.min(abs(x), abs(abs(x) - 0.055))
    const bean = Math.hypot(toe, z - 0.085 + 0.25 * abs(x))
    const palm = Math.hypot(x * 0.71, z - 0.012 - 0.011 * cos(60 * x))
    const spot = Math.max(fade(0.026, 0.016, bean), fade(0.041, 0.032, palm))
    const shade = spot * fade(-0.035, -0.058, y)
    return new T.Color(1, 1 - 0.74 * shade, 1 - 0.59 * shade)
  },
)

const muzzle = surface(
  (x, y, z) => {
    const cheek = ellipse(abs(x) - 0.066, y + 0.086, z - 0.286, 0.107, 0.087, 0.058)
    const bridge = ellipse(x, y + 0.077, z - 0.289, 0.107, 0.065, 0.044)
    return merge(cheek, bridge, 0.025)
  },
  [-0.201, -0.193, 0.206],
  [0.201, 0.018, 0.366],
  0.0105,
)

function ear(s, parent, sign, coat, index) {
  const ear = joint(parent, sign * 0.204, 0.137, -0.021)
  const points = [],
    indices = [],
    colors = []
  const count = 42,
    rows = 27
  const tint = new T.Color(),
    main = new T.Color(index === 2 ? coat.shade : coat.main)
  const rose = new T.Color(index === 0 ? 0xd98987 : 0xff9886)
  const edge = new T.Color(index === 0 ? 0x70595f : 0xffcb89)
  const tuft = new T.Color(index === 0 ? 0xb7a3a2 : cream)
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const w = 0.157 * (1 - t ** 1.37) ** 0.663 * (0.842 + 0.158 * fade(0, 0.39, t))
    for (let j = 0; j < count; j++) {
      const a = (2 * PI * j) / count,
        x = cos(a),
        z = sin(a)
      const hollow = Math.max(0, z) ** 2
      points.push(
        sign * (0.096 * t - 0.018 * sin(PI * t) - 0.059 * (1 - t) ** 3) + w * x,
        -0.077 + 0.361 * t + 0.023 * x * sign * (1 - t),
        0.012 + 0.029 * t + w * z * (0.72 - 0.592 * hollow),
      )
      tint.copy(main)
      tint.lerp(edge, fade(0.01, 0.5, z) * 0.9)
      tint.lerp(rose, fade(0.35, 0.8, z) * fade(1, 0.74, t))
      tint.multiplyScalar(0.92 + 0.08 * t - 0.28 * hollow * (1 - fade(0.32, 0.91, t)))
      const part = 0.52 + 0.074 * sin(x * 14 * sign + 0.57) + 0.115 * x * sign
      tint.lerp(tuft, hollow * fade(part + 0.13, part - 0.058, t) * 0.83)
      colors.push(tint.r, tint.g, tint.b)
      const k = i * count + j,
        next = i * count + ((j + 1) % count)
      if (i < rows) indices.push(k, k + count, next, next, k + count, next + count)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  s.add(ear, geo, 0xffffff, [0, 0, 0], [1, 1, 1])
  return ear
}

function plume(s, root, coat, index) {
  const sign = index === 0 ? -1 : 1
  const tail = joint(root, sign * 0.104, -0.399, -0.16)
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(sign * 0.2, 0.008, -0.05),
    new T.Vector3(sign * 0.345, 0.1, -0.046),
    new T.Vector3(sign * 0.427, 0.284, -0.032),
    new T.Vector3(sign * 0.552, 0.359, 0.008),
    new T.Vector3(sign * 0.658, 0.323, 0.06),
  ])
  const tube = new T.TubeGeometry(path, 40, 1, 10)
  const { position, normal, uv } = tube.attributes
  const tint = new T.Color()
  const dark = new T.Color(coat.shade)
  const point = new T.Vector3()
  const bib = new T.Color(coat.bib)
  const colors = []
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const radius = (0.061 + 0.017 * sin(u * PI)) * Math.sqrt(1 - Math.max(0, u * 12.5 - 11.5) ** 2)
    point.fromBufferAttribute(normal, i)
    point.multiplyScalar(radius - 1)
    position.setXYZ(
      i,
      position.getX(i) + point.x,
      position.getY(i) + point.y,
      position.getZ(i) + point.z,
    )
    tint.setHex(coat.main)
    tint.lerp(dark, fade(-0.15, 0.6, sin(u * 28)) * 0.89)
    tint.lerp(bib, fade(0.8, 0.86, u))
    colors.push(tint.r, tint.g, tint.b)
  }
  tube.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  tube.computeVertexNormals()
  s.add(tail, tube, 0xffffff, [0, 0, 0], [1, 1, 1])
  return tail
}

function haunches(s, root, coat) {
  const rump = joint(root, 0, -0.21, -0.058)
  const shape = new T.SphereGeometry(1, 36, 32)
  const p = shape.attributes.position
  const main = new T.Color(coat.main)
  const bib = new T.Color(coat.bib)
  const shade = new T.Color(coat.shade)
  const tint = new T.Color()
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const stripe = fade(-0.1, 0.65, cos(14 * y + 1.8 * z)) * fade(0.7, 0.93, abs(x))
    const edge = z + 0.058 * y + 0.022 * cos(34 * x + 5 * y)
    tint
      .copy(main)
      .lerp(shade, stripe)
      .lerp(bib, fade(0.47, 0.58, edge))
    colors.push(tint.r, tint.g, tint.b)
    p.setXYZ(i, x * (0.25 - 0.032 * y), y * 0.277, z * (0.222 - 0.017 * y))
  }
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shape.computeVertexNormals()
  s.add(rump, shape, 0xffffff, [0, -0.113, -0.038], [1, 1, 1])
  for (const sign of [-1, 1]) {
    s.oval(rump, coat.main, [sign * 0.148, -0.254, -0.015], [0.111, 0.159, 0.135], [0, 0, sign * 0.23])
    s.add(rump, pawPad, coat.bib, [sign * 0.171, -0.352, 0.093], [0.94, 1, 1], [-0.8, 0, sign * 0.21])
  }
  return rump
}

function legs(s, root, index, coat) {
  const paws = []
  let mitten
  for (const sign of [-1, 1]) {
    const side = (n) => sign * n
    const drop = index === 2 ? -side(0.042) : index === 0 ? side(-0.032) : side(0.009)
    const shoulder = joint(root, side(0.166), -0.239, -0.037)
    const x = index === 0 ? 0.045 - side(0.027) : side(0.015)
    const y = (index === 0 ? -0.262 : -0.097) - drop
    const z = index === 0 ? 0.246 : 0.169
    paws.push(shoulder)
    s.cord(
      shoulder,
      coat.main,
      [
        [0, 0, 0],
        [x * 0.52 + side(0.022), y * 0.63, z * 0.48],
        [x, y, z],
      ],
      [0.085, 0.092, 0.07],
      14,
    )
    s.add(shoulder, pawPad, coat.bib, [x, y, z], [1, 1, 1])
    if (sign < 0) mitten = joint(shoulder, x - 0.045, y, z + 0.205)
  }
  return { paws, mitten }
}

function kitten(s, body, index, x, y, z, yaw, roll) {
  const coat = coats[index]
  const root = joint(body, x, y, z),
    head = joint(root),
    eyes = joint(head, 0, 0.026, 0)
  const pupils = [],
    lids = joint(head)
  const mouth = joint(head, 0, -0.137, 0.318)
  const bell = joint(root, 0, -0.245, 0.168)
  const tail = plume(s, root, coat, index)
  const rump = haunches(s, root, coat)
  const { paws, mitten } = legs(s, root, index, coat)
  root.name = ['Charcoal', 'Marmalade', 'Tabby'][index]
  const ears = []
  const spot = (parent, color, pos, size, angle) => s.add(parent, bead, color, pos, size, angle)
  s.add(head, pelt(index, coat), 0xffffff, [0, 0, 0], [1, 1, 1])
  const crownTint = new T.Color(coat.main)
  const shade = new T.Color(coat.shade)
  for (const [dx, h, b] of [
    [-0.046, 0.315, 0.125],
    [0.02, 0.332, 0.062],
    [0.077, 0.308, 0.21],
  ]) {
    const c = crownTint.clone().lerp(shade, b)
    s.cord(
      head,
      c.getHex(),
      [
        [dx + 0.022, 0.207, 0.012],
        [dx + 0.017, 0.255, 0.019],
        [dx - 0.001, 0.284, 0.023],
        [dx - 0.021, h - 0.021, 0.026],
        [dx - 0.048, h - 0.008, 0.029],
        [dx - 0.064, h, 0.03],
      ],
      [0.032, 0.036, 0.026, 0.016, 0.008, 0.0001],
      12,
      1.6,
    )
  }
  s.add(head, muzzle, coat.chin, [0, 0, 0], [1, 1, 1])
  for (const sign of [-1, 1]) {
    ears.push(ear(s, head, sign, coat, index))
  }
  s.bake(s.kitten)
  s.oval(root, coat.ribbon, [0, -0.253, 0], [0.239, 0.062, 0.183])
  spot(bell, gold, [0, -0.066, 0.026], [0.058, 0.058, 0.053])
  spot(bell, black, [0, -0.082, 0.077], [0.013, 0.013, 0.006])
  spot(bell, cream, [-0.021, -0.038, 0.066], [0.016, 0.011, 0.007])
  s.cord(
    bell,
    0x84311d,
    [
      [-0.047, -0.076, 0.056],
      [0, -0.084, 0.077],
      [0.047, -0.076, 0.056],
    ],
    0.005,
  )
  spot(mouth, 0x441225, [0, -0.027, 0], [0.071, 0.061, 0.024])
  spot(mouth, pink, [0, -0.059, 0.017], [0.045, 0.021, 0.011])
  for (const sign of [-1, 1]) {
    const side = (n) => n * sign
    const smile = [
      [0, -0.078, 0.368],
      [0, -0.13, 0.345],
      [side(0.05), -0.153, 0.331],
      [side(0.091), -0.129, 0.345],
    ]
    s.cord(head, black, smile, [0.008, 0.011, 0.012, 0.003], 6)
    for (let i = -1; i <= 1; i++) {
      s.cord(
        head,
        index === 0 ? cream : 0x643a2d,
        [
          [side(0.096), -0.091 + i * 0.018, 0.344],
          [side(0.251), -0.098 + 0.044 * i, 0.337],
          [side(0.397 - 0.022 * i), -0.125 + 0.078 * i, 0.307],
        ],
        [0.004, 0.005, 0.001],
        4,
      )
    }
    s.cord(
      lids,
      black,
      [
        [side(0.059), 0.018, 0.282],
        [side(0.137), -0.018, 0.272],
        [side(0.192), -0.007, 0.255],
        [side(0.225), 0.015, 0.221],
      ],
      [0.006, 0.017, 0.014, 0.002],
      7,
    )
    const eye = joint(eyes, side(0.141), 0, 0.248)
    eye.rotation.y = side(0.326)
    spot(eye, black, [0, 0, 0], [0.109, 0.117, 0.037])
    s.add(eye, iris, coat.iris, [0, -0.003, 0.009], [0.098, 0.106, 0.038])
    const pupil = joint(eye, 0, 0, 0.034)
    pupils.push(pupil)
    spot(pupil, 0x0b0810, [0, 0, 0], [index === 0 ? 0.058 : 0.067, 0.083, 0.029])
    spot(eye, 0xfffcf5, [-0.021, 0.052, 0.059], [0.027, 0.028, 0.013])
    spot(eye, cream, [0.032, -0.023, 0.064], [0.011, 0.011, 0.006])
  }
  spot(head, 0x56202a, [0, -0.063, 0.341], [0.051, 0.041, 0.03])
  spot(head, pink, [0, -0.058, 0.351], [0.048, 0.033, 0.031])
  spot(head, 0xffcfb2, [-0.012, -0.048, 0.378], [0.016, 0.009, 0.006])
  s.bake()
  const animate = animateKitten(index, yaw, roll, {
    root,
    head,
    eyes,
    pupils,
    lids,
    ears,
    paws,
    tail,
    rump,
    bell,
    mouth,
  })
  return { animate, mitten }
}

export function kittens(s, body) {
  const charcoal = kitten(s, body, 0, -4.114, 0.946, 0.234, 0.38, -0.105)
  const marmalade = kitten(s, body, 1, -3.29, 1.014, 0.438, 0.294, 0.164)
  const tabby = kitten(s, body, 2, -0.283, 0.573, 0.704, 0.166, -0.089)
  const crew = [charcoal, marmalade, tabby]
  return {
    mittens: crew.map((cat) => cat.mitten),
    romp(t, dt, cues) {
      const { delivery } = cues
      for (let i = 0; i < crew.length; i++)
        crew[i].animate(t, dt, cues, delivery?.sender === i ? delivery : null)
    },
  }
}

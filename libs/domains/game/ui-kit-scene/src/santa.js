import * as T from 'three'
import { clamp, ellipse, fade, merge, mix, surface } from './sculpt.js'

const gold = 0xffb324
const glint = 0xffdf74
const velvet = 0xe50c27
const wool = 0xfff5df
const snow = 0xfffcf5
const cocoa = 0x421628
const black = 0x200f25
const pi = Math.PI
const { sin, cos, abs, sqrt } = Math

function rings(count, sides, sample, loop = false) {
  const pos = [],
    indices = []
  for (let i = 0; i < (loop ? count : count + 1); i++) {
    for (let j = 0; j < sides; j++) {
      const t = i / count,
        a = (2 * pi * j) / sides
      pos.push(...sample(t, a))
      if (i === count) continue
      const k = (i + 1 === count && loop ? 0 : i + 1) * sides
      const p = i * sides + j,
        q = i * sides + ((j + 1) % sides)
      const r = k + j,
        s = k + ((j + 1) % sides)
      indices.push(p, r, q, q, r, s)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function stockingCap(s, hat) {
  const base = new T.Bone(),
    tassel = new T.Bone()
  hat.add(base)
  base.add(tassel)
  tassel.position.set(-0.718, 0.413, 0.028)
  const rail = (points) => new T.CatmullRomCurve3(points.map(([x, y, r]) => new T.Vector3(x, y, r)))
  const outer = rail([
    [0.557, 0.008, 0.555],
    [0.49, 0.304, 0.514],
    [0.284, 0.548, 0.425],
    [-0.016, 0.677, 0.332],
    [-0.364, 0.674, 0.232],
    [-0.703, 0.572, 0.153],
    [-0.889, 0.492, 0.09],
    [-0.94, 0.424, 0.033],
  ])
  const inner = rail([
    [-0.554, 0.008],
    [-0.513, 0.108],
    [-0.5, 0.187],
    [-0.528, 0.248],
    [-0.637, 0.296],
    [-0.752, 0.32],
    [-0.834, 0.344],
    [-0.903, 0.368],
  ])
  const colors = [],
    weights = [],
    joints = []
  const color = new T.Color(velvet)
  const cap = rings(48, 48, (u, a) => {
    const hi = outer.getPoint(u),
      lo = inner.getPoint(u)
    const w = fade(0.42, 0.91, u)
    weights.push(1 - w, w, 0, 0)
    joints.push(0, 1, 0, 0)
    const drape = 0.018 * cos(7 * a + 0.7 + 1.6 * u) + 0.009 * cos(11 * a - 3 * u)
    const fold = 1 + drape * (1 - 0.83 * sin(pi * u))
    const across = 0.5 + 0.5 * cos(a) * fold
    const light = 0.955 + 0.053 * cos(a) - 0.088 * w + 1.8 * drape
    colors.push(color.r * light, color.g * light, color.b * light)
    return [mix(lo.x, hi.x, across), mix(lo.y, hi.y, across), 0.03 * w + hi.z * sin(a) * fold]
  })
  cap.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  cap.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  cap.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  const mesh = new T.SkinnedMesh(cap, s.fabric)
  mesh.name = 'Santa hat'
  mesh.frustumCulled = false
  hat.add(mesh)
  hat.updateWorldMatrix(true, true)
  mesh.bind(new T.Skeleton([base, tassel]))

  const brim = rings(
    144,
    26,
    (u, b) => {
      const a = 2 * pi * u
      const roll =
        0.008 * cos(16 * a + 0.52 * sin(b)) + 0.005 * sin(11 * a - b) + 0.002 * cos(23 * a + 3 * b)
      const r = 0.515 + (0.145 + roll) * cos(b)
      return [
        r * cos(a),
        0.044 + 0.022 * cos(a) + 0.006 * sin(3 * a) - (0.135 + roll) * sin(b),
        0.987 * r * sin(a),
      ]
    },
    true,
  )
  s.add(hat, brim, wool, [0, 0, 0], [1, 1, 1])
  const pom = new T.SphereGeometry(1, 40, 28)
  const pos = pom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const r =
      1 +
      0.043 * sin(8 * x + 2 * z) * cos(8 * y - 5 * z) +
      0.027 * sin(13 * z - 6 * y) * sin(9 * x + 2 * y)
    pos.setXYZ(i, r * x, r * y, r * z)
  }
  pom.computeVertexNormals()
  s.add(tassel, pom, snow, [-0.208, -0.008, 0.024], [0.186, 0.191, 0.187])
  return tassel
}

function coat(s, rider) {
  function field(x, y, z) {
    const body = ellipse(x, y - 0.322, z, 0.65, 0.724, 0.527)
    if (x < -0.29 || y > 0.968 || y < 0.004 || abs(z) < 0.032) return body
    const near = z > 0
    const shoulder = ellipse(x - 0.051, y - 0.564, abs(z) - (near ? 0.385 : 0.363), 0.244, 0.238, 0.218)
    const reach = near ? 1 : 1.173
    const u = clamp((x - 0.043) / reach)
    const dy = y - (0.298 + 0.909 * (u - 0.552) ** 2 + (near ? 0 : 0.144 * u))
    const dz = abs(z) - (0.37 + (near ? 0.117 : 0.085) * sin(u * pi) - 0.112 * u * u)
    const dx = x - 0.043 - reach * u
    const radius = 0.217 + 0.016 * sin(1.33 * pi * u) - 0.062 * u * u
    const sleeve = sqrt(dx * dx + dy * dy + dz * dz) - radius
    const wrist = near ? 0.966 : 1.151
    const trim = 0.85 * (x - wrist) + 0.52 * (y - (near ? 0.456 : 0.596))
    const arm = merge(shoulder, Math.max(sleeve, trim), 0.105)
    return merge(body, arm, 0.047)
  }
  const geo = surface(field, [-0.76, -0.48, -0.77], [1.37, 1.15, 0.77], 0.033)
  s.add(rider, geo, velvet, [0, 0, 0], [1, 1, 1])
}

function beard(s, head) {
  function field(x, y, z) {
    const u = abs(x)
    const cheek = ellipse(x, y + 0.33, z - 0.221, 0.544, 0.388, 0.461)
    const chin = ellipse(x, y + 0.475, z - 0.274, 0.349, 0.27, 0.35)
    const side = ellipse(u - 0.505 + 0.14 * (y + 0.194), y + 0.216, z - 0.236, 0.134, 0.251, 0.148)
    const curl = ellipse(u - 0.445 - 0.28 * (y + 0.376), y + 0.378, z - 0.365, 0.164, 0.203, 0.197)
    const lower = ellipse(u - 0.288 - 0.32 * (y + 0.552), y + 0.538, z - 0.391, 0.166, 0.223, 0.227)
    const tip = ellipse(u - 0.108 - 0.21 * (y + 0.646), y + 0.643, z - 0.41, 0.148, 0.176, 0.207)
    const left = merge(side, curl, 0.056)
    const right = merge(lower, tip, 0.047)
    const scallop = merge(left, right, 0.045)
    return merge(merge(cheek, chin, 0.076), scallop, 0.046)
  }
  const base = new T.Color(0xeddfcf),
    ivory = new T.Color(snow)
  const tint = new T.Color()
  const geo = surface(field, [-0.73, -0.92, -0.31], [0.73, 0.14, 0.77], 0.023, (x, y, z) => {
    const wave = sin(39 * (x + 0.175 * sin(8 * y + 5 * x) - 0.16 * z))
    return tint.copy(base).lerp(ivory, 0.34 + 0.61 * fade(0.225, 0.622, z) + 0.034 * wave)
  })
  s.add(head, geo, 0xffffff, [0, 0, 0], [1, 1, 1])
}

export function santa(s, body, joint) {
  const { cord, oval } = s
  const rider = joint(body, -2.14, -0.27, 0)
  const head = joint(rider, 0.085, 1.24, 0)
  const eyes = joint(head, 0, 0.03, 0)
  const hat = joint(rider, 0.056, 1.53, -0.012)
  const tassel = stockingCap(s, hat)
  const scarf = joint(rider, -0.28, 0.82, -0.21)
  const glove = joint(rider, 1.21, 0.53, 0.24)
  const ginger = 0xff975e

  coat(s, rider)
  oval(rider, 0x170e2f, [0.2, 0.06, 0], [0.53, 0.119, 0.55])
  oval(rider, 0x005544, [-0.095, 0.855, 0], [0.609, 0.19, 0.544])
  oval(rider, 0x099578, [-0.117, 0.905, 0.01], [0.597, 0.153, 0.534])
  oval(rider, 0x0dc198, [-0.458, 0.806, 0.148], [0.242, 0.197, 0.228])

  for (const sign of [-1, 1]) {
    const near = sign > 0
    const z = near ? 0.39 : -0.36
    const handX = near ? 1.18 : 1.365,
      handY = near ? 0.52 : 0.66
    const cuff = rings(15, 32, (u, a) => {
      const r = (0.215 + 0.004 * cos(12 * a)) * Math.sqrt(1 - (2 * u - 1) ** 4)
      return [u * 0.199 - 0.0995, r * cos(a), -r * sin(a)]
    })
    s.add(
      rider,
      cuff,
      wool,
      [handX - 0.202, handY - 0.073, near ? 0.32 : -0.29],
      [1, 1, 1],
      [0, near ? 0.3 : -0.3, 0.5],
    )
    oval(rider, 0x173749, [handX, handY, z * 0.625], [0.198, 0.164, 0.148], [0, 0, 0.43])
    oval(rider, 0x245364, [handX - 0.06, handY + 0.092, z * 0.686], [0.113, 0.09, 0.11], [0, 0, -0.37])
    oval(rider, gold, [handX - 0.04, handY, z * 0.981], [0.046, 0.044, 0.03])
  }

  oval(head, wool, [-0.02, -0.084, -0.073], [0.606, 0.598, 0.49])
  const face = new T.SphereGeometry(1, 64, 44)
  const { position } = face.attributes
  const colors = []
  const skin = new T.Color(0xffae78),
    blush = new T.Color(0xff6859),
    tone = new T.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const rosy =
      fade(1, 0.17, ((abs(x) - 0.591) / 0.343) ** 2 + ((y + 0.209) / 0.263) ** 2) * fade(0.3, 0.67, z)
    position.setZ(i, z + 0.062 * rosy * fade(-0.036, -0.207, y))
    colors.push(
      ...tone
        .copy(skin)
        .lerp(blush, 0.91 * rosy)
        .toArray(),
    )
  }
  face.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  face.computeVertexNormals()
  s.add(head, face, 0xffffff, [0, 0.006, 0.042], [0.543, 0.544, 0.517])
  beard(s, head)
  oval(head, cocoa, [0, -0.352, 0.661], [0.199, 0.13, 0.057])
  oval(head, 0xff6370, [0, -0.427, 0.682], [0.112, 0.047, 0.031])
  for (const sign of [-1, 1]) {
    const f = (x) => x * sign
    oval(head, ginger, [f(0.535), -0.053, 0.04], [0.096, 0.154, 0.106])
    const whisker = rings(30, 22, (u, a) => {
      const r = 0.117 * Math.max(0, sin(pi * u ** 0.742)) ** 0.79 * (1.16 - 0.46 * u)
      const x = 0.017 + 0.463 * u
      const y = -0.202 - 0.048 * sin(pi * u ** 1.25) + 0.028 * u ** 5
      const z = 0.625 + 0.026 * sin(pi * u) - 0.122 * u * u
      return [f(x), y + r * cos(a), z - r * 0.94 * sin(a) * sign]
    })
    s.add(head, whisker, snow, [0, 0, 0], [1, 1, 1])
    oval(eyes, black, [f(0.208), 0.003, 0.533], [0.063, 0.094, 0.046])
    oval(eyes, 0xffffff, [f(0.208) + 0.014, 0.039, 0.575], [0.023, 0.026, 0.016])
    cord(
      head,
      snow,
      [
        [f(0.116), 0.136, 0.54],
        [f(0.204), 0.173, 0.512],
        [f(0.322), 0.13, 0.438],
      ],
      [0.016, 0.04, 0.009],
      8,
    )
  }
  oval(head, 0xff7350, [0, -0.128, 0.606], [0.184, 0.14, 0.145])
  oval(head, 0xffab7a, [0.025, -0.082, 0.738], [0.053, 0.028, 0.013])

  const tails = []
  for (let i = 0; i < 2; i++) {
    const a = joint(scarf, 0, -0.091 * i, 0.085 * i)
    const b = joint(a, -0.837, 0.326, 0.074)
    const color = i ? 0x02856b : 0x0bb78e
    const tip = i ? -0.634 : -1.037
    cord(
      a,
      color,
      [
        [0, 0, 0],
        [-0.355, 0.247, 0.063],
        [-0.837, 0.326, 0.074],
      ],
      [0.109, 0.112, 0.106],
      9,
      0.458,
    )
    const arc = (x) => [x * tip, 0.029 - sin(x * pi * 1.225) * 0.092, 0.011 * cos(x * pi)]
    cord(b, color, [arc(-0.055), arc(0.33), arc(0.723), arc(1)], 0.109, 9, 0.45)
    for (const u of [0.795, 0.919]) {
      cord(b, glint, [arc(u), arc(u + 0.041)], 0.114, 9, 0.471)
    }
    for (let k = -2; k <= 2; k++) {
      cord(
        b,
        color,
        [
          [tip, 0.091 + k * 0.044, 0],
          [tip - 0.121, 0.106 + k * 0.051, 0],
        ],
        0.019,
      )
    }
    tails.push({ a, b })
  }
  return { rider, head, eyes, tassel, tails, glove }
}

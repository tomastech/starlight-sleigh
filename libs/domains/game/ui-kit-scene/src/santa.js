import * as T from 'three'
import { clamp, ellipse, fade, merge, mix, surface } from './sculpt.js'

const gold = 0xffb324
const glint = 0xffdf74
const velvet = 0xe50c27
const wool = 0xfff5df
const snow = 0xfffcf5
const cocoa = 0x421628
const black = 0x190f1d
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

function drape(parent, material, name, geometry, base, tip, colors, weights) {
  const joints = new Uint16Array(weights.length)
  for (let i = 1; i < joints.length; i += 4) joints[i] = 1
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  const mesh = new T.SkinnedMesh(geometry, material)
  mesh.name = name
  mesh.frustumCulled = false
  parent.add(mesh)
  parent.updateWorldMatrix(true, true)
  mesh.bind(new T.Skeleton([base, tip]))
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
    weights = []
  const color = new T.Color(velvet)
  const cap = rings(48, 48, (u, a) => {
    const hi = outer.getPoint(u),
      lo = inner.getPoint(u)
    const w = fade(0.42, 0.91, u)
    weights.push(1 - w, w, 0, 0)
    const drape = 0.034 * cos(7 * a + 0.7 + 1.6 * u) + 0.012 * cos(11 * a - 3 * u)
    const tuck = 0.053 * Math.exp(-65 * (u - 0.21 - 0.09 * cos(a)) ** 2)
    const fold = 1 + drape * (1 - 0.71 * sin(pi * u)) - tuck
    const across = 0.5 + 0.5 * cos(a) * fold
    const light = 0.955 + 0.053 * cos(a) - 0.088 * w + 1.8 * drape - 3 * tuck
    colors.push(color.r * light, color.g * light, color.b * light)
    return [mix(lo.x, hi.x, across), mix(lo.y, hi.y, across), 0.03 * w + hi.z * sin(a) * fold]
  })
  drape(hat, s.fabric, 'Santa hat', cap, base, tassel, colors, weights)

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
  holly(s, hat)
  const pom = new T.SphereGeometry(1, 40, 28)
  const pos = pom.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const r =
      1 +
      0.019 * sin(8 * x + 2 * z) * cos(8 * y - 5 * z) +
      0.008 * sin(13 * z - 6 * y) * sin(9 * x + 2 * y)
    pos.setXYZ(i, r * x, r * y, r * z)
  }
  pom.computeVertexNormals()
  s.add(tassel, pom, snow, [-0.208, -0.008, 0.024], [0.186, 0.191, 0.187])
  return tassel
}

function holly(s, hat) {
  for (const [x, y, z, tint] of [
    [-0.253, 0.108, -0.162, 0x007461],
    [0.072, 0.239, 0.045, 0x079576],
    [0.249, 0.093, 0.072, 0x006350],
  ]) {
    const leaf = rings(24, 10, (u, a) => {
      const arc = sin(pi * u)
      const r = 0.099 * arc ** 0.79 * (0.734 - 0.266 * cos(6 * pi * u)) * cos(a)
      return [
        -0.28 + x * u - 3.9 * y * r,
        0.082 + y * u + 3.9 * x * r,
        0.597 + z * u + 0.043 * arc - 0.36 * abs(r) - 0.019 * sin(a) * arc,
      ]
    })
    s.add(hat, leaf, tint, [0, 0, 0], [1, 1, 1])
    s.cord(
      hat,
      0x9bd079,
      [
        [-0.28, 0.082, 0.609],
        [-0.28 + x * 0.5, 0.082 + y * 0.5, 0.657 + z * 0.5],
        [-0.28 + x * 0.92, 0.082 + y * 0.92, 0.614 + z * 0.92],
      ],
      [0.009, 0.006, 0.002],
    )
  }
  for (const [x, y, z] of [
    [-0.306, 0.11, 0.637],
    [-0.217, 0.084, 0.681],
    [-0.295, 0.023, 0.644],
  ]) {
    s.oval(hat, 0xdb1026, [x, y, z], [0.059, 0.054, 0.061])
    s.oval(hat, 0xffc48a, [x + 0.012, y + 0.026, z + 0.049], [0.014, 0.013, 0.009])
  }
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
    const chin = ellipse(x, y + 0.528, z - 0.365, 0.33, 0.27, 0.298)
    const side = ellipse(u - 0.51 + 0.14 * (y + 0.194), y + 0.212, z - 0.241, 0.133, 0.247, 0.164)
    const curl = ellipse(u - 0.464 - 0.31 * (y + 0.376), y + 0.367, z - 0.385, 0.163, 0.205, 0.193)
    const lower = ellipse(u - 0.313 - 0.41 * (y + 0.552), y + 0.533, z - 0.447, 0.153, 0.217, 0.206)
    const tip = ellipse(u - 0.109 - 0.28 * (y + 0.645), y + 0.62, z - 0.436, 0.15, 0.17, 0.184)
    const locks = merge(merge(side, curl, 0.032), merge(lower, tip, 0.027), 0.026)
    const shape = merge(merge(cheek, chin, 0.076), locks, 0.046)
    if (abs(shape) > 0.04) return shape
    const wave = cos(33 * (x - 0.41 * x * y + 0.047 * sin(10 * y + 4 * x) - 0.33 * z))
    return shape + 0.008 * wave * fade(-0.2, -0.53, y)
  }
  const base = new T.Color(0xdac6d5),
    ivory = new T.Color(snow)
  const tint = new T.Color()
  const geo = surface(field, [-0.73, -0.92, -0.31], [0.73, 0.14, 0.77], 0.023, (x, y, z) => {
    const wave = sin(39 * (x + 0.175 * sin(8 * y + 5 * x) - 0.16 * z))
    const shade = fade(-0.4, -0.26, y) * fade(0.46, 0.24, abs(x))
    return tint.copy(base).lerp(ivory, 0.35 + 0.59 * fade(0.225, 0.622, z) + 0.11 * wave - 0.46 * shade)
  })
  s.add(head, geo, 0xffffff, [0, 0, 0], [1, 1, 1])
}

function outerwear(s, rider) {
  const { oval } = s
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
    const turn = [0, near ? 0.3 : -0.3, 0.5]
    const trim = rings(12, 32, (u, a) => {
      const r = (0.201 - 0.008 * u) * sqrt(1 - (2 * u - 1) ** 6)
      return [u * 0.108 - 0.054, r * cos(a), -r * sin(a)]
    })
    const piping = [handX - 0.296, handY - 0.13, near ? 0.36 : -0.33]
    s.add(rider, trim, 0x80102c, piping, [1, 1, 1], turn)
    s.add(rider, trim, 0xffc054, piping, [0.21, 1.026, 1.026], turn)
    const cuff = rings(15, 32, (u, a) => {
      const r = (0.215 + 0.004 * cos(12 * a)) * Math.sqrt(1 - (2 * u - 1) ** 4)
      return [u * 0.199 - 0.0995, r * cos(a), -r * sin(a)]
    })
    s.add(rider, cuff, wool, [handX - 0.202, handY - 0.073, near ? 0.32 : -0.29], [1, 1, 1], turn)
    oval(rider, 0x173749, [handX, handY, z * 0.625], [0.198, 0.164, 0.148], [0, 0, 0.43])
    oval(rider, 0x245364, [handX - 0.06, handY + 0.092, z * 0.686], [0.113, 0.09, 0.11], [0, 0, -0.37])
    oval(rider, gold, [handX - 0.04, handY, z * 0.981], [0.057, 0.056, 0.019])
    oval(rider, 0x008376, [handX - 0.04, handY, z * 1.026], [0.034, 0.034, 0.015])
  }
}

function cheeks(s, head) {
  s.oval(head, wool, [-0.02, -0.084, -0.073], [0.606, 0.598, 0.49])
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
    const socket =
      fade(1, 0, ((abs(x) - 0.382) / 0.23) ** 2 + ((y - 0.094) / 0.26) ** 2) * fade(0.4, 0.7, z)
    position.setZ(i, z + 0.09 * rosy * fade(-0.036, -0.207, y) - 0.027 * socket)
    colors.push(
      ...tone
        .copy(skin)
        .lerp(blush, 0.91 * rosy)
        .multiplyScalar(1 - 0.31 * socket)
        .toArray(),
    )
  }
  face.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  face.computeVertexNormals()
  s.add(head, face, 0xffffff, [0, 0.006, 0.042], [0.543, 0.544, 0.517])
  for (const sign of [-1, 1]) {
    s.oval(head, 0xff975e, [sign * 0.535, -0.053, 0.04], [0.096, 0.154, 0.106])
    s.oval(head, 0xd2523a, [sign * 0.586, -0.052, 0.071], [0.047, 0.091, 0.059])
    for (const [x, y, z] of [
      [0.297, -0.094, 0.507],
      [0.34, -0.067, 0.459],
      [0.364, -0.104, 0.439],
    ]) {
      s.oval(head, 0xffbc8b, [sign * x, y, z], [0.013, 0.01, 0.014])
    }
  }
  s.oval(head, 0xff7350, [0, -0.132, 0.606], [0.184, 0.148, 0.145])
  s.oval(head, 0xffb78a, [0.025, -0.082, 0.738], [0.044, 0.023, 0.013])
}

function smile(s, head, joint) {
  const jaw = joint(head, 0, -0.362, 0.644)
  jaw.name = 'Santa smile'
  const colors = []
  const inner = new T.Color(cocoa),
    tongue = new T.Color(0xff6173),
    tint = new T.Color()
  const mouth = rings(44, 52, (u, a) => {
    const x = 2 * u - 1
    const r = sqrt(1 - x * x)
    const y = r * cos(a)
    const blush = fade(-0.26, -0.51, y + 1.45 * x * x)
    colors.push(...tint.copy(inner).lerp(tongue, blush).toArray())
    return [0.213 * x, 0.063 * x * x + 0.124 * y, -0.011 * x * x - 0.068 * r * sin(a)]
  })
  mouth.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  s.add(jaw, mouth, 0xffffff, [0, 0, 0], [1, 1, 1])
  return jaw
}

function expression(s, head, eyes, joint, sign) {
  const eye = joint(eyes, 0.208 * sign, 0, 0.508)
  eye.rotation.y = 0.314 * sign
  const iris = joint(eye, 0, 0, 0.02)
  const lid = joint(head, 0.208 * sign, 0.025, 0.524)
  lid.rotation.y = eye.rotation.y
  const brow = joint(head, 0.21 * sign, 0.162, 0.493)
  brow.rotation.y = 0.405 * sign
  const whisker = joint(head, 0.014 * sign, -0.195, 0.634)
  const { cord, oval } = s
  oval(eye, 0xffedd5, [0, 0, 0], [0.086, 0.101, 0.042])
  cord(
    lid,
    cocoa,
    [
      [-0.084, -0.01, -0.004],
      [0, 0.023, 0.012],
      [0.084, -0.01, -0.004],
    ],
    [0.003, 0.014, 0.003],
    8,
  )
  oval(iris, black, [0, 0, 0], [0.074, 0.093, 0.042])
  oval(iris, 0x9a4930, [0, -0.005, 0.009], [0.067, 0.082, 0.036])
  oval(iris, 0x160d1b, [0, 0.008, 0.023], [0.06, 0.07, 0.034])
  oval(iris, snow, [0.021, 0.04, 0.052], [0.021, 0.024, 0.012])
  oval(iris, 0xbbedf4, [-0.022, -0.029, 0.051], [0.009, 0.01, 0.009])
  cord(
    eye,
    cocoa,
    [
      [-0.083 * sign, 0.034, 0.018],
      [-0.042 * sign, 0.089, 0.026],
      [0.015 * sign, 0.099, 0.023],
      [0.075 * sign, 0.055, 0.021],
      [0.091 * sign, -0.009, 0.012],
    ],
    [0.002, 0.011, 0.016, 0.012, 0.003],
    8,
  )
  cord(
    brow,
    snow,
    [
      [-0.102 * sign, -0.015, 0],
      [-0.044 * sign, 0.018, 0.023],
      [0.025 * sign, 0.017, 0.024],
      [0.089 * sign, -0.012, 0.006],
      [0.124 * sign, -0.039, -0.022],
    ],
    [0.015, 0.041, 0.038, 0.025, 0.003],
    12,
  )
  const lock = rings(36, 24, (u, a) => {
    const curve = sin(pi * u)
    const r = 0.101 * sin(pi * u ** 0.712) ** 0.77 * (1.29 - 0.47 * u) * (1 + 0.044 * sin(5 * a + 3 * u))
    const y = -0.054 * sin(pi * u ** 1.22) + 0.063 * u ** 5
    const z = 0.025 * curve - 0.121 * u * u
    return [sign * 0.484 * u, y + r * cos(a), z - r * 0.942 * sin(a) * sign]
  })
  s.add(whisker, lock, snow, [0, 0, 0], [1, 1, 1])
  return { sign, eye, iris, lid, brow, whisker }
}

function scarfTail(s, scarf, index) {
  const a = new T.Bone(),
    b = new T.Bone()
  scarf.add(a)
  a.add(b)
  a.position.set(0, -0.091 * index, 0.085 * index)
  b.position.set(-0.837, 0.326, 0.074)
  const tip = index ? -0.634 : -1.037
  const color = index ? 0x02856b : 0x0bb78e
  const knit = new T.Color(color),
    stripe = new T.Color(glint)
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(),
    new T.Vector3(-0.355, 0.247, 0.063),
    b.position,
    new T.Vector3(-0.837 + tip * 0.5, 0.266, 0.082),
    new T.Vector3(-0.837 + tip, 0.417, 0.074),
  ])
  const colors = [],
    weights = []
  const cloth = rings(52, 10, (u, angle) => {
    const w = fade(0.31, 0.72, u)
    weights.push(1 - w, w, 0, 0)
    const band = abs(u - 0.875) < 0.012 || abs(u - 0.942) < 0.012
    colors.push(...(band ? stripe : knit).toArray())
    const at = curve.getPoint(u),
      dir = curve.getTangent(u)
    const r = 0.11 * cos(angle)
    return [
      at.x - dir.y * r + a.position.x,
      at.y + dir.x * r + a.position.y,
      at.z - 0.051 * sin(angle) + a.position.z,
    ]
  })
  drape(scarf, s.fabric, 'Santa scarf', cloth, a, b, colors, weights)
  for (let k = -2; k <= 2; k++) {
    s.cord(
      b,
      color,
      [
        [tip + 0.018 * k, 0.091 + k * 0.041, 0],
        [tip - 0.121, 0.106 + k * 0.051, 0],
      ],
      0.019,
    )
  }
  return { a, b }
}

export function santa(s, body, joint) {
  const rider = joint(body, -2.14, -0.27, 0)
  const head = joint(rider, 0.085, 1.24, 0)
  const eyes = joint(head, 0, 0.025, 0)
  const hat = joint(rider, 0.056, 1.579, -0.012)
  const tassel = stockingCap(s, hat)
  const scarf = joint(rider, -0.28, 0.82, -0.21)
  const glove = joint(rider, 1.21, 0.53, 0.24)
  outerwear(s, rider)
  cheeks(s, head)
  beard(s, head)
  const jaw = smile(s, head, joint)
  const sides = [-1, 1].map((sign) => expression(s, head, eyes, joint, sign))

  const tails = [scarfTail(s, scarf, 0), scarfTail(s, scarf, 1)]
  function perform(t, { phase, idle, reduce, speed, pull, alarm, joy, dive, lift, surge, crash, coal }) {
    const { strain, shake, release } = coal
    const peek = idle && !reduce ? fade(1.65, 1.96, phase) * fade(3.76, 3.5, phase) : 0
    const wink = peek * fade(0.255, 0.115, abs(phase - 2.7))
    const chuckle = peek * (0.5 + 0.5 * cos(15 * phase))
    const delight = Math.max(joy, chuckle, surge ? 0.58 * (1 - strain) : 0) * (1 - alarm)
    const awe = Math.max(alarm, 0.8 * dive, crash ? 1 : 0)
    const breath = reduce ? 0 : sin(3.3 * t)
    const squint = Math.max(delight, 0.56 * lift, 1.28 * strain)
    eyes.scale.y *= (1 + 0.155 * awe - 0.3 * squint) * (1 - 0.94 * abs(shake))
    head.rotation.y += -peek * 0.315 + 0.43 * shake - 0.145 * strain
    head.rotation.z += 0.133 * shake + 0.103 * release
    head.rotation.x += 0.148 * strain - 0.068 * delight - 0.042 * lift
    head.rotation.x += 0.086 * dive
    head.position.y =
      1.24 + 0.014 * breath + 0.041 * chuckle + 0.026 * pull - 0.047 * strain + 0.048 * release
    hat.position.y = head.position.y + 0.339
    hat.rotation.z = -0.023 + 0.032 * breath + 0.047 * pull + 0.169 * shake - 0.085 * strain
    hat.rotation.y = 0.23 * shake
    jaw.scale.set(
      1 + 0.12 * delight - 0.45 * awe,
      0.84 + 0.32 * delight + 0.18 * awe + 0.071 * breath,
      1,
    )
    jaw.position.y = -0.35 - 0.024 * delight - 0.02 * awe
    for (const { sign, eye, iris, lid, brow, whisker } of sides) {
      eye.scale.y = sign < 0 ? 1 - wink : 1
      lid.visible = eyes.scale.y * eye.scale.y < 0.32
      eye.visible = !lid.visible
      iris.position.x = -0.009 * peek + 0.009 * lift - 0.007 * sign
      iris.position.y = 0.009 * speed - 0.006 * awe
      brow.position.y = 0.166 + 0.038 * awe + 0.012 * delight + (0.009 * peek + 0.021 * wink) * sign
      brow.rotation.z = sign * (-0.36 * awe + 0.23 * lift + 0.087 * breath + 0.32 * strain)
      whisker.rotation.z =
        sign * (0.135 * delight - 0.169 * awe + 0.043 * pull + 0.019 * breath - 0.19 * strain) -
        0.22 * shake
    }
  }
  return { rider, head, eyes, tassel, tails, glove, perform }
}

import * as T from 'three'
import { clamp, ellipse, fade, merge, mix, surface } from './sculpt.js'

const { sin, cos, abs, max, sqrt, PI } = Math
const gold = 0xffaf27
const light = 0xffde77
const wine = 0x660c23
const pigment = new T.Color()
const other = new T.Color()
const blend = (c, a) => pigment.lerp(other.setHex(c), a)

function joint(parent, x = 0, y = 0, z = 0, bone = false) {
  const g = bone ? new T.Bone() : new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}

function exterior(field, x, y) {
  let low = 0,
    high = 0.76
  for (let i = 0; i < 13; i++) {
    const z = (low + high) * 0.5
    if (field(x, y, z) < 0) low = z
    else high = z
  }
  return low
}

function torso(x, y, z) {
  const belly = ellipse(x + 0.04, y - 0.026, z, 1.05, 0.395, 0.377)
  const rump = ellipse(x + 0.679, y - 0.008, z, 0.484, 0.431, 0.416)
  const breast = ellipse(x - 0.608, y - 0.02, z, 0.512, 0.487, 0.43)
  const shoulder = merge(merge(belly, rump, 0.159), breast, 0.162)
  const t = clamp(((x - 0.702) * 0.563 + (y - 0.034) * 0.713) / 0.825)
  const r = mix(0.405, 0.292, t)
  const ax = x - 0.702 - t * 0.563,
    ay = y - 0.034 - t * 0.713
  return merge(shoulder, sqrt(ax * ax + ay * ay + z * z) - r, 0.173)
}

const hip = (front) => (front ? 0.667 : -0.663)
const angle = (front) => (front ? 0.747 : -0.61)
const fx = sin(angle(true)),
  fy = cos(angle(true)),
  bx = sin(angle(false)),
  by = cos(angle(false))
const along = (x, y) => (x - hip(x > 0)) * (x > 0 ? fx : bx) - (y + 0.077) * (x > 0 ? fy : by)
function limb(x, y, z) {
  const front = x > 0
  const t = along(x, y)
  const u = (x - hip(front)) * (front ? fy : by) + (y + 0.077) * (front ? fx : bx)
  const v = abs(z) - 0.233
  const bend = front ? -0.056 : 0.093
  const thigh = ellipse(u - bend, t - 0.159, v, front ? 0.194 : 0.253, 0.413, 0.168)
  const s = clamp((t - 0.204) / 0.455)
  const dx = u - bend * (1 - s) * 1.12
  const dy = t - 0.204 - 0.455 * s
  const calf = sqrt(dx * dx + dy * dy + v * v) - mix(front ? 0.145 : 0.166, 0.083, s)
  const p = clamp((t - 0.665) / 0.522)
  const a = u - 0.014 * sin(PI * p)
  const b = t - 0.665 - 0.522 * p
  const shin = sqrt(a * a + b * b + v * v) - (0.087 - 0.02 * sin(PI * p) + 0.002 * p)
  const foot = ellipse(u - 0.032, t - 1.239 + 0.151 * u, v, 0.109, 0.098, 0.104)
  return merge(merge(merge(calf, thigh, 0.091), shin, 0.039), foot, 0.044)
}

function bodyField(x, y, z) {
  const d = torso(x, y, z)
  if (y > 0.396 || abs(x) < 0.096) return d
  return merge(d, limb(x, y, z), 0.195)
}

function hide(x, y, z) {
  const t = along(x, y)
  const w = fade(-0.143, 0.133, torso(x, y, z) - limb(x, y, z))
  const chest = fade(0.78, 1.022, x - 0.54 * y) * fade(-0.52, -0.213, y)
  const tummy = fade(0.208, 0.42, -y) * (1 - fade(0.33, 0.87, abs(x)))
  pigment.setHex(0xad4a1f)
  blend(0xcb6c2c, fade(-0.31, 0.452, y))
  blend(0xffa854, fade(0.262, 0.529, y) * 0.53)
  blend(0xffdfa1, max(tummy, chest) * (1 - w * 0.91))
  blend(0xfff1cc, chest * fade(1.05, 1.19, x - 0.578 * y) * (1 - w))
  for (const [px, py] of [
    [-0.992, 0.166],
    [-0.857, 0.287],
    [-0.711, 0.21],
    [-0.55, 0.285],
    [-0.424, 0.174],
    [-0.305, 0.257],
  ]) {
    const d = (x - px) ** 2 + (y - py) ** 2 * 1.52
    if (d < 0.006) blend(0xffcebd, fade(0.005, 0.00031, d) * 0.482)
  }
  blend(0xb75a25, w * fade(0.157, 0.349, t))
  blend(0x692523, w * fade(0.32, 0.969, t))
  blend(0xffdda2, w * fade(1.027, 1.092, t))
  blend(0x3c1b22, w * fade(1.114, 1.164, t))
  blend(0x180e1c, w * fade(1.242, 1.311, t))
  return pigment.multiplyScalar(0.67 + 0.33 * fade(-0.404, 0.034, z))
}

function body(s, chest) {
  const root = joint(chest, 0, 0, 0, true)
  const bones = [root],
    legs = []
  for (const sign of [-1, 1])
    for (const front of [true, false]) {
      const thigh = joint(root, hip(front), -0.077, 0.233 * sign, true)
      const knee = joint(thigh, 0, -0.668, 0, true)
      const hoof = joint(knee, 0.02, -0.584, 0)
      thigh.rotation.z = angle(front)
      legs.push({ thigh, knee, hoof, front, sign })
      bones.push(thigh, knee)
    }
  const shape = surface(bodyField, [-1.67, -1.36, -0.585], [1.84, 1.16, 0.585], 0.039, hide)
  const joints = [],
    weights = []
  const p = shape.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const t = along(x, y)
    const influence =
      fade(0.024, 0.432, t) *
      fade(0.008, 0.139, abs(z)) *
      fade(-0.235, 0.123, torso(x, y, z) - limb(x, y, z))
    const knee = fade(0.504, 0.802, t)
    const id = 1 + (x < 0 ? 2 : 0) + (z > 0 ? 4 : 0)
    joints.push(0, id, id + 1, 0)
    weights.push(1 - influence, influence * (1 - knee), influence * knee, 0)
  }
  shape.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  shape.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  const mesh = new T.SkinnedMesh(shape, s.coat)
  mesh.frustumCulled = false
  chest.add(mesh)
  chest.updateWorldMatrix(true, true)
  mesh.bind(new T.Skeleton(bones))
  return legs
}

const eyeX = 0.178
const eyeY = 0.058
const noseX = 0.817
const noseY = -0.118
const smileX = noseX - 0.497
const smileAngle = 1.032
const lip = (u) => noseY - 0.175 + 0.096 * u ** 4 - 0.006 * Math.exp(-32 * u * u)

function faceField(x, y, z) {
  const crown = ellipse(x + 0.032, y - 0.052, z, 0.531, 0.489, 0.487)
  const cheeks = ellipse(x - 0.023, y + 0.117, abs(z) - 0.142, 0.411, 0.342, 0.347)
  const jaw = ellipse(x - 0.365, y + 0.264, z, 0.366, 0.181, 0.302)
  const muzzle = ellipse(x - (noseX - 0.19), y + 0.185, abs(z) - 0.059, 0.184, 0.149, 0.182)
  const run = noseX - 0.407
  const fall = 0.045 - noseY
  const t = clamp(((x - 0.18) * run - (y - 0.027) * fall) / (run ** 2 + fall ** 2))
  const bridge = ellipse(
    x - 0.18 - run * t,
    y - 0.027 + fall * t,
    z,
    mix(0.29, 0.169, t),
    mix(0.32, 0.164, t),
    mix(0.334, 0.195, t),
  )
  const snout = merge(merge(muzzle, jaw, 0.075), bridge, 0.072)
  const head = merge(merge(crown, cheeks, 0.09), snout, 0.115)
  if (x > smileX && y < -0.125) {
    const u = Math.atan2(abs(z), x - smileX) / smileAngle
    if (u < 1.09) {
      const groove = (y - lip(u) + 0.012) / 0.047
      return head + 0.028 * fade(1.09, 0.61, u) * Math.exp(-groove * groove)
    }
  }
  const socket = ellipse(x - eyeX, y - eyeY, abs(z) - 0.579 + 0.42 * (x - eyeX), 0.225, 0.213, 0.147)
  return -merge(-head, socket, 0.053)
}

function fur(x, y, z) {
  pigment.setHex(0x9d401d)
  blend(0xc56930, fade(-0.17, 0.37, y))
  blend(0xe98e36, fade(0.23, 0.575, y) * 0.46)
  const orbit = ellipse(x - eyeX, y - eyeY, abs(z) - 0.45 + 0.46 * (x - eyeX), 0.24, 0.225, 0.162)
  blend(0xffbb75, 0.49 * fade(0.057, -0.055, orbit))
  blend(0xad5027, 0.48 * fade(-0.023, -0.109, orbit))
  const blush = ellipse(x - 0.102, y + 0.174, abs(z) - 0.494, 0.198, 0.119, 0.107)
  blend(0xff8261, 0.91 * fade(0.046, -0.071, blush))
  const border = -0.365 + 0.237 * fade(0.138, 0.663, x) + 0.013 * sin(x * 11)
  const bib = fade(-0.185, 0.28, x)
  blend(0xffcb82, fade(border + 0.067, border - 0.003, y) * bib)
  blend(0xffedcc, fade(border + 0.011, border - 0.032, y) * bib)
  blend(0x9d3126, 0.44 * fade(noseX - 0.12, noseX, x) * fade(-0.24, -0.115, y))
  blend(0x8e3724, 0.21 * fade(-0.335, -0.485, y))
  blend(0x8c3216, 0.45 * fade(0.21, 0.02, abs(z)) * fade(0.25, 0.448, y))
  return pigment
}

function patch(s, parent, n, m, side, sample) {
  const points = [],
    indices = [],
    colors = []
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const [x, y, z] = sample(i / n, j / m)
      points.push(x, y, side * z)
      colors.push(pigment.r, pigment.g, pigment.b)
      const a = i * (m + 1) + j,
        b = a + m + 1
      if (i === n || j === m) continue
      if (side > 0) indices.push(a, b, a + 1, b, b + 1, a + 1)
      else indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  s.add(parent, geo, 0xffffff, [0, 0, 0], [1, 1, 1])
}

function face(s, head, eyes, lids, side) {
  const globe = (u, v) => {
    const x = eyeX + 0.149 * u
    const arc = max(0.002, 1 - u * u) ** 0.564
    const y = -u * 0.008 + arc * v * (v > 0 ? 0.134 : 0.108)
    const z = exterior(faceField, x, y + eyeY) + 0.009 + 0.068 * arc * (1 - v * v)
    return [x, y, z]
  }
  patch(s, eyes, 36, 22, side, (a, b) => {
    const u = a * 2 - 1,
      v = b * 2 - 1
    const [x, y, z] = globe(u, v)
    const dx = x - eyeX - 0.022,
      dy = y - 0.009
    const r = sqrt(dx * dx + dy * dy * 0.83) * 1.056
    pigment.setHex(0xffefcf)
    blend(0x8e6857, 0.79 * fade(0.46, 1, v) + 0.13 * abs(u))
    blend(0x2a1322, fade(0.129, 0.119, r))
    blend(0xa34b21, fade(0.114, 0.098, r) * fade(0.083, -0.086, y))
    blend(0xffbe6a, 0.77 * fade(-0.028, -0.128, y) * fade(0.115, 0.093, r))
    blend(0x170e1b, fade(0.094, 0.081, r))
    blend(0x0f1226, 0.51 * fade(0.023, 0.078, y))
    return [x, y, z]
  })
  const line = (group, tint, pts, radius, n = 8) =>
    s.cord(
      group,
      tint,
      pts.map(([x, y, z]) => [x, y, z * side]),
      radius,
      n,
    )
  const upper = [-1, -0.8, -0.52, -0.22, 0.13, 0.5, 0.82, 1]
  line(
    eyes,
    0x391419,
    upper.map((u) => globe(u, 0.992)),
    [0.009, 0.014, 0.016, 0.015, 0.013, 0.012, 0.008, 0.003],
  )
  line(
    eyes,
    0x7d3521,
    upper.map((u) => globe(u, -0.99)),
    [0.005, 0.009, 0.009, 0.008, 0.007, 0.006, 0.004, 0.002],
  )
  for (let i = 0; i < 3; i++) {
    const [x, y, z] = globe(-0.963 + i * 0.139, 0.973)
    line(
      eyes,
      0x41171c,
      [
        [x, y, z],
        [x - 0.025, y + 0.009, z + 0.007],
        [x - 0.051 + i * 0.006, y + 0.016 + i * 0.005, z + 0.018],
      ],
      [0.012, 0.008, 0.001],
      6,
    )
  }
  for (const [u, v, r, tint] of [
    [0.013, 0.49, 0.034, 0xfffcf0],
    [0.489, 0.263, 0.014, 0xfff9f0],
    [0.036, -0.676, 0.011, 0xffc889],
  ]) {
    const [x, y, z] = globe(u, v)
    s.oval(eyes, tint, [x, y, (z + 0.004) * side], [r, r * 1.04, r * 0.39])
  }
  const path = (pts) => pts.map(([x, y]) => [x, y, exterior(faceField, x, y) + 0.006])
  line(
    head,
    0x6a2a19,
    path([
      [0.053, 0.215],
      [0.135, 0.264],
      [0.216, 0.28],
      [0.298, 0.247],
    ]),
    [0.002, 0.016, 0.018, 0.002],
  )
  line(
    head,
    0x9f4b24,
    path([
      [0.087, 0.249],
      [0.15, 0.28],
      [0.213, 0.296],
    ]),
    [0.002, 0.009, 0.001],
  )
  line(
    lids,
    0x35131b,
    path([
      [0.055, 0.018],
      [0.12, 0.061],
      [0.201, 0.077],
      [0.278, 0.065],
      [0.35, 0.028],
    ]),
    [0.004, 0.017, 0.019, 0.015, 0.003],
  )
  for (const [x, y] of [
    [0.061, -0.163],
    [0.138, -0.156],
    [0.099, -0.207],
  ]) {
    s.oval(head, 0xffd69a, [x, y, side * exterior(faceField, x, y)], [0.017, 0.013, 0.008])
  }
}

function smile(s, head) {
  function point(u, v, lift) {
    const a = smileAngle * u
    const width = max(0, 1 - u * u)
    const y = lip(u) - (1 - v) * 0.061 * width ** 0.86
    const dx = cos(a),
      dz = sin(a)
    let lo = 0,
      hi = 0.68
    for (let i = 0; i < 13; i++) {
      const r = (lo + hi) * 0.5
      if (faceField(smileX + r * dx, y, r * dz) < 0) lo = r
      else hi = r
    }
    const r = lo + lift * mix(0.48, 1, fade(0.08, 0.58, abs(u)))
    return [smileX + r * dx, y, r * dz]
  }
  patch(s, head, 56, 14, 1, (a, v) => {
    const u = 1 - 2 * a
    pigment.setHex(0x1e0a17)
    blend(0x481428, fade(1, 0.05, v))
    blend(0xff7882, fade(0.49, 0.33, v + 0.43 * u * u) * fade(0.91, 0.53, abs(u)))
    blend(0x481320, fade(0.14, 0.02, v))
    return point(u, v, 0.015)
  })
  const steps = 24
  for (const v of [0, 1]) {
    const edge = [],
      radii = []
    for (let i = 0; i <= steps; i++) {
      const u = 1 - (i * 2) / steps
      edge.push(point(u, v, 0.015))
      radii.push((v ? 0.011 : 0.005) * (0.55 + 0.45 * fade(0.15, 0.55, abs(u))))
    }
    s.cord(head, v ? 0x341119 : 0x521827, edge, radii, 8)
  }
  for (const sign of [-1, 1]) {
    const [x, y] = point(sign, 1, 0.014)
    const dimple = [
      [-0.009, -0.023],
      [0, 0],
      [0.016, 0.005],
      [0.03, 0.004],
    ]
    s.cord(
      head,
      0x67271b,
      dimple.map(([dx, dy]) => [x + dx, y + dy, sign * (exterior(faceField, x + dx, y + dy) + 0.01)]),
      [0.002, 0.013, 0.008, 0.001],
      8,
    )
  }
}

function earSkin(side) {
  const points = [],
    indices = [],
    colors = []
  const count = 19,
    n = 18
  for (let i = 0; i <= count; i++)
    for (let j = 0; j < n; j++) {
      const u = i / count,
        a = (j * 2 * PI) / n
      const r = 0.168 * sin(PI * u ** 0.89) ** 0.81 + 0.026 * (1 - u)
      const y = cos(a),
        z = sin(a) * side
      const d = z > 0 ? z * (0.52 - 0.82 * z * z) : z * 0.59
      points.push(-0.636 * u, 0.179 * u + 0.032 * sin(u * PI) + r * y, side * (r * d + 0.093 * u))
      pigment.setHex(0xa04321)
      blend(0xffb05e, fade(-0.26, 0.77, y) * 0.91)
      blend(0xffe0aa, fade(0.1, 0.49, z))
      blend(0xfa9477, fade(0.41, 0.818, z) * fade(0.977, 0.697, u))
      blend(0x933129, fade(0.624, 1, z) * fade(0.844, 0.15, u))
      colors.push(pigment.r, pigment.g, pigment.b)
      const k = i * n + j,
        l = i * n + ((j + 1) % n)
      if (i < count) indices.push(k, k + n, l, l, k + n, l + n)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function velvetAntler() {
  const spans = []
  const branch = (pts) => {
    const curve = new T.CatmullRomCurve3(pts.map(([x, y, r]) => new T.Vector3(x, y, r)))
    const path = curve.getPoints(pts.length * 2)
    for (let i = 1; i < path.length; i++) {
      const { x, y, z: r } = path[i - 1]
      const { x: u, y: v, z: s } = path[i]
      const a = u - x,
        b = v - y
      spans.push({
        x,
        y,
        r,
        a,
        b,
        d: s - r,
        k: 1 / (a * a + b * b),
        limit: abs(a) + abs(b) + r + 0.044,
      })
    }
  }
  branch([
    [0, 0, 0.076],
    [-0.046, 0.229, 0.069],
    [-0.171, 0.409, 0.065],
    [-0.391, 0.557, 0.057],
    [-0.603, 0.658, 0.052],
    [-0.805, 0.727, 0.047],
    [-1.002, 0.827, 0.035],
    [-1.174, 1.015, 0.009],
  ])
  branch([
    [-0.089, 0.306, 0.05],
    [-0.061, 0.511, 0.048],
    [0.054, 0.667, 0.036],
    [0.084, 0.815, 0.009],
  ])
  branch([
    [-0.046, 0.546, 0.026],
    [-0.09, 0.629, 0.021],
    [-0.126, 0.694, 0.007],
  ])
  branch([
    [-0.33, 0.526, 0.063],
    [-0.416, 0.712, 0.047],
    [-0.401, 0.938, 0.033],
    [-0.447, 1.115, 0.009],
  ])
  branch([
    [-0.412, 0.79, 0.031],
    [-0.326, 0.923, 0.022],
    [-0.264, 0.976, 0.008],
  ])
  branch([
    [-0.664, 0.682, 0.039],
    [-0.767, 0.827, 0.033],
    [-0.772, 1.021, 0.009],
  ])
  branch([
    [-0.942, 0.799, 0.028],
    [-1.075, 0.794, 0.024],
    [-1.176, 0.843, 0.008],
  ])
  const geometry = surface(
    (x, y, z) => {
      let d = 1
      for (const l of spans) {
        const u = x - l.x,
          v = y - l.y
        if (abs(u) > l.limit || abs(v) > l.limit) continue
        const t = clamp((l.a * u + l.b * v) * l.k)
        const dx = u - l.a * t,
          dy = v - l.b * t
        d = merge(d, sqrt(dx * dx + dy * dy + z * z) - l.r - l.d * t, 0.021)
      }
      return d
    },
    [-1.223, -0.125, -0.121],
    [0.16, 1.17, 0.121],
    0.022,
    (_x, y) => {
      pigment.setHex(0x532416)
      blend(0x9e5326, fade(0.112, 0.832, y))
      blend(0xffce86, 0.87 * fade(0.779, 1.103, y))
      return pigment
    },
  )
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    p.setZ(i, p.getZ(i) + 0.051 * sin(x * 6.92 + 0.84 * y) + 0.096 * y)
  }
  geometry.computeVertexNormals()
  return geometry
}

function collar(s, chest, side) {
  const axis = new T.Vector3(0.82, -0.572, 0).normalize()
  const origin = new T.Vector3(0.983, 0.407, 0)
  function point(a, d, lift) {
    const ray = axis.clone().multiplyScalar(cos(a))
    ray.z = sin(a)
    const p = origin.clone().add(new T.Vector3(-axis.y * d, axis.x * d, 0))
    let lo = 0,
      hi = 0.62
    for (let i = 0; i < 13; i++) {
      const r = (lo + hi) * 0.5
      if (bodyField(p.x + r * ray.x, p.y + r * ray.y, r * ray.z) < 0) lo = r
      else hi = r
    }
    return p.addScaledVector(ray, lo + lift)
  }
  patch(s, chest, 56, 30, side, (u, v) => {
    const t = abs(2 * v - 1)
    const bevel = fade(0.76, 0.97, t)
    pigment.setHex(0xda0b24)
    blend(wine, 0.18 * t + 0.66 * bevel)
    blend(gold, fade(0.68, 0.77, t) * fade(0.945, 0.855, t))
    const rise = 0.072 - 0.012 * t * t - 0.068 * fade(0.87, 1, t)
    return point(PI * (1 - u), 0.124 * (2 * v - 1), rise).toArray()
  })
  const bead = new T.SphereGeometry(1, 18, 12)
  for (let i = -2; i <= 2; i++) {
    const a = PI * 0.5 - i * 0.443
    const p = point(a, 0, 0.079)
    p.z *= side
    const dir = axis.clone().multiplyScalar(cos(a))
    dir.z = side * sin(a)
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir)
    const angles = new T.Euler().setFromQuaternion(rotation)
    s.add(chest, bead, gold, p.toArray(), [0.038, 0.038, 0.023], [angles.x, angles.y, angles.z])
  }
}

function harness(s, chest, side) {
  const { oval, cord } = s
  const strap = (path, width, color) => {
    const line = (shift, raise, tint, radius) => {
      const points = []
      for (let i = 0; i <= 10; i++) {
        const [x, y] = path(i / 10, shift)
        const z = exterior(bodyField, x, y)
        points.push([x, y, side * (z + raise)])
      }
      cord(chest, tint, points, radius, 7, 0.56)
    }
    line(0, 0, wine, width + 0.018)
    line(0, 0.019, color, width)
    for (const sign of [-1, 1]) line(sign * width * 0.85, 0.047, gold, 0.013)
  }
  strap((t, d) => [0.137 + 0.087 * t + d, 0.404 - 0.771 * t], 0.067, 0x961226)
  strap((t, d) => [-0.71 + 1.631 * t, 0.074 + 0.302 * t ** 3 + d], 0.053, 0x711021)
  collar(s, chest, side)
  const bead = new T.SphereGeometry(1, 9, 6)
  const pin = (x, y, r, z = exterior(bodyField, x, y) + 0.06) => {
    s.add(chest, bead, gold, [x, y, side * z], [r, r, r * 0.53])
  }
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.65) / 7.6
    pin(-0.69 + 1.45 * t, 0.074 + 0.233 * t ** 3, 0.02)
  }
  for (const [x, y] of [
    [-0.67, 0.077],
    [0.172, 0.119],
  ]) {
    const z = side * (exterior(bodyField, x, y) + 0.079)
    s.add(chest, new T.TorusGeometry(0.098, 0.023, 7, 24), light, [x, y, z], [1, 1, 1])
    oval(chest, 0x037859, [x, y, z], [0.079, 0.079, 0.053])
    s.star(chest, x, y, z + side * 0.05, 0.054)
  }
  const bell = joint(chest, 1.296, 0.054, 0.195 * side)
  bell.rotation.z = 0.24
  oval(bell, gold, [0, 0, 0], [0.104, 0.112, 0.105])
  oval(bell, light, [-0.032, 0.041, 0.072 * side], [0.044, 0.041, 0.038])
  oval(bell, 0x6a2f08, [0.006, -0.041, 0.095 * side], [0.027, 0.023, 0.013])
  s.add(bell, new T.TorusGeometry(0.102, 0.011, 6, 18), light, [0, -0.013, 0], [1, 1, 1], [PI / 2, 0, 0])
}

function groom(s, group, side) {
  return (color, points, radius, thickness = 0.92) => {
    s.cord(
      group,
      color,
      points.map(([x, y, z]) => [x, y, z * side]),
      [radius * 0.43, radius, radius * 0.57, 0.001],
      7,
      thickness,
    )
  }
}

function crownFur(s, head) {
  function lock(path, width, depth, tint) {
    const sweep = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    const center = new T.Vector3()
    const tangent = new T.Vector3()
    patch(s, head, 25, 32, 1, (u, v) => {
      if (!v) {
        sweep.getPoint(u, center)
        sweep.getTangent(u, tangent)
        tangent.setZ(0).normalize()
      }
      const a = (v - 0.5) * 2 * PI
      const grain = cos(8 * a + 2.4 * u) + 0.45 * cos(13 * a - 3.2 * u)
      const radius = width * sin((0.253 + 0.747 * u) * PI) ** 1.32 * (1 + 0.056 * grain)
      pigment.setHex(tint)
      blend(0xe38a38, fade(0.11, 0.91, u) * 0.51)
      blend(0xffbd64, (0.225 + grain * 0.129) * fade(-0.2, 0.82, cos(a)) * sin(PI * u))
      pigment.multiplyScalar(0.93 + grain * 0.088)
      return [
        center.x + tangent.y * cos(a) * radius,
        center.y - tangent.x * cos(a) * radius,
        center.z + sin(a) * radius * depth,
      ]
    })
  }
  lock(
    [
      [0.246, 0.372, -0.046],
      [0.184, 0.516, -0.053],
      [0.069, 0.603, -0.031],
      [-0.012, 0.676, -0.018],
    ],
    0.069,
    1.41,
    0xb55a24,
  )
  lock(
    [
      [0.216, 0.374, 0.024],
      [0.135, 0.513, 0.032],
      [-0.002, 0.596, 0.053],
      [-0.144, 0.616, 0.082],
      [-0.221, 0.694, 0.096],
      [-0.161, 0.79, 0.111],
    ],
    0.111,
    1.64,
    0x99451a,
  )
  lock(
    [
      [0.157, 0.387, 0.135],
      [0.062, 0.497, 0.161],
      [-0.054, 0.548, 0.178],
      [-0.145, 0.557, 0.187],
      [-0.208, 0.589, 0.182],
    ],
    0.061,
    1.21,
    0xa34b20,
  )
}

function tufts(s, head, chest, ear, side) {
  const cheek = groom(s, head, side)
  const inside = groom(s, ear, side)
  const neck = groom(s, chest, side)
  for (let i = 0; i < 6; i++) {
    const f = i / 5,
      y = 0.16 - 0.21 * f
    const x = -0.217 + 0.055 * f
    cheek(
      i % 2 ? 0xb54e25 : 0x9d401d,
      [
        [x, y, 0.273],
        [x - 0.082, y - 0.087, 0.304],
        [x - 0.159, y - 0.116, 0.262],
        [x - 0.276 + 0.052 * sin(4.21 * i), y - 0.119 + 0.033 * sin(i), 0.21],
      ],
      0.054 + 0.017 * sin(f * PI),
      1.32,
    )
    inside(
      i % 2 ? 0xffba89 : 0xffe6be,
      [
        [-0.078, 0.048, 0.009],
        [-0.116, 0.073 - 0.075 * f, 0.025],
        [-0.159, 0.106 - 0.139 * f, 0.052],
        [-0.23 - 0.05 * sin(i * 2.78), 0.147 - 0.196 * f, 0.048],
      ],
      0.019,
      1.5,
    )
    const a = 1.136 - 0.029 * i,
      b = 0.177 - 0.022 * i
    const z = 0.054 + 0.023 * i
    neck(
      i % 2 ? 0xf9d1a0 : 0xffdfae,
      [
        [a, b, z],
        [a + 0.012, b - 0.146, z + 0.048],
        [a - 0.042, b - 0.28, z + 0.037],
        [a - 0.118 - 0.039 * sin(4.21 * i), b - 0.385, z + 0.005],
      ],
      0.063,
      1.11,
    )
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6
    const x = 0.466 + 0.157 * t,
      y = 0.471 + 0.123 * t,
      z = 0.025 + 0.088 * sin(t * PI)
    neck(
      i % 2 ? 0xca6932 : 0xb35628,
      [
        [x + 0.111, y - 0.094, z],
        [x + 0.026, y - 0.009, z + 0.012],
        [x - 0.095, y + 0.01, z + 0.022],
        [x - 0.198 + 0.04 * sin(i * 2.97), y - 0.036, z],
      ],
      0.037,
      1.19,
    )
  }
}

function tailFur(s, tail) {
  const stroke = groom(s, tail, 1)
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 2 * PI,
      y = cos(a),
      z = sin(a)
    const tone = y > 0.44 ? 0xc47138 : y > 0.04 ? 0xf5c584 : 0xffe0b2
    stroke(
      tone,
      [
        [0.011, 0.016, 0.063 * z],
        [-0.186, 0.042 + 0.097 * y, 0.082 * z],
        [-0.393, 0.114 + 0.074 * y, 0.056 * z],
        [-0.546 + 0.044 * sin(i * 2.14), 0.217 + 0.064 * y, 0.075 * z],
      ],
      0.105,
      1.35,
    )
  }
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    stroke(
      t < 0.5 ? 0xffedc2 : 0xf8c080,
      [
        [-0.072, 0.05, 0.052],
        [-0.186, -0.073 + 0.182 * t, 0.115],
        [-0.359, 0.013 + 0.166 * t, 0.13],
        [-0.49 + 0.036 * sin(i * 2.81), 0.131 + 0.149 * t, 0.101],
      ],
      0.036,
      1.31,
    )
  }
}

export function reindeer(s, parent) {
  const chest = joint(parent, 2.407, -0.068, 0)
  const tail = joint(chest, -0.993, 0.127, 0)
  const head = joint(chest, 1.359, 0.748, 0)
  const eyes = joint(head, 0, eyeY)
  const lids = joint(head)
  const buckle = joint(chest, -0.67, 0.077, 0.549)
  const legs = body(s, chest)
  const ears = []
  const skull = surface(faceField, [-0.61, -0.55, -0.56], [noseX + 0.14, 0.61, 0.56], 0.022, fur)
  const { color, normal } = skull.attributes
  for (let i = 0; i < color.count; i++) {
    const shade = 0.92 + 0.08 * normal.getY(i)
    for (let k = 0; k < 3; k++) color.setComponent(i, k, color.getComponent(i, k) * shade)
  }
  head.add(new T.Mesh(skull, s.face))
  smile(s, head)
  const antler = velvetAntler()
  for (const sign of [-1, 1]) {
    harness(s, chest, sign)
    face(s, head, eyes, lids, sign)
    const near = sign === 1
    const ear = joint(head, near ? -0.311 : -0.135, 0.213, 0.268 * sign)
    ear.rotation.y = 0.427 * sign
    ears.push(ear)
    tufts(s, head, chest, ear, sign)
    s.add(ear, earSkin(sign), 0xffffff, [0, 0, 0], [1, 1, 1])
    const horn = joint(head, near ? -0.256 : -0.014, 0.391, 0.201 * sign)
    horn.rotation.set(0.166 * sign, 0.14 * sign, near ? 0.117 : -0.306)
    s.add(horn, antler, near ? 0xfff9eb : 0xc2a693, [0, 0, 0], [1, 1, 1])
    s.add(
      horn,
      new T.TorusGeometry(0.077, 0.018, 6, 20),
      gold,
      [-0.003, 0.094, 0],
      [1, 1, 1],
      [PI / 2, 0, 0.085],
    )
  }
  crownFur(s, head)
  tailFur(s, tail)

  return {
    chest,
    tail,
    head,
    eyes,
    lids,
    buckle,
    legs,
    ears,
    noseOffset: new T.Vector3(noseX, noseY, 0),
  }
}

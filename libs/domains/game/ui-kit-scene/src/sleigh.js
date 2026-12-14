import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const gold = 0xffb52b
const brass = 0xca6614
const bronze = 0x7d3219
const honey = 0xffdc71
const light = 0xfff0ac
const crimson = 0xc4071b
const scarlet = 0xd0051b
const ruby = 0x780620
const wine = 0x4e0920
const enamel = 0x074855
const jade = 0x00bca3
const tau = Math.PI * 2
const origin = [0, 0, 0]
const unit = [1, 1, 1]

function joint(parent, x, y, z) {
  const child = new T.Group()
  child.position.set(x, y, z)
  parent.add(child)
  return child
}

function shell(positions, indices, colors) {
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  if (colors) shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  if (indices) shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape
}

function sparkle(s, g, x, y, z, r, points = 4) {
  const ring = Array.from({ length: points * 2 }, (_, i) => {
    const theta = (i * Math.PI) / points
    const scale = r * (i % 2 ? 0.288 : points === 8 && i % 4 ? 0.614 : 1)
    return [x + scale * Math.cos(theta), y + scale * Math.sin(theta), z]
  })
  const center = [x, y, z + r * 0.306]
  for (let side = 0; side < 2; side++) {
    const positions = []
    for (let i = side; i < ring.length; i += 2) {
      positions.push(...ring[i], ...ring[(i + 1) % ring.length], ...center)
    }
    s.add(g, shell(positions), side ? gold : light, origin, unit)
  }
}

function parcel(s, parent, x, y, z, size, tilt, wrap, ribbon, print) {
  const g = joint(parent, x, y, z)
  g.rotation.set(0.052, -0.263, tilt)
  g.scale.setScalar(size)
  const box = (color, top, w, h, d, radius = 0.034) => {
    const paper = new RoundedBoxGeometry(w, h, d, 1, radius)
    const p = paper.attributes.position
    const shades = []
    for (let i = 0; i < p.count; i++) {
      const shade = 0.8 + 0.46 * (p.getY(i) / h) - 0.22 * p.getX(i)
      shades.push(shade, shade, shade)
    }
    paper.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
    s.add(g, paper, color, [0, top, 0], unit)
  }
  box(wrap, -0.07, 1, 0.814, 0.92)
  box(wrap, 0.404, 1.058, 0.226, 0.977)
  box(print, 0.304, 1.059, 0.037, 0.979, 0.01)
  box(ribbon, 0.019, 0.19, 1.032, 1.004, 0.028)
  box(ribbon, 0.024, 1.083, 1.04, 0.157, 0.027)
  for (const sign of [-1, 1]) {
    for (const row of [-1, 0, 1]) {
      sparkle(s, g, sign * (row === 0 ? 0.381 : 0.245), row * 0.231, 0.464, 0.058)
      sparkle(s, g, sign * (row === 0 ? 0.174 : 0.422), row * 0.231, 0.464, 0.023)
    }
    s.cord(
      g,
      ribbon,
      [
        [0, 0.559, 0],
        [0.232 * sign, 0.787, -0.021],
        [0.409 * sign, 0.775, 0.031],
        [0.426 * sign, 0.659, 0.069],
        [0.257 * sign, 0.567, 0.084],
        [0, 0.576, 0.026],
      ],
      [0.031, 0.041, 0.035, 0.03, 0.021],
      8,
      2.26,
    )
    s.cord(
      g,
      ribbon,
      [
        [0, 0.578, 0.014],
        [0.156 * sign, 0.581, 0.178],
        [0.284 * sign, 0.557, 0.319],
        [0.329 * sign, 0.532, 0.479],
        [0.321 * sign, 0.448, 0.553],
      ],
      [0.04, 0.072, 0.076, 0.057],
      6,
      0.32,
    )
  }
  s.oval(g, ribbon, [0, 0.607, 0.067], [0.131, 0.109, 0.134])
  return g
}

const lip = [
  [-4.25, 0.02],
  [-4.47, 0.05],
  [-4.42, 0.17],
  [-3.88, 0.21],
  [-3.27, 0.09],
  [-2.55, -0.17],
  [-1.76, -0.26],
  [-0.91, -0.13],
  [-0.32, 0.27],
  [-0.085, 0.25],
  [-0.033, 0.094],
  [-0.14, 0.011],
  [-0.21, 0.075],
]
const under = [
  [-4.34, 0.041],
  [-4.05, -0.23],
  [-3.81, -0.87],
  [-3.51, -1.075],
  [-3, -1.11],
  [-1.37, -1.105],
  [-0.77, -1.01],
  [-0.31, -0.61],
  [-0.05, -0.095],
  [-0.031, 0.073],
]
const runner = [
  [-4.58, -1.36],
  [-4.05, -1.49],
  [-1.24, -1.5],
  [-0.39, -1.46],
  [0.115, -1.25],
  [0.32, -0.91],
  [0.22, -0.68],
  [0.001, -0.635],
  [-0.11, -0.777],
  [-0.044, -0.902],
  [0.04, -0.865],
]

function lacquer(s, g) {
  const body = new T.Shape()
  body.moveTo(-4.42, 0.08)
  body.bezierCurveTo(-3.15, 0.41, -2.96, -0.31, -1.91, -0.32)
  body.bezierCurveTo(-1.19, -0.32, -0.78, -0.21, -0.47, 0.12)
  body.bezierCurveTo(-0.2, 0.4, 0.11, 0.26, -0.05, -0.13)
  body.bezierCurveTo(-0.43, -1.05, -0.82, -1.07, -1.68, -1.07)
  body.lineTo(-3.31, -1.07)
  body.bezierCurveTo(-4.19, -1.07, -3.76, -0.21, -4.42, 0.08)
  s.panel(g, ruby, body, 1.1, 0.083)

  const surface = new T.CatmullRomCurve3(
    [
      [-4.32, 0.087, 0.055],
      [-4.043, 0.14, -0.27],
      [-3.79, 0.139, -0.861],
      [-3.526, 0.101, -1.054],
      [-3.078, -0.069, -1.085],
      [-2.649, -0.233, -1.086],
      [-2.136, -0.324, -1.086],
      [-1.456, -0.325, -1.084],
      [-0.857, -0.217, -1.006],
      [-0.448, 0.04, -0.734],
      [-0.234, 0.163, -0.424],
      [-0.067, 0.109, -0.081],
    ].map((p) => new T.Vector3(...p)),
  )
  const stops = [
    [0, 0.631, 0.26],
    [0.045, 0.64, 0.473],
    [0.087, 0.646, 0.865],
    [0.129, 0.649, 1.35],
    [0.164, 0.651, 1.075],
    [0.314, 0.658, 1.008],
    [0.525, 0.665, 0.954],
    [0.782, 0.657, 0.707],
    [0.901, 0.648, 0.447],
    [0.951, 0.641, 0.307],
    [1, 0.632, 0.247],
  ]
  const p = [],
    c = [],
    indices = []
  for (let j = 0; j <= 56; j++) {
    const { x, y: top, z: bottom } = surface.getPoint(j / 56)
    const edge = Math.min(1, j / 6, (56 - j) / 5)
    const reflect = 0.143 * Math.sin(x * 4.3) + 0.051 * Math.sin(x * 8.6)
    for (let i = 0; i < stops.length; i++) {
      const [u, z, k] = stops[i]
      const shade = k * (0.85 + 0.15 * edge + reflect)
      const belly = Math.sin(Math.PI * u)
      p.push(x, top + (bottom - top) * u, 0.63 + (z - 0.63 + 0.018 * belly) * edge)
      c.push(shade * (1.05 - 0.31 * u), shade, shade + 1.12 * u)
      if (j && i) {
        const n = p.length / 3 - 1
        indices.push(n - stops.length - 1, n - stops.length, n, n - stops.length - 1, n, n - 1)
      }
    }
  }
  s.add(g, shell(p, indices, c), scarlet, origin, unit)
}

function leaf(s, g, x, y, length, angle, width, curl) {
  const pos = [],
    indices = [],
    colors = []
  const co = Math.cos(angle),
    si = Math.sin(angle)
  for (let i = 0; i <= 6; i++) {
    const u = i / 6,
      r = Math.sin(Math.PI * u) ** 0.754
    for (let k = -1; k <= 1; k++) {
      const a = u * length
      const b = u * u * curl + k * width * r
      pos.push(x + a * co - b * si, y + a * si + b * co, 0.689 + (k ? 0 : 0.034 * r))
      const shade = k < 0 ? 0.546 : k === 0 ? 1.38 : 0.965
      colors.push(shade, shade, shade)
      const n = pos.length / 3 - 1
      if (i && k > -1) indices.push(n - 4, n - 1, n, n - 4, n, n - 3)
    }
  }
  s.add(g, shell(pos, indices, colors), gold, origin, unit)
}

function ornament(s, g) {
  const bead = new T.SphereGeometry(1, 7, 5)
  const pearl = (x, y, z, r, color) => s.add(g, bead, color, [x, y, z], [r, r, r * 0.747])
  const vine = (path, thickness) => {
    const p = path.map(([x, y]) => [x, y, 0.689])
    s.cord(
      g,
      brass,
      p.map(([x, y, z]) => [x, y - 0.013, z - 0.01]),
      thickness,
      6,
    )
    s.cord(g, gold, p, thickness, 10)
  }
  const starX = -2.251,
    starY = -0.697
  for (const side of [-1, 1]) {
    const left = side < 0
    const x = (u) => starX + side * u
    const y = (v) => starY + v
    const bend = left ? 1.056 : 0.966
    const rise = left ? 0.258 : 0.219
    vine(
      [
        [x(0.21), y(-0.033)],
        [x(0.56), y(-0.091)],
        [x(0.857 * bend), y(-0.052)],
        [x(1.09 * bend), y(rise * 0.737)],
        [x(1.208 * bend), y(rise)],
        [x(1.338 * bend), y(rise * 0.845)],
        [x(1.339 * bend), y(0.087)],
        [x(1.233 * bend), y(0.058)],
        [x(1.196 * bend), y(0.124)],
        [x(1.254 * bend), y(0.143)],
      ],
      [0.037, 0.028, 0.023, 0.024, 0.009],
    )
    vine(
      [
        [x(0.343), y(-0.062)],
        [x(0.593), y(-0.199)],
        [x(0.821), y(-0.244)],
        [x(1.039), y(-0.197)],
        [x(1.116), y(-0.14)],
      ],
      [0.019, 0.018, 0.015, 0.006],
    )
    leaf(s, g, x(0.452), y(-0.075), 0.304, left ? 2.882 : 0.269, 0.048, side * 0.052)
    leaf(s, g, x(1.089), y(-0.127), 0.292, left ? 3.009 : 0.146, 0.051, -side * 0.077)
    leaf(s, g, x(0.905), y(-0.231), 0.283, left ? 3.188 : -0.035, 0.036, side * 0.035)
    sparkle(s, g, x(left ? 0.871 : 0.793), y(0.133), 0.693, 0.084)
    for (let i = 0; i < 3; i++) pearl(x(0.517 + i * 0.151), y(-0.283 - i * 0.014), 0.682, 0.0175, honey)
    pearl(x(1.251 * bend), y(0.143), 0.701, 0.04, honey)
    pearl(x(1.251 * bend), y(0.143), 0.724, 0.029, jade)
  }
  vine(
    [
      [-3.322, -0.418],
      [-3.551, -0.247],
      [-3.846, -0.211],
      [-3.973, -0.123],
    ],
    [0.004, 0.028, 0.007],
  )
  vine(
    [
      [-0.947, -0.475],
      [-0.654, -0.317],
      [-0.376, -0.141],
      [-0.282, -0.106],
    ],
    [0.004, 0.027, 0.006],
  )
  leaf(s, g, -3.544, -0.258, 0.298, 3.456, 0.061, -0.016)
  leaf(s, g, -0.657, -0.318, 0.214, -0.434, 0.049, 0.106)
  sparkle(s, g, -3.799, -0.497, 0.689, 0.064)
  sparkle(s, g, -0.578, -0.502, 0.689, 0.064)
  s.oval(g, wine, [starX, starY, 0.678], [0.364, 0.354, 0.071])
  s.oval(g, enamel, [starX, starY, 0.713], [0.326, 0.326, 0.055])
  for (const [radius, thickness, z, color] of [
    [0.322, 0.029, 0.718, brass],
    [0.313, 0.016, 0.744, honey],
    [0.257, 0.009, 0.758, gold],
  ]) {
    s.add(g, new T.TorusGeometry(radius, thickness, 9, 48), color, [starX, starY, z], unit)
  }
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32
    const mark = i % 4 === 0
    pearl(
      starX + 0.283 * Math.cos(a),
      starY + 0.283 * Math.sin(a),
      0.753,
      mark ? 0.023 : 0.009,
      mark ? light : gold,
    )
  }
  const compass = joint(g, starX, starY, 0.779)
  compass.name = 'North Star'
  sparkle(s, compass, 0, 0, 0, 0.313, 8)
  s.add(compass, new T.TorusGeometry(0.077, 0.013, 8, 24), honey, [0, 0, 0.089], unit)
  s.add(compass, new T.IcosahedronGeometry(0.075), jade, [0, 0, 0.095], unit)
  sparkle(s, compass, -0.012, 0.014, 0.161, 0.039)
  return compass
}

function offset(points, dy) {
  return points.map(([x, y]) => [x, y + dy])
}

function starlight(parent) {
  const facets = [
    [-4.18, 0.195, 0.715],
    [-3.29, -1.29, 0.78],
    [-2.251, -0.697, 0.97],
    [-1.42, -1.29, 0.78],
    [-0.49, 0.16, 0.733],
    [0.174, -0.635, 0.71],
  ]
  const glints = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying vec2 at;
        void main(){
          at=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        varying vec2 at;
        void main(){
          float r=length(at);
          float rays=max(0.,1.-r-29.*abs(at.x*at.y));
          float light=pow(max(0.,1.-r),3.);
          gl_FragColor=vec4(vec3(1.,.72,.21)*light+vec3(1.,.94,.76)*rays,1.);
        }
      `,
    }),
    facets.length + 9,
  )
  glints.frustumCulled = false
  glints.name = 'Sleigh starlight'
  parent.add(glints)
  const star = new T.Object3D()
  function shine(x, y, z, size, angle) {
    if (size < 0.022) return
    star.position.set(x, y, z)
    star.rotation.z = angle
    star.scale.set(size, size * 1.28, 1)
    star.updateMatrix()
    glints.setMatrixAt(glints.count++, star.matrix)
  }
  return (t, { reduce, crash, dive, joy }) => {
    glints.count = 0
    if (!reduce && !crash) {
      const beam = ((t * 0.24) % 1) * 7.5 - 5.6
      for (const [x, y, z] of facets) {
        const d = x + 0.23 * y - beam
        shine(x, y, z, 0.37 * Math.exp(-19 * d * d), t * 1.6)
      }
      shine(-2.251, -0.697, 0.97, 0.43 * joy, t)
      for (let i = 0; i < 8; i++) {
        const rise = (i * 0.381 + t * 0.93) % 1
        const x = (i < 5 ? -3.72 : -0.25) + Math.sin(i * 7) * 0.58 - rise * 0.18
        const size = dive * Math.sin(Math.PI * rise) * (i % 3 ? 0.132 : 0.235)
        shine(x, 0.52 + rise * 1.07, 0.82, size, t + i)
      }
    }
    glints.visible = glints.count > 0
    if (glints.visible) glints.instanceMatrix.needsUpdate = true
  }
}

export function sleigh(s, g) {
  const runners = []
  const cap = new T.SphereGeometry(1, 10, 7)
  lacquer(s, g)
  s.oval(g, wine, [-2.32, -0.155, 0], [1.71, 0.15, 0.59])
  s.oval(g, ruby, [-3.02, 0.02, -0.09], [0.37, 0.48, 0.54], [0, 0, 0.33])
  const parcels = [
    parcel(s, g, -3.86, 0.329, -0.18, 0.743, 0.233, 0x087558, gold, 0xf5c751),
    parcel(s, g, -3.364, 0.44, 0.148, 0.64, -0.145, 0x204e9a, honey, 0xcc9b5b),
    parcel(s, g, -3.893, 0.149, 0.315, 0.43, 0.134, 0xffb438, crimson, 0xab2822),
  ].map((box) => ({ box, rest: box.position.y, tilt: box.rotation.z }))
  for (const sign of [-1, 1]) {
    const z = 0.61 * sign
    const line = (color, points, r, dz = 0, n = 8) =>
      s.cord(
        g,
        color,
        points.map(([x, y]) => [x, y, z + sign * dz]),
        r,
        n,
      )
    const stud = (x, y, dz, width, height, depth, color) =>
      s.add(g, cap, color, [x, y, z + sign * dz], [width, height, depth])
    for (const x of [-3.29, -1.42]) {
      line(
        bronze,
        [
          [x - 0.342, -1.051],
          [x, -1.31],
          [x + 0.384, -1.516],
        ],
        [0.072, 0.061, 0.061],
        -0.105,
      )
      line(
        gold,
        [
          [x + 0.365, -1.052],
          [x, -1.31],
          [x - 0.333, -1.499],
        ],
        [0.061, 0.059, 0.059],
        -0.057,
      )
      stud(x - 0.329, -1.486, -0.055, 0.117, 0.086, 0.073, brass)
      stud(x + 0.369, -1.493, -0.105, 0.105, 0.083, 0.061, bronze)
      stud(x, -1.297, -0.016, 0.12, 0.119, 0.097, brass)
      stud(x, -1.295, 0.041, 0.093, 0.092, 0.061, honey)
      if (sign > 0) {
        stud(x, -1.293, 0.091, 0.067, 0.066, 0.03, enamel)
        stud(x, -1.293, 0.113, 0.046, 0.045, 0.027, jade)
      }
    }
    line(bronze, offset(runner, -0.036), 0.079, -0.045)
    line(gold, runner, [0.04, 0.061, 0.067, 0.068, 0.063, 0.058, 0.042], 0, 16)
    line(honey, offset(runner.slice(0, 8), 0.02), 0.017, 0.054)
    stud(0.04, -0.865, 0, 0.066, 0.064, 0.064, sign > 0 ? honey : gold)
    stud(-4.575, -1.386, -0.011, 0.092, 0.081, 0.099, brass)
    const tip = joint(g, -4.604, -1.372, z + sign * 0.017)
    tip.rotation.z = Math.atan2(runner[1][1] - runner[0][1], runner[1][0] - runner[0][0])
    s.add(g, cap, gold, tip.position.toArray(), [0.074, 0.065, 0.078])
    stud(-4.574, -1.355, 0.075, 0.039, 0.037, 0.036, honey)
    line(gold, under, 0.049)
    stud(-0.031, 0.071, 0.004, 0.055, 0.064, 0.053, gold)
    line(bronze, offset(lip, -0.058), 0.078)
    line(gold, lip, 0.073, 0.021, 16)
    line(honey, offset(lip, 0.032), 0.019, 0.077)
    stud(-4.253, 0.011, 0.037, 0.097, 0.083, 0.07, brass)
    stud(-4.262, 0.029, 0.074, 0.072, 0.062, 0.047, gold)
    stud(-0.185, 0.104, 0.022, 0.091, 0.086, 0.066, gold)
    if (sign > 0) {
      line(honey, offset(under.slice(2, 8), 0.071), [0.001, 0.012, 0.014, 0.013, 0.001], 0.048, 5)
      line(brass, offset(lip.slice(3, 9), -0.152), [0.006, 0.013, 0.015, 0.015, 0.005], 0.046, 5)
      stud(-0.213, 0.074, 0.045, 0.084, 0.091, 0.072, honey)
      stud(-0.213, 0.074, 0.089, 0.051, 0.053, 0.049, wine)
      sparkle(s, g, -0.211, 0.079, 0.741, 0.051)
    }
    runners.push(tip)
  }
  const compass = ornament(s, g)
  s.bake(s.paint)
  const twinkle = starlight(g)
  function ride(t, cues) {
    const { motion, speed, pull, joy, dive, lift, reduce, surge, crash } = cues
    twinkle(t, cues)
    const light = crash ? 0 : Math.max(joy, lift, surge ? 1 : 0)
    s.reflection.value.set(reduce ? 0 : t, light * motion)
    compass.rotation.z = reduce ? 0 : 0.113 * Math.sin(t * 2.4) - 0.46 * speed + 0.28 * joy
    for (const { box, rest, tilt } of parcels) {
      const shift = (dive * 0.11 - lift * 0.05) * motion
      box.position.y = rest + shift * box.scale.x
      box.rotation.z = tilt - 0.129 * pull * box.scale.x + shift * tilt * 3
    }
  }
  return { runners, ride }
}

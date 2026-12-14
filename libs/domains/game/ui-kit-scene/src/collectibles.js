import * as T from 'three'

const { cos, sin, PI } = Math
const cream = 0xfffbe4

function facets(add, draw) {
  const faces = new Map()
  draw((color, a, b, c) => {
    if (!faces.has(color)) faces.set(color, [])
    faces.get(color).push(...a, ...b, ...c)
  })
  for (const [color, vertices] of faces) {
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    shape.computeVertexNormals()
    add(shape, color)
  }
}

function gem(add, radius, depth, z, color, rim) {
  add(new T.CylinderGeometry(radius * 1.06, radius * 1.19, 0.044, 12).rotateX(PI / 2), rim, 0, 0, z)
  add(new T.IcosahedronGeometry(radius).scale(1, 1, depth), color, 0, 0, z + 0.035)
  add(
    new T.SphereGeometry(radius * 0.17, 8, 5),
    cream,
    -radius * 0.31,
    radius * 0.39,
    z + radius * depth * 0.75 + 0.031,
  )
}

export function christmasStar(add) {
  const outline = Array.from({ length: 10 }, (_, i) => {
    const a = (PI * i) / 5
    const r = i % 2 ? 0.235 : 0.512
    return [sin(a) * r, cos(a) * r]
  })
  facets(add, (triangle) => {
    const crown = [0, 0, 0.177]
    for (const [i, [x, y]] of outline.entries()) {
      const [u, v] = outline[(i + 1) % 10]
      const a = [x, y, 0],
        b = [u, v, 0]
      const c = [x * 0.876, y * 0.876, 0.042],
        d = [u * 0.876, v * 0.876, 0.042]
      const e = [x, y, -0.063],
        f = [u, v, -0.063]
      const bright = i % 2 === 1
      triangle(bright ? 0xffde37 : 0xff9f09, crown, d, c)
      triangle(bright ? cream : 0xffdc44, c, d, b)
      triangle(0xffed7c, c, b, a)
      triangle(0xdf6e08, a, b, e)
      triangle(0xa94206, e, b, f)
      triangle(0xffbc28, [0, 0, -0.143], e, f)
    }
  })
  gem(add, 0.124, 0.81, 0.151, 0x00a65d, 0xfff1a8)
}

export function snowflake(add) {
  facets(add, (triangle) => {
    for (let i = 0; i < 6; i++) {
      const angle = (i * PI) / 3
      function point(x, y, z) {
        return [cos(angle) * x - sin(angle) * y, sin(angle) * x + cos(angle) * y, z]
      }
      function branch(base, tip, height, radius, depth) {
        const tilt = Math.atan2(tip, height - base)
        const dx = cos(tilt) * radius,
          dy = -sin(tilt) * radius
        const x = tip + dy,
          y = height - dx
        const outline = [
          point(-dx, base - dy, 0),
          point(x - dx, y - dy, 0),
          point(tip, height, 0),
          point(x + dx, y + dy, 0),
          point(dx, base + dy, 0),
        ]
        const front = point(x, y, depth),
          back = point(x, y, -depth)
        for (let j = 0; j < outline.length; j++) {
          const a = outline[j],
            b = outline[(j + 1) % outline.length]
          triangle([0x8cffff, 0xe6ffff, 0xc3ffff, 0x34dbff, 0x1098ee][j], front, b, a)
          triangle(0x088bce, back, a, b)
        }
      }
      branch(0, 0, 0.509, 0.046, 0.053)
      for (const side of [-1, 1]) branch(0.187, 0.145 * side, 0.336, 0.036, 0.052)
    }
  })
  gem(add, 0.123, 0.69, 0.063, 0x0dcaf9, 0xd7ffff)
}

export function gingerbread(add) {
  const cookie = new T.Shape()
  cookie.moveTo(0, 0.459)
  cookie.bezierCurveTo(0.181, 0.459, 0.265, 0.263, 0.139, 0.127)
  cookie.bezierCurveTo(0.218, 0.123, 0.357, 0.219, 0.397, 0.107)
  cookie.bezierCurveTo(0.429, 0.012, 0.309, -0.013, 0.187, -0.043)
  cookie.quadraticCurveTo(0.125, -0.077, 0.257, -0.283)
  cookie.bezierCurveTo(0.345, -0.435, 0.152, -0.504, 0.074, -0.377)
  cookie.quadraticCurveTo(0, -0.207, -0.074, -0.377)
  cookie.bezierCurveTo(-0.141, -0.524, -0.357, -0.424, -0.254, -0.271)
  cookie.quadraticCurveTo(-0.137, -0.109, -0.192, -0.056)
  cookie.bezierCurveTo(-0.328, 0.018, -0.438, 0.109, -0.37, 0.192)
  cookie.bezierCurveTo(-0.301, 0.276, -0.224, 0.142, -0.136, 0.12)
  cookie.bezierCurveTo(-0.269, 0.241, -0.18, 0.459, 0, 0.459)
  const biscuit = new T.ExtrudeGeometry(cookie, {
    depth: 0.095,
    bevelSegments: 3,
    bevelThickness: 0.043,
    bevelSize: 0.028,
    curveSegments: 8,
  })
  add(biscuit, 0xd77831, 0, 0, -0.056)
  add(new T.ShapeGeometry(cookie, 8), 0xee933f, 0, 0, 0.084)
  function pipe(points, r) {
    const line = new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 0.086)))
    add(new T.TubeGeometry(line, points.length * 3, r, 6, false), cream)
  }
  function sugar(color, x, y, z, radius, h = radius) {
    add(new T.SphereGeometry(1, 10, 7).scale(radius, h, radius * 0.68), color, x, y, z)
  }
  for (const sign of [-1, 1]) {
    sugar(0x370e16, sign * 0.084, 0.286, 0.089, 0.038, 0.047)
    sugar(cream, sign * 0.084 - 0.007, 0.301, 0.114, 0.012)
    sugar(0xfa3f30, sign * 0.135, 0.224, 0.087, 0.036, 0.024)
    pipe(
      [
        [0.235 * sign, -0.274],
        [0.174 * sign, -0.288],
        [0.153 * sign, -0.251],
        [0.081 * sign, -0.263],
      ],
      0.02,
    )
  }
  pipe(
    [
      [-0.086, 0.218],
      [-0.047, 0.182],
      [0.006, 0.175],
      [0.059, 0.195],
      [0.082, 0.219],
    ],
    0.014,
  )
  pipe(
    [
      [-0.134, 0.372],
      [-0.072, 0.394],
      [-0.018, 0.367],
      [0.024, 0.395],
      [0.086, 0.379],
    ],
    0.018,
  )
  pipe(
    [
      [-0.279, 0.033],
      [-0.253, 0.098],
      [-0.22, 0.09],
      [-0.187, 0.155],
    ],
    0.021,
  )
  pipe(
    [
      [0.312, 0.145],
      [0.274, 0.092],
      [0.297, 0.05],
      [0.261, -0.008],
    ],
    0.021,
  )
  for (const sign of [-1, 1]) {
    add(
      new T.SphereGeometry(1, 10, 7).scale(0.092, 0.062, 0.047).rotateZ(sign * 0.27),
      0x008e69,
      sign * 0.091,
      0.052,
      0.108,
    )
  }
  sugar(0xffd24b, 0, 0.05, 0.147, 0.048)
  sugar(0xe7082b, 0, -0.083, 0.092, 0.05)
  sugar(cream, -0.012, -0.065, 0.123, 0.012)
  sugar(cream, 0, -0.202, 0.093, 0.042)
}

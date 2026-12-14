import * as T from 'three'
import { joint, sculptor } from './hero.js'

const { cos, sin, PI } = Math

function glow() {
  const data = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32
    const a = 1 - T.MathUtils.smoothstep(r, 0.19, 1)
    data.set([255, 255, 255, 223 * a * a], i * 4)
  }
  const texture = new T.DataTexture(data, 64, 64)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

function peppermint() {
  const n = 128
  const dye = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    const stripe = i < 51 || (i >= 69 && i < 79)
    dye.set(stripe ? [239, 7, 37, 255] : [255, 249, 216, 255], i * 4)
  }
  const map = new T.DataTexture(dye, n, 1)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  const material = new T.MeshPhongMaterial({ map, specular: 0xa58174, shininess: 84 })
  const position = [],
    normal = [],
    uv = [],
    indices = []
  const bend = 0.212,
    radius = 0.105,
    shaft = 0.698
  const end = shaft + PI * bend + 0.078
  const sides = 24
  function ring(distance, cap = 0) {
    const offset = position.length / 3
    const arc = T.MathUtils.clamp((distance - shaft) / bend, 0, PI)
    const y = 0.243 + bend * sin(arc) - Math.max(0, shaft - distance, distance - shaft - PI * bend)
    for (let j = 0; j <= sides; j++) {
      const a = (j * 2 * PI) / sides
      const x = cos(arc) * cos(a) * cos(cap) - sin(arc) * sin(cap)
      const up = sin(arc) * cos(a) * cos(cap) + cos(arc) * sin(cap)
      const z = sin(a) * cos(cap)
      normal.push(x, up, z)
      position.push(bend * cos(arc) + radius * x, y + radius * up, radius * z)
      uv.push(j / sides - (distance + radius * sin(cap)) / 0.277 + 0.11, 0.5)
      if (j === sides || !offset) continue
      const b = offset + j,
        prev = b - sides - 1
      if (cap < PI / 2) indices.push(prev, b, b + 1)
      if (offset > sides + 1) indices.push(prev, b + 1, prev + 1)
    }
  }
  for (let j = -5; j <= 0; j++) ring(0, (j * PI) / 10)
  for (let j = 0; j <= 24; j++) ring(shaft + (bend * PI * j) / 24)
  for (let j = 0; j <= 5; j++) ring(end, (j * PI) / 10)
  const tube = new T.BufferGeometry()
  tube.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  tube.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  tube.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  tube.setIndex(indices)
  return new T.Mesh(tube, material)
}

function holly(group) {
  const s = sculptor(
    { material: new T.MeshPhongMaterial({ vertexColors: true, specular: 0x9a6f4a, shininess: 46 }) },
    true,
  )
  s.oval(group, 0xffbb33, [0.212, -0.02, 0], [0.12, 0.058, 0.119])
  s.cord(
    group,
    0x008654,
    [
      [0.171, -0.024, 0.095],
      [0.047, -0.05, 0.109],
      [-0.077, -0.194, 0.085],
    ],
    [0.032, 0.079, 0.001],
    10,
    0.52,
  )
  s.cord(
    group,
    0x00ab6b,
    [
      [0.17, -0.02, 0.12],
      [0.08, 0.064, 0.122],
      [0.048, 0.187, 0.096],
    ],
    [0.039, 0.061, 0.001],
    10,
    0.56,
  )
  s.oval(group, 0xba0026, [0.2, -0.068, 0.135], [0.053, 0.053, 0.053])
  s.oval(group, 0xff1736, [0.122, -0.003, 0.143], [0.066, 0.066, 0.066])
  s.oval(group, 0xfff3c1, [0.101, 0.027, 0.194], [0.017, 0.013, 0.012])
  s.bake()
}

function cinder(group) {
  const rim = [
    [-0.437, -0.049, 0.015],
    [-0.371, -0.265, -0.04],
    [-0.077, -0.38, 0.014],
    [0.243, -0.322, -0.048],
    [0.431, -0.104, 0.071],
    [0.373, 0.134, -0.025],
    [0.175, 0.255, 0.046],
    [0.041, 0.382, -0.068],
    [-0.224, 0.312, 0.054],
    [-0.416, 0.133, -0.027],
  ].map((p) => new T.Vector3(...p))
  const facets = [
    [-0.308, -0.023, 0.213],
    [-0.228, -0.201, 0.183],
    [-0.138, -0.256, 0.248],
    [0.179, -0.193, 0.206],
    [0.338, -0.108, 0.211],
    [0.233, 0.073, 0.224],
    [0.107, 0.163, 0.276],
    [-0.012, 0.247, 0.223],
    [-0.131, 0.177, 0.286],
    [-0.252, 0.06, 0.185],
  ].map((p) => new T.Vector3(...p))
  const peak = new T.Vector3(-0.02, 0.006, 0.335)
  const hot = new T.Color(0xffc239),
    edge = new T.Color(0xf20903)
  const ash = [],
    colors = [],
    normal = [],
    fire = [],
    heat = []
  const fissures = [
    [rim[9], facets[9], 0, 0.09],
    [facets[9], facets[8], 0.09, 0.13],
    [facets[8], peak, 0.13, 0.087],
    [peak, facets[2], 0.087, 0],
    [facets[8], rim[7], 0.094, 0],
    [rim[4], facets[5], 0, 0.137],
    [facets[5], facets[4], 0.137, 0.093],
    [facets[4], facets[3], 0.093, 0],
  ]
  function face(a, b, c) {
    const n = new T.Triangle(a, b, c).getNormal(new T.Vector3())
    const tint = new T.Color(n.y > 0.53 ? 0x364164 : n.x < -0.2 ? 0x222b48 : 0x161628)
    if (n.y < -0.42) tint.setHex(0x482337)
    const points = [a, b, c]
    for (const point of points) {
      ash.push(...point)
      normal.push(...n.clone().lerp(point.clone().normalize(), 0.24).normalize())
      const bounce = Math.max(0, 0.218 - Math.abs(point.z))
      colors.push(tint.r + bounce * 0.41, tint.g + bounce * 0.049, tint.b)
    }
    for (const [p, q, u, v] of fissures) {
      if (!points.includes(p) || !points.includes(q)) continue
      const other = points.find((t) => t !== p && t !== q)
      const r = p.clone().lerp(other, u),
        s = q.clone().lerp(other, v)
      if (v) {
        fire.push(...p, ...q, ...s)
        heat.push(...hot, ...hot, ...edge)
      }
      if (u) {
        fire.push(...p, ...s, ...r)
        heat.push(...hot, ...(v ? edge : hot), ...edge)
      }
    }
  }
  const back = facets.map((v) => new T.Vector3(v.x * 0.93, v.y, -v.z))
  const rear = new T.Vector3(0.06, 0.083, -0.316)
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length
    face(rim[i], rim[j], facets[j])
    face(rim[i], facets[j], facets[i])
    if (i === 1 || i === 3 || i === 6) {
      const chip = new T.Vector3().lerpVectors(facets[i], facets[j], 0.61).lerp(peak, 0.253)
      chip.z += 0.048
      face(facets[i], facets[j], chip)
      face(facets[j], peak, chip)
      face(peak, facets[i], chip)
    } else face(facets[i], facets[j], peak)
    face(rim[i], back[j], rim[j])
    face(rim[i], back[i], back[j])
    face(back[j], back[i], rear)
  }
  const shell = new T.BufferGeometry()
  shell.setAttribute('position', new T.Float32BufferAttribute(ash, 3))
  shell.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  shell.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  group.add(
    new T.Mesh(
      shell,
      new T.MeshPhongMaterial({ vertexColors: true, specular: 0x776b7d, shininess: 35, fog: false }),
    ),
  )
  const embers = new T.BufferGeometry()
  embers.setAttribute('position', new T.Float32BufferAttribute(fire, 3))
  embers.setAttribute('color', new T.Float32BufferAttribute(heat, 3))
  group.add(
    new T.Mesh(
      embers,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
  )
}

export function createVisitorItems(parent) {
  const map = glow()
  function item(name, color) {
    const group = joint(parent)
    group.name = name
    group.visible = false
    const halo = new T.Sprite(
      new T.SpriteMaterial({ map, color, blending: T.AdditiveBlending, depthWrite: false }),
    )
    halo.scale.setScalar(1.86)
    halo.position.z = -0.127
    group.add(halo)
    return group
  }
  const candy = item('candy', 0x1af895)
  candy.add(peppermint())
  holly(candy)
  const coal = item('coal', 0xff5d1b)
  cinder(coal)
  return { candy, coal }
}

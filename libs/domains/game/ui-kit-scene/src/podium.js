import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const gold = ['#fff8c4', '#ffcc51', '#da8121', '#743715']
const silver = ['#ffffff', '#deedff', '#94bde7', '#435976']
const bronze = ['#ffedcb', '#ffb57d', '#d97536', '#81331e']
const pi = Math.PI
const clamp = (x) => Math.max(0, Math.min(1, x))
const reveal = (x) => {
  const u = clamp(x) - 1
  return 1 + u * u * (2.1 * u + 1.1)
}

function texture(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map, fog: false, transparent: true })
  return { ctx: canvas.getContext('2d'), map, material }
}

function gradient(ctx, colors, y1, y2, horizontal = false) {
  const g = horizontal ? ctx.createLinearGradient(y1, 0, y2, 0) : ctx.createLinearGradient(0, y1, 0, y2)
  colors.forEach((color, i) => {
    g.addColorStop(i / (colors.length - 1), color)
  })
  return g
}

function shine(ctx, x, y, r, color) {
  ctx.save()
  ctx.fillStyle = color
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.moveTo(0, -r)
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(r * 0.13, -r * 0.13, r, 0)
    ctx.rotate(pi / 2)
  }
  ctx.fill()
  ctx.restore()
}

function mount(parent, item, x = 0, y = 0, z = 0) {
  parent.add(item)
  item.position.set(x, y, z)
  return item
}

function buildMetal() {
  const batches = new Map()
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x93724f,
    shininess: 34,
    emissive: 0x221008,
  })
  function part(parent, geometry, color, x, y, z, angle = 0) {
    const shape = geometry.index ? geometry.toNonIndexed() : geometry
    shape.rotateZ(angle)
    shape.translate(x, y, z)
    const colors = new Float32Array(shape.attributes.position.count * 3)
    const tint = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!batches.has(parent)) batches.set(parent, [])
    batches.get(parent).push(shape)
  }
  function box(parent, width, height, depth, color, y) {
    part(
      parent,
      new RoundedBoxGeometry(width, height, depth, 2, Math.min(0.09, height * 0.37)),
      color,
      0,
      y,
      0,
    )
  }
  function pearl(parent, radius, color, x, y, z) {
    part(parent, new T.SphereGeometry(radius, 12, 8), color, x, y, z)
  }
  function bake() {
    for (const [parent, parts] of batches) parent.add(new T.Mesh(mergeGeometries(parts), material))
    batches.clear()
  }
  return { part, box, pearl, bake }
}

function createCrown(metal, parent) {
  const crown = mount(parent, new T.Group(), 0, 0.56, 0.05)
  const peaks = 5,
    segments = 60
  const points = [],
    indices = []
  for (let i = 0; i <= segments; i++) {
    const theta = (pi * 2 * i) / segments
    const tip = (1 - Math.abs(Math.sin((theta * peaks) / 2))) ** 2
    const radius = 0.416 + tip * 0.063
    points.push(0.36 * Math.sin(theta), 0, 0.36 * Math.cos(theta))
    points.push(radius * Math.sin(theta), 0.264 + 0.235 * tip, radius * Math.cos(theta))
    if (i < segments) {
      const a = i * 2
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const band = new T.BufferGeometry()
  band.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  band.setIndex(indices)
  band.computeVertexNormals()
  crown.add(
    new T.Mesh(
      band,
      new T.MeshPhongMaterial({
        color: gold[1],
        emissive: 0x774108,
        specular: 0xfffaaf,
        side: T.DoubleSide,
      }),
    ),
  )
  for (let i = 0; i < peaks; i++) {
    const angle = (pi * 2 * i) / peaks
    metal.pearl(crown, 0.062, gold[0], 0.47 * Math.sin(angle), 0.494, 0.47 * Math.cos(angle))
    metal.pearl(crown, 0.084, gold[0], 0.405 * Math.sin(angle), 0.185, 0.405 * Math.cos(angle))
    metal.pearl(crown, 0.067, 0xc40925, 0.438 * Math.sin(angle), 0.185, 0.438 * Math.cos(angle))
  }
  metal.part(crown, new T.TorusGeometry(0.36, 0.053, 8, 24).rotateX(pi / 2), gold[1], 0, 0.024, 0)
  metal.part(crown, new T.SphereGeometry(0.327, 16, 10).scale(1, 0.77, 1), 0xae0b2d, 0, 0.105, 0)
  return crown
}

function award(metal, parent, palette, rank) {
  const [light, mid, deep, dark] = palette
  const medal = mount(parent, new T.Group())
  const { ctx, material } = texture(256, 256)
  ctx.fillStyle = gradient(ctx, [light, mid, deep], 0, 256)
  ctx.fillRect(0, 0, 256, 256)
  ctx.textAlign = 'center'
  ctx.font = '800 210px Nunito, sans-serif'
  ctx.fillStyle = light
  ctx.fillText(rank, 128, 208)
  ctx.fillStyle = dark
  ctx.fillText(rank, 128, 203)
  mount(medal, new T.Mesh(new T.CircleGeometry(0.408, 40), material), 0, 0, 0.069)
  metal.part(medal, new T.CylinderGeometry(0.462, 0.462, 0.109, 40).rotateX(pi / 2), deep, 0, 0, 0.006)
  metal.part(medal, new T.TorusGeometry(0.44, 0.047, 8, 44), mid, 0, 0, 0.075)
  metal.part(medal, new T.TorusGeometry(0.388, 0.012, 6, 40), light, 0, 0, 0.074)
  for (const dir of [-1, 1]) {
    const stem = new T.CatmullRomCurve3([
      new T.Vector3(dir * 0.41, 0.02, 0),
      new T.Vector3(dir * 0.816, 0.158, 0),
      new T.Vector3(dir * 1.095, 0.484, 0),
    ])
    metal.part(medal, new T.TubeGeometry(stem, 12, 0.024, 5), mid, 0, 0, 0)
    for (let i = 0; i < 4; i++) {
      const { x, y } = stem.getPointAt(0.18 + i * 0.213)
      const angle = 1.25 - i * 0.237
      for (const side of [-1, 1]) {
        const theta = angle + side * 0.713
        metal.part(
          medal,
          new T.SphereGeometry(1, 8, 6).scale(0.057, 0.137, 0.042),
          side > 0 ? mid : light,
          x + dir * 0.109 * Math.sin(theta),
          y + 0.109 * Math.cos(theta),
          0,
          -dir * theta,
        )
      }
    }
  }
  return medal
}

function plaque(width, height, palette) {
  const [light, mid, deep] = palette
  const w = 768,
    h = Math.round((w * height) / width)
  const { ctx, map, material } = texture(w, h)
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), material)
  let name, score, me
  function paint(entry) {
    if (name === entry.name && score === entry.score && me === entry.me) return
    name = entry.name
    score = entry.score
    me = entry.me
    ctx.clearRect(0, 0, w, h)
    ctx.beginPath()
    ctx.roundRect(2, 2, w - 4, h - 4, 20)
    ctx.fillStyle = gradient(
      ctx,
      me ? ['#094154', '#066469', '#06283b'] : ['#0f1b3c', '#21305b', '#0b152d'],
      0,
      h,
    )
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(18, 18, w - 36, h - 36, 16)
    ctx.lineWidth = 3
    ctx.strokeStyle = gradient(ctx, [deep, light, deep], 0, h)
    ctx.stroke()
    const center = w / 2
    const nameY = h * 0.35 + 56
    ctx.textAlign = 'center'
    ctx.shadowColor = '#040718'
    ctx.shadowBlur = 9
    ctx.font = '800 111px Nunito, sans-serif'
    ctx.fillStyle = '#fffaf1'
    ctx.fillText(name, center, nameY, w - 79)
    const scoreSize = Math.min(164, h * 0.327)
    const scoreY = h * 0.832
    ctx.font = '800 ' + scoreSize + 'px Nunito, sans-serif'
    ctx.fillStyle = gradient(ctx, [light, mid], scoreY - scoreSize * 0.7, scoreY)
    ctx.fillText(score, center, scoreY, w - 240)
    ctx.shadowBlur = 0
    for (const x of [83, w - 83]) shine(ctx, x, scoreY - 0.33 * scoreSize, 25, mid)
    map.needsUpdate = true
  }
  return { mesh, paint }
}

function pillar(metal, group, x, height, palette, rank) {
  const base = mount(group, new T.Group(), x, -2.347, rank === 1 ? 0.069 : -0.074)
  const w = rank === 1 ? 3.26 : 3.08
  const [, mid, deep, dark] = palette
  metal.box(base, w, height, 0.77, dark, height * 0.5)
  metal.box(base, w - 0.03, height - 0.088, 0.854, mid, height * 0.5)
  metal.box(base, w + 0.062, 0.125, 0.945, deep, height - 0.069)
  metal.box(base, w + 0.08, 0.069, 0.967, mid, height)
  metal.box(base, w + 0.051, 0.098, 0.957, deep, 0.039)
  const label = plaque(w - 0.081, height - 0.174, palette)
  mount(base, label.mesh, 0, height / 2 - 0.017, 0.432)
  const medal = award(metal, base, palette, rank)
  medal.position.set(0, height - 0.017, 0.539)
  const crown = rank === 1 ? createCrown(metal, medal) : null
  return (time, age, rows) => {
    const delay = 0.36 - 0.12 * rank
    base.scale.y = Math.max(0.001, reveal((age - delay) / 0.77))
    medal.scale.setScalar(Math.max(0.001, reveal((age - delay - 0.244) / 0.686)))
    if (crown) {
      crown.position.y = 0.541 + 0.017 * Math.sin(time * 2.65)
      crown.scale.setScalar(0.91)
      crown.rotation.set(0.16, 0.315 * Math.sin(time * 1.5), -0.115)
    }
    if (rows[rank - 1]) label.paint(rows[rank - 1])
  }
}

function scroll(metal, group) {
  const { ctx, material, map } = texture(1536, 256)
  const w = ctx.canvas.width,
    h = ctx.canvas.height
  let lastTitle
  function paint(title) {
    if (lastTitle === title) return
    lastTitle = title
    ctx.fillStyle = gradient(ctx, ['#871026', '#e22236', '#b60e2c', '#8f0524'], 0, h)
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = gradient(
      ctx,
      ['#3b0018ab', '#72032300', '#f3574129', '#72032300', '#3b0018ab'],
      0,
      w,
      true,
    )
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = gradient(ctx, [...gold, gold[1], gold[0]], 0, w, true)
    for (const y of [0, h - 9]) ctx.fillRect(0, y, w, 9)
    for (const y of [18, h - 21]) ctx.fillRect(0, y, w, 3)
    ctx.textAlign = 'center'
    ctx.font = '400 141px "Berkshire Swash", serif'
    ctx.fillStyle = '#650920'
    ctx.fillText(title, w / 2, 181, w - 230)
    ctx.fillStyle = gradient(ctx, ['#ffffff', gold[0], gold[1]], 61, 190)
    ctx.fillText(title, w / 2, 176, w - 230)
    for (const x of [72, w - 72]) shine(ctx, x, 128, 41, gold[0])
    map.needsUpdate = true
  }

  const n = 48
  const paper = new T.PlaneGeometry(7.98, 1.119, n, 1)
  const banner = mount(group, new T.Mesh(paper, material), 0, 1.963, 0.147)
  const { position } = paper.attributes
  for (let i = 0; i < position.count; i++) {
    const f = (i % (n + 1)) / n - 0.5
    position.setY(i, position.getY(i) - 1.21 * f * f)
    position.setZ(i, 0.059 - 1.47 * f * f)
  }
  const rods = [-1, 1].map((dir) => {
    const pole = mount(group, new T.Group(), 0, 1.662, -0.133)
    metal.part(pole, new T.CylinderGeometry(0.083, 0.083, 1.34, 16), gold[1], 0, 0, 0)
    for (const y of [-0.68, 0.68]) metal.pearl(pole, 0.126, gold[1], 0, y, 0)
    const tail = mount(pole, new T.Group())
    const shape = new T.Shape()
    shape.moveTo(0, 0.31)
    shape.lineTo(0.986 * dir, 0.195)
    shape.lineTo(0.644 * dir, -0.327)
    shape.lineTo(0.986 * dir, -0.891)
    shape.lineTo(0, -0.77)
    shape.closePath()
    metal.part(
      tail,
      new T.ExtrudeGeometry(shape, {
        depth: 0.05,
        bevelSize: 0.02,
        bevelThickness: 0.039,
        bevelSegments: 2,
      }),
      0x9b0722,
      0,
      0,
      -0.175,
    )
    metal.part(
      tail,
      new T.BoxGeometry(0.851, 0.044, 0.044),
      gold[1],
      dir * 0.432,
      0.2,
      -0.09,
      -0.12 * dir,
    )
    metal.part(
      tail,
      new T.BoxGeometry(0.852, 0.044, 0.044),
      gold[1],
      dir * 0.432,
      -0.733,
      -0.09,
      -0.12 * dir,
    )
    return { pole, dir, tail }
  })
  return (t, age, title) => {
    paint(title)
    const fraction = Math.max(0.001, reveal(age / 0.869))
    banner.scale.x = fraction
    const lift = 0.037 * Math.sin(t * 2.28)
    banner.position.y = 1.963 + lift
    map.repeat.x = Math.min(fraction, 1)
    map.offset.x = (1 - map.repeat.x) / 2
    for (const { pole, dir, tail } of rods) {
      pole.position.x = 3.982 * fraction * dir
      pole.position.y = 1.662 + lift
      tail.rotation.y = Math.sin(t * 3.11) * 0.149 * dir
      tail.scale.x = fraction
    }
  }
}

export function createPodium() {
  const group = new T.Group()
  const metal = buildMetal()
  const pillars = [
    pillar(metal, group, 0, 2.547, gold, 1),
    pillar(metal, group, -3.147, 2.184, silver, 2),
    pillar(metal, group, 3.147, 2.044, bronze, 3),
  ]
  const banner = scroll(metal, group)
  metal.box(group, 9.69, 0.216, 1.24, 0x102343, -2.443)
  metal.box(group, 9.618, 0.064, 1.25, gold[1], -2.353)
  metal.bake()
  return {
    group,
    update(t, _dt, { age, rows, champions }) {
      banner(t, age, champions)
      for (const animate of pillars) animate(t, age, rows)
    },
  }
}

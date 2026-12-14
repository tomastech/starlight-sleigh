import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { seeded as randomSequence } from './sky.js'

const tau = Math.PI * 2
const clamp = (x) => Math.min(1, Math.max(0, x))
const ease = (x) => x * x * (3 - 2 * x)
const phase = (age, start, end) => ease(clamp((age - start) / (end - start)))
const goldStops = ['#fff8cd', '#ffd376', '#fffade', '#f4ad42', '#ffed99']

function surface(width, height = width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')
}

function ramp(gradient, colors) {
  colors.forEach((c, i) => {
    gradient.addColorStop(i / (colors.length - 1), c)
  })
  return gradient
}

function vertical(ctx, top, end, colors) {
  return ramp(ctx.createLinearGradient(0, top, 0, end), colors)
}

function disc(ctx, x, y, radius, fill, width = 0) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, tau)
  if (width) {
    ctx.lineWidth = width
    ctx.strokeStyle = fill
    ctx.stroke()
  } else {
    ctx.fillStyle = fill
    ctx.fill()
  }
}

function halo(ctx, x, y, radius, ...colors) {
  disc(ctx, x, y, radius, ramp(ctx.createRadialGradient(x, y, 0, x, y, radius), colors))
}

function star(ctx, x, y, size, color, points = 4) {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const theta = (Math.PI * i) / points
    const r = i % 2 ? size * 0.26 : size
    ctx.lineTo(x + Math.sin(theta) * r, y - Math.cos(theta) * r)
  }
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function flake(ctx, x, y, radius, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(radius, radius)
  ctx.strokeStyle = color
  ctx.lineWidth = 0.075
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -1)
    for (const h of [0.31, 0.62]) {
      ctx.moveTo(-0.21, -h - 0.18)
      ctx.lineTo(0, -h)
      ctx.lineTo(0.21, -h - 0.18)
    }
    ctx.rotate(tau / 6)
  }
  ctx.stroke()
  ctx.restore()
}

function label(ctx, string, y, size, width, color, font = 'Nunito') {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = (font === 'Berkshire Swash' ? '400 ' : '800 ') + size + 'px "' + font + '", Georgia, serif'
  ctx.fillStyle = color
  ctx.shadowColor = '#040830ba'
  ctx.shadowBlur = 7
  ctx.shadowOffsetY = 4
  ctx.fillText(string, ctx.canvas.width / 2, y, width)
  ctx.restore()
}

function winter(ctx, moonX, moonY, horizon) {
  const { width, height } = ctx.canvas
  const random = randomSequence(625)
  ctx.fillStyle = vertical(ctx, 0, height, ['#121433', '#112956', '#215e86', '#62adaf', '#ffdc9d'])
  ctx.fillRect(0, 0, width, height)
  for (let i = 0; i < 140; i++) {
    const x = (width * i) / 140
    const y = (0.32 + 0.13 * Math.sin(i * 0.05) + 0.05 * Math.sin(i * 0.15)) * height
    ctx.fillStyle = ramp(ctx.createLinearGradient(x, y, x + 150, y - 350), [
      '#47ffd500',
      '#15ffce0c',
      '#9cb2ff00',
    ])
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 190, y - 440)
    ctx.lineTo(x + 290, y - 435)
    ctx.closePath()
    ctx.fill()
  }
  for (let i = 0; i < 600; i++) {
    const x = width * random()
    const y = height * random()
    if (i % 12) disc(ctx, x, y, random() * 2.4, '#e5faff9c')
    else star(ctx, x, y, 4 + random() * 12, '#ffe6ad')
  }
  halo(ctx, moonX, moonY, 350, '#ffefc0c8', '#ffdbac32', '#b6faff00')
  disc(ctx, moonX, moonY, 80, '#fff3ce')
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#b2d8e8', '#6591b4', '#38618c'][i]
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width + 60; x += 60) {
      ctx.lineTo(x, horizon + i * 57 + 60 * Math.sin(x / 130 + i * 2) - random() * 88)
    }
    ctx.lineTo(width, height)
    ctx.fill()
  }
  for (let i = 0; i < 190; i++) {
    const x = random() * width
    const heightOfTree = (45 + random() * 95) * (1 + 1.65 * Math.abs((x * 2) / width - 1))
    const base = horizon + 140 + i * 1.5
    for (let j = 0; j < 5; j++) {
      const tip = base - heightOfTree + j * heightOfTree * 0.135
      const w = heightOfTree * (0.063 + j * 0.031)
      const bottom = tip + heightOfTree * (0.29 + j * 0.031)
      ctx.fillStyle = i > 65 ? '#101d43' : '#22446d'
      ctx.beginPath()
      ctx.moveTo(x, tip)
      ctx.lineTo(x - w, bottom)
      ctx.lineTo(x, bottom - w * 0.32)
      ctx.lineTo(x + w, bottom)
      ctx.fill()
      ctx.fillStyle = '#d6f5ff99'
      ctx.beginPath()
      ctx.moveTo(x, tip)
      ctx.lineTo(x - w, bottom)
      ctx.lineTo(x - w * 0.27, bottom - w * 0.84)
      ctx.fill()
    }
  }
  ctx.fillStyle = vertical(ctx, height - 220, height, ['#14285400', '#0d1941'])
  ctx.fillRect(0, height - 220, width, 220)
}

function face(ctx, result) {
  const random = randomSequence(25)
  const gold = vertical(ctx, 100, 928, goldStops)
  ctx.fillStyle = vertical(ctx, 0, 1024, ['#11465c', '#0a294c', '#101c3b', '#11385d'])
  ctx.fillRect(0, 0, 1024, 1024)
  halo(ctx, 492, 0, 697, '#4fefd338', '#285ac500')
  for (let i = 0; i < 160; i++) {
    const angle = random() * tau
    const r = 360 + 90 * random()
    star(ctx, 512 + Math.cos(angle) * r, 512 + Math.sin(angle) * r, random() * 9, '#6fede959')
  }
  for (let i = 0; i < 84; i++) {
    const angle = (tau * i) / 84
    const x = 512 + Math.cos(angle) * 476
    const y = 512 + Math.sin(angle) * 476
    if (i % 7 === 0) star(ctx, x, y, 15, '#ffe097')
    else disc(ctx, x, y, 2.8, '#ffe5a0')
  }
  disc(ctx, 512, 512, 499, gold, 8)
  disc(ctx, 512, 512, 455, '#e1be73', 3)
  flake(ctx, 512, 159, 58, '#fff0bd')
  for (const sign of [-1, 1]) {
    star(ctx, 512 + sign * 118, 172, 20, '#ffd166')
    star(ctx, 512 + sign * 286, 479, 38, '#ffd166')
    star(ctx, 512 + sign * 345, 479, 13, '#ffedbf')
    star(ctx, 512 + sign * 168, 835, 13, '#fff2b0')
    ctx.fillStyle = gold
    ctx.fillRect(512 + sign * 165, 695, sign * 126, 3)
  }
  label(ctx, result.name, 283, 110, 622, '#fff6db', 'Cinzel')
  label(ctx, '#' + result.rank, 478, 234, 472, vertical(ctx, 375, 586, goldStops))
  label(ctx, result.title, 638, 74, 746, '#ffdd91', 'Cinzel')
  label(ctx, result.score + ' ' + result.pts.toUpperCase(), 748, 90, 592, '#fff9e9')
  label(ctx, String(result.year), 838, 57, 245, '#98f5ec')
  star(ctx, 512, 901, 22, '#ffcd70')
}

function card(result) {
  const ctx = surface(1200, 1500)
  winter(ctx, 861, 540, 1170)
  const gold = vertical(ctx, 0, 1500, goldStops)
  ctx.strokeStyle = gold
  for (const offset of [26, 42]) {
    ctx.lineWidth = offset === 26 ? 6 : 2
    ctx.beginPath()
    ctx.roundRect(offset, offset, 1200 - offset * 2, 1500 - offset * 2, 68 - offset)
    ctx.stroke()
  }
  for (const x of [98, 1102]) {
    for (const y of [100, 1400]) flake(ctx, x, y, 44, '#ffe6a5')
    for (const y of [250, 680, 1250]) star(ctx, x, y, 22, '#ffeca9')
  }
  label(ctx, 'Starlight Sleigh', 161, 130, 900, gold, 'Berkshire Swash')
  ctx.save()
  if (/^[\p{Script=Latin}\p{Script=Cyrillic}]/u.test(result.subtitle)) ctx.letterSpacing = '8px'
  label(ctx, result.subtitle.toUpperCase(), 282, 38, 800, '#ffefc6', 'Cinzel')
  ctx.restore()
  ctx.fillStyle = gold
  ctx.fillRect(596, 322, 8, 77)
  disc(ctx, 600, 419, 31, gold, 12)
  ctx.fillRect(553, 439, 94, 65)
  ctx.shadowColor = '#00083691'
  ctx.shadowBlur = 50
  ctx.shadowOffsetY = 42
  disc(ctx, 600, 870, 406, gold)
  ctx.shadowColor = 'transparent'
  disc(ctx, 600, 870, 397, '#a35b19', 6)
  disc(ctx, 600, 870, 389, '#fff3a7', 9)
  ctx.save()
  ctx.translate(223, 493)
  ctx.scale(754 / 1024, 754 / 1024)
  ctx.beginPath()
  ctx.arc(512, 512, 512, 0, tau)
  ctx.clip()
  const art = surface(1024)
  face(art, result)
  ctx.drawImage(art.canvas, 0, 0)
  ctx.restore()
  for (const [x, y] of [
    [288, 611],
    [949, 1061],
    [641, 427],
  ]) {
    halo(ctx, x, y, 114, '#fffde3', '#ffb44455', '#ffbd3400')
    star(ctx, x, y, 54, '#ffffed')
  }
  label(
    ctx,
    result.pole + '  •  ' + result.holiday + ' ' + result.year,
    1376,
    48,
    854,
    '#fff5ce',
    'Cinzel',
  )
  return ctx.canvas
}

function texture(ctx) {
  const map = new THREE.CanvasTexture(ctx.canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function goldFinish() {
  const ctx = surface(256)
  ctx.fillStyle = ramp(ctx.createLinearGradient(64, 0, 176, 256), [
    '#ffd374',
    '#fff5b4',
    '#ffcb57',
    '#c9701f',
    '#fffdda',
    '#ffda54',
    '#eea122',
    '#9b4315',
    '#ffd87c',
    '#fff6af',
    '#b16d12',
  ])
  ctx.fillRect(0, 0, 256, 256)
  halo(ctx, 85, 65, 81, '#fffef3', '#fff9df00')
  halo(ctx, 206, 154, 28, '#fffdf0', '#fff9df00')
  return texture(ctx)
}

function wrapping() {
  const ctx = surface(512)
  const random = randomSequence(86)
  ctx.fillStyle = vertical(ctx, 0, 512, ['#680324', '#c61434', '#e31832', '#8e0925'])
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = i % 2 ? '#f8948f19' : '#32030d22'
    ctx.fillRect(random() * 512, random() * 512, 1, 2.5)
  }
  for (let x = 32; x < 512; x += 64) {
    for (let y = 32; y < 512; y += 64) {
      if ((x + y) % 128) star(ctx, x, y, 11, '#ffc58c9c')
      else flake(ctx, x, y, 19, '#ef8b7177')
    }
  }
  return texture(ctx)
}

function mesh(parent, material, geometry, x = 0, y = 0, z = 0) {
  const obj = new THREE.Mesh(geometry, material)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

function batch(parent, material, geometries) {
  const parts = geometries.map((g) => (g.index ? g.toNonIndexed() : g))
  const result = mesh(parent, material, mergeGeometries(parts))
  for (const g of new Set([...geometries, ...parts])) g.dispose()
  return result
}

function rounded(w, h, d, r, x, y, z) {
  return new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z)
}

function ribbon(parent, material, side, tail) {
  const segments = 36
  const across = 8
  const positions = new THREE.BufferAttribute(new Float32Array((segments + 1) * (across + 1) * 3), 3)
  const colors = []
  const indices = []
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= across; j++) {
      const k = i * (across + 1) + j
      if (i < segments && j < across)
        indices.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1)
      const shade = j === 1 || j === across - 1 ? 0.75 : 1
      colors.push(1, shade, shade * shade)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const obj = mesh(parent, material, geometry, 0, 1.49)
  obj.frustumCulled = false
  const from = tail
    ? [
        [0.04, 0, 0],
        [0.45, 0.16, 0.43],
        [0.8, 0.03, 0.86],
        [1.01, -0.09, 1.49],
        [1.06, -0.22, 1.82],
        [1.05, -0.68, 1.97],
        [1.26, -0.91, 2.03],
      ]
    : [
        [0.07, 0.04, 0],
        [0.48, 0.53, -0.08],
        [1.13, 0.94, -0.05],
        [1.47, 0.83, 0],
        [1.49, 0.36, 0.12],
        [1.15, 0.12, 0.17],
        [0.59, 0.08, 0.14],
        [0.04, -0.01, 0.05],
      ]
  const points = from.map(() => new THREE.Vector3())
  const curve = new THREE.CatmullRomCurve3(points)
  const tangent = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const width = new THREE.Vector3()
  const point = new THREE.Vector3()
  const axis = tail ? new THREE.Vector3(1, 0, -0.2 * side) : new THREE.Vector3(0, 0, 1)
  let prev = -1
  return (open) => {
    if (open === prev) return
    prev = open
    obj.visible = open < 1
    if (!obj.visible) return
    const fade = phase(open, 0.66, 1)
    from.forEach(([x, y, z], i) => {
      const p = i / (points.length - 1)
      const toY = (tail ? -0.36 : 0.32) + 0.38 * Math.sin(p * 7 - open * 3) + p * (tail ? 0.42 : 1.38)
      points[i].set(
        side * (x + (p * 3.2 - x) * open + fade * 0.93),
        y * (1 - open) + toY * open + Math.sin(open * Math.PI) * p * 0.72,
        z * (1 - open) + (tail ? 0.65 : -0.33) * open * p,
      )
    })
    for (let i = 0; i <= segments; i++) {
      const u = i / segments
      curve.getPoint(u, point)
      curve.getTangent(u, tangent)
      normal.crossVectors(tangent, axis).normalize()
      width.crossVectors(normal, tangent)
      width.applyAxisAngle(
        tangent,
        side * (tail ? 0.05 : 0.47 + 0.49 * Math.sin(u * tau)) + open * u * 4,
      )
      normal.crossVectors(tangent, width)
      const span = (tail ? 0.23 : 0.12 + 0.25 * Math.sin(Math.PI * u)) * (1 - fade)
      for (let j = 0; j <= across; j++) {
        const v = (2 * j) / across - 1
        const bulge = (1 - v * v) * 0.17 * span
        const cut = tail && i === segments ? (Math.abs(v) - 1) * 0.16 : 0
        const offset = (key) =>
          point[key] + width[key] * v * span + normal[key] * bulge + tangent[key] * cut
        positions.setXYZ(i * (across + 1) + j, offset('x'), offset('y'), offset('z'))
      }
    }
    positions.needsUpdate = true
    geometry.computeVertexNormals()
  }
}

function present(parent, gold, snow) {
  const velvet = new THREE.MeshPhongMaterial({ map: wrapping(), shininess: 12, specular: 0x481325 })
  const silk = new THREE.MeshMatcapMaterial({
    matcap: gold.matcap,
    side: THREE.DoubleSide,
    vertexColors: true,
  })
  const body = new THREE.Group()
  const top = new THREE.Group()
  const lid = new THREE.Group()
  const bow = new THREE.Group()
  parent.add(body)
  body.add(top)
  top.add(lid, bow)
  top.position.y = 0.93
  lid.position.y = bow.position.y = -0.93
  const walls = [rounded(3.82, 0.18, 3.25, 0.075, 0, -1.78, 0)]
  const trim = [rounded(3.84, 0.093, 3.27, 0.046, 0, -1.62, 0)]
  for (const sign of [-1, 1]) {
    walls.push(
      rounded(3.82, 2.44, 0.17, 0.082, 0, -0.58, sign * 1.55),
      rounded(0.17, 2.44, 3.09, 0.08, sign * 1.82, -0.58, 0),
    )
    trim.push(
      rounded(0.56, 2.5, 0.052, 0.025, 0, -0.6, 1.65 * sign),
      rounded(0.052, 2.5, 0.56, 0.025, sign * 1.92, -0.6, 0),
    )
  }
  batch(body, velvet, walls)
  batch(body, gold, trim)
  mesh(lid, velvet, rounded(4.05, 0.6, 3.52, 0.095, 0, 0.9, 0))
  const cap = rounded(4.09, 0.24, 3.57, 0.12, 0, 1.175, 0)
  const pos = cap.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i) * 4 + pos.getZ(i) * 5
    const h = Math.pow(0.5 + 0.5 * Math.sin(a * 2.44), 3) * 0.13 + 0.045 * Math.sin(a * 1.58)
    pos.setY(i, pos.getY(i) - h * clamp((1.29 - pos.getY(i)) / 0.21))
  }
  cap.computeVertexNormals()
  mesh(lid, snow, cap)
  batch(lid, gold, [
    rounded(4.08, 0.082, 3.55, 0.038, 0, 0.655, 0),
    rounded(4.11, 0.71, 0.59, 0.045, 0, 0.973, 0),
    rounded(0.59, 0.72, 3.61, 0.045, 0, 0.977, 0),
  ])
  const seal = surface(256)
  disc(seal, 128, 128, 127, vertical(seal, 0, 256, goldStops))
  disc(seal, 128, 128, 112, '#8a1021')
  disc(seal, 128, 128, 104, '#f6253e')
  flake(seal, 128, 128, 90, '#fff3ba')
  mesh(
    body,
    new THREE.MeshBasicMaterial({ map: texture(seal) }),
    new THREE.CircleGeometry(0.44, 48),
    0,
    -0.49,
    1.74,
  )
  mesh(
    body,
    gold,
    new THREE.CylinderGeometry(0.445, 0.4, 0.11, 48).rotateX(Math.PI / 2),
    0,
    -0.49,
    1.681,
  )
  const knot = mesh(bow, gold, new THREE.SphereGeometry(0.31, 24, 14), 0, 1.58, 0.08)
  const loops = [
    ribbon(bow, silk, 1, true),
    ribbon(bow, silk, -1, true),
    ribbon(bow, silk, 1, false),
    ribbon(bow, silk, -1, false),
  ]
  return (t, age) => {
    const sink = phase(age, 1.89, 2.92)
    body.visible = sink < 1
    if (!body.visible) return
    const tension = Math.sin(Math.PI * phase(age, 0.78, 1.18))
    const recoil = Math.sin(Math.PI * phase(age, 1.17, 1.56))
    const pop = phase(age, 1.09, 1.84)
    const shrink = phase(age, 1.4, 1.84)
    body.position.y = -0.1 - 1.9 * sink - tension * 0.12 - 0.035 * Math.sin(t * 3)
    body.scale
      .set(1 + 0.042 * tension, 1 - 0.069 * tension + 0.04 * recoil, 1 + 0.042 * tension)
      .multiplyScalar(1 - sink)
    body.rotation.set(
      0.16 + Math.sin(t * 2.1) * 0.014,
      -0.33 + Math.sin(t * 1.38) * 0.099,
      0.035 * Math.sin(t * 18) * tension,
    )
    top.visible = pop < 1
    if (!top.visible) return
    top.position.set(-1.95 * pop * pop, 0.93 + 4.65 * pop - 1.17 * pop * pop, -0.13 * pop)
    top.rotation.set(-pop * 1.36, pop * 1.4, 0.92 * pop)
    top.scale.setScalar(1 - shrink)
    const puff = Math.sin(Math.PI * phase(age, 0, 0.4))
    bow.scale.y = 1 + Math.sin(t * 3) * 0.013 + puff * 0.07
    knot.scale.setScalar(1 - phase(age, 0.12, 0.68))
    loops.forEach((animate, i) => {
      animate(phase(age, 0.08 * i, 0.86 + 0.08 * i))
    })
  }
}

function medallion(parent, gold) {
  const token = new THREE.Group()
  parent.add(token)
  const rim = [
    new THREE.CylinderGeometry(2.07, 2.07, 0.41, 96).rotateX(Math.PI / 2),
    new THREE.TorusGeometry(2.05, 0.105, 12, 96),
    rounded(0.64, 0.29, 0.41, 0.085, 0, 2.17, 0),
    new THREE.TorusGeometry(0.24, 0.064, 12, 40).translate(0, 2.52, 0),
  ]
  for (const s of [-1, 1]) {
    rim.push(new THREE.TorusGeometry(2.005, 0.081, 10, 96).translate(0, 0, 0.196 * s))
    rim.push(new THREE.TorusGeometry(1.852, 0.035, 8, 96).translate(0, 0, 0.231 * s))
    for (let i = 0; i < 80; i++) {
      const a = (i * tau) / 80
      rim.push(
        new THREE.SphereGeometry(0.045, 6, 4).translate(
          1.91 * Math.sin(a),
          1.91 * Math.cos(a),
          0.214 * s,
        ),
      )
    }
  }
  for (let i = -2; i <= 2; i++) {
    rim.push(new THREE.CylinderGeometry(0.034, 0.047, 0.244, 10).translate(i * 0.107, 2.147, 0.211))
  }
  batch(token, gold, rim)
  const front = surface(1024)
  const back = surface(1024)
  const faces = [front, back].map((ctx, i) => {
    const material = new THREE.MeshBasicMaterial({ map: texture(ctx) })
    const shape = mesh(token, material, new THREE.CircleGeometry(1.883, 96), 0, 0, i ? -0.217 : 0.217)
    shape.rotation.y = Math.PI * i
    return material.map
  })
  let previous
  return (t, age, yaw, result) => {
    const rise = phase(age, 1.61, 3.24)
    token.visible = rise > 0
    if (!token.visible) return
    const key = JSON.stringify([
      result.name,
      result.title,
      result.year,
      result.score,
      result.rank,
      result.holiday,
      result.pts,
    ])
    if (key !== previous) {
      face(front, result)
      winter(back, 675, 345, 696)
      label(back, 'Starlight Sleigh', 486, 104, 815, '#fff3b7', 'Berkshire Swash')
      label(back, result.holiday.toUpperCase() + '  ' + result.year, 585, 47, 650, '#ffefc6', 'Cinzel')
      flake(back, 512, 211, 96, '#fff3cf')
      disc(back, 512, 512, 486, '#fff0b0', 5)
      for (const map of faces) map.needsUpdate = true
      previous = key
    }
    const settle = Math.sin(Math.PI * phase(age, 2.56, 3.52))
    token.scale.setScalar(rise + settle * 0.093)
    token.position.y =
      -0.72 + 1.98 * phase(age, 1.6, 2.33) - 1.52 * phase(age, 2.38, 3.34) + Math.sin(t * 2) * 0.072
    token.position.z = 0.27 * (1 - rise)
    token.rotation.set(
      0.07 * Math.cos(t * 1.24) + 0.47 * (1 - rise),
      yaw + Math.sin(t * 0.93) * 0.124 - tau * (1 - rise),
      0.029 * Math.cos(t * 1.37),
    )
  }
}

function radiance(parent) {
  const gleam = surface(128)
  halo(gleam, 64, 64, 64, '#fffeeb', '#ffc96e55', '#ff9d1700')
  star(gleam, 64, 64, 57, '#fffada')
  const ice = surface(128)
  flake(ice, 64, 64, 55, '#f2fcff')
  const flame = surface(256, 512)
  for (let i = 0; i < 256; i++) {
    const power = (0.84 + 0.16 * Math.cos(i * 0.83)) * Math.pow(Math.sin((Math.PI * i) / 256), 2)
    flame.globalAlpha = power
    flame.fillStyle = vertical(flame, 0, 512, [
      '#ffe89300',
      '#f9ba5133',
      '#ffdb69bb',
      '#fff4af',
      '#ffd44a00',
    ])
    flame.fillRect(i, 0, 1, 512)
  }
  const aura = surface(256)
  halo(aura, 128, 128, 128, '#fffbd7f5', '#ffd05797', '#ffe58200')
  const shine = (ctx, additive = true) =>
    new THREE.MeshBasicMaterial({
      map: texture(ctx),
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
  const beam = mesh(parent, shine(flame), new THREE.PlaneGeometry(4.5, 6), 0, 1.98, 0)
  const glow = mesh(parent, shine(aura), new THREE.PlaneGeometry(7.7, 7.7), 0, 0, -2.35)
  const flash = mesh(parent, shine(aura), new THREE.PlaneGeometry(5.2, 5.2), 0, 0.56, 1.98)
  const random = randomSequence(249)
  const obj = new THREE.Object3D()
  const orbit = (count, shape, snow) => {
    const particles = new THREE.InstancedMesh(new THREE.PlaneGeometry(), shine(shape, !snow), count)
    particles.frustumCulled = false
    particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    parent.add(particles)
    const seeds = Array.from({ length: count }, () => [random(), random(), random()])
    return (t, bloom, release) => {
      particles.count = bloom > 0 ? count : snow ? 10 : 41
      for (let i = 0; i < particles.count; i++) {
        const [u, v, w] = seeds[i]
        const p = (t * 0.185 + w + bloom * 0.3) % 1
        const a = u * tau + t * 0.86 + bloom * 2.4 + release * 1.5
        const radius = 2.24 + v * 1.34 - bloom * (2.31 - p * 1.72)
        const y = (p - 0.5) * 5.69 + bloom * 1.3
        const size =
          (0.14 + w * 0.31) * (snow ? 0.62 : 1 + 0.26 * Math.sin(t * 7 + u * 18)) * Math.sin(p * Math.PI)
        obj.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius)
        obj.rotation.z = t * (0.37 + 0.15 * w) + u * tau
        obj.scale.setScalar(size)
        obj.updateMatrix()
        particles.setMatrixAt(i, obj.matrix)
      }
      particles.instanceMatrix.needsUpdate = true
    }
  }
  const dust = orbit(147, gleam, false)
  const flakes = orbit(44, ice, true)
  return (t, age) => {
    const release = phase(age, 1.17, 2.77)
    const bloom = phase(age, 1.14, 1.65) * (1 - phase(age, 2.15, 3.42))
    beam.visible = flash.visible = bloom > 0
    beam.material.opacity = 0.81 * bloom
    beam.scale.set(0.5 + 0.55 * bloom, 0.32 + 0.73 * bloom, 1)
    glow.material.opacity = 0.27 + 0.06 * Math.sin(t * 3.3) + 0.21 * release
    flash.material.opacity = 0.79 * bloom * (1 - release)
    dust(t, bloom, release)
    flakes(t, bloom, release)
  }
}

export function createGift() {
  const group = new THREE.Group()
  const gold = new THREE.MeshMatcapMaterial({ matcap: goldFinish() })
  const snow = new THREE.MeshPhongMaterial({ color: 0xe7f5ff, shininess: 21, specular: 0xb5e7ff })
  const base = [new THREE.SphereGeometry(1, 40, 16).scale(3.13, 0.45, 2.62)]
  const random = randomSequence(945)
  for (let i = 0; i < 24; i++) {
    const angle = (tau * i) / 24
    const size = 0.38 + random() * 0.35
    base.push(
      new THREE.SphereGeometry(size, 14, 9)
        .scale(1, 0.6, 1)
        .translate(Math.sin(angle) * 2.58, -0.05, Math.cos(angle) * 2.12),
    )
  }
  const drift = batch(group, snow, base)
  drift.position.y = -2.24
  const box = present(group, gold, snow)
  const ornament = medallion(group, gold)
  const lights = radiance(group)
  const update = (t, _dt, { age, yaw = 0, result }) => {
    const disappear = phase(age, 2.15, 2.97)
    drift.visible = disappear < 1
    drift.scale.setScalar(1 - disappear)
    box(t, age)
    ornament(t, age, yaw, result)
    lights(t, age)
  }
  return { group, update, card }
}

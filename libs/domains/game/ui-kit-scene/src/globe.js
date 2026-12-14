import { Vector3 } from 'three'
import { route, wrappedX } from './route.js'
import { land } from './land.js'

const { PI, sin, cos, atan2, asin } = Math
const rad = PI / 180
const stops = route.map(
  ({ lat, lon }) =>
    new Vector3(cos(lat * rad) * cos(lon * rad), sin(lat * rad), cos(lat * rad) * sin(lon * rad)),
)
const angles = stops.map((a, i) => a.angleTo(stops[(i + 1) % stops.length]))

export function flightPoint(progress) {
  const step = Math.floor(progress)
  const i = ((step % stops.length) + stops.length) % stops.length
  const p = progress - step
  const angle = angles[i]
  return stops[i]
    .clone()
    .multiplyScalar(sin((1 - p) * angle))
    .addScaledVector(stops[(i + 1) % stops.length], sin(p * angle))
    .normalize()
}

const legs = angles.map((angle, i) => {
  const steps = Math.ceil(angle / (1.4 * rad))
  return Array.from({ length: steps + 1 }, (_, j) => flightPoint(i + j / steps))
})

function geography() {
  const map = document.createElement('canvas')
  map.width = 1440
  map.height = 720
  const ctx = map.getContext('2d', { willReadFrequently: true })
  const sea = ctx.createLinearGradient(0, 0, 0, 720)
  sea.addColorStop(0, '#386197')
  sea.addColorStop(0.51, '#143258')
  sea.addColorStop(1, '#2c507e')
  ctx.fillStyle = sea
  ctx.fillRect(0, 0, 1440, 720)
  const ground = ctx.createLinearGradient(0, 0, 0, 720)
  ground.addColorStop(0, '#fffae4')
  ground.addColorStop(0.11, '#8dc6b7')
  ground.addColorStop(0.31, '#4e9e8e')
  ground.addColorStop(0.5, '#287775')
  ground.addColorStop(0.81, '#78b6a3')
  ground.addColorStop(0.87, '#d7e5d6')
  ground.addColorStop(1, '#c9dded')
  const continents = new Path2D(land)
  ctx.strokeStyle = '#e2f5cd9e'
  ctx.lineWidth = 2
  ctx.stroke(continents)
  ctx.fillStyle = ground
  ctx.fill(continents, 'evenodd')
  ctx.fillStyle = '#badff528'
  for (let i = 0; i < 1440; i += 120) {
    ctx.fillRect(i, 0, 2, 720)
    ctx.fillRect(0, i, 1440, 2)
  }
  return map
}

function sphere(ctx, map, radius) {
  const n = 2 * radius
  const colors = new Uint32Array(map.getContext('2d').getImageData(0, 0, 1440, 720).data.buffer)
  const image = ctx.createImageData(n, n)
  const pixels = new Uint32Array(image.data.buffer)
  const front = new Float32Array(pixels.length)
  for (let i = 0; i < pixels.length; i++) {
    const u = ((i % n) + 0.5 - radius) / radius
    const v = (Math.floor(i / n) + 0.5 - radius) / radius
    front[i] = Math.sqrt(Math.max(0, 1 - u * u - v * v))
  }
  return (lon, lat) => {
    const north = sin(lat),
      forward = cos(lat)
    for (let y = 0; y < n; y++) {
      const v = 1 - (y + 0.5) / radius
      for (let x = 0; x < n; x++) {
        const i = y * n + x
        const z = front[i]
        if (!z) continue
        const lambda = lon + atan2((x + 0.5) / radius - 1, z * forward - v * north)
        const phi = asin(Math.min(1, Math.max(-1, z * north + v * forward)))
        const col = Math.floor((2160 + (lambda * 720) / PI) % 1440)
        const row = Math.min(719, Math.floor(360 - (phi * 720) / PI))
        pixels[i] = colors[row * 1440 + col]
      }
    }
    ctx.putImageData(image, ctx.canvas.width / 2 - radius, ctx.canvas.height / 2 - radius)
  }
}

function circle(ctx, x, y, r, color) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * PI)
  ctx.fillStyle = color
  ctx.fill()
}

function ring(ctx, x, y, r, color, width) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * PI)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}

function course(ctx, progress, project, flat) {
  const leg = Math.floor(progress)
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const [i, points] of legs.entries()) {
    const current = i === leg
    ctx.beginPath()
    let last = null
    for (const point of points) {
      const xy = project(point)
      if (xy) {
        const [x, y] = xy
        if (!last) ctx.moveTo(x, y)
        else {
          if (flat && Math.abs(last[0] - x) > 720) {
            const shift = last[0] > x ? 1440 : -1440
            ctx.lineTo(x + shift, y)
            ctx.moveTo(last[0] - shift, last[1])
          }
          ctx.lineTo(x, y)
        }
      }
      last = xy
    }
    if (i > leg) ctx.setLineDash(flat ? [6, 10] : [3, 5])
    ctx.strokeStyle = '#09193f91'
    ctx.lineWidth = flat ? (current ? 13 : 7) : current ? 7 : 4
    ctx.stroke()
    ctx.strokeStyle = current ? '#fff1aa' : i < leg ? '#ffbe50' : '#ffebc9e8'
    ctx.lineWidth = flat ? (current ? 8 : 4.5) : current ? 4 : 2.7
    ctx.stroke()
  }
  ctx.setLineDash([])
  for (const [i, point] of stops.entries()) {
    const at = project(point)
    if (!at) continue
    const [x, y] = at
    const next = i === (leg + 1) % stops.length
    const r = flat ? (next ? 10 : 7) : next ? 5 : 3.1
    circle(ctx, x, y, r + 1.6, '#162240')
    circle(ctx, x, y, r, i <= leg || next ? '#ffcd70' : '#f3f5e1')
  }
  const [x, y] = project(flightPoint(progress))
  const r = flat ? 19 : 10.5
  ctx.save()
  ctx.shadowBlur = r * 1.6
  ctx.shadowColor = '#ef411b'
  ring(ctx, x, y, r * 1.6, '#ffe598a8', flat ? 3 : 2)
  circle(ctx, x, y, r + 2, '#fff4c0')
  ctx.shadowBlur = 0
  circle(ctx, x, y, r, '#df2434')
  ctx.fillStyle = '#fffade'
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const length = r * (i % 2 ? 0.24 : 0.88)
    ctx.lineTo(x + length * cos((i * PI) / 4), y + length * sin((i * PI) / 4))
  }
  ctx.fill()
  ctx.restore()
}

function bezel(ctx, c, r) {
  const brass = ctx.createLinearGradient(0, 0, c * 1.5, c * 2)
  for (const [t, color] of [
    [0, '#fffbd9'],
    [0.3, '#ecad4e'],
    [0.49, '#fff3b1'],
    [0.72, '#b87130'],
    [1, '#ffedac'],
  ])
    brass.addColorStop(t, color)
  const glass = ctx.createRadialGradient(c * 0.66, c * 0.51, 0, c, c, r)
  glass.addColorStop(0, '#ccffff34')
  glass.addColorStop(0.6, '#040f3400')
  glass.addColorStop(0.92, '#04123870')
  glass.addColorStop(1, '#0ebae688')
  circle(ctx, c, c, r, glass)
  ring(ctx, c, c, r + 5, '#09162d', 13)
  ring(ctx, c, c, r + 10, brass, 4.5)
  ring(ctx, c, c, r, brass, 2)
  ctx.save()
  ctx.translate(c, c)
  ctx.fillStyle = brass
  for (let i = 0; i < 48; i++) {
    ctx.rotate(PI / 24)
    ctx.fillRect(-1, -r - 8, 2, i % 3 === 2 ? 6 : 3)
  }
  ctx.restore()
}

export function createFlightMap(globe, atlas) {
  const map = geography()
  const ctx = globe.getContext('2d')
  const radius = 108,
    c = 122
  globe.width = globe.height = c * 2
  const paint = sphere(ctx, map, radius)
  let previous = -1

  function update(progress) {
    if (progress >= previous && progress - previous < 0.0026) return
    previous = progress
    const focus = flightPoint(progress - 0.68)
      .add(flightPoint(progress + 0.68))
      .add(flightPoint(progress))
      .normalize()
    const lon = atan2(focus.z, focus.x),
      lat = asin(focus.y) * 0.86
    const east = sin(lon),
      west = cos(lon),
      north = sin(lat),
      forward = cos(lat)
    ctx.clearRect(0, 0, c * 2, c * 2)
    paint(lon, lat)
    bezel(ctx, c, radius)
    const project = ({ x, y, z }) => {
      const along = x * west + z * east
      if (along * forward + y * north <= 0) return null
      return [c + radius * (z * west - x * east), c - radius * (y * forward - along * north)]
    }
    ctx.save()
    ctx.beginPath()
    ctx.arc(c, c, radius - 1, 0, 2 * PI)
    ctx.clip()
    course(ctx, progress, project, false)
    ctx.restore()
  }

  function overview(progress) {
    const g = atlas.getContext('2d')
    const margin = 60
    atlas.width = map.width + 2 * margin
    atlas.height = map.height
    g.translate(margin, 0)
    g.drawImage(map, 0, 0)
    g.drawImage(map, -map.width, 0)
    g.drawImage(map, map.width, 0)
    g.fillStyle = '#09193f55'
    g.fillRect(-margin, 0, margin, map.height)
    g.fillRect(map.width, 0, margin, map.height)
    course(
      g,
      progress,
      ({ x, y, z }) => [720 + (wrappedX(atan2(z, x), 2 * PI) * 720) / PI, 360 - (asin(y) * 720) / PI],
      true,
    )
  }
  return { update, overview }
}

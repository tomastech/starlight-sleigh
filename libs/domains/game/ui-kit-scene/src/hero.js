import * as T from 'three'
import { createFinish } from './finish.js'
import { sleigh } from './sleigh.js'
import { santa } from './santa.js'
import { reindeer } from './reindeer.js'
import { kittens } from './cats.js'

const glint = 0xffdf74
const pi = Math.PI
const { sin, cos, exp } = Math
const v = (x, y, z) => new T.Vector3(x, y, z)

function joint(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

function sculptor(finish) {
  const sphere = new T.SphereGeometry(1, 28, 19)
  const bead = new T.SphereGeometry(1, 18, 12)
  const vertex = v(),
    normal = v(),
    tint = new T.Color()
  const matrix = new T.Matrix4(),
    normalMatrix = new T.Matrix3()
  const rot = new T.Quaternion(),
    euler = new T.Euler()
  const batches = new Map()

  function add(parent, shape, color, pos, size, angle) {
    if (!batches.has(parent))
      batches.set(parent, { positions: [], normals: [], colors: [], indices: [] })
    const { positions, normals, colors, indices } = batches.get(parent)
    const offset = positions.length / 3
    rot.setFromEuler(euler.set(...(angle || [0, 0, 0])))
    matrix.compose(v(...pos), rot, v(...size))
    normalMatrix.getNormalMatrix(matrix)
    tint.setHex(color)
    const { position: p, normal: n, color: pigment } = shape.attributes
    for (let i = 0; i < p.count; i++) {
      vertex.fromBufferAttribute(p, i).applyMatrix4(matrix)
      normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix)
      const shade = 0.92 + 0.08 * normal.y
      positions.push(vertex.x, vertex.y, vertex.z)
      normals.push(normal.x, normal.y, normal.z)
      if (pigment)
        colors.push(
          tint.r * shade * pigment.getX(i),
          tint.g * shade * pigment.getY(i),
          tint.b * shade * pigment.getZ(i),
        )
      else colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
    }
    if (shape.index) {
      for (const i of shape.index.array) indices.push(offset + i)
    } else {
      for (let i = 0; i < p.count; i++) indices.push(offset + i)
    }
  }

  function bake(clay = finish.material) {
    for (const [g, batch] of batches) {
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(batch.positions, 3))
      geometry.setAttribute('normal', new T.Float32BufferAttribute(batch.normals, 3))
      geometry.setAttribute('color', new T.Float32BufferAttribute(batch.colors, 3))
      geometry.setIndex(batch.indices)
      g.add(new T.Mesh(geometry, clay))
    }
    batches.clear()
  }

  function oval(g, color, pos, size, rot) {
    add(g, Math.max(...size) < 0.15 ? bead : sphere, color, pos, size, rot)
  }

  function cord(g, color, points, radius, sides = 6, flatten = 1) {
    const path = new T.CatmullRomCurve3(points.map((p) => v(...p)))
    const steps = points.length * 4
    const positions = [],
      indices = []
    const normal = v(),
      binormal = v(),
      axis = v(0, 0, 1)
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const at = path.getPoint(f),
        tangent = path.getTangent(f)
      normal.crossVectors(axis, tangent).normalize()
      binormal.crossVectors(tangent, normal)
      let r = radius
      if (Array.isArray(radius)) {
        const k = f * (radius.length - 1),
          a = Math.floor(k)
        r = T.MathUtils.lerp(radius[a], radius[Math.ceil(k)], k - a)
      }
      for (let j = 0; j < sides; j++) {
        const angle = (j * pi * 2) / sides
        const pt = at
          .clone()
          .addScaledVector(normal, cos(angle) * r)
          .addScaledVector(binormal, sin(angle) * r * flatten)
        positions.push(pt.x, pt.y, pt.z)
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides)
        if (i < steps) indices.push(a, b, a + sides, b, b + sides, a + sides)
      }
    }
    const tube = new T.BufferGeometry()
    tube.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    tube.setIndex(indices)
    tube.computeVertexNormals()
    add(g, tube, color, [0, 0, 0], [1, 1, 1])
  }

  function panel(g, color, shape, depth, bevel, z = 0) {
    const extrude = new T.ExtrudeGeometry(shape, {
      steps: 1,
      depth,
      bevelSegments: 3,
      bevelSize: bevel,
      bevelThickness: bevel,
      curveSegments: 10,
    })
    add(g, extrude, color, [0, 0, z - depth * 0.5], [1, 1, 1])
  }

  function star(g, x, y, z, r) {
    const shape = new T.Shape()
    for (let i = 0; i < 16; i++) {
      const size = r * (i % 2 ? 0.29 : i % 4 ? 0.58 : 1)
      shape[i ? 'lineTo' : 'moveTo'](cos((i * pi) / 8) * size + x, sin((i * pi) / 8) * size + y)
    }
    shape.closePath()
    panel(g, glint, shape, 0.014, 0.009, z)
  }

  return { oval, cord, panel, star, add, bake, ...finish }
}

function muzzle(head, offset = v(0.788, -0.087, 0)) {
  const snout = joint(head, offset.x, offset.y, offset.z)
  const nose = new T.Mesh(
    new T.SphereGeometry(0.143, 32, 24).scale(0.93, 0.897, 1.14),
    new T.MeshPhongMaterial({
      color: 0xb90420,
      specular: 0xffd5c1,
      shininess: 39,
      emissive: 0xf50015,
    }),
  )
  snout.add(nose)
  const reflection = new T.Mesh(
    new T.SphereGeometry(0.021, 14, 9),
    new T.MeshBasicMaterial({ color: 0xfff5e1 }),
  )
  reflection.position.set(0.033, 0.077, 0.124)
  reflection.scale.set(1.36, 0.74, 1)
  reflection.rotation.z = -0.29
  nose.add(reflection)
  const data = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32
    data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r) ** 2)], i * 4)
  }
  const map = new T.DataTexture(data, 64, 64)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color: 0xff2912,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  glow.position.z = 0.27
  snout.add(glow)
  const puffs = Array.from({ length: 5 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, color: 0xf2f9ff, depthWrite: false }))
    head.add(sprite)
    return sprite
  })
  let beat = 0
  return (time, dt, danger, surge) => {
    beat += dt * (4 + 16 * danger)
    const pulse = 0.5 + 0.5 * sin(beat)
    const size = 1 + 0.14 * pulse + 0.27 * danger + (surge ? 0.28 : 0)
    glow.scale.setScalar(size * 1.03)
    glow.material.opacity = 0.38 + 0.16 * pulse
    nose.scale.setScalar(0.955 + pulse * 0.058)
    nose.material.emissiveIntensity = 0.086 + 0.231 * pulse
    for (let i = 0; i < puffs.length; i++) {
      const puff = puffs[i],
        age = (time + i * 0.058) % 2.44
      puff.visible = age < 0.917
      if (!puff.visible) continue
      puff.material.opacity = 0.46 * sin((age * pi) / 0.917)
      puff.scale.setScalar(0.17 + 0.53 * age)
      puff.position.set(
        offset.x - 0.04 + 0.43 * sin(age * pi * 1.1) - age * age,
        offset.y - 0.198 - age * 0.365 + 0.044 * sin(i * 5 + age * 10),
        0.223 + age * 0.353,
      )
    }
  }
}

function reins(group, start, end) {
  const count = 36
  const a = v(),
    b = v()
  function local(target, object) {
    target.set(0, 0, 0)
    for (let j = object; j !== group; j = j.parent) {
      target.multiply(j.scale).applyQuaternion(j.quaternion).add(j.position)
    }
  }
  const ribbons = [1, -1].map((sign) => {
    const geometry = new T.PlaneGeometry(1, 1, count, 3)
    const colors = []
    for (const c of [0xe8a84e, 0x743121, 0x47202a, 0xd78a3f]) {
      const color = new T.Color(c).multiplyScalar(sign > 0 ? 1 : 0.66)
      for (let i = 0; i <= count; i++) colors.push(...color.toArray())
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const mesh = new T.Mesh(
      geometry,
      new T.MeshPhongMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        emissive: 0x220b09,
      }),
    )
    mesh.frustumCulled = false
    group.add(mesh)
    return geometry.attributes.position
  })
  return (time, effort) => {
    local(a, start)
    local(b, end)
    for (let k = 0; k < ribbons.length; k++) {
      const pos = ribbons[k]
      for (let i = 0; i <= count; i++) {
        const u = i / count
        const x = a.x + (b.x - a.x) * u
        const y =
          a.y +
          (b.y - a.y) * u +
          0.32 * sin(pi * u) * exp(-((u - 0.198) ** 2) / 0.052) -
          sin(u * pi) * (0.182 - 0.093 * effort + 0.13 * k + 0.035 * sin(6 * u + time * 5))
        const z = a.z + (b.z * (1 - 2 * k) - a.z) * u + sin(pi * u) * (k ? -0.6 : 0.527)
        const half = 0.029 + 0.004 * cos(8 * u + time)
        pos.setXYZ(i, x, y + half, z)
        pos.setXYZ(i + count + 1, x, y + half * 0.45, z + 0.007)
        pos.setXYZ(i + 2 * (count + 1), x, y - half * 0.56, z + 0.007)
        pos.setXYZ(i + 3 * (count + 1), x, y - half, z)
      }
      pos.needsUpdate = true
    }
  }
}

function spring(damping) {
  let x = 0,
    velocity = 0
  return (target, dt) => {
    const decay = exp(-damping * dt)
    const delta = x - target
    const step = (velocity + delta * damping) * dt
    x = target + (delta + step) * decay
    velocity = (velocity - damping * step) * decay
    return x
  }
}

function blink(t) {
  const phase = t % 4.65
  return 1 - 0.952 * Math.max(0, 1 - Math.abs(phase - 2.16) * 11.6, 1 - Math.abs(phase - 2.53) * 15)
}

export function createHero() {
  const group = new T.Group()
  const body = joint(group)
  const finish = createFinish()
  const s = sculptor(finish)
  const runners = sleigh(s, body)
  s.bake(s.paint)
  const rider = santa(s, body, joint)
  s.bake(s.fabric)
  const romp = kittens(s, body)
  const deer = reindeer(s, group)
  s.bake()
  const exhale = muzzle(deer.head, deer.noseOffset)
  const tighten = reins(group, rider.glove, deer.buckle)
  const bob = spring(10),
    lean = spring(12),
    bounce = spring(16)
  const flutter = [spring(9), spring(12)]
  let stride = 0

  function update(t, dt, { boost = 99, vy = 0, danger = 0, idle = true, surge = false } = {}) {
    const anticipation = boost < 0.06 ? sin((pi * boost) / 0.06) : 0
    const impulse = boost > 0.06 ? exp(-5 * (boost - 0.06)) : 0
    const effort = impulse * 1.25 - anticipation * 0.54
    const speed = T.MathUtils.clamp(vy / 8, -1, 1)
    const sway = sin(t * 3.65)
    const pull = bounce(effort + speed * 0.42, dt)
    const stretch = 0.084 * sin((boost - 0.06) * 23) * exp(-boost * 5)
    body.scale.set(1 - stretch * 0.34, 1 + stretch, 1 + stretch * 0.3)
    body.rotation.z = 0.011 * sway - pull * 0.021
    rider.rider.rotation.z = lean(0.13 * speed + 0.125 * effort + 0.021 * sway, dt)
    rider.head.rotation.set(
      -0.084 + 0.058 * cos(t * 2.3),
      0.773 + (idle ? 0.184 : 0.064) * sin(t * 1.91),
      -0.064 + 0.041 * sin(t * 2.3),
    )
    rider.eyes.scale.y = blink(t + 1.61)
    romp(t, pull)
    rider.tassel.rotation.z = bob(-0.204 * sin(t * 4.84) + effort * 0.48 + 0.18 * speed, dt)
    rider.tails.forEach(({ a, b }, i) => {
      a.rotation.z = -0.087 + 0.072 * sin(t * 5.94 + i) + 0.086 * pull
      b.rotation.z = flutter[i](0.172 * sin(t * 6.01 + i + 1.7) + 0.38 * effort + 0.11 * speed, dt)
    })

    stride += dt * ((idle ? 4.26 : 7.82) + 10 * impulse + (surge ? 2 : 0))
    deer.chest.position.y = -0.061 + 0.08 * sin(stride + 0.6) + 0.07 * pull
    deer.chest.rotation.z = 0.049 + 0.064 * cos(stride) + pull * 0.107
    deer.head.rotation.set(
      -0.05,
      -0.418 + 0.142 * sin(t * 1.64),
      -0.047 + 0.074 * sin(stride + 0.43) - 0.104 * pull,
    )
    deer.eyes.scale.y = blink(t)
    deer.lids.visible = deer.eyes.scale.y < 0.28
    deer.eyes.visible = !deer.lids.visible
    deer.tail.rotation.z = 0.106 + 0.254 * sin(stride + 0.75) - 0.152 * pull
    deer.ears.forEach((ear, i) => {
      const phase = (t + 0.14 * i) % 2.72
      ear.rotation.z =
        -0.145 + 0.06 * cos(stride * 0.5) - 0.8 * danger + 0.514 * sin(phase * 31) * exp(-phase * 6)
    })
    for (const { thigh, knee, front, sign } of deer.legs) {
      const gait = stride + sign * 0.951 + (front ? 0 : pi * 1.27)
      const swing = sin(gait)
      thigh.rotation.z = (front ? 0.984 : -0.672) + 0.482 * swing + (front ? 0.184 : -0.287) * pull
      knee.rotation.z = front ? -0.665 + 0.598 * sin(gait - 0.77) : -0.203 + 0.48 * sin(gait + 0.824)
    }
    exhale(t, dt, danger, surge)
    tighten(t, pull)
  }
  update(0, 0)
  return { group, update, runners, detail: s.detail, hooves: deer.legs.map((leg) => leg.hoof) }
}

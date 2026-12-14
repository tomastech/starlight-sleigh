import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { joint, sculptor } from './hero.js'
import { clamp, fade, mix } from './sculpt.js'

const { cos, sin, PI } = Math
const gold = 0xffc539
const paper = [0xce0d31, 0x00826b, 0x7940cc]
const lid = [0xff2542, 0x10c798, 0xb36aff]

function presents(group) {
  const s = sculptor(
    {
      material: new T.MeshPhongMaterial({
        vertexColors: true,
        specular: 0x4e372b,
        shininess: 28,
      }),
    },
    true,
  )
  const block = new RoundedBoxGeometry(1, 1, 1, 1, 0.079)
  const boxes = paper.map((color, i) => {
    const box = joint(group)
    const band = (c, y, w, h, d) => s.add(box, block, c, [0, y, 0], [w, h, d])
    band(color, -0.084, 0.98, 0.72, 0.88)
    band(gold, -0.087, 0.204, 0.724, 0.91)
    band(gold, -0.087, 0.999, 0.724, 0.188)
    band(0x612238, 0.212, 1, 0.074, 0.9)
    band(lid[i], 0.336, 1.055, 0.226, 0.959)
    band(gold, 0.246, 1.066, 0.046, 0.97)
    band(gold, 0.336, 0.219, 0.236, 0.982)
    band(gold, 0.336, 1.069, 0.234, 0.205)
    for (const sign of [-1, 1]) {
      s.cord(
        box,
        gold,
        [
          [0, 0.49, 0],
          [sign * 0.254, 0.697, -0.036],
          [sign * 0.392, 0.601, 0.017],
          [sign * 0.284, 0.49, 0.088],
          [0, 0.496, 0.066],
        ],
        0.058,
        8,
        1.96,
      )
      s.star(box, 0.293 * sign, -0.106, 0.449, 0.11)
    }
    s.oval(box, 0xffed81, [0, 0.541, 0.094], [0.128, 0.107, 0.136])
    return box
  })
  s.bake()
  return boxes
}

function sparkles(group) {
  const glint = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 tint;
      varying vec2 offset;
      void main(){
        tint=instanceColor;
        offset=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 offset;
      void main(){
        vec2 p=abs(offset);
        float streak=(1.-max(p.x,p.y))*exp(-min(p.x,p.y)*19.);
        float halo=pow(max(0.,1.-length(p)),2.);
        gl_FragColor=vec4(tint,streak+.68*halo);
        #include <colorspace_fragment>
      }`,
  })
  const flecks = new T.InstancedMesh(new T.PlaneGeometry(), glint, 40)
  const color = new T.Color()
  const dot = new T.Object3D()
  flecks.frustumCulled = false
  flecks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < 40; i++)
    flecks.setColorAt(i, color.setHex([0xfffaf0, 0xffc334, 0xb8ffff, 0xffe6a1][i % 4]))
  group.add(flecks)
  function speck(x, y, z, size, angle) {
    dot.position.set(x, y, z)
    dot.scale.set(size * 4.2, size * 5.6, 1)
    dot.rotation.z = angle
    dot.updateMatrix()
    flecks.setMatrixAt(flecks.count++, dot.matrix)
  }
  return (at, age, progress, x, y, scale) => {
    flecks.count = 0
    const size = Math.sqrt(scale)
    for (let i = 0; i < 16; i++) {
      const delay = (i + 1) * 0.025
      const u = progress - delay
      if (u < 0 || u > 1) continue
      const p = at(u)
      const a = i * 2.4 + progress * 9
      const r = (0.18 + delay * 0.32) * size
      const sparkle = fade(0, 0.23, u) * fade(1, 0.82, u) * (1 - 2 * delay)
      speck(p.x + r * cos(a), p.y + r * sin(a), p.z + 0.125, sparkle * 0.089 * size, a)
    }
    if (age > 0) {
      for (let i = 0; i < 24; i++) {
        const u = (age - 0.006 * (i % 9)) / (0.29 + 0.022 * (i % 7))
        if (u <= 0 || u >= 1) continue
        const r = (0.29 + 0.55 * (1 - (1 - u) ** 3)) * scale
        const a = i * 2.4 + u * 3.9
        const h = (0.54 + 0.13 * (i % 5)) * (4 * u * (1 - u)) + 0.25 * u
        speck(x + r * cos(a), y + h * size, r * sin(a), 0.085 * size * sin(PI * u), a)
      }
    }
    flecks.visible = flecks.count > 0
    if (flecks.visible) flecks.instanceMatrix.needsUpdate = true
  }
}

export function createDelivery(scene) {
  const group = joint(scene)
  group.name = 'Chimney delivery'
  const boxes = presents(group)
  const dust = sparkles(group)
  const origin = new T.Vector3(),
    point = new T.Vector3()
  let gate, release, launchX, travel, launched, center, scale
  let cue
  function reset() {
    gate = cue = null
    group.visible = false
  }
  reset()

  function pass(flight, target, aspect) {
    gate = target
    release = flight.time
    launched = false
    launchX = target.x
    travel = launchX + mix(3.72, 4.85, fade(1, 1.65, aspect))
  }

  function prepare(flight, reduce) {
    if (!gate) {
      if (reduce) return null
      const target = flight.gates.find((g) => !g.passed && g.x < -0.14)
      if (!target) return null
      return {
        sender: target.index % boxes.length,
        aim: fade(-0.15, -1.21, target.x),
        toss: fade(-1.23, -1.83, target.x),
      }
    }
    const age = flight.time - release
    const meanSpeed = age > 0 ? (launchX - gate.x) / age : flight.speed
    const span = reduce ? 0.21 : Math.min(0.52, travel / meanSpeed)
    const arrival = age - span
    if (arrival > 0.48) {
      reset()
      return null
    }
    cue = {
      gate,
      sender: gate.index % boxes.length,
      aim: reduce ? 0 : fade(0.46, 0.12, age),
      toss: reduce ? 0 : fade(0.27, 0.052, age),
      progress: age / span,
      distance: meanSpeed * span,
      arrival,
      reduce,
    }
    return cue
  }

  function at(u) {
    const x = launchX - u * cue.distance
    const bottom = gate.y - gate.half
    const arc = 4 * u * (1 - u)
    return point.set(
      center + mix(origin.x, x, u * (2 - u)) * scale,
      mix(origin.y, bottom - 0.155, fade(0.15, 1, u)) + 0.72 * arc * Math.sqrt(scale),
      (origin.z * (1 - u) * scale + 0.64 * arc) * fade(1, 0.8, u),
    )
  }

  function update(mittens, heroX, flightScale) {
    if (!gate) return
    const { sender, progress, arrival, reduce } = cue
    center = heroX
    scale = flightScale
    const box = boxes[sender]
    group.visible = true
    for (const b of boxes) b.visible = b === box && progress < 1
    if (!launched) {
      origin.setFromMatrixPosition(mittens[sender].matrixWorld)
      origin.x = (origin.x - center) / scale
      origin.z /= scale
      launched = true
    }
    const x = center + gate.x * scale
    const y = gate.y - gate.half
    const u = clamp(progress)
    if (reduce) {
      box.position.set(x, y + 0.34 * (1 - u * u), 0)
      box.rotation.set(0.12, -0.24, 0)
      box.scale.setScalar(0.48 * Math.sqrt(scale) * fade(1, 0.58, u))
    } else if (u < 1) {
      box.position.copy(at(u))
      const grow = fade(0, 0.345, u)
      const width = mix(0.135 * scale, 0.54 * Math.sqrt(scale), grow)
      const sink = fade(0.87, 1, u)
      box.scale.set(width * (1 - sink), width * (1 - sink * sink), width * (1 - sink))
      box.rotation.set(0.15 + 0.24 * sin(PI * u), 0.54 - 0.96 * u, 0.68 * sin(1.63 * PI * u) * (1 - u))
    }
    dust(at, reduce ? -1 : arrival, reduce ? 0 : progress, x, y, scale)
  }
  return { pass, prepare, update, reset }
}

import { Matrix4, Vector3 } from 'three'
import { clamp, smooth } from '@sleigh/util-math'

const { sin, cos, PI } = Math
const steps = 38

function frost(p, x, y, radius, alpha) {
  p.globalAlpha = alpha
  p.fillStyle = '#faffff'
  p.beginPath()
  p.moveTo(x, y - radius)
  p.lineTo(x + radius * 0.63, y)
  p.lineTo(x, y + radius)
  p.lineTo(x - radius * 0.63, y)
  p.fill()
}

function ribbon(p, curve, width, opacity) {
  function stroke(scale, color, alpha) {
    p.globalAlpha = alpha
    p.fillStyle = color
    p.beginPath()
    for (let i = 0; i <= steps; i++) {
      const { x, y, nx, ny } = curve[i]
      p.lineTo(x + scale * nx, y + scale * ny)
    }
    for (let i = steps; i >= 0; i--) {
      const { x, y, nx, ny } = curve[i]
      p.lineTo(x - scale * nx, y - scale * ny)
    }
    p.fill()
  }
  stroke(width * 3.1, '#82dcff', opacity * 0.21)
  stroke(width, '#ddfaff', opacity)
}

function eddy(p, curve, age, seed, power, thickness) {
  const spread = 1 - (1 - age) ** 3
  const strength = (1 - age * age) * power
  const scale = 0.38 + 0.81 * spread
  p.translate(-0.88 * age, 0.124 + 0.29 * age)
  p.scale(scale, scale)
  p.rotate(0.13 * cos(seed) - age * 0.23)
  const turn = 0.51 + 6.87 * smooth(age * 1.65) + 0.45 * sin(seed)
  let x = 0.48,
    y = -0.07
  for (let i = 0; i <= steps; i++) {
    const point = curve[i]
    const a = point.angle + turn * point.twist
    const dx = cos(a),
      dy = sin(a)
    point.x = x
    point.y = y
    point.nx = dy * point.taper
    point.ny = dx * point.taper
    x -= (1.78 * dx) / steps
    y += (1.78 * dy) / steps
  }
  ribbon(p, curve, 0.021 * thickness, 0.8 * strength)
  if (age < 0.44) {
    p.beginPath()
    p.ellipse(0, -0.027, 0.54, 0.141, -0.06, -0.6, 3.27)
    p.strokeStyle = '#fff3ce'
    p.globalAlpha = strength * (1 - age / 0.44)
    p.lineWidth = 0.033 * thickness
    p.stroke()
  }
  for (let i = 0; i < 6; i++) {
    const phase = i * 2.4 + seed
    const x = (0.32 + spread * 0.35) * cos(phase) - 0.27 * age
    const y = sin(phase) * (0.05 + spread * 0.21)
    frost(p, x, y, (i % 3 ? 0.018 : 0.037) * thickness, strength * (0.7 + 0.26 * cos(phase + age * 7)))
  }
}

function slipstream(p, curve, phase, side, power, thickness) {
  const progress = (phase + (side > 0 ? 0 : 0.51)) % 1
  const center = 5.37 - progress * 6.13
  const intensity = power * sin(PI * progress) ** 0.6
  const length = 1.64 + 1.21 * sin(progress * PI)
  for (let i = 0; i <= steps; i++) {
    const point = curve[i]
    const x = center + length * (0.5 - i / steps)
    const rise = 0.9 * smooth((x - 4.19) / 1.58)
    point.x = x
    point.y = (side > 0 ? 0.385 : 0.55) + 0.046 * sin(2.8 * x + progress * 8 + side) - rise
    point.nx = 0
    point.ny = point.taper
  }
  ribbon(p, curve, 0.024 * thickness, intensity)
  if (side > 0) {
    for (let i = 0; i <= steps; i++) {
      curve[i].y += 0.14 + 0.12 * sin(phase * 7 + i * 0.14)
    }
    ribbon(p, curve, 0.012 * thickness, intensity * 0.53)
  }
  for (let i = 0; i < 4; i++) {
    const point = curve[Math.round(steps * (0.55 + 0.13 * i))]
    const y = point.y + 0.114 * sin(i * 2.38 + side + 5.1 * progress)
    frost(p, point.x, y, (i ? 0.017 : 0.039) * thickness, intensity)
  }
}

export function createAirflow(p) {
  const curve = Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps
    return {
      x: 0,
      y: 0,
      nx: 0,
      ny: 0,
      taper: sin(PI * u),
      angle: 0.51 * cos(u * 7.3),
      twist: Math.max(0, 2 * u - 1) ** 1.5,
    }
  })
  const rest = { ready: false, age: 1, descent: 0, seed: 0, power: 0 }
  const feet = Array.from({ length: 4 }, () => ({
    ...rest,
    origin: new Vector3(),
    previous: new Vector3(),
  }))
  const local = new Matrix4(),
    clip = new Matrix4(),
    projection = new Matrix4()
  const point = new Vector3(),
    anchor = new Vector3(),
    axis = new Vector3()
  let phase = 0

  function reset() {
    phase = 0
    for (const foot of feet) Object.assign(foot, rest)
  }

  function place(origin, parent, w, h, span = 1) {
    projection.multiplyMatrices(clip, parent.matrixWorld)
    anchor.copy(origin).applyMatrix4(projection)
    axis.copy(origin)
    axis.x += span
    axis.applyMatrix4(projection).sub(anchor).divideScalar(span)
    const dx = (axis.x * w) / 2,
      dy = (-axis.y * h) / 2
    p.save()
    p.transform(dx, dy, -dy, dx, ((1 + anchor.x) * w) / 2, ((1 - anchor.y) * h) / 2)
    p.globalCompositeOperation = 'lighter'
    p.lineCap = 'round'
  }

  function draw(t, dt, { hero, camera, w, h, unit, idle, reduce, boost = 99, vy = 0, surge = 0 }) {
    if (reduce || !unit || dt > 0.15) {
      reset()
      return
    }
    const pressure = idle ? 0 : Math.exp(-4.2 * boost)
    const thickness = clamp(39 / unit, 1, 2.8)
    const speed = idle ? 0.97 : 1.55 + pressure * 0.54 + Math.abs(vy) * 0.05
    phase = (phase + dt * speed) % 1
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    local.copy(hero.group.matrixWorld).invert()
    for (const runner of hero.runners) {
      place(runner.position, runner.parent, w, h, 4.6)
      const side = Math.sign(runner.position.z)
      const power = (side > 0 ? 0.83 : 0.54) * (surge ? 0.78 : 1 + 0.19 * pressure)
      slipstream(p, curve, phase, side, power, thickness)
      p.restore()
    }
    for (let i = 0; i < feet.length; i++) {
      const foot = feet[i]
      point.setFromMatrixPosition(hero.hooves[i].matrixWorld).applyMatrix4(local)
      foot.age += dt * (idle ? 2.25 : 3.94)
      if (dt > 0 && foot.ready) {
        const drop = foot.previous.y - point.y
        if (drop > 0) foot.descent += drop
        else if (drop < -0.00001) {
          if (foot.descent > 0.15 && foot.age > 0.62) {
            foot.origin.copy(foot.previous)
            foot.age = 0
            foot.seed = t * 1.57 + i * 1.73
            foot.power = clamp(0.39 + 0.44 * foot.descent + 0.28 * pressure, 0.42, 1)
          }
          foot.descent = 0
        }
      }
      foot.ready = true
      foot.previous.copy(point)
      if (foot.age >= 1) continue
      place(foot.origin, hero.group, w, h)
      eddy(p, curve, foot.age, foot.seed, foot.power, thickness)
      p.restore()
    }
  }
  return { draw, reset }
}

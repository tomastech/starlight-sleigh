import { CONFIG, passDistance } from './config.js'
import { advanceModifier, approachVisitor, moveThrow, scheduleThrow } from './encounters.js'
import { drawPickup, points } from './treasures.js'

import { approach, clamp, smooth } from '@sleigh/util-math'

export const flightScale = (aspect) => Math.min(1, aspect / 0.99)
export const snowLine = -5.74
const ceiling = 6.36
const hitAreas = [
  [-0.73, 0.41, 0.01],
  [0.05, 0.34, 0],
  [0.85, 0.29, 0.12],
]

export class Flight {
  constructor(emit = (..._args) => {}, random = Math.random, config = CONFIG) {
    this.emit = emit
    this.random = random
    this.config = config
    this.reset()
  }

  reset() {
    this.y = 0
    this.vy = 0
    this.angle = 0
    this.time = 0
    this.boost = 99
    this.surge = 0
    this.toss = null
    this.nextThrow = scheduleThrow(this.random)
    this.bag = []
    this.nextThrowDistance = Infinity
    this.modifier = null
    this.score = 0
    this.streak = 0
    this.collects = 0
    this.passed = 0
    this.crashed = false
    this.impact = null
    this.danger = 0
    this.speed = this.config.initialSpeed
    this.lastY = 0
    const initial = (i) => this.gate(i, 9.3 + i * this.config.gateSpacing)
    if (this.gates) this.gates.forEach((g, i) => Object.assign(g, initial(i)))
    else this.gates = Array.from({ length: 7 }, (_, i) => initial(i))
  }

  gate(index, x) {
    const challenge = Math.min(1, index / 90)
    const rise = 3.1 + 1.6 * challenge
    const y = index ? clamp(this.lastY + (this.random() - 0.5) * rise, -2.62, 2.62) : 0
    const half = Math.max(1.95, this.config.gapWidth / 2 - 0.49 * challenge)
    const pickup = drawPickup(index, this.bag, this.random)
    const inset = pickup === 'ornament' ? 0.95 : pickup === 'star' ? 1.08 : 1.26
    const offset = index === 0 ? 0 : (this.random() > 0.5 ? 1 : -1) * (half - inset)
    this.lastY = y
    return {
      index,
      x,
      y,
      half,
      pickup,
      itemY: y + offset,
      taken: false,
      passed: false,
      margin: 10,
      near: false,
    }
  }

  flap() {
    if (this.boost < 0.115 || this.crashed) return
    this.boost = 0
    this.vy = this.config.flapForce
    this.emit('boost')
  }

  get altitude() {
    const dip = this.boost < 0.06 ? this.boost / 0.06 : 1 - smooth((this.boost - 0.06) / 0.13)
    return this.y - dip * 0.4
  }

  touchesTreasure(previous, current, scale) {
    const radius = 0.38 * Math.sqrt(scale)
    for (const [x, r, dy] of hitAreas) {
      const startX = (previous.x - x) * scale
      const startY = previous.y + (dy + x * previous.angle) * scale
      const dx = (current.x - previous.x) * scale
      const dyStep = current.y - previous.y + x * (current.angle - previous.angle) * scale
      const length = dx * dx + dyStep * dyStep
      const t = length ? clamp(-(startX * dx + startY * dyStep) / length, 0, 1) : 0
      if (Math.hypot(startX + t * dx, startY + t * dyStep) <= radius + r * scale) return true
    }
    return false
  }

  step(dt, scale = 1) {
    if (this.crashed) return
    this.time += dt
    this.boost += dt
    this.surge = Math.max(0, this.surge - dt)
    this.vy = Math.max(-10.2, this.vy - this.config.gravity * dt)
    this.y += this.vy * dt
    this.angle = approach(this.angle, clamp(this.vy * 0.047, -0.41, 0.295), 9, dt)
    const ramp = Math.min(this.time, 7) * 0.039 + Math.max(0, this.time - 7) * 0.013
    const cruise = Math.min(this.config.maxSpeed, this.config.initialSpeed + ramp)
    const effect = this.modifier
    this.speed = effect ? cruise * (1 + effect.level * (effect.kind === 'candy' ? 0.26 : -0.17)) : cruise
    const distance = this.speed * dt
    advanceModifier(this, distance)
    if (this.y < snowLine || this.y > ceiling) return this.crash()
    let danger = 0
    for (const g of this.gates) {
      g.x -= distance
      if (g.x < -18)
        Object.assign(
          g,
          this.gate(g.index + this.gates.length, g.x + this.gates.length * this.config.gateSpacing),
        )
      if (g.x > 5 || g.x < -3) continue
      if (g.x > 0) danger = Math.max(danger, 1 - g.x / 5)
      const dx = Math.abs(g.x)
      const bob = Math.sin(this.time * 3 + g.index) * 0.1
      if (!g.taken && Math.hypot(g.x, g.itemY + bob - this.altitude) < (this.surge > 0 ? 1.65 : 0.9)) {
        g.taken = true
        this.collects++
        this.streak++
        const bonus = points[g.pickup]
        this.score += bonus
        this.emit('collect', g, bonus)
        if (this.streak % 3 === 0) {
          this.surge = 5
          this.emit('surge', g)
        }
      }
      if (dx < 2) {
        for (const [x, r, dy] of hitAreas) {
          const ex = Math.max(0, Math.abs(g.x - x) - 0.67)
          if (ex >= r) continue
          const height = this.altitude + (dy + x * this.angle) * scale - g.y
          const margin = g.half - Math.abs(height) - Math.sqrt(r * r - ex * ex) * scale
          if (margin < 0)
            return this.crash(g, Math.sign(height), clamp(x, g.x - 0.67, g.x + 0.67), height)
          g.margin = Math.min(g.margin, margin)
        }
        if (g.margin < 0.36 && !g.near) {
          g.near = true
          this.emit('near', g)
        }
      }
      if (g.x < -passDistance && !g.passed) {
        g.passed = true
        this.passed++
        if (!g.taken) this.streak = 0
        const bonus = (g.near ? 2 : 0) + (this.surge > 0 ? 2 : 1)
        this.score += bonus
        this.emit('pass', g, bonus)
      }
    }
    this.danger = danger
    approachVisitor(this)
    moveThrow(this, scale, hitAreas)
  }

  crash(gate = null, side = Math.sign(this.y), x = 0, height = 0) {
    if (this.crashed) return
    this.crashed = true
    this.surge = 0
    this.toss = null
    this.modifier = null
    if (gate || this.y < snowLine || this.y > ceiling) {
      const kind = gate ? (side > 0 ? 'ice' : 'chimney') : side > 0 ? 'sky' : 'ground'
      const y = gate
        ? gate.y + side * Math.max(gate.half, Math.abs(height))
        : side > 0
          ? ceiling
          : snowLine
      const launch = side > 0 ? -1.6 : 3.2 + Math.abs(this.vy) * 0.26
      const drop = Math.max(0, this.altitude - snowLine)
      const landAt = kind === 'ground' ? 0 : 0.065 + (launch + Math.sqrt(launch ** 2 + 68 * drop)) / 34
      this.impact = { gate, side, kind, x, y, launch, landAt }
    }
    this.emit('crash')
  }
}

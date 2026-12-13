import { CONFIG } from './config.js'

import { approach, clamp, smooth } from '@sleigh/util-math'

export const flightScale = (aspect) => Math.min(1, aspect / 0.99)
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
    this.score = 0
    this.streak = 0
    this.collects = 0
    this.passed = 0
    this.crashed = false
    this.danger = 0
    this.speed = this.config.initialSpeed
    this.lastY = 0
    const initial = (i) => this.gate(i, 9.3 + i * this.config.gateSpacing)
    if (this.gates) this.gates.forEach((g, i) => Object.assign(g, initial(i)))
    else this.gates = Array.from({ length: 7 }, (_, i) => initial(i))
  }

  gate(index, x) {
    const y = index ? clamp(this.lastY + (this.random() - 0.5) * 4.7, -2.62, 2.62) : 0
    const half = Math.max(1.95, this.config.gapWidth / 2 - Math.min(index * 0.019, 0.49))
    const ornament = index % 3 === 2
    const offset = index === 0 ? 0 : (this.random() > 0.5 ? 1 : -1) * (half - (ornament ? 0.95 : 1.26))
    this.lastY = y
    return {
      index,
      x,
      y,
      half,
      ornament,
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

  step(dt, scale = 1) {
    if (this.crashed) return
    this.time += dt
    this.boost += dt
    this.surge = Math.max(0, this.surge - dt)
    this.vy = Math.max(-10.2, this.vy - this.config.gravity * dt)
    this.y += this.vy * dt
    this.angle = approach(this.angle, clamp(this.vy * 0.047, -0.41, 0.295), 9, dt)
    this.speed = Math.min(this.config.maxSpeed, this.config.initialSpeed + this.time * 0.039)
    if (this.y < -5.74 || this.y > 6.36) return this.crash()
    let danger = 0
    for (const g of this.gates) {
      g.x -= this.speed * dt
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
        const bonus = g.ornament ? 5 : 3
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
          const margin =
            g.half -
            Math.abs(this.altitude + (dy + x * this.angle) * scale - g.y) -
            Math.sqrt(r * r - ex * ex) * scale
          if (margin < 0) return this.crash()
          g.margin = Math.min(g.margin, margin)
        }
        if (g.margin < 0.36 && !g.near) {
          g.near = true
          this.emit('near', g)
        }
      }
      if (g.x < -1.84 && !g.passed) {
        g.passed = true
        this.passed++
        if (!g.taken) this.streak = 0
        const bonus = (g.near ? 2 : 0) + (this.surge > 0 ? 2 : 1)
        this.score += bonus
        this.emit('pass', g, bonus)
      }
    }
    this.danger = danger
  }

  crash() {
    this.crashed = true
    this.emit('crash')
  }
}

import { clamp, mix, smooth } from '@sleigh/util-math'
import { passDistance } from './config.js'

const approach = 10.4
const release = 7
const settle = 3.3

export function scheduleThrow(random, previous) {
  const roll = random()
  const index = previous
    ? previous.index + 6 + Math.floor(roll * 3)
    : roll < 0.55
      ? 2
      : roll < 0.85
        ? 3
        : 4
  const kind = previous?.kind === 'candy' && random() >= 0.48 ? 'coal' : 'candy'
  return { index, kind, lead: approach + (random() - 0.5) * 1.24 }
}

function gateAt(flight, index) {
  return flight.gates[index % flight.gates.length]
}

export function approachVisitor(flight) {
  const pending = flight.nextThrow
  const gate = gateAt(flight, pending.index)
  if (gate.index !== pending.index) return
  const x = gate.x + flight.config.gateSpacing / 2
  flight.nextThrowDistance = x - pending.lead
  if (flight.nextThrowDistance > 0) return
  const next = gateAt(flight, gate.index + 1)
  const middle = (gate.y + next.y) / 2
  const side = flight.random() < 0.5 ? -1 : 1
  const y = middle + side * (pending.kind === 'coal' ? 0.39 : 0.24)
  flight.toss = { ...pending, x, y, pose: 0, arc: 0 }
  flight.nextThrow = scheduleThrow(flight.random, pending)
  flight.nextThrowDistance = Infinity
}

function modify(flight, item) {
  const candy = item.kind === 'candy'
  const count = candy ? 4 : 2
  const last = gateAt(flight, item.index + count)
  const span = last.x + passDistance
  const changes = []
  for (let i = 1; i <= count; i++) {
    const gate = gateAt(flight, item.index + i)
    const { x, y, half, itemY } = gate
    const offset = itemY - y
    const phase = i * 2.26 + item.index * 0.75
    const lane = mix(item.y, last.y, i / count) + Math.sin(phase) * 0.44
    const pull = (lane - y) * 0.82
    const shift = candy ? clamp(pull, -0.88, 0.88) : Math.sin(phase) * 0.13
    const pickup = candy
      ? clamp(pull - shift + 0.31 * Math.cos(phase) + 0.24 * offset, -1.55, 1.55)
      : offset + Math.sign(offset) * 0.1
    const size = candy ? 1.06 : -Math.min(0.14, half - 1.92)
    const room = Math.max(0, x - 2.55)
    const weight = smooth(room / 2.1)
    if (!room) continue
    changes.push({
      gate,
      y,
      half,
      itemY,
      shift: shift * weight,
      spread: (pickup - offset) * weight,
      size: size * weight,
      delay: (i - 1) * 0.68,
      duration: Math.min(3.2, room),
    })
  }
  return { kind: item.kind, span, travel: 0, fraction: 1, level: 0, recovery: 0, changes }
}

export function advanceModifier(flight, distance) {
  const effect = flight.modifier
  if (!effect) return
  effect.travel += distance
  const { travel, span } = effect
  effect.fraction = Math.max(0, 1 - travel / span)
  const remaining = (span - travel) / 4.3
  effect.recovery = clamp(1 - remaining, 0, 1)
  effect.level = smooth(travel / 2.5) * smooth(remaining)
  for (const change of effect.changes) {
    const { gate, y, half, itemY, delay, duration, shift, spread, size } = change
    if (travel <= delay || travel - distance >= delay + duration || gate.x < 2.45) continue
    const blend = smooth((travel - delay) / duration)
    gate.half = half + size * blend
    gate.y = y + shift * blend
    gate.itemY = itemY + (shift + spread) * blend
  }
  if (travel >= span) flight.modifier = null
}

export function moveThrow(flight, scale, hitAreas) {
  const item = flight.toss
  if (!item) return
  item.x = gateAt(flight, item.index).x + flight.config.gateSpacing / 2
  if (item.x < -5.8) {
    flight.toss = null
    return
  }
  item.pose = clamp(((item.lead - item.x) * 0.435) / (item.lead - release), 0, 1)
  const arc = clamp((release - item.x) / (release - settle), 0, 1)
  if (arc > 0 && item.arc === 0) flight.emit('toss', item)
  item.arc = arc
  if (arc < 1 || Math.abs(item.x) > 2.1) return
  const radius = (item.kind === 'candy' ? 0.55 : 0.33) * Math.sqrt(scale)
  for (const [x, r, dy] of hitAreas) {
    const dx = (item.x - x) * scale
    const height = item.y - flight.altitude - (dy + x * flight.angle) * scale
    if (Math.hypot(dx, height) > radius + r * scale) continue
    flight.toss = null
    flight.modifier = modify(flight, item)
    flight.emit(item.kind, item)
    return
  }
}

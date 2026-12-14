import assert from 'node:assert/strict'
import test from 'node:test'
import { CONFIG } from './config.js'
import { Flight, flightScale } from './flight.js'

const dt = 1 / 120
const cruise = CONFIG.maxSpeed
const phone = flightScale(390 / 844)

function encounter(index, scale = 1) {
  const events = []
  const flight = new Flight(
    (name, target, points) => events.push({ name, index: target?.index, points }),
    () => 0.5,
    { ...CONFIG, gravity: 0, initialSpeed: cruise },
  )
  const step = () => flight.step(dt, scale)
  function until(done) {
    for (let frame = 0; frame < 120 * 150 && !done() && !flight.crashed; frame++) step()
    assert.equal(flight.crashed, false)
    assert.ok(done(), 'expected flight milestone near gate ' + index)
  }
  const gate = (offset) => flight.gates.find((g) => g.index === index + offset)
  until(() => flight.toss?.index === index && gate(0).passed)
  const item = flight.toss
  const hits = (action, offset = 0) =>
    events.filter((e) => e.name === action && e.index === index + offset)
  return { flight, step, until, item, hits, gate }
}

function opening({ y, half, itemY }) {
  return { y, half, itemY }
}

for (const [kind, index, count, factor] of [
  ['candy', 2, 4, 1.26],
  ['coal', 9, 2, 0.83],
]) {
  test(kind + ' changes speed smoothly until the last affected gate clears', () => {
    const { flight, until, item, step, hits, gate } = encounter(index)
    assert.equal(item.kind, kind)
    assert.equal(item.arc, 1)
    assert.equal(hits('toss').length, 1)
    assert.equal(flight.modifier, null)
    until(() => !flight.toss)
    const effect = flight.modifier
    assert.equal(effect.kind, kind)
    assert.equal(effect.fraction, 1)
    assert.equal(effect.recovery, 0)
    assert.equal(flight.speed, cruise)
    const last = gate(count)
    let peak = false
    let previous = 0
    while (flight.modifier) {
      assert.equal(last.passed, false)
      const fraction = effect.fraction
      const recovery = effect.recovery
      const x = last.x
      step()
      assert.ok(effect.fraction < fraction && effect.fraction >= 0)
      assert.ok(effect.recovery >= recovery && effect.recovery <= 1)
      if (effect.recovery > 0) {
        assert.ok(peak)
        assert.ok(effect.level < 1)
      }
      assert.ok(Math.abs(x - last.x - flight.speed * dt) < 1e-10)
      const level = (flight.speed / cruise - 1) / (factor - 1)
      assert.ok(level >= 0 && level <= 1 + 1e-10)
      assert.ok(Math.abs(level - previous) < 0.05)
      if (peak) assert.ok(level <= previous)
      else assert.ok(level >= previous)
      if (level > 1 - 1e-10) peak = true
      previous = level
    }
    assert.ok(peak)
    assert.equal(last.passed, true)
    assert.equal(effect.fraction, 0)
    assert.equal(effect.recovery, 1)
    step()
    assert.equal(flight.speed, cruise)
    assert.equal(hits(kind).length, 1)
  })

  test(kind + ' reshapes only the upcoming openings and pickups, freezing them before contact', () => {
    const { flight, until, step, gate } = encounter(index)
    until(() => !flight.toss)
    const gates = Array.from({ length: count }, (_, i) => gate(i + 1))
    const initial = gates.map(opening)
    const beyond = opening(gate(count + 1))
    step()
    assert.notEqual(gates[0].half, initial[0].half)
    assert.deepEqual(opening(gates[1]), initial[1])
    until(() => gates[0].x < 2.4)
    const fixed = opening(gates[0])
    until(() => gates[0].passed)
    assert.deepEqual(opening(gates[0]), fixed)
    for (const [i, g] of gates.entries()) {
      const before = initial[i]
      const offset = Math.abs(g.itemY - g.y)
      assert.notEqual(g.y, before.y)
      assert.notEqual(g.itemY, before.itemY)
      assert.ok(offset < g.half)
      if (kind === 'candy') {
        assert.ok(g.half > before.half)
        assert.ok(offset < Math.abs(before.itemY - before.y))
      } else {
        assert.ok(g.half < before.half && g.half >= 1.92)
        assert.ok(offset > Math.abs(before.itemY - before.y))
      }
    }
    assert.deepEqual(opening(gate(count + 1)), beyond)
  })

  test('Surge neither attracts ' + kind + ' nor loses its bonus when the sleigh makes contact', () => {
    for (const dodge of [true, false]) {
      const { flight, until, item, hits, gate } = encounter(index)
      flight.surge = 5
      flight.streak = 0
      flight.y = item.y - (dodge ? 1.18 : 0)
      const start = flight.time
      const score = flight.score
      const next = gate(1)
      const initial = opening(next)
      until(() => !flight.toss)
      assert.equal(hits(kind).length, dodge ? 0 : 1)
      assert.equal(flight.modifier?.kind, dodge ? undefined : kind)
      if (dodge) assert.deepEqual(opening(next), initial)
      until(() => next.passed)
      assert.ok(Math.abs(flight.surge - (5 - (flight.time - start))) < 1e-9)
      assert.equal(hits('pass', 1)[0].points, 2)
      const pickups = hits('collect', 1)
      assert.equal(flight.score - score, 2 + (pickups[0]?.points ?? 0))
    }
  })

  test('phone-sized ' + kind + ' can be caught but clears an edge that touches on desktop', () => {
    for (const [scale, offset, caught] of [
      [phone, 0, true],
      [phone, 0.65, false],
      [1, 0.65, true],
    ]) {
      const { flight, until, item, hits } = encounter(index, scale)
      flight.y = item.y - offset
      until(() => !flight.toss)
      assert.equal(hits(kind).length, Number(caught))
    }
  })
}

test('candy pulls a zigzag of pickups into a gently bending lane while both walls retreat', () => {
  const { flight, until, gate } = encounter(2)
  const gates = [1, 2, 3, 4].map(gate)
  const heights = [2.28, 0.05, -2.29, -0.07]
  for (const [i, g] of gates.entries()) {
    g.y = heights[i]
    g.itemY = g.y + Math.sign(g.y) * 1.18
  }
  const before = gates.map(opening)
  until(() => flight.modifier?.travel > 5.4)
  for (const [i, g] of gates.entries()) {
    assert.ok(g.y + g.half > before[i].y + before[i].half)
    assert.ok(g.y - g.half < before[i].y - before[i].half)
    assert.ok(Math.abs(g.itemY - g.y) < g.half - 1)
  }
  const lane = gates.map((g) => g.itemY)
  const range = Math.max(...lane) - Math.min(...lane)
  assert.ok(range > 0.3 && range < 2)
  assert.ok(Math.abs(lane[2] - 2 * lane[1] + lane[0]) > 0.05)
})

test('a late catch leaves a nearby opening alone while the next one changes', () => {
  const { flight, until, gate, item } = encounter(2)
  flight.y = item.y - 1.18
  until(() => item.x < -1.42)
  const first = opening(gate(1))
  const second = opening(gate(2))
  flight.y = item.y
  until(() => !flight.toss)
  assert.equal(flight.modifier.kind, 'candy')
  until(() => gate(1).passed)
  assert.deepEqual(opening(gate(1)), first)
  assert.ok(gate(2).half > second.half)
})

test('a zero-time step holds an overlapping Surge and candy boost in place', () => {
  const { flight, until } = encounter(2)
  until(() => flight.surge > 0 && flight.modifier?.level === 1)
  const before = structuredClone({ modifier: flight.modifier, surge: flight.surge, gates: flight.gates })
  flight.step(0)
  assert.deepEqual({ modifier: flight.modifier, surge: flight.surge, gates: flight.gates }, before)
})

test('recycled gates start clean and late coal never narrows an opening below its limit', () => {
  const { flight, until, gate } = encounter(93)
  const first = gate(1)
  const recycledIndex = first.index + flight.gates.length
  const originalHalf = first.half
  until(() => first.passed)
  assert.equal(first.half, 1.92)
  until(() => first.index === recycledIndex)
  assert.equal(first.pickup, 'star')
  assert.deepEqual(opening(first), { y: 0, half: originalHalf, itemY: 1.08 - originalHalf })
  assert.equal(flight.modifier, null)
})

test('a crash stops an active modifier and freezes the changed gates', () => {
  const { flight, until, step } = encounter(2)
  until(() => flight.speed > cruise)
  flight.crash()
  assert.equal(flight.modifier, null)
  const gates = structuredClone(flight.gates)
  step()
  assert.deepEqual(flight.gates, gates)
})

test('retry clears a pending throw or active effect and restores the original gates', () => {
  for (const active of [false, true]) {
    const { flight, until } = encounter(2)
    if (active) until(() => flight.speed > cruise)
    flight.reset()
    assert.equal(flight.toss, null)
    assert.equal(flight.modifier, null)
    assert.equal(flight.speed, cruise)
    assert.deepEqual(flight.gates, new Flight(undefined, () => 0.5, flight.config).gates)
  }
})

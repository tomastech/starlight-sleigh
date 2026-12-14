import assert from 'node:assert/strict'
import test from 'node:test'
import { CONFIG } from './config.js'
import { Flight } from './flight.js'

const dt = 1 / 120

function run(config = CONFIG) {
  const events = []
  const flight = new Flight(
    (name, gate, points) => events.push([name, gate?.index, points]),
    () => 0.5,
    config,
  )
  const tick = (frames) => {
    for (let i = 0; i < frames; i++) flight.step(dt)
  }
  const points = (event) => events.filter(([name]) => name === event).map(([, , n]) => n)
  return { flight, events, tick, points }
}

function glide() {
  return run({ ...CONFIG, gravity: 0 })
}

test('a flap sets the launch speed, ignores repeated input and works again during the fall', () => {
  const { flight, tick, events } = run()
  flight.flap()
  assert.equal(flight.vy, CONFIG.flapForce)
  tick(10)
  const rising = flight.vy
  assert.ok(flight.y > 0 && flight.angle > 0 && rising < CONFIG.flapForce)
  flight.flap()
  assert.equal(flight.vy, rising)
  tick(50)
  assert.ok(flight.vy < 0 && flight.angle < 0)
  flight.flap()
  assert.equal(flight.vy, CONFIG.flapForce)
  assert.deepEqual(
    events.map(([action]) => action),
    ['boost', 'boost'],
  )
})

test('one clean opening pays once for the bell and once after the runners clear the chimney', () => {
  const { flight, tick, events } = glide()
  tick(200)
  assert.ok(flight.danger > 0)
  assert.equal(flight.score, 0)
  tick(40)
  assert.equal(flight.score, 3)
  assert.equal(flight.passed, 0)
  tick(70)
  assert.equal(flight.score, 4)
  assert.equal(flight.collects, 1)
  assert.equal(flight.passed, 1)
  assert.deepEqual(events, [
    ['collect', 0, 3],
    ['pass', 0, 1],
  ])
})

test('the sixty millisecond windup gives way to the climb', () => {
  const { flight, tick } = run()
  flight.flap()
  tick(7)
  assert.ok(flight.altitude < 0)
  tick(12)
  assert.ok(flight.altitude > 0.5)
})

test('a scaled portrait sleigh can clear the same edge with less space', () => {
  const { flight } = glide()
  flight.y = flight.gates[0].half - 0.28
  for (let i = 0; i < 320; i++) flight.step(dt, 0.46)
  assert.equal(flight.crashed, false)
  assert.equal(flight.passed, 1)
  assert.equal(flight.gates[0].near, true)
})

test('a near miss along either edge pays two extra points only after a safe pass', () => {
  for (const sign of [-1, 1]) {
    const { flight, tick, events } = glide()
    flight.y = sign * (flight.gates[0].half - 0.55)
    tick(240)
    assert.equal(flight.score, 0)
    assert.equal(flight.gates[0].near, true)
    tick(70)
    assert.equal(flight.crashed, false)
    assert.equal(flight.score, 3)
    assert.deepEqual(events, [
      ['near', 0, undefined],
      ['pass', 0, 3],
    ])
  }
})

test('hitting either obstacle ends the run without awarding a pass', () => {
  for (const sign of [-1, 1]) {
    const { flight, tick, points } = glide()
    flight.y = sign * flight.gates[0].half
    tick(310)
    assert.equal(flight.crashed, true)
    const { gate, side, kind, x, y } = flight.impact
    assert.equal(gate, flight.gates[0])
    assert.equal(side, sign)
    assert.equal(kind, sign > 0 ? 'ice' : 'chimney')
    assert.equal(x, gate.x - 0.67)
    assert.ok(Math.abs(y - gate.y) >= gate.half)
    assert.equal(points('crash').length, 1)
    assert.equal(flight.passed, 0)
    assert.equal(flight.score, 0)
  }
})

test('a third pickup starts a five-second surge with longer reach and higher pass scores', () => {
  const { flight, tick, points } = glide()
  const [first, second, third, fourth, fifth] = flight.gates
  third.y = fourth.y = 1.1
  first.itemY = second.itemY = third.itemY = 0
  fourth.itemY = 1.35
  fifth.itemY = 1.94
  tick(120 * 8)
  assert.equal(points('candy').length, 0)
  assert.deepEqual(points('collect'), [3, 3, 5, 7])
  assert.deepEqual(points('pass'), [1, 1, 2, 2])
  assert.equal(points('surge').length, 1)
  assert.equal(flight.streak, 4)
  assert.equal(flight.score, 24)
  assert.ok(flight.surge > 2 && flight.surge < 2.5)
  tick(120 * 1.25)
  assert.equal(fifth.passed, true)
  assert.equal(fifth.taken, false)
  assert.equal(flight.streak, 0)
  tick(120 * 1.75)
  assert.equal(flight.surge, 0)
  assert.equal(flight.crashed, false)
})

test('a collision ends the surge cues without losing the last pickup or replaying the hit', () => {
  const { flight, tick, points } = glide()
  const [first, second, third] = flight.gates
  first.itemY = second.itemY = third.itemY = 0
  tick(120 * 5.3)
  assert.ok(flight.surge > 0)
  const score = flight.score
  flight.y = third.half
  tick(12)
  assert.equal(flight.impact.gate, third)
  assert.equal(flight.surge, 0)
  assert.equal(flight.score, score)
  assert.equal(points('crash').length, 1)
})

test('both flight limits stop physics and input until an immediate clean restart', () => {
  for (const climb of [false, true]) {
    const { flight, points } = run()
    flight.flap()
    for (let i = 0; i < 300; i++) {
      if (climb && i % 20 === 0) flight.flap()
      flight.step(dt)
    }
    assert.ok(climb ? flight.y > 6 : flight.y < -5)
    assert.equal(flight.impact.kind, climb ? 'sky' : 'ground')
    assert.equal(flight.impact.landAt > 0, climb)
    assert.equal(flight.crashed, true)
    assert.equal(points('crash').length, 1)
    const end = { ...flight, gates: structuredClone(flight.gates) }
    flight.flap()
    flight.step(dt)
    assert.deepEqual({ ...flight }, end)
    flight.reset()
    assert.equal(flight.impact, null)
    flight.flap()
    flight.step(dt)
    assert.equal(flight.crashed, false)
    assert.equal(flight.time, dt)
    assert.ok(flight.y > 0)
  }
})

test('sustained flight reaches the speed cap and recycles every gate without carrying scores into a retry', () => {
  const { flight } = run()
  const pool = [...flight.gates]
  const initial = structuredClone(pool)
  flight.flap()
  for (let i = 0; i < 120 * 150; i++) {
    if (flight.y < -0.52 && flight.vy < 0) flight.flap()
    flight.step(dt)
    if (i === 120 * 68) assert.ok(flight.gates.some((g) => g.half > 2.2 && g.half < 2.5))
    if (flight.time > 128 && !flight.modifier) {
      flight.step(dt)
      break
    }
  }
  assert.equal(flight.crashed, false)
  assert.equal(flight.speed, CONFIG.maxSpeed)
  assert.ok(flight.passed > 90)
  assert.ok(flight.score > flight.passed)
  assert.ok(flight.gates.every((gate) => gate.index >= pool.length && gate.half >= 1.92))
  assert.equal(flight.gates.length, pool.length)
  for (const gate of pool) assert.ok(flight.gates.includes(gate))
  flight.reset()
  for (const gate of pool) assert.ok(flight.gates.includes(gate))
  assert.deepEqual(flight.gates, initial)
  assert.equal(flight.speed, CONFIG.initialSpeed)
  for (const key of [
    'score',
    'passed',
    'collects',
    'streak',
    'surge',
    'time',
    'danger',
    'angle',
    'y',
    'vy',
  ]) {
    assert.equal(flight[key], 0, key)
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { route } from '@sleigh/ui-kit-scene'
import { Flight, flightScale } from '@sleigh/util'
import { createTreasures } from './treasures.js'

function element() {
  return {
    dataset: {},
    style: { setProperty() {} },
    setAttribute(key, value) {
      this[key] = value
    },
    append(...children) {
      this.children = children
    },
  }
}

function hunt(scale = 1) {
  let marker
  const game = {
    ownerDocument: { createElement: element, createElementNS: element },
    querySelector: () => ({ after: (node) => (marker = node) }),
  }
  const flight = new Flight(
    () => {},
    () => 0.5,
  )
  const collected = new Set()
  const found = []
  const hunt = createTreasures({
    game,
    world: { projectGate: (x, y) => [x, y], scale },
    flight,
    collected,
    onCollect(index, glyph, contact) {
      assert.equal(marker.hidden, true)
      assert.equal(glyph, marker.children[0].children[0].d)
      assert.ok(Number.isFinite(contact.x) && Number.isFinite(contact.y))
      found.push(index)
    },
  })
  return { ...hunt, marker, flight, found, collected }
}

const journey = (index) => ({ from: route[index], to: route[(index + 1) % route.length], blend: 0 })

test('all twenty unique treasures are reachable in the real first arch on both playfield scales', () => {
  const icons = new Set()
  for (const [index, place] of route.entries()) {
    for (const scale of [flightScale(390 / 844), 1]) {
      const { flight, found, marker, update } = hunt(scale)
      const taps = index % 2 ? [0, 69, 138, 219] : [0, 61, 172, 226]
      const trip = journey(index)
      for (let tick = 0; tick < 290; tick++) {
        if (taps.includes(tick)) flight.flap()
        flight.step(1 / 120, scale)
        if (tick % 7 === 0) update(trip)
      }
      assert.equal(flight.passed, 1)
      assert.equal(flight.crashed, false)
      assert.deepEqual(found, [index], place.name)
      const [icon] = marker.children
      assert.ok(icon.children[0].d)
      icons.add(icon.children[0].d)
      assert.equal(marker.hidden, true)
    }
  }
  assert.equal(icons.size, 20)
})

test('a pause and destination transition keep the same target, even on a skipped frame', () => {
  const { update, hide, flight, found, marker, reset } = hunt()
  const gate = flight.gates[0]
  update(journey(0))
  assert.equal(marker.hidden, false)
  hide()
  assert.equal(marker.hidden, true)
  flight.y = -1
  gate.x = 3.2
  update(journey(1))
  assert.equal(marker.dataset.destination, '0')
  assert.equal(marker.hidden, false)
  gate.x = 0.4
  update(journey(1))
  assert.deepEqual(found, [0])
  flight.reset()
  reset()
  update(journey(0))
  assert.equal(marker.hidden, true)
})

test('touching the lead reindeer or the back of the sleigh collects exactly once', () => {
  for (const scale of [flightScale(390 / 844), 1]) {
    for (const edge of [0.85, -0.73]) {
      const { flight, found, marker, update, reset } = hunt(scale)
      const gate = flight.gates[0]
      const trip = journey(0)
      update(trip)
      if (edge < 0) {
        gate.x = 0.5
        update(trip)
        assert.deepEqual(found, [])
        assert.equal(marker.hidden, false)
      }
      gate.x = edge + 0.95
      flight.y = -1
      update(trip)
      assert.deepEqual(found, [0])
      assert.equal(marker.hidden, true)
      flight.time += 2
      flight.gates[1].x = 7
      update(trip)
      flight.reset()
      reset()
      update(trip)
      assert.equal(marker.hidden, true)
      assert.deepEqual(found, [0])
    }
  }
})

test('Surge and a centre pass cannot grab a missed treasure, but another flight can', () => {
  const { update, flight, found, marker, reset, collected } = hunt()
  const gate = flight.gates[0]
  flight.surge = 5
  update(journey(0))
  gate.x = 0.95
  update(journey(0))
  gate.x = 0
  update(journey(0))
  assert.deepEqual(found, [])
  assert.equal(marker.hidden, false)
  gate.x = -2
  update(journey(0))
  assert.ok(marker.style.opacity > 0 && marker.style.opacity < 1)
  gate.x = -4
  update(journey(0))
  assert.equal(marker.hidden, true)
  for (const candidate of flight.gates.slice(1, 4)) {
    candidate.x = 8
    update(journey(0))
    assert.equal(marker.hidden, candidate.index < gate.index + 3)
    if (!marker.hidden) assert.equal(marker.style.opacity, '1')
    candidate.x = 0
  }
  flight.reset()
  reset()
  collected.add(0)
  update(journey(0))
  assert.equal(marker.hidden, true)
  const trip = { ...journey(0), blend: 0.6 }
  update(trip)
  flight.y = 1
  flight.gates[0].x = 0.95
  update(trip)
  assert.deepEqual(found, [1])
})

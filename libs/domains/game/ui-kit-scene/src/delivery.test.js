import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Group, Vector3 } from 'three'
import { CONFIG, Flight, flightScale } from '@sleigh/util'
import { createDelivery } from './delivery.js'
import { createHero } from './hero.js'

function setup(aspect) {
  const scene = new Scene()
  const deliveries = createDelivery(scene)
  const group = scene.getObjectByName('Chimney delivery')
  const scale = flightScale(aspect)
  const center = -14.56 * aspect * 0.177
  const mittens = [-1.23, -0.96, -0.17].map((x) => {
    const paw = new Group()
    paw.position.set(center + x * scale, 0.29, 0.17)
    paw.updateMatrixWorld()
    return paw
  })
  return { deliveries, group, center, scale, mittens }
}

test('only a pass releases the gift, from the throwing paw after the current flight pose', () => {
  const aspect = 1.65
  const { deliveries, group, center, scale } = setup(aspect)
  const hero = createHero()
  const flight = new Flight()
  const gate = flight.gates[0]
  hero.group.position.set(center, 1, 0)
  hero.group.rotation.z = -0.2
  hero.group.scale.setScalar(0.274)
  function draw() {
    const delivery = deliveries.prepare(flight, false)
    hero.update(flight.time, 1 / 60, { idle: false, delivery })
    hero.group.updateMatrixWorld()
    if (delivery) deliveries.update(hero.mittens, center, scale)
    return hero.mittens[0].getWorldPosition(new Vector3())
  }
  const rest = draw()
  gate.x = -1.78
  const throwPosition = draw()
  assert.ok(throwPosition.y - rest.y > 0.14)
  assert.ok(throwPosition.x < rest.x)
  assert.equal(group.visible, false)
  gate.x = -1.86
  gate.passed = true
  deliveries.pass(flight, gate, aspect)
  const launch = draw()
  const box = group.children[0]
  assert.ok(group.visible && box.visible)
  assert.ok(box.position.distanceTo(launch) < 1e-6)
  flight.time = 0.15
  gate.x -= flight.time * flight.speed
  draw()
  assert.ok(box.position.y > launch.y)
  const airborne = box.position.clone()
  hero.group.position.y -= 3
  draw()
  assert.deepEqual(box.position, airborne)
  deliveries.reset()
  draw()
  assert.equal(group.visible, false)
})

test('kittens take turns and land each gift on screen without changing the flight', () => {
  for (const aspect of [390 / 844, 1440 / 900]) {
    const { deliveries, group, center, scale, mittens } = setup(aspect)
    const config = { ...CONFIG, gravity: 0, initialSpeed: CONFIG.maxSpeed }
    const flight = new Flight(
      (action, gate) => {
        if (action === 'pass') deliveries.pass(flight, gate, aspect)
      },
      () => 0.5,
      config,
    )
    const control = new Flight(undefined, () => 0.5, config)
    const landings = []
    let rimX
    for (let frame = 0; frame < 60 * 17; frame++) {
      flight.step(1 / 60, scale)
      control.step(1 / 60, scale)
      const cue = deliveries.prepare(flight, false)
      if (cue) deliveries.update(mittens, center, scale)
      if (!group.visible) continue
      const { gate, sender, arrival } = cue
      const box = group.children[sender]
      assert.equal(sender, gate.index % 3)
      if (arrival < 0) {
        assert.ok(box.visible)
        rimX = center + gate.x * scale
      } else if (rimX != null) {
        assert.equal(box.visible, false)
        assert.ok(Math.abs(box.position.x - rimX) < 0.03 * scale)
        assert.ok(box.position.y < gate.y - gate.half + 0.12)
        assert.ok(center + (gate.x - 0.6) * scale > -7.27 * aspect)
        rimX = null
        landings.push(gate.index)
      }
    }
    assert.ok(landings.length > flight.gates.length)
    assert.deepEqual(
      landings,
      Array.from({ length: control.passed }, (_, i) => i),
    )
    assert.deepEqual(flight.gates, control.gates)
    assert.equal(flight.score, control.score)
    assert.equal(flight.streak, control.streak)
  }
})

test('a speed boost after release still leaves the entire rim in view on a narrow phone at 30 fps', () => {
  const aspect = 320 / 844
  const { deliveries, center, scale, mittens } = setup(aspect)
  const flight = new Flight()
  const gate = flight.gates[0]
  gate.x = -1.88
  gate.passed = true
  flight.speed = CONFIG.maxSpeed
  deliveries.pass(flight, gate, aspect)
  let progress = -1
  for (let frame = 0; frame < 16; frame++) {
    const cue = deliveries.prepare(flight, false)
    deliveries.update(mittens, center, scale)
    assert.ok(cue.progress > progress)
    progress = cue.progress
    if (cue.arrival >= 0) break
    flight.time += 1 / 30
    flight.speed += 0.17
    gate.x -= flight.speed / 30
  }
  assert.ok(progress >= 1)
  assert.ok(center + (gate.x - 0.67) * scale > -7.27 * aspect)
})

test('reduced motion keeps the parcel over the moving flue without a toss or particles', () => {
  const aspect = 0.5
  const { deliveries, group, center, scale, mittens } = setup(aspect)
  const flight = new Flight()
  const gate = flight.gates[0]
  gate.x = -1.75
  assert.equal(deliveries.prepare(flight, true), null)
  gate.passed = true
  deliveries.pass(flight, gate, aspect)
  for (const t of [0, 0.1, 0.17, 0.3]) {
    flight.time = t
    gate.x = -1.9 - t * flight.speed
    const cue = deliveries.prepare(flight, true)
    deliveries.update(mittens, center, scale)
    assert.equal(cue.toss, 0)
    assert.equal(cue.aim, 0)
    assert.equal(group.children[0].position.x, center + gate.x * scale)
    assert.equal(group.children[0].visible, t < 0.21)
    assert.equal(group.children.find((child) => child.isInstancedMesh).visible, false)
  }
  flight.time = 0.91
  assert.equal(deliveries.prepare(flight, true), null)
  assert.equal(group.visible, false)
})

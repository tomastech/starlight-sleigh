import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { CONFIG, Flight, flightScale } from '@sleigh/util'
import { crossing, leg, route } from './route.js'
import { createVisitors } from './visitors.js'

function viewport(width, h) {
  const aspect = width / h
  const scale = flightScale(aspect)
  const center = -Math.min(5.2, 14.56 * aspect * 0.177)
  return { mode: 'run', reduce: false, heroY: 0, center, scale, aspect, h }
}

function setup(width = 1280, h = 720, random = () => 0.5) {
  const scene = new Scene()
  const visitors = createVisitors(scene, random)
  const group = scene.getObjectByName('Christmas visitors')
  const state = viewport(width, h)
  const flight = new Flight(undefined, () => 0.5, { ...CONFIG, gravity: 0 })
  return { visitors, group, flight, state, scene }
}

test('visitors appear singly, in scenery order, and leave the flight simulation untouched', () => {
  const roster = route.map((place) => place.visitor)
  assert.equal(new Set(roster).size, route.length)
  for (const [w, h] of [
    [1280, 720],
    [320, 568],
  ]) {
    const { visitors, group, flight, state } = setup(w, h)
    const control = new Flight(undefined, () => 0.5, { ...CONFIG, gravity: 0 })
    state.heroY = flight.y = control.y = -0.88
    const seen = []
    let distance = 0,
      previous = -Infinity
    while (distance < route.length * leg) {
      flight.step(1 / 30, state.scale)
      control.step(1 / 30, state.scale)
      distance += (flight.speed * state.scale) / 30
      const visible = group.visible
      const passive = { ...flight, toss: null, nextThrowDistance: Infinity }
      visitors.update(passive, crossing(distance), state)
      assert.equal(flight.surge, control.surge)
      assert.equal(flight.score, control.score)
      if (!group.visible) continue
      if (!visible) {
        assert.ok(flight.time - previous > 5)
        previous = flight.time
        const names = roster.filter((kind) => group.getObjectByName(kind).visible)
        assert.equal(names.length, 1)
        seen.push(names[0])
      }
      assert.ok(group.position.z < -2 && group.position.y > 2)
      assert.ok(group.position.x > state.center + 3 * state.scale)
    }
    assert.deepEqual(seen, [...roster, roster[0]])
    assert.ok(flight.passed > 80)
    assert.deepEqual(flight.gates, control.gates)
    assert.ok(flight.streak > 80)
    assert.equal(flight.crashed, false)
  }
})

test('the same visitor can arrive at different times with all three background tricks', () => {
  const seen = new Set()
  const arrivals = new Set()
  for (const roll of [0.2, 0.72, 0.91]) {
    const { visitors, group, state, flight } = setup(1280, 720, () => roll)
    const gate = flight.gates[0]
    flight.time = 1
    for (gate.x = 15; gate.x > 0; gate.x -= 0.1) {
      const visible = group.visible
      visitors.update(flight, crossing(0), state)
      if (!group.visible) continue
      if (!visible) arrivals.add(gate.x)
      assert.ok(group.getObjectByName(route[0].visitor).visible)
      group.traverseVisible((node) => {
        if (node.isMesh && node.name) seen.add(node.name)
      })
    }
  }
  assert.equal(arrivals.size, 3)
  assert.deepEqual(seen, new Set(['snow', 'ribbons', 'confetti']))
})

test('a background visit finishes before a visitor winds up for a catchable throw', () => {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    const { visitors, group, flight, state } = setup(width, height)
    let distance = 0
    let lastSeen = -Infinity
    let throws = 0
    while (flight.time < 75 && !flight.crashed) {
      const pending = flight.toss
      flight.step(1 / 30, state.scale)
      distance += (flight.speed * state.scale) / 30
      if (flight.toss && !pending) {
        assert.ok(flight.time - lastSeen > 0.1)
        throws++
      }
      visitors.update(flight, crossing(distance), state)
      if (group.visible) lastSeen = flight.time
    }
    assert.ok(throws >= 7)
  }
})

test('snow, ribbons and confetti animate behind the gates at desktop and phone sizes', () => {
  for (const [w, h] of [
    [1440, 810],
    [390, 844],
    [668, 375],
  ]) {
    const { visitors, group, flight, state } = setup(w, h)
    const gate = flight.gates[0]
    flight.time = 2
    for (const [i, place] of route.entries()) {
      const journey = crossing(i * leg)
      const effects = new Set()
      for (let x = 14; x >= -4; x -= 0.15) {
        gate.x = x
        flight.time += 0.03
        visitors.update(flight, journey, state)
        if (!group.visible) continue
        group.updateMatrixWorld()
        group.traverseVisible((node) => {
          assert.ok(node.matrixWorld.elements.every(Number.isFinite))
          if (!node.isMesh || !node.name) return
          effects.add(node.name)
          const data = node.isInstancedMesh ? node.instanceMatrix : node.geometry.attributes.position
          assert.ok(data.array.every(Number.isFinite))
        })
      }
      assert.deepEqual([...effects], [place.trick])
      assert.equal(group.visible, false)
    }
  }
})

test('a visit freezes on pause, clears on impact and waits for a new stop after a retry', () => {
  const { visitors, group, flight, state } = setup()
  const journey = crossing(0)
  const gate = flight.gates[0]
  flight.time = 1
  const render = (mode = 'run', reduce = false) =>
    visitors.update(flight, journey, { ...state, mode, reduce })
  gate.x = 12.8
  for (const mode of ['title', 'paused', 'crash', 'over', 'finale']) {
    render(mode)
    assert.equal(group.visible, false)
  }
  render('run', true)
  assert.equal(group.visible, false)
  render()
  assert.ok(group.visible)
  gate.x = 9
  render()
  const phone = viewport(390, 844)
  visitors.update(flight, journey, { ...phone, mode: 'paused' })
  assert.ok(group.visible && group.position.x > 0)
  assert.ok(group.position.x / (1 - group.position.z / 20) < 7.28 * phone.aspect)
  gate.x = 6.9
  render()
  const at = group.position.clone()
  render('paused')
  assert.ok(group.visible && group.position.equals(at))
  render('crash')
  assert.equal(group.visible, false)
  visitors.reset()
  gate.x = 12.8
  render()
  assert.equal(group.visible, false)
  visitors.update(flight, crossing(leg), state)
  assert.ok(group.visible)
  render('run', true)
  assert.equal(group.visible, false)
})

function encounter(width, height) {
  const { visitors, scene, flight, group, state } = setup(width, height)
  const candy = scene.getObjectByName('candy')
  const coal = scene.getObjectByName('coal')
  const sparks = scene.children.find((node) => node.isInstancedMesh)
  let distance = 0
  function draw(mode = 'run') {
    visitors.update(flight, crossing(distance), { ...state, heroY: flight.altitude, mode })
    scene.updateMatrixWorld()
  }
  function advance(until) {
    for (let frame = 0; frame < 60 * 15; frame++) {
      flight.step(1 / 60, state.scale)
      assert.equal(flight.crashed, false)
      distance += (flight.speed * state.scale) / 60
      draw()
      if (until(flight.toss)) return flight.toss
    }
    assert.fail('visitor throw did not reach the expected phase')
  }
  return { visitors, group, flight, state, candy, coal, sparks, draw, advance }
}

function onCourse(model, item, state) {
  assert.ok(model.visible && model.scale.x > 0)
  assert.ok(Math.abs(model.position.x - (state.center + item.x * state.scale)) < 1e-6)
  assert.ok(Math.abs(model.position.y - item.y) < 1e-6)
  assert.ok(Math.abs(model.position.z) < 1e-6)
}

test('candy and coal arc from the visitor, freeze on pause and meet the flight hit area on desktop and phone', () => {
  for (const [width, height] of [
    [1440, 810],
    [390, 844],
  ]) {
    const { group, flight, state, candy, coal, sparks, draw, advance } = encounter(width, height)
    for (const [model, other] of [
      [candy, coal],
      [coal, candy],
    ]) {
      const held = advance((item) => item?.pose > 0.3)
      assert.equal(model.name, held.kind)
      assert.ok(model.visible && !other.visible && group.visible && !sparks.visible)
      const start = model.position.clone()
      assert.ok(start.z > group.position.z && start.z < 0)
      const projectX = (p) => p.x / (1 - p.z / 20)
      assert.ok(projectX(start) < projectX(group.position))
      assert.ok(Math.abs(projectX(start)) < 7.28 * state.aspect)

      const arc = advance((item) => item?.arc > 0.45)
      assert.ok(sparks.visible && group.visible)
      assert.ok(model.position.z > start.z && model.position.z < 0)
      assert.ok(projectX(model.position) < projectX(start))
      assert.ok(model.position.y > arc.y)
      assert.ok(sparks.instanceMatrix.array.every(Number.isFinite))
      assert.ok(sparks.instanceColor.array.every(Number.isFinite))
      const pose = model.matrixWorld.clone()
      const tail = sparks.instanceMatrix.array.slice()
      draw('paused')
      assert.ok(model.visible && sparks.visible)
      assert.ok(model.matrixWorld.equals(pose))
      assert.deepEqual(sparks.instanceMatrix.array, tail)

      const settled = advance((item) => item?.pose === 1)
      onCourse(model, settled, state)
      assert.equal(model.scale.x, Math.sqrt(state.scale))
      for (const gate of flight.gates) {
        const clearance = Math.abs(state.center + gate.x * state.scale - model.position.x)
        assert.ok(clearance > 0.67 * state.scale + 0.56 * model.scale.x)
      }
      assert.ok(!group.visible && !sparks.visible)
      advance((item) => !item)
      assert.equal(flight.modifier.kind, model.name)
      assert.ok(!candy.visible && !coal.visible && !sparks.visible)
    }
  }
})

test('a missed throw travels past the sleigh and fades without a pickup', () => {
  const { flight, state, candy, group, sparks, advance } = encounter(1280, 720)
  flight.y = -1.05
  const past = advance((item) => item?.x < -2)
  onCourse(candy, past, state)
  assert.ok(candy.position.x < state.center)
  assert.ok(!group.visible && !sparks.visible)
  const full = candy.scale.x
  advance((item) => item?.x < -5)
  assert.ok(candy.scale.x > 0 && candy.scale.x < full)
  advance((item) => !item)
  assert.equal(candy.visible, false)
  assert.equal(flight.modifier, null)
})

test('reduced motion keeps the pickup on course without an actor, tumble or trail', () => {
  const { flight, state, candy, group, sparks, advance, draw } = encounter(390, 844)
  const item = advance((toss) => toss?.arc > 0.2)
  assert.ok(group.visible && candy.visible && sparks.visible)
  state.reduce = true
  draw('paused')
  onCourse(candy, item, state)
  const angle = candy.quaternion.clone()
  advance((toss) => toss?.arc > 0.65)
  onCourse(candy, flight.toss, state)
  assert.ok(candy.quaternion.equals(angle))
  assert.ok(!group.visible && !sparks.visible)
})

test('leaving a flight clears the visitor, airborne item and sparks immediately', () => {
  const { candy, group, sparks, advance, draw, visitors } = encounter(1280, 720)
  advance((item) => item?.arc > 0.45)
  for (const mode of ['crash', 'over', 'title', 'finale']) {
    draw()
    assert.ok(group.visible && candy.visible && sparks.visible)
    draw(mode)
    assert.ok(!group.visible && !candy.visible && !sparks.visible)
  }
  draw()
  visitors.reset()
  assert.ok(!group.visible && !candy.visible && !sparks.visible)
})

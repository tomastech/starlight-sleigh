import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Scene } from 'three'
import { CONFIG, Flight, flightScale } from '@sleigh/util'
import { createHelpers } from './helpers.js'
import { createVisitors } from './visitors.js'
import { crossing } from './route.js'

const flatFlight = () => new Flight(undefined, () => 0.501, { ...CONFIG, gravity: 0 })

function setup(aspect) {
  const scale = flightScale(aspect)
  const center = -Math.min(5.2, 14.56 * aspect * 0.177)
  const state = { mode: 'run', reduce: false, aspect, scale, center }
  const scene = new Scene()
  const helpers = createHelpers(scene)
  const crew = scene.getObjectByName('Christmas helpers')
  const flight = flatFlight()
  return { scene, helpers, crew, flight, state }
}

test('the three rooftop jobs stay outside the opening and leave the flight unchanged', () => {
  for (const aspect of [16 / 9, 390 / 844]) {
    const { helpers, crew, flight, state } = setup(aspect)
    const control = new Flight(flight.emit, flight.random, flight.config)
    const seen = new Set()
    const bounds = new Box3()
    for (let frame = 0; frame < 1550; frame++) {
      flight.step(1 / 30, state.scale)
      control.step(1 / 30, state.scale)
      helpers.update(flight, state)
      if (frame % 9) continue
      for (const worker of crew.children) {
        if (!worker.visible) continue
        seen.add(worker.name)
        const x = (worker.position.x * 20) / (20 - worker.position.z)
        const gate = flight.gates.find((g) => {
          const offset = (x - state.center) / state.scale - g.x
          return offset > 0 && offset < CONFIG.gateSpacing / 2
        })
        assert.ok(gate)
        bounds.setFromObject(worker, true)
        const depth = 1 - bounds.min.z / 20
        if (worker.name === 'ice') assert.ok(bounds.min.y / depth > gate.y + gate.half)
        else assert.ok(bounds.max.y / depth < gate.y - gate.half)
      }
    }
    assert.deepEqual([...seen], ['gift', 'repair', 'ice'])
    assert.ok(flight.passed > 30 && !flight.crashed)
    assert.deepEqual(flight, control)
  }
})

test('the crew holds its pose on pause and resumes after reduced motion or a retry', () => {
  const { helpers, crew, flight, state } = setup(16 / 9)
  const pose = (mode) => {
    helpers.update(flight, { ...state, mode })
    crew.updateMatrixWorld()
    const matrices = []
    crew.traverseVisible((part) => {
      if (part.isMesh) matrices.push(part.matrixWorld.clone())
    })
    return matrices
  }
  const start = pose('run')
  assert.ok(start.length)
  for (let i = 0; i < 44; i++) flight.step(1 / 30)
  const offer = pose('run')
  assert.notDeepEqual(offer, start)
  assert.deepEqual(pose('paused'), offer)
  for (const mode of ['crash', 'over', 'title', 'finale']) assert.deepEqual(pose(mode), [])
  for (let i = 0; i < 720; i++) {
    flight.step(1 / 30)
    helpers.update(flight, { ...state, reduce: true })
    assert.equal(crew.visible, false)
  }
  let resumed = false
  for (let i = 0; i < 300; i++) {
    flight.step(1 / 30)
    helpers.update(flight, state)
    if (crew.children.some((part) => part.visible)) resumed = true
  }
  assert.ok(resumed)
  flight.reset()
  helpers.reset()
  assert.equal(crew.visible, false)
  assert.deepEqual(pose('run'), start)
})

test('a passive visitor waits for a clear arch while an interactive throw stays on cue', () => {
  const { scene, flight, state } = setup(16 / 9)
  const visitors = createVisitors(scene, () => 0.5)
  const group = scene.getObjectByName('Christmas visitors')
  const update = (iceGate) =>
    visitors.update(flight, crossing(0), { ...state, iceGate, h: 720, heroY: 0 })
  flight.time = 1
  flight.gates[0].x = 12.8
  update(0)
  assert.equal(group.visible, false)
  update(1)
  assert.equal(group.visible, false)
  update(2)
  assert.equal(group.visible, true)
  visitors.reset()
  while (!flight.toss && flight.time < 8) flight.step(1 / 30)
  assert.ok(flight.toss)
  update(flight.toss.index)
  assert.equal(group.visible, true)
})

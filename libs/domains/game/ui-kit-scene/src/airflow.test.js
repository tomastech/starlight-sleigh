import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { createAirflow } from './airflow.js'

test('wind follows both runners and releases a separate curl at the bottom of a hoof strike', () => {
  const anchors = []
  const noop = () => {}
  const air = createAirflow({
    save: noop,
    restore: noop,
    beginPath: noop,
    fill: noop,
    moveTo: noop,
    lineTo: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    ellipse: noop,
    stroke: noop,
    transform(a, b, c, d, x, y) {
      assert.ok([a, b, c, d, x, y].every(Number.isFinite))
      anchors.push([x, y])
    },
  })
  const camera = new PerspectiveCamera(40, 2, 0.1, 135)
  camera.position.z = 20
  const group = new Group()
  function marker(x, y, z) {
    const part = new Group()
    part.position.set(x, y, z)
    group.add(part)
    return part
  }
  const hoof = marker(3, 0, 0)
  const runners = [marker(-4, -1, 0.6), marker(-4, -1, -0.6)]
  const hero = { group, runners, hooves: [hoof, ...[1, 2, 3].map((x) => marker(x, 0, 0))] }
  let t = 0
  function draw(dt = 1 / 60, reduce = false) {
    camera.updateMatrixWorld()
    group.updateMatrixWorld()
    t += dt
    anchors.length = 0
    air.draw(t, dt, { hero, camera, w: 1600, h: 800, idle: true, unit: 55, reduce })
    return anchors.length
  }
  function checkAnchor(i, position) {
    const at = position.clone().applyMatrix4(group.matrixWorld).project(camera)
    const [x, y] = anchors[i]
    assert.ok(Math.hypot((1 + at.x) * 800 - x, (1 - at.y) * 400 - y) < 0.001)
  }
  assert.equal(draw(), 2)
  runners.forEach((tip, i) => checkAnchor(i, tip.position))
  hoof.position.y = -1
  const strike = hoof.position.clone()
  assert.equal(draw(), 2)
  hoof.position.set(2.9, -0.86, 0)
  assert.equal(draw(), 3)
  checkAnchor(2, strike)
  group.scale.setScalar(0.27)
  group.rotation.z = 0.28
  group.position.set(-4, 1, 0)
  camera.position.y = 2
  assert.equal(draw(), 3)
  checkAnchor(2, strike)
  for (let i = 0; i < 5; i++) draw(0.1)
  assert.equal(anchors.length, 2)
  hoof.position.y = -1.5
  draw()
  air.reset()
  hoof.position.y = -0.5
  assert.equal(draw(), 2)
  assert.equal(draw(1 / 60, true), 0)
})

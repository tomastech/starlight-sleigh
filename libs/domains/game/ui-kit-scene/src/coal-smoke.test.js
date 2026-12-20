import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, Vector3 } from 'three'
import { createCoalSmoke } from './coal-smoke.js'
import { createHero } from './hero.js'
import { flightPose } from './flight-pose.js'

function coal(travel, recovery = 0) {
  return { kind: 'coal', travel, level: 1 - recovery, recovery }
}

test('soot sticks to Santa through Surge, breaks up as he shakes, and clears on interruption', () => {
  const hero = createHero()
  const cap = hero.group.getObjectByName('Santa hat')
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }
  cap.material.onBeforeCompile(shader)
  const { soot } = shader.uniforms
  function pose(modifier, options = {}) {
    hero.update(3, 0, { idle: false, surge: true, modifier, ...options })
    return hero.santaHead.rotation.y
  }
  const clean = pose(null)
  assert.equal(soot.value, 0)
  pose(coal(0))
  assert.equal(soot.value, 0)
  pose(coal(4))
  assert.equal(soot.value, 1)
  const first = pose(coal(11, 0.275))
  const stain = soot.value
  const second = pose(coal(12, 0.45))
  assert.ok(first < clean && second > clean)
  assert.ok(soot.value > 0 && soot.value < stain && stain < 1)
  pose(coal(14, 0.93))
  assert.equal(soot.value, 0)
  pose(coal(4))
  pose(coal(4), { crash: true })
  assert.equal(soot.value, 0)
  pose(coal(4))
  pose(null, { reset: true })
  assert.equal(soot.value, 0)
  pose({ ...coal(4), kind: 'candy' })
  assert.equal(soot.value, 0)
})

test('reduced motion retains the smudge without a struggle, head shake or bound', () => {
  const { coal: cue } = flightPose(0, { idle: false, reduce: true, modifier: coal(11, 0.275) })
  assert.ok(cue.soot > 0)
  assert.equal(cue.strain, 0)
  assert.equal(cue.shake, 0)
  assert.equal(cue.release, 0)
})

test('coal keeps the prepared ash colors and submits only visible puffs until interrupted', () => {
  const scene = new Group()
  const effect = createCoalSmoke(scene, null, { santaHead: new Group(), deerHead: new Group() })
  const [smoke, ash] = scene.children
  const colors = ash.instanceColor
  assert.ok(colors)
  assert.equal(colors.count, ash.instanceMatrix.count)
  const drift = smoke.geometry.getAttribute('drift')
  for (let hit = 0; hit < 2; hit++) {
    effect.impact({ x: 1.1, y: 0.1 })
    effect.update(coal(2.5), 0, 1)
    assert.ok(smoke.count > 0)
    for (let i = 0; i < smoke.count; i++) assert.ok(drift.getY(i) > 0)
    assert.equal(ash.count, 0)
    effect.update(coal(11, 0.25), 0, 1)
    assert.ok(ash.count > 0)
    assert.equal(ash.instanceColor, colors)
    effect.update(null, 0, 1)
    for (const mesh of [smoke, ash]) {
      assert.equal(mesh.count, 0)
      assert.equal(mesh.visible, false)
    }
  }
})

test('the puff starts at contact, drifts behind the team and sheds ash from both heads only on recovery', () => {
  const scene = new Group()
  const hero = { santaHead: new Group(), deerHead: new Group() }
  const cloud = createCoalSmoke(scene, null, hero)
  const [smoke, ash] = scene.children
  const matrix = new Matrix4()
  const position = (mesh, i = 0) => {
    mesh.getMatrixAt(i, matrix)
    assert.ok(matrix.elements.every(Number.isFinite))
    return new Vector3().setFromMatrixPosition(matrix)
  }
  for (const scale of [1, 0.46]) {
    const center = -4 * scale
    hero.santaHead.position.set(center - 0.56 * scale, 0.25, 0)
    hero.deerHead.position.set(center + scale, 0.19, 0)
    const update = (effect) => cloud.update(effect, center, scale)
    update(null)
    assert.ok(!smoke.visible && !ash.visible)
    cloud.impact({ x: 1.15, y: 0.5 })
    update(coal(0))
    assert.ok(smoke.visible && !ash.visible)
    const start = position(smoke)
    assert.ok(Math.abs(start.x - center - 1.15 * scale) < 0.1)
    assert.ok(Math.abs(start.y - 0.5) < 0.1)
    update(coal(2.5))
    assert.ok(position(smoke).x < center)
    assert.ok(!ash.visible)
    update(coal(11, 0.19))
    assert.ok(ash.visible)
    const spots = Array.from({ length: ash.count }, (_, i) => position(ash, i).x)
    assert.ok(spots.some((x) => x < center) && spots.some((x) => x > center))
    update(coal(11, 0.19))
    assert.deepEqual(
      spots,
      Array.from({ length: ash.count }, (_, i) => position(ash, i).x),
    )
    cloud.update(coal(11, 0.19), center + 2.5, scale)
    for (const [i, x] of spots.entries()) assert.ok(Math.abs(position(ash, i).x - x - 2.5) < 1e-5)
    update(coal(14.5, 1))
    assert.ok(!smoke.visible && !ash.visible)
    update(null)
    update(coal(1.6))
    assert.ok(!smoke.visible && !ash.visible)
  }
})

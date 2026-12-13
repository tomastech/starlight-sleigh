import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { createHero } from './hero.js'
import { projectRunner } from './world.js'

test('the trail begins on the visible gold runner cap and follows its pitch', () => {
  const hero = createHero()
  const near = hero.runners.find((tip) => tip.position.z > 0)
  const hull = near.parent.children.find((part) => part.isMesh)
  hull.geometry.computeBoundingBox()
  assert.ok(
    Math.abs(near.position.x - hull.geometry.boundingBox.min.x) < 0.1,
    'tip must reach the end cap',
  )
  const camera = new PerspectiveCamera(40, 1, 0.1, 135)
  for (const [w, h, pitch, scale, boost, direction] of [
    [1440, 868, 0.07, 1.196, 99, -1],
    [391, 849, 0.41, 0.13, 0.12, 1],
    [1311, 767, -0.5, 0.274, 0.72, -1],
  ]) {
    camera.aspect = w / h
    camera.position.set(0.06, pitch, 20)
    camera.fov = boost < 1 ? 43 : 40
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    hero.group.position.set(-1.3, 0.3, 0)
    hero.group.rotation.set(0.065, -0.19, pitch, 'ZXY')
    hero.group.scale.setScalar(scale)
    hero.update(1.63, 1 / 60, { idle: boost > 1, boost, vy: pitch * 15 })
    hero.group.updateMatrixWorld(true)
    const tip = near.getWorldPosition(new Vector3()).project(camera)
    const trail = projectRunner(hero.runners, camera, w, h)
    assert.ok(Math.abs(trail.x - ((1 + tip.x) * w) / 2) < 0.01)
    assert.ok(Math.abs(trail.y - ((1 - tip.y) * h) / 2) < 0.01)
    assert.ok(Number.isFinite(trail.slope))
    assert.equal(Math.sign(trail.slope), direction)
  }
})

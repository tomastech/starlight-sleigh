import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { createHero } from './hero.js'

test('the reindeer pulls against coal, shakes it free and returns to the same stride', () => {
  const hero = createHero()
  const head = hero.deerHead
  const chest = head.parent
  for (let frame = 0; frame < 64; frame++) hero.update(frame / 60, 1 / 60, { idle: false })
  const coal = (level, recovery = 0) => ({ kind: 'coal', travel: 9, level, recovery })
  function pose(modifier, reduce = false) {
    hero.update(64 / 60, 0, { idle: false, modifier, reduce })
    hero.group.updateMatrixWorld(true)
    return {
      reach: chest.position.x,
      pitch: head.rotation.z,
      turn: head.rotation.y,
      height: head.getWorldPosition(new Vector3()).y,
      steps: hero.hooves.map((hoof) => chest.worldToLocal(hoof.getWorldPosition(new Vector3()))),
    }
  }
  const gallop = pose()
  const effort = pose(coal(1))
  assert.ok(effort.reach > gallop.reach && effort.height < gallop.height)
  assert.ok(effort.pitch < gallop.pitch)
  for (const [i, step] of effort.steps.entries()) assert.ok(step.distanceTo(gallop.steps[i]) > 0.01)
  const shake = pose(coal(0.68, 0.275))
  assert.deepEqual(pose(coal(0.68, 0.275)), shake)
  const flick = pose(coal(0.38, 0.45))
  assert.ok(shake.turn < gallop.turn && flick.turn > gallop.turn)
  assert.ok(flick.pitch > shake.pitch)
  const leap = pose(coal(0.08, 0.71))
  assert.ok(leap.height > gallop.height && leap.pitch > gallop.pitch)
  assert.deepEqual(pose(coal(0, 1)), gallop)
  assert.deepEqual(pose(coal(0.68, 0.275), true), pose(null, true))
})

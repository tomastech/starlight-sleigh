import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { createHero } from './hero.js'

test('a tap during the title dip picks up the moving team without snapping to a new pose', () => {
  const hero = createHero()
  const kitten = hero.group.getObjectByName('Charcoal')
  const seat = kitten.position.y
  for (let frame = 0; frame <= 288; frame++) hero.update(frame / 60, 1 / 60)
  const moving = [kitten, ...hero.hooves, ...hero.runners]
  const positions = moving.map((part) => part.getWorldPosition(new Vector3()))
  assert.ok(kitten.position.y > seat + 0.8)
  hero.update(4.8, 0, { idle: false, boost: 0, vy: 6, reset: true })
  moving.forEach((part, i) => {
    assert.ok(part.getWorldPosition(new Vector3()).distanceTo(positions[i]) < 0.001)
  })
  for (let frame = 1; frame <= 18; frame++) {
    hero.update(4.8 + frame / 60, 1 / 60, { idle: false, boost: frame / 60, vy: 6 - frame * 0.32 })
  }
  assert.ok(Math.abs(kitten.position.y - seat) < 0.06)
})

test('the team celebrates a pickup, braces on landing and recovers on a retry', () => {
  const hero = createHero()
  const mouth = hero.group.getObjectByName('Santa smile')
  const compass = hero.group.getObjectByName('North Star')
  const glints = hero.group.getObjectByName('Sleigh starlight')
  const faces = []
  hero.group.traverse((o) => {
    if (o.morphTargetInfluences) faces.push(o.morphTargetInfluences)
  })
  assert.ok(faces.length > 0)
  const width = mouth.scale.x
  let t = 0
  function act(state, frames = 20) {
    for (let i = 0; i < frames; i++) {
      t += 1 / 60
      hero.update(t, 1 / 60, { idle: false, ...state })
      for (const weights of faces) {
        assert.ok(weights.every((w) => w >= 0 && w <= 1))
        assert.ok(weights.reduce((a, b) => a + b, 0) <= 1.00001)
      }
    }
  }
  act({ collect: 0.8 })
  assert.ok(mouth.scale.x > width)
  assert.ok(faces.every((weights) => weights[0] > 0.9))
  assert.ok(glints.visible)
  act({ modifier: { kind: 'coal', travel: 0.54, level: 0.15 }, surge: true })
  assert.ok(faces.every((weights) => weights[1] > 0.9))
  act({ modifier: { kind: 'candy', travel: 0.54, level: 0.15 } })
  assert.ok(faces.every((weights) => weights[0] > 0.9))
  act({ crash: true, surge: true, vy: -8 })
  assert.ok(mouth.scale.x < width)
  assert.ok(faces.every((weights) => weights[1] > 0.9))
  assert.ok(!glints.visible)
  act({ reset: true, reduce: true, vy: 6, boost: 0 }, 1)
  assert.equal(compass.rotation.z, 0)
  assert.ok(!glints.visible)
  assert.equal(mouth.scale.x, width)
  assert.ok(faces.every((weights) => weights.every((w) => w === 0)))
})

function inspectSkin(mesh, probes) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes
  const { bones } = mesh.skeleton
  assert.equal(skinWeight.count, position.count)
  assert.equal(skinIndex.count, position.count)
  for (let i = 0; i < position.count; i++) {
    let sum = 0
    for (let j = 0; j < skinWeight.itemSize; j++) {
      const weight = skinWeight.getComponent(i, j)
      assert.ok(weight >= 0 && weight <= 1, 'invalid skin weight')
      if (!weight) continue
      sum += weight
      const bone = bones[skinIndex.getComponent(i, j)]
      assert.ok(bone?.isBone, 'vertex references a missing bone')
      if (weight > (probes.get(bone)?.weight ?? 0)) probes.set(bone, { mesh, i, weight })
    }
    assert.ok(Math.abs(sum - 1) < 1e-5, 'skin weights must sum to one per vertex')
  }
}

function pose(hero, probes) {
  hero.group.updateMatrixWorld(true)
  hero.group.traverse((object) => {
    assert.ok(object.matrixWorld.elements.every(Number.isFinite), 'invalid world transform')
    if (object.isSkinnedMesh) object.skeleton.update()
  })
  return hero.hooves.map((hoof) => {
    let joint = hoof
    while (joint && !joint.isBone) joint = joint.parent
    const probe = probes.get(joint)
    assert.ok(probe?.weight > 0.01, 'each hoof must be driven by a bone that affects the skin')
    const vertex = probe.mesh.getVertexPosition(probe.i, new Vector3())
    assert.ok(Number.isFinite(vertex.lengthSq()), 'invalid deformed vertex')
    return vertex
  })
}

test('hero geometry stays finite and all four legs deform during idle and boosted flight', () => {
  const hero = createHero()
  const probes = new Map()
  hero.group.traverse((object) => {
    if (!object.isMesh) return
    const { position, color, normal } = object.geometry.attributes
    assert.ok(position.count > 0 && position.array.every(Number.isFinite))
    if (normal) assert.ok(normal.array.every(Number.isFinite))
    if (object.material.vertexColors) {
      assert.equal(color.count, position.count)
      assert.ok(color.array.every(Number.isFinite))
    }
    if (object.isSkinnedMesh) inspectSkin(object, probes)
  })
  assert.equal(hero.hooves.length, 4)
  let t = 0
  for (const idle of [true, false]) {
    let first
    const moved = new Set()
    for (let frame = 0; frame < 60; frame++) {
      t += 1 / 60
      const boost = (frame % 30) / 60
      if (idle) hero.update(t, 1 / 60)
      else hero.update(t, 1 / 60, { idle, boost, vy: 6 - 24 * boost, danger: 1, surge: frame > 30 })
      const current = pose(hero, probes)
      first ??= current
      current.forEach((v, i) => {
        if (v.distanceTo(first[i]) > 0.001) moved.add(i)
      })
    }
    assert.equal(moved.size, hero.hooves.length, idle ? 'idle gallop' : 'boosted gallop')
  }
})

test('the hat flexes from its fixed brim and stays tucked into the pom-pom', () => {
  const hero = createHero()
  const cap = hero.group.getObjectByName('Santa hat')
  const [base, tip] = cap.skeleton.bones
  const pom = tip.children.find((child) => child.isMesh)
  pom.geometry.computeBoundingSphere()
  const { center, radius } = pom.geometry.boundingSphere
  const point = new Vector3()
  const pinned = cap.geometry.attributes.skinWeight
  const hem = [],
    end = []
  for (let i = 0; i < pinned.count; i++) {
    if (pinned.getX(i) === 1) hem.push(i)
    if (pinned.getY(i) === 1) end.push(i)
  }
  assert.ok(hem.length && end.length)
  const rest = new Vector3()
  let motion = 0
  for (let frame = 0; frame < 100; frame++) {
    const t = frame / 60
    hero.update(t, 1 / 60, frame < 50 ? {} : { idle: false, boost: (frame - 50) / 60, vy: 6 })
    hero.group.updateMatrixWorld(true)
    cap.skeleton.update()
    motion = Math.max(motion, Math.abs(tip.rotation.z - base.rotation.z))
    for (let i = 0; i < hem.length; i += 17) {
      cap.getVertexPosition(hem[i], point)
      rest.fromBufferAttribute(cap.geometry.attributes.position, hem[i])
      assert.ok(point.distanceTo(rest) < 1e-5, 'brim slipped')
    }
    for (let i = 0; i < end.length; i += 7) {
      cap.getVertexPosition(end[i], point)
      cap.localToWorld(point)
      pom.worldToLocal(point)
      assert.ok(point.distanceTo(center) < radius, 'exposed hat seam')
    }
  }
  assert.ok(motion > 0.1, 'the hat tip never moved')
})

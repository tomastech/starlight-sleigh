import assert from 'node:assert/strict'
import test from 'node:test'
import { createHero } from './hero.js'

function crew() {
  const hero = createHero()
  const cats = ['Charcoal', 'Marmalade', 'Tabby'].map((name) => hero.group.getObjectByName(name))
  const seats = cats.map((cat) => cat.position.clone())
  let t = 0
  function step(dt, state) {
    t += dt
    hero.update(t, dt, { idle: false, ...state })
    return cats.map((cat, i) => cat.position.y - seats[i].y)
  }
  return { cats, seats, step }
}

test('kittens float at different heights, compress on landing and rebound after a boost', () => {
  const { cats, step } = crew()
  for (const fps of [30, 60]) {
    const dt = 1 / fps
    step(0, { reset: true })
    for (let frame = 0; frame < fps / 2; frame++) step(dt, { vy: -9 })
    const [high, middle, low] = step(0, { vy: -9 })
    assert.ok(high > middle && middle > low && low > 0.5)
    assert.deepEqual(step(0, { vy: 6, boost: 0 }), [high, middle, low])
    const contact = new Map(),
      bounce = new Set()
    for (let frame = 0; frame < fps; frame++) {
      const heights = step(dt, { vy: 6, boost: (frame * dt) % 0.25 })
      for (const [i, height] of heights.entries()) {
        assert.ok(height > -0.1 && height < 1.3)
        if (height < 0 && cats[i].scale.y < 1 && !contact.has(i)) contact.set(i, frame)
        if (height > 0.01 && contact.has(i)) bounce.add(i)
      }
    }
    assert.equal(contact.size, 3)
    assert.ok(contact.get(0) < contact.get(1))
    assert.equal(bounce.size, 3)
    assert.ok(step(0, { vy: 6 }).every((h) => Math.abs(h) < 0.001))
  }
})

test('a retry or reduced motion clears kitten lift and accumulated velocity', () => {
  const { cats, seats, step } = crew()
  for (const mode of [{ reset: true }, { reduce: true }]) {
    assert.ok(step(0.1, { vy: -9 }).every((h) => h > 0))
    step(0, { vy: -9, ...mode })
    step(1 / 60, { vy: 6, boost: 0 })
    for (const [i, cat] of cats.entries()) {
      assert.deepEqual(cat.position, seats[i])
      assert.equal(cat.scale.y, 1)
      assert.equal(Math.abs(cat.rotation.z), 0)
    }
  }
})

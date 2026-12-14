import assert from 'node:assert/strict'
import test from 'node:test'
import { Flight, snowLine } from '@sleigh/util'
import { landing } from './fall.js'

test('the team rebounds from either lip, clears the stack and compresses on contact', () => {
  for (const sign of [-1, 1]) {
    const f = new Flight()
    const gate = f.gates[0]
    gate.x = 0.6
    f.y = sign * gate.half
    f.vy = sign * 5
    f.step(1 / 120)
    const { landAt } = f.impact
    for (const scale of [0.43, 1]) {
      const hit = landing(f, 0, scale, false)
      assert.equal(hit.y, f.altitude)
      assert.ok(Math.abs(hit.x) < 0.001)
      const bend = landing(f, 0.2, scale, false)
      assert.ok(sign * (bend.y - hit.y) < 0)
      assert.ok(bend.slip > 0)
      const contact = landing(f, landAt, scale, false)
      assert.equal(contact.landed, 0)
      assert.ok(contact.x + 1.24 * scale < (gate.x - 0.67) * scale)
      const squash = landing(f, landAt + 0.045, scale, false)
      assert.ok(squash.jolt > 0.99)
      const settled = landing(f, landAt + 2, scale, false)
      assert.ok(Math.abs(settled.y - snowLine) < 0.2)
      assert.ok(settled.jolt === 0 && settled.shake < 0.0001)
      assert.equal(settled.landingX, contact.landingX)
      const reduced = landing(f, landAt * 0.52, scale, true)
      assert.ok(!reduced.yaw && !reduced.roll && !reduced.shake && !reduced.slip)
    }
  }
})

test('a fall from the sky limit clears a nearby chimney through the whole skid', () => {
  const f = new Flight()
  f.gates[0].x = 2.42
  f.y = 6.4
  f.step(1 / 120)
  assert.equal(f.impact.kind, 'sky')
  assert.equal(f.impact.gate, null)
  for (const scale of [0.46, 1]) {
    for (let frame = 0; frame < 100; frame++) {
      const { x } = landing(f, frame / 60, scale, false)
      assert.ok(x + 1.3 * scale < (f.gates[0].x - 0.67) * scale)
    }
  }
})

test('snow contact starts a skid immediately and keeps the drift fixed', () => {
  const f = new Flight()
  f.y = snowLine
  f.step(1 / 120)
  const hit = landing(f, 0, 1, false)
  const skid = landing(f, 0.25, 1, false)
  assert.equal(hit.landed, 0)
  assert.ok(skid.x > hit.x)
  assert.equal(hit.landingX, skid.landingX)
})

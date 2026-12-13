import assert from 'node:assert/strict'
import test from 'node:test'
import { crossing, leg, route, wrappedX } from './route.js'

test('each sky holds at its stop and blends into the next, including the return', () => {
  for (const [i, place] of route.entries()) {
    const next = route[(i + 1) % route.length]
    const start = i * leg
    const weights = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map((fraction) => {
      const current = crossing(start + fraction * leg)
      if (fraction === 1) {
        assert.equal(current.from, next)
        assert.equal(current.blend, 0)
        return 1
      }
      assert.equal(current.from, place)
      assert.equal(current.to, next)
      return current.blend
    })
    assert.deepEqual(weights.slice(0, 2), [0, 0])
    assert.ok(weights[2] > 0 && weights[2] < 0.5)
    assert.equal(weights[3], 0.5)
    assert.ok(weights[4] > 0.5 && weights[4] < 1)
    assert.deepEqual(weights.slice(-2), [1, 1])
  }
})

test('the last roofs and first roofs stay together across the loop at every depth', () => {
  const lap = route.length * leg
  for (const span of [12, 18, 24, 30, 36, 48]) {
    const width = span * route.length
    const position = (x, distance) => wrappedX(x - crossing(distance).progress * span, width)
    for (const x of [width - 6, 6]) {
      const step = position(x, lap + 0.01) - position(x, lap - 0.01)
      assert.ok(Math.abs(step + (0.02 * span) / leg) < 1e-9)
      assert.equal(position(x, lap * 10), position(x, 0))
    }
    assert.equal(position(6, lap) - position(width - 6, lap), 12)
  }
})

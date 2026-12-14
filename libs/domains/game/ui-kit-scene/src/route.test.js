import assert from 'node:assert/strict'
import test from 'node:test'
import { crossing, leg, route, wrappedX } from './route.js'
import { flightPoint } from './globe.js'

test('the globe visits the Riviera and all requested cities at their scenery stops', () => {
  assert.equal(route[0].name, 'Cagnes-sur-Mer')
  const required = {
    'Cagnes-sur-Mer': 'France',
    Edinburgh: 'Scotland',
    Obeliai: 'Lithuania',
    'New York': 'USA',
    Melbourne: 'Australia',
    Zurich: 'Switzerland',
    Shanghai: 'China',
    'Mexico City': 'Mexico',
  }
  for (const [city, country] of Object.entries(required)) {
    const matches = route.filter((stop) => stop.name === city)
    assert.equal(matches.length, 1)
    assert.equal(matches[0].country, country)
    assert.ok(matches[0].landmark)
  }
  for (const [i, { lat, lon }] of route.entries()) {
    const point = flightPoint(crossing(i * leg).progress)
    assert.ok(Math.abs((Math.asin(point.y) * 180) / Math.PI - lat) < 1e-8)
    assert.ok(Math.abs((Math.atan2(point.z, point.x) * 180) / Math.PI - lon) < 1e-8)
    const next = flightPoint(i + 1)
    const angle = point.angleTo(next)
    assert.ok(angle > 0 && angle < Math.PI / 2)
    for (const f of [0.15, 0.5, 0.95]) {
      const current = flightPoint(i + f)
      assert.ok(Math.abs(point.angleTo(current) - angle * f) < 1e-8)
      assert.ok(Math.abs(current.length() - 1) < 1e-9)
      assert.ok(current.distanceTo(flightPoint(i + f - route.length)) < 1e-9)
    }
  }
})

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

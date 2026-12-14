import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { christmasStar, gingerbread, snowflake } from './collectibles.js'

function measure(make) {
  const bounds = new Box3()
  const point = new Vector3()
  const tips = new Set()
  let radius = 0
  make((geometry, _color, x = 0, y = 0, z = 0) => {
    const { position, normal } = geometry.attributes
    assert.equal(position.count, normal.count)
    if (geometry.index) assert.ok(geometry.index.array.every((i) => i < position.count))
    for (let i = 0; i < position.count; i++) {
      assert.ok(Math.abs(point.fromBufferAttribute(normal, i).length() - 1) < 1e-5)
      point.fromBufferAttribute(position, i)
      point.x += x
      point.y += y
      point.z += z
      bounds.expandByPoint(point)
      radius = Math.max(radius, point.length())
      if (Math.hypot(point.x, point.y) > 0.5)
        tips.add(Math.round((Math.atan2(point.x, point.y) * 180) / Math.PI))
    }
    geometry.dispose()
  })
  return { size: bounds.getSize(new Vector3()), radius, tips }
}

test('new pickups have depth, a readable front silhouette and room to turn in the opening', () => {
  for (const make of [christmasStar, gingerbread, snowflake]) {
    const { size, radius } = measure(make)
    assert.ok(size.x > 0.8 && size.y > 0.8 && size.z > 0.15)
    assert.ok(radius < 0.55)
  }
})

test('the five-point star and six-branched snowflake have distinct silhouettes', () => {
  assert.equal(measure(christmasStar).tips.size, 5)
  assert.equal(measure(snowflake).tips.size, 6)
})

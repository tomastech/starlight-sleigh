import test from 'node:test'
import assert from 'node:assert/strict'
import { noiseField } from './clouds.js'
import { flurry } from './turbo.js'

test('neighboring fog samples stay continuous across both wrapping texture edges', () => {
  const field = noiseField()
  const { data, width, height } = field.image
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const redIndex = ((y + 53) % height) * width + ((x + 37) % width)
      assert.equal(data[2 * (y * width + x) + 1], data[2 * redIndex])
    }
  }
  field.dispose()
})

test('snow streams out from a clear center and holds its position on pause', () => {
  function sample(t, w, h) {
    const lines = []
    let head
    const canvas = {
      save() {},
      restore() {},
      beginPath() {},
      stroke() {},
      moveTo(x, y) {
        head = [x, y]
      },
      lineTo(x, y) {
        lines.push([...head, x, y, this.globalAlpha])
      },
    }
    flurry(canvas, () => {}, t, w, h, 1, 0.57)
    return lines
  }
  for (const [w, h] of [
    [1440, 810],
    [390, 844],
  ]) {
    const lines = sample(4.5, w, h)
    assert.ok(lines.length > 80)
    const radius = (x, y) => Math.hypot(x / w - 0.66, y / h - 0.43)
    for (const [x, y, a, b, alpha] of lines) {
      assert.ok(radius(x, y) > radius(a, b))
      assert.ok(radius(a, b) > 0.09)
      assert.ok(alpha > 0 && alpha <= 0.75)
    }
    assert.deepEqual(lines, sample(4.5, w, h))
    assert.notDeepEqual(lines, sample(4.6, w, h))
  }
})

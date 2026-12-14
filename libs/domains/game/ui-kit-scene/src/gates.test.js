import assert from 'node:assert/strict'
import test from 'node:test'
import { gateResponse } from './gates.js'

const gate = { index: 4, x: 1.52 }
const ice = { gate, side: 1, x: 0.85 }
const chimney = { ...ice, side: -1 }
const quiet = gateResponse(gate, { impact: null })

test('only the struck gate piece recoils, reverses and settles', () => {
  for (const scale of [0.42, 1]) {
    const state = { age: 0.07, impact: ice, scale }
    const top = gateResponse(gate, state)
    assert.ok(top.lift > 0 && top.rock > 0)
    assert.equal(top.vent, 0)
    assert.equal(top.shift, 0)
    const bottom = gateResponse(gate, { ...state, impact: chimney })
    assert.ok(bottom.shift > 0 && bottom.vent > 0)
    assert.equal(bottom.lift, 0)
    assert.equal(bottom.rock, 0)
    const rebound = gateResponse(gate, { ...state, age: 0.21 })
    assert.ok(rebound.lift < 0 && -rebound.lift < top.lift)
    assert.deepEqual(gateResponse(gate, { ...state, age: 2 }), quiet)
    assert.deepEqual(gateResponse(gate, { ...state, reduce: true }), quiet)
    assert.deepEqual(gateResponse(gate, { ...state, impact: { gate: null } }), quiet)
  }
})

test('a delayed ripple moves neighboring ornaments without displacing their supports', () => {
  const state = { age: 0.23, impact: chimney, scale: 1 }
  const neighbor = { index: 5, x: 9.42 }
  assert.deepEqual(gateResponse(neighbor, { ...state, age: 0.05 }), quiet)
  const echo = gateResponse(neighbor, state)
  assert.ok(echo.swing > 0 && echo.flare > 0)
  assert.equal(echo.shift, 0)
  assert.equal(echo.lift, 0)
  assert.equal(echo.vent, 0)
  assert.deepEqual(gateResponse({ index: 6 }, state), quiet)
})

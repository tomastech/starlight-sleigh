import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Flight, flightScale } from './flight.js'

export function replay(tape, orientation) {
  const { name, taps, events } = tape
  assert.ok(['portrait', 'landscape'].includes(orientation))
  const side = orientation === 'portrait' ? 0 : 1
  const label = name + ' ' + orientation
  const end = events.at(-1)?.[side]
  assert.equal(events.at(-1)?.[2], 'crash', label + ' needs a final crash')
  assert.ok(Number.isSafeInteger(end) && end > 0 && end <= 120 * 3600, label + ' invalid last tick')
  assert.equal(taps[0], 0)
  assert.ok(
    taps.every((n, i) => Number.isInteger(n) && n < end && (!i || n > taps[i - 1])),
    label + ' invalid taps',
  )
  let seed = tape.seed
  assert.ok(Number.isInteger(seed))
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const scale = flightScale(side ? 874 / 402 : 402 / 874)
  let tick = 0
  let index = 0
  const flight = new Flight((action) => {
    if (action === 'boost' || action === 'toss') return
    const event = events[index++]
    const observed = [tick, action, flight.score]
    const expected = event && [event[side], event[2], event[3]]
    assert.deepEqual(
      observed,
      expected,
      label + ' event ' + index + ' expected ' + expected + ' got ' + observed,
    )
  }, next)
  const controls = new Set(taps)
  while (tick < end && !flight.crashed) {
    if (controls.has(tick)) flight.flap()
    tick++
    flight.step(1 / 120, scale)
  }
  assert.equal(index, events.length, label + ' missing event ' + events[index])
  assert.ok(flight.crashed, label + ' still flying at ' + end)
  return { name, orientation, events: index, tick, score: flight.score }
}

if (import.meta.main) {
  const tapes = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  assert.ok(Array.isArray(tapes) && tapes.length > 0, 'Supply at least one recorded flight')
  const results = tapes.flatMap((tape) => ['portrait', 'landscape'].map((side) => replay(tape, side)))
  console.log(JSON.stringify(results))
}

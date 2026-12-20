import assert from 'node:assert/strict'
import test from 'node:test'
import { pacing } from './pacing.mjs'

const flight = (fps, seconds) => (1000 / fps + '\n').repeat(fps * seconds)

test('a complete 60 fps run meets the proposed pacing thresholds', () => {
  const result = pacing(flight(60, 1200))
  assert.deepEqual(
    result.minutes.map((m) => m.fps),
    Array(20).fill(60),
  )
  assert.deepEqual(result.flags, [])
  assert.equal(result.frames, 72000)
})

test('a fast start cannot offset one slow minute or a long stall', () => {
  const result = pacing(flight(120, 1140) + flight(25, 60) + '140\n', 120)
  assert.ok(result.averageFps > 60)
  assert.equal(result.minutes[19].fps, 25)
  assert.equal(result.over110Ms, 1)
  assert.equal(result.worstMs, 140)
  assert.equal(result.p99Ms, 1000 / 25)
  assert.ok(result.flags.some((message) => message.includes('59 fps')))
  assert.ok(result.flags.some((message) => message.includes('percentile')))
  assert.ok(result.flags.some((message) => message.includes('stall')))
})

test('a late presentation belongs to the minute in which it appeared', () => {
  const result = pacing('20\n'.repeat(2999) + '30\n' + '10\n' + '20\n'.repeat(2999))
  assert.deepEqual(
    result.minutes.map((m) => m.fps),
    [2999 / 60, 3001 / 60],
  )
})

test('high refresh cannot mask late stutter at the same average fps', () => {
  const result = pacing(flight(60, 1140) + flight(120, 20) + flight(30, 40), 120)
  assert.equal(result.minutes[19].fps, 60)
  assert.ok(result.p95Ms < 18)
  assert.ok(result.minutes[19].p95Ms > 33)
  assert.ok(result.flags.some((message) => message.includes('percentile')))
})

test('a trace faster than the selected display is suspect', () => {
  const fast = flight(120, 1200)
  assert.deepEqual(pacing(fast, 120).flags, [])
  assert.ok(pacing(fast, 60).flags.some((message) => message.includes('refresh rate')))
  assert.ok(pacing(flight(200, 1200), 120).flags.some((message) => message.includes('refresh rate')))
  assert.throws(() => pacing(fast, 0), /display/)
})

test('a partial recording and invalid intervals cannot produce a clean result', () => {
  assert.ok(pacing(flight(60, 1199)).flags.length)
  for (const sample of ['', '0', '-1', '60000', 'NaN', '17\n\n16', 'time,ms', 'Infinity'])
    assert.throws(() => pacing(sample), /positive frame interval/)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { replay } from './replay.mjs'

const tape = { name: 'One tap', seed: 1, taps: [0], events: [[149, 149, 'crash', 0]] }

test('replays a single flap and detects the first incorrect timing or score', () => {
  assert.equal(replay(tape, 'portrait').tick, 149)
  assert.equal(replay(tape, 'landscape').score, 0)
  for (const event of [
    [149, 150, 'crash', 0],
    [149, 149, 'crash', 1],
  ]) {
    assert.throws(() => replay({ ...tape, events: [event] }, 'landscape'), /One tap landscape event 1/)
  }
  assert.throws(() => replay({ ...tape, taps: [0, 0] }, 'portrait'), /invalid taps/)
  assert.throws(() => replay({ ...tape, events: [] }, 'portrait'), /final crash/)
})

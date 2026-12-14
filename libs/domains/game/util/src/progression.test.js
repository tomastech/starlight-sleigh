import assert from 'node:assert/strict'
import test from 'node:test'
import { Flight } from './flight.js'
import { CONFIG } from './config.js'

const dt = 1 / 120
const rewards = { bell: 3, ornament: 5, snowflake: 7, gingerbread: 10, star: 15 }

function pilot(seed) {
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const log = { throws: [], hits: [], pickups: [], approaches: [], gatePoints: 0, surges: 0 }
  function record(event, item, points) {
    if (event === 'toss') log.throws.push({ index: item.index, kind: item.kind, time: flight.time })
    if (event === 'candy' || event === 'coal') log.hits.push(event)
    if (event === 'collect') log.pickups.push({ index: item.index, kind: item.pickup, points })
    if (event === 'pass') log.gatePoints += points
    if (event === 'surge') log.surges++
  }
  const flight = new Flight(record, random, { ...CONFIG, gravity: 0 })
  function fly(gates, catchThrows = false) {
    for (let i = 0; i < gates * 300 && flight.passed < gates && !flight.crashed; i++) {
      const target = flight.gates[flight.passed % flight.gates.length]
      const item = flight.toss
      flight.y = item && Math.abs(item.x) < 1.9 ? item.y + (catchThrows ? 0 : 1.25) : target.itemY
      flight.step(dt)
      if (flight.toss && !item) log.approaches.push(flight.toss.x)
    }
    assert.equal(flight.crashed, false)
    assert.equal(flight.passed, gates)
  }
  return { flight, fly, log }
}

test('independent flights vary the first visitor, spacing and windup without back-to-back coal on misses', () => {
  const starts = new Set()
  const gaps = new Set()
  const times = new Set()
  const lead = []
  for (const seed of [1, 1024, 1800, 2500, 6227]) {
    const run = pilot(seed)
    run.fly(93)
    const { throws, approaches, hits } = run.log
    const [first] = throws
    starts.add(first.index)
    times.add(first.time)
    lead.push(...approaches)
    assert.equal(first.kind, 'candy')
    assert.deepEqual(hits, [])
    assert.ok(throws.some((item) => item.kind === 'coal'))
    for (let i = 1; i < throws.length; i++) {
      const before = throws[i - 1]
      const current = throws[i]
      gaps.add(current.index - before.index)
      if (before.kind === 'coal') assert.equal(current.kind, 'candy')
    }
    assert.ok(throws.at(-1).index >= 85)
  }
  assert.deepEqual(starts, new Set([2, 3, 4]))
  assert.deepEqual(gaps, new Set([6, 7, 8]))
  assert.ok(times.size >= 3)
  assert.ok(Math.max(...lead) - Math.min(...lead) > 0.5)
})

test('interleaved flights keep their own shuffle and throw schedule', () => {
  const first = pilot(1)
  const other = pilot(1800)
  const replay = pilot(1)
  first.fly(8, true)
  other.fly(43, true)
  first.fly(43, true)
  replay.fly(43, true)
  assert.notDeepEqual(first.log.pickups, other.log.pickups)
  assert.notDeepEqual(first.log.throws, other.log.throws)
  assert.deepEqual(first.log, replay.log)
  const caught = first.log.throws.filter((item) => item.index < first.flight.passed - 1)
  assert.ok(first.log.hits.includes('coal'))
  assert.deepEqual(
    first.log.hits,
    caught.map((item) => item.kind),
  )
})

function checkBag(pickups, start, expected) {
  const counts = {}
  for (const { kind } of pickups.slice(start, start + 10)) counts[kind] = (counts[kind] ?? 0) + 1
  assert.deepEqual(counts, expected, 'bag starting at gate ' + start)
}

const firstBag = { bell: 4, ornament: 2, snowflake: 2, gingerbread: 1, star: 1 }

test('shuffled pickups grow more valuable by stage and each pays once, even during Surge', () => {
  for (const seed of [1, 1024, 1800]) {
    const run = pilot(seed)
    run.fly(93, true)
    const { flight, log } = run
    const { pickups } = log
    assert.equal(flight.collects, 93)
    assert.equal(flight.streak, 93)
    assert.equal(log.surges, 31)
    assert.equal(pickups.length, 93)
    assert.deepEqual(
      pickups.slice(0, 3).map((p) => p.kind),
      ['bell', 'bell', 'ornament'],
    )
    let score = log.gatePoints
    for (const [i, pickup] of pickups.entries()) {
      assert.equal(pickup.index, i)
      assert.equal(pickup.points, rewards[pickup.kind])
      score += pickup.points
    }
    assert.equal(flight.score, score)
    for (const [starts, mix] of [
      [[3, 13], firstBag],
      [[23, 33], { ...firstBag, bell: 3, snowflake: 3 }],
      [[43, 53, 63], { ...firstBag, bell: 2, snowflake: 3, gingerbread: 2 }],
      [[73, 83], { ...firstBag, bell: 1, snowflake: 3, gingerbread: 2, star: 2 }],
    ])
      for (const start of starts) checkBag(pickups, start, mix)
  }
})

test('retry replaces a pending coal throw and a partly used bag with a fresh opening', () => {
  const { flight, fly, log } = pilot(6227)
  const { pickups, throws } = log
  fly(5, true)
  assert.equal(flight.modifier.kind, 'candy')
  assert.equal(flight.nextThrow.kind, 'coal')
  const used = pickups.length
  const previous = throws.length
  flight.reset()
  assert.equal(flight.modifier, null)
  assert.equal(flight.score, 0)
  assert.equal(flight.collects, 0)
  fly(13)
  assert.equal(throws[previous].kind, 'candy')
  assert.ok([2, 3, 4].includes(throws[previous].index))
  assert.deepEqual(
    pickups.slice(used, used + 3).map((p) => p.kind),
    ['bell', 'bell', 'ornament'],
  )
  checkBag(pickups, used + 3, firstBag)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { snowLine } from '@sleigh/util'
import { flightJournal } from './journal.js'

function career(attempts = 0) {
  const flights = []
  const journal = flightJournal({
    attempts,
    treasures: [],
    begin() {},
    finish: (flight) => flights.push(flight),
  })
  journal.start()
  return { journal, flights }
}

test('medals require a cleared close call, a completed skim and a missed coal throw', () => {
  const { journal, flights } = career()
  const flight = { y: 0, vy: 5, streak: 6, passed: 6, score: 35 }
  journal.visit(2)
  journal.visit(2)
  journal.event('near', { near: true }, flight)
  journal.event('pass', { near: false }, flight)
  journal.event('pass', { near: true }, flight)
  journal.event('collect', { pickup: 'star' }, flight)
  journal.event('surge', null, flight)
  journal.event('candy', null, flight)
  journal.step({ y: 0, toss: { kind: 'coal', x: -1, index: 8 } })
  for (let i = 0; i < 10; i++)
    journal.step({ y: snowLine + 0.2, toss: { kind: 'coal', x: -3, index: 16 } })
  journal.step(flight)
  for (let i = 0; i < 10; i++) journal.step({ y: snowLine + 0.2 })
  journal.finish(flight)
  journal.finish(flight)
  assert.deepEqual(flights, [
    {
      score: 35,
      gates: 6,
      close: 1,
      streak: 6,
      skims: 1,
      dodges: 1,
      surges: 1,
      items: ['star', 'candy'],
      stops: [2],
      finds: [],
    },
  ])
})

test('empty early quits earn nothing, but a pickup before gate clearance still earns credit', () => {
  const { journal, flights } = career(9)
  journal.finish({ score: 0, passed: 0 })
  assert.equal(flights.length, 0)
  assert.equal(journal.unlocked, false)
  journal.start()
  journal.collect(0)
  journal.event('collect', { pickup: 'bell' }, { streak: 1 })
  journal.finish({ score: 3, passed: 0 })
  assert.equal(flights[0].score, 3)
  assert.deepEqual(flights[0].finds, [])
  assert.equal(journal.unlocked, true)
  journal.start()
  journal.visit(0)
  journal.collect(0)
  journal.collect(0)
  journal.finish({ score: 0, passed: 0, impact: {} })
  assert.deepEqual(flights[1].finds, [0])
  assert.equal(flights[1].streak, 0)
  assert.deepEqual(flights[1].items, [])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { createPassport } from './passport.js'

const route = [{ name: 'Zurich' }, { name: 'Kyoto' }]

test('a visit is independent of the year, the language, route order and concurrent tabs', async () => {
  const data = new Map([
    ['sleigh.season.2026', 'frozen'],
    ['sleigh.passport.v1.Zurich', 'bad'],
  ])
  const store = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) }
  const one = createPassport(store, route)
  const two = createPassport(store, route)
  assert.equal(one.count, 0)
  assert.equal(await one.visit({ name: 'unknown' }), false)
  assert.equal(await one.visit(route[0]), true)
  assert.equal(await one.visit(route[0]), false)
  const next = createPassport(store, [...route].reverse())
  assert.equal(next.count, 1)
  assert.equal(next.has(1), true)
  assert.equal(await two.visit(route[1]), true)
  one.refresh()
  assert.equal(one.count, 2)
  assert.equal(data.size, 3)
  assert.equal(data.get('sleigh.season.2026'), 'frozen')
  data.delete('sleigh.passport.v1.Kyoto')
  one.refresh()
  assert.equal(one.count, 1)
  assert.equal(await one.visit(route[1]), true)
  data.clear()
  one.refresh()
  assert.equal(one.count, 0)
})

test('blocked storage keeps earned stamps in memory while the game stays open', async () => {
  const blocked = () => {
    throw Error()
  }
  for (const store of [
    undefined,
    { getItem: blocked, setItem: blocked },
    { getItem: () => null, setItem: blocked },
  ]) {
    const passport = createPassport(store, route)
    assert.equal(await passport.visit(route[1]), true)
    passport.refresh()
    assert.equal(passport.saved, false)
    assert.equal(passport.count, 1)
    assert.equal(await passport.visit(route[1]), false)
  }
})

test('native stamps suppress duplicate awards and retry failed writes without touching browser storage', async () => {
  const visits = []
  const passport = createPassport(null, route, {
    stamps: [-1, 0, 0, 5, '1'],
    visit: async (index) => visits.push(index) > 1,
  })
  assert.equal(passport.count, 1)
  assert.equal(await passport.visit(route[0]), false)
  assert.equal(await passport.visit(route[1]), false)
  assert.equal(await passport.visit(route[1]), true)
  assert.equal(passport.count, 2)
  assert.deepEqual(visits, [1, 1])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar, cleanName, createSeason } from './season.js'

const early = calendar(new Date(2026, 9, 1))
const december = calendar(new Date(2026, 11, 12))
const christmas = calendar(new Date(2026, 11, 25))

function memory() {
  const records = new Map()
  return {
    records,
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
  }
}

test('the countdown rounds up through the last millisecond before local midnight', () => {
  assert.deepEqual(calendar(new Date(2026, 11, 23, 21, 56, 56)), {
    year: 2026,
    finale: false,
    days: 1,
    hours: 2,
    minutes: 3,
    seconds: 4,
    remaining: 93784000,
  })
  const last = calendar(new Date(2026, 11, 24, 23, 59, 59, 999))
  assert.equal(last.remaining, 1)
  assert.equal(last.seconds, 1)
  assert.equal(last.finale, false)
  assert.equal(christmas.finale, true)
  assert.equal(christmas.remaining, 0)
})

test('the finale lasts through December 31 and the next year starts a new competition', () => {
  const store = memory()
  const season = createSeason(store, december)
  season.submit(155)
  season.update(christmas)
  assert.equal(season.submit(201), false)
  const last = calendar(new Date(2026, 11, 31, 23, 59, 59, 999))
  assert.equal(last.finale, true)
  assert.equal(createSeason(store, last).best, 155)
  const next = calendar(new Date(2027, 0, 1))
  assert.equal(next.finale, false)
  assert.equal(next.year, 2027)
  const fresh = createSeason(store, next)
  assert.equal(fresh.best, 0)
  assert.equal(fresh.submit(7), true)
  assert.equal(createSeason(store, last).best, 155)
})

test('a configured countdown date takes effect at local midnight', () => {
  const config = { targetMonth: 6, targetDay: 3 }
  assert.equal(calendar(new Date(2026, 5, 2, 23, 59, 59), config).remaining, 1000)
  assert.equal(calendar(new Date(2026, 5, 3), config).finale, true)
})

test('preview calculates the eventual standings without affecting live scores or storage', () => {
  const store = memory()
  const season = createSeason(store, early)
  season.submit(98)
  const before = [...store.records]
  const live = season.board()
  const preview = season.board(true)
  assert.ok(season.result(true).rank > season.result().rank)
  assert.deepEqual(season.board(), live)
  assert.deepEqual([...store.records], before)
  assert.equal(season.submit(99), true)
  assert.deepEqual(
    season.board(true).filter((e) => !e.me),
    preview.filter((e) => !e.me),
  )
  season.update(christmas)
  assert.deepEqual(season.board(), season.board(true))
})

test('rivals progress with the season and cannot regress after a reload or clock rollback', () => {
  const store = memory()
  const season = createSeason(store, early)
  const scores = (clock) =>
    createSeason(memory(), clock)
      .board()
      .filter((e) => !e.me)
  const first = scores(early)
  const middle = scores(december)
  const final = scores(christmas)
  assert.ok(first.length >= 3)
  for (const { name, score } of first) {
    const later = middle.find((e) => e.name === name).score
    assert.ok(later >= score)
    assert.ok(final.find((e) => e.name === name).score >= later)
  }
  assert.ok(middle[0].score > first[0].score)
  assert.ok(final[0].score > middle[0].score)
  season.update(december)
  assert.deepEqual(
    season.board().filter((e) => !e.me),
    middle,
  )
  season.update(early)
  assert.deepEqual(
    createSeason(store, early)
      .board()
      .filter((e) => !e.me),
    middle,
  )
})

test('expanded local targets preserve previous bests and never submit a player score', async () => {
  const store = memory()
  const old = { name: 'Star Pilot', best: 159, rivals: [142, 107, 78, 57, 45, 33, 24, 14, 7] }
  store.setItem('sleigh.season.2026', JSON.stringify(old))
  const submissions = []
  const season = createSeason(store, december, { submit: (row) => submissions.push(row) })
  const [first, second, third] = season.board(true)
  assert.ok(first.score > 225 && first.score < 240)
  assert.ok(second.score > old.best)
  assert.deepEqual([third.me, third.name, third.score], [true, old.name, old.best])
  const saved = JSON.parse(store.getItem('sleigh.season.2026'))
  assert.equal(saved.best, old.best)
  assert.ok(saved.rivals.every((n, i) => n >= old.rivals[i]))
  await Promise.resolve()
  assert.deepEqual(submissions, [])
})

test('one local player wins ties and only valid personal bests persist', () => {
  const store = memory()
  const season = createSeason(store, december)
  const winning = season.board()[0].score
  for (const value of [-1, 0, NaN, 1.1, '12', Infinity, 1e15]) assert.equal(season.submit(value), false)
  assert.equal(season.submit(winning), true)
  assert.equal(season.submit(winning), false)
  assert.equal(season.submit(winning - 1), false)
  const next = createSeason(store, december)
  assert.equal(next.best, winning)
  assert.equal(next.result().rank, 1)
  assert.equal(next.result().title, 'North Star')
  const board = next.board()
  assert.equal(board.filter((e) => e.me).length, 1)
  board.forEach((row, i) => {
    assert.equal(row.rank, i + 1)
    if (i) assert.ok(row.score <= board[i - 1].score)
  })
})

test('player names support international characters, omit markup and survive reload', () => {
  const store = memory()
  const season = createSeason(store, december)
  assert.equal(cleanName("  Noe\u0308l O'Hara  "), "Noël O'Hara")
  assert.equal(cleanName('<>!😀'), 'You')
  assert.equal(cleanName({}), 'You')
  assert.equal(Array.from(cleanName('𐐀'.repeat(20))).length, 14)
  season.rename('Снег-雪')
  assert.equal(createSeason(store, december).result().name, 'Снег-雪')
  season.rename('<img src=x onerror=alert(1)>')
  assert.doesNotMatch(season.name, /[<>=()/]/)
  assert.equal(createSeason(store, december).name, season.name)
})

test('damaged or unavailable storage leaves local play available', () => {
  const store = memory()
  createSeason(store, early)
  const [key] = store.records.keys()
  for (const raw of ['{', 'null', '{"best":-5,"name":[],"rivals":[-2,"42"]}']) {
    store.setItem(key, raw)
    assert.deepEqual(createSeason(store, early).board(), createSeason(memory(), early).board())
  }
  const blocked = () => {
    throw new Error('Storage disabled')
  }
  const session = createSeason({ getItem: blocked, setItem: blocked }, december)
  assert.equal(session.saved, false)
  session.rename('Pine')
  assert.equal(session.submit(230), true)
  assert.equal(session.best, 230)
  assert.equal(session.result().name, 'Pine')
  assert.equal(session.saved, false)
})

test('the optional adapter receives only improved scores and cannot block local play', async () => {
  const published = []
  const adapter = {
    submit(row) {
      published.push(row)
      throw new Error('Offline')
    },
  }
  const season = createSeason(memory(), december, adapter)
  season.rename('Elvie')
  season.submit(99)
  season.submit(8)
  await Promise.resolve()
  assert.deepEqual(published, [season.result()])
  season.update(christmas)
  season.submit(140)
  await Promise.resolve()
  assert.equal(published.length, 1)
  assert.equal(season.best, 99)
  assert.equal(season.saved, true)
})

test('each adapter submission keeps the score and identity from that run', async () => {
  const rows = []
  const season = createSeason(memory(), december, { submit: (row) => rows.push(row) })
  season.rename('Ivy')
  season.submit(10)
  const first = season.result()
  season.submit(210)
  const second = season.result()
  season.rename('Snowy')
  await Promise.resolve()
  assert.deepEqual(rows, [first, second])
})

test('a different tab saving a run preserves the latest name and personal best', () => {
  const store = memory()
  const first = createSeason(store, december)
  const second = createSeason(store, december)
  first.rename('Spruce')
  second.submit(222)
  assert.equal(createSeason(store, december).name, 'Spruce')
  assert.equal(first.submit(33), false)
  const current = createSeason(store, december)
  assert.equal(current.name, 'Spruce')
  assert.equal(current.best, 222)
})

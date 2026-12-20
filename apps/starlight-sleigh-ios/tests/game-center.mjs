import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

function gameCenter() {
  const stamps = new Set()
  const attempts = []
  const awards = new Set()
  const century = new Set()
  let year = 2026
  let best = 0
  let player = null
  let consent = false
  return {
    attempts,
    awards,
    get best() {
      return best
    },
    changePlayer(next) {
      if (player !== next) consent = false
      player = next
    },
    share(enabled) {
      consent = Boolean(player && enabled)
    },
    newSeason() {
      year++
      best = 0
      consent = false
    },
    finish({ mode, score, stop }) {
      if (mode !== 'practice' && mode !== 'season') return
      if (Number.isInteger(stop) && stop >= 0 && stop < 20) {
        stamps.add(stop)
        if (stamps.size === 1) awards.add('First stamp')
        if (stamps.size === 20) awards.add('World tour')
      }
      if (mode !== 'season' || !Number.isInteger(score) || score < 1 || score >= 100000000) return
      best = Math.max(best, score)
      if (score >= 100) awards.add('Century')
      if (!consent || score > 999999) return
      const attempt = { year, score }
      if (score >= 100 && !century.has(player)) {
        century.add(player)
        attempt.award = 'Century'
      }
      attempts.push(attempt)
    },
  }
}

test('Friends stores the best while Game Center attempts every eligible score after consent', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema cron;
    create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
  `)
  for (const migration of ['20261213000000_friends.sql', '20261213172000_release_capacity.sql']) {
    const url = new URL('../../../supabase/migrations/' + migration, import.meta.url)
    const sql = await readFile(url, 'utf8')
    await db.exec(sql.replace('create extension if not exists pg_cron;', ''))
  }
  const host = '1'.repeat(32)
  const guest = '2'.repeat(32)
  async function friends(action, player, room = null, name = null, score = null) {
    return db.transaction(async (tx) => {
      await tx.exec('set local role anon')
      const { rows } = await tx.query('select public.sleigh_friends($1,$2,$3,$4,$5) as board', [
        action,
        player,
        room,
        name,
        score,
      ])
      return rows[0].board
    })
  }
  const game = gameCenter()
  const run = (score) => game.finish({ mode: 'season', score, name: 'Snow Pilot' })
  run(162)
  const { room } = await friends('create', host, null, 'Comet')
  assert.deepEqual(await friends('join', guest, room, 'Snow Pilot'), { error: 'invalid' })
  assert.deepEqual(await friends('join', guest, room, 'comet'), { error: 'taken' })
  const board = await friends('join', guest, room, 'Frost')
  assert.deepEqual(board.rows, [
    ['Comet', 0],
    ['Frost', 0],
  ])
  game.changePlayer('pilot')
  game.share(true)
  assert.deepEqual(game.attempts, [])
  for (const score of [15, 15, 8, 100, 103]) {
    run(score)
    const updated = await friends('score', guest, room, null, score)
    assert.deepEqual(updated.rows[0], ['Frost', Math.max(...game.attempts.map((a) => a.score))])
  }
  assert.equal(game.best, 162)
  assert.deepEqual(game.attempts, [
    { year: 2026, score: 15 },
    { year: 2026, score: 15 },
    { year: 2026, score: 8 },
    { year: 2026, score: 100, award: 'Century' },
    { year: 2026, score: 103 },
  ])
  assert.deepEqual(await friends('leave', guest, room), { left: true })
  assert.deepEqual((await friends('read', host, room)).rows, [['Comet', 0]])
  game.share(false)
  run(181)
  assert.equal(game.best, 181)
  assert.equal(game.attempts.length, 5)
})

test('lifetime stamps persist but each new season needs fresh Game Center consent', () => {
  const game = gameCenter()
  game.changePlayer('pilot')
  game.share(true)
  for (let stop = 0; stop < 19; stop++) game.finish({ mode: 'practice', score: 400, stop })
  game.finish({ mode: 'practice', score: 400, stop: 0 })
  game.finish({ mode: 'preview', score: 400, stop: 19 })
  assert.deepEqual([...game.awards], ['First stamp'])
  assert.equal(game.best, 0)
  assert.deepEqual(game.attempts, [])
  game.finish({ mode: 'season', score: 162, stop: 1 })
  game.newSeason()
  assert.equal(game.best, 0)
  game.finish({ mode: 'season', score: 101, stop: 19 })
  assert.deepEqual([...game.awards], ['First stamp', 'Century', 'World tour'])
  assert.equal(game.attempts.length, 1)
  game.share(true)
  game.finish({ mode: 'season', score: 100 })
  assert.deepEqual(game.attempts.at(-1), { year: 2027, score: 100 })
})

test('guest, switched accounts and invalid scores never trigger a later score attempt', () => {
  const game = gameCenter()
  const run = (score) => game.finish({ mode: 'season', score })
  game.share(true)
  run(20)
  game.changePlayer('pilot')
  run(30)
  game.share(true)
  game.share(false)
  run(100)
  game.share(true)
  game.changePlayer('second')
  run(200)
  game.share(true)
  for (const invalid of [-1, 0, 1.5, '100', NaN, Infinity, 100000000]) run(invalid)
  assert.equal(game.best, 200)
  run(1000000)
  assert.equal(game.best, 1000000)
  assert.deepEqual(game.attempts, [])
  run(999999)
  game.changePlayer(null)
  run(500)
  assert.deepEqual(game.attempts, [{ year: 2026, score: 999999, award: 'Century' }])
})

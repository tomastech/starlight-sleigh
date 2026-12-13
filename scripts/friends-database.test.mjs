import assert from 'node:assert/strict'
import test, { after, before, beforeEach } from 'node:test'
import { createFixture } from './friends-fixture.mjs'

const pilot = '1'.repeat(32)
const friend = '2'.repeat(32)
let db

before(async () => {
  db = await createFixture()
})
after(() => db?.close())
beforeEach(() =>
  db.exec(
    "delete from sleigh_private.rooms; update sleigh_private.capacity set next_credit = '-infinity'",
  ),
)

async function first(sql, args = []) {
  return (await db.query(sql, args)).rows[0]
}

async function rpc(action, player, room, name, score) {
  return db.transaction(async (tx) => {
    await tx.exec('set local role anon')
    const result = await tx.query('select public.sleigh_friends($1,$2,$3,$4,$5) as board', [
      action,
      player,
      room ?? null,
      name ?? null,
      score ?? null,
    ])
    return result.rows[0].board
  })
}

const create = () => rpc('create', pilot, null, 'Pilot')
const roomState = () => first('select xmin, members, expires from sleigh_private.rooms')

test('only the anonymous RPC exposes standings, without direct storage privileges', async () => {
  const { room } = await create()
  assert.match(room, /^[a-f0-9]{32}$/)
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const rights = await first(
      `select
      has_schema_privilege($1, 'sleigh_private', 'usage') as access,
      has_table_privilege($1, 'sleigh_private.rooms', 'select,insert,update,delete') as storage,
      has_table_privilege($1, 'sleigh_private.capacity', 'select,insert,update,delete') as capacity,
      has_function_privilege($1, 'public.sleigh_friends(text,text,text,text,integer)', 'execute') as rpc`,
      [role],
    )
    assert.deepEqual(rights, { access: false, storage: false, capacity: false, rpc: role === 'anon' })
  }
  const security = await first(`select bool_and(relrowsecurity) as enabled from pg_class
    where relnamespace = 'sleigh_private'::regnamespace and relkind = 'r'`)
  assert.ok(security.enabled)
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec('set local role anon; select * from sleigh_private.rooms')
    }),
    { code: '42501' },
  )
  const { members } = await roomState()
  assert.deepEqual(Object.values(members), [['Pilot', 0]])
  assert.ok(!JSON.stringify(members).includes(pilot))
  const second = await create()
  const salted = await first('select members from sleigh_private.rooms where id = $1', [second.room])
  assert.notDeepEqual(Object.keys(members), Object.keys(salted.members))
  const { room: other } = await rpc('create', friend, null, 'Pilot')
  assert.notEqual(other, room)
  assert.deepEqual(await rpc('read', pilot, other), { error: 'missing' })
  assert.deepEqual(await rpc('score', friend, room, null, 65), { error: 'missing' })
  assert.deepEqual(await rpc('leave', friend, room), { error: 'missing' })
  assert.deepEqual((await rpc('read', pilot, room)).rows, [['Pilot', 0]])
})

test('the RPC rejects malformed or extraneous fields without changing the board', async () => {
  const { room } = await create()
  const before = await roomState()
  for (const args of [
    [null, pilot, room],
    ['update', pilot, room],
    ['create', null, null, 'Pilot'],
    ['create', pilot, room, 'New'],
    ['create', pilot],
    ['create', pilot, null, 'New', 10],
    ['join', friend],
    ['join', friend, room, ''],
    ['join', friend, room, 'Pilot Name'],
    ['join', friend, room, 'Étoile'],
    ['join', friend, room, 'a'.repeat(13)],
    ['join', friend, room, 'Pilot\n'],
    ['join', friend, room, 'New', 10],
    ['join', friend, 'A'.repeat(32), 'New'],
    ['join', friend, 'x'.repeat(32), 'New'],
    ['read', pilot.slice(1), room],
    ['read', pilot, null],
    ['read', pilot, room + '0'],
    ['read', pilot, room, 'New'],
    ['read', pilot, room, null, 2],
    ['score', pilot, room],
    ['score', pilot, room, null, -1],
    ['score', pilot, room, null, 1000000],
    ['leave', pilot, room, 'New'],
  ]) {
    assert.deepEqual(await rpc(...args), { error: 'invalid' }, String(args[0]))
  }
  assert.deepEqual(await roomState(), before)
})

test('a join or improvement renews the idle window without refreshing the absolute deadline', async () => {
  const { room, expires } = await create()
  assert.deepEqual(await rpc('read', pilot, room), { room, expires, me: 'Pilot', rows: [['Pilot', 0]] })
  const { idle, lifetime } = await first(`select
    round(extract(epoch from expires - now()) / 3600)::integer as idle,
    round(extract(epoch from hard_stop - now()) / 3600)::integer as lifetime from sleigh_private.rooms`)
  assert.deepEqual([idle, lifetime], [720, 1440])
  await db.exec("update sleigh_private.rooms set expires = now() + interval '1 hour'")
  const joined = await rpc('join', friend, room, 'Comet')
  assert.ok(joined.expires >= expires)
  assert.deepEqual(joined.rows, [
    ['Comet', 0],
    ['Pilot', 0],
  ])
  assert.equal(joined.me, 'Comet')
  const { stop } = await first(`update sleigh_private.rooms
    set hard_stop = now() + interval '2 hours', expires = now() + interval '1 hour'
    returning floor(extract(epoch from hard_stop))::bigint as stop`)
  const best = await rpc('score', pilot, room, null, 55)
  assert.equal(best.expires, Number(stop))
  assert.deepEqual(best.rows, [
    ['Pilot', 55],
    ['Comet', 0],
  ])
  const before = await roomState()
  assert.deepEqual(await rpc('score', pilot, room, null, 55), best)
  assert.deepEqual(await rpc('score', pilot, room, null, 1), best)
  assert.deepEqual(await rpc('join', pilot, room, 'Pilot'), best)
  assert.deepEqual(await rpc('join', pilot, room, 'Other'), { error: 'invalid' })
  assert.deepEqual(await rpc('join', '3'.repeat(32), room, 'pIlOt'), { error: 'taken' })
  assert.deepEqual(await roomState(), before)
  assert.deepEqual(await rpc('leave', pilot, room), { left: true })
  assert.deepEqual(await rpc('read', pilot, room), { error: 'missing' })
  assert.deepEqual((await rpc('read', friend, room)).rows, [['Comet', 0]])
  assert.deepEqual((await roomState()).expires, before.expires)
  assert.deepEqual(await rpc('leave', friend, room), { left: true })
  assert.equal(await roomState(), undefined)
  assert.equal((await first('select rooms from sleigh_private.capacity')).rooms, 0)
})

test('all board updates and deletes qualify their rows for Supabase safe updates', async () => {
  const { rows } = await db.query(`select prosrc from pg_proc
    where oid in ('sleigh_private.release_rooms()'::regprocedure,
      'public.sleigh_friends(text,text,text,text,integer)'::regprocedure)`)
  assert.equal(rows.length, 2)
  const { command } = await first('select command from cron.job')
  for (const sql of [...rows.map((row) => row.prosrc), command]) {
    const writes = sql.match(/\b(?:update|delete from)\s+(?:sleigh_private|cron)\.[^;]+/gi)
    assert.ok(writes?.length)
    for (const write of writes) assert.match(write, /\bwhere\b/i)
  }
})

test('the last leave rolls back if the capacity counter cannot be decremented', async () => {
  const board = await create()
  await db.exec('update sleigh_private.capacity set rooms = 0')
  try {
    await assert.rejects(rpc('leave', pilot, board.room), /Invalid board count/)
    assert.deepEqual(await rpc('read', pilot, board.room), board)
  } finally {
    await db.exec('update sleigh_private.capacity set rooms = 1')
  }
  assert.deepEqual(await rpc('leave', pilot, board.room), { left: true })
  assert.equal((await first('select rooms from sleigh_private.capacity')).rooms, 0)
})

test('a full board stores only 16 best scores in a bounded row', async () => {
  const { room } = await rpc('create', pilot, null, 'ABCDEFGHIJKL')
  for (let i = 0; i < 16; i++) {
    const player = i === 0 ? pilot : i.toString(16).padStart(32, '0')
    if (i) await rpc('join', player, room, 'Player' + String(i).padStart(6, '0'))
    const board = await rpc('score', player, room, null, 999999)
    assert.equal(board.rows.length, i + 1)
    assert.equal(board.rows[i][1], 999999)
  }
  assert.deepEqual(await rpc('join', friend, room, 'Comet'), { error: 'full' })
  const { bytes } = await first('select pg_column_size(r) as bytes from sleigh_private.rooms r')
  assert.ok(bytes < 1600)
})

test('room and creation limits reject new boards without blocking existing players', async () => {
  const { room } = await create()
  await db.exec("update sleigh_private.capacity set next_credit = now() + interval '61 seconds'")
  assert.deepEqual(await create(), { error: 'busy' })
  await db.exec("update sleigh_private.capacity set rooms = 100000, next_credit = '-infinity'")
  assert.deepEqual(await create(), { error: 'busy' })
  assert.deepEqual((await rpc('read', pilot, room)).rows, [['Pilot', 0]])
  await db.exec('update sleigh_private.capacity set rooms = 1')
})

test('expired rooms reject access immediately and the hourly job removes only expired data', async () => {
  const idle = await create()
  const old = await create()
  const active = await create()
  await db.query('update sleigh_private.rooms set expires = now() where id = $1', [idle.room])
  await db.query('update sleigh_private.rooms set hard_stop = now(), expires = now() where id = $1', [
    old.room,
  ])
  for (const { room } of [idle, old]) {
    assert.deepEqual(await rpc('read', pilot, room), { error: 'expired' })
    assert.deepEqual(await rpc('score', pilot, room, null, 9), { error: 'expired' })
    assert.deepEqual(await rpc('join', friend, room, 'Comet'), { error: 'expired' })
    assert.deepEqual(await rpc('leave', pilot, room), { error: 'expired' })
  }
  const job = await first('select * from cron.job')
  assert.equal(job.schedule, '0 * * * *')
  await db.exec(`insert into cron.job_run_details values
    (1, now() - interval '25 hours'), (1, now()), (2, now() - interval '25 hours')`)
  await db.exec(job.command)
  const history = await db.query('select jobid::integer from cron.job_run_details order by jobid')
  assert.deepEqual(history.rows, [{ jobid: 1 }, { jobid: 2 }])
  assert.equal((await first('select rooms from sleigh_private.capacity')).rooms, 1)
  assert.equal((await first('select count(*)::integer as n from sleigh_private.rooms')).n, 1)
  assert.deepEqual(await rpc('read', pilot, active.room), active)
  assert.deepEqual(await rpc('join', friend, old.room, 'Comet'), { error: 'expired' })
})

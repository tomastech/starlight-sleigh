import assert from 'node:assert/strict'
import test from 'node:test'
import { createFriends, friendsAPI, inviteRoom } from './friends.js'

const room = '1'.repeat(32)
const board = (score = 0) => ({ room, me: 'Comet', rows: [['Comet', score]], expires: 1800000000 })
function memory() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

test('only an exact invite fragment selects a room and no local profile goes online', async () => {
  assert.equal(inviteRoom('#friends=' + room), room)
  for (const hash of [
    '?friends=' + room,
    '#friends=' + room + 'x',
    '#friends=abc',
    '#friends=' + room + '&name=Comet',
  ])
    assert.equal(inviteRoom(hash), null)
  const calls = []
  const friends = createFriends(memory(), async (params) => {
    calls.push(JSON.parse(JSON.stringify(params)))
    return board(params.p_score)
  })
  await friends.refresh()
  await friends.submit(100)
  for (const name of ['', 'A B', 'Ä', 123, null, 'Fly!', 'A'.repeat(13)])
    await assert.rejects(friends.enter(name), /invalid/)
  await assert.rejects(friends.enter('Comet', 'other'), /invalid/)
  assert.equal(calls.length, 0)
  await friends.enter('Comet', room)
  assert.match(calls[0].p_player, /^[0-9a-f]{32}$/)
  assert.deepEqual(calls, [
    { p_action: 'join', p_room: room, p_player: calls[0].p_player, p_name: 'Comet' },
  ])
  await Promise.all([friends.submit(2), friends.submit(9)])
  assert.deepEqual(calls[1], {
    p_action: 'score',
    p_room: room,
    p_player: calls[0].p_player,
    p_score: 9,
  })
  for (const score of [0, -1, 2, 9, 10.1, '11', 1000000, NaN]) await friends.submit(score)
  assert.equal(calls.length, 2)
})

test('the hosted API sends a POST to one fixed origin without cookies, referrer or redirects', async () => {
  const key = 'sb_publishable_' + 'X'.repeat(30)
  const page = 'https://example.org/play/#friends=' + room
  assert.equal(friendsAPI('preview', page), null)
  assert.equal(friendsAPI('', page), null)
  assert.equal(friendsAPI(key, 'http://example.org/'), null)
  assert.equal(friendsAPI(key, 'file:' + '/'.repeat(3) + 'game.html'), null)
  assert.equal(friendsAPI('sb_secret_' + 'X'.repeat(30), page), null)
  const api = friendsAPI(key, page, async (url, opts) => {
    assert.equal(url.href, 'https://getcbeszeovqnymbxssl.supabase.co/rest/v1/rpc/sleigh_friends')
    assert.equal(opts.headers.get('apikey'), key)
    assert.equal(opts.headers.get('content-type'), 'application/json')
    assert.equal(opts.credentials, 'omit')
    assert.equal(opts.referrerPolicy, 'no-referrer')
    assert.equal(opts.redirect, 'error')
    assert.equal(opts.method, 'POST')
    assert.equal(opts.cache, 'no-store')
    assert.deepEqual(JSON.parse(opts.body), { p_action: 'read' })
    return { ok: false }
  })
  await assert.rejects(api({ p_action: 'read' }), /offline/)
})

test('a pending best retries on refresh and reload keeps a time-limited membership', async () => {
  const store = memory()
  let online = false
  let calls = 0
  const rpc = async ({ p_action, p_score }) => {
    calls++
    if (p_action === 'leave') return { left: true }
    if (!online && p_action === 'score') throw Error('offline')
    return board(p_score)
  }
  const friends = createFriends(store, rpc)
  await friends.enter('Comet')
  await assert.rejects(friends.submit(18), /offline/)
  assert.equal(friends.pending, 18)
  online = true
  await friends.refresh()
  assert.equal(friends.pending, 0)
  assert.equal(friends.board.rows[0][1], 18)
  const saved = JSON.parse(store.getItem('sleigh.friends'))
  assert.deepEqual(saved, { room, player: saved.player, best: 18, until: saved.until })
  assert.ok(saved.until <= Date.now() + 60 * 86400000)
  const restored = createFriends(store, rpc)
  await restored.submit(17)
  assert.equal(calls, 3)
  await restored.leave()
  assert.equal(restored.room, undefined)
  await restored.submit(99)
  assert.equal(calls, 4)
  assert.equal(store.getItem('sleigh.friends'), undefined)
})

test('invalid responses and expired boards cannot replace a live session or publish further scores', async () => {
  const store = memory()
  store.setItem('sleigh.friends', '{')
  let result = board()
  const friends = createFriends(store, async () => result)
  await friends.enter('Comet', room)
  for (const invalid of [
    { room: '2'.repeat(32) },
    { rows: [['Comet', -1]] },
    {
      rows: [
        ['Comet', 4],
        ['comet', 2],
      ],
    },
    { rows: [['Snow', 7]], me: 'Snow' },
    { me: 'Other' },
    { expires: 0 },
  ]) {
    result = { ...board(), ...invalid }
    await assert.rejects(friends.refresh(), /invalid/)
    assert.deepEqual(friends.board, board())
  }
  result = { error: 'expired' }
  await assert.rejects(friends.refresh(), /expired/)
  assert.equal(friends.board, null)
  assert.equal(store.getItem('sleigh.friends'), undefined)
  await friends.submit(10)
})

test('a stale update cannot acknowledge an unsaved score or replace a higher best', async () => {
  let response = board()
  const friends = createFriends(memory(), async () => response)
  await friends.enter('Comet')
  await assert.rejects(friends.submit(18), /invalid/)
  assert.equal(friends.pending, 18)
  response = board(18)
  await friends.refresh()
  assert.equal(friends.pending, 0)
  response = board(5)
  await assert.rejects(friends.refresh(), /invalid/)
  await assert.rejects(friends.leave(), /invalid/)
  assert.deepEqual(friends.board, board(18))
})

test('storage failures keep a working session in memory', async () => {
  const friends = createFriends(undefined, async ({ p_score }) => board(p_score))
  await friends.enter('Comet')
  assert.equal(friends.saved, false)
  await friends.submit(4)
  assert.deepEqual(friends.board, board(4))
})

test('late responses cannot restore a departed player or erase a different membership', async () => {
  for (const replace of [false, true]) {
    const store = memory()
    const started = Promise.withResolvers()
    const late = Promise.withResolvers()
    const first = createFriends(store, async ({ p_action }) => {
      if (p_action === 'create') return board()
      started.resolve()
      return late.promise
    })
    await first.enter('Comet')
    const write = first.submit(42)
    await started.promise
    const second = createFriends(store, async ({ p_action }) =>
      p_action === 'leave' ? { left: true } : { ...board(), room: '2'.repeat(32) },
    )
    await second.leave()
    if (replace) await second.enter('Comet')
    const current = store.getItem('sleigh.friends')
    late.resolve(replace ? { error: 'missing' } : board(42))
    await assert.rejects(write, /changed/)
    assert.equal(store.getItem('sleigh.friends'), current)
    assert.equal(first.room, undefined)
  }
})

test('an old local membership is removed on the next visit without sending a request', async () => {
  const store = memory()
  store.setItem(
    'sleigh.friends',
    JSON.stringify({ room, player: 'a'.repeat(32), best: 4, until: Date.now() - 1 }),
  )
  const friends = createFriends(store, () => assert.fail())
  await friends.submit(20)
  assert.equal(store.getItem('sleigh.friends'), undefined)
})

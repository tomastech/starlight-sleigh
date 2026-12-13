const idPattern = /^[a-f0-9]{32}$/
const nickname = /^[A-Za-z0-9]{1,12}$/
const validScore = (score) => Number.isInteger(score) && score >= 0 && score <= 999999

export function inviteRoom(hash) {
  return /^#friends=([a-f0-9]{32})$/.exec(hash)?.[1] || null
}

export function friendsAPI(key, pageURL, request = globalThis.fetch) {
  const page = new globalThis.URL(pageURL)
  const preview = key === 'preview' && page.hostname === '127.0.0.1' && page.protocol === 'http:'
  if (!preview && (page.protocol !== 'https:' || !/^sb_publishable_[a-zA-Z0-9_-]{20,100}$/.test(key)))
    return null
  const path = 'rest/v1/rpc/sleigh_friends'
  const url = new globalThis.URL(path, preview ? page : 'https://getcbeszeovqnymbxssl.supabase.co/')
  const headers = new globalThis.Headers({ 'Content-Type': 'application/json' })
  if (!preview) headers.set('apikey', key)
  return async (params) => {
    const controller = new globalThis.AbortController()
    const timeout = globalThis.setTimeout(() => controller.abort(), 12000)
    try {
      const response = await request(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(params),
        signal: controller.signal,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      })
      if (!response.ok) throw Error('offline')
      return await response.json()
    } finally {
      globalThis.clearTimeout(timeout)
    }
  }
}

function playerKey() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
}

function validBoard(data, room) {
  return (
    typeof data?.room === 'string' &&
    idPattern.test(data.room) &&
    (!room || room === data.room) &&
    Number.isSafeInteger(data.expires) &&
    data.expires > 0 &&
    data.expires < 1e11 &&
    Array.isArray(data.rows) &&
    data.rows.length <= 16 &&
    data.rows.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 2 &&
        typeof row[0] === 'string' &&
        nickname.test(row[0]) &&
        validScore(row[1]),
    ) &&
    new Set(data.rows.map(([name]) => name.toLowerCase())).size === data.rows.length &&
    data.rows.some(([name]) => name === data.me)
  )
}

export function createFriends(storage, rpc, key = 'sleigh.friends') {
  function restore() {
    try {
      const session = JSON.parse(storage.getItem(key))
      if (
        typeof session?.room === 'string' &&
        idPattern.test(session.room) &&
        typeof session.player === 'string' &&
        idPattern.test(session.player) &&
        validScore(session.best) &&
        Number.isSafeInteger(session.until)
      ) {
        if (session.until > Date.now()) return session
        storage.removeItem(key)
      }
    } catch {}
    return null
  }
  let session = restore()
  let board = null
  let saved = true
  let pending = 0
  let candidate = playerKey()
  let queue = Promise.resolve()

  function checkSession() {
    if (!saved) return
    const stored = restore()
    if (stored?.room !== session?.room || stored?.player !== session?.player) {
      session = board = null
      pending = 0
      throw Error('changed')
    }
    if (session) session.best = Math.max(session.best, stored.best)
  }
  function persist() {
    try {
      if (session) storage.setItem(key, JSON.stringify(session))
      else storage.removeItem(key)
      saved = true
    } catch {
      saved = false
    }
  }
  function forget() {
    session = board = null
    pending = 0
    candidate = playerKey()
    persist()
  }
  function schedule(work) {
    const result = queue.then(work)
    queue = result.catch(() => {})
    return result
  }
  async function send(action, name = undefined, room = session?.room) {
    checkSession()
    if (action === 'score' && pending <= session.best) {
      pending = 0
      return
    }
    const player = session?.player || candidate
    const params = {
      p_action: action,
      p_player: player,
      p_room: room,
      p_name: name,
      p_score: action === 'score' ? pending : undefined,
    }
    const result = await rpc(params)
    checkSession()
    if (result?.error) {
      if (['expired', 'missing'].includes(result.error)) forget()
      throw Error(result.error)
    }
    if (action === 'leave') {
      if (result?.left !== true) throw Error('invalid')
      return forget()
    }
    const expected = name ?? board?.me
    if (!validBoard(result, room) || (expected && expected !== result.me)) throw Error('invalid')
    const best = result.rows.find(([nick]) => nick === result.me)[1]
    if (best < Math.max(session?.best ?? 0, params.p_score ?? 0)) throw Error('invalid')
    if (best >= pending) pending = 0
    if (!session || session.best < best) {
      const until = session?.until ?? Date.now() + 60 * 86400000
      session = { room: result.room, player, best, until }
      persist()
    }
    board = result
  }
  return {
    get board() {
      return board
    },
    get room() {
      return session?.room
    },
    get saved() {
      return saved
    },
    get pending() {
      return pending
    },
    enter(name, room = undefined) {
      return schedule(async () => {
        if (
          session ||
          typeof name !== 'string' ||
          !nickname.test(name) ||
          (room !== undefined && (typeof room !== 'string' || !idPattern.test(room)))
        )
          throw Error('invalid')
        await send(room ? 'join' : 'create', name, room)
      })
    },
    refresh() {
      return schedule(async () => {
        if (session) await send(pending ? 'score' : 'read')
      })
    },
    submit(score) {
      if (!session || !validScore(score) || score <= Math.max(session.best, pending))
        return Promise.resolve()
      pending = score
      return schedule(async () => {
        if (session && pending) await send('score')
      })
    },
    leave() {
      return schedule(async () => {
        if (session) await send('leave')
      })
    },
  }
}

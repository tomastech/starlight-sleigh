import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = (file) =>
  readFile(new URL('../apps/starlight-sleigh/src/' + file + '.js', import.meta.url), 'utf8')
const worker = await source('worker')
const register = await source('register')
const scope = 'https://example.test/games/sleigh/'
const assets = ['index.html', 'sleigh.js', 'winter.css', 'register.js', 'manifest.webmanifest']

function start(caches, revision = 'v1', root = scope, files = assets) {
  const handlers = {}
  const self = {
    registration: { scope: root },
    clients: { claim() {} },
    addEventListener(type, handler) {
      handlers[type] = handler
    },
  }
  const core = JSON.stringify({ revision, assets: files })
  runInNewContext(worker.replace('__SLEIGH_CORE__', core), {
    self,
    caches,
    Request,
    URL,
    fetch: (request) => request,
  })
  function dispatch(type, request) {
    let task
    const accept = (promise) => (task = promise)
    handlers[type]({ request, waitUntil: accept, respondWith: accept })
    return task
  }
  return {
    install: () => dispatch('install'),
    activate: () => dispatch('activate'),
    get: (url, options) => dispatch('fetch', new Request(url, options)),
  }
}

test('a complete shell replaces only its own previous version on activation', async () => {
  const stored = new Map([['another-game', []]])
  const caches = {
    keys: () => [...stored.keys()],
    delete: (key) => stored.delete(key),
    open: (key) => ({ addAll: (requests) => stored.set(key, requests) }),
    match: (url, { cacheName }) => stored.get(cacheName).find((request) => request.url === url),
  }
  const other = start(caches, 'v1', scope + 'other/')
  const active = start(caches)
  const update = start(caches, 'v2')
  await other.install()
  await active.install()
  const before = await active.get(scope)
  await update.install()
  assert.equal(stored.size, 4)
  assert.equal(await active.get(scope), before)
  await update.activate()
  assert.equal(stored.size, 3)
  assert.ok(stored.has('another-game'))
  assert.equal((await other.get(scope + 'other/')).url, scope + 'other/index.html')
  assert.notEqual(await update.get(scope), before)
  assert.equal(await update.get(scope), await update.get(scope + 'index.html'))
  for (const asset of assets) {
    const request = await update.get(scope + asset)
    assert.equal(request.url, scope + asset)
    assert.equal(request.cache, 'reload')
    assert.equal(request.credentials, 'omit')
    assert.equal(request.referrerPolicy, 'no-referrer')
    assert.equal(request.redirect, 'error')
    assert.equal(request.mode, 'same-origin')
  }
})

test('only exact public GETs use the cache and a miss falls through to the original request', async () => {
  const app = start({ match: () => undefined })
  for (const path of [
    '?board=123',
    'index.html#friends=123',
    'sleigh.js?version=1',
    'rest/v1/rpc/sleigh_friends',
    'teaser.html',
    'worker.js',
    '../index.html',
  ])
    assert.equal(app.get(scope + path), undefined)
  assert.equal(app.get('https://other.test/games/sleigh/index.html'), undefined)
  assert.equal(app.get(scope, { method: 'POST' }), undefined)
  assert.equal(app.get(scope, { headers: { Authorization: 'test' } }), undefined)
  assert.equal(app.get(scope, { headers: { Range: 'bytes=0-4' } }), undefined)
  assert.equal((await app.get(scope)).url, scope)
  const blocked = start({ match: () => Promise.reject(Error()) })
  assert.equal((await blocked.get(scope)).url, scope)
})

test('installation rejects incomplete shells and nonlocal or private asset paths', async () => {
  const app = start({ open: () => ({ addAll: () => Promise.reject(Error('offline')) }) })
  await assert.rejects(app.install(), /offline/)
  for (const path of ['../other.js', 'https://other.test/a.js', 'index.html?q=1', './#friends=123'])
    assert.throws(() => start({}, 'v1', scope, [path]), /relative game asset/)
})

test('registration stays local to a secure web page and tolerates blocked service workers', async () => {
  const calls = []
  async function load(protocol, isSecureContext, serviceWorker) {
    let onLoad
    const window = {
      isSecureContext,
      addEventListener(type, handler) {
        assert.equal(type, 'load')
        onLoad = handler
      },
    }
    runInNewContext(register, { window, location: { protocol }, navigator: { serviceWorker } })
    await onLoad()
  }
  const unavailable = {
    async register(url, options) {
      calls.push([url, options.scope, options.updateViaCache])
      throw Error('unavailable')
    },
  }
  await load('file:', true, unavailable)
  await load('http:', false, unavailable)
  await load('https:', true)
  assert.equal(calls.length, 0)
  await load('https:', true, unavailable)
  assert.deepEqual(calls, [['./worker.js', './', 'none']])
})

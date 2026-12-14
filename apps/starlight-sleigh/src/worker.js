const { revision, assets } = JSON.parse('__SLEIGH_CORE__')
const scope = self.registration.scope
const prefix = 'starlight-sleigh:core:' + encodeURIComponent(scope) + ':'
const cacheName = prefix + revision
const index = new URL('index.html', scope).href
const files = new Set(
  assets.map((path) => {
    if (!/^(?:\.\/)?(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)+$/.test(path))
      throw Error('Expected a relative game asset')
    return new URL(path, scope).href
  }),
)

async function install() {
  const cache = await caches.open(cacheName)
  const requests = Array.from(
    files,
    (url) =>
      new Request(url, {
        cache: 'reload',
        credentials: 'omit',
        mode: 'same-origin',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      }),
  )
  await cache.addAll(requests)
}

async function activate() {
  const names = await caches.keys()
  const stale = names.filter((name) => name.startsWith(prefix) && name !== cacheName)
  await Promise.all(stale.map((name) => caches.delete(name)))
  await self.clients.claim()
}

async function serve(request, url) {
  try {
    const response = await caches.match(url, { cacheName })
    if (response) return response
  } catch {}
  return fetch(request)
}

self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) => event.waitUntil(activate()))
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('Range') || request.headers.has('Authorization'))
    return
  const url = request.url === scope ? index : request.url
  if (files.has(url)) event.respondWith(serve(request, url))
})

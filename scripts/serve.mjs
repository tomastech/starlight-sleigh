import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { webFiles } from './outputs.mjs'
const types = {
  js: 'text/javascript; charset=utf-8',
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  webmanifest: 'application/manifest+json; charset=utf-8',
  jpg: 'image/jpeg',
  png: 'image/png',
  mp4: 'video/mp4',
}
export function serve(port = 0, prefix = '/') {
  let fixture
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    const relative = path.slice(prefix.length)
    const file = relative === '' || relative.endsWith('/') ? relative + 'index.html' : relative
    try {
      if (path === prefix + 'rest/v1/rpc/sleigh_friends' && req.method === 'POST') {
        const origin = 'http://127.0.0.1:' + server.address().port
        if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json')
          throw Error()
        let body = ''
        for await (const chunk of req) {
          if (body.length + chunk.length > 256) throw Error()
          body += chunk
        }
        const { p_action, p_player, p_room, p_name, p_score } = JSON.parse(body)
        fixture ??= import('./friends-fixture.mjs').then(({ createFixture }) => createFixture())
        const db = await fixture
        const result = await db.transaction(async (tx) => {
          await tx.exec('set local role anon')
          return tx.query('select public.sleigh_friends($1,$2,$3,$4,$5) as board', [
            p_action,
            p_player,
            p_room ?? null,
            p_name ?? null,
            p_score ?? null,
          ])
        })
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(result.rows[0].board))
        return
      }
      if (!path.startsWith(prefix) || !webFiles.includes(file)) throw Error()
      let data = await readFile(new URL('../dist/' + file, import.meta.url))
      if (file === 'index.html')
        data = Buffer.from(
          data
            .toString()
            .replace(/connect-src [^;]+;/, "connect-src 'self';")
            .replace(/name="sleigh-friends" content="[^"]*"/, 'name="sleigh-friends" content="preview"'),
        )
      const headers = {
        'Content-Type': types[file.split('.').pop()],
        'Content-Length': data.length,
        'Cache-Control': 'no-store',
      }
      if (file.endsWith('.mp4')) {
        headers['Accept-Ranges'] = 'bytes'
        const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
        if (range) {
          const first = Number(range[1])
          const last = range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1
          if (first > last) {
            res.writeHead(416, { 'Content-Range': 'bytes */' + data.length })
            res.end()
            return
          }
          res.writeHead(206, {
            ...headers,
            'Content-Length': last - first + 1,
            'Content-Range': `bytes ${first}-${last}/${data.length}`,
          })
          res.end(data.subarray(first, last + 1))
          return
        }
      }
      res.writeHead(200, headers)
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  server.once('close', () => fixture?.then((db) => db.close()))
  server.listen(port, '127.0.0.1')
  return server
}
if (import.meta.main) {
  const server = serve(Number(process.env.PORT) || 4173)
  server.on('listening', () => console.log('http://127.0.0.1:' + server.address().port))
}

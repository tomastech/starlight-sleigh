import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { webFiles } from './outputs.mjs'
const types = {
  js: 'text/javascript; charset=utf-8',
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  jpg: 'image/jpeg',
  png: 'image/png',
  mp4: 'video/mp4',
}
export function serve(port = 0, prefix = '/') {
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    const file = path.slice(prefix.length) || 'index.html'
    try {
      if (!path.startsWith(prefix) || !webFiles.includes(file)) throw Error()
      const data = await readFile(new URL('../dist/' + file, import.meta.url))
      res.writeHead(200, {
        'Content-Type': types[file.split('.').pop()],
        'Content-Length': data.length,
        'Cache-Control': 'no-store',
      })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  server.listen(port, '127.0.0.1')
  return server
}
if (import.meta.main) {
  const server = serve(Number(process.env.PORT) || 4173)
  server.on('listening', () => console.log('http://127.0.0.1:' + server.address().port))
}

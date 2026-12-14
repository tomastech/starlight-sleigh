import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { play } from '../apps/starlight-sleigh-e2e/src/browser.mjs'
import { serve } from './serve.mjs'

const scenario = process.argv[2]
if (!['delivery', 'suite'].includes(scenario)) throw Error('Expected delivery or suite')
const probe = scenario === 'delivery'
if (probe)
  execFileSync(process.execPath, ['scripts/build.mjs'], { stdio: ['ignore', 'ignore', 'inherit'] })

const engines = probe ? ['chromium'] : (process.env.BROWSERS || 'chromium,webkit,firefox').split(',')
const prefix = '/starlight-sleigh/'
const server = serve(0, prefix)
try {
  await once(server, 'listening')
  const host = 'http://127.0.0.1:' + server.address().port + prefix
  for (const clip of ['Starlight-Sleigh.mp4', 'Starlight-Sleigh-Vertical.mp4']) {
    const response = await fetch(host + clip, { headers: { Range: 'bytes=4-7' } })
    assert.equal(response.status, 206)
    assert.match(response.headers.get('content-range'), /^bytes 4-7\/\d+$/)
    assert.equal(await response.text(), 'ftyp')
    const invalid = await fetch(host + clip, { headers: { Range: 'bytes=999999999-' } })
    assert.equal(invalid.status, 416)
  }
  for (const name of engines) await play(name, host)
  if (probe)
    console.log(JSON.stringify({ actual: 'Offline retry, saved pilot and 1200 x 1500 card passed' }))
} finally {
  server.close()
}

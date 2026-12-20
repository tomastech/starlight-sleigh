import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { play, playSite } from '../apps/starlight-sleigh-e2e/src/browser.mjs'
import { playCompact } from '../apps/starlight-sleigh-e2e/src/smoke.mjs'
import { serve } from './serve.mjs'

const scenario = process.argv[2]
if (!['delivery', 'suite', 'site'].includes(scenario)) throw Error('Expected delivery, suite or site')
const probe = scenario === 'delivery'
if (probe)
  execFileSync(process.execPath, ['scripts/build.mjs'], { stdio: ['ignore', 'ignore', 'inherit'] })

const engines = probe ? ['chromium'] : (process.env.BROWSERS || 'chromium,webkit,firefox').split(',')
const server = serve()
try {
  await once(server, 'listening')
  const host = 'http://127.0.0.1:' + server.address().port + '/'
  for (const clip of ['Starlight-Sleigh.mp4', 'Starlight-Sleigh-Vertical.mp4']) {
    const response = await fetch(host + clip, { headers: { Range: 'bytes=4-7' } })
    assert.equal(response.status, 206)
    assert.match(response.headers.get('content-range'), /^bytes 4-7\/\d+$/)
    assert.equal(await response.text(), 'ftyp')
    const invalid = await fetch(host + clip, { headers: { Range: 'bytes=999999999-' } })
    assert.equal(invalid.status, 416)
  }
  if (scenario === 'site') {
    await playSite(host)
    console.log('Local site navigation, guide pages and offline pilot retention passed')
  } else {
    for (const name of engines) {
      if (scenario === 'suite') await playCompact(name)
      await play(name, host)
    }
  }
  if (probe)
    console.log(JSON.stringify({ actual: 'Offline retry, saved pilot and 1200 x 1500 card passed' }))
} finally {
  server.close()
}

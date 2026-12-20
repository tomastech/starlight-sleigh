import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { crc32 } from 'node:zlib'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (file) => readFileSync(join(root, file))
const listing = JSON.parse(read('StoreListing.json'))
const guide = JSON.parse(read('../../scripts/Information.json'))
const [mode, destination, screenshots, art] = process.argv.slice(2)
assert.ok(!mode || ['--pages', '--kit', '--live'].includes(mode))
assert.ok(process.argv.length <= (mode === '--kit' ? 6 : mode === '--pages' ? 4 : 3))
for (const [field, limit] of Object.entries({
  name: 30,
  subtitle: 30,
  description: 4000,
  promotionalText: 170,
  reviewNotes: 4000,
})) {
  const value = listing[field]
  assert.ok(value.trim() && Array.from(value).length <= limit, field + ' length')
  assert.doesNotMatch(value, /TODO|FIXME|placeholder/i)
}
assert.equal(listing.locale, 'en-US')
assert.equal(listing.primaryCategory, 'Games')
assert.deepEqual(listing.subcategories, ['Casual', 'Action'])
assert.equal(listing.release, 'Automatic')
assert.ok(Buffer.byteLength(listing.keywords) <= 100)
const words = listing.keywords.split(',')
assert.equal(new Set(words).size, words.length)
assert.ok(words.every((term) => term.trim() === term && term.length >= 3))
assert.equal(guide.contact, ['hello', 'tomas.tech'].join('@'))
const project = read('StarlightSleigh.xcodeproj/project.pbxproj').toString()
assert.ok(project.includes('MARKETING_VERSION = ' + listing.version + ';'))
assert.ok(project.includes('CURRENT_PROJECT_VERSION = ' + listing.build + ';'))
assert.match(guide.policy.map((topic) => topic.text).join(' '), /Delete App/)
assert.match(guide.support.map((topic) => topic.text).join(' '), /Practice/)
for (const field of ['description', 'reviewNotes']) assert.match(listing[field], /Game Center/)
const [policy, support] = [guide.policy, guide.support].map((topics) =>
  topics
    .filter((topic) => topic.gameCenterOnly)
    .map((topic) => topic.text)
    .join(' '),
)
for (const text of [policy, support]) {
  for (const phrase of ['Game Center', 'Share new flights', 'Play as guest'])
    assert.ok(text.includes(phrase), 'Missing guidance for ' + phrase)
}
assert.match(policy, /zero-point flight can count toward achievements/)
assert.match(policy, /1 to 999,999/)

const center = JSON.parse(read('GameCenter.json'))
const pilot = read('src/Pilot.swift').toString()
assert.equal(center.locale, listing.locale)
assert.equal(center.hidden, false)
assert.equal(center.repeatable, false)
assert.deepEqual(center.leaderboard, {
  type: 'Classic',
  format: 'Integer',
  order: 'High to Low',
  submission: 'Best Score',
  minimum: 1,
  maximum: 999999,
  singular: 'point',
  plural: 'points',
})
assert.ok(pilot.includes('(1...999_999).contains(score)'))
assert.ok(pilot.includes('"sleigh." + key'))
const medals = Array.from(
  pilot.matchAll(/\bmedal\(\s*"(\w+)",\s*"([^"]+)",\s*"([^"]+)",\s*"[^"]+",\s*[\w.]+,\s*([\d_]+)\)/g),
  ([, key, name, detail, goal]) => ({
    id: 'sleigh.' + key,
    name,
    before: detail + '.',
    goal: Number(goal.replaceAll('_', '')),
  }),
)
assert.equal(medals.length, 18)
assert.equal(center.achievements.length, medals.length)
let total = 0
const components = new Map()
for (const { id, name, goal, before, earned, points } of center.achievements) {
  assert.deepEqual(
    { id, name, before, goal },
    medals.find((medal) => medal.id === id),
    'Check ' + id,
  )
  assert.ok(earned.trim() && Number.isInteger(points) && points > 0 && points <= 100, id)
  total += points
  components.set(id, { kind: 'achievement', name })
}
assert.ok(total <= 1000, 'Too many achievement points')
assert.deepEqual(
  center.seasons.map(({ year }) => year),
  [2026, 2027],
)
for (const { year, leaderboard, challenge } of center.seasons) {
  assert.equal(leaderboard.id, 'sleigh.best.' + year)
  assert.equal(challenge.id, 'sleigh.challenge.' + year)
  assert.equal(challenge.repeatable, true)
  for (const [kind, { id, name, description }] of Object.entries({ leaderboard, challenge })) {
    assert.ok(pilot.includes(id.replace(String(year), '\\(year)')), 'Check the Swift ' + kind + ' ID')
    assert.ok(name.includes(String(year)) && description.trim(), 'Missing metadata for ' + id)
    components.set(id, { kind, name })
  }
}
assert.equal(components.size, 22, 'Duplicate Game Center ID')
assert.equal(new Set(Array.from(components.values(), ({ name }) => name)).size, components.size)
const digest = (data) => createHash('sha256').update(data).digest('hex')
assert.equal(
  digest(read('src/Earcut.txt')),
  '324139c19d87af03fda38afea1590e00ca354c4159bdb2ae9e9cec070cfa46a8',
)
function image(data, width, height, { screenshot = false, ppi } = {}) {
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(data.readUInt32BE(8), 13)
  assert.equal(data.toString('ascii', 12, 16), 'IHDR')
  assert.ok(data.readUInt32BE(16) && data.readUInt32BE(20))
  if (width) assert.equal(data.readUInt32BE(16), width)
  if (height) assert.equal(data.readUInt32BE(20), height)
  assert.equal(data[24], 8)
  assert.equal(data[25], 2, 'Expected RGB without alpha')
  const chunks = [data.subarray(0, 8)]
  let end = false
  let resolution = false
  let pixels = false
  for (let offset = 8; offset < data.length;) {
    const start = offset
    const tag = data.toString('ascii', offset + 4, offset + 8)
    assert.ok(!end && tag !== 'tRNS', 'Unexpected PNG content ' + tag)
    if (ppi || !width)
      assert.ok(['IHDR', 'sRGB', 'pHYs', 'IDAT', 'IEND'].includes(tag), 'Unexpected artwork metadata')
    offset += 12 + data.readUInt32BE(offset)
    assert.ok(offset <= data.length)
    assert.equal(
      crc32(data.subarray(start + 4, offset - 4)),
      data.readUInt32BE(offset - 4),
      'PNG checksum',
    )
    if (tag === 'IDAT') pixels = true
    if (ppi && tag === 'pHYs') {
      assert.ok(!resolution && offset - start === 21 && data[start + 16] === 1)
      for (const axis of [8, 12]) assert.equal(data.readUInt32BE(start + axis), Math.round(ppi / 0.0254))
      resolution = true
    }
    if (['eXIf', 'tEXt', 'iTXt', 'zTXt'].includes(tag)) {
      assert.ok(screenshot, 'Review icon metadata ' + tag)
      continue
    }
    chunks.push(data.subarray(start, offset))
    end = tag === 'IEND'
  }
  assert.ok(end && pixels && (!ppi || resolution))
  return Buffer.concat(chunks)
}
const icon = read('src/Assets.xcassets/AppIcon.appiconset/AppIcon.png')
image(icon, 1024, 1024)
const site = 'https://starlight-sleigh.tomas.tech/'
assert.equal(listing.marketingUrl, site)
const files = new Map()
function addArtwork(directory) {
  const asset = (name) => {
    const file = join(directory, name)
    assert.ok(lstatSync(file).isFile(), 'Expected an artwork file')
    return readFileSync(file)
  }
  const data = asset('catalog.json')
  const catalog = JSON.parse(data)
  assert.equal(catalog.length, components.size)
  const seen = new Set()
  for (const entry of catalog) {
    const id = entry.id
    assert.ok(components.has(id), 'Unexpected Game Center artwork ID')
    const { kind, name } = components.get(id)
    const file = kind + 's/' + id + '.png'
    assert.ok(!files.has('art/' + file), 'Duplicate artwork for ' + id)
    assert.ok(lstatSync(join(directory, kind + 's')).isDirectory(), 'Expected an artwork directory')
    const [width, height] = kind === 'challenge' ? [3840, 2160] : [1024, 1024]
    const ppi = 96
    const bytes = image(asset(file), width, height, { ppi })
    const sha256 = digest(bytes)
    assert.ok(
      isDeepStrictEqual(entry, { id, kind, name, file, width, height, ppi, sha256 }),
      'Check artwork metadata and digest for ' + id,
    )
    assert.ok(!seen.has(sha256), 'Duplicate artwork for ' + id)
    seen.add(sha256)
    files.set('art/' + file, bytes)
  }
  files.set('art/catalog.json', Buffer.from(JSON.stringify(catalog, null, 2) + '\n'))
  files.set('art/review.png', image(asset('review.png')))
}
function built(name) {
  const data = read('../../dist/' + name)
  files.set('site/' + name, data)
  return data
}

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
for (const name of ['privacy', 'support']) {
  const url = listing[name + 'Url']
  assert.equal(url, site + name + '/')
  if (!mode) continue
  const html = built(name + '/index.html').toString()
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), 'Invalid canonical for ' + name)
  assert.ok(
    html.includes('<a href="mailto:' + guide.contact + '">' + guide.contact + '</a>'),
    'Missing support email on ' + name,
  )
  const ios = html.match(/<section id="ios">([\s\S]*?)<\/section>/)?.[1]
  assert.ok(ios, 'Missing iOS section on ' + name)
  if (name === 'privacy') assert.ok(html.includes(escape(guide.effective)))
  for (const { title, text } of name === 'privacy' ? guide.policy : guide.support)
    assert.ok(ios.includes(escape(title)) && ios.includes(escape(text)), 'Missing iOS topic ' + title)
}
if (mode) {
  assert.ok(built('site.css').toString().endsWith(read('../starlight-sleigh/src/site.css').toString()))
  assert.ok(built('sleigh-192.png').equals(read('../../media/sleigh-192.png')))
}
if (mode === '--live') {
  for (const [file, bytes] of files) {
    const url = new URL(file.slice('site/'.length).replace(/index\.html$/, ''), site)
    const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'image/png'
    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      redirect: 'manual',
      cache: 'no-store',
    })
    const valid =
      response.status === 200 &&
      response.url === url.href &&
      response.headers.get('content-type')?.split(';')[0].trim() === type &&
      bytes.equals(Buffer.from(await response.arrayBuffer()))
    console.log(url.href, response.status, valid ? 'verified' : 'missing or outdated')
    if (!valid) process.exitCode = 1
  }
}
if (mode === '--kit') {
  assert.ok(screenshots, 'Supply the directory of selected store screenshots')
  files.set('AppIcon.png', icon)
  for (const [family, width, height] of [
    ['iphone', 1320, 2868],
    ['ipad', 2064, 2752],
  ]) {
    const folder = join(screenshots, family)
    const names = readdirSync(folder).sort()
    assert.ok(names.length >= 3 && names.length <= 10)
    const seen = new Set()
    for (const name of names) {
      assert.match(name, /^\d{2}-[a-z-]+\.png$/)
      const png = image(readFileSync(join(folder, name)), width, height, { screenshot: true })
      assert.ok(!seen.has(digest(png)), 'Duplicate screenshot')
      seen.add(digest(png))
      files.set('screenshots/' + family + '/' + name, png)
    }
  }
  for (const name of [
    'StoreListing.json',
    'AppStore.md',
    'DeviceQualification.md',
    'GameCenter.json',
    'GameCenter.md',
  ])
    files.set(name, read(name))
  if (art) addArtwork(art)
  files.set(
    'SHA256SUMS',
    Buffer.from(Array.from(files, ([file, data]) => digest(data) + '  ' + file + '\n').join('')),
  )
}
if (mode === '--kit' || mode === '--pages') {
  assert.ok(destination && !existsSync(resolve(destination)), 'Choose a new private output directory')
  for (const [name, data] of files) {
    const file = join(destination, name)
    mkdirSync(join(file, '..'), { recursive: true, mode: 0o700 })
    writeFileSync(file, data, { flag: 'wx', mode: 0o600 })
  }
  console.log('Prepared', files.size, 'local files')
}
console.log('Checked listing, policy, notices, app icon and', components.size, 'Game Center entries')

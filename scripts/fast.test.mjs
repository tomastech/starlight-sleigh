import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { zipSync } from 'fflate'
import { select } from './fast.mjs'
import { createArchive } from './package.mjs'
import { verifyArchive } from './verify-packages.mjs'

test('Umpire entries keep canonical JSON, working commands, controls and fallback instructions', () => {
  const dir = '.umpire/fast-paths/'
  const profile = readFileSync('.umpire/project.md', 'utf8')
  const paths = readdirSync(dir).filter((file) => file.endsWith('.json'))
  const native = existsSync('apps/starlight-sleigh-ios/project.json')
  const required = ['web', 'site', 'rules', 'scene', 'friends', 'packages']
  if (native) required.push('replay', 'ios', 'detail', 'bench', 'career', 'parity', 'review')
  assert.deepEqual(paths.sort(), required.map((id) => id + '.json').sort())
  for (const file of paths) {
    const text = readFileSync(dir + file, 'utf8')
    const item = JSON.parse(text)
    assert.ok(text === JSON.stringify(item, null, 2) + '\n', file)
    assert.equal(file, item.id + '.json')
    assert.ok(existsSync(item.component) && item.steps.length && item.expected && item.fallback, file)
    assert.ok(profile.includes('fast-paths/' + file), file)
    for (const step of item.steps) {
      if (!native && /^(In a full checkout|For iOS)/.test(step)) continue
      for (const [, args] of step.matchAll(
        /npm run fast -- ([a-z]+(?: [a-z]+)*?)(?=\.| (?:with|to|after|in|for|on|--)|$)/g,
      ))
        select(args.split(' '))
    }
    const feature = item.feature
    if (feature) {
      for (const path of [feature.fixture, ...feature.sources]) assert.ok(existsSync(path), path)
      assert.ok(readFileSync(feature.test, 'utf8').includes(feature.tag), file)
    }
  }
})

test('fast checks validate the whole selection before work and run each check once', () => {
  const native = existsSync('apps/starlight-sleigh-ios/project.json')
  assert.deepEqual(select([]).names, native ? ['rules', 'replay', 'web', 'ios'] : ['rules', 'web'])
  assert.deepEqual(select(['web', 'site', 'web']).names, ['web', 'site'])
  assert.throws(() => select(['web', 'constructor']), /Unknown/)
  assert.throws(() => select(['install']), /Unknown/)
  assert.throws(() => select(['web', '--baseline', 'fixture']), /requires detail/)
  if (native) assert.equal(select(['detail', '--baseline', 'fixture']).baseline, 'fixture')
  else assert.throws(() => select(['ios']), /unavailable/)
})

test('rebuild rejects extra files, omissions, same-size edits and private metadata before extraction', () => {
  const expected = { 'index.html': Buffer.from('game') }
  const clean = createArchive(expected)
  assert.ok(verifyArchive(clean, expected)['index.html'])
  const comment = Buffer.from('synthetic private note')
  const annotated = Buffer.concat([clean, comment])
  annotated.writeUInt16LE(comment.length, clean.length - 2)
  assert.throws(() => verifyArchive(annotated, expected), /ZIP metadata/)
  assert.throws(
    () => verifyArchive(zipSync({ ...expected, '../other': Buffer.from('x') }), expected),
    /Unexpected/,
  )
  assert.throws(() => verifyArchive(zipSync({}), expected), /Missing/)
  assert.throws(() => verifyArchive(zipSync({ 'index.html': Buffer.from('edit') }), expected), /differs/)
})

import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkOutputPaths, siteMedia, socialMedia } from './outputs.mjs'
import { collectSources, screen } from './public-files.mjs'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'sleigh-check-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

test('rejects private markers without logging their values', () => {
  for (const value of [
    ['pilot', 'example.com'].join('@'),
    ['', 'Users', 'pilot', 'game'].join('/'),
    ['C:', 'Users', 'pilot', 'build'].join('\\'),
    'ghp_' + 'X'.repeat(36),
    'sb_secret_' + 'X'.repeat(32),
    'sb_publishable_' + 'X'.repeat(32),
    'sbp_' + 'X'.repeat(40),
    ...['postgres', 'postgresql'].map((protocol) => protocol + '://pilot:test' + '@localhost/db'),
    ['eyJheader', 'eyJpayload', 'signature'].join('.'),
    ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
  ]) {
    assert.throws(() => screen('fixture', value), { message: 'Review possible private data in fixture' })
  }
})

test('the project license receives the same privacy check as source', async (t) => {
  const root = await fixture(t)
  const license = join(root, 'LICENSE')
  await writeFile(license, 'Example project license')
  assert.equal((await collectSources(root)).LICENSE.toString(), 'Example project license')
  await writeFile(license, ['pilot', 'example.com'].join('@'))
  await assert.rejects(collectSources(root), /possible private data/)
})

test('only approved public artwork and video bytes can be published', async (t) => {
  const root = await fixture(t)
  await mkdir(join(root, 'media'))
  for (const name of new Set([...siteMedia, ...socialMedia])) {
    const file = join(root, 'media', name)
    await writeFile(file, 'unreviewed')
    await assert.rejects(collectSources(root), /Review changed media/)
    await rm(file)
  }
})

test('source collection excludes captures and refuses unknown files or links', async (t) => {
  const root = await fixture(t)
  await mkdir(join(root, 'test-results'))
  await writeFile(join(root, 'test-results', 'capture.png'), 'fixture')
  await writeFile(join(root, 'README.md'), 'Public')
  assert.deepEqual(Object.keys(await collectSources(root)), ['README.md'])
  await writeFile(join(root, '.env'), 'fixture')
  await assert.rejects(collectSources(root), /unrecognized/)
  await rm(join(root, '.env'))
  await symlink('README.md', join(root, 'AGENTS.md'))
  await assert.rejects(collectSources(root), /unrecognized/)
})

test('only the approved support mailbox can appear in the contact field and page links', () => {
  const file = 'scripts/Information.json'
  const contact = ['hello', 'tomas.tech'].join('@')
  const info = JSON.stringify({ contact }, null, 2)
  screen(file, info)
  for (const other of [
    info + info,
    contact,
    info.replace('hello', 'other'),
    info + ['name', 'example.com'].join('@'),
  ])
    assert.throws(() => screen(file, other), /possible private data/)
  assert.throws(() => screen('README.md', info), /possible private data/)
  const link = '<a href="mailto:' + contact + '">' + contact + '</a>'
  for (const name of ['privacy/index.html', 'support/index.html']) {
    screen(name, link)
    assert.throws(() => screen(name, link + link), /possible private data/)
    assert.throws(() => screen(name, link.replace('hello', 'other')), /possible private data/)
  }
  assert.throws(() => screen('index.html', link), /possible private data/)
})

test('locale modules are screened and the locale directory rejects other files', async (t) => {
  const root = await fixture(t)
  const path = 'libs/domains/game/feature-flight/src/locales'
  await mkdir(join(root, path), { recursive: true })
  const file = join(root, path, 'zh-TW.js')
  await writeFile(file, "export default {language:'語言'}")
  assert.deepEqual(Object.keys(await collectSources(root)), [path + '/zh-TW.js'])
  await writeFile(file, ['pilot', 'example.com'].join('@'))
  await assert.rejects(collectSources(root), /possible private data/)
  await writeFile(file, 'export default {}')
  await writeFile(join(root, path, 'notes.js'), 'private')
  await assert.rejects(collectSources(root), /unrecognized/)
})

test('a stale file or linked asset cannot enter the Pages artifact', async (t) => {
  const root = await fixture(t)
  const dist = join(root, 'dist')
  await mkdir(dist)
  await writeFile(join(dist, 'index.html'), 'fixture')
  const support = join(dist, 'support')
  await mkdir(support)
  await symlink('../index.html', join(support, 'index.html'))
  await assert.rejects(checkOutputPaths(root), /Unexpected/)
  await rm(join(support, 'index.html'))
  await writeFile(join(support, 'index.html'), 'fixture')
  await writeFile(join(support, 'notes.txt'), 'fixture')
  await assert.rejects(checkOutputPaths(root), /Unexpected/)
  await rm(join(support, 'notes.txt'))
  await checkOutputPaths(root)
  await writeFile(join(dist, 'notes.txt'), 'fixture')
  await assert.rejects(checkOutputPaths(root), /Unexpected/)
  await rm(join(dist, 'notes.txt'))
  await symlink('index.html', join(dist, 'winter.css'))
  await assert.rejects(checkOutputPaths(root), /Unexpected/)
})

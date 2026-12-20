import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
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
    'DEVELOPMENT_TEAM = ' + 'X'.repeat(10),
    'DevelopmentTeam = "' + 'Y'.repeat(10) + '"',
    'SLEIGH_TEAM_ID=' + 'Z'.repeat(10),
    'SLEIGH_DEVICE_ID=' + 'a'.repeat(40),
    '0'.repeat(8) + '-' + '1'.repeat(16),
    'PROVISIONING_PROFILE_SPECIFIER' + ' = "Test Profile"',
    'Apple Development: Pilot (' + 'A'.repeat(10) + ')',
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

const ios = 'apps/starlight-sleigh-ios'
test('only reviewed web fast paths reach the source archive, and private entries are screened', async (t) => {
  const root = await fixture(t)
  const dir = join(root, '.umpire', 'fast-paths')
  await mkdir(dir, { recursive: true })
  const entry = (id, value = '{}') => writeFile(join(dir, id + '.json'), value)
  await entry('web')
  for (const id of ['ios', 'replay', 'bench', 'detail', 'parity', 'career', 'review']) await entry(id)
  assert.deepEqual(Object.keys(await collectSources(root)), ['.umpire/fast-paths/web.json'])
  await entry('bench', ['', 'Users', 'private', 'recording'].join('/'))
  await assert.rejects(collectSources(root), /possible private data/)
  await entry('bench')
  await entry('unknown')
  await assert.rejects(collectSources(root), /unrecognized/)
})
test('unreviewed iOS artwork is rejected even though it is excluded from web archives', async (t) => {
  const root = await fixture(t)
  for (const name of [
    'LaunchPhone.jpg',
    'LaunchWide.jpg',
    'LaunchTablet.jpg',
    'LaunchTitle.png',
    'Assets.xcassets/AppIcon.appiconset/AppIcon.png',
  ]) {
    const file = join(root, ios, 'src', name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, 'unreviewed')
    await assert.rejects(collectSources(root), /Review changed media/)
    await rm(file)
  }
})
const project = 'StarlightSleigh.xcodeproj'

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

test('iOS sources receive privacy checks but stay out of the web source archive', async (t) => {
  const root = await fixture(t)
  await writeFile(join(root, 'README.md'), 'Public')
  for (const name of [
    'project.json',
    'src/SleighApp.swift',
    'src/Assets.xcassets/Contents.json',
    'src/Assets.xcassets/AppIcon.appiconset/Contents.json',
    'src/LaunchScreen.storyboard',
    'src/launch-art.mjs',
    'src/simulator.mjs',
    'src/FlightAudio.swift',
    'src/Keepsake.swift',
    'src/NativeGame.swift',
    'src/ProgressStore.swift',
    'src/native.js',
    'GameCenter.md',
    'GameCenter.json',
    'GameCenter.entitlements',
    'GameCenter.xcconfig',
    'src/Pilot.swift',
    'src/Medallion.swift',
    'src/GameCenter.swift',
    'DeviceQualification.md',
    'tests/device-build.mjs',
    'tests/device-preview.mjs',
    'tests/pacing.mjs',
    'tests/pacing.test.mjs',
    'src/Passport.swift',
    'src/FlightInformation.swift',
    'src/Earcut.txt',
    'tests/store-shots.mjs',
    'tests/store-check.mjs',
    'StoreListing.json',
    'AppStore.md',
    'src/tour.js',
    'tests/tour.mjs',
    'tests/game-center.mjs',
    'tests/accessibility.mjs',
    'tests/finale.mjs',
    'src/PrivacyInfo.xcprivacy',
    'tests/KeepsakeTests.swift',
    'tests/ProgressChecks.swift',
    'tests/native.mjs',
    'tests/FlightTests.swift',
    'tests/Parity.swift',
    'tests/replay.js',
    'tests/tapes.js',
    'tests/tapes.json',
    'tests/detail.mjs',
    'tests/flightbench.mjs',
    'tests/scenes.js',
    'tests/parity.mjs',
    'tests/frames.mjs',
    project + '/project.pbxproj',
    project + '/xcshareddata/xcschemes/StarlightSleigh.xcscheme',
    project + '/xcshareddata/xcschemes/StarlightSleighPreview.xcscheme',
    project + '/project.xcworkspace/contents.xcworkspacedata',
  ]) {
    const file = join(root, ios, name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, ['-----BEGIN', 'PRIVATE KEY-----'].join(' '))
    await assert.rejects(collectSources(root), {
      message: 'Review possible private data in ' + ios + '/' + name,
    })
    await writeFile(file, 'fixture')
  }
  for (const folder of ['xcuserdata', 'project.xcworkspace/xcuserdata']) {
    const path = join(root, ios, project, folder)
    await mkdir(path, { recursive: true })
    await writeFile(join(path, 'state.xcuserstate'), new Uint8Array([0xff]))
  }
  await writeFile(join(root, ios, '.DS_Store'), new Uint8Array([0xff]))
  assert.deepEqual(Object.keys(await collectSources(root)), ['README.md'])
  await writeFile(join(root, ios, 'src/SleighApp.swift'), new Uint8Array([0xff]))
  await assert.rejects(collectSources(root), { code: 'ERR_ENCODING_INVALID_ENCODED_DATA' })
})

test('the iOS project rejects unknown files, misplaced Xcode data and links', async (t) => {
  const root = await fixture(t)
  for (const name of [
    'package.json',
    'src/extra.mjs',
    'src/Other.swift',
    'signing.p12',
    'node_modules/private.txt',
    'xcuserdata/state.xcuserstate',
    project + '/xcuserdata',
  ]) {
    const file = join(root, ios, name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, 'fixture')
    await assert.rejects(collectSources(root), /unrecognized/)
    await rm(file)
  }
  for (const name of ['src/SleighApp.swift', project + '/xcuserdata']) {
    const file = join(root, ios, name)
    await symlink('..', file)
    await assert.rejects(collectSources(root), /unrecognized/)
    await rm(file)
  }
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

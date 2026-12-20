import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { unzipSync } from 'fflate'
import { socialMedia, standalone } from './outputs.mjs'
import { createArchive } from './package.mjs'
import { releaseFiles } from './public-files.mjs'

export function verifyArchive(bytes, expected) {
  const seen = new Set()
  const files = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      assert.ok(Object.hasOwn(expected, name), 'Unexpected archive entry')
      assert.ok(!seen.has(name), 'Duplicate archive entry')
      assert.equal(originalSize, expected[name].length, 'Wrong length for ' + name)
      seen.add(name)
      return true
    },
  })
  for (const [name, data] of Object.entries(expected)) {
    assert.ok(seen.has(name), 'Missing ' + name)
    assert.ok(data.equals(files[name]), 'Archive differs at ' + name)
  }
  assert.equal(Buffer.compare(bytes, createArchive(expected)), 0, 'Unexpected ZIP metadata or encoding')
  return files
}

async function verify() {
  const { sources, site } = await releaseFiles()
  const social = { LICENSE: sources.LICENSE, 'SOCIAL.md': sources['SOCIAL.md'] }
  for (const file of socialMedia) social[file] = sources['media/' + file]
  const archive = async (label, files) => {
    const entries = verifyArchive(await readFile('Starlight-Sleigh-' + label + '.zip'), files)
    console.log(label, Object.keys(entries).length, 'entries verified')
    return entries
  }
  await archive('Web', site)
  await archive('Social', social)
  const files = await archive('Source', sources)
  const root = await mkdtemp(join(tmpdir(), 'sleigh-rebuild-'))
  try {
    for (const name of Object.keys(sources)) {
      const path = join(root, name)
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, files[name], { flag: 'wx' })
    }
    const options = { cwd: root, stdio: 'inherit' }
    execFileSync('npm', ['ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund'], options)
    execFileSync(process.execPath, ['scripts/build.mjs'], options)
    const offline = await readFile(standalone)
    assert.ok(offline.equals(await readFile(join(root, standalone))), 'Standalone rebuild differs')
    for (const [name, bytes] of Object.entries(site))
      assert.ok(bytes.equals(await readFile(join(root, 'dist', name))), 'Rebuild differs at ' + name)
    execFileSync(process.execPath, ['scripts/public-files.mjs'], options)
    execFileSync(process.execPath, ['--test', 'scripts/fast.test.mjs'], options)
    console.log('The extracted web source reproduced the site and standalone game byte for byte.')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
if (import.meta.main) await verify()

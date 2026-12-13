import { writeFile, rename } from 'node:fs/promises'
import { zipSync } from 'fflate'
import { releaseFiles } from './public-files.mjs'

const { sources, site } = await releaseFiles()
for (const [label, files] of [
  ['Source', sources],
  ['Web', site],
]) {
  const sorted = Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((name) => [name, files[name]]),
  )
  const bytes = zipSync(sorted, { level: 9, mtime: new Date(2000, 0, 1) })
  const archive = 'Starlight-Sleigh-' + label + '.zip'
  const temporary = archive + '.tmp'
  await writeFile(temporary, bytes, { flag: 'wx' })
  await rename(temporary, archive)
  console.log('Created', archive)
}

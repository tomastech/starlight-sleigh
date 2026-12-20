import { writeFile, rename } from 'node:fs/promises'
import { zipSync } from 'fflate'
import { socialMedia } from './outputs.mjs'
import { releaseFiles } from './public-files.mjs'

export function createArchive(files) {
  const sorted = Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((name) => {
        const data = files[name]
        if (!data) throw Error('Missing archive entry ' + name)
        return [name, /\.(?:jpe?g|png|mp4)$/i.test(name) ? [data, { level: 0 }] : data]
      }),
  )
  return zipSync(sorted, { level: 9, mtime: new Date(2000, 0, 1) })
}

if (import.meta.main) {
  const { sources, site } = await releaseFiles()
  const social = { 'SOCIAL.md': sources['SOCIAL.md'], LICENSE: sources.LICENSE }
  for (const name of socialMedia) social[name] = sources['media/' + name]
  for (const [label, files] of [
    ['Source', sources],
    ['Web', site],
    ['Social', social],
  ]) {
    const bytes = createArchive(files)
    const archive = 'Starlight-Sleigh-' + label + '.zip'
    const temporary = archive + '.tmp'
    await writeFile(temporary, bytes, { flag: 'wx' })
    await rename(temporary, archive)
    console.log('Created', archive)
  }
}

import { build } from 'esbuild'
import { CONFIG } from '@sleigh/util'
import { copyFile, readFile, mkdir, writeFile } from 'node:fs/promises'
import { metadata, sitemap } from './metadata.mjs'
import { checkOutputPaths, escapeNotice, fonts, notices, standalone, siteMedia } from './outputs.mjs'
const read = (path) => readFile(path, 'utf8')
let fontFaces = ''
const license = await read('LICENSE')
const thirdParty = await notices()
for (const [family, slug, weight] of fonts) {
  const dir = 'node_modules/@fontsource/' + slug
  const data = await readFile(dir + '/files/' + slug + '-latin-' + weight + '-normal.woff2')
  fontFaces +=
    '@font-face{font-family:"' +
    family +
    '";font-weight:' +
    weight +
    ';font-display:swap;src:url(data:font/woff2;base64,' +
    data.toString('base64') +
    ') format("woff2")}\n'
}
const css = fontFaces + (await read('apps/starlight-sleigh/src/style.css'))
const bundle = await build({
  entryPoints: ['apps/starlight-sleigh/src/index.js'],
  tsconfig: 'tsconfig.base.json',
  format: 'iife',
  bundle: true,
  target: 'es2020',
  legalComments: 'none',
  minify: true,
  write: false,
})
const settings =
  'globalThis.STARLIGHT_CONFIG = ' +
  JSON.stringify(CONFIG, (key, value) => (key === 'leaderboardAdapter' ? undefined : value), 2) +
  ';\n'
const js = settings + bundle.outputFiles[0].text
const page = await read('apps/starlight-sleigh/src/page.html')
const teaser = await read('apps/starlight-sleigh/src/teaser.html')
const script = 'sleigh.js'
const styles = 'winter.css'
await mkdir('dist', { recursive: true })
await checkOutputPaths()
const offline = page
  .replace(
    '%%METADATA%%',
    `<title>Starlight Sleigh · Race to Christmas</title>
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath fill='%23ffcb5d' d='M32 0L40 23L64 32L40 40L32 64L24 40L0 32L24 23Z'/%3E%3C/svg%3E">`,
  )
  .replace('%%TEASER%%', '')
  .replace('%%STYLE%%', () => '<script>\n' + settings + '</script>\n<style>' + css + '</style>')
  .replace(
    '%%SCRIPT%%',
    () =>
      '<script>' +
      bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') +
      '</script><template id="licenses">' +
      escapeNotice(license + '\n' + thirdParty) +
      '</template>',
  )
await Promise.all([
  writeFile(standalone, offline),
  writeFile('dist/' + script, js),
  writeFile('dist/' + styles, css),
  writeFile(
    'dist/index.html',
    page
      .replace('%%METADATA%%', () => metadata('game'))
      .replace('%%TEASER%%', '<a href="teaser.html" target="_blank" rel="noopener">Watch the teaser</a>')
      .replace('%%STYLE%%', '<link rel="stylesheet" href="' + styles + '">')
      .replace('%%SCRIPT%%', '<script src="' + script + '"></script>'),
  ),
  writeFile(
    'dist/teaser.html',
    teaser.replace('%%METADATA%%', () => metadata('teaser')).replace('%%FONTS%%', () => fontFaces),
  ),
  writeFile('dist/sitemap.xml', sitemap),
  ...siteMedia.map((name) => copyFile('media/' + name, 'dist/' + name)),
  writeFile('dist/LICENSE.txt', license),
  writeFile('dist/THIRD-PARTY.txt', thirdParty),
])
console.log('Built Starlight Sleigh.html and dist/index.html')

import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { CONFIG } from '@sleigh/util'
import { copyFile, readFile, mkdir, writeFile } from 'node:fs/promises'
import { manifest, mediaRevision, metadata, sitemap } from './metadata.mjs'
import {
  checkOutputPaths,
  coreFiles,
  escapeNotice,
  fonts,
  notices,
  standalone,
  siteMedia,
} from './outputs.mjs'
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
const publishable = process.env.SLEIGH_PUBLISHABLE_KEY || ''
if (publishable && !/^sb_publishable_[a-zA-Z0-9_-]{20,100}$/.test(publishable))
  throw Error('Expected a Supabase publishable key for the web build')
const teaser = await read('apps/starlight-sleigh/src/teaser.html')
const script = 'sleigh.js'
const styles = 'winter.css'
const sharedPolicy = "base-uri 'none'; form-action 'none'; object-src 'none';"
const gameAPI = publishable
  ? 'https://getcbeszeovqnymbxssl.supabase.co/rest/v1/rpc/sleigh_friends'
  : "'none'"
const webPolicy =
  sharedPolicy +
  " default-src 'none'; script-src 'self'; worker-src 'self'; manifest-src 'self'; style-src 'self'; font-src data:; img-src 'self' data: blob:; connect-src " +
  gameAPI +
  ';'
await mkdir('dist', { recursive: true })
await checkOutputPaths()
const offline = page
  .replace('%%POLICY%%', sharedPolicy + " connect-src 'none';")
  .replace('%%FRIENDS%%', '')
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
      .replace('%%POLICY%%', webPolicy)
      .replace('%%FRIENDS%%', '<meta name="sleigh-friends" content="' + publishable + '" />')
      .replace('%%METADATA%%', () => metadata('game', !!publishable))
      .replace(
        '%%TEASER%%',
        '<a href="teaser.html" target="_blank" rel="noopener" data-text="teaser">Watch the teaser</a>',
      )
      .replace('%%STYLE%%', '<link rel="stylesheet" href="' + styles + '">')
      .replace(
        '%%SCRIPT%%',
        '<script src="' + script + '"></script><script src="register.js"></script>',
      ),
  ),
  writeFile(
    'dist/teaser.html',
    teaser
      .replace('%%METADATA%%', () => metadata('teaser'))
      .replaceAll('%%REVISION%%', mediaRevision)
      .replace('%%FONTS%%', () => fontFaces),
  ),
  writeFile('dist/sitemap.xml', sitemap),
  writeFile('dist/manifest.webmanifest', JSON.stringify(manifest, null, 2) + '\n'),
  copyFile('apps/starlight-sleigh/src/register.js', 'dist/register.js'),
  ...siteMedia.map((name) => copyFile('media/' + name, 'dist/' + name)),
  writeFile('dist/LICENSE.txt', license),
  writeFile('dist/THIRD-PARTY.txt', thirdParty),
])
const worker = await read('apps/starlight-sleigh/src/worker.js')
const digest = createHash('sha256').update(worker)
for (const name of coreFiles) digest.update(name).update(await readFile('dist/' + name))
const revision = digest.digest('hex')
await writeFile(
  'dist/worker.js',
  worker.replace('__SLEIGH_CORE__', JSON.stringify({ revision, assets: coreFiles })),
)
console.log('Built Starlight Sleigh.html and dist/index.html')

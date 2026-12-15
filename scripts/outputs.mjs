import { lstat, readdir, readFile } from 'node:fs/promises'
import { lstatSync } from 'node:fs'
import { join } from 'node:path'
import { favicons, informationPaths, manifest } from './metadata.mjs'

const icons = ['sleigh-apple.png', ...favicons.concat(manifest.icons).map(({ src }) => src)]

export const coreFiles = [
  'index.html',
  'sleigh.js',
  'winter.css',
  'register.js',
  'manifest.webmanifest',
  ...icons,
]

export const socialMedia = [
  'Starlight-Sleigh.mp4',
  'Starlight-Sleigh-Square.mp4',
  'Starlight-Sleigh-Feed.mp4',
  'Starlight-Sleigh-Vertical.mp4',
  'starlight-sleigh.jpg',
  'starlight-sleigh-card.jpg',
  'starlight-sleigh-x.jpg',
  'starlight-sleigh-github.jpg',
  'starlight-sleigh-square.jpg',
  'starlight-sleigh-portrait.jpg',
  'starlight-sleigh-story.jpg',
  'sleigh-512.png',
]

export const siteMedia = [
  'starlight-sleigh.jpg',
  'starlight-sleigh-card.jpg',
  'starlight-sleigh-x.jpg',
  'starlight-sleigh-story.jpg',
  'starlight-sleigh-icon.png',
  'Starlight-Sleigh.mp4',
  'Starlight-Sleigh-Vertical.mp4',
  ...icons,
  ...manifest.screenshots.map(({ src }) => src),
]
export const webFiles = [
  'index.html',
  'teaser.html',
  'site.css',
  ...informationPaths.map((path) => path + '/index.html'),
  'sitemap.xml',
  'sleigh.js',
  'worker.js',
  'register.js',
  'manifest.webmanifest',
  'winter.css',
  'LICENSE.txt',
  'THIRD-PARTY.txt',
  ...siteMedia,
]
export const standalone = 'Starlight Sleigh.html'
export const fonts = [
  ['Berkshire Swash', 'berkshire-swash', 400],
  ['Nunito', 'nunito', 800],
  ['Cinzel', 'cinzel', 800],
]

export async function fontFaces() {
  let result = ''
  for (const [family, slug, weight] of fonts) {
    const dir = 'node_modules/@fontsource/' + slug
    const data = await readFile(dir + '/files/' + slug + '-latin-' + weight + '-normal.woff2')
    result +=
      '@font-face{font-family:"' +
      family +
      '";font-weight:' +
      weight +
      ';font-display:swap;src:url(data:font/woff2;base64,' +
      data.toString('base64') +
      ') format("woff2")}\n'
  }

  return result
}

export async function notices() {
  let text = 'Three.js\n' + (await readFile('node_modules/three/LICENSE', 'utf8'))
  const license = await readFile('LICENSE', 'utf8')
  text +=
    '\n\nQR Code Generator for JavaScript\n' +
    license.replace(/^Copyright .+$/m, 'Copyright (c) 2009 Kazuhiko Arase')
  for (const [family, slug] of fonts) {
    text +=
      '\n\n' + family + '\n' + (await readFile('node_modules/@fontsource/' + slug + '/LICENSE', 'utf8'))
  }
  return text
}

export function escapeNotice(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
}

export async function checkOutputPaths(root = '.') {
  const dist = join(root, 'dist')
  if (!(await lstat(dist)).isDirectory()) throw Error('Expected a local dist directory')
  for (const entry of await readdir(dist, { withFileTypes: true })) {
    if (entry.isDirectory() && informationPaths.includes(entry.name)) {
      for (const page of await readdir(join(dist, entry.name), { withFileTypes: true })) {
        if (!page.isFile() || page.name !== 'index.html')
          throw Error('Unexpected file in information directory')
      }
      continue
    }
    if (!entry.isFile() || !webFiles.includes(entry.name)) throw Error('Unexpected file in dist')
  }
  const offline = lstatSync(join(root, standalone), { throwIfNoEntry: false })
  if (offline && !offline.isFile()) throw Error('Expected a regular standalone file')
}

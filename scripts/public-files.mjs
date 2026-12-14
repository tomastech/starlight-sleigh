import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join, posix } from 'node:path'
import { checkOutputPaths, escapeNotice, notices, standalone, webFiles, siteMedia } from './outputs.mjs'

const reviewedMedia = new Map([
  ['media/sleigh-192.png', '79928c4e8612d0ddb7104c4b106a22ebc301a100c32b1d6b6f82feab3981bcd2'],
  ['media/sleigh-512.png', '6dba5e424370e3ea70ae08883119bd76b43e390ce41037c43313afb50cfb44bf'],
  ['media/sleigh-apple.png', '4da79cc72ea892551bd53934dca2ae1861c5e184581a5eddb9c228c9e870b159'],
  ['media/sleigh-maskable.png', '4c8898fe147242c35f50d63fcf2c99ee7c5c956db77870285b24ba60f891c0f2'],
  ['media/sleigh-tall.jpg', '1f66c2395d7365a10714285ba24284104b05eaf481dcc34740240be454bd1e43'],
  ['media/sleigh-wide.jpg', '677962593e9c585033eebfc26cce4615f61aae06520ec017e7c243b284e94bbb'],
  ['media/Starlight-Sleigh.mp4', '0511e0e90b5ed3741ca6e67a22bf2a3d6d467994841ba75f586f518c677e2102'],
  [
    'media/starlight-sleigh-card.jpg',
    '67ef6d84036068d1a310fd27f33c566811601c3d66b7e05acd239df2daddd923',
  ],
  [
    'media/starlight-sleigh-icon.png',
    '2e9a0114fb88f622c0d7090f57d6b6c00ca0824ba28d74e0be9a10dd2c80b073',
  ],
  ['media/starlight-sleigh.jpg', '037bfae7ae7efeec25dba8544dad6ff3707710fbd05b08b47970eb26505ae5cc'],
])

const rootFiles = [
  ...reviewedMedia.keys(),
  '.agents/skills/verify-starlight/SKILL.md',
  '.github/workflows/pages.yml',
  '.github/workflows/verify.yml',
  '.gitignore',
  '.prettierignore',
  '.prettierrc.json',
  '.umpire/config.json',
  '.umpire/project.md',
  'AGENTS.md',
  'LICENSE',
  'README.md',
  'eslint.config.mjs',
  'nx.json',
  'package-lock.json',
  'package.json',
  'supabase/migrations/20261213000000_friends.sql',
  'supabase/migrations/20261213172000_release_capacity.sql',
  'tsconfig.base.json',
]

const localOnly = new Set([
  '.git',
  '.nx',
  '.codex',
  '.vscode',
  '.idea',
  'coverage',
  'dist',
  'test-results',
  'playwright-report',
  standalone,
  'Starlight-Sleigh-Source.zip',
  'Starlight-Sleigh-Web.zip',
])

const projectFile =
  /^(?:apps\/[\w-]+|libs\/(?:domains\/[\w-]+|shared)\/[\w-]+)\/(?:(?:package|project|tsconfig)\.json|src\/[\w.-]+\.(?:js|mjs|css|html))$/
const script = /^scripts\/[a-z][\w.-]*\.mjs$/
const locale = /^libs\/domains\/game\/feature-flight\/src\/locales\/[a-z]{2}(?:-[A-Z]{2})?\.js$/
const signals = [
  /(?:\/(?:Users|home)\/[^/\s]+|[a-z]:[\\/]+Users[\\/]+[^\\/\s]+|file:\/\/\/)/i,
  /[\w.+-]{1,64}@[\w.-]+\.[a-z]{2,}\b/i,
  /-----BEGIN [\w ]*PRIVATE KEY-----/,
  /\b(?:sb_secret_|sbp_)[\w-]{10,}|\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/,
  /sb_publishable_[\w-]{20,}/,
  /\b(?:gh[pousr]_[\w-]{30,}|github_pat_[\w-]{40,}|npm_[\w-]{30,}|AKIA[A-Z0-9]{16})\b/,
  /(?:https?|postgres(?:ql)?):\/\/[^/\s]+:[^/\s]+@/i,
]

export function screen(name, text) {
  if (text.includes('\0') || signals.some((pattern) => pattern.test(text))) {
    throw Error('Review possible private data in ' + name)
  }
}

export async function collectSources(root = '.') {
  const sources = {}
  async function visit(directory) {
    for (const entry of await readdir(join(root, directory), { withFileTypes: true })) {
      const relative = posix.join(directory, entry.name)
      if (localOnly.has(relative) || entry.name === 'node_modules' || entry.name === '.DS_Store')
        continue
      if (entry.isDirectory()) {
        await visit(relative)
        continue
      }
      if (
        !entry.isFile() ||
        !(
          rootFiles.includes(relative) ||
          projectFile.test(relative) ||
          script.test(relative) ||
          locale.test(relative)
        )
      ) {
        throw Error('Review unrecognized source path in ' + (directory || 'workspace root'))
      }
      const bytes = await readFile(join(root, relative))
      if (reviewedMedia.has(relative)) {
        if (createHash('sha256').update(bytes).digest('hex') !== reviewedMedia.get(relative)) {
          throw Error('Review changed media before publishing ' + relative)
        }
      } else {
        screen(relative, new TextDecoder('utf-8', { fatal: true }).decode(bytes))
      }
      sources[relative] = bytes
    }
  }
  await visit('')
  return sources
}

export async function releaseFiles() {
  const sources = await collectSources()
  for (const name of rootFiles) {
    if (!sources[name]) throw Error('Missing source file ' + name)
  }
  await checkOutputPaths()
  const site = {}
  const license = sources.LICENSE.toString()
  const thirdParty = await notices()
  const browserKey = process.env.SLEIGH_PUBLISHABLE_KEY || ''
  const expected = '<meta name="sleigh-friends" content="' + browserKey + '" />'
  for (const name of webFiles) {
    const bytes = await readFile(join('dist', name))
    site[name] = bytes
    if (siteMedia.includes(name)) {
      if (!bytes.equals(sources['media/' + name]))
        throw Error('Published media changed since review: ' + name)
      continue
    }
    const text = bytes.toString()
    if (name === 'THIRD-PARTY.txt') {
      if (text !== thirdParty) throw Error('Third-party notices differ from installed licenses')
    } else if (name === 'LICENSE.txt') {
      if (text !== license) throw Error('Project license differs from source')
    } else if (name === 'index.html') {
      if (!text.includes(expected)) throw Error('Friends configuration differs from the selected build')
      screen(name, text.replace(expected, ''))
    } else {
      screen(name, text)
    }
  }
  const offline = await readFile(standalone, 'utf8')
  if (offline.includes('<meta name="sleigh-friends"'))
    throw Error('Unexpected offline Friends configuration')
  const included = escapeNotice(license + '\n' + thirdParty)
  if (!offline.includes(included)) throw Error('Missing standalone notices')
  screen(standalone, offline.replace(included, ''))
  console.log(
    'Checked %d source files, %d site files and the standalone game.',
    Object.keys(sources).length,
    webFiles.length,
  )
  return { sources, site }
}

if (import.meta.main) await releaseFiles()

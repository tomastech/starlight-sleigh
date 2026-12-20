import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join, posix } from 'node:path'
import { informationPaths } from './metadata.mjs'
import { checkOutputPaths, escapeNotice, notices, standalone, webFiles, siteMedia } from './outputs.mjs'

const reviewedMedia = new Map([
  ['media/sleigh-16.png', '8e7686eeb7034bfdcb9daee4a35abae5baebe7844a4ac9969e9887448853ac22'],
  ['media/sleigh-32.png', '332bd1e6dbe75a6c02ebfa866f7c89bc75e1858a2030dc1e768a7ba08ff8e69f'],
  ['media/sleigh-192.png', '22df7325f6c8a6d019bc863af7052d8adda9dc31a28c720958aa55af0acc2294'],
  ['media/sleigh-512.png', 'ffb3ac3997f769d5985dc6af7308a4d687ef9bf75a1731214e35e7ddfe888be4'],
  ['media/sleigh-apple.png', 'a049a841b09e8d189412d754b802fe5e7421de9564d24bcd18cd52bf2d61b507'],
  ['media/sleigh-maskable.png', '7b6fc217f87b053dc987f2166f2057a7fca420d5c0353aa685cff246ad91296d'],
  ['media/sleigh-tall.jpg', '1f66c2395d7365a10714285ba24284104b05eaf481dcc34740240be454bd1e43'],
  ['media/sleigh-wide.jpg', '677962593e9c585033eebfc26cce4615f61aae06520ec017e7c243b284e94bbb'],
  [
    'media/Starlight-Sleigh-Feed.mp4',
    '5eccbaa5963c1ac948fb3f3755311d8ef026ebcb93aefa1c3d990d8a79ea8ed1',
  ],
  [
    'media/Starlight-Sleigh-Square.mp4',
    '64b905294677375b25fe5b3106e3e4b215514cfe21a53c1bd8d7fb22ce10521e',
  ],
  [
    'media/Starlight-Sleigh-Vertical.mp4',
    'ec37a40f73730e3d71314d7c1fe2ee678d3b2666159e70118ad7740509b79246',
  ],
  ['media/Starlight-Sleigh.mp4', '70e88556e340dc1f6caf5976638b6b9b35b5de9a0b94190a03adfba62a44a8f0'],
  [
    'media/starlight-sleigh-card.jpg',
    '2e3dd081ee6f15806488f6b22e6227663acdbda0aa0c9913acc22d97ddf3e591',
  ],
  [
    'media/starlight-sleigh-github.jpg',
    'c1e940a449935c6ab205314808d84ff632d0046e242bbc338167db9e8641e8bf',
  ],
  [
    'media/starlight-sleigh-icon.png',
    '22df7325f6c8a6d019bc863af7052d8adda9dc31a28c720958aa55af0acc2294',
  ],
  [
    'media/starlight-sleigh-portrait.jpg',
    '18324437aeef1bad4fe3c0079e283a2f105638eb85b4d08273edf40e6b61cbaf',
  ],
  [
    'media/starlight-sleigh-square.jpg',
    '6cc3577e59fc66adb179132ca4975314c7c4538506a9163b485afe61fb1cf3e9',
  ],
  [
    'media/starlight-sleigh-story.jpg',
    '0b5c2c791b20002767d6b485309dd925c3f3d613614a799343c0b8b3d1b3fbb6',
  ],
  ['media/starlight-sleigh-x.jpg', '07c1561c454a4f3231be9e517a2d529de46ec47fefb44e038a9d6700aa90842d'],
  ['media/starlight-sleigh.jpg', '3fb8c1ae8e737ee70048179bbdd354ee37cb5ee1a2933761f4b235d731d1c21b'],
])

const fastPath = (name) => '.umpire/fast-paths/' + name + '.json'
const nativePaths = new Set(
  ['replay', 'ios', 'career', 'detail', 'bench', 'parity', 'review'].map(fastPath),
)
const rootFiles = [
  'scripts/Information.json',
  ...reviewedMedia.keys(),
  '.agents/skills/verify-starlight/SKILL.md',
  '.github/reuse.py',
  '.github/test_reuse.py',
  '.github/workflows/pages.yml',
  '.github/workflows/verify.yml',
  '.gitignore',
  '.prettierignore',
  '.prettierrc.json',
  '.umpire/config.json',
  '.umpire/project.md',
  ...['rules', 'web', 'site', 'friends', 'scene', 'packages'].map(fastPath),
  'AGENTS.md',
  'LICENSE',
  'README.md',
  'SOCIAL.md',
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
  'Starlight-Sleigh-Social.zip',
])

const iosRoot = 'apps/starlight-sleigh-ios/'
const iosArt = new Map([
  [iosRoot + 'src/LaunchTitle.png', '08594ca38381331426f33fe58a77b74fea8145e70771a18ca2881045cc0a140a'],
  [
    iosRoot + 'src/Assets.xcassets/AppIcon.appiconset/AppIcon.png',
    'b4fb2741b26e8e4ac8fe13c89a1b20dd2521dcf9d67407108ddf022e275258a5',
  ],
  [iosRoot + 'src/LaunchPhone.jpg', '144afaf391ea7cb472ef483ea7ef2c39e45423f2190c6638a117aa5679d6ab0e'],
  [iosRoot + 'src/LaunchWide.jpg', 'c6eec42b4de98f9623c24e21d5aabe2216383f68093ffd51c0ec37a8e722ca01'],
  [iosRoot + 'src/LaunchTablet.jpg', '6bf2c793ffc8b2b2896e04ecd003722b58152ec825c9cefa6fd59ff36f3d4633'],
])
const xcodeProject = iosRoot + 'StarlightSleigh.xcodeproj/'
const iosFiles = new Set([
  ...nativePaths,
  ...iosArt.keys(),
  iosRoot + 'src/Assets.xcassets/Contents.json',
  iosRoot + 'src/Assets.xcassets/AppIcon.appiconset/Contents.json',
  iosRoot + 'src/LaunchScreen.storyboard',
  iosRoot + 'src/launch-art.mjs',
  iosRoot + 'project.json',
  iosRoot + 'src/SleighApp.swift',
  iosRoot + 'src/simulator.mjs',
  iosRoot + 'src/FlightAudio.swift',
  iosRoot + 'src/Keepsake.swift',
  iosRoot + 'src/NativeGame.swift',
  iosRoot + 'src/ProgressStore.swift',
  iosRoot + 'src/native.js',
  iosRoot + 'GameCenter.md',
  iosRoot + 'GameCenter.json',
  iosRoot + 'GameCenter.entitlements',
  iosRoot + 'GameCenter.xcconfig',
  iosRoot + 'src/Pilot.swift',
  iosRoot + 'src/Medallion.swift',
  iosRoot + 'src/GameCenter.swift',
  iosRoot + 'DeviceQualification.md',
  iosRoot + 'tests/device-build.mjs',
  iosRoot + 'tests/device-preview.mjs',
  iosRoot + 'tests/pacing.mjs',
  iosRoot + 'tests/pacing.test.mjs',
  iosRoot + 'src/Passport.swift',
  iosRoot + 'src/FlightInformation.swift',
  iosRoot + 'src/Earcut.txt',
  iosRoot + 'tests/store-shots.mjs',
  iosRoot + 'tests/store-check.mjs',
  iosRoot + 'StoreListing.json',
  iosRoot + 'AppStore.md',
  iosRoot + 'src/tour.js',
  iosRoot + 'tests/tour.mjs',
  iosRoot + 'tests/game-center.mjs',
  iosRoot + 'tests/accessibility.mjs',
  iosRoot + 'tests/finale.mjs',
  iosRoot + 'src/PrivacyInfo.xcprivacy',
  iosRoot + 'tests/KeepsakeTests.swift',
  iosRoot + 'tests/ProgressChecks.swift',
  iosRoot + 'tests/native.mjs',
  iosRoot + 'tests/FlightTests.swift',
  iosRoot + 'tests/Parity.swift',
  iosRoot + 'tests/replay.js',
  iosRoot + 'tests/tapes.js',
  iosRoot + 'tests/tapes.json',
  iosRoot + 'tests/detail.mjs',
  iosRoot + 'tests/flightbench.mjs',
  iosRoot + 'tests/scenes.js',
  iosRoot + 'tests/parity.mjs',
  iosRoot + 'tests/frames.mjs',
  xcodeProject + 'project.pbxproj',
  xcodeProject + 'xcshareddata/xcschemes/StarlightSleigh.xcscheme',
  xcodeProject + 'xcshareddata/xcschemes/StarlightSleighPreview.xcscheme',
  xcodeProject + 'project.xcworkspace/contents.xcworkspacedata',
])
const xcodeUserData = new Set([
  xcodeProject + 'xcuserdata',
  xcodeProject + 'project.xcworkspace/xcuserdata',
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
  /\b(?:DEVELOPMENT_TEAM|DevelopmentTeam|SLEIGH_TEAM_ID)\s*=\s*["']?[A-Z0-9]{10}\b/,
  /\b[0-9a-f]{8}-[0-9a-f]{16}\b/i,
  /\b(?:SLEIGH_DEVICE_ID|UDID)\s*=\s*["']?[0-9a-f]{40}\b/i,
  /\bPROVISIONING_PROFILE(?:_SPECIFIER)?\s*=\s*["']?[A-Za-z0-9]/,
  /\bApple (?:Development|Distribution):\s+[^\n]+\([A-Z0-9]{10}\)/,
]

export function screen(name, text) {
  const support = ['hello', 'tomas.tech'].join('@')
  if (name === 'scripts/Information.json') text = text.replace('"contact": "' + support + '"', '')
  if (informationPaths.some((path) => name === path + '/index.html'))
    text = text.replace('<a href="mailto:' + support + '">' + support + '</a>', '')
  if (text.includes('\0') || signals.some((pattern) => pattern.test(text))) {
    throw Error('Review possible private data in ' + name)
  }
}

export async function collectSources(root = '.') {
  const sources = {}
  async function visit(directory) {
    for (const entry of await readdir(join(root, directory), { withFileTypes: true })) {
      const relative = posix.join(directory, entry.name)
      const ios = relative.startsWith(iosRoot) || nativePaths.has(relative)
      if (ios) {
        if (entry.isFile() && entry.name === '.DS_Store') continue
        if (entry.isDirectory() && xcodeUserData.has(relative)) continue
      } else if (localOnly.has(relative) || entry.name === 'node_modules' || entry.name === '.DS_Store')
        continue
      if (entry.isDirectory()) {
        await visit(relative)
        continue
      }
      const allowed = ios
        ? iosFiles.has(relative)
        : rootFiles.includes(relative) ||
          projectFile.test(relative) ||
          script.test(relative) ||
          locale.test(relative)
      if (!entry.isFile() || !allowed) {
        throw Error('Review unrecognized source path in ' + (directory || 'workspace root'))
      }
      const bytes = await readFile(join(root, relative))
      const digest = (ios ? iosArt : reviewedMedia).get(relative)
      if (digest) {
        if (createHash('sha256').update(bytes).digest('hex') !== digest) {
          throw Error('Review changed media before publishing ' + relative)
        }
      } else {
        screen(relative, new TextDecoder('utf-8', { fatal: true }).decode(bytes))
      }
      if (!ios) sources[relative] = bytes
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

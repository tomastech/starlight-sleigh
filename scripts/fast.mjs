import { execFileSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync } from 'node:fs'
import { parseArgs } from 'node:util'

const game = 'libs/domains/game/'
const ios = 'apps/starlight-sleigh-ios/'
const tests = ios + 'tests/'
const smoke = 'apps/starlight-sleigh-e2e/src/smoke.mjs'
const progress = [
  game + 'feature-flight/src/journal.test.js',
  game + 'feature-flight/src/treasures.test.js',
]
const native = existsSync(ios + 'project.json')
const run = (tool, ...args) => execFileSync(tool, args, { stdio: 'inherit' })
const node = (...args) => run(process.execPath, ...args)
function unit(...patterns) {
  const files = patterns.flatMap((pattern) => {
    const found = globSync(pattern)
    if (!found.length) throw Error('Missing checks for ' + pattern)
    return found
  })
  node('--test', '--test-reporter=dot', ...files)
}
const paths = {
  rules: {
    help: 'Flight, encounters, season, stamps, medals and treasures',
    run: () =>
      unit(
        game + 'util/src/*.test.js',
        game + 'data-access/src/passport.test.js',
        game + 'data-access/src/season.test.js',
        game + 'feature-flight/src/destination-award.test.js',
        ...progress,
      ),
  },
  web: { help: 'Compact touch flight in Chromium', build: true, run: () => node(smoke) },
  browsers: {
    help: 'Compact touch flight in Chromium, WebKit and Firefox',
    build: true,
    run: () => node(smoke, '--engine=all'),
  },
  site: {
    help: 'Local navigation, PWA and offline reload',
    build: true,
    run: () => node('scripts/verify-game.mjs', 'site'),
  },
  friends: {
    help: 'Local board logic and database rules',
    run: () => unit(game + 'data-access/src/friends.test.js', 'scripts/friends-database.test.mjs'),
  },
  scene: {
    help: 'Character, weather, gates, trail, smoke and scenery logic',
    run: () => unit(game + 'ui-kit-scene/src/*.test.js'),
  },
  packages: {
    help: 'Screen and rebuild the three archives offline',
    build: true,
    run: () => {
      node('scripts/package.mjs')
      node('scripts/verify-packages.mjs')
    },
  },
}
if (native)
  Object.assign(paths, {
    replay: {
      help: 'Check both flight recordings in both orientations without a browser',
      run: () => node(game + 'util/src/replay.mjs', tests + 'tapes.json'),
    },
    ios: {
      help: 'Offline WebKit launch, coal, resolution, treasure and bridge checks',
      build: true,
      run: () => node('--test', tests + 'native.mjs'),
    },
    career: {
      help: 'Swift progress and local Game Center rules on macOS',
      run: () => {
        unit(...progress, tests + 'game-center.mjs')
        mkdirSync('.nx/sleigh-ios', { recursive: true })
        const output = '.nx/sleigh-ios/ProgressChecks'
        run(
          'xcrun',
          'swiftc',
          '-warnings-as-errors',
          ios + 'src/ProgressStore.swift',
          ios + 'src/Pilot.swift',
          tests + 'ProgressChecks.swift',
          '-o',
          output,
        )
        run(output)
      },
    },
    detail: {
      help: 'Compare the sleigh and bell in WebKit, optionally with --baseline DIR',
      build: true,
      run: (baseline) => node(tests + 'detail.mjs', ...(baseline ? ['--baseline', baseline] : [])),
    },
    bench: {
      help: 'Profile cold flight and retry callbacks in desktop WebKit',
      build: true,
      run: () => node(tests + 'flightbench.mjs'),
    },
  })

export function select(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      baseline: { type: 'string' },
      list: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (values.help || values.list) return { names: [] }
  const defaults = native ? ['rules', 'replay', 'web', 'ios'] : ['rules', 'web']
  const names = [...new Set(positionals.length ? positionals : defaults)]
  for (const name of names)
    if (!Object.hasOwn(paths, name))
      throw Error('Unknown or unavailable check ' + name + '. Run npm run fast -- --list')
  if (values.baseline !== undefined && (!values.baseline || !names.includes('detail')))
    throw Error('--baseline requires detail and a trusted build directory')
  return { names, baseline: values.baseline }
}

if (import.meta.main) {
  const { names, baseline } = select(process.argv.slice(2))
  if (!names.length) {
    console.log('npm run fast -- [checks...]\nDefault checks include ' + select([]).names.join(', '))
    for (const [id, path] of Object.entries(paths)) console.log('  ' + id.padEnd(12) + path.help)
  }
  let built = false
  for (const name of names) {
    const path = paths[name]
    if (path.build && !built) {
      node('scripts/build.mjs')
      built = true
    }
    const start = performance.now()
    console.log('Running', name)
    path.run(baseline)
    console.log(name, 'finished in', ((performance.now() - start) / 1000).toFixed(1) + 's')
  }
}

import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const action = process.argv[2]
if (!['play', 'test', 'parity', 'rehearse'].includes(action))
  throw Error('Expected play, test, parity or rehearse')
const run = (tool, ...args) => execFileSync(tool, args, { stdio: 'inherit' })
const list = execFileSync('xcrun', ['simctl', 'list', 'devices', 'available', '--json'])
const devices = Object.entries(JSON.parse(list).devices)
  .filter(([runtime]) => runtime.includes('.iOS-'))
  .flatMap(([, items]) => items)
  .filter((device) => device.isAvailable)
const selected = process.env.SLEIGH_SIMULATOR
const parity = action === 'parity'
const rehearsal = action === 'rehearse'
const referencePhone = devices.find((device) =>
  /\.iPhone-(16-Pro|17|17-Pro|18-Pro)$/.test(device.deviceTypeIdentifier),
)
const simulator = selected
  ? devices.find((device) => device.udid === selected)
  : parity
    ? referencePhone
    : (devices.find((device) => device.state === 'Booted') ??
      devices.find((device) => /^iPhone \d/.test(device.name)) ??
      devices[0])
if (!simulator)
  throw Error(
    parity
      ? 'Select a 402 × 874 pt iPhone with SLEIGH_SIMULATOR=<UDID>'
      : 'Select an installed iOS simulator with SLEIGH_SIMULATOR=<UDID>',
  )
const rehearsalId = rehearsal ? randomUUID() : ''
const output = rehearsal
  ? join('.nx/sleigh-rehearsal', rehearsalId)
  : parity
    ? '.nx/sleigh-parity'
    : '.nx/sleigh-ios'
const configuration = rehearsal ? 'Release' : 'Debug'
const scheme = 'StarlightSleigh'
const destination = 'platform=iOS Simulator,id=' + simulator.udid
const args = [
  '-project',
  'apps/starlight-sleigh-ios/StarlightSleigh.xcodeproj',
  '-scheme',
  scheme,
  '-configuration',
  configuration,
  '-destination',
  destination,
  '-derivedDataPath',
  output,
  'CODE_SIGNING_ALLOWED=NO',
]
console.log('Using ' + simulator.name)
if (action === 'test') {
  run('xcodebuild', ...args, '-parallel-testing-enabled', 'NO', 'test')
} else {
  const suffix = rehearsal ? '.rehearsal-' + rehearsalId : ''
  if (rehearsal)
    args.push('SWIFT_ACTIVE_COMPILATION_CONDITIONS=SLEIGH_REHEARSAL', 'SLEIGH_TEST_SUFFIX=' + suffix)
  if (parity) args.push('SWIFT_ACTIVE_COMPILATION_CONDITIONS=DEBUG PARITY', 'SLEIGH_TEST_SUFFIX=.parity')
  run('xcodebuild', ...args, parity || rehearsal ? 'build-for-testing' : 'build')
  const app = join(output, 'Build/Products', configuration + '-iphonesimulator', scheme + '.app')
  const game = 'Starlight Sleigh.html'
  const html = readFileSync(join(app, game))
  if (!html.equals(readFileSync(game))) throw Error('Bundled game differs')
  run('xcrun', 'simctl', 'bootstatus', simulator.udid, '-b')
  if (rehearsal) {
    const id = 'tech.tomas.StarlightSleigh.prototype' + suffix
    const info = join(app, 'Info.plist')
    const identifier = execFileSync('plutil', ['-extract', 'CFBundleIdentifier', 'raw', info], {
      encoding: 'utf8',
    }).trim()
    if (identifier !== id) throw Error('Expected an isolated simulator app')
    if (existsSync(join(app, 'Parity.js')) || existsSync(join(app, '_CodeSignature')))
      throw Error('Expected an unsigned Release simulator build without replay scripts')
    const result = join(output, 'Release.xcresult')
    const installed = () => {
      const input = execFileSync('xcrun', ['simctl', 'listapps', simulator.udid])
      const apps = execFileSync('plutil', ['-convert', 'json', '-o', '-', '--', '-'], { input })
      return Object.hasOwn(JSON.parse(apps), id)
    }
    const removeRehearsal = () => {
      if (!installed()) return
      run('xcrun', 'simctl', 'uninstall', simulator.udid, id)
      if (installed()) throw Error('Could not remove the temporary rehearsal app')
    }
    if (installed()) throw Error('Expected a new simulator app')
    console.log(
      'Simulator rehearsal only. Standalone SHA-256',
      createHash('sha256').update(html).digest('hex'),
    )
    try {
      run(
        'xcodebuild',
        ...args,
        '-parallel-testing-enabled',
        'NO',
        '-resultBundlePath',
        result,
        '-only-testing:FlightTests/QualificationTests/testReleaseRehearsal',
        'test-without-building',
      )
      const summary = JSON.parse(
        execFileSync('xcrun', [
          'xcresulttool',
          'get',
          'test-results',
          'summary',
          '--path',
          result,
          '--compact',
        ]),
      )
      if (summary.passedTests !== 1 || summary.totalTestCount !== 1)
        throw Error('Expected one completed simulator rehearsal')
    } finally {
      removeRehearsal()
    }
    console.log('Simulator rehearsal complete. Review', result)
  } else if (parity) {
    const { compare } = await import('../tests/parity.mjs')
    await compare(simulator.udid, args, app, output)
  } else {
    run('xcrun', 'simctl', 'install', simulator.udid, app)
    run('xcrun', 'simctl', 'launch', simulator.udid, 'tech.tomas.StarlightSleigh.prototype')
    const developer = execFileSync('xcode-select', ['-p'], { encoding: 'utf8' }).trim()
    const hub = join(developer, '../Applications/DeviceHub.app')
    if (existsSync(hub)) run('open', hub)
    else run('open', '-a', 'Simulator', '--args', '-CurrentDeviceUDID', simulator.udid)
  }
}

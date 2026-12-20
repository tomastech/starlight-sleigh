import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { buildRelease } from './device-build.mjs'

const flags = process.argv.slice(2)
const verifyOnly = flags.length === 1 && flags[0] === '--verify-only'
assert.ok(
  verifyOnly || flags.every((flag) => ['--install', '--provision'].includes(flag)),
  'Use --install and/or --provision, or --verify-only by itself',
)
const { SLEIGH_TEAM_ID: team, SLEIGH_DEVICE_ID: device, SLEIGH_BUNDLE_ID: bundle } = process.env
assert.ok(team && /^[A-Z0-9]{10}$/.test(team), 'Set SLEIGH_TEAM_ID to the development team')
assert.ok(
  device && /^(?:[a-f0-9]{8}-[a-f0-9]{16}|[a-f0-9]{40})$/i.test(device),
  'Set SLEIGH_DEVICE_ID to the iPhone UDID',
)
assert.ok(
  bundle && /^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+){2,}$/i.test(bundle),
  'Set SLEIGH_BUNDLE_ID to a dedicated development identifier',
)

process.umask(0o077)
const root = resolve('.nx/sleigh-preview')
mkdirSync(root, { recursive: true })
const log = openSync(join(root, verifyOnly ? 'verify.log' : 'preview.log'), 'w', 0o600)
function run(tool, args, input) {
  return execFileSync(tool, args, { input, stdio: ['pipe', 'pipe', log] })
}
function phone(action, args, output) {
  const file = join(root, output + '.json')
  run('xcrun', [
    'devicectl',
    'device',
    ...action,
    '--device',
    device,
    '--timeout',
    '90',
    '--json-output',
    file,
    ...args,
  ])
  const report = JSON.parse(readFileSync(file))
  assert.ok(report.info.outcome === 'success', 'Device operation failed')
  return report.result
}
function property(input, key, type = 'raw') {
  return run('plutil', ['-extract', key, type, '-o', '-', '-'], input).toString().trim()
}
function verify(app) {
  run('codesign', ['--verify', '--deep', '--strict', app])
  const signed = run('codesign', ['-d', '--entitlements', '-', '--xml', app])
  const entitlements = JSON.parse(run('plutil', ['-convert', 'json', '-o', '-', '--', '-'], signed))
  const profile = run('security', ['cms', '-D', '-i', join(app, 'embedded.mobileprovision')])
  const devices = JSON.parse(property(profile, 'ProvisionedDevices', 'json'))
  assert.ok(
    devices.some((id) => id.toLowerCase() === device.toLowerCase()),
    'Profile excludes this phone',
  )
  assert.ok(Date.parse(property(profile, 'ExpirationDate')) > Date.now(), 'Expired provisioning profile')
  assert.ok(property(profile, 'TeamIdentifier.0') === team, 'Unexpected provisioning team')
  assert.ok(property(profile, 'Entitlements.get-task-allow') === 'true', 'Development profile required')
  assert.ok(entitlements['get-task-allow'] === true, 'Development entitlements required')
  assert.ok(entitlements['com.apple.developer.team-identifier'] === team, 'Wrong signing team')
  const prefix = property(profile, 'ApplicationIdentifierPrefix.0')
  const identifier = entitlements['application-identifier']
  assert.ok(identifier === prefix + '.' + bundle, 'Wrong signature identifier')
  const authorized = property(profile, 'Entitlements.application-identifier')
  assert.ok(
    authorized === identifier ||
      (authorized.startsWith(prefix + '.') &&
        authorized.endsWith('.*') &&
        identifier.startsWith(authorized.slice(0, -1))),
    'Profile excludes this app',
  )
  console.log('Verified development signature, profile, entitlements and phone eligibility.')
}
let step = 'inspect the paired iPhone'
function archive() {
  const info = phone(['info', 'details'], [], 'device')
  assert.ok(
    info.hardwareProperties.deviceType === 'iPhone' &&
      info.connectionProperties.pairingState === 'paired',
    'Pair the selected iPhone with Xcode',
  )
  assert.ok(
    info.deviceProperties.developerModeStatus === 'enabled',
    'Enable Developer Mode and confirm after restart',
  )
  step = 'archive the Release app with Apple Development signing'
  return buildRelease({ team, device, bundle, provision: flags.includes('--provision'), log })
}
try {
  const app = verifyOnly
    ? join(root, 'StarlightSleigh.xcarchive', 'Products', 'Applications', 'StarlightSleigh.app')
    : archive()
  step = 'verify the signed preview'
  verify(app)
  if (flags.includes('--install')) {
    step = 'install the preview on the iPhone'
    const installed = phone(['install', 'app'], [app], 'installation')
    assert.ok(
      installed.installedApplications.some((entry) => entry.bundleID === bundle),
      'Installation record missing',
    )
    console.log('Installed Starlight Sleigh on the selected iPhone.')
    step = 'launch the installed preview'
    const launched = phone(['process', 'launch'], [bundle], 'launch')
    assert.ok(launched.process?.processIdentifier, 'No app process reported')
    console.log('Launched the preview on the selected iPhone.')
  }
} catch (error) {
  const detail =
    error.code === 'ERR_ASSERTION'
      ? error.message.split('\n')[0]
      : 'See the private log under .nx/sleigh-preview/.'
  console.error('Could not ' + step + '. ' + detail)
  process.exitCode = 1
} finally {
  closeSync(log)
}

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const project = 'apps/starlight-sleigh-ios'
if (import.meta.main) {
  const flag = process.argv[2]
  assert.ok(!flag || flag === '--candidate')
  buildRelease(undefined, flag === '--candidate')
}

export function buildRelease(preview, candidate = false) {
  assert.ok(!preview || !candidate, 'Keep phone testing separate from distribution')
  const build = resolve(
    '.nx',
    candidate ? 'sleigh-candidate' : preview ? 'sleigh-preview' : 'sleigh-device',
  )
  const bundle = candidate
    ? 'tech.tomas.StarlightSleigh'
    : (preview?.bundle ?? 'tech.tomas.StarlightSleigh.prototype')
  const archive = join(build, 'StarlightSleigh.xcarchive')
  const products = join(archive, 'Products')
  const app = join(products, 'Applications/StarlightSleigh.app')
  const binary = join(app, 'StarlightSleigh')
  const options = [
    '-project',
    join(project, 'StarlightSleigh.xcodeproj'),
    '-scheme',
    preview ? 'StarlightSleighPreview' : 'StarlightSleigh',
    '-configuration',
    'Release',
    '-derivedDataPath',
    join(build, 'DerivedData'),
    ...(candidate
      ? ['-xcconfig', join(project, 'GameCenter.xcconfig'), 'PRODUCT_BUNDLE_IDENTIFIER=' + bundle]
      : []),
    ...(preview
      ? [
          'CODE_SIGNING_ALLOWED=YES',
          'CODE_SIGNING_REQUIRED=YES',
          'CODE_SIGN_STYLE=Automatic',
          'CODE_SIGN_IDENTITY=Apple Development',
          'DEVELOPMENT_TEAM=' + preview.team,
          'PRODUCT_BUNDLE_IDENTIFIER=' + preview.bundle,
          ...(preview.provision
            ? ['-allowProvisioningUpdates', '-allowProvisioningDeviceRegistration']
            : []),
        ]
      : ['CODE_SIGNING_ALLOWED=NO', 'CODE_SIGNING_REQUIRED=NO']),
    '-quiet',
  ]
  const stdio = preview ? ['ignore', preview.log, preview.log] : 'inherit'
  if (preview)
    execFileSync(
      'xcodebuild',
      [
        ...options,
        '-destination',
        'platform=iOS,id=' + preview.device,
        '-destination-timeout',
        '180',
        'build',
      ],
      { stdio },
    )
  execFileSync(
    'xcodebuild',
    [...options, '-destination', 'generic/platform=iOS', '-archivePath', archive, 'archive'],
    { stdio },
  )

  const run = (tool, ...args) => execFileSync(tool, args, { encoding: 'utf8' }).trim()
  const plist = (name) => JSON.parse(run('plutil', '-convert', 'json', '-o', '-', join(app, name)))
  const properties = JSON.parse(
    run('plutil', '-extract', 'ApplicationProperties', 'json', '-o', '-', join(archive, 'Info.plist')),
  )
  assert.deepEqual(readdirSync(products), ['Applications'])
  assert.deepEqual(readdirSync(join(products, 'Applications')), ['StarlightSleigh.app'])
  assert.equal(properties.ApplicationPath, 'Applications/StarlightSleigh.app')
  assert.deepEqual(properties.Architectures, ['arm64'])
  if (preview) {
    assert.ok(
      properties.Team === preview.team && properties.SigningIdentity?.startsWith('Apple Development:'),
      'Unexpected development signature',
    )
  } else
    assert.ok(!properties.Team && !properties.SigningIdentity, 'Unexpected archive signing metadata')

  const info = plist('Info.plist')
  for (const record of [properties, info]) {
    assert.ok(record.CFBundleIdentifier === bundle, 'Unexpected app ID')
    assert.equal(record.CFBundleShortVersionString, '1.0')
    assert.equal(record.CFBundleVersion, '1')
  }
  assert.equal(info.CFBundleExecutable, 'StarlightSleigh')
  assert.equal(info.CFBundlePackageType, 'APPL')
  assert.equal(info.CFBundleDisplayName, 'Starlight Sleigh')
  assert.equal(info.MinimumOSVersion, '17.0')
  assert.equal(info.ITSAppUsesNonExemptEncryption, false)
  assert.deepEqual(info.UIDeviceFamily, [1, 2])
  assert.equal(info.DTPlatformName, 'iphoneos')
  assert.equal(info.UILaunchStoryboardName, 'LaunchScreen')
  for (const device of ['iphone', 'ipad']) {
    const orientations = ['Portrait', 'LandscapeLeft', 'LandscapeRight']
    if (device === 'ipad') orientations.push('PortraitUpsideDown')
    assert.deepEqual(
      info['UISupportedInterfaceOrientations~' + device],
      orientations.map((name) => 'UIInterfaceOrientation' + name),
    )
    const icons = device === 'ipad' ? info['CFBundleIcons~ipad'] : info.CFBundleIcons
    assert.equal(icons.CFBundlePrimaryIcon.CFBundleIconName, 'AppIcon')
  }
  assert.deepEqual(plist('PrivacyInfo.xcprivacy'), {
    NSPrivacyAccessedAPITypes: [
      {
        NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
        NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
      },
    ],
  })

  assert.equal(run('xcrun', 'lipo', '-archs', binary), 'arm64')
  const commands = run('xcrun', 'otool', '-l', binary)
  assert.equal(commands.includes('GameKit.framework/GameKit'), candidate, 'Unexpected GameKit linkage')
  if (candidate) {
    const entitlements = run(
      'plutil',
      '-convert',
      'json',
      '-o',
      '-',
      join(project, 'GameCenter.entitlements'),
    )
    assert.deepEqual(JSON.parse(entitlements), { 'com.apple.developer.game-center': true })
    assert.match(
      readFileSync(join(project, 'GameCenter.xcconfig'), 'utf8'),
      /^CODE_SIGN_ENTITLEMENTS = \$\(SRCROOT\)\/GameCenter\.entitlements$/m,
    )
    console.log('Game Center Release candidate, unsigned. Verify entitlements again after signing.')
  }
  assert.doesNotMatch(commands, /XCTest|\.debug\.dylib/)
  assert.equal(commands.includes('LC_CODE_SIGNATURE'), Boolean(preview))
  const platform = run('xcrun', 'vtool', '-show-build', binary)
  assert.match(platform, /platform\s+IOS\b/)
  assert.match(platform, /minos\s+17\.0\b/)
  const symbols = join(archive, 'dSYMs/StarlightSleigh.app.dSYM')
  const uuid = (path) => run('xcrun', 'dwarfdump', '--uuid', path).match(/^UUID: (\S+) \(arm64\)/)?.[1]
  const id = uuid(binary)
  assert.ok(id)
  assert.equal(uuid(symbols), id, 'Archive symbols do not match the app')
  const executable = readFileSync(binary)
  for (const name of [
    'SLEIGH_FIXTURE_ID',
    'SleighTests.',
    '-flight-test',
    '-card-test',
    '-seed-test',
    '-route-test',
    '-launch-failure-test',
    '-launch-stall-test',
    '-invalid-card',
    '-parity',
  ])
    assert.ok(!executable.includes(name), 'Unexpected debug marker ' + name)

  const game = 'Starlight Sleigh.html'
  const resources = [
    'native.js',
    'tour.js',
    'Information.json',
    'Earcut.txt',
    'LaunchPhone.jpg',
    'LaunchTablet.jpg',
    'LaunchWide.jpg',
  ]
  const files = readdirSync(app, { recursive: true })
  const compiled = /^AppIcon[^/]*\.png$|^LaunchScreen\.storyboardc\/[^/]+\.nib$/
  assert.ok(
    files.some((name) => name.endsWith('.nib')),
    'Missing compiled launch screen',
  )
  assert.deepEqual(
    files.filter((name) => !compiled.test(name)).sort(),
    [
      ...(preview ? ['_CodeSignature', '_CodeSignature/CodeResources', 'embedded.mobileprovision'] : []),
      ...resources,
      game,
      'Assets.car',
      'Info.plist',
      'PkgInfo',
      'PrivacyInfo.xcprivacy',
      'StarlightSleigh',
      'LaunchTitle.png',
      'LaunchScreen.storyboardc',
      'LaunchScreen.storyboardc/Info.plist',
    ].sort(),
    'Unexpected or missing Release resources',
  )
  const title = run(
    'sips',
    '-g',
    'pixelWidth',
    '-g',
    'pixelHeight',
    '-g',
    'hasAlpha',
    join(app, 'LaunchTitle.png'),
  )
  assert.match(title, /pixelWidth: 2350\s+pixelHeight: 700\s+hasAlpha: yes/)
  for (const name of resources)
    assert.ok(
      readFileSync(join(app, name)).equals(
        readFileSync(
          name === 'Information.json' ? 'scripts/Information.json' : join(project, 'src', name),
        ),
      ),
      'Bundled resource differs: ' + name,
    )
  const content = JSON.parse(readFileSync(join(app, 'Information.json')))
  assert.match(content.contact, /^\S+@\S+\.\S+$/)
  assert.ok(content.effective.trim())
  for (const sections of [content.policy, content.support])
    assert.ok(sections.length && sections.every((entry) => entry.title.trim() && entry.text.trim()))
  assert.match(readFileSync(join(app, 'Earcut.txt'), 'utf8'), /Copyright \(c\) 2024, Mapbox/)
  const html = readFileSync(join(app, game))
  assert.ok(html.equals(readFileSync(game)), 'Bundled game differs')
  assert.ok(html.includes('<template id="licenses">'), 'Missing offline license text')
  console.log(
    (preview ? 'Development' : 'Unsigned') + ' ARM64 archive for iPhone and iPad. Standalone SHA-256',
    createHash('sha256').update(html).digest('hex'),
  )
  return app
}

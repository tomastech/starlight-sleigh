import assert from 'node:assert/strict'
import { chromium } from 'playwright'

export async function checkInstall(host, season, checks = {}) {
  const ci = process.env.CI === 'true'
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: ['--enable-unsafe-swiftshader'],
    deviceScaleFactor: ci ? 0.5 : 1,
    hasTouch: true,
    viewport: { width: 1080, height: 640 },
  })
  try {
    const page = context.pages()[0]
    if (ci) context.setDefaultTimeout(90000)
    const errors = []
    context.on('weberror', (failure) => errors.push(failure.error().message))
    await context.route(/^https?:/, (route) => {
      const request = route.request()
      if (request.method() === 'GET' && request.url().startsWith(host)) return route.continue()
      errors.push('Unexpected PWA request for ' + request.resourceType())
      return route.abort()
    })
    await context.clock.setFixedTime(season)
    await page.goto(host)
    await checkApp(page, host, checks)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

async function checkApp(page, host, checks) {
  const context = page.context()
  const link = page.locator('link[rel="manifest"]')
  const manifestUrl = new URL(await link.getAttribute('href'), host).href
  assert.ok(manifestUrl.startsWith(host))
  const response = await context.request.get(manifestUrl, { maxRedirects: 0 })
  assert.ok(response.ok())
  assert.match(response.headers()['content-type'], /^application\/manifest\+json\b/)
  const manifest = await response.json()
  const start = new URL(manifest.start_url, manifestUrl)
  assert.equal(start.href, host)
  assert.equal(new URL(manifest.scope, manifestUrl).href, host)
  assert.equal(manifest.id, '/starlight-sleigh/')
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.orientation, 'any')
  assert.equal(manifest.name, 'Starlight Sleigh')
  assert.ok(manifest.description && manifest.short_name)
  assert.equal(
    manifest.theme_color,
    await page.locator('meta[name=theme-color]').getAttribute('content'),
  )
  assert.equal(manifest.background_color, manifest.theme_color)
  assert.deepEqual(
    manifest.icons.filter((icon) => icon.purpose === 'any').map((icon) => icon.sizes),
    ['192x192', '512x512'],
  )
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.sizes === '512x512'))
  assert.deepEqual(manifest.screenshots.map((shot) => shot.form_factor).sort(), ['narrow', 'wide'])
  const touch = await page.locator('link[rel=apple-touch-icon]').getAttribute('href')
  for (const asset of [
    ...manifest.icons,
    ...manifest.screenshots,
    { src: touch, sizes: '180x180', type: 'image/png' },
  ]) {
    const url = new URL(asset.src, manifestUrl).href
    assert.ok(url.startsWith(host))
    const result = await context.request.get(url, { maxRedirects: 0 })
    assert.ok(result.ok())
    assert.equal(result.headers()['content-type'], asset.type)
    const dimensions = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      return [image.naturalWidth, image.naturalHeight]
    }, url)
    assert.equal(dimensions.join('x'), asset.sizes)
    if (asset.form_factor) {
      assert.ok(asset.label)
      assert.equal(dimensions[0] > dimensions[1], asset.form_factor === 'wide')
    }
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  assert.equal(scope, host)
  const devtools = await context.newCDPSession(page)
  const parsed = await devtools.send('Page.getAppManifest')
  assert.equal(parsed.url, manifestUrl)
  assert.deepEqual(parsed.errors, [])
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors, [])
  await devtools.detach()
  await checks.online?.(page, host)
  await context.setOffline(true)
  try {
    const fresh = await context.newPage()
    await page.close()
    const launch = await fresh.goto(start.href)
    assert.ok(launch.fromServiceWorker())
    for (const size of [16, 32]) {
      const icon = fresh.locator(`link[rel="icon"][sizes="${size}x${size}"]`)
      const type = await icon.evaluate(async (link) =>
        (await caches.match(link.href))?.headers.get('content-type'),
      )
      assert.equal(type, 'image/png')
    }
    await fresh.waitForSelector('#game[data-mode="title"]')
    await checks.offline?.(fresh)
    await fresh.tap('#start')
    await fresh.waitForSelector('#game[data-mode="run"]')
    await fresh.waitForFunction(() => document.querySelector('#passport span').textContent === '1')
    const again = await fresh.goto(host + 'index.html')
    assert.ok(again.fromServiceWorker())
    await fresh.waitForSelector('#game[data-mode="title"]')
    assert.equal(await fresh.textContent('#passport span'), '1')
  } finally {
    await context.setOffline(false)
  }
  console.error('Chromium installability, artwork, offline launch, touch flight and reload passed')
}

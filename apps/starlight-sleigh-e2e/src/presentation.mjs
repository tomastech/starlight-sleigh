import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

async function checkPreviews(browser) {
  const page = await browser.newPage({ javaScriptEnabled: false })
  await page.context().setOffline(true)
  const sitemap = await readFile('dist/sitemap.xml', 'utf8')
  const locations = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1])
  const [base] = locations
  assert.equal(new URL(base).protocol, 'https:')
  assert.ok(base.endsWith('/'))
  assert.deepEqual(locations, [base, base + 'teaser.html'])
  const content = async (key) => {
    const field = key.startsWith('og:') ? 'property' : 'name'
    return page.locator(`meta[${field}="${key}"]`).getAttribute('content')
  }
  for (const file of ['index.html', 'teaser.html']) {
    const url = file === 'index.html' ? base : base + file
    await page.goto(pathToFileURL(resolve('dist', file)).href)
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), url)
    assert.equal(await content('og:url'), url)
    assert.equal(await content('og:image:width'), '1200')
    assert.equal(await content('og:image:height'), '630')
    assert.equal(await content('twitter:card'), 'summary_large_image')
    assert.equal(await content('og:description'), await content('description'))
    for (const field of ['title', 'description', 'image', 'image:alt']) {
      assert.equal(await content('og:' + field), await content('twitter:' + field))
    }
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
    assert.equal(data.url, url)
    assert.equal(data['@type'], file === 'index.html' ? 'VideoGame' : 'VideoObject')
    const trailer = data.trailer ?? data
    assert.equal(trailer.duration, 'PT20S')
    assert.equal(trailer.url, base + 'teaser.html')
    assert.equal(trailer.contentUrl, await content('og:video'))
    assert.equal(trailer.thumbnailUrl, await content('og:image'))
  }
  const video = page.locator('video[controls]')
  assert.equal(base + (await video.getAttribute('src')), await content('og:video'))
  const poster = await video.getAttribute('poster')
  assert.equal(base + poster, await content('og:image'))
  const dimensions = await page.evaluate(async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    return [image.naturalWidth, image.naturalHeight]
  }, poster)
  assert.deepEqual(dimensions, [1200, 630])
  await page.close()
}

async function checkLanguages(browser) {
  const page = await browser.newPage({
    locale: 'fr-CA',
    timezoneId: 'America/New_York',
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    offline: true,
    reducedMotion: 'reduce',
  })
  if (process.env.CI === 'true') page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) errors.push('Unexpected external request')
  })
  await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'))
  await page.goto(pathToFileURL(resolve('Starlight Sleigh.html')).href)
  const ready = () => page.waitForSelector('#loading', { state: 'hidden' })
  await ready()
  const lang = () => page.getAttribute('html', 'lang')
  assert.equal(await lang(), 'fr')
  assert.equal(await page.innerText('#leaders'), 'Classement')
  await page.tap('#instructions + #language')
  assert.equal(await page.innerText('#detected'), 'Français')
  assert.equal(await page.getAttribute('#automatic', 'aria-pressed'), 'true')
  await page.tap('#languageList [lang="en"]')
  assert.equal(await lang(), 'en')
  await page.reload()
  await ready()
  assert.equal(await lang(), 'en')
  await page.press('#language', 'Enter')
  await page.press('#automatic', 'Enter')
  assert.equal(await lang(), 'fr')
  await page.reload()
  await ready()
  assert.equal(await lang(), 'fr')
  await page.tap('#instructions')
  assert.equal(await page.innerText('#helpPage h2'), 'Comment jouer')
  assert.equal(await page.locator('#helpPage strong').count(), 9)
  assert.deepEqual(await page.locator('[data-text="throws"] strong').allTextContents(), [
    'sucre d’orge',
    'charbon',
  ])
  await page.tap('#gotIt')
  await page.tap('#language')
  await page.tap('#languageList [lang="ar"]')
  assert.equal(await page.getAttribute('html', 'dir'), 'rtl')
  await page.tap('#preview')
  assert.equal(await page.innerText('#greeting h2'), 'ميلاد مجيد!')
  await page.tap('#language')
  await page.tap('#automatic')
  assert.equal(await page.innerText('#greeting h2'), 'Joyeux Noël !')
  await page.tap('#exitPreview')
  await page.tap('#start')
  assert.ok(await page.locator('#language').isHidden())
  await page.tap('#pauseGame')
  assert.equal(await page.innerText('#resume'), 'Reprendre')
  assert.match(await page.getAttribute('#atlas', 'aria-label'), /Suisse/)
  assert.deepEqual(errors, [])
  await page.close()
}

const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
try {
  await checkPreviews(browser)
  await checkLanguages(browser)
  const ci = process.env.CI === 'true'
  const page = await browser.newPage({ deviceScaleFactor: ci ? 0.5 : 1 })
  if (ci) page.setDefaultTimeout(90000)
  await page.context().setOffline(true)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.clock.setFixedTime(new Date(2027, 0, 1))
  await page.goto(pathToFileURL(resolve('Starlight Sleigh.html')).href)
  await page.waitForSelector('#loading', { state: 'hidden' })
  if (process.env.CAPTURE) await mkdir('test-results', { recursive: true })
  const check = async (name, selectors) => {
    const problems = await page.evaluate((ids) => {
      const boxes = ids
        .map((id) => ({ id, r: document.getElementById(id).getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0)
      const invalid = []
      for (let i = 0; i < boxes.length; i++) {
        const { id, r } = boxes[i]
        if (r.left < 0 || r.right > innerWidth + 0.01 || r.bottom > innerHeight + 0.01 || r.top < 0)
          invalid.push(id + ' is clipped')
        for (const { id: other, r: b } of boxes.slice(i + 1)) {
          if (
            Math.min(r.right, b.right) > Math.max(r.left, b.left) + 1 &&
            Math.min(r.bottom, b.bottom) > Math.max(r.top, b.top) + 1
          )
            invalid.push(id + ' overlaps ' + other)
        }
      }
      return invalid
    }, selectors)
    if (process.env.CAPTURE) await page.screenshot({ path: 'test-results/' + name + '.png' })
    for (const problem of problems) errors.push(name + ' ' + problem)
  }
  const sizes = [
    [320, 568],
    [360, 740],
    [390, 844],
    [568, 320],
    [667, 375],
    [844, 390],
    [768, 1024],
    [860, 810],
    [1280, 720],
    [1440, 900],
  ]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(100)
    await check('home-' + width, ['leaders', 'preview', 'start', 'bestLabel', 'clock', 'tools'])
  }
  await page.click('#preview')
  await page.waitForTimeout(1200)
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(100)
    await check('winner-' + width, ['exitPreview', 'tools', 'open', 'finalBoard', 'personal'])
  }
  assert.deepEqual(errors, [])
  console.log('Title and finale controls fit all', sizes.length, 'viewports')
} finally {
  await browser.close()
}

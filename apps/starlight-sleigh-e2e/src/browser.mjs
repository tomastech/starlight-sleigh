import { chromium, webkit, firefox } from 'playwright'
import { resolve } from 'node:path'
import { readFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { playFriends } from './friends.mjs'
import { checkInstall } from './pwa.mjs'

const local = pathToFileURL(resolve('Starlight Sleigh.html')).href
const screenshots = process.env.CAPTURE
if (screenshots) await mkdir('test-results', { recursive: true })
const shot = async (page, name) => {
  if (screenshots) await page.screenshot({ path: 'test-results/' + name + '.png' })
}
const season = new Date(2026, 11, 13, 16, 5, 45)
const ci = process.env.CI === 'true'
const date = (page, when) => page.clock.setFixedTime(when)
const ready = (page) => page.waitForSelector('#loading', { state: 'hidden' })
const mode = (page, value) => page.waitForSelector('#game[data-mode="' + value + '"]')
const fly = (page) =>
  page.evaluate(async () => {
    const boost = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const start = await frame()
    boost()
    let previous = start
    let elapsed = 0
    let frames = 0
    let next = 635,
      count = 0
    while (elapsed < 2460) {
      const ms = await frame()
      elapsed += Math.min(66, ms - previous)
      previous = ms
      frames++
      if (elapsed >= next) {
        boost()
        count++
        next += 635
      }
    }
    return {
      fps: Math.round((frames * 1000) / (previous - start)),
      count,
      score: +document.getElementById('score').textContent,
    }
  })

const paths = ['teaser.html', 'support/', 'privacy/']

async function checkGameLinks(page, section) {
  const links = page.locator(section + ' .gameLinks a:visible')
  assert.deepEqual(
    await links.evaluateAll((items) => items.map((a) => [a.getAttribute('href'), a.target, a.rel])),
    paths.map((path) => [path, '_blank', 'noopener']),
  )
  return links
}

async function checkSite(page, host) {
  await ready(page)
  await page.click('#instructions')
  assert.doesNotMatch(await page.textContent('#modal'), /%%[A-Z_]+%%/)
  const home = await page.locator('link[rel="canonical"]').getAttribute('href')
  assert.equal(home, 'https://starlight-sleigh.tomas.tech/')
  const links = await checkGameLinks(page, '#helpPage')
  const linked = await page.context().newPage()
  try {
    for (const [index, path] of paths.entries()) {
      const url = await links.nth(index).evaluate((a) => a.href)
      assert.equal(url, host + path)
      const response = await linked.goto(url)
      assert.equal(response.status(), 200)
      assert.equal(response.fromServiceWorker(), false, path + ' should stay outside the game cache')
      assert.equal(linked.url(), url)
      assert.equal(await linked.locator('link[rel="canonical"]').getAttribute('href'), home + path)
      const nav = linked.locator('nav.siteNav a:visible')
      assert.deepEqual(
        await nav.evaluateAll((items) => items.map((a) => [a.href, a.getAttribute('aria-current')])),
        ['', '', ...paths].map((target) => [host + target, target === path ? 'page' : null]),
      )
      assert.equal(await nav.first().innerText(), 'Starlight Sleigh')
      assert.equal(await nav.nth(1).innerText(), 'Play')
      if (path === 'teaser.html') continue
      assert.ok(await linked.locator('#web h2').isVisible())
      assert.ok(await linked.locator('#ios h2').isVisible())
      const contact = linked.locator('a[href^="mailto:"]')
      const address = ['hello', 'tomas.tech'].join('@')
      assert.equal(await contact.getAttribute('href'), 'mailto:' + address)
      assert.equal(await contact.innerText(), address)
      await contact.click({ trial: true })
    }
  } finally {
    await linked.close()
  }
  await page.click('#gotIt')
  assert.equal(await page.textContent('#passport span'), '')
  await page.click('#leaders')
  assert.equal(await page.locator('.row').count(), 10)
  assert.ok(await page.locator('#localBoard .gameLinks').isHidden())
  await page.fill('#name', 'Star Pilot')
  await page.click('#profile button')
  await page.click('#close')
  await page.reload()
  await ready(page)
  await checkPilot(page)
}

async function checkPilot(page) {
  await page.click('#leaders')
  assert.match(await page.locator('.row.me').textContent(), /Star Pilot/)
  await page.click('#close')
}

export function playSite(host) {
  return checkInstall(host, season, { online: checkSite, offline: checkPilot })
}

export async function play(name, host, offlineCheck) {
  const browserType = { chromium, webkit, firefox }[name]
  const ff = browserType === firefox
  const dir = ff ? await mkdtemp(tmpdir() + '/sleigh-firefox-') : null
  const opts = {
    viewport: offlineCheck ? { width: 320, height: 568 } : { width: 1280, height: 760 },
    hasTouch: !!offlineCheck,
    isMobile: !!offlineCheck && !ff,
    deviceScaleFactor: ci ? 0.5 : 1,
    acceptDownloads: true,
  }
  let context, browser
  const errors = []
  try {
    if (ff) {
      for (const folder of ['Documents', 'Downloads', 'Library/Application Support', 'Library/Caches'])
        await mkdir(dir + '/' + folder, { recursive: true })
      browser = await firefox.launch({
        env: {
          ...process.env,
          HOME: dir,
          CFFIXED_USER_HOME: dir,
          TMPDIR: dir + '/',
          MOZ_NO_REMOTE: '1',
        },
      })
      context = await browser.newContext(opts)
    } else {
      browser = await browserType.launch(
        browserType === chromium ? { channel: 'chromium', args: ['--enable-unsafe-swiftshader'] } : {},
      )
      context = await browser.newContext(opts)
    }
    const external = []
    const localOnly = async (route) => {
      if (host && route.request().url().startsWith(host)) return route.continue()
      external.push(route.request().resourceType())
      await route.abort()
    }
    await context.route(/^https?:/, localOnly)
    const page = context.pages()[0] || (await context.newPage())
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text())
        console.error(m.text())
      }
    })
    page.setDefaultTimeout(ci ? 90000 : 12000)
    const click = (selector) => page.click('#' + selector)
    const title = page.locator('#game')
    if (offlineCheck) {
      await page.clock.install({ time: new Date(season.getTime() - 1000) })
      await page.clock.pauseAt(season)
    } else await date(page, season)
    await context.setOffline(true)
    await page.goto(local)
    await ready(page)
    assert.equal(await page.locator('link[rel="manifest"],script[src="register.js"]').count(), 0)
    const ids = await page.locator('[id]').evaluateAll((els) => els.map((el) => el.id))
    assert.equal(new Set(ids).size, ids.length)
    await mode(page, 'title')
    assert.match(await page.title(), /Starlight Sleigh/)
    const shadow = await page.locator('#logo').evaluate((canvas) => {
      const { width, height } = canvas
      const context = canvas.getContext('2d')
      const visible = (x, y, w, h) =>
        context.getImageData(x, y, w, h).data.some((value, i) => i % 4 === 3 && value)
      return {
        painted: visible(0, 0, width, height),
        clipped:
          visible(0, 0, width, 2) ||
          visible(0, height - 2, width, 2) ||
          visible(0, 0, 2, height) ||
          visible(width - 2, 0, 2, height),
      }
    })
    assert.deepEqual(shadow, { painted: true, clipped: false }, 'Logo shadow must fade before the edge')
    assert.equal(await page.locator('.digits b').first().textContent(), '11')
    await shot(page, name + (offlineCheck ? '-compact' : '-offline'))
    if (offlineCheck) {
      await offlineCheck(page)
      assert.deepEqual(errors, [])
      assert.deepEqual(external, [])
      return
    }
    await page.press('#passport', 'Enter')
    assert.equal(await page.textContent('#passportProgress'), '0 / 20')
    assert.equal(await page.locator('#stamps li').count(), 20)
    await page.keyboard.press('Escape')
    await page.waitForSelector('#passport:focus')
    await click('instructions')
    assert.ok(await page.locator('#helpPage').isVisible())
    assert.equal(await page.locator('.gameLinks, #helpPage a, #localBoard a').count(), 0)
    assert.doesNotMatch(await page.textContent('#modal'), /%%[A-Z_]+%%/)
    await click('gotIt')
    await click('leaders')
    assert.ok(await page.locator('#friendsTab').isHidden())
    await click('close')
    await click('sound')
    assert.equal(await page.locator('#sound').getAttribute('aria-label'), 'Enable sound')
    await click('sound')
    await page.keyboard.press('Space')
    await mode(page, 'run')
    await page.keyboard.press('p')
    await mode(page, 'paused')
    await click('resume')
    await mode(page, 'over')
    await shot(page, name + '-end')
    await page.keyboard.press('Space')
    await mode(page, 'run')
    await click('pauseGame')
    await click('quit')
    await mode(page, 'over')
    await click('again')
    await mode(page, 'run')
    await mode(page, 'over')
    await click('return')
    await mode(page, 'title')
    await click('passport')
    assert.equal(await page.textContent('#passportProgress'), '1 / 20')
    assert.equal(await page.textContent('#stamps li.earned span'), 'Cagnes-sur-Mer')
    assert.equal(await page.getAttribute('#firstStamp', 'aria-label'), 'First stamp · Collected')
    assert.equal(await page.locator('#worldTour.earned').count(), 0)
    await click('close')
    console.error(
      name,
      'offline title, instructions, sound, keyboard, pause, collision, immediate retries passed',
    )
    await context.setOffline(false)
    await page.goto(host)
    await checkSite(page, host)
    if (browserType === chromium) {
      const flight = await fly(page)
      console.error('Live keyboard flight', flight)
      assert.ok(flight.score > 0)
      await shot(page, 'flight')
      await mode(page, 'over')
      await click('rank')
      await click('close')
      const best = Number(await page.textContent('#bestScore'))
      assert.ok(best >= flight.score)
      await page.reload()
      await ready(page)
      assert.equal(Number(await page.textContent('#record')), best)
      assert.equal(await page.textContent('#passport span'), '1')
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForFunction(() => {
        const canvas = document.getElementById('world')
        return Math.abs(canvas.width / canvas.height - innerWidth / innerHeight) < 0.003
      })
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      await shot(page, 'portrait')
    }
    await click('preview')
    await mode(page, 'finale')
    await page.waitForTimeout(1100)
    await shot(page, name + '-podium')
    assert.equal(await page.locator('#exitPreview').isVisible(), true)
    await click('open')
    await shot(page, name + '-gift')
    await page.mouse.click(page.viewportSize().width * 0.5, page.viewportSize().height * 0.5)
    await page.waitForSelector('#save', { timeout: ci ? 150000 : 45000 })
    await shot(page, name + '-ornament')
    const cx = page.viewportSize().width / 2
    await page.mouse.move(cx, 380)
    await page.mouse.down()
    await page.mouse.move(cx + 128, 380, { steps: 10 })
    await page.mouse.up()
    await shot(page, name + '-rotated')
    const [download] = await Promise.all([page.waitForEvent('download'), click('save')])
    assert.equal(download.suggestedFilename(), 'Starlight-Sleigh-2026.png')
    const pixels = await readFile(await download.path())
    assert.equal(pixels.readUInt32BE(16), 1200)
    assert.equal(pixels.readUInt32BE(20), 1500)
    if (screenshots) await download.saveAs('test-results/' + name + '-card.png')
    await page.evaluate(() => {
      Object.defineProperties(navigator, {
        canShare: { configurable: true, value: ({ files }) => files.length === 1 },
        share: {
          configurable: true,
          value: async ({ files }) => {
            document.body.dataset.share = files[0].name + ' ' + files[0].type
          },
        },
      })
    })
    await click('share')
    await page.waitForFunction(
      () => document.body.dataset.share === 'Starlight-Sleigh-2026.png image/png',
    )
    await click('replay')
    await click('exitPreview')
    await mode(page, 'title')
    assert.equal(await page.locator('.digits b').first().textContent(), '11')
    console.error(
      name,
      'local player, simulated rivals, preview, unwrapping, drag, 1200 x 1500 PNG passed',
    )
    await date(page, new Date(2026, 11, 24, 23, 59, 59))
    await page.waitForFunction(() => document.querySelector('.digits b:last-child').textContent === '01')
    await click('start')
    await date(page, new Date(2026, 11, 25, 0, 0, 0))
    await mode(page, 'finale')
    assert.equal(await page.locator('#exitPreview').isVisible(), false)
    assert.equal(await page.locator('#passport').isVisible(), true)
    await page.keyboard.press('Space')
    assert.equal(await title.getAttribute('data-stage'), 'gift')
    await date(page, new Date(2026, 11, 31, 23, 59, 55))
    await page.reload()
    await ready(page)
    await mode(page, 'finale')
    const stamps = await page.textContent('#passport span')
    await click('finalBoard')
    await checkGameLinks(page, '#localBoard')
    await click('close')
    await date(page, new Date(2027, 0, 1))
    await mode(page, 'title')
    assert.equal(await page.textContent('#record'), '0')
    assert.equal(await page.textContent('#passport span'), stamps)
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.error(
      name,
      'Christmas midnight, Dec 31, Jan 1 rollover, no browser errors or external requests passed',
    )
    if (browserType === firefox) return
    await page.close()
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: ci ? 0.5 : 2,
      isMobile: true,
      hasTouch: true,
    })
    if (ci) mobile.setDefaultTimeout(90000)
    mobile.on('pageerror', (e) => errors.push(e.message))
    await mobile.route(/^https?:/, localOnly)
    await date(mobile, season)
    await mobile.goto(host)
    await ready(mobile)
    await mobile.tap('#start')
    await mode(mobile, 'run')
    await mobile.touchscreen.tap(128, 356)
    await mobile.tap('#pauseGame')
    await mode(mobile, 'paused')
    await mobile.tap('#resume')
    await mode(mobile, 'over')
    await mobile.tap('#again')
    await mode(mobile, 'run')
    await mobile.setViewportSize({ width: 844, height: 390 })
    await mode(mobile, 'over')
    await mobile.tap('#return')
    await mode(mobile, 'title')
    await shot(mobile, name + '-landscape')
    await mobile.tap('#passport')
    assert.equal(await mobile.textContent('#passportProgress'), '1 / 20')
    await mobile.locator('#stamps li:last-child').scrollIntoViewIfNeeded()
    assert.ok(await mobile.locator('#close').isVisible())
    await mobile.tap('#close')
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.error(name, 'touch play, pause, retry and orientation change passed')
    if (browserType === chromium) {
      await mobile.close()
      await checkInstall(host, season)
      await playFriends(browser, host, { fly, season, shot })
    }
  } finally {
    await context?.close()
    await browser?.close()
    if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 4 })
  }
}

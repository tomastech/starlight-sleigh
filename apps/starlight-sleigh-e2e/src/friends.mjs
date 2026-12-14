import assert from 'node:assert/strict'
import jsQR from 'jsqr'

async function decodeInvite(page) {
  const qr = page.locator('#friendQR')
  await qr.waitFor()
  const { pixels, width, height } = await qr.evaluate((canvas) => {
    const { width, height } = canvas
    const image = canvas.getContext('2d').getImageData(0, 0, width, height)
    return { pixels: Array.from(image.data), width, height }
  })
  return jsQR(new Uint8ClampedArray(pixels), width, height)?.data
}

export async function playFriends(browser, host, { fly, season, shot }) {
  const endpoint = host + 'rest/v1/rpc/sleigh_friends'
  const requests = []
  const errors = []
  const ci = process.env.CI === 'true'
  async function pilot(width, height, locale) {
    const page = await browser.newPage({
      locale,
      viewport: { width, height },
      deviceScaleFactor: ci ? 0.5 : 1,
      hasTouch: true,
    })
    if (ci) page.setDefaultTimeout(90000)
    await page.clock.setFixedTime(season)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route(/^https?:/, async (route) => {
      const request = route.request()
      if (!request.url().startsWith(host)) {
        errors.push('Unexpected external request')
        return route.abort()
      }
      if (request.url() === endpoint) requests.push(request.postDataJSON())
      return route.continue()
    })
    return page
  }
  const creator = await pilot(390, 844, 'fr-FR')
  const guest = await pilot(960, 600, 'en-FR')
  try {
    await creator.goto(host + 'index.html?source=fixture')
    await creator.waitForSelector('#loading', { state: 'hidden' })
    await creator.tap('#leaders')
    await creator.tap('#friendsTab')
    assert.equal(await creator.textContent('#enterBoard'), 'Créer un classement')
    await creator.fill('#friendName', 'Bad Name')
    await creator.press('#friendName', 'Enter')
    assert.equal(requests.length, 0)
    await creator.fill('#friendName', 'Cocoa')
    await creator.tap('#enterBoard')
    await creator.waitForSelector('#friendRows .row.me')
    assert.deepEqual(
      requests.map((r) => r.p_action),
      ['create'],
    )
    await creator.tap('#invite')
    const link = await decodeInvite(creator)
    assert.ok(link?.startsWith(host + '#friends='))
    assert.match(new URL(link).hash, /^#friends=[a-f0-9]{32}$/)
    assert.ok(link === (await creator.inputValue('#inviteLink')))
    assert.ok(!link.includes(requests[0].p_player))
    await shot(creator, 'friends-invite')
    await creator.tap('#invite')
    await creator.goto('about:blank')
    await guest.goto(host)
    await guest.waitForSelector('#loading', { state: 'hidden' })
    await guest.goto(link)
    await guest.waitForSelector('#friendName')
    assert.equal(await guest.textContent('#enterBoard'), 'Join board')
    await guest.goBack()
    await guest.getByRole('button', { name: 'Create board' }).waitFor()
    await guest.goto(link)
    await guest.reload()
    await guest.waitForSelector('#friendName')
    await guest.waitForFunction(() => document.getElementById('modal').getAnimations().length === 0)
    await shot(guest, 'friends-join')
    assert.equal(requests.length, 1)
    await guest.fill('#friendName', 'cocoa')
    await guest.press('#friendName', 'Enter')
    await guest.getByText('That nickname is taken. Try another.').waitFor()
    await guest.fill('#friendName', 'Snow')
    await guest.press('#friendName', 'Enter')
    await guest.waitForSelector('#friendRows .row:nth-child(2)')
    assert.equal(requests[2].p_action, 'join')
    assert.notEqual(requests[0].p_player, requests[2].p_player)
    assert.match(await guest.textContent('#friendRows .me'), /Snow/)
    await guest.click('#close')
    const [response, flight] = await Promise.all([
      guest.waitForResponse(
        (r) => r.url() === endpoint && r.request().postDataJSON().p_action === 'score',
      ),
      fly(guest),
    ])
    assert.ok(flight.score > 0 && response.ok())
    await guest.waitForSelector('#game[data-mode="over"]')
    const score = await guest.textContent('#runScore')
    assert.equal(response.request().postDataJSON().p_score, Number(score))
    await guest.click('#again')
    await guest.waitForSelector('#game[data-mode="over"]')
    assert.equal(requests.filter((r) => r.p_action === 'score').length, 1)
    await guest.reload()
    await guest.waitForSelector('#loading', { state: 'hidden' })
    await guest.click('#leaders')
    await guest.waitForSelector('#friendRows .row.me:first-child')
    assert.equal(await guest.textContent('#friendRows .me span:last-child'), score)
    const guestTab = await guest.context().newCDPSession(guest)
    await guestTab.send('Page.setWebLifecycleState', { state: 'frozen' })
    await creator.goto(host)
    await creator.waitForSelector('#loading', { state: 'hidden' })
    await creator.tap('#leaders')
    await creator.waitForSelector('#friendRows .row:nth-child(2)')
    assert.match(await creator.textContent('#friendRows .me'), /Cocoa/)
    assert.match(await creator.textContent('#friendRows .row:first-child'), /Snow/)
    assert.equal(await creator.textContent('#friendRows .row:first-child span:last-child'), score)
    await shot(creator, 'friends-board')
    const creatorTab = await creator.context().newCDPSession(creator)
    await creatorTab.send('Page.setWebLifecycleState', { state: 'frozen' })
    await guestTab.send('Page.setWebLifecycleState', { state: 'active' })
    await guest.click('#leaveBoard')
    await guest.click('#confirmLeave')
    await guest.waitForSelector('#friendName')
    await guest.goto('about:blank')
    await creatorTab.send('Page.setWebLifecycleState', { state: 'active' })
    assert.equal(await creator.locator('#friendRows .row').count(), 2)
    await creator.tap('#refreshBoard')
    await creator.waitForSelector('#friendRows .row:only-child.me')
    await creator.tap('#leaveBoard')
    await creator.tap('#confirmLeave')
    await creator.waitForSelector('#friendName')
    assert.deepEqual(errors, [])
    console.error('Decoded QR, two friends, shared flight score, reload and leave passed')
  } finally {
    await Promise.all([creator.close(), guest.close()])
  }
}

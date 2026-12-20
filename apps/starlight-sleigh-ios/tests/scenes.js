export async function scenes(stage, tools) {
  const { click, text, frame, date, expect, capture, tap } = tools
  const element = (id) => document.getElementById(id)
  const root = document.documentElement
  const game = element('game').dataset
  const best = Number(text('record'))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const launch = () => document.querySelector('#start .touch').textContent
  expect(game.mode === 'title' && best > 0, 'Expected a saved flight on the title screen')

  if (stage === 'before') {
    const buttons = [...element('languageList').children]
    const languages = {}
    for (const button of buttons) {
      click('language')
      expect(element('modal').open && !element('languagePage').hidden, 'Language picker did not open')
      button.click()
      const code = button.lang
      expect(root.lang === code && launch().length > 0, 'Missing translation for ' + code)
      expect(root.dir === (code === 'ar' ? 'rtl' : 'ltr'), 'Wrong direction for ' + code)
      languages[code] = [launch(), text('leaders'), element('instructions').getAttribute('aria-label')]
    }
    expect(Object.keys(languages).length === 15, 'Expected 15 distinct languages')
    const previous = Object.getOwnPropertyDescriptor(navigator, 'languages')
    try {
      Object.defineProperty(navigator, 'languages', { configurable: true, value: ['zz'] })
      click('language')
      click('automatic')
      expect(root.lang === 'en' && launch() === 'Tap to Fly', 'English fallback failed')
    } finally {
      if (previous) Object.defineProperty(navigator, 'languages', previous)
      else delete navigator.languages
    }
    click('language')
    element('languageList').querySelector('[lang="ar"]').click()
    expect(root.lang === 'ar' && root.dir === 'rtl', 'Arabic selection failed')
    return { best, reduced, languages }
  }

  expect(stage === 'after' && root.lang === 'ar' && root.dir === 'rtl', 'Arabic did not persist')
  click('language')
  expect(element('detected').lang === 'fr', 'Expected French from the browser')
  click('automatic')
  expect(
    root.lang === 'fr' && root.dir === 'ltr' && launch() === 'Appuie pour voler',
    'Automatic French failed',
  )
  const digits = () => document.querySelector('#clock .digits').textContent
  const countdown = digits()
  expect(countdown === '00:00:00:05', 'Unexpected countdown')
  click('preview')
  expect(game.mode === 'finale' && !element('exitPreview').hidden, 'Preview did not open')
  const preview = text('personal')
  click('exitPreview')
  expect(game.mode === 'title' && Number(text('record')) === best, 'Preview changed the record')

  date(2026, 12, 24, 23, 59, 59)
  expect(digits() === '00:00:00:01', 'Expected one second to Christmas')
  click('start')
  frame(7)
  click('pauseGame')
  expect(game.mode === 'paused', 'Flight did not pause before midnight')
  date(2026, 12, 25)
  expect(
    game.mode === 'finale' && game.stage === 'winners' && element('exitPreview').hidden,
    'Midnight finale failed',
  )
  frame(144)
  const podium = text('personal')
  expect(podium === preview && podium.endsWith(' ' + best + ' pts'), 'Final standings changed')
  await capture('podium')
  click('open')
  expect(game.stage === 'gift' && element('giftAction').hidden, 'Expected a wrapped gift')
  await tap()
  frame(440)
  const gift = document.querySelector('#greeting h2').textContent
  expect(!element('giftAction').hidden && gift.length > 0, 'Gift did not open')
  await capture('gift')
  date(2026, 12, 31, 23, 59, 59)
  expect(game.mode === 'finale' && text('personal') === podium, 'Finale ended early')
  date(2027, 1, 1)
  const reset = text('record')
  expect(game.mode === 'title' && reset === '0', 'New season did not reset')
  return { best, reduced, countdown, podium, gift, reset }
}

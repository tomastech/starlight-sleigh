import test from 'node:test'
import assert from 'node:assert/strict'
import { createLanguage, languages, preferredLanguage } from './language.js'

test('browser priority wins regardless of region and unsupported tags fall back to English', () => {
  for (const [languages, expected] of [
    [['en-FR', 'fr-FR'], 'en'],
    [['fr-CA', 'en-US'], 'fr'],
    [['nl-FR', 'fr-CH'], 'fr'],
    [['xx-FR', 'nl-DE'], 'en'],
    [['bad tag', 'es-419'], 'es'],
    [['zh-Hant-HK'], 'zh-TW'],
    [['zh-Hans-TW'], 'zh'],
    [['zh-TW'], 'zh-TW'],
    [['zh-SG'], 'zh'],
    [['pt-PT'], 'pt'],
    [['__proto__', null, 7], 'en'],
  ])
    assert.equal(preferredLanguage({ languages, language: 'it' }), expected)
  assert.equal(preferredLanguage({ language: 'fr-FR' }), 'fr')
  assert.equal(preferredLanguage({ languages: [], language: 'lt-LT' }), 'lt')
  assert.equal(preferredLanguage({}), 'en')
})

test('only an explicit selection is stored and auto follows the browser again', () => {
  const values = new Map()
  const storage = {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  const browser = { languages: ['fr-FR', 'en'] }
  const lang = createLanguage(storage, browser)
  assert.equal(lang.t('language'), 'Langue')
  assert.equal(values.size, 0)
  assert.ok(lang.select('en'))
  assert.deepEqual([...values], [['sleigh.language', 'en']])
  const reopened = createLanguage(storage, browser)
  assert.equal(reopened.t('language'), 'Language')
  browser.languages = ['ja']
  assert.ok(reopened.select(''))
  assert.equal(reopened.code, 'ja')
  assert.equal(values.size, 0)
  values.set('sleigh.language', 'constructor')
  assert.equal(createLanguage(storage, browser).code, 'ja')
})

test('a player can still select a language when storage is disabled', () => {
  const blocked = () => {
    throw Error('disabled')
  }
  const lang = createLanguage(
    { getItem: blocked, setItem: blocked, removeItem: blocked },
    { language: 'en' },
  )
  assert.equal(lang.select('fr'), false)
  assert.equal(lang.t('language'), 'Langue')
  assert.equal(lang.select(''), false)
  assert.equal(lang.code, 'en')
})

test('all translations cover the same labels, country names, substitutions and highlighted phrases', () => {
  const en = languages.get('en').messages
  const keys = (obj) => Object.keys(obj).sort()
  const slots = (str) => (str.match(/\{\w+\}|\*/g) || []).sort()
  for (const [code, { messages }] of languages) {
    assert.equal(preferredLanguage({ language: code }), code)
    assert.deepEqual(keys(messages), keys(en), code)
    assert.deepEqual(keys(messages.countries), keys(en.countries), code)
    for (const [key, base] of Object.entries(en)) {
      if (typeof base !== 'string') continue
      assert.ok(messages[key].trim(), code + ' ' + key)
      assert.deepEqual(slots(messages[key]), slots(base), code + ' ' + key)
    }
  }
})

test('every language distinguishes the Christmas star from the award and lists all five pickup scores', () => {
  for (const [code, { messages }] of languages) {
    assert.notEqual(messages.christmasStar, messages.star, code)
    const scores = Array.from(messages.collect.matchAll(/\*(\d+)[^*]*\*/g), ([, n]) => Number(n))
    assert.deepEqual(scores, [3, 5, 7, 10, 15], code)
  }
})

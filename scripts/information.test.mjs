import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { informationPage } from './information.mjs'
import { screen } from './public-files.mjs'

const guide = JSON.parse(readFileSync(new URL('./Information.json', import.meta.url)))

test('the website covers both app editions and the offline guide omits Game Center', () => {
  for (const [page, topics] of [
    ['privacy', guide.policy],
    ['support', guide.support],
  ]) {
    const html = informationPage(page)
    screen(page + '/index.html', html)
    const ios = html.match(/<section id="ios">([\s\S]*?)<\/section>/)[1]
    assert.deepEqual(
      Array.from(ios.matchAll(/<h3>(.*?)<\/h3>/g), (match) => match[1]),
      topics.map(({ title }) => title),
    )
    assert.equal(new Set(topics.map(({ title }) => title)).size, topics.length)
    const guest = topics
      .filter((topic) => !topic.gameCenterOnly)
      .map(({ title, text }) => title + ' ' + text)
      .join(' ')
    assert.doesNotMatch(guest, /Game Center|Share new flights/)
    assert.match(guest, /Practice/)
    assert.match(guest, /XP/)
    assert.match(guest, /treasures/i)
    assert.match(ios, /Game Center/)
    assert.match(ios, /Share new flights/)
    assert.match(ios, /Play as guest/)
  }
})

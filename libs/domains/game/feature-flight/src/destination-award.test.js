import assert from 'node:assert/strict'
import test from 'node:test'
import { destinationAward } from './destination-award.js'

function setup() {
  const badge = {
    hidden: true,
    dataset: {},
    ownerDocument: { createElement: () => ({ style: { setProperty() {} } }) },
    querySelector: () => ({ append() {} }),
    getAnimations: () => [],
  }
  const elements = {
    destinationAward: badge,
    awardCity: {},
    awardLabel: {},
    awardCount: {},
    awardGlyph: { setAttribute() {} },
  }
  const played = []
  const award = destinationAward({
    $: (id) => elements[id],
    language: { city: (place) => place, t: (key) => key },
    route: ['Cagnes-sur-Mer', 'Zermatt'],
    sound: { play: (kind) => played.push(kind) },
  })
  return { award, badge, elements, played }
}

test('a border crossing during a treasure catch celebrates each badge once and then clears', () => {
  const { award, badge, elements, played } = setup()
  award.show('treasure', 0, 'shell', 1)
  award.update(0.5)
  award.show('stamp', 1, 'mountain', 2)
  assert.deepEqual(played, ['treasure'])
  assert.equal(elements.awardCity.textContent, 'Cagnes-sur-Mer')
  award.update(1.31)
  assert.equal(badge.hidden, false)
  assert.equal(elements.awardCity.textContent, 'Zermatt')
  assert.equal(elements.awardLabel.textContent, 'worldTour')
  assert.equal(elements.awardCount.textContent, '2 / 2')
  award.update(1.81)
  assert.equal(badge.hidden, true)
  assert.deepEqual(played, ['treasure', 'stamp'])
})

test('leaving a flight clears deferred badges and their sounds', () => {
  const { award, badge, played } = setup()
  award.show('treasure', 0, 'shell', 1)
  award.show('stamp', 1, 'mountain', 2)
  award.hide()
  award.update(2)
  assert.equal(badge.hidden, true)
  assert.deepEqual(played, ['treasure'])
})

export function destinationAward({ $, language, route, sound }) {
  const badge = $('destinationAward')
  const stars = badge.querySelector('.awardStars')
  const { t, city } = language
  let remaining = 0
  let pending

  for (let i = 0; i < 16; i++) {
    const star = badge.ownerDocument.createElement('i')
    const angle = Math.PI * (i / 15 - 0.5) * 1.08
    const reach = 1 + ((i * 7) % 5) * 0.12
    star.style.setProperty('--dx', (Math.sin(angle) * reach * 1.55).toFixed(2) + 'em')
    star.style.setProperty('--dy', (-Math.cos(angle) * reach).toFixed(2) + 'em')
    star.style.animationDelay = 90 + ((i * 71) % 260) + 'ms'
    stars.append(star)
  }

  function hide() {
    remaining = 0
    pending = null
    badge.hidden = true
  }

  function show(kind, index, glyph, count, origin) {
    if (remaining > 0 && badge.dataset.kind === 'treasure' && kind === 'stamp') {
      pending = () => show(kind, index, glyph, count)
      return
    }
    const restart = !badge.hidden
    remaining = 1.8
    badge.dataset.kind = kind
    badge.dataset.index = index
    $('awardGlyph').setAttribute('d', glyph)
    $('awardCity').textContent = city(route[index])
    let label = 'collected'
    if (kind === 'stamp') {
      if (count === 1) label = 'firstStamp'
      else if (count === route.length) label = 'worldTour'
      else label = 'passport'
    }
    $('awardLabel').textContent = t(label)
    $('awardCount').textContent = count + ' / ' + route.length
    badge.hidden = false
    if (restart)
      for (const animation of badge.getAnimations({ subtree: true })) animation.currentTime = 0
    if (origin) {
      const center = stars.getBoundingClientRect()
      stars.style.setProperty('--from-x', origin[0] - center.x + 'px')
      stars.style.setProperty('--from-y', origin[1] - center.y + 'px')
    }
    sound.play(kind)
  }

  function update(dt) {
    if (remaining <= 0) return
    remaining -= dt
    if (remaining > 0) return
    const next = pending
    pending = null
    if (next) next()
    else hide()
  }

  return { show, hide, update }
}

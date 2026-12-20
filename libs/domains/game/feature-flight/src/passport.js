import { createPassport } from '@sleigh/data-access'

const seals = [
  'M16 3v18H5L16 3Zm4 5 7 13h-7ZM3 24h26l-4 4H7Z',
  'M2 26 13 6l12 20ZM9 13l4 4 4-4m2 3 4-7 7 17h-5',
  'M28 16A12 12 0 1 1 4 16a12 12 0 1 1 24 0ZM16 8v9l6 3',
  'M16 3 8 14h4L5 24h22l-7-10h4ZM16 24v5',
  'M8 16V9h16v7M13 9V5h6v4M8 24l-4-7 12-4 12 4-4 7m-8-11v10M3 27q3-3 6 0t7 0 7 0 6 0',
  'M3 11 16 4l13 7H3Zm4 4v9m6-9v9m6-9v9m6-9v9M4 28h24',
  'M16 29V17M6 24l4-1L3 15l4-1V9l6 4-1-6 2 1 2-5 2 5 2-1-1 6 6-4v5l4 1-7 8 4 1H6Z',
  'M2 28h28M5 28V12h8V7h10v21m-5-21V3m8 25V16h3M9 17v2m0 4v1m8-12h2m-2 5h2m-2 5h2',
  'M22 16a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM16 3v3m0 20v3M3 16h3m20 0h3M7 7l2 2m14 14 2 2M7 25l2-2M23 9l2-2',
  'M26 5q-7-1-8 7T8 22q-9 0-5 5t8-2M19 11l-4-5h-4m10 3 4 5h4M10 19l-1-6H5m9 6 3 6h4M24 7h1',
  'M2 21h28M9 21a7 7 0 0 1 14 0M16 4v5M5 10l3 3m16 0 3-3M6 26h20',
  'M2 11 30 3M16 7v5M8 12h16l3 4v8l-3 3H8l-3-3v-8Zm-3 9h22m-15-9v9m8-9v9',
  'M16 3v26M5 10l22 12M5 22l22-12M12 5l4 4 4-4m-8 22 4-4 4 4M5 14l5-1-1-5m14 16-1-5 5-1M5 18l5 1-1 5m14-16-1 5 5 1',
  'M3 12h14a4 4 0 1 0-4-4M5 17h20a4 4 0 1 0-4-4M8 22h10a3 3 0 1 1-3 3',
  'M9 6h14l3 4v12l-3 3H9l-3-3V10ZM16 3v3M7 16h18M10 20h1m10 0h1M11 25l-3 4m13-4 3 4',
  'M16 10c-6-10-14 3-5 5-12 1-4 13 4 6 0 12 14 6 6-2 12 3 10-12-1-7 7-10-8-13-4-2Zm3 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  'M16 3v8m4 4a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm-6 4-5 10m9-10 5 10m-11-4h8M8 9q-5 6 0 12M24 9q5 6 0 12',
  'M4 9l7 6 5-10 5 10 7-6-3 14H7Zm4 18h16M16 17v2',
  'M5 24q0-5 6-8 5-5 10 0t5 8q-2 4-7 2t-7 0-7-2ZM6 10q5 0 3 5t-5-1 2-4Zm6-6q4 0 2 6t-5-1 3-5Zm8 0q5 0 2 6t-5-1 3-5Zm6 6q5 0 2 5t-5-1 3-4Z',
  'M15 4a12 12 0 1 0 13 15Q12 25 15 4ZM24 3v10m-5-5h10',
]

function stamp(name, index, earned, status) {
  const item = document.createElement('li')
  item.classList.toggle('earned', earned)
  item.setAttribute('aria-label', name + ' · ' + status)
  const seal = document.createElement('div')
  seal.setAttribute('aria-hidden', 'true')
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  icon.setAttribute('viewBox', '0 0 32 32')
  const path = document.createElementNS(icon.namespaceURI, 'path')
  path.setAttribute('d', seals[index])
  icon.append(path)
  const number = document.createElement('b')
  number.textContent = String(index + 1).padStart(2, '0')
  seal.append(icon, number)
  const label = document.createElement('span')
  label.textContent = name
  item.append(seal, label)
  return item
}

export function flightPassport({ $, language, store, route, dialog, host }) {
  const book = createPassport(store, route, host)
  const { t, city } = language
  const button = $('passport')
  const total = route.length
  const progress = () => book.count + ' / ' + total

  function update() {
    button.querySelector('span').textContent = book.count || ''
    button.setAttribute('aria-description', progress())
  }

  function display() {
    $('passportProgress').textContent = progress()
    $('passportHint').textContent = t(book.saved ? 'passportHint' : 'passportSession')
    const status = (earned) => t(earned ? 'collected' : 'toVisit')
    for (const [id, required] of [
      ['firstStamp', 1],
      ['worldTour', total],
    ]) {
      const earned = book.count >= required
      $(id).classList.toggle('earned', earned)
      $(id).setAttribute('aria-label', t(id) + ' · ' + status(earned))
    }
    const marks = [],
      stops = []
    route.forEach((place, i) => {
      const earned = book.has(i)
      const mark = document.createElement('i')
      mark.classList.toggle('earned', earned)
      marks.push(mark)
      stops.push(stamp(city(place), i, earned, status(earned)))
    })
    $('passportTrack').replaceChildren(...marks)
    $('stamps').replaceChildren(...stops)
  }

  button.addEventListener('click', async (event) => {
    if (button.hidden) return
    if (host) {
      if (!event.isTrusted) return
      try {
        if (
          await host.present({
            cities: route.map(city),
            language: language.code,
            title: t('passport'),
            hint: t('passportHint'),
            collected: t('collected'),
            missing: t('toVisit'),
            firstStamp: t('firstStamp'),
            worldTour: t('worldTour'),
            close: t('close'),
          })
        )
          return
      } catch {}
    }
    display()
    dialog('passportPage')
    $('modal').addEventListener('close', () => button.focus({ preventScroll: true }), { once: true })
  })

  update()
  return {
    async visit(place) {
      if (!(await book.visit(place))) return
      update()
      return { glyph: seals[route.indexOf(place)], count: book.count }
    },
    refresh() {
      book.refresh()
      update()
      if ($('modal').open && !$('passportPage').hidden) display()
    },
  }
}

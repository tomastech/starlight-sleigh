import { route } from '@sleigh/ui-kit-scene'

const motifs = {
  'Cagnes-sur-Mer':
    'M12 26 3 14Q2 8 8 9q1-5 5-3 3-4 6 0 4-2 5 3 6-1 5 5l-9 12Zm4-18v15M9 10l5 13m9-13-5 13M11 28h10',
  Zermatt: 'M2 26 15 4l5 9 3-3 7 16Zm7-12 5 3 3-4 3 3m0-3 4 8',
  Zurich: 'M11 6l1-4h8l1 4M11 26l1 4h8l1-4M27 16a11 11 0 1 1-22 0 11 11 0 1 1 22 0ZM16 9v8l5 2',
  Obeliai: 'M16 11C1 3 3 24 11 28l5-1 5 1C29 24 31 3 16 11Zm0 0q0-5-4-7m5 4q2-6 8-5-2 6-8 5Zm-7 7-1 4',
  Bergen: 'M8 28h16l-4-15h-8ZM9 13h14M11 12V8h10v4M9 7l7-5 7 5M3 9l4 1m18 0 4-1M11 21l10-4m-10 9 11-4',
  Edinburgh: 'M4 28V12h4v4h4V6h8v10h4v-4h4v16ZM16 6V2l7 2-7 2m-3 22v-5a3 3 0 1 1 6 0v5M16 11v3',
  Québec: 'M16 29v-7m0 1-9 2 2-4-6-6 4-1V9l6 4-1-6 2 1 2-6 2 6 2-1-1 6 6-4v5l4 1-6 6 2 4Z',
  'New York': 'M10 17h12l-3 5h-6Zm4 5 1 7h2l1-7M12 14c-6-5 2-6 1-11 5 2 5 5 5 7l4-4q3 6-2 8Z',
  'Mexico City':
    'M23 16a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3M16 13l3 3-3 3-3-3Z',
  Oaxaca:
    'M16 10Q15 4 5 5q-1 10 5 11-6 1-5 11 10 1 11-5 1 6 11 5 1-10-5-11 6-1 5-11-10-1-11 5Zm0 0 6 6-6 6-6-6ZM16 2v3m0 22v3M2 16h3m22 0h3',
  Cusco: 'M5 11l2-8 3 6 4-5-1 12h10l4-4-1 10v6h-3l-2-5h-7l-1 5h-3L8 16H4l-1-4Zm4 1h1m5 5 3 3 3-3',
  Valparaíso:
    'M20 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM16 11v18m-6-14h12M4 19q1 8 12 10 11-2 12-10M3 23l1-5 5 3m14 0 5-3 1 5',
  McMurdo:
    'M7 21q0-17 9-17t9 17q0 7-9 7t-9-7Zm0-6-4 8m22-8 4 8M9 29l4-2m10 2-4-2M12 11h1m6 0h1m-6 3 2 2 2-2M12 23q4-11 8 0',
  Wellington:
    'M7 29Q10 10 25 4M11 19 8 11m6 4-1-9m5 5 1-7m-1 7 9-1m-13 6 11-1m-14 6 10-1m-13 6 9-1M8 24l-4-7',
  Melbourne:
    'M10 6h12q4 0 4 4v13H6V10q0-4 4-4ZM13 6l-3-3h12l-3 3M6 16h20M16 8v8M10 20h1m10 0h1M11 23l-5 6m15-6 5 6M9 27h14',
  Kyoto:
    'M16 5c8-6 8 5 5 7 8-5 12 7 4 7 6 7-3 14-9 5-6 9-15 2-9-5-8 0-4-12 4-7-3-2-3-13 5-7Zm3 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  Shanghai:
    'M11 4h10v3H11Zm0 3C2 8 2 21 11 22h10C30 21 30 8 21 7Zm0 15v3h10v-3M14 8q-5 6 0 13m4-13q5 6 0 13M16 25v5',
  Jaipur: 'M5 28V13q0-5 11-10 11 5 11 10v15Zm6 0V17q0-3 5-6 5 3 5 6v11M3 14h6m14 0h6M16 3V1',
  Nairobi:
    'M16 3l5 3 6 1 1 7 2 4-5 7-9 5-9-5-5-7 2-4 1-7 6-1ZM8 10l5 2h6l5-2-2 9-6 6-6-6Zm4 6h1m6 0h1m-4 6v-3m-2 0h4',
  Marrakech: 'M16 2l4 5h5v5l5 4-5 4v5h-5l-4 5-4-5H7v-5l-5-4 5-4V7h5Zm0 7-7 7 7 7 7-7Zm0 6v2',
}

const enamel = ['#19758c', '#5748aa', '#255baa', '#a3214b', '#137660']

function medallion(game) {
  const doc = game.ownerDocument
  const marker = doc.createElement('div')
  marker.id = 'treasure'
  marker.hidden = true
  marker.style.cssText =
    'position:absolute;top:0;left:0;pointer-events:none;display:flex;align-items:center;will-change:transform'
  const icon = doc.createElementNS('http://www.w3.org/2000/svg', 'svg')
  icon.setAttribute('viewBox', '0 0 32 32')
  icon.setAttribute('aria-hidden', 'true')
  icon.style.cssText =
    '--diameter:clamp(28px,min(10vw,8vh),60px);width:var(--diameter);height:var(--diameter);padding:calc(var(--diameter) / 10);flex:none;border-radius:50%;border:2px solid #fff3ae;background:radial-gradient(circle at 38% 18%,var(--enamel),#121739);box-shadow:inset 0 0 0 2px #e39828,0 0 0 1px #882a08,0 0 12px 3px #ffd961cc,0 3px 4px #1a082c;stroke:#fff4b6;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round'
  const glyph = doc.createElementNS(icon.namespaceURI, 'path')
  icon.append(glyph)
  marker.append(icon)
  game.querySelector('#shade').after(marker)
  return { marker, glyph }
}

export function createTreasures({ game, world, flight, collected, onCollect }) {
  const { marker, glyph } = medallion(game)
  let target
  let missed
  let until = 0

  function hide() {
    if (!marker.hidden) marker.hidden = true
  }

  function reset() {
    target = missed = null
    until = 0
    hide()
  }

  function has(index) {
    return collected.has(index)
  }

  function choose({ from, to, blend }) {
    const place = blend < 0.5 ? from : to
    const index = route.indexOf(place)
    if (index < 0 || has(index)) return
    let gate
    for (const candidate of flight.gates) {
      if (candidate.x < 5.5 || candidate.x > 10) continue
      if (missed?.index === index && candidate.index < missed.next) continue
      if (!gate || candidate.x < gate.x) gate = candidate
    }
    if (!gate) return
    const side = gate.itemY === gate.y ? (index % 2 ? 1 : -1) : gate.itemY > gate.y ? -1 : 1
    marker.dataset.destination = String(index)
    marker.style.setProperty('--enamel', enamel[index % enamel.length])
    glyph.setAttribute('d', motifs[place.name])
    return { gate, number: gate.index, side, index, place, previous: null }
  }

  function update(journey) {
    if (flight.crashed) return hide()
    if (flight.time < until) return
    if (target && (target.gate.index !== target.number || has(target.index))) target = null
    target ??= choose(journey)
    if (!target) return hide()
    const { gate, number, side, index, place } = target
    const x = gate.x - 0.95
    const y = gate.y + side * Math.min(1, gate.half - 1.05)
    const current = { x, y: flight.altitude - y, angle: flight.angle }
    const caught = flight.touchesTreasure(target.previous ?? current, current, world.scale)
    target.previous = current
    if (caught) {
      target = null
      until = flight.time + 1.1
      hide()
      onCollect(index, motifs[place.name], { x, y })
      collected.add(index)
      return
    } else if (x < -4) {
      missed = { index, next: number + 3 }
      target = null
      return hide()
    } else {
      const [left, top] = world.projectGate(x, y)
      marker.style.opacity = String(Math.min(1, (x + 4) / 2))
      marker.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0) translate(-50%,-50%)'
    }
    if (marker.hidden) marker.hidden = false
  }

  return { update, reset, hide }
}

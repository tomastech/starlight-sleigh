import * as T from 'three'

const gold = 0xffc16a
const post = 0x3c2a38

function flagpole(b, x, flag) {
  const white = 0xfff9ea
  const red = 0xea263c
  b.pane(x, 0.79, 0, 0.036, 0.75, post)
  b.circle(x, 1.18, 0.035, 0.047, gold, 8)
  const square = flag === 'ch'
  const center = x + (square ? 0.22 : 0.33)
  b.pane(center, 0.9, 0.012, square ? 0.44 : 0.66, 0.44, square ? red : white, 1.8)
  if (square) {
    b.pane(center, 0.9, 0.024, 0.28, 0.088, white, 1.8)
    b.pane(center, 0.9, 0.032, 0.088, 0.28, white, 1.8)
  } else if (flag === 'jp') {
    b.circle(center, 0.9, 0.024, 0.132, red)
  } else if (flag === 'pe') {
    for (const s of [-1, 1]) b.pane(center + s * 0.22, 0.9, 0.024, 0.22, 0.44, red, 1.8)
  } else if (flag === 'fr') {
    b.pane(center - 0.22, 0.9, 0.024, 0.22, 0.44, 0x2143a2, 1.8)
    b.pane(center + 0.22, 0.9, 0.024, 0.22, 0.44, red, 1.8)
  } else if (flag === 'lt') {
    for (const [i, color] of [0xfdb913, 0x006a44, 0xc1272d].entries())
      b.pane(center, 0.9 + (1 - i) * 0.146, 0.024, 0.66, 0.147, color, 1.8)
  } else if (flag === 'scotland') {
    b.pane(center, 0.9, 0.024, 0.66, 0.44, 0x1662ad, 1.8)
    for (const side of [-1, 1])
      b.line(
        [center - 0.307, 0.9 - side * 0.208, 0.034],
        [center + 0.307, 0.9 + side * 0.208, 0.034],
        0.07,
        white,
      )
  } else if (flag === 'cn') {
    b.pane(center, 0.9, 0.024, 0.66, 0.44, red, 1.8)
    b.circle(center - 0.21, 0.99, 0.034, 0.064, gold, 5)
    for (const dy of [-0.11, -0.04, 0.04, 0.11])
      b.circle(center - 0.048 - Math.abs(dy) * 0.39, 0.982 + dy, 0.034, 0.019, gold, 5)
  }
}

export function stationSign(b, { name, sky, flag = '' }) {
  const panel = document.createElement('canvas')
  panel.width = 384
  panel.height = 96
  const p = panel.getContext('2d')
  const enamel = p.createLinearGradient(0, 0, 0, 96)
  enamel.addColorStop(0, '#' + sky.toString(16).padStart(6, '0'))
  enamel.addColorStop(1, '#112037')
  const map = new T.CanvasTexture(panel)
  map.colorSpace = T.SRGBColorSpace
  let current
  function paint(text) {
    if (text === current) return
    current = text
    p.fillStyle = enamel
    p.fillRect(0, 0, 384, 96)
    p.strokeStyle = '#f3bd68'
    p.lineWidth = 4
    p.strokeRect(6, 6, 372, 84)
    p.fillStyle = '#fff2c4'
    p.font = '800 56px Nunito, sans-serif'
    p.textAlign = 'center'
    p.fillText(text.toUpperCase(), 192, 68, 332)
    map.needsUpdate = true
  }
  paint(name)
  const width = Math.max(2.45, name.length * 0.246)
  const height = 2.45 / 4
  b.move(0, 0, 0)
  if (flag) flagpole(b, 0.13 - width / 2, flag)
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.13)
    b.block(x, -2.57, 0, 0.097, 6, 0.15, post)
    b.circle(x, 0.46, 0.04, 0.073, gold, 10)
    b.glow(x, 0.46, 0.08, 0.31, gold, 1, 0.5)
  }
  b.block(0, 0, 0.08, width + 0.09, height + 0.1, 0.16, post)
  b.block(0, height / 2 + 0.06, 0.1, width + 0.13, 0.067, 0.23, 0xf1edff)
  const lettering = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({ map, fog: false }),
  )
  lettering.position.z = 0.09
  const group = b.finish()
  group.position.y = -4.78 * group.scale.y
  group.add(lettering)
  return { group, paint }
}

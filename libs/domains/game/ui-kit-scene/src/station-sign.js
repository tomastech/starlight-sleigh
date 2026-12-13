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
  }
}

export function stationSign(b, { name, sky, flag }) {
  const panel = document.createElement('canvas')
  panel.width = 384
  panel.height = 96
  const p = panel.getContext('2d')
  const enamel = p.createLinearGradient(0, 0, 0, 96)
  enamel.addColorStop(0, '#' + sky.toString(16).padStart(6, '0'))
  enamel.addColorStop(1, '#112037')
  p.fillStyle = enamel
  p.fillRect(0, 0, 384, 96)
  p.strokeStyle = '#f3bd68'
  p.lineWidth = 4
  p.strokeRect(6, 6, 372, 84)
  p.fillStyle = '#fff2c4'
  p.font = '800 56px Nunito, sans-serif'
  p.textAlign = 'center'
  p.fillText(name.toUpperCase(), 192, 68, 332)
  const map = new T.CanvasTexture(panel)
  map.colorSpace = T.SRGBColorSpace
  const width = 2.45
  b.move(0, 0, 0)
  if (flag) flagpole(b, 0.13 - width / 2, flag)
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.13)
    b.block(x, -2.57, 0, 0.097, 6, 0.15, post)
    b.circle(x, 0.46, 0.04, 0.073, gold, 10)
    b.glow(x, 0.46, 0.08, 0.31, gold, 1, 0.5)
  }
  b.block(0, 0, 0.08, width + 0.09, width / 4 + 0.1, 0.16, post)
  b.block(0, width / 8 + 0.06, 0.1, width + 0.13, 0.067, 0.23, 0xf1edff)
  const lettering = new T.Mesh(
    new T.PlaneGeometry(width, width / 4),
    new T.MeshBasicMaterial({ map, fog: false }),
  )
  lettering.position.z = 0.09
  const group = b.finish()
  group.position.y = -4.78 * group.scale.y
  group.add(lettering)
  return group
}

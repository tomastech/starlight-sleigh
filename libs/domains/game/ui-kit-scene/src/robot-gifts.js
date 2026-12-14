import { Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { joint } from './hero.js'
import { fade, mix } from './sculpt.js'

const snow = 0xfff9ec
const feathers = 0x182849
const red = 0xdc1238
const gold = 0xffc239
const mint = 0x16b498
const { sin, cos, PI } = Math

function ledge(s, group, block) {
  const rail = (color, y, width, height, depth) =>
    s.add(group, block, color, [-0.604, y, 0.079], [width, height, depth])
  rail(0x075050, -0.934, 2.44, 0.232, 0.724)
  rail(gold, -1.01, 2.45, 0.042, 0.744)
  rail(0x107868, -0.871, 2.48, 0.102, 0.779)
  rail(snow, -0.766, 2.486, 0.153, 0.81)
  for (let i = 0; i < 13; i++) {
    const x = -1.744 + 0.19 * i
    const height = i % 3 ? 0.069 + 0.011 * cos(i * 5) : 0.112
    s.oval(group, snow, [x, -0.785, 0.439], [i === 0 || i === 12 ? 0.104 : 0.135, height, 0.078])
    if (i % 3 === 1) s.star(group, x, -0.932, 0.456, 0.058)
  }
  for (const x of [-1.25, 0]) {
    s.oval(group, 0x9dbada, [x, -0.695, 0.049], [0.335, 0.017, 0.216])
  }
}

function present(s, group, block) {
  const box = joint(group)
  const band = (color, y, w, h, d) => s.add(box, block, color, [0, y, 0], [w, h, d])
  band(0xba0d38, -0.028, 0.382, 0.275, 0.299)
  band(gold, -0.026, 0.075, 0.282, 0.312)
  band(gold, -0.026, 0.388, 0.282, 0.068)
  band(0xf42441, 0.112, 0.413, 0.096, 0.329)
  band(0xffe26b, 0.078, 0.416, 0.019, 0.333)
  band(gold, 0.112, 0.084, 0.102, 0.336)
  for (const side of [-1, 1]) {
    s.cord(
      box,
      gold,
      [
        [0, 0.172, 0],
        [side * 0.102, 0.267, -0.016],
        [side * 0.157, 0.227, 0.008],
        [side * 0.104, 0.179, 0.034],
        [0, 0.183, 0.037],
      ],
      0.025,
      8,
      1.77,
    )
    s.star(box, side * 0.115, -0.055, 0.153, 0.037)
  }
  s.oval(box, 0xffe97d, [0, 0.201, 0.037], [0.055, 0.046, 0.051])
  return box
}

function chick(s, group) {
  const body = joint(group, -1.24, -0.69, 0)
  const head = joint(body, 0, 0.664, 0)
  const eyes = joint(head, 0, 0.01, 0)
  s.oval(body, feathers, [0, 0.293, -0.024], [0.253, 0.279, 0.223])
  s.oval(body, snow, [0, 0.288, 0.073], [0.203, 0.227, 0.163])
  s.oval(body, mint, [0, 0.441, 0.029], [0.276, 0.079, 0.248], [0, 0, 0.118])
  s.oval(body, 0x96ffe0, [0, 0.415, 0.029], [0.276, 0.03, 0.248], [0, 0, 0.118])
  s.cord(
    body,
    mint,
    [
      [-0.135, 0.453, 0.132],
      [-0.226, 0.417, 0.1],
      [-0.332, 0.373, 0.044],
      [-0.434, 0.413, -0.008],
    ],
    [0.052, 0.061, 0.079, 0.081],
    8,
    0.44,
  )
  s.oval(head, feathers, [0, 0, 0], [0.317, 0.27, 0.257])
  s.oval(head, snow, [0, -0.107, 0.133], [0.239, 0.143, 0.129])
  const wings = []
  for (const side of [-1, 1]) {
    const wing = joint(body, 0.202 * side, 0.357, 0.065)
    wings.push(wing)
    s.oval(wing, feathers, [0, 0.48, 0], [0.081, 0.59, 0.08])
    s.oval(body, 0xff851f, [side * 0.133, 0.052, 0.087], [0.117, 0.056, 0.16], [0, side * 0.19, 0])
    const x = side * 0.119
    s.oval(head, snow, [x, -0.028, 0.17], [0.139, 0.169, 0.118], [0, 0, side * 0.262])
    s.oval(head, 0xff887e, [side * 0.191, -0.074, 0.264], [0.053, 0.029, 0.02], [0, side * 0.48, 0])
    s.oval(eyes, 0x100e23, [x, 0, 0.277], [0.055, 0.068, 0.032])
    s.oval(eyes, snow, [x - 0.014, 0.023, 0.305], [0.019, 0.02, 0.011])
  }
  s.oval(head, 0xe8581c, [0, -0.097, 0.291], [0.066, 0.052, 0.071])
  s.oval(head, 0x611c32, [0, -0.082, 0.303], [0.067, 0.025, 0.064])
  s.oval(head, 0xffb620, [0, -0.058, 0.29], [0.089, 0.044, 0.105])
  s.oval(head, red, [-0.053, 0.25, -0.016], [0.249, 0.156, 0.207], [0, 0, 0.18])
  s.oval(head, snow, [-0.034, 0.185, 0], [0.301, 0.068, 0.248], [0, 0, 0.18])
  s.oval(head, snow, [-0.144, 0.397, -0.039], [0.085, 0.085, 0.085])
  s.star(head, 0.005, 0.29, 0.18, 0.053)
  return { body, head, eyes, wings }
}

export function giftStation(s, group) {
  const block = new RoundedBoxGeometry(1, 1, 1, 1, 0.094)
  ledge(s, group, block)
  const { body, head, eyes, wings } = chick(s, group)
  const box = present(s, group, block)
  const direction = new Vector3()
  return (t, progress, hand) => {
    const offer = fade(0.27, 0.449, progress)
    const lower = fade(0.442, 0.601, progress)
    const take = fade(0.497, 0.63, progress)
    const reach = offer * (1 - fade(0.488, 0.689, progress))
    const cheer = fade(0.49, 0.66, progress) * fade(0.99, 0.803, progress)
    const hop = sin(PI * fade(0.64, 0.786, progress))
    const compress = sin(PI * fade(0.557, 0.665, progress)) + sin(PI * fade(0.784, 0.868, progress))
    const idle = sin(t * 4.7) * (1 - offer)
    hand.set(-0.48 - 0.237 * reach, 0.02 + 0.071 * reach + 0.018 * idle, 0.36 - 0.012 * reach)
    body.position.x = -1.24 - 0.059 * offer * (1 - take)
    body.position.y = -0.69 + 0.137 * hop
    body.scale.y = 1 - 0.093 * compress + 0.023 * idle
    head.rotation.set(
      -0.144 + 0.29 * take - 0.294 * hop,
      0.37 - 0.326 * take + 0.051 * cos(4 * t),
      0.095 * idle + 0.157 * take - 0.249 * hop,
    )
    eyes.scale.y = 1 - 0.92 * compress
    for (let i = 0; i < wings.length; i++) {
      const wing = wings[i]
      const sign = 2 * i - 1
      const wave = i ? offer : 0.5 * offer + 0.13 * sin(14 * t)
      direction.set(
        sign * mix(0.351 + 0.063 * wave, 0.179, take),
        mix(0.199 + 0.461 * wave, 0.327, lower),
        mix(0.14 + 0.187 * wave, 0.532, take),
      )
      direction.sub(wing.position)
      wing.scale.y = direction.length()
      wing.quaternion.setFromUnitVectors(wing.up, direction.normalize())
    }
    box.position.set(
      mix(hand.x - 0.146, body.position.x, take),
      mix(hand.y + 0.045, body.position.y + 0.293 * body.scale.y, lower),
      mix(hand.z - 0.069, 0.366, take),
    )
    box.rotation.set(0.047, 0.28 * (1 - take), -0.102 + 0.212 * offer - 0.157 * take + 0.167 * hop)
    return cheer
  }
}

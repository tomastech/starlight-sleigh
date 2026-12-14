import { Color, Float32BufferAttribute, SphereGeometry } from 'three'
import { fade } from './sculpt.js'

const cream = 0xfff0cc
const ink = 0x251522
const red = 0xe31935
const pine = 0x057463
const gold = 0xffc549
const coats = {
  fox: { fur: 0xea5b22, cap: red, trim: cream, tilt: 0.19 },
  fennec: { fur: 0xf9bc69, cap: 0x079898, trim: gold, tilt: -0.13 },
  tanuki: { fur: 0xae643d, cap: 0xbf193b, trim: 0xffe6a3, tilt: 0.26 },
  beaver: { fur: 0xa6552d, cap: pine, trim: red, tilt: -0.15 },
  xolo: { fur: 0x464057, cap: 0xbc2041, trim: 0x00a89a, tilt: -0.22 },
  squirrel: { fur: 0xcb5522, cap: pine, trim: cream, tilt: 0.21 },
}

function face(s, head, kind, fur) {
  const shape = new SphereGeometry(1, 36, 26)
  const p = shape.attributes.position
  const base = new Color(fur),
    white = new Color(cream),
    mask = new Color(0x4d302c)
  const tint = new Color()
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const a = Math.abs(x)
    const bib = fade(-0.13, -0.27, y - 0.32 * a * a) * fade(-0.23, 0.12, z)
    tint.copy(base).lerp(white, kind === 'beaver' ? 0.18 * bib : bib)
    if (kind === 'tanuki') {
      const patch = Math.hypot((a - 0.51) * 1.46, 2.3 * (y - 0.31 + 0.38 * a))
      tint.lerp(mask, fade(1.05, 0.83, patch) * fade(0.06, 0.3, z))
    }
    colors.push(tint.r, tint.g, tint.b)
    p.setX(i, x * (1 - 0.12 * y))
  }
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3))
  shape.computeVertexNormals()
  s.add(head, shape, 0xffffff, [0, 0, 0], [0.49, 0.44, 0.413])
}

function bonnet(s, head, kind, joint) {
  const { cap, trim, tilt } = coats[kind]
  const hat = joint(head, 0, 0.354, 0)
  const tall = kind === 'beaver'
  const width = tall ? 0.5 : kind === 'tanuki' ? 0.422 : 0.334
  s.oval(hat, cap, [0, 0.089, -0.025], [width * 0.94, tall ? 0.34 : 0.242, 0.332])
  s.oval(hat, trim, [0, 0, 0], [width, 0.104, 0.383])
  if (tall) {
    for (const y of [0.138, 0.215]) {
      s.oval(
        hat,
        y > 0.2 ? red : cream,
        [0, y, -0.018],
        [0.49 - (y - 0.14) * 0.34, 0.076, 0.364 - y * 0.12],
      )
    }
  }
  if (kind === 'fennec') {
    s.cord(
      hat,
      gold,
      [
        [0.055, 0.343, 0],
        [0.229, 0.322, 0.094],
        [0.296, 0.201, 0.138],
      ],
      0.018,
    )
    s.oval(hat, red, [0.296, 0.186, 0.138], [0.074, 0.097, 0.078])
  }
  if (kind === 'tanuki' || kind === 'fox') {
    for (const sign of [-1, 1]) {
      s.oval(
        hat,
        pine,
        [0.118 + 0.092 * sign, 0.056, 0.342],
        [0.068, 0.143, 0.042],
        [0, 0, -0.94 * sign],
      )
      s.oval(hat, red, [0.119 + 0.047 * sign, 0.009, 0.391], [0.065, 0.065, 0.064])
    }
  }
  s.oval(hat, cream, [-tilt * 0.37, tall ? 0.433 : 0.349, 0], [0.121, 0.123, 0.124])
  return hat
}

export function woodland(s, head, kind, joint) {
  const { fur, tilt } = coats[kind]
  const beaver = kind === 'beaver',
    fennec = kind === 'fennec'
  const puppy = kind === 'xolo'
  const squirrel = kind === 'squirrel'
  const pointed = fennec || kind === 'fox' || puppy
  face(s, head, kind, fur)
  const hat = bonnet(s, head, kind, joint)
  const eyes = joint(head, 0, 0.06, 0)
  const jaw = joint(head, 0, -0.185, 0.454)
  const ears = joint(head, 0, 0.184, 0)
  if (puppy) {
    s.star(hat, 0, 0.135, 0.329, 0.122)
    s.oval(head, 0x938597, [0, -0.099, 0.364], [0.235, 0.17, 0.19])
  }
  if (squirrel) {
    s.cord(
      head,
      0xa24220,
      [
        [0.28, -0.45, -0.27],
        [0.56, -0.356, -0.25],
        [0.624, 0.13, -0.25],
        [0.559, 0.205, -0.26],
        [0.46, 0.133, -0.23],
      ],
      [0.05, 0.162, 0.178, 0.116, 0.032],
      10,
      0.86,
    )
    s.oval(hat, red, [-0.14, 0.167, 0.278], [0.07, 0.08, 0.063])
    s.oval(hat, red, [-0.044, 0.117, 0.317], [0.067, 0.073, 0.065])
  }
  s.oval(jaw, ink, [0, -0.042, 0], [0.126, 0.098, 0.04])
  s.oval(jaw, 0xff7981, [0, -0.09, 0.027], [0.079, 0.041, 0.017])
  for (const side of [-1, 1]) {
    const x = (n) => n * side
    if (pointed) {
      const h = fennec ? 0.65 : puppy ? 0.61 : 0.48
      const span = fennec ? 0.71 : puppy ? 0.437 : 0.532
      const path = [
        [x(0.269), -0.107, -0.04],
        [x(0.383), 0.105, -0.047],
        [x(0.39 + 0.56 * (span - 0.39)), h * 0.68, -0.048],
        [x(span), h, -0.052],
      ]
      s.cord(ears, kind === 'fox' ? 0x53242b : fur, path, [0.147, 0.191, 0.128, 0.001], 14, 0.66)
      s.cord(
        ears,
        0xff937d,
        path.map(([u, v, z]) => [u * 0.955, v * 0.84, z + 0.071]),
        [0.1, 0.136, 0.083, 0.001],
        12,
        0.56,
      )
      s.cord(
        head,
        cream,
        [
          [x(0.124), -0.209, 0.302],
          [x(0.359), -0.168, 0.207],
          [x(0.59), -0.018, 0.087],
        ],
        [0.116, 0.135, 0.001],
        12,
        0.87,
      )
    } else if (squirrel) {
      s.cord(
        ears,
        fur,
        [
          [x(0.287), -0.031, -0.018],
          [x(0.373), 0.196, -0.03],
          [x(0.415), 0.484, -0.099],
        ],
        [0.116, 0.143, 0.001],
        12,
        0.75,
      )
      s.oval(ears, 0xff9f77, [x(0.38), 0.155, 0.044], [0.076, 0.135, 0.029], [0, 0, -x(0.22)])
      s.oval(head, cream, [x(0.234), -0.146, 0.301], [0.188, 0.141, 0.096])
      s.oval(head, 0xffffed, [x(0.033), -0.205, 0.49], [0.031, 0.066, 0.029])
    } else {
      const r = beaver ? 0.126 : 0.179
      s.oval(ears, beaver ? fur : ink, [x(0.397), 0.087, -0.086], [r, r, 0.114])
      s.oval(ears, 0xe68865, [x(0.411), 0.091, -0.02], [0.63 * r, 0.64 * r, 0.061])
    }
    const yaw = x(0.34)
    if (kind === 'tanuki')
      s.oval(eyes, 0xf5c584, [x(0.206), 0, 0.349], [0.115, 0.129, 0.05], [0, yaw, 0])
    s.oval(eyes, ink, [x(0.206), 0, 0.36], [0.094, 0.111, 0.056], [0, yaw, 0])
    s.oval(eyes, 0xffffff, [x(0.221) - 0.02, 0.042, 0.414], [0.032, 0.033, 0.017])
    s.oval(head, cream, [x(0.219), 0.204, 0.308], [0.075, 0.03, 0.025], [0, yaw, -x(0.24)])
    s.oval(head, 0xff8566, [x(0.329), -0.074, 0.316], [0.085, 0.045, 0.032], [0, x(0.57), 0])
    s.oval(
      head,
      beaver ? 0xffcb89 : puppy ? 0xb9a6ad : cream,
      [x(0.093), -0.107, 0.392],
      [0.151, 0.122, 0.125],
    )
    if (beaver) {
      s.oval(head, 0xfff9dc, [x(0.047), -0.229, 0.494], [0.045, 0.093, 0.033])
      for (const y of [-0.104, -0.149]) {
        s.cord(
          head,
          ink,
          [
            [x(0.156), y, 0.501],
            [x(0.321), y * 1.35 + 0.048, 0.456],
            [x(0.466), y * 2 + 0.121, 0.338],
          ],
          [0.009, 0.013, 0.001],
        )
      }
    }
  }
  s.oval(head, ink, [0, -0.066, 0.507], [pointed ? 0.092 : 0.121, 0.072, 0.061])
  s.oval(head, 0xffe4c6, [-0.023, -0.043, 0.56], [0.033, 0.014, 0.009])
  function animate(t, blink, cheer) {
    eyes.scale.y = 0.055 + 0.945 * blink
    jaw.scale.y = 0.37 + 0.63 * cheer
    hat.rotation.z = tilt + 0.054 * Math.sin(t * 4.9) + 0.17 * cheer
    ears.scale.y = 1 + 0.074 * cheer + 0.036 * Math.sin(t * 6.13)
  }
  return { fur, animate }
}

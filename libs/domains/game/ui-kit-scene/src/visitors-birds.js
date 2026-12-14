import * as T from 'three'

const snow = 0xfff9e9
const berry = 0xea1943
const gold = 0xffbc2e
const ink = 0x190f27
const species = {
  kiwi: { fur: 0x9c522c, face: 0xe59a50, width: 0.079, height: 0.07, length: 0.52, drop: 0.275 },
  penguin: { fur: 0x182446, face: snow, width: 0.154, height: 0.107, length: 0.25, drop: 0.073 },
  pelican: { fur: 0xfff4cd, face: snow, width: 0.249, height: 0.103, length: 0.495, drop: 0.075 },
  puffin: { fur: 0x29233e, face: snow, width: 0.188, height: 0.16, length: 0.336, drop: 0.157 },
  owl: { fur: 0x915233, face: 0xffe6aa, width: 0.092, height: 0.087, length: 0.229, drop: 0.141 },
  cardinal: { fur: 0xe51629, face: 0x2d1d37, width: 0.16, height: 0.142, length: 0.279, drop: 0.076 },
}

function beak(s, head, jaw, kind, lower) {
  const { width, height, length, drop } = species[kind]
  const shell = new T.SphereGeometry(1, 16, 20)
  const { position } = shell.attributes
  const colors = []
  const tint = new T.Color()
  const kiwi = kind === 'kiwi'
  const pelican = kind === 'pelican'
  const puffin = kind === 'puffin'
  for (let i = 0; i < position.count; i++) {
    const t = (1 + position.getY(i)) * 0.5
    const u = position.getX(i)
    const v = -position.getZ(i)
    const taper = 1.21 - t * (pelican ? 0.32 : 0.71)
    const x = width * u * taper + (kiwi ? 0.16 * t * t : 0)
    const depth = lower && pelican ? 1.46 : lower ? 0.58 : 1
    const side = lower ? -v : v
    const arch = 0.064 * u * u * (kiwi ? 0.16 : 1)
    const y = height * (side > 0 ? depth : 0.12) * v - drop * t ** 1.66 + arch
    position.setXYZ(i, x, y, t * length * (lower ? 0.91 : 1))
    let color = lower ? 0xee5824 : gold
    if (kiwi) color = lower ? 0xdd7432 : 0xffce70
    if (pelican) color = lower ? 0xff754f : t > 0.88 ? 0xf85635 : 0xffc42c
    if (puffin) color = t < 0.45 ? 0x215273 : t < 0.715 ? 0xffcc37 : 0xf43725
    if (kind === 'cardinal') color = lower ? 0xe93f18 : 0xff7926
    if (lower && v > -0.31) color = 0x592036
    colors.push(...tint.setHex(color).toArray())
  }
  shell.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shell.computeVertexNormals()
  s.add(lower ? jaw : head, shell, 0xffffff, lower ? [0, 0, 0] : jaw.position.toArray(), [1, 1, 1])
}

function holly(s, hat) {
  for (const sign of [-1, 1]) {
    s.oval(hat, 0x008667, [sign * 0.137, 0.094, 0], [0.193, 0.086, 0.061], [0, 0, sign * 0.65])
    s.oval(hat, berry, [sign * 0.064, 0.05, 0.059], [0.071, 0.068, 0.069])
  }
  s.oval(hat, 0xff4353, [0, -0.025, 0.115], [0.071, 0.068, 0.069])
}

function topHat(s, head, hat) {
  for (const sign of [-1, 1]) {
    s.cord(
      head,
      0x6a392a,
      [
        [sign * 0.265, 0.15, 0.055],
        [sign * 0.414, 0.293, 0.085],
        [sign * 0.498, 0.514, 0.035],
      ],
      [0.179, 0.112, 0.004],
      10,
    )
    s.cord(
      head,
      0xd98740,
      [
        [sign * 0.213, 0.16, 0.268],
        [sign * 0.348, 0.23, 0.248],
        [sign * 0.459, 0.377, 0.108],
      ],
      [0.101, 0.083, 0.004],
      8,
    )
  }
  hat.position.set(-0.066, 0.379, 0.013)
  hat.rotation.z = 0.17
  const felt = 0x292445
  s.oval(hat, felt, [0, 0, 0], [0.345, 0.059, 0.321])
  s.add(hat, new T.CylinderGeometry(0.236, 0.203, 0.32, 18), felt, [0, 0.172, 0], [1, 1, 1])
  s.oval(hat, snow, [0, 0.327, 0], [0.246, 0.043, 0.242])
  s.add(hat, new T.CylinderGeometry(0.225, 0.215, 0.099, 18), berry, [0, 0.097, 0], [1, 1, 1])
  s.star(hat, 0.083, 0.107, 0.213, 0.081)
}

function elfCap(s, head, hat) {
  for (let i = 0; i < 3; i++) {
    const x = 0.123 * i - 0.073
    s.cord(
      head,
      [0xa50c30, berry, 0xff342a][i],
      [
        [x, 0.28, 0.005],
        [x + 0.073, 0.45 + 0.054 * i, 0.02],
        [x + 0.274, 0.557 + 0.087 * i, -0.079],
      ],
      [0.179, 0.108, 0.004],
      10,
    )
  }
  hat.position.set(-0.236, 0.341, 0.117)
  hat.rotation.z = 0.462
  s.cord(
    hat,
    0x068165,
    [
      [0, -0.032, 0],
      [0, 0.157, 0],
      [-0.059, 0.278, 0],
      [-0.208, 0.348, 0],
    ],
    [0.223, 0.178, 0.11, 0.018],
    14,
  )
  s.oval(hat, snow, [0, 0, 0], [0.265, 0.083, 0.259])
  s.oval(hat, gold, [-0.217, 0.349, 0], [0.093, 0.094, 0.092])
  s.star(hat, 0, 0.166, 0.175, 0.078)
}

function headwear(s, head, hat, kind) {
  const { oval, cord } = s
  if (kind === 'owl') return topHat(s, head, hat)
  if (kind === 'cardinal') return elfCap(s, head, hat)
  if (kind === 'kiwi') {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.111
      cord(
        head,
        i ? 0xaa5e2c : 0xcf7733,
        [
          [x, 0.29, 0.02],
          [x + 0.068, 0.464, -0.037],
          [x * 1.6 + 0.16, 0.57 - i * i * 0.095, -0.092],
        ],
        [0.117, 0.092, 0.003],
        9,
      )
    }
    hat.position.set(-0.219, 0.36, 0.207)
    hat.rotation.z = 0.31
    holly(s, hat)
  } else if (kind === 'penguin') {
    hat.rotation.z = -0.124
    oval(hat, berry, [0, 0.104, 0], [0.394, 0.292, 0.343])
    cord(
      hat,
      berry,
      [
        [0, 0.193, 0],
        [0.221, 0.282, 0],
        [0.444, 0.197, 0.032],
        [0.553, 0.09, 0.047],
      ],
      [0.194, 0.146, 0.081, 0.035],
      12,
    )
    oval(hat, snow, [0, 0, 0], [0.468, 0.103, 0.407])
    oval(hat, snow, [0.559, 0.057, 0.052], [0.13, 0.137, 0.126])
  } else if (kind === 'pelican') {
    hat.rotation.z = 0.103
    oval(hat, 0x038778, [0, 0.092, 0], [0.405, 0.336, 0.362])
    oval(hat, gold, [0, 0.192, 0], [0.406, 0.085, 0.361])
    oval(hat, 0x075462, [0, 0, 0], [0.462, 0.11, 0.402])
    oval(hat, berry, [0, 0.445, 0], [0.135, 0.139, 0.127])
    oval(hat, gold, [-0.173, 0, 0.366], [0.071, 0.067, 0.044])
  } else {
    cord(
      hat,
      gold,
      [
        [-0.541, -0.31, 0],
        [-0.485, 0.046, 0],
        [0, 0.248, 0],
        [0.485, 0.046, 0],
        [0.541, -0.31, 0],
      ],
      0.046,
      9,
    )
    for (const sign of [-1, 1]) {
      oval(hat, snow, [sign * 0.496, -0.264, 0], [0.133, 0.232, 0.188])
      oval(hat, berry, [sign * 0.551, -0.264, 0.036], [0.128, 0.204, 0.174])
    }
    hat.position.y = 0.263
    oval(hat, berry, [-0.292, 0.177, 0.127], [0.147, 0.087, 0.068], [0, 0, 0.51])
    oval(hat, berry, [-0.077, 0.23, 0.143], [0.147, 0.086, 0.068], [0, 0, -0.31])
    oval(hat, gold, [-0.184, 0.192, 0.184], [0.078, 0.087, 0.068])
  }
}

export function seabirds(s, head, kind, joint) {
  const { fur, face } = species[kind]
  const kiwi = kind === 'kiwi'
  const puffin = kind === 'puffin'
  const pelican = kind === 'pelican'
  const owl = kind === 'owl'
  const cardinal = kind === 'cardinal'
  const iris = owl ? 1.33 : 1
  const eyes = joint(head, 0, 0.056, 0)
  const lids = joint(head, 0, 0.056, 0)
  lids.visible = false
  const hat = joint(head, 0, 0.311, 0)
  const jaw = joint(head, 0, pelican ? -0.109 : -0.092, 0.349)
  const { oval } = s
  oval(head, fur, [0, 0, 0], [0.49, 0.446, 0.42])
  oval(head, face, [0, -0.191, 0.245], [cardinal ? 0.201 : 0.368, 0.237, 0.192])
  for (const sign of [-1, 1]) {
    const x = sign * (pelican ? 0.212 : 0.186)
    oval(head, face, [x, -0.045, 0.286], [0.211, cardinal ? 0.196 : 0.274, 0.171], [0, 0, sign * 0.25])
    oval(
      head,
      kiwi || cardinal ? 0xef7145 : 0xff9689,
      [sign * 0.306, -0.091, 0.411],
      [0.076, 0.041, 0.023],
      [0, sign * 0.56, 0],
    )
    if (puffin) oval(eyes, 0x342d4c, [x, -0.04, 0.444], [0.056, 0.12, 0.021], [0, 0, sign * 0.28])
    if (pelican) oval(eyes, 0x55b4b1, [x, 0, 0.428], [0.108, 0.112, 0.035])
    if (owl || cardinal) oval(eyes, owl ? gold : snow, [x, 0, 0.429], [0.11 * iris, 0.113 * iris, 0.032])
    oval(eyes, ink, [x, 0, 0.451], [0.079 * iris, 0.092 * iris, 0.044])
    oval(eyes, owl ? 0xd87119 : 0x9e5429, [x, -0.011, 0.463], [0.066 * iris, 0.074 * iris, 0.039])
    oval(eyes, ink, [x, 0.011, 0.475], [0.06 * iris, 0.066 * iris, 0.036])
    oval(eyes, snow, [x - 0.021, 0.037, 0.507], [0.026 * iris, 0.026 * iris, 0.014])
    oval(eyes, snow, [x + 0.026, -0.022, 0.503], [0.011, 0.011, 0.009])
    oval(
      head,
      kiwi ? 0x673222 : pelican ? 0x2d6872 : cardinal ? 0x891430 : fur,
      [x, owl ? 0.227 : 0.182, 0.396],
      [owl ? 0.121 : 0.071, 0.022, 0.024],
      [0, 0, 0.12 * sign],
    )
    s.cord(
      lids,
      cardinal ? snow : ink,
      [
        [x - 0.086, -0.012, 0.435],
        [x, 0.027, 0.466],
        [x + 0.086, -0.012, 0.435],
      ],
      [0.005, 0.021, 0.005],
    )
  }
  headwear(s, head, hat, kind)
  beak(s, head, jaw, kind, false)
  beak(s, head, jaw, kind, true)
  const lean = hat.rotation.z
  const gape = kiwi ? 0.052 : pelican ? 0.118 : 0.17
  function animate(t, blink, cheer) {
    lids.visible = blink < 0.35
    eyes.visible = !lids.visible
    eyes.scale.y = 0.08 + 0.92 * blink * (1 - 0.19 * cheer)
    jaw.rotation.x = cheer * gape * (1 + 0.55 * Math.sin(t * (kiwi ? 19 : 14)))
    hat.rotation.z = lean + (puffin ? 0.024 : 0.069) * Math.sin(4 * t + lean) * (0.37 + cheer)
  }
  return { fur, animate }
}

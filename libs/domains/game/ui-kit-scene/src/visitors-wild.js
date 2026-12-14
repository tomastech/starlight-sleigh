const plum = 0x301629
const snow = 0xfff4da
const berry = 0xe5133e
const pine = 0x007953
const sides = [-1, 1]

function bonnet(s, head, joint, tilt, color, trim) {
  const hat = joint(head, 0, 0.335, 0.012)
  s.oval(hat, color, [0, 0.128, 0], [0.341, 0.273, 0.319])
  s.oval(hat, trim, [0, 0.016, 0], [0.399, 0.103, 0.359])
  s.oval(hat, snow, [0, 0.43, 0], [0.122, 0.124, 0.122])
  s.star(hat, 0, 0.185, 0.315, 0.094)
  return (t, cheer) => {
    hat.rotation.z = tilt + 0.042 * Math.sin(t * 3.8) + 0.12 * cheer
  }
}

function smile(s, head, joint, y, z, width) {
  const mouth = joint(head, 0, y, z)
  s.oval(mouth, 0x59142b, [0, -0.02, 0], [width, 0.073, 0.052])
  s.oval(mouth, 0xff6e79, [0, -0.056, 0.042], [width * 0.56, 0.026, 0.012])
  return mouth
}

function muzzle(s, head, joint, tint, nose) {
  const mouth = smile(s, head, joint, -0.205, 0.376, 0.095)
  for (const sign of sides) {
    s.oval(head, tint, [sign * 0.069, -0.139, 0.377], [0.119, 0.098, 0.104])
  }
  s.oval(head, nose, [0, -0.082, 0.472], [0.086, 0.054, 0.046])
  s.oval(head, 0xffd5ab, [-0.025, -0.061, 0.511], [0.021, 0.013, 0.007])
  return mouth
}

function lion(s, head, joint) {
  const mane = joint(head, 0, 0.041, -0.071)
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    s.oval(
      mane,
      i % 2 ? 0xb34517 : 0xe46016,
      [0.462 * Math.sin(a), 0.351 * Math.cos(a), 0],
      [0.227, 0.201, 0.219],
      [0, 0, -a],
    )
  }
  for (const sign of sides) {
    s.oval(head, 0xffb130, [0.385 * sign, 0.309, 0.088], [0.162, 0.154, 0.092])
    s.oval(head, 0x8c321e, [0.395 * sign, 0.326, 0.157], [0.092, 0.082, 0.032])
    s.oval(
      head,
      0x8c321e,
      [0.21 * sign, 0.188, 0.335],
      [0.069, 0.021, 0.021],
      [0, 0.47 * sign, -0.19 * sign],
    )
  }
  const hat = bonnet(s, head, joint, 0.26, pine, berry)
  const mouth = muzzle(s, head, joint, 0xffe6ad, plum)
  return (t, cheer) => {
    mane.rotation.z = (0.045 + 0.16 * cheer) * Math.sin(t * 5.2)
    mouth.scale.y = 0.73 + 0.75 * cheer
    hat(t, cheer)
  }
}

function elephant(s, head, joint) {
  const ears = joint(head, 0, 0.014, -0.035)
  for (const sign of sides) {
    const lean = [0, 0, -0.36 * sign]
    s.oval(ears, 0x738fc4, [sign * 0.512, 0.056, 0], [0.249, 0.376, 0.129], lean)
    s.oval(ears, 0xf895a5, [sign * 0.54, 0.051, 0.068], [0.173, 0.269, 0.083], lean)
    s.oval(head, snow, [sign * 0.143, -0.211, 0.355], [0.044, 0.086, 0.071], lean)
    s.oval(
      head,
      0x493253,
      [sign * 0.225, 0.187, 0.321],
      [0.073, 0.022, 0.023],
      [0, 0.49 * sign, 0.25 * sign],
    )
  }
  const hat = bonnet(s, head, joint, -0.28, berry, snow)
  const trunk = joint(head, 0, -0.069, 0.396)
  s.cord(
    trunk,
    0x9cc0ee,
    [
      [0, 0.092, -0.092],
      [0, -0.04, 0.019],
      [0.033, -0.214, 0.082],
      [0.225, -0.315, 0.089],
      [0.363, -0.211, 0.092],
      [0.372, -0.111, 0.098],
    ],
    [0.135, 0.132, 0.119, 0.092, 0.081, 0.079],
    12,
  )
  s.oval(trunk, 0xb6d5f9, [0.37, -0.112, 0.095], [0.104, 0.063, 0.096], [0.34, 0, 0])
  s.oval(trunk, 0x443350, [0.37, -0.078, 0.151], [0.063, 0.028, 0.036], [0.34, 0, 0])
  for (let i = 0; i < 2; i++) {
    const y = -0.077 - i * 0.066
    const z = 0.172 + i * 0.013
    s.cord(
      trunk,
      0x6988b8,
      [
        [-0.056, y, z - 0.017],
        [0.012, y - 0.016, z],
        [0.078, y + 0.006, z - 0.019],
      ],
      [0.002, 0.012, 0.002],
    )
  }
  return (t, cheer) => {
    trunk.rotation.z = 0.098 * Math.sin(t * 4.65) + 0.38 * cheer
    ears.rotation.z = 0.039 * Math.sin(t * 4.1)
    ears.scale.y = 1 + 0.14 * cheer * Math.sin(t * 13.4)
    hat(t, cheer)
  }
}

function llama(s, head, joint, eyes) {
  const ears = joint(head, 0, 0.267)
  for (const sign of sides) {
    const ear = [
      [0.263 * sign, -0.071, 0],
      [0.382 * sign, 0.191, 0],
      [0.418 * sign, 0.404, 0],
      [0.356 * sign, 0.521, 0],
    ]
    s.cord(ears, snow, ear, [0.072, 0.119, 0.082, 0.002], 10)
    s.oval(ears, 0xf5808c, [0.397 * sign, 0.256, 0.079], [0.051, 0.155, 0.044], [0, 0, -0.18 * sign])
    s.oval(head, snow, [0.296 * sign, 0.078, 0.145], [0.183, 0.237, 0.153])
    s.cord(
      eyes,
      plum,
      [
        [0.217 * sign, 0.046, 0.372],
        [0.25 * sign, 0.062, 0.347],
        [0.282 * sign, 0.09, 0.313],
      ],
      [0.021, 0.014, 0.002],
    )
  }
  for (let i = -1; i <= 1; i++)
    s.oval(head, snow, [0.126 * i, 0.289 + 0.052 * Math.cos(i * 2), 0.236], [0.136, 0.137, 0.112])
  const holly = joint(head, -0.151, 0.365, 0.252)
  s.oval(holly, pine, [-0.109, 0.032, 0], [0.162, 0.068, 0.036], [0, 0, -0.45])
  s.oval(holly, pine, [0.064, 0.086, 0], [0.157, 0.068, 0.036], [0, 0, 0.98])
  s.oval(holly, berry, [0, 0.047, 0.065], [0.085, 0.09, 0.078])
  s.oval(holly, 0xff3546, [-0.09, -0.024, 0.077], [0.067, 0.067, 0.069])
  const mouth = muzzle(s, head, joint, 0xffc48d, 0x742f35)
  return (t, cheer) => {
    ears.rotation.z = (0.056 + 0.135 * cheer) * Math.sin(t * 6.7)
    holly.rotation.z = 0.15 * Math.sin(t * 4.5)
    mouth.scale.y = 0.57 + 0.79 * cheer
  }
}

function axolotl(s, head, joint) {
  const frills = joint(head, 0, -0.036, -0.038)
  for (const sign of sides) {
    for (let i = -1; i <= 1; i++) {
      const a = 0.178 + 0.704 * i
      const x = sign * (0.407 + 0.15 * Math.cos(a))
      const y = 0.305 * Math.sin(a) + 0.022
      const tilt = [0, 0, a * sign]
      s.oval(frills, 0xdc1954, [x, y, 0], [0.218, 0.087, 0.089], tilt)
      s.oval(frills, 0xff7595, [x + 0.039 * sign, y, 0.064], [0.143, 0.042, 0.043], tilt)
    }
  }
  const hat = bonnet(s, head, joint, 0.41, berry, snow)
  const mouth = smile(s, head, joint, -0.091, 0.411, 0.123)
  s.cord(
    head,
    plum,
    [
      [-0.171, -0.06, 0.402],
      [0, -0.096, 0.428],
      [0.171, -0.06, 0.402],
    ],
    [0.007, 0.021, 0.007],
  )
  return (t, cheer) => {
    frills.rotation.z = 0.049 * Math.sin(t * 4.5)
    frills.scale.y = 1 + 0.11 * Math.sin(t * 6.1) + 0.27 * cheer
    mouth.scale.y = 0.14 + 1.21 * cheer
    hat(t, cheer)
  }
}

function koala(s, head, joint) {
  const ears = joint(head, 0, 0.095, -0.049)
  for (const sign of sides) {
    s.oval(ears, 0x829ab2, [sign * 0.49, 0.045, 0], [0.268, 0.278, 0.161])
    s.oval(ears, 0xffe6d3, [sign * 0.522, 0.036, 0.068], [0.207, 0.21, 0.121])
    s.oval(ears, 0xff9a9c, [sign * 0.521, 0.022, 0.13], [0.145, 0.137, 0.068])
    for (let i = -1; i < 2; i++) {
      s.oval(
        ears,
        0xa2bbcd,
        [sign * (0.672 - 0.034 * i * i), 0.059 + i * 0.119, 0.043],
        [0.091, 0.101, 0.089],
      )
    }
    s.oval(head, snow, [0.111 * sign, -0.145, 0.349], [0.151, 0.128, 0.091])
  }
  s.oval(head, 0x332333, [0, -0.009, 0.415], [0.131, 0.182, 0.121])
  s.oval(head, 0x998e9d, [-0.037, 0.058, 0.516], [0.046, 0.029, 0.01])
  const hat = bonnet(s, head, joint, -0.38, 0x00a28a, berry)
  const mouth = smile(s, head, joint, -0.214, 0.389, 0.09)
  return (t, cheer) => {
    ears.rotation.z = (0.051 + 0.077 * cheer) * Math.sin(t * 9.2)
    ears.scale.y = 1 + 0.15 * cheer
    mouth.scale.y = 0.65 + 0.71 * cheer
    hat(t, cheer)
  }
}

function panda(s, head, joint) {
  const ink = 0x272239
  for (const sign of sides) {
    s.oval(head, ink, [sign * 0.383, 0.29, -0.019], [0.187, 0.194, 0.145])
    s.oval(head, 0x664054, [sign * 0.39, 0.293, 0.064], [0.111, 0.113, 0.081])
    s.oval(head, ink, [sign * 0.235, 0.035, 0.303], [0.129, 0.181, 0.077], [0, 0.61 * sign, 0.55 * sign])
  }
  const cap = joint(head, 0, 0.324, 0.09)
  s.oval(cap, berry, [0, 0.079, 0], [0.303, 0.235, 0.278])
  s.oval(cap, 0xffbc41, [0, 0.057, 0], [0.337, 0.082, 0.301])
  s.oval(cap, ink, [0, 0.029, 0], [0.34, 0.063, 0.316])
  s.oval(cap, 0xffba39, [0, 0.322, 0], [0.066, 0.069, 0.066])
  s.star(cap, 0, 0.103, 0.306, 0.087)
  const mouth = muzzle(s, head, joint, 0xffe8c1, plum)
  return (t, cheer) => {
    cap.rotation.z = 0.26 + 0.05 * Math.sin(t * 3.8) - 0.23 * cheer
    cap.position.y = 0.324 + 0.06 * cheer * Math.abs(Math.sin(t * 9))
    mouth.scale.y = 0.68 + 0.79 * cheer
  }
}

function highland(s, head, joint) {
  const locks = joint(head, 0, 0.309, 0.289)
  for (const sign of sides) {
    s.cord(
      head,
      0xffdfa4,
      [
        [0.289 * sign, 0.171, -0.045],
        [0.503 * sign, 0.209, -0.062],
        [0.653 * sign, 0.304, -0.06],
        [0.716 * sign, 0.487, -0.022],
        [0.674 * sign, 0.596, 0.032],
      ],
      [0.101, 0.107, 0.076, 0.038, 0.002],
      10,
    )
    const lean = [0, 0, -0.37 * sign]
    s.oval(head, 0xba4819, [sign * 0.527, 0.039, 0.012], [0.188, 0.103, 0.12], lean)
    s.oval(head, 0xffa277, [sign * 0.555, 0.033, 0.087], [0.128, 0.063, 0.054], lean)
    s.oval(head, 0x82311c, [sign * 0.093, -0.122, 0.509], [0.038, 0.053, 0.033], lean)
  }
  s.oval(head, 0xffaf7b, [0, -0.154, 0.372], [0.261, 0.142, 0.162])
  for (let i = -2; i <= 2; i++) {
    const h = [0.155, 0.123, 0.195, 0.135, 0.177][i + 2]
    s.oval(
      locks,
      i % 2 ? 0xdf5916 : 0xfc7920,
      [0.153 * i, -0.036, 0.02 - 0.023 * i * i],
      [0.112, h, 0.113],
      [0.18, 0, 0.27 - 0.258 * i],
    )
  }
  const tam = joint(head, 0.055, 0.381, 0.033)
  s.oval(tam, pine, [0, 0.024, 0], [0.359, 0.084, 0.35])
  s.oval(tam, berry, [0, 0.124, 0], [0.423, 0.145, 0.389])
  s.oval(tam, snow, [0, 0.293, 0], [0.107, 0.097, 0.101])
  s.star(tam, -0.139, 0.112, 0.368, 0.065)
  const mouth = smile(s, head, joint, -0.244, 0.397, 0.11)
  return (t, cheer) => {
    locks.rotation.z = 0.054 * Math.sin(t * 4.8)
    locks.position.y = 0.309 + 0.066 * cheer * Math.abs(Math.sin(t * 14.5))
    tam.rotation.z = -0.21 + 0.078 * Math.sin(4.5 * t) + 0.12 * cheer
    mouth.scale.y = 0.92 + 0.71 * cheer
  }
}

function rabbit(s, head, joint) {
  const [left, right] = sides.map((sign) => {
    const ear = joint(head, sign * 0.176, 0.258, -0.017)
    s.oval(ear, 0xfffbef, [0, 0.291, 0], [0.139, 0.369, 0.127])
    s.oval(ear, 0xff8493, [0, 0.305, 0.074], [0.079, 0.267, 0.066])
    for (const i of [-1, 1]) {
      s.cord(
        head,
        0xad7969,
        [
          [0.159 * sign, -0.118, 0.419],
          [0.337 * sign, -0.122 + i * 0.045, 0.383],
          [0.505 * sign, -0.126 + i * 0.08, 0.292],
        ],
        [0.012, 0.011, 0.002],
      )
    }
    return ear
  })
  for (const sign of sides) {
    s.oval(
      head,
      berry,
      [0.115 + sign * 0.132, 0.368, 0.289],
      [0.157, 0.114, 0.076],
      [0, 0, -0.39 + 0.31 * sign],
    )
    s.oval(head, 0xff4851, [0.115 + sign * 0.116, 0.352, 0.353], [0.101, 0.043, 0.023])
  }
  s.oval(head, pine, [0.115, 0.363, 0.362], [0.096, 0.099, 0.083])
  s.star(head, 0.115, 0.362, 0.439, 0.062)
  const mouth = muzzle(s, head, joint, 0xfff2dc, 0xed5274)
  for (const side of sides) {
    s.oval(head, 0xffffff, [side * 0.026, -0.226, 0.431], [0.026, 0.049, 0.022])
  }
  return (t, cheer) => {
    left.rotation.z = 0.33 + 0.083 * Math.sin(4.9 * t) - 0.211 * cheer
    right.rotation.z = -0.58 - 0.098 * Math.sin(5.5 * t) + 0.39 * cheer
    mouth.scale.y = 0.86 + 0.74 * cheer
  }
}

const animals = {
  lion: [lion, 0xffb02c, 0.487, 0.44, 0.207],
  elephant: [elephant, 0x94b6e4, 0.47, 0.441, 0.219],
  llama: [llama, 0xffeed2, 0.411, 0.461, 0.188],
  axolotl: [axolotl, 0xffb9cc, 0.528, 0.394, 0.267],
  koala: [koala, 0x9ab3ca, 0.47, 0.442, 0.231],
  panda: [panda, 0xfff9ea, 0.497, 0.449, 0.205],
  highland: [highland, 0xdf5819, 0.492, 0.425, 0.229],
  rabbit: [rabbit, 0xfffbef, 0.472, 0.441, 0.207],
}

export function wildlife(s, head, kind, joint) {
  const [make, fur, rx, ry, spacing] = animals[kind]
  s.oval(head, fur, [0, 0, 0], [rx, ry, 0.42])
  const eyes = joint(head, 0, 0.047)
  const z = 0.42 * Math.sqrt(1 - (spacing / rx) ** 2)
  for (const side of sides) {
    const x = spacing * side
    s.oval(eyes, plum, [x, 0, z], [0.073, 0.096, 0.054], [0, 0.41 * side, 0])
    s.oval(eyes, 0xffffff, [x - 0.009, 0.034, z + 0.046], [0.026, 0.026, 0.017])
    s.oval(head, 0xff7281, [x * 1.25, -0.082, z - 0.043], [0.084, 0.042, 0.028], [0, 0.55 * side, 0])
  }
  const play = make(s, head, joint, eyes)
  return {
    fur,
    animate(t, blink, cheer) {
      eyes.scale.y = 0.085 + 0.915 * blink
      play(t, cheer)
    },
  }
}

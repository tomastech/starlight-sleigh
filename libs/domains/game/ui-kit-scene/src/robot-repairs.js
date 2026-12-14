import * as T from 'three'
import { joint } from './hero.js'
import { fade } from './sculpt.js'

const { sin, cos, PI } = Math
const brass = 0xffb52b
const gilt = 0xffe786
const spruce = 0x05785d
const enamel = 0xdf1633
const snow = 0xfff8e9
const pivot = -1.041
const height = 0.042

function platform(s, group, box) {
  box(group, 0x542131, [-0.426, -0.828, 0], [2.106, 0.158, 0.637])
  box(group, 0xba552a, [-0.426, -0.826, 0.329], [2.097, 0.128, 0.043])
  box(group, 0xf39243, [-0.426, -0.796, 0.352], [2.09, 0.024, 0.019])
  box(group, 0x8c4126, [-0.886, -1.005, 0], [1.036, 0.092, 0.382], 0.291)
  box(group, 0x692531, [-1.297, -1.033, 0], [0.22, 0.255, 0.454])
  for (const x of [-1.087, -0.286, 0.532]) {
    box(group, 0x773321, [x, -0.834, 0.334], [0.137, 0.173, 0.069])
    s.oval(group, brass, [x, -0.835, 0.375], [0.041, 0.041, 0.023])
  }
  box(group, 0xb6dded, [-0.426, -0.739, 0], [2.113, 0.093, 0.677])
  for (let i = -1; i < 8; i++) {
    const x = -1.047 + 0.218 * i
    s.oval(
      group,
      i % 3 ? snow : 0xe9ffff,
      [x, -0.713, 0.252],
      [0.157, 0.055 + 0.03 * cos(i * 2.7), 0.139],
    )
  }
}

function hinge(s, group, box) {
  box(group, 0x702035, [-1.172, -0.201, -0.109], [0.557, 0.754, 0.303])
  for (const y of [-0.508, -0.234, 0.039]) {
    box(group, 0xc43639, [-1.188, y, -0.071], [0.512, 0.254, 0.32])
  }
  box(group, brass, [pivot, -0.527, 0.106], [0.323, 0.083, 0.172])
  const plate = joint(group, pivot, height, 0.166)
  box(plate, brass, [0, -0.209, 0], [0.152, 0.467, 0.109])
  box(plate, 0xa54415, [0, -0.273, 0.061], [0.081, 0.26, 0.017])
  box(plate, gilt, [-0.057, -0.23, 0.061], [0.028, 0.318, 0.016])
  const disc = new T.CylinderGeometry(1, 1, 1, 12).rotateX(PI / 2)
  s.add(plate, disc, brass, [0, -0.422, 0], [0.124, 0.12, 0.124])
  s.add(plate, disc, spruce, [0, -0.422, 0.066], [0.095, 0.025, 0.095])
  s.add(plate, new T.OctahedronGeometry(), gilt, [0, -0.422, 0.096], [0.056, 0.064, 0.028])
  s.add(plate, disc, 0x542131, [0, 0, 0], [0.164, 0.134, 0.164])
  s.add(plate, disc, brass, [0, 0, 0.065], [0.146, 0.033, 0.146])
  const nut = new T.CylinderGeometry(1, 1, 1, 6).rotateX(PI / 2)
  s.add(plate, nut, 0x904120, [0, 0, 0.136], [0.095, 0.143, 0.095])
  s.add(plate, nut, gilt, [0, 0, 0.211], [0.084, 0.023, 0.084])
  box(plate, 0x762832, [0, 0, 0.227], [0.111, 0.029, 0.015])
  return plate
}

function spanner(s, group, box) {
  const tool = joint(group)
  const jaw = new T.Shape()
  jaw.moveTo(-0.109, 0.099)
  jaw.bezierCurveTo(0.005, 0.23, 0.157, 0.124, 0.162, 0.067)
  jaw.lineTo(0.526, 0.052)
  jaw.quadraticCurveTo(0.598, 0, 0.526, -0.052)
  jaw.lineTo(0.162, -0.067)
  jaw.bezierCurveTo(0.157, -0.124, 0.005, -0.23, -0.109, -0.099)
  jaw.lineTo(0.057, -0.099)
  jaw.lineTo(0.103, 0)
  jaw.lineTo(0.057, 0.099)
  jaw.closePath()
  s.panel(tool, 0x9be5ff, jaw, 0.058, 0.011)
  box(tool, 0x3381b9, [0.266, 0, 0.043], [0.188, 0.042, 0.019])
  box(tool, snow, [0.238, 0.044, 0.043], [0.193, 0.017, 0.011])
  s.oval(tool, snow, [0.039, 0.132, 0.042], [0.04, 0.014, 0.01], [0, 0, -0.24])
  box(tool, enamel, [0.434, 0, 0], [0.215, 0.147, 0.127])
  box(tool, brass, [0.333, 0, 0], [0.036, 0.154, 0.138])
  s.oval(tool, spruce, [0.544, 0, 0], [0.057, 0.076, 0.067])
  return tool
}

function sparks(s, group) {
  const flare = joint(group, pivot, height, 0.52)
  const shard = new T.OctahedronGeometry()
  for (const [x, y, size] of [
    [-0.032, 0.312, 0.126],
    [0.267, 0.183, 0.085],
    [0.151, -0.29, 0.092],
    [0.046, 0.028, 0.12],
    [0.42, -0.126, 0.056],
  ]) {
    for (const turn of [0, PI / 2])
      s.add(flare, shard, turn ? gilt : snow, [x, y, 0], [size * 0.25, size, 0.027], [0, 0, turn])
  }
  return flare
}

export function repairStation(s, group) {
  const block = new T.BoxGeometry()
  const box = (parent, color, at, size, angle = 0) =>
    s.add(parent, block, color, at, size, [0, 0, angle])
  platform(s, group, box)
  const plate = hinge(s, group, box)
  const wrench = spanner(s, group, box)
  const flare = sparks(s, group)
  return (t, p, hand) => {
    const ready = 1 - fade(0.052, 0.226, p)
    const first = fade(0.24, 0.378, p)
    const ratchet = fade(0.39, 0.48, p)
    const second = fade(0.493, 0.627, p)
    const cheer = fade(0.641, 0.789, p)
    const swing = sin(t * 6.37)
    plate.rotation.z = 0.584 * (2 - first - second) + 0.089 * swing * ready
    const turn =
      0.351 - 0.584 * (first - ratchet + second) - 1.031 * ready - 0.916 * cheer + 0.13 * swing * cheer
    wrench.rotation.z = turn
    const grip = 0.423
    const dx = grip * cos(turn),
      dy = grip * sin(turn)
    hand.set(
      pivot + dx + ready * (0.47 - dx) + cheer * (0.478 - dx),
      height + dy + ready * (-0.129 - dy) + cheer * (0.029 + 0.061 * swing - dy),
      0.315 + 0.083 * (ready + cheer) + 0.132 * sin(PI * ratchet),
    )
    wrench.position.set(hand.x - dx, hand.y - dy, hand.z)
    const glint =
      fade(0.326, 0.383, p) * fade(0.458, 0.383, p) * 0.59 +
      fade(0.582, 0.646, p) * fade(0.803, 0.646, p)
    flare.visible = glint > 0
    flare.scale.setScalar(glint)
    return cheer
  }
}

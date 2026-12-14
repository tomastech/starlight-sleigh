import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { joint } from './hero.js'
import { fade } from './sculpt.js'
import { robotHead } from './robot-head.js'

const { sin, cos, PI } = Math
const gold = 0xffbb39
const pine = 0x008457
const holly = 0xdd1631
const night = 0x17263b
const silver = 0x97bccc
const colors = { gift: [holly, pine], repair: [pine, holly], ice: [0x009fba, holly] }
const cushion = new RoundedBoxGeometry(1, 1, 1, 2, 0.297)
const piston = new T.CylinderGeometry(1, 1, 1, 12)
const bulbs = [0xffe786, 0xfb3b26, 0x12fafe, 0xffcb37, 0x7aff49, 0xff4326, 0xfff77b]

function body(s, torso, color, trim) {
  function panel(tint, y, w, h, d) {
    s.add(torso, cushion, tint, [0, y, 0], [w, h, d])
  }
  panel(color, -0.045, 0.653, 0.517, 0.518)
  panel(night, -0.239, 0.625, 0.135, 0.514)
  panel(gold, -0.219, 0.645, 0.056, 0.523)
  panel(trim, -0.251, 0.63, 0.084, 0.524)
  s.add(torso, piston, night, [0, 0.184, 0], [0.178, 0.251, 0.178])
  for (const y of [0.196, 0.247]) s.add(torso, piston, silver, [0, y, 0], [0.187, 0.026, 0.187])
  s.oval(torso, trim, [0, 0.128, 0], [0.369, 0.102, 0.31])
  s.oval(torso, gold, [0, 0.153, 0], [0.373, 0.036, 0.313])
  s.oval(torso, night, [0, -0.074, 0.243], [0.136, 0.135, 0.038])
  s.add(torso, new T.TorusGeometry(0.117, 0.017, 6, 18), gold, [0, -0.074, 0.268], [1, 1, 1])
  s.star(torso, 0, -0.072, 0.281, 0.093)
  const strand = []
  for (let i = 0; i < 7; i++) {
    const a = 1.15 * (i / 3 - 1)
    const p = [0.394 * sin(a), 0.139 - 0.094 * cos(a), 0.329 * cos(a) + 0.023]
    strand.push(p)
    s.oval(torso, bulbs[i], p, [0.038, 0.049, 0.038])
    s.oval(torso, 0xfffff1, [p[0] - 0.009, p[1] + 0.014, p[2] + 0.025], [0.013, 0.015, 0.013])
  }
  s.cord(torso, night, strand, 0.012)
}

function boot(s, root, k, color, trim) {
  const foot = joint(root, 0.181 * k, -0.558, 0.024)
  foot.rotation.y = k * 0.137
  s.add(foot, piston, silver, [0, 0.199, 0], [0.08, 0.226, 0.08])
  s.add(foot, cushion, night, [0, -0.058, 0], [0.269, 0.146, 0.414])
  s.add(foot, cushion, color, [0, 0.048, 0], [0.268, 0.213, 0.355])
  s.add(foot, cushion, trim, [0, 0.021, 0.118], [0.283, 0.151, 0.209])
  s.add(foot, piston, gold, [0, 0.142, 0], [0.114, 0.042, 0.118])
  for (let i = -1; i <= 1; i++)
    s.add(foot, cushion, 0x38445b, [0.074 * i, -0.063, 0.193], [0.052, 0.087, 0.052])
  for (const [w, c] of [
    [0.073, night],
    [0.054, gold],
  ])
    s.add(foot, piston, c, [k * (0.152 - 0.33 * w), 0.038, -0.014], [w, 0.026, w], [0, 0, PI / 2])
}

function arm(s, root, torso, k, color, trim) {
  const upper = joint(root)
  const lower = joint(root)
  const hand = joint(root)
  const cuff = (parent, y, r, h, c) => s.add(parent, piston, c, [0, y, 0], [r, h, r])
  s.oval(torso, trim, [k * 0.328, 0.055, 0.022], [0.126, 0.133, 0.125])
  s.oval(upper, night, [0, 1, 0], [0.1, 0.287, 0.1])
  cuff(upper, 0.46, 0.068, 1, silver)
  for (const y of [0.47, 0.69]) cuff(upper, y, 0.074, 0.061, night)
  cuff(upper, 0.31, 0.112, 0.129, gold)
  cuff(lower, 0.495, 0.096, 0.76, color)
  cuff(lower, 0.79, 0.112, 0.139, gold)
  cuff(lower, 0.21, 0.103, 0.08, trim)
  s.oval(hand, night, [0, 0, 0], [0.107, 0.11, 0.099])
  s.oval(hand, trim, [0, 0, 0.053], [0.103, 0.104, 0.073])
  for (let i = -1; i <= 1; i++) {
    s.oval(hand, silver, [0.068 * i, 0.099, 0], [0.034, 0.082, 0.043], [0, 0, -i * 0.25])
    s.oval(hand, night, [0.069 * i, 0.106, 0.002], [0.036, 0.014, 0.044], [0, 0, -i * 0.25])
  }
  s.oval(hand, silver, [-k * 0.101, 0.018, 0], [0.048, 0.074, 0.054], [0, 0, 0.56 * k])
  const elbow = new T.Vector3(),
    delta = new T.Vector3()
  function segment(part, start, end) {
    part.position.copy(start)
    delta.subVectors(end, start)
    part.scale.y = delta.length()
    part.quaternion.setFromUnitVectors(part.up, delta.normalize())
  }
  const pivot = new T.Vector3()
  return (target, angle) => {
    pivot
      .set(k * 0.328, 0.055, 0.022)
      .applyQuaternion(torso.quaternion)
      .add(torso.position)
    elbow.lerpVectors(pivot, target, 0.5)
    const bend = Math.sqrt(Math.max(0.003, 0.328 ** 2 - 0.25 * pivot.distanceToSquared(target)))
    const raise = fade(0.022, 0.258, target.y)
    elbow.x += k * bend * (0.35 + 0.61 * raise)
    elbow.y -= bend * (0.936 - 0.63 * raise)
    segment(upper, pivot, elbow)
    segment(lower, elbow, target)
    hand.position.copy(target)
    hand.rotation.z = angle
  }
}

export function robot(s, root, kind, job) {
  const [color, trim] = colors[kind]
  const torso = joint(root)
  body(s, torso, color, trim)
  const face = robotHead(s, torso, kind, color, trim)
  for (const k of [-1, 1]) boot(s, root, k, color, trim)
  const reach = arm(s, root, torso, -1, color, trim),
    waveTo = arm(s, root, torso, 1, color, trim)
  const left = new T.Vector3(),
    right = new T.Vector3()
  return (t, p) => {
    const cheer = job(t, p, left)
    const work = fade(0.08, 0.27, p) * (1 - cheer)
    const lift = Math.max(cheer, fade(0.21, 0.02, p))
    const wave = lift * sin(t * 16)
    const tilt = work * fade(-0.51, -0.82, left.x)
    const bounce = cheer * (0.5 + 0.5 * sin(t * 12))
    torso.position.set(-0.043 * tilt, 0.02 * sin(t * 4.8) - 0.052 * tilt + 0.049 * bounce, 0)
    torso.rotation.set(0.053 * tilt, -0.122 * work, 0.141 * tilt - 0.084 * cheer - 0.035 * wave)
    face(t, work, cheer, wave, tilt)
    right.set(
      0.433 + 0.282 * lift + 0.052 * wave,
      -0.15 + 0.532 * lift + 0.04 * sin(t * 8),
      0.264 + 0.102 * work,
    )
    reach(left, 1.14 + 0.48 * tilt)
    waveTo(right, -0.55 + 0.41 * lift - 0.44 * wave)
  }
}

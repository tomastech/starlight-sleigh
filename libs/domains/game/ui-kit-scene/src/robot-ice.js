import * as T from 'three'
import { joint } from './hero.js'
import { clamp, fade } from './sculpt.js'

const gold = 0xffb835
const brass = 0xffe98a
const enamel = 0xc81c38
const midnight = 0x103152
const frost = 0x83eaff
const gleam = 0xecffff
const { sin, cos, PI } = Math

function platform(s, group, gem) {
  const jets = joint(group, 0, -0.934)
  const rim = new T.CylinderGeometry(1, 1, 1, 20)
  const cup = new T.CylinderGeometry(1, 0.73, 1, 16)
  const flare = new T.ConeGeometry(1, 1, 7).rotateZ(PI)
  s.add(group, cup, midnight, [0, -0.824, 0.03], [0.575, 0.12, 0.351])
  s.add(group, rim, enamel, [0, -0.752, 0.03], [0.611, 0.111, 0.364])
  s.add(group, rim, gold, [0, -0.698, 0.03], [0.619, 0.037, 0.367])
  s.add(group, rim, brass, [0, -0.809, 0.03], [0.605, 0.029, 0.365])
  s.add(group, gem, frost, [0, -0.758, 0.4], [0.106, 0.097, 0.048])
  for (const sign of [-1, 1]) {
    const x = sign * 0.322
    s.add(group, cup, 0x0d788b, [x, -0.884, 0.036], [0.156, 0.103, 0.149])
    s.add(group, rim, gold, [x, -0.916, 0.036], [0.135, 0.039, 0.132])
    s.add(jets, flare, 0x26c4f7, [x, -0.083, 0.036], [0.097, 0.186, 0.087])
    s.add(jets, flare, gleam, [x, -0.049, 0.1], [0.053, 0.126, 0.053])
    for (let i = 0; i < 3; i++) {
      const a = 0.37 + i * 0.33
      s.oval(
        group,
        i === 1 ? frost : brass,
        [sign * 0.613 * sin(a), -0.759, 0.03 + 0.365 * cos(a)],
        [0.037, 0.035, 0.036],
      )
    }
  }
  return jets
}

function chisel(s, group) {
  const tool = joint(group)
  const barrel = new T.CylinderGeometry(1, 1, 1, 10).rotateZ(PI / 2)
  const blade = new T.CylinderGeometry(1, 0.54, 1, 4).rotateZ(PI / 2)
  s.add(tool, barrel, midnight, [0, 0, 0], [0.331, 0.063, 0.063])
  s.add(tool, barrel, gold, [0.153, 0, 0], [0.05, 0.083, 0.083])
  s.oval(tool, enamel, [0.175, 0, 0], [0.053, 0.07, 0.07])
  s.add(tool, barrel, gold, [-0.145, 0, 0], [0.079, 0.094, 0.094])
  s.add(tool, barrel, 0x147695, [-0.196, 0, 0], [0.054, 0.066, 0.066])
  s.add(tool, blade, brass, [-0.251, 0, 0], [0.095, 0.106, 0.067])
  s.add(tool, blade, gleam, [-0.295, 0, 0], [0.037, 0.123, 0.057])
  return tool
}

function crystals(s, group) {
  const ice = joint(group, -1.162, 0.036, 0.18)
  const strut = new T.CylinderGeometry(0.82, 1, 1, 6).rotateZ(-PI / 2).toNonIndexed()
  const tip = new T.ConeGeometry(1, 1, 6).rotateZ(-PI / 2).toNonIndexed()
  strut.computeVertexNormals()
  tip.computeVertexNormals()
  for (const sign of [-1, 1]) {
    s.oval(ice, 0x4ab6fb, [0.05, sign * 0.035, -0.081], [0.102, 0.128, 0.154])
    const angle = sign * 0.83
    const branch = [0, -0.3, angle]
    s.add(ice, strut, 0x56c5ff, [0.066, sign * 0.119, 0.034], [0.175, 0.065, 0.064], branch)
    s.add(ice, tip, frost, [0.155, sign * 0.22, 0.062], [0.113, 0.055, 0.053], branch)
  }
  s.add(ice, strut, 0x7aeaff, [0.101, 0, 0.085], [0.21, 0.102, 0.083], [0, -0.24, 0])
  s.add(ice, tip, gleam, [0.256, 0, 0.123], [0.113, 0.085, 0.068], [0, -0.24, 0])
  return ice
}

export function iceStation(s, group) {
  const gem = new T.OctahedronGeometry(1)
  const jets = platform(s, group, gem)
  const tool = chisel(s, group)
  const ice = crystals(s, group)
  const chips = [1.52, -0.25, 0.97].map((arc, i) => {
    const chip = joint(group)
    s.add(chip, gem, i === 1 ? gleam : frost, [0, 0, 0], [0.071, 0.124, 0.064])
    s.add(chip, gem, gleam, [0.089, -0.04, 0], [0.014, 0.074, 0.021])
    s.add(chip, gem, gleam, [0.089, -0.04, 0], [0.052, 0.014, 0.024])
    return { chip, arc }
  })

  return (t, progress, hand) => {
    const cycle = (progress - 0.34) / 0.14
    const beat = Math.min(2, Math.max(0, Math.round(cycle)))
    const time = (cycle - beat) * 0.14
    const swing = time < 0 ? fade(-0.066, 0, time) ** 2 : 1 - fade(0, 0.067, time)
    const cheer = fade(0.64, 0.73, progress)
    const ready = fade(0.18, 0.27, progress)
    const reach = 0.052 + 0.094 * beat
    hand.set(
      -0.57 - reach * swing,
      0.015 + 0.109 * ready - 0.087 * swing - 0.157 * cheer,
      0.348 - 0.038 * swing,
    )
    tool.position.copy(hand)
    tool.rotation.z = -0.19 - 0.13 * ready + 0.32 * swing - 0.56 * cheer
    jets.scale.y = 0.79 + 0.105 * sin(29 * t) + 0.061 * cos(37 * t) + 0.117 * swing
    const broken = fade(0, 0.023, time)
    const remaining = 1 - (beat + broken) / 3
    ice.visible = remaining > 0
    ice.scale.set(remaining, Math.sqrt(remaining), 0.82 + 0.18 * remaining)
    const strike = Math.min(2, Math.floor(cycle))
    const age = cycle - strike
    const origin = -0.935 - 0.094 * strike
    for (let i = 0; i < chips.length; i++) {
      const { chip, arc } = chips[i]
      const u = clamp(age * (1 + 0.09 * i))
      chip.visible = strike >= 0 && u > 0 && u < 1
      if (!chip.visible) continue
      chip.position.set(
        origin + (0.16 + 0.154 * i) * u,
        0.035 + u * (arc - 0.73 * u),
        0.347 + 0.11 * sin(PI * u),
      )
      chip.rotation.z = i * 2.4 + (i === 1 ? -5 : 6) * u
      chip.scale.setScalar(fade(0, 0.11, u) * fade(1, 0.58, u))
    }
    return cheer
  }
}

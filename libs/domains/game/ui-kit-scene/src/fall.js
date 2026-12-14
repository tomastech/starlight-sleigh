import { clamp, mix, smooth } from '@sleigh/util-math'
import { snowLine } from '@sleigh/util'

export function landing(flight, age, scale, reduce) {
  const { gate, side, kind, landAt, launch } = flight.impact
  const landed = age - landAt
  const ground = kind === 'ground'
  const fall = ground ? 1 : clamp((age - 0.065) / (landAt - 0.065), 0, 1)
  const elapsed = Math.max(0, landed)
  const bounce = reduce ? 0 : Math.exp(-elapsed * 6.8) * Math.sin(elapsed * 17)
  const recoil = smooth(age / 0.23) * (1 - smooth((age - 0.23) / 0.33))
  const flinch = reduce ? 0 : Math.sin(age * 24) * Math.exp(-age * 8)
  const blocked = gate ? gate.x > -0.15 : flight.gates.some((g) => g.x > 0 && g.x < (ground ? 2.8 : 3.6))
  const direction = blocked ? -1 : 1
  const offset = direction * (gate ? Math.max(0.94, 2.15 + direction * gate.x) : ground ? 0 : 1.15)
  const throwDistance = offset * (1 - (1 - fall) ** (gate ? 3 : 1.4))
  const skid = smooth(elapsed / 0.35) * direction * (ground ? 0.58 : 0.24)
  const altitude =
    mix(flight.altitude, snowLine, fall * fall) + launch * (landAt - 0.065) * fall * (1 - fall)
  const arc = reduce ? 0 : Math.sin(Math.PI * fall)
  const plunge = Math.sin(Math.PI * smooth(fall * 1.08))
  const pitch = mix(flight.angle, -0.11, ground ? smooth(age / 0.26) : smooth(fall))
  const kick = ground ? 0.31 : side > 0 ? -0.69 : 1.04
  const tilt = reduce ? pitch : pitch + kick * recoil - 0.76 * plunge + 0.45 * bounce
  const compression = reduce ? 0 : Math.max(0, 1 - Math.abs(landed - 0.045) / 0.09)
  return {
    landed,
    landingX: offset * scale,
    x: scale * (throwDistance + skid),
    y: altitude + scale * (0.17 * fall + 0.62 * Math.abs(bounce) - 0.16 * compression),
    pitch: tilt,
    yaw: direction * (0.62 * arc + 0.29 * flinch - 0.13 * bounce),
    roll: 0.42 * arc * Math.sin(fall * 6.3) - 0.33 * bounce,
    jolt: compression,
    slip: arc,
    brace: flinch - 0.72 * compression + 0.37 * bounce,
    shake: Math.abs(bounce) * 0.19,
  }
}

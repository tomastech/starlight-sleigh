import { clamp, fade } from './sculpt.js'

const { abs, sin, cos, exp, max } = Math

function suspension(index) {
  let height = 0,
    velocity = 0
  const rate = [1.12, 0.83, 1][index]
  return (dt, target, reset) => {
    if (reset) {
      velocity = height = 0
      return 0
    }
    const rising = target > 0 && target > height
    const drag = (rising ? 23 : 10) * rate
    const frequency = (rising ? 13 : 19) * rate
    const decay = exp(-drag * dt)
    const offset = height - target
    const c = cos(frequency * dt),
      s = sin(frequency * dt) / frequency
    height = target + decay * (offset * c + (velocity + drag * offset) * s)
    velocity = decay * (velocity * c - (drag * velocity + (frequency ** 2 + drag ** 2) * offset) * s)
    return height
  }
}

export function animateKitten(index, yaw, roll, rig) {
  const { root, head, eyes, pupils, lids, ears, paws, tail, bell, mouth, rump } = rig
  const { x, y, z } = root.position
  const float = suspension(index)
  const sleepy = index === 1
  const bow = index === 2
  return (t, dt, { idle, reduce, reset, pull, dive, joy, alarm, lift }, delivery) => {
    const phase = t + index * 1.79
    const height = float(dt, dive, reset || reduce)
    const air = clamp(height)
    const squash = clamp(-height * 4.2)
    const startle = max(air, alarm)
    const aim = delivery?.aim ?? 0
    const toss = delivery?.toss ?? 0
    const grin = max(joy * (1 - startle), toss)
    const sway = sin(phase * 2.7)
    const wave = bow && idle && !reduce ? fade(0.86, 1, sin(phase * 0.88)) * (1 - air) : 0
    const nod = sleepy ? 0.139 : -0.072
    root.position.set(
      x + air * (bow ? 0.19 : sleepy ? -0.045 : -0.39) - 0.17 * toss,
      y + air * (bow ? 0.72 : sleepy ? 0.91 : 1.15) - 0.093 * squash + 0.68 * toss - 0.13 * aim,
      z,
    )
    root.rotation.z = air * ((sleepy ? -0.24 : 0.27) + 0.094 * sway) + 0.34 * toss - 0.09 * aim
    root.scale.set(1 + 0.093 * squash, 1 - 0.16 * squash + 0.055 * air, 1 + 0.075 * squash)
    head.position.y = (sleepy ? 0.021 : 0.033) * sway + 0.025 * pull - 0.035 * squash
    head.rotation.set(
      nod + 0.046 * sin(phase * 2.4) - pull * 0.056 + 0.18 * air - 0.18 * grin,
      yaw + 0.14 * sin(phase * 1.33) + 0.19 * lift - air * yaw * 0.58 - 0.76 * aim,
      roll + 0.095 * cos(phase * 1.71) + 0.087 * pull + 0.14 * wave,
    )
    const blink = fade(0, 0.115, abs((phase % 4.77) - 1.44))
    const awake = sleepy ? max(startle, grin, lift * 0.74, aim) : 1
    const open = fade(0.07, 0.63, awake) * max(blink, startle) * (1 - squash * 0.91)
    eyes.scale.y = (0.35 + 0.65 * open) * (1 + 0.11 * startle - 0.14 * grin)
    eyes.visible = open > 0.58
    lids.visible = !eyes.visible
    mouth.scale.set(0.81 + 0.49 * grin, max(startle, grin) * (1 - squash), 1)
    mouth.visible = mouth.scale.y > 0.13
    bell.rotation.z = 0.16 * sway + 0.51 * pull - 0.56 * air
    const curl = (reduce ? 0.04 : 0.16) * sin(phase * 3.2)
    tail.rotation.z =
      (bow ? 0.16 : sleepy ? 0.73 : 0.14) + curl + (bow ? -0.59 : sleepy ? -1.11 : 0.53) * air
    tail.scale.setScalar(sleepy ? 0.79 + 0.16 * air : 1)
    const tuck = 1 - fade(0.14, 0.72, air)
    rump.rotation.x = (index === 0 ? 0.6 : 1.16) * tuck
    rump.rotation.z = air * 0.22 * sin(phase * 7.6)
    rump.scale.y = 1 - (index === 0 ? 0.1 : 0.31) * tuck
    for (let i = 0; i < 2; i++) {
      const sign = 2 * i - 1
      const u = (phase + i * 0.17) % 3.1
      ears[i].rotation.z =
        sign * (-0.055 - 0.68 * startle + 0.15 * grin) + 0.32 * sin(u * 24) * exp(-u * 5)
      pupils[i].position.x = -sign * 0.005 + 0.012 * sin(phase * 1.47) + 0.012 * lift - 0.014 * aim
      pupils[i].position.y = 0.007 - 0.018 * air + 0.011 * grin
      pupils[i].scale.x = 1 + 0.15 * startle
      const reach = i * wave
      paws[i].rotation.set(
        0.18 * air - 0.63 * reach,
        sign * ((index === 0 ? 0.15 : 0.72) * air + 1.09 * reach),
        sign * (air * (1.21 + 0.29 * sin(phase * 12 + i)) + reach * (1.83 + 0.47 * sin(t * 15))),
      )
      if (aim) {
        const paw = paws[i].rotation
        paw.x += ((i ? -0.54 : 0.24) - paw.x) * aim - (i ? 0 : 1.29 * toss)
        paw.y += ((i ? -0.56 : -0.33) - paw.y) * aim - (i ? 0 : 0.63 * toss)
        paw.z += ((i ? 0.56 : 0) - paw.z) * aim - (i ? 0 : 0.72 * toss)
      }
    }
  }
}

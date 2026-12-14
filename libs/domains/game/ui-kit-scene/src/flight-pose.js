import { clamp, smooth } from '@sleigh/util-math'

const pulse = (t, center, width) => smooth(1 - Math.abs(t - center) / width)

const clean = { strain: 0, shake: 0, release: 0, soot: 0 }

function coalPose({ travel, level, recovery = 0 }, reduce) {
  const stain = smooth((travel - 0.26) / 0.95)
  const clear = smooth((recovery - 0.13) / 0.59)
  if (reduce) return { ...clean, soot: 0.78 * stain * (1 - clear) }
  const twist = smooth(recovery / 0.15) * (1 - smooth((recovery - 0.33) / 0.47))
  return {
    strain: level * (1 - clear),
    shake: Math.sin(recovery * Math.PI * 5.5) * twist,
    release: pulse(recovery, 0.71, 0.29),
    soot: stain * (1 - clear),
  }
}

export function flightPose(
  t,
  {
    boost = 99,
    vy = 0,
    danger = 0,
    idle = true,
    surge = false,
    reduce = false,
    near = 0,
    collect = 0,
    modifier = null,
    crash = false,
    fall: landing = null,
    reset = false,
  } = {},
) {
  const phase = t % 10.8
  const gust = idle && !reduce
  const fall = gust ? smooth((phase - 4.1) / 0.56) * (1 - smooth((phase - 4.89) / 0.13)) : 0
  const catchUp = gust ? pulse(phase, 5.19, 0.31) : 0
  const dip = gust ? 0.108 * pulse(phase, 4.08, 0.55) - 0.34 * pulse(phase, 5, 0.67) : 0
  const motion = reduce ? 0.24 : 1
  const tumble = landing?.slip ?? 0
  const speed = crash ? -tumble : idle ? catchUp * 0.75 - fall : clamp(vy / 8, -1, 1)
  const dive = idle ? fall : crash ? 0.84 * tumble : smooth((-vy - 0.5) / 6.5)
  const lift = idle ? catchUp : crash ? 0 : smooth(boost / 0.09) * (1 - smooth((boost - 0.1) / 0.22))
  const catchPulse = modifier
    ? smooth(modifier.travel / 0.54) * smooth((2.8 - modifier.travel) / 2.2)
    : 0
  const startle = modifier?.kind === 'coal' ? catchPulse : 0
  const coal = !crash && !idle && modifier?.kind === 'coal' ? coalPose(modifier, reduce) : clean
  const cheer = Math.max(smooth(collect * 1.4) * smooth((1 - collect) * 7), catchPulse - startle)
  const smile = Math.max(pulse(phase, 3.2, 0.87), pulse(phase, 5.66, 0.62))
  const joy = crash
    ? 0
    : idle
      ? smile
      : Math.max(cheer, surge ? 0.73 : lift * 0.36, coal.release) *
        (1 - startle) *
        (1 - 0.83 * coal.strain)
  const alarm = crash
    ? 1 - 0.8 * smooth((landing?.landed ?? 0) - 0.4)
    : Math.max(startle, near, danger * 0.36, dive * 0.89) * (1 - 0.72 * joy)
  const impulse = idle ? catchUp : crash || boost <= 0.06 ? 0 : Math.exp(-5 * (boost - 0.06))
  const anticipation = boost < 0.06 ? Math.sin((Math.PI * boost) / 0.06) : 0
  const pull = 0.56 * catchPulse - 1.36 * startle
  const effort = crash ? (landing?.brace ?? 0) : (impulse * 1.25 - anticipation * 0.54 + pull) * motion
  return {
    coal,
    phase,
    idle,
    reduce,
    crash,
    jolt: landing?.jolt ?? 0,
    tumble,
    surge,
    speed,
    dive,
    joy,
    alarm,
    lift,
    boost,
    reset,
    danger,
    motion,
    effort,
    impulse,
    dip,
  }
}

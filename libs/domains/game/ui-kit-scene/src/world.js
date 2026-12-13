import * as T from 'three'
import { createSky } from './sky.js'
import { createVillage } from './village.js'
import { crossing } from './route.js'
import { createEffects } from './effects.js'
import { createHero } from './hero.js'
import { lightRig } from './finish.js'
import { createCinema } from './cinema.js'
import { createClouds } from './clouds.js'
import { createGift } from './gift.js'
import { createPodium } from './podium.js'
import { createGates, pickupHeight } from './gates.js'
import { smooth, mix, approach } from '@sleigh/util-math'
import { flightScale } from '@sleigh/util'

export function projectRunner(runners, camera, w, h) {
  const [a, b] = runners
  const first = new T.Vector3().setFromMatrixPosition(a.matrixWorld).project(camera)
  const second = new T.Vector3().setFromMatrixPosition(b.matrixWorld).project(camera)
  const nearer = first.z < second.z
  const tip = nearer ? first : second
  const forward = new T.Vector3(0.5, 0, 0).applyMatrix4((nearer ? a : b).matrixWorld).project(camera)
  return {
    x: (tip.x + 1) * w * 0.5,
    y: (1 - tip.y) * h * 0.5,
    slope: ((forward.y - tip.y) * h) / Math.max(0.001, (forward.x - tip.x) * w),
  }
}

export function createWorld(world, overlay) {
  const renderer = new T.WebGLRenderer({
    canvas: world,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 135)
  const cinema = createCinema(renderer, camera)
  camera.position.z = 20
  scene.fog = new T.FogExp2(0x476a74, 0.0124)
  const hemi = new T.HemisphereLight(0xfff3ff, 0xb596c1, 1.65)
  const key = new T.DirectionalLight(0xffe6c6, 2.25)
  const rim = new T.DirectionalLight(0xc5e6ff, 3.05)
  key.position.set(-4, 8, 7)
  rim.position.set(3, 5, -4)
  scene.add(key, rim, hemi)
  const sky = createSky(scene),
    village = createVillage(scene),
    hero = createHero()
  scene.add(hero.group)
  const lights = lightRig(renderer, scene, key, hero)
  const clouds = createClouds(renderer, scene, camera)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const effects = createEffects(overlay)
  const gates = createGates(scene)
  let podium, gift
  const screen = new T.Vector3()
  let w,
    h,
    aspect,
    center,
    dpr = 1,
    maxDpr = 1,
    frames = 0,
    total = 0
  let y = 0,
    vy = 0,
    distance = 0,
    dawn = 0,
    shake = 0,
    kick = 0,
    near = 0,
    boost = false,
    splash = false
  const viewHeight = 40 * Math.tan((20 * Math.PI) / 180)
  function resolution(f) {
    dpr = f
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    effects.resize(w, h, Math.min(1.5, dpr))
  }
  function resize() {
    w = world.clientWidth
    h = world.clientHeight
    if (!w || !h) return
    aspect = w / h
    center = -Math.min(5.2, viewHeight * aspect * 0.177)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    maxDpr = Math.min(devicePixelRatio, 2, Math.sqrt(2350000 / (w * h)))
    resolution(maxDpr)
    frames = total = 0
  }
  resize()
  window.addEventListener('resize', resize)
  function fit(frameTime) {
    if (frameTime > 0.11 || !frameTime) return
    total += frameTime
    frames++
    if (frames >= 110) {
      const rate = frames / total
      const min = Math.min(maxDpr, 0.74)
      if (rate < 49 && dpr > min) resolution(Math.max(min, dpr * 0.78))
      else if (rate > 58 && dpr < maxDpr && dpr < 1.1) resolution(Math.min(maxDpr, dpr + 0.12))
      total = frames = 0
    }
  }
  function project(position) {
    position.project(camera)
    return [(position.x + 1) * w * 0.5, (1 - position.y) * h * 0.5]
  }
  function event(action, flight, gate, points) {
    if (action === 'boost') {
      boost = true
      if (flight.streak >= 2) shake = 0.032
    }
    if (action === 'near') {
      near = 1
      kick = 1.9
      effects.burst(...project(hero.hooves[0].getWorldPosition(screen)), 36, 'spark')
    }
    if (action === 'collect') {
      screen.set(center + gate.x * flightScale(aspect), pickupHeight(gate, flight.time), 0)
      effects.collect(...project(screen), gate.ornament, points)
    }
    if (action === 'crash') {
      shake = 0.18
      splash = false
    }
    if (action === 'finale' || action === 'reward') effects.burst(0, 0, 145, 'paper')
    if (action === 'reset') {
      near = kick = shake = y = vy = 0
      splash = boost = false
      effects.clear()
    }
  }
  function render(t, dt, state) {
    const reduce = motion.matches
    const { mode, flight: f, age, stage, giftAge, yaw, rows, result } = state
    const idle = mode === 'title',
      finale = mode === 'finale',
      playing = mode === 'run'
    const crash = mode === 'crash' || mode === 'over'
    const scale = flightScale(aspect)
    const showPodium = finale && stage === 'winners'
    const showGift = finale && !showPodium
    const death = crash ? smooth((age - 0.09) / 0.51) : 0
    const size = Math.min(aspect < 1.12 || h < 450 ? 1.06 : 1.196, aspect * 1.245)
    const fly = idle ? 0 : finale ? 1 : smooth(f.time / 0.48)
    const titleX = (Math.sin(t * 0.76) * 0.15 - 0.023) * size
    const titleY = (aspect < 0.69 ? -0.02 : -0.44) + Math.sin(t * 1.52) * 0.137
    const heroX = mix(titleX, center, fly)
    const heroY = mix(titleY, mix(f.altitude, -5.24, death), fly)
    if (playing) distance += dt * f.speed * scale
    const journey = crossing(distance)
    dawn = approach(dawn, finale ? 1 : 0, finale ? 2.45 : 5, dt)
    near = Math.max(0, near - 2.85 * dt)
    shake *= Math.exp(-dt * 9)
    kick *= Math.exp(-dt * 5)
    vy += ((playing ? f.y * 0.108 : 0) - y) * 36 * dt - vy * 11 * dt
    y += vy * dt
    const j = reduce ? 0 : shake
    camera.position.set(j * Math.sin(t * 104), y + j * Math.sin(t * 132), 20)
    camera.fov = approach(
      camera.fov,
      40 + (playing && !reduce ? (f.speed - 4.65) * 1.2 + kick : 0),
      8,
      dt,
    )
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const pix = h / (40 * Math.tan((camera.fov * Math.PI) / 360))
    sky(t, aspect, camera.position.y, journey, dawn)
    village.update(t, { journey, dawn, heroX, heroY, scale, aspect })
    gates.update(t, dt, {
      visible: !idle && !finale,
      scale,
      heroX: center,
      time: f.time,
      gates: f.gates,
      surge: f.surge > 0,
      heroY,
    })
    hero.group.visible = !finale
    let trail = null,
      bank = null
    if (!finale) {
      const modelScale = mix(size, 0.274 * scale, fly)
      hero.group.scale.setScalar(modelScale)
      hero.group.position.set(heroX, heroY, 0)
      hero.group.rotation.set(
        0.065,
        -0.158 - 0.073 * Math.sin(t * 0.56) * (1 - fly),
        mix(0.064 + Math.sin(t * 0.85) * 0.023, f.angle, fly) - death * 5.96,
        'ZXY',
      )
      hero.update(t, dt, {
        idle,
        vy: idle ? 0 : f.vy,
        danger: idle ? 0 : f.danger,
        boost: idle ? 99 : f.boost,
        surge: !idle && f.surge > 0,
      })
      hero.group.updateMatrixWorld()
      if (!crash) {
        trail = {
          ...projectRunner(hero.runners, camera, w, h),
          size: modelScale * pix * 6.2,
          surge: playing ? f.surge : 0,
          near,
          idle,
        }
      }
      if (boost) {
        for (const hoof of hero.hooves)
          effects.burst(...project(hoof.getWorldPosition(screen)), 5, 'boost')
        boost = false
      }
      if (crash) {
        const x = w * 0.5 + heroX * pix
        const base = h * 0.5 + (5.67 + y) * pix
        bank = { x, y: base, r: pix * 0.89, stars: death > 0.68 }
        if (death > 0.39 && !splash) {
          splash = true
          effects.burst(x, base, 118, 'snow')
        }
      }
    }
    if (showPodium) {
      if (!podium) {
        podium = createPodium()
        scene.add(podium.group)
      }
      podium.group.scale.setScalar(
        Math.min(h < 540 ? 1 : 1.12, aspect * 1.32) * (0.82 + 0.18 * smooth(age / 0.56)),
      )
      podium.group.position.set(0, -0.08 - (1 - smooth(age / 0.53)) * 2, 0)
      podium.update(t, dt, { age, rows })
    }
    if (podium) podium.group.visible = showPodium
    if (showGift) {
      if (!gift) {
        gift = createGift()
        scene.add(gift.group)
      }
      gift.group.scale.setScalar(Math.min(aspect * 1.71, 1.09))
      gift.group.position.y = aspect < 0.68 ? 0.32 : 0
      gift.update(t, dt, { age: giftAge, yaw, result })
    }
    if (gift) gift.group.visible = showGift
    clouds(t, dt, playing ? f.speed : 0, dawn, hero.group.position, 1 - fly, reduce)
    lights(!finale, hero.group.scale.x, fly)
    cinema(scene, t, 1 - fly, dawn, dpr)
    effects.draw(t, dt, {
      trail,
      bank,
      impact: mode === 'crash' ? Math.max(0, 1 - age / 0.17) : 0,
      mode,
      reduce,
    })
  }
  return {
    render,
    event,
    fit,
    get scale() {
      return flightScale(aspect)
    },
    card: (result) => gift.card(result),
  }
}

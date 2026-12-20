import * as T from 'three'
import { createSky } from './sky.js'
import { createVillage } from './village.js'
import { createVisitors } from './visitors.js'
import { createHelpers } from './helpers.js'
import { crossing } from './route.js'
import { createEffects } from './effects.js'
import { createAirflow } from './airflow.js'
import { createCoalSmoke } from './coal-smoke.js'
import { landing } from './fall.js'
import { createHero } from './hero.js'
import { lightRig } from './finish.js'
import { createCinema } from './cinema.js'
import { createClouds, noiseField } from './clouds.js'
import { createGift } from './gift.js'
import { createPodium } from './podium.js'
import { createGates, pickupHeight } from './gates.js'
import { createDelivery } from './delivery.js'
import { smooth, mix, approach } from '@sleigh/util-math'
import { flightScale, snowLine } from '@sleigh/util'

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

function prepareFlight(scene, models, cinema) {
  const background = scene.children.filter(
    (item) => item.visible && !item.isLight && !models.includes(item),
  )
  const hidden = []
  for (const item of background) item.visible = false
  for (const model of models) {
    model.traverse((part) => {
      if (!part.visible) {
        hidden.push(part)
        part.visible = true
      }
    })
  }
  cinema.prepare(scene)
  for (const item of hidden) item.visible = false
  for (const item of background) item.visible = true
}

export function createWorld(world, overlay, rendering) {
  const renderer = new T.WebGLRenderer({
    canvas: world,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 135)
  const field = noiseField()
  const distant = rendering ? new T.Scene() : scene
  const cinema = createCinema(renderer, camera, field, rendering && distant)
  camera.position.z = 20
  scene.fog = new T.FogExp2(0x476a74, 0.0124)
  const hemi = new T.HemisphereLight(0xfff3ff, 0xb596c1, 1.65)
  const key = new T.DirectionalLight(0xffe6c6, 2.25)
  const rim = new T.DirectionalLight(0xc5e6ff, 3.05)
  key.position.set(-4, 8, 7)
  rim.position.set(3, 5, -4)
  scene.add(key, rim, hemi)
  const sky = createSky(distant),
    village = createVillage(scene, distant),
    hero = createHero()
  scene.add(hero.group)
  const lights = lightRig(renderer, scene, key, hero)
  const clouds = createClouds(renderer, scene, camera, field, distant)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const effects = createEffects(overlay)
  const air = createAirflow(overlay.getContext('2d'))
  const firstModel = scene.children.length
  const soot = createCoalSmoke(scene, field, hero)
  const gates = createGates(scene)
  const deliveries = createDelivery(scene)
  const visitors = createVisitors(scene)
  const helpers = createHelpers(scene)
  if (rendering) {
    const flight = scene.children.slice(firstModel)
    prepareFlight(scene, [...flight, hero.group, village.firstSign], cinema)
  }
  let podium, gift
  const screen = new T.Vector3()
  let w,
    h,
    aspect,
    center,
    dpr = 1,
    minDpr = 1,
    maxDpr = 1,
    frames = 0,
    total = 0,
    missed = 0,
    steady = 0
  let y = 0,
    vy = 0,
    distance = 0,
    dawn = 0,
    shake = 0,
    kick = 0,
    near = 0,
    collect = 0,
    reset = false,
    boost = false
  const viewHeight = 40 * Math.tan((20 * Math.PI) / 180)
  let journey = crossing(0)
  function resolution(f) {
    dpr = f
    if (!rendering) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      effects.resize(w, h, Math.min(1.5, dpr))
    }
  }
  function resize() {
    if (rendering && w === world.clientWidth && h === world.clientHeight) return
    w = world.clientWidth
    h = world.clientHeight
    if (!w || !h) return
    aspect = w / h
    center = -Math.min(5.2, viewHeight * aspect * 0.177)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const display = Math.min(
      devicePixelRatio,
      rendering?.pixelRatio ?? 2,
      Math.sqrt((rendering?.pixels ?? 2350000) / (w * h)),
    )
    maxDpr = display
    if (rendering) {
      renderer.setDrawingBufferSize(w, h, display)
      effects.resize(w, h, Math.min(display, 2, Math.sqrt(1600000 / (w * h))))
      maxDpr = Math.min(display, rendering.scenery, Math.sqrt(1600000 / (w * h)))
      minDpr = Math.min(maxDpr, 1, Math.sqrt(850000 / (w * h)))
    }
    resolution(maxDpr)
    frames = total = missed = steady = 0
  }
  resize()
  window.addEventListener('resize', resize)
  function fit(frameTime, playing = false) {
    if (!frameTime || (!rendering && frameTime > 0.11)) return
    total += Math.min(frameTime, 0.11)
    frames++
    if (rendering && frameTime > 0.021) missed++
    if (frames >= (rendering ? 24 : 110)) {
      const rate = frames / total
      if (rendering) {
        steady = rate > 58 && missed < 2 ? steady + 1 : 0
        if (rate < 52 && missed >= 4 && dpr > minDpr) resolution(Math.max(minDpr, dpr - 0.5))
        else if (steady >= (playing ? 10 : 5) && dpr < maxDpr) {
          resolution(Math.min(maxDpr, dpr + 0.5))
          steady = 0
        }
      } else {
        const min = Math.min(maxDpr, 0.74)
        if (rate < 49 && dpr > min) resolution(Math.max(min, dpr * 0.78))
        else if (rate > 58 && dpr < maxDpr && dpr < 1.1) resolution(Math.min(maxDpr, dpr + 0.12))
      }
      total = frames = missed = 0
    }
  }
  function project(position) {
    position.project(camera)
    return [(position.x + 1) * w * 0.5, (1 - position.y) * h * 0.5]
  }
  function projectGate(x, y) {
    return project(screen.set(center + x * flightScale(aspect), y, 0))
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
      collect = 1
      screen.set(center + gate.x * flightScale(aspect), pickupHeight(gate, flight.time), 0)
      const drift = flight.modifier?.kind === 'coal' ? (screen.y >= flight.altitude ? -1 : 1) : 0
      effects.collect(...project(screen), gate.pickup, points, drift)
    }
    if (action === 'crash' && flight.impact) shake = 0.14
    if ((action === 'candy' || action === 'coal') && !motion.matches) {
      screen.set(center + gate.x * flightScale(aspect), gate.y, 0)
      if (action === 'coal') soot.impact(gate)
      effects.burst(...project(screen), action === 'coal' ? 22 : 38, action)
      kick = action === 'candy' ? 1.4 : -0.75
    }
    if (action === 'pass') deliveries.pass(flight, gate, aspect)
    if (action === 'crash' || action === 'reset' || action === 'finale') {
      air.reset()
      deliveries.reset()
    }
    if (action === 'finale' || action === 'reward') effects.burst(0, 0, 145, 'paper')
    if (action === 'reset') {
      visitors.reset()
      helpers.reset()
      camera.fov = 40
      near = collect = kick = shake = y = vy = 0
      reset = true
      boost = false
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
    const turbo = playing && !reduce && f.modifier?.kind === 'candy' ? f.modifier.level : 0
    const scale = flightScale(aspect)
    const showPodium = finale && stage === 'winners'
    const showGift = finale && !showPodium
    const impact = crash ? f.impact : null
    const fall = impact && landing(f, age, scale, reduce)
    const size = Math.min(aspect < 1.12 || h < 450 ? 1.06 : 1.196, aspect * 1.245)
    const fly = idle ? 0 : finale ? 1 : smooth(f.time / 0.48)
    const titleX = (Math.sin(t * 0.76) * 0.15 - 0.023) * size
    const titleY = (aspect < 0.69 ? -0.02 : -0.44) + Math.sin(t * 1.52) * 0.137
    const heroX = mix(titleX, center, fly) + (fall?.x ?? 0)
    const heroY = mix(titleY, fall?.y ?? f.altitude, fly)
    if (playing) {
      distance += dt * f.speed * scale
      journey = crossing(distance)
    }
    dawn = approach(dawn, finale ? 1 : 0, finale ? 2.45 : 5, dt)
    near = Math.max(0, near - 2.85 * dt)
    collect = Math.max(0, collect - 1.64 * dt)
    shake *= Math.exp(-dt * 9)
    kick *= Math.exp(-dt * 5)
    const follow = playing ? f.y : fall ? heroY : 0
    vy += (follow * 0.108 - y) * 36 * dt - vy * 11 * dt
    y += vy * dt
    const j = reduce ? 0 : shake + (fall?.shake ?? 0)
    const push = fall && !reduce ? smooth(age / 0.49) * 0.36 : 0
    camera.position.set(
      heroX * push + j * Math.sin(t * 104),
      y + heroY * push + j * Math.sin(t * 132),
      20,
    )
    camera.fov = approach(
      camera.fov,
      40 - 32 * push + (playing && !reduce ? (f.speed - 4.65) * 1.2 + kick + turbo * 2.45 : 0),
      8,
      dt,
    )
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const pix = h / (40 * Math.tan((camera.fov * Math.PI) / 360))
    sky(t, aspect, camera.position.y, journey, dawn)
    village.update(t, { journey, dawn, heroX, heroY, scale, aspect })
    const inFlight = playing || mode === 'paused'
    const delivery = inFlight ? deliveries.prepare(f, reduce) : null
    gates.update(t, dt, {
      delivery,
      visible: !idle && !finale,
      scale,
      heroX: center,
      time: f.time,
      gates: f.gates,
      impact,
      age,
      reduce,
      surge: f.surge > 0,
      heroY,
    })
    const iceGate = helpers.update(f, { mode, reduce, center, aspect, scale })
    visitors.update(f, journey, { mode, reduce, center, aspect, scale, heroY, h, iceGate })
    hero.group.visible = !finale
    let trail = null,
      bank = null
    const modelScale = mix(size, 0.274 * scale, fly)
    if (!finale) {
      hero.group.scale.setScalar(modelScale)
      hero.group.position.set(heroX, heroY, 0)
      hero.group.rotation.set(
        0.065 + (fall?.roll ?? 0),
        -0.158 - 0.073 * Math.sin(t * 0.56) * (1 - fly) + (fall?.yaw ?? 0),
        mix(0.064 + Math.sin(t * 0.85) * 0.023, fall?.pitch ?? f.angle, fly),
        'ZXY',
      )
      hero.update(t, dt, {
        modifier: f.modifier,
        delivery,
        idle,
        reduce,
        crash,
        fall,
        collect,
        near,
        reset,
        vy: idle ? 0 : f.vy,
        danger: idle ? 0 : f.danger,
        boost: idle ? 99 : f.boost,
        surge: !idle && f.surge > 0,
      })
      reset = false
      hero.group.updateMatrixWorld()
      if (delivery) deliveries.update(hero.mittens, center, scale)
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
      const clearance = f.y - snowLine
      if (fall || (playing && clearance < 2.04)) {
        const roof = fall?.landingX ?? clearance * 0.46 * scale
        const [x, base] = project(screen.set(center + roof, snowLine, 0))
        const [contactX, contactY] = impact
          ? project(screen.set(center + impact.x * scale, impact.y, 0))
          : [x, base]
        const [currentX, currentY] = project(screen.set(heroX, heroY, 0))
        bank = {
          x,
          y: base,
          r: pix * 0.89 * scale,
          age: impact ? age : 0,
          landed: fall?.landed ?? -clearance / 10.2,
          kind: impact?.kind ?? 'ground',
          contactX,
          contactY,
          heroX: currentX,
          heroY: currentY,
        }
      }
    }
    soot.update(inFlight && !reduce ? f.modifier : null, center, scale)
    if (showPodium) {
      if (!podium) {
        podium = createPodium()
        scene.add(podium.group)
      }
      podium.group.scale.setScalar(
        Math.min(h < 540 ? 1 : 1.12, aspect * 1.32) * (0.82 + 0.18 * smooth(age / 0.56)),
      )
      podium.group.position.set(0, -0.08 - (1 - smooth(age / 0.53)) * 2, 0)
      podium.update(t, dt, { age, rows, champions: result.champions })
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
    const horizon = 0.5 + (f.y - camera.position.y) * 0.036
    cinema.render(scene, t, 1 - fly, dawn, dpr, turbo, horizon)
    effects.draw(t, dt, {
      turbo,
      horizon,
      modifier: playing && !reduce ? f.modifier : null,
      trail,
      bank,
      mode,
      reduce,
    })
    if (idle || playing)
      air.draw(t, dt, {
        hero,
        camera,
        w,
        h,
        unit: modelScale * pix,
        idle,
        reduce,
        boost: f.boost,
        vy: f.vy,
        surge: f.surge,
      })
  }
  return {
    render,
    event,
    fit,
    projectGate,
    treasureBurst({ x, y }) {
      if (motion.matches) return
      const origin = projectGate(x, y)
      effects.burst(...origin, 78, 'spark')
      return origin
    },
    setCityNames: village.setCityNames,
    get journey() {
      return journey
    },
    get scale() {
      return flightScale(aspect)
    },
    card: (result) => gift.card(result),
  }
}

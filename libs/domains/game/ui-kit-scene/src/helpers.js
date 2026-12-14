import * as T from 'three'
import { joint, sculptor } from './hero.js'
import { robot } from './robot.js'
import { giftStation } from './robot-gifts.js'
import { repairStation } from './robot-repairs.js'
import { iceStation } from './robot-ice.js'
import { clamp, fade } from './sculpt.js'

const stations = { gift: giftStation, repair: repairStation, ice: iceStation }
const reach = { gift: 1.8, repair: 1.32, ice: 1.165 }

export function createHelpers(scene) {
  const crew = joint(scene)
  crew.name = 'Christmas helpers'
  crew.visible = false
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x49382f,
    shininess: 33,
  })
  const s = sculptor({ material }, true)
  const workers = Object.entries(stations).map(([kind, build]) => {
    const model = joint(crew)
    model.name = kind
    model.visible = false
    const animate = robot(s, model, kind, build(s, model))
    return { kind, model, animate, index: -1 }
  })
  s.bake()
  const iceWorker = workers.find((w) => w.kind === 'ice')
  let next = 0,
    previous
  function reset() {
    next = 0
    previous = null
    crew.visible = false
    for (const worker of workers) {
      worker.index = -1
      worker.model.visible = false
    }
  }

  function assign(f, gate) {
    const low = gate.y - gate.half
    const high = gate.y + gate.half
    const clear = [f.nextThrow, f.toss].every((item) => !item || Math.abs(item.index - gate.index) > 1)
    const ice = previous !== 'ice' && clear && high < 3.12 && (low < -3.58 || previous === 'repair')
    const kind = ice ? 'ice' : previous === 'gift' ? 'repair' : 'gift'
    const worker = workers.find((w) => w.kind === kind)
    worker.index = gate.index
    previous = kind
    if (next === 0) next = 2
    else if (next === 2) next = 7
    else next += 3 + (Math.sin(4.39 * next + gate.y) > 0.42 ? 1 : 0)
  }

  function update(f, { mode, reduce, center, scale, aspect }) {
    const active = mode === 'run' || mode === 'paused'
    crew.visible = active && !reduce
    if (!active) return
    const right = 8.15 * aspect
    const gate = f.gates.find((g) => g.index === next)
    if (gate && gate.x < Math.max(3 * f.config.gateSpacing, (right - center) / scale + 1))
      assign(f, gate)
    if (reduce) return
    for (const { model, animate, kind, index } of workers) {
      const g = f.gates.find((g) => g.index === index)
      const x = g && center + g.x * scale
      model.visible = !!g && x < right + scale && x > -right - 4
      if (!model.visible) continue
      const upper = kind === 'ice'
      const edge = g.y + (upper ? g.half : -g.half)
      const size = Math.min(0.91 * Math.sqrt(scale), Math.max(0.4, (6.97 - Math.abs(edge)) / 2.85))
      const depth = 1.016
      const y = edge + size * (upper ? 1.32 : -1.59)
      model.position.set((x + 0.53 * scale + reach[kind] * size) * depth, y * depth, -0.32)
      model.scale.setScalar(size * depth)
      const lead = upper ? 4 * fade(0.63, 1.48, aspect) : 0
      animate(f.time, clamp((9.7 + lead - g.x) / 13))
    }
    return iceWorker.index
  }
  return { update, reset }
}

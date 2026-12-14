import * as T from 'three'
import { smooth, clamp } from '@sleigh/util-math'
import { joint, sculptor } from './hero.js'
import { woodland } from './visitors-woods.js'
import { wildlife } from './visitors-wild.js'
import { seabirds } from './visitors-birds.js'
import { createTricks } from './visitor-tricks.js'
import { createThrow } from './visitor-throw.js'
import { route } from './route.js'
import { seeded } from './sky.js'

const { sin, cos, PI } = Math
const ice = 0xfff7df,
  gold = 0xffbb49,
  red = 0xca2340,
  pine = 0x12645d
const makers = {
  fox: woodland,
  fennec: woodland,
  tanuki: woodland,
  beaver: woodland,
  squirrel: woodland,
  xolo: woodland,
  rabbit: wildlife,
  koala: wildlife,
  highland: wildlife,
  panda: wildlife,
  cardinal: seabirds,
  owl: seabirds,
  lion: wildlife,
  elephant: wildlife,
  llama: wildlife,
  axolotl: wildlife,
  kiwi: seabirds,
  penguin: seabirds,
  pelican: seabirds,
  puffin: seabirds,
}

const wrapping = {
  snow: [pine, red],
  ribbons: [0xae2343, 0x0b9282],
  confetti: [0x424080, red],
}

function planVisit(place, random) {
  const roll = random()
  const alternatives = Object.keys(wrapping).filter((kind) => kind !== place.trick)
  const kind = roll < 0.64 ? place.trick : alternatives[roll < 0.82 ? 0 : 1]
  return { place, kind, delay: (random() - 0.5) * 2.8 }
}

function parcel(s, box, paper, lid) {
  const block = new T.BoxGeometry()
  const wrap = (color, y, w, h, d) => s.add(box, block, color, [0, y, 0], [w, h, d])
  wrap(paper, -0.49, 1.24, 0.66, 0.94)
  wrap(gold, -0.49, 0.215, 0.675, 0.96)
  wrap(gold, -0.49, 1.26, 0.675, 0.188)
  wrap(0x07343c, -0.285, 1.26, 0.09, 0.96)
  wrap(lid, -0.17, 1.34, 0.19, 1.02)
  wrap(gold, -0.25, 1.35, 0.034, 1.034)
  wrap(gold, -0.17, 0.23, 0.195, 1.044)
  for (const k of [-1, 1]) {
    s.cord(
      box,
      gold,
      [
        [0, -0.28, 0.535],
        [k * 0.22, -0.16, 0.54],
        [k * 0.31, -0.245, 0.545],
        [k * 0.23, -0.33, 0.55],
        [0, -0.28, 0.56],
        [k * 0.19, -0.55, 0.515],
      ],
      [0.037, 0.052, 0.04, 0.05, 0.046, 0.069],
      8,
      0.55,
    )
    s.star(box, k * 0.436, -0.515, 0.483, 0.105)
    s.oval(box, 0xd1e7f2, [k * 0.54, -0.82, 0], [0.34, 0.18, 0.39])
    s.oval(box, ice, [k * 0.33, -0.873, 0.07], [0.33, 0.205, 0.43])
  }
  s.oval(box, red, [0, -0.285, 0.59], [0.104, 0.094, 0.073])
  s.oval(box, 0xfffcf4, [-0.04, -0.87, -0.04], [0.45, 0.26, 0.48])
}

function passenger(s, box, kind) {
  const body = joint(box)
  body.name = kind
  const head = joint(body, 0, 0.58)
  const { fur, animate } = makers[kind](s, head, kind, joint)
  s.oval(body, fur, [0, 0.02, 0], [0.394, 0.38, 0.34])
  s.oval(body, ice, [0, 0.02, 0.19], [0.24, 0.277, 0.17])
  s.oval(body, red, [0, 0.212, 0], [0.441, 0.127, 0.406], [0, 0, -0.089])
  s.oval(body, gold, [0, 0.184, 0], [0.446, 0.035, 0.416], [0, 0, -0.089])
  const mittens = [-1, 1].map((k) => {
    const hand = joint(body, k * 0.48, -0.04, 0.46)
    const sleeve = joint(body, k * 0.277, 0.061, 0.092)
    s.oval(sleeve, fur, [0, 0.48, 0], [0.126, 0.648, 0.126])
    s.oval(hand, ice, [0, 0.02, -0.061], [0.156, 0.136, 0.096])
    s.oval(hand, red, [0, 0, 0.035], [0.15, 0.145, 0.116])
    s.oval(hand, red, [-k * 0.116, 0.05, 0.047], [0.076, 0.065, 0.079])
    return { hand, sleeve }
  })
  const direction = new T.Vector3()
  function poseArms() {
    for (const { hand, sleeve } of mittens) {
      direction.subVectors(hand.position, sleeve.position)
      sleeve.scale.y = direction.length()
      sleeve.quaternion.setFromUnitVectors(sleeve.up, direction.normalize())
    }
  }
  return { body, head, left: mittens[0].hand, right: mittens[1].hand, poseArms, animate }
}

function act(actor, t, p, aim) {
  const { body, head, left, right, poseArms, animate } = actor
  const peek = smooth(p / 0.2) * smooth((1 - p) / 0.19)
  const wind = smooth((p - 0.2) / 0.165) * (1 - smooth((p - 0.37) / 0.092))
  const toss = smooth((p - 0.37) / 0.092) * (1 - smooth((p - 0.47) / 0.185))
  const cheer = smooth((p - 0.46) / 0.14) * smooth((0.92 - p) / 0.17)
  const giggle = sin(29 * t) * cheer
  body.position.set(
    0.13 * wind - 0.125 * toss,
    -0.35 * (1 - peek) + 0.045 * giggle - 0.084 * wind + 0.1 * toss,
    0,
  )
  body.scale.setScalar(0.68 + 0.32 * peek)
  head.rotation.set(
    0.073 + aim + 0.09 * wind + 0.09 * giggle,
    -0.24 - 0.23 * toss + 0.115 * cos(6 * t),
    0.236 * toss - 0.27 * wind + 0.1 * sin(t * 5),
  )
  left.position.set(
    -0.48 - 0.212 * wind - 0.24 * toss - 0.115 * cheer,
    -0.04 + 0.5 * wind + 0.28 * toss + 0.04 * giggle + 0.124 * cheer,
    0.46 - 0.17 * wind,
  )
  right.position.y = -0.04 + cheer * (0.227 + 0.138 * sin(t * 19))
  right.rotation.z = -0.49 * cheer * cos(t * 19)
  poseArms()
  animate(t, 0.075 + 0.925 * smooth(Math.abs(p - 0.392) / 0.038), cheer)
}

export function createVisitors(scene, random = seeded(Math.random() * 4294967296)) {
  const group = joint(scene)
  group.name = 'Christmas visitors'
  group.visible = false
  const box = joint(group)
  const material = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x282320, shininess: 25 })
  material.color.setScalar(1.13)
  const s = sculptor({ material }, true)
  const parcels = new Map()
  for (const [kind, [paper, lid]] of Object.entries(wrapping)) {
    const present = joint(box)
    parcel(s, present, paper, lid)
    present.visible = false
    parcels.set(kind, present)
  }
  const cast = new Map()
  for (const { visitor } of route) {
    const actor = passenger(s, box, visitor)
    actor.body.visible = false
    cast.set(visitor, actor)
  }
  s.bake()
  const tricks = joint(group)
  const trick = createTricks(tricks)
  const thrown = createThrow(scene)
  const glove = new T.Vector3()
  let current, last, invitation

  function hideActor() {
    group.visible = false
    if (current) {
      current.actor.body.visible = false
      current.present.visible = false
    }
    current = null
  }

  function reset() {
    hideActor()
    invitation = null
    thrown.clear()
  }

  function update(f, journey, { mode, reduce, center, aspect, scale, heroY, h, iceGate }) {
    if (mode !== 'run' && mode !== 'paused') return reset()
    const item = f.toss
    if (reduce || item?.pose >= 1) {
      hideActor()
      return thrown.update(item, center, scale, reduce, glove)
    }
    if (!item) thrown.clear()
    if (current && current.item !== item) hideActor()
    const entry = Math.min(13, (7.85 * aspect) / scale)
    const short = smooth((510 - h) / 190)
    const travel = 0.35 * entry - 1.15 * Math.max(short, smooth((12 - entry) / 4))
    if (!current) {
      const place = journey.blend > 0.75 ? journey.to : journey.from
      if (!item && (place === last || f.time < 0.65 || mode === 'paused')) return
      if (invitation?.place !== place) invitation = planVisit(place, random)
      const start = entry - invitation.delay
      const gate = item ? null : f.gates.find((g) => g.x <= start && g.x >= start - 0.48)
      if (!item && (!gate || gate.index === iceGate || gate.index + 1 === iceGate)) return
      const span = Math.min(f.config.gateSpacing + travel, f.nextThrowDistance - 0.92)
      if (!item && span < f.config.gateSpacing * 0.85) return
      const actor = cast.get(place.visitor)
      const kind = item ? place.trick : invitation.kind
      const present = parcels.get(kind)
      current = { item, gate, place, actor, present, start, span, kind }
      tricks.visible = !item
      present.visible = true
      actor.body.visible = true
      group.visible = true
    }
    const { gate, place, actor, start, span } = current
    const p = item ? item.pose : (start - gate.x) / span
    if (p >= 0.42) last = place
    if (p >= 1 || p < 0) return reset()
    const t = f.time
    const size = 0.79 * Math.sqrt(scale)
    const depth = 1.19
    const offset = item ? Math.min(entry, item.x + 0.92) : entry - p * travel
    const x = center + offset * scale
    const compact = smooth((1.6 - aspect) / 0.84)
    const y =
      3.79 -
      compact * (0.52 + 0.82 * smooth((820 - h) / 230)) +
      0.132 * sin(p * PI * 3) -
      0.22 * smooth((p - 0.73) / 0.23)
    group.position.set(x * depth, y * depth, -3.8)
    group.scale.setScalar(depth * size * smooth(p / 0.108) * smooth((1 - p) / 0.106))
    box.rotation.set(0.109, -0.21, 0.09 * sin(t * 5) + 0.113 * sin(2 * PI * p))
    const aim = clamp((y - heroY) * 0.036, -0.1, 0.22)
    act(actor, t, p, aim)
    glove
      .copy(actor.left.position)
      .multiply(actor.body.scale)
      .add(actor.body.position)
      .applyQuaternion(box.quaternion)
    if (item) {
      glove.multiplyScalar(size)
      glove.x += x - 0.12 * size
      glove.y += y + 0.16 * size
      thrown.update(item, center, scale, false, glove)
    } else trick(current.kind, p, aim, (scale / size) * (1 - 0.24 * Math.max(compact, short)), glove)
  }
  return { update, reset }
}

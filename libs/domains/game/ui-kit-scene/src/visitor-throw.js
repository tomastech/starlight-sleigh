import * as T from 'three'
import { mix, smooth } from '@sleigh/util-math'
import { createVisitorItems } from './visitor-items.js'

export function createThrow(scene) {
  const items = createVisitorItems(scene)
  const sparks = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 16)
  const spark = new T.Object3D()
  const color = new T.Color()
  sparks.frustumCulled = false
  sparks.visible = false
  scene.add(sparks)
  let active

  function clear() {
    if (active) active.visible = false
    active = null
    sparks.visible = false
  }

  function update(item, center, scale, reduce, hand) {
    if (!item) return clear()
    const model = items[item.kind]
    if (model !== active) {
      clear()
      active = model
      active.visible = true
    }
    const candy = item.kind === 'candy'
    const size = Math.sqrt(scale)
    const u = reduce ? 1 : item.arc
    const release = smooth((item.pose - 0.08) / 0.15)
    const fade = smooth((item.x + 5.8) / 2.4)
    const endX = center + item.x * scale
    const z = -2.94 * (1 - smooth(u))
    const depth = 1 - z / 20
    const hop = 4 * u * (1 - u)
    const x = mix(hand.x, endX, u) - hop * 0.38 * scale
    const y = mix(hand.y, item.y, smooth(u)) + hop * 0.78
    const lean = candy ? -0.32 : 0.18
    model.position.set(x * depth, y * depth, z)
    model.scale.setScalar(size * depth * fade * release * (0.54 + 0.46 * smooth(u)))
    model.rotation.set(
      0.15 + 0.44 * hop,
      reduce ? 0 : 0.32 * Math.sin(item.x * 1.27),
      lean + (u - 1) * Math.PI * 2 + (reduce ? 0 : Math.sin(item.x * 2) * 0.12),
    )
    sparks.visible = !reduce && u > 0 && u < 1
    if (!sparks.visible) return
    const palette = candy ? [0xffedb5, 0x7dffdc, 0xffffff] : [0xff9a32, 0xff5322, 0x462e43]
    for (let i = 0; i < sparks.count; i++) {
      const lag = (i / sparks.count + u * 2) % 1
      const spread = hop * size * (0.12 + 0.29 * lag)
      spark.position.set(
        x * depth + spread * Math.cos(i * 5) + lag * scale * 1.13,
        y * depth + spread * Math.sin(i * 5) + (hand.y - item.y) * lag * hop * 0.38,
        z - 0.1 - lag * 0.5,
      )
      spark.rotation.z = i * 0.4 + u * 6
      spark.scale.set(0.054, 0.085, 0.054).multiplyScalar((1 - lag) * size * hop)
      spark.updateMatrix()
      sparks.setMatrixAt(i, spark.matrix)
      sparks.setColorAt(i, color.setHex(palette[i % palette.length]))
    }
    sparks.instanceMatrix.needsUpdate = true
    sparks.instanceColor.needsUpdate = true
  }
  return { update, clear }
}

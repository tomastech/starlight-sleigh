import * as T from 'three'
import { clamp, mix, smooth } from '@sleigh/util-math'

const { sin, cos, PI } = Math
const colors = [0xf83e51, 0xffdb75, 0x6fdccc]

function streamers(parent) {
  const count = 21
  const strips = colors.map((color) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1, count, 1),
      new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
    )
    mesh.name = 'ribbons'
    parent.add(mesh)
    mesh.frustumCulled = false
    return mesh
  })
  return (p, reach, aim, glove) => {
    const u = clamp((p - 0.425) / 0.45, 0, 1)
    const open = smooth(u / 0.48) * smooth((1 - u) / 0.3)
    for (const [j, mesh] of strips.entries()) {
      mesh.visible = open > 0
      if (!mesh.visible) continue
      const points = mesh.geometry.attributes.position
      for (let i = 0; i <= count; i++) {
        const f = i / count
        const wave = 14 * f - 15 * u + j * 2
        const x = glove.x - f * reach * open
        const curl = 0.19 * sin(wave) * f + 0.46 * sin(PI * f)
        const y = glove.y + open * (f * ((j - 1) * 0.52 - aim * 4) + curl)
        const z = glove.z + 0.19 * cos(wave) * f
        const w = open * (0.047 + 0.024 * cos(wave))
        points.setXYZ(i, x, y + w, z)
        points.setXYZ(i + count + 1, x, y - w, z + 0.04 * sin(wave))
      }
      points.needsUpdate = true
    }
  }
}

export function createTricks(parent) {
  const frost = new T.MeshPhongMaterial({ color: 0xe9f9ff })
  const snowball = new T.Mesh(new T.SphereGeometry(0.198, 14, 10), frost)
  const count = 25
  const snow = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), frost, count)
  const paper = new T.InstancedMesh(new T.BoxGeometry(1, 1, 0.17), new T.MeshBasicMaterial(), count)
  const flake = new T.Object3D()
  snow.name = 'snow'
  paper.name = 'confetti'
  for (let i = 0; i < count; i++) paper.setColorAt(i, new T.Color(colors[i % 3]))
  snow.frustumCulled = paper.frustumCulled = false
  parent.add(snowball, snow, paper)
  const ribbons = streamers(parent)

  return (kind, p, aim, reach, glove) => {
    ribbons(kind === 'ribbons' ? p : 0, reach * 2.35, aim, glove)
    const powder = kind === 'snow'
    const fly = clamp((p - 0.435) / 0.259, 0, 1)
    const lift = smooth((p - 0.217) / 0.145)
    snowball.visible = powder && lift > 0 && fly < 1
    const burstX = -1.02 - 2.34 * reach
    const burstY = 0.228 - aim * 4
    if (snowball.visible) {
      snowball.scale.setScalar(lift)
      snowball.position.set(
        mix(glove.x - 0.12, burstX, fly),
        mix(glove.y + 0.253, burstY, fly) + 0.91 * sin(PI * fly),
        mix(glove.z + 0.028, 0.65, fly),
      )
    }
    const age = powder ? (p - 0.694) / 0.231 : (p - 0.438) / 0.46
    const active = age >= 0 && age < 1
    snow.visible = powder && active
    paper.visible = kind === 'confetti' && active
    if (!snow.visible && !paper.visible) return
    const parts = powder ? snow : paper
    for (let i = 0; i < count; i++) {
      const a = i * 2.4
      const speed = 0.19 + (0.81 * ((i * 13) % count)) / count
      const scatter = speed * (1 - (1 - age) ** 3)
      const r = (1 - smooth((age - 0.46) / 0.54)) * (0.045 + 0.088 * speed)
      if (powder) {
        flake.position.set(
          burstX + 1.06 * cos(a) * scatter - 0.26 * age,
          burstY + 0.96 * sin(a) * scatter - 0.74 * age ** 2,
          0.65 + 0.3 * cos(i) * scatter,
        )
        flake.scale.setScalar(r)
        flake.rotation.set(a, i, a)
      } else {
        flake.position.set(
          -0.94 - reach * 2.55 * scatter + 0.11 * sin(age * 12 + a),
          0.34 + (1.6 + sin(a) - aim * 3) * scatter - 2.68 * age ** 2,
          0.63 + 0.48 * cos(a) * scatter,
        )
        flake.scale.set(r, r * 1.9, r)
        flake.rotation.set(9 * age + a, i + age * 7, age * 10 + i)
      }
      flake.updateMatrix()
      parts.setMatrixAt(i, flake.matrix)
    }
    parts.instanceMatrix.needsUpdate = true
  }
}

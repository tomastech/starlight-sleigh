import * as T from 'three'
import { smooth } from '@sleigh/util-math'
import { volumeNoise } from './clouds.js'

const clouds = 14
const wisps = 16
const flecks = 48

const vertexShader = `
attribute vec4 drift;
varying vec4 puff;
varying vec2 point;
void main(){
  puff=drift;
  point=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`

const fragmentShader = `
${volumeNoise}
varying vec4 puff;
varying vec2 point;
void main(){
  float age=puff.x;
  vec3 p=vec3(point*1.93+vec2(puff.z,-age),puff.z+age*1.1);
  float curl=n3(p);
  float grain=n3(p*2.7+curl*1.6);
  float ash=n3(p*6.8+grain);
  float folds=.6*curl+.28*grain+.12*ash;
  float r=length(point);
  float body=.46+.64*folds-r;
  float a=smoothstep(-.11,.31,body)*(1.-smoothstep(.76,1.,r));
  float rim=(1.-smoothstep(-.04,.22,body))*(.54+.45*point.y);
  float light=clamp(.19+.4*point.y+.57*(folds-.39)+.69*rim,0.,1.);
  vec3 smoke=mix(vec3(.012,.009,.021),vec3(.195,.171,.218),light*light);
  smoke+=vec3(.25,.187,.13)*rim;
  smoke+=vec3(.39,.085,.014)*puff.w*grain*grain;
  gl_FragColor=vec4(smoke,a*puff.y);
}`

export function createCoalSmoke(scene, field, hero) {
  const plane = new T.PlaneGeometry(2, 2)
  const drift = new T.InstancedBufferAttribute(new Float32Array((clouds + wisps) * 4), 4)
  drift.setUsage(T.DynamicDrawUsage)
  plane.setAttribute('drift', drift)
  const smoke = new T.InstancedMesh(
    plane,
    new T.ShaderMaterial({
      uniforms: { randomField: { value: field } },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    }),
    drift.count,
  )
  const ash = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), flecks)
  const mote = new T.Object3D()
  const color = new T.Color()
  ash.setColorAt(0, color)
  const santa = new T.Vector3(),
    deer = new T.Vector3()
  const sources = Array.from({ length: wisps + flecks }, () => new T.Vector3())
  let hit
  for (const mesh of [smoke, ash]) {
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }

  function impact(item) {
    hit = item
    for (const source of sources) source.x = Infinity
  }

  function origin(index, head, center, scale) {
    const source = sources[index]
    if (source.x === Infinity) source.set((head.x - center) / scale, head.y, head.z / scale)
    return source
  }

  function puff(x, y, z, radius, age, strength, seed, heat = 0) {
    if (strength <= 0) return
    mote.position.set(x, y, z)
    mote.scale.set(radius * 1.11, radius, 1)
    mote.rotation.set(0, 0, Math.sin(seed) * age * 1.9)
    mote.updateMatrix()
    drift.setXYZW(smoke.count, age, strength, seed * 3.93, heat)
    smoke.setMatrixAt(smoke.count++, mote.matrix)
  }

  function update(modifier, center, scale) {
    smoke.visible = ash.visible = false
    smoke.count = ash.count = 0
    if (modifier?.kind !== 'coal') hit = null
    if (!hit) return
    const { travel, recovery } = modifier
    const size = Math.sqrt(scale)
    hero.santaHead.getWorldPosition(santa)
    for (let i = 0; i < clouds; i++) {
      const age = (travel - (i % 4) * 0.065) / (3.4 + (i % 3) * 0.53)
      if (age < 0 || age >= 1) continue
      const reach = i < 2 ? 0.19 : 0.76 + 0.14 * Math.sin(i * 5.3)
      const spread = size * (0.085 + reach * (1 - Math.exp(-5 * age)))
      const x = center + (hit.x - 0.88 * travel) * scale + spread * Math.cos(i * 2.4)
      const y = hit.y + spread * (Math.sin(i * 2.4) + age * 0.95)
      const front = i >= 10
      const opacity = 1 - smooth((age - 0.11) / (front ? 0.35 : 0.85))
      const radius = size * (0.26 + 0.54 * Math.sqrt(age) + 0.055 * (i % 3))
      puff(x, y, (front ? 0.47 : -0.44) * scale, radius, age, 0.85 * opacity, i, 1 - smooth(age * 4))
    }
    for (let i = 0; i < wisps; i++) {
      const age = (travel - 0.58 - i * 0.62) / 2.54
      if (age < 0 || age >= 1) continue
      const source = origin(i, santa, center, scale)
      const x = center + scale * (source.x - 0.09 - age * 1.85)
      const y = source.y + size * (0.13 + 0.62 * age + 0.095 * Math.sin(i + age * 6))
      puff(
        x,
        y,
        (source.z - 0.12) * scale,
        size * (0.12 + age * 0.42),
        age,
        0.62 * Math.sin(Math.PI * age),
        i + 12,
      )
    }
    smoke.visible = smoke.count > 0
    if (smoke.visible) drift.needsUpdate = smoke.instanceMatrix.needsUpdate = true
    if (!recovery) return
    hero.deerHead.getWorldPosition(deer)
    for (let i = 0; i < flecks; i++) {
      const age = (recovery - 0.11 - (i % 3) * 0.153 - 0.061 * Math.sin(i * 8)) / 0.51
      if (age < 0 || age >= 1) continue
      const source = origin(i + wisps, i % 4 === 0 ? deer : santa, center, scale)
      const angle = i * 2.4
      const spread = size * (0.16 + 1.23 * age) * (1 + 0.31 * Math.cos(i * 1.7))
      const x = center + scale * (source.x - age * 1.55) + spread * Math.cos(angle)
      const y = source.y + spread * Math.sin(angle) + size * (1.63 * age - 1.42 * age * age)
      const radius = (0.041 + 0.026 * Math.cos(i * 5)) * size * (1 - smooth((age - 0.25) / 0.75))
      mote.position.set(x, y, scale * source.z + 0.24 * size * Math.cos(i))
      mote.scale.set(radius, radius * 1.55, radius * 0.61)
      mote.rotation.set(angle, age * 8, angle + age * 9)
      mote.updateMatrix()
      ash.setColorAt(ash.count, color.setHex(i % 3 === 2 ? 0xffe6a3 : i % 2 ? 0x322636 : 0x524456))
      ash.setMatrixAt(ash.count++, mote.matrix)
    }
    ash.visible = ash.count > 0
    if (ash.visible) ash.instanceColor.needsUpdate = ash.instanceMatrix.needsUpdate = true
  }
  return { impact, update }
}

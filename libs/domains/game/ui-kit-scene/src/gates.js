import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { CONFIG } from '@sleigh/util'

const pi = Math.PI
const tau = 2 * pi
const snow = 0xc3e6ff
const gold = 0xffb527
const shine = 0xffea87
const red = 0xbc0625
const bellLights = [0xffed85, 0xff6875, 0x75fff7, 0xffad33, 0xffe697, 0xff6a69, 0x4effbc]
const globe = (x, y = x, z = x) => new THREE.SphereGeometry(1, 8, 5).scale(x, y, z)
const ring = (radius, thickness) => new THREE.TorusGeometry(radius, thickness, 6, 28).rotateX(pi / 2)

function sculpture(make) {
  const points = [],
    normals = [],
    colors = [],
    indices = []
  const tint = new THREE.Color()
  make((g, color, x = 0, y = 0, z = 0) => {
    const offset = points.length / 3
    const { position: p, normal: n } = g.attributes
    tint.set(color)
    for (let i = 0; i < p.count; i++) {
      points.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z)
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      colors.push(tint.r, tint.g, tint.b)
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) indices.push(offset + g.index.getX(i))
    } else {
      for (let i = 0; i < p.count; i++) indices.push(offset + i)
    }
    g.dispose()
  })
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  shape.setIndex(indices)
  return shape
}

function chimney(add) {
  const palette = [0xa32d36, 0x9b2b30, 0xc54638, 0xac2535, 0x912129, 0xc23436, 0xb14044]
  add(new THREE.BoxGeometry(1.054, 11, 0.926), 0x5c2536, 0, -5.97)
  for (let row = 0; row < 38; row++) {
    const count = 2 + (row % 2)
    for (let col = 0; col < count; col++) {
      const width = count === 3 && col !== 1 ? 0.27 : 0.54
      const x = (col - (count - 1) / 2) * (count === 2 ? 0.54 : 0.405)
      const brick = new THREE.BoxGeometry(width - 0.022, 0.255, 0.97)
      add(brick, palette[(row * 3 + col * 4 + (row % 3)) % palette.length], x, -0.685 - row * 0.282)
    }
  }
  const trim = (w, h, color, y) => add(new RoundedBoxGeometry(w, h, w - 0.09, 1, 0.031), color, 0, y)
  trim(1.18, 0.133, 0x6a1534, -0.557)
  trim(1.23, 0.052, gold, -0.504)
  trim(1.31, 0.264, 0xba2039, -0.343)
  trim(1.337, 0.046, shine, -0.425)
  trim(1.337, 0.046, gold, -0.258)
  add(new RoundedBoxGeometry(1.34, 0.209, 1.26, 2, 0.098), snow, 0, -0.1045)
  for (let i = 0; i < 10; i++) {
    const r = 0.083 + 0.023 * Math.sin(i * 3.8)
    add(globe(0.094, r, 0.083), snow, (i - 4.5) * 0.124, -0.13 - r * 0.34, 0.563)
  }
  for (let i = 0; i <= 16; i++) {
    const x = (i - 8) * 0.067
    const y = -0.61 - Math.sin((i * pi) / 8) ** 2 * 0.18
    add(globe(0.107, 0.092, 0.089), i % 2 ? 0x176048 : 0x0b4139, x, y, 0.546)
    add(new THREE.ConeGeometry(0.076, 0.21, 5).rotateZ(i % 2 ? 1 : -1.05), 0x26825d, x, y + 0.031, 0.58)
    if (i % 2) add(globe(0.051), bellLights[i % 7], x, y - 0.035, 0.636)
  }
  for (const sign of [-1, 1]) {
    add(globe(0.13, 0.093, 0.06).rotateZ(0.37 * sign), red, 0.125 * sign, -0.604, 0.664)
    add(new THREE.BoxGeometry(0.091, 0.23, 0.047).rotateZ(0.44 * sign), red, 0.073 * sign, -0.743, 0.648)
  }
  add(globe(0.068), shine, 0, -0.625, 0.709)
}

function crystal(add, length, x, y, z) {
  const r = 0.125 * Math.sqrt(length)
  add(new THREE.ConeGeometry(r, length, 6).rotateZ(pi), 0x6cdbff, x, y - length / 2, z)
  add(
    new THREE.ConeGeometry(r * 0.33, length * 0.78, 4).rotateZ(pi + 0.054),
    0xd4faff,
    x - r * 0.33,
    y - length * 0.39,
    z + r * 0.51,
  )
}

function iceCap(add) {
  add(new THREE.CylinderGeometry(0.61, 0.65, 0.31, 32), 0x136098, 0, 0.665)
  add(ring(0.603, 0.045), gold, 0, 0.806)
  add(ring(0.63, 0.04), shine, 0, 0.551)
  add(new THREE.CylinderGeometry(0.56, 0.64, 0.157, 26), snow, 0, 0.468)
  for (let i = -4; i <= 4; i++) {
    const z = 0.54 * Math.sqrt(1 - (i * i) / 18)
    add(globe(0.11, 0.095, 0.104), snow, i * 0.137, 0.441, z)
    crystal(add, [0.42, 0.24, 0.33, 0.19, 0.45][Math.abs(i)], i * 0.137, 0.45, z)
  }
  for (let i = -2; i <= 2; i++) {
    const x = Math.sin(i * 0.49) * 0.627
    const z = Math.cos(i * 0.49) * 0.627
    add(
      new THREE.OctahedronGeometry(i ? 0.09 : 0.148).scale(0.83, 1.08, 0.55),
      i ? shine : 0xaafaff,
      x,
      0.673,
      z,
    )
  }
}

function arch() {
  const height = 6.37
  const width = CONFIG.gateSpacing
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, height, 0),
    new THREE.Vector3(0, height + 2.45, 0),
    new THREE.Vector3(width, height + 2.45, 0),
    new THREE.Vector3(width, height, 0),
  )
  const path = curve.getSpacedPoints(32)
  path.unshift(new THREE.Vector3())
  const positions = [],
    normals = [],
    uvs = [],
    indices = []
  const sides = 24
  const repeats = Math.round(curve.getLength() / 0.98)
  const length = curve.getLength() / repeats
  for (let i = 0; i < path.length; i++) {
    const center = path[i]
    const tangent = i > 0 ? curve.getTangentAt((i - 1) / 32) : new THREE.Vector3(0, 1, 0)
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * tau
      const dx = Math.cos(a) * tangent.y,
        dy = -Math.cos(a) * tangent.x,
        dz = Math.sin(a)
      positions.push(center.x + dx * 0.53, center.y + dy * 0.53, dz * 0.53)
      normals.push(dx, dy, dz)
      uvs.push(j / sides, i ? height / length + (repeats * (i - 1)) / 32 : 0)
      if (i && j) {
        const k = i * (sides + 1) + j
        indices.push(k - sides - 2, k - 1, k, k - sides - 2, k, k - sides - 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  const material = new THREE.ShaderMaterial({
    uniforms: { span: { value: length } },
    vertexShader: `
      uniform float span;
      varying vec3 vNormal;
      varying float phase;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float base=instanceMatrix[3].y;
        if(position.y>0.)p.y-=base;
        vNormal=normal;
        phase=position.y>0.?uv.y-uv.x:base/span-uv.x;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying float phase;
      void main(){
        vec3 n=normalize(vNormal);
        float p=fract(phase);
        float aa=min(.09,.5*fwidth(phase));
        float white=smoothstep(.206-aa,.206+aa,abs(p-.31));
        vec3 color=mix(vec3(.69,.008,.036),vec3(.87,.96,1.),white);
        color=mix(color,vec3(.93,.01,.068),1.-smoothstep(.032-aa,.032+aa,abs(p-.636)));
        float light=max(0.,dot(n,normalize(vec3(-.57,.48,.84))));
        color*=vec3(.42,.42,.59)+vec3(.66,.62,.55)*light;
        color+=vec3(.7,.82,.96)*pow(1.-abs(n.z),2.6);
        color+=vec3(.77,.74,.66)*pow(max(0.,dot(n,normalize(vec3(-.4,.08,1.)))),42.);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  return { geometry, material }
}

function bell(add) {
  const lathe = [
    [0, 0.282],
    [0.085, 0.27],
    [0.167, 0.228],
    [0.209, 0.149],
    [0.226, 0.068],
    [0.24, -0.064],
    [0.294, -0.166],
    [0.35, -0.219],
    [0.355, -0.251],
    [0.335, -0.269],
    [0.016, -0.24],
  ]
  add(
    new THREE.LatheGeometry(
      lathe.map(([r, y]) => new THREE.Vector2(r, y)),
      32,
    ),
    0xffe777,
  )
  add(new THREE.TorusGeometry(0.079, 0.032, 8, 24), 0xffe549, 0, 0.312)
  add(ring(0.247, 0.021), 0xffe460, 0, -0.078)
  add(ring(0.349, 0.023), 0xffcc30, 0, -0.244)
  add(globe(0.094), 0xffc526, 0, -0.317)
  add(new THREE.CylinderGeometry(0.131, 0.131, 0.059, 16), 0xffae19, 0, 0.253)
}

function bauble(add) {
  add(new THREE.SphereGeometry(0.348, 28, 18), 0xff0a3b, 0, -0.064)
  add(new THREE.TorusGeometry(0.072, 0.023, 7, 18), shine, 0, 0.34)
  add(new THREE.CylinderGeometry(0.11, 0.131, 0.087, 18), gold, 0, 0.273)
  for (const sign of [-1, 1]) add(ring(0.278, 0.024), 0xffde60, 0, -0.064 + sign * 0.202)
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    add(
      new THREE.OctahedronGeometry(0.081).scale(0.59, 1.33, 0.38).rotateZ(-a),
      0xfff0a2,
      Math.sin(a) * 0.092,
      Math.cos(a) * 0.092 - 0.064,
      0.334,
    )
  }
}

function paint(draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  draw(ctx)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function glaze() {
  return paint((ctx) => {
    const bands = ctx.createLinearGradient(46, 0, 76, 128)
    const tones = [
      '#ffc079',
      '#fff16f',
      '#fffce9',
      '#ffbc4c',
      '#fff295',
      '#ffec9f',
      '#af410e',
      '#e47518',
      '#fff4bd',
      '#f69543',
    ]
    tones.forEach((value, i) => {
      bands.addColorStop(i / 9, value)
    })
    ctx.fillStyle = bands
    ctx.fillRect(0, 0, 128, 128)
    const spot = ctx.createRadialGradient(36, 36, 0, 36, 36, 40)
    spot.addColorStop(0, '#fff')
    spot.addColorStop(1, '#ffffff00')
    ctx.fillStyle = spot
    ctx.fillRect(0, 0, 128, 128)
  })
}

function sprite(kind) {
  const map = paint((ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    const colors =
      kind === 'ring'
        ? ['#fff0', '#fff0', '#effbff09', '#eef8ff50', '#fff0']
        : ['#fefbdc', '#ffe56ba0', '#ffb52236', '#ffaf1300']
    colors.forEach((color, i) => {
      gradient.addColorStop(i / (colors.length - 1), color)
    })
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
    if (kind === 'star') {
      ctx.fillStyle = '#ffffe6'
      ctx.beginPath()
      ctx.moveTo(64, 2)
      ctx.quadraticCurveTo(68, 61, 120, 64)
      ctx.quadraticCurveTo(68, 67, 64, 126)
      ctx.quadraticCurveTo(60, 67, 8, 64)
      ctx.quadraticCurveTo(60, 61, 64, 2)
      ctx.fill()
    }
  })
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

export function pickupHeight(gate, time) {
  return gate.itemY + Math.sin(time * 3 + gate.index) * 0.1
}

export function createGates(scene) {
  const group = new THREE.Group()
  group.visible = false
  scene.add(group)
  const model = new THREE.Object3D()
  const batches = []
  function pool(geometry, material, count = 7) {
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    group.add(mesh)
    batches.push(mesh)
    return (x, y, z, width, height, depth, roll = 0, yaw = 0, pitch = 0) => {
      model.position.set(x, y, z)
      model.scale.set(width, height, depth)
      model.rotation.set(pitch, yaw, roll)
      model.updateMatrix()
      mesh.setMatrixAt(mesh.count++, model.matrix)
    }
  }
  const matte = new THREE.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x2d2332,
    shininess: 21,
    fog: false,
  })
  const enamel = new THREE.MeshMatcapMaterial({ vertexColors: true, matcap: glaze(), fog: false })
  const candy = arch()
  const cane = pool(candy.geometry, candy.material)
  const lower = pool(sculpture(chimney), matte)
  const upper = pool(sculpture(iceCap), matte)
  const jingle = pool(sculpture(bell), enamel)
  const ruby = pool(sculpture(bauble), enamel)
  const plane = new THREE.PlaneGeometry()
  const aura = pool(plane, sprite('aura'))
  const star = pool(plane, sprite('star'), 35)
  const mist = pool(plane, sprite('ring'), 21)
  function update(t, _dt, state) {
    group.visible = state.visible
    if (!group.visible) return
    const { gates, scale, heroX, heroY, time, surge } = state
    const limit = (9.5 * window.innerWidth) / Math.max(1, window.innerHeight) + 1.5
    for (const entry of batches) entry.count = 0
    for (const gate of gates) {
      const x = heroX + gate.x * scale
      const bottom = gate.y - gate.half
      const top = gate.y + gate.half
      const beat = t * 3.2 + gate.index * 1.39
      if (x > limit || x + scale * CONFIG.gateSpacing < -limit) continue
      cane(x, top + 0.68, 0, scale, 1, scale)
      if (x < -limit) continue
      lower(x, bottom, 0, scale, 1, scale)
      upper(x, top, 0, scale, 1, scale)
      const wake =
        Math.max(0, 1 - Math.abs(gate.x + 0.55) / 2.8) * Math.max(0, 1 - Math.abs(bottom - heroY) / 4.5)
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.52 + i / 3 + gate.index * 0.71) % 1
        const size = (0.3 + 0.82 * p) * Math.sin(pi * p)
        const swirl = p * (0.1 + 0.21 * Math.sin(beat + p * 3) + wake * 1.28)
        mist(
          x + scale * swirl,
          bottom + p * (1.29 + 0.48 * wake),
          -0.42,
          size * scale,
          size * 0.5,
          1,
          0.32 * Math.sin(beat + p * 9),
        )
      }
      for (let i = -1; i <= 1; i += 2) {
        const glimmer = 0.105 + 0.11 * Math.sin(beat + i * 1.6) ** 2
        star(x + i * 0.35 * scale, bottom - 0.817, 0.67 * scale, glimmer, glimmer, 1)
        star(x + i * 0.29 * scale, top + 0.29, 0.6 * scale, glimmer, glimmer, 1)
      }
      if (gate.taken) continue
      const y = pickupHeight(gate, time)
      const sway = 0.21 * Math.sin(beat)
      const width = 0.91 + 0.09 * scale
      const pickup = gate.ornament ? ruby : jingle
      pickup(x, y, 0, width, width, width, sway, 0.45 * Math.sin(beat * 0.74), 0.12)
      const size = (1.81 + Math.cos(beat) * 0.17 + (surge ? 0.42 : 0)) * width
      aura(x, y, -0.42, size, size, 1)
      const flash = (0.27 + 0.34 * Math.sin(beat * 0.94) ** 6) * width
      star(x - 0.18 * width, y + 0.17 * width, 0.38, flash, flash, 1, sway)
    }
    for (const entry of batches) {
      entry.visible = entry.count > 0
      if (entry.visible) entry.instanceMatrix.needsUpdate = true
    }
  }
  return { update }
}

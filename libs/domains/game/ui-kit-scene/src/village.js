import * as THREE from 'three'
import { regionalHouse } from './architecture.js'
import { bridge } from './railway.js'
import { route, wrappedX } from './route.js'
import { stationSign } from './station-sign.js'
import { skyline } from './skyline.js'

const tau = Math.PI * 2
const snow = 0xe9e9d8
const shadow = 0x325464
const timber = 0x38222a
const gold = 0xf6af4c
const warm = 0xffc362
const stringLights = [0xffcb57, 0xff505f, 0xffdfa1, 0x45ffca, 0xffca53]

const atmosphere = `
  uniform float dawn;
  uniform float time;
  uniform float lightX;
  uniform vec2 sleigh;
  varying vec3 pigment;
  float fogLevel(float z) {
    return smoothstep(18.,65.,-z)*0.84;
  }
  vec3 mist() {
    return mix(vec3(.132,.176,.412),vec3(.895,.576,.559),dawn);
  }
`

function materials(uniforms) {
  const solid = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `${atmosphere}
      attribute vec3 tint;
      attribute vec2 motion;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        float wake=1.-smoothstep(0.,6.,length(p.xy-sleigh));
        p.x+=motion.x*(.022*sin(.72*time+p.x*.39)+.115*wake*sin(time*5.));
        vec4 v=viewMatrix*p;
        float pulse=sin(time*2.6+motion.y*17.)+.49*sin(time*5.8+motion.y*9.);
        float lit=step(.01,motion.y);
        float shade=mix(.28,.99,smoothstep(-8.1,-3.,position.y));
        float near=1.-smoothstep(20.,34.,-v.z);
        vec3 moonlight=tint*vec3(.56,.71,1.07)*shade;
        moonlight*=mix(vec3(.32,.44,.77),vec3(1.),smoothstep(-7.3,-4.4,position.y)*near+1.-near);
        vec3 lamp=vec3(mod(p.x-lightX+3.192,6.384)-3.192,p.y+5.82,p.z+1.12);
        float glow=1.-smoothstep(.0,2.77,length(lamp));
        moonlight+=glow*vec3(.441,.113,.029)*(.11+tint.r)*(.93+.07*sin(time*3.1+p.x));
        vec3 sun=tint*vec3(1.33,1.04,.87)+vec3(.075,.049,.044);
        vec3 col=mix(mix(moonlight,sun,dawn),tint*vec3(1.41,1.,.88)*(1.12+.099*pulse),lit);
        pigment=mix(col,mist(),fogLevel(v.z)*(1.-lit*.31));
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader: `
      varying vec3 pigment;
      void main() {
        gl_FragColor=vec4(pigment,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const effects = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `${atmosphere}
      attribute vec3 tint;
      attribute vec4 spec;
      attribute vec2 corner;
      varying vec2 uv0;
      varying vec2 strength;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        float scaling=length(modelMatrix[0].xyz);
        float seed=spec.w;
        float smoke=step(1.,spec.z);
        float life=fract(time*(.39+step(2.,spec.z)*.32)+seed);
        float wake=1.-smoothstep(0.,6.,length(p.xy-sleigh));
        float puff=life*smoke*scaling;
        p.x-=puff*(.27+.26*cos(4.*life+seed)+wake*.98+step(2.,spec.z)*2.);
        p.y+=puff*(.87+.09*sin(time*5.+seed*9.)+.36*wake);
        float r=spec.x*(1.+smoke*life*2.);
        vec4 v=viewMatrix*p;
        v.xy+=corner*r*scaling;
        uv0=corner;
        float amplitude=1.-.122*cos(time*2.5+seed*3.)-.061*sin(time*6.4+seed*5.);
        float fade=mix(amplitude,1.-smoothstep(.0,1.,life),smoke);
        strength=vec2(spec.z,spec.y*fade*(1.-fogLevel(v.z))*(1.-.49*dawn));
        pigment=tint;
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader: `
      varying vec3 pigment;
      varying vec2 uv0;
      varying vec2 strength;
      void main(){
        float d=length(uv0);
        float a=max(0.,1.-d);
        float luminance=a*a*a;
        if (strength.x>=1.) {
          luminance=a*a*(.64+.54*smoothstep(.04,.31,d))+a*.34*exp(-99.*(d-.44)*(d-.44));
        } else if (strength.x>.25) {
          luminance=.49*luminance+1.44*(1.-smoothstep(.06,.232,d));
        }
        gl_FragColor=vec4(pigment,luminance*strength.y);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  return { solid, effects }
}

function batch(scene, mats, seed, z) {
  const solids = { position: [], tint: [], motion: [], indices: [] }
  const fx = { position: [], tint: [], corner: [], spec: [], indices: [] }
  const frame = new THREE.Matrix4()
  const color = new THREE.Color()
  const v = new THREE.Vector3()
  const group = new THREE.Group()
  group.position.z = z
  group.scale.setScalar(1 - z / 20)
  scene.add(group)
  let breeze = 0

  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function move(x, y, z, angle = 0, scale = 1) {
    frame.makeRotationY(angle).scale(v.setScalar(scale)).setPosition(x, y, z)
  }
  function face(c, shade, points, flicker = 0) {
    color.setHex(c).multiplyScalar(shade)
    const n = solids.position.length / 3
    for (const point of points) {
      v.fromArray(point).applyMatrix4(frame)
      solids.position.push(v.x, v.y, v.z)
      const shade = point[3] ?? 1
      solids.tint.push(color.r * shade, color.g * shade, color.b * shade)
      solids.motion.push(breeze, flicker)
    }
    for (let i = 2; i < points.length; i++) solids.indices.push(n, n + i - 1, n + i)
  }
  function pane(x, y, z, w, h, c, shade = 1, flicker = 0) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2
    face(
      c,
      shade,
      [
        [l, b, z],
        [r, b, z],
        [r, t, z],
        [l, t, z],
      ],
      flicker,
    )
  }
  function block(x, y, z, w, h, d, c, k = 1) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2,
      f = z - d
    pane(x, y, z, w, h, c, k)
    face(c, k * 1.26, [
      [l, t, z],
      [r, t, z],
      [r, t, f],
      [l, t, f],
    ])
    for (const edge of [l, r]) {
      face(c, k * (edge === r ? 0.59 : 0.84), [
        [edge, b, z],
        [edge, t, z],
        [edge, t, f],
        [edge, b, f],
      ])
    }
  }
  function line(a, b, w, c, shade = 1) {
    const dx = a[0] - b[0],
      dy = a[1] - b[1],
      scale = w / (2 * Math.hypot(dx, dy))
    const x = dy * scale,
      y = dx * scale
    face(c, shade, [
      [a[0] - x, a[1] + y, a[2]],
      [a[0] + x, a[1] - y, a[2]],
      [b[0] + x, b[1] - y, b[2]],
      [b[0] - x, b[1] + y, b[2]],
    ])
  }
  function circle(x, y, z, r, c, count = 16, flicker = 0) {
    const points = []
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count
      points.push([x + r * Math.cos(a), y + r * Math.sin(a), z])
    }
    face(c, 1, points, flicker)
  }
  function glow(x, y, z, r, c, strength = 0.62, type = 0, phase = random()) {
    const n = fx.position.length / 3
    v.set(x, y, z).applyMatrix4(frame)
    color.setHex(c)
    const size = r * frame.getMaxScaleOnAxis()
    for (let i = 0; i < 4; i++) {
      fx.position.push(v.x, v.y, v.z)
      fx.tint.push(color.r, color.g, color.b)
      fx.spec.push(size, strength, type, phase)
    }
    fx.corner.push(-1, -1, 1, -1, 1, 1, -1, 1)
    fx.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  function finish() {
    for (const [data, material] of [
      [solids, mats.solid],
      [fx, mats.effects],
    ]) {
      if (!data.indices.length) continue
      const geometry = new THREE.BufferGeometry()
      geometry.setIndex(data.indices)
      for (const [name, values] of Object.entries(data)) {
        if (name === 'indices') continue
        geometry.setAttribute(
          name,
          new THREE.Float32BufferAttribute(values, (values.length * 3) / data.position.length),
        )
      }
      geometry.computeBoundingSphere()
      geometry.boundingSphere.radius += data === fx ? 3 : 0.14
      group.add(new THREE.Mesh(geometry, material))
    }
    return group
  }
  return {
    random,
    move,
    face,
    pane,
    block,
    line,
    circle,
    glow,
    finish,
    sway(value) {
      breeze = value
    },
  }
}

function star(b, x, y, z, r) {
  const point = (i) => {
    const a = (i * tau) / 10,
      s = i % 2 ? r * 0.43 : r
    return [x + s * Math.sin(a), y + s * Math.cos(a), z]
  }
  for (let i = 0; i < 10; i++)
    b.face(i % 2 ? 0xffb52f : 0xffed96, 1, [point(i), point(i + 1), [x, y, z + r * 0.23]])
  b.glow(x, y, z + r * 0.3, r * 3.1, warm, 0.98)
}

function pine(b, x, y, z, h, festive = false, detail = 1) {
  const { move, face, random, block, glow } = b
  move(x, y, z)
  const levels = detail ? 6 : 3
  const count = detail ? 12 : 6
  const width = h * (0.211 + random() * 0.048)
  block(0, h * 0.15, 0.06, h * 0.075, h * 0.3, h * 0.08, 0x331e3b)
  for (let i = 0; i < levels; i++) {
    const p = i / levels,
      r = width * (1 - 0.807 * p)
    const low = h * (0.08 + p * 0.806),
      high = i === levels - 1 ? h : low + (h * (1.65 - p * 0.33)) / levels
    const ring = [[], [], [], [], []]
    b.sway((0.32 + p) * detail)
    for (let j = 0; j < count; j++) {
      const a = (tau * j) / count + i * 1.25,
        l = r * (j % 2 ? 0.804 : 0.96 + random() * 0.13)
      const knee = low + (j % 2 ? 0.195 : 0) * r
      const u = l * Math.cos(a),
        v = l * Math.sin(a)
      ring[0].push([u, knee, v])
      ring[1].push([u * 0.774, knee + r * (0.184 + 0.053 * random()), v * 0.774])
      ring[2].push([u * 0.835, knee + r * 0.271, v * 0.835])
      ring[3].push([u * 0.79, knee + r * 0.417, v * 0.79])
      ring[4].push([u * 0.325, high - (high - low) * 0.42, v * 0.325, 0.73])
      if (festive && v >= 0 && j % 2 === 0)
        glow(u, knee + 0.116 * r, v + 0.04, 0.241, stringLights[(j + i) % 5], 1.29, 0.5)
    }
    for (let j = 0; j < count; j++) {
      const k = (j + 1) % count
      const light = (0.84 - 0.318 * Math.cos((tau * (j + 0.5)) / count + i * 1.25)) * (0.71 + 0.42 * p)
      for (let n = 0; n < 4; n++) {
        const c = n === 0 ? 0x185266 : n === 1 ? 0x526fb5 : n === 2 ? snow : 0xe9f9ff
        face(c, light, [ring[n][j], ring[n][k], ring[n + 1][k], ring[n + 1][j]])
      }
      face(0xd0eeff, light, [ring[4][j], ring[4][k], [0, high, 0]])
    }
  }
  if (festive) star(b, 0, h + 0.075, 0, h * 0.055)
  b.sway(0)
}

function windowBox(b, x, y, z, w, h, detail) {
  const { pane, block, glow, random } = b
  const phase = random() + 0.1
  pane(x, y, z, w * 1.23, h * 1.16, timber)
  pane(x, y, z + 0.009, w, h, phase > 0.48 ? 0xffb94a : 0xffdb77, 1, phase)
  pane(x, y - h * 0.33, z + 0.013, w, h * 0.34, 0xff882c, 0.9, phase)
  pane(x, y, z + 0.019, w * 0.092, h, 0x672c2d)
  pane(x, y + h * 0.14, z + 0.022, w, h * 0.065, 0x672c2d)
  if (detail) {
    block(x, y - h * 0.53, z + 0.082, w * 1.45, 0.077, 0.16, snow)
    pane(x, y + h * 0.56, z + 0.026, w * 1.4, 0.039, gold)
    glow(x, y, z + 0.1, h * 1.81, 0xff7118, 0.97)
    for (const s of [-1, 1]) {
      pane(x + s * w * 0.79, y, z + 0.025, w * 0.31, h * 0.91, 0x233d51)
      for (const j of [-1, 0, 1])
        pane(x + s * w * 0.79, y + j * h * 0.23, z + 0.031, w * 0.29, 0.024, 0x4e7381)
    }
  } else glow(x, y, z + 0.07, h * 1.59, 0xff791c, 0.697)
}

function house(b, style, x, y, z, w, peak, angle, detail) {
  if (style !== 'chalet') return regionalHouse(b, style, x, y, z, w, peak, angle, detail)
  const { move, face, pane, line, block, glow, circle, random } = b
  move(x, y, z, angle)
  const color = [0x9b3445, 0x386685, 0x954443, 0x295a6a, 0x623960, 0xac6051][Math.floor(random() * 6)]
  const depth = w * 0.74,
    a = w * 0.5,
    roof = a + 0.16
  block(0, -2, 0, w, 4, depth, color, 0.85)
  face(color, 0.83, [
    [-a, -0.01, 0, 0.63],
    [a, -0.01, 0, 0.63],
    [0, peak + 0.07, 0, 0.34],
  ])
  pane(0, -0.08, 0.015, w, 0.17, timber)
  for (const s of [-1, 1]) {
    pane(s * (a - 0.07), -1.6, 0.02, 0.1, 3.2, timber)
    line([s * a * 0.46, 0, 0.026], [s * a * 0.73, peak * 0.34, 0.026], 0.062, timber)
    for (let i = 0; i < 2 && detail && y > -7; i++) {
      const u = s * (a + 0.008),
        v = -depth * (0.255 + 0.49 * i)
      face(timber, 1, [
        [u, -1.147, v - 0.237],
        [u, -0.329, v - 0.237],
        [u, -0.329, v + 0.237],
        [u, -1.147, v + 0.237],
      ])
      for (const dir of [-1, 1]) {
        const p = u + s * 0.011,
          m = v + 0.099 * dir
        face(
          warm,
          1,
          [
            [p, -1.043, m - 0.085, 0.53],
            [p, -0.41, m - 0.085],
            [p, -0.41, m + 0.085],
            [p, -1.043, m + 0.085, 0.53],
          ],
          i + 0.22,
        )
      }
    }
  }
  const columns = w > 2.65 ? 3 : 2
  for (let j = 0; j < (detail ? 2 : 1) && y > -7; j++) {
    for (let i = 0; i < columns; i++) {
      const u = ((i + 0.5 - columns * 0.5) * w) / columns
      windowBox(b, u, -0.72 - j * 1.24, 0.037, (w / columns) * 0.38, 0.68, detail)
    }
    pane(0, -1.29 - j * 1.24, 0.043, w, 0.063, timber)
  }
  const attic = peak * 0.333
  const r = Math.min(0.28, peak * 0.18)
  if (random() < 0.426) {
    for (const s of [-1, 1]) windowBox(b, s * r * 0.809, attic, 0.04, r * 1.051, r * 1.91, 0)
    block(0, attic - r * 1.174, 0.116, r * 3.44, 0.076, 0.124, snow)
    for (let i = -3; i <= 3; i++) {
      const c = i % 2 ? 0x005139 : 0x127557
      circle(i * r * 0.474, attic - r * 1.473, 0.106, r * 0.328, c, 7)
      if (i % 2 === 0) circle(i * r * 0.474, attic - r * 1.379, 0.128, r * 0.139, 0xe8323b, 7)
    }
  } else {
    circle(0, attic, 0.013, r + 0.087, timber)
    circle(0, attic, 0.022, r + 0.026, gold)
    circle(0, attic, 0.031, r, 0xffcf61, 16, 0.22 + random())
    pane(0, attic, 0.041, r * 2, 0.033, timber)
    pane(0, attic, 0.041, 0.033, r * 2, timber)
    glow(0, attic, 0.075, r * 4.62, 0xff7b1d, 1.02)
  }
  if (random() > 0.24) {
    const u = (random() > 0.5 ? 1 : -1) * a * 0.56
    const v = peak * (0.91 + 0.22 * random())
    block(u, v * 0.52, -0.32, 0.29, v, 0.32, 0x7d3445)
    block(u, v, -0.285, 0.4, 0.14, 0.4, timber)
    block(u, v + 0.061, -0.27, 0.45, 0.087, 0.43, snow)
    if (detail) {
      for (let i = 0; i < 5; i++) glow(u, v + 0.12, -0.38, 0.19, 0x88a7e7, 0.327, 1, i / 5)
      for (let i = 0; i < 6; i++)
        pane(u + (i % 2 ? 0.043 : -0.043), v - 0.19 - 0.121 * i, -0.309, 0.149, 0.063, 0xaf5256)
    }
  }
  for (const s of [-1, 1]) {
    const n = detail ? 12 : 4
    const edge = (i) => {
      const t = i / n
      const top = peak * (1 - t ** 1.18) + 0.145 * t ** 8
      const u = s * roof * t
      const dip = Math.sin(i * 3.45) * 0.031
      const k = 0.727 + 0.386 * (1 - t)
      return [
        [u, top - 0.12, 0.158],
        [u, top + 0.011, 0.16],
        [u, top + 0.057 + dip, 0.189],
        [u, top + 0.157 + dip, 0.197],
        [u, top + 0.241, 0.086],
        [u, top + 0.282, -0.129, k],
        [u, top + 0.241, -depth - 0.08, 0.596 + 0.57 * (1 - t)],
      ]
    }
    const colors = [timber, 0xac5c3c, shadow, snow, 0xeafdff, s > 0 ? 0x79a3ef : 0xb3cffb]
    for (let i = 0; i < n; i++) {
      const p = edge(i),
        q = edge(i + 1)
      for (let k = 0; k < 6; k++) face(colors[k], 1, [p[k], q[k], q[k + 1], p[k + 1]])
      if (detail && i > 0) {
        const [u, v] = p[2]
        if (random() > 0.38)
          face(0xb9dbfe, 0.95, [
            [u - 0.036, v, 0.204],
            [u + 0.034, v, 0.204],
            [u, v - 0.055 - 0.18 * random(), 0.204],
          ])
        if (i % 2) glow(u, v - 0.095, 0.244, 0.202, stringLights[(i + 2) % 5], 1.23, 0.5)
      }
    }
    face(0x754760, 1, [
      [s * roof, 0.023, 0.152],
      [s * roof, 0.191, 0.152],
      [s * roof, 0.191, -depth],
      [s * roof, 0.023, -depth],
    ])
    face(shadow, 1, [
      [s * roof, 0.191, 0.152],
      [s * roof, 0.386, 0.152],
      [s * roof, 0.386, -depth - 0.08],
      [s * roof, 0.191, -depth - 0.08],
    ])
  }
}

function tower(b, x, y, z, scale) {
  const { move, face, pane, line, block, glow, circle } = b
  move(x, y, z, -0.11, scale)
  block(0, -1.27, 0, 1.26, 4.52, 1.26, 0x935148)
  for (const s of [-1, 1]) {
    pane(s * 0.551, -1.05, 0.014, 0.08, 4.12, 0xc9794b)
    windowBox(b, s * 0.219, -1.27, 0.035, 0.224, 0.69, 0)
  }
  for (const h of [-0.669, 0.729]) {
    block(0, h, 0.067, 1.49, 0.126, 1.45, timber)
    block(0, h + 0.062, 0.088, 1.54, 0.064, 1.49, snow)
  }
  circle(0, 0, 0.026, 0.55, timber, 24)
  circle(0, 0, 0.035, 0.498, gold, 24)
  circle(0, 0, 0.042, 0.459, 0xffe6a3, 24, 0.87)
  for (let i = 0; i < 12; i++) {
    const u = Math.sin((i * tau) / 12),
      v = Math.cos((i * tau) / 12)
    line([u * 0.35, v * 0.35, 0.063], [u * 0.428, v * 0.428, 0.063], 0.03, timber)
  }
  line([-0.151, 0.241, 0.077], [0, 0, 0.077], 0.043, timber)
  line([0, 0, 0.082], [-0.34, 0.04, 0.082], 0.038, timber)
  circle(0, 0, 0.091, 0.058, timber, 8)
  glow(0, 0, 0.12, 1.519, 0xff933f, 0.525)
  const apex = [0, 2.704, -0.57]
  for (const s of [-1, 1]) {
    face(0x24316c, 1, [[s * 0.768, 0.79, 0.137], [s * 0.768, 0.79, -1.3], apex])
    face(0xa6c9ff, 1, [[s * 0.768, 0.82, 0.138], [0, 0.82, 0.138], apex])
    face(0x2a437d, 1, [
      [s * 0.58, 0.878, 0.157],
      [0, 0.878, 0.157],
      [0, 2.36, -0.401],
    ])
    line([s * 0.768, 0.8, 0.165], apex, 0.061, snow)
    for (let i = 0; i < 9; i++) {
      const t = i / 9
      glow((1 - t) * 0.734 * s, 0.84 + 1.86 * t, 0.207 - t * 0.71, 0.171, warm, 0.99, 0.5)
    }
  }
  pane(0, 2.72, -0.553, 0.044, 0.533, gold)
  star(b, 0, 3, -0.55, 0.222)
}

function valley(b) {
  const { move, face, pane, random, glow } = b
  move(0, 0, 0)
  for (let i = 0; i < 24; i++) {
    const u = (i - 11.5) * 0.49
    const r = 0.32 + random() * 0.35,
      top = -2.69 - random() * 0.67
    pane(u, top - 1, 0, r, 2, 0x2c497d)
    face(0x628bce, 1, [
      [u - r * 0.67, top, 0.009],
      [u + r * 0.67, top, 0.009],
      [u, top + r * 0.72, 0.009],
    ])
    for (let j = 0; j < 4; j++)
      glow(
        u + ((j % 2) - 0.5) * 0.22,
        top - 0.12 - 0.202 * Math.floor(j / 2),
        0.069,
        0.128,
        0xffc867,
        1.45,
        0.5,
      )
  }
  for (let i = 0; i < 17; i++) {
    const x = (i - 8) * 0.72,
      h = 0.53 + random() * 0.97
    for (let j = 0; j < 3; j++) {
      const r = 0.41 - 0.086 * j,
        y = -4 + j * h * 0.263
      face(0x244882, 0.84, [
        [x - r, y, 0.29],
        [x + r, y, 0.29],
        [x, y + 0.535 * h, 0.29],
      ])
    }
  }
}

function express(b) {
  const { pane, block, circle, glow, move } = b
  move(0, -2.56, 0.22)
  for (let i = 0; i < 6; i++) {
    const x = -1.143 * i
    for (let j = 0; j < 3; j++) {
      circle(x - 0.301 * j - 0.22, 0.085, 0.025, 0.095, timber, 8)
      circle(x - 0.301 * j - 0.22, 0.085, 0.034, 0.055, 0xd58432, 8)
    }
    pane(x - 0.61, 0.161, -0.047, 1.18, 0.06, 0x171f42)
    block(x - 0.535, 0.231, 0.019, 1.059, 0.123, 0.36, 0xa52f40)
    if (i === 0) {
      block(-0.366, 0.378, 0.009, 0.59, 0.22, 0.33, 0x1f244e)
      block(-0.893, 0.439, 0.009, 0.409, 0.433, 0.36, 0x9b2b40)
      block(-0.893, 0.675, 0.029, 0.499, 0.061, 0.41, 0x29294a)
      pane(-0.896, 0.489, 0.03, 0.212, 0.176, warm)
      block(-0.236, 0.537, -0.06, 0.104, 0.239, 0.138, timber)
      block(-0.236, 0.648, -0.015, 0.204, 0.062, 0.197, timber)
      pane(-0.896, 0.69, 0.059, 0.491, 0.039, snow)
      pane(-0.236, 0.676, -0.008, 0.104, 0.028, gold)
      pane(-0.366, 0.318, 0.041, 0.59, 0.041, gold)
      block(-0.53, 0.496, 0.01, 0.093, 0.083, 0.176, 0xdc8e3c)
      circle(-0.53, 0.536, 0.012, 0.048, 0xe2944b, 8)
      circle(-0.069, 0.418, 0.041, 0.064, 0xffcf68, 8)
      pane(-0.501, 0.097, 0.077, 0.63, 0.023, 0xd3c2a8)
      glow(-0.069, 0.418, 0.041, 0.488, warm, 1.18, 0.5)
      for (let j = 0; j < 10; j++) glow(-0.236, 0.665, -0.07, 0.154, 0xdac6ed, 0.59, 2, j / 10)
    } else {
      block(x - 0.55, 0.43, 0.01, 0.986, 0.342, 0.37, 0x80324b)
      block(x - 0.55, 0.612, 0.02, 1.021, 0.067, 0.4, 0x27345d)
      pane(x - 0.55, 0.66, 0.05, 0.97, 0.033, snow)
      pane(x - 0.55, 0.312, 0.04, 0.983, 0.024, gold)
      for (let j = 0; j < 5; j++) {
        const u = x - 0.201 - 0.173 * j
        pane(u, 0.44, 0.021, 0.111, 0.154, 0xffc552, 1, 0.65)
        glow(u, 0.44, 0.042, 0.26, 0xff9131, 0.947)
      }
    }
  }
}

function lamps(b) {
  const { move, pane, glow, block, line, face } = b
  move(0, -5.7, 0)
  for (const start of [-6, 0]) {
    let prev
    for (let i = 0; i <= 26; i++) {
      const t = i / 26,
        u = start + 6 * t,
        v = -2.744 * t * (1 - t)
      const p = [u, v, 0]
      if (prev) {
        line(prev, p, 0.027, 0x2f2c4b)
        if (i !== 26) glow(u, v - 0.063, 0.047, 0.195, stringLights[i % 5], 0.993, 0.5)
      }
      prev = p
    }
    const x = start + 6
    block(x, -1, 0.081, 0.099, 2.191, 0.16, 0x1d2540)
    block(x, 0.056, 0.152, 0.33, 0.083, 0.32, timber)
    pane(x, 0.223, 0.118, 0.24, 0.293, 0xffda73)
    for (const s of [-1, 1]) pane(x + 0.121 * s, 0.236, 0.13, 0.031, 0.331, timber)
    face(0x352645, 1, [
      [x - 0.244, 0.354, 0.17],
      [x + 0.244, 0.354, 0.17],
      [x, 0.559, 0.01],
    ])
    block(x, 0.381, 0.183, 0.47, 0.057, 0.42, snow)
    glow(x, 0.227, 0.201, 1.292, 0xff7d1e, 1.11)
  }
}

function town(b, style, i) {
  for (let j = 0; j < 6; j++) {
    const peak = 0.84 + b.random() * 0.851
    house(
      b,
      style,
      (j - 2.5) * 2,
      -4.93 + b.random() * 0.617,
      -0.3,
      1.9 + b.random() * 0.39,
      peak,
      (j % 2 ? 1 : -1) * 0.34,
      0,
    )
  }
  if (style === 'station') return
  for (let j = 0; j < 6; j++) pine(b, (j - 2.65) * 2, -5.97, 0.63, 2.31 + b.random() * 1.22, false, 0)
  if (style === 'chalet' && i === 0) tower(b, -2.1, -1.991, 1.14, 0.86)
}

function cottages(b, style, i) {
  for (let j = 0; j < 4; j++) {
    const w = 2.42 + b.random() * 0.782,
      peak = 1.28 + b.random() * 0.908
    const y = -5.04 - b.random() * 1.424
    house(b, style, (j - 1.5) * 3, y, -0.195 * (j % 2), w, peak, j % 2 ? 0.471 : -0.379, 1)
  }
  if (style === 'station') return
  pine(b, -0.118, -7.35, 0.73, 3.48 + b.random())
  if (style === 'chalet' || style === 'tiled')
    pine(b, i % 2 ? -3.1 : 5.85, -7.35, 0.671, 3.72 + b.random() * 0.96)
}

function foreground(b, style, i) {
  const offset = i === 0 ? 1 : -1
  house(b, style, 0.069, -8.01, -0.23, 3.96, 2.25, 0.25 * offset, 1)
  house(b, style, -4.965, -7.97, -0.19, 3.66, 1.88, -0.34, 1)
  if (style === 'station') return house(b, style, 4, -7.68, 0.12, 3.9, 2.29, -0.23, 1)
  pine(b, 4.096, -8.13, 0.124, 4.092, true)
  pine(b, -2.772, -8.22, 0.119, 3.716)
  if (i !== 0 && style === 'chalet') pine(b, -1.15, -7.81, 0.272, 5.78, true)
}

export function createVillage(scene, distant = scene) {
  const uniforms = {
    time: { value: 0 },
    dawn: { value: 0 },
    lightX: { value: 0 },
    sleigh: { value: new THREE.Vector2() },
  }
  const mats = materials(uniforms)
  const tiles = []
  function layer(z, perLeg, draw, key, variants = 1, offset = 0) {
    const target = z <= -12 ? distant : scene
    const span = 12 * perLeg
    const templates = new Map()
    for (const [stop, place] of route.entries()) {
      for (let i = 0; i < perLeg; i++) {
        const style = key ? place[key] : ''
        const id = style + ':' + (i % variants)
        let group = templates.get(id)
        if (group) {
          group = group.clone()
          target.add(group)
        } else {
          const b = batch(target, mats, Math.floor(1131 + i * 51 - z * 928), z)
          draw(b, style, i)
          group = b.finish()
          templates.set(id, group)
        }
        const x = stop * span + (i - (perLeg - 1) / 2) * 12 + offset
        tiles.push({ group, x, span })
      }
    }
  }
  layer(-27, 1, valley)
  layer(-19, 1, bridge, 'rail')
  layer(-12, 2, town, 'house', 2)
  layer(-5.3, 3, cottages, 'house', 3)
  layer(-2.51, 4, foreground, 'house', 2)
  layer(-1.28, 4, lamps, null, 1, 2.726)
  const signs = []
  for (const [i, place] of route.entries()) {
    if (place.landmark) {
      const b = batch(distant, mats, 115 + i, -15.6)
      skyline[place.landmark](b)
      tiles.push({ group: b.finish(), x: i * 18 + 3.9, span: 18, coast: place.landmark === 'cagnes' })
    }
    const sign = stationSign(batch(scene, mats, i, -1.95), place)
    signs.push(sign)
    tiles.push({ group: sign.group, x: i * 30 + 5.6, span: 30 })
  }
  const locomotive = batch(distant, mats, 439, -19)
  express(locomotive)
  const train = locomotive.finish()
  const trains = [train, train.clone(), train.clone()]
  distant.add(trains[1], trains[2])
  return {
    firstSign: signs[0].group,
    setCityNames(city) {
      signs.forEach((sign, i) => sign.paint(city(route[i])))
    },
    update(t, { journey, dawn, heroX, heroY, scale, aspect }) {
      const { progress } = journey
      uniforms.time.value = t
      uniforms.dawn.value = dawn
      uniforms.lightX.value = (2.726 - progress * 48) * 1.064
      uniforms.sleigh.value.set(heroX, heroY)
      for (const { group } of signs)
        group.scale.x = group.scale.y = group.scale.z * (0.45 + 0.55 * scale)
      for (const { group, x, span, coast } of tiles) {
        const offset = coast ? Math.min(7.5, aspect * 5.2) - 3.9 : 0
        const local = wrappedX(x + offset - progress * span, route.length * span)
        group.visible = Math.abs(local) < 11 + 10 * aspect
        group.position.x = local * group.scale.z
      }
      const trainPos = 8.05 + t * 2.92 - progress * 12
      const trackLength = 12 * route.length
      for (const [i, engine] of trains.entries()) {
        const x = trainPos + (i * trackLength) / trains.length
        engine.position.x = wrappedX(x, trackLength) * engine.scale.x
      }
    },
  }
}

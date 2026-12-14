import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { joint } from './hero.js'
import { fade } from './sculpt.js'

const { sin, cos, PI } = Math
const fur = 0xfff5dc
const brass = 0xffb636
const ink = 0x182940

function display(parent) {
  const expression = new T.Vector3()
  const glass = new T.ShaderMaterial({
    uniforms: { expression: { value: expression } },
    vertexShader: `
      varying vec2 uvFace;
      varying vec3 normalView;
      void main(){
        uvFace=position.xy/.24;
        normalView=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 expression;
      varying vec2 uvFace;
      varying vec3 normalView;
      float lamp(float d) {
        float aa=max(.012,.62*fwidth(d));
        return 1.-smoothstep(-aa,aa,d);
      }
      void main(){
        vec2 p=uvFace;
        float joy=expression.y;
        vec2 e=vec2(abs(p.x-expression.z)-.74,p.y-.17);
        float tilt=joy*(.06-2.65*e.x*e.x);
        float height=mix(.28,.11,max(joy,expression.x));
        float eye=length(vec2(e.x,(e.y-tilt)*.188/height))-.188;
        float smile=length(vec2(max(0.,abs(p.x)-.36),p.y+.41-.98*min(.13,p.x*p.x)))-.088;
        float led=min(eye,smile);
        float glow=exp(-6.*max(0.,led));
        float pane=clamp(.6+.42*p.y-.27*dot(p,p),0.,1.);
        vec3 col=mix(vec3(.002,.006,.023),vec3(.014,.064,.125),pane);
        float scan=.5+.5*cos(p.y*68.);
        float detail=1.-smoothstep(.021,.107,fwidth(p.y));
        col+=vec3(.008,.1,.16)*glow;
        col+=vec3(.09,.92,1.28)*lamp(led)*(1.-.21*detail*scan);
        col+=vec3(.91,.116,.047)*lamp(length((abs(p)-vec2(1.02,.244))*vec2(.65,1.))-.081)*step(p.y,0.);
        float reflected=dot(normalize(normalView),normalize(vec3(-.31,.57,.84)));
        col+=vec3(.17,.31,.36)*pow(max(0.,reflected),14.);
        col+=vec3(.08,.14,.21)*smoothstep(.52,.57,p.y+.13*p.x);
        gl_FragColor=vec4(col,1.);
      }`,
  })
  const geometry = new RoundedBoxGeometry(0.775, 0.49, 0.222, 4, 0.109)
  const { position: pos, normal } = geometry.attributes
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i)
    pos.setZ(i, pos.getZ(i) - 0.092 * x * x - 0.11 * y * y)
    normal.setX(i, normal.getX(i) + 0.184 * x * normal.getZ(i))
    normal.setY(i, normal.getY(i) + 0.22 * y * normal.getZ(i))
  }
  geometry.normalizeNormals()
  const panel = new T.Mesh(geometry, glass)
  panel.position.set(0, -0.013, 0.326)
  parent.add(panel)
  return expression
}

function stocking(s, head, kind, trim) {
  const base = joint(head, kind === 'ice' ? -0.105 : 0.093, 0.327, -0.02)
  base.rotation.z = kind === 'ice' ? 0.25 : -0.23
  const side = kind === 'ice' ? -1 : 1
  const bend = kind === 'repair' ? 0.21 : 0.35
  const cloth = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0.29),
    new T.Vector3(side * 0.04, 0.151, 0.239),
    new T.Vector3(side * 0.145, 0.235, 0.155),
    new T.Vector3(side * bend, 0.225, 0.079),
    new T.Vector3(side * (bend + 0.073), 0.113, 0.016),
  ])
  const verts = [],
    colors = [],
    indices = []
  const dye = new T.Color(kind === 'repair' ? trim : 0xea1433)
  for (let i = 0; i <= 18; i++) {
    const u = i / 18,
      c = cloth.getPoint(u),
      dir = cloth.getTangent(u)
    const length = Math.hypot(dir.x, dir.y)
    for (let j = 0; j < 20; j++) {
      const a = (j * PI) / 10
      const roll = c.z * (1 + 0.045 * cos(6 * a + u * 4))
      const x = (roll * cos(a)) / length
      verts.push(c.x + dir.y * x, c.y - dir.x * x, roll * sin(a))
      const tint = 0.89 + 0.11 * cos(a * 6 + u * 4)
      colors.push(dye.r * tint, dye.g * tint, dye.b * tint)
      const n = i * 20 + j,
        m = i * 20 + ((j + 1) % 20)
      if (i < 18) indices.push(n, n + 20, m, m, n + 20, m + 20)
    }
  }
  const cap = new T.BufferGeometry()
  cap.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  cap.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  cap.setIndex(indices)
  cap.computeVertexNormals()
  s.add(base, cap, 0xffffff, [0, 0, 0], [1, 1, 1])
  s.oval(base, fur, [0, 0.018, 0], [0.345, 0.087, 0.313])
  for (let i = 0; i < 12; i++) {
    const a = (PI * i) / 6
    s.oval(base, fur, [0.276 * cos(a), 0.018, 0.249 * sin(a)], [0.092, 0.082, 0.084])
  }
  const pom = joint(base, side * bend, 0.223, 0)
  s.oval(pom, fur, [side * 0.084, -0.127, 0.018], [0.099, 0.103, 0.096])
  s.oval(base, 0x0b7f4e, [-0.214, 0.062, 0.27], [0.096, 0.04, 0.031], [0, 0, -0.42])
  s.oval(base, 0x09ad66, [-0.153, 0.093, 0.27], [0.037, 0.091, 0.029], [0, 0, 0.48])
  s.oval(base, 0xe52337, [-0.16, 0.037, 0.31], [0.045, 0.047, 0.045])
  return pom
}

export function robotHead(s, chest, kind, color, trim) {
  const head = joint(chest, 0, 0.579, 0)
  const shell = new RoundedBoxGeometry(1, 0.713, 0.62, 3, 0.214)
  s.add(head, shell, color, [0, 0, 0], [1, 1, 1])
  s.add(head, shell, trim, [0, 0.006, 0], [0.77, 1.01, 1.02])
  s.add(head, shell, brass, [0, -0.012, 0.187], [0.874, 0.832, 0.588])
  s.add(head, new RoundedBoxGeometry(0.811, 0.532, 0.25, 4, 0.122), ink, [0, -0.014, 0.269], [1, 1, 1])
  const expression = display(head)
  const pom = stocking(s, head, kind, trim)
  const ears = [-1, 1].map((side) => {
    const ear = joint(head, 0.493 * side, -0.037, 0)
    const disk = (r, w, x, c) =>
      s.add(ear, new T.CylinderGeometry(r, r, w, 16), c, [side * x, 0, 0], [1, 1, 1], [0, 0, PI / 2])
    disk(0.16, 0.092, 0.008, ink)
    disk(0.152, 0.078, 0.057, brass)
    disk(0.112, 0.08, 0.102, trim)
    disk(0.071, 0.033, 0.15, brass)
    const pendant = joint(ear, 0.066 * side, -0.13, 0)
    s.oval(pendant, brass, [0, -0.068, 0], [0.012, 0.087, 0.012])
    s.oval(pendant, kind === 'repair' ? 0xef1c39 : 0x00b790, [0, -0.165, 0], [0.064, 0.071, 0.064])
    s.oval(pendant, fur, [0, -0.165, 0], [0.067, 0.016, 0.067])
    s.oval(pendant, brass, [0, -0.102, 0], [0.032, 0.024, 0.032])
    return pendant
  })
  return (t, work, cheer, wave, tilt) => {
    const blink = fade(0.086, 0.015, Math.abs(((t + 0.4) % 2.57) - 1.42))
    const happy = cheer * (0.78 + 0.22 * sin(t * 9))
    expression.set(blink, happy, -0.105 * work + 0.027 * sin(t * 2.7))
    head.rotation.set(
      0.055 + 0.174 * work - 0.157 * cheer,
      -0.13 - 0.31 * work + 0.086 * wave,
      0.034 * sin(4 * t) + 0.126 * wave + 0.095 * tilt,
    )
    pom.rotation.z = 0.24 * sin(t * 5.2) + 0.32 * tilt
    ears.forEach((ear, i) => {
      ear.rotation.z = 0.21 * sin(t * 5 + 0.42 * i) - 0.29 * wave - 0.2 * tilt
    })
  }
}

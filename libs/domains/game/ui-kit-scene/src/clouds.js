import * as T from 'three'
import { seeded } from './sky.js'

export const volumeNoise = `
uniform sampler2D randomField;
float n3(vec3 p){
  vec3 cell=floor(p);
  vec3 f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 uv=cell.xy+vec2(37.,53.)*cell.z+f.xy;
  vec2 v=texture2D(randomField,(uv+.5)/256.).rg;
  return mix(v.r,v.g,f.z);
}
`

const bank = `
${volumeNoise}
uniform float seed;
varying vec2 coord;
float shape(vec3 p){
  float form=length((p-vec3(-.2,.08,0.))*vec3(.87,1.,1.))-.54;
  form=min(form,length((p-vec3(.43,-.04,.15))*vec3(1.,1.03,1.))-.40);
  form=min(form,length((p-vec3(-.83,-.12,.09))*vec3(.86,1.1,1.))-.41);
  form=min(form,length((p-vec3(1.02,-.20,.04))*vec3(.73,1.2,1.))-.32);
  form=min(form,length((p-vec3(0.,-.29,0.))*vec3(.18,1.12,.58))-.29);
  return form;
}
float density(vec3 p){
  float form=shape(p);
  if(form>.42) return 0.;
  vec3 q=p*3.1+vec3(seed,0.,-.1*seed);
  float large=n3(q);
  float coarse=n3(q*2.15+large*.51);
  float medium=n3(q*4.32-coarse*.25);
  float fine=n3(q*9.3+large*.3);
  float noise=.55*large+.27*coarse+.12*medium+.06*fine;
  return smoothstep(.0,.3,noise*.88-.29-form)*smoothstep(-.86,-.38,p.y);
}
void main(){
  vec2 st=(coord-.5)*vec2(5.,2.15);
  float trans=1.,light=0.;
  float jitter=texture2D(randomField,coord*vec2(2.,1.)).r;
  for(int i=0;i<32;i++){
    vec3 p=vec3(st,.94-(float(i)+jitter)*.05875);
    float d=density(p);
    if(d>.003){
      float shadow=density(p+vec3(.077,.16,-.052));
      float l=clamp(.53+.81*p.y+(d-shadow)*.74-.19*shadow,0.,1.);
      float a=1.-exp(-d*.34);
      light+=l*a*trans;
      trans*=1.-a;
    }
    if(trans<.014) break;
  }
  float alpha=1.-trans;
  float l=light/(alpha+.0001);
  float edge=smoothstep(0.,.17,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y)));
  gl_FragColor=vec4(l,alpha*edge,smoothstep(-.65,.5,st.y),1.);
}`

export function noiseField() {
  const rand = seeded(700)
  const data = new Uint8Array(256 * 256 * 2)
  for (let i = 0; i < 65536; i++) data[i * 2] = Math.floor(rand() * 256)
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const neighbor = ((y + 53) % 256) * 256 + ((x + 37) % 256)
      data[2 * (y * 256 + x) + 1] = data[2 * neighbor]
    }
  }
  const map = new T.DataTexture(data, 256, 256, T.RGFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

function clouds(renderer, map) {
  const scene = new T.Scene()
  const camera = new T.Camera()
  const base = new T.ShaderMaterial({
    uniforms: { randomField: { value: map }, seed: { value: 0 } },
    fragmentShader: bank,
    vertexShader: 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    depthWrite: false,
    depthTest: false,
  })
  const geometry = new T.PlaneGeometry(2, 2)
  const quad = new T.Mesh(geometry, base)
  quad.frustumCulled = false
  scene.add(quad)
  const textures = Array.from({ length: 3 }, (_, i) => {
    const target = new T.WebGLRenderTarget(496, 216, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    base.uniforms.seed.value = 1.5 + 17.6 * i
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    return target
  })
  renderer.setRenderTarget(null)
  base.dispose()
  geometry.dispose()
  return textures
}

export function createClouds(renderer, scene, camera, field, distant = scene) {
  const textures = clouds(renderer, field)
  const geometry = new T.PlaneGeometry(1, 1)
  const current = { value: 0 },
    dawn = { value: 0 },
    center = { value: new T.Vector2() },
    viewport = { value: new T.Vector2() }
  const banks = [
    [-32, 0.02, 0.47, 0.65, 0.22, 0.75, 0.19],
    [-30, 0.75, 0.51, 0.69, 0.19, 0.61, 0.22],
    [-34, 0.47, 0.42, 0.76, 0.135, 0.41, 0.19],
    [-2.4, 0.15, 0.41, 0.49, 0.108, 0.67, 0.67],
    [-2.5, 0.87, 0.45, 0.47, 0.139, 0.55, 0.72],
    [-1.12, 0.61, 0.4, 0.73, 0.079, 0.32, 0.94],
    [3.2, 0.07, 0.39, 0.66, 0.17, 0.51, 1.14],
    [3.1, 0.94, 0.44, 0.69, 0.21, 0.53, 1.23],
    [5.4, 0.34, 0.49, 0.56, 0.11, 0.19, 1.49],
    [8.8, 0.85, 0.55, 0.85, 0.144, 0.27, 2.1],
    [12.4, 0.15, 0.28, 1.22, 0.31, 0.52, 3.54],
    [13.1, 0.83, 0.31, 1.18, 0.34, 0.49, 3.75],
    [14.2, 0.77, 0.71, 1.14, 0.18, 0.18, 4.42],
  ].map(([z, x, y, w, h, opacity, speed], i) => {
    const front = z > 0
    const mat = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: {
        shapeMap: { value: textures[i % 3].texture },
        time: current,
        dawn,
        center,
        viewport,
        alpha: { value: opacity },
        softness: { value: front ? Math.max(0.7, z * 0.241) : 0.23 },
        layer: { value: front ? 1 : 0 },
        seed: { value: i * 5.6 },
      },
      vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 coord;
      uniform sampler2D shapeMap;
      uniform float time,seed,alpha,dawn,softness,layer;
      uniform vec2 center,viewport;
      void main(){
        vec2 uv=coord;
        uv.x+=.015*sin(coord.y*5.+time*.29+seed);
        uv.y+=.023*sin(coord.x*9.+time*.42+seed);
        vec3 cloud=texture2D(shapeMap,uv,softness).rgb;
        float l=cloud.r;
        vec3 midnight=mix(vec3(.048,.116,.148),vec3(.32,.52,.52),l);
        midnight=mix(midnight,vec3(.98,.77,.48),.43*cloud.b+.34*l*l);
        midnight+=vec3(.21,.25,.31)*smoothstep(.72,1.,l);
        vec3 day=mix(vec3(.6,.56,.73),vec3(1.,.945,.84),l);
        vec2 screen=gl_FragCoord.xy/viewport;
        float edge=smoothstep(.15,.53,abs(screen.x-.5));
        float avoid=1.-smoothstep(.22,.46,length((screen-center)*vec2(.81,1.55)));
        float weight=mix(.78,(.36+.44*edge)*(1.-.89*avoid),layer);
        float a=cloud.g*alpha*weight;
        gl_FragColor=vec4(mix(midnight,day,dawn),a);
        #include <colorspace_fragment>
      }`,
    })
    const mesh = new T.Mesh(geometry, mat)
    const target = z <= -12 ? distant : scene
    target.add(mesh)
    mesh.renderOrder = front ? 3 : 0
    return { mesh, z, x, y, w, h, opacity, speed, front }
  })
  let travel = 0
  return (time, dt, motion, day, hero, idle, reduce) => {
    renderer.getDrawingBufferSize(viewport.value)
    current.value = time
    dawn.value = day
    center.value.set(0.5 + hero.x / (14.56 * camera.aspect), 0.5 + (hero.y - camera.position.y) / 14.56)
    travel += dt * (reduce ? 0.18 : 0.45 + motion * 0.77)
    const span = 1.86
    for (const { mesh, z, x, y, w, h, opacity, speed, front } of banks) {
      const size = (camera.position.z - z) * 2 * Math.tan((camera.fov * Math.PI) / 360)
      const width = size * camera.aspect
      const ratio = Math.min(1.64, Math.max(0.93, camera.aspect))
      const offset = (travel * speed * 0.042) / ratio
      const px = ((((x + 0.43 - offset) % span) + span) % span) - 0.43
      const py = y + 0.013 * Math.sin(time * 0.49 + z * 2.12)
      mesh.position.set(
        (px - 0.5) * width,
        (py - 0.5) * size + camera.position.y * (0.83 - speed * 0.34),
        z,
      )
      mesh.scale.set(w * size * ratio, h * size, 1)
      const fade = Math.min(1, Math.min(px + 0.43, 1.43 - px) * 5)
      mesh.material.uniforms.alpha.value =
        opacity * fade * (front ? 0.66 + 0.34 * idle : 1) * (1 - 0.54 * day)
    }
  }
}

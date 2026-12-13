import * as T from 'three'
import { mix } from '@sleigh/util-math'
import { route } from './route.js'

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function mountains(seed) {
  const rand = seeded(seed)
  const c = document.createElement('canvas')
  c.width = 3072
  c.height = 512
  const p = c.getContext('2d')
  const draw = (pts, color) => {
    p.beginPath()
    for (const [x, y] of pts) p.lineTo(x, y)
    p.closePath()
    p.fillStyle = color
    p.fill()
  }
  for (let layer = 0; layer < 3; layer++) {
    const heights = []
    const center = layer === 0 ? 174 : layer === 1 ? 257 : 352
    for (let i = 0; i < 32; i++) heights.push(center + (rand() - 0.5) * (layer === 0 ? 177 : 128))
    const profile = (x) => {
      x = (((x / 96) % 32) + 32) % 32
      return heights[Math.floor(x)] * (1 - (x % 1)) + heights[(Math.floor(x) + 1) % 32] * (x % 1)
    }
    const ridge = []
    for (let x = 0; x <= 3072; x += 4) ridge.push([x, profile(x) + 7 * Math.sin(x * 0.09) + rand() * 8])
    const grad = p.createLinearGradient(0, center - 66, 0, center + 195)
    grad.addColorStop(0, ['#6c9395', '#426875', '#193e4a'][layer])
    grad.addColorStop(1, ['#ffd391', '#ccb696', '#668683'][layer])
    draw(
      ridge.concat([
        [3072, 512],
        [0, 512],
      ]),
      grad,
    )
    if (layer < 2) {
      for (let j = 0; j < ridge.length - 1; j++) {
        const [x, y] = ridge[j]
        const h = 12 + Math.max(0, center - y + 24) * 0.87
        const light = profile(x + 4) > profile(x)
        const offset = (light ? 1 : -1) * h * (0.35 + rand() * 0.45)
        draw(
          [
            [x, y],
            ridge[j + 1],
            [x + offset, y + h * (0.25 + rand() * 0.7)],
            [x + offset * 0.2, y + h * 0.15],
          ],
          light ? 'rgba(255,240,185,.62)' : 'rgba(182,217,219,.4)',
        )
      }
    } else {
      for (let x = 0; x < 3072; x += 3) {
        const y = profile(x) + 13,
          h = rand() * 25 + 6
        draw(
          [
            [x - 4, y + 1],
            [x, y - h],
            [x + 5, y + 1],
          ],
          '#234552',
        )
      }
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = T.RepeatWrapping
  return tex
}

export function createSky(scene) {
  const rand = seeded(708)
  const data = new Uint8Array(256 * 256)
  for (let i = 0; i < data.length; i++) data[i] = rand() * 256
  const noise = new T.DataTexture(data, 256, 256, T.RedFormat)
  noise.magFilter = noise.minFilter = T.LinearFilter
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.needsUpdate = true
  const uniforms = {
    noiseMap: { value: noise },
    peakMap: { value: mountains(52) },
    twilight: { value: new T.Color() },
    ribbon: { value: new T.Color() },
    sunset: { value: new T.Color() },
    relief: { value: 1 },
    t: { value: 0 },
    shift: { value: 0 },
    aspect: { value: 1 },
    dawn: { value: 0 },
    cam: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `
    varying vec2 v;
    uniform sampler2D noiseMap,peakMap;
    uniform float t,shift,aspect,dawn,cam,relief;
    uniform vec3 twilight,ribbon,sunset;
    float noise2(vec2 uv){return texture2D(noiseMap,uv/256.).r;}
    float cloud(vec2 p){return noise2(p)*.5+noise2(p*2.15)*.27+noise2(p*4.5)*.16+noise2(p*10.)*.07;}
    float band(vec2 p,float a,float k,float w){
      float y=p.y-a-sin(p.x*5.+t*.09+k)*.092-sin(p.x*9.5-t*.084)*.043-sin(p.x*2.-t*.083)*.054;
      float g=abs(y)*w;
      float s=p.x-.29*y;
      float ripples=noise2(vec2(s*185.+t*.43,k*8.))*.3+noise2(vec2(s*41.-t*.38,k))*.38+noise2(vec2(s*9.+t*.12,k))*.82;
      return smoothstep(-.075,.033,y)*exp(-g)*ripples+exp(-abs(y)*50.)*.115;
    }
    float stars(vec2 p,float size,float id){
      vec2 cell=floor(p*size);
      vec2 q=fract(p*size)-.5;
      float f=noise2(cell+vec2(id));
      q+=vec2(noise2(cell+vec2(id+7.)),noise2(cell+vec2(id+25.)))*.72-.36;
      float z=length(q);
      float s=smoothstep(.71,.95,f)*(.64+.36*sin(t*1.45+f*508.));
      float rays=exp(-abs(q.x)*96.-abs(q.y)*15.)+exp(-abs(q.y)*105.-abs(q.x)*21.);
      return s*(exp(-z*32.)*1.71+exp(-z*9.)*.21+rays*smoothstep(.83,.94,f)*.92);
    }
    void main(){
      vec2 p=vec2((v.x-.5)*aspect,v.y+cam);
      float h=p.y;
      vec3 night=mix(twilight,vec3(.014,.059,.107)+twilight*.046,smoothstep(.45,.84,h));
      night+=vec3(.067,.093,.072)*exp(-abs(h-.54)*7.);
      night=mix(night,sunset,1.-smoothstep(.297,.518,h));
      vec3 morning=mix(vec3(1.,.76,.49),vec3(.21,.56,.8),smoothstep(.25,1.03,h));
      morning+=vec3(.16,.06,.12)*exp(-abs(h-.53)*6.);
      vec3 col=mix(night,morning,dawn);
      float n=cloud(p*vec2(4.,8.)+vec2(.042*t,5.));
      float a=band(p,.65,.76,9.);
      float b=band(p,.56,1.66,13.);
      float intensity=smoothstep(.3,.72,n+.17)*(.41+.5*smoothstep(.12,.6,abs(p.x)));
      col+=mix(ribbon,vec3(.046,.13,.29),smoothstep(.54,.89,n+.22*sin(p.x*6.+t*.11)))*(a+.33*b)*intensity*(1.-dawn*.87);
      col+=vec3(.035,.076,.076)*smoothstep(.19,.8,n)*smoothstep(.43,.64,h);
      float dust=stars(p,36.,11.)+stars(p,14.,2.)*1.17+stars(p,81.,28.)*.55;
      col+=vec3(1.,.928,.69)*dust*1.64*smoothstep(.39,.6,h)*(1.-dawn*.82);
      float wide=smoothstep(.9,1.43,aspect);
      vec2 moon=p-vec2(-aspect*mix(.236,.326,wide),mix(.647,.598,wide));
      float rad=min(.045,aspect*.061);
      float md=length(moon)/rad;
      float cr=cloud(moon/rad*3.);
      vec3 light=mix(vec3(1.,.907,.61),vec3(1.,.99,.85),dawn);
      float shadow=length(moon/rad-vec2(.412,.304));
      float crescent=(1.-smoothstep(.975,1.01,md))*mix(smoothstep(.81,.85,shadow),1.,dawn);
      col+=vec3(.37,.35,.19)*exp(-md*.826)*.72+light*exp(-abs(md-1.)*5.)*.122*smoothstep(.42,.93,shadow);
      col=mix(col,light+(.54-cr)*vec3(.088,.13,.16),crescent);
      float clouds=cloud(p*vec2(3.2,17.)+vec2(t*.03,23.));
      float mist=smoothstep(.39,.72,clouds)*(1.-smoothstep(.37,.69,h));
      col=mix(col,mix(vec3(.74,.725,.62),vec3(1.,.9,.78),dawn)+vec3(.18,.13,.06)*smoothstep(.44,.58,clouds),mist*.55);
      float ridge=.31+(h-.31)/relief;
      vec4 peaks=texture2D(peakMap,vec2(p.x*.408+shift,1.-(.52-ridge)/.41));
      peaks.rgb=mix(peaks.rgb,twilight,.29)+sunset*.09;
      col=mix(col,mix(peaks.rgb,peaks.rgb*vec3(1.05,1.08,1.2)+vec3(.19,.13,.02),dawn),peaks.a);
      col*=1.-.24*pow(length(v-.5)*1.41,3.);
      gl_FragColor=sRGBTransferEOTF(vec4(clamp(col,0.,1.),1.));
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -9999
  scene.add(mesh)
  const target = new T.Color()
  function tint(uniform, a, b, weight) {
    uniform.value
      .setHex(a, T.LinearSRGBColorSpace)
      .lerp(target.setHex(b, T.LinearSRGBColorSpace), weight)
  }
  return (time, aspect, y, { progress, from, to, blend }, dawn) => {
    uniforms.t.value = time
    uniforms.aspect.value = aspect
    uniforms.dawn.value = dawn
    uniforms.cam.value = y * 0.014
    uniforms.shift.value = progress / route.length + 0.45
    uniforms.relief.value = mix(from.relief, to.relief, blend)
    tint(uniforms.twilight, from.sky, to.sky, blend)
    tint(uniforms.ribbon, from.glow, to.glow, blend)
    tint(uniforms.sunset, from.sunset, to.sunset, blend)
  }
}

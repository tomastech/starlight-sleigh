import * as T from 'three'
import { seeded } from './sky.js'

const weave = `
varying vec3 rest;
uniform sampler2D fibres;
uniform float detail;
uniform float lacquer,pelt;

vec3 softFinish(vec3 base,vec3 n,vec3 view,float exposureMask){
  vec3 reflected=reflect(-view,n);
  float grazing=1.-clamp(dot(n,view),0.,1.);
  float fresnel=grazing*grazing;
  float materialGold=smoothstep(.35,.76,base.r)*smoothstep(.085,.18,base.g)*(1.-smoothstep(.10,.31,base.b))*smoothstep(.34,.52,base.g/max(.001,base.r));
  float kitten=step(2.5,pelt);
  materialGold*=max(.78,lacquer)*(1.-kitten);
  float red=smoothstep(.16,.71,base.r)*(1.-smoothstep(.025,.105,base.g));
  float fur=smoothstep(.54,.91,base.b)*smoothstep(.49,.85,base.g);
  float warmth=clamp(base.r-base.b,0.,1.);
  float velvet=red*(1.-lacquer);
  vec2 tex=vec2(rest.x+.46*rest.z,rest.y+.32*rest.z);
  vec3 noise=texture2D(fibres,tex*.32).rgb-.5;
  float fleck=(noise.r*.105+noise.g*.054+noise.b*.046)*detail;
  vec3 lightDir=normalize(vec3(.62,.85,.58));
  vec3 back=normalize(vec3(-.58,.65,-.42));
  float key=clamp((dot(n,lightDir)+.17)/1.17,0.,1.);
  float reverse=max(0.,dot(n,back));
  float low=max(0.,dot(n,normalize(vec3(-.22,-.91,.54))));
  float fill=max(0.,dot(n,normalize(vec3(.55,.28,.84))));
  float hemi=n.y*.5+.5;
  vec3 ambient=mix(vec3(.131,.066,.094),vec3(.181,.187,.305),hemi);
  vec3 sun=vec3(1.0,.823,.63)*key*(.16+.86*exposureMask);
  vec3 bounce=vec3(.233,.108,.073)*low+vec3(.066,.107,.166)*fill;
  vec3 coat=base*(1.+fleck*(.63+fur*.69+velvet*.67))*(ambient+sun+bounce);
  float scatter=pow(clamp(1.0-key,0.,1.),1.8)*warmth;
  coat+=vec3(.185,.039,.013)*scatter*base.r;
  float edge=smoothstep(.02,.85,reverse);
  vec3 rim=mix(vec3(.08,.207,.396),vec3(1.,.56,.23),smoothstep(.15,.55,n.y+.16*n.x));
  float satin=pow(max(0.,dot(reflected,lightDir)),13.);
  float strip=pow(max(0.,dot(reflected,normalize(vec3(.68,.51,.51)))),22.);
  coat+=rim*(base+.23)*(.22+fresnel*1.35)*edge*(1.+fleck);
  coat+=vec3(1.,.77,.61)*satin*exposureMask*(.019+warmth*.023+lacquer*.067+fur*.08);
  coat+=vec3(.56,.79,1.)*strip*(.046+.075*lacquer);
  coat+=fresnel*(.14*base+.042)*(.67+hemi)*(.55+fur*.7+velvet*1.5);
  float gleam=pow(max(0.,dot(reflected,lightDir)),87.);
  float top=pow(max(0.,dot(reflected,back)),9.);
  vec3 horizon=mix(vec3(.50,.136,.022),vec3(.98,.70,.346),smoothstep(-.4,.4,reflected.y));
  float band=exp(-19.*abs(reflected.y+.36+.13*reflected.x));
  vec3 gold=base*(.38+.96*key)*(.54+.46*exposureMask)*horizon*1.8;
  gold+=vec3(1.,.76,.39)*(.09+band*.80+.58*fresnel+.55*edge);
  gold+=vec3(1.,.93,.74)*(1.15*satin+.52*strip+top*1.35)*exposureMask;
  vec3 result=mix(coat,gold,materialGold);
  result+=vec3(.58,.31,.16)*red*lacquer*(gleam*.92+band*.20+top*.49)*exposureMask;
  result+=vec3(1.,.72,.45)*(.23+.65*fur)*edge*fresnel*(1.+fleck);
  float diffuse=key*exposureMask;
  vec3 cel=base*mix(vec3(.22,.15,.166),vec3(1.18,.927,.688),.43*smoothstep(.14,.203,diffuse)+.57*smoothstep(.45,.562,diffuse));
  result=mix(result,cel,.29*(1.-materialGold));
  if(pelt>2.5){
    vec2 p=rest.xy+vec2(.24,.18)*rest.z;
    vec2 brow=vec2(p.y,p.x*(1.+.7*rest.y)+.018*sin(19.*p.y+5.*p.x));
    vec2 cheek=vec2(p.x,p.y-.17*abs(rest.x)+.017*sin(16.*p.x+8.*p.y));
    float sweep=smoothstep(.03,.24,abs(rest.x))*(1.-smoothstep(.01,.195,rest.y));
    float strands=mix(texture2D(fibres,brow*.76).a,texture2D(fibres,cheek*.73).a,sweep)-.5;
    float nap=texture2D(fibres,p*.37).r-.5;
    float lightFur=smoothstep(.07,.55,base.r);
    float hairs=detail*(.48*strands+.076*nap+.059*noise.r);
    result*=1.+hairs;
    vec3 silk=mix(vec3(.045,.041,.06),vec3(.113,.087,.064),lightFur);
    result+=silk*(max(0.,hairs)+.235*fresnel);
  }else if(pelt>0.){
    vec2 p=rest.xy+vec2(.23,.17)*rest.z;
    float leg=1.-smoothstep(-.56,-.11,rest.y);
    float chest=smoothstep(.19,1.02,rest.x);
    vec2 along=vec2(p.x-.24*p.y,p.y-.29*p.x-.035*sin(6.*p.x-.8));
    along.y+=chest*.17*sin(4.*p.y-2.7*p.x);
    vec2 down=vec2(p.y,p.x+.32*p.y+.024*sin(7.*p.y));
    float face=step(1.5,pelt);
    vec2 muzzle=vec2(p.x-.25*p.y,p.y+.14*p.x+.046*sin(5.*p.x-1.6*p.y));
    vec2 path=mix(along,muzzle,face);
    float strands=texture2D(fibres,path*(.55+.13*face)).a-.5;
    float wisps=texture2D(fibres,down*.55).a-.5;
    float streak=mix(strands,wisps,leg*(1.-face));
    float pile=texture2D(fibres,p*.264).r-.5;
    float hairs=streak*.525+pile*.074+noise.b*.085;
    float shade=1.+detail*hairs*(1.-.33*face);
    result=result*shade+vec3(.093,.054,.03)*detail*max(0.,hairs);
  }
  result*=1.-mix(.78,.53,kitten)*smoothstep(.72,.975,grazing);
  return min(result,vec3(.49))+.51*(1.-exp(-max(vec3(0.),result-.49)*1.96));
}
`

const cloth = `
varying vec3 rest;
uniform sampler2D fibres;
uniform float detail;
vec3 finishFabric(vec3 color,vec3 base,vec3 normal,vec3 view) {
  float wool=smoothstep(.43,.64,base.b)*smoothstep(.59,.72,base.g);
  float red=smoothstep(.32,.54,base.r)*(1.-smoothstep(.018,.074,base.g));
  vec2 uv=rest.xy+vec2(.34,.27)*rest.z;
  vec3 felt=texture2D(fibres,.51*uv).rgb-.5;
  float fuzz=texture2D(fibres,uv*.207).r-.5;
  float flecks=dot(felt,vec3(.29,.145,.16))+.095*fuzz;
  vec2 comb=vec2(rest.y+.3*rest.z,rest.x+.33*rest.z+.036*sin(8.*rest.y+4.*rest.x));
  float locks=texture2D(fibres,.515*comb).a-.5;
  float plush=.49*flecks+.36*locks;
  float edge=pow(1.-clamp(dot(normal,view),0.,1.),2.);
  float loft=(wool*.091+red*.1)*edge;
  color+=loft*(base+.055);
  color*=1.+detail*(red*flecks+wool*plush);
  return color;
}
`

function brushFibres(data, random) {
  const tones = new Float32Array(256 * 256)
  for (let i = 0; i < 5800; i++) {
    const x = random() * 256,
      y = random() * 256
    const length = 4 + random() * 14,
      width = 0.53 + random() * 1.76
    const bend = (random() - 0.5) * 3,
      slope = (random() - 0.5) * 0.51
    const value = (random() - 0.5) * 150
    for (let j = Math.floor(x); j < x + length; j++) {
      const t = (j - x) / length
      if (t < 0) continue
      const thickness = Math.sin(t * Math.PI)
      const mid = y + bend * thickness + slope * (j - x)
      const radius = 0.52 + width * thickness
      for (let k = Math.ceil(mid - radius); k < mid + radius; k++) {
        const d = (k - mid) / radius
        tones[(j & 255) + 256 * (k & 255)] += value * (1 - d * d) * thickness
      }
    }
  }
  for (let i = 0; i < tones.length; i++) data[i * 4 + 3] = Math.min(255, Math.max(0, 128 + tones[i]))
}

export function createFinish() {
  const rand = seeded(9128)
  const data = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < 256 * 256; i++) {
    const x = i % 256,
      y = Math.floor(i / 256)
    data[i * 4] = Math.floor(rand() * 256)
    data[i * 4 + 1] = Math.floor(127 + 93 * Math.sin(x * Math.PI * 0.5) * Math.cos(y * Math.PI * 0.5))
    data[i * 4 + 2] = Math.floor(rand() * 256)
  }
  brushFibres(data, rand)
  const fibre = new T.DataTexture(data, 256, 256, T.RGBAFormat)
  fibre.wrapS = fibre.wrapT = T.RepeatWrapping
  fibre.generateMipmaps = true
  fibre.minFilter = T.LinearMipmapLinearFilter
  fibre.magFilter = T.LinearFilter
  fibre.needsUpdate = true
  const detail = { value: 1 }
  function bind(shader) {
    shader.uniforms.fibres = { value: fibre }
    shader.uniforms.detail = detail
    shader.vertexShader = `varying vec3 rest;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest=position;')}`
  }
  function make(lacquer, pelt = 0) {
    const material = new T.MeshPhongMaterial({ vertexColors: true, fog: false })
    material.onBeforeCompile = (shader) => {
      bind(shader)
      shader.uniforms.lacquer = { value: lacquer }
      shader.uniforms.pelt = { value: pelt }
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <shadowmap_pars_fragment>',
          `#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n${weave}`,
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight=softFinish(diffuseColor.rgb,normal,normalize(vViewPosition),getShadowMask());\n#include <opaque_fragment>',
        )
    }
    return material
  }
  const fabric = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x241e20, shininess: 25 })
  fabric.onBeforeCompile = (shader) => {
    bind(shader)
    shader.fragmentShader =
      cloth +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight=finishFabric(outgoingLight,diffuseColor.rgb,normal,normalize(vViewPosition));\n#include <opaque_fragment>',
      )
  }
  return {
    material: make(0),
    paint: make(1),
    coat: make(0, 1),
    face: make(0, 2),
    kitten: make(0, 3),
    fabric,
    detail,
  }
}

export function lightRig(renderer, scene, key, hero) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  key.castShadow = true
  scene.add(key.target)
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 3.35
  key.shadow.bias = -0.00043
  key.shadow.normalBias = 0.018
  key.shadow.intensity = 0.93
  hero.group.traverse((obj) => {
    if (obj.isMesh && !obj.material.transparent) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
  })
  const axis = new T.Vector3(0.62, 0.85, 0.58).normalize()
  return (visible, scale, fly) => {
    hero.detail.value = 1 - 0.72 * fly
    renderer.shadowMap.autoUpdate = visible && fly < 0.89
    key.shadow.intensity = visible ? 0.93 * (1 - fly) : 0
    key.position.copy(hero.group.position).addScaledVector(axis, 14)
    key.target.position.copy(hero.group.position)
    const size = 5.28 * scale
    const lens = key.shadow.camera
    if (lens.right !== size) {
      Object.assign(lens, { left: -size, right: size, top: size, bottom: -size, near: 6, far: 22 })
      lens.updateProjectionMatrix()
    }
  }
}

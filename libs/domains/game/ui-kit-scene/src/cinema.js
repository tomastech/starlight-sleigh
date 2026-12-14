import * as T from 'three'
import { tunnel } from './turbo.js'

const vertexShader = `
varying vec2 coord;
void main(){
  coord=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`

const glow = `
uniform sampler2D frame;
uniform vec2 pixel;
varying vec2 coord;
vec3 hot(vec2 at){
  vec3 c=texture2D(frame,at).rgb;
  float l=dot(c,vec3(.29,.62,.09));
  return c*(smoothstep(.42,.91,l)*.76+smoothstep(.76,1.,c.r)*.31);
}
void main(){
  vec2 step0=1.02*pixel;
  vec3 c=hot(coord)*.28;
  c+=.18*(hot(coord+step0)+hot(coord-step0)+hot(coord+vec2(step0.x,-step0.y))+hot(coord+vec2(-step0.x,step0.y)));
  gl_FragColor=vec4(c,1.);
}`

const blur = `
uniform sampler2D source;
uniform vec2 offset;
varying vec2 coord;
void main(){
  vec3 c=texture2D(source,coord).rgb*.227027;
  c+=.316216*(texture2D(source,coord+offset*1.384615).rgb+texture2D(source,coord-offset*1.384615).rgb);
  c+=.070270*(texture2D(source,coord+offset*3.230769).rgb+texture2D(source,coord-offset*3.230769).rgb);
  gl_FragColor=vec4(c,1.);
}`

const grade = `
varying vec2 coord;
uniform sampler2D frame,lights,depthMap;
uniform vec2 pixel;
uniform vec2 clipRange;
uniform float time,dawn,idle,quality;
float getDepth(vec2 at){
  float d=texture2D(depthMap,at).x;
  return clipRange.x*clipRange.y/(clipRange.y-(clipRange.y-clipRange.x)*d);
}
float noise(vec2 p){
  return fract(52.982*((fract(dot(p,vec2(.06711056,.00583715))))));
}
${tunnel}
float obscurance(float z,vec2 slope, float rotation){
  vec2 dir=vec2(cos(rotation),sin(rotation));
  float sum=0.;
  float size=min(.023/pixel.y,35.);
  for(int i=0;i<12;i++){
    float u=(float(i)+1.)/12.;
    vec2 shift=dir*(1.6+u*u*size);
    float d=z-getDepth(coord+pixel*shift);
    float width=length(shift)*pixel.y*14.55;
    float height=d+dot(shift,slope);
    float strength=smoothstep(.03,.81,height/(width+.0001));
    float range=1.-smoothstep(.24,1.18,abs(d));
    sum+=strength*range;
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return sum/12.;
}
float stroke(float z){
  float thickness=clamp(min(.0025/pixel.y,.0021/pixel.x),1.2,4.)*mix(.48,1.,idle);
  float ink=0.;
  float edge=0.;
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<12;i++){
    float width=thickness*(1.+.14*mod(float(i),2.));
    float nearZ=getDepth(coord+pixel*dir*width);
    float diff=z-nearZ;
    float rider=smoothstep(17.2,17.8,nearZ)*(1.-smoothstep(21.3,22.25,nearZ));
    ink+=smoothstep(.59,1.24,diff)*rider;
    edge+=smoothstep(.155,.47,diff)*rider;
    dir=mat2(.866025,-.5,.5,.866025)*dir;
  }
  float line=smoothstep(.03,3.88,ink);
  return max(smoothstep(.1,4.7,edge)*.375,line*.927);
}
void main(){
  float z=getDepth(coord);
  vec2 dd=vec2(dFdx(z),dFdy(z));
  float n=noise(gl_FragCoord.xy);
  vec3 c=texture2D(frame,coord).rgb;
  if(turbo>0. && z>21.5) c=zoomTrail(c,n);
  if(z>17.9 && z<21.43 && idle>.03 && quality>.5){
    float ao=obscurance(z,clamp(dd,vec2(-.037),vec2(.037)),n*6.2831);
    c*=1.-vec3(.69,.85,.77)*ao*idle;
  }
  if(z>21.01 && z<98. && quality>.5){
    vec2 w=pixel*min(1.48,.00091/pixel.y)*(.65+.45*idle);
    vec3 softness=texture2D(frame,coord+w).rgb+texture2D(frame,coord-w).rgb;
    softness+=texture2D(frame,coord+vec2(w.x,-w.y)).rgb+texture2D(frame,coord+vec2(-w.x,w.y)).rgb;
    c=mix(c,softness*.25,.33);
  }
  vec3 bloom=texture2D(lights,coord).rgb;
  float light=dot(c,vec3(.24,.66,.10));
  float focus=1.-smoothstep(.45,1.44,abs(z-20.));
  float outside=1.-focus;
  float radius=length((coord-vec2(.5,.53))*vec2(1.08,.94));
  float vignette=1.-smoothstep(.31,.76,radius)*.33;
  c*=mix(1.,vignette,1.-dawn*.51);
  float night=1.-dawn;
  vec3 cool=vec3(.87,.981,.912);
  vec3 warm=vec3(1.14,1.03,.86);
  float warmth=clamp(smoothstep(.07,.6,light)*.75+.42*c.r,0.,1.);
  vec3 printColour=mix(cool,warm,warmth);
  c*=mix(vec3(1.),printColour,night*outside*.87);
  c+=bloom*vec3(1.0,.79,.63)*(.071+.241*outside)*(.99-.64*dawn);
  c+=vec3(.020,.010,.008)*smoothstep(.27,.79,bloom.r);
  vec3 luma=vec3(dot(c,vec3(.23,.66,.11)));
  c=mix(luma,c,.963+night*.024);
  vec3 y=linearToOutputTexel(vec4(max(c,vec3(0.)),1.)).rgb;
  y=mix(y,y*y*(3.-2.*y),vec3(.14,.155,.13));
  vec3 antique=mix(vec3(.045,.064,.072),vec3(.995,.942,.811),y);
  y=mix(y,antique,.49*night);
  float blue=smoothstep(.009,.17,y.b-y.g);
  y=mix(y,vec3(y.r*.91+y.b*.094,y.b*.834,y.b*.84),outside*blue*.92*night);
  if(dawn<.97) y=mix(y,vec3(.059,.046,.054),stroke(z)*night);
  if(turbo>0.) y=winterTunnel(y,focus);
  y+=.033*(n-.5)+.011*(noise(gl_FragCoord.xy+floor(time*11.))-.5);
  gl_FragColor=vec4(y,1.);
}`

export function createCinema(renderer, camera, field) {
  const film = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  })
  const a = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const b = a.clone()
  const scene = new T.Scene()
  const lens = new T.Camera()
  const pixel = { value: new T.Vector2() }
  const frame = { value: film.texture }
  function pass(fragmentShader, uniforms) {
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    })
  }
  const highlights = pass(glow, { frame, pixel })
  const diffusion = pass(blur, { source: { value: null }, offset: { value: new T.Vector2() } })
  const tint = pass(grade, {
    randomField: { value: field },
    turbo: { value: 0 },
    horizon: { value: 0.5 },
    frame,
    pixel,
    clipRange: { value: new T.Vector2(camera.near, camera.far) },
    depthMap: { value: film.depthTexture },
    lights: { value: a.texture },
    time: { value: 0 },
    idle: { value: 0 },
    dawn: { value: 0 },
    quality: { value: 1 },
  })
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), tint)
  plane.frustumCulled = false
  scene.add(plane)
  const size = new T.Vector2()
  function paint(shader, destination) {
    plane.material = shader
    renderer.setRenderTarget(destination)
    renderer.render(scene, lens)
  }
  function bloomPass(texture, to, x, y) {
    diffusion.uniforms.source.value = texture
    diffusion.uniforms.offset.value.set(x / a.width, y / a.height)
    paint(diffusion, to)
  }
  return (world, t, idle, dawn, dpr, turbo = 0, horizon = 0.5) => {
    renderer.getDrawingBufferSize(size)
    if (size.x !== film.width || size.y !== film.height) {
      film.setSize(size.x, size.y)
      a.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4))
      b.setSize(a.width, a.height)
      pixel.value.set(1 / size.x, 1 / size.y)
    }
    renderer.setRenderTarget(film)
    renderer.render(world, camera)
    paint(highlights, a)
    bloomPass(a.texture, b, 1.15, 0)
    bloomPass(b.texture, a, 0, 1.15)
    tint.uniforms.time.value = t
    tint.uniforms.turbo.value = turbo
    tint.uniforms.horizon.value = horizon
    tint.uniforms.idle.value = idle
    tint.uniforms.dawn.value = dawn
    tint.uniforms.quality.value = dpr > 0.78 ? 1 : 0
    paint(tint, null)
  }
}

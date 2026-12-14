import { smooth } from '@sleigh/util-math'
import { volumeNoise } from './clouds.js'
import { seeded } from './sky.js'

export const tunnel = `
uniform float turbo, horizon;
${volumeNoise}

vec3 zoomTrail(vec3 c,float dither){
  vec2 ray=coord-vec2(.66,horizon);
  float mask=smoothstep(.15,.62,length(ray*vec2(.91,1.14)));
  vec2 step0=ray*(.009*mask*turbo);
  vec3 light=vec3(0.);
  for(int i=0;i<6;i++){
    vec2 sampleAt=coord-step0*(float(i)+dither);
    vec3 streak=texture2D(frame,sampleAt).rgb;
    light+=getDepth(sampleAt)>21.5?streak:c;
  }
  return mix(c,light/6.,.73*turbo*mask);
}

vec3 winterTunnel(vec3 c,float focus){
  vec2 ray=(coord-vec2(.66,horizon))*vec2(1.48,2.1);
  vec2 aperture=(coord-vec2(.52,horizon))*vec2(1.61,2.04);
  float edge=length(aperture);
  float extent=smoothstep(.31,1.1,edge);
  float r=max(.12,length(ray));
  vec3 p=vec3(ray/r*4.06,log(r)*3.45-time*2.36);
  float warp=n3(p*.77+vec3(7.4,1.3,time*.43));
  p.xy+=.79*warp;
  float mass=n3(p);
  float grain=n3(p*2.37+1.9*mass);
  float mist=.54*mass+.25*grain+.21*warp;
  if(quality>.5) mist+=.116*(n3(p*5.2+grain)-.5);
  float roll=smoothstep(.18,.92,mist);
  float wisp=smoothstep(.453,1.03,edge+.75*(mist-.48));
  float backlight=n3(p+vec3(.11,.51,-.42));
  vec3 gray=mix(vec3(.11,.24,.37),vec3(.52,.77,.84),roll);
  gray=mix(gray,vec3(.9,.99,1.),smoothstep(.41,.84,mist+.33*(mass-backlight)));
  vec3 ice=mix(vec3(.13,.41,.54),vec3(.63,.98,.92),roll);
  float arc=smoothstep(.45,.7,edge)*(1.-smoothstep(.71,1.,edge));
  vec3 sky=mix(c*vec3(.84,.99,1.09),ice,.07+.22*extent);
  sky+=arc*vec3(.07,.17,.145)*roll;
  sky=mix(sky,gray,wisp*(.54+.38*roll));
  sky*=1.-.39*smoothstep(.84,1.33,edge);
  return mix(c,sky,turbo*(1.-.8*focus));
}
`

const random = seeded(17401)
const flakes = Array.from({ length: 570 }, (_, i) => {
  const turn = i * 2.39996323
  return {
    x: Math.cos(turn),
    y: Math.sin(turn),
    origin: random(),
    speed: 0.43 + random() * 0.52,
    size: 0.4 + random() ** 3 * 1.86,
    glow: i % 9 === 0,
    bright: i % 4 === 0,
  }
})

export function flurry(p, dot, t, w, h, strength, horizon) {
  const centerX = w * 0.66
  const centerY = h * (1 - horizon)
  const unit = Math.max(0.56, Math.min(w / 860, h / 660))
  p.save()
  p.lineCap = 'round'
  for (const snow of flakes) {
    const u = (snow.origin + t * snow.speed) % 1
    const radius = 0.035 + 0.17 * u + 0.86 * u * u * u
    const dx = snow.x * radius * w
    const dy = (snow.y + 0.035 * Math.sin(snow.origin * 73 + t * 2)) * radius * h
    const x = centerX + dx,
      y = centerY + dy
    if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue
    const alpha = strength * smooth((radius - 0.12) / 0.37) * smooth((1 - u) * 7)
    if (alpha <= 0) continue
    const width = snow.size * unit * (0.59 + 1.03 * u)
    const streak = (0.028 + snow.speed * 0.082) * (0.45 + u) * strength
    if (snow.glow) {
      dot(x, y, width * 8, alpha * 0.71, 7)
      continue
    }
    p.globalAlpha = alpha * (snow.bright ? 0.75 : 0.45)
    p.strokeStyle = snow.bright ? '#fffadf' : '#e0f8ff'
    p.lineWidth = width
    p.beginPath()
    p.moveTo(x, y)
    p.lineTo(x - dx * streak, y - dy * streak)
    p.stroke()
  }
  p.restore()
}

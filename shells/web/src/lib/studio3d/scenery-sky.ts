// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';

const vertex = `
varying vec3 point;
void main() {
  point=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;

// Noise is in world space. The export clock traces a closed path through the field.
// Fade the fine waves with distance so a receding crest cannot strobe.
const field = `
varying vec3 point;
uniform float phase, variation;
uniform vec3 sun, glow, horizon;
float hash(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise2(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float turbulence(vec2 p) {
  float x=0.;
  for(int j=0;j<5;j++){
    x+=noise2(p)*exp2(-float(j)-1.);
    p=mat2(1.7,1.17,-1.17,1.7)*p+13.;
  }
  return x;
}`;

const skyShader =
  field +
  `
uniform vec3 zenith;
void main(){
  vec3 dir=normalize(point-cameraPosition);
  float h=max(dir.y,0.), dist=length(dir-sun);
  float light=exp(-dist*4.);
  vec3 air=mix(horizon,zenith,1.-exp(-7.4*h));
  vec2 p=dir.xz/(h+.047)*1.02+variation+vec2(cos(phase),sin(phase))*.028;
  #ifdef NATURAL
  // Two cloud decks, with a displaced second sample towards the sun for
  // silver linings and shadow on the underside of the cloud bank.
  // Project billows onto a much steeper layer than the high wisps.
  // This keeps their tops rounded even just above the skyline.
  vec2 q=dir.xz*vec2(6.5,7.7)/(h+.86)+variation+vec2(cos(phase),sin(phase))*.017;
  q+=vec2(noise2(q*2.4),noise2(q*2.3+7.))*.19;
  float body=turbulence(q)+.13*turbulence(q*6.);
  float bank=smoothstep(.592,.67,body)*smoothstep(.016,.104,h);
  float shade=turbulence(q+.068*sun.xz+dir.xz*.102);
  float edge=clamp((body-shade)*4.3-.09,.0,1.);
  float veil=turbulence(p*vec2(.73,3.2)+7.2);
  vec3 haze=mix(horizon,glow,.37);
  vec3 col=mix(air,haze*1.27,smoothstep(.47,.76,veil)*.15);
  col+=glow*(.61*light+1.33*exp(-dist*15.));
  vec3 grey=mix(zenith,horizon,.54)*.73;
  vec3 silver=mix(horizon,glow,.38)*(2.25+light*2.5);
  col=mix(col,mix(grey,silver,edge),bank*.98);
  float disc=1.-smoothstep(.009,.009+max(.001,fwidth(dist)),dist);
  col+=glow*(14.*disc+2.3*exp(-dist*68.))*(1.-bank*.97);
  #else
  float body=turbulence(p*vec2(.65,1.1));
  float cloud=smoothstep(.39,.68,body)*smoothstep(.02,.19,h);
  vec3 silver=mix(horizon*1.55,zenith*.64,smoothstep(.49,.82,body));
  vec3 col=mix(air,silver,cloud*.85);
  col+=glow*(.65*light+exp(-dist*24.)*1.65+10.*(1.-smoothstep(.019,.022,dist)));
  #endif
  gl_FragColor=vec4(col,1.);
}`;

const waterShader =
  field +
  `
uniform sampler2D reflected;
uniform mat4 mirror;
uniform vec3 deep;
uniform float swell, beach, mirrorWeight;
float wave(vec2 p,float farFade){
  vec2 offset=vec2(cos(phase),sin(phase));
  float mainWave=sin(dot(p,vec2(.63,1.9))+noise2(p*.72)*3.+phase);
  float crest=noise2(p*vec2(1.15,3.3)+offset*.7);
  float ripple=noise2(p*vec2(4.3,12.)-offset)*.16+noise2(p*vec2(9.,24.)+offset)*.065;
  #ifdef NATURAL
  vec2 wind=mat2(.91,-.41,.41,.91)*p;
  float crossSea=noise2(wind*vec2(1.8,5.45)+offset*.64);
  float glitter=noise2(wind*vec2(7.,19.)+offset*.51);
  ripple+=.072*glitter+.051*noise2(wind*vec2(16.,37.)-offset);
  return mainWave*.32+crest*.74+.4*crossSea+ripple*farFade;
  #else
  return (mainWave*.42+crest+ripple*farFade);
  #endif
}
void main(){
  vec2 p=point.xz;
  vec3 eye=cameraPosition-point;
  float d=length(eye), farFade=1.-smoothstep(8.,38.,d);
  eye/=d;
  float e=.025+.0018*d;
  float h=wave(p,farFade);
  vec2 slope=vec2(h-wave(p+vec2(e,0),farFade),h-wave(p+vec2(0,e),farFade))/e;
  vec3 n=normalize(vec3(slope.x*swell,1.,slope.y*swell));
  vec4 screen=mirror*vec4(point,1.);
  vec2 uv=screen.xy/screen.w*.5+.5;
  uv+=n.xz*vec2(.055,.18)*(.32+farFade);
  vec3 image=texture2D(reflected,clamp(uv,.002,.998)).rgb;
  float fresnel=.12+.88*pow(1.-clamp(dot(n,eye),0.,1.),3.);
  vec3 base=deep*(.68+.33*h+.32*farFade);
  float shine=max(0.,dot(sun,reflect(-eye,n)));
  float coast=1.+sin(-p.y*.17)*2.8-p.y*.13-p.x;
  #ifdef NOOSA
  float depth=-p.y;
  coast=-.26-.2*depth-.0047*depth*depth+.54*sin(depth*.23)-p.x;
  #endif
  float curl=coast+.25*h+.25*sin(phase);
  float froth=(1.-smoothstep(0.,.48,abs(curl-.42)))*smoothstep(.23,.68,noise2(p*9.)+.25);
  froth+=.65*(1.-smoothstep(0.,.18,abs(curl-1.85)))*smoothstep(.46,.71,noise2(p*3.));
  base=mix(base,vec3(.06,.62,.52),beach*.74*exp(-abs(coast)*.16));
  vec3 col=mix(base,image,fresnel)+glow*(pow(shine,480.)*2.8+pow(shine,32.)*.105);
  #ifdef NATURAL
  // Shallow water transmits the colour of the bottom. Break up the
  // reflection near the foam line and broaden glints in the distance.
  float bed=turbulence(p*.39+vec2(h*.65));
  float shallows=beach*exp(-max(0.,coast-.5)*(.19+.085*bed));
  vec3 sand=mix(vec3(.12,.49,.44),vec3(.64,.61,.41),exp(-abs(coast)*.88));
  vec3 transmitted=mix(deep*.56,sand*1.24,shallows);
  transmitted*=.7+.49*bed+.18*h;
  float gloss=mix(210.,1270.,farFade);
  float streak=pow(shine,gloss)*(1.93+farFade*4.6)+pow(shine,86.)*.19;
  col=mix(transmitted,image,.065+.91*pow(1.-clamp(dot(n,eye),0.,1.),4.));
  col+=glow*streak;
  float lace=turbulence(p*vec2(4.6,3.5)+h*.75);
  float wash=curl+.58*(bed-.52)+.66*(lace-.48);
  froth=(1.-smoothstep(.045,.67,abs(wash-.44)))*smoothstep(.28,.62,lace);
  froth+=.69*(1.-smoothstep(.0,.35,abs(wash-2.14)))*smoothstep(.46,.63,lace+.23*bed);
  #endif
  col=mix(col,image,mirrorWeight);
  #ifdef BRISBANE
  // Intersect the ray to the sun with the bridge deck. The water shader
  // is independent of Three's shadow map and needs this shadow explicitly.
  vec2 above=p+sun.xz*(3.25/sun.y);
  float beam=abs(above.y+15.8+.56*above.x);
  float cover=(1.-smoothstep(.66,1.02,beam))*(1.-smoothstep(20.8,21.,abs(above.x)));
  col*=1.-.38*cover;
  // The two hulls leave a broken fan of foam behind the ferry.
  vec2 aft=vec2(-2.63,-7.8)-p;
  float trail=abs(aft.y)-.24;
  float dist=abs(trail-.29*aft.x-.095*(h-.5));
  float spread=.105+.046*max(0.,aft.x);
  float wake=1.-smoothstep(0.,spread,dist);
  wake+=.52*(1.-smoothstep(.0,.38+.12*max(aft.x,0.),abs(trail)));
  wake*=smoothstep(-.57,1.,aft.x)*(1.-smoothstep(1.,8.,aft.x));
  col=mix(col,vec3(1.1,1.26,1.31),wake*(.11+.49*noise2(p*8.+h)));
  #endif
  col=mix(col,horizon,smoothstep(35.,215.,d)*.79);
  col=mix(col,vec3(1.4,1.58,1.55),clamp(froth*beach,0.,1.)*.9);
  gl_FragColor=vec4(col,1.);
}`;

export function atmosphere(
  light: 'gold' | 'blue' | 'day',
  seed: number,
  kind: string,
  natural: boolean
) {
  const day = light === 'day',
    blue = light === 'blue',
    jungle = kind === 'jungle';
  const city = kind === 'city',
    still = kind === 'everglades',
    river = kind === 'river';
  const sun =
    city && !blue
      ? new THREE.Vector3(day ? -0.81 : 1, day ? 0.98 : 0.38, day ? 0.57 : 0.32).normalize()
      : new THREE.Vector3(-0.29, day ? 0.49 : blue ? 0.17 : 0.112, -1).normalize();
  const horizon = new THREE.Color(blue ? 0xb481a7 : day ? 0xa1c9ee : city ? 0xffcc94 : 0xffaf70);
  const shared = {
    horizon: { value: horizon },
    sun: { value: sun },
    phase: { value: 0 },
    variation: { value: seed * 0.37 + (river ? 4 : still ? 2 : kind === 'noosa' ? 7 : 0) },
    glow: {
      value: new THREE.Color(blue ? 0xadcaff : day ? 0xfffaeb : 0xffac54),
    },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(440, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        zenith: {
          value: new THREE.Color(blue ? 0x151739 : day ? 0x1752aa : 0x386fac),
        },
      },
      vertexShader: vertex,
      defines: natural ? { NATURAL: 1 } : {},
      fragmentShader: skyShader,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  sky.renderOrder = -10;
  const reflection = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
  });
  const mirror = new THREE.Matrix4();
  const ocean = kind === 'ocean';
  // A compressed grid puts most of the displacement near the observer.
  const plane = new THREE.PlaneGeometry(600, 600, ocean ? 164 : 1, ocean ? 164 : 1);
  if (ocean) {
    const pos = plane.getAttribute('position');
    const warp = (v: number) => v * (0.095 + 0.905 * (v / 300) ** 2);
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, warp(pos.getX(i)), warp(pos.getY(i)), 0);
  }
  const water = new THREE.Mesh(
    plane,
    new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        mirror: { value: mirror },
        reflected: { value: reflection.texture },
        swell: {
          value:
            kind === 'ocean'
              ? 0.073
              : still
                ? 0.0028
                : city
                  ? 0.046
                  : river
                    ? 0.025
                    : jungle
                      ? 0.018
                      : 0.036,
        },
        beach: { value: kind === 'beach' || kind === 'noosa' ? 1 : 0 },
        mirrorWeight: { value: still ? 0.79 : city ? 0.085 : river ? 0.14 : 0 },
        deep: {
          value: new THREE.Color(
            still
              ? 0x361d0c
              : river
                ? 0x236878
                : jungle
                  ? 0x12574e
                  : city
                    ? blue
                      ? 0x153555
                      : 0x646449
                    : kind === 'noosa'
                      ? 0x008997
                      : 0x006b86
          ),
        },
      },
      vertexShader: ocean
        ? 'uniform float phase;\n' +
          vertex.replace(
            '  gl_Position=',
            `
      point.y+=.16*sin(point.z*1.4+point.x*.39+phase)+.084*cos(point.x*1.1-point.z*.8+2.*phase);
      gl_Position=`
          )
        : vertex,
      defines: {
        ...(natural ? { NATURAL: 1 } : {}),
        ...(kind === 'noosa' ? { NOOSA: 1 } : {}),
        ...(city && !blue ? { BRISBANE: 1 } : {}),
      },
      fragmentShader: waterShader,
    })
  );
  water.rotation.x = -Math.PI / 2;
  return { sun, sky, water, horizon, phase: shared.phase, mirror, reflection };
}

// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { oceanSpectrum, oceanVertex, oceanFragment } from './scenery-ocean.ts';
import { weather } from './scenery-weather.ts';
import { shoreline } from './scenery-coast.ts';
import {
  isOldTown,
  isCoast,
  isBrisbane,
  isHighland,
  isHarbour,
  isRoom,
  type Landscape,
} from './scenery-views.ts';

const vertex = `
varying vec3 point;
void main() {
  point=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;

// Noise is in world space. The export clock traces a closed path through the field.
// Fade the fine waves with distance so a receding crest cannot strobe.
export const field = `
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

const skyColour = `
uniform vec3 zenith;
vec3 skyColour(vec3 dir){
  float h=max(dir.y,0.), dist=length(dir-sun);
  float light=exp(-dist*3.6);
  float mie=pow(max(0.,dot(dir,sun)),8.);
  float anti=pow(max(0.,dot(dir,-sun)),3.)*exp(-abs(h-.09)*14.);
  vec3 air=mix(horizon,zenith,1.-exp(-6.2*h));
  // Subtle optical scattering band along the horizon and anti-solar blush.
  air+=glow*(.18*mie*exp(-h*4.5));
  #ifdef TWILIGHT
    air=mix(air,horizon*vec3(1.09,.82,.95),anti*.42);
  #endif
  #ifdef NIGHT
    // Pinpoint round stars with random sub-cell jitter above the horizon haze.
    vec2 sg=(dir.xz/(h+.28))*130.;
    vec2 sc=floor(sg);
    vec2 jitter=(vec2(hash(sc+1.7),hash(sc+5.3))-.5)*.62;
    float dStar=length(fract(sg)-.5-jitter);
    float mag=hash(sc+3.1);
    float twinkle=step(.9935,mag)*smoothstep(.15,.018,dStar)*smoothstep(.10,.36,h);
    air+=vec3(.82,.88,1.)*twinkle*(.52+.48*sin(phase+mag*53.))*(mag-.9935)*150.;
  #endif
  vec2 p=dir.xz/(h+.047)*1.02+variation+vec2(cos(phase),sin(phase))*.028;
  #ifdef NATURAL
  #ifdef OVERCAST
    // Soft luminous stratus ceiling with gentle breaks, no harsh cumulus blobs.
    vec2 ov=dir.xz*2.6/(h+.46)+variation+vec2(cos(phase),sin(phase))*.014;
    float sheet=turbulence(ov)+.18*turbulence(ov*3.1);
    float tex=smoothstep(.26,.78,sheet);
    vec3 col=mix(horizon*1.04,mix(zenith,horizon,.58)*(0.76+0.34*tex),smoothstep(.0,.18,h));
    col+=glow*(.24*light*(1.-tex*.55));
  #else
  // Perspective-flattened cumulus deck so clouds recede naturally to the horizon
  // rather than hovering as large round blobs straight above the skyline.
  vec2 q=dir.xz*vec2(3.1,3.5)/(h+.36)+variation+vec2(cos(phase),sin(phase))*.016;
  q+=vec2(noise2(q*1.9),noise2(q*1.85+7.))*.24;
  float body=turbulence(q)+.16*turbulence(q*4.4);
  float horizonFade=smoothstep(.022,.16,h);
  float coverage=smoothstep(.545,.72,body)*horizonFade;
  float shade=turbulence(q+.082*sun.xz+dir.xz*.06);
  float rim=clamp((body-shade)*3.8+.16,.0,1.);
  // Wind-sheared high cirrus veil.
  vec2 high=dir.xz/(.22+h)*2.15;
  high=mat2(.9,.435,-.435,.9)*high+variation+.036*vec2(cos(phase),sin(phase));
  high.y+=noise2(high*.77)*.42+.16*noise2(high*2.1);
  float veil=turbulence(high*vec2(.95,3.35)+7.2);
  vec3 haze=mix(horizon,glow,.36);
  vec3 col=mix(air,haze*1.18,smoothstep(.45,.82,veil)*.34*smoothstep(.04,.30,h));
  col+=glow*(.48*light+1.05*exp(-dist*16.));
  vec3 belly=mix(zenith,horizon,.62)*.64;
  vec3 crown=mix(horizon,glow,.48)*(1.55+light*1.9);
  #ifdef NIGHT
    belly*=.34; crown*=.46;
  #endif
  col=mix(col,mix(belly,crown,rim),coverage*.92);
  float disc=1.-smoothstep(.0085,.0085+max(.001,fwidth(dist)),dist);
  col+=glow*(10.*disc+1.8*exp(-dist*64.))*(1.-coverage*.96);
  #endif
  #else
  float body=turbulence(p*vec2(.65,1.1));
  float cloud=smoothstep(.39,.68,body)*smoothstep(.02,.19,h);
  vec3 silver=mix(horizon*1.55,zenith*.64,smoothstep(.49,.82,body));
  vec3 col=mix(air,silver,cloud*.85);
  col+=glow*(.65*light+exp(-dist*24.)*1.65+10.*(1.-smoothstep(.019,.022,dist)));
  #endif
  #ifdef STORM
    vec2 sp=dir.xz*3.1/(h+.32)+variation+.048*vec2(cos(phase),sin(phase));
    float deck=turbulence(sp)+.22*turbulence(sp*3.4);
    vec3 dark=mix(horizon*.56,zenith*.40,smoothstep(.30,.72,deck));
    vec3 breakLight=mix(horizon*.96,glow*.88,.35);
    col=mix(col,mix(dark,breakLight,smoothstep(.76,.32,deck)*.42),smoothstep(.04,.16,h)*.86);
    col=mix(horizon*.88,col,smoothstep(.0,.09,h));
  #endif
  return col;
}`;

const skyShader =
  field +
  skyColour +
  `
void main(){gl_FragColor=vec4(skyColour(normalize(point-cameraPosition)),1.);}`;

// Wave directions, wavelengths and integer cycle counts are shared by
// displacement and normals. Shorter waves pass through the long swell.
// A crest compresses laterally before it breaks into streaks of foam.
const waves = `
uniform float amplitude;
varying vec3 swellNormal;
varying float compression;
void waveBand(vec2 k, float a, float cycles, vec2 p, inout vec3 pos, inout vec2 gradient, inout float peak) {
  float theta=dot(p,k)-cycles*phase+variation;
  float c=cos(theta), s=sin(theta);
  pos.y+=a*s;
  pos.xz+=normalize(k)*a*c*.65;
  gradient+=a*k*c;
  peak+=a*s*length(k);
}`;
const seaVertex =
  'uniform float phase, variation;\n' +
  waves +
  vertex.replace(
    '  gl_Position=',
    `
  vec2 p=point.xz, gradient=vec2(0.);
  vec3 pos=vec3(0.);
  float peak=0.;
  waveBand(vec2(.24,.63),.54,1.,p,pos,gradient,peak);
  waveBand(vec2(-.64,.89),.27,2.,p,pos,gradient,peak);
  waveBand(vec2(.54,1.57),.11,3.,p,pos,gradient,peak);
  waveBand(vec2(-1.65,1.1),.07,3.,p,pos,gradient,peak);
  waveBand(vec2(1.2,3.51),.033,4.,p,pos,gradient,peak);
  point+=pos*amplitude;
  compression=peak;
  swellNormal=vec3(-gradient.x*amplitude,1.-.64*peak*amplitude,-gradient.y*amplitude);
  gl_Position=`
  );

// Displace the shore mesh as each breaker reaches the sand. The water
// intersects the beach higher on the run-up and recedes with the foam.
const surfVertex =
  'uniform float phase,surf;uniform vec4 shore;\n' +
  vertex.replace(
    '  gl_Position=',
    `
  float depth=-point.z;
  float dist=shore.x+shore.y*depth+shore.z*depth*depth+shore.w*sin(depth*.23)-point.x;
  #ifdef SUNSHINE
    dist+=2.*point.x;
  #endif
  float crest=2.35*dist+phase*2.+1.35+.67*sin(depth*.48+phase)+.27*sin(depth*1.7-phase);
  float roll=.062*cos(crest)+.044*pow(.5+.5*cos(crest),5.);
  float rise=.025+.049*sin(phase+depth*.33)+.017*cos(depth*1.72-phase);
  point.y=surf*mix(rise,roll,smoothstep(0.,1.25,dist))*(1.-smoothstep(5.,14.,dist));
  gl_Position=`
  );
const waterShader =
  field +
  skyColour +
  waves +
  `
uniform sampler2D reflected;
uniform mat4 mirror;
uniform vec3 deep;
uniform float swell, beach, mirrorWeight, surf;
uniform vec4 shore;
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
  #ifdef STORM
  // Sharper wind-driven open ocean with directional foam streaks and deep
  // North-Atlantic slate-teal scatter dissolving cleanly into horizon haze.
  float chop=noise2(p*vec2(3.6,7.1)+vec2(cos(phase),sin(phase))*.55)*.16+noise2(p*vec2(8.3,16.5)-vec2(sin(phase),cos(phase))*.4)*.07;
  n=normalize(swellNormal+vec3(n.x+chop*.22,0.,n.z-chop*.16)*(.52+.32*farFade));
  vec3 ray=reflect(-eye,n);
  vec3 env=skyColour(vec3(ray.x,max(.001,abs(ray.y)),ray.z));
  float fres=.028+.972*pow(1.-max(0.,dot(n,eye)),4.5);
  float through=smoothstep(-.25,1.15,point.y)*(.36+.64*max(0.,dot(-eye,sun)));
  vec3 foamLight=horizon*.78+glow*.24;
  vec3 body=mix(vec3(.004,.022,.036),vec3(.012,.145,.152),through);
  vec3 sea=mix(body*(.55+.45*horizon),env,fres*.88);
  float sparkle=pow(max(0.,dot(ray,sun)),280.);
  sea+=glow*sparkle*1.45;
  vec2 wind=mat2(.94,-.34,.34,.94)*p;
  float lace=turbulence(wind*vec2(3.8,9.6)+vec2(h*.5,sin(phase)*.35));
  float streak=noise2(wind*vec2(1.9,14.2)+cos(phase)*.28);
  float fineBubbles=noise2(wind*21.+lace*2.1);
  float crestLine=smoothstep(.46,.82,compression*1.12+(lace-.48)*.72);
  float windLace=smoothstep(.54,.84,lace*.58+streak*.32+fineBubbles*.18+.32*compression)*smoothstep(.12,.68,compression+.18);
  float foamAmt=clamp(crestLine*.74+windLace*.42,0.,1.);
  foamAmt*=.58+.42*fineBubbles;
  sea=mix(sea,foamLight*(.66+.38*lace),foamAmt*.84);
  gl_FragColor=vec4(mix(sea,horizon*.88,1.-exp(-.00024*d*d-.006*d)),1.);
  return;
  #else
  #ifdef SWELL
  n=normalize(swellNormal+vec3(n.x,0.,n.z));
  #endif
  vec4 screen=mirror*vec4(point,1.);
  vec2 uv=screen.xy/screen.w*.5+.5;
  uv+=n.xz*vec2(.055,.18)*(.32+farFade);
  vec3 image=texture2D(reflected,clamp(uv,.002,.998)).rgb;
  float fresnel=.12+.88*pow(1.-clamp(dot(n,eye),0.,1.),3.);
  vec3 base=deep*(.68+.33*h+.32*farFade);
  float shine=max(0.,dot(sun,reflect(-eye,n)));
  float depth=-p.y;
  float coast=shore.x+shore.y*depth+shore.z*depth*depth+shore.w*sin(depth*(shore.w>2.? .17:.23))-p.x;
  #ifdef SUNSHINE
    coast+=2.*p.x;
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
  if(surf>0.){
    float breakLine=2.35*coast+phase*2.+bed*3.+lace*1.08+sin(coast*.96+p.y*.4+phase)+1.5*noise2(p*.25);
    float band=pow(.5+.5*cos(breakLine),8.)*exp(-.27*max(0.,coast));
    float crest=smoothstep(.39,.61,lace+.15*h)*band;
    froth+=surf*(crest+.18*band);
    col+=surf*band*.11;
    #ifdef BREAKERS
      float runup=coast+point.y*(surf>1.?9.17:6.29);
      float front=1.-smoothstep(.04,.59,abs(runup+.19*(h-.5)+.48*(lace-.43)));
      float bubbles=noise2(p*24.+h*.31);
      float laceEdge=smoothstep(.29,.64,lace*.78+bubbles*.22+.18*front);
      froth=froth*.43+front*laceEdge+.38*smoothstep(.026,.091,point.y)*laceEdge;
      col+=vec3(.025,.13,.119)*exp(-.24*abs(coast-2.4))*(1.-fresnel);
    #endif
  }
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
  float shoreFeather=beach>0.?smoothstep(-.18,.48,coast+.26*h):1.;
  col=mix(col,mix(horizon*.96,vec3(1.16,1.20,1.18),.66),clamp(froth*beach*shoreFeather,0.,1.)*.74);
  float edgeAlpha=beach>0.?smoothstep(-.02,.62,coast+.16*(noise2(p*2.3)-.5)):1.;
  gl_FragColor=vec4(col,edgeAlpha);
  #endif
}`;

export function atmosphere(
  light: 'day' | 'overcast' | 'dawn' | 'gold' | 'blue' | 'night',
  seed: number,
  kind: Landscape,
  natural: boolean,
  relief: number
) {
  const day = light === 'day',
    overcast = light === 'overcast',
    dawn = light === 'dawn',
    blue = light === 'blue',
    night = light === 'night',
    low = dawn || light === 'gold',
    twilight = blue || low,
    jungle = kind === 'jungle';
  const city = isBrisbane(kind) || kind === 'wynnum' || kind === 'moreton-bay',
    urban = city || kind === 'berlaymont' || kind === 'linuxcaffe' || kind === 'calgary',
    still = kind === 'everglades' || kind === 'austria' || kind === 'cradle',
    river = kind === 'river';
  const elev = day ? 0.85 : overcast ? 0.72 : dawn ? 0.16 : light === 'gold' ? 0.30 : blue ? 0.17 : 0.24;
  const sun = isRoom(kind)
    ? new THREE.Vector3(
        kind === 'data-centre' ? 0.42 : kind === 'office' ? -0.9 : -1,
        elev * (day || overcast ? 0.44 : 0.66),
        kind === 'data-centre' ? -1 : kind === 'office' ? -0.52 : kind === 'boardroom' ? -0.2 : 0.24
      ).normalize()
    : kind === 'main-beach' && (day || overcast)
      ? new THREE.Vector3(0.79, overcast ? 1.05 : 1.16, -0.37).normalize()
      : kind === 'linuxcaffe'
        ? new THREE.Vector3(0.56, elev * 0.95, 0.78).normalize()
        : kind === 'calgary'
          ? new THREE.Vector3(-0.78, elev * 0.78, 0.36).normalize()
          : isOldTown(kind) || kind === 'paddington' || kind === 'red-hill' || kind === 'andalusia'
        ? new THREE.Vector3(0.91, elev, 0.58).normalize()
        : kind === 'algarve'
          ? new THREE.Vector3(0.83, elev * 0.82, 0.54).normalize()
          : kind === 'berlaymont'
            ? new THREE.Vector3(-0.72, elev * 0.95, 0.62).normalize()
          : kind === 'timpanogos'
            ? new THREE.Vector3(0.8, elev * (day || overcast ? 0.95 : 0.9), 0.46).normalize()
          : isHighland(kind)
            ? new THREE.Vector3(-0.86, elev * 0.86, 0.11).normalize()
            : isHarbour(kind)
              ? new THREE.Vector3(-0.91, elev * 0.9, 0.26).normalize()
              : city && !blue && !night
                ? new THREE.Vector3(
                    day || overcast ? -0.81 : 1,
                    day || overcast ? 0.98 : dawn ? 0.22 : 0.38,
                    day || overcast ? 0.57 : 0.32
                  ).normalize()
                : new THREE.Vector3(-0.29, day ? 0.49 : overcast ? 0.68 : dawn ? 0.095 : night ? 0.26 : blue ? 0.17 : 0.112, -1).normalize();
  const horizon = new THREE.Color(
    night
      ? urban || isHarbour(kind)
        ? 0x262843
        : 0x162238
      : overcast
        ? 0xcbd4dd
        : dawn
          ? 0xf2b9a5
          : blue
            ? 0xa47da3
            : day
              ? 0xb4d1ea
              : city
                ? 0xffc68f
                : 0xffa86a
  );
  const offset =
    [
      'southbank',
      'riverside',
      'wynnum',
      'moreton-bay',
      'hong-kong',
      'guangzhou',
      'linuxcaffe',
      'calgary',
      'london',
      'prague',
      'nuremberg',
      'red-hill',
      'paddington',
      'stuart',
      'mindil',
      'nightcliff',
      'sunshine',
      'andalusia',
      'austria',
      'cradle',
      'algarve',
      'berlaymont',
      'timpanogos',
    ].indexOf(kind) + 1;
  const shared = {
    horizon: { value: horizon },
    sun: { value: sun },
    phase: { value: 0 },
    variation: {
      value:
        (kind === 'glacier' ? 2.75 : isHighland(kind) ? 1.49 : 0) +
        seed * 0.37 +
        offset * 1.37 +
        (river ? 4 : still ? 2 : kind === 'noosa' ? 7 : 0),
    },
    glow: {
      value: new THREE.Color(
        night ? 0xa5beee : overcast ? 0xe7edf2 : dawn ? 0xffc288 : blue ? 0xadcaff : day ? 0xfff8e8 : 0xffaa56
      ),
    },
  };
  const storm = kind === 'swell';
  const spectrum = kind === 'aerial' ? oceanSpectrum(seed, relief) : undefined;
  const ocean = kind === 'ocean' || storm || !!spectrum;
  const breaking = natural && (kind === 'main-beach' || kind === 'sunshine');
  const divisions = spectrum ? 256 : storm ? 274 : breaking ? 232 : ocean ? 164 : 1;
  const zenith = {
    value: new THREE.Color(
      night
        ? 0x050918
        : overcast
          ? 0x7d8f9f
          : dawn
            ? 0x45608f
            : blue
              ? 0x161a3c
              : day
                ? storm
                  ? 0x354d63
                  : 0x1d58a8
                : 0x315f98
    ),
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(440, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        zenith,
      },
      vertexShader: vertex,
      defines: {
        ...(natural ? { NATURAL: 1 } : {}),
        ...(storm ? { STORM: 1 } : {}),
        ...(overcast ? { OVERCAST: 1 } : {}),
        ...(twilight ? { TWILIGHT: 1 } : {}),
        ...(night ? { NIGHT: 1 } : {}),
      },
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

  // A compressed grid puts most of the displacement near the observer.
  const plane = new THREE.PlaneGeometry(600, 600, divisions, divisions);
  if (ocean || breaking) {
    const pos = plane.getAttribute('position');
    const warp = (v: number) =>
      spectrum
        ? v * (0.145 + 5.855 * (v / 300) ** 6)
        : storm || breaking
          ? v * (0.044 + 0.956 * (v / 300) ** 4)
          : v * (0.095 + 0.905 * (v / 300) ** 2);
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, warp(pos.getX(i)), warp(pos.getY(i)), 0);
  }
  const water = new THREE.Mesh(
    plane,
    new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        zenith,
        ...spectrum?.uniforms,
        amplitude: { value: storm ? 0.45 + 0.53 * relief : 0.24 },
        mirror: { value: mirror },
        reflected: { value: reflection.texture },
        swell: {
          value: ocean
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
        shore: { value: shoreline(kind) },
        surf: {
          value:
            kind === 'sunshine'
              ? 1.82
              : kind === 'main-beach'
                ? 0.46
                : kind === 'noosa' || kind === 'beach'
                  ? 0.34
                  : 0,
        },
        beach: { value: isCoast(kind) || kind === 'beach' || kind === 'noosa' ? 1 : 0 },
        mirrorWeight: {
          value: isHighland(kind) ? 0.28 : still ? 0.79 : kind === 'wynnum' || kind === 'moreton-bay' ? 0.24 : city ? 0.085 : river ? 0.14 : 0,
        },
        deep: {
          value: new THREE.Color(
            isOldTown(kind)
              ? 0x344945
              : isHighland(kind)
                ? kind === 'cradle'
                  ? 0x123432
                  : 0x007c83
                : still
                  ? 0x361d0c
                  : river
                    ? 0x236878
                    : jungle
                      ? 0x12574e
                      : kind === 'wynnum' || kind === 'moreton-bay'
                        ? blue || night
                          ? 0x123956
                          : 0x0c788a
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
      transparent: !ocean && (isCoast(kind) || kind === 'beach' || kind === 'noosa'),
      vertexShader: spectrum ? oceanVertex : ocean ? seaVertex : breaking ? surfVertex : vertex,
      defines: {
        ...(storm ? { STORM: 1 } : ocean ? { SWELL: 1 } : {}),
        ...(natural ? { NATURAL: 1 } : {}),
        ...(overcast ? { OVERCAST: 1 } : {}),
        ...(twilight ? { TWILIGHT: 1 } : {}),
        ...(night ? { NIGHT: 1 } : {}),
        ...(kind === 'sunshine' ? { SUNSHINE: 1 } : {}),
        ...(breaking ? { BREAKERS: 1 } : {}),
        ...(kind === 'city' && !blue && !night ? { BRISBANE: 1 } : {}),
      },
      fragmentShader: spectrum ? field + oceanFragment : waterShader,
    })
  );
  water.rotation.x = -Math.PI / 2;
  const banks =
    natural &&
    (isHighland(kind) ||
      spectrum ||
      storm ||
      kind === 'main-beach' ||
      kind === 'sunshine' ||
      kind === 'ocean')
      ? weather(kind, seed, relief, shared, field)
      : undefined;
  return { banks, spectrum, sun, sky, water, horizon, phase: shared.phase, mirror, reflection };
}

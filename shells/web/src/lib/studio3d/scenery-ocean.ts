// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import { fft } from '../fft.ts';
import { sceneryRandom } from './scenery-batch.ts';

const tau = 2 * Math.PI;
const pack = (value: number) => Math.round(Math.min(255, Math.max(0, 127.5 + 127.5 * value)));

// One periodic patch of wind waves. Evolve the complex travelling waves,
// then take the real part of the inverse transform. This supplies the
// conjugate travelling in the opposite direction without a second buffer.
function band(
  random: () => number,
  n: number,
  span: number,
  rms: number,
  peak: number,
  angle: number
) {
  const size = n * n,
    mask = n - 1;
  const real = new Float64Array(size),
    imag = new Float64Array(size);
  const a = new Float64Array(size),
    b = new Float64Array(size);
  const turns = new Uint8Array(size);
  const step = span / n,
    windX = Math.sin(angle),
    windZ = Math.cos(angle);
  let energy = 0,
    curvature = 0,
    maxTurn = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i < n / 2 ? i : i - n,
        z = j < n / 2 ? j : j - n;
      const k = j * n + i,
        radius = Math.hypot(x, z);
      if (radius < 2 || radius > n * 0.37) continue;
      const along = (windX * x + windZ * z) / radius;
      const direction = (0.12 + 0.88 * along ** 4) * (along > 0 ? 1 : 0.19);
      const magnitude =
        (Math.sqrt(-Math.log(1 - random()) * direction) * Math.exp(-0.68 * (peak / radius) ** 2)) /
        (radius * radius);
      const theta = random() * tau;
      a[k] = magnitude * Math.cos(theta);
      b[k] = magnitude * Math.sin(theta);
      energy += magnitude * magnitude;
      const laplace = 4 - 2 * (Math.cos((tau * x) / n) + Math.cos((tau * z) / n));
      curvature += (magnitude * laplace) ** 2;
      // Deep water dispersion, snapped to whole periods per clip.
      turns[k] = Math.max(1, Math.round(5 * Math.sqrt((9.81 * radius) / (span * tau))));
      maxTurn = Math.max(maxTurn, turns[k]!);
    }
  const gain = rms * Math.sqrt(2 / energy),
    bend = rms * Math.sqrt(curvature / energy);
  const cos = new Float64Array(maxTurn + 1),
    sin = new Float64Array(maxTurn + 1);
  const lineReal = new Float64Array(n),
    lineImag = new Float64Array(n);
  function transform(offset: number, stride: number) {
    for (let i = 0; i < n; i++) {
      lineReal[i] = real[offset + i * stride]!;
      lineImag[i] = imag[offset + i * stride]!;
    }
    fft(lineReal, lineImag, true);
    for (let i = 0; i < n; i++) {
      real[offset + i * stride] = lineReal[i]!;
      imag[offset + i * stride] = lineImag[i]!;
    }
  }
  const pixels = new Uint8Array(size * 4);
  const texture = new THREE.DataTexture(pixels, n, n);
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  function update(t: number) {
    for (let i = 0; i <= maxTurn; i++) {
      cos[i] = gain * Math.cos(i * t);
      sin[i] = gain * Math.sin(i * t);
    }
    for (let k = 0; k < size; k++) {
      const c = cos[turns[k]!]!,
        s = sin[turns[k]!]!;
      real[k] = a[k]! * c + b[k]! * s;
      imag[k] = b[k]! * c - a[k]! * s;
    }
    for (let i = 0; i < n; i++) transform(i * n, 1);
    for (let i = 0; i < n; i++) transform(i, n);
    // Periodic neighbours keep the slopes and the foam continuous across
    // tile boundaries. Mipmaps integrate unresolved ripples in the distance.
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i,
          h = real[k]!;
        const l = real[j * n + ((i - 1) & mask)]!,
          r = real[j * n + ((i + 1) & mask)]!;
        const u = real[((j - 1) & mask) * n + i]!,
          d = real[((j + 1) & mask) * n + i]!;
        pixels[4 * k] = pack(h / (4 * rms));
        pixels[4 * k + 1] = pack((r - l) / (2 * step * 0.72));
        pixels[4 * k + 2] = pack((d - u) / (2 * step * 0.72));
        pixels[4 * k + 3] = pack((4 * h - l - r - u - d) / (4 * bend));
      }
    texture.needsUpdate = true;
  }
  return { texture, update, scale: new THREE.Vector2(1 / span, 4 * rms) };
}

export function oceanSpectrum(seed: number, relief: number) {
  const random = sceneryRandom(seed);
  const swell = band(random, 128, 163, 0.58, 6, 0.64);
  const chop = band(random, 128, 29, 0.075, 6, -0.39);
  const ripple = band(random, 64, 4.7, 0.009, 5, -0.22);
  const bands = [swell, chop, ripple];
  const uniforms = {
    longSea: { value: swell.texture },
    shortSea: { value: chop.texture },
    capillary: { value: ripple.texture },
    largeScale: { value: swell.scale },
    smallScale: { value: chop.scale },
    fineScale: { value: ripple.scale },
    strength: { value: relief },
    mist: { value: 0 },
  };
  let last = NaN;
  return {
    uniforms,
    update(phase: number, haze: number) {
      uniforms.mist.value = haze;
      if (phase === last) return;
      for (const layer of bands) layer.update(phase);
      last = phase;
    },
    dispose() {
      for (const layer of bands) layer.texture.dispose();
    },
  };
}

const oceanField = `
varying vec2 rest;
uniform sampler2D longSea, shortSea, capillary;
uniform vec2 largeScale, smallScale, fineScale;
uniform float strength, mist;
`;
export const oceanVertex =
  oceanField +
  `
varying vec3 point;
void main(){
  point=(modelMatrix*vec4(position,1.)).xyz;
  rest=point.xz+cameraPosition.xz;
  vec4 a=texture2D(longSea,rest*largeScale.x)*2.-1.;
  vec4 b=texture2D(shortSea,rest*smallScale.x)*2.-1.;
  float range=length(point.xz);
  float gain=strength*(1.-smoothstep(155.,370.,range));
  float detail=1.-smoothstep(19.,68.,range);
  point.y=(a.r*largeScale.y+b.r*smallScale.y*detail)*gain;
  point.xz=rest-(a.gb*1.18+b.gb*.21*detail)*gain;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;

export const oceanFragment =
  oceanField +
  `
uniform vec3 zenith;
void main(){
  vec3 eye=normalize(cameraPosition-point);
  float range=length(cameraPosition-point);
  vec4 a=texture2D(longSea,rest*largeScale.x)*2.-1.;
  vec4 b=texture2D(shortSea,rest*smallScale.x)*2.-1.;
  vec4 c=texture2D(capillary,rest*fineScale.x)*2.-1.;
  vec2 fine=texture2D(capillary,mat2(.87,.5,-.5,.87)*rest*fineScale.x*2.39).gb*2.-1.;
  float compression=dot(vec3(a.a,b.a,c.a),vec3(.89,.65,.21));
  vec2 slope=(a.gb+b.gb+c.gb+fine*.5)*.72*strength;
  vec3 n=normalize(vec3(-slope.x,max(.52,1.-.61*compression),-slope.y));
  float facing=max(.01,dot(n,eye));
  float fresnel=.021+.979*pow(1.-min(1.,facing),5.);
  // Long glancing rays hit another facet before they see the sky.
  float grazing=smoothstep(.05,.31,eye.y);
  fresnel*=.65+.35*grazing;
  vec3 ray=reflect(-eye,n);
  vec3 sky=mix(horizon,zenith,1.-exp(-5.*max(0.,ray.y)));
  sky+=glow*.48*exp(-length(ray-sun)*3.8);
  float sunlit=max(0.,dot(n,sun));
  float height=a.r+.38*b.r;
  // Shorter light paths through the crowns reveal more turquoise.
  float scatter=clamp(.21+.65*height+.35*compression+.55*sunlit,.02,1.);
  vec3 water=mix(vec3(.001,.019,.043),vec3(.004,.155,.189),scatter*scatter);
  water*=.19+.81*smoothstep(.01,.52,sun.y);
  vec3 col=mix(water,sky,fresnel);
  vec2 towardsSun=normalize(sun.xz);
  float occluder=texture2D(longSea,(rest+towardsSun*4.2)*largeScale.x).r*2.-1.;
  float clearance=(occluder-a.r)*largeScale.y*strength-4.2*sun.y;
  float visibility=1.-smoothstep(-.55,.6,clearance);
  #ifdef NATURAL
    // Project wind-blown patches of shade onto the swell. Keep the
    // reflected skylight in the shadow, but soften the sun glints.
    vec2 wind=vec2(cos(phase),sin(phase));
    vec2 projected=(point.xz+sun.xz*(49.-point.y)/sun.y)*.014+variation;
    float cover=turbulence(projected+.1*wind);
    float shade=smoothstep(.44,.72,cover)*min(1.,mist*1.74);
    visibility*=1.-shade*.86;
    col*=1.-shade*.39;
  #endif
  col*=.77+.23*visibility;
  // Broaden the reflected disc once the fine slopes fall below a pixel.
  vec3 halfDir=normalize(sun+eye);
  float nh=max(0.,dot(n,halfDir));
  float width=.00088+.011*smoothstep(61.,310.,range);
  float d=1.+(width-1.)*nh*nh;
  float gloss=width/(3.14159*d*d);
  col+=visibility*glow*gloss*(.066+.48*fresnel)*smoothstep(0.,.18,sunlit);
  #ifdef NATURAL
    // Streaks trail down the face of a breaking wave. Sample the
    // undeformed surface so their location follows the water.
    float breaker=(compression+.29*height)*strength;
    vec2 streak=mat2(.83,.56,-.56,.83)*rest*vec2(1.9,5.4);
    float lace=turbulence(streak+b.gb*1.92+c.gb*.57);
    float bubbles=noise2(rest*34.+c.gb);
    float spray=.82*lace+.18*bubbles;
    float front=breaker+dot(b.gb,vec2(.37,-.53))+.55*spray;
    float foam=smoothstep(.77,1.19,front)*smoothstep(.28,.63,spray+.13*breaker);
    foam*=.54+.53*bubbles;
    vec3 froth=mix(horizon*.44,glow*1.42,.17+.83*sunlit);
    col=mix(col,froth,foam*(.73+.27*visibility));
  #endif
  // A circular far boundary keeps the horizon level at every yaw.
  if(range>1740.)discard;
  float haze=range*(.00019+.00144*mist);
  vec3 air=horizon+glow*.61*exp(-length(sun+eye)*4.);
  col=mix(col,air,1.-exp(-haze));
  gl_FragColor=vec4(col,1.);
}`;

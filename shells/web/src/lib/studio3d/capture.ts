// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import type { StudioSceneV1, StudioScreenEffectV1 } from '../../../../../packages/core/src/studio3d-v1.ts';

const vertexShader = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const copyShader =
  'uniform sampler2D frame;uniform float weight;varying vec2 vUv;void main(){gl_FragColor=texture2D(frame,vUv)*weight;}';
const outputShader = `
uniform sampler2D frame;
uniform sampler2D glow;
uniform sampler2D depthTex;
uniform float glowStrength;
uniform float dofStrength;
uniform float camNear;
uniform float camFar;
uniform float focusDist;
uniform float grain;
uniform int grade;
uniform vec3 inkDark, inkLight;
uniform int effectMode;
uniform vec2 resolution;
uniform float effectTime;
uniform float effectDetail;
uniform float colorSteps;
uniform float ditherAmt;
uniform int paletteMode;
uniform float scanlineAmt;
uniform float curvatureAmt;
uniform float aberrationAmt;
uniform float grilleAmt;
uniform float flickerAmt;
uniform float humBarAmt;
uniform float jitterAmt;
uniform float crtGlowAmt;
uniform float effectCutout;
varying vec2 vUv;
const float TAU = 6.2831853;
float linDepth(float z){
  float ndc=z*2.-1.;
  return (2.*camNear*camFar)/(camFar+camNear-ndc*(camFar-camNear));
}
float hash12(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float bayer2(vec2 q){
  float i=mod(q.x,2.)*2.+mod(q.y,2.);
  return i<.5?0.:(i<1.5?3.:(i<2.5?2.:1.));
}
float bayer4(vec2 p){
  vec2 q=mod(floor(p),4.);
  return ((bayer2(q)*4.+bayer2(floor(q*.5)))+.5)/16.-.5;
}
vec2 crtCurve(vec2 uv, float amt){
  vec2 c=uv*2.-1.;
  c*=1.+amt*.22*dot(c,c);
  return c*.5+.5;
}
float crtBezelMask(vec2 uv, float amt){
  if(amt<=.001) return 1.;
  vec2 edge=min(uv,1.-uv);
  float box=smoothstep(0.,.012+amt*.016,min(edge.x,edge.y));
  vec2 r=abs(uv-.5)-vec2(.485-amt*.02);
  float corner=length(max(r,vec2(0.)))-amt*.065;
  float rounded=1.-smoothstep(-.008,.012,corner);
  return box*mix(1.,rounded,smoothstep(0.,.15,amt));
}
vec2 virtualGrid(vec2 res, float detail){
  float maxSide=max(res.x,res.y);
  if(detail>=99.5) return res;
  float targetLong=min(maxSide,32.*pow(32.,clamp(detail,0.,100.)/100.));
  return max(vec2(1.),floor(res*(targetLong/max(1.,maxSide))+.5));
}
vec2 snapUv(vec2 uv, vec2 res, float detail){
  if(detail>=99.5) return uv;
  vec2 grid=virtualGrid(res,detail);
  return (floor(clamp(uv,vec2(0.),vec2(.999999))*grid)+.5)/grid;
}
vec3 applyPalette(vec3 col, int pal, float bayer, float dither){
  float lum=dot(col,vec3(.2126,.7152,.0722));
  if(pal==1){
    vec3 dark=vec3(.012,.05,.02);
    vec3 mid=vec3(.10,.65,.30);
    vec3 hi=vec3(.72,1.,.82);
    return lum<.5?mix(dark,mid,lum*2.):mix(mid,hi,(lum-.5)*2.);
  }
  if(pal==2){
    vec3 dark=vec3(.06,.028,.008);
    vec3 mid=vec3(.85,.48,.06);
    vec3 hi=vec3(1.,.90,.66);
    return lum<.5?mix(dark,mid,lum*2.):mix(mid,hi,(lum-.5)*2.);
  }
  if(pal==3){
    float t=clamp(lum+bayer*dither*.28,0.,1.);
    if(t<.25) return vec3(.059,.220,.059);
    if(t<.50) return vec3(.188,.384,.188);
    if(t<.75) return vec3(.545,.675,.059);
    return vec3(.608,.737,.059);
  }
  if(pal==4){
    return mix(vec3(.03,.035,.045),vec3(.96,.97,.98),lum);
  }
  return col;
}
void main(){
  vec2 baseUv=vUv;
  float bezel=1.;
  float scanShift=0.;
  if(effectMode==2){
    baseUv=crtCurve(vUv,curvatureAmt);
    bezel=crtBezelMask(baseUv,curvatureAmt);
    if(jitterAmt>0.){
      float band=pow(max(0.,sin(baseUv.y*3.-effectTime*TAU)),12.);
      float wave=sin(baseUv.y*46.+effectTime*TAU*3.)*band;
      float micro=sin(baseUv.y*120.+effectTime*TAU*11.)*.2;
      scanShift=(wave+micro)*jitterAmt*.012;
      baseUv.x+=scanShift;
    }
  }
  vec2 uv=clamp(baseUv,vec2(.0005),vec2(.9995));
  vec2 sampleUv=effectMode>0?snapUv(uv,resolution,effectDetail):uv;
  vec4 pixel=texture2D(frame,sampleUv);
  if(effectMode==2&&aberrationAmt>0.){
    float ca=aberrationAmt*.0065*(.55+length(baseUv-.5)*.9);
    vec2 uvR=snapUv(clamp(vec2(uv.x+ca,uv.y),vec2(.0005),vec2(.9995)),resolution,effectDetail);
    vec2 uvB=snapUv(clamp(vec2(uv.x-ca,uv.y),vec2(.0005),vec2(.9995)),resolution,effectDetail);
    vec4 pR=texture2D(frame,uvR);
    vec4 pB=texture2D(frame,uvB);
    float aOut=max(max(pR.a,pixel.a),pB.a);
    float rOut=pR.a>0.00001?pR.r/pR.a:(pixel.a>0.00001?pixel.r/pixel.a:0.);
    float gOut=pixel.a>0.00001?pixel.g/pixel.a:0.;
    float bOut=pB.a>0.00001?pB.b/pB.a:(pixel.a>0.00001?pixel.b/pixel.a:0.);
    pixel=effectCutout>.5?vec4(vec3(rOut,gOut,bOut)*aOut,aOut):vec4(pR.r,pixel.g,pB.b,aOut);
  }
  if(dofStrength>0.){
    float d0=linDepth(texture2D(depthTex,sampleUv).r);
    float coc=clamp(abs(d0-focusDist)/max(1.,focusDist),0.,1.)*dofStrength;
    if(coc>.0004){
      vec4 acc=pixel;
      float wsum=1.;
      vec2 taps[12];
      taps[0]=vec2(-.326,-.406); taps[1]=vec2(-.840,-.074);
      taps[2]=vec2(-.696,.457);  taps[3]=vec2(-.203,.621);
      taps[4]=vec2(.962,-.195);  taps[5]=vec2(.473,-.480);
      taps[6]=vec2(.519,.767);   taps[7]=vec2(.185,-.893);
      taps[8]=vec2(.507,.064);   taps[9]=vec2(.896,.412);
      taps[10]=vec2(-.322,-.933);taps[11]=vec2(-.792,-.598);
      for(int i=0;i<12;i++){
        vec2 suv=clamp(sampleUv+taps[i]*coc,vec2(.001),vec2(.999));
        float sd=linDepth(texture2D(depthTex,suv).r);
        float scoc=clamp(abs(sd-focusDist)/max(1.,focusDist),0.,1.)*dofStrength;
        float w=sd>=d0?1.:smoothstep(0.,coc+.0005,scoc);
        acc+=texture2D(frame,suv)*w;
        wsum+=w;
      }
      pixel=acc/wsum;
    }
  }
  vec4 bloomSample=texture2D(glow,sampleUv);
  if(effectMode==2&&aberrationAmt>0.){
    float ca=aberrationAmt*.0065*(.55+length(baseUv-.5)*.9);
    vec2 uvR=snapUv(clamp(vec2(uv.x+ca,uv.y),vec2(.0005),vec2(.9995)),resolution,effectDetail);
    vec2 uvB=snapUv(clamp(vec2(uv.x-ca,uv.y),vec2(.0005),vec2(.9995)),resolution,effectDetail);
    vec4 gR=texture2D(glow,uvR);
    vec4 gB=texture2D(glow,uvB);
    bloomSample=vec4(gR.r,bloomSample.g,gB.b,max(max(gR.a,bloomSample.a),gB.a));
  }
  pixel+=bloomSample*glowStrength;
  gl_FragColor=vec4(pixel.a>0.00001?pixel.rgb/pixel.a:vec3(0.),clamp(pixel.a,0.,1.));
  #include <tonemapping_fragment>
  // Grade the complete scene after exposure, including sky, water and glow.
  if(grade>0){
    vec3 col=gl_FragColor.rgb;
    float lum=dot(col,vec3(.2126,.7152,.0722));
    vec2 center=sampleUv-.5;
    float vig=dot(center,center);
    if(grade==3){
      col=mix(inkDark,inkLight,smoothstep(.025,.985,sqrt(max(0.,lum))));
    }else if(grade==2){
      float tone=sqrt(max(lum,.0001))*7.;
      float band=(floor(tone)+smoothstep(.39,.61,fract(tone)))/7.;
      col=mix(col,col*band*band/max(.0001,lum),.62);
    }else if(grade==4){
      // Editorial: lifted shadow toe, crisp clean midtones, cool-neutral whites.
      col=mix(vec3(lum),col,.94);
      col=col/(1.+0.08*col)+0.012*(1.-smoothstep(0.,.35,lum));
      col*=mix(vec3(.96,.98,1.02),vec3(1.01,1.,.99),smoothstep(.08,.68,lum));
      col*=1.-.10*vig;
    }else if(grade==5){
      // Cinematic: subtle teal shadows, warm amber highlights, gentle roll-off.
      col=mix(vec3(lum),col,.90);
      col=pow(max(col,vec3(0.)),vec3(1.04))*.98+.006;
      col*=mix(vec3(.88,.97,1.06),vec3(1.08,1.01,.93),smoothstep(.04,.62,lum));
      col*=1.-.28*vig;
    }else if(grade==6){
      // Slide film: rich warm mids, crisp contrast, deep clean blues.
      col=mix(vec3(lum),col,1.10);
      col=pow(max(col,vec3(0.)),vec3(1.10))*1.03;
      col*=mix(vec3(.95,.96,1.03),vec3(1.07,1.01,.91),smoothstep(.15,.72,lum));
      col*=1.-.22*vig;
    }else if(grade==7){
      // Airy film: softly lifted matte blacks, restrained saturation, warm highlights.
      col=mix(vec3(lum),col,.82);
      col=col*.91+vec3(.024,.025,.028);
      col*=mix(vec3(.95,.99,1.02),vec3(1.05,1.01,.96),smoothstep(.1,.75,lum));
      col*=1.-.08*vig;
    }else if(grade==8){
      // Silver gelatin monochrome with subtle yellow-filter sky contrast.
      float bw=dot(col,vec3(.34,.55,.11));
      bw=smoothstep(.01,.99,pow(max(0.,bw),1.06));
      bw=bw*.96+.01;
      col=vec3(bw)*mix(vec3(.97,.98,1.),vec3(1.02,1.,.96),bw);
      col*=1.-.26*vig;
    }else{
      // True to life: restrained natural colour balance with soft vignette.
      col=mix(vec3(lum),col,.91);
      col*=mix(vec3(.94,.98,1.03),vec3(1.03,1.005,.98),smoothstep(.04,.58,lum));
      col*=1.-.14*vig;
    }
    if(grain>0.){
      float n=hash12(gl_FragCoord.xy*1.17)-.5;
      float mid=1.-abs(lum*2.-1.)*.55;
      col+=n*grain*mid*.095;
    }
    gl_FragColor.rgb=max(vec3(0.),col);
  }
  if(effectMode>0){
    vec3 dCol=pow(max(gl_FragColor.rgb,vec3(0.)),vec3(1./2.2));
    vec2 grid=virtualGrid(resolution,effectDetail);
    vec2 cell=effectDetail>=99.5?gl_FragCoord.xy:floor(uv*grid);
    float bayer=bayer4(cell);
    if(paletteMode>0){
      dCol=applyPalette(dCol,paletteMode,bayer,ditherAmt);
    }
    if(colorSteps>1.5&&paletteMode!=3){
      float levels=colorSteps-1.;
      dCol=clamp(dCol+bayer*ditherAmt/levels,0.,1.);
      dCol=floor(dCol*levels+.5)/levels;
    }
    if(effectMode==2){
      // Phosphor lift keeps midtones vibrant before scanlines darken alternating rows.
      float pl=dot(dCol,vec3(.2126,.7152,.0722));
      dCol+=dCol*smoothstep(.28,1.,pl)*crtGlowAmt*.28;
      if(scanlineAmt>0.){
        float lineCount=clamp(min(grid.y,resolution.y/2.5),40.,480.);
        float scan=.5+.5*sin(uv.y*lineCount*TAU);
        dCol*=mix(1.,.50+.50*scan,scanlineAmt);
      }
      if(grilleAmt>0.){
        float triad=mod(gl_FragCoord.x,3.);
        vec3 mask=triad<1.?vec3(1.16,.84,.84):(triad<2.?vec3(.84,1.16,.84):vec3(.84,.84,1.16));
        dCol*=mix(vec3(1.),mask,grilleAmt*.55);
      }
      if(humBarAmt>0.){
        float barPos=fract(uv.y+effectTime);
        float bar=exp(-pow((barPos-.5)*7.5,2.));
        dCol+=dCol*bar*humBarAmt*.24+vec3(bar*humBarAmt*.042)*step(.01,gl_FragColor.a);
      }
      if(flickerAmt>0.){
        float flick=sin(effectTime*TAU*7.)*.4+sin(effectTime*TAU*19.)*.35+sin(effectTime*TAU*37.)*.25;
        dCol*=1.+flick*flickerAmt*.085;
      }
      float vigDist=dot(baseUv-.5,baseUv-.5);
      float tubeVig=1.-vigDist*(.22+curvatureAmt*.68);
      dCol*=clamp(tubeVig,0.,1.);
      if(effectCutout>.5){
        gl_FragColor.a*=bezel;
      }else{
        dCol=mix(vec3(.012,.014,.018),dCol,bezel);
        gl_FragColor.a=max(gl_FragColor.a,1.-bezel);
      }
    }
    gl_FragColor.rgb=pow(max(dCol,vec3(0.)),vec3(2.2));
  }
  #include <colorspace_fragment>
  #include <premultiplied_alpha_fragment>
}`;
// Light beyond white, in premultiplied linear terms: what a self-lit surface adds on top
// of a fully exposed one. Its luminance becomes the halo's alpha so a cutout keeps it.
const brightShader = `
uniform sampler2D frame;
varying vec2 vUv;
void main(){
  vec4 pixel=texture2D(frame,vUv);
  vec3 excess=max(pixel.rgb-vec3(pixel.a),vec3(0.));
  float lum=dot(excess,vec3(0.2126,0.7152,0.0722));
  gl_FragColor=vec4(excess,min(1.,lum));
}`;
const blurShader = `
uniform sampler2D frame;
uniform vec2 step;
varying vec2 vUv;
void main(){
  vec4 sum=texture2D(frame,vUv)*0.227027;
  sum+=(texture2D(frame,vUv+step*1.384615)+texture2D(frame,vUv-step*1.384615))*0.316216;
  sum+=(texture2D(frame,vUv+step*3.230769)+texture2D(frame,vUv-step*3.230769))*0.070270;
  gl_FragColor=sum;
}`;

/** Refuse a reduced drawing buffer without poisoning subsequent exports. */
export class StudioSizeError extends Error {
  constructor() {
    super('This device could not draw the full frame. Reduce the export size and try again.');
  }
}

export const STUDIO_CONTEXT_LOST =
  'The graphics context was lost. Reload the studio and try a smaller output.';
/** Why a transparent capture with its subject in frame was refused. */
export const STUDIO_EMPTY_FRAME =
  'The studio frame came out empty. Export again, or reload the studio if it happens again.';

/**
 * A capture that drew without error but showed nothing of a subject in frame. It fails that
 * capture only: the studio stays usable, and the next capture draws the frame again.
 */
export class StudioEmptyFrameError extends Error {
  constructor() {
    super(STUDIO_EMPTY_FRAME);
    this.name = 'StudioEmptyFrameError';
  }
}

export function halton(index: number, base: number): number {
  let f = 1,
    result = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base;
    result += f * (i % base);
  }
  return result;
}

/** Retained float targets accumulate linear premultiplied samples before display encoding. */
export class StudioCapture {
  readonly renderer: THREE.WebGLRenderer;
  private readonly sample = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    samples: 4,
  });
  private readonly depthTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  private readonly sum = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: false,
  });
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly copy = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: copyShader,
    uniforms: { frame: { value: this.sample.texture }, weight: { value: 1 } },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    toneMapped: false,
  });
  /** Half-size targets for the glow halo; ping-pong blurred, added at output. */
  private readonly glowA = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: false,
  });
  private readonly glowB = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: false,
  });
  private readonly bright = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: brightShader,
    uniforms: { frame: { value: this.sum.texture } },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  private readonly blur = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: blurShader,
    uniforms: { frame: { value: null }, step: { value: new THREE.Vector2() } },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  private readonly output = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: outputShader,
    uniforms: {
      frame: { value: this.sum.texture },
      glow: { value: this.glowB.texture },
      depthTex: { value: this.depthTarget.depthTexture },
      glowStrength: { value: 0 },
      dofStrength: { value: 0 },
      camNear: { value: 0.08 },
      camFar: { value: 650 },
      focusDist: { value: 24 },
      grain: { value: 0 },
      grade: { value: 0 },
      inkDark: { value: new THREE.Color() },
      inkLight: { value: new THREE.Color() },
      effectMode: { value: 0 },
      resolution: { value: new THREE.Vector2(1, 1) },
      effectTime: { value: 0 },
      effectDetail: { value: 100 },
      colorSteps: { value: 0 },
      ditherAmt: { value: 0 },
      paletteMode: { value: 0 },
      scanlineAmt: { value: 0 },
      curvatureAmt: { value: 0 },
      aberrationAmt: { value: 0 },
      grilleAmt: { value: 0 },
      flickerAmt: { value: 0 },
      humBarAmt: { value: 0 },
      jitterAmt: { value: 0 },
      crtGlowAmt: { value: 0 },
      effectCutout: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    premultipliedAlpha: true,
  });
  private readonly screen = new THREE.Scene();
  private readonly screenCamera = new THREE.Camera();
  private readonly mesh: THREE.Mesh;
  private width = 0;
  private height = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: false,
    });
    if (!this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      throw new Error('This device does not support the studio float render targets.');
    }
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.mesh = new THREE.Mesh(this.quad, this.copy);
    this.screen.add(this.mesh);
  }

  render(
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    samples: number,
    exposure: number,
    step: (i: number) => void,
    /** Strength of the halo around self-lit surfaces; 0 skips the pass entirely. */
    glow = 0,
    scenery?: StudioSceneV1['scenery'],
    screen?: { effect?: StudioScreenEffectV1; time?: number; cutout?: boolean }
  ): void {
    if (this.disposed) throw new Error('The studio renderer has been released.');
    const w = Math.max(1, Math.round(width)),
      h = Math.max(1, Math.round(height));
    if (w > 4096 || h > 4096 || w * h > 12_000_000)
      throw new Error('Use studio output up to 4096 pixels per side and 12 megapixels total.');
    const gl = this.renderer.getContext();
    if (gl.isContextLost()) throw new Error(STUDIO_CONTEXT_LOST);
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.renderer.setSize(w, h, false);
      if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) {
        // Some mobile GPUs silently allocate a smaller buffer under pressure.
        this.width = this.height = 0;
        throw new StudioSizeError();
      }
      this.sample.setSize(w, h);
      this.sum.setSize(w, h);
      this.depthTarget.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
      this.glowA.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
      this.glowB.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
    }
    const renderer = this.renderer,
      count = Math.max(1, Math.round(samples));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setRenderTarget(this.sum);
    renderer.clear(true, false, false);
    this.copy.uniforms.weight!.value = 1 / count;
    this.mesh.material = this.copy;
    try {
      for (let i = 0; i < count; i++) {
        step(i);
        renderer.setRenderTarget(this.sample);
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
        renderer.setRenderTarget(this.sum);
        renderer.render(this.screen, this.screenCamera);
      }
      const effect = screen?.effect;
      const effectiveGlow =
        effect?.mode === 'crt' && effect.bloom > 0 ? Math.max(glow, effect.bloom * 0.28) : glow;
      if (effectiveGlow > 0) {
        // Bright pass into A, then two separable blurs at half size: A → B (across),
        // B → A (down), A → B (across), B → A (down); the output reads the last target.
        this.mesh.material = this.bright;
        renderer.setRenderTarget(this.glowA);
        renderer.clear(true, false, false);
        renderer.render(this.screen, this.screenCamera);
        this.mesh.material = this.blur;
        const gw = this.glowA.width,
          gh = this.glowA.height;
        const passes: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget, number, number][] = [
          [this.glowA, this.glowB, 2.2 / gw, 0],
          [this.glowB, this.glowA, 0, 2.2 / gh],
          [this.glowA, this.glowB, 4.4 / gw, 0],
          [this.glowB, this.glowA, 0, 4.4 / gh],
        ];
        for (const [from, to, sx, sy] of passes) {
          this.blur.uniforms.frame!.value = from.texture;
          (this.blur.uniforms.step!.value as THREE.Vector2).set(sx, sy);
          renderer.setRenderTarget(to);
          renderer.clear(true, false, false);
          renderer.render(this.screen, this.screenCamera);
        }
        this.output.uniforms.glow!.value = this.glowA.texture;
      }
      this.output.uniforms.glowStrength!.value = effectiveGlow;
      const uniforms = this.output.uniforms;
      const paletteId =
        effect?.palette === 'phosphor'
          ? 1
          : effect?.palette === 'amber'
            ? 2
            : effect?.palette === 'gameboy'
              ? 3
              : effect?.palette === 'mono'
                ? 4
                : 0;
      uniforms.effectMode!.value = !effect || effect.mode === 'off' ? 0 : effect.mode === 'pixelated' ? 1 : 2;
      (uniforms.resolution!.value as THREE.Vector2).set(w, h);
      uniforms.effectTime!.value =
        effect?.mode === 'crt' && Number.isFinite(screen?.time)
          ? (screen!.time! as number) * effect.speed
          : 0;
      uniforms.effectDetail!.value = effect?.detail ?? 100;
      uniforms.colorSteps!.value = effect?.colors ?? 0;
      uniforms.ditherAmt!.value = effect?.dither ?? 0;
      uniforms.paletteMode!.value = paletteId;
      uniforms.scanlineAmt!.value = effect?.scanlines ?? 0;
      uniforms.curvatureAmt!.value = effect?.curvature ?? 0;
      uniforms.aberrationAmt!.value = effect?.aberration ?? 0;
      uniforms.grilleAmt!.value = effect?.grille ?? 0;
      uniforms.flickerAmt!.value = effect?.flicker ?? 0;
      uniforms.humBarAmt!.value = effect?.humBar ?? 0;
      uniforms.jitterAmt!.value = effect?.jitter ?? 0;
      uniforms.crtGlowAmt!.value = effect?.bloom ?? 0;
      uniforms.effectCutout!.value = screen?.cutout ? 1 : 0;
      const style = scenery?.style ?? 'natural';
      const styleGrade =
        style === 'editorial'
          ? 4
          : style === 'cinematic'
            ? 5
            : style === 'kodachrome'
              ? 6
              : style === 'pastel'
                ? 7
                : style === 'monochrome'
                  ? 8
                  : 1;
      uniforms.grade!.value = !scenery
        ? 0
        : scenery.shading === 'illustrated'
          ? 2
          : scenery.inks
            ? 3
            : styleGrade;
      const presetGrain =
        scenery && scenery.shading === 'natural'
          ? style === 'kodachrome' || style === 'monochrome'
            ? 0.22
            : style === 'cinematic'
              ? 0.1
              : 0
          : 0;
      uniforms.grain!.value = scenery
        ? Math.min(1, Math.max(presetGrain, scenery.grain ?? 0))
        : 0;
      const dof =
        scenery && camera instanceof THREE.PerspectiveCamera && scenery.dof && scenery.dof !== 'off'
          ? scenery.dof === 'f2'
            ? 0.011
            : scenery.dof === 'f56'
              ? 0.0052
              : 0.0022
          : 0;
      if (dof > 0 && camera instanceof THREE.PerspectiveCamera) {
        step(0);
        renderer.setRenderTarget(this.depthTarget);
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
        uniforms.camNear!.value = camera.near;
        uniforms.camFar!.value = camera.far;
        uniforms.focusDist!.value =
          scenery?.landscape === 'aerial' || scenery?.landscape === 'swell' ? 28 : 19;
      }
      uniforms.dofStrength!.value = dof;
      if (scenery?.inks) {
        uniforms.inkDark!.value.set(scenery.inks[0]);
        uniforms.inkLight!.value.set(scenery.inks[1]);
      }
      renderer.setRenderTarget(null);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = exposure;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.mesh.material = this.output;
      renderer.clear(true, true, true);
      renderer.render(this.screen, this.screenCamera);
      if (renderer.getContext().isContextLost()) throw new Error(STUDIO_CONTEXT_LOST);
    } finally {
      renderer.setRenderTarget(null);
    }
  }

  /**
   * The alpha of a rectangle of the last drawn frame, one byte per pixel, rows counted from
   * the bottom as WebGL counts them. The drawing buffer is preserved, so this reads what the
   * page shows. The rectangle is clipped to the frame.
   */
  alphaIn(x: number, y: number, width: number, height: number): Uint8Array {
    if (this.disposed) throw new Error('The studio renderer has been released.');
    const left = Math.max(0, Math.min(this.width, Math.floor(x))),
      bottom = Math.max(0, Math.min(this.height, Math.floor(y)));
    const w = Math.max(0, Math.min(this.width, Math.ceil(x + width)) - left),
      h = Math.max(0, Math.min(this.height, Math.ceil(y + height)) - bottom);
    const alpha = new Uint8Array(w * h);
    if (!alpha.length) return alpha;
    this.renderer.setRenderTarget(null);
    const gl = this.renderer.getContext();
    const rgba = new Uint8Array(alpha.length * 4);
    gl.readPixels(left, bottom, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3]!;
    return alpha;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.sample.dispose();
    this.sum.dispose();
    this.depthTarget.depthTexture?.dispose();
    this.depthTarget.dispose();
    this.glowA.dispose();
    this.glowB.dispose();
    this.bright.dispose();
    this.blur.dispose();
    this.copy.dispose();
    this.output.dispose();
    this.quad.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

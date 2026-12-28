// SPDX-License-Identifier: MPL-2.0
import { highlandSurface } from './scenery-highlands.ts';
import { timpanogosSurface } from './scenery-timpanogos.ts';
import { isCoast, isHighland, type Landscape } from './scenery-views.ts';
import * as THREE from 'three';

// A local map of how much sky reaches the ground. Paint broad occlusion
// under canopies and a tighter contact shadow at trunks and foundations.
export function groundCover() {
  const n = 512;
  const shade = new Uint8Array(n * n).fill(255);
  function add(x: number, z: number, radius: number, strength: number) {
    const u = (x + 64) * 4;
    const v = (z + 64) * 4;
    const r = radius * 4;
    for (let y = Math.max(0, Math.floor(v - r)); y < Math.min(n, v + r); y++) {
      for (let i = Math.max(0, Math.floor(u - r)); i < Math.min(n, u + r); i++) {
        const amount = Math.max(0, 1 - ((i + 0.5 - u) ** 2 + (y + 0.5 - v) ** 2) / (r * r));
        const k = y * n + i;
        shade[k] = Math.max(43, shade[k]! * (1 - amount * amount * strength));
      }
    }
  }
  return { add, shade };
}

// Sample a repeating, mipmapped noise field at several scales. Anisotropic
// filtering attenuates the small detail at grazing angles during a pan.
export function terrainMaterial(kind: Landscape, shade: Uint8Array, table: Float32Array) {
  const data = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < shade.length; i++) {
    const x = i % 512,
      y = i >> 9;
    data[4 * i] = shade[i]!;
    data[4 * i + 1] = 255 * table[(x & 255) + (y & 255) * 256]!;
    data[4 * i + 2] = 255;
    data[4 * i + 3] = 255;
  }
  const map = new THREE.DataTexture(data, 512, 512);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    map,
  });
  mat.customProgramCacheKey = () => 'terrain-' + kind;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 ground,vSlope;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ground=position; vSlope=normal;'
      );
    shader.fragmentShader =
      'varying vec3 ground,vSlope;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', '').replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=ground.xz+ground.y*vec2(.53,-.61);
      float shade=texture2D(map,clamp(ground.xz/128.+.5,.001,.999)).r;
      float clump=texture2D(map,p*.00084).g;
      float rock=texture2D(map,p*.006).g;
      float grain=texture2D(map,p*.027).g;
      float dust=texture2D(map,p*.134).g;
      float grit=texture2D(map,p*.325).g;
      vec3 base=diffuseColor.rgb;
      float roughness=clump*.37+rock*.32+grain*.16+dust*.1+grit*.05;
      vec3 face=normalize(cross(dFdx(ground),dFdy(ground)));
      float slope=1.-abs(face.y);
      base*=vec3(.78,.77,.71)+roughness*.46;
      base*=max(.38,.48+.46*grain+.30*dust+.18*grit);
      ${
        kind === 'timpanogos'
          ? timpanogosSurface
          : isHighland(kind)
          ? highlandSurface(kind === 'glacier', kind === 'cradle')
          : isCoast(kind) || kind === 'beach' || kind === 'noosa' || kind === 'ocean'
            ? `
      float rockiness=smoothstep(.65,2.2,ground.y);
      vec3 basalt=mix(vec3(.075,.065,.058),vec3(.29,.27,.23),roughness);
      base=mix(base,basalt*(.24+roughness*1.18),smoothstep(.08,.40,slope+roughness*.16)*rockiness);
      ${
        kind === 'algarve' || kind === 'nightcliff'
          ? `
        float layer=sin(ground.y*12.+clump*3.2+rock*1.8)*.10+sin(ground.y*31.+grain*3.)*.045;
        vec3 limestone=mix(vec3(.46,.22,.11),vec3(.76,.46,.25),clamp(.48+layer+roughness*.65,0.,1.));
        float darkBand=1.-smoothstep(.0,.35,ground.y);
        base=mix(base,limestone*(1.-.45*darkBand),smoothstep(.28,.95,ground.y));
      `
          : ''
      }
      float wet=1.-smoothstep(.01,.20,ground.y+.035*(grain-.5));
      vec3 viewDir=normalize(cameraPosition-ground);
      float sandFres=pow(1.-clamp(abs(viewDir.y),0.,1.),3.5);
      vec3 quartz=vec3(.88,.72,.50)*(.84+.20*roughness+.12*(grit-.5));
      base=mix(base,quartz,1.-rockiness);
      vec3 wetTint=base*.58+vec3(.24,.30,.36)*sandFres*(.62+.38*grain);
      base=mix(base,wetTint,wet*.86);
      ${
        kind === 'main-beach'
          ? `
        vec2 sandP=ground.xz;
        float ripple=sin(sandP.x*42.+sin(sandP.y*9.+clump*6.)+rock*11.);
        float close=1.-smoothstep(.02,.12,length(fwidth(ground)));
        base*=.95+close*(.048*ripple+.14*(grain-.5)+.22*(grit-.5));
        float track=abs(fract((sandP.y+rock*.09)*1.61)-.5);
        float across=sandP.x+1.14+.186*sandP.y-.23*sin(sandP.y*.84)+.077*cos(10.12*sandP.y);
        float footprint=1.-smoothstep(.35,1.,length(vec2(across*12.,track*5.)));
        base*=1.-.20*footprint*close;
        base=mix(base,vec3(.095,.12,.062)*(.48+rock*.75),smoothstep(.78,1.37,ground.y+rock*.1));
      `
          : ''
      }
      `
            : kind === 'country'
              ? `
      float spacing=(p.x*.91+p.y*.34+clump*.35)*23.;
      float rows=.5+.5*sin(spacing)*(1.-smoothstep(1.,3.,fwidth(spacing)));
      base*=.82+.26*rows+.16*rock;
      `
              : kind === 'calgary'
                ? `
      float strata=sin(ground.y*3.2+clump*4.5+rock*2.2)*.14+sin(ground.y*9.4+grain*2.8)*.06;
      float cutSlope=smoothstep(.16,.44,slope+rock*.14);
      float rockMask=smoothstep(10.,20.,ground.y);
      float snowMask=smoothstep(24.,34.,ground.y+roughness*4.2);
      vec3 fescue=mix(vec3(.44,.40,.22),vec3(.29,.34,.18),clump*.7+rock*.3);
      vec3 sandstone=mix(vec3(.34,.29,.22),vec3(.56,.49,.38),clamp(.5+strata+roughness*.4,0.,1.));
      vec3 prairie=mix(base*(.72+.44*roughness),fescue*(.76+.46*roughness),.42);
      prairie=mix(prairie,sandstone*(.72+.36*grain),cutSlope*.76);
      vec3 peak=mix(vec3(.26,.29,.33),vec3(.88,.91,.95),snowMask)*(.74+.36*grain);
      base=mix(prairie,peak,rockMask);
      `
                : kind === 'wynnum' || kind === 'moreton-bay'
                  ? `
      float tideWet=1.-smoothstep(.02,.24,ground.y+.04*(grain-.5));
      float beachBand=(1.-smoothstep(.32,1.05,ground.y))*smoothstep(-3.4,-4.2,ground.z)*${kind === 'wynnum' ? 'smoothstep(1.2,4.4,ground.x)' : '0.'};
      float rockBand=smoothstep(.20,.46,slope+rock*.16)*smoothstep(.35,1.2,ground.y);
      vec3 sandTone=vec3(.86,.78,.61)*(.84+.24*roughness+.10*(grit-.5));
      vec3 basalt=mix(vec3(.13,.13,.12),vec3(.34,.32,.28),roughness);
      base*=.72+.52*roughness;
      base=mix(base,sandTone,beachBand*.78);
      base=mix(base,basalt,rockBand*.65);
      base=mix(base,base*.56+vec3(.14,.20,.24),tideWet*.68*step(-45.,ground.z));
      `
                  : kind === 'linuxcaffe'
                    ? `
      float parkGrass=step(-3.6,ground.z);
      float curbEdge=1.-smoothstep(0.,.14,abs(ground.z+4.0));
      base*=.78+.34*roughness;
      base=mix(base,base*(.86+.14*(grain-.5)+.06*(grit-.5)),parkGrass);
      base*=1.-.18*curbEdge;
      `
                  : `
      base*=.66+roughness*.68;
      base=mix(base,vec3(.22,.19,.155)*(.22+roughness*1.32),smoothstep(.18,.52,slope+rock*.18));
      `
      }
      diffuseColor.rgb=base*shade;
    `
      );
  };
  return mat;
}

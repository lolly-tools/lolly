// SPDX-License-Identifier: MPL-2.0
import { highlandSurface } from './scenery-highlands.ts';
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
      base*=vec3(.62,.61,.52)+roughness*.72;
      base*=max(.24,.28+.68*grain+.53*dust+.38*grit);
      ${
        isHighland(kind)
          ? highlandSurface(kind === 'glacier', kind === 'cradle')
          : isCoast(kind) || kind === 'beach' || kind === 'noosa' || kind === 'ocean'
            ? `
      float rockiness=smoothstep(.6,2.1,ground.y);
      vec3 basalt=mix(vec3(.052,.043,.036),vec3(.26,.25,.21),roughness);
      base=mix(base,basalt*(.14+roughness*1.5),smoothstep(.04,.36,slope+roughness*.18)*rockiness);
      ${
        kind === 'algarve' || kind === 'nightcliff'
          ? `
        float layer=sin(ground.y*16.+clump*4.+rock)*.12;
        base=mix(base,vec3(.78,.32,.089)*(.24+layer+roughness*1.34),smoothstep(.3,1.,ground.y));
      `
          : ''
      }
      float wet=1.-smoothstep(.016,.18,ground.y+.034*(grain-.5));
      vec3 viewDir=normalize(cameraPosition-ground);
      base=mix(base,vec3(.83,.68,.48)*(.69+.3*roughness+.25*grit),1.-rockiness);
      base=mix(base,base*.47+vec3(.25,.28,.32)*pow(1.-abs(viewDir.y),3.),wet);
      ${
        kind === 'main-beach'
          ? `
        vec2 sandP=ground.xz;
        float ripple=sin(sandP.x*48.+sin(sandP.y*9.+clump*6.)+rock*11.);
        float close=1.-smoothstep(.02,.11,length(fwidth(ground)));
        base*=.92+close*(.062*ripple+.24*(grain-.5)+.42*(grit-.5));
        float track=abs(fract((sandP.y+rock*.09)*1.61)-.5);
        float across=sandP.x+1.14+.186*sandP.y-.23*sin(sandP.y*.84)+.077*cos(10.12*sandP.y);
        float footprint=1.-smoothstep(.35,1.,length(vec2(across*12.,track*5.)));
        base*=1.-.26*footprint*close;
        base=mix(base,vec3(.079,.11,.05)*(.42+rock),smoothstep(.78,1.37,ground.y+rock*.1));
      `
          : ''
      }
      `
            : kind === 'country'
              ? `
      float spacing=(p.x*.91+p.y*.34+clump*.35)*23.;
      float rows=.5+.5*sin(spacing)*(1.-smoothstep(1.,3.,fwidth(spacing)));
      base*=.77+.34*rows+.19*rock;
      `
              : `
      base*=.54+roughness*.89;
      base=mix(base,vec3(.19,.164,.132)*(.09+roughness*1.86),smoothstep(.18,.5,slope+rock*.18));
      `
      }
      diffuseColor.rgb=base*shade;
    `
      );
  };
  return mat;
}

// Wear on vehicles, worked out in the shader from each model's own shape
// (models face +z, wheels on y = 0), so no UV layout or image is needed:
// road grime rising from the sills and wheel arches, dust settling, a fine
// speckle in the paint, and a dirty film on the glass. Every car has its own
// amount of dirt.

import * as THREE from 'three';
import { skyline } from './SurfaceSkin';

/** GLSL: cheap 3D value noise and a few octaves of it. */
const NOISE = /* glsl */ `
varying vec3 vSkin;
uniform float uDirt;
float sk_hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sk_noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sk_hash(i), sk_hash(i + vec3(1, 0, 0)), f.x), mix(sk_hash(i + vec3(0, 1, 0)), sk_hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(sk_hash(i + vec3(0, 0, 1)), sk_hash(i + vec3(1, 0, 1)), f.x), mix(sk_hash(i + vec3(0, 1, 1)), sk_hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float sk_fbm(vec3 p) { return sk_noise(p) * 0.55 + sk_noise(p * 2.7) * 0.3 + sk_noise(p * 7.3) * 0.15; }
`;

export type SkinKind = 'paint' | 'glass' | 'trim' | 'wood' | 'alu';

/**
 * Surfaces of people, from the geometry's own shape (bind pose) and a per-vertex
 * kind: skin with faint blotches and a soft sheen, cloth with a fine weave and
 * fold shading, hair in strands with a little shine, shoes a touch glossy.
 */
export function personSkin(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDirt = { value: 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSkin;\nattribute float aKind;\nvarying float vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;\nvKind = aKind;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE + '\nvarying float vKind;\nfloat vRough = -1.0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vSkin;
    if (vKind < 0.5) {
      // Skin: faint uneven tone, a little warmer in the creases.
      float n = sk_fbm(p * 40.0);
      diffuseColor.rgb *= 0.95 + n * 0.1;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.95, 0.92), smoothstep(0.55, 0.8, sk_noise(p * 18.0)) * 0.5);
      vRough = 0.58;
    } else if (vKind > 5.5) {
      // Printed and woven fabrics. (u, v) runs round the body and up it, in metres;
      // a pattern fades to its average before it gets too fine for the screen.
      vec2 c = vec2(atan(p.x, p.z) * 0.17, p.y);
      if (abs(p.x) > 0.24 || p.y < 0.6 && vKind > 9.5 && vKind < 10.5) c.x = p.x + p.z; // sleeves and trouser legs
      float px = length(fwidth(p));
      float weave = (sin(p.x * 900.0 + p.z * 900.0) * sin(p.y * 900.0)) * 0.5 + 0.5;
      vRough = 0.93;
      if (vKind < 6.5) { // small flowers
        vec2 g = c * 62.0, id = floor(g);
        vec2 r = vec2(sk_noise(vec3(id * 3.7, 1.0)), sk_noise(vec3(id * 5.3, 9.0)));
        float d = length(fract(g) - 0.3 - r * 0.4);
        vec3 ink = r.x > 0.55 ? vec3(0.42, 0.13, 0.13) : r.y > 0.5 ? vec3(0.2, 0.24, 0.13) : vec3(0.5, 0.3, 0.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, ink, mix(0.22, smoothstep(0.3, 0.2, d) * 0.85, clamp(1.6 - px * 90.0, 0.0, 1.0)));
      } else if (vKind < 7.5) { // batik parang: slanting bands of S shapes
        float band = (c.x + c.y * 0.9) * 15.0, along = (c.x * 0.9 - c.y) * 30.0;
        float b = fract(band), odd = mod(floor(band), 2.0);
        float s = abs(b - 0.5 - 0.17 * sin(along * 3.1416));
        float cream = smoothstep(0.24, 0.17, s) * (1.0 - smoothstep(0.03, 0.0, abs(s - 0.09)) * 0.7);
        vec3 dark = mix(vec3(0.045, 0.02, 0.012), vec3(0.16, 0.055, 0.022), odd);
        vec3 pat = mix(dark, vec3(0.62, 0.44, 0.25), cream);
        pat = mix(pat, vec3(0.03, 0.02, 0.02), smoothstep(0.06, 0.02, min(b, 1.0 - b)));
        diffuseColor.rgb = mix(vec3(0.24, 0.13, 0.07), pat, clamp(1.7 - px * 45.0, 0.0, 1.0));
      } else if (vKind < 8.5) { // plaid sarong
        vec2 g = c * 9.5;
        vec2 f = fract(g);
        vec2 wide = smoothstep(0.02, 0.0, abs(f - 0.3) - 0.11), fine = smoothstep(0.015, 0.0, abs(f - 0.72) - 0.02), red = smoothstep(0.015, 0.0, abs(f - 0.86) - 0.045);
        vec3 col = diffuseColor.rgb;
        col = mix(col, vec3(0.07, 0.17, 0.2), (wide.x + wide.y) * 0.42);
        col = mix(col, vec3(0.3, 0.08, 0.05), (red.x + red.y) * 0.42);
        col = mix(col, vec3(0.6, 0.55, 0.42), (fine.x + fine.y) * 0.4);
        diffuseColor.rgb = mix(vec3(0.07, 0.085, 0.13), col, clamp(1.8 - px * 40.0, 0.0, 1.0));
      } else if (vKind < 9.5) { // clear visor: every other pixel
        if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;
        vRough = 0.15;
      } else if (vKind < 10.5) { // denim: twill, worn pale on the thighs and knees
        float twill = sin((c.x + p.y) * 1500.0) * 0.5 + 0.5;
        float worn = smoothstep(0.02, 0.1, p.z) * smoothstep(0.35, 0.6, p.y) * (1.0 - smoothstep(0.72, 0.9, p.y)) + smoothstep(0.6, 0.85, sk_fbm(p * 9.0)) * 0.35;
        diffuseColor.rgb *= 0.86 + twill * 0.1 + (sk_fbm(vec3(p.x * 14.0, p.y * 30.0, p.z * 14.0)) - 0.5) * 0.3;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.55 + 0.012, worn * 0.6);
      } else if (vKind < 11.5) { // knitwear: ribs and a soft, fuzzy tone
        float rib = sin(c.x * 900.0) * 0.5 + 0.5, row = sin(p.y * 800.0) * 0.5 + 0.5;
        diffuseColor.rgb *= 0.9 + mix(0.05, rib * row * 0.2 - 0.05, clamp(1.5 - px * 500.0, 0.0, 1.0)) + (sk_fbm(p * vec3(12.0, 26.0, 12.0)) - 0.5) * 0.24;
        vRough = 0.97;
      } else if (vKind < 12.5) { // printed headscarf: leaves in rose, blue-grey and brown
        vec3 q = p * 52.0;
        float a = sk_noise(q + 3.0), b = sk_noise(q * 1.3 + 17.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.4, 0.2, 0.16), smoothstep(0.58, 0.68, a) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.19, 0.21), smoothstep(0.6, 0.7, b) * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.48, 0.38), smoothstep(0.7, 0.75, sk_noise(q * 1.7 + 31.0)) * 0.7);
      } else { // checked towel
        vec2 f = abs(fract(vec2(p.x + p.z * 0.4, p.y + p.z * 0.6) * 62.0) - 0.5);
        float l = max(smoothstep(0.38, 0.44, f.x), smoothstep(0.38, 0.44, f.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.1, 0.07), mix(0.22, l * 0.65, clamp(1.6 - px * 90.0, 0.0, 1.0)));
      }
      if (vKind > 12.5 || vKind < 9.0) diffuseColor.rgb *= 0.92 + weave * 0.05 + (sk_fbm(vec3(p.x * 9.0, p.y * 26.0, p.z * 9.0)) - 0.5) * 0.2;
    } else if (vKind > 4.5) {
      // Army camouflage: soft-cornered blotches of #04360E over the #3B4D3C cloth.
      vec3 q = p + (vec3(sk_noise(p * 14.0 + 3.0), sk_noise(p * 14.0 + 19.0), sk_noise(p * 14.0 + 41.0)) - 0.5) * 0.06;
      float f = sk_noise(q * vec3(17.0, 13.0, 17.0) + 5.0) * 0.7 + sk_noise(q * vec3(38.0, 30.0, 38.0) + 23.0) * 0.3;
      float weave = (sin(p.x * 900.0 + p.z * 900.0) * sin(p.y * 900.0)) * 0.5 + 0.5;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0012, 0.0369, 0.0044), smoothstep(-0.012, 0.012, f - 0.5));
      diffuseColor.rgb *= 0.93 + weave * 0.07 + (sk_fbm(vec3(p.x * 9.0, p.y * 26.0, p.z * 9.0)) - 0.5) * 0.18;
      vRough = 0.92;
    } else if (vKind > 3.5) {
      // Flame camouflage: tall dark tongues, warped so no two alike, denser on
      // sleeves and trousers than on the chest.
      float bend = sk_noise(p * vec3(9.0, 5.0, 9.0) + 7.0) - 0.5;
      vec3 q = vec3(p.x + bend * 0.07, p.y + bend * 0.05, p.z);
      float f = sk_noise(q * vec3(21.0, 7.5, 21.0) + 2.0) * 0.72 + sk_noise(q * vec3(46.0, 17.0, 46.0) + 11.0) * 0.28;
      float limbs = max(smoothstep(0.17, 0.21, abs(p.x)) * step(0.88, p.y), 1.0 - smoothstep(0.9, 0.98, p.y));
      float ink = smoothstep(-0.012, 0.012, f - mix(0.52, 0.45, limbs));
      float weave = (sin(p.x * 900.0 + p.z * 900.0) * sin(p.y * 900.0)) * 0.5 + 0.5;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.006, 0.007), ink);
      diffuseColor.rgb *= 0.88 + weave * 0.07 + (sk_fbm(vec3(p.x * 9.0, p.y * 26.0, p.z * 9.0)) - 0.5) * 0.2;
      vRough = 0.9;
    } else if (vKind < 1.5) {
      // Cloth: fine weave, soft folds (more round the waist and joints), worn lighter patches.
      float weave = (sin(p.x * 900.0 + p.z * 900.0) * sin(p.y * 900.0)) * 0.5 + 0.5;
      float folds = sk_fbm(vec3(p.x * 9.0, p.y * 26.0, p.z * 9.0));
      diffuseColor.rgb *= 0.9 + weave * 0.06 + (folds - 0.5) * 0.22;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.12, smoothstep(0.72, 0.9, sk_fbm(p * 6.0 + 3.0)) * 0.6);
      vRough = 0.93;
    } else if (vKind < 2.5) {
      // Hair: strands running back over the head, with a sheen.
      float strand = sk_noise(vec3(p.x * 260.0, p.y * 30.0, p.z * 40.0));
      diffuseColor.rgb *= 0.75 + strand * 0.5;
      vRough = 0.42;
    } else {
      vRough = 0.45;
    }
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vRough > 0.0) roughnessFactor = vRough;\n');
  };
  mat.customProgramCacheKey = () => 'person';
  return mat;
}

/**
 * Give a vehicle material its wear. `dirt` is 0 (just washed) to 1 (weeks of
 * Jakarta rain and dust).
 */
export function skin(mat: THREE.MeshStandardMaterial, kind: SkinKind, dirt = 0.5): THREE.MeshStandardMaterial {
  const uDirt = { value: dirt };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDirt = uDirt;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSkin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE);
    // Paint and glass mirror the street around them, not only the sky.
    if (kind === 'paint' || kind === 'glass') sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + skyline(kind === 'paint' ? 0.5 : 0.3, kind === 'paint' ? 0.16 : 0.03));
    if (kind === 'paint') {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vSkin;
    float n = sk_fbm(p * vec3(3.0, 5.0, 3.0));
    // Spray from the wheels: thick low down, thinning to the waist, ragged edge.
    float low = 1.0 - smoothstep(0.12, 0.62 + n * 0.25, p.y);
    // Dust caught on flat tops (bonnet, roof) and in patches everywhere.
    float dust = smoothstep(0.55, 0.85, sk_fbm(p * 1.7 + 4.0)) * 0.35;
    float dirt = clamp((low * (0.55 + 0.45 * n) + dust) * uDirt, 0.0, 1.0);
    // Fine speckle in the paint, and faint orange-peel unevenness.
    float fleck = sk_noise(p * 160.0) - 0.5;
    diffuseColor.rgb *= 1.0 + fleck * 0.06 + (n - 0.5) * 0.05;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.34, 0.29), dirt * 0.62);
    vSkinDirt = dirt;
  }`)
        .replace('#include <common>', '#include <common>\nfloat vSkinDirt = 0.0;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, vSkinDirt);\n');
    } else if (kind === 'wood') {
      // Painted plank cabinet of a gerobak: horizontal boards, grain under
      // the paint, chips worn through to the wood, grime from the road.
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nfloat vSkinDirt = 0.0;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vSkin;
    float f = fract(p.y / 0.13 + 0.37);
    float seam = 1.0 - smoothstep(0.0, 0.05, min(f, 1.0 - f));
    float grain = sk_noise(vec3(p.x * 4.0 + p.z * 4.0, p.y * 60.0, p.z * 3.0)) - 0.5;
    float chips = smoothstep(0.74, 0.8, sk_fbm(p * 9.0 + 2.0));
    float low = 1.0 - smoothstep(0.35, 0.8, p.y);
    vSkinDirt = clamp((low * (0.5 + 0.5 * sk_fbm(p * 5.0)) + chips * 0.4) * uDirt, 0.0, 1.0);
    diffuseColor.rgb *= 1.0 - seam * 0.38 + grain * 0.08;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.47, 0.32, 0.19), chips * 0.85 * uDirt);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.24, 0.2), low * 0.35 * uDirt);
  }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, vSkinDirt);\n');
    } else if (kind === 'alu') {
      // Aluminium sheet: checker plate (bordes) bumps, brushed streaks, scuffs.
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nfloat vSkinDirt = 0.0;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vSkin;
    vec2 q = vec2(p.x + p.z, p.y) * 22.0;
    vec2 cell = floor(q);
    vec2 r = fract(q) - 0.5;
    // Alternate the bump direction cell by cell, as on real tread plate.
    if (mod(cell.x + cell.y, 2.0) > 0.5) r = r.yx;
    float bump = (1.0 - smoothstep(0.08, 0.16, abs(r.x + r.y * 0.35))) * (1.0 - smoothstep(0.2, 0.34, abs(r.y)));
    float brush = sk_noise(vec3(p.x * 3.0 + p.z * 3.0, p.y * 220.0, 1.0)) - 0.5;
    float scuff = smoothstep(0.7, 0.85, sk_fbm(p * 12.0));
    vSkinDirt = clamp(scuff * 0.6 * uDirt, 0.0, 1.0);
    diffuseColor.rgb *= 0.88 + bump * 0.28 + brush * 0.08;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.33, 0.3), vSkinDirt * 0.5);
  }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, vSkinDirt);\n');
    } else if (kind === 'glass') {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nfloat vSkinDirt = 0.0;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vSkin;
    // A dusty film, heavier at the bottom of each window, and dried water spots.
    float film = sk_fbm(p * 4.0) * (0.6 + 0.4 * (1.0 - smoothstep(0.9, 1.4, p.y)));
    float spots = smoothstep(0.9, 0.97, sk_noise(p * 55.0));
    vSkinDirt = clamp((smoothstep(0.35, 0.8, film) * 0.4 + spots * 0.2) * uDirt, 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.46), vSkinDirt * 0.16);
    // Seats and headrests just showing through the tint.
    float row = abs(fract(p.z / 0.95 + 0.2) - 0.5);
    float seat = (1.0 - smoothstep(0.12, 0.2, row)) * (1.0 - smoothstep(1.18, 1.3, p.y));
    diffuseColor.rgb *= mix(1.25, 0.45, seat);
  }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.4, vSkinDirt);\n');
    } else {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nfloat vSkinDirt = 0.0;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vSkin;
    // Rubber, plastic and steel: uneven, worn, dusty near the road.
    float n = sk_fbm(p * 9.0);
    float low = 1.0 - smoothstep(0.0, 0.5, p.y + 0.35);
    vSkinDirt = clamp((n * 0.6 + low * 0.4) * uDirt, 0.0, 1.0);
    diffuseColor.rgb *= 0.9 + n * 0.2;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.3, 0.27), vSkinDirt * 0.35);
  }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, vSkinDirt * 0.7);\n');
    }
  };
  mat.customProgramCacheKey = () => `vehicle-skin-${kind}`;
  return mat;
}

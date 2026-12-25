// Wear on vehicles, worked out in the shader from each model's own shape
// (models face +z, wheels on y = 0), so no UV layout or image is needed:
// road grime rising from the sills and wheel arches, dust settling, a fine
// speckle in the paint, and a dirty film on the glass. Every car has its own
// amount of dirt.

import * as THREE from 'three';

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

export type SkinKind = 'paint' | 'glass' | 'trim';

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
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.46), vSkinDirt * 0.22);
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

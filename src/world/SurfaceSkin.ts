// Wear and weather on the city's surfaces, worked out in the shader from where
// each point lies in the world: patched and oil-stained asphalt, chipped road
// paint, rain-streaked and mouldy walls, dusty ground, mossy roof tiles,
// windows with curtains by day and lights at night. One small noise texture,
// made at startup, feeds all of it, so nothing repeats like a tiled image and
// nothing is downloaded.
//
// Some geometry passes a number in the fourth colour component (MeshBatch
// `mark`), read here as `vMark`; 1 means "nothing special".

import * as THREE from 'three';
import { seededRandom } from '../geo/geometry2d';
import { CRACK_TILE, crackTexture } from './CrackTexture';

/** 0 by day, 1 at night: windows, lamps and pools of light follow it. */
export const NIGHT = { value: 0 };
/** Seconds, for leaves moving in the wind. */
export const WIND = { value: 0 };

/** Four independent, seamlessly tiling noises, one per channel. */
function noiseTexture(): THREE.DataTexture {
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  for (let ch = 0; ch < 4; ch++) {
    const rnd = seededRandom(900 + ch * 37);
    const out = new Float32Array(N * N);
    let amp = 1;
    for (const cells of ch === 3 ? [32, 64, 128] : [4, 8, 16, 32, 64]) {
      const v = Array.from({ length: cells * cells }, () => rnd());
      for (let y = 0; y < N; y++) {
        const fy = (y / N) * cells, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < N; x++) {
          const fx = (x / N) * cells, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
          const at = (i: number, j: number) => v[(j % cells) * cells + (i % cells)];
          out[y * N + x] += amp * ((at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy);
        }
      }
      amp *= 0.55;
    }
    let lo = Infinity, hi = -Infinity;
    for (const q of out) (lo = Math.min(lo, q)), (hi = Math.max(hi, q));
    for (let i = 0; i < out.length; i++) data[i * 4 + ch] = Math.round(((out[i] - lo) / (hi - lo)) * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
let noise: THREE.DataTexture | null = null;
let cracks: THREE.DataTexture | null = null;

export type Surface = 'asphalt' | 'paint' | 'paving' | 'ground' | 'grass' | 'plaster' | 'tiles' | 'metal' | 'trim' | 'glass' | 'water' | 'interior' | 'front' | 'path' | 'stone';

const HEAD = /* glsl */ `
varying vec3 vW;
varying vec3 vWN;
varying float vMark;
uniform sampler2D uNoise;
uniform float uNight;
float sfRough = -1.0;
vec3 sfGlow = vec3(0.0);
float sfHash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 23758.5453); }
`;

/** Small cracks in poured concrete, lying flat: a dark line with a lit lip beside it. */
const CONCRETE_CRACKS = /* glsl */ `
uniform sampler2D uCracks;
vec3 concreteCracks(vec3 col, vec2 p) {
  // Two layers, turned and sized differently, so the picture does not visibly repeat.
  vec2 q = vec2(p.y, -p.x) / 5.3 + 0.43;
  float more = smoothstep(0.3, 0.55, texture2D(uNoise, p * 0.047).g);
  float c = max(texture2D(uCracks, p / 3.6).r, texture2D(uCracks, q).r * more);
  float lip = max(texture2D(uCracks, (p + 0.012) / 3.6).r - c, 0.0);
  col *= 1.0 - smoothstep(0.03, 0.42, c) * 0.66;
  return col * (1.0 + lip * 0.3);
}
`;

/** Per surface: changes diffuseColor, may set sfRough and sfGlow. */
const BODY: Record<Surface, string> = {
  asphalt: /* glsl */ `
    vec2 p = vW.xz;
    float d = length(vW - cameraPosition);
    float near = 1.0 - smoothstep(35.0, 110.0, d);
    vec4 a = texture2D(uNoise, p * 0.011), b = texture2D(uNoise, p * 0.063 + 0.37), c = texture2D(uNoise, p * 0.41 + 0.11);
    vec3 col = diffuseColor.rgb * (0.80 + a.r * 0.30 + (b.g - 0.5) * 0.22);
    // Repairs: squared-off cuts filled with newer (dark) or older (pale) mix, tar round the edge.
    vec2 cell = floor(p / 6.5);
    float h = sfHash(cell);
    if (h < 0.34) {
      vec2 half_ = vec2(0.5 + 2.2 * sfHash(cell + 7.1), 0.4 + 1.1 * sfHash(cell + 3.7));
      if (sfHash(cell + 9.0) < 0.5) half_ = half_.yx;
      vec2 q = abs((fract(p / 6.5) - 0.5) * 6.5 + (c.rg - 0.5) * 0.12) - half_;
      float e = max(q.x, q.y);
      float inside = 1.0 - smoothstep(-0.02, 0.03, e);
      col = mix(col, col * (h < 0.22 ? 0.66 : 1.16), inside * (0.75 + 0.25 * near));
      col *= 1.0 - (1.0 - smoothstep(0.02, 0.07, abs(e))) * 0.45 * near;
    }
    // Wheels polish and darken their tracks; dust and grit collect by the kerb.
    float lat = abs(vMark);
    if (lat < 0.9999) {
      float track = smoothstep(0.12, 0.3, lat) * (1.0 - smoothstep(0.62, 0.82, lat));
      col *= 1.0 - track * 0.13;
      float dust = smoothstep(0.80, 0.99, lat + (b.r - 0.5) * 0.22);
      col = mix(col, vec3(0.30, 0.255, 0.20) * (0.8 + c.g * 0.4), dust * 0.55);
    }
    // Crazed cracking in tired stretches.
    float crack = 1.0 - smoothstep(0.0, 0.035, abs(c.b - 0.5));
    crack *= smoothstep(0.52, 0.66, b.b) * near;
    col *= 1.0 - crack * 0.5;
    // Oil drips.
    col *= 1.0 - smoothstep(0.70, 0.80, c.r) * smoothstep(0.45, 0.62, b.a) * 0.42 * near;
    // Shallow damp patches still drying after the last rain.
    float wet = smoothstep(0.66, 0.76, a.g * 0.75 + b.r * 0.35 - 0.02);
    col *= 1.0 - wet * 0.42;
    sfRough = mix(0.94, 0.30, wet);
    // Manhole covers.
    vec2 mc = floor(p / 21.0);
    if (sfHash(mc + 2.3) < 0.55 && near > 0.0) {
      vec2 mp = (fract(p / 21.0) - 0.5) * 21.0 - (vec2(sfHash(mc + 4.0), sfHash(mc + 5.0)) - 0.5) * 12.0;
      float r = length(mp);
      if (r < 0.46) {
        float grid = step(0.55, fract(mp.x * 9.0)) * step(0.55, fract(mp.y * 9.0));
        vec3 iron = vec3(0.075, 0.068, 0.062) * (1.0 + grid * 0.9);
        col = mix(col, r > 0.38 ? vec3(0.17, 0.165, 0.155) : iron, near);
        sfRough = r > 0.38 ? 0.9 : 0.55;
      }
    }
    diffuseColor.rgb = col;`,
  paint: /* glsl */ `
    vec2 p = vW.xz;
    vec4 b = texture2D(uNoise, p * 0.05 + 0.2), c = texture2D(uNoise, p * 0.9);
    // Worn through where tyres cross it.
    if (c.r * 0.6 + c.a * 0.4 + (b.g - 0.5) * 0.55 > 0.66) discard;
    diffuseColor.rgb *= 0.62 + b.r * 0.22 + c.g * 0.16;`,
  paving: /* glsl */ `
    vec2 p = vW.xz;
    vec4 a = texture2D(uNoise, p * 0.023), b = texture2D(uNoise, p * 0.17 + 0.4), c = texture2D(uNoise, p * 0.7);
    vec3 col = diffuseColor.rgb * (0.70 + a.r * 0.34 + (b.g - 0.5) * 0.3);
    // Yellow guiding blocks along the main pavements, scuffed.
    if (vMark > 1.5) {
      float t = vMark - 2.0;
      if (t > 0.40 && t < 0.58) {
        float ridge = 0.86 + 0.14 * smoothstep(0.2, 0.5, abs(fract(t * 40.0) - 0.5) * 2.0);
        col = mix(vec3(0.50, 0.33, 0.055) * ridge, col, smoothstep(0.45, 0.8, b.b) * 0.7);
      }
    }
    // Moss in damp corners, spills, dirt trodden in.
    col = mix(col, vec3(0.10, 0.125, 0.05), smoothstep(0.60, 0.80, a.g + (c.r - 0.5) * 0.35) * 0.38);
    col *= 1.0 - smoothstep(0.66, 0.78, b.r) * 0.38;
    diffuseColor.rgb = concreteCracks(col, p);`,
  path: /* glsl */ `
    diffuseColor.rgb = concreteCracks(diffuseColor.rgb, vW.xz);`,
  ground: /* glsl */ `
    // Open land is lawn (green on the map as well): a little drier than a kept park, worn bare in places.
    vec2 p = vW.xz;
    vec4 a = texture2D(uNoise, p * 0.03), b = texture2D(uNoise, p * 0.21 + 0.3), c = texture2D(uNoise, p * 0.61);
    vec3 tone = vec3(0.84, 0.86, 0.66);
    float worn = 0.0;
    if (vMark > 5.0) {
      // A block of empty land: tens tell its kind, the fraction fades out at its rim.
      float k = floor(vMark / 10.0);
      if ((vMark - k * 10.0) + (b.g - 0.5) * 1.1 + (c.r - 0.5) * 0.5 < 0.5) discard;
      tone = k < 1.5 ? vec3(0.70, 0.78, 0.58) : k < 2.5 ? vec3(0.92, 0.90, 0.66) : k < 3.5 ? vec3(0.82, 0.84, 0.70) : vec3(0.74, 0.86, 0.58);
      worn = k < 1.5 ? 0.06 : k < 2.5 ? 0.1 : k < 3.5 ? 0.08 : -0.06;
    }
    vec3 col = diffuseColor.rgb * tone * (0.72 + a.r * 0.5);
    float bare = smoothstep(0.62, 0.76, a.g * 0.65 + b.r * 0.4 + worn);
    col = mix(col, vec3(0.235, 0.185, 0.125) * (0.8 + b.g * 0.4), bare * 0.75);
    if (vMark > 45.0) {
      // The bank of some water (PLOT_MARK, BANK_MARK): earth, trodden and stony, dark and wet along the waterline, with tufts further up.
      float up = vMark < 55.0 ? 1.0 - (vMark - 50.0) / 1.5 : 0.0;
      vec3 earth = mix(vec3(0.20, 0.145, 0.09), vec3(0.34, 0.265, 0.175), smoothstep(0.3, 0.75, a.b * 0.5 + b.r * 0.6)) * (0.82 + c.g * 0.36);
      float damp = 1.0 - smoothstep(0.08, 0.42, up + (b.b - 0.5) * 0.3);
      earth *= 1.0 - damp * 0.5;
      sfRough = mix(1.0, 0.55, damp);
      col = mix(earth, col, smoothstep(0.66, 0.74, b.g * 0.6 + up * 0.5) * 0.85);
    }
    // Pebbles and scraps.
    col *= 1.0 + (step(0.84, c.a) - step(c.a, 0.14)) * 0.12;
    diffuseColor.rgb = col;`,
  grass: /* glsl */ `
    vec2 p = vW.xz;
    vec4 a = texture2D(uNoise, p * 0.03), b = texture2D(uNoise, p * 0.21 + 0.3);
    vec3 col = diffuseColor.rgb * vec3(0.80, 0.86, 0.70) * (0.72 + a.r * 0.5);
    float bare = smoothstep(0.60, 0.74, a.g * 0.65 + b.r * 0.4);
    diffuseColor.rgb = mix(col, vec3(0.235, 0.185, 0.125) * (0.8 + b.g * 0.4), bare * 0.8);`,
  plaster: /* glsl */ `
    float up = abs(vWN.y);
    if (up < 0.5) {
      float u = vW.x * vWN.z - vW.z * vWN.x; // metres along the wall
      float y = vW.y;
      vec2 q = vec2(u, y);
      vec4 a = texture2D(uNoise, q * 0.021 + vWN.xz * 0.3), b = texture2D(uNoise, q * 0.13), s = texture2D(uNoise, vec2(u * 0.23, y * 0.012 + 0.3));
      vec3 col = diffuseColor.rgb;
      col *= 0.86 + a.r * 0.2 + (b.g - 0.5) * 0.08;
      // Paint renewed in one spot, never quite the same shade.
      col = mix(col, col * 1.1, smoothstep(0.60, 0.62, a.b) * 0.7);
      // Rain runs down from the roof edge: long dark streaks, black mould near the top.
      bool house = vMark > 1.5;
      float top = house ? mod(vMark, 16.0) - 0.5 : vMark < 0.0 ? -vMark : 9.0;
      float run = smoothstep(0.50, 0.82, s.r) * (0.30 + 0.70 * exp(-top * 0.34)) + smoothstep(0.62, 0.85, s.g) * 0.28;
      col = mix(col, col * vec3(0.44, 0.42, 0.38), clamp(run, 0.0, 1.0) * 0.72);
      float mould = smoothstep(0.42, 0.75, b.r + 0.55 * exp(-top * 1.3) - 0.22);
      col = mix(col, vec3(0.085, 0.085, 0.072), mould * 0.42 * exp(-top * 0.55));
      // Splashed mud and rising damp at the foot.
      float low = 1.0 - smoothstep(0.15, 0.75 + b.r * 0.75, y);
      col = mix(col, vec3(0.135, 0.118, 0.090), low * 0.56);
      // Hairline cracks.
      float crack = (1.0 - smoothstep(0.0, 0.007, abs(b.b - 0.5))) * smoothstep(0.62, 0.74, a.g) * (1.0 - smoothstep(12.0, 30.0, length(vW - cameraPosition)));
      col *= 1.0 - crack * 0.28;
      if (house) {
        // Fine cracks and small clefts in the paint, each house with its own.
        float k = floor(vMark / 16.0);
        float w = texture2D(uCracks, q / ${CRACK_TILE.toFixed(1)} + vec2(k * 0.37 + vWN.x * 0.23, k * 0.61 + vWN.z * 0.31)).r;
        col *= 1.0 - w * 0.62;
      }
      diffuseColor.rgb = col;
    } else {
      // Flat roofs: stained screed, dried puddles.
      vec4 a = texture2D(uNoise, vW.xz * 0.05), b = texture2D(uNoise, vW.xz * 0.29);
      diffuseColor.rgb *= 0.55 + a.r * 0.45 + (b.g - 0.5) * 0.2;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.09, 0.075), smoothstep(0.58, 0.72, a.g) * 0.45);
    }`,
  tiles: /* glsl */ `
    vec4 a = texture2D(uNoise, vW.xz * 0.045 + vW.y * 0.03), b = texture2D(uNoise, vW.xz * 0.31);
    vec3 col = diffuseColor.rgb * (0.68 + a.r * 0.42 + (b.g - 0.5) * 0.3);
    col = mix(col, vec3(0.062, 0.062, 0.050), smoothstep(0.50, 0.72, a.g + (b.r - 0.5) * 0.4) * 0.52);
    col = mix(col, vec3(0.13, 0.15, 0.065), smoothstep(0.62, 0.76, a.b + (b.b - 0.5) * 0.3) * 0.32);
    diffuseColor.rgb = col;`,
  metal: /* glsl */ `
    vec4 a = texture2D(uNoise, (vW.xz + vW.y) * 0.12), b = texture2D(uNoise, (vW.xz + vW.y) * 0.8);
    float rust = smoothstep(0.52, 0.72, a.r + (b.g - 0.5) * 0.4);
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + a.g * 0.3), vec3(0.20, 0.090, 0.040) * (0.7 + b.r * 0.6), rust * 0.65);
    sfRough = mix(0.5, 0.92, rust);`,
  trim: /* glsl */ `
    vec2 q = vec2(vW.x + vW.z * 0.73, vW.y + (vW.x - vW.z) * 0.31);
    vec4 a = texture2D(uNoise, q * 0.09), b = texture2D(uNoise, q * 0.9);
    diffuseColor.rgb *= 0.74 + a.r * 0.32 + (b.g - 0.5) * 0.16;
    float low = (1.0 - smoothstep(0.0, 0.5, vW.y)) * 0.32;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.14, 0.11), low * (0.4 + a.g));`,
  stone: /* glsl */ `
    // Graves (Tombs): polished granite 1, marble 2, glazed tiles 3, cement 4.
    vec2 q = vec2(vW.x + vW.z * 0.73, vW.y + (vW.x - vW.z) * 0.31);
    vec4 a = texture2D(uNoise, q * 0.17), b = texture2D(uNoise, q * 1.3 + 0.2), c = texture2D(uNoise, q * 6.1);
    vec3 col = diffuseColor.rgb;
    if (vMark < 1.5) {
      col *= 0.86 + (c.a - 0.5) * 0.5 + (b.a - 0.5) * 0.3;
      col += vec3(0.10, 0.10, 0.105) * smoothstep(0.70, 0.82, c.a) * (0.4 + b.r);
      sfRough = 0.2 + a.g * 0.12;
    } else if (vMark < 2.5) {
      float vein = 1.0 - smoothstep(0.0, 0.05, abs(a.r * 0.6 + b.g * 0.4 - 0.5));
      col *= mix(vec3(0.96 + (b.r - 0.5) * 0.1), vec3(0.62, 0.64, 0.67), vein * 0.55);
      sfRough = 0.34 + b.g * 0.16;
    } else if (vMark < 3.5) {
      vec2 t = vUvPane / 0.2, f = abs(fract(t) - 0.5);
      col *= 0.92 + 0.14 * sfHash(floor(t));
      float joint = smoothstep(0.465, 0.485, max(f.x, f.y));
      col = mix(col, vec3(0.33, 0.31, 0.27), joint);
      sfRough = mix(0.16, 0.9, joint);
    } else {
      col *= 0.7 + a.r * 0.34 + (b.g - 0.5) * 0.3 + (c.a - 0.5) * 0.16;
      sfRough = 0.95;
    }
    // Rain and earth: streaks down the sides, dust on what lies flat, splashes and moss at the foot.
    float up = abs(vWN.y), old = vMark > 3.5 ? 1.0 : 0.4;
    float run = texture2D(uNoise, vec2(q.x * 0.9, vW.y * 0.08)).g;
    col *= 1.0 - (1.0 - up) * smoothstep(0.52, 0.75, run) * 0.35 * (0.4 + old);
    float dust = up * smoothstep(0.5, 0.8, a.g * 0.6 + b.r * 0.5) * 0.35;
    float foot = (1.0 - smoothstep(0.0, 0.28, vW.y)) * (0.35 + a.b * 0.5);
    float moss = smoothstep(0.55, 0.75, a.b * 0.5 + b.g * 0.55 + foot * 0.25) * old * 0.7;
    col = mix(col, vec3(0.36, 0.31, 0.24), dust);
    col = mix(col, vec3(0.17, 0.135, 0.095), foot * 0.6);
    col = mix(col, vec3(0.105, 0.14, 0.05), moss);
    sfRough = mix(sfRough, 0.95, clamp(dust * 2.0 + foot + moss, 0.0, 1.0));
    diffuseColor.rgb = max(col, vec3(0.0));`,
  glass: /* glsl */ `
    if (vMark > 1.5) {
      // A window: 2.x is a home or shop (3.x with security bars), 4.x an office. The fraction picks what is behind it.
      vec2 uv = vUvPane;
      float seed = fract(vMark);
      vec3 col = diffuseColor.rgb;
      float lit = 0.0;
      vec3 lamp = vec3(1.0, 0.72, 0.40);
      if (vMark < 3.99) {
        float fold = 0.72 + 0.28 * sin(uv.x * 46.0 + sin(uv.x * 11.0 + seed * 40.0) * 2.0);
        vec3 cloth = seed < 0.18 ? vec3(0.50, 0.44, 0.34) : seed < 0.3 ? vec3(0.30, 0.13, 0.11) : seed < 0.42 ? vec3(0.16, 0.24, 0.25) : vec3(0.55, 0.54, 0.50);
        float open = seed < 0.42 ? 0.10 : seed < 0.72 ? 0.62 : 1.2;
        float curtain = smoothstep(open - 0.02, open + 0.02, abs(uv.x - 0.5) * 2.0);
        // The room behind: darker toward the floor, a pale ceiling line.
        col *= 0.5 + 0.5 * uv.y;
        col = mix(col, cloth * fold * 0.62, curtain * 0.85);
        lit = step(fract(seed * 7.31), 0.46);
        lamp = fract(seed * 13.7) < 0.45 ? vec3(0.86, 0.94, 1.0) : lamp;
        sfGlow = lit * lamp * mix(vec3(0.62) * (0.35 + 0.65 * uv.y), cloth * fold * 1.5, curtain) * uNight * 1.05;
      } else {
        vec2 g = vec2(vMark < 4.5 ? 3.0 : 2.0, 1.0);
        vec2 k = uv * g;
        float s = sfHash(floor(k) + floor(seed * 971.0));
        vec2 f = fract(k);
        float mull = step(0.965, abs(f.x - 0.5) * 2.0) + step(0.985, abs(f.y - 0.5) * 2.0);
        float blind = step(1.0 - s * 0.75, f.y);
        col *= 0.75 + s * 0.6;
        col = mix(col, vec3(0.42, 0.42, 0.39) * (0.8 + 0.2 * sin(f.y * 190.0)), blind * 0.55);
        lit = step(fract(s * 9.17), 0.40);
        sfGlow = lit * vec3(0.80, 0.90, 1.0) * (0.35 + 0.45 * f.y) * (1.0 - blind * 0.45) * uNight * 0.8;
        col = mix(col, vec3(0.13, 0.135, 0.14), min(1.0, mull));
        sfGlow *= 1.0 - min(1.0, mull);
      }
      if (vMark >= 3.0 && vMark < 3.99) {
        // Tralis: painted iron bars over the ground-floor windows.
        vec2 t = abs(fract(uv * vec2(4.0, 3.0)) - 0.5);
        float ring = abs(length((fract(uv * vec2(2.0, 1.5)) - 0.5) * vec2(1.0, 1.5)) - 0.26);
        float bar = max(max(step(0.455, t.x), step(0.475, t.y)), 1.0 - smoothstep(0.02, 0.035, ring));
        col = mix(col, seed < 0.5 ? vec3(0.62, 0.61, 0.57) : vec3(0.035), bar);
        sfGlow *= 1.0 - bar;
      }
      // Dust along the lower edge.
      col = mix(col, vec3(0.30, 0.28, 0.24), (1.0 - smoothstep(0.0, 0.22, uv.y)) * 0.28);
      diffuseColor.rgb = col;
    }`,
  interior: /* glsl */ `
    // Goods seen inside a shop: dim, shaded under each board and toward the back, dusty glass in front.
    float y = vW.y;
    vec4 a = texture2D(uNoise, vec2(vW.x + vW.z, y) * 0.16);
    vec3 col = diffuseColor.rgb;
    col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 0.72) * (0.34 + a.r * 0.4);
    col *= 0.55 + 0.45 * smoothstep(3.4, 1.4, y);
    diffuseColor.rgb = col;`,
  front: /* glsl */ `
    // The room is painted with its own light; here only dust on the panes and splashes along the foot.
    vec4 a = texture2D(uNoise, vec2(vW.x + vW.z, vW.y) * 0.22);
    vec3 col = diffuseColor.rgb * (0.66 + a.r * 0.24);
    col = mix(col, vec3(0.30, 0.28, 0.24), (1.0 - smoothstep(0.1, 0.55, vW.y)) * (0.12 + a.g * 0.25));
    diffuseColor.rgb = col;`,
  water: /* glsl */ `
    vec4 a = texture2D(uNoise, vW.xz * 0.06), b = texture2D(uNoise, vW.xz * 0.4);
    diffuseColor.rgb *= 0.6 + a.r * 0.6;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.15, 0.06), smoothstep(0.6, 0.72, a.g + (b.r - 0.5) * 0.4) * 0.6);`,
};

/** The same ground, roofs and water where somebody looks after them (mark 0): the grounds of the landmarks. */
const KEPT: Partial<Record<Surface, string>> = {
  paving: 'diffuseColor.rgb *= 0.9 + texture2D(uNoise, vW.xz * 0.05).r * 0.2;',
  path: 'diffuseColor.rgb *= 0.9 + texture2D(uNoise, vW.xz * 0.05).r * 0.2;',
  paint: 'diffuseColor.rgb *= 0.94 + texture2D(uNoise, vW.xz * 0.05).r * 0.1;',
  tiles: 'diffuseColor.rgb *= 0.84 + texture2D(uNoise, vW.xz * 0.045 + vW.y * 0.03).r * 0.3;',
  grass: 'diffuseColor.rgb *= vec3(0.80, 0.90, 0.66) * (0.78 + texture2D(uNoise, vW.xz * 0.05).r * 0.36);',
  water: 'diffuseColor.rgb *= 0.8 + texture2D(uNoise, vW.xz * 0.11).r * 0.4;',
};

/**
 * Mirror-like surfaces only know the sky. Below an uneven skyline they should
 * see the dark street opposite, so the reflection is dimmed there.
 */
export const skyline = (dim: number, soft: number): string => /* glsl */ `
{
  vec3 wr = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
  float az = atan(wr.x, wr.z) * 5.0;
  float roof = 0.10 + 0.16 * fract(sin(floor(az) * 91.7) * 437.5) + 0.03 * sin(az * 9.0);
  radiance *= mix(${dim.toFixed(2)}, 1.0, smoothstep(roof - ${soft.toFixed(3)}, roof + ${soft.toFixed(3)}, wr.y));
}`;

/** Give one of the shared city materials its wear. */
export function surface(mat: THREE.MeshStandardMaterial, kind: Surface): THREE.MeshStandardMaterial {
  noise ??= noiseTexture();
  const uNoise = { value: noise };
  const panes = kind === 'glass', uvs = panes || kind === 'stone';
  const walls = kind === 'plaster';
  const flat = kind === 'paving' || kind === 'path'; // concrete underfoot
  if (walls || flat) cracks ??= crackTexture();
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = uNoise;
    sh.uniforms.uNight = NIGHT;
    if (walls || flat) sh.uniforms.uCracks = { value: cracks };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\nvarying vec3 vWN;\nvarying float vMark;${uvs ? '\nvarying vec2 vUvPane;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    vec4 q = vec4(transformed, 1.0);
    vec3 qn = objectNormal;
    #ifdef USE_INSTANCING
      q = instanceMatrix * q;
      qn = mat3(instanceMatrix) * qn;
    #endif
    vW = (modelMatrix * q).xyz;
    vWN = normalize(mat3(modelMatrix) * qn);
    vMark = color.a;
    ${uvs ? 'vUvPane = uv;' : ''}
  }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${uvs ? 'varying vec2 vUvPane;\n' : ''}${walls ? 'uniform sampler2D uCracks;\n' : ''}${HEAD}${flat ? CONCRETE_CRACKS : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${KEPT[kind] ? `if (abs(vMark) < 0.5) { ${KEPT[kind]} } else ` : ''}{${BODY[kind]}\n}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (sfRough >= 0.0) roughnessFactor = sfRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += sfGlow;');
    // The open sea (mark 0.3) has no skyline to mirror.
    if (panes || kind === 'water') sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${panes ? '' : 'if (vMark < 0.1 || vMark > 0.5) '}${skyline(0.3, 0.025)}`);
  };
  mat.customProgramCacheKey = () => `surface-${kind}`;
  return mat;
}

/**
 * Leaves: they sway a little, each card is shaded by the crown it belongs to
 * (not by which way it happens to face), and sunlight shows through them.
 */
export function foliage(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;\nvarying vec3 vLeafN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    vec3 at = transformed;
    #ifdef USE_INSTANCING
      at += instanceMatrix[3].xyz;
    #endif
    float gust = sin(uWind * 0.7 + at.x * 0.13 + at.z * 0.09) * 0.5 + 0.5;
    float k = 0.018 * smoothstep(0.3, 4.0, transformed.y) * (0.5 + gust);
    transformed.x += sin(uWind * 1.9 + at.x * 0.9 + at.y * 1.3) * k * 2.4;
    transformed.z += cos(uWind * 1.6 + at.z * 0.8 + at.y * 1.1) * k * 2.0;
  }
  vLeafN = normalize(transformedNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeafN;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  {
    // Never turned away from the eye, or the edges of the crown would glare.
    vec3 eye = normalize(vViewPosition);
    normal = normalize(vLeafN);
    normal = normalize(normal + eye * max(0.0, 0.25 - dot(normal, eye)));
  }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
    reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(0.95, 1.05, 0.45) * pow(saturate(dot(-directionalLights[0].direction, geometryViewDir)), 3.0) * 0.12;
  #endif`);
  };
  mat.customProgramCacheKey = () => 'foliage';
  return mat;
}

/** Make a lamp material glow in its own vertex colour rather than white. */
export function tintGlow(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
  };
  mat.customProgramCacheKey = () => 'tint-glow';
  return mat;
}

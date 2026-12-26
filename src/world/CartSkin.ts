// Surfaces of a gerobak, worked out in the shader from the cart's own shape, so
// one mesh carries them all: every vertex is marked with what it is made of
// (`MeshBatch.tag`). Fine patterns fade out before they get too small to draw.

import * as THREE from 'three';
import { NOISE } from './PersonSkin';

/** What a part of a cart is made of. */
export const K = {
  plain: 1, // enamel, plastic
  plank: 2, // painted boards
  timber: 3, // bare or varnished wood
  plate: 4, // aluminium tread plate (bordes)
  sheet: 5, // smooth aluminium and stainless: counters, pots
  terpal: 6, // tarpaulin
  weave: 7, // rattan, bamboo
  rubber: 8,
  iron: 9, // painted steel, rusting
  black: 10, // sooty cast iron
  fried: 11, // anything out of the oil, bread, meat
  glow: 12, // coals, gas flame, bulbs
  leaf: 13, // vegetables, fruit skins
  foam: 14, // styrofoam, crushed ice, rice
  zinc: 15, // corrugated roofing sheet
  clay: 16, // earthenware, stone
  card: 17, // cardboard, sacking
} as const;

const DECLARE = /* glsl */ `
varying vec3 vFace;
float ctH = 0.0, ctRough = 0.7, ctMetal = 0.0, ctGlow = 0.0;
vec3 ct_bump(vec3 P, vec3 N, float h, float side) {
  vec3 sx = dFdx(P), sy = dFdy(P);
  vec3 r1 = cross(sy, N), r2 = cross(N, sx);
  float det = dot(sx, r1) * side;
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * N - g);
}
`;

const SURFACE = /* glsl */ `
{
  float kind = floor(vColor.a + 0.5);
  diffuseColor.a = 1.0;
  vec3 p = vSkin, fn = abs(vFace), col = diffuseColor.rgb;
  // Along the surface: x runs with it, y up it (or across it, on a flat top).
  vec2 c = fn.y > 0.7 ? vec2(p.z, p.x) : fn.x > 0.7 ? vec2(p.z, p.y) : fn.z > 0.7 ? vec2(p.x, p.y) : vec2(p.x + p.z, p.y);
  float px = length(fwidth(p));
  float fine = clamp(1.7 - px * 130.0, 0.0, 1.0), mid = clamp(1.7 - px * 40.0, 0.0, 1.0);
  float n = sk_fbm(p * 7.0), big = sk_noise(p * 2.3 + 5.0);
  float low = 1.0 - smoothstep(0.3, 0.85, p.y + n * 0.2);
  vec3 mud = vec3(0.2, 0.165, 0.125);
  if (kind < 1.5) {
    col *= 0.92 + n * 0.14;
    col = mix(col, mud, low * 0.22);
    ctRough = 0.45 + n * 0.2;
  } else if (kind < 2.5) {
    // Painted boards: joints, nail heads, brush marks, paint flaking to wood and primer.
    float row = c.y / 0.115 + 0.35, f = fract(row);
    float seam = 1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f));
    float brush = sk_noise(vec3(c.x * 5.0, c.y * 170.0, 3.0)) - 0.5;
    float fl = sk_fbm(vec3(c.x * 6.0, c.y * 15.0, floor(row)) + 11.0) + seam * 0.1 + low * 0.08;
    float chip = smoothstep(0.7, 0.72, fl), edge = smoothstep(0.66, 0.7, fl) - chip;
    vec2 nail = vec2(fract(c.x / 0.41) - 0.5, f - 0.5) * vec2(0.41, 0.115);
    float head = 1.0 - smoothstep(0.003, 0.005, length(nail));
    vec3 wood = vec3(0.3, 0.17, 0.085) * (0.75 + 0.5 * sk_noise(vec3(c.x * 6.0, c.y * 130.0, 1.0)));
    col *= (0.95 + brush * 0.16 * mid + (big - 0.5) * 0.22);
    col = mix(col, col * 1.3 + 0.03, edge * 0.6);
    col = mix(col, wood, chip);
    col *= 1.0 - seam * 0.55 * mid;
    col = mix(col, vec3(0.16, 0.07, 0.035), head * 0.8 * fine);
    col = mix(col, vec3(0.2, 0.09, 0.04), smoothstep(0.02, 0.0, abs(nail.x)) * step(nail.y, 0.0) * 0.25 * n * mid); // rust runs
    col = mix(col, mud, low * 0.4);
    ctH = (-seam * 0.0022 - chip * 0.0009 + brush * 0.0004) * mid;
    ctRough = mix(0.5, 0.9, max(chip, low));
  } else if (kind < 3.5) {
    // Varnished timber: wavy grain, a knot here and there, darker joints.
    float row = c.y / 0.105 + 0.2, f = fract(row);
    float seam = 1.0 - smoothstep(0.0, 0.06, min(f, 1.0 - f));
    vec3 q = vec3(c.x * 1.6, c.y * 11.0, floor(row) * 3.7);
    float w = sk_fbm(q);
    float ring = sin((w * 9.0 + c.y * 60.0) * 3.0) * 0.5 + 0.5;
    float pore = sk_noise(vec3(c.x * 22.0, c.y * 420.0, 2.0));
    col *= 0.62 + ring * 0.34 * mid + 0.17 * (1.0 - mid) + w * 0.35;
    col *= 1.0 - smoothstep(0.62, 0.9, pore) * 0.35 * fine;
    col *= 1.0 - seam * 0.5 * mid;
    col = mix(col, mud, low * 0.35);
    ctH = (-seam * 0.002 + ring * 0.0004) * mid;
    ctRough = 0.5 + w * 0.3;
  } else if (kind < 4.5) {
    // Tread plate: raised bars, turned crosswise from one to the next, bright where feet and rags rub them.
    vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * c * 34.0, cell = floor(q), r = fract(q) - 0.5;
    if (mod(cell.x + cell.y, 2.0) > 0.5) r = r.yx;
    float bar = (1.0 - smoothstep(0.1, 0.17, abs(r.x))) * (1.0 - smoothstep(0.3, 0.42, abs(r.y)));
    float grime = smoothstep(0.42, 0.75, n);
    col *= 0.62 + bar * 0.34 * mid + 0.1 * (1.0 - mid);
    col = mix(col, vec3(0.16, 0.14, 0.12), grime * (1.0 - bar * 0.7) * 0.45 + low * 0.18);
    ctH = bar * 0.0016 * mid;
    ctRough = mix(0.34, 0.75, grime);
    ctMetal = 0.7;
  } else if (kind < 5.5) {
    // Sheet and pots: brushed, dented, smudged with grease, soot near the flame.
    float brush = sk_noise(vec3(c.x * 4.0, c.y * 260.0, 1.0)) - 0.5;
    float dent = sk_noise(p * 15.0);
    float grease = smoothstep(0.5, 0.8, sk_fbm(p * 11.0 + 3.0));
    col *= 0.8 + brush * 0.16 * fine + dent * 0.14;
    col = mix(col, vec3(0.3, 0.24, 0.16), grease * 0.22);
    ctH = dent * 0.0022;
    ctRough = 0.28 + grease * 0.35 + brush * 0.1;
    ctMetal = 0.72;
  } else if (kind < 6.5) {
    // Tarpaulin: woven strands, creases, bleached by the sun on top, mildew in the folds.
    vec2 q = c * 210.0;
    float strand = (mod(floor(q.x) + floor(q.y), 2.0) - 0.5) * fine;
    float crease = abs(sk_noise(vec3(p.x * 6.0, p.y * 5.0, p.z * 3.2)) - 0.5) * 2.0;
    float fold = 1.0 - smoothstep(0.0, 0.1, crease);
    float sun = smoothstep(0.35, 0.8, sk_fbm(p * 2.6)) * step(0.0, vFace.y);
    col *= 0.93 + strand * 0.13 + (n - 0.5) * 0.24;
    col = mix(col, col * 0.65 + 0.24 * (col.r + col.g + col.b) * 0.4 + 0.05, sun * 0.3);
    col *= 1.0 - fold * 0.24;
    col = mix(col, vec3(0.1, 0.095, 0.075), smoothstep(0.66, 0.8, sk_fbm(p * 5.0 + 9.0)) * 0.4);
    ctH = strand * 0.0003 + smoothstep(0.0, 0.5, crease) * 0.006;
    ctRough = 0.62;
  } else if (kind < 7.5) {
    // Over and under: split bamboo and rattan.
    float around = fn.y > 0.7 ? c.x : atan(p.x, p.z + 0.001) * 0.3 + p.z * 0.6;
    vec2 q = vec2(around, c.y) * vec2(38.0, 52.0), r = fract(q);
    bool over = mod(floor(q.x) + floor(q.y), 2.0) > 0.5;
    float round_ = over ? sin(r.y * 3.1416) : sin(r.x * 3.1416);
    float tone = sk_noise(vec3(floor(q), 4.0));
    col *= mix(0.72, (over ? 1.0 : 0.76) * (0.35 + 0.65 * round_) * (0.8 + tone * 0.35), mid);
    ctH = round_ * 0.0022 * mid;
    ctRough = 0.75;
  } else if (kind < 8.5) {
    col *= 0.8 + n * 0.4;
    col = mix(col, vec3(0.24, 0.2, 0.155), smoothstep(0.35, 0.7, n) * 0.5);
    ctRough = 0.95;
  } else if (kind < 9.5) {
    // Painted steel gone rusty at the joints.
    float r = sk_fbm(p * 15.0 + 2.0) + low * 0.09;
    float rust = smoothstep(0.55, 0.64, r);
    vec3 ox = mix(vec3(0.17, 0.055, 0.02), vec3(0.4, 0.15, 0.045), sk_noise(p * 70.0));
    col = mix(col * (0.9 + n * 0.2), ox, rust * 0.9);
    ctH = (rust * 0.0007 + rust * sk_noise(p * 160.0) * 0.0005) * mid;
    ctRough = mix(0.42, 0.95, rust);
    ctMetal = 0.35 * (1.0 - rust);
  } else if (kind < 10.5) {
    float crust = sk_fbm(p * 26.0);
    col = mix(col * (0.6 + crust * 0.8), vec3(0.085, 0.05, 0.03), smoothstep(0.55, 0.75, crust) * 0.6);
    ctH = crust * 0.0014 * mid;
    ctRough = 0.38 + crust * 0.4;
    ctMetal = 0.4;
  } else if (kind < 11.5) {
    // Golden crust: blisters, browned high spots, oily shine.
    float crust = sk_fbm(p * 58.0), brown = smoothstep(0.48, 0.75, sk_fbm(p * 24.0 + 7.0));
    col *= 0.78 + crust * 0.45;
    col = mix(col, col * vec3(0.52, 0.36, 0.25), brown * 0.75);
    ctH = crust * 0.0035 * fine;
    ctRough = 0.38 + crust * 0.3;
  } else if (kind < 12.5) {
    ctGlow = 0.75 + 0.5 * sk_noise(p * 45.0);
    ctRough = 0.9;
  } else if (kind < 13.5) {
    // Veins and ribs, paler and darker patches, a waxy skin.
    float vein = sk_noise(vec3(p.x * 95.0, p.y * 24.0, p.z * 95.0));
    col *= 0.72 + vein * 0.36 * mid + 0.18 * (1.0 - mid) + (sk_noise(p * 21.0) - 0.5) * 0.4;
    col = mix(col, col * vec3(1.35, 1.2, 0.7), smoothstep(0.6, 0.85, n) * 0.4);
    ctH = vein * 0.0011 * mid;
    ctRough = 0.42;
  } else if (kind < 14.5) {
    float bead = sk_noise(p * 170.0);
    col *= 0.88 + mix(0.08, bead * 0.2, fine);
    col = mix(col, vec3(0.42, 0.38, 0.32), low * 0.3 + smoothstep(0.62, 0.8, n) * 0.18);
    ctH = bead * 0.0011 * fine;
    ctRough = 0.7;
  } else if (kind < 15.5) {
    // Corrugated sheet, the paint worn off the ridges, rust along the edges.
    float wave = sin(p.z * 82.0);
    float rust = smoothstep(0.58, 0.72, sk_fbm(vec3(p.x * 3.0, p.y * 6.0, p.z * 9.0) + 21.0));
    col *= 0.85 + wave * 0.15 * mid;
    col = mix(col, vec3(0.45, 0.46, 0.46), smoothstep(0.7, 1.0, wave) * n * 0.6 * mid);
    col = mix(col, vec3(0.27, 0.1, 0.035), rust * 0.75);
    ctH = wave * 0.0055 * mid;
    ctRough = mix(0.45, 0.9, rust);
    ctMetal = 0.3 * (1.0 - rust);
  } else if (kind < 16.5) {
    float grit = sk_noise(p * 210.0), band = sk_noise(vec3(1.0, p.y * 75.0, 2.0));
    col *= 0.76 + n * 0.3 + (grit - 0.5) * 0.18 * fine + band * 0.12;
    ctH = (grit * 0.0008 + band * 0.0008) * fine;
    ctRough = 0.86;
  } else {
    // Cardboard and sacking: fluted, creased, stained.
    float flute = sin(c.x * 640.0) * 0.5 + 0.5;
    col *= 0.84 + flute * 0.07 * fine + (n - 0.5) * 0.38;
    col = mix(col, col * vec3(0.6, 0.53, 0.46), smoothstep(0.55, 0.75, sk_fbm(p * 8.0 + 13.0)) * 0.5);
    ctH = n * 0.005;
    ctRough = 0.93;
  }
  diffuseColor.rgb = col;
}
`;

/** One material for a whole cart. */
export function cartMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDirt = { value: 0.5 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSkin;\nvarying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;\nvFace = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE + DECLARE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(ctRough, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = ctMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = ct_bump(-vViewPosition, normal, ctH, faceDirection);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ctGlow;');
  };
  mat.customProgramCacheKey = () => 'cart';
  return mat;
}

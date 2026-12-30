// Surfaces of vehicles, worked out in the shader from each model's own shape
// (models face +z; wheels are centred on their axle), so no image or UV layout
// is needed. Every vertex is marked with what it is made of (`MeshBatch.tag`),
// so tyres, chrome, seats, planks and tarpaulins share one mesh and material.
// Fine patterns fade out before they get too small to draw.

import * as THREE from 'three';
import { MeshBatch, rgb, type RGB } from './MeshBatch';
import { LACQUER } from '../game/FineShading';
import { NOISE } from './PersonSkin';
import { skyline } from './SurfaceSkin';

/** What a part is made of. */
export const V = {
  plain: 1, // enamel, stickers, painted stripes
  plastic: 2, // unpainted bumpers, cladding, switchgear
  tread: 3, // the running face of a tyre
  wall: 4, // its sidewall
  chrome: 5,
  alloy: 6, // cast and machined wheels, skid plates
  cast: 7, // engine cases
  vinyl: 8, // seats
  mesh: 9, // honeycomb grilles
  steel: 10, // chassis and painted ironwork, rusting
  plank: 11, // painted or bare boards
  tarp: 12,
  canvas: 13,
  sheet: 14, // ribbed aluminium box walls
  disc: 15, // brake disc
  load: 16, // sand and gravel
  mirror: 17,
  screen: 18, // smoked see-through windshield
  drum: 19, // concrete mixer, banded in a spiral
  ribbed: 20, // rubber footboard, bed floor
  coil: 21, // spring
  fins: 22, // cooling fins
} as const;

/** Marks for body paint: gloss lacquer, or the working parts of trucks. */
export const PAINT = { gloss: 1, steel: 2, plank: 3, duo: 4 } as const; // duo: the white and blue of the feeder vans

/** Marks for lamps. */
export const LENS = { plain: 1, head: 2, strip: 3, round: 4, amber: 5, sign: 6, flute: 7 } as const;

/** Usual material of the shared trim colours. */
const AUTO = new Map<RGB, number>([
  [rgb(0x17181a), V.plastic], [rgb(0x2a2c2f), V.plastic], [rgb(0xc9ced1), V.chrome], [rgb(0xaeb4b8), V.alloy], [rgb(0x6d7277), V.cast],
]);

/** Everything on a vehicle that is not body paint; unmarked parts go by their colour. */
export class TrimBatch extends MeshBatch {
  tag = 0;
  vertex(p: [number, number, number], n: [number, number, number], u: number, v: number, c: RGB, mark = this.tag): number {
    return super.vertex(p, n, u, v, c, mark || AUTO.get(c) || V.plain);
  }
}

/** Run `draw` with everything it adds to `b` marked as `kind`. */
export function on(b: MeshBatch, kind: number, draw: () => void): void {
  const was = b.tag;
  b.tag = kind;
  draw();
  b.tag = was;
}

const DECLARE = /* glsl */ `
varying vec3 vFace;
float vkH = 0.0, vkRough = 0.5, vkMetal = 0.0, vkGlow = 0.0;
vec3 vk_bump(vec3 P, vec3 N, float h, float side) {
  vec3 sx = dFdx(P), sy = dFdy(P);
  vec3 r1 = cross(sy, N), r2 = cross(N, sx);
  float det = dot(sx, r1) * side;
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * N - g);
}
`;

/** Common start: position, detail that fades with distance, road dirt. */
const START = /* glsl */ `
  float kind = floor(vMark + 0.5);
  diffuseColor.a = 1.0;
  vec3 p = vSkin, fn = abs(vFace), col = diffuseColor.rgb;
  vec2 c = fn.y > 0.7 ? vec2(p.z, p.x) : fn.x > 0.7 ? vec2(p.z, p.y) : fn.z > 0.7 ? vec2(p.x, p.y) : vec2(p.x + p.z, p.y);
  float px = length(fwidth(p));
  float fine = clamp(1.7 - px * 150.0, 0.0, 1.0), mid = clamp(1.7 - px * 42.0, 0.0, 1.0);
  float n = sk_fbm(p * 6.0);
  vec3 mud = vec3(0.33, 0.29, 0.24);
`;

/** Boards and rusting steel look the same whether painted in the body colour or not. */
const PLANK = /* glsl */ `
    float row = c.y / 0.145, f = fract(row);
    float seam = 1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f));
    float grain = sk_noise(vec3(c.x * 5.0, c.y * 150.0, 3.0)) - 0.5;
    float fl = sk_fbm(vec3(c.x * 4.0, c.y * 14.0, floor(row)) + 11.0) + seam * 0.09;
    float chip = smoothstep(0.7, 0.73, fl);
    vec2 bolt = vec2(fract(c.x / 0.55) - 0.5, f - 0.5) * vec2(0.55, 0.145);
    float head = 1.0 - smoothstep(0.007, 0.01, length(bolt));
    vec3 wood = vec3(0.3, 0.18, 0.1) * (0.7 + 0.6 * sk_noise(vec3(c.x * 6.0, c.y * 120.0, 1.0)));
    col *= 0.95 + grain * 0.22 * mid + (sk_noise(vec3(c.x * 0.8, floor(row), 1.0)) - 0.5) * 0.2;
    col = mix(col, wood, chip) * (1.0 - seam * 0.6 * mid);
    col = mix(col, vec3(0.2, 0.17, 0.15), head * 0.8 * mid);
    vkH = (-seam * 0.004 - chip * 0.001 + grain * 0.0006 + head * 0.002) * mid;
    vkRough = mix(0.55, 0.9, chip);
`;
const STEEL = /* glsl */ `
    float r = sk_fbm(p * 9.0 + 2.0) + (1.0 - smoothstep(0.4, 1.3, p.y)) * 0.05;
    float rust = smoothstep(0.685, 0.74, r);
    float scr = smoothstep(0.86, 0.93, sk_noise(vec3(c.x * 5.0 + c.y * 9.0, c.y * 140.0 - c.x * 60.0, 4.0))) * step(0.45, n);
    vec3 ox = mix(vec3(0.15, 0.05, 0.022), vec3(0.36, 0.14, 0.05), sk_noise(p * 60.0));
    float runs = smoothstep(0.6, 0.85, sk_noise(vec3(c.x * 26.0, c.y * 1.6, 7.0))) * smoothstep(0.45, 0.7, r + 0.08);
    float dent = sk_noise(p * vec3(5.0, 6.0, 5.0));
    col *= 0.9 + n * 0.2;
    col = mix(col, vec3(0.42, 0.42, 0.41), scr * 0.55 * mid);
    col = mix(col, ox, max(rust * 0.88, runs * 0.3));
    vkH = dent * 0.008 + (rust * 0.0009 + rust * sk_noise(p * 150.0) * 0.0006) * mid;
    vkRough = mix(0.45, 0.94, rust);
    vkMetal = 0.25 * (1.0 - rust);
`;

const TRIM = /* glsl */ `
{
  ${START}
  float low = 1.0 - smoothstep(0.1, 0.6, p.y + n * 0.25);
  float dust = 0.3;
  if (kind < 1.5) {
    col *= 0.95 + n * 0.1;
    vkRough = 0.3 + n * 0.1;
  } else if (kind < 2.5) {
    // Moulded plastic: a leathery grain, chalky where the sun has been at it.
    float grain = sk_noise(p * 480.0);
    col *= 0.86 + n * 0.22 + (grain - 0.5) * 0.24 * fine;
    col = mix(col, col * 1.5 + 0.02, smoothstep(0.5, 0.8, sk_fbm(p * 3.0 + 8.0)) * smoothstep(0.2, 0.9, vFace.y) * 0.6);
    vkH = grain * 0.0003 * fine;
    vkRough = 0.62;
    dust = 0.17;
  } else if (kind < 3.5) {
    // Tread: circling grooves and slanted sipes, worn paler on the blocks.
    float a = atan(p.y, p.z), r = length(p.yz), x = p.x;
    float groove = smoothstep(0.32, 0.42, abs(fract(x * 26.0 + 0.5) - 0.5) );
    float sipe = smoothstep(0.36, 0.43, abs(fract(a * r * 24.0 + abs(x) * 14.0) - 0.5));
    float cut = max(groove, sipe * step(0.012, abs(x)));
    col *= mix(0.75, 1.25 - cut * 0.95, mid);
    col = mix(col, mud * 0.6, smoothstep(0.4, 0.75, n) * 0.35 + cut * 0.12);
    vkH = -cut * 0.005 * mid;
    vkRough = 0.93;
    dust = 0.1;
  } else if (kind < 4.5) {
    // Sidewall: moulded rings, a band of raised lettering, brown road dust.
    float a = atan(p.y, p.z), r = length(p.yz);
    float ring = smoothstep(0.3, 0.5, abs(fract(r * 95.0) - 0.5));
    float word = step(0.5, sk_noise(vec3(a * 26.0, floor(r * 190.0) * 3.1, 2.0))) * step(0.35, sin(a * 2.0)) * step(0.3, fract(r * 24.0)) * step(fract(r * 24.0), 0.7);
    col *= 0.85 + n * 0.3 + (ring * 0.12 + word * 0.35) * fine;
    col = mix(col, mud * 0.75, smoothstep(0.35, 0.8, sk_fbm(p * 14.0)) * 0.4);
    vkH = (ring * 0.0004 + word * 0.0007) * fine;
    vkRough = 0.86;
    dust = 0.1;
  } else if (kind < 5.5) {
    // Chrome: bright, with pin-prick rust and dull water marks.
    float pit = smoothstep(0.9, 0.96, sk_noise(p * 210.0)) * smoothstep(0.45, 0.65, n);
    col = mix(vec3(0.72, 0.74, 0.76), vec3(0.24, 0.1, 0.05), pit * 0.7 * fine);
    vkRough = 0.13 + smoothstep(0.5, 0.75, n) * 0.18 + pit * 0.4;
    vkMetal = 0.92;
    dust = 0.12;
  } else if (kind < 6.5) {
    // Alloy: lathe-turned face, brake dust gathering towards the middle.
    float r = length(p.yz), turn = sk_noise(vec3(r * 900.0, 1.0, 2.0));
    float soot = smoothstep(0.35, 0.75, n + (1.0 - smoothstep(0.03, 0.16, r)) * 0.25);
    col *= 0.94 + (turn - 0.5) * 0.12 * fine;
    col = mix(col, vec3(0.13, 0.11, 0.095), soot * 0.38);
    vkRough = 0.26 + soot * 0.3;
    vkMetal = 0.68;
    dust = 0.15;
  } else if (kind < 7.5) {
    // Sand-cast metal, oily and dirty in the corners.
    float grit = sk_noise(p * 330.0), oil = smoothstep(0.5, 0.75, sk_fbm(p * 13.0 + 5.0));
    col *= 0.86 + n * 0.25 + (grit - 0.5) * 0.2 * fine;
    col = mix(col, vec3(0.06, 0.05, 0.04), oil * 0.5);
    vkH = grit * 0.0004 * fine;
    vkRough = 0.5 - oil * 0.15;
    vkMetal = 0.5;
    dust = 0.35;
  } else if (kind < 8.5) {
    // Seat cover: pebbled vinyl, welted seams across it, shiny where people sit.
    float peb = sk_noise(p * 300.0) * 0.6 + sk_noise(p * 620.0) * 0.4;
    float s = abs(fract(p.z / 0.17) - 0.5) * 0.17, welt = 1.0 - smoothstep(0.0025, 0.006, s);
    float stitch = (1.0 - smoothstep(0.001, 0.002, abs(s - 0.011))) * step(0.4, fract(p.x * 110.0));
    col *= 0.85 + n * 0.25 + (peb - 0.5) * 0.35 * fine;
    col = mix(col, col * 0.45, welt * mid * step(0.5, vFace.y));
    col = mix(col, vec3(0.42, 0.4, 0.37), stitch * 0.7 * fine * step(0.5, vFace.y));
    vkH = (peb * 0.0004 - welt * 0.002 * step(0.5, vFace.y)) * fine;
    vkRough = 0.44 + smoothstep(0.4, 0.7, n) * 0.2;
    dust = 0.12;
  } else if (kind < 9.5) {
    // Honeycomb: thin satin walls round deep black holes.
    vec2 q = vec2(p.x + p.z * step(0.6, fn.x), p.y) * 30.0;
    vec2 s = vec2(1.0, 1.7320508), h1 = mod(q, s) - s * 0.5, h2 = mod(q - s * 0.5, s) - s * 0.5;
    vec2 h = dot(h1, h1) < dot(h2, h2) ? h1 : h2;
    h = abs(h);
    float d = max(dot(h, s * 0.5), h.x);
    float wall = smoothstep(0.36, 0.43, d);
    col = mix(vec3(0.02), mix(vec3(0.004), vec3(0.07, 0.074, 0.08), wall), mid);
    vkH = wall * 0.006 * mid;
    vkRough = mix(0.9, 0.35, wall);
    dust = 0.12;
  } else if (kind < 10.5) {
    ${STEEL}
  } else if (kind < 11.5) {
    ${PLANK}
  } else if (kind < 12.5) {
    // Tarpaulin: woven strands, creases, faded by the sun, dirt in the folds.
    vec2 q = c * 190.0;
    float strand = (mod(floor(q.x) + floor(q.y), 2.0) - 0.5) * fine;
    float crease = abs(sk_noise(vec3(p.x * 4.0, p.y * 4.0, p.z * 2.4)) - 0.5) * 2.0, fold = 1.0 - smoothstep(0.0, 0.1, crease);
    col *= 0.92 + strand * 0.14 + (n - 0.5) * 0.25;
    col = mix(col, col * 0.7 + 0.1, smoothstep(0.35, 0.8, sk_fbm(p * 1.8)) * step(0.0, vFace.y) * 0.4);
    col *= 1.0 - fold * 0.28;
    vkH = strand * 0.0003 + smoothstep(0.0, 0.5, crease) * 0.012;
    vkRough = 0.6;
  } else if (kind < 13.5) {
    // Heavy canvas: coarse weave, sagging between the hoops, darker along the seams.
    vec2 q = c * 150.0;
    float strand = (sin(q.x * 3.1416) * sin(q.y * 3.1416)) * fine;
    float sag = sk_fbm(vec3(p.x * 1.5, p.y * 1.4, p.z * 3.0));
    float seam = 1.0 - smoothstep(0.004, 0.012, abs(fract(c.x / 0.95) - 0.5) * 0.95);
    col *= 0.82 + strand * 0.12 + sag * 0.32;
    col *= 1.0 - seam * 0.35 * mid;
    vkH = strand * 0.0004 + sag * 0.03 + seam * 0.002;
    vkRough = 0.94;
  } else if (kind < 14.5) {
    // Box walls: pressed ribs, a rivet at every post, grey streaks from the roof.
    float rib = smoothstep(0.32, 0.4, abs(fract(c.x / 0.2) - 0.5));
    vec2 rv = vec2(fract(c.x / 0.6 + 0.5) - 0.5, fract(c.y / 0.15) - 0.5) * vec2(0.6, 0.15);
    float rivet = 1.0 - smoothstep(0.006, 0.009, length(rv));
    float runs = smoothstep(0.5, 0.95, sk_noise(vec3(c.x * 15.0, c.y * 0.7, 5.0)));
    col *= 0.95 + (n - 0.5) * 0.1 - rib * 0.07 * mid;
    col = mix(col, vec3(0.36, 0.34, 0.31), runs * 0.24 * (1.0 - fn.y));
    col *= 1.0 - rivet * 0.25 * mid;
    vkH = (rib * 0.006 + rivet * 0.0025) * mid + sk_noise(p * 2.6) * 0.008;
    vkRough = 0.36 + runs * 0.25;
    vkMetal = 0.15;
  } else if (kind < 15.5) {
    // Brake disc: rubbed in circles, drilled through.
    float a = atan(p.y, p.z), r = length(p.yz);
    float band = floor(r * 62.0), hole = length(vec2(fract(a * 3.82 + band * 0.33) - 0.5, (fract(r * 62.0) - 0.5) * 0.36) * vec2(r * 0.26, 0.045));
    col = vec3(0.46, 0.47, 0.48) * (0.85 + 0.25 * sk_noise(vec3(r * 700.0, 1.0, 1.0)));
    col = mix(col, vec3(0.03), (1.0 - smoothstep(0.0032, 0.0042, hole)) * mid);
    vkRough = 0.28;
    vkMetal = 0.8;
    dust = 0.0;
  } else if (kind < 16.5) {
    float grit = sk_noise(p * 95.0), lump = sk_fbm(p * 5.0);
    col *= 0.62 + grit * 0.4 * mid + 0.2 * (1.0 - mid) + (lump - 0.5) * 0.6;
    col = mix(col, vec3(0.34, 0.33, 0.31), smoothstep(0.78, 0.86, sk_noise(p * 38.0)) * 0.7 * mid);
    vkH = lump * 0.05 + grit * 0.004 * mid;
    vkRough = 0.98;
    dust = 0.0;
  } else if (kind < 17.5) {
    col = vec3(0.78, 0.82, 0.85);
    vkRough = 0.05 + smoothstep(0.55, 0.8, n) * 0.15;
    vkMetal = 1.0;
    dust = 0.05;
  } else if (kind < 18.5) {
    // Smoked screen: every other pixel is left out, so the rider shows through.
    if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;
    vkRough = 0.08;
    vkMetal = 0.3;
    dust = 0.05;
  } else if (kind < 19.5) {
    // Mixer drum: a painted spiral over splashed cement.
    float a = atan(p.x, p.y - 2.45) / 6.2832;
    float s = fract(p.z * 0.62 + a * 2.0);
    col = mix(col, vec3(0.42, 0.012, 0.016), smoothstep(0.62, 0.635, s) * (1.0 - smoothstep(0.985, 1.0, s)));
    col = mix(col, vec3(0.42, 0.41, 0.39), smoothstep(0.52, 0.72, sk_fbm(p * vec3(5.0, 3.0, 5.0) + 3.0)) * 0.75);
    vkRough = 0.55;
  } else if (kind < 20.5) {
    // Ribbed rubber or pressed floor, running lengthwise.
    float rib = smoothstep(0.2, 0.32, abs(fract(p.x * 34.0) - 0.5));
    col *= mix(0.85, 0.7 + rib * 0.4, mid) * (0.85 + n * 0.3);
    vkH = rib * 0.0022 * mid;
    vkRough = 0.8;
    dust = 0.45;
  } else if (kind < 21.5) {
    float wind = fract(p.y * 34.0 + atan(p.x, p.z) * 0.02);
    float wire = smoothstep(0.1, 0.25, wind) * (1.0 - smoothstep(0.6, 0.75, wind));
    col = mix(vec3(0.015), col, mix(0.6, wire, mid));
    vkH = wire * 0.008 * mid;
    vkRough = 0.4;
  } else {
    // Fins: thin bright edges, dark between.
    float fin = smoothstep(0.18, 0.3, abs(fract(p.z * 62.0) - 0.5));
    col *= mix(0.6, 0.2 + fin * 0.95, mid);
    vkH = fin * 0.006 * mid;
    vkRough = 0.5;
    vkMetal = 0.45;
  }
  float film = clamp((smoothstep(0.35, 0.8, n) * 0.5 + low * 0.6) * uDirt * dust * 2.0, 0.0, 0.85);
  diffuseColor.rgb = mix(col, mud, film * 0.6);
  vkRough = mix(vkRough, 0.92, film);
  vkMetal *= 1.0 - film;
}
`;

const BODY = /* glsl */ `
{
  ${START}
  float spray = 1.0 - smoothstep(0.12, 0.6 + n * 0.28, p.y);
  if (kind > 3.5) {
    // Blue below, sweeping up towards the tail with a white line and a second band over it.
    float rise = p.z < -1.8 ? 0.35 : pow(smoothstep(0.1, -1.85, p.z), 1.5);
    float w = max(fwidth(p.y), 0.0015), edge = 0.69 + 0.13 * rise;
    float low = 1.0 - smoothstep(edge - w, edge + w, p.y);
    float b0 = edge + 0.032, b1 = b0 + (p.z < -1.8 ? 0.0 : 0.17 * rise);
    float sweep = smoothstep(b0 - w, b0 + w, p.y) * (1.0 - smoothstep(b1 - w, b1 + w, p.y)) * step(b0 + 0.004, b1);
    col = mix(col, vec3(0.008, 0.13, 0.62), max(low, sweep));
    kind = 1.0;
  }
  if (kind < 1.5) {
    // Lacquer: metallic flakes (not in plain white), a faint orange peel, rain
    // tracks down the sides, stone chips low down.
    float solid = smoothstep(0.75, 0.88, min(col.r, min(col.g, col.b)));
    float flake = sk_noise(p * 1300.0);
    col *= 1.0 + (flake - 0.5) * 0.2 * fine * (1.0 - solid);
    col += smoothstep(0.8, 1.0, flake) * 0.03 * fine * (1.0 - solid);
    col *= 0.98 + (n - 0.5) * 0.06;
    float track = smoothstep(0.55, 0.95, sk_noise(vec3(p.z * 30.0, p.y * 1.3, 2.0))) * (1.0 - fn.y) * smoothstep(0.4, 0.62, sk_noise(p * 2.4 + 3.0));
    col = mix(col, mud, track * 0.2 * uDirt);
    float chip = smoothstep(0.9, 0.93, sk_noise(p * 85.0)) * (1.0 - smoothstep(0.25, 0.7, p.y));
    col = mix(col, vec3(0.36, 0.35, 0.34), chip * 0.75 * mid);
    vkH = sk_noise(p * 95.0) * 0.00006 * mid;
    vkRough = 0.17 + track * 0.25;
    vkMetal = 0.3 * (1.0 - solid);
  } else if (kind < 2.5) {
    ${STEEL}
  } else {
    ${PLANK}
  }
  // Spray from the wheels, thick low down; dust in patches everywhere.
  float settled = smoothstep(0.55, 0.85, sk_fbm(p * 1.7 + 4.0)) * 0.3;
  float dirt = clamp((spray * (0.5 + 0.5 * n) + settled) * uDirt, 0.0, 1.0);
  float splat = smoothstep(0.72, 0.86, sk_noise(p * 55.0)) * spray * mid;
  diffuseColor.rgb = mix(col, mud, clamp(dirt * 0.55 + splat * 0.3 * uDirt, 0.0, 0.9));
  vkRough = mix(vkRough, 0.9, dirt);
  vkMetal *= 1.0 - dirt;
}
`;

// The mark on glass is the height of the window line, so seats sit at the right
// height in any cabin; 0 is plain black gloss.
const PANE = /* glsl */ `
{
  vec3 p = vSkin, col = diffuseColor.rgb;
  float mid = clamp(1.7 - length(fwidth(p)) * 42.0, 0.0, 1.0);
  float film = sk_fbm(p * 4.0);
  float spots = smoothstep(0.88, 0.96, sk_noise(p * 60.0));
  vkRough = 0.05;
  vkMetal = 0.55;
  if (vMark > 0.5) {
    float h = p.y - vMark;
    // Seat backs, headrests on their posts, and a pale headlining above.
    float row = abs(fract(p.z / 0.95 + 0.2) - 0.5) * 0.95;
    float back = (1.0 - smoothstep(0.12, 0.15, row + max(h, 0.0) * 0.15)) * (1.0 - smoothstep(0.1, 0.13, h));
    float rest = (1.0 - smoothstep(0.055, 0.075, row)) * smoothstep(0.12, 0.14, h) * (1.0 - smoothstep(0.24, 0.27, h));
    float seat = max(back, rest) * smoothstep(0.4, 0.7, abs(vFace.x));
    col = mix(col * (1.15 + smoothstep(0.2, 0.5, h) * 0.5), vec3(0.012, 0.013, 0.015), seat * 0.8);
    float dirty = clamp((smoothstep(0.35, 0.8, film) * (0.5 - h * 0.5) + spots * 0.25 * mid) * uDirt, 0.0, 1.0);
    col = mix(col, vec3(0.5, 0.49, 0.46), dirty * 0.22);
    vkRough = mix(vkRough, 0.4, dirty);
  }
  diffuseColor.rgb = col;
}
`;

function build(mat: THREE.MeshStandardMaterial, key: string, surface: string, dirt: number, extra: (frag: string) => string = (f) => f): THREE.MeshStandardMaterial {
  const uDirt = { value: dirt };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDirt = uDirt;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSkin;\nvarying vec3 vFace;\nvarying float vMark;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;\nvFace = normal;\n#ifdef USE_COLOR_ALPHA\nvMark = color.a;\n#else\nvMark = 1.0;\n#endif');
    sh.fragmentShader = extra(sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vMark;\n' + NOISE + DECLARE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + surface)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vkRough, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vkMetal, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = vk_bump(-vViewPosition, normal, vkH, faceDirection);'));
  };
  mat.customProgramCacheKey = () => `motor-${key}`;
  return mat;
}

const mirrored = (dim: number, soft: number) => (f: string) => f.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + skyline(dim, soft));

/** Everything but paint, glass and lamps. */
export const trimMaterial = (dirt = 0.6) => build(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.9 }), 'trim', TRIM, dirt);

/** Body paint. `dirt` is 0 (just washed) to about 1.2 (weeks of Jakarta rain and dust). */
export const paintMaterial = (color: number, dirt: number) => build(new THREE.MeshStandardMaterial({ color, vertexColors: true, envMapIntensity: 1.15 }), 'paint', BODY, dirt, (f) => mirrored(0.5, 0.16)(f)
  .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LACQUER('step(vMark, 1.5)')));

export const glassMaterial = (dirt = 0.5) => build(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.6 }), 'glass', PANE, dirt, mirrored(0.3, 0.03));

// Headlamps carry their own layout in the vertex colour: r runs across the lamp
// (0 inner .. 1 outer), b up it, and g is its width over its height, a tenth.
const LAMP = /* glsl */ `
{
  float kind = floor(vMark + 0.5);
  diffuseColor.a = 1.0;
  vec3 info = vColor.rgb;
  float px = length(fwidth(vSkin)), mid = clamp(1.7 - px * 60.0, 0.0, 1.0);
  vkRough = 0.07;
  vkMetal = 0.1;
  if (kind < 1.5) {
    vkGlow = 1.0;
  } else if (kind < 2.5) {
    float w = info.g * 10.0, x = info.r * w, y = info.b;
    float edge = min(min(x, w - x), min(y, 1.0 - y));
    float count = clamp(floor(w * 0.72), 1.0, 3.0), cell = w * 0.86 / count;
    vec2 q = vec2((fract(x / cell) - 0.5) * cell, y - 0.52);
    float r = length(q), a = atan(q.y, q.x);
    // Dark bezel with fine ribs, then the bowls: faceted mirrors round a projector lens.
    vec3 col = vec3(0.045, 0.05, 0.056) * (0.8 + 0.5 * step(0.5, fract(x * 7.0)) * mid);
    float inside = step(x, w * 0.86), bowl = (1.0 - smoothstep(0.37, 0.4, r)) * inside;
    vec3 mirror = vec3(0.5, 0.53, 0.56) * (0.55 + 0.45 * abs(cos(a * 5.0 + r * 4.0)) + 0.35 * smoothstep(0.1, 0.4, q.y));
    col = mix(col, mirror, bowl);
    col = mix(col, vec3(0.8, 0.83, 0.86), smoothstep(0.39, 0.41, r) * (1.0 - smoothstep(0.43, 0.46, r)) * inside * 0.8);
    col = mix(col, vec3(0.1, 0.12, 0.15), (1.0 - smoothstep(0.19, 0.21, r)) * inside);
    float eye = (1.0 - smoothstep(0.05, 0.15, length(q - vec2(-0.05, 0.06)))) * inside;
    col = mix(col, vec3(0.95), eye);
    // Turn signal in the outer corner, running light along the lower edge.
    float amber = smoothstep(0.87, 0.885, info.r) * step(0.1, edge);
    col = mix(col, vec3(0.75, 0.27, 0.04) * (0.75 + 0.35 * step(0.5, fract(x * 9.0))), amber);
    float run = step(0.08, y) * (1.0 - step(0.17, y)) * (1.0 - amber);
    col = mix(col, vec3(0.9, 0.93, 0.95), run * 0.85);
    col *= smoothstep(0.0, 0.05, edge);
    diffuseColor.rgb = col;
    vkGlow = max(bowl * (0.35 + 0.65 * (1.0 - smoothstep(0.05, 0.3, r))), run * 0.5);
  } else if (kind < 3.5) {
    // Strip of light-emitting diodes behind a clear guide.
    float led = smoothstep(0.42, 0.3, abs(fract((vSkin.x + vSkin.z) * 42.0) - 0.5));
    diffuseColor.rgb = vec3(0.84, 0.88, 0.92) * mix(0.92, 0.78 + 0.22 * led, mid);
    vkGlow = 0.8;
  } else if (kind < 4.5) {
    // Round and oval lamps: a mirror bowl with a fluted glass and its bulb.
    vec2 q = info.rb * 2.0 - 1.0;
    float r = length(q), a = atan(q.y, q.x);
    vec3 col = vec3(0.6, 0.63, 0.66) * (0.6 + 0.3 * abs(cos(a * 7.0)) + 0.25 * q.y);
    col *= 0.9 + 0.2 * step(0.5, fract(q.x * 7.0)) * mid;
    col = mix(col, vec3(0.96, 0.95, 0.9), 1.0 - smoothstep(0.16, 0.26, r));
    col = mix(col, vec3(0.05), smoothstep(0.26, 0.29, r) * (1.0 - smoothstep(0.33, 0.36, r)) * 0.7);
    col = mix(col, vec3(0.1), smoothstep(0.9, 0.97, r));
    diffuseColor.rgb = col;
    vkGlow = 1.0 - smoothstep(0.3, 0.95, r) * 0.6;
  } else if (kind > 6.5) {
    // Square sealed beam: fluted glass over a mirror bowl.
    vec2 q = vec2(info.r - 0.5, info.b - 0.5) * 2.0;
    float flute = 0.5 + 0.5 * sin(q.x * 44.0), r = length(q * vec2(0.8, 1.0));
    vec3 col = vec3(0.56, 0.59, 0.62) * (0.72 + 0.3 * flute * mid) * (0.75 + 0.35 * q.y);
    col = mix(col, vec3(0.95, 0.95, 0.92), 1.0 - smoothstep(0.15, 0.6, r));
    col *= 1.0 - smoothstep(0.9, 0.98, max(abs(q.x), abs(q.y))) * 0.7;
    diffuseColor.rgb = col;
    vkGlow = 1.0 - smoothstep(0.2, 1.1, r) * 0.7;
  } else if (kind > 5.5) {
    // Roof sign: milky plastic, lit softly from inside after dark.
    vkRough = 0.35;
    vkGlow = 0.3;
  } else {
    // Ribbed amber lens.
    float rib = abs(fract(vSkin.y * 95.0) - 0.5) * 2.0;
    diffuseColor.rgb = vec3(0.72, 0.25, 0.035) * mix(0.9, 0.7 + rib * 0.45, mid);
    vkGlow = 0.25;
  }
}
`;

/** Headlamps and the small lights that go with them, switched off or on. */
export const lampMaterial = (lit: boolean) => build(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.3 }), lit ? 'lamp-on' : 'lamp', LAMP, 0, (f) =>
  lit ? f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb + vec3(0.25, 0.24, 0.2) * vkGlow) * vkGlow * 2.6;') : f);

const REAR = /* glsl */ `
{
  float mid = clamp(1.7 - length(fwidth(vSkin)) * 55.0, 0.0, 1.0);
  // Red lens over rows of prisms, with darker chambers between the bulbs.
  vec2 g = abs(fract(vec2(vSkin.x + vSkin.z, vSkin.y) * 62.0) - 0.5) * 2.0;
  float prism = max(g.x, g.y);
  float room = smoothstep(0.1, 0.25, abs(fract(vSkin.y * 11.0) - 0.5));
  float tone = mix(0.85, 0.62 + 0.5 * (1.0 - prism) + 0.12 * room, mid) * (0.8 + 0.2 * room);
  diffuseColor.rgb *= tone;
  vkGlow = 0.55 + 0.6 * tone;
  vkRough = 0.1;
}
`;
/** Tail lamp lens in one of its states: off, driving lights, braking. */
export const tailMaterial = (color: number, glow: number, power: number) => build(new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: power }), 'tail', REAR, 0, (f) =>
  f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vkGlow;'));

// What the hair of a haircut (Hair.ts) looks like: the strands painted on its locks, the follicles of
// what is cut short, and how both catch the light. Hair is no smooth surface: it shines in a band across
// the strands and not where a ball would (after Kajiya and Kay, and Marschner): a pale
// glint from the outside of each strand, and below it a broader one that has been through it and has its colour.

import * as THREE from 'three';
import { seededRandom } from '../geo/geometry2d';
import { LIGHT } from '../game/Light';

/** The strips of the sheet with strands, side by side: full locks, ones that part toward the tip, a few loose hairs, a twisted rope, and tufts of curls one above the other. */
export const STRIP = { full: [0, 1, 2], parted: [3, 4], loose: 5, rope: 6, curls: 7, count: 8, tufts: 8 } as const;

interface Sheet { data: Uint8Array; w: number; h: number }

/** Strands: in R how light each is, in G how far out it lies in its lock, in B which way its side looks, in A where there is any. */
export function paintStrands(size: number): Sheet {
  const w = size, h = size, col = w / STRIP.count, px = new Float32Array(w * h * 4), rnd = seededRandom(31), unit = col / 128;
  const dot = (strip: number, x: number, y: number, r: number, tone: number, depth: number): void => {
    const y0 = Math.round(y);
    if (y0 < 0 || y0 >= h) return;
    for (let i = Math.max(0, Math.floor(x - r - 1)); i <= Math.min(col - 1, Math.ceil(x + r + 1)); i++) {
      // Nothing touches the edge of its strip, or the next one would be seen beside it.
      const a = Math.min(1, Math.max(0, r + 0.5 - Math.abs(i - x))) * Math.min(1, Math.min(i, col - 1 - i) / (1.5 * unit));
      if (a <= 0) continue;
      const o = (y0 * w + strip * col + i) * 4, side = Math.max(-1, Math.min(1, (i - x) / Math.max(r, 0.5)));
      for (const [k, v] of [tone, depth, side * 0.5 + 0.5].entries()) px[o + k] += (v - px[o + k]) * a;
      px[o + 3] = Math.max(px[o + 3], a);
    }
  };
  const lock = (strip: number, n: number, thick: number, parts: number, fill: number): void => {
    for (let i = 0; i < n; i++) {
      const depth = i / n, u = (i * 0.618034) % 1, part = Math.floor(u * parts), to = (part + 0.5) / parts + (rnd() - 0.5) * 0.3 / parts;
      const edge = 1 - Math.abs(u * 2 - 1), end = Math.min(1, fill + (1 - fill) * (0.35 * edge + 0.75 * rnd())), tone = 0.2 + 0.8 * rnd(), wave = rnd() * 6.3, wide = (rnd() - 0.5) * 0.05, thin = thick * (0.65 + 0.7 * rnd()) * unit;
      for (let y = Math.floor(rnd() * 0.08 * h); y < end * h; y++) { // the roots in no row
        const t = y / h, s = t / end, gather = Math.pow(t, 1.6) * 0.86;
        const x = 0.04 + 0.92 * (u + (to - u) * gather + Math.sin(t * 5 + wave) * wide + Math.sin(t * 13 + wave * 3) * wide * 0.25);
        dot(strip, x * col, y, thin * Math.min(1, (1 - s) * 5 + 0.12), tone, depth);
      }
    }
  };
  for (const s of STRIP.full) lock(s, 84, 1.35, 2, 0.5);
  for (const s of STRIP.parted) lock(s, 50, 1.25, 4, 0.42);
  lock(STRIP.loose, 9, 0.95, 9, 0.55);
  // A rope: hairs wound slantwise round it, matted, without a gap.
  for (let y = 0; y < h; y++) for (let x = 0; x < col; x++) {
    const o = (y * w + STRIP.rope * col + x) * 4, u = x / col, t = y / h;
    const turn = u + t * 3, a = 0.5 + 0.5 * Math.sin((turn * 9 + Math.sin(t * 61 + u * 6.283) * 0.3) * 6.283), b = 0.5 + 0.5 * Math.sin((turn * 23 + Math.sin(t * 37) * 0.5) * 6.283), lump = 0.5 + 0.5 * Math.sin(t * 90 + Math.sin(u * 6.283) * 2);
    px.set([0.15 + 0.6 * b * (0.6 + 0.4 * rnd()), 0.25 + 0.45 * a + 0.3 * lump, 0.5 + 0.35 * Math.cos((turn * 9) * 6.283), 1], o);
  }
  // Curls: small coils, over and beside each other, thinning out toward the edge of the tuft.
  const tall = h / STRIP.tufts;
  for (let k = 0; k < STRIP.tufts; k++) for (let i = 0; i < 26; i++) {
    const q = rnd() * 6.3, far = Math.sqrt(rnd()) * 0.34, cx = (0.5 + Math.cos(q) * far) * col, cy = (k + 0.5 + Math.sin(q) * far) * tall, r = (0.07 + rnd() * 0.07) * col, drift = rnd() * 6.3, tone = 0.2 + 0.8 * rnd(), from = rnd() * 6.3, steps = Math.ceil(r * 22);
    for (let j = 0; j < steps; j++) {
      const t = j / steps, a = from + t * 6.283 * 1.6, x = cx + Math.cos(a) * r * (1 - 0.35 * t) + Math.cos(drift) * t * 0.1 * col, y = cy + Math.sin(a) * r * (1 - 0.35 * t) + Math.sin(drift) * t * 0.1 * col;
      if (y > k * tall + 2 && y < (k + 1) * tall - 2) for (const d of [-1, 0, 1]) dot(STRIP.curls, x, y + d * unit, 1.5 * unit, tone, i / 26);
    }
  }
  // Under the gaps the colour goes on, so that no dark rim is seen round a strand from far off.
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let s = 0; s < STRIP.count; s++) {
    let sum = [0.5, 0.4], n = 1;
    for (let x = 0; x < col; x++) { const o = (y * w + s * col + x) * 4, a = px[o + 3]; sum = [sum[0] + px[o] * a, sum[1] + px[o + 1] * a]; n += a; }
    for (let x = 0; x < col; x++) {
      const o = (y * w + s * col + x) * 4, a = Math.min(1, px[o + 3] * 1.5);
      data[o] = 255 * (px[o] * a + (sum[0] / n) * (1 - a));
      data[o + 1] = 255 * (px[o + 1] * a + (sum[1] / n) * (1 - a));
      data[o + 2] = 255 * (px[o + 2] * a + 0.5 * (1 - a));
      data[o + 3] = 255 * px[o + 3];
    }
  }
  return { data, w, h };
}

/** The sheet ever smaller, each strip as full of hair as at full size: otherwise hair thins out to nothing a few metres away. */
export function shrink(full: Sheet): Sheet[] {
  const all = [full], covered = (s: Sheet, strip: number, gain: number): number => {
    const col = s.w / STRIP.count;
    let n = 0;
    for (let y = 0; y < s.h; y++) for (let x = strip * col; x < (strip + 1) * col; x++) if (s.data[(y * s.w + x) * 4 + 3] * gain >= 127.5) n++;
    return n / (col * s.h);
  };
  const goal = Array.from({ length: STRIP.count }, (_, s) => covered(full, s, 1));
  for (let from = full; from.w / 2 >= STRIP.count * 2;) {
    const w = from.w / 2, h = from.h / 2, to: Sheet = { data: new Uint8Array(w * h * 4), w, h };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) {
      const o = (y * 2 * from.w + x * 2) * 4 + k, d = from.data;
      to.data[(y * w + x) * 4 + k] = (d[o] + d[o + 4] + d[o + from.w * 4] + d[o + from.w * 4 + 4]) / 4;
    }
    // Worked out on the plain sizes, put into the ones that are drawn.
    const drawn: Sheet = { ...to, data: to.data.slice() }, col = w / STRIP.count;
    for (let s = 0; s < STRIP.count; s++) {
      let lo = 1, hi = 6;
      for (let i = 0; i < 12; i++) { const g = (lo + hi) / 2; if (covered(to, s, g) < goal[s]) lo = g; else hi = g; }
      for (let y = 0; y < h; y++) for (let x = s * col; x < (s + 1) * col; x++) { const o = (y * w + x) * 4 + 3; drawn.data[o] = Math.min(255, to.data[o] * hi); }
    }
    all.push(drawn);
    from = to;
  }
  return all;
}

/** Follicles, as a sheet that goes on at every edge: in R how high the hair there reaches (a cone), in G its number, in B how light it is. */
export function paintFollicles(size: number): Sheet {
  const data = new Uint8Array(size * size * 4).fill(255), cells = 24, step = size / cells, rnd = seededRandom(77), tone = new Uint8Array(cells * cells).map(() => rnd() * 255);
  const roots = Array.from({ length: cells * cells }, (_, i) => ({ x: ((i % cells) + 0.5 + (rnd() - 0.5) * 0.9) * step, y: (Math.floor(i / cells) + 0.5 + (rnd() - 0.5) * 0.9) * step, high: 0.62 + 0.38 * rnd(), id: rnd() * 255 }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let best = 1e9, who = 0;
    const cx = Math.floor(x / step), cy = Math.floor(y / step);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells), r = roots[k];
      let dx = Math.abs(x - r.x), dy = Math.abs(y - r.y);
      dx = Math.min(dx, size - dx); dy = Math.min(dy, size - dy);
      const d = Math.hypot(dx, dy);
      if (d < best) { best = d; who = k; }
    }
    data.set([255 * roots[who].high * Math.max(0, 1 - best / (step * 0.54)), roots[who].id, tone[who], 255], (y * size + x) * 4);
  }
  return { data, w: size, h: size };
}

const texture = (levels: Sheet[], repeat: boolean): THREE.DataTexture => {
  const [{ data, w, h }] = levels, t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  if (levels.length > 1) t.mipmaps = levels.map((l) => ({ data: l.data, width: l.w, height: l.h }) as unknown as ImageData);
  else t.generateMipmaps = true;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = Math.max(2, LIGHT.anisotropy);
  t.needsUpdate = true;
  return t;
};

/** What every haircut on show shares: the colour, and how the hair swings. */
const shared = {
  uTone: { value: new THREE.Color() },
  /** Where the tips have got to, seen from the head (m, for a lock that is quite loose), and the clock of the breeze. */
  uSway: { value: new THREE.Vector3() },
  uClock: { value: 0 },
  /** Fewer locks from afar: those left are wider. */
  uWide: { value: 1 },
  /** How many layers of short hair. */
  uShells: { value: 1 },
};
export const HAIR = shared;

// Light on a strand, for the sun, lamps and headlights alike. `hairOn` is 0 on skin.
const SHINE = /* glsl */ `
vec3 hairT = vec3( 0.0, 1.0, 0.0 );
float hairOn = 1.0, hairOcc = 1.0, hairShift = 0.0, hairGloss = 1.0;
uniform vec3 uTone;
void RE_Direct_Hair( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  if ( hairOn < 0.5 ) {
    RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    return;
  }
  vec3 L = directLight.direction, V = geometryViewDir, H = normalize( L + V );
  float NL = dot( geometryNormal, L ), TL = dot( hairT, L );
  float across = sqrt( max( 0.0, 1.0 - TL * TL ) );
  // Light gets a little way in among the strands: no hard edge between day and night on a head.
  float wrap = saturate( ( NL + 0.3 ) / 1.3 );
  reflectedLight.directDiffuse += directLight.color * wrap * wrap * mix( 0.45, 1.0, across ) * hairOcc * BRDF_Lambert( material.diffuseColor );
  float seen = smoothstep( -0.1, 0.5, NL ) * hairOcc * hairOcc;
  float a = dot( normalize( hairT + geometryNormal * ( hairShift - 0.08 ) ), H ), b = dot( normalize( hairT + geometryNormal * ( hairShift + 0.13 ) ), H );
  float glint = pow( max( 0.0, 1.0 - a * a ), 42.0 ) * 1.75, inner = pow( max( 0.0, 1.0 - b * b ), 11.0 ) * 0.52;
  float edge = 0.046 + 0.22 * pow( 1.0 - saturate( dot( V, H ) ), 5.0 );
  vec3 through = sqrt( uTone ) * 0.34;
  reflectedLight.directSpecular += directLight.color * seen * ( glint * edge * 1.05 + inner * through * 0.42 ) * hairGloss;
  // From behind it shines through the outermost hairs.
  float behind = pow( saturate( - dot( L, V ) ), 5.0 ) * pow( 1.0 - saturate( dot( geometryNormal, V ) ), 2.0 );
  reflectedLight.directSpecular += directLight.color * behind * hairOcc * sqrt( uTone ) * 0.22;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair
`;
const DIM = /* glsl */ `
if ( hairOn > 0.5 ) { reflectedLight.indirectDiffuse *= hairOcc; reflectedLight.indirectSpecular *= hairOcc * hairOcc * hairGloss * 0.85; }
#include <aomap_fragment>`;
// The bends of a lock in the wind and in every step; it never goes into the skull.
const SWING = /* glsl */ `
uniform vec3 uSway;
uniform float uClock;
vec3 swing( vec3 p, float loose, float which ) {
  vec3 from = vec3( -0.007, 0.235, 0.075 ), size = vec3( 0.104, p.y < 0.235 ? 0.172 : 0.12, 0.118 );
  vec3 breeze = vec3( sin( uClock * 1.3 + which * 9.0 + p.y * 14.0 ), 0.0, cos( uClock * 1.1 + which * 7.0 + p.x * 11.0 ) ) * 0.045;
  vec3 to = p + ( uSway * ( 0.75 + 0.5 * which ) + breeze ) * loose;
  float was = length( ( p - from ) / size ), now = length( ( to - from ) / size ), least = min( was, 1.04 );
  return now < least ? from + ( to - from ) * least / max( now, 0.01 ) : to;
}
`;

interface Shader { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }
function swap(text: string, pairs: Array<[string, string]>): string {
  for (const [at, to] of pairs) {
    if (!text.includes(at)) throw new Error(`three.js changed: ${at}`);
    text = text.replace(at, () => to);
  }
  return text;
}

let strands: THREE.DataTexture | null = null, follicles: THREE.DataTexture | null = null;
/** Fine enough to tell the hairs apart, by the graphics preset. */
const sharpness = (): number => (LIGHT.share >= 0.75 ? 1024 : 512);

let locks: THREE.MeshStandardMaterial | null = null;
/** The locks: `aAlong` is the way the strands run with half the width of the lock, on its one side and (negative) its other; `aHair` the number of the lock, how much light gets to it, how far from the root and how loose. */
export function lockMaterial(): THREE.MeshStandardMaterial {
  if (locks) return locks;
  strands ??= texture(shrink(paintStrands(sharpness())), false);
  locks = new THREE.MeshStandardMaterial({ map: strands, roughness: 0.55, metalness: 0, envMapIntensity: 0.9, alphaTest: 0.5, side: THREE.DoubleSide });
  locks.alphaToCoverage = true;
  // How much of a pixel a strand covers is for its samples only: written to the picture too, the page would shine through there.
  Object.assign(locks, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  locks.onBeforeCompile = (sh: Shader) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = swap(sh.vertexShader, [
      ['#include <common>', `#include <common>
attribute vec4 aAlong;
attribute vec4 aHair;
varying vec4 vHair;
varying vec3 vAlong;
varying vec3 vAside;
uniform float uWide;
${SWING}`],
      ['#include <begin_vertex>', `#include <begin_vertex>
vec3 aside = normalize( cross( aAlong.xyz, normal ) + vec3( 1e-5 ) );
transformed = swing( transformed + aside * aAlong.w * ( uWide - 1.0 ), aHair.w, aHair.x );
vHair = aHair;
vAlong = normalMatrix * aAlong.xyz;
vAside = normalMatrix * aside;`]]);
    sh.fragmentShader = swap(sh.fragmentShader, [
      ['#include <common>', '#include <common>\nvarying vec4 vHair;\nvarying vec3 vAlong;\nvarying vec3 vAside;'],
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${SHINE}`],
      ['#include <map_fragment>', `vec4 hairMap = texture2D( map, vMapUv );
{
  // No two strands alike, no two locks either; fair hair is darker at the root.
  float one = fract( hairMap.r * 5.3 + vHair.x * 3.7 ), fair = clamp( dot( uTone, vec3( 0.4 ) ), 0.0, 1.0 );
  vec3 tone = uTone * mix( 0.62, 1.38, hairMap.r ) * mix( 0.88, 1.12, vHair.x ) * mix( vec3( 1.06, 1.0, 0.93 ), vec3( 0.95, 1.0, 1.06 ), one );
  tone *= mix( mix( 1.0, 0.5, sqrt( fair ) ), 1.0, smoothstep( 0.0, 0.3, vHair.z ) ) * mix( 1.0, 1.14, vHair.z );
  // At the edge of a thin thing what comes from its corners overshoots: below 0 there would be no number here, and glow makes the whole picture black.
  hairOcc = clamp( vHair.y, 0.02, 1.0 ) * mix( 0.42, 1.0, hairMap.g );
  hairOcc = pow( hairOcc, mix( 1.0, 0.8, sqrt( fair ) ) ); // light goes on between fair hairs
  hairShift = ( hairMap.r - 0.5 ) * 0.2 + ( vHair.x - 0.5 ) * 0.12;
  hairGloss = mix( 1.05, 0.34, sqrt( fair ) );
  hairT = normalize( vAlong + vAside * ( hairMap.r - 0.5 ) * 0.22 + vec3( 1e-5 ) );
  // Curls run every way: no band of light over them, only specks; a matted rope is dull.
  float strip = floor( vMapUv.x * 8.0 );
  if ( strip > 6.5 ) { tone *= mix( 0.3, 1.4, hairMap.g ) * mix( 0.8, 1.15, hairMap.b ); hairT = normalize( vAlong * ( hairMap.r - 0.5 ) + vAside * ( hairMap.b - 0.5 ) + vec3( 1e-4, 0.25, 0.0 ) ); hairGloss *= 0.5; }
  else if ( strip > 5.5 ) { tone *= 2.0; }
  diffuseColor.rgb = tone;
  diffuseColor.a = hairMap.a;
}`],
      ['#include <alphatest_fragment>', `
#ifdef HAIR_HARD
  if ( diffuseColor.a < 0.5 ) discard;
  diffuseColor.a = 1.0;
#else
  // The edge of a strand covers part of a pixel: as many of its samples.
  diffuseColor.a = clamp( ( diffuseColor.a - 0.5 ) / max( fwidth( diffuseColor.a ), 0.02 ) + 0.5, 0.0, 1.0 );
  if ( diffuseColor.a < 0.1 ) discard;
#endif`],
      // Lit as the head under it, whichever side of a lock is seen, and a little round across each strand.
      ['#include <normal_fragment_begin>', `${THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')}
normal = normalize( normal + normalize( vAside + vec3( 1e-5 ) ) * ( hairMap.b - 0.5 ) * 0.55 );`],
      ['#include <aomap_fragment>', DIM],
      ['#include <opaque_fragment>', 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );']]);
  };
  locks.customProgramCacheKey = () => 'hair-locks';
  return locks;
}

/** Skin under hair, the same as on the head of the model where its painted hair is taken off (Hair.ts). */
export const SKIN = 'mix(vec3(0.43, 0.24, 0.166), vec3(0.42, 0.2, 0.115), vCut.z)'; // the forehead is lighter than the neck

let short: THREE.MeshStandardMaterial | null = null;
/**
 * The skull and what is cut short on it, in layers one over the other (instances): the first is skin with a dot for every follicle, the others
 * are slices through the hairs, each a little further out. `aCut`: where the skull shows, how dense the hair is, and the tone of the skin;
 * `aComb`: the way it is combed, and how long it is (m).
 */
export function shortMaterial(): THREE.MeshStandardMaterial {
  if (short) return short;
  follicles ??= texture([paintFollicles(sharpness() / 2)], true);
  short = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, envMapIntensity: 0.6, transparent: true });
  short.onBeforeCompile = (sh: Shader) => {
    Object.assign(sh.uniforms, shared, { uFollicles: { value: follicles } });
    sh.vertexShader = swap(sh.vertexShader, [
      ['#include <common>', `#include <common>
attribute vec3 aCut;
attribute vec4 aComb;
varying vec3 vCut;
varying vec4 vComb;
varying vec3 vRest;
varying vec3 vOut;
varying vec3 vLie;
varying float vHigh;
uniform float uShells;`],
      ['#include <begin_vertex>', `#include <begin_vertex>
vHigh = float( gl_InstanceID ) / max( uShells - 1.0, 1.0 );
vCut = aCut;
vComb = aComb;
vRest = position;
vOut = normal;
vLie = normalMatrix * ( normal * 0.9 + aComb.xyz );
transformed += normal * vHigh * aComb.w;`]]);
    sh.fragmentShader = swap(sh.fragmentShader, [
      ['#include <common>', '#include <common>\nvarying vec3 vCut;\nvarying vec4 vComb;\nvarying vec3 vRest;\nvarying vec3 vOut;\nvarying vec3 vLie;\nvarying float vHigh;\nuniform sampler2D uFollicles;\nuniform float uShells;'],
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${SHINE}`],
      ['#include <map_fragment>', `
{
  // Where the hair that is seen here comes out of the skin: it leans the way it is combed.
  vec3 root = vRest - vComb.xyz * vHigh * vComb.w * 1.5, most = abs( vOut );
  vec2 at, dx, dy;
  vec3 rx = dFdx( vRest ), ry = dFdy( vRest );
  if ( most.y > most.x && most.y > most.z ) { at = root.xz; dx = rx.xz; dy = ry.xz; }
  else if ( most.x > most.z ) { at = root.zy; dx = rx.zy; dy = ry.zy; }
  else { at = root.xy; dx = rx.xy; dy = ry.xy; }
  const float TILE = 1.0 / 0.019; // a hair in every 0.8 mm
  vec4 f = textureGrad( uFollicles, at * TILE, dx * TILE, dy * TILE );
  // Hairs a pixel wide and less run together.
  float blur = smoothstep( 0.5, 2.0, length( fwidth( vRest ) ) * 24.0 * TILE );
  float grows = mix( smoothstep( f.g - 0.05, f.g + 0.05, vCut.y * 1.1 - 0.05 ), vCut.y, blur ), fair = clamp( dot( uTone, vec3( 0.4 ) ), 0.0, 1.0 );
  float longer = smoothstep( 0.0015, 0.007, vComb.w ), thick = smoothstep( 0.0003, 0.0032, vComb.w );
  // What is left to see from some way off: patches a few hairs wide, a little lighter and darker.
  float patchy = mix( 0.5, 0.5 * textureGrad( uFollicles, at * TILE * 0.17, dx * TILE * 0.17, dy * TILE * 0.17 ).b + 0.5 * textureGrad( uFollicles, at * TILE * 0.3, dx * TILE * 0.3, dy * TILE * 0.3 ).r, blur );
  vec3 tone = uTone * mix( 0.65, 1.35, f.b ) * mix( 0.45, 1.55, patchy );
  if ( gl_FragCoord.w > 0.0 && vHigh < 0.001 ) {
    // The skin: dark with what stands on it, where that is thick.
    float dotted = mix( smoothstep( 0.35, 0.75, f.r ), mix( 0.62, 1.0, thick ), blur ), dark = max( dotted * 0.85, mix( 0.3, 0.93, longer ) ) * mix( grows, sqrt( max( grows, 0.0 ) ), blur );
    // What skin shows between the hairs lies in their shadow.
    diffuseColor.rgb = mix( ${SKIN} * mix( 1.0, 0.1 + 0.14 * patchy, thick * grows ), tone * mix( 1.0, 0.5, longer * fair ), dark );
    diffuseColor.a = clamp( vCut.x, 0.0, 1.0 );
    hairOn = step( 0.5, dark );
    hairOcc = mix( 1.0, 0.45, longer );
  } else {
    float wide = max( fwidth( f.r ), mix( 0.12, 0.7, blur ) );
    diffuseColor.a = clamp( ( f.r - vHigh * 0.92 ) / wide + 0.5, 0.0, 1.0 ) * grows * smoothstep( 0.0002, 0.0009, vComb.w ) * step( 0.6, vCut.x );
    // Too far to tell them apart: all layers together are as dense as the hair is, and skin shows through what is very short.
    diffuseColor.a *= mix( 1.0, min( 1.0, 2.4 / uShells ), blur * ( 1.0 - longer ) );
    if ( diffuseColor.a < 0.03 ) discard;
    diffuseColor.rgb = tone * mix( 0.8, 1.12, vHigh );
    hairOcc = mix( mix( 0.9, 0.38, longer ), 1.0, vHigh );
  }
  hairOcc = pow( hairOcc, mix( 1.0, 0.8, sqrt( fair ) ) );
  hairShift = ( f.b - 0.5 ) * 0.35 + ( patchy - 0.5 ) * 0.9;
  hairGloss = mix( 0.25, 0.6, longer ) * mix( 1.0, 0.45, blur ) * mix( 1.0, 0.5, sqrt( fair ) );
  hairT = normalize( vLie );
}`],
      ['#include <aomap_fragment>', DIM]]);
  };
  short.customProgramCacheKey = () => 'hair-short';
  return short;
}

/** For a still picture drawn much larger than it is kept (avatars.ts): strands cut out sharply, without a hole in what is behind them. */
export function forPictures(): void {
  const m = lockMaterial();
  m.alphaToCoverage = false;
  m.blending = THREE.NormalBlending;
  m.defines = { ...m.defines, HAIR_HARD: '' };
  m.needsUpdate = true;
}

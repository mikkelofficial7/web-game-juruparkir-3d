// The haircuts of the barber (HAIRCUTS in Character.ts) on the finished model of the attendant. Its head has
// hair of its own, parts of the model that hang together with nothing else. For every haircut those are taken off (`shave`)
// and a round skull goes on the joint of the head instead, from the forehead over the top to the nape (`scalp`), bare or
// with short hair in layers, dense or sparse and short or longer by the cut, so that a fade is a fade. What is longer are locks of strands
// (`hairShape`), worked out here: they grow out of the skull, lie on it in several layers and fall. What all of it looks like is in HairArt.ts.
// All in metres from that joint.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIGHT } from '../game/Light';
import { seededRandom } from '../geo/geometry2d';
import { HairSwing } from '../sim/HairSwing';
import type { CastModel } from './Cast';
import { HAIR, lockMaterial, shortMaterial, SKIN, STRIP } from './HairArt';

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** The skull: round above C, and below it longer, so that it runs out into the neck. */
const C = V(-0.007, 0.235, 0.075), R = V(0.104, 0.12, 0.118), LOW = 0.172;
const tall = (y: number): number => (y < C.y ? LOW : R.y);
const ramp = (v: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far out from the skull: 1 on it. */
const level = (p: THREE.Vector3): number => Math.hypot((p.x - C.x) / R.x, (p.y - C.y) / tall(p.y), (p.z - C.z) / R.z);
const outward = (p: THREE.Vector3): THREE.Vector3 => V((p.x - C.x) / R.x ** 2, (p.y - C.y) / tall(p.y) ** 2, (p.z - C.z) / R.z ** 2).normalize();
/** Degrees round the head, 0 in front, 180 behind. */
const round = (p: THREE.Vector3): number => Math.abs(Math.atan2(p.x - C.x, p.z - C.z)) * (180 / Math.PI);
/** How low the hair grows, by the degrees round the head. */
const LINE: Array<[number, number]> = [[0, 0.288], [22, 0.289], [38, 0.296], [50, 0.29], [60, 0.268], [67, 0.236], [74, 0.212], [84, 0.204], [94, 0.235], [112, 0.225], [128, 0.17], [150, 0.13], [180, 0.12]];
/** How low the skull shows: on the forehead, before the ears, behind them and down to the nape. */
const EDGE: Array<[number, number]> = [[0, 0.264], [38, 0.26], [56, 0.244], [72, 0.212], [84, 0.19], [96, 0.14], [115, 0.112], [140, 0.102], [180, 0.1]];
function along(line: Array<[number, number]>, a: number): number {
  const i = Math.max(1, line.findIndex(([d]) => d >= a)), [p, q] = [line[i - 1], line[i]];
  return p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0]);
}
const lineAt = (a: number): number => along(LINE, a);
/** 0 where there is only the face or the neck, 1 where there is only the skull. */
const bare = (p: THREE.Vector3, a: number): number => { const low = along(EDGE, a); return ramp(p.y, low, low + (a < 60 ? 0.022 : 0.016)); };

/** Locks that lie together in one way. */
interface Lock {
  /** How many, and where: metres above the hairline and the degrees round the head. */
  n: number;
  at(p: THREE.Vector3, a: number): boolean;
  /** Length and width (m); `r` is another for every lock. */
  len(p: THREE.Vector3, a: number, r: number): number;
  wide: number;
  /** The way it lies, as seen from the root and then from wherever it has got to. */
  way(p: THREE.Vector3, root: THREE.Vector3, t: number): THREE.Vector3;
  /** How much it stands up at the root and toward the tip, and how heavy it hangs. */
  up: [number, number] | ((root: THREE.Vector3) => [number, number]);
  heavy?: number;
  /** How far off the skull the outermost of them lie, in parts of its size; the others fill what is below. */
  off?: number | ((root: THREE.Vector3) => number);
  /** Round and twisted, as thick as this (m), rather than flat. */
  rope?: number;
  /** How much each goes its own way, and how wavy it is. */
  stray?: number;
  curl?: number;
  /** How easily it swings: 1 hangs quite loose. */
  loose?: number;
  strips?: readonly number[];
}
interface Cut {
  /** What is cut short: how dense it shows, 0 (skin) to 1, and how long it is (m). */
  short(p: THREE.Vector3, a: number): [number, number];
  locks?: Lock[];
  more?(out: THREE.BufferGeometry[]): void;
}

const S = (p: THREE.Vector3): number => Math.sign(p.x - C.x) || 1;
/** Hardly a shadow at the hairline, dense and longer from `high` metres above it. */
const fade = (high: number, low = 0.1, long = 0.009) => (p: THREE.Vector3, a: number): [number, number] => {
  const k = a < 48 ? 1 : 1 - ramp(a, 48, 62) * (1 - ramp(p.y - lineAt(a), -0.002, high));
  return [low + (1 - low) * Math.pow(k, 0.8), 0.0004 + long * k * k];
};
/** All there is above a height, lower behind by `drop`. */
const above = (y: number, drop = 0) => (p: THREE.Vector3, a: number): boolean => p.y > Math.max(lineAt(a) + 0.002, y - drop * ramp(a, 90, 180));
const BUN = V(C.x, 0.324, -0.004);
/** Where the hair is parted for a comma and a two block. */
const PART = 0.028;

const CUTS: Record<string, Cut> = {
  bald: { short: () => [0, 0] },
  'buzz-cut': { short: (p, a) => [0.86, 0.0018 + 0.0015 * ramp(p.y - lineAt(a), 0, 0.07)] },
  'low-taper-fade': {
    short: fade(0.05),
    locks: [
      { n: 1100, at: above(0.268, 0.05), len: (_p, a, r) => 0.026 + r * 0.02 + (a < 50 ? 0.004 : 0), wide: 0.0085, way: (p) => V(-(p.x - C.x) * 2 + 0.25, -0.25, p.z > 0.05 ? 1 : 0.5), up: [0.8, 0.12], heavy: 0.3, off: 0.1, stray: 0.5, curl: 0.25, loose: 0.3 },
      { n: 500, at: above(0.312), len: (_p, _a, r) => 0.026 + r * 0.02, wide: 0.008, way: (p) => V((p.x - C.x) * 3, 0.4, 0.8), up: [1, 0.35], off: 0.15, stray: 0.8, curl: 0.6, loose: 0.35, strips: STRIP.parted },
    ],
  },
  'two-block': {
    short: (p, a) => (p.y > 0.286 || a < 50 ? [1, 0.008] : [0.9, 0.0035]),
    locks: [
      { n: 1250, at: above(0.29, 0.015), len: (p, a, r) => (a < 60 ? 0.046 + (p.y - 0.29) * 0.6 : 0.062) + r * 0.024, wide: 0.011, way: (_p, o) => V((o.x - PART) * 16 + (o.x > PART ? 0.35 : -0.35), -0.9, o.z > 0.06 ? 0.75 : -0.8), up: [0.55, -0.25], heavy: 0.5, off: 0.13, stray: 0.14, loose: 0.8 },
      { n: 420, at: (p) => p.y > 0.322, len: (_p, a, r) => (a < 70 ? 0.062 : 0.078) + r * 0.03, wide: 0.01, way: (_p, o) => V(o.x > PART ? 1 : -1, -0.5, o.z > 0.07 ? 0.5 : -0.6), up: [0.8, -0.2], heavy: 0.5, off: 0.18, stray: 0.16, loose: 0.9, strips: STRIP.parted },
    ],
  },
  'comma-hair': {
    short: fade(0.06, 0.3),
    locks: [
      { n: 900, at: (p, a) => above(0.272, 0.03)(p, a) && (a > 56 || p.y > 0.322), len: (_p, _a, r) => 0.046 + r * 0.02, wide: 0.0105, way: (_p, o) => V(o.x > PART ? 1 : -0.85, -0.6, o.z > 0.06 ? 0.15 : -0.9), up: [0.35, -0.3], heavy: 0.4, off: 0.11, stray: 0.14, loose: 0.6 },
      // The comma: up from the parting, over the forehead, down before the temple, and in again at the tip.
      { n: 620, at: (p, a) => p.y > 0.291 && a < 66 && p.x < PART + 0.004, len: (p, _a, r) => 0.078 + 0.3 * Math.max(0, p.x + 0.055) + r * 0.02, wide: 0.009, way: (p, _o, t) => (t < 0.62 ? V(-Math.min(1, Math.max(0.05, (p.x + 0.082) * 15)), -0.55 - t, 0.25) : V(1.1, -0.75, 0.1)), up: [0.85, -0.5], heavy: 0.1, off: 0.2, stray: 0.07, loose: 1 },
      // On the other side of the parting, away from the face.
      { n: 260, at: (p, a) => p.y > 0.288 && a < 80 && p.x >= PART - 0.004, len: (_p, _a, r) => 0.056 + r * 0.02, wide: 0.0095, way: (_p, _o, t) => V(1, -0.35 - t * 0.5, -0.3 - t * 0.6), up: [1, -0.35], heavy: 0.25, off: 0.16, stray: 0.1, loose: 0.8 },
    ],
  },
  mohawk: {
    short: (p) => { const k = 1 - ramp(Math.abs(p.x - C.x), 0.022, 0.06); return [0.5 + 0.5 * k, 0.0012 + 0.008 * k]; },
    locks: [
      { n: 1300, at: (p, a) => Math.abs(p.x - C.x) < 0.024 && p.y > (a < 90 ? 0.292 : 0.15), len: (p, a, r) => ((0.036 + 0.052 * ramp(p.y, 0.18, 0.32)) * (a < 60 ? 0.9 : 1) + r * 0.022) * (1 - 9 * Math.abs(p.x - C.x)), wide: 0.0095, way: (p) => V(-(p.x - C.x) * 14, 0.25, p.y > 0.3 ? -0.25 : -0.1), up: [2.6, 2.2], off: 0, stray: 0.35, loose: 0.25 },
    ],
  },
  'modern-mullet': {
    short: (p, a) => (a < 118 ? fade(0.07, 0.3)(p, a) : [1, 0.008]),
    locks: [
      { n: 900, at: (_p, a) => a > 118, len: (p, _a, r) => 0.05 + Math.max(0, 0.23 - p.y) * 0.2 + r * 0.045, wide: 0.0105, way: (p) => V(-(p.x - C.x) * 2.5, -1, p.y < 0.13 ? -0.55 : -0.12), up: [0.25, 0.02], heavy: 0.5, off: 0.08, stray: 0.14, curl: 0.2, loose: 1 },
      { n: 950, at: above(0.278, 0.04), len: (_p, a, r) => 0.034 + r * 0.026 + (a > 110 ? 0.03 : 0), wide: 0.0095, way: (p, o) => V((p.x - C.x) * 5, -0.7, o.z > 0.07 ? 0.9 : -0.9), up: [0.65, -0.1], heavy: 0.35, off: 0.12, stray: 0.22, curl: 0.12, loose: 0.55 },
      { n: 380, at: above(0.318), len: (_p, _a, r) => 0.034 + r * 0.026, wide: 0.009, way: (p, o) => V((p.x - C.x) * 6, 0, o.z > 0.08 ? 0.7 : -0.6), up: [1, 0.2], off: 0.18, stray: 0.5, curl: 0.5, loose: 0.55, strips: STRIP.parted },
    ],
  },
  pompadour: {
    short: fade(0.06, 0.3),
    locks: [
      // The sides combed back.
      { n: 700, at: (p, a) => a > 50 && p.y > 0.205 + 0.03 * ramp(a, 120, 180) && p.y > lineAt(a) + 0.028, len: (_p, _a, r) => 0.046 + r * 0.022, wide: 0.0105, way: (p) => V(0, -0.15 - 0.8 * ramp(round(p), 115, 165), -1), up: [0.2, -0.1], off: 0.06, stray: 0.1, loose: 0.2 },
      // Up from the forehead and over to the back, highest in front.
      { n: 1500, at: (p) => p.y > 0.289, len: (p, _a, r) => 0.062 + 0.068 * ramp(p.z, 0.06, 0.18) + r * 0.026, wide: 0.011, way: (p, o, t) => (t < 0.45 && o.z > 0.1 ? V((o.x - C.x) * 4, 0.8, 0.25) : V((o.x - C.x) * 1.2, -0.1 - 1.3 * ramp(round(p), 110, 165), -1)), up: (o) => [0.3 + 1.35 * ramp(o.z, 0.05, 0.16), -0.75], off: (o) => 0.07 + 0.36 * ramp(o.z, 0.02, 0.17) * (1 - 0.5 * ramp(Math.abs(o.x - C.x), 0.05, 0.09)), stray: 0.08, loose: 0.4 },
    ],
  },
  dreadlocks: {
    short: () => [1, 0.007],
    locks: [
      { n: LIGHT.small ? 110 : 150, at: (p, a) => p.y > lineAt(a) + 0.008 && (a > 50 || p.y > 0.296), len: (p, a, r) => 0.09 + (p.y - 0.15) * 0.6 + r * 0.045 - (a < 50 ? 0.02 : 0), wide: 0, rope: 0.0073, way: (p, o) => (p.y > 0.25 ? V((o.x - C.x) * 14 + S(o) * (o.z > 0.12 ? 0.7 : 0.3), -0.5, o.z > 0.12 ? -0.45 : o.z > 0.04 ? -0.15 : -0.6) : V((o.x - C.x) * 0.9, -1, o.z > 0.1 ? -0.1 : -0.05)), up: [0.55, -0.1], heavy: 0.6, off: 0.12, curl: 0.16, stray: 0.1, loose: 0.9 },
    ],
  },
  'man-bun': {
    short: (p, a) => (p.y > lineAt(a) + 0.03 || a < 55 ? [1, 0.005] : [0.5 + 0.5 * ramp(p.y - lineAt(a), 0, 0.03), 0.002]),
    locks: [
      { n: 1350, at: (p, a) => p.y > lineAt(a) + (a < 60 ? -0.001 : 0.016), len: (p, _a, r) => Math.max(0.02, p.distanceTo(BUN) * 1.08) * (0.95 + r * 0.05), wide: 0.0105, way: (p) => BUN.clone().addScaledVector(outward(BUN), 0.03).sub(p).normalize(), up: [0.2, -0.1], off: 0.05, stray: 0.05, loose: 0 },
      // A few that got away at the temples and in the neck; too fine for a small screen.
      { n: LIGHT.small ? 0 : 26, at: (p, a) => p.y < lineAt(a) + 0.014 && p.y > lineAt(a) && a > 52, len: (_p, _a, r) => 0.02 + r * 0.03, wide: 0.006, way: (p) => V((p.x - C.x) * 3, -1, 0.1), up: [0.6, 0.3], off: 0.02, stray: 0.8, curl: 0.5, loose: 0.6, strips: [STRIP.loose] },
    ],
    more: bun,
  },
  'afro-cut': { short: () => [1, 0.008], more: afro },
};

/** How far an afro reaches out from the skull here (m). */
function puff(p: THREE.Vector3, a: number): number {
  return 0.074 * ramp(p.y - lineAt(a), -0.012, 0.05) * (0.86 + 0.14 * ramp(p.y, 0.2, 0.34));
}

/** From the middle of the skull in a direction out onto it. */
const onSkull = (d: THREE.Vector3): THREE.Vector3 => V(C.x + d.x * R.x, C.y + d.y * (d.y < 0 ? LOW : R.y), C.z + d.z * R.z);

/** What the shape of hair is put together from (see `lockMaterial`). */
class Bundle {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; along: number[] = []; hair: number[] = []; index: number[] = [];
  add(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, way: THREE.Vector3, half: number, hair: [number, number, number, number]): number {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.along.push(way.x, way.y, way.z, half); this.hair.push(...hair);
    return this.pos.length / 3 - 1;
  }
  shape(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [name, of, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['aAlong', this.along, 4], ['aHair', this.hair, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(of, n));
    g.setIndex(this.index);
    return g;
  }
}

interface Look { strip: number; id: number; /** How much light gets to its root and to its tip. */ light: [number, number]; /** How far its tip may swing, in parts of the most. */ loose: number; v?: [number, number] }
/** A flat lock of strands along `path`, or a round one, its outer side away from the skull. */
function strand(path: THREE.Vector3[], wide: number, rope: number, l: Look): THREE.BufferGeometry {
  const b = new Bundle(), n = path.length, sides = rope ? 8 : 2, [v0, v1] = l.v ?? [0, 1];
  path.forEach((p, i) => {
    const way = path[Math.min(n - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize(), out = outward(p), side = way.clone().cross(out).normalize(), up = side.clone().cross(way).normalize(), t = i / (n - 1);
    const hair: [number, number, number, number] = [l.id, l.light[0] + (l.light[1] - l.light[0]) * Math.min(1, t * 1.6), t, l.loose * Math.pow(t, 1.5)];
    for (let j = 0; j < sides; j++) {
      if (rope) {
        const q = (j / (sides - 1)) * Math.PI * 2, lump = 0.84 + 0.13 * Math.sin(i * 2.1 + l.id * 40) + 0.09 * Math.sin(i * 3.7 + q * 2 + l.id * 90), r = rope * (0.8 + 0.4 * l.id) * (1 - 0.3 * t * t) * lump * (i === n - 1 ? 0.3 : 1);
        const d = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(up, Math.sin(q));
        b.add(p.clone().addScaledVector(d, r), d, (l.strip + 0.03 + (j / (sides - 1)) * 0.94) / STRIP.count, t * 0.9 + l.id * 0.1, way, 0, [hair[0], hair[1] * (0.62 + 0.38 * Math.max(0, d.dot(out))), hair[2], hair[3]]);
      } else {
        const s = j * 2 - 1, w = (wide * (0.7 + 0.3 * Math.min(1, t * 4))) / 2;
        const nor = up.clone().multiplyScalar(up.dot(out) < 0 ? -0.45 : 0.45).addScaledVector(out, 1).addScaledVector(side, s * 0.3).normalize();
        b.add(p.clone().addScaledVector(side, s * w), nor, (l.strip + j) / STRIP.count, v0 + (v1 - v0) * t, way, s * w, hair);
      }
    }
    if (i) for (let j = 1; j < sides; j++) { const a = (i - 1) * sides + j - 1, c = a + 1, d = a + sides, e = d + 1; b.index.push(a, c, d, c, e, d); }
  });
  return b.shape();
}

/** One lock from its root: it starts up, turns the way it is combed, hangs by its weight, and never goes into the head. `deep`: 0 by the skull, 1 outermost. */
function grow(root: THREE.Vector3, l: Lock, a: number, deep: number, rnd: () => number, steps: number): THREE.Vector3[] {
  const len = l.len(root, a, rnd()), step = len / steps, p = root.clone(), path = [p.clone()], v = outward(p), swirl = rnd() * 6.3, off = (typeof l.off === 'function' ? l.off(root) : l.off ?? 0) * (0.15 + 0.85 * deep), astray = (rnd() + rnd() - 1) * (l.stray ?? 0), up = typeof l.up === 'function' ? l.up(root) : l.up;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, out = outward(p), w = l.way(p, root, t), held = l.rope ? ramp(p.y, 0.2, 0.27) : ramp(p.y, 0.14, 0.2);
    // Along the skull while there is skull beside it.
    w.addScaledVector(out, -w.dot(out) * held);
    w.normalize().addScaledVector(out.clone().cross(w), astray * 1.6);
    v.multiplyScalar(0.35).addScaledVector(w, 1).addScaledVector(out, up[0] + (up[1] - up[0]) * t).add(V(0, -(l.heavy ?? 0) * t * 1.6, 0));
    if (l.curl) v.add(V(Math.cos(swirl + t * 7), Math.sin(swirl + t * 7) * 0.5, Math.sin(swirl + t * 7)).multiplyScalar(l.curl));
    p.addScaledVector(v.normalize(), step);
    const least = 1 + off * Math.min(1, t * 2.5) + 0.012, e = level(p);
    // Below the skull there is the neck, and beside it the ears.
    if (p.y > 0.15 && e < least) p.sub(C).multiplyScalar(least / e).add(C);
    if (p.y <= 0.2 && p.z < 0.06) { const k = Math.hypot((p.x - C.x) / 0.085, (p.z - 0.045) / 0.095); if (k < 1) { p.x = C.x + (p.x - C.x) / k; p.z = 0.045 + (p.z - 0.045) / k; } }
    if (l.rope && p.y < 0.25) { const k = Math.hypot((p.x - C.x) / 0.135, (p.z - 0.06) / 0.118); if (k < 1 && k > 0.05) { const f = 1 + (1 / k - 1) * 0.6; p.x = C.x + (p.x - C.x) * f; p.z = 0.06 + (p.z - 0.06) * f; } }
    path.push(p.clone());
  }
  return path;
}

/** A shape of three.js as hair of one kind all over: nothing of it swings. */
function plain(g: THREE.BufferGeometry, strip: number, light: number, way: (p: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const b = new Bundle(), pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) { const p = V().fromBufferAttribute(pos, i); b.add(p, V().fromBufferAttribute(nor, i), (strip + 0.5 + 0.3 * Math.sin(i)) / STRIP.count, 0.3, way(p), 0, [0.5, light, 0.4, 0]); }
  b.index = [...g.index!.array];
  return b.shape();
}

/** Hair tied in a knot high at the back: strands wound round it in turns that go over and under each other, and a band. */
function bun(out: THREE.BufferGeometry[]): void {
  const rnd = seededRandom(9), axis = outward(BUN), side = V(1, 0, 0), up = side.clone().cross(axis).normalize(), mid = BUN.clone().addScaledVector(axis, 0.05);
  out.push(plain(new THREE.SphereGeometry(0.028, 14, 10).translate(mid.x, mid.y, mid.z), STRIP.rope, 0.3, () => side));
  for (let k = 0; k < 150; k++) {
    const turn = Math.floor(rnd() * 3), from = rnd() * 6.3, lift = (rnd() - 0.5) * 0.05, tilt = (turn - 1) * 0.5 + (rnd() - 0.5) * 0.25, far = 0.0315 + rnd() * 0.0045, path: THREE.Vector3[] = [], long = 1.5 + rnd() * 1.4;
    for (let i = 0; i <= 8; i++) {
      const q = from + (i / 8) * long, rr = Math.sqrt(Math.max(0.00012, far ** 2 - lift ** 2));
      path.push(mid.clone().addScaledVector(side, Math.cos(q) * rr).addScaledVector(up, Math.sin(q) * rr).addScaledVector(axis, lift + Math.sin(q + turn) * tilt * 0.02));
    }
    const g = strand(path, 0.0075, 0, { strip: k % 9 ? k % 3 : STRIP.loose, id: rnd(), light: [0.55 + 0.45 * ((far - 0.0315) / 0.0045), 0.95], loose: 0 }), pos = g.attributes.position, nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) { const d = V().fromBufferAttribute(pos, i).sub(mid).normalize(); nor.setXYZ(i, d.x, d.y, d.z); }
    out.push(g);
  }
  const flat = new THREE.Matrix4().makeBasis(side, up, axis).setPosition(BUN.clone().addScaledVector(axis, 0.02));
  out.push(plain(new THREE.TorusGeometry(0.017, 0.0055, 6, 16).applyMatrix4(flat), STRIP.rope, 0.22, () => side));
}

/** An afro: a dark, lumpy body round the skull, and all over and in it tufts of small curls. */
function afro(out: THREE.BufferGeometry[]): void {
  const b = new Bundle(), N = 56, M = 30, rnd = seededRandom(13), bare: boolean[] = [];
  const lump = (p: THREE.Vector3): number => Math.sin(p.x * 90 + Math.sin(p.y * 70) * 1.4) * Math.sin(p.y * 95 + Math.sin(p.z * 60) * 1.3) * Math.sin(p.z * 85 + Math.sin(p.x * 75));
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const t = (j / M) * 2.35, q = (i / N) * Math.PI * 2, s = onSkull(V(Math.sin(t) * Math.sin(q), Math.cos(t), Math.sin(t) * Math.cos(q))), o = outward(s), h = puff(s, round(s));
    b.add(s.addScaledVector(o, h > 0.016 ? h * 0.84 - 0.005 : -0.006), o, (STRIP.rope + 0.5 + 0.4 * Math.sin(i * 1.7 + j)) / STRIP.count, (j / M) * 0.8, V(Math.cos(q), 0, -Math.sin(q)), 0, [0.5, 0.2, 0.3, 0]);
    bare.push(h < 0.016);
    if (i && j) { const A = (j - 1) * (N + 1) + i - 1, B = A + 1, D = A + N + 1, E = D + 1; if (!(bare[A] && bare[B] && bare[D] && bare[E])) b.index.push(A, D, B, B, D, E); }
  }
  out.push(b.shape());
  for (const [n, k] of [[1500, 0.86], [2600, 1]]) for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.9, q = i * 2.39996 + rnd() * 0.2, r = Math.sqrt(1 - y * y), s = onSkull(V(Math.sin(q) * r, y, Math.cos(q) * r)), a = round(s), h = puff(s, a);
    if (p0(s, a)) continue;
    const o = outward(s), turn = rnd() * 6.3, side = V(0, 1, 0).cross(o).normalize(), lie = side.clone().multiplyScalar(Math.cos(turn)).addScaledVector(o.clone().cross(side), Math.sin(turn)), size = 0.02 + rnd() * 0.01, tuft = Math.floor(rnd() * STRIP.tufts);
    // Each tuft half lies on the cloud and half sticks out of it, so that its edge is curly too.
    const mid = s.clone().addScaledVector(o, Math.max(0.002, h * k + lump(s) * 0.004 * Math.min(1, h * 40) + (rnd() - 0.5) * 0.005)), tip = lie.addScaledVector(o, (rnd() - 0.35) * 1.1).normalize();
    const path = [-0.5, 0.5].map((d) => mid.clone().addScaledVector(tip, d * size));
    out.push(strand(path, size, 0, { strip: STRIP.curls, id: 0.3 + 0.4 * rnd(), light: k < 1 ? [0.4, 0.5] : [0.62 + 0.3 * ramp(lump(s), -0.3, 0.3), 0.92], loose: 0.12, v: [(tuft + 0.02) / STRIP.tufts, (tuft + 0.98) / STRIP.tufts] }));
  }
}
const p0 = (p: THREE.Vector3, a: number): boolean => p.y < lineAt(a) - 0.001 + 0.004 * Math.sin(p.x * 260 + p.z * 190);

const shapes = new Map<string, THREE.BufferGeometry | null>();
/** What a haircut has that is longer than a few millimetres; under a hat, pressed flat as far down as that reaches. The locks are in no order, so that the first half of them is the same hair, half as dense. */
export function hairShape(id: string, hat = false): THREE.BufferGeometry | null {
  const key = `${id}${hat ? '+' : ''}`, had = shapes.get(key);
  if (had !== undefined) return had;
  const cut = CUTS[id], rnd = seededRandom(id.length * 977 + 5), solid: THREE.BufferGeometry[] = [], parts: THREE.BufferGeometry[] = [];
  const made: THREE.BufferGeometry[] = [];
  cut?.more?.(made);
  for (const g of made) (g.attributes.position.count > 100 ? solid : parts).push(g);
  for (const l of cut?.locks ?? []) {
    // Evenly over the skull, a little shaken: as many tries as it takes for `n`.
    const roots: THREE.Vector3[] = [], spread = (m: number): void => {
      roots.length = 0;
      for (let i = 0; i < m; i++) {
        const y = 1 - ((i + 0.5) / m) * 1.95, q = i * 2.39996 + (rnd() - 0.5) * 0.3, r = Math.sqrt(1 - y * y), p = onSkull(V(Math.sin(q) * r, y, Math.cos(q) * r));
        if (l.at(p, round(p))) roots.push(p);
      }
    };
    spread(1000);
    spread(Math.round((1000 * l.n) / Math.max(1, roots.length)));
    for (const root of roots) {
      // At the hairline itself fewer and finer ones.
      const inside = ramp(root.y - lineAt(round(root)), 0, 0.011);
      if (!l.rope && rnd() > 0.25 + inside) continue;
      // Most lie outside, where they are seen; those below are in their shadow. One in twelve is only a few loose hairs, over all.
      const fly = !l.rope && !l.strips && rnd() < 0.085, deep = fly ? 1.15 : Math.sqrt(rnd()), strips = l.strips ?? (rnd() < 0.72 ? STRIP.full : STRIP.parted);
      const path = grow(root, fly ? { ...l, stray: (l.stray ?? 0) + 0.45 } : l, round(root), deep, rnd, l.rope ? 11 : 6);
      const long = path.reduce((s, p, i) => s + (i ? p.distanceTo(path[i - 1]) : 0), 0), light = l.rope ? 0.75 : 0.35 + 0.65 * Math.min(1, deep) ** 1.5;
      parts.push(strand(path, l.wide * (0.8 + 0.4 * rnd()) * (0.6 + 0.4 * inside), l.rope ?? 0, {
        strip: l.rope ? STRIP.rope : fly ? STRIP.loose : strips[Math.floor(rnd() * strips.length)], id: rnd(), light: [light * 0.42, light], loose: ((l.loose ?? 0) * Math.min(1, long / 0.1)) * (fly ? 1.3 : 1),
      }));
    }
  }
  let g: THREE.BufferGeometry | null = null;
  if (parts.length) {
    for (let i = parts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [parts[i], parts[j]] = [parts[j], parts[i]]; }
    g = mergeGeometries([...solid, ...parts]);
    // Ropes are few: all of them are drawn, always.
    g.userData.solid = cut.locks?.some((l) => l.rope) ? Infinity : solid.reduce((n, s) => n + s.index!.count, 0);
    const pos = g.attributes.position, hair = g.attributes.aHair;
    for (let i = 0; hat && i < pos.count; i++) {
      const p = V().fromBufferAttribute(pos, i), most = 1.0 + 0.63 * ramp(0.262 - p.y, 0, 0.05), e = level(p);
      if (e > most) pos.setXYZ(i, ...p.sub(C).multiplyScalar(most / e).add(C).toArray());
      hair.setW(i, hair.getW(i) * ramp(0.25 - p.y, 0, 0.1));
    }
    g.computeBoundingSphere();
    g.boundingSphere!.radius += 0.05; // it swings
  }
  shapes.set(key, g);
  return g;
}

/** The way short hair grows: in a whirl round the crown, forward on top, down at the sides and behind. */
function combed(p: THREE.Vector3, o: THREE.Vector3): THREE.Vector3 {
  const crown = V(0.012, 0.345, 0.03), d = p.clone().sub(crown), whirl = o.clone().cross(d).multiplyScalar(0.9 * (1 - ramp(d.length(), 0.01, 0.08)));
  d.normalize().multiplyScalar(0.8).add(V(0, -0.5, 0.25 * ramp(p.y, 0.25, 0.33))).addScaledVector(whirl, 12);
  // In the middle of the whirl it stands straight up.
  return d.addScaledVector(o, -d.dot(o)).normalize().multiplyScalar(ramp(p.distanceTo(crown), 0.004, 0.05));
}

/** The skull as it is seen, all round and down to the nape in one; its edge fades into the skin of the face and the neck. */
export function scalp(id: string): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], what: number[] = [], comb: number[] = [], index: number[] = [], [N, M] = LIGHT.small ? [48, 20] : [72, 28];
  for (let i = 0; i <= N; i++) {
    const q = (i / N) * Math.PI * 2, a = round(V(C.x + Math.sin(q) * R.x, C.y, C.z + Math.cos(q) * R.z)), down = along(EDGE, a) - C.y, end = Math.acos(down / (down < 0 ? LOW : R.y));
    for (let j = 0; j <= M; j++) {
      const t = (j / M) * end, p = onSkull(V(Math.sin(t) * Math.sin(q), Math.cos(t), Math.sin(t) * Math.cos(q))), o = outward(p), [dense, long] = CUTS[id].short(p, a);
      // No hairline is drawn with a ruler: over a few millimetres fewer and fewer hairs, and those finer.
      const near = ramp(p.y - lineAt(a) + 0.002 * Math.sin(a * 0.9 + p.x * 60) + 0.002 * Math.sin(a * 0.37 + 1), -0.007, 0.011);
      what.push(bare(p, a), dense * near, ramp(a, 45, 130));
      comb.push(...combed(p, o).toArray(), long * (0.3 + 0.7 * near) * (near > 0 ? 1 : 0));
      pos.push(...p.addScaledVector(o, 0.0012 - (1 - bare(p, a)) * (0.005 * ramp(a, 25, 50) + 0.004 * ramp(a, 95, 120))).toArray()); // its edge in under the skin
      nor.push(...o.toArray());
      if (i && j) { const A = (i - 1) * (M + 1) + j - 1, B = A + 1, D = A + M + 1, E = D + 1; index.push(A, B, D, B, E, D); }
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  for (const [name, of, n] of [['position', pos, 3], ['normal', nor, 3], ['aCut', what, 3], ['aComb', comb, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(of, n));
  g.setIndex(index);
  g.instanceCount = 1;
  g.computeBoundingSphere();
  return g;
}
const scalps = new Map<string, THREE.InstancedBufferGeometry>();

/** How much of the hair there is to draw: all of it close by on the finest preset, and no more than can be seen from further off or on a small screen. */
export const detail = (share: number, pixels: number): number => (0.35 + 0.65 * Math.min(1, share)) * Math.min(1, Math.max(0.3, pixels / 210));

let UNSEEN: THREE.Material | null = null;
const SIZE = new THREE.Vector2(), AT = V(), TIP = V(), TURN = new THREE.Matrix3();
/** What a haircut puts on the joint of the head of a finished model: the scalp with what is short, and the locks. `tone`: the colour of the hair. */
export function hairOn(id: string | undefined, hat: boolean, tone = 0x1a1512): THREE.Group | null {
  if (!id || !CUTS[id]) return null;
  const g = new THREE.Group(), long = hairShape(id, hat), swing = new HairSwing();
  g.name = 'haircut';
  HAIR.uTone.value.set(tone);
  if (!scalps.has(id)) scalps.set(id, scalp(id) as THREE.InstancedBufferGeometry);
  const skull = new THREE.Mesh(scalps.get(id)!, shortMaterial()), layers = id === 'bald' ? 1 : long ? 7 : 14;
  skull.receiveShadow = true; // the head under it casts the same one
  // Contact shadows (SceneManager.occlusion) leave out all that is see-through, and would be those of the sunken head below: for them, and only for them, the skull is there as a solid thing.
  const solid = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) solid.setAttribute(k, skull.geometry.attributes[k]);
  solid.setIndex(skull.geometry.index);
  g.add(skull, new THREE.Mesh(solid, (UNSEEN ??= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))));
  /** How tall the head is on the screen (pixels). */
  const seen = (r: THREE.WebGLRenderer, c: THREE.Camera): number => {
    const far = AT.setFromMatrixPosition(g.matrixWorld).distanceTo(TIP.setFromMatrixPosition(c.matrixWorld));
    return ((r.getDrawingBufferSize(SIZE).y * 0.27) / Math.max(0.2, far)) * (c.projectionMatrix.elements[5] / 2);
  };
  skull.onBeforeRender = (r, _s, c) => {
    const n = Math.max(1, Math.round(layers * detail(LIGHT.share, seen(r, c))));
    HAIR.uShells.value = n;
    skull.geometry.instanceCount = n;
  };
  if (!long) return g;
  const locks = new THREE.Mesh(long, lockMaterial());
  locks.castShadow = locks.receiveShadow = true;
  let then = 0;
  locks.onBeforeRender = (r, _s, c, shape) => {
    const all = long.index!.count, solid = Math.min(all, long.userData.solid as number), k = solid < all ? detail(LIGHT.share, seen(r, c)) : 1;
    shape.setDrawRange(0, solid + Math.round(((all - solid) * k) / 6) * 6);
    HAIR.uWide.value = Math.pow(k, -0.6);
    const now = performance.now(), dt = then ? (now - then) / 1000 : 0;
    if (then && dt < 0.004) return; // another pass of the same picture
    then = now;
    TIP.set(C.x, 0.13, -0.05).applyMatrix4(locks.matrixWorld);
    swing.step([TIP.x, TIP.y, TIP.z], dt);
    HAIR.uSway.value.set(...swing.at).applyMatrix3(TURN.setFromMatrix4(locks.matrixWorld).transpose());
    HAIR.uClock.value = now / 1000;
  };
  g.add(locks);
  return g;
}

/** The points of the model's own hair: the parts of the head that hang together with nothing else, lie above the nape and reach behind the ears. */
function ownHair(index: ArrayLike<number>, at: Array<THREE.Vector3 | null>): Set<number> {
  const up = at.map((_, i) => i), top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, same = new Map<string, number>();
  // The same point twice, where the texture has a seam, is one.
  at.forEach((p, i) => {
    if (!p) return;
    const k = p.toArray().map((x) => Math.round(x * 1e4)).join(), had = same.get(k);
    if (had === undefined) same.set(k, i);
    else up[i] = had;
  });
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) up[top(index[i])] = top(index[i + k]);
  const parts = new Map<number, { low: number; back: number }>();
  at.forEach((p, i) => {
    const k = top(i), b = parts.get(k) ?? { low: Infinity, back: Infinity };
    parts.set(k, { low: Math.min(b.low, p ? p.y : -Infinity), back: Math.min(b.back, p ? p.z : Infinity) });
  });
  return new Set([...at.keys()].filter((i) => { const b = parts.get(top(i))!; return b.low > 0.09 && b.back < 0; }));
}

/** The same figure without the hair of the model itself, its skin laid on the skull that this haircut puts over it. */
export function shave(m: CastModel, id: string): CastModel {
  const cut = CUTS[id];
  if (!cut) return m;
  const near = m.near.clone(), far = m.far.clone(), from = m.near.attributes as Record<string, THREE.BufferAttribute>, n = from.position.count;
  const bone = m.bones.findIndex((b) => b.name === 'head'), into = m.inverses[bone], back = into.clone().invert();
  const pos = new Float32Array(n * 3), what = new Float32Array(n * 3), nor = new Float32Array(n * 3), q = V();
  const at = Array.from({ length: n }, (_, i): THREE.Vector3 | null => {
    let w = 0;
    for (let k = 0; k < 4; k++) if (m.bones[from.skinIndex.getComponent(i, k)]?.name.startsWith('head')) w += from.skinWeight.getComponent(i, k);
    return w < 0.5 ? null : V().fromBufferAttribute(from.position, i).applyMatrix4(into);
  });
  const hair = ownHair(m.near.index!.array, at), middle = C.clone().applyMatrix4(back);
  at.forEach((p, i) => {
    q.fromBufferAttribute(from.normal, i).toArray(nor, i * 3);
    // All of it in one point, inside the head: nothing of it is drawn.
    if (hair.has(i)) return void middle.toArray(pos, i * 3);
    q.fromBufferAttribute(from.position, i).toArray(pos, i * 3);
    if (!p || p.y < 0.08) return;
    const a = round(p), e = level(p), low = Math.min(lineAt(a) - (a < 55 ? 0.022 : 0.03), along(EDGE, a));
    // The ears stand off the skull and stay as they are, but for the hair painted on the back of them.
    const beside = Math.abs(p.x - C.x), ear = p.y < 0.2315 && p.z < 0.1 && (p.z > 0.033 || (beside > 0.1105 && p.z > 0.015)) && beside > 0.085 ? ramp(e, 0.99, 1.02) : 0;
    const on = ramp(p.y, low - (a < 50 ? 0.004 : 0.03), low + (a < 50 ? 0.008 : 0)) /* not the eyebrows */ * (1 - ear * ramp(p.z, 0.036, 0.05)), b = bare(p, a);
    what.set([on, 0, ramp(a, 45, 130)], i * 3);
    // Onto the skull where that begins to show, and well under it where nothing else does.
    const lie = ramp(p.y, along(EDGE, a) - 0.02, along(EDGE, a) + 0.006) * (1 - ear), goal = 1 - 0.02 * b - (a > 60 ? 0.3 * ramp(b, 0.85, 1) : 0);
    if (!lie) return;
    const o = outward(p).transformDirection(back);
    p.sub(C).multiplyScalar(1 + (goal / e - 1) * lie).add(C).applyMatrix4(back).toArray(pos, i * 3);
    q.fromBufferAttribute(from.normal, i).lerp(o, lie).normalize().toArray(nor, i * 3);
  });
  for (const g of [near, far]) {
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aCut', new THREE.BufferAttribute(what, 3));
    g.boundingSphere = m.near.boundingSphere;
  }
  const all = [m.material].flat(), head = stubbled(all[0]);
  return { ...m, near, far, material: Array.isArray(m.material) ? [head, ...all.slice(1)] : head, dyes: undefined, sphere: undefined };
}

/** The material of the head, with what is left of the hair painted on it turned into skin. */
function stubbled(of: THREE.Material): THREE.Material {
  const m = of.clone();
  m.onBeforeCompile = (sh: { vertexShader: string; fragmentShader: string }) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCut;\nvarying vec3 vCut;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvCut = aCut;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;')
      .replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, ${SKIN}, vCut.x * (1.0 - smoothstep(0.1, 0.28, dot(diffuseColor.rgb, vec3(0.333)))));`);
  };
  m.customProgramCacheKey = () => 'stubble';
  return m;
}

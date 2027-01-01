// The haircuts of the barber (HAIRCUTS in Character.ts) on the finished model of the attendant. Its head has
// hair of its own, a part of the model. Under every haircut that is drawn in to the skull and coloured as
// stubble, thick or thin by the cut (`shave`); what is longer is a shape of its own on the joint of the head (`hairOn`),
// worked out here from locks that grow out of the skull, lie on it and fall. All in metres from that joint.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../geo/geometry2d';
import type { CastModel } from './Cast';

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** The skull: an egg round C. */
const C = V(-0.007, 0.235, 0.075), R = V(0.104, 0.12, 0.118);
const ramp = (v: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far out from the skull: 1 on it. */
const level = (p: THREE.Vector3): number => Math.hypot((p.x - C.x) / R.x, (p.y - C.y) / R.y, (p.z - C.z) / R.z);
const outward = (p: THREE.Vector3): THREE.Vector3 => V((p.x - C.x) / R.x ** 2, (p.y - C.y) / R.y ** 2, (p.z - C.z) / R.z ** 2).normalize();
/** Degrees round the head, 0 in front, 180 behind. */
const round = (p: THREE.Vector3): number => Math.abs(Math.atan2(p.x - C.x, p.z - C.z)) * (180 / Math.PI);
/** How low the hair grows, by the degrees round the head. */
const LINE: Array<[number, number]> = [[0, 0.289], [40, 0.287], [58, 0.275], [70, 0.215], [84, 0.205], [94, 0.235], [112, 0.225], [128, 0.17], [150, 0.13], [180, 0.12]];
function lineAt(a: number): number {
  const i = Math.max(1, LINE.findIndex(([d]) => d >= a)), [p, q] = [LINE[i - 1], LINE[i]];
  return p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0]);
}

interface Lock {
  /** How many, and where: metres above the hairline and the degrees round the head. */
  n: number;
  at(p: THREE.Vector3, a: number): boolean;
  /** Length and width (m). */
  len(p: THREE.Vector3, a: number, r: number): number;
  wide: number;
  /** The way it lies, as seen from the root and then from wherever it has got to. */
  way(p: THREE.Vector3, root: THREE.Vector3, t: number): THREE.Vector3;
  /** How much it stands up at the root and toward the tip, and how heavy it hangs. */
  up: [number, number];
  heavy?: number;
  /** How far off the skull it lies, in parts of its size. */
  off?: number | ((root: THREE.Vector3) => number);
  /** Round and twisted, as thick as this (m), rather than flat. */
  rope?: number;
  /** Stands off the head instead of lying along it. */
  free?: true;
  curl?: number;
}
interface Cut {
  /** How thick the stubble is, 0 (skin) to 1. */
  stubble(p: THREE.Vector3, a: number): number;
  locks?: Lock[];
  more?(out: THREE.BufferGeometry[]): void;
}

const S = (p: THREE.Vector3): number => Math.sign(p.x - C.x) || 1;
/** Short at the hairline, thick from `high` metres above it. */
const fade = (high: number, low = 0.06) => (p: THREE.Vector3, a: number): number => (a < 55 ? 1 : low + (1 - low) * ramp(p.y - lineAt(a), 0, high));
/** All there is above a height, lower behind by `drop`. */
const above = (y: number, drop = 0) => (p: THREE.Vector3, a: number): boolean => p.y > Math.max(lineAt(a) + 0.002, y - drop * ramp(a, 90, 180));
const BUN = V(C.x, 0.324, -0.004);
/** Where the hair is parted for a comma and a two block. */
const PART = 0.028;

const CUTS: Record<string, Cut> = {
  bald: { stubble: () => 0 },
  'buzz-cut': { stubble: () => 0.955 },
  'low-taper-fade': {
    stubble: fade(0.055),
    locks: [
      { n: 360, at: above(0.272, 0.05), len: (_p, a, r) => 0.034 + r * 0.014 + (a < 50 ? 0.006 : 0), wide: 0.017, way: (p) => V(-(p.x - C.x) * 2 + 0.25, -0.25, p.z > 0.05 ? 1 : 0.5), up: [0.75, 0.15], heavy: 0.35, off: 0.05 },
      { n: 150, at: above(0.315), len: (_p, _a, r) => 0.03 + r * 0.014, wide: 0.014, way: (p) => V((p.x - C.x) * 3, 0.5, 0.8), up: [1.1, 0.5], off: 0.1, curl: 0.5 },
    ],
  },
  'two-block': {
    stubble: (p, a) => (p.y > 0.285 || a < 50 ? 1 : 0.62),
    locks: [
      { n: 420, at: above(0.292, 0.015), len: (p, a, r) => (a < 60 ? 0.05 + (p.y - 0.29) * 0.55 : 0.07) + r * 0.016, wide: 0.024, way: (_p, o) => V((o.x - PART) * 16 + (o.x > PART ? 0.35 : -0.35), -0.9, o.z > 0.06 ? 0.75 : -0.8), up: [0.6, -0.1], heavy: 0.5, off: 0.13 },
      { n: 130, at: (p) => p.y > 0.325, len: (_p, a, r) => (a < 70 ? 0.07 : 0.085) + r * 0.02, wide: 0.022, way: (_p, o) => V(o.x > PART ? 1 : -1, -0.5, o.z > 0.07 ? 0.5 : -0.6), up: [0.9, 0], heavy: 0.45, off: 0.19 },
    ],
  },
  'comma-hair': {
    stubble: fade(0.06, 0.3),
    locks: [
      { n: 300, at: (p, a) => above(0.275, 0.03)(p, a) && (a > 58 || p.y > 0.325), len: (_p, _a, r) => 0.055 + r * 0.014, wide: 0.022, way: (_p, o) => V(o.x > PART ? 1 : -0.85, -0.5, o.z > 0.06 ? 0.15 : -0.9), up: [0.6, -0.1], heavy: 0.4, off: 0.1 },
      // The comma: up from the parting, over, and in again at the tip.
      { n: 90, at: (p, a) => p.y > 0.296 && a < 62 && p.x < PART + 0.004, len: (p, _a, r) => 0.1 + (PART - p.x) * 0.18 + r * 0.012, wide: 0.021, way: (_p, o, t) => (t < 0.55 ? V(-1, -0.5, o.z > 0.15 ? 0 : 0.5) : V(0.8, -1, -0.2)), up: [0.9, -0.45], heavy: 0.1, off: 0.13 },
      { n: 50, at: (p, a) => p.y > 0.29 && a < 75 && p.x >= PART, len: (_p, _a, r) => 0.062 + r * 0.012, wide: 0.02, way: () => V(1, -0.4, -0.45), up: [1, -0.1], heavy: 0.3, off: 0.12 },
    ],
  },
  mohawk: {
    stubble: (p) => (Math.abs(p.x - C.x) < 0.03 ? 1 : 0.34),
    locks: [
      { n: 330, at: (p, a) => Math.abs(p.x - C.x) < 0.021 && p.y > (a < 90 ? 0.3 : 0.15), len: (p, a, r) => (0.04 + 0.05 * ramp(p.y, 0.18, 0.32)) * (a < 60 ? 0.9 : 1) + r * 0.014, wide: 0.02, way: (p) => V(-(p.x - C.x) * 12, 0.25, p.y > 0.3 ? -0.25 : -0.1), up: [2.6, 2.2], off: 0 },
    ],
  },
  'modern-mullet': {
    stubble: (p, a) => (a < 118 ? fade(0.07, 0.25)(p, a) : 1),
    locks: [
      { n: 170, at: (_p, a) => a > 116, len: (p, _a, r) => 0.07 + Math.max(0, 0.23 - p.y) * 0.3 + r * 0.03, wide: 0.022, way: (p) => V((p.x - C.x) * 2, -1, -0.3), up: [0.3, 0.2], heavy: 0.4, off: 0.06, curl: 0.3 },
      { n: 330, at: above(0.28, 0.04), len: (_p, a, r) => 0.042 + r * 0.016 + (a > 110 ? 0.03 : 0), wide: 0.019, way: (p, o) => V((p.x - C.x) * 5, -0.7, o.z > 0.07 ? 0.9 : -0.9), up: [0.7, 0], heavy: 0.3, off: 0.09 },
      { n: 120, at: above(0.32), len: (_p, _a, r) => 0.042 + r * 0.016, wide: 0.016, way: (p, o) => V((p.x - C.x) * 6, 0, o.z > 0.08 ? 0.7 : -0.6), up: [1, 0.25], off: 0.13, curl: 0.45 },
    ],
  },
  pompadour: {
    stubble: fade(0.06, 0.25),
    locks: [
      // The sides combed back.
      { n: 230, at: (p, a) => a > 52 && p.y > 0.205 + 0.03 * ramp(a, 120, 180) && p.y > lineAt(a) + 0.03, len: (_p, _a, r) => 0.055 + r * 0.012, wide: 0.022, way: (p) => V(0, -0.15 - 0.8 * ramp(round(p), 115, 165), -1), up: [0.2, -0.1], off: 0.04 },
      // Up from the forehead and over to the back, highest in front.
      { n: 430, at: (p) => p.y > 0.291, len: (p, _a, r) => 0.07 + 0.065 * ramp(p.z, 0.06, 0.18) + r * 0.014, wide: 0.024, way: (p, o, t) => (t < 0.45 && o.z > 0.1 ? V((o.x - C.x) * 4, 0.8, 0.25) : V((o.x - C.x) * 1.2, -0.1 - 1.3 * ramp(round(p), 110, 165), -1)), up: [1.6, -0.35], off: (o) => 0.08 + 0.32 * ramp(o.z, 0.02, 0.17) },
    ],
  },
  dreadlocks: {
    stubble: () => 1,
    locks: [
      { n: 112, at: (p, a) => p.y > lineAt(a) + 0.008 && (a > 50 || p.y > 0.296), len: (p, a, r) => 0.1 + (p.y - 0.15) * 0.6 + r * 0.03 - (a < 50 ? 0.02 : 0), wide: 0, rope: 0.0085, way: (p, o) => (p.y > 0.25 ? V((o.x - C.x) * 14 + S(o) * 0.4, -0.5, o.z > 0.12 ? -0.35 : o.z > 0.04 ? -0.15 : -0.6) : V((o.x - C.x) * 0.9, -1, o.z > 0.1 ? -0.1 : -0.05)), up: [0.7, 0], heavy: 0.5, off: 0.14, curl: 0.1 },
    ],
  },
  'man-bun': {
    stubble: (p, a) => (p.y > lineAt(a) + 0.03 || a < 55 ? 1 : 0.55),
    locks: [
      { n: 480, at: (p, a) => p.y > lineAt(a) + (a < 60 ? 0 : 0.02), len: (p, _a, r) => Math.max(0.02, p.distanceTo(BUN) * 1.08) * (0.95 + r * 0.05), wide: 0.021, way: (p) => BUN.clone().addScaledVector(outward(BUN), 0.03).sub(p).normalize(), up: [0.2, -0.1], off: 0.04 },
    ],
    more: bun,
  },
  'afro-cut': {
    stubble: () => 1,
    locks: [{ n: 760, at: (p, a) => p.y > lineAt(a) + 0.006, len: (p, a, r) => 0.012 + 0.014 * r, wide: 0.014, way: (p) => outward(p), up: [1, 1], off: 0, curl: 2.2 }],
    more: afro,
  },
};

/** How far an afro reaches out from the skull here (m). */
function puff(p: THREE.Vector3, a: number): number {
  return 0.074 * ramp(p.y - lineAt(a), -0.012, 0.05) * (0.86 + 0.14 * ramp(p.y, 0.2, 0.34));
}

/** From the middle of the skull in a direction out onto it. */
const onSkull = (d: THREE.Vector3): THREE.Vector3 => V(C.x + d.x * R.x, C.y + d.y * R.y, C.z + d.z * R.z);

const DARK = new THREE.Color(0x2e211a), TONE = new THREE.Color(0x4a3527);

/** A flat lock or a round one along `path`, its outer side away from the skull. */
function strand(path: THREE.Vector3[], wide: number, rope: number | undefined, rnd: () => number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], index: number[] = [];
  const n = path.length, sides = rope ? 6 : 3, strip = Math.floor(rnd() * 4) / 4, tint = DARK.clone().lerp(TONE, rnd() * 0.7), k0 = 0.45, phase = rnd() * 6;
  path.forEach((p, i) => {
    const along = path[Math.min(n - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize(), out = outward(p), side = along.clone().cross(out).normalize(), up = side.clone().cross(along).normalize(), t = i / (n - 1);
    const c = tint.clone().multiplyScalar(k0 + (1 - k0) * Math.min(1, t * 2.2));
    for (let j = 0; j < sides; j++) {
      if (rope) {
        const q = (j / (sides - 1)) * Math.PI * 2 + i * 0.5, r = rope * (1 - 0.35 * t * t) * (0.88 + 0.2 * Math.sin(i * 2.4 + phase)) * (i === n - 1 ? 0.35 : 1);
        const d = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(up, Math.sin(q));
        pos.push(...p.clone().addScaledVector(d, r).toArray());
        nor.push(...d.toArray());
      } else {
        const s = j - 1, w = wide * (0.55 + 0.45 * Math.min(1, t * 3)) * (1 - 0.35 * t * t);
        pos.push(...p.clone().addScaledVector(side, (s * w) / 2).addScaledVector(up, s ? -w * 0.1 : w * 0.06).toArray());
        nor.push(...up.clone().multiplyScalar(up.dot(out) < 0 ? -0.5 : 0.5).addScaledVector(out, 1.1).addScaledVector(side, s * 0.45).normalize().toArray());
      }
      uv.push(rope ? j / (sides - 1) : strip + ((j / 2) * 0.96 + 0.02) / 4, rope ? t * 0.55 : t);
      col.push(c.r, c.g, c.b);
    }
    if (i) for (let j = 1; j < sides; j++) { const a = (i - 1) * sides + j - 1, b = a + 1, d = a + sides, e = d + 1; index.push(a, b, d, b, e, d); }
  });
  return shape(pos, nor, uv, col, index);
}
function shape(pos: number[], nor: number[] | null, uv: number[], col: number[], index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  else g.computeVertexNormals();
  return g;
}

/** One lock from its root: it starts up, turns the way it is combed, hangs by its weight, and never goes into the head. */
function grow(root: THREE.Vector3, l: Lock, a: number, rnd: () => number, steps: number): THREE.Vector3[] {
  const len = l.len(root, a, rnd()), step = len / steps, p = root.clone(), path = [p.clone()], v = outward(p), swirl = rnd() * 6.3, off = typeof l.off === 'function' ? l.off(root) : l.off ?? 0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, out = outward(p), w = l.way(p, root, t), held = l.rope ? ramp(p.y, 0.2, 0.27) : ramp(p.y, 0.14, 0.2);
    // Along the skull while there is skull beside it.
    if (!l.free) w.addScaledVector(out, -w.dot(out) * held);
    w.normalize();
    v.multiplyScalar(0.35).addScaledVector(w, 1).addScaledVector(out, l.up[0] + (l.up[1] - l.up[0]) * t).add(V(0, -(l.heavy ?? 0) * t * 1.6, 0));
    if (l.curl) v.add(V(Math.cos(swirl + t * 7), Math.sin(swirl + t * 7) * 0.5, Math.sin(swirl + t * 7)).multiplyScalar(l.curl));
    p.addScaledVector(v.normalize(), step);
    const least = 1 + off * Math.min(1, t * 2.5) + 0.01, e = level(p);
    // Below the skull there is the neck, and beside it the ears.
    if (p.y > 0.15 && e < least) p.sub(C).multiplyScalar(least / e).add(C);
    if (p.y <= 0.2 && p.z < 0.06) { const k = Math.hypot((p.x - C.x) / 0.085, (p.z - 0.045) / 0.095); if (k < 1) { p.x = C.x + (p.x - C.x) / k; p.z = 0.045 + (p.z - 0.045) / k; } }
    if (l.rope && p.y < 0.25) { const k = Math.hypot((p.x - C.x) / 0.135, (p.z - 0.06) / 0.118); if (k < 1 && k > 0.05) { const f = 1 + (1 / k - 1) * 0.6; p.x = C.x + (p.x - C.x) * f; p.z = 0.06 + (p.z - 0.06) * f; } }
    path.push(p.clone());
  }
  return path;
}

/** Hair tied in a knot high at the back. */
function bun(out: THREE.BufferGeometry[]): void {
  const rnd = seededRandom(9), axis = outward(BUN), side = V(1, 0, 0), up = side.clone().cross(axis).normalize(), mid = BUN.clone().addScaledVector(axis, 0.05);
  const core = new THREE.SphereGeometry(0.03, 14, 10).translate(mid.x, mid.y, mid.z), c = DARK.clone(), m = core.attributes.position.count;
  core.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: m }, () => [c.r, c.g, c.b]).flat(), 3));
  core.attributes.uv.array.fill(0.1);
  out.push(core);
  for (let k = 0; k < 46; k++) {
    const r = 0.014 + rnd() * 0.02, from = rnd() * 6.3, lift = (rnd() - 0.5) * 0.04, tilt = (rnd() - 0.5) * 1.1, path: THREE.Vector3[] = [];
    for (let i = 0; i <= 7; i++) {
      const q = from + i * 0.42, rr = Math.sqrt(Math.max(0.0001, 0.034 ** 2 - lift ** 2)) * 1.02 + r * 0.06;
      path.push(mid.clone().addScaledVector(side, Math.cos(q) * rr).addScaledVector(up, Math.sin(q) * rr).addScaledVector(axis, lift + Math.sin(q) * tilt * 0.012));
    }
    const g = strand(path, 0.014, undefined, rnd), pos = g.attributes.position, nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) { const d = V().fromBufferAttribute(pos, i).sub(mid).normalize(); nor.setXYZ(i, d.x, d.y, d.z); }
    out.push(g);
  }
  const tie = new THREE.TorusGeometry(0.017, 0.0055, 6, 16), flat = new THREE.Matrix4().makeBasis(side, up, axis).setPosition(BUN.clone().addScaledVector(axis, 0.02));
  tie.applyMatrix4(flat);
  tie.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: tie.attributes.position.count }, () => [0.012, 0.012, 0.014]).flat(), 3));
  tie.attributes.uv.array.fill(0.1);
  out.push(tie);
}

/** The body of an afro: a cloud round the skull, lumpy with curls. */
function afro(out: THREE.BufferGeometry[]): void {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], index: number[] = [], bare: boolean[] = [], N = 72, M = 40;
  const lump = (p: THREE.Vector3): number => Math.sin(p.x * 210 + Math.sin(p.y * 160) * 1.4) * Math.sin(p.y * 230 + Math.sin(p.z * 150) * 1.3) * Math.sin(p.z * 190 + Math.sin(p.x * 170));
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const t = (j / M) * 2.35, q = (i / N) * Math.PI * 2, d = V(Math.sin(t) * Math.sin(q), Math.cos(t), Math.sin(t) * Math.cos(q)), s = onSkull(d), a = round(s), h = puff(s, a), b = lump(s.clone().addScaledVector(outward(s), h));
    const p = s.addScaledVector(outward(s), h > 0.002 ? h + b * 0.0065 * Math.min(1, h * 40) : -0.006), c = DARK.clone().multiplyScalar(0.62 + 0.38 * b);
    pos.push(...p.toArray());
    uv.push(0.125 + 0.07 * Math.sin(i * 1.7 + j), 0.05 + (j / M) * 0.35); // within one strip: no gaps
    col.push(c.r, c.g, c.b);
    bare.push(h < 0.004);
    if (i && j) { const A = (j - 1) * (N + 1) + i - 1, B = A + 1, D = A + N + 1, E = D + 1; if (!(bare[A] && bare[B] && bare[D] && bare[E])) index.push(A, D, B, B, D, E); }
  }
  out.push(shape(pos, null, uv, col, index));
}

const shapes = new Map<string, THREE.BufferGeometry | null>();
/** What a haircut has that is longer than stubble; under a hat, pressed flat as far down as that reaches. */
export function hairShape(id: string, hat = false): THREE.BufferGeometry | null {
  const key = `${id}${hat ? '+' : ''}`, had = shapes.get(key);
  if (had !== undefined) return had;
  const cut = CUTS[id], parts: THREE.BufferGeometry[] = [], rnd = seededRandom(id.length * 977 + 5);
  cut?.more?.(parts);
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
      const a = round(root);
      if (id === 'afro-cut') root.addScaledVector(outward(root), puff(root, a) - 0.004);
      parts.push(strand(grow(root, l, a, rnd, l.rope ? 9 : id === 'afro-cut' ? 3 : 6), l.wide, l.rope, rnd));
    }
  }
  let g: THREE.BufferGeometry | null = null;
  if (parts.length) {
    g = mergeGeometries(parts.map((p) => { const q = p.index ? p : p; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
    const pos = g.attributes.position;
    for (let i = 0; hat && i < pos.count; i++) {
      const p = V().fromBufferAttribute(pos, i), most = 1.0 + 0.63 * ramp(0.262 - p.y, 0, 0.05), e = level(p);
      if (e > most) pos.setXYZ(i, ...p.sub(C).multiplyScalar(most / e).add(C).toArray());
    }
    g.computeBoundingSphere();
  }
  shapes.set(key, g);
  return g;
}

let coat: THREE.MeshStandardMaterial | null = null;
/** Hair as it is seen: fine lines along it, and loose ends. */
function hairMaterial(): THREE.MeshStandardMaterial {
  if (coat) return coat;
  const c = document.createElement('canvas'), W = (c.width = 256), H = (c.height = 256), g = c.getContext('2d')!, rnd = seededRandom(31);
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < 620; i++) {
    const strip = i % 4, u = rnd(), x = (strip + 0.04 + u * 0.92) * (W / 4), edge = 1 - Math.abs(u * 2 - 1), end = H * (0.62 + 0.38 * Math.min(1, edge * 0.8 + rnd() * 0.45)), l = Math.round(95 + rnd() * 160);
    g.strokeStyle = `rgb(${l},${l},${l})`;
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + (rnd() - 0.5) * 7, end * 0.5, x + (W / 8 - (x % (W / 4))) * 0.16, end);
    g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.flipY = false;
  map.anisotropy = 4;
  coat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 0.6, alphaTest: 0.35, side: THREE.DoubleSide });
  // Lit as the head under it, whichever side of a lock is seen.
  coat.onBeforeCompile = (sh: { fragmentShader: string }) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
  coat.customProgramCacheKey = () => 'haircut';
  return coat;
}

/** The smooth top of the head from the hairline up, over what is left of the model's own hair; its edge goes into the skin. */
function scalp(id: string): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], what: number[] = [], index: number[] = [], N = 48, M = 16;
  for (let i = 0; i <= N; i++) {
    const q = (i / N) * Math.PI * 2, flat = V(C.x + Math.sin(q) * R.x, C.y, C.z + Math.cos(q) * R.z), a = round(flat), low = Math.max(0.214, lineAt(a) - 0.012), end = Math.acos((low - C.y) / R.y);
    for (let j = 0; j <= M; j++) {
      const t = (j / M) * end, p = onSkull(V(Math.sin(t) * Math.sin(q), Math.cos(t), Math.sin(t) * Math.cos(q))), o = outward(p), k = (1 - j / M) * M;
      pos.push(...p.addScaledVector(o, k < 1 ? -0.006 : k < 2 ? 0.0002 : 0.0018).toArray());
      nor.push(...o.toArray());
      what.push(1, CUTS[id].stubble(p, a), ramp(a, 45, 130));
      if (i && j) { const A = (i - 1) * (M + 1) + j - 1, B = A + 1, D = A + M + 1, E = D + 1; index.push(A, B, D, B, E, D); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aCut', new THREE.Float32BufferAttribute(what, 3));
  g.setIndex(index);
  return g;
}
const scalps = new Map<string, THREE.BufferGeometry>();
let skin: THREE.Material | null = null;

/** What a haircut puts on the joint of the head of a finished model: the scalp, and the hair that is longer than stubble. */
export function hairOn(id: string | undefined, hat: boolean): THREE.Group | null {
  if (!id || !CUTS[id]) return null;
  const g = new THREE.Group(), long = hairShape(id, hat), on = (shape: THREE.BufferGeometry, m: THREE.Material): void => {
    const mesh = new THREE.Mesh(shape, m);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  };
  g.name = 'haircut';
  if (!scalps.has(id)) scalps.set(id, scalp(id));
  on(scalps.get(id)!, (skin ??= stubbled(new THREE.MeshStandardMaterial({ roughness: 0.85 }))));
  if (long) on(long, hairMaterial());
  return g;
}

/** The same figure with the hair of the model itself shaved down to stubble for this haircut. */
export function shave(m: CastModel, id: string): CastModel {
  const cut = CUTS[id];
  if (!cut) return m;
  const near = m.near.clone(), far = m.far.clone(), from = m.near.attributes as Record<string, THREE.BufferAttribute>, n = from.position.count;
  const bone = m.bones.findIndex((b) => b.name === 'head'), into = m.inverses[bone], back = into.clone().invert();
  const pos = new Float32Array(n * 3), what = new Float32Array(n * 3), nor = new Float32Array(n * 3), p = V(), q = V();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(from.position, i).toArray(pos, i * 3);
    q.fromBufferAttribute(from.normal, i).toArray(nor, i * 3);
    let w = 0;
    for (let k = 0; k < 4; k++) if (m.bones[from.skinIndex.getComponent(i, k)]?.name.startsWith('head')) w += from.skinWeight.getComponent(i, k);
    if (w < 0.5) continue;
    p.applyMatrix4(into);
    const a = round(p), low = lineAt(a) - (a < 55 ? 0.022 : 0.03), on = ramp(p.y, low, low + 0.012);
    if (!on || p.y < 0.06) continue;
    what.set([on, cut.stubble(p, a), ramp(a, 45, 130)], i * 3);
    // Drawn in to the skull: not at all at the ears and the neck, all the way on top.
    const e = level(p), most = 0.004 + 0.07 * ramp(p.y, 0.225, 0.25), goal = 1 - 0.07 * ramp(p.y, 0.235, 0.262), d = Math.min(most, p.distanceTo(C) * (1 - goal / e)), ear = ramp(Math.abs(p.x - C.x), 0.112, 0.118) * ramp(0.265 - p.y, 0, 0.01);
    if (e <= goal || ear > 0.5) continue;
    const o = outward(p);
    p.addScaledVector(p.clone().sub(C).normalize(), -d * on).applyMatrix4(back).toArray(pos, i * 3);
    q.lerp(o.transformDirection(back), on * ramp(d, 0.002, 0.012)).normalize().toArray(nor, i * 3);
  }
  for (const g of [near, far]) {
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aCut', new THREE.BufferAttribute(what, 3));
    g.boundingSphere = m.near.boundingSphere;
  }
  const all = [m.material].flat(), head = stubbled(all[0]);
  return { ...m, near, far, material: Array.isArray(m.material) ? [head, ...all.slice(1)] : head, dyes: undefined, sphere: undefined };
}

/** The material of the head, with what is dark where the hair was turned into skin with stubble. */
function stubbled(of: THREE.Material): THREE.Material {
  const m = of.clone();
  m.onBeforeCompile = (sh: { vertexShader: string; fragmentShader: string }) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCut;\nvarying vec3 vCut;\nvarying vec3 vRest;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvCut = aCut;\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCut;
varying vec3 vRest;
float cutDot(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float was = dot(diffuseColor.rgb, vec3(0.333));
  float on = vCut.x * max(1.0 - smoothstep(0.05, 0.16, was), smoothstep(0.45, 0.95, vCut.x));
  vec3 skin = mix(vec3(0.43, 0.24, 0.166), vec3(0.42, 0.2, 0.115), vCut.z); // the forehead is lighter than the neck
  float grain = 0.5 * cutDot(vRest * 900.0) + 0.5 * cutDot(vRest * 420.0);
  float hair = mix(clamp(vCut.y * (0.78 + 0.36 * grain), 0.0, 1.0), 1.0, smoothstep(0.93, 1.0, vCut.y));
  vec3 cut = mix(skin, vec3(0.018, 0.013, 0.01), hair * 0.97);
  diffuseColor.rgb = mix(diffuseColor.rgb, cut, on);
}`);
  };
  m.customProgramCacheKey = () => 'stubble';
  return m;
}

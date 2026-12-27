// What the street puts on for Natal, Idul Fitri, Imlek and Independence Day:
// ornaments on power poles and street lamps, strings between poles and across
// the narrow streets, umbul-umbul in the day's colours, and one centrepiece for
// parks, wide pavements and the lot. All of it wears the `decor` material, which
// holds a picture for every stuff (DecorSkin.ts); small bulbs are made of `lamp`.

import type { Holiday } from '../geo/HolidayClient';
import { DECOR, TURNED, type DecorKind } from './DecorSkin';
import type { MaterialKey } from './Materials';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';

type V3 = [number, number, number];
type Get = (m: MaterialKey) => MeshBatch;

/** The celebration the world is dressed for; set through `decorate` in Props.ts. */
export const FESTIVE: { now: Holiday | null } = { now: null };

const RED = rgb(0xd0121b), WHITE = rgb(0xf7f5ef), GOLD = rgb(0xf4c430), GREEN = rgb(0x1f8a4c), FIR = rgb(0x4a7a3a), LIME = rgb(0xc3d95a), LEAFY = rgb(0x5f9a34), WOOD = rgb(0x7a4a26), DARK = rgb(0x26282b);

/** Colours of flags and ribbons. */
export const COLORS: Record<Holiday, RGB[]> = {
  natal: [RED, WHITE, GREEN],
  lebaran: [GREEN, GOLD, LIME],
  imlek: [RED, GOLD, RED],
  merdeka: [RED, WHITE],
};
/** Lit things are dark in themselves: after dark their light is three times as bright. */
const BULBS = [rgb(0xb80c08), rgb(0xc27a08), rgb(0x0a8a2c), rgb(0x0c4fc0)];

/** What is added next is made of `kind`. */
function made(get: Get, kind: DecorKind, turned = false): MeshBatch {
  const b = get('decor');
  b.tag = DECOR[kind] + (turned ? TURNED : 0);
  return b;
}

/** Everything `f` adds has its picture repeated: `su` round or across, `sv` along. */
function tiled(b: MeshBatch, su: number, sv: number, f: (b: MeshBatch) => void): void {
  const from = b.vertexCount;
  f(b);
  b.scaleUv(from, su, sv);
}

/** Both sides of a flat face; `uv` a place in the picture for every point. */
function both(b: MeshBatch, p: V3[], c: RGB, uv?: Array<[number, number]>): void {
  for (let i = 2; i < p.length; i++) {
    const at = (...k: number[]) => (uv ? k.flatMap((q) => uv[q]) : undefined);
    b.triangle(p[0], p[i - 1], p[i], c, at(0, i - 1, i));
    b.triangle(p[0], p[i], p[i - 1], c, at(0, i, i - 1));
  }
}
/** Strips of a weave run one way, then the other. */
const LYING = [0, 0, 1, 0, 1, 1, 0, 1], UPRIGHT = [0, 0, 0, 1, 1, 1, 1, 0];
const SQUARE: Array<[number, number]> = [[0, 1], [1, 1], [1, 0], [0, 0]];

/** Upright plane through a point: `yaw` 0 faces +z, a quarter turn faces +x. */
const plane = (x: number, y: number, z: number, yaw: number) => (u: number, v: number, d = 0): V3 => [x + u * Math.cos(yaw) + d * Math.sin(yaw), y + v, z - u * Math.sin(yaw) + d * Math.cos(yaw)];

function star(b: MeshBatch, x: number, y: number, z: number, r: number, yaw: number, c: RGB): void {
  const at = plane(x, y, z, yaw);
  const rim = Array.from({ length: 10 }, (_, i) => at(Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r), Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r)));
  for (const d of [r * 0.2, -r * 0.2]) rim.forEach((p, i) => both(b, [at(0, 0, d), p, rim[(i + 1) % 10]], c));
}

function crescent(b: MeshBatch, x: number, y: number, z: number, r: number, yaw: number, c: RGB): void {
  const at = plane(x, y, z, yaw);
  const n = 10;
  const p = (i: number, inner: boolean): V3 => {
    const a = 0.75 + (i / n) * (Math.PI * 2 - 1.5);
    const w = inner ? 0.46 * Math.sin((i / n) * Math.PI) : 0;
    return at(Math.cos(a) * r * (1 - w), Math.sin(a) * r * (1 - w));
  };
  for (let i = 0; i < n; i++) both(b, [p(i, false), p(i + 1, false), p(i + 1, true), p(i, true)], c);
}

/** Red paper lantern with gold caps and a tassel, hanging from (x, y, z). */
function lantern(get: Get, x: number, y: number, z: number, s: number, fine: boolean): void {
  made(get, 'lantern').ball(x, y - 0.95 * s, z, 0.62 * s, 0.5 * s, 0.62 * s, RED, fine ? 16 : 6, fine ? 8 : 4);
  const seg = fine ? 10 : 4;
  const caps = made(get, 'foil');
  caps.tube([x, y - 1.5 * s, z], [x, y - 1.36 * s, z], 0.26 * s, 0.26 * s, seg, GOLD, fine);
  caps.tube([x, y - 0.54 * s, z], [x, y - 0.4 * s, z], 0.26 * s, 0.26 * s, seg, GOLD, fine);
  tiled(made(get, 'satin'), 2, 1, (t) => t.tube([x, y - 2.1 * s, z], [x, y - 1.45 * s, z], 0.1 * s, 0.035 * s, fine ? 7 : 3, GOLD));
  if (fine) made(get, 'plain').tube([x, y - 0.45 * s, z], [x, y, z], 0.012, 0.012, 3, DARK);
}

/** Ketupat: a pouch of woven palm leaf, two greens in a check, with its loose ends. */
function ketupat(get: Get, x: number, y: number, z: number, s: number, yaw: number, n: number): void {
  const at = plane(x, y - s * 1.35, z, yaw);
  const k = (2 * s) / n;
  const b = made(get, 'weave');
  for (const side of [1, -1]) {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = (a: number, c: number): V3 => {
        const u = ((a - c) * k) / 2, v = ((a + c) * k) / 2 - s;
        return at(u * side, v, side * 0.32 * s * (1 - (Math.abs(u) + Math.abs(v)) / s));
      };
      b.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), (i + j) % 2 ? LIME : LEAFY, (i + j) % 2 ? UPRIGHT : LYING);
    }
  }
  for (const u of [-0.35, 0.3]) both(b, [at(u * 0.3 * s, -0.9 * s), at(u * s, -1.9 * s), at(u * s + 0.12 * s, -1.85 * s)], LIME);
  if (n > 2) b.tube(at(0, s), at(0, s * 1.35), 0.012, 0.012, 3, LIME);
}

/** The red and white flag, waving, from its top corner on the staff. */
function flag(get: Get, x: number, y: number, z: number, w: number, yaw: number): void {
  const at = plane(x, y, z, yaw);
  const b = made(get, 'cloth');
  const h = w * 0.66, n = 6;
  const wave = (i: number) => Math.sin(i * 1.3) * 0.06 * w * Math.min(1, i);
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [(i / n) * w, ((i + 1) / n) * w];
    for (const [v0, v1, c] of [[-h / 2, 0, RED], [-h, -h / 2, WHITE]] as const) both(b, [at(u0, v0, wave(i)), at(u1, v0, wave(i + 1)), at(u1, v1, wave(i + 1)), at(u0, v1, wave(i))], c, c === RED ? [[i / n, 0.12], [(i + 1) / n, 0.12], [(i + 1) / n, 0.5], [i / n, 0.5]] : [[i / n, 0.5], [(i + 1) / n, 0.5], [(i + 1) / n, 0.9], [i / n, 0.9]]);
  }
}

/** Ribbon or garland wound round a post that thins from r0 at the foot by `thin` a metre. */
function wind(b: MeshBatch, r0: number, thin: number, y0: number, y1: number, turns: number, w: number, c: RGB, from = 0): void {
  const n = Math.round(turns * (MeshBatch.lod < 1 ? 5 : 9));
  let prev: V3 | null = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = from + t * turns * Math.PI * 2, y = y0 + (y1 - y0) * t, r = r0 - thin * y + w * 0.5;
    const p: V3 = [Math.sin(a) * r, y, Math.cos(a) * r];
    if (prev) b.tube(prev, p, w, w, 5, c);
    prev = p;
  }
}

/**
 * Ornaments for a power pole or a street lamp, in the prop's own frame: +z is
 * the street, so they show their face to whoever comes along it.
 */
export function dressPole(get: Get, r0: number, thin: number): void {
  const day = FESTIVE.now;
  if (!day) return;
  const lamp = get('lamp');
  const side = Math.PI / 2;
  const arm = (y: number, l: number) => made(get, day === 'imlek' ? 'foil' : 'plain').tube([0, y, 0], [0, y + 0.12, l], 0.022, 0.018, 5, day === 'imlek' ? GOLD : DARK);
  if (day === 'natal') {
    tiled(made(get, 'needle'), 1, 2, (t) => wind(t, r0, thin, 0.3, 3.1, 4, 0.065, FIR));
    for (let i = 0; i < 16 && MeshBatch.lod === 1; i++) {
      const k = i / 16, a = k * 4 * Math.PI * 2, y = 0.3 + 2.8 * k, r = r0 - thin * y + 0.09;
      lamp.ball(Math.sin(a) * r, y, Math.cos(a) * r, 0.05, 0.05, 0.05, BULBS[i % 4], 6, 4);
    }
    // Wreath with a bow and a lit star in it.
    arm(4.72, 0.7);
    const at = plane(0, 4.25, 0.66, side);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2;
      tiled(made(get, 'needle'), 2, 2, (t) => t.tube(at(Math.cos(a) * 0.4, Math.sin(a) * 0.4), at(Math.cos(b) * 0.4, Math.sin(b) * 0.4), 0.1, 0.1, 7, FIR));
      // Needles standing out from the ring, inward and outward.
      if (MeshBatch.lod === 1) for (const [r, q] of [[0.46, 0.6], [0.34, 0.2]]) both(made(get, 'fringe'), [at(Math.cos(b) * r, Math.sin(b) * r), at(Math.cos(a) * r, Math.sin(a) * r), at(Math.cos(a) * q, Math.sin(a) * q), at(Math.cos(b) * q, Math.sin(b) * q)], FIR, [[0, 0], [0.6, 0], [0.6, 1], [0, 1]]);
      if (i % 2 && MeshBatch.lod === 1) for (const d of [0.11, -0.11]) lamp.ball(...at(Math.cos(a) * 0.4, Math.sin(a) * 0.4, d), 0.05, 0.05, 0.05, BULBS[(i >> 1) % 2], 6, 4);
    }
    star(made(get, 'starlit'), 0, 4.25, 0.66, 0.24, side, GOLD);
    for (const d of [0.12, -0.12]) for (const s of [1, -1]) both(made(get, 'satin'), [at(0, -0.4, d), at(s * 0.28, -0.24, d), at(s * 0.28, -0.58, d)], RED, [[0.5, 0], [0, 1], [1, 1]]);
  } else if (day === 'lebaran') {
    wind(made(get, 'satin'), r0, thin, 0.3, 3, 3, 0.035, GREEN);
    wind(made(get, 'foil'), r0, thin, 0.3, 3, 3, 0.035, GOLD, Math.PI);
    arm(4.6, 1.05);
    for (const [z, s] of [[0.36, 0.2], [0.66, 0.27], [0.98, 0.2]]) ketupat(get, 0, 4.6 + z * 0.11, z, s, side, 4);
    crescent(made(get, 'starlit'), 0, 5.05, 0.55, 0.32, side, GOLD);
    star(made(get, 'starlit'), 0, 5.08, 0.44, 0.13, side, GOLD);
  } else if (day === 'imlek') {
    wind(made(get, 'satin'), r0, thin, 0.3, 3, 3, 0.04, RED);
    wind(made(get, 'foil'), r0, thin, 0.3, 3, 3, 0.02, GOLD, Math.PI);
    arm(4.75, 0.95);
    lantern(get, 0, 4.8, 0.42, 0.36, true);
    lantern(get, 0, 4.86, 0.9, 0.36, true);
  } else {
    for (let i = 0; i < 6; i++) tiled(made(get, 'cloth'), 2, 2.4, (t) => t.tube([0, 0.02 + i * 0.4, 0], [0, 0.42 + i * 0.4, 0], r0 - thin * i * 0.4 + 0.012, r0 - thin * (i + 1) * 0.4 + 0.012, 12, i % 2 ? WHITE : RED));
    // Two flags on slanted staffs.
    for (const s of [1, -1]) {
      made(get, 'wood').tube([0, 3.5, 0], [0, 4.75, s * 0.62], 0.018, 0.014, 5, rgb(0xd9c48a));
      flag(get, 0, 4.72, s * 0.6, s > 0 ? 0.95 : 0.6, s > 0 ? -side : side);
    }
  }
}

/** A string of the day's decorations from a to b, sagging in the middle. Drawn at one detail only: keep it lean. */
export function festoon(get: Get, a: V3, b: V3, sag = 0.55): void {
  const day = FESTIVE.now;
  if (!day) return;
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const at = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  const n = Math.max(4, Math.round(l / 3.5));
  for (let i = 0; i < n; i++) made(get, 'plain').tube(at(i / n), at((i + 1) / n), 0.012, 0.012, 3, DARK);
  const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  const items = Math.floor(l / { natal: 0.8, lebaran: 0.8, imlek: 2.2, merdeka: 0.55 }[day]);
  for (let i = 1; i < items; i++) {
    const p = at(i / items);
    if (day === 'natal') get('lamp').ball(p[0], p[1] - 0.09, p[2], 0.07, 0.1, 0.07, BULBS[i % 4], 4, 2);
    else if (day === 'imlek') lantern(get, p[0], p[1], p[2], 0.3, false);
    else if (day === 'lebaran' && i % 3 === 0) ketupat(get, p[0], p[1], p[2], 0.2, yaw, 2);
    else {
      const q = plane(p[0], p[1], p[2], yaw);
      both(made(get, 'cloth'), [q(-0.17, 0), q(0, -0.42), q(0.17, 0)], COLORS[day][i % COLORS[day].length], [[0, 0], [0.5, 1], [1, 0]]);
    }
  }
}

/** How much room the centrepiece takes (m); for Imlek that is with its lantern poles, so in the lot it stands by the booth where the Christmas tree does. */
export const CENTRE_RADIUS: Record<Holiday, number> = { natal: 1.05, lebaran: 0.85, imlek: 1.05, merdeka: 0.4 };

/** The big piece for a public place. */
export function centrepiece(get: Get): void {
  const day = FESTIVE.now;
  if (!day) return;
  const lamp = get('lamp');
  const near = MeshBatch.lod === 1;
  const wood = (turned = false) => made(get, 'wood', turned);
  const gift = (x: number, y: number, z: number, w: number, h: number, d: number, c: RGB, yaw: number) =>
    tiled(made(get, 'wrap'), 1 / w, 1 / w, (t) => t.box(x, y, z, w, h, d, c, yaw));
  const ribbon = (x: number, y: number, z: number, w: number, h: number, d: number, c: RGB, yaw: number) =>
    tiled(made(get, 'satin', w > d), 4, 1, (t) => t.box(x, y, z, w, h, d, c, yaw));
  if (day === 'natal') {
    // Christmas tree: tiers of branches with their twigs hanging out, lights wound round it, a star, presents.
    tiled(wood(), 2, 1, (t) => t.tube([0, 0, 0], [0, 0.6, 0], 0.13, 0.11, 8, WOOD));
    const R = (y: number) => 0.88 * (1 - (y - 0.45) / 3.6);
    for (let i = 0; i < 7; i++) {
      const y = 0.45 + i * 0.47, r = R(y), c = shade(FIR, i % 2 ? 1.12 : 0.92);
      tiled(made(get, 'needle'), Math.max(4, Math.round(r * 13)), 2.2, (t) => t.tube([0, y + 0.06, 0], [0, y + 0.82, 0], r, r * 0.42, 16, c, true));
      const b = made(get, 'fringe');
      const n = near ? Math.max(9, Math.round(r * 18)) : 8;
      // Two rows of twigs a tier; each card leans out a little more or less than the next.
      for (const [row, up, out] of [[0, 0, 0.17], [1, 0.3, 0.2]].slice(0, near ? 2 : 1)) for (let k = 0; k < n; k++) {
        const [a0, a1] = [k - 0.12, k + 1.12].map((q) => ((q + row * 0.5) / n) * Math.PI * 2);
        const top = r - (r * 0.58 * up) / 0.76, low = top + out + (k % 3) * 0.035, y1 = y + 0.14 + up, y2 = y1 - 0.27 - (k % 2) * 0.06;
        const p = (a: number, q: number, h: number): V3 => [Math.cos(a) * q, h, Math.sin(a) * q];
        const u = (k * 0.37) % 1;
        both(b, [p(a0, top, y1), p(a1, top, y1), p(a1, low, y2), p(a0, low, y2)], shade(c, 1.15), [[u, 0], [u + 0.6, 0], [u + 0.6, 1], [u, 1]]);
      }
    }
    for (let i = 0; i < 46; i += near ? 1 : 2) {
      const k = i / 46, y = 0.55 + k * 3.1, a = k * 6 * Math.PI * 2, r = R(y) * 0.95 + 0.11;
      const p: V3 = [Math.cos(a) * r, y, Math.sin(a) * r];
      if (i % 3) lamp.ball(...p, 0.045, 0.045, 0.045, BULBS[i % 4], 7, 5);
      else {
        made(get, 'foil').ball(...p, 0.095, 0.095, 0.095, [RED, GOLD, rgb(0xc9ced6), rgb(0x2458b8)][(i / 3) % 4], 12, 8);
        if (near) made(get, 'foil').tube([p[0], y + 0.085, p[2]], [p[0], y + 0.125, p[2]], 0.026, 0.022, 6, GOLD, true);
      }
    }
    star(made(get, 'starlit'), 0, 4.2, 0, 0.32, 0, GOLD);
    for (const [x, z, s, c, d] of [[0.75, 0.5, 0.34, RED, GOLD], [-0.55, 0.8, 0.28, GREEN, WHITE], [0.15, 0.95, 0.24, rgb(0x2458b8), RED], [-0.85, -0.4, 0.32, WHITE, RED], [0.5, -0.8, 0.28, RED, WHITE]] as Array<[number, number, number, RGB, RGB]>) {
      gift(x, s / 2, z, s, s, s, c, x);
      ribbon(x, s / 2, z, s * 1.03, s * 1.02, s * 0.2, d, x);
      ribbon(x, s / 2, z, s * 0.2, s * 1.02, s * 1.03, d, x);
      // The bow on top.
      if (near) for (const q of [1, -1]) {
        const at = plane(x, s * 1.02, z, x + 0.6);
        both(made(get, 'satin'), [at(0, 0), at(q * s * 0.38, s * 0.26, s * 0.1), at(q * s * 0.42, s * 0.05, -s * 0.12)], d, [[0.5, 0], [0, 1], [1, 1]]);
      }
    }
  } else if (day === 'lebaran') {
    // Bedug, the mosque drum, in its frame under a small roof.
    for (const x of [-0.75, 0.75]) for (const z of [-0.5, 0.5]) tiled(wood(), 3, 1, (t) => t.box(x, 1.25, z, 0.11, 2.5, 0.11, WOOD));
    for (const x of [-0.75, 0.75]) tiled(wood(true), 1, 3, (t) => t.box(x, 0.62, 0, 0.1, 0.12, 1.1, WOOD));
    for (const z of [-0.5, 0.5]) tiled(wood(true), 1, 3, (t) => t.box(0, 2.45, z, 1.7, 0.12, 0.1, WOOD));
    tiled(wood(), 5, 1.2, (t) => {
      t.tube([-0.62, 1.25, 0], [0, 1.25, 0], 0.46, 0.56, 20, rgb(0xa8602e));
      t.tube([0, 1.25, 0], [0.62, 1.25, 0], 0.56, 0.46, 20, rgb(0xa8602e));
    });
    for (const s of [1, -1]) {
      made(get, 'foil').tube([s * 0.55, 1.25, 0], [s * 0.6, 1.25, 0], 0.49, 0.485, 20, GOLD);
      const ring = Array.from({ length: 20 }, (_, i) => (i / 20) * Math.PI * 2);
      both(made(get, 'hide'), ring.map((a): V3 => [s * 0.625, 1.25 + Math.sin(a) * 0.46, Math.cos(a) * 0.46]), rgb(0xf0dfb8), ring.map((a) => [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5]));
    }
    const slope = [0, 0, 4, 0, 4, 1.75, 0, 1.75];
    for (const z of [1, -1]) {
      const [e, p] = [z * 0.75, z];
      made(get, 'roof').quad([-p, 2.48, e], [p, 2.48, e], [p, 3, 0], [-p, 3, 0], GREEN, slope);
      wood(true).quad([p, 2.47, e], [-p, 2.47, e], [-p, 2.99, 0], [p, 2.99, 0], WOOD, slope); // from below
    }
    for (const x of [-1, 1]) both(wood(true), [[x, 2.48, 0.75], [x, 2.48, -0.75], [x, 3, 0]], shade(GREEN, 0.8), [[0, 0], [3, 0], [1.5, 1]]);
    const foil = made(get, 'foil');
    foil.tube([-1.02, 3, 0], [1.02, 3, 0], 0.04, 0.04, 8, GOLD, true);
    foil.tube([0, 3, 0], [0, 3.25, 0], 0.025, 0.025, 5, GOLD);
    crescent(made(get, 'starlit'), 0, 3.55, 0, 0.3, 0, GOLD);
    star(made(get, 'starlit'), 0.1, 3.56, 0, 0.13, 0, GOLD);
    for (const z of [0.72, -0.72]) for (const x of [-0.66, -0.22, 0.22, 0.66]) ketupat(get, x, 2.46, z, 0.13, 0, 4);
  } else if (day === 'imlek') {
    // Kumquat tree with red envelopes, a pole of lanterns on either side.
    tiled(made(get, 'glaze'), 3, 2, (t) => t.tube([0, 0, 0], [0, 0.5, 0], 0.32, 0.42, 20, RED));
    made(get, 'foil').tube([0, 0.44, 0], [0, 0.5, 0], 0.45, 0.45, 20, GOLD, true);
    made(get, 'plain').tube([0, 0.44, 0], [0, 0.505, 0], 0.39, 0.39, 20, rgb(0x3a2a1c), true);
    wood().tube([0, 0.5, 0], [0, 0.95, 0], 0.05, 0.04, 6, WOOD);
    const crown = rgb(0xc4ccb4);
    tiled(made(get, 'leaf'), 4, 2, (t) => t.ball(0, 1.45, 0, 0.5, 0.63, 0.5, crown, 14, 10));
    // Leafy sprigs all round, so its outline is not a ball.
    for (let i = 0, n = near ? 60 : 16; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.9, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, w = near ? 0.17 : 0.3;
      const o: V3 = [Math.cos(a) * r, y, Math.sin(a) * r];
      const p = (u: number, q: number): V3 => [o[0] * 0.46 * q - Math.sin(a) * u * w, 1.45 + o[1] * 0.58 * q + (q - 1) * 0.12, o[2] * 0.46 * q + Math.cos(a) * u * w];
      both(made(get, 'sprig'), [p(-1, 0.9), p(1, 0.9), p(1, 1.5), p(-1, 1.5)], crown, SQUARE);
    }
    for (let i = 0; i < 44; i++) {
      const y = 1 - ((i + 0.5) / 44) * 1.8, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4 + 0.5;
      const p: V3 = [Math.cos(a) * r * 0.57, 1.45 + y * 0.68, Math.sin(a) * r * 0.57];
      if (i % 4) made(get, 'plain').ball(...p, 0.06, 0.055, 0.06, rgb(0xf58a1a), 8, 6);
      else tiled(made(get, 'envelope'), 1 / 0.13, 1 / 0.21, (t) => t.box(p[0] * 1.08, p[1], p[2] * 1.08, 0.13, 0.21, 0.012, RED, Math.PI / 2 - a));
    }
    for (const x of [-0.85, 0.85]) {
      made(get, 'plain').tube([x, 0, 0], [x, 0.08, 0], 0.22, 0.2, 12, DARK, true);
      tiled(made(get, 'satin'), 1, 1, (t) => t.tube([x, 0, 0], [x, 3.1, 0], 0.045, 0.04, 8, RED));
      const foil = made(get, 'foil');
      foil.ball(x, 3.14, 0, 0.08, 0.08, 0.08, GOLD, 10, 7);
      foil.tube([x, 2.95, 0], [x * 0.45, 3.0, 0], 0.02, 0.02, 5, GOLD);
      foil.tube([x, 2.95, 0], [x * 1.4, 3.0, 0], 0.02, 0.02, 5, GOLD);
      lantern(get, x * 0.5, 3.0, 0, 0.3, true);
      lantern(get, x * 1.38, 3.0, 0, 0.3, true);
    }
  } else {
    // Panjat pinang: the greased trunk with prizes hanging from a ring, and the flag on top.
    tiled(made(get, 'palm'), 2, 1.1, (t) => t.tube([0, 0, 0], [0, 6.2, 0], 0.13, 0.09, 14, rgb(0xc49a62)));
    made(get, 'plain').tube([0, 0, 0], [0, 0.4, 0], 0.4, 0.18, 14, rgb(0x8d7b64), true);
    for (let i = 0; i < 4; i++) tiled(made(get, 'cloth'), 2, 2.7, (t) => t.tube([0, 0.4 + i * 0.35, 0], [0, 0.75 + i * 0.35, 0], 0.137, 0.135, 14, i % 2 ? WHITE : RED));
    const ring = (i: number, r = 0.95): V3 => [Math.cos((i / 12) * Math.PI * 2) * r, 5.5, Math.sin((i / 12) * Math.PI * 2) * r];
    const gifts = [rgb(0x2f78c4), RED, GOLD, GREEN, rgb(0xe8559a), WHITE];
    for (let i = 0; i < 12; i++) {
      made(get, 'satin').tube(ring(i), ring(i + 1), 0.03, 0.03, 5, i % 2 ? WHITE : RED);
      if (i % 3 === 0) wood().tube([0, 5.5, 0], ring(i), 0.022, 0.022, 4, WOOD);
      const [x, y, z] = ring(i, 0.93), drop = 0.3 + (i % 3) * 0.13;
      made(get, 'plain').tube([x, y, z], [x, y - drop, z], 0.008, 0.008, 3, DARK);
      if (i % 4 === 1) made(get, 'foil').ball(x, y - drop - 0.13, z, 0.14, 0.13, 0.14, gifts[i % 6], 12, 8);
      else {
        gift(x, y - drop - 0.13, z, 0.24, 0.26, 0.16, gifts[i % 6], i);
        ribbon(x, y - drop - 0.13, z, 0.045, 0.265, 0.168, gifts[(i + 2) % 6], i);
      }
    }
    wood().tube([0, 6.2, 0], [0, 7.3, 0], 0.02, 0.015, 5, rgb(0xd9c48a));
    flag(get, 0, 7.28, 0, 1, 0);
  }
}

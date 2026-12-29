// A roadside "pom mini" after the owner's reference picture: a lean-to of posts
// and rusty corrugated sheets in front of a plastered room, the pump on casters,
// a rack with bottles of petrol, jerrycans, a chalk board and a stool. The makes
// of petrol are the game's own (see Brands.ts).

import type { CollisionWorld } from '../sim/CollisionWorld';
import { Kit } from './Kit';
import { type MeshBatch, rgb, type RGB } from './MeshBatch';
import { placeUV as uvOf } from './PlaceArt';
import type { Batches } from './Walls';

type V3 = [number, number, number];
/** Half its width, and how far it reaches behind and in front of its middle (m). */
export const MINI = { half: 2.8, back: 3.4, front: 1.75 } as const;
const TOP = 0.15;
const WOOD = 0x8a6242, DARK = 0x6d4b31, RACK = 0x8f6440, RED = 0xc9201f, WHITE = 0xeeebe4, BLACK = 0x1b1c1e, STEEL = 0xb4b8ba, RUST = 0x9a5a34;
const GREEN = 0xb4d81c, BLUE = 0x1a5f8c, CLEAR = 0xbfcfc6, CORK = 0xb98a4e;

const shade = (c: number, k: number): RGB => rgb(c).map((v) => Math.min(1, v * k)) as RGB;

/** A squared beam between two points, with the grain drawn along it. */
function beam(k: Kit, b: MeshBatch, from: V3, to: V3, w: number, d: number, col: number, grain = true): void {
  const p = k.at(...from), q = k.at(...to), sub = (a: V3, c: V3): V3 => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  const cross = (a: V3, c: V3): V3 => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const a = unit(sub(q, p)), side = sub(k.at(1, 0, 0), k.at(0, 0, 0)), front = sub(k.at(0, 0, 1), k.at(0, 0, 0));
  // Across: to the right, or for a beam running that way, to the front.
  const u = unit(cross(Math.abs(a[0] * side[0] + a[2] * side[2]) > 0.8 ? [0, 1, 0] : front, a)), v = cross(a, u);
  const put = (c: V3, n: V3, x: number, t: V3, y: number): V3 => [c[0] + n[0] * x + t[0] * y, c[1] + n[1] * x + t[1] * y, c[2] + n[2] * x + t[2] * y];
  [[u, w, d], [v, d, w]].forEach(([dir, off, wide], i) => {
    for (const s of [1, -1]) {
      const n = (dir as V3).map((x) => x * s) as V3, t = cross(a, n), o = (off as number) / 2, h = (wide as number) / 2, c = shade(col, 0.94 + ((i * 2 + s + 1) % 3) * 0.05);
      b.quad(put(p, n, o, t, -h), put(p, n, o, t, h), put(q, n, o, t, h), put(q, n, o, t, -h), c);
      if (grain) for (const [g, m] of [[-0.55, 0.78], [0.12, 0.86], [0.6, 0.74]]) b.quad(put(p, n, o + 0.0012, t, h * g - 0.0022), put(p, n, o + 0.0012, t, h * g + 0.0022), put(q, n, o + 0.0012, t, h * (g + 0.12) + 0.0022), put(q, n, o + 0.0012, t, h * (g + 0.12) - 0.0022), shade(col, m));
    }
  });
  for (const [c, n] of [[p, a.map((x) => -x) as V3], [q, a]] as const) {
    const t = cross(n, u);
    const e = (x: number, y: number): V3 => put(c, u, (x * w) / 2, t, (y * d) / 2);
    b.quad(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), shade(col, 0.8));
  }
}

export function miniStation(k: Kit, get: Batches, world: CollisionWorld): void {
  const t = get('trim'), art = get('places');
  const solid = (x0: number, x1: number, z0: number, z1: number, h: number) => world.addPolygon([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => k.spot(x, z)), h);

  // Paving with kerb stones round it, rounded at the corners.
  const mid = (MINI.front - MINI.back) / 2, hz = (MINI.front + MINI.back) / 2, slab = k.put(0, mid);
  slab.slab(t, slab.round(MINI.half - 0.14, hz - 0.14, 0.7, 7), 0, TOP - 0.004, 0x8b8882, 0x96928a);
  slab.kerb(t, MINI.half, hz, 0.8, TOP, [0xa8a49a, 0x8a867c], 0.9);
  for (const x of [-1.85, -0.9, 0.05, 1, 1.95]) k.box(t, x - 0.006, x + 0.006, TOP - 0.004, TOP - 0.001, -1.4, MINI.front - 0.18, 0x77736c);
  for (const z of [-0.55, 0.4]) k.box(t, -MINI.half + 0.17, MINI.half - 0.17, TOP - 0.004, TOP - 0.001, z - 0.006, z + 0.006, 0x77736c);
  world.addPavement(slab.round(MINI.half, hz, 0.8).map(([x, z]) => slab.spot(x, z)), TOP);

  room(k, get, solid);
  shelter(k, t);
  for (const [x, z] of [[-2.05, 1.12], [2.0, 1.12]]) { const p = k.spot(x, z); world.addPost(p.x, p.z, 0.09); }

  pump(k.put(-0.75, 0.55, 0, TOP), t, art);
  solid(-1.12, -0.34, 0.3, 0.82, 2);
  rack(k.put(0.85, 0.35, 0, TOP), t, art);
  solid(0.3, 1.42, 0.05, 0.85, 1.8);

  jerrycan(k.put(-2.08, 0.72, 0.12, TOP), t, 0x2b5c9e);
  jerrycan(k.put(-1.62, 0.95, -0.08, TOP), t, 0xded8bd);
  solid(-2.3, -1.4, 0.55, 1.12, 0.5);
  board(k.put(1.62, 1.18, 0.1, TOP), t, art);
  solid(1.35, 1.9, 1.0, 1.4, 0.75);
  stool(k.put(2.3, 0.55, 0.2, TOP), t);
  const s = k.spot(2.3, 0.55);
  world.addSeat(s.x, s.z, TOP + 0.47, k.yaw);
  get('pool').quad(k.at(-2.6, 0.17, 2.6), k.at(1.4, 0.17, 2.6), k.at(1.4, 0.17, -1.3), k.at(-2.6, 0.17, -1.3), [0.4, 0.37, 0.28]);

  // Dry leaves along the kerb.
  for (let i = 0; i < 14; i++) {
    const x = -2.5 + ((i * 1.713) % 5), z = MINI.front + 0.08 + ((i * 0.37) % 0.5), a = i * 1.9, r = 0.035 + (i % 3) * 0.012;
    t.triangle(k.at(x, 0.02, z), k.at(x + Math.sin(a) * r, 0.022, z + Math.cos(a) * r), k.at(x + Math.sin(a + 0.8) * r * 1.4, 0.03, z + Math.cos(a + 0.8) * r * 1.4), rgb([0xa9813f, 0x8c5c2c, 0xb99a54][i % 3]));
  }
}

/** The plastered room behind, its doorway open on the dark inside. */
function room(k: Kit, get: Batches, solid: (x0: number, x1: number, z0: number, z1: number, h: number) => void): void {
  const w = get('plaster'), t = get('trim');
  const [x0, x1, z0, z1, h] = [-1.25, 2.45, -3.2, -1.45, 2.72], CREAM = 0xf3e6cd, d0 = 0.78, d1 = 1.78, dh = 2.12, th = 0.13;
  k.box(w, x0, d0, TOP, h, z1 - th, z1, CREAM);
  k.box(w, d1, x1, TOP, h, z1 - th, z1, CREAM);
  k.box(w, d0, d1, dh, h, z1 - th, z1, CREAM);
  k.box(w, x0, x0 + th, TOP, h, z0, z1 - th, CREAM);
  k.box(w, x1 - th, x1, TOP, h, z0, z1 - th, CREAM);
  k.box(w, x0 + th, x1 - th, TOP, h, z0, z0 + th, CREAM);
  // Gables up to the ridge.
  for (const [x, out] of [[x0, -1], [x1, 1]] as const) {
    const a = k.at(x, h, z0), b = k.at(x, h, z1), c = k.at(x, 3.2, -1.5);
    if (out > 0) { w.triangle(b, a, c, rgb(CREAM)); w.triangle(a, b, c, rgb(CREAM)); } else { w.triangle(a, b, c, rgb(CREAM)); w.triangle(b, a, c, rgb(CREAM)); }
  }
  // Inside: near darkness, shelves and a bucket.
  k.box(t, d0 - 0.2, d1 + 0.2, TOP, h, -2.5, -2.48, 0x2b2723);
  k.box(t, d0 - 0.2, d0 - 0.18, TOP, h, -2.5, z1 - th, 0x37312b);
  k.box(t, d1 + 0.18, d1 + 0.2, TOP, h, -2.5, z1 - th, 0x37312b);
  k.box(t, d0 - 0.2, d1 + 0.2, TOP, TOP + 0.01, -2.5, z1, 0x4a443d);
  k.box(t, d0 - 0.1, d0 + 0.45, 1.25, 1.29, -2.47, -2.2, 0x4d3826);
  k.tube(t, [d1 - 0.12, TOP, -2.1], [d1 - 0.12, TOP + 0.27, -2.1], 0.11, 0x7c2a22, 10, 0.14, true);
  const jamb = (a: V3, b: V3) => beam(k, t, a, b, 0.09, 0.17, DARK);
  jamb([d0, TOP, z1 - 0.03], [d0, dh + 0.04, z1 - 0.03]);
  jamb([d1, TOP, z1 - 0.03], [d1, dh + 0.04, z1 - 0.03]);
  beam(k, t, [d0 - 0.05, dh + 0.04, z1 - 0.03], [d1 + 0.05, dh + 0.04, z1 - 0.03], 0.17, 0.09, DARK);
  k.box(t, d0 - 0.05, d1 + 0.05, TOP, TOP + 0.05, z1 - th, z1 + 0.1, 0x8e8a82);
  // Cracks and peeled patches in the plaster.
  const crack = (pts: Array<[number, number]>) => { for (let i = 1; i < pts.length; i++) beam(k, t, [...pts[i - 1], z1 + 0.001] as V3, [...pts[i], z1 + 0.001] as V3, 0.007, 0.004, 0x8c8069, false); };
  crack([[-0.95, 2.6], [-0.82, 2.38], [-0.88, 2.2], [-0.7, 2.02]]);
  crack([[0.42, 1.1], [0.5, 0.92], [0.44, 0.78], [0.58, 0.55], [0.52, 0.38]]);
  crack([[2.1, 2.5], [2.18, 2.2], [2.08, 2.0], [2.2, 1.75]]);
  for (const [x, y, r] of [[-0.6, 1.9, 0.1], [0.55, 0.5, 0.08], [2.12, 0.6, 0.12], [-1.0, 0.45, 0.11]]) {
    const n = 9, c = k.at(x, y, z1 + 0.0015), q = (i: number) => { const a = (i / n) * 6.2832, l = r * (0.7 + ((i * 37) % 10) / 22); return k.at(x + Math.cos(a) * l * 1.3, y + Math.sin(a) * l, z1 + 0.0015); };
    for (let i = 0; i < n; i++) t.triangle(q(i), q(i + 1 === n ? 0 : i + 1), c, rgb(0xb9ab90));
  }
  solid(x0, x1, z0, z1, h);
}

/** Posts, beams, braces and the sheets on top. */
function shelter(k: Kit, t: MeshBatch): void {
  const f = 1.12, back = -1.38, [l, r] = [-2.05, 2.0], eave = 2.34, ridge = 3.2, post = 0.13;
  for (const x of [l, r]) {
    beam(k, t, [x, TOP, f], [x, eave, f], post, post, WOOD);
    beam(k, t, [x, TOP, back], [x, ridge - 0.12, back], post, post, DARK);
    // Tie beam, king post and strut of the end truss.
    beam(k, t, [x, eave + 0.02, f + 0.35], [x, eave + 0.02, back - 0.1], 0.1, 0.13, WOOD);
    beam(k, t, [x, eave, -0.35], [x, 2.86, -0.35], 0.09, 0.09, DARK);
    beam(k, t, [x, eave + 0.05, 0.25], [x, 2.83, -0.35], 0.07, 0.08, DARK);
    // Knee braces along the front and to the back.
    const s = x < 0 ? 1 : -1;
    beam(k, t, [x + s * 0.03, 1.72, f], [x + s * 0.6, eave - 0.03, f], 0.09, 0.08, WOOD);
    beam(k, t, [x, 1.78, f - 0.03], [x, eave - 0.03, f - 0.52], 0.08, 0.08, WOOD);
    beam(k, t, [x, 1.78, back + 0.03], [x, eave - 0.03, back + 0.52], 0.08, 0.08, DARK);
  }
  beam(k, t, [l - 0.4, eave + 0.06, f], [r + 0.42, eave + 0.06, f], 0.1, 0.15, WOOD);
  beam(k, t, [l - 0.4, eave + 0.02, back + 0.06], [r + 0.42, eave + 0.02, back + 0.06], 0.09, 0.13, DARK);
  // Rafters with their ends showing under the sheets, and purlins across them.
  const slope = (z: number) => ridge - ((z + 1.5) / 3.2) * 0.72;
  for (let x = l - 0.3; x < r + 0.4; x += 0.86) beam(k, t, [x, slope(1.6) - 0.07, 1.6], [x, slope(-1.45) - 0.07, -1.45], 0.07, 0.1, DARK);
  for (const z of [0.55, -0.45]) beam(k, t, [l - 0.45, slope(z) - 0.035, z], [r + 0.47, slope(z) - 0.035, z], 0.05, 0.06, DARK);

  sheets(k, t, [slope(1.78), 1.78], [ridge, -1.5]);
  sheets(k, t, [ridge, -1.5], [2.68, -3.55]);
  k.tube(t, [-2.6, ridge + 0.012, -1.5], [2.65, ridge + 0.012, -1.5], 0.05, 0x8b8a86, 8);
}

/** Corrugated sheets between two heights, some grey, some rusted through; from both sides. */
function sheets(k: Kit, t: MeshBatch, lo: [number, number], hi: [number, number]): void {
  const [x0, x1, wave, per, rows] = [-2.6, 2.65, 0.085, 4, 5], n = Math.round((x1 - x0) / wave) * per;
  const at = (i: number, q: number): V3 => {
    const x = x0 + ((x1 - x0) * i) / n, a = q / rows, s = Math.floor((x - x0) / 0.88);
    return k.at(x, lo[0] + (hi[0] - lo[0]) * a + Math.cos((i / per) * Math.PI * 2) * 0.013 + (s % 2) * 0.007, lo[1] + (hi[1] - lo[1]) * a + (q === 0 ? ((s * 5) % 3) * 0.015 : 0));
  };
  /** Colour at a point: rust runs down in streaks, heavier on some sheets. */
  const hue = (i: number, q: number): RGB => {
    const x = (i / n) * (x1 - x0), sheet = Math.floor(x / 0.88), valley = (i % per) === 1 || (i % per) === 2;
    const bad = [0.3, 0.85, 0.25, 0.55, 0.9, 0.35][sheet % 6], streak = 0.5 + 0.5 * Math.sin(x * 9.1 + sheet * 2.3 + Math.sin(q * 0.9 + x * 3) * 1.1);
    const a = Math.max(0, Math.min(1, bad * 1.5 * streak * (0.6 + 0.4 * Math.sin(q * 1.6 + sheet)) + (valley ? 0.1 : 0)));
    const g = shade(0x9ba1a5, valley ? 0.8 : 1), o = shade(RUST, valley ? 0.8 : 1.05);
    return g.map((v, j) => v * (1 - a) + o[j] * a) as RGB;
  };
  for (let i = 0; i < n; i++) {
    for (let q = 0; q < rows; q++) t.quad(at(i, q), at(i + 1, q), at(i + 1, q + 1), at(i, q + 1), hue(i, q), undefined, hue(i, q + 1));
    const dark = hue(i, 2).map((v) => v * 0.55) as RGB;
    t.quad(at(i + 1, 0), at(i, 0), at(i, rows), at(i + 1, rows), dark);
  }
}

/** The pump: cabinet on casters between two white uprights, display, measuring glass, lit sign, hose. */
function pump(k: Kit, t: MeshBatch, art: MeshBatch): void {
  const [w, d] = [0.35, 0.24], base = 0.13;
  k.box(t, -w - 0.015, w + 0.015, base - 0.035, base + 0.015, -d - 0.015, d + 0.015, 0x3a332e);
  for (const x of [-w + 0.07, w - 0.07]) for (const z of [-d + 0.07, d - 0.05]) {
    k.box(t, x - 0.028, x + 0.028, 0.055, base - 0.03, z - 0.022, z + 0.022, STEEL);
    k.tube(t, [x - 0.02, 0.046, z + 0.012], [x + 0.02, 0.046, z + 0.012], 0.046, BLACK, 12, 0.046, true);
    k.tube(t, [x - 0.022, 0.046, z + 0.012], [x + 0.022, 0.046, z + 0.012], 0.018, STEEL, 8, 0.018, true);
  }
  // Red foot, white and red bands, white door.
  k.box(t, -w, w, base + 0.015, 0.47, -d, d, RED);
  k.box(t, -w, w, 0.47, 0.5, -d, d, WHITE);
  k.box(t, -w, w, 0.5, 0.535, -d, d, RED);
  k.box(t, -w, w, 0.535, 0.98, -d, d, WHITE);
  // Uprights either side of the open middle.
  k.box(t, -w, -w + 0.075, 0.98, 1.8, -d, d, WHITE);
  k.box(t, w - 0.075, w, 0.98, 1.8, -d, d, WHITE);
  // Display housing: leaning face, red.
  const [y0, y1, z0, z1] = [0.99, 1.385, d + 0.035, d - 0.05], i = w - 0.075;
  const face = (x: number, v: number, out = 0): V3 => k.at(x, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v + out);
  t.quad(face(-i, 0), face(i, 0), face(i, 1), face(-i, 1), rgb(RED));
  t.quad(face(-i, 1), face(i, 1), k.at(i, y1, -d + 0.04), k.at(-i, y1, -d + 0.04), shade(RED, 1.12));
  t.quad(k.at(-i, y0, -d), k.at(i, y0, -d), face(i, 0), face(-i, 0), shade(RED, 0.6));
  k.box(t, -i, i, 0.985, y1, -d + 0.02, d - 0.055, RED);
  for (const s of [-1, 1]) { const a = face(s * i, 0), b = face(s * i, 1), c = k.at(s * i, y1, d - 0.06), e = k.at(s * i, y0, d - 0.06); if (s > 0) t.quad(a, e, c, b, shade(RED, 0.85)); else t.quad(e, a, b, c, shade(RED, 0.85)); }
  const u = uvOf('miniMeter');
  art.quad(face(-i + 0.012, 0.05, 0.003), face(i - 0.012, 0.05, 0.003), face(i - 0.012, 0.95, 0.003), face(-i + 0.012, 0.95, 0.003), [1, 1, 1], u);
  k.box(t, -i, i, 0.955, 0.99, d - 0.02, d + 0.012, 0x9c1717);
  // Door seams, lock, runs of rust.
  for (const x of [-w + 0.055, w - 0.055]) k.box(t, x - 0.003, x + 0.003, base + 0.02, 0.95, d, d + 0.002, 0x4b4743);
  k.box(t, -w + 0.055, w - 0.055, 0.944, 0.95, d, d + 0.002, 0x4b4743);
  k.tube(t, [-w + 0.095, 0.9, d], [-w + 0.095, 0.9, d + 0.008], 0.011, 0x55524e, 10, 0.011, true);
  for (const [x, y, h] of [[-0.1, 0.72, 0.2], [-0.02, 0.8, 0.13], [-0.21, 0.62, 0.16], [0.3, 0.56, 0.34], [-0.33, 1.5, 0.2], [0.31, 1.42, 0.3]]) k.panel(t, x - 0.004, x + 0.004, y, y + h, d + 0.0015, 0xcdb79f);
  for (const [z, y, h] of [[0.1, 0.6, 0.5], [-0.05, 1.3, 0.32], [0.18, 1.0, 0.24]]) k.box(t, w, w + 0.0015, y, y + h, z - 0.005, z + 0.005, 0xcdb79f);
  // Measuring glass hanging under the sign.
  const gx = 0.17, gz = 0.06;
  k.tube(t, [gx, 1.385, gz], [gx, 1.42, gz], 0.035, STEEL, 12, 0.05);
  k.tube(t, [gx, 1.42, gz], [gx, 1.445, gz], 0.08, 0xa8342c, 14, 0.08, true);
  k.tube(t, [gx, 1.445, gz], [gx, 1.685, gz], 0.068, 0xcfc9bb, 14);
  k.tube(t, [gx, 1.445, gz], [gx, 1.5, gz], 0.0695, 0xc9b26a, 14);
  k.tube(t, [gx, 1.685, gz], [gx, 1.705, gz], 0.08, STEEL, 14, 0.08, true);
  k.tube(t, [gx, 1.705, gz], [gx, 1.735, gz], 0.078, 0x8d231f, 14, 0.03);
  k.tube(t, [gx, 1.735, gz], [gx, 1.8, gz], 0.014, STEEL, 8);
  for (let y = 1.47; y < 1.68; y += 0.03) k.box(t, gx - 0.028, gx + 0.012, y, y + 0.003, gz + 0.066, gz + 0.069, 0x5c5850);
  for (const a of [0.7, 2.4, 3.9, 5.5]) k.tube(t, [gx + Math.sin(a) * 0.072, 1.44, gz + Math.cos(a) * 0.072], [gx + Math.sin(a) * 0.072, 1.69, gz + Math.cos(a) * 0.072], 0.004, STEEL, 5);
  // The lit sign on top.
  const [sx, sz, s0, s1] = [w + 0.09, d + 0.07, 1.8, 2.03];
  k.box(t, -sx, sx, s0, s1, -sz, sz, RED);
  for (const turn of [0, Math.PI]) {
    const q = k.put(0, 0, turn);
    q.sign(art, 'miniName', -sx + 0.025, sx - 0.025, s0 + 0.028, s1 - 0.022, sz + 0.002);
    k.put(0, 0, turn + Math.PI / 2).sign(art, 'miniPom', -sz + 0.025, sz - 0.025, s0 + 0.028, s1 - 0.022, sx + 0.002);
  }
  // Nozzle in its holder on the door, and the hose up the right side.
  k.box(t, 0.12, 0.235, 0.56, 0.9, d, d + 0.012, 0x3d3f41);
  k.box(t, 0.135, 0.22, 0.575, 0.885, d + 0.012, d + 0.014, BLACK);
  const N = 0x1f9447;
  beam(k, t, [0.16, 0.78, d + 0.055], [0.195, 0.86, d + 0.03], 0.026, 0.026, STEEL, false);
  beam(k, t, [0.115, 0.7, d + 0.075], [0.165, 0.79, d + 0.06], 0.075, 0.06, N, false);
  beam(k, t, [0.112, 0.56, d + 0.075], [0.117, 0.71, d + 0.075], 0.045, 0.045, N, false);
  k.hose(t, [[0.15, 0.7, d + 0.075], [0.195, 0.67, d + 0.075], [0.175, 0.6, d + 0.075], [0.13, 0.585, d + 0.075]], 0.007, BLACK, 4);
  k.tube(t, [0.112, 0.56, d + 0.075], [0.112, 0.5, d + 0.075], 0.02, STEEL, 10);
  k.hose(t, [[0.112, 0.5, d + 0.075], [0.11, 0.38, d + 0.085], [0.15, 0.24, d + 0.09], [0.25, 0.165, d + 0.085], [0.35, 0.22, d + 0.04], [w + 0.05, 0.42, 0.12], [w + 0.045, 0.9, 0.08], [w + 0.035, 1.4, 0.08], [w + 0.03, 1.68, 0.08]], 0.017, BLACK, 5);
  k.tube(t, [w + 0.03, 1.67, 0.08], [w + 0.03, 1.77, 0.08], 0.021, STEEL, 10);
  k.tube(t, [w + 0.03, 1.77, 0.08], [w + 0.03, 1.81, 0.08], 0.026, BLACK, 10);
}

/** Three stepped shelves with bottles, a name board over them and a funnel on the side. */
function rack(k: Kit, t: MeshBatch, art: MeshBatch): void {
  const w = 0.5;
  for (const x of [-w, w]) {
    beam(k, t, [x * 0.93, 0, -0.2], [x * 0.93, 1.78, -0.2], 0.05, 0.05, RACK);
    // The front legs lean, one step out per shelf.
    beam(k, t, [x * 1.12, 0, 0.42], [x * 1.12, 0.78, 0.33], 0.045, 0.06, RACK);
    beam(k, t, [x * 1.07, 0.66, 0.22], [x * 1.07, 1.28, 0.14], 0.045, 0.06, RACK);
    for (const [y, z] of [[0.17, 0.38], [0.62, 0.24], [1.06, 0.13]]) beam(k, t, [x * 1.05, y, -0.2], [x * 1.05, y, z], 0.035, 0.06, DARK);
  }
  beam(k, t, [-w * 0.98, 1.66, -0.19], [w * 0.98, 1.66, -0.19], 0.03, 0.24, DARK);
  k.sign(art, 'miniEceran', -w * 0.9, w * 0.9, 1.562, 1.758, -0.172);
  [[0.17, 0.34, 1.12], [0.62, 0.2, 1.07], [1.06, 0.09, 1.0]].forEach(([y, z, wide], row) => {
    const e = w * wide;
    k.box(t, -e, e, y - 0.012, y + 0.012, z - 0.17, z + 0.05, RACK);
    beam(k, t, [-e, y - 0.01, z + 0.065], [e, y - 0.01, z + 0.065], 0.022, 0.07, RACK);
    beam(k, t, [-e, y + 0.155, z + 0.065], [e, y + 0.155, z + 0.065], 0.02, 0.045, RACK);
    for (let i = 0; i < 7; i++) bottle(k.put((i - 3) * ((e * 1.82) / 7), z - 0.005, i + row, y + 0.012), t, i < 4 ? GREEN : BLUE);
  });
  // Funnel on a string.
  const [x, y, z] = [w * 1.12 + 0.085, 0.94, 0.27];
  k.hose(t, [[w * 1.07, 1.25, 0.17], [w * 1.12 + 0.02, 1.12, 0.23], [x, y + 0.09, z]], 0.003, 0x7f8b94, 3);
  const mouth: V3 = [x + 0.06, y + 0.07, z + 0.03], neck: V3 = [x - 0.005, y - 0.05, z + 0.01];
  k.tube(t, neck, mouth, 0.02, 0x2477c4, 16, 0.108);
  k.tube(t, mouth, neck, 0.104, 0x1a5fa3, 16, 0.018);
  k.tube(t, mouth, [mouth[0] + 0.008, mouth[1] + 0.012, mouth[2] + 0.003], 0.112, 0x2f86d6, 16, 0.112);
  k.tube(t, [x - 0.045, y - 0.15, z - 0.01], neck, 0.013, 0x2477c4, 10, 0.02);
}

function bottle(k: Kit, t: MeshBatch, fuel: number): void {
  const r = 0.052;
  k.tube(t, [0, 0, 0], [0, 0.17, 0], r, fuel, 10);
  k.tube(t, [0, 0.17, 0], [0, 0.205, 0], r, CLEAR, 10);
  k.tube(t, [0, 0.205, 0], [0, 0.262, 0], r, CLEAR, 10, 0.02);
  k.tube(t, [0, 0.262, 0], [0, 0.32, 0], 0.018, 0xa9c4b4, 8, 0.016);
  k.tube(t, [0, 0.305, 0], [0, 0.32, 0], 0.021, 0x8fae9d, 8);
  k.tube(t, [0, 0.32, 0], [0, 0.342, 0], 0.017, CORK, 8, 0.017, true);
  // A streak of light down the glass.
  for (const a of [0.5, 3.4]) {
    const s = Math.sin(a) * (r + 0.0005), c = Math.cos(a) * (r + 0.0005), u = Math.cos(a) * 0.005, v = -Math.sin(a) * 0.005;
    t.quad(k.at(s - u, 0.02, c - v), k.at(s + u, 0.02, c + v), k.at(s + u, 0.2, c + v), k.at(s - u, 0.2, c - v), rgb(fuel === GREEN ? 0xe6f59a : 0x86bcd8));
  }
}

function jerrycan(k: Kit, t: MeshBatch, col: number): void {
  const [hx, hz] = [0.17, 0.115], ring = (x: number, z: number, y: number, r: number): V3[] => k.round(x, z, r, 4).map(([a, b]) => k.at(a, y, b));
  const rings = [ring(hx - 0.015, hz - 0.015, 0, 0.035), ring(hx, hz, 0.02, 0.04), ring(hx, hz, 0.105, 0.04), ring(hx - 0.006, hz - 0.006, 0.113, 0.04), ring(hx, hz, 0.121, 0.04), ring(hx, hz, 0.33, 0.04), ring(hx - 0.008, hz - 0.008, 0.342, 0.04), ring(hx - 0.004, hz - 0.004, 0.355, 0.04), ring(hx - 0.045, hz - 0.03, 0.42, 0.04)];
  t.loft(rings, rgb(col));
  const top = rings[rings.length - 1], c = k.at(0, 0.42, 0);
  top.forEach((p, i) => t.triangle(p, top[(i + 1) % top.length], c, shade(col, 1.06)));
  // Cap at one end, the handle over the other.
  k.tube(t, [-0.085, 0.42, 0.02], [-0.085, 0.435, 0.02], 0.036, col, 12, 0.036, true);
  k.tube(t, [-0.085, 0.435, 0.02], [-0.085, 0.47, 0.02], 0.033, BLACK, 12, 0.031, true);
  k.hose(t, [[-0.03, 0.41, 0], [-0.015, 0.465, 0], [0.05, 0.478, 0], [0.105, 0.46, 0], [0.125, 0.4, 0]], 0.014, col, 4);
  // The star pressed into its sides.
  for (const turn of [0, Math.PI]) {
    const q = k.put(0, 0, turn);
    for (const [x, y] of [[-0.1, 0.16], [0.1, 0.16], [-0.1, 0.3], [0.1, 0.3]]) beam(q, t, [x * 0.3, 0.23 + (y - 0.23) * 0.3, hz + 0.001], [x, y, hz + 0.001], 0.012, 0.006, tone(col, 0.88), false);
  }
}
const tone = (c: number, k: number): number => [16, 8, 0].reduce((s, b) => s | (Math.min(255, Math.round(((c >> b) & 255) * k)) << b), 0);

/** Two chalk boards leaning on each other. */
function board(k: Kit, t: MeshBatch, art: MeshBatch): void {
  const [w, h, lean] = [0.21, 0.62, 0.15];
  for (const s of [1, -1]) {
    const q = k.put(0, 0, s > 0 ? 0 : Math.PI), at = (x: number, y: number, o = 0): V3 => [x, y, lean * (1 - y / h) + 0.012 + o];
    t.quad(q.at(...at(-w, 0.02)), q.at(...at(w, 0.02)), q.at(...at(w, h)), q.at(...at(-w, h)), rgb(0x2e3234));
    t.quad(q.at(...at(w, 0.02, -0.004)), q.at(...at(-w, 0.02, -0.004)), q.at(...at(-w, h, -0.004)), q.at(...at(w, h, -0.004)), rgb(DARK));
    art.quad(q.at(...at(-w, 0.03, 0.002)), q.at(...at(w, 0.03, 0.002)), q.at(...at(w, h - 0.01, 0.002)), q.at(...at(-w, h - 0.01, 0.002)), [1, 1, 1], uvOf('miniBoard'));
    for (const x of [-w, w]) beam(q, t, at(x, 0), at(x, h + 0.01), 0.032, 0.022, 0x9a6f48);
    beam(q, t, at(-w, 0.035), at(w, 0.035), 0.032, 0.022, 0x9a6f48);
    beam(q, t, at(-w, h), at(w, h), 0.032, 0.022, 0x9a6f48);
  }
}

function stool(k: Kit, t: MeshBatch): void {
  const R = 0xc4242a, h = 0.45;
  k.slab(t, k.round(0.145, 0.145, 0.05, 4), h - 0.045, h, R, 0xd0323a, 0x8f181d);
  k.tube(t, [0, h - 0.002, 0], [0, h + 0.002, 0], 0.03, 0xa81d23, 12, 0.03, true);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    beam(k, t, [x * 0.185, 0, z * 0.185], [x * 0.122, h - 0.03, z * 0.122], 0.05, 0.05, R, false);
    k.box(t, x * 0.19 - 0.032, x * 0.19 + 0.032, 0, 0.018, z * 0.19 - 0.032, z * 0.19 + 0.032, tone(R, 0.9));
  }
  for (const s of [-1, 1]) {
    beam(k, t, [-0.155, 0.2, s * 0.155], [0.155, 0.2, s * 0.155], 0.02, 0.035, tone(R, 0.92), false);
    beam(k, t, [s * 0.155, 0.2, -0.155], [s * 0.155, 0.2, 0.155], 0.02, 0.035, tone(R, 0.92), false);
  }
}

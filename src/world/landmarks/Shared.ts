// Parts that many places are put together from: towers, malls, classical
// fronts, minarets, market stalls, decks on pillars, groves and graves.

import { arch, disc, inset, range, rect, shadeHex, spread, type GlassLook, type Land, type P } from './Land';
import type { MaterialKey } from '../Materials';

export type V3 = [number, number, number];
export const WHITE = 0xf0f0ec, STEEL = 0xc9cdce, STONE = 0xb8b0a2, WOOD = 0x8a5f3c, PATH = 0xb9826a, TILE = 0xa8492f, GOLD = 0xd8a93c, DARK = 0x33383b;

// --- Towers and malls -------------------------------------------------------

export type Tower = GlassLook & { y0?: number; crown?: number; bands?: number; plant?: 'block' | 'inset' | 'none' };

/** A tower on its mapped outline and height, with a parapet and plant room. */
export function high(l: Land, name: string, h: number, o: Tower = {}): void {
  const r = l.ring(name), { y0 = 0, crown = 5, bands = 0, plant = 'block' } = o;
  l.tower(r, y0, h - crown, { floor: 4.6, bay: 4.6, ...o });
  l.walls(r, (w, n) => { w.box(0, n, h - crown, h - crown + 1.6, -0.5, 0.5, o.finCol ?? STEEL); for (let y = y0 + bands; bands && y < h - crown - 2; y += bands) w.box(0, n, y, y + 1.1, 0, 0.7, o.finCol ?? STEEL); }, 1.4);
  const [x, z] = middle(r), [a, b] = size(r);
  if (plant === 'block') l.block(x, z, a * 0.5, b * 0.5, h - crown, h, o.wall ?? 0x9aa3a7);
  if (plant === 'inset') l.prism(inset(r, Math.min(a, b) * 0.14), h - crown, h, o.wall ?? 0x9aa3a7);
}
/** Middle and size of an outline. */
export const middle = (r: P[]): P => { const [x, z] = [r.map((p) => p[0]), r.map((p) => p[1])]; return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...z) + Math.max(...z)) / 2]; };
export const size = (r: P[]): P => { const [x, z] = [r.map((p) => p[0]), r.map((p) => p[1])]; return [Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)]; };

/** A mall: glazed ground floor, plain walls above with bands, plant on the roof. */
export function podium(l: Land, r: P[], h: number, o: { wall?: number; band?: number; glass?: number; ground?: number; bands?: number[]; slits?: number } = {}): void {
  const { wall = 0xe3ded3, band = 0xf4f3ee, glass = 0x46606c, ground = 5.6, bands = [h - 1.4], slits = 0 } = o;
  l.prism(r, 0, h, wall, 'trim', 0xb4b3ad);
  l.walls(r, (w, n) => {
    if (n > 3) w.curtain(n, 0.4, ground - 0.5, { floor: ground, bay: 4.4, glass, high: 0.9 });
    w.box(-0.4, n + 0.4, ground - 0.4, ground + 0.5, -0.3, 1.3, band);
    for (const y of bands) w.box(-0.1, n + 0.1, y, y + 1.4, -0.4, 0.5, band);
    if (slits && n > 8) for (const x of spread(2.4, n - 2.4, Math.max(2, Math.round(n / slits)))) w.pane([[x - 0.35, ground + 2.2], [x + 0.35, ground + 2.2], [x + 0.35, h - 2.6], [x - 0.35, h - 2.6]], 0.05, glass, 4, null);
  }, 0.8);
  const [x, z] = middle(r), [a, b] = size(r);
  for (const [u, v] of [[-0.2, -0.16], [0.18, -0.2], [0.08, 0.14]]) l.block(x + a * u, z + b * v, 9, 6, h, h + 2.6, 0xa9acaa);
}

/** Coloured advertising panels, without any words on them. */
export function billboard(w: Land, x: number, y: number, a: number, b: number, z: number, i: number): void {
  const C = [[0xd8432f, 0xf4c84a], [0x2b6ca8, 0xe9eef0], [0x2f8f7a, 0xf0e2c0], [0x8a3f8f, 0xf2b8c6], [0x23282c, 0xe08a3a]][i % 5];
  w.box(x - a / 2, x + a / 2, y, y + b, z - 0.3, z, 0x33383b); w.box(x - a / 2 + 0.2, x + a / 2 - 0.2, y + 0.2, y + b - 0.2, z, z + 0.05, C[0]);
  w.plate(disc(Math.min(a, b) * 0.3, 20).map(([u, v]): P => [x + u + a * 0.12, y + b / 2 + v]), z + 0.05, z + 0.08, C[1]);
}


// --- Greens -----------------------------------------------------------------

/** Trees strewn over an outline, keeping off the given circles. */
export function grove(l: Land, r: P[], step: number, off: Array<[number, number, number]>, keys: Array<'treeWide' | 'treeRound' | 'treeTall' | 'palm'> = ['treeWide', 'treeRound'], scale = 1.5): void {
  const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
  const inside = (x: number, z: number) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) {
    const [a, b] = [x + (l.rnd() - 0.5) * step * 0.7, z + (l.rnd() - 0.5) * step * 0.7];
    if ([[-2, 0], [2, 0], [0, -2], [0, 2]].every(([u, v]) => inside(a + u, b + v)) && !off.some(([u, v, q]) => Math.hypot(a - u, b - v) < q)) l.trees([[a, b]], keys[Math.floor(l.rnd() * keys.length)], scale);
  }
}
export function bench(l: Land, x: number, z: number, yaw = 0): void { l.prop('bench', x, z, 0.5, 1, yaw); }
/** Open shelter with a hipped roof. */
export function gazebo(l: Land, x: number, z: number, r: number, col = 0x9c4f33, h = 2.9): void {
  l.lathe(x, z, [[r, 0], [r, 0.3], [0.1, 0.3]], STONE, { seg: 8, flat: true });
  for (const i of range(6)) { const a = (i / 6) * Math.PI * 2; l.tube([x + Math.sin(a) * r * 0.84, 0.3, z + Math.cos(a) * r * 0.84], [x + Math.sin(a) * r * 0.84, h, z + Math.cos(a) * r * 0.84], 0.1, WOOD); }
  l.lathe(x, z, [[r * 1.15, h - 0.1], [r * 0.4, h + r * 0.42], [0.05, h + r * 0.72]], col, { seg: 8, flat: true });
}

/** Is this spot inside the outline? */
export function within(r: P[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
/** An outline drawn in toward its middle, for paths and ponds that follow the edge of a park. */
export const shrink = (r: P[], k: number, [x, z] = middle(r)): P[] => r.map(([a, b]) => [x + (a - x) * k, z + (b - z) * k]);
/** A tree in full flower. */
export function bloom(l: Land, x: number, z: number, col: number, h = 6): void {
  l.line([[x, 0, z], [x + 0.15, h * 0.35, z], [x - 0.1, h * 0.6, z + 0.1]], h * 0.03, 0x6f5a45, 7);
  for (const i of range(9)) { const a = i * 2.4, q = i ? h * 0.27 : 0; l.ball(x + Math.sin(a) * q, h * (0.72 + (i % 3) * 0.09), z + Math.cos(a) * q, h * 0.2, shadeHex(col, 0.86 + (i % 4) * 0.07), h * 0.13, h * 0.2, 8); }
}
/** Round pool with a ring of jets toward the middle. */
export function fountain(l: Land, x: number, z: number, r: number, n = 12, h = 2.4): void {
  const f = l.sub(x, z); f.pool(disc(r, 32), STONE, 0.6, 0.5, 0x4f8d8a);
  for (const i of range(n)) { const a = (i / n) * Math.PI * 2; f.jet(Math.sin(a) * r * 0.88, Math.cos(a) * r * 0.88, -Math.sin(a) * r * 0.6, -Math.cos(a) * r * 0.6, h, 0.4, 0.05); }
  f.lathe(0, 0, [[r * 0.2, 0.3], [r * 0.08, 1], [r * 0.24, 1.3], [r * 0.2, 1.3]], STONE, { seg: 16 }); f.jet(0, 0, 0.2, 0, h * 1.7, 1.2, 0.09);
}
/** A slide tower, swings and a climbing frame on soft ground. */
export function playground(l: Land, x: number, z: number, r = 9, yaw = 0): void {
  const p = l.sub(x, z, yaw); p.flat(disc(r, 28), 0.09, 0xd98a4a, 'paint'); p.flat(disc(r * 0.6, 24, r * 0.2, 0), 0.12, 0x4d9a8f, 'paint');
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.tube([a - 3, 0, b], [a - 3, 3.4, b], 0.09, 0xc8452c);
  p.box(-4.1, -1.9, 1.5, 1.65, -1.1, 1.1, 0x3f6fb0); p.tier(-3, 0, 1.5, 1.5, 3.3, 0.05, 0.05, 4.4, 0xe0b23a, 'trim');
  p.sweep([[[-3.4, 1.65, 1.1], [-2.6, 1.65, 1.1], [-2.6, 1.5, 1.1], [-3.4, 1.5, 1.1]], [[-3.4, 0.25, 4], [-2.6, 0.25, 4], [-2.6, 0.1, 4], [-3.4, 0.1, 4]]].reverse() as V3[][], 0xe0b23a);
  for (const a of [1, 5]) for (const b of [-1, 1]) p.tube([a, 0, b - 2], [a, 2.5, -2], 0.06, 0x3f8f5a); p.tube([1, 2.5, -2], [5, 2.5, -2], 0.06, 0x3f8f5a);
  for (const a of [2.2, 3.8]) { for (const b of [-0.22, 0.22]) p.tube([a + b, 2.5, -2], [a + b, 0.6, -2], 0.02, DARK, 0.02, 4); p.box(a - 0.26, a + 0.26, 0.55, 0.62, -2.15, -1.85, 0xc8452c); }
  p.lathe(3, 3, [[1.7, 0.1], [1.2, 1.1], [0.05, 1.7]], 0x3f6fb0, { seg: 6, flat: true });
}
/** A painted games court with two hoops. */
export function court(l: Land, x: number, z: number, w = 15, d = 28, col = 0x3f7f5a, yaw = 0): void {
  const c = l.sub(x, z, yaw), [a, b] = [w / 2, d / 2], L = 0xf2f2ee; c.flat(rect(-a - 1.5, a + 1.5, -b - 1.5, b + 1.5), 0.08, 0x9a4a38, 'paint'); c.flat(rect(-a, a, -b, b), 0.11, col, 'paint');
  for (const [p, q, r, s] of [[-a, a, -b, -b + 0.12], [-a, a, b - 0.12, b], [-a, a, -0.06, 0.06], [-a, -a + 0.12, -b, b], [a - 0.12, a, -b, b], [-2.4, 2.4, b - 5.8, b - 5.68], [-2.4, 2.4, -b + 5.68, -b + 5.8]]) c.flat(rect(p, q, r, s), 0.14, L, 'paint');
  for (const s of [-1, 1]) { c.tube([0, 0, s * (b + 0.7)], [0, 3.6, s * (b + 0.4)], 0.09, 0x3a5f8f); c.box(-0.9, 0.9, 2.9, 4, s * (b - 0.2) - 0.05, s * (b - 0.2) + 0.05, WHITE); c.lathe(0, s * (b - 0.55), [[0.24, 3.05], [0.24, 3.1]], 0xd8562f, { seg: 10 }); }
}
/** Rows of graves under grass, each with its headstone; some have a cross or a tiled border. */
export function graves(l: Land, r: P[], step: P, off: Array<[number, number, number]>, most = 900): void {
  const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]); let n = 0;
  for (let z = Math.min(...zs) + 3; z < Math.max(...zs) && n < most; z += step[1]) for (let x = Math.min(...xs) + 3; x < Math.max(...xs) && n < most; x += step[0]) {
    if (!within(r, x, z) || !within(r, x + 1.4, z + 2) || off.some(([a, b, q]) => Math.hypot(x - a, z - b) < q) || l.rnd() < 0.12) continue;
    const k = Math.floor(l.rnd() * 6), c = [0x3a3d40, 0x8f918e, 0xd9d6cc, 0x55585a, 0x6f8f6a, 0xb9b2a4][k]; n++;
    if (k < 3) l.box(x - 0.55, x + 0.55, 0, 0.32, z - 1.1, z + 1.1, c); else l.tier(x, z, 0.62, 1.15, 0, 0.3, 0.8, 0.42, 0x6f9a4f, 'trim');
    l.box(x - 0.32, x + 0.32, 0.3, 1.05, z - 1.12, z - 0.98, c, 'trim', true);
    if (k === 5) l.box(x - 0.05, x + 0.05, 0.9, 1.7, z - 1.1, z - 1, WHITE, 'trim', true);
  }
}

// --- Fronts -----------------------------------------------------------------

export interface Front {
  y0?: number; wall?: number; trim?: number; floors?: number;
  /** From one window to the next, and the window itself. */
  gap?: number; w?: number; tall?: number; round?: boolean; shutters?: number; glass?: number; frame?: number; bars?: number;
  foot?: number; cornice?: number; parapet?: number; top?: number; key?: MaterialKey; least?: number;
  /** Flat pillars between the windows. */
  piers?: number;
}
/** Walls with rows of windows, a stone foot, bands between the storeys and a cornice. */
export function front(l: Land, r: P[], h: number, o: Front = {}): void {
  const { y0 = 0, wall = 0xf1ede2, trim = WHITE, floors = 1, gap = 4, w = 1.3, tall = 0.6, foot = 0.7, cornice = 0.5, parapet = 0, key = 'plaster', least = 3, piers = 0 } = o, f = (h - (y0 ? 0 : foot)) / floors;
  l.prism(r, y0, y0 + h, wall, key, o.top ?? 0xa9a8a2, 'trim');
  l.walls(r, (q, n) => {
    const b = y0 + (y0 ? 0 : foot);
    if (foot && !y0) q.box(-0.12, n + 0.12, 0, foot, -0.2, 0.14, shadeHex(trim, 0.8));
    if (n > least) for (const x of spread(Math.min(gap * 0.6, n / 2), Math.max(n - gap * 0.6, n / 2), Math.max(1, Math.round((n - gap * 0.2) / gap)))) for (const j of range(floors)) q.win(x, b + j * f + f * (1 - tall) * 0.45, Math.min(w, n * 0.4), f * tall, { round: o.round, shutters: o.shutters, glass: o.glass, frame: o.frame ?? trim, bars: o.bars });
    if (piers && n > least) for (const x of spread(0, n, Math.max(2, Math.round(n / gap) + 1))) q.box(x - piers / 2, x + piers / 2, y0, y0 + h, 0, piers * 0.6, trim);
    for (const j of range(floors - 1)) q.box(-0.1, n + 0.1, b + (j + 1) * f - 0.12, b + (j + 1) * f + 0.12, 0, 0.18, trim);
    if (cornice) { q.box(-cornice * 0.7, n + cornice * 0.7, y0 + h - 0.25, y0 + h + cornice * 0.5, -0.4, cornice, trim); q.box(-cornice * 0.35, n + cornice * 0.35, y0 + h - 0.6, y0 + h - 0.25, 0, cornice * 0.5, trim); }
    if (parapet) q.box(-0.05, n + 0.05, y0 + h, y0 + h + parapet, -0.35, 0.05, trim);
  }, 0.6);
}
/** The same outline with whatever stands in front of `z` taken off: room for an open portico there. */
export function cut(r: P[], z: number): P[] {
  const c = r.map(([x, q]): P => [x, Math.min(q, z)]), d = c.filter((p, i) => { const q = c[(i + 1) % c.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
  return d.filter((p, i) => { const [a, b] = [d[(i + d.length - 1) % d.length], d[(i + 1) % d.length]]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 0.02; });
}
/** Open porch on columns: floor, columns, beam and, if wanted, a pediment. */
export function portico(l: Land, x0: number, x1: number, z0: number, z1: number, h: number, n: number, o: { r?: number; col?: number; rise?: number; base?: number; square?: boolean } = {}): void {
  const { r = 0.5, col = WHITE, rise = 0, base = 0.8 } = o;
  l.box(x0, x1, 0, base, z0, z1, 0xcac4b6); l.steps(x0 + 1, x1 - 1, z1, z1 + base * 1.8, base, 0xd3cdc0);
  for (const x of spread(x0 + r * 1.5, x1 - r * 1.5, n)) l.column(x, z1 - r * 1.6, r, base, h, col, { square: o.square });
  l.box(x0 - 0.2, x1 + 0.2, h, h + 1.3, z0, z1 + 0.1, col); l.box(x0 - 0.5, x1 + 0.5, h + 1.2, h + 1.6, z0, z1 + 0.5, col);
  if (rise) { l.pediment(x0 - 0.3, x1 + 0.3, h + 1.6, rise, z1 - 0.5, z1 + 0.4, col); l.gable(x0 - 0.2, x1 + 0.2, z0, z1, h + 1.6, rise, TILE, { alongZ: true, over: 0, wall: null }); }
}

// --- Worship ----------------------------------------------------------------

/** A swelling dome on a drum, with its spike and crescent. */
export function onion(l: Land, x: number, z: number, y: number, r: number, col: number, o: { drum?: number; tip?: number; high?: number } = {}): void {
  const { drum = r * 0.4, tip = GOLD, high: h = r * 1.5 } = o;
  if (drum) l.lathe(x, z, [[r * 0.95, y], [r * 0.95, y + drum * 0.9], [r * 1.05, y + drum]], WHITE, { seg: 24 });
  l.lathe(x, z, ([[0.94, 0], [1.05, 0.14], [1.07, 0.3], [0.98, 0.48], [0.78, 0.66], [0.48, 0.82], [0.2, 0.93], [0.04, 1]] as P[]).map(([a, b]): P => [a * r, y + drum + b * h]), col, { seg: 28, soft: true });
  const t = y + drum + h; l.tube([x, t - 0.1, z], [x, t + r * 0.5, z], r * 0.035 + 0.03, tip, 0.02, 6); l.ball(x, t + r * 0.16, z, r * 0.07 + 0.04, tip);
  l.lathe(x, z, [[0.02, t + r * 0.5], [r * 0.1 + 0.04, t + r * 0.56], [0.02, t + r * 0.64]], tip, { seg: 8 });
}
/** A minaret: shaft in stages, galleries, and a small dome or a pointed cap. */
export function minaret(l: Land, x: number, z: number, h: number, r: number, col: number, o: { cap?: number; seg?: number; stages?: number; spike?: boolean; band?: number } = {}): void {
  const { cap = col, seg = 8, stages = 3, band = shadeHex(col, 0.84) } = o, top = h * (o.spike ? 0.7 : 0.84); l.lathe(x, z, [[r * 1.5, 0], [r * 1.5, r * 1.4], [r * 1.15, r * 1.8]], col, { seg, flat: true });
  for (const i of range(stages)) {
    const [a, b, q, s] = [r * 1.8 * (i ? 0 : 1) + (top * i) / stages, (top * (i + 1)) / stages, r * (1 - i * 0.12), r * (1 - (i + 1) * 0.12)];
    l.lathe(x, z, [[q, a], [s, b - r * 0.7], [s * 1.55, b - r * 0.2], [s * 1.55, b]], col, { seg, flat: true }); l.lathe(x, z, [[s * 1.6, b], [s * 1.6, b + r * 0.5], [s * 1.5, b + r * 0.5]], band, { seg, flat: true });
    for (const k of range(4)) l.sub(x, z, (k * Math.PI) / 2).pane(arch(0, r * 0.5, a + (b - a) * 0.4, a + (b - a) * 0.6, r * 0.4), q * 0.95, 0x3a4144, 0, null);
  }
  if (o.spike) l.lathe(x, z, [[r * 0.75, top], [r * 0.6, top + h * 0.05], [r * 0.04, h]], cap, { seg }); else onion(l, x, z, top, r * 0.75, cap, { drum: r });
}
/** A Latin cross standing on y. */
export function cross(l: Land, x: number, y: number, z: number, h: number, col = WHITE): void { const t = h * 0.045 + 0.02; l.box(x - t, x + t, y, y + h, z - t, z + t, col); l.box(x - h * 0.3, x + h * 0.3, y + h * 0.62, y + h * 0.62 + t * 2, z - t, z + t, col); }

// --- Markets ----------------------------------------------------------------

const CLOTH = [0x2f6fae, 0xd8432f, 0xe0a62e, 0x2f8f5a, 0x7a4f9a, 0xe8e4da], GOODS = [0xd8432f, 0xe8b23a, 0x5f9a3f, 0xe07a2c, 0xf0e6cf, 0x8a4a78];
/** A stall under a sloping cloth, its table heaped with goods. Its open side looks to +z. */
export function stall(l: Land, x: number, z: number, yaw: number, i: number, w = 3, kind: 'food' | 'fruit' | 'flower' | 'old' = 'food'): void {
  const s = l.sub(x, z, yaw), a = w / 2, c = CLOTH[i % CLOTH.length];
  for (const q of [-a, a]) { s.tube([q, 0, 0.9], [q, 2.15, 0.9], 0.04, STEEL, 0.04, 5); s.tube([q, 0, -0.9], [q, 2.75, -0.9], 0.04, STEEL, 0.04, 5); }
  skin(s, (u, v) => [-a - 0.25 + u * (w + 0.5), 2.1 + v * 0.7 - Math.sin(u * Math.PI * 3) ** 2 * 0.05, 1.3 - v * 2.3], 6, 1, 0.05, c); s.box(-a - 0.25, a + 0.25, 1.85, 2.1, 1.28, 1.31, shadeHex(c, 0.82));
  s.box(-a + 0.1, a - 0.1, 0, 0.8, -0.1, 0.8, kind === 'old' ? 0x6a4a35 : 0xcfc8ba); s.box(-a + 0.05, a - 0.05, 0.8, 0.86, -0.15, 0.85, 0xe5e0d4);
  for (const k of range(Math.round(w * 1.7))) {
    const p = -a + 0.35 + (k * (w - 0.7)) / Math.max(1, Math.round(w * 1.7) - 1), g = GOODS[(k + i) % 6];
    if (kind === 'flower') for (const e of range(4)) { s.lathe(p, 0.25 + (e % 2) * 0.35, [[0.1, 0.86], [0.14, 1.12]], 0x4a6a55, { seg: 6 }); s.ball(p + (e - 1.5) * 0.09, 1.25 + (e % 2) * 0.12, 0.25 + (e % 2) * 0.35, 0.13, [0xe0567a, 0xf4f0ea, 0xf0c23a, 0xd8432f, 0xa85fb0][(k + e + i) % 5], 0.11, 0.13, 6); }
    else if (kind === 'old') s.lathe(p, 0.35, ([[0.1, 0.86], [0.17, 1.02], [0.06, 1.2], [0.1, 1.28]] as P[]).map(([r, y]): P => [r, 0.86 + (y - 0.86) * (1 + (k % 3) * 0.4)]), [0xb7863a, 0x3f6a8f, 0xe5e0d4, 0x6a4a35][k % 4], { seg: 8 });
    else if (kind === 'fruit') { s.box(p - 0.24, p + 0.24, 0.86, 0.98, 0, 0.7, WOOD); s.ball(p, 0.98, 0.35, 0.22, g, 0.16, 0.32, 7); }
    else { s.box(p - 0.18, p + 0.18, 0.86, 1.0 + (k % 2) * 0.12, 0.1, 0.6, k % 3 ? g : STEEL); }
  }
}
/** Rows of stalls facing each other over a walk. */
export function bazaar(l: Land, x0: number, x1: number, z: number, wide: number, n: number, kind: 'food' | 'fruit' | 'flower' | 'old' = 'food'): void {
  for (const [i, x] of spread(x0, x1, n).entries()) for (const s of [-1, 1]) stall(l, x, z + s * (wide / 2 + 1), s > 0 ? Math.PI : 0, i * 2 + (s > 0 ? 1 : 0), Math.min(3, (x1 - x0) / n), kind);
}
/** Open hall on posts under a steel roof with a raised ridge that lets the heat out. */
export function shed(l: Land, x0: number, x1: number, z0: number, z1: number, h: number, rise: number, col: number, o: { alongZ?: boolean; post?: number; step?: number } = {}): void {
  if (o.alongZ) return shed(l.sub((x0 + x1) / 2, (z0 + z1) / 2, Math.PI / 2), -(z1 - z0) / 2, (z1 - z0) / 2, -(x1 - x0) / 2, (x1 - x0) / 2, h, rise, col, { ...o, alongZ: false });
  const { post = 0x8f9699, step = 7 } = o, m = (z0 + z1) / 2, d = (z1 - z0) / 2; l.flat(rect(x0, x1, z0, z1), 0.1, 0xb9b5ab, 'concrete');
  for (const x of spread(x0 + 0.4, x1 - 0.4, Math.max(2, Math.round((x1 - x0) / step)))) { for (const z of [z0 + 0.4, z1 - 0.4]) l.block(x, z, 0.35, 0.35, 0, h, post); l.line([[x, h, z0], [x, h + rise * 0.92, m], [x, h, z1]], 0.1, post, 4); l.tube([x, h, z0], [x, h, z1], 0.08, post, 0.08, 4); }
  l.gable(x0, x1, z0, z1, h, rise, col, { key: 'metal', wall: null, over: 1.2 }); l.gable(x0 + 1, x1 - 1, m - d * 0.22, m + d * 0.22, h + rise * 0.98, rise * 0.24, col, { key: 'metal', wall: null, over: 0.4 });
}

// --- Decks, roofs that bend -------------------------------------------------

/** A curved sheet of some thickness: u runs left to right, v from front to back. */
export function skin(l: Land, f: (u: number, v: number) => V3, nu: number, nv: number, thick: number, col: number, key: MaterialKey = 'trim', edge: number | null = null): void {
  const R = range(nv + 1).map((j) => { const t = range(nu + 1).map((i) => f(i / nu, j / nv)); return [...t, ...t.slice().reverse().map(([x, y, z]): V3 => [x, y - thick, z])]; });
  l.sweep(R, col, key, false); if (edge !== null) for (const v of [0, 1]) l.line(range(nu + 1).map((i): V3 => { const [x, y, z] = f(i / nu, v); return [x, y - thick / 2, z]; }), thick * 0.6 + 0.04, edge, 5);
}
/** Points along a line at even steps, with the direction square to it. */
export function along(pts: P[], step: number): Array<{ p: P; n: P; d: number }> {
  const out: Array<{ p: P; n: P; d: number }> = []; let run = 0, next = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.01) continue; const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    for (; next <= run + len + 1e-6; next += step) out.push({ p: [a[0] + ux * (next - run), a[1] + uz * (next - run)], n: [uz, -ux], d: next });
    run += len;
  }
  const [a, b] = pts.slice(-2), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (run - (out[out.length - 1]?.d ?? 0) > step * 0.3) out.push({ p: b, n: [(b[1] - a[1]) / len, -(b[0] - a[0]) / len], d: run });
  return out.map((q, i) => { const [s, t] = [out[Math.max(0, i - 1)].p, out[Math.min(out.length - 1, i + 1)].p], k = Math.hypot(t[0] - s[0], t[1] - s[1]) || 1; return { ...q, n: [(t[1] - s[1]) / k, -(t[0] - s[0]) / k] as P }; });
}
/** A bridge deck along a line: `y(d)` is its height, `d` metres from the start. */
export function deck(l: Land, pts: P[], w: number, y: (d: number) => number, thick: number, col: number, o: { step?: number; wall?: number; wallCol?: number; top?: number } = {}): Array<{ p: P; n: P; d: number }> {
  const c = along(pts, o.step ?? 6), h = w / 2, sec = (a: number, b: number, lo: number, hi: number) => c.map(({ p, n, d }): V3[] => { const q = (s: number, e: number): V3 => [p[0] + n[0] * s, y(d) + e, p[1] + n[1] * s]; return [q(a, hi), q(b, hi), q(b, lo), q(a, lo)]; }).reverse();
  l.sweep(sec(-h, h, -thick, 0), col); if (o.top !== undefined) l.sweep(sec(-h + 0.5, h - 0.5, -0.1, 0.04), o.top, 'trim', false);
  if (o.wall) for (const s of [-1, 1]) l.sweep(sec(s * h - 0.15, s * h + 0.15, -0.3, o.wall), o.wallCol ?? col, 'trim');
  return c;
}
/** A measured line as it runs on the map: outlines are turned round, lines must not be. */
export const track = (l: Land, name: string): P[] => { const f = l.m.rings[name]; return range(f.length / 2).map((i): P => [f[i * 2], f[i * 2 + 1]]); };

// Museums and galleries, those in Taman Mini among them.

import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';
import { bench, bloom, cut, DARK, fountain, front, gazebo, GOLD, graves, middle, portico, size, STONE, TILE, WHITE, WOOD, type V3 } from './Shared';

const BRICK = 0xb5583a, BALI = 0x8f8a80;

/** A Balinese split gate; `h` metres tall. */
function candi(l: Land, x: number, z: number, h: number, gap = 1.3): void {
  for (const s of [-1, 1]) { const g = l.sub(x, z); for (const [i, [w, a, b]] of ([[0.62, 0, 0.12], [0.5, 0.12, 0.42], [0.58, 0.42, 0.5], [0.4, 0.5, 0.66], [0.46, 0.66, 0.71], [0.26, 0.71, 0.84], [0.12, 0.84, 1]] as const).entries()) { g.box(s > 0 ? gap : -gap - w * h * 0.6, s > 0 ? gap + w * h * 0.6 : -gap, a * h, b * h, -w * h * 0.24, w * h * 0.24, i % 2 ? BRICK : BALI); if (i % 2 === 0 && i < 6) g.ball(s * (gap + w * h * 0.6), b * h, 0, h * 0.045, BALI); } }
}
/** Tiered roof of dark palm fibre, as over a Balinese shrine. */
function meru(l: Land, x: number, z: number, a: number, d: number, y: number, n: number, rise: number, col = 0x4a3d36): number {
  let t = y; for (const i of range(n)) { const k = 1 - i * (0.62 / Math.max(1, n)); l.box(x - a * k * 0.6, x + a * k * 0.6, t - 0.4, t + 0.6, z - d * k * 0.6, z + d * k * 0.6, i ? BRICK : BALI); l.tier(x, z, a * k, d * k, t + 0.3, a * k * (i < n - 1 ? 0.5 : 0.04), d * k * (i < n - 1 ? 0.5 : 0.04), t + rise * k, col); t += rise * k * 0.92; }
  l.lathe(x, z, [[0.3, t], [0.12, t + 0.9], [0.02, t + 1.5]], GOLD, { seg: 8 }); return t;
}

/** Museum Indonesia: three storeys of Balinese brick and carved stone behind its split gate. */
export function museumindonesia(l: Land): void {
  const r = l.ring(), D = 0x54463d; l.pool(rect(-33, 33, -24, 24), BALI, 0.5, 0.8, 0x4f7f78); l.prism(r, 0, 3.4, BALI, 'trim', 0xa9a294); l.prism(inset(r, 1.4), 3.4, 8.2, BRICK, 'plaster');
  l.walls(inset(r, 1.4), (w, n) => { for (const x of spread(0, n, Math.max(2, Math.round(n / 4.4)))) { w.box(x - 0.5, x + 0.5, 3.4, 8.2, -0.2, 0.55, BALI); w.lathe(x, 0.5, [[0.5, 7.4], [0.75, 7.9], [0.4, 8.3]], BALI, { seg: 6, flat: true }); } for (const x of spread(2.2, n - 2.2, Math.max(1, Math.round(n / 4.4) - 1))) w.win(x, 4.6, 1.5, 2.2, { frame: 0x8a6a3a, glass: 0x3a3026, bars: 4 }); w.box(-0.6, n + 0.6, 3.2, 3.7, 0, 1.4, 0xa9a294); w.rail([[0, 1.2], [n, 1.2]], 3.6, 0.8, BRICK, { step: 0.5 }); });
  l.tier(0, 0, 30.5, 14.6, 8.4, 20, 8, 11, D); l.tier(0, 0, 14, 21, 8.8, 9, 14, 11.2, D); l.box(-15, 15, 10.6, 14, -6.4, 6.4, BRICK); l.walls(rect(-15, 15, -6.4, 6.4), (w, n) => { for (const x of spread(1.6, n - 1.6, Math.round(n / 3))) w.win(x, 11.3, 1.4, 1.9, { frame: 0x8a6a3a, glass: 0x3a3026 }); }); l.tier(0, 0, 18.6, 9.4, 14, 7, 4, 16.6, D); meru(l, 0, 0, 7, 5.4, 16.8, 2, 3.4, D);
  for (const [x, z] of [[-25, -11], [25, -11], [-25, 11], [25, 11]]) { l.box(x - 1.6, x + 1.6, 8, 11.6, z - 1.6, z + 1.6, BALI); l.tier(x, z, 2.6, 2.6, 11.6, 0.1, 0.1, 14, D); }
  l.box(-3, 3, 0, 0.8, 19, 32, 0xa9a294); l.steps(-4, 4, 19, 23, 3.4, 0xb9b2a4, 14); candi(l, 0, 34, 9.5, 1.6); for (const s of [-1, 1]) { l.box(s > 0 ? 7.6 : -30, s > 0 ? 30 : -7.6, 0, 2, 33.6, 34.4, BRICK); l.box(s > 0 ? 7.6 : -30, s > 0 ? 30 : -7.6, 2, 2.3, 33.4, 34.6, BALI); l.figure(s * 9, 36.5, 1, 2.6, BALI, { coat: true }); l.block(s * 9, 36.5, 1.4, 1.4, 0, 1, BRICK); }
  l.trees([[-26, 30], [26, 30]], 'palm', 1.5);
}

/** Museum Prangko: Balinese pavilions round a globe with a dove. */
export function prangko(l: Land): void {
  const D = 0x9c4f33; for (const n of ['west', 'east']) { const r = l.ring(n), [m, q] = [middle(r), size(r)]; front(l, r, 4.6, { wall: 0xe9dcc6, trim: BALI, gap: 3.4, w: 1.3, glass: 0x3a3a36, frame: 0x8a6a3a }); l.tier(m[0], m[1], q[0] / 2 + 1, q[1] / 2 + 1, 4.8, 0.2, q[1] * 0.2, 9, D); }
  const r = l.ring(); l.prism(r, 0, 1.2, BALI, 'trim', 0xb9b2a4); const b = rect(-24, 24, -34, 14); front(l, b, 5, { y0: 1.2, wall: 0xe9dcc6, trim: BRICK, gap: 4, w: 1.6, glass: 0x3a3a36, frame: 0x8a6a3a, piers: 0.5 }); l.tier(0, -10, 26, 26, 6.4, 13, 13, 11, D); l.box(-11, 11, 10.6, 13, -21, 1, 0xe9dcc6); l.tier(0, -10, 14, 14, 13, 0.2, 0.2, 20.5, D); l.lathe(0, -10, [[0.6, 20], [0.2, 21.6], [0.02, 22.6]], GOLD, { seg: 8 });
  for (const x of [-8, -2.7, 2.7, 8]) l.column(x, 31, 0.32, 1.2, 5, BRICK); l.tier(0, 24, 10.6, 10.4, 5, 0.3, 4, 9.4, D); l.steps(-6, 6, 34, 36, 1.2, 0xb9b2a4);
  const g = l.sub(0, 44); g.block(0, 0, 3.4, 3.4, 0, 1.6, BALI); g.ball(0, 3.4, 0, 1.8, 0x3f7fae, 1.8, 1.8, 20); for (const [x, y, z] of [[0.5, 4, 1.5], [-0.9, 3.2, 1.4], [1.3, 2.7, 1]]) g.ball(x, y, z, 0.7, 0x5f9a4f, 0.5, 0.35, 8); g.ball(0, 5.5, 0, 0.4, WHITE, 0.3, 0.6, 8); for (const s of [-1, 1]) g.sweep([[[0, 5.4, -0.3], [0, 5.4, 0.3], [0, 5.55, 0.3], [0, 5.55, -0.3]], [[s * 1.6, 6.5, -0.2], [s * 1.6, 6.5, 0.1], [s * 1.6, 6.58, 0.1], [s * 1.6, 6.58, -0.2]]].map((e) => e as V3[]), WHITE); candi(l, 0, 52, 6, 1.4);
}

/** Museum Transportasi: white slanting pavilions hung from blue masts. */
export function transportasi(l: Land): void {
  const B = 0x2f62a8, r = l.ring(); l.prism(r, 0, 1, 0xb9b5ab, 'trim', 0xc9c4b6);
  const pav = (x0: number, x1: number, z0: number, z1: number, mast: number) => {
    const [x, z, a, d] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2], g = l.sub(x, z), oct = (k: number): P[] => [[-a * k, -d * k * 0.55], [-a * k * 0.55, -d * k], [a * k * 0.55, -d * k], [a * k, -d * k * 0.55], [a * k, d * k * 0.55], [a * k * 0.55, d * k], [-a * k * 0.55, d * k], [-a * k, d * k * 0.55]];
    g.prism(oct(0.84), 1, 5, 0x5a7078); g.walls(oct(0.84), (w, n) => w.curtain(n, 1.2, 4.9, { floor: 3.6, bay: 2, glass: 0x3f6070 })); const ring = (k: number, y: number): V3[] => oct(k).reverse().map(([p, q]): V3 => [p, y, q]);
    g.sweep([ring(1.04, 4.4), ring(1.02, 5), ring(0.6, 9.4), ring(0.58, 9.8)], 0xe9ecec); g.walls(oct(1.04), (w, n) => w.box(-0.1, n + 0.1, 4.3, 4.9, -0.2, 0.15, B)); g.walls(oct(0.82), (w, n) => { if (n > 6) { for (const p of spread(1, n - 1, 5)) w.sweep([[[p - 0.6, 6.6, 0.12], [p + 0.6, 6.6, 0.12], [p + 0.6, 6.6, 0], [p - 0.6, 6.6, 0]], [[p - 0.55, 8, -1.7], [p + 0.55, 8, -1.7], [p + 0.55, 8, -1.9], [p - 0.55, 8, -1.9]]] as V3[][], 0x3f5f78); } });
    if (mast) { for (const u of [-1, 1]) for (const v of [-1, 1]) { g.tube([u * 3, 9.6, v * 3], [u * 3, 9.6 + mast, v * 3], 0.3, B); for (const k of [0.62, 1]) { g.tube([u * 3, 9.6 + mast * k, v * 3], [-u * 3, 9.6 + mast * k, v * 3], 0.14, B); g.tube([u * 3, 9.6 + mast * k, v * 3], [u * 3, 9.6 + mast * k, -v * 3], 0.14, B); } g.tube([u * 3, 9.4 + mast, v * 3], [u * a * 0.98, 5, v * d * 0.6], 0.07, B, 0.07, 4); } }
  };
  pav(-62, -29, 4, 37, 0); pav(-33, 2, -27, 7, 9); pav(-2, 32, 4, 37, 0); pav(28, 62, -28, 6, 9); const o = l.ring('hall'), [m, q] = [middle(o), size(o)]; pav(m[0] - q[0] / 2, m[0] + q[0] / 2, m[1] - q[1] / 2, m[1] + q[1] / 2, 6);
  // An old steam engine and a coach out in front.
  const t = l.sub(38, 22); for (const z of [-0.7, 0.7]) t.box(-4, 20, 0.08, 0.16, z - 0.05, z + 0.05, 0x5a5552); t.tube([0, 1.7, 0], [6, 1.7, 0], 0.85, 0x26292c, 0.85, 14); t.box(6, 8.6, 0.7, 3.4, -1.2, 1.2, 0x26292c); t.box(5.8, 8.9, 3.4, 3.6, -1.4, 1.4, 0x26292c); t.lathe(0.9, 0, [[0.2, 2.4], [0.22, 3.2], [0.36, 3.6]], 0x26292c, { seg: 10 }); for (const x of [1, 2.6, 4.2, 7.4]) for (const z of [-0.8, 0.8]) t.sub(x, z).plate(disc(0.55, 14).map(([a, b]): P => [a, b + 0.68]), -0.08, 0.08, 0xa8322a); t.box(10, 19, 0.8, 3.2, -1.3, 1.3, 0x3f6a4a); t.box(9.8, 19.2, 3.2, 3.5, -1.4, 1.4, 0x9a9d9a); for (const x of spread(11, 18, 6)) for (const s of [0, Math.PI]) t.sub(x, 0, s).pane([[-0.45, 1.8], [0.45, 1.8], [0.45, 2.7], [-0.45, 2.7]], 1.3, 0x3a4a50, 0, null);
}

/** Museum Listrik dan Energi Baru: a glass dome ringed by an atom's orbits. */
export function listrik(l: Land): void {
  const r = l.ring(), W = 0xe9ebea; l.prism(r, 0, 5.4, W, 'trim', 0xc3c7c6); l.walls(r, (w, n) => { if (n > 3) w.curtain(n, 0.6, 4.4, { floor: 3.8, bay: 2.6, glass: 0x3f6f86 }); w.box(-0.1, n + 0.1, 4.7, 5.9, -0.3, 0.5, 0x2f6fae); }, 0.5);
  l.lathe(-3, -17, [[19, 5.4], [19, 8]], W, { seg: 36 }); l.dome(-3, -17, 8, 18.6, 0x4a8aa6, 13); for (const i of range(18)) { const a = (i / 18) * 6.283; l.line(range(7).map((k): V3 => { const b = (k / 6) * 1.5; return [-3 + Math.sin(a) * Math.cos(b) * 18.8, 8 + Math.sin(b) * 13.1, -17 + Math.cos(a) * Math.cos(b) * 18.8]; }), 0.14, W, 4); } for (const b of [0.4, 0.8, 1.15]) l.line(range(29).map((i): V3 => [-3 + Math.sin(i * 0.2244) * Math.cos(b) * 18.8, 8 + Math.sin(b) * 13.1, -17 + Math.cos(i * 0.2244) * Math.cos(b) * 18.8]), 0.12, W, 4);
  for (const [k, c] of [[0, 0xe0a62e], [1, 0xd8432f], [2, 0x3f9a5b]] as const) l.line(range(41).map((i): V3 => { const a = i * 0.15708, t = (k * Math.PI) / 3, [u, v] = [Math.cos(a) * 25, Math.sin(a) * 9]; return [-3 + u * Math.cos(t), 16 + v, -17 + u * Math.sin(t)]; }), 0.28, c, 6);
  l.lathe(25, -53, [[14.4, 5.4], [9, 9], [0.1, 14]], 0x2f6fae, { seg: 6, flat: true });
  // Outside: a wind turbine and rows of solar panels.
  l.tube([-34, 0, 34], [-34, 24, 34], 0.7, WHITE, 0.35, 10); l.ball(-34, 24, 34.6, 0.7, WHITE); for (const i of range(3)) { const a = i * 2.094 + 0.4; l.tube([-34, 24, 35], [-34 + Math.sin(a) * 9, 24 + Math.cos(a) * 9, 35], 0.3, WHITE, 0.08, 6); } for (const x of range(4)) for (const z of range(2)) l.sweep([[[-40 + x * 4, 0.8, 52 + z * 4], [-36.6 + x * 4, 0.8, 52 + z * 4], [-36.6 + x * 4, 0.7, 52 + z * 4], [-40 + x * 4, 0.7, 52 + z * 4]], [[-40 + x * 4, 2.2, 49.8 + z * 4], [-36.6 + x * 4, 2.2, 49.8 + z * 4], [-36.6 + x * 4, 2.1, 49.8 + z * 4], [-40 + x * 4, 2.1, 49.8 + z * 4]]] as V3[][], 0x23406a);
}

/** Dunia Air Tawar: a round blue-roofed hall with fish swimming along its walls. */
export function airtawar(l: Land): void {
  const r = l.ring(), W = 0xdfe6e4, B = 0x2f7f9a; l.prism(r, 0, 7, W, 'plaster', 0xb3c0c0); l.walls(r, (w, n) => { w.box(-0.1, n + 0.1, 0, 1.2, 0, 0.12, B); w.box(-0.1, n + 0.1, 6.3, 7.5, -0.3, 0.4, B); if (n > 8) { w.pane([[n / 2 - 3, 0.1], [n / 2 + 3, 0.1], [n / 2 + 3, 3.4], [n / 2 - 3, 3.4]], 0.06, 0x3a5a66, 4, WHITE); w.box(n / 2 - 4.4, n / 2 + 4.4, 3.8, 4.3, 0, 3.4, B); } });
  l.lathe(0, 0, [[26, 7.4], [15, 11.6], [14.6, 11.6], [14.6, 13.4]], B, { seg: 28, key: 'trim' }); l.lathe(0, 0, [[16.4, 13.4], [7, 17.6], [0.1, 19.6]], B, { seg: 28, key: 'trim' });
  for (const i of range(12)) { const f = l.sub(0, 0, (i / 12) * 6.283 + 0.13).sub(0, 27.2), c = [0xe0862e, 0xd8432f, 0xe6c23a, 0x5fa0b0][i % 4]; f.plate(range(16).map((k): P => { const a = (k / 16) * 6.283; return [Math.cos(a) * 1.9, 4 + Math.sin(a) * 0.95]; }), 0, 0.25, c); f.plate([[-1.7, 4], [-3, 5], [-2.7, 4], [-3, 3]], 0, 0.22, c); f.ball(1.1, 4.25, 0.25, 0.16, DARK); }
  fountain(l, 20, 46, 5, 8, 1.8);
}

/** Museum Komodo: the building is itself a giant lizard, its tail curling out behind. */
export function komodo(l: Land): void {
  const G = 0x77695c, D = 0x4f463e; l.prism(l.ring(), 0, 0.5, 0x9a9484);
  // Body, neck and head along one line: [height, z, half width, half height]. The dragon rears up over its entrance.
  const C: Array<[number, number, number, number]> = [[0.5, -36, 0.3, 0.5], [1.2, -28, 2, 1.6], [2, -20, 4.6, 3.4], [3, -11, 8.4, 6.4], [3.6, -2, 10, 7.8], [4.4, 7, 9.4, 7.6], [6.6, 14, 7.2, 6.6], [10.6, 18.6, 5, 5], [15.4, 21, 4, 4], [20, 23, 3.6, 3.5], [23, 25.8, 3.7, 3.2], [24, 29.6, 3.8, 3], [23.8, 34, 3.2, 2.4], [23.2, 37.6, 2.3, 1.5], [23, 38.6, 1.2, 0.8]];
  const at = (i: number, q: number, k = 1): V3 => { const p = C[Math.max(0, i - 1)], n = C[Math.min(C.length - 1, i + 1)], d = Math.hypot(n[0] - p[0], n[1] - p[1]), [ty, tz] = [(n[0] - p[0]) / d, (n[1] - p[1]) / d], [y, z, w, h] = C[i], v = Math.sin(q) * h * k; return [Math.cos(q) * w * k, Math.max(0, y + v * tz), z - v * ty]; };
  l.sweep(C.map((_, i) => range(16).map((j) => at(i, (j / 16) * Math.PI * 2))), G, 'cleanTiles');
  for (let i = 2; i < 11; i++) for (const t of [0, 0.5]) { const a = at(i, Math.PI / 2), b = at(i + 1, Math.PI / 2); l.ball(0, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0.55, D, 0.5, 0.9, 7); }
  // A row of windows where the eyes look out, and the line of the mouth.
  for (const s of [-1, 1]) { l.line([at(11, s > 0 ? 0.35 : Math.PI - 0.35, 1.01), at(12, s > 0 ? 0.35 : Math.PI - 0.35, 1.02), at(13, s > 0 ? 0.3 : Math.PI - 0.3, 1.02)], 0.42, 0x8fa9b5, 6); l.line([at(11, s > 0 ? -0.35 : Math.PI + 0.35, 1.01), at(12, s > 0 ? -0.35 : Math.PI + 0.35, 1.01), at(13, s > 0 ? -0.3 : Math.PI + 0.3, 1.02)], 0.16, D, 5); l.ball(s * 3.2, 25.6, 30.4, 0.9, D, 0.8, 1, 10); }
  // Thick legs, bent, with claws.
  for (const [s, a, b] of [[-1, 6, 15], [1, 6, 15], [-1, -13, -5], [1, -13, -5]] as const) { l.line([[s * 7, 4.6, a], [s * 13, 5.4, a + 2], [s * 16.6, 1.6, b]], 2.7, G, 10, 'cleanTiles'); l.ball(s * 16.8, 1.1, b + 1.4, 2.4, G, 1.2, 3, 10); for (const c of [-1.4, 0, 1.4]) l.tube([s * 16.8 + c, 0.9, b + 3.4], [s * 16.8 + c * 1.4, 0.2, b + 5.4], 0.36, 0xd9d2bf, 0.05, 6); }
  // Entrance below the neck: a broad white canopy, glass, and a low brick wall.
  const f = l.sub(0, 26); f.box(-13, 13, 4.2, 4.9, -7, 7, 0xe9e6dd); for (const x of [-12, -6, 6, 12]) f.block(x, 5.6, 0.5, 0.5, 0.5, 4.2, 0xd0cbbf); f.box(-9, 9, 0.5, 4.2, -5, -4.8, 0x5f7478); for (const x of spread(-9, 9, 9)) f.box(x - 0.08, x + 0.08, 0.5, 4.2, -4.8, -4.6, 0x3a3f42);
  for (const s of [-1, 1]) f.box(s * 8.5 - 4.5, s * 8.5 + 4.5, 0.5, 1.9, 8.4, 8.9, 0xa85f42, 'plaster'); l.trees([[-24, -22], [22, -24]], 'treeWide', 1.4); l.trees([[-19, 33], [19, 33]], 'palm', 1.2);
}

/** Bayt Al-Qur'an & Museum Istiqlal: stepped pyramids, the brown book-like slab and a blue-lined gate. */
export function bayt(l: Land): void {
  const W = 0xd9d2c0, r = l.ring(); front(l, r, 9.6, { wall: W, floors: 2, gap: 5, w: 1.8, tall: 0.5, glass: 0x3a5a66, frame: 0xbfb7a4, cornice: 0.8 });
  for (const [x, z, a, y] of [[2, -52, 21, 16], [8, -14, 17, 14], [4, 28, 13, 12]]) { l.box(x - a * 0.72, x + a * 0.72, 9.6, y, z - a * 0.72, z + a * 0.72, W); l.walls(rect(x - a * 0.72, x + a * 0.72, z - a * 0.72, z + a * 0.72), (w, n) => { w.box(-0.2, n + 0.2, y - 0.6, y + 0.4, 0, 0.5, 0xc3bba8); for (const i of range(Math.round(n / 0.9))) w.box(0.4 + i * 0.9, 0.7 + i * 0.9 + (i % 3) * 0.12, y - 2.6 + (i % 2) * 0.3, y - 1.4 + (i % 4) * 0.12, 0, 0.1, 0x8a3f2c, 'trim', true); }); l.tier(x, z, a * 0.8, a * 0.8, y + 0.4, a * 0.42, a * 0.42, y + a * 0.24, 0x8f9a94, 'trim'); l.tier(x, z, a * 0.42, a * 0.42, y + a * 0.26, 0.1, 0.1, y + a * 0.62, 0x8f9a94, 'trim'); }
  const b = l.sub(10, 62); b.sweep([[[-3.4, 0, 1.2], [3.4, 0, 1.2], [3.4, 0, -1.2], [-3.4, 0, -1.2]], [[-3.4, 21, 1.2], [3.4, 23, 1.2], [3.4, 23, -1.2], [-3.4, 21, -1.2]]] as V3[][], 0x7a5a48); for (const s of [0, Math.PI]) { const q = b.sub(0, 0, s).sub(0, 1.2); q.pane(arch(0, 3.4, 1, 6.6, 3), 0.06, 0x2f6fae, 0, GOLD, 0.2); q.plate(disc(1.3, 8).map(([x, y]): P => [x, y + 16.4]), 0, 0.14, GOLD); q.plate(disc(0.9, 8).map(([x, y]): P => [x, y + 16.4]), 0.14, 0.2, 0x7a5a48); }
  const g = l.sub(-12, 78); for (const x of [-9, -3, 3, 9]) g.block(x, 0, 0.9, 1.4, 0, 5, W); for (const x of [-6, 0, 6]) g.sub(x, 0).tier(0, 0, 3, 3, 5, 0.2, 0.2, 6.8, 0x2f7fae, 'trim'); g.box(-9.6, 9.6, 4.6, 5.1, -1, 1, 0x2f6fae); l.trees([[-28, 70], [24, 74], [-30, 56]], 'palm', 1.7);
}

/** Galeri Nasional: a white hall behind a temple front, long red-roofed wings on both sides of the lawn. */
export function galerinasional(l: Land): void {
  const W = 0xf1efe8; for (const id of ['main', 'c']) { const r = l.ring(id), [m, q] = [middle(r), size(r)]; front(l, r, 6.4, { wall: W, gap: 4.2, w: 1.5, tall: 0.62, round: true, shutters: 0xd9d6cc, frame: WHITE, foot: 0.9 }); l.hip(m[0] - q[0] / 2 + 1, m[0] + q[0] / 2 - 1, m[1] - q[1] / 2, m[1] + q[1] / 2, 6.6, 4.6, TILE, 0.8); }
  const b = l.ring('b'), z = Math.max(...b.map((p) => p[1])), [m, q] = [middle(b), size(b)]; front(l, cut(b, z - 4), 8.6, { wall: W, gap: 4.4, w: 1.6, tall: 0.6, shutters: 0xd9d6cc, foot: 1, cornice: 0.7 }); l.hip(m[0] - q[0] / 2 + 1, m[0] + q[0] / 2, m[1] - q[1] / 2, z - 5, 8.8, 6.4, TILE, 0.6); portico(l, m[0] - 5.5, m[0] + 5.5, z - 4, z + 1.5, 7, 4, { r: 0.45, base: 1, rise: 3.2 });
  l.lawn(rect(m[0] - 14, m[0] + 14, z + 10, 28), 0.06); l.flag(m[0], z + 14, 14, 3); for (const s of [-1, 1]) { l.trees(spread(z + 12, 26, 3).map((v): P => [m[0] + s * 9, v]), 'treeTall', 1.4); l.block(m[0] + s * 5, z + 8, 1.4, 1.4, 0, 1.1, W); l.figure(m[0] + s * 5, z + 8, 1.1, 2.4, 0x3f4442, { coat: s > 0 }); }
}

/** Museum Taman Prasasti: the Doric gatehouse of the old burial ground, headstones and angels under the trees. */
export function prasasti(l: Land): void {
  const W = 0xefede4; l.prism(rect(-6.6, 6.6, -11, 5), 0, 7, W, 'plaster', 0xb9b4a8); portico(l, -7, 7, 5, 11, 6.2, 6, { r: 0.55, base: 0.5 }); l.box(-7.2, 7.2, 7.8, 9, -11, 11.2, WHITE); for (const s of [-1, 1]) { l.box(s > 0 ? 7 : -19, s > 0 ? 19 : -7, 0, 4.6, 7, 8, W); for (const x of [10, 13, 16]) l.sub(s * x, 8).pane(arch(0, 1.8, 0.4, 2.6), 0.05, 0x9a968a, 0, WHITE); l.box(s > 0 ? 7 : -19, s > 0 ? 19 : -7, 4.6, 5, 6.7, 8.3, WHITE); }
  const y = l.ring('yard'); l.lawn(y, 0.04); l.path([[0, -11], [0, -150]], 4, 0xb9977a, 0.1); l.path([[-36, -62], [36, -62]], 3, 0xb9977a, 0.1); graves(l, y.map(([a, b]): P => [a, Math.min(b, -14)]), [4.6, 5.6], [...spread(-10, -152, 34).map((v): [number, number, number] => [0, v, 4]), [-22, -40, 5], [22, -40, 5], [-20, -90, 5], [22, -92, 5]], 220);
  for (const [i, x] of [-7, 7, -7, 7, -7, 7, -7, 7].entries()) { const z = -20 - Math.floor(i / 2) * 26 - (i % 2) * 8, s = l.sub(x, z); s.block(0, 0, 1.6, 1.6, 0, 1.3, STONE); s.block(0, 0, 2, 2, 0, 0.3, 0x9a9384); if (i % 3 === 0) s.tier(0, 0, 0.6, 0.6, 1.3, 0.25, 0.25, 5.4, 0x8f8a7e, 'trim'); else if (i % 3 === 1) { s.figure(0, 0, 1.3, 2.1, 0xe3dfd2, { coat: true }); for (const e of [-1, 1]) s.plate([[e * 0.1, 2.7], [e * 1.1, 3.8], [e * 0.9, 2.6], [e * 0.3, 1.9]], -0.3, -0.2, 0xe3dfd2); } else { s.column(0, 0, 0.4, 1.3, 3.6, 0xd9d4c6); s.lathe(0, 0, [[0.2, 3.6], [0.5, 4.2], [0.3, 4.6]], 0xd9d4c6, { seg: 12 }); } }
  for (const [x, z] of [[-22, -40], [22, -40], [-20, -90], [22, -92]]) { l.box(x - 2, x + 2, 0, 3, z - 2.6, z + 2.6, 0xd9d4c6); l.gable(x - 2, x + 2, z - 2.6, z + 2.6, 3, 1.4, 0xb9b2a4, { alongZ: true, over: 0.3, wall: 0xd9d4c6, key: 'trim' }); l.sub(x, z + 2.6).pane(arch(0, 1.2, 0.1, 1.8), 0.04, 0x3a3a38, 0, WHITE); } l.trees(spread(-24, -146, 8).flatMap((z): P[] => [[-15, z], [16, z + 7], [-34, z + 4], [34, z]]), 'treeWide', 1.5);
  // The green cast-iron memorial in Gothic manner, and three dark pillars with angels by the gate.
  const g = l.sub(-9, -46), M = 0x1f7f52; g.lathe(0, 0, [[2.4, 0], [2.4, 0.5], [1.9, 0.5]], 0x8f8a7e, { seg: 8, flat: true }); g.tier(0, 0, 1.3, 1.3, 0.4, 1.1, 1.1, 2.6, M, 'trim'); g.block(0, 0, 2.6, 2.6, 2.6, 2.9, M); g.tier(0, 0, 0.9, 0.9, 2.9, 0.75, 0.75, 7.4, M, 'trim'); g.lathe(0, 0, [[0.85, 7.2], [0.05, 11.6]], M, { seg: 4, flat: true, from: Math.PI / 4 });
  for (const i of range(4)) { const w = g.sub(0, 0, (i * Math.PI) / 2); w.plate([[-0.8, 7], [0.8, 7], [0, 9.2]], 0.7, 0.86, M); w.pane(arch(0, 0.9, 3.4, 5.8, 0.9), 0.9, 0x14603c, 0, 0x2f9a68, 0.1); w.lathe(0.86, 0.86, [[0.24, 2.9], [0.2, 7.4], [0.02, 9.4]], M, { seg: 6 }); }
  for (const [x, h] of [[13, 4.4], [14.3, 5.4], [15.6, 3.9]]) { l.block(x, 15, 1, 0.9, 0, h, 0x4a4b4d); l.figure(x, 15, h, 1.3, 0xd9d4c6, { coat: true }); }
}

/** A house-sized museum: storeys on the outline, windows, roof, and a canopy at the door. */
function small(l: Land, h: number, o: { wall: number; roof?: number; trim?: number; floors?: number; glass?: number; w?: number; gap?: number }): [P, P, number] {
  const r = l.ring(), [m, q] = [middle(r), size(r)], z = Math.max(...r.map((p) => p[1])); front(l, r, h, { trim: WHITE, floors: 2, gap: 3.4, ...o, tall: 0.5, cornice: 0.4, parapet: o.roof ? 0 : 0.7 }); if (o.roof) l.hip(m[0] - q[0] / 2, m[0] + q[0] / 2, m[1] - q[1] / 2, m[1] + q[1] / 2, h + 0.2, Math.min(q[0], q[1]) * 0.26, o.roof, 0.7); return [m, q, z];
}
/** Museum Basoeki Abdullah: the painter's white house, a grey gallery floor on top. */
export function basoeki(l: Land): void {
  const [m, q, z] = small(l, 7, { wall: 0xf3f3ef, w: 1.3 }), G = 0x3f8f86; const b = rect(m[0] - q[0] / 2 + 0.8, m[0] + q[0] / 2 - 0.4, m[1] - q[1] / 2, z - 5); l.prism(b, 7, 11.4, 0x6f7a7e); l.walls(b, (w, n) => w.sub(0, 0).curtain(n, 8.4, 10.8, { floor: 2.4, bay: 1.3, glass: 0x4a6a78 })); l.prism(inset(b, 1), 11.4, 13.6, 0xaab4ba);
  const f = l.sub(m[0], z); f.tier(-1.6, 0.9, 3.8, 1.6, 6.4, 3.4, 0.3, 7.6, G, 'cleanTiles'); f.box(-6, 6, 3.4, 3.6, 0, 1.6, G); f.box(1.2, 4.2, 4.2, 5.8, 0, 0.5, 0x2c2a28); f.flag(-4, 2.6, 7.6, 1.8); for (const x of range(12)) f.box(-1 + x * 0.6, -0.76 + x * 0.6, 0.6, 1.8, 3.6, 3.7, WHITE); f.box(-1.2, 6.2, 0.4, 0.7, 3.5, 3.8, WHITE); f.box(-1.2, 6.2, 1.5, 1.7, 3.55, 3.75, WHITE);
  // The painter in bronze before his easel.
  const s = f.sub(3, 2.4); s.block(0, 0, 1, 1, 0, 0.7, STONE); s.figure(0, 0, 0.7, 1.9, 0x4a3a2c, { r: [[0.3, 1.2, 0.2], [0.2, 1.4, 0.55]] }); s.plate([[-0.5, 1.4], [0.5, 1.4], [0.5, 2.6], [-0.5, 2.6]], 0.75, 0.82, 0x8a6a4a);
}
/** Museum Harry Darsono: the designer's villa, a small French palace among high walls. */
export function harrydarsono(l: Land): void {
  const r = l.ring(); front(l, r, 8.4, { wall: 0xe9ddc6, floors: 2, gap: 3.2, w: 1.3, tall: 0.62, round: true, shutters: 0x5f7a76, frame: WHITE, cornice: 0.6 }); l.prism(inset(r, 0.6), 8.7, 9, 0x5a6670); l.hip(-1, 13.4, -4.8, 6.4, 8.8, 4, 0x5a6670, 0.1); l.sub(-4.25, 0, 0.645).hip(-5.4, 5.4, -8.5, 8.5, 8.8, 4.4, 0x5a6670, 0.1); for (const x of [2, 8]) { l.box(x - 0.8, x + 0.8, 9.4, 11.4, 3.4, 6, 0xe9ddc6); l.sub(x, 6).pane(arch(0, 0.9, 9.8, 10.6), 0.04, 0x3f4f58, 0, WHITE); l.gable(x - 0.9, x + 0.9, 3.2, 6, 11.3, 0.8, 0x5a6670, { alongZ: true, over: 0.2 }); }
  portico(l, 2, 9, 5.8, 9, 4.2, 4, { r: 0.24, base: 0.4 }); l.rail([[2, 9], [9, 9]], 5.8, 0.9, WHITE, { step: 0.4 }); l.pool(disc(2, 20, 5, 15), STONE, 0.5, 0.3, 0x4f8d8a); l.jet(5, 15, 0.1, 0, 1.6, 0.3, 0.08);
}
/** Museum Alkitab: the Bible society's block, a cross-shaped window lighting its front. */
export function alkitab(l: Land): void {
  const [m, q, z] = small(l, 15, { wall: 0xe6e0d2, floors: 4, gap: 3, w: 1.6, glass: 0x4a6472 }); const f = l.sub(m[0], z); f.box(-2.8, 2.8, 0, 17, -1, 0.7, 0x8a4a38); f.pane([[-0.5, 5.4], [0.5, 5.4], [0.5, 15.6], [-0.5, 15.6]], 0.72, 0xe6c86a, 0, WHITE); f.pane([[-1.9, 11.6], [1.9, 11.6], [1.9, 12.6], [-1.9, 12.6]], 0.74, 0xe6c86a, 0, WHITE); f.pane([[-1.6, 0.1], [1.6, 0.1], [1.6, 3], [-1.6, 3]], 0.72, 0x3f5a66, 4, WHITE); f.box(-3.6, 3.6, 3.4, 3.8, 0, 3, WHITE); l.block(m[0], m[1] - 2, q[0] * 0.4, 5, 15, 17.4, 0xc9c4b6);
}
/** Museum Polri: glass and grey stone behind a line of square pillars. */
export function museumpolri(l: Land): void {
  const r = l.ring(), W = 0xe3e0d6; front(l, r, 14.6, { wall: W, floors: 3, gap: 4.6, w: 2.6, tall: 0.6, glass: 0x3f5a66, frame: 0xb9b5a9, cornice: 0.9, parapet: 0.8 }); const f = l.sub(0, 13); f.box(-17, 17, 0, 0.8, 0, 6, 0xb9b3a6); f.steps(-10, 10, 6, 8, 0.8, 0xc9c3b5); for (const x of spread(-16, 16, 8)) f.block(x, 4.8, 1, 1, 0.8, 12, W); f.box(-17.6, 17.6, 12, 14, 0, 6.2, W); f.box(-17.6, 17.6, 12.6, 13.1, 6.2, 6.3, 0x5a4a30); f.sub(-15, 0).curtain(30, 1, 11.6, { floor: 3.6, bay: 3, glass: 0x3f5a66, high: 0.95 });
  f.sub(0, 6.25).plate(disc(1.5, 5).map(([x, y]): P => [x, y + 13.6]), 0, 0.2, GOLD); for (const s of [-1, 1]) f.flag(s * 14, 12, 11, 2.2); const c = f.sub(19, 11, -0.6); c.box(-2.4, 2.4, 0.5, 1.6, -1, 1, 0x3f4a42); c.box(-1.4, 1.2, 1.6, 2.4, -0.9, 0.9, 0x3f4a42); for (const x of [-1.6, 0, 1.6]) for (const z of [-1, 1]) c.sub(x, z).plate(disc(0.45, 12).map(([a, b]): P => [a, b + 0.46]), -0.1, 0.1, 0x1f2224);
}
/** Museum di Tengah Kebun: brick walls and heavy tiles deep in a tropical garden. */
export function tengahkebun(l: Land): void {
  const r = l.ring(), T = 0xa5583a; front(l, r, 4.2, { wall: BRICK, trim: 0xd9c9a8, gap: 3.4, w: 1.7, tall: 0.58, glass: 0x3a3a34, frame: 0x6b4a33, cornice: 0.3 }); l.hip(-13, 0, -19.6, -7, 4.4, 4, T, 1); l.hip(-13, 0, -5, 9, 4.4, 4, T, 1); l.hip(0, 12, 4, 19.6, 4.4, 4, T, 1); l.pool(rect(-15, -3, 13, 21), STONE, 0.4, 0.4, 0x3f8f94); gazebo(l, 7, -12, 3.6, T);
  for (const [x, z] of [[-17, 14], [-1, 24], [15, -4], [18, 12]]) { l.block(x, z, 0.7, 0.7, 0, 0.8, STONE); l.figure(x, z, 0.8, 1.7, 0x7a7468, { coat: true }); } l.trees([[-19, 24], [2, -18], [16, -18], [18, 22], [-20, -4]], 'palm', 1.7); for (const i of range(16)) l.prop(i % 3 ? 'shrub' : 'banana', -20 + (i * 7.3) % 40, i % 2 ? 24 + (i % 4) : -22 - (i % 3), 0, 1.3);
}
/** Komunitas Salihara: round gallery and black-box theatre in raw concrete, brick and timber slats. */
export function salihara(l: Land): void {
  const C = 0xa9a59b, r = l.ring(), slat = (w: Land, n: number, y0: number, y1: number, c: number) => { for (const x of spread(0.2, n - 0.2, Math.round(n / 0.55))) w.box(x - 0.09, x + 0.09, y0, y1, 0, 0.35, c, 'trim', true); };
  l.prism(r, 0, 3.4, 0x5f6b6e); l.prism(inset(r, -0.9), 3.4, 11, C, 'concrete'); l.walls(r, (w, n) => w.curtain(n, 0.2, 3.2, { floor: 3, bay: 2, glass: 0x4a6470 })); l.walls(inset(r, -0.9), (w, n) => slat(w, n, 4.4, 10, WOOD)); l.prism(inset(r, 1), 11, 11.6, 0x6f9a55, 'trim');
  for (const [id, h, c] of [['a', 12, C], ['b', 9, BRICK], ['c', 11, C], ['d', 13, 0x3f4447]] as const) { const q = l.ring(id); l.prism(q, 0, h, c, c === BRICK ? 'plaster' : 'concrete'); l.walls(q, (w, n) => { w.curtain(n, 0.3, 3.4, { floor: 3.2, bay: 2.4, glass: 0x4a6470 }); if (id === 'c' || id === 'a') slat(w, n, 4.4, h - 1.2, id === 'c' ? WOOD : 0xc9c5ba); else if (id === 'b') w.grid(0.8, n - 0.8, 4, h - 0.8, Math.max(2, Math.round(n / 3)), 1, { frame: DARK }); else w.box(0, n, h - 1.4, h - 1, 0, 0.12, 0xd8432f); w.box(0, n, 3.5, 4, 0, 0.5, 0x8f8b82); }, 1); }
  l.pave(rect(-14, -4, -8, 8), 0xb9b2a4); for (const i of range(5)) l.box(-13, -10 + i * 0.9, 0, 0.4 * (5 - i), 9 + i * 0.8, 9.8 + i * 0.8, C); l.trees([[-9, 3], [10, 13]], 'treeRound', 1.3); bench(l, -6, -4);
}
/** Art:1, a white box of galleries with one great window. */
export function art1(l: Land): void {
  const r = l.ring(), W = 0xf1f1ee; l.prism(r, 0, 12.6, W, 'trim', 0xb3b5b3); const f = l.sub(0, 14.9); f.box(-20.8, 20.8, 0, 3.6, -0.1, 0.1, 0x55595a); f.sub(-19, 0).curtain(26, 0.2, 3.5, { floor: 3.4, bay: 2.6, glass: 0x4a6470, high: 0.95 }); f.box(-21.2, 6, 3.8, 12.8, 0, 2.6, W); f.pane([[-17, 5], [-5, 5], [-5, 11.4], [-17, 11.4]], 2.62, 0x4a6878, 4, DARK); f.box(-11.1, -10.9, 5, 11.4, 2.64, 2.72, DARK); f.box(8, 20.9, 0, 13.6, 0, 0.6, 0xc8352a); f.pane([[11, 5], [18, 5], [18, 6], [11, 6]], 0.62, 0xf4f4f0, 0, null); for (const y of [7.6, 9.4]) f.box(10, 19, y, y + 0.25, 0.6, 0.9, W);
  l.walls(r, (w, n, i) => { if (i) { w.box(-0.2, n + 0.2, 12, 13.2, -0.3, 0.3, W); for (const x of spread(4, n - 4, Math.round(n / 8))) w.pane([[x - 0.4, 2], [x + 0.4, 2], [x + 0.4, 11], [x - 0.4, 11]], 0.05, 0x4a6470, 4, null); } }, 6); const s = l.sub(12, 21); s.line([[0, 0, 0], [0.6, 1.6, 0.4], [-0.6, 3, -0.2], [0.8, 4.4, 0.3]], 0.3, 0xe0a62e, 8); bloom(l, -16, 21, 0xe58fb0, 4.4);
}

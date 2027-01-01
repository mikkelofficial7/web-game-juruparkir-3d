// Markets, malls with a market behind them, and the streets people go to for food and old things.

import { ROWS } from '../../geo/Landmarks';
import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';
import { bazaar, bench, billboard, DARK, front, GOLD, high, middle, podium, shed, size, skin, stall, STEEL, STONE, TILE, WHITE, WOOD, type V3 } from './Shared';

const last = (r: P[]): number => Math.max(...r.map((p) => p[1]));

/** Pasar Mayestik: a mesh screen over the entrance, white and orange walls beside it. */
export function mayestik(l: Land): void {
  const r = l.ring(), O = 0xe08a2c, W = 0xe6e6e2, z = last(r) - 5; podium(l, r, 22.2, { wall: W, band: 0xf4f4f0, bands: [21], slits: 8 }); const f = l.sub(0, z);
  f.box(-15, 15, 6, 25, 0, 3, 0x9da3a4); f.box(-14.6, 14.6, 6.4, 24.6, 3, 3.1, 0x6f777a); for (const i of range(21)) f.box(-14.6 + i * 1.44, -14.5 + i * 1.44, 6.4, 24.6, 3.1, 3.5, 0xd6dadb, 'trim', true); for (const i of range(14)) f.box(-14.6, 14.6, 6.8 + i * 1.32, 6.9 + i * 1.32, 3.1, 3.5, 0xd6dadb, 'trim', true); for (const i of range(26)) f.box(-13.8 + (i * 5.7) % 28, -12.6 + (i * 5.7) % 28, 7 + (i * 3.96) % 17, 8 + (i * 3.96) % 17, 3.2, 3.3, 0xbcc3c5, 'trim', true);
  for (const y of [4.6, 5.2]) f.box(-19, 19, y, y + 0.16, 0, 9, y > 5 ? 0xb9d0d6 : STEEL); for (const x of spread(-18, 18, 7)) { f.tube([x, 0, 8.4], [x, 4.7, 8.4], 0.16, STEEL); f.tube([x, 5.2, 8.4], [x, 8.4, 3], 0.06, STEEL, 0.06, 4); } f.sub(-15, 0).curtain(30, 0.1, 4.4, { floor: 4.3, bay: 3, glass: 0x46606c });
  f.box(15, 31, 0, 25, 0, 2, O); for (const i of range(4)) for (const x of [18.6, 23, 27.4]) f.pane([[x - 0.9, 7 + i * 4.2], [x + 0.9, 7 + i * 4.2], [x + 0.9, 9.6 + i * 4.2], [x - 0.9, 9.6 + i * 4.2]], 2.03, 0x3a4a52, 4, null); for (const i of range(6)) { f.tube([16 + i * 2.5, 0.2, 2.2], [18.5 + i * 2.5, 5, 2.2], 0.08, 0x7a4a24, 0.08, 4); f.tube([18.5 + i * 2.5, 0.2, 2.2], [16 + i * 2.5, 5, 2.2], 0.08, 0x7a4a24, 0.08, 4); } f.box(-31, -15, 0, 23, 0, 1.4, W); billboard(f, -23, 9, 9, 10, 1.7, 1);
}

/** Pasar Santa: a plain two-storey market with painted shutters and coffee stalls under a steel roof. */
export function pasarsanta(l: Land): void {
  const r = l.ring(), C = [0xd8432f, 0x2f8f7a, 0xe0a62e, 0x3f6fae, 0xe07a2c, 0x7a4f9a]; l.prism(r, 0, 7.4, 0xe4dfd2, 'plaster', 0x9a9d9a);
  l.walls(r, (w, n) => { if (n > 5) for (const [i, x] of spread(2.2, n - 2.2, Math.max(1, Math.round(n / 4.2))).entries()) { w.box(x - 1.6, x + 1.6, 0.1, 2.9, 0, 0.1, C[i % 6]); for (const y of range(9)) w.box(x - 1.6, x + 1.6, 0.3 + y * 0.3, 0.34 + y * 0.3, 0.1, 0.13, 0xe9e6dc, 'trim', true); w.win(x, 4.5, 2.4, 1.6, { frame: 0x5f7a86, bars: 4 }); } w.box(-0.1, n + 0.1, 3.1, 3.35, 0, 1.9, 0xd8562f); w.box(-0.1, n + 0.1, 3.7, 4.2, 0, 0.3, 0x3f6fae); w.box(-0.2, n + 0.2, 7, 7.9, -0.3, 0.4, WHITE); }, 0.8);
  l.gable(-46, 4, -14, 26, 7.6, 5, 0x9aa3a6, { key: 'metal', wall: 0xc9ccc9 }); l.gable(6, 44, -26, 22, 7.6, 5, 0x9aa3a6, { key: 'metal', wall: 0xc9ccc9 }); const f = l.sub(-6, last(r)); f.box(-6, 6, 3.4, 9.4, 0, 1, 0xf0c23a); f.plate(disc(2, 24).map(([x, y]): P => [x, y + 6.6]), 1, 1.2, 0x2f8f7a); for (const [i, x] of [-14, -10, 10, 14].entries()) stall(f, x, 3, 0, i); f.tube([8, 0, 3], [8, 4.4, 3], 0.09, DARK); for (const i of range(5)) f.box(i % 2 ? 6.6 : 8, i % 2 ? 8 : 9.4, 2.2 + i * 0.45, 2.55 + i * 0.45, 2.96, 3.04, C[i]);
}

/** Pasar Tanah Abang: the great textile market, cream and green behind arches five storeys tall. */
export function tanahabang(l: Land): void {
  const W = 0xe9dfc6, G = 0x3f8f78, GL = 0x3f7f7a; for (const id of ['main', 'b']) { const r = l.ring(id), z = last(r); l.prism(r, 0, 44.4, W, 'trim', 0xb9b2a4);
    l.walls(r, (w, n) => { w.curtain(n, 0.4, 5.4, { floor: 5, bay: 4, glass: 0x46606c }); w.box(-0.3, n + 0.3, 5.4, 6.6, -0.3, 1.8, G); if (n > 18) { const k = Math.round(n / 11); for (const i of range(k)) { const x = ((i + 0.5) * n) / k; if (i % 3 === 1) { w.pane(arch(x, 7.4, 8, 32, 4.4, 14), 0.06, GL, 4, WHITE, 0.6); for (const y of range(6)) w.box(x - 3.7, x + 3.7, 11 + y * 3.8, 11.5 + y * 3.8, 0.08, 0.3, W); for (const u of [-1.2, 1.2]) w.box(x + u - 0.12, x + u + 0.12, 8, 33, 0.08, 0.3, W); } else for (const y of range(7)) w.pane([[x - 3.6, 9 + y * 4.4], [x + 3.6, 9 + y * 4.4], [x + 3.6, 11 + y * 4.4], [x - 3.6, 11 + y * 4.4]], 0.05, GL, 4, null); w.box((i * n) / k - 0.7, (i * n) / k + 0.7, 6, 44, 0, 0.8, WHITE); } } w.box(-0.6, n + 0.6, 40, 41.4, 0, 1, G); w.box(-0.9, n + 0.9, 43.6, 46, -0.5, 1.2, W); }, 2);
    if (id === 'b') { const f = l.sub(0, z); f.box(-15, 15, 0, 50, -8, 1.6, W); f.plate(arch(0, 26, 6, 32, 13, 18), 1.6, 2, WHITE); f.pane(arch(0, 23.6, 7, 32, 11.6, 18), 2.02, GL, 4, null); for (const x of spread(-8, 8, 5)) f.box(x - 0.2, x + 0.2, 7, 40, 2.05, 2.4, WHITE); for (const y of range(8)) f.box(-11.6, 11.6, 10 + y * 3.8, 10.4 + y * 3.8, 2.05, 2.35, WHITE); f.pediment(-15.4, 15.4, 50, 6, -2, 2, G); } }
  const b = l.ring('bridge'), [m, q] = [middle(b), size(b)]; l.prism(b, 6, 11.1, 0x5f8a86); l.walls(b, (w, n) => { w.curtain(n, 6.4, 10.6, { floor: 4.2, bay: 3, glass: GL }); w.box(-0.1, n + 0.1, 10.6, 11.6, -0.2, 0.4, G); w.box(-0.1, n + 0.1, 5.8, 6.5, -0.2, 0.4, G); }); for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) l.block(m[0] + (x * q[0]) / 2.5, m[1] + (z * q[1]) / 2, 1.1, 1.1, 0, 6, W);
}

/** Pasar Jatinegara: yellow over green, with a blue tower of batik ovals. */
export function jatinegara(l: Land): void {
  const Y = 0xe2a62c, G = 0x2f8a55, r = l.ring(), z = last(r); l.prism(r, 0, 12, Y, 'plaster', 0x9a9d9a); l.walls(r, (w, n) => { w.box(-0.1, n + 0.1, 0, 4.4, 0, 0.1, G); w.box(-0.1, n + 0.1, 4.3, 4.7, 0, 0.3, WHITE); w.box(-0.2, n + 0.2, 11.4, 12.8, -0.3, 0.3, 0xc98a1e); if (n > 6) for (const x of spread(3.4, n - 3.4, Math.max(1, Math.round(n / 7)))) { for (const s of [-1.1, 1.1]) { w.win(x + s, 6, 1.6, 3.4, { frame: 0xf0d28a, bars: 3, glass: 0x5a5a4a, sill: null }); } w.pane([[x - 2, 0.6], [x + 2, 0.6], [x + 2, 3.4], [x - 2, 3.4]], 0.14, 0x4a5a55, 4, WHITE); } }, 0.8);
  const f = l.sub(0, z); f.box(-16, -7, 0, 15, 0, 1.4, 0xf0b93a); f.box(-14, -9, 6, 10.4, 1.4, 1.6, 0x5f9a86); f.box(7, 17, 5, 17.4, 0, 2, 0x274f9a); for (const [i, [x, y]] of [[9, 7.4], [14.6, 7], [11.8, 9.6], [8.8, 12], [14.8, 11.4], [11.6, 14.6], [15.2, 15.4], [8.6, 16]].entries()) { f.plate(disc(1.15, 18, 0, 0, 1.35).map(([a, b]): P => [x + a, y + b]), 2, 2.1, [0xe8e2cf, 0xd8432f, 0x5fae7a, 0xf0c23a][i % 4]); f.plate(disc(0.65, 14, 0, 0, 1.4).map(([a, b]): P => [x + a, y + b]), 2.1, 2.16, 0x274f9a); } f.box(6, 18, 4.4, 5.2, 0, 4, WHITE); for (const x of [6.8, 17.2]) f.tube([x, 0, 3.6], [x, 4.4, 3.6], 0.2, G); f.lathe(-11.5, -3, [[2.2, 12], [2.2, 15.4], [1.4, 16.6]], 0xb9793a, { seg: 10 });
  for (const i of range(8)) stall(l, -34 + i * 3.4 + (i > 3 ? 40 : 0), z + 4, 0, i, 3, i % 2 ? 'fruit' : 'food'); l.gable(-40, 34, -26, 20, 12.2, 4, 0x8f9a9c, { key: 'metal', wall: 0xc9ccc9, over: -1 });
}

/** Cikini Gold Center: cream walls, gold bands and a round glazed corner. */
export function cikinigold(l: Land): void {
  const r = l.ring(), z = last(r); podium(l, r, 24, { wall: 0xe9dcc0, band: 0xd0a040, glass: 0x3f5a62, bands: [10.4, 15.6, 22.6], slits: 5 }); const t = l.sub(2, z - 3); t.lathe(0, 0, [[6.4, 0], [6.4, 27]], 0x3f6472, { seg: 24, key: 'glass' }); for (const y of [5.4, 10.4, 15.6, 20.6, 26.4]) t.lathe(0, 0, [[6.5, y], [7, y + 0.2], [7, y + 1], [6.5, y + 1.2]], GOLD, { seg: 24 }); t.dome(0, 0, 27.4, 6.6, GOLD, 3.4); for (const i of range(12)) { const a = (i / 12) * 6.283; t.tube([Math.sin(a) * 6.5, 0, Math.cos(a) * 6.5], [Math.sin(a) * 6.5, 27, Math.cos(a) * 6.5], 0.12, GOLD, 0.12, 4); }
  const q = l.sub(20, 4, Math.PI / 2); for (const x of [-20, -6, 8, 22]) billboard(q, x, 12, 7, 8, 0.6, Math.abs(x));
}

/** Pasar Rumput: three market floors with 25-storey blocks of flats standing on them. */
export function rumput(l: Land): void {
  for (const [i, id] of ['main', 'north', 'east'].entries()) { const r = l.ring(id); podium(l, r, 14.5, { wall: 0xe6e2d8, band: [0xd9c838, 0x9dba3a, 0xd9c838][i], glass: 0x5a6a6c, bands: [9.4, 13.4], slits: 6 }); }
  for (const [id, c] of [['main', 1], ['north', 0], ['east', 1]] as const) {
    const [m, q] = [middle(l.ring(id)), size(l.ring(id))], along = q[0] > q[1], a = Math.min(along ? q[0] : q[1], 96) * (id === 'main' ? 0.62 : 0.7), t = l.sub(m[0] - (id === 'main' ? 6 : id === 'north' ? 12 : 0), m[1] + (id === 'main' ? 16 : 0), along ? 0 : Math.PI / 2, 14.5), b = rect(-a / 2, a / 2, -8, 8); t.prism(b, 0, 74, 0xeceae4, 'trim', 0xb9bab6);
    t.walls(b, (w, n) => { w.curtain(n, 0.8, 73, { floor: 3, bay: 3, glass: 0x5a6e74, high: 0.5, wide: 0.56 }); for (const [i, x] of spread(0, n, Math.max(2, Math.round(n / 3) + 1)).entries()) w.box(x - 0.75, x + 0.75, 0, 73, 0, 0.5, n < 20 ? 0xd3d5d3 : Math.floor((i + (c ? 0 : 3)) / 3) % 2 ? 0xa3bf36 : 0xe2d03a); for (const y of [24, 49]) w.box(0, n, y, y + 1.2, 0, 0.9, WHITE); w.box(-0.3, n + 0.3, 73, 75.4, -0.3, 0.6, WHITE); }); t.block(0, 0, 10, 8, 74, 78, 0xc9cac6);
  }
  const f = l.sub(0, last(l.ring())); for (const i of range(12)) stall(f, -44 + i * 8, 3, 0, i, 3, i % 3 ? 'fruit' : 'old');
}

/** Pasar Cipulir: white and orange, its corner cut back behind tall posts. */
export function cipulir(l: Land): void {
  const r = l.ring(), z = last(r); podium(l, r, 14.8, { wall: 0xe9e6dc, band: 0xe0762a, glass: 0x46606c, bands: [9, 13.8], slits: 7 }); const f = l.sub(0, z); f.box(-22, 22, 0, 17.6, 0, 1.6, 0x4a5f68); f.sub(-21, 1.6).curtain(42, 0.4, 16.6, { floor: 4, bay: 3, glass: 0x3f6a80, high: 0.92 }); for (const x of spread(-22, 22, 7)) f.box(x - 0.5, x + 0.5, 0, 18.6, 1.4, 3, 0xe0762a); f.box(-23, 23, 17.4, 19, -1, 3.4, WHITE); f.box(-24, 24, 4.8, 5.5, 1.6, 8, WHITE); for (const x of spread(-22, 22, 6)) f.tube([x, 0, 7.4], [x, 4.8, 7.4], 0.2, STEEL); billboard(f, -33, 6, 11, 7, 0.4, 0); billboard(f, 33, 6, 11, 7, 0.4, 3);
}

/** Pasar Induk Kramat Jati: long open sheds where the city's fruit and vegetables arrive before dawn. */
export function kramatjati(l: Land): void {
  const crates = (x0: number, x1: number, z0: number, z1: number, n: number) => { for (const i of range(n)) { const x = x0 + l.rnd() * (x1 - x0), z = z0 + l.rnd() * (z1 - z0), c = [0x5f9a3f, 0xd8432f, 0xe8b23a, 0xe07a2c, 0x7fae4f, 0xc9a86a][i % 6]; for (const y of range(1 + (i % 3))) { l.box(x - 0.9, x + 0.9, y * 0.7, y * 0.7 + 0.5, z - 0.7, z + 0.7, WOOD); l.box(x - 0.8, x + 0.8, y * 0.7 + 0.5, y * 0.7 + 0.68, z - 0.6, z + 0.6, c); } } };
  for (const i of range(3)) shed(l, -133, 135, -83 + i * 24, -61 + i * 24, 6.6, 3.6, [0x5f8a9a, 0xb9bfc0, 0x5f8a9a][i], { step: 11 }); for (const s of [-1, 1]) for (const k of [0, 1]) shed(l, s > 0 ? 65 + k * 36 : -133 + k * 36, s > 0 ? 99 + k * 36 : -99 + k * 36, -8, 83, 6.6, 3.8, k ? 0xb9bfc0 : 0x5f8a9a, { alongZ: true, step: 11 });
  crates(-128, 130, -80, -16, 90); crates(-128, -66, 0, 78, 40); crates(68, 130, 0, 78, 40); const names = ['b', 'c', 'd', 'e'] as const; for (const id of names) { const r = l.ring(id), q = size(r); if (q[0] > 70) { const m = middle(r); for (const k of [-1, 0, 1]) shed(l, m[0] - q[0] / 2, m[0] + q[0] / 2, m[1] + (k * q[1]) / 3 - q[1] / 6 + 1, m[1] + (k * q[1]) / 3 + q[1] / 6 - 1, 6, 3, 0x7f9a86, { step: 11 }); crates(m[0] - 40, m[0] + 40, m[1] - 40, m[1] + 40, 50); } else front(l, r, 8.4, { wall: 0xe6e2d4, trim: 0x5f9a7a, floors: 2, gap: 4 }); }
  // Lorries backed up to the sheds.
  for (const i of range(9)) { const t = l.sub(-50 + i * 12.5, 40 + (i % 2) * 4, i % 2 ? Math.PI : 0); if (Math.abs(-50 + i * 12.5 + 2) < 26) continue; t.box(-1.1, 1.1, 0.8, 2.9, -3, 1.6, [0x2f6fae, 0xd8a62e, 0x3f8f5a][i % 3]); t.box(-1.05, 1.05, 0.6, 2.6, 1.9, 3.6, WHITE); t.pane([[-0.9, 1.6], [0.9, 1.6], [0.9, 2.4], [-0.9, 2.4]], 3.6, 0x3a4a52, 0, null); for (const x of [-1, 1]) for (const z of [-2, 2.7]) t.sub(x, z, Math.PI / 2).plate(disc(0.45, 12).map(([a, b]): P => [a, b + 0.45]), -0.14, 0.14, 0x1f2224); }
}

/** Pasar Bunga Rawa Belong: halls full of cut flowers. */
export function rawabelong(l: Land): void {
  const r = l.ring(); front(l, r, 7.4, { wall: 0xe9e4d6, trim: 0x4f9a6a, floors: 2, gap: 4, w: 2.2, glass: 0x4a6058, cornice: 0.5 }); const h = l.ring('hall'), [m, q] = [middle(h), size(h)]; shed(l, m[0] - q[0] / 2, m[0] + q[0] / 2, m[1] - q[1] / 2, m[1] + q[1] / 2, 6, 3.4, 0x4f9a6a, { step: 8 }); front(l, l.ring('shop'), 4.4, { wall: 0xf0dfe0, trim: 0xc85a8a, gap: 3 });
  bazaar(l, m[0] - 26, m[0] + 26, m[1] - 5, 3.4, 9, 'flower'); bazaar(l, m[0] - 26, m[0] + 26, m[1] + 6, 3.4, 9, 'flower'); for (const [i, x] of spread(-32, 18, 8).entries()) stall(l, x, 30, 0, i, 3, 'flower');
  // Boards of flowers, as sent to weddings and openings.
  for (const i of range(5)) { const b = l.sub(-30 + i * 11, 36); b.box(-1.6, 1.6, 0.5, 2.4, 0, 0.12, [0x2f6fae, 0xc8302a, 0x2f8f5a][i % 3]); for (const k of range(16)) { const a = (k / 16) * 6.283; b.ball(Math.cos(a) * 1.7, 1.45 + Math.sin(a) * 1.05, 0.12, 0.24, [0xf0c23a, 0xe0567a, 0xf4f0ea][(k + i) % 3], 0.24, 0.12, 6); } for (const x of [-1.2, 1.2]) b.tube([x, 0, 0.3], [x, 0.6, 0], 0.05, WOOD, 0.05, 4); }
}

/** Pasar Burung Pramuka: two floors of bird shops, cages hanging in rows along the front. */
export function pramuka(l: Land): void {
  const r = l.ring(), z = last(r); front(l, r, 7.6, { wall: 0xe4d9bd, trim: 0x4f8a5a, floors: 2, gap: 3.6, w: 2.4, tall: 0.62, glass: 0x4a4f44, cornice: 0.5 }); l.gable(-30, 30, -13, 13, 7.8, 3.6, TILE, { over: 0.8 }); const f = l.sub(0, z); f.box(-30, 30, 3.5, 3.7, 0, 3, 0x9a4a38); for (const x of spread(-29, 29, 14)) f.tube([x, 0, 2.8], [x, 3.5, 2.8], 0.08, 0x4f8a5a, 0.08, 5);
  for (const i of range(44)) { const x = -28.6 + (i % 22) * 2.7, y = 2 + (i % 3) * 0.24, q = i < 22 ? 2.5 : 1.2, c = [0xb98a4a, 0x8a5a34, 0xd9b06a][i % 3]; f.lathe(x, q, [[0.3, y], [0.3, y + 0.55], [0.18, y + 0.8], [0.02, y + 0.92]], c, { seg: 8 }); f.tube([x, y + 0.9, q], [x, 3.5, q], 0.012, DARK, 0.012, 3); f.ball(x, y + 0.3, q + 0.31, 0.08, [0xf0c23a, 0x3f8fae, 0xd8432f][i % 3], 0.1, 0.05, 5); }
  // The gate is topped by a bird on its perch.
  const g = l.sub(0, z + 7); for (const s of [-1, 1]) g.block(s * 4, 0, 0.7, 0.7, 0, 5, 0x4f8a5a); g.box(-4.8, 4.8, 5, 6.2, -0.3, 0.3, GOLD); g.ball(0, 7.2, 0, 0.6, 0xf0c23a, 0.7, 0.9, 10); g.ball(0, 8, 0.6, 0.36, 0xf0c23a, 0.36, 0.36, 8); g.tube([0, 8, 0.9], [0, 7.9, 1.3], 0.1, 0xd8562f, 0.01, 5); g.tube([0, 7, -0.6], [0, 6.4, -1.9], 0.2, 0xd8962f, 0.08, 5);
}

/** Pasar Senen by night turns into the Kue Subuh cake market: the block and its awnings. */
export function kuesubuh(l: Land): void {
  const r = l.ring(), z = last(r); podium(l, r, 18.5, { wall: 0xe2dccb, band: 0x3f7fae, glass: 0x46606c, bands: [9.2, 17.2], slits: 6 }); const f = l.sub(0, z); f.box(-60, 60, 4.8, 5.3, 0, 4.6, 0x3f7fae); for (const x of spread(-58, 58, 15)) f.tube([x, 0, 4.2], [x, 4.8, 4.2], 0.15, STEEL);
  for (const i of range(22)) { const s = f.sub(-55 + i * 5.2, 8 + (i % 2) * 4.4, i % 2 ? Math.PI : 0); stall(f, -55 + i * 5.2, 8 + (i % 2) * 4.4, i % 2 ? Math.PI : 0, i, 3.4); for (const k of range(3)) { s.lathe(-1 + k, 0.3, [[0.24, 0.86], [0.24, 1.02], [0.18, 1.04], [0.18, 1.2]], [0xf0a8b8, 0xf4ecd6, 0x7a4a30][(k + i) % 3], { seg: 10 }); s.ball(-1 + k, 1.24, 0.3, 0.05, 0xd8302a, 0.05, 0.05, 5); } } for (const x of [-40, 0, 40]) billboard(f, x, 10.6, 12, 5.6, 0.7, Math.abs(x / 20));
}

/** Pasar Ikan Modern Muara Baru: a wave of steel roofs over the fish halls by the harbour. */
export function muarabaru(l: Land): void {
  const r = l.ring(), W = 0xe6ebec, B = 0x2f6f9a; front(l, r, 9, { wall: W, trim: B, floors: 2, gap: 5.6, w: 3.6, tall: 0.5, glass: 0x3f6a80, cornice: 0 }); skin(l, (u, v) => [-38 + u * 76, 10.4 + Math.sin(v * Math.PI * 7) * 1.5 + Math.sin(u * Math.PI) * 3.4, 85 - v * 170], 10, 56, 0.35, 0x8fb0bf, 'metal', B); l.walls(r, (w, n) => { for (const x of spread(0, n, Math.round(n / 9))) { w.tube([x, 0, 1.2], [x, 10.6, 1.2], 0.28, WHITE); w.tube([x, 7, 1.2], [x + 2.4, 10.4, 0.6], 0.14, WHITE, 0.14, 5); } }, 6);
  const f = l.sub(0, 82); f.box(-14, 14, 0, 5.4, 0, 0.3, B); for (const x of [-9, -3, 3, 9]) f.pane([[x - 2.6, 0.1], [x + 2.6, 0.1], [x + 2.6, 4], [x - 2.6, 4]], 0.32, 0x3f6070, 4, WHITE); f.box(-16, 16, 5, 5.6, 0, 7, WHITE); for (const x of [-14, 14]) f.tube([x, 0, 6], [x, 5, 6], 0.3, B); const h = f.sub(24, 12); h.block(0, 0, 4, 2, 0, 1.4, STONE); h.sweep(range(9).map((i): V3[] => { const t = i / 8, k = Math.sin(t * Math.PI) ** 0.7, x = -3 + t * 6, y = 3.6 + Math.sin(t * 3.1) * 1.2; return [[x, y + k * 1.1, 0.02], [x, y, k * 0.6 + 0.02], [x, y - k * 1.1, 0.02], [x, y, -k * 0.6 - 0.02]]; }).reverse(), 0x5f9ab0); h.plate([[2.6, 4], [4.6, 5.4], [4, 3.8], [4.6, 2.4]], -0.12, 0.12, B); h.ball(-2.1, 4.3, 0.42, 0.16, 0x15171a);
  for (const i of range(10)) stall(f, -34 + i * 7.6, 16, 0, i, 3, 'fruit');
}

/** Jalan Surabaya: the row of antique stalls, brass lamps, ships' wheels, masks and old suitcases. */
export function surabaya(l: Land): void {
  const f = l.sub(0, 0), Z = Math.min(...l.ring().map((p) => p[1])) + 1; for (const i of range(17)) { const x = -28.4 + i * 3.55; f.box(x - 1.72, x + 1.72, 0, 3.1, Z, Z + 3.4, [0xc9b48f, 0xb9a27a, 0xd3c3a0][i % 3]); f.box(x - 1.5, x + 1.5, 0.1, 2.5, Z + 3.38, Z + 3.44, 0x2a211b); for (const s of [-1.6, 1.6]) f.box(x + s - 0.08, x + s + 0.08, 0, 3, Z + 3.4, Z + 3.6, WOOD); f.box(x - 1.3, x + 1.3, 0, 0.7, Z + 3.5, Z + 4.4, 0x6a4a35); f.box(x - 1.3, x + 1.3, 1.5, 1.56, Z + 3.45, Z + 3.7, WOOD);
    const t = f.sub(x, Z + 3.9); for (const k of range(4)) t.lathe(-1 + k * 0.66, 0, ([[0.12, 0.7], [0.2, 0.9], [0.06, 1.1], [0.14, 1.3]] as P[]).map(([a, y]): P => [a, 0.7 + (y - 0.7) * (0.8 + ((k + i) % 3) * 0.3)]), [0xb7863a, 0x3f6a8f, 0xe5e0d4, 0x6a4a35][(k + i) % 4], { seg: 8 }); if (i % 4 === 0) { t.plate(disc(0.5, 14).map(([a, y]): P => [a, y + 2]), -0.4, -0.34, 0x6a4a35, 'trim', [disc(0.36, 14).map(([a, y]): P => [a, y + 2])]); for (const k of range(8)) { const a = k * 0.785; t.tube([0, 2, -0.36], [Math.cos(a) * 0.68, 2 + Math.sin(a) * 0.68, -0.36], 0.03, WOOD, 0.03, 4); } } if (i % 4 === 2) for (const k of [-0.8, 0, 0.8]) { t.lathe(k, 0.2, [[0.03, 2.6], [0.2, 2.2], [0.24, 2.1]], 0xd0a040, { seg: 8 }); } }
  f.gable(-30.4, 30.4, Z - 0.4, Z + 4.6, 3.1, 1.2, 0x2f6fae, { key: 'metal', wall: 0xc9b48f, over: 0.5 }); for (const x of [-22, -4, 14]) f.prop('bench', x, Z + 6.4, 0.3, 1, 0); f.trees([[-32, 2], [32, 2]], 'treeWide', 1.4);
}

/** Arch over a street known for its food, stalls along both edges; `w` is half the opening. */
function street(l: Land, o: { w: number; col: number; trim: number; len: number; n: number; kind?: 'food' | 'fruit' | 'flower' | 'old'; lanterns?: number; top?: 'fork' | 'bowl' | 'fish' | 'guitar' }): void {
  const { w, col, trim, len, n } = o; for (const s of [-1, 1]) { l.block(s * w, 0, 0.8, 0.8, 0, 6.2, col); l.block(s * w, 0, 1.2, 1.2, 0, 1, STONE); l.lathe(s * w, 0, [[0.5, 6.2], [0.2, 6.8], [0.02, 7.4]], trim, { seg: 8 }); }
  l.plate([[-w, 5.2], [w, 5.2], ...range(13).map((i): P => [w - (i * w) / 6, 6.4 + Math.sin((i / 12) * Math.PI) * 1.4])], -0.22, 0.22, col); for (const s of [0, Math.PI]) { const g = l.sub(0, 0, s); g.box(-w + 1, w - 1, 5.5, 6.2, 0.22, 0.28, trim);
    if (o.top === 'bowl') { g.lathe(0, 0.3, [[0.3, 6.4], [0.9, 7], [1, 7.3]], WHITE, { seg: 16, sz: 0.3 }); for (const k of [-0.2, 0.1]) g.tube([k, 7.2, 0.3], [k + 1.1, 8.4, 0.3], 0.04, 0x8a4a2c, 0.04, 4); } else if (o.top === 'fish') { g.plate(disc(1.1, 18, 0, 0, 0.55).map(([a, b]): P => [a, b + 6.9]), 0.22, 0.4, 0xe0862e); g.plate([[-0.9, 6.9], [-1.9, 7.5], [-1.7, 6.9], [-1.9, 6.3]], 0.22, 0.38, 0xe0862e); } else if (o.top === 'guitar') { g.plate(disc(0.55, 16).map(([a, b]): P => [a - 0.5, b + 6.8]), 0.22, 0.4, 0xb9793a); g.plate(disc(0.42, 16).map(([a, b]): P => [a + 0.2, b + 7]), 0.22, 0.4, 0xb9793a); g.tube([0.3, 7, 0.32], [1.8, 7.6, 0.32], 0.09, 0x5a3a24); } else { g.tube([-0.5, 6.3, 0.3], [-0.5, 7.8, 0.3], 0.07, trim); g.tube([0.5, 6.3, 0.3], [0.5, 7.8, 0.3], 0.07, trim); g.ball(0.5, 7.7, 0.3, 0.2, trim, 0.32, 0.08, 8); for (const k of [-0.12, 0, 0.12]) g.tube([-0.5 + k, 7.4, 0.3], [-0.5 + k, 8, 0.3], 0.03, trim, 0.03, 4); } }
  for (const [i, z] of spread(-len, len, n).entries()) if (Math.abs(z) > 4) for (const s of [-1, 1]) if ((i + (s > 0 ? 1 : 0)) % 2) { stall(l, s * (w + 0.4), z, (-s * Math.PI) / 2, i + (s > 0 ? 3 : 0), 3, o.kind); for (const k of [-1, 1]) l.prop('stool', s * (w - 1), z + k, 0.2, 1); }
  for (const z of spread(-len + 4, len - 4, 5)) { for (const s of [-1, 1]) l.tube([s * w, 0, z + 2.6], [s * w, 5.6, z + 2.6], 0.06, DARK, 0.05, 5); const y = (t: number) => 5.6 - Math.sin(t * Math.PI) * 0.9; l.line(range(9).map((i): V3 => [-w + (i * w) / 4, y(i / 8), z + 2.6]), 0.02, DARK, 3); for (const i of range(7)) { const t = (i + 1) / 8, X = -w + 2 * w * t; if (o.lanterns) l.lathe(X, z + 2.6, [[0.12, y(t) - 0.5], [0.24, y(t) - 0.28], [0.12, y(t) - 0.06]], o.lanterns, { seg: 8 }); else l.ball(X, y(t) - 0.12, z + 2.6, 0.09, 0xffe2a0, 0.12, 0.09, 6); } }
}
export function sabang(l: Land): void { street(l, { w: 7.6, col: 0xa8322a, trim: 0xf0d27a, len: 60, n: 15 }); }
export function jaksa(l: Land): void { street(l, { w: 5.6, col: 0x2f6f8a, trim: 0xf0c23a, len: 44, n: 9, kind: 'old', top: 'guitar' }); }
export function cikiniraya(l: Land): void { street(l, { w: 9, col: 0x3f5a4a, trim: 0xe9dfca, len: 50, n: 9, top: 'bowl' }); for (const s of [-1, 1]) for (const z of [-30, 0, 30]) bench(l, s * 9.6, z, (s * Math.PI) / 2); }
export function pecenongan(l: Land): void { street(l, { w: 8.4, col: 0xb8302a, trim: GOLD, len: 60, n: 15, lanterns: 0xd8301f, top: 'bowl' }); }
export function muarakarang(l: Land): void { street(l, { w: 9, col: 0x2f6fae, trim: 0xf4f0e2, len: 60, n: 15, kind: 'fruit', top: 'fish' }); }

/** Sunter Mall: three floors, blue glass in the middle of a white front. */
export function suntermall(l: Land): void {
  const r = l.ring(), z = last(r); podium(l, r, 15, { wall: 0xe6e3da, band: 0x2f6fae, glass: 0x3f6478, bands: [9.4, 13.8], slits: 7 }); const f = l.sub(0, z); f.sweep([[[-15, 0, 3], [15, 0, 3], [15, 0, 0], [-15, 0, 0]], [[-15, 20, 5], [15, 20, 5], [15, 20, 0], [-15, 20, 0]]] as V3[][], 0x3f7f9a, 'glass'); for (const x of spread(-15, 15, 9)) f.tube([x, 0, 3.05], [x, 20, 5.05], 0.12, WHITE, 0.12, 4); for (const y of range(6)) f.box(-15.1, 15.1, 0.2 + y * 3.9, 0.5 + y * 3.9, 0, 3.2 + y * 0.39, WHITE); f.box(-16, 16, 19.8, 21.4, -2, 5.6, 0x2f6fae); f.box(-13, 13, 4.6, 5.2, 3, 10, WHITE); for (const x of [-11, 11]) f.tube([x, 0, 9], [x, 4.6, 9], 0.24, STEEL); billboard(f, -34, 7, 16, 6, 0.4, 2); billboard(f, 34, 7, 16, 6, 0.4, 4);
}

/** One Belpark: a rounded mall on several levels with a block of flats on its edge. */
export function belpark(l: Land): void {
  const r = l.ring(), z = last(r); podium(l, r, 14.8, { wall: 0xe9e2d2, band: 0xb9774a, glass: 0x46606c, bands: [9.6, 13.6], slits: 5 }); high(l, 'tower', 62.9, { y0: 14.8, floor: 3.2, bay: 3, glass: 0x4a6470, wall: 0xefe9dc, high: 0.55, wide: 0.7, bands: 9.6, finCol: 0xb9774a }); const m = middle(r); l.dome(m[0] - 12, m[1], 14.8, 13, 0x7fa8b4, 5, { key: 'glass' }); for (const i of range(12)) { const a = (i / 12) * 6.283; l.line(range(6).map((k): V3 => { const b = (k / 5) * 1.5; return [m[0] - 12 + Math.sin(a) * Math.cos(b) * 13.1, 14.8 + Math.sin(b) * 5.1, m[1] + Math.cos(a) * Math.cos(b) * 13.1]; }), 0.14, WHITE, 4); } const f = l.sub(2, z - 1.4); f.box(-14, 14, 0, 18.4, -3, 1, 0xb9774a); f.sub(-12, 1).curtain(24, 0.2, 17, { floor: 4.2, bay: 3, glass: 0x3f6a80, high: 0.93 }); f.box(-15, 15, 4.6, 5.2, 0, 8, WHITE); for (const x of [-13, 13]) f.tube([x, 0, 7], [x, 4.6, 7], 0.24, STEEL);
}

/** Kalibata City Square: the low mall at the foot of the red, white and grey blocks of flats. */
export function kalibatacity(l: Land): void {
  const r = l.ring(), z = last(r), C = 0xc8452c; podium(l, r, 9.4, { wall: 0xe6e2d8, band: C, glass: 0x46606c, bands: [8.2], slits: 5 }); l.prism(inset(rect(-15, 15, -28, 12), 1), 9.4, 11.6, 0x8fa8b0); l.gable(-14, 14, -27, 11, 11.6, 3.4, 0xb4c8cf, { alongZ: true, key: 'metal', wall: 0x8fa8b0 }); const f = l.sub(0, z); f.box(-9, 9, 0, 12, 0, 1.2, C); f.pane([[-6, 0.1], [6, 0.1], [6, 4.4], [-6, 4.4]], 1.23, 0x3f6070, 4, WHITE); f.box(-7, 7, 6.4, 10, 1.2, 1.4, WHITE); f.box(-10, 10, 4.8, 5.3, 0, 6, WHITE); for (const x of [-9, 9]) f.tube([x, 0, 5.2], [x, 4.8, 5.2], 0.2, STEEL); for (const i of range(8)) stall(f, -19 + i * 5.4, 10, 0, i); l.trees([[-26, 20], [26, 20], [-26, -10], [26, -10]], 'treeRound', 1.3);
}
/** Epiwalk: a curving row of shops and offices, glass fins and terraces over the walk. */
export function epiwalk(l: Land): void {
  const r = l.ring(), W = 0xe9e9e4; for (const [i, y] of [0, 5.6, 10.4, 15.2, 20].entries()) { const q = inset(r, i * 1.1 - (i ? 0.8 : 0)); l.prism(q, y, y + (i ? 4.8 : 5.6), 0x55646a, 'trim', 0xa9aeab); l.walls(q, (w, n) => { w.curtain(n, y + 0.3, y + (i ? 4.2 : 5), { floor: 4.6, bay: 3, glass: 0x4a7486, high: 0.94 }); w.box(-0.3, n + 0.3, y + (i ? 4.2 : 5), y + (i ? 5 : 5.8), -0.4, 1.6, W); if (i % 2 && n > 3) for (const x of spread(0.4, n - 0.4, Math.max(2, Math.round(n / 1.5)))) w.box(x - 0.06, x + 0.06, y, y + 4.4, 0.4, 1.2, 0xc98a4a, 'trim', true); }, 0.8); }
  const m = middle(r); l.block(m[0], m[1] - 20, 16, 12, 24.8, 27.6, 0xb9bcba); const f = l.sub(4, 72); skin(f, (u, v) => [-14 + u * 28, 6.4 + Math.sin(u * Math.PI) * 2.6, 9 - v * 11], 10, 1, 0.3, 0xb9d0d6, 'trim', STEEL); for (const x of [-12, 12]) f.tube([x, 0, 8], [x, 6.8, 8], 0.22, STEEL);
}
/** ASHTA at District 8: dark glass, warm timber canopies and a lit pool under the towers. */
export function ashta(l: Land): void {
  const r = rect(-22, 17, -39, 22), W = 0xb98a5a; l.prism(r, 0, 21, 0x3a4246, 'trim', 0x6f7a72); l.walls(r, (w, n) => { w.curtain(n, 0.3, 20.4, { floor: 5, bay: 3.4, glass: 0x33505c, high: 0.9 }); for (const y of [5, 10, 15.2]) { w.box(-0.4, n + 0.4, y, y + 0.5, 0, 1.5, 0x26292b); w.box(-0.4, n + 0.4, y - 0.1, y, 0, 1.5, W); } w.box(-0.4, n + 0.4, 20.4, 21.8, -0.4, 0.8, 0x26292b); for (const x of spread(1, n - 1, Math.round(n / 1.6))) w.box(x - 0.05, x + 0.05, 15.6, 20.4, 0.4, 0.7, W, 'trim', true); });
  const f = l.sub(-2, 22); f.box(-15, 15, 5.4, 5.9, 0, 13, 0x26292b); f.box(-15, 15, 5.25, 5.4, 0, 13, W); for (const x of spread(-14.4, 14.4, 25)) f.box(x - 0.08, x + 0.08, 4.9, 5.25, 0, 13, W, 'trim', true); for (const x of [-13.6, -4.6, 4.6, 13.6]) f.tube([x, 0, 12], [x, 5.3, 12], 0.24, 0x26292b); f.pool(rect(-9, -2, 14, 19), 0x2c2f31, 0.7, 0.6, 0x3fae9a); for (const x of spread(-8, -3, 5)) f.jet(x, 16.5, 0, 0.3, 1.6, 0.5, 0.06); for (const i of range(4)) f.box(-9.6 - i * 0.5, -1.4 + i * 0.5, 0, 0.6 - i * 0.14, 13.2 - i * 0.5, 13.7 - i * 0.5, 0xd9a85a); l.trees([[-18, 34], [12, 34]], 'palm', 1.6); for (const [x, z] of [[-10, -20], [6, -8]]) { l.flat(rect(x - 6, x + 6, z - 7, z + 7), 21.05, 0x6f9a55, 'trim'); }
}

/** Pasar Jembatan Besi: twenty-one low rows of stalls under rusty roofs, either side of the market lane. */
export function jembatanbesi(l: Land): void {
  const K = [0x2f6fae, 0xd8432f, 0x3f8f5a, 0xe8b23a];
  for (const [i, id] of ROWS.entries()) {
    const r = l.ring(id), X = r.map((p) => p[0]), Z = r.map((p) => p[1]), [x0, x1, z0, z1] = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)], m = (z0 + z1) / 2; l.prism(r, 0, 3.2, [0xe2dccb, 0xd3dcd6, 0xe6dcc0][i % 3], 'plaster'); l.gable(x0, x1, z0, z1, 3.2, 1.5, [0x9a9f9c, 0xa8705a, 0x7f94a0][i % 3], { key: 'metal', wall: 0xcfc8b9, over: 0.35 });
    // Shops at both ends: one shutter down, one open under an awning, goods in front.
    for (const s of [-1, 1]) { const f = l.sub(s > 0 ? x1 : x0, m, (s * Math.PI) / 2), w = (z1 - z0) / 2 - 0.5, shut = (i + (s > 0 ? 1 : 0)) % 3 === 0; f.box(-w, w, 0.1, 2.5, 0, 0.08, shut ? 0x8f9699 : 0x3a2f28); if (shut) for (const y of range(7)) f.box(-w, w, 0.35 + y * 0.32, 0.4 + y * 0.32, 0.08, 0.13, 0x757c80); else { f.box(-w + 0.2, w - 0.2, 0.1, 0.8, 0.1, 0.9, WOOD); for (const k of range(5)) f.box(-w + 0.4 + (k * (2 * w - 0.8)) / 5, -w + 0.2 + ((k + 1) * (2 * w - 0.8)) / 5, 0.8, 1.02, 0.2, 0.8, [0x5f9a3f, 0xd8432f, 0xe8b23a, 0xe07a2c, 0xb0483a][(k + i) % 5]); } skin(f, (u, v) => [-w + u * 2 * w, 2.75 - v * 0.55, v * 1.5], 1, 1, 0.05, K[i % 4]); }
  }
  // The way in from Jalan Jembatan Besi II: a green gate over the lane between the two halves.
  const [a, b] = [l.ring('w0'), l.ring('e0')], x0 = Math.max(...a.map((p) => p[0])), x1 = Math.min(...b.map((p) => p[0])), z = Math.max(...a.map((p) => p[1])) + 2, g = l.sub((x0 + x1) / 2, z), w = (x1 - x0) / 2 - 0.6; for (const s of [-1, 1]) { g.block(s * w, 0, 0.8, 0.8, 0, 5, 0x2f8f5a); g.block(s * w, 0, 1, 1, 5, 5.3, 0xe8b23a); } g.box(-w, w, 4.9, 6.1, -0.25, 0.25, 0x2f8f5a); g.box(-w + 0.8, w - 0.8, 5.15, 5.85, 0.25, 0.32, 0xe9e4d8); g.gable(-w - 0.6, w + 0.6, -0.8, 0.8, 6.1, 1, 0x9c4f33, { over: 0.2 });
}

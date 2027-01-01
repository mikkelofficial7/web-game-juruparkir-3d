// Palaces, ministries, courts and the great public halls of the state.

import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';
import { bench, cut, DARK, front, GOLD, high, middle, podium, portico, size, skin, STEEL, TILE, WHITE, type V3 } from './Shared';

const CREAM = 0xf3f0e6, GREY = 0xb7b9b5;

/** Istana Merdeka, 1879: white, low and long, six Doric columns in the middle and arched wings. */
export function istanamerdeka(l: Land): void {
  const r = cut(l.ring(), 30); l.pave(rect(-34, 34, 24, 44), 0xd6d0c4); l.lawn(rect(-40, 40, 44, 66), 0.06);
  front(l, r, 9.4, { wall: CREAM, trim: WHITE, gap: 4.4, w: 1.7, tall: 0.62, round: true, shutters: 0xe9e4d4, glass: 0x4a4f4c, foot: 1.3, cornice: 0.8, parapet: 1.1, top: 0xb9b4a8 });
  portico(l, -11, 12, 30, 38, 8.6, 6, { r: 0.75, base: 1.3 }); l.box(-11.2, 12.2, 10.2, 11.6, 29, 38.3, WHITE);
  const f = l.sub(0.5, 30); for (const x of [-7.6, -3.8, 0, 3.8, 7.6]) f.win(x, 1.4, 1.8, 4.6, { frame: GOLD, glass: 0x3a3f3a, sill: null });
  // The gilded Garuda over the entrance, and arches at both ends.
  f.lathe(0, 8.4, [[0.1, 11.6], [0.9, 12.3], [0.5, 13.2], [0.1, 13.6]], GOLD, { seg: 10, sz: 0.3 }); for (const s of [-1, 1]) { f.sweep([[[s * 0.5, 13, 8.3], [s * 0.5, 13, 8.5], [s * 0.4, 12.2, 8.5], [s * 0.4, 12.2, 8.3]], [[s * 2, 13.5, 8.35], [s * 2, 13.5, 8.45], [s * 1.8, 12, 8.45], [s * 1.8, 12, 8.35]]] as V3[][], GOLD); }
  for (const s of [-1, 1]) { const w = l.sub(s * 26, 25.1); w.pane(arch(0, 4.4, 1.3, 4.6), 0.1, 0x55564e, 0, WHITE, 0.4); for (const z of [5, 10]) l.lathe(s * 24, 28 + z, [[0.7, 0], [0.5, 0.6], [0.9, 1.3]], WHITE, { seg: 12 }); }
  l.hip(-18, 18, -26, 18, 9.7, 5, TILE, -1.4); l.flag(0, 52, 17, 3.4); l.pool(disc(5, 28, 0, 60), 0xcfcac0, 0.6, 0.5, 0x4f8d8a); for (const i of range(10)) l.jet(0, 60, Math.sin(i * 0.63) * 3.6, Math.cos(i * 0.63) * 3.6, 2.4, 0.4, 0.05);
  l.rail([[-42, 67], [42, 67]], 0, 2.2, 0xf0ede4, { step: 0.7, r: 0.035 }); for (const x of spread(-42, 42, 13)) { l.block(x, 67, 0.8, 0.8, 0, 2.6, WHITE); l.ball(x, 2.85, 67, 0.3, WHITE); }
  l.trees([[-34, 50], [34, 50], [-26, 58], [26, 58]], 'treeRound', 1.4); l.trees([[-38, 38], [38, 38]], 'palm', 1.8);
}

/** Istana Negara, 1804: fourteen columns under a flat beam, the upper floor and its red roof behind. */
export function istananegara(l: Land): void {
  front(l, cut(l.ring(), 39), 7.6, { wall: CREAM, gap: 4, w: 1.6, tall: 0.66, shutters: 0x7f8f7c, glass: 0x4a4f4c, foot: 0.9, cornice: 0.6, parapet: 0.7 });
  portico(l, -31, 33, 39, 45, 7, 14, { r: 0.5, base: 0.9 }); l.box(-31, 33, 8.6, 9.4, 38.6, 45.2, WHITE);
  front(l, rect(-13, 16, 12, 38), 6, { y0: 8.3, wall: CREAM, gap: 3.4, w: 1.4, tall: 0.55, shutters: 0xa9b0a4, cornice: 0.6 });
  l.hip(-13, 16, 12, 38, 14.4, 3.6, TILE, 0.4); l.hip(-16, 20, -40, 10, 7.9, 5.5, TILE, -1);
  const f = l.sub(1, 38); f.lathe(0, 0.3, [[0.1, 11], [1, 11.4], [1, 12.4], [0.1, 12.9]], GOLD, { seg: 12, sz: 0.3 });
  for (const s of [-1, 1]) { f.box(s * 4.6 - 0.3, s * 4.6 + 0.3, 8.4, 14, 0, 0.35, WHITE); f.box(s * 14.4 - 0.4, s * 14.4 + 0.4, 8.4, 14, 0, 0.3, WHITE); }
  l.pave(rect(-33, 35, 46, 56)); l.lawn(disc(17, 40, 1, 72, 0.8), 0.14); l.flag(1, 68, 18, 3.6); l.lathe(1, 74, [[2.2, 0.1], [2, 0.7], [0.4, 1], [0.6, 1.6]], STEEL, { seg: 16 });
  for (const s of [-1, 1]) l.trees([[1 + s * 11, 72]], 'treeRound', 1.9);
}

/** Gedung Pancasila, 1830: eight fluted Doric columns across the whole front. */
export function pancasila(l: Land): void {
  const [x0, x1] = [-15.4, 15.4]; front(l, cut(l.ring(), 9), 9, { wall: CREAM, gap: 4.4, w: 1.6, tall: 0.6, shutters: 0xdcd6c6, foot: 0.8, cornice: 0.7, parapet: 1.5 });
  l.box(x0, x1, 0, 0.7, 9, 16, 0xc9c3b5); l.steps(x0, x1, 16, 17.6, 0.7, 0xd3cdc0, 4);
  for (const x of spread(x0 + 1.1, x1 - 1.1, 8)) { l.column(x, 14.7, 0.72, 0.7, 7.8, WHITE, { seg: 18 }); for (const i of range(9)) { const a = (i / 9) * Math.PI - Math.PI / 2; l.tube([x + Math.sin(a) * 0.73, 1.5, 14.7 + Math.cos(a) * 0.73], [x + Math.sin(a) * 0.62, 7, 14.7 + Math.cos(a) * 0.62], 0.05, 0xd9d6cb, 0.05, 3); } }
  l.box(x0 - 0.2, x1 + 0.2, 7.8, 9.6, 9, 16.1, WHITE); l.box(x0 - 0.7, x1 + 0.7, 9.5, 10.1, 8.6, 16.7, WHITE); l.box(x0, x1, 10.1, 11.5, 9, 15.9, WHITE);
  const f = l.sub(0, 9); for (const x of spread(-11, 11, 5)) f.pane(arch(x, 2.1, 0.8, 5), 0.06, 0x55483a, 0, WHITE, 0.25);
  // Red and white bunting between the columns.
  for (const i of range(7)) { const a = x0 + 1.1 + i * 4.09; for (const [k, c] of [[0, 0xc8202c], [0.3, 0xf4f3ef]] as const) l.plate(range(9).map((q): P => [a + (q * 4.09) / 8, 8.8 - k - Math.sin((q / 8) * Math.PI) * 0.8]).concat(range(9).map((q): P => [a + ((8 - q) * 4.09) / 8, 8.8 - k - 0.3 - Math.sin((q / 8) * Math.PI) * 0.9])), 16.12, 16.18, c); }
  l.lathe(0, 15.6, [[0.1, 11.5], [0.8, 12.1], [0.5, 12.9], [0.1, 13.3]], 0x7a5a2c, { seg: 10, sz: 0.4 }); l.hip(-14, 14, -15, 8, 9.4, 4.4, TILE, -1.2);
  l.pave(rect(-17, 17, 17.6, 25)); l.lawn(rect(-17, 17, 25, 33)); l.trees([[-14, 28], [14, 28]], 'palm', 1.7);
}

/** The foreign ministry: a twelve-storey slab in white bands behind the old house. */
export function kemlu(l: Land): void {
  const r = l.ring(); high(l, 'main', 44.4, { floor: 3.7, bay: 3.2, glass: 0x4a5f66, wall: 0xe6e4dc, high: 0.52, wide: 0.92, bands: 3.7, finCol: WHITE, crown: 3, plant: 'none' });
  l.walls(r, (w, n) => { if (n > 14) for (const x of spread(0, n, Math.round(n / 9.6) + 1)) w.box(x - 0.45, x + 0.45, 0, 42, 0, 0.9, 0xd6d3c8); w.box(-0.4, n + 0.4, 4.4, 5.2, -0.3, 2.2, WHITE); });
}

/** Museum Kebangkitan Nasional, the STOVIA school of 1899: white ranges round green courts. */
export function kebangkitan(l: Land): void {
  const r = l.ring(), W = 10; l.lawn(inset(r, W)); l.pave(inset(r, W + 14), 0xcdbfa8, 0.07);
  l.walls(r, (w, n) => {
    w.box(0, n, 0, 5.8, -W, 0, 0xeef0f0, 'plaster'); w.gable(0, n, -W, 0, 5.9, 3.4, TILE, { over: 0.5 }); w.box(-0.1, n + 0.1, 0, 0.8, 0, 0.15, 0x7e8a92); w.box(-0.1, n + 0.1, 5.5, 6.1, 0, 0.5, WHITE);
    for (const x of spread(3, n - 3, Math.max(2, Math.round(n / 5)))) if (n > 9) { w.win(x, 1.4, 1.5, 3, { round: true, frame: 0x8c979e, glass: 0x4a555a, bars: 3 }); w.box(x - 1.2, x + 1.2, 4.7, 4.95, 0, 0.2, 0x8c979e); }
    // An arcade on the court side.
    const c = w.sub(0, -W); for (const x of spread(W, n - W, Math.max(2, Math.round((n - 2 * W) / 4)))) if (n > 3 * W) c.block(x, -2.4, 0.4, 0.4, 0, 3.4, WHITE); if (n > 3 * W) { c.box(W, n - W, 3.3, 3.6, -2.7, 0, 0xd9d3c4); }
  }, 6);
  // The pedimented entrance with grey quoins, and the hall in the middle court.
  const [x0, x1] = size(r).map((v) => v * 0) as P, z = Math.max(...r.map((p) => p[1])), f = l.sub(x0 + x1, z);
  f.box(-8, 8, 0, 7.4, -3, 0.9, 0xeef0f0); f.pediment(-8.2, 8.2, 7.4, 3, 0, 1.4, WHITE); for (const s of [-1, 1]) for (const i of range(9)) f.box(s * 7.4 - 0.6, s * 7.4 + 0.6, 0.1 + i * 0.8, 0.7 + i * 0.8, 0.9, 1.05, 0x8c979e);
  f.pane(arch(0, 3, 0.2, 3.6), 0.95, 0x4a3a2c, 0, 0x8c979e, 0.35); for (const s of [-1, 1]) f.win(s * 4.6, 1.4, 1.5, 3, { z: 0.96, round: true, frame: 0x8c979e, bars: 3 }); f.flag(0, 0.4, 5, 2, 10.2);
  const h = l.ring('hall'), [m, q] = [middle(h), size(h)]; front(l, h, 5, { wall: 0xeef0f0, gap: 4, round: true, frame: 0x8c979e }); l.hip(m[0] - q[0] / 2, m[0] + q[0] / 2, m[1] - q[1] / 2, m[1] + q[1] / 2, 5.2, 3.6, TILE, 0.8);
  l.trees([[-50, -14], [50, -14], [-46, 24], [46, 24], [0, -26]], 'treeWide', 1.4);
}

/** Perpustakaan Nasional: the old town house in front, the 126 m tower with its great white frame behind. */
export function perpusnas(l: Land): void {
  const p = l.ring('podium'); podium(l, p, 22.2, { wall: 0xe3e1d8, glass: 0x3d5966, bands: [10.5, 21], slits: 7 }); podium(l, l.ring('back'), 18.5, { wall: 0xd9d6cc });
  const t = l.ring(), [m, q] = [middle(t), size(t)], [a, b] = [q[0] / 2, q[1] / 2]; l.tower(t, 20, 116, { floor: 3.9, bay: 2.6, glass: 0x26364a, wall: 0x46576a, high: 0.84, wide: 0.9, fin: 0.3, finCol: 0x6f8092 });
  // Dark glass in a white frame open to the street, white strips down the corners behind, and a great thin plate floating over the roof.
  const w = l.sub(m[0], m[1]), F = 0xf0f0ec; for (const s of [-1, 1]) { w.box(s * (a - 2) - 3.4, s * (a - 2) + 3.4, 20, 118, b - 7, b + 2.4, F); w.box(s * a - 0.9, s * a + 0.9, 20, 116, -b - 0.8, -b + 3, F); for (const y of range(19)) w.box(s * (a - 2) - 3.45, s * (a - 2) + 3.45, 25 + y * 5, 25.15 + y * 5, b - 7.05, b + 2.45, 0xcfd2d0); }
  w.box(-a + 1.4, a - 1.4, 104, 118, b - 7, b + 2.4, F); w.box(-a + 3, a - 3, 116, 121, -b + 3, b - 3, 0x3a4653); for (const x of [-a + 2, a - 2]) for (const z of [-b + 2, b - 2]) w.block(x, z, 0.9, 0.9, 116, 123, 0xc9cdcc);
  w.sweep([[[-a - 3, 122.6, b + 4], [a + 3, 122.6, b + 4], [a + 3, 122.6, -b - 4], [-a - 3, 122.6, -b - 4]], [[-a - 5, 124, b + 6], [a + 5, 124, b + 6], [a + 5, 124, -b - 6], [-a - 5, 124, -b - 6]]], 0xdfe2e1);
  // Slanting canopy of the foyer, as if a book lay open.
  skin(l, (u, v) => [-24 + u * 50, 12 + Math.abs(u - 0.5) * 9, 62 - v * 20], 8, 1, 0.5, 0xeeece4);
  const h = l.ring('front'), z1 = Math.max(...h.map((c) => c[1])), [c, s] = [middle(h), size(h)]; front(l, cut(h, z1 - 5), 5.6, { wall: CREAM, gap: 4, w: 1.5, shutters: 0x7f8f7c, round: false }); portico(l, c[0] - s[0] * 0.42, c[0] + s[0] * 0.42, z1 - 5, z1, 4.8, 8, { r: 0.36, base: 0.6 });
  l.hip(c[0] - s[0] / 2, c[0] + s[0] / 2, c[1] - s[1] / 2, z1 - 4, 6.4, 5, 0xb07468, 0.6);
}

/** The former post office (Pos Bloc): a barrel hall with a great fan window between two square towers. */
export function posbloc(l: Land): void {
  const W = 0xf2efe6, r = l.ring(), z = 44; front(l, r.map(([x, q]): P => [x, Math.min(q, 38)]), 9.6, { wall: W, floors: 2, gap: 4.6, w: 1.6, tall: 0.62, glass: 0x4a5a58, frame: 0x6b7a5f, bars: 3, cornice: 0.7 });
  l.hip(-29, -9, -26, 36, 9.9, 6, TILE, 0.6); l.hip(9, 29, -26, 36, 9.9, 6, TILE, 0.6); l.hip(-29, 29, -43, -26, 9.9, 5, TILE, 0.4);
  skin(l, (u, v) => { const a = Math.PI * (1 - u); return [Math.cos(a) * 10.4, 9.2 + Math.sin(a) * 9.4, 41 - v * 66]; }, 14, 1, 0.5, TILE, 'tiles');
  const f = l.sub(0, 41); f.plate(arch(0, 20.8, 0, 9.2, 9.8, 18), -1, 0.4, W); f.pane(arch(0, 14.6, 7.6, 9.2, 7.2, 18), 0.44, 0x5f8a86, 0, WHITE, 0.5);
  for (const i of range(9)) { const a = ((i + 1) / 10) * Math.PI; f.tube([0, 9.2, 0.55], [Math.cos(a) * 7.1, 9.2 + Math.sin(a) * 7, 0.55], 0.11, WHITE, 0.11, 4); } f.line(range(13).map((i): V3 => [Math.cos((i / 12) * Math.PI) * 3.6, 9.2 + Math.sin((i / 12) * Math.PI) * 3.6, 0.55]), 0.11, WHITE, 4); f.box(-7.3, 7.3, 9, 9.3, 0.4, 0.65, WHITE);
  for (const x of [-6, -2, 2, 6]) f.pane([[x - 1.3, 0.1], [x + 1.3, 0.1], [x + 1.3, 4], [x - 1.3, 4]], 0.44, 0x4a5a58, 4, 0x6b7a5f); f.box(-10, 10, 4.6, 5.1, 0.4, 3, WHITE); for (const x of [-9, -4, 4, 9]) f.tube([x, 0, 2.7], [x, 4.6, 2.7], 0.16, W);
  for (const s of [-1, 1]) { const t = l.sub(s * 14, 40); t.box(-3.8, 3.8, 0, 14.6, -3.8, 3.8, W); t.walls(rect(-3.8, 3.8, -3.8, 3.8), (q) => { q.win(3.8, 10.6, 3.6, 2.6, { frame: 0x6b7a5f, bars: 4 }); q.win(3.8, 5.6, 1.5, 2.8, { frame: 0x6b7a5f }); q.win(3.8, 1.2, 1.5, 2.8, { frame: 0x6b7a5f }); q.box(-0.3, 7.9, 14.2, 14.9, 0, 0.5, WHITE); q.box(-0.1, 7.7, 9.6, 10, 0, 0.2, WHITE); }); t.hip(-3.8, 3.8, -3.8, 3.8, 14.8, 4, TILE, 0.9); }
  l.pave(rect(-30, 30, 44, 58), 0xb9a893); for (const x of [-22, 22]) { l.trees([[x, 50]], 'treeRound', 1.4); bench(l, x - 4, 50); }
}

/** Gedung Djuanda, the finance ministry: twin twenty-storey towers with upright ribs. */
export function djuanda(l: Land): void {
  podium(l, l.ring(), 13, { wall: 0xcfc7b8, glass: 0x3a4a50, bands: [12] });
  for (const id of ['one', 'two']) { high(l, id, 74, { y0: 13, floor: 3.4, bay: 3, glass: 0x3f4f55, wall: 0xd8d0c0, high: 0.62, wide: 0.7, fin: 0.7, finCol: 0xe6dfd0, crown: 5 }); l.prism(inset(l.ring(id), -0.9), 67, 70.5, 0xe6dfd0); const [x, z] = middle(l.ring(id)); l.prism(disc(9, 4, x, z), 74, 77, 0xb9b1a2); }
}

/** Gedung A.A. Maramis, Daendels' palace of 1809: 175 m of white windows behind tall palms. */
export function maramis(l: Land): void {
  front(l, l.ring(), 15.6, { wall: 0xf4f2ea, trim: 0xe9e2cc, floors: 3, gap: 4.6, w: 1.6, tall: 0.6, shutters: 0xd9cfa8, glass: 0x55605f, foot: 1, cornice: 0.9, parapet: 0.8 });
  l.hip(-87, 87, -14, 14, 16, 5.5, 0xa5583f, -0.6); const f = l.sub(0, 15);
  f.box(-13, 13, 0, 17.4, -2, 1.4, 0xf4f2ea); for (const x of spread(-11.4, 11.4, 6)) f.column(x, 2, 0.55, 5.6, 15.6, WHITE); f.box(-13, 13, 5, 5.7, 0, 3, WHITE); f.box(-13.4, 13.4, 15.6, 17.2, 0, 3, WHITE); f.pediment(-13.6, 13.6, 17.2, 4.4, 0, 3.2, WHITE);
  for (const x of spread(-9.2, 9.2, 5)) { f.pane(arch(x, 2.4, 0.2, 3.4), 1.45, 0x5a4a38, 0, 0xe9e2cc, 0.25); f.win(x, 7, 1.7, 3.4, { z: 1.46, shutters: 0xd9cfa8 }); f.win(x, 11.6, 1.7, 2.8, { z: 1.46, shutters: 0xd9cfa8 }); }
  l.lawn(rect(-86, 86, 20, 32), 0.06); l.trees(spread(-80, 80, 15).filter((x) => Math.abs(x) > 8).map((x): P => [x, 26]), 'palm', 2.1); l.flag(0, 26, 15, 3);
}

/** Mahkamah Konstitusi: nine pillars and a golden dome before a sixteen-storey tower. */
export function mk(l: Land): void {
  const t = rect(-12.8, 12.8, -34, 6), S = 0xc9c6bb; l.tower(t, 0, 50, { floor: 3.4, bay: 2.8, glass: 0x4f6672, wall: 0xc3cacb, high: 0.66, wide: 0.66 });
  // Tall ribs all the way up, and a crown that steps back three times under a short mast.
  l.walls(t, (w, n) => { for (const x of spread(0, n, Math.round(n / 2.8) + 1)) w.box(x - 0.32, x + 0.32, 0, 51, 0, 0.7, 0xd5dada); w.box(-0.7, n + 0.7, 49.4, 51.4, -0.4, 1, 0xd5dada); });
  for (const [k, y, h] of [[0.86, 51, 4], [0.68, 55, 4], [0.48, 59, 3.6]]) { const r = rect(-12.8 * k, 12.8 * k, -14 - 20 * k, -14 + 20 * k); l.prism(r, y, y + h, 0xc3cacb); l.walls(r, (w, n) => { for (const x of spread(0, n, Math.round(n / 2.4) + 1)) w.box(x - 0.3, x + 0.3, y, y + h + 1, 0, 0.5, 0xd5dada); }); } l.tube([0, 62, -14], [0, 74, -14], 0.3, 0xc9cdcc, 0.05);
  // The court in front: a temple nine columns wide on a high flight of steps, a grey ribbed dome behind its beam.
  l.box(-13.4, 13.4, 0, 2.6, 6, 33.6, 0xa9a396); l.steps(-13, 13, 33.6, 40, 2.6, 0xb5ae9f, 14); l.box(-12.8, 12.8, 2.6, 15, 6, 27, S);
  for (const x of spread(-12, 12, 9)) l.column(x, 31.6, 0.72, 2.6, 15, 0xd6d3c8); for (const s of [-1, 1]) l.column(s * 12, 28.6, 0.72, 2.6, 15, 0xd6d3c8);
  l.box(-13.6, 13.6, 15, 18.2, 6, 33, 0xd0cdc2); l.box(-14, 14, 18.2, 18.9, 6, 33.5, 0xdcd9ce); l.box(-13.7, 13.7, 15.9, 16.1, 33, 33.1, 0xa9a69b);
  const f = l.sub(0, 27); for (const x of spread(-9.6, 9.6, 5)) f.pane([[x - 1.6, 2.7], [x + 1.6, 2.7], [x + 1.6, 12.6], [x - 1.6, 12.6]], 0.06, 0x35434b, 4, S, 0.2);
  l.lathe(0, 21, [[8, 18.9], [8, 21], [8.5, 21], [8.5, 21.6]], S, { seg: 32 }); l.dome(0, 21, 21.6, 7.9, 0x77837f, 5.4); for (const i of range(20)) { const a = (i / 20) * Math.PI * 2; l.line(range(7).map((k): V3 => { const b = (k / 6) * 1.5; return [Math.sin(a) * Math.cos(b) * 8, 21.6 + Math.sin(b) * 5.5, 21 + Math.cos(a) * Math.cos(b) * 8]; }), 0.13, 0x93a09b, 4); }
  l.lathe(0, 21, [[1.1, 26.6], [1.1, 28.2], [1.4, 28.3], [0.7, 29.2], [0.05, 30.4]], 0x77837f, { seg: 12 }); l.flag(0, 46, 14, 2.8);
}

/** Balai Kota: the governor's white house with its columns, and the banded 24-storey block behind. */
export function balaikota(l: Land): void {
  const r = l.ring(), z = Math.max(...r.map((p) => p[1])), xs = r.filter((p) => p[1] > z - 1).map((p) => p[0]), [a, b] = [Math.min(...xs), Math.max(...xs)];
  front(l, cut(r, z - 5), 8.4, { wall: CREAM, floors: 2, gap: 4, w: 1.5, shutters: 0x5f7a62, cornice: 0.7, parapet: 0.6 }); portico(l, a, b, z - 5, z, 7.6, 8, { r: 0.5, base: 0.7 }); const [m, q] = [middle(r), size(r)]; l.hip(m[0] - q[0] / 2, m[0] + q[0] / 2, m[1] - q[1] / 2, z - 5, 8.6, 5, TILE, -0.8);
  for (const id of ['b', 'c']) front(l, l.ring(id), 7.8, { wall: CREAM, floors: 2, gap: 4.2, shutters: 0x5f7a62, cornice: 0.5 }); front(l, l.ring('annex'), 4.4, { wall: CREAM, gap: 4.4, cornice: 0.4 });
  const t = l.ring('tower'); high(l, 'tower', 88.8, { y0: 8, floor: 3.7, bay: 3.4, glass: 0x3f5560, wall: 0xe9e9e4, high: 0.5, wide: 0.97, crown: 6 }); l.walls(t, (w, n) => { for (const y of range(20)) w.box(-0.7, n + 0.7, 10 + y * 3.7, 11.2 + y * 3.7, 0, 0.9, WHITE); w.box(-1, n + 1, 81, 86, -0.5, 1.1, 0xdfe2e2); }, 2); podium(l, inset(t, 0.2), 8, { wall: 0xe3e1d8 });
  l.pave(rect(a - 6, b + 6, z + 1, z + 12)); l.flag((a + b) / 2, z + 9, 13, 2.8);
}

/** The parliament: two green shells spread like wings over the hall, and the slabs of members' offices. */
export function dpr(l: Land): void {
  l.prism(disc(44, 40), 0, 7.5, 0xd9d6cc); l.walls(disc(44, 40), (w, n) => { w.curtain(n, 0.6, 6.2, { floor: 5.6, bay: 3.5, glass: 0x3f4f52 }); w.box(-0.1, n + 0.1, 6.4, 7.9, 0, 1.6, WHITE); });
  l.lathe(0, 0, [[31, 7.5], [35, 13], [47, 18.4]], 0x9a7a5c, { seg: 48 }); for (const i of range(40)) { const a = (i / 40) * Math.PI * 2; if (Math.cos(a) < 0.94) l.tube([Math.sin(a) * 34, 7.5, Math.cos(a) * 34], [Math.sin(a) * 47.6, 18, Math.cos(a) * 47.6], 0.5, 0xe6e2d6, 0.35, 5); }
  const y = (x: number, z: number) => { const q = Math.hypot(x, z) / 52, dip = Math.exp(-((x / 11) ** 2)) * (4.5 + 8 * Math.max(0, z / 52) ** 0.7); return 17.6 + 13.4 * Math.sqrt(Math.max(0, 1 - q * q * 0.98)) - dip; };
  for (const s of [-1, 1]) skin(l, (u, v) => { const q = s > 0 ? u : 1 - u, a = 0.035 + v * (Math.PI - 0.07), [x, z] = [Math.sin(a) * 52 * q * s + s * 0.5, Math.cos(a) * 52 * q]; return [x, y(x, z), z]; }, 12, 22, 1.1, 0x4f9a78, 'trim');
  for (const s of [-1, 1]) l.line(range(23).map((i): V3 => { const a = 0.035 + (i / 22) * (Math.PI - 0.07), [x, z] = [Math.sin(a) * 52 * s + s * 0.5, Math.cos(a) * 52]; return [x, y(x, z) - 0.5, z]; }), 0.7, 0xe6e2d6, 5);
  // The ceremonial stairs rise into the cleft between the wings.
  l.sweep([[[-8, 0, 66], [8, 0, 66], [8, 0, 40], [-8, 0, 40]], [[-5, 14, 40], [5, 14, 40], [5, 14, 36], [-5, 14, 36]]] as V3[][], 0xcfcabd); for (const i of range(26)) l.box(-7.8 + i * 0.11, 7.8 - i * 0.11, i * 0.53, i * 0.53 + 0.35, 64.6 - i, 66 - i, 0xe3dfd3);
  for (const s of [-1, 1]) l.sweep([[[s * 8.6 - 0.6, 0, 66], [s * 8.6 + 0.6, 0, 66], [s * 8.6 + 0.6, 1.4, 66], [s * 8.6 - 0.6, 1.4, 66]], [[s * 5.6 - 0.6, 12.6, 40], [s * 5.6 + 0.6, 12.6, 40], [s * 5.6 + 0.6, 15.4, 40], [s * 5.6 - 0.6, 15.4, 40]]].map((q) => q as V3[]), WHITE);
  high(l, 'one', 85, { floor: 3.6, bay: 3.6, glass: 0x4a5a60, wall: 0xe9e7df, high: 0.5, wide: 0.88, bands: 3.6, finCol: WHITE }); for (const [id, h] of [['two', 14.8], ['three', 37], ['four', 14], ['five', 14]] as const) { high(l, id, h, { floor: 3.7, bay: 4, glass: 0x4a5a60, wall: 0xe6e3da, high: 0.55, wide: 0.86, bands: 3.7, finCol: WHITE, crown: 2 }); }
  // Pool and the black steel sculpture before the stairs.
  l.pool(disc(13, 36, 0, 84), 0xcfcac0, 0.7, 0.8, 0x4a7f86); for (const i of range(5)) { const a = i * 1.26; l.line([[Math.sin(a) * 3, 0.3, 84 + Math.cos(a) * 3], [Math.sin(a + 0.5) * 2.2, 5 + i * 0.7, 84 + Math.cos(a + 0.5) * 2.2], [Math.sin(a + 1.6) * 3.4, 8 + (i % 2) * 2, 84 + Math.cos(a + 1.6) * 3.4]], 0.5, 0x3a3f42, 6); } l.ball(0, 7.4, 84, 1.4, 0x3a3f42);
  for (const x of [-20, 20]) l.flag(x, 74, 20, 3.4); l.trees([[-40, 62], [40, 62], [-30, 74], [30, 74]], 'palm', 1.9);
}

/** Manggala Wanabakti: the flower-shaped timber hall and museum, with the three-winged ministry behind. */
export function manggala(l: Land): void {
  const r = l.ring(), B = 0x8a6242, [m] = [middle(r)]; l.prism(r, 0, 11, 0xb08a66, 'trim', 0x7a5a42); l.walls(r, (w, n) => { if (n > 1.6) { w.curtain(n, 0.4, 4, { floor: 3.6, bay: 2.4, glass: 0x4a4f48 }); for (const x of spread(0.2, n - 0.2, Math.max(2, Math.round(n / 0.8)))) w.box(x - 0.12, x + 0.12, 4.4, 10.6, 0, 0.25, B, 'trim', true); } w.box(-0.2, n + 0.2, 10.4, 11.6, -0.3, 0.7, 0x6b4a33); }, 0.6);
  l.lathe(m[0], m[1], [[19, 11], [12, 15], [4, 18.4], [0.1, 19]], 0x7a4a38, { seg: 12, flat: true, key: 'tiles' });
  front(l, l.ring('hall'), 7.4, { wall: 0xd9cdb8, floors: 2, gap: 4, trim: B }); high(l, 'block', 29.6, { floor: 3.7, bay: 3.4, glass: 0x4a4f4a, wall: 0xcdbda4, high: 0.55, wide: 0.84, bands: 3.7, finCol: B, crown: 3, plant: 'none' });
  // Slices of giant trunks lie by the entrance.
  for (const [x, z, q] of [[-14, 33, 1.6], [-9, 35, 1.2], [12, 34, 1.8]]) { l.tube([x - 1.4, q, z], [x + 1.4, q, z], q, 0x6b4a33, q, 16); for (const s of [-1, 1]) l.sub(x + s * 1.41, z, (s * Math.PI) / 2).plate(disc(q * 0.9, 18).map(([a, b]): P => [a, b + q]), 0, 0.03, 0xc79a6a, 'trim', [], false); }
  l.trees([[-24, 30], [24, 30], [-30, 6], [34, 20]], 'treeWide', 1.7);
}

/** Naskah Proklamasi: the 1920s house where the declaration was written; low wings, a tower-like upper floor, brown roofs. */
export function naskah(l: Land): void {
  const W = 0xf6f3e8, Y = 0xe5d27a, T = 0x7a5a48; front(l, l.ring(), 4.6, { wall: W, trim: Y, gap: 3.6, w: 1.9, tall: 0.5, glass: 0x4a5a5c, frame: WHITE, cornice: 0.5 });
  front(l, rect(-9, 9, -8, 5), 4, { y0: 4.8, wall: W, trim: Y, gap: 3, w: 1.6, tall: 0.5, frame: WHITE, cornice: 0.4 }); l.hip(-9, 9, -8, 5, 9, 4.2, T, 0.9); for (const s of [-1, 1]) l.box(s * 12 - 2.6, s * 12 + 2.6, 4.7, 5.6, -8, 8.4, W);
  l.box(-5, 5, 0, 0.5, 8, 13, 0xb9b0a0); for (const x of [-4.4, -1.5, 1.5, 4.4]) l.block(x, 12.4, 0.5, 0.5, 0.5, 4, W); l.box(-5.4, 5.4, 4, 4.8, 8, 13.3, Y); l.rail([[-5, 12.8], [5, 12.8]], 4.8, 0.9, W, { step: 0.4 }); l.sub(0, 9.1).pane([[-1.1, 0.5], [1.1, 0.5], [1.1, 3.2], [-1.1, 3.2]], 0.05, 0x5a4a38, 0, Y);
  l.lawn(rect(-20, 20, 14, 34), 0.06); l.path([[0, 13], [0, 34]], 3, 0xb9a893, 0.13); l.flag(6, 20, 12, 2.6); l.trees([[-16, 24], [16, 26]], 'palm', 1.6); l.trees([[-18, 16], [18, 16]], 'shrub', 1.6);
}

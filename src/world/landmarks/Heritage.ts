// Old houses, temples, churches and mosques of the second round, and the wooden drawbridge.

import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';
import { cross, DARK, front, GOLD, middle, minaret, onion, portico, size, skin, STEEL, TILE, WHITE, type V3 } from './Shared';

const BOARD = 0x5a2f26, GREEN = 0x2f7f5a;

/** Gedung Arsip Nasional, Reinier de Klerk's country house of 1760. */
export function arsip(l: Land): void {
  const r = l.ring(), W = 0xf4f2ec; l.prism(r, 0, 9.6, W, 'plaster', null); l.hip(-12.3, 12.3, -11.2, 11.2, 9.8, 6.4, TILE, 1.1);
  l.walls(r, (w, n) => {
    w.box(-0.1, n + 0.1, 0, 0.9, 0, 0.12, 0x9a948a); w.box(-0.3, n + 0.3, 9.1, 9.8, 0, 0.7, WHITE); w.box(-0.05, n + 0.05, 5, 5.25, 0, 0.12, 0xdedace);
    for (const x of spread(1.9, n - 1.9, 9)) { const mid = Math.abs(x - n / 2) < 0.4; for (const y of mid ? [5.9] : [1.4, 5.9]) { w.win(x, y, 1.15, y < 2 ? 3 : 2.5, { shutters: BOARD, frame: 0x6b3a2c, bars: 3, glass: 0x3a4346 }); } }
  });
  // The carved and gilded doorway.
  const f = l.sub(0, 11.15); f.box(-1.5, 1.5, 0.4, 4.9, 0, 0.12, GOLD); f.box(-1.1, 1.1, 0.4, 3.6, 0.1, 0.2, 0x5a2a20); f.box(-0.04, 0.04, 0.4, 3.6, 0.2, 0.24, GOLD); for (const i of range(5)) f.lathe(-0.8 + i * 0.4, 0.2, [[0.02, 3.7], [0.16, 4.1], [0.04, 4.6]], 0xf0d27a, { seg: 8, sz: 0.4 }); f.steps(-2.2, 2.2, 0, 1.5, 0.5, 0xb9b3a6, 3);
  for (const s of [-1, 1]) {
    l.tube([s * 5, 15.8, 0], [s * 5, 17.6, 0], 0.4, WHITE, 0.3, 6); l.ball(s * 1.2, 16.4, 0, 0.3, WHITE);
    const p = l.sub(s * 20, 14); front(p, rect(-4.4, 4.4, -4.4, 4.4), 4.2, { wall: W, gap: 2.9, w: 0.95, tall: 0.55, shutters: BOARD, frame: 0x6b3a2c, foot: 0.6, cornice: 0.3 }); p.hip(-4.4, 4.4, -4.4, 4.4, 4.4, 3.4, TILE, 0.9);
    l.box(s > 0 ? 24.4 : -27.4, s > 0 ? 27.4 : -24.4, 0, 2.6, 13, 13.4, W); l.trees([[s * 15, 24]], 'palm', 1.4);
  }
  l.lawn(rect(-26, 26, 13, 32), 0.06); l.path([[0, 12.6], [0, 32]], 3.2, 0xb9a893, 0.14); l.pool(disc(2.6, 24, 0, 23), 0x8f887c, 0.6, 0.4, 0x4f8d8a);
}

/** Rumah Heritage, a corner villa of the 1930s in Menteng. */
export function rumahheritage(l: Land): void {
  const r = l.ring(), [m, q] = [middle(r), size(r)], z = Math.max(...r.map((p) => p[1])); front(l, r, 4.6, { wall: 0xf2eddf, gap: 3.6, w: 1.6, tall: 0.5, shutters: 0x3f6a55, frame: WHITE, cornice: 0.4 });
  l.hip(m[0] - q[0] / 2, m[0] + q[0] / 2, m[1] - q[1] / 2, m[1] + q[1] / 2, 4.8, 5.4, 0x9c4f33, 0.9); front(l, rect(m[0] - 3.4, m[0] + 3.4, m[1] - 2, z - 2), 4, { y0: 4.6, wall: 0xf2eddf, gap: 2.2, w: 1.3, tall: 0.5, frame: WHITE, cornice: 0.3 }); l.gable(m[0] - 3.4, m[0] + 3.4, m[1] - 2, z - 2, 8.6, 3, 0x9c4f33, { alongZ: true, over: 0.8, wall: 0xf2eddf });
  const f = l.sub(m[0], z); f.box(-4, 4, 0, 0.45, 0, 3, 0x9a5a44); for (const x of [-3.7, -1.3, 1.3, 3.7]) f.column(x, 2.6, 0.17, 0.45, 3.1, WHITE); f.tier(0, 1.6, 4.5, 2.1, 3.1, 3.6, 0.5, 4.2, 0x9c4f33); f.pane([[-0.9, 0.45], [0.9, 0.45], [0.9, 2.8], [-0.9, 2.8]], 0.06, 0x4a3a2c, 0, 0x3f6a55); for (const i of range(3)) f.pane([[-0.8 + i * 0.6, 2.95], [-0.4 + i * 0.6, 2.95], [-0.4 + i * 0.6, 3.05], [-0.8 + i * 0.6, 3.05]], 0.06, [0xc8452c, 0xe0b23a, 0x3f7fae][i], 0, null);
  for (const s of [-1, 1]) f.prop('pot', s * 3.2, 1, 0, 1.2);
}

/** Masjid Ramlie Musofa by Lake Sunter: the Taj Mahal in white marble. */
export function ramlie(l: Land): void {
  const W = 0xf5f4f0, S = 0xe3e1da, r = l.ring(); l.prism(r, 0, 1.6, S, 'trim', 0xe9e7e0); const b = inset(r, 2.6), [m, q] = [middle(b), size(b)], [a, c] = [q[0] / 2, q[1] / 2]; l.prism(b, 1.6, 13, W, 'trim', 0xe0ded6);
  l.walls(b, (w, n) => {
    const p = (x: number, wide: number, y0: number, h: number) => { w.pane(arch(x, wide, y0, y0 + h * 0.6, h * 0.42, 12), 0.05, 0x5a6a6e, 0, 0xd6d3c8, 0.22); };
    w.box(n / 2 - 5.4, n / 2 + 5.4, 1.6, 15.4, 0, 1.2, W); w.box(n / 2 - 5.8, n / 2 + 5.8, 15.2, 16, -0.4, 1.5, S); w.sub(n / 2, 1.2).pane(arch(0, 6.4, 1.8, 8.6, 5, 14), 0.05, 0x4a575c, 0, 0xd0ccbe, 0.6);
    for (const s of [-1, 1]) for (const y of [2.6, 7.8]) p(n / 2 + s * (n / 4 + 2.9), 3, y, 4.2); w.box(-0.3, n + 0.3, 12.6, 13.6, -0.3, 0.5, S); w.battlements(0, n, 13.6, -0.2, 0.1, W, 0.5, 0.6);
    for (const x of [0.4, n - 0.4]) { w.box(x - 0.4, x + 0.4, 1.6, 14.6, 0, 0.4, S); }
  });
  onion(l, m[0], m[1], 13, 7, W, { drum: 4.6, high: 9.6 }); l.lathe(m[0], m[1], [[7.3, 13], [7.3, 17]], W, { seg: 32 }); for (const i of range(12)) l.sub(m[0], m[1], (i / 12) * 6.283).pane(arch(0, 1.5, 13.8, 15.4, 0.9), 7.32, 0x5a6a6e, 0, null);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [u, v] = [m[0] + x * a * 0.66, m[1] + z * c * 0.66]; for (const i of range(6)) { const t = i * 1.047; l.tube([u + Math.sin(t) * 1.7, 13, v + Math.cos(t) * 1.7], [u + Math.sin(t) * 1.7, 15.6, v + Math.cos(t) * 1.7], 0.16, W); } onion(l, u, v, 15.6, 2.1, W, { drum: 0.4 }); minaret(l, m[0] + x * (a + 1.5), m[1] + z * (c + 1.5), 24, 0.95, W, { seg: 12, cap: W }); }
  const f = l.sub(m[0], Math.max(...r.map((p) => p[1]))); f.steps(-6, 6, 0, 3.4, 1.6, S); for (const s of [-1, 1]) f.sweep([[[s * 6.6 - 0.3, 0, 4], [s * 6.6 + 0.3, 0, 4], [s * 6.6 + 0.3, 1, 4], [s * 6.6 - 0.3, 1, 4]], [[s * 6.6 - 0.3, 1.6, 0], [s * 6.6 + 0.3, 1.6, 0], [s * 6.6 + 0.3, 2.6, 0], [s * 6.6 - 0.3, 2.6, 0]]].map((e) => e as V3[]), W);
}

/** Masjid Cut Meutia, 1912: once an architects' office, a tall white cube with green glass vaults over it. */
export function cutmeutia(l: Land): void {
  const W = 0xf4f3ec, r = l.ring(); front(l, r, 8.8, { wall: W, floors: 2, gap: 3.3, w: 1.3, tall: 0.64, round: true, glass: 0x46584f, frame: WHITE, cornice: 0.6, parapet: 0.8 });
  const b = rect(-8, 8, -8, 8); front(l, b, 6.6, { y0: 8.8, wall: W, gap: 2.6, w: 1.3, tall: 0.55, round: true, frame: WHITE, glass: 0x46584f, cornice: 0.6 });
  for (const t of [0, Math.PI / 2]) for (const x of [-5.2, 0, 5.2]) { const g = l.sub(0, 0, t); skin(g, (u, v) => { const a = Math.PI * (1 - u); return [x + Math.cos(a) * 2.5, 15.4 + Math.sin(a) * 2.2, 8.7 - v * 17.4]; }, 8, 1, 0.16, GREEN); if (x === 0 || !t) for (const s of [0, Math.PI]) l.sub(0, 0, t + s).sub(x, 8.1).pane(arch(0, 4.2, 15.4, 15.5, 1.9), 0.05, 0x5fae8c, 0, WHITE, 0.14); }
  l.tier(0, 0, 4, 4, 17.4, 2.6, 2.6, 19.6, GREEN, 'trim'); onion(l, 0, 0, 19.4, 1.3, 0xd6d9d6, { drum: 0.3 });
  // The front: outer stairs crossing over three doors, and the green-edged arch at the gate.
  const f = l.sub(0, Math.max(...r.map((p) => p[1]))); for (const s of [-1, 1]) f.sweep([[[s * 6.4, 0, 0.2], [s * 6.4, 0, 1.8], [s * 6.4, 0.3, 1.8], [s * 6.4, 0.3, 0.2]], [[s * 2, 4.3, 0.2], [s * 2, 4.3, 1.8], [s * 2, 4.7, 1.8], [s * 2, 4.7, 0.2]]].map((e) => (s > 0 ? e.slice().reverse() : e) as V3[]), W);
  f.box(-2.4, 2.4, 4.4, 4.7, 0, 2, W); f.rail([[-2.3, 1.9], [2.3, 1.9]], 4.7, 0.9, W, { step: 0.4 }); for (const x of [-1.5, 1.5]) f.pane(arch(x, 1.6, 0.1, 2.4), 0.06, 0x4a3a2c, 0, GREEN);
  const g = l.sub(0, 24); for (const s of [-1, 1]) { g.block(s * 3, 0, 0.9, 0.9, 0, 3.6, W); g.block(s * 3, 0, 1.2, 1.2, 3.4, 3.8, GREEN); g.box(s > 0 ? 3.4 : -15, s > 0 ? 15 : -3.4, 0, 1, -0.2, 0.2, W); g.rail([[s * 3.5, 0], [s * 15, 0]], 1, 1.1, GREEN, { step: 0.4, r: 0.03 }); } g.plate([...arch(0, 6.6, 3.6, 3.6, 2.9, 16).slice(2), ...arch(0, 5.2, 3.6, 3.6, 2.2, 16).slice(2).reverse()], -0.3, 0.3, GREEN);
  l.pave(rect(-15, 15, 15.6, 23.6), 0xcfc8ba); l.trees([[-12, 21], [12, 20]], 'palm', 1.7); l.trees([[-19, 6], [19, 8]], 'treeWide', 1.5);
}

/** Masjid Luar Batang, 1739: low halls under stepped tiled roofs, a white gate and two rocket-like minarets. */
export function luarbatang(l: Land): void {
  const W = 0xf1f1ea, r = l.ring(); front(l, r, 6.4, { wall: W, trim: GREEN, gap: 3.6, w: 1.6, tall: 0.6, round: true, frame: GREEN, glass: 0x3a4a42, foot: 1, cornice: 0.4 });
  l.tier(-4, 2, 14, 14, 6.6, 8, 8, 10.4, TILE); l.box(-12, 4, 10, 12.2, -6, 10, W); l.tier(-4, 2, 9.6, 9.6, 12, 4.4, 4.4, 15.2, TILE); l.box(-8, 0, 15, 16.6, -2, 6, W); l.tier(-4, 2, 5.6, 5.6, 16.4, 0.1, 0.1, 20.8, TILE); onion(l, -4, 2, 20.4, 0.9, GOLD, { drum: 0.2 });
  for (const x of [-15, 14]) minaret(l, x, 22, 42, 1.7, W, { seg: 8, spike: true, stages: 4, cap: 0xe6e8e4, band: GREEN });
  const g = l.sub(0, 23); for (const s of [-1, 1]) { g.block(s * 4.4, 0, 2, 1.6, 0, 6, W); for (const y of [1.6, 3.4, 5.2]) g.block(s * 4.4, 0, 2.3, 1.9, y, y + 0.25, GREEN); g.lathe(s * 4.4, 0, [[0.7, 6], [0.5, 6.8], [0.05, 8]], W, { seg: 12 }); } g.over(-3.4, 3.4, 3.4, 7, 6, 2.6, -0.5, 0.5, W); g.pediment(-3.6, 3.6, 7, 1.4, -0.4, 0.5, W); g.sub(0, 0.5).lathe(0, 0, [[0.1, 5.9], [0.6, 6.4], [0.1, 6.9]], GOLD, { seg: 10, sz: 0.3 });
  l.pave(rect(-14, 14, 19, 26), 0xd6d0c4);
}

/** Masjid Kubah Emas (Dian Al-Mahri): five golden domes, six tall minarets and the arcaded court. */
export function almahri(l: Land): void {
  const G = 0x857c70, D = 0x5f5850, H = 12, hall = rect(-23, 20, -59, 7), A = (w: Land, n: number, y1: number) => { const k = Math.max(1, Math.round(n / 5.4)); for (const x of spread(n / k / 2, n - n / k / 2, k)) w.pane(arch(x, 3, 0.6, y1 * 0.5, 2.6, 12), 0.05, 0x3f464a, 0, 0xe6dfcc, 0.35); w.box(-0.3, n + 0.3, y1 - 0.4, y1 + 0.7, -0.3, 0.6, 0xe3dcc8); w.battlements(0, n, y1 + 0.7, -0.25, 0.1, G, 0.7, 0.8); w.box(-0.1, n + 0.1, y1 * 0.8, y1 * 0.84, 0, 0.12, D); };
  l.prism(hall, 0, H, G, 'trim', 0xcfc9ba); l.walls(hall, (w, n) => A(w, n, H));
  // The court toward the front, open to the sky inside its arcades.
  const [x0, x1, z0, z1] = [-28, 28, 7, 53]; l.pave(rect(x0, x1, z0, z1), 0x9a7a62, 0.06); for (const [a, b, c, d] of [[x0, x1, z1 - 6, z1], [x0, x0 + 6, z0, z1 - 6], [x1 - 6, x1, z0, z1 - 6]]) { const q = rect(a, b, c, d); l.prism(q, 6.6, 9, G, 'trim', 0xcfc9ba); l.walls(q, (w, n) => { const k = Math.max(1, Math.round(n / 4.6)); for (const i of range(k)) w.over((i * n) / k, ((i + 1) * n) / k, 3.6, 6.7, (n / k) * 0.78, (n / k) * 0.48, -0.5, 0, G); for (const x of spread(0, n, k + 1)) w.box(x - 0.45, x + 0.45, 0, 3.7, -0.6, 0.1, G); w.battlements(0, n, 9, -0.3, 0, G, 0.7, 0.7); }); }
  const f = l.sub(0, z1); f.box(-7, 7, 9, 13, -3, 1.4, G); for (const s of [-1, 1]) f.box(s * 5.8 - 1.2, s * 5.8 + 1.2, 0, 13, -3, 1.4, G); f.over(-4.6, 4.6, 4.6, 13, 7.6, 4.4, 0.4, 1.4, 0xe3dcc8); f.battlements(-7, 7, 13, 0.8, 1.4, G); onion(l, 0, z1 - 2, 13, 3, GOLD, { drum: 1.6 });
  // The great dome, 16 m over the prayer hall, and four small ones.
  l.lathe(-1.5, -28, [[9.6, H], [9.6, 16.6], [10.2, 16.6], [10.2, 17.4]], G, { seg: 32 }); for (const i of range(16)) l.sub(-1.5, -28, (i / 16) * 6.283).pane(arch(0, 1.8, 13, 14.8, 1.2), 9.62, 0x3f464a, 0, 0xe6dfcc, 0.15); onion(l, -1.5, -28, 17.2, 9.4, 0xe0ac34, { drum: 0, high: 14.5 }); for (const [x, z] of [[-17, -46], [14, -46], [14, -10], [-17, -10]]) onion(l, x, z, H, 3.3, 0xe0ac34, { drum: 1.8 });
  for (const [x, z] of [[-26.5, -57], [23.5, -57], [-28.5, 6], [28.5, 6], [-28.5, 53], [28.5, 53]]) minaret(l, x, z, 40, 1.9, 0x9da09f, { seg: 6, stages: 4, cap: 0xe0ac34, band: 0x8f9a9c });
  l.trees(spread(-22, 22, 6).map((x): P => [x, 60]), 'palm', 1.5); for (const x of spread(-26, 26, 9)) l.prop('pot', x, 57, 0.2, 1.5);
}

/** Masjid Al-Bina at Senayan: white, square and tiered, one slim minaret. */
export function albina(l: Land): void {
  const W = 0xeeefe9, r = l.ring(); front(l, r, 7.2, { wall: W, gap: 3.6, w: 1.9, tall: 0.72, glass: 0x3f5a52, frame: 0xcfd6d0, cornice: 0.8, piers: 0.45 }); const z = Math.max(...r.map((p) => p[1]));
  l.tier(0, -3, 17.4, 17.4, 7.6, 10.5, 10.5, 11.6, 0x3f7a62); l.box(-9.6, 9.6, 11.4, 13.6, -12.6, 6.6, W); l.walls(rect(-9.6, 9.6, -12.6, 6.6), (w, n) => w.sub(0, 0).curtain(n, 11.7, 13.4, { floor: 1.7, bay: 1.6, glass: 0x4a6a62 })); l.tier(0, -3, 11.4, 11.4, 13.6, 4.4, 4.4, 17.6, 0x3f7a62); onion(l, 0, -3, 17.4, 3.6, 0xd9dcd8, { drum: 1 });
  portico(l, -7.5, 7.5, z, z + 5, 5, 4, { r: 0.35, base: 0.5, square: true }); minaret(l, 21, z - 4, 30, 1.4, W, { seg: 4, stages: 3, cap: 0xd9dcd8, band: 0x3f7a62 });
}

/** Gereja Santa Theresia, 1934: a steep white gable with a rose window over dark stone. */
export function theresia(l: Land): void {
  const W = 0xf0e6c6, S = 0x4a4f52, H = 6.6, r = l.ring(), z1 = Math.max(...r.map((p) => p[1])), z0 = Math.min(...r.map((p) => p[1])) + 5; front(l, r, H, { wall: W, gap: 3.4, w: 1, tall: 0.6, round: true, glass: 0x5a5f7f, frame: 0xd9d2bf, foot: 1.6, cornice: 0.3 });
  l.gable(-11, 11, z0, 11, H, 6.6, 0x9c4632, { alongZ: true, wall: W, over: 0.4 }); l.gable(-7.4, 7.4, z0 + 2, z1, H, 10, 0x9c4632, { alongZ: true, wall: W, over: 0.2 });
  const f = l.sub(0, z1); f.plate([[-7.8, 0], [7.8, 0], [7.8, 6], [0.9, 17.8], [-0.9, 17.8], [-7.8, 6]], -0.5, 0.25, W, 'plaster'); f.box(-7.9, 7.9, 0, 2.8, 0, 0.45, S); for (const s of [-1, 1]) { f.sweep([[[s * 7.9 - 0.3, 5.7, 0.4], [s * 7.9 + 0.3, 5.7, 0.4], [s * 7.9 + 0.3, 6.5, 0.4], [s * 7.9 - 0.3, 6.5, 0.4]], [[s * 0.9 - 0.3, 17.6, 0.4], [s * 0.9 + 0.3, 17.6, 0.4], [s * 0.9 + 0.3, 18.4, 0.4], [s * 0.9 - 0.3, 18.4, 0.4]]].map((e) => e as V3[]), 0xdcd8ca); f.line([[s * 7.9, 6.1, 0.35], [s * 0.7, 18, 0.35]], 0.3, 0xdcd8ca, 5); }
  f.pane(disc(2.3, 28).map(([x, y]): P => [x, y + 9]), 0.28, 0x3f3f5a, 0, 0x5a6066, 0.35); for (const i of range(12)) { const a = (i / 12) * 6.283; f.tube([Math.sin(a) * 0.5, 9 + Math.cos(a) * 0.5, 0.36], [Math.sin(a) * 2.2, 9 + Math.cos(a) * 2.2, 0.36], 0.07, 0xd9d6cc, 0.07, 4); } for (const x of [-1.5, 0, 1.5]) f.win(x, 4.4, 0.9, 1.7, { z: 0.28, round: true, frame: 0x5a6066, glass: 0x3f3f5a, sill: null });
  f.box(-3, 3, 3.3, 3.7, 0, 2.8, DARK); f.pane([[-1.6, 0.1], [1.6, 0.1], [1.6, 3], [-1.6, 3]], 0.46, 0x2c221c, 0, 0x6b4a33); f.lathe(0, 0.35, [[0.1, 12.6], [0.35, 13], [0.3, 14.4], [0.08, 14.8]], 0xd9d6cc, { seg: 8 });
  const t = l.sub(0, z1 - 1.4); t.box(-1.1, 1.1, 16, 19.4, -1.1, 1.1, W); t.walls(rect(-1.1, 1.1, -1.1, 1.1), (w) => w.pane(arch(1.1, 0.8, 17.4, 18.6), 0.03, 0x3a3f42, 0, null)); t.box(-1.5, 1.5, 19.2, 19.6, -1.5, 1.5, 0xd9a95a); t.tier(0, 0, 0.95, 0.95, 19.6, 0.05, 0.05, 25, 0x55695f, 'trim'); cross(t, 0, 24.8, 0, 1.6, STEEL);
}

/** GPIB Paulus, 1936: a slim white tower with a pointed cap beside a dark, steep-roofed hall. */
export function paulus(l: Land): void {
  const W = 0xf1efe6, T = 0x55504a, r = l.ring(); front(l, r, 5.2, { wall: W, gap: 3.4, w: 1.1, tall: 0.6, round: true, frame: 0x8a5a40, foot: 0.9, cornice: 0.3 });
  l.gable(2, 21, -13, 10, 5.2, 12.4, T, { alongZ: true, wall: W, over: 0.8 }); l.gable(-21, 3, -5, 8, 5.2, 5.4, T, { wall: W }); const f = l.sub(11.5, 10); for (const s of [-1, 1]) f.line([[s * 10.2, 4.4, 0.7], [0, 17.7, 0.7]], 0.22, 0x3a3835, 5); for (const x of [-2.4, 0, 2.4]) f.pane(arch(x, 1.3, 7, x ? 9.6 : 11.4), 0.06, 0x6a5f8f, 0, 0x8a5a40, 0.14); f.pane(arch(0, 2.6, 0.1, 2.9), 0.1, 0x3a2a20, 0, 0x8a5a40, 0.2);
  const t = l.sub(4, 12); t.box(-2.1, 2.1, 0, 21, -2.1, 2.1, W, 'plaster'); t.walls(rect(-2.1, 2.1, -2.1, 2.1), (w) => { for (const x of [1.3, 2.9]) w.pane(arch(x, 0.8, 16.6, 19), 0.05, 0x3a3f42, 0, 0xd9d6cc); w.plate(disc(0.85, 20).map(([a, b]): P => [2.1 + a, 14.4 + b]), 0, 0.08, 0x3a3f42); w.plate(disc(0.7, 20).map(([a, b]): P => [2.1 + a, 14.4 + b]), 0.08, 0.1, WHITE); for (const y of [4, 8, 11.4]) w.pane([[1.85, y], [2.35, y], [2.35, y + 1.6], [1.85, y + 1.6]], 0.05, 0x3a3f42, 0, null); w.box(-0.25, 4.45, 20.6, 21.2, 0, 0.3, WHITE); });
  t.tier(0, 0, 2.5, 2.5, 21.2, 0.05, 0.05, 29.4, 0x6b5a4c, 'cleanTiles'); cross(t, 0, 29.2, 0, 2, 0x8f9699);
}

/** Vihara Avalokitesvara near Mangga Besar: a small red temple with dragons on its roof. */
export function avalokitesvara(l: Land): void {
  const R = 0xb12a20; l.prism(l.ring(), 0, 4.4, 0xe9d9b8, 'plaster', 0xb9a88c); l.pave(rect(-8, 2, 1, 14), 0xc9b9a0); l.swept(3.6, 0.5, 6, 8.6, 5.2, 3.6, 0xc07a3a, { lift: 1.2 });
  const f = l.sub(3, 8); f.box(-5, 5, 0, 5, -0.4, 0.05, R); f.pane([[-1.2, 0.1], [1.2, 0.1], [1.2, 3.1], [-1.2, 3.1]], 0.08, 0x3a1712, 0, GOLD); for (const s of [-1, 1]) { f.plate(disc(0.9, 20).map(([x, y]): P => [x + s * 3, y + 2.2]), 0.05, 0.2, GOLD); f.plate(disc(0.7, 20).map(([x, y]): P => [x + s * 3, y + 2.2]), 0.1, 0.25, 0x3f6a5f); f.lathe(s * 4.6, 1.4, [[0.3, 0], [0.24, 0.4], [0.24, 4.6]], R, { seg: 10 }); f.lathe(s * 1.8, 1.6, [[0.2, 3.3], [0.36, 3.7], [0.2, 4.1]], 0xe03a2a, { seg: 10 }); f.line([[s * 0.6, 9, -4], [s * 1.8, 9.7, -4], [s * 3, 9.1, -4], [s * 4.2, 9.7, -4]], 0.16, GREEN); }
  f.box(-5.2, 5.2, 4.4, 5, 0, 1.6, GOLD); f.ball(0, 9.3, -4, 0.4, 0xe0a62e); f.lathe(-1, 4, [[0.4, 0], [0.6, 0.5], [0.8, 1.2], [0.7, 1.3]], 0xb7863a, { seg: 12 });
}

/** Jembatan Kota Intan, 1628: the last Dutch drawbridge, dark red timber. */
export function kotaintan(l: Land): void {
  const B = 0x6e2f25, D = 0x5a2820; l.box(-15, 15, 0.02, 0.3, -2.3, 2.3, D); for (const i of range(50)) l.box(-14.9 + i * 0.6, -14.4 + i * 0.6, 0.3, 0.36, -2.2, 2.2, i % 2 ? B : 0x7a382c); for (const s of [-1, 1]) l.rail([[-15, s * 2.3], [15, s * 2.3]], 0.3, 1.05, B, { step: 1.5, r: 0.06 });
  for (const s of [-1, 1]) {
    const x = s * 6.4; for (const z of [-2.3, 2.3]) { l.block(x, z, 0.5, 0.5, 0, 5.2, B); l.block(x, z, 0.8, 0.8, 0, 0.9, D); l.tube([x + s * 2.6, 0.3, z], [x, 3.6, z], 0.13, B); }
    l.box(x - 0.3, x + 0.3, 4.9, 5.5, -2.9, 2.9, B); l.sub(x, 0, Math.PI / 2).plate([[-2.1, 3.9], [2.1, 3.9], [2.1, 4.9], [-2.1, 4.9]], -0.12, 0.12, B, 'trim', [arch(0, 3.2, 3.95, 3.96, 0.7)]);
    // The balance beams: weights over the bank, chains to the leaf over the water.
    for (const z of [-1.8, 1.8]) { l.sweep([[[x + s * 5, 5.4, z - 0.17], [x + s * 5, 5.4, z + 0.17], [x + s * 5, 6, z + 0.17], [x + s * 5, 6, z - 0.17]], [[x - s * 5.2, 6.4, z - 0.12], [x - s * 5.2, 6.4, z + 0.12], [x - s * 5.2, 6.8, z + 0.12], [x - s * 5.2, 6.8, z - 0.12]]].map((e) => (s > 0 ? e : e.slice().reverse()) as V3[]), B); l.tube([x - s * 5, 6.5, z], [x - s * 5, 0.4, z * 1.2], 0.035, 0x3a3f42, 0.035, 4); }
    l.box(x + s * 4.4 - 0.7, x + s * 4.4 + 0.7, 5.2, 6.1, -2, 2, D); l.tube([x - s * 5, 6.6, -2], [x - s * 5, 6.6, 2], 0.14, B); for (const z of [-3.6, 3.6]) l.box(x + s * 4, x + s * 8.4, 0, 0.7, z - 0.4, z + 0.4, 0xb9aa92);
  }
}

/** Toko Merah, 1730: red brick, small-paned windows and two carved doors on Kali Besar. */
export function tokomerah(l: Land): void {
  const BR = 0xb9564a, F = 0x34302d, r = l.ring(); l.prism(r, 0, 9.8, 0xc4857a, 'plaster', 0x9a8f84); const [x0, x1] = [-12.8, 12.8];
  l.gable(x0, x1, 8, 27.8, 9.9, 7, 0xc04a30, { over: 0.4, wall: BR }); l.gable(x0, x1, -27.8, -4, 9.9, 7, 0xc04a30, { over: 0.4, wall: BR }); for (const s of [x0, x1]) for (const z of [9, 26.4]) l.block(s, z, 0.9, 0.9, 10, 13.4, WHITE);
  const f = l.sub(0, 27.8); f.box(x0, x1, 0, 9.9, -0.2, 0.08, BR, 'plaster'); for (const y of range(24)) f.box(x0, x1, 0.4 + y * 0.4, 0.43 + y * 0.4, 0.08, 0.1, 0xcf8a7d, 'trim', true); f.box(x0 - 0.2, x1 + 0.2, 9.3, 9.9, 0, 0.9, F); f.box(x0, x1, 0, 0.5, 0, 0.2, 0x7a726a);
  for (const [i, x] of spread(-10.7, 10.7, 7).entries()) { f.win(x, 5.7, 1.9, 2.7, { z: 0.12, frame: F, bars: 5, glass: 0x2e3538, sill: F }); if (i === 2 || i === 4) { f.box(x - 1.3, x + 1.3, 0.2, 4.9, 0.05, 0.3, F); f.box(x - 0.95, x + 0.95, 0.2, 3.4, 0.3, 0.4, 0x6b4a33); f.box(x - 0.03, x + 0.03, 0.2, 3.4, 0.4, 0.44, F); f.win(x, 3.6, 1.8, 1, { z: 0.34, frame: F, bars: 4, sill: null }); f.steps(x - 1.4, x + 1.4, 0.3, 1.2, 0.35, 0x8f887c, 2); } else f.win(x, 1, 1.9, 3.5, { z: 0.12, frame: F, bars: 5, glass: 0x2e3538, sill: F }); }
  l.walls(r, (w, n, i) => { if (n > 12 && i) for (const x of spread(3, n - 3, Math.round(n / 5))) { w.win(x, 5.7, 1.5, 2.5, { frame: F, bars: 4 }); w.win(x, 1.2, 1.5, 2.8, { frame: F, bars: 4 }); } }, 12);
}

/** Candra Naya: the Chinese major's house, its swept roofs under the towers built round it. */
export function candranaya(l: Land): void {
  const g = l.ring('green'), xs = g.map((p) => p[0]), zs = g.map((p) => p[1]), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], Y = 0xdcae5c, W = 0xf1eee6, T = 0xc47a5a;
  // Front block on tall pillars, a gateway through to the court; the flats behind.
  const f = rect(x0, x1, 46, z1); l.tower(f, 12, 52, { floor: 3.5, bay: 3.4, glass: 0x4f7f9a, wall: Y, high: 0.6, wide: 0.72 }); l.walls(f, (w, n) => { for (const x of spread(1, n - 1, Math.max(3, Math.round(n / 9)))) { w.box(x - 0.9, x + 0.9, 0, 12, -1.8, 0, 0xe6dccb); w.sweep([[[x - 0.7, 8, -0.2], [x + 0.7, 8, -0.2], [x + 0.7, 8, -1.6], [x - 0.7, 8, -1.6]], [[x - 1.2, 12, 1.6], [x + 1.2, 12, 1.6], [x + 1.2, 12, -1.6], [x - 1.2, 12, -1.6]]] as V3[][], Y); } w.box(-0.6, n + 0.6, 11.6, 13, -0.4, 1.8, Y); w.box(-0.4, n + 0.4, 51, 53, -0.4, 0.8, Y); });
  for (const s of [-1, 1]) { const t = rect(s > 0 ? 3 : x0, s > 0 ? x1 : -3, z0, -52); l.tower(t, 0, 118, { floor: 3.4, bay: 3.2, glass: 0x4a8fae, wall: 0xe9dfca, high: 0.62, wide: 0.62 }); l.walls(t, (w, n) => { for (const x of spread(0, n, 4)) w.box(x - 0.8, x + 0.8, 0, 120, -0.4, 0.8, Y); }); l.prism(inset(t, 4), 118, 122.1, Y); }
  l.box(-3, 3, 30, 34, -96, -60, 0x4a8fae); l.pave(rect(x0 + 1, x1 - 1, 15, 46), 0xc9bba6, 0.05);
  const h = (x: number, z: number, a: number, d: number, y: number, rise: number) => { const q = l.sub(x, z); q.box(-a, a, 0, 0.35, -d, d + 1.6, 0xa9a294); q.box(-a + 0.4, a - 0.4, 0.35, y, -d + 0.4, d - 1.4, W); q.swept(0, 0.4, a + 0.7, d + 1.4, y, rise, T, { lift: 0.8, ridge: W, soffit: 0x5a3a2c }); const e = q.sub(0, d - 1.4); e.pane([[-1.4, 0.35], [1.4, 0.35], [1.4, 3], [-1.4, 3]], 0.05, 0x1c1a19, 0, DARK); for (const s of [-1, 1]) { if (a > 6) { e.win(s * a * 0.5, 1.1, 1.5, 1.5, { frame: DARK, bars: 4 }); e.lathe(s * a * 0.27, 0.2, [[0.18, 2.3], [0.28, 2.6], [0.18, 2.9]], 0xc8301f, { seg: 9 }); } for (const x of [0.33, 0.94]) e.block(s * a * x, 1.7, 0.24, 0.24, 0.35, y, 0x2f2623); } e.box(-1.2, 1.2, 3.15, 3.65, 0.05, 0.15, 0x1c1a19); e.box(-1, 1, 3.25, 3.55, 0.15, 0.18, GOLD); };
  h(0, 6, 11, 5, 3.8, 3.6); h(0, -8, 11, 4.6, 4.2, 4); for (const s of [-1, 1]) { h(s * 18.4, 5, 5.4, 4.4, 3.4, 2.4); h(s * 18.4, -7.4, 5.4, 4, 3.4, 2.4); l.prop('pot', s * 5, 14, 0.2, 1.4); l.prop('pot', s * 9, 14, 0.2, 1.2); }
  l.pool(disc(4, 28, 0, 27), 0xb9aa92, 0.6, 0.4, 0x3f7f7a);
}

/** Gedung Cipta Niaga, 1912: arcades below, tall windows between piers above, stepped gables on Kali Besar. */
export function ciptaniaga(l: Land): void {
  const r = l.ring(), W = 0xe9e3d3, z = Math.max(...r.map((p) => p[1])), xs = r.filter((p) => p[1] > z - 1).map((p) => p[0]), [a, b] = [Math.min(...xs), Math.max(...xs)]; front(l, r, 14.6, { wall: W, trim: 0xf4f0e4, floors: 3, gap: 3.6, w: 1.6, tall: 0.62, glass: 0x4a5a58, frame: 0x6b5a48, bars: 3, cornice: 0.9, piers: 0.5, foot: 0.5 });
  l.hip(a + 0.4, b - 0.4, 9, z - 0.4, 15, 5.4, TILE, 0.3); l.hip(3, b - 0.4, -26, 12, 15, 5, TILE, 0.2); const f = l.sub((a + b) / 2, z), w = (b - a) / 2; for (const x of spread(-w + 2.6, w - 2.6, 6)) { f.pane(arch(x, 3, 0.1, 3, 1.4), 0.16, 0x33302a, 0, 0xc9b08a, 0.35); }
  for (const s of [-1, 1]) for (const [i, k] of [3.8, 2.8, 1.8, 0.9].entries()) { f.box(s * (w - 4.2) - k, s * (w - 4.2) + k, 14.6 + i * 1.5, 16.2 + i * 1.5, -0.6, 0.5, W); f.box(s * (w - 4.2) - k - 0.15, s * (w - 4.2) + k + 0.15, 16.1 + i * 1.5, 16.4 + i * 1.5, -0.7, 0.6, 0xf4f0e4); } for (const s of [-1, 1]) f.pane(arch(s * (w - 4.2), 1.6, 15.6, 17.6), 0.52, 0x4a5a58, 0, 0x6b5a48); f.box(-w, w, 4.9, 5.5, 0, 1.4, 0xf4f0e4); f.rail([[-w + 0.2, 1.3], [w - 0.2, 1.3]], 5.5, 0.8, 0x4a4f4c, { step: 0.4, r: 0.03 });
}
/** Gedung Kerta Niaga: a long two-storey trading house, white walls and green shutters under one red roof. */
export function kertaniaga(l: Land): void {
  const r = l.ring(), X = r.map((p) => p[0]), Z = r.map((p) => p[1]), [x0, x1, z0, z1] = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)], c = (x0 + x1) / 2, w = (x1 - x0) / 2, W = 0xeceae3, RED = 0x8f2f35;
  front(l, r, 9.4, { wall: W, floors: 2, gap: 3.8, w: 1.4, tall: 0.62, glass: 0x4a5a58, frame: WHITE, cornice: 0.5, foot: 0.8 }); l.gable(x0 + 0.5, x1 - 0.5, z0 + 7, z1 - 3, 9.6, 4.2, TILE, { alongZ: true, wall: W, over: 0.3 });
  // To the canal a steep tiled roof with a row of dormers; to the square a broad canopy on brackets over five shuttered windows.
  l.gable(x0 + 0.2, x1 - 0.2, z0 - 0.2, z0 + 8, 9.6, 6.4, TILE, { wall: W, over: 0.1 });
  for (const s of [-1, 1]) {
    const f = l.sub(c, s > 0 ? z1 : z0, s > 0 ? 0 : Math.PI); f.box(-w, w, 0, 9.6, -0.2, 0.12, W, 'plaster'); f.box(-w, w, 5, 5.25, 0.12, 0.3, WHITE);
    for (const [x, k] of [[-5.6, 1], [-3, 2], [0, 2.2], [3, 2], [5.6, 1]]) { f.win(x, 5.9, k, 2.1, { z: 0.14, frame: WHITE, glass: s > 0 ? 0x7a684c : 0x56645f, bars: s > 0 ? 6 : 3 }); if (s < 0) f.box(x - 0.6, x + 0.6, 12, 13.1, -2.6, -1.3, 0x56645f); }
    for (const x of [-2.9, 0, 2.9]) { f.pane(disc(0.34, 14).map(([a, b]): P => [x + a, b + 4.5]), 0.14, 0x22282a, 0, WHITE, 0.1); f.pane(arch(x, 2.2, 0.1, 2.2), 0.14, 0x2c2622, 0, WHITE, 0.12); if (s > 0) f.sub(x, 0.12, 0, 2).lathe(0, 0, [[1.35, 0], [1.2, 0.5], [0.8, 1], [0.05, 1.3]], RED, { seg: 12, from: -Math.PI / 2, sweep: Math.PI }); }
    for (const x of [-5.7, 5.7]) { f.win(x, 1, 1.3, 1.6, { z: 0.14, frame: WHITE, glass: 0x2c2622 }); if (s > 0) f.sub(x, 0, Math.PI / 2).plate([[-0.15, 3.1], [-1.4, 2.2], [-1.4, 2.05], [-0.15, 2.95]], -0.9, 0.9, RED); }
    if (s > 0) { f.box(-w - 0.5, w + 0.5, 9.5, 9.75, -0.5, 2.6, 0xd6d3c8); for (const x of spread(-w, w, 7)) f.tube([x, 8.3, 0.1], [x, 9.5, 2.3], 0.07, 0xb9b6ab); f.hip(-4.4, 4.4, -5, -0.6, 10.8, 1.4, TILE, 0.6); f.box(-4, 4, 9.6, 10.8, -4.8, -0.8, W); for (const e of [-1, 1]) f.box(e * 4.4 - 2.8, e * 4.4 + 2.8, 0, 0.9, 2.6, 3.1, 0xd9d6cc); }
  }
}

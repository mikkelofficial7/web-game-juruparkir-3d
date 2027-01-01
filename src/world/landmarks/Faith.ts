// Mosques, churches and the old temple.

import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';

const WHITE = 0xf1eee4, MARBLE = 0xe6e1d3, STONE = 0xb9ae98;

/** Masjid Istiqlal: the great dome on its colonnaded hall, the small dome, the court and the minaret. */
export function istiqlal(l: Land): void {
  // Low podium with its galleries, as mapped.
  l.prism(l.ring('outline'), 0, 5.2, MARBLE, 'trim', 0xb9674a, 'paving');
  l.walls(l.ring('outline'), (w, n) => {
    for (const x of spread(1, n - 1, Math.max(2, Math.round(n / 3.4)))) w.box(x - 0.28, x + 0.28, 0, 5.2, 0, 0.5, WHITE);
    w.box(0, n, 1.1, 4.4, 0.02, 0.08, 0x5d5a50);
    w.box(-0.6, n + 0.6, 5.2, 6.2, -0.4, 0.8, WHITE);
  }, 3);
  // Main hall: tall piers all round between two heavy slabs, screens of steel behind.
  const [x0, x1, z0, z1] = [-39.4, 39.4, -39, 39], hall = rect(x0, x1, z0, z1);
  l.prism(inset(hall, 5), 5.2, 32, 0x8f8b7e, 'trim', null);
  l.walls(inset(hall, 5), (w, n) => {
    for (const x of spread(2, n - 2, 17)) w.box(x - 0.12, x + 0.12, 6, 31, 0, 0.18, 0xd6d1c2);
    for (const y of [11, 16, 21, 26]) { w.box(0, n, y - 0.35, y + 0.35, 0, 0.45, 0xd9d4c6); w.box(1, n - 1, y + 0.6, y + 3.8, 0.02, 0.1, 0x4a4d49); }
  });
  l.walls(hall, (w, n) => {
    for (const x of spread(1.2, n - 1.2, 19)) w.box(x - 0.62, x + 0.62, 5.2, 29.6, -1.7, 0, WHITE);
    w.box(-0.9, n + 0.9, 29.4, 33, -5.4, 0.9, WHITE);
    w.box(-0.4, n + 0.4, 30.1, 32.2, 0.9, 1.05, 0xd8d3c4);
    w.box(-0.6, n + 0.6, 5.2, 6.4, -1.9, 0.6, WHITE);
  });
  l.flat(inset(hall, 4.8), 32.9, 0xd5d0c2);
  l.prism(inset(hall, 9), 32.9, 34.6, MARBLE);
  l.lathe(1, 1, [[25.2, 34.6], [25.2, 36.2], [24.2, 36.2]], WHITE, { seg: 40 });
  // Shallow rings show the steel panels of the 45 m dome.
  for (const i of range(9)) {
    const [a, b] = [i, i + 1].map((k) => (k / 9) * (Math.PI / 2) * 0.985);
    l.lathe(1, 1, [[Math.cos(a) * 23.2, 36 + Math.sin(a) * 22.2], [Math.cos(b) * 23.2, 36 + Math.sin(b) * 22.2]], i % 2 ? 0xf3f1ea : 0xeae7dd, { seg: 48, soft: true });
  }
  l.tube([1, 58, 1], [1, 71, 1], 0.32, 0xd3d5d4, 0.1);
  l.ball(1, 68, 1, 0.9, 0xd9dcda);
  l.lathe(1, 1, [[0.1, 71], [1.6, 72.2], [1.3, 74.2]], 0xe0e2e0, { seg: 14 });
  // Forebuilding with the 8 m dome.
  const f = l.sub(-3, 84);
  f.prism(rect(-19, 19, -17, 19), 0, 22, 0xa19d90, 'trim', MARBLE);
  f.walls(rect(-19, 19, -17, 19), (w, n) => {
    for (const x of spread(1, n - 1, 9)) w.box(x - 0.5, x + 0.5, 5.2, 21, 0, 1.3, WHITE);
    for (const y of [5.2, 10.4, 15.6, 20.6]) w.box(-0.6, n + 0.6, y, y + 1.4, 0, 1.6, WHITE);
  });
  f.lathe(-3, -3.5, [[5, 22], [5, 26.5], [5.6, 26.5], [5.6, 27.3]], WHITE, { seg: 24 });
  f.lathe(-3, -3.5, range(10).map((i): P => { const a = -0.5 + (i / 9) * (Math.PI / 2 + 0.5); return [Math.cos(a) * 5.4, 30 + Math.sin(a) * 5.4]; }), 0xf4f2eb, { seg: 28, soft: true });
  f.tube([-3, 35.2, -3.5], [-3, 40, -3.5], 0.14, 0xd3d5d4, 0.05);
  // Great open court, red brick between raised galleries.
  const c = l.sub(-64, 98);
  c.prism(rect(-44, 41, -34, 36), 0, 4.6, MARBLE, 'trim', 0xb35d43, 'paving');
  for (const x of spread(-36, 34, 8)) c.flat(rect(x - 0.4, x + 0.4, -28, 30), 4.63, 0xe0d8c6);
  for (const [a, b, p, q] of [[-44, 41, 30, 36], [-44, 41, -34, -28], [-44, -38, -28, 30]]) {
    c.box(a, b, 9.4, 10.6, p, q, WHITE);
    for (const x of spread(a + 1, b - 1, Math.max(2, Math.round((b - a) / 5)))) for (const z of spread(p + 0.8, q - 0.8, Math.max(2, Math.round((q - p) / 5)))) c.block(x, z, 0.8, 0.8, 4.6, 9.4, WHITE);
  }
  c.walls(rect(-44, 41, -34, 36), (w, n) => { for (const x of spread(1, n - 1, Math.round(n / 4))) w.box(x - 0.3, x + 0.3, 0, 4.6, 0, 0.4, WHITE); });
  // Minaret: 66.66 m of pierced marble and a 30 m steel spire.
  const m = l.sub(-104, 132);
  m.lathe(0, 0, [[4, 0], [4, 5.4], [3.1, 5.4]], WHITE, { seg: 20 });
  m.lathe(0, 0, [[1.5, 5], [1.5, 64]], 0x8b887c, { seg: 14 });
  for (const i of range(16)) { const a = (i / 16) * Math.PI * 2; m.tube([Math.sin(a) * 2.7, 5, Math.cos(a) * 2.7], [Math.sin(a) * 2.5, 65, Math.cos(a) * 2.5], 0.2, WHITE, 0.2, 5); }
  for (const y of range(12)) m.lathe(0, 0, [[2.95, 6 + y * 5.2], [2.95, 7 + y * 5.2], [2.2, 7 + y * 5.2]], WHITE, { seg: 20 });
  m.lathe(0, 0, [[3.6, 64.6], [3.6, 66.6], [0.1, 66.6]], WHITE, { seg: 20 });
  for (const i of range(6)) { const a = (i / 6) * Math.PI * 2; m.tube([Math.sin(a) * 1.4, 66.6, Math.cos(a) * 1.4], [0, 95, 0], 0.12, 0xc6cacb, 0.06, 5); }
  for (const y of [72, 78, 84]) m.lathe(0, 0, [[(95 - y) * 0.052, y], [(95 - y) * 0.052, y + 0.4]], 0xc6cacb, { seg: 10 });
  l.trees([[-50, -52], [-66, -30], [-66, 0], [-66, 26], [84, -50], [84, -20], [82, 10], [84, 40], [30, 74], [50, 70], [30, 96], [-112, 90], [-112, 110]], 'treeWide', 1.6);
}

/** Lancet window with stone tracery. */
function lancet(w: Land, x: number, y: number, wide: number, high: number, z = 0.05): void {
  w.pane(arch(x, wide, y, y + high - wide * 1.05, wide * 1.05), z, 0x2b3547, 0, 0x9b978f, 0.22);
  w.box(x - 0.07, x + 0.07, y, y + high - wide * 0.6, z + 0.04, z + 0.12, 0x9b978f, 'trim', true);
}

/** Jakarta Cathedral: neo-Gothic, two openwork iron spires at 60 m and a lantern of 45 m. */
export function cathedral(l: Land): void {
  const W = 0x807d76, ROOF = 0x6f9c86, IRON = 0xd6d2c4;
  // Nave with aisles, transepts and apse, on the mapped cross.
  l.prism(l.ring(), 0, 9, W, 'trim', 0x7d8d82);
  l.box(-6.4, 6.4, 9, 17, -28, 24, W);
  l.box(-19, 19.4, 9, 17, -18.6, -7, W);
  l.gable(-6.4, 6.4, -28, 26, 17, 9, ROOF, { alongZ: true, over: 0.5, wall: W, key: 'trim' });
  l.gable(-19, 19.4, -18.6, -7, 17, 8, ROOF, { over: 0.4, wall: W, key: 'trim' });
  l.lathe(0, -28, [[6.4, 0], [6.4, 17], [7, 17], [0.1, 25]], W, { seg: 8, flat: true, from: Math.PI / 2, sweep: Math.PI });
  for (const s of [-1, 1]) {
    const w = l.sub(s * 10.2, 0, (s * Math.PI) / 2);
    for (const i of range(5)) {
      const x = s * (-21 + i * 5.6) ;
      lancet(w, x, 2.6, 2, 5.2);
      w.box(x - 3.2, x - 2.4, 0, 8.4, -0.2, 1.4, W);
      w.sub(x - 2.8, 0, Math.PI / 2).plate([[-1.2, 8.4], [0, 8.4], [3.6, 12.6], [3.6, 13.4]], -0.25, 0.25, W);
      l.sub(s * 6.4, 0, (s * Math.PI) / 2).pane(arch(x, 1.5, 11, 13.6, 1.6), 0.05, 0x2b3547, 0, 0x9b978f);
    }
    const t = l.sub(s * 19.4, -12.8, (s * Math.PI) / 2);
    lancet(t, 0, 4, 3.6, 11);
    for (const x of [-5.6, 5.6]) { t.box(x - 0.6, x + 0.6, 0, 19, -0.8, 0.8, W); t.lathe(x, 0, [[0.6, 19], [0.7, 19.6], [0.02, 23]], W, { seg: 4, flat: true, from: Math.PI / 4 }); }
  }
  // West front: gable with rose window, deep portal with its own gable.
  const f = l.sub(0, 31);
  f.box(-6, 6, 0, 18, -6, 1, W);
  f.plate([[-6, 18], [6, 18], [0, 27]], -0.6, 1, W);
  f.pane(disc(2.9, 24, 0, 0).map(([x, y]): P => [x, y + 13.6]), 1.02, 0x2b3547, 0, 0xa5a199, 0.4);
  for (const i of range(12)) { const a = (i / 12) * Math.PI * 2; f.tube([0, 13.6, 1.12], [Math.sin(a) * 2.9, 13.6 + Math.cos(a) * 2.9, 1.12], 0.07, 0xa5a199, 0.07, 4); }
  for (const r of [0.9, 1.9]) f.plate(disc(r + 0.12, 16).map(([x, y]): P => [x, y + 13.6]), 1.06, 1.18, 0xa5a199, 'trim', [disc(r - 0.12, 16).map(([x, y]): P => [x, y + 13.6])], false);
  f.plate([[-3.9, 0], [3.9, 0], [3.9, 6], [0, 11.4], [-3.9, 6]], 1, 2.4, 0x908c84, 'trim', [arch(0, 4.4, 0.01, 4.2, 3.4)]);
  f.pane(arch(0, 4.4, 0.02, 4.2, 3.4), 1.1, 0x4a3323, 0, null);
  for (const x of [-1.5, 1.5]) lancet(f, x * 1.9, 19 - 1.4, 0.9, 2.4, 1.02);
  f.tube([0, 27, 0.2], [0, 29.6, 0.2], 0.12, W); f.tube([-0.8, 28.7, 0.2], [0.8, 28.7, 0.2], 0.1, W);
  for (const s of [-1, 1]) {
    const t = l.sub(s * 9.2, 29);
    t.box(-3.6, 3.6, 0, 24, -3.6, 3.6, W);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      t.box(a * 3.6 - 0.75, a * 3.6 + 0.75, 0, 14, b * 3.6 - 0.75, b * 3.6 + 0.75, W);
      t.box(a * 3.4 - 0.55, a * 3.4 + 0.55, 14, 27, b * 3.4 - 0.55, b * 3.4 + 0.55, W);
      t.lathe(a * 3.4, b * 3.4, [[0.75, 27], [0.75, 27.6], [0.02, 33]], W, { seg: 4, flat: true, from: Math.PI / 4 });
    }
    for (const i of range(4)) {
      const w = t.sub(0, 0, (i * Math.PI) / 2).sub(0, 3.6);
      lancet(w, 0, 3, 1.8, 5);
      for (const x of [-1.2, 1.2]) { lancet(w, x, 10, 1.1, 4.4); lancet(w, x, 16.6, 1.3, 6.4); }
      w.box(-3.9, 3.9, 9.1, 9.5, -0.1, 0.35, 0x9b978f);
      w.box(-3.9, 3.9, 15.4, 15.8, -0.1, 0.35, 0x9b978f);
      w.plate([[-2.6, 24], [2.6, 24], [0, 29.4]], -0.5, 0.1, W);
    }
    t.lathe(0, 0, [[3.9, 24], [3.5, 25], [3.3, 32]], W, { seg: 8, flat: true, from: Math.PI / 8 });
    // The spire: eight iron ribs with rings and lattice between.
    const at = (y: number, i: number): [number, number, number] => { const r = 3.1 * (1 - (y - 32) / 28) ** 0.92 + 0.05, a = ((i + 0.5) / 8) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    const ys = [32, 36, 40, 44, 48, 52, 56, 60];
    for (const i of range(8)) for (let k = 1; k < ys.length; k++) {
      t.tube(at(ys[k - 1], i), at(ys[k], i), 0.15, IRON, 0.12, 4);
      t.tube(at(ys[k - 1], i), at(ys[k], i + 1), 0.07, IRON, 0.07, 3);
      t.tube(at(ys[k - 1], i + 1), at(ys[k], i), 0.07, IRON, 0.07, 3);
      t.tube(at(ys[k], i), at(ys[k], i + 1), 0.1, IRON, 0.1, 3);
    }
    for (const i of range(8)) t.lathe(at(33, i)[0] * 1.05, at(33, i)[2] * 1.05, [[0.3, 31], [0.02, 36]], IRON, { seg: 4, flat: true });
    t.lathe(0, 0, [[0.8, 32], [0.5, 44]], 0x8e8a7c, { seg: 8 });
    t.tube([0, 59.5, 0], [0, 62, 0], 0.08, IRON); t.tube([-0.5, 61.2, 0], [0.5, 61.2, 0], 0.07, IRON);
  }
  // Lantern over the crossing.
  const c = l.sub(0, -12.8, 0, 22);
  for (const i of range(8)) { const a = (i / 8) * Math.PI * 2; c.tube([Math.sin(a) * 1.9, 0, Math.cos(a) * 1.9], [Math.sin(a) * 1.6, 9, Math.cos(a) * 1.6], 0.14, IRON, 0.12, 4); c.tube([Math.sin(a) * 1.6, 9, Math.cos(a) * 1.6], [0, 23, 0], 0.13, IRON, 0.04, 4); }
  for (const y of [3, 6, 9]) c.lathe(0, 0, [[2, y], [2, y + 0.3], [1.5, y + 0.3]], IRON, { seg: 8, flat: true });
  l.pave(rect(-22, 22, 33, 44));
  l.trees([[-18, 40], [18, 40], [24, 20], [-26, 28]], 'palm', 1.2);
}

/** Gereja Immanuel: a round church of 1839 under a dark dome with a white lantern. */
export function immanuel(l: Land): void {
  l.prism(inset(l.ring(), -1.2), 0, 1.4, 0xcfc9bb);
  l.lathe(0, 0, [[15, 1.4], [15, 10.6], [15.8, 10.6], [15.8, 11.8], [14.6, 12.2]], WHITE, { seg: 40 });
  // Ring of columns round the hall.
  for (const i of range(32)) {
    const a = (i / 32) * Math.PI * 2;
    if (Math.abs(Math.cos(a)) > 0.86) continue;
    l.column(Math.sin(a) * 16.1, Math.cos(a) * 18.6, 0.5, 1.4, 9.9, WHITE);
    l.sub(0, 0, a).win(0, 3.4, 1.7, 5, { z: 15.05, round: true });
  }
  l.lathe(0, 0, [[15.4, 9.9], [17.2, 9.9], [17.2, 11.4], [15.4, 11.6]], WHITE, { seg: 48, sz: 1.14 });
  l.dome(0, 0, 12, 14.4, 0x4a4541, 8.6);
  for (const i of range(16)) l.line(range(7).map((k): [number, number, number] => { const e = (k / 6) * 1.35, a = (i / 16) * Math.PI * 2; return [Math.sin(a) * Math.cos(e) * 14.5, 12.05 + Math.sin(e) * 8.6, Math.cos(a) * Math.cos(e) * 14.5]; }), 0.1, 0x3b3734, 4);
  l.lathe(0, 0, [[2.9, 20], [2.9, 21], [2.3, 21]], WHITE, { seg: 16 });
  l.lathe(0, 0, [[1.4, 21], [1.4, 24.6]], 0x47433c, { seg: 12 });
  for (const i of range(10)) { const a = (i / 10) * Math.PI * 2; l.block(Math.sin(a) * 2, Math.cos(a) * 2, 0.42, 0.42, 21, 24.6, WHITE); }
  l.lathe(0, 0, [[2.7, 24.6], [2.7, 25.3], [2.2, 25.4]], WHITE, { seg: 16 });
  l.dome(0, 0, 25.3, 2.2, 0x4a4541, 1.8, { seg: 16 });
  l.tube([0, 27, 0], [0, 29, 0], 0.07, 0xd9b04a);
  // Porticoes to the front and back, six Tuscan columns each.
  for (const t of [0, Math.PI]) {
    const p = l.sub(0, 0, t);
    p.steps(-9.6, 9.6, 21, 25.5, 1.4, 0xcac4b6, 7);
    p.box(-9.6, 9.6, 0, 1.4, 13, 21.2, 0xcac4b6);
    p.box(-9.2, 9.2, 1.4, 10, 13, 15.4, WHITE);
    for (const x of spread(-8.4, 8.4, 6)) p.column(x, 20, 0.62, 1.4, 10, WHITE);
    p.box(-9.4, 9.4, 10, 11.6, 14, 21, WHITE);
    p.pediment(-9.4, 9.4, 11.6, 3.4, 14, 21, WHITE);
    p.gable(-9.2, 9.2, 10, 20.9, 11.7, 3.4, 0x8a5f49, { alongZ: true, over: 0.1, wall: null });
    p.pane(arch(0, 2.8, 1.45, 5.4, 1.4), 15.42, 0x4b3526, 0, 0xe2dccc);
    for (const x of [-5.4, 5.4]) p.pane(arch(x, 1.8, 2.6, 5.6, 0.9), 15.42, 0x3a4246, 0, 0xe2dccc);
    if (!t) { p.box(-0.1, 0.1, 12.3, 14.2, 21, 21.12, 0x4a3b30); p.box(-0.6, 0.6, 13.3, 13.5, 21, 21.12, 0x4a3b30); }
  }
  l.trees([[-19, 24], [19, 24], [-20, -24], [20, -24], [-13, 33], [13, 33]], 'treeTall', 1.3);
}

/** Masjid Agung Sunda Kelapa: no dome, a boat-like roof, behind its green gate. */
export function masjidsundakelapa(l: Land): void {
  const r = l.ring(), G = 0x2f7a55;
  l.prism(r, 0, 1.1, 0xcfc9bb);
  l.prism(inset(r, 3.4), 1.1, 7.6, WHITE);
  l.walls(inset(r, 3.4), (w, n) => { for (const x of spread(3, n - 3, Math.round(n / 4.2))) w.win(x, 1.6, 2, 4.6, { round: true, glass: 0x35524a, frame: 0xe2dccb }); }, 6);
  l.walls(r, (w, n) => {
    for (const x of spread(0.6, n - 0.6, Math.round(n / 4.2))) w.box(x - 0.35, x + 0.35, 1.1, 8, -1, -0.2, WHITE);
    w.box(-1.4, n + 1.4, 8, 9, -4.4, 1.4, WHITE);
    w.box(-1.4, n + 1.4, 8.2, 8.5, 1.4, 1.46, G);
  });
  // Upper hall under a roof that rises to both ends, like a prau.
  l.prism(rect(-10.5, 10.5, -20, 18), 8.9, 12.6, 0xe7e2d3);
  l.walls(rect(-10.5, 10.5, -20, 18), (w, n) => w.grid(1, n - 1, 9.2, 12.4, Math.round(n / 3), 1, { h: 1.8, frame: null, sill: null }));
  const at = (u: number, v: number): [number, number, number] => [u * 13.4, 12.6 + (1 - Math.abs(u)) * 4.6 + v ** 4 * 3.6, v * 24 - 1];
  l.sweep(spread(-1, 1, 11).map((v) => [at(-1, v), [at(-1, v)[0], at(-1, v)[1] - 0.4, at(-1, v)[2]], [at(1, v)[0], at(1, v)[1] - 0.4, at(1, v)[2]], at(1, v), at(0, v)]), 0x7a4a38);
  l.sweep([[at(-1, -1), at(0, -1), at(1, -1)], [at(-1, -1), at(0, -1), at(1, -1)]], WHITE);
  l.steps(-7, 7, 29, 33, 1.1, 0xd9d4c8, 6);
  // Court, water basin and gate toward Jalan Taman Sunda Kelapa.
  l.pave(rect(-24, 24, 29, 58), 0xd9d3c6);
  l.pool(rect(-3, 3, 38, 44), 0xe6e2d6, 0.5, 0.4);
  const g = l.sub(0, 56);
  for (const s of [-1, 1]) {
    g.box(s * 5.4 - 0.8, s * 5.4 + 0.8, 0, 6, -0.8, 0.8, G);
    g.box(s * 5.4 - 0.5, s * 5.4 + 0.5, 0.6, 5.4, 0.8, 0.86, 0xd9b04a);
    g.box(s * 5.4 - 0.32, s * 5.4 + 0.32, 0.9, 5.1, 0.86, 0.92, G);
    for (const x of [9, 13, 17, 21]) { g.box(s * x - 0.45, s * x + 0.45, 0, 2.8, -0.45, 0.45, 0xe9e2cf); g.block(s * x, 0, 1.2, 1.2, 2.8, 3, 0xd8d0bb); }
    g.rail([[s * 6.2, 0], [s * 21, 0]], 0.2, 2, 0x8a4a3a, { step: 0.4, r: 0.03 });
  }
  g.box(-6.6, 6.6, 6, 7.6, -0.9, 0.9, 0xefeadc);
  g.box(-6.2, 6.2, 6.3, 7.3, 0.9, 0.95, G);
  l.trees([[-19, 36], [19, 36], [-20, 48], [20, 48]], 'treeWide', 1.4);
}

/** Vihara Dharma Bhakti (Kim Tek Ie), 1650: red hall under a swept roof, the yellow incense pavilion before it. */
export function dharmabhakti(l: Land): void {
  const RED = 0xa3231c, GOLD = 0xe2a93a, TILE = 0xb5714a;
  l.pave(rect(-18, 16, -46, 48), 0xd8cfbe);
  const hall = (z: number, w: number, d: number, y: number, rise: number) => {
    const h = l.sub(-1, z);
    h.box(-w, w, 0, 0.5, -d, d + 1.4, 0xb6ae9e);
    h.box(-w + 0.6, w - 0.6, 0.5, y, -d + 0.4, d - 2, RED);
    h.box(-w, -w + 0.7, 0.5, y + 0.6, -d, d - 0.6, 0xf1ede2);
    h.box(w - 0.7, w, 0.5, y + 0.6, -d, d - 0.6, 0xf1ede2);
    for (const x of spread(-w + 1.6, w - 1.6, 6)) { h.lathe(x, d - 0.4, [[0.42, 0.5], [0.3, 1], [0.27, y]], RED, { seg: 10 }); h.box(x - 0.9, x + 0.9, y - 0.7, y - 0.3, d - 0.6, d - 0.3, GOLD); }
    h.box(-w + 0.6, w - 0.6, y - 0.3, y + 0.1, d - 0.9, d, 0x8b1d16);
    const f = h.sub(0, d - 2);
    f.box(-2.2, 2.2, 0.5, 3.9, 0, 0.08, 0x2a1712);
    for (const x of [-2.4, -0.05, 2.4]) f.box(x - 0.12, x + 0.12, 0.5, 4, 0.05, 0.2, GOLD);
    // Round carved windows on both sides of the door.
    for (const x of [-w * 0.58, w * 0.58]) {
      f.plate(disc(1.5, 24).map(([a, b]): P => [x + a, 2.5 + b]), 0, 0.16, GOLD);
      f.plate(disc(1.2, 24).map(([a, b]): P => [x + a, 2.5 + b]), 0.1, 0.2, 0x3a5a58);
      for (const i of range(6)) f.box(x - 0.09 + (i - 2.5) * 0.38, x + 0.09 + (i - 2.5) * 0.38, 1.6, 3.4, 0.2, 0.26, GOLD, 'trim', true);
    }
    f.box(-1.9, 1.9, 4.1, 4.9, 0.05, 0.25, 0x1d1a18);
    f.box(-1.6, 1.6, 4.25, 4.75, 0.25, 0.28, GOLD);
    h.swept(0, 0, w + 1, d + 1.4, y, rise, TILE, { lift: 1.5, ridge: 0xf0ece0 });
    // Dragons and the flaming pearl on the ridge.
    h.ball(0, y + rise + 0.9, 0, 0.45, 0xd6452c);
    for (const s of [-1, 1]) h.line([[s * 1.4, y + rise + 0.6, 0], [s * 2.4, y + rise + 1.4, 0], [s * 3.6, y + rise + 0.8, 0], [s * 4.8, y + rise + 1.3, 0], [s * 5.8, y + rise + 0.7, 0]], 0.17, 0x2f8a6a);
  };
  hall(-2, 13, 7, 4.8, 3.8);
  hall(-19, 13, 6, 5.4, 4.2);
  hall(-35, 13, 6, 5, 3.6);
  for (const s of [-1, 1]) {
    l.box(s > 0 ? 11 : -17, s > 0 ? 15 : -13, 0, 3.6, 8, 40, 0xe9dfca);
    l.gable(s > 0 ? 11 : -17, s > 0 ? 15 : -13, 8, 40, 3.6, 1.6, TILE, { alongZ: true });
    const w = l.sub(s > 0 ? 11 : -13, 24, (-s * Math.PI) / 2);
    for (const x of spread(-14, 14, 7)) { w.box(x - 1, x + 1, 0.1, 2.9, 0.02, 0.1, 0x5a211b); w.lathe(x - 2, 0.6, [[0.12, 0], [0.12, 3.4]], RED, { seg: 8 }); }
  }
  // Six-sided pavilion with two yellow roofs and a lotus on top.
  const p = l.sub(-1, 15);
  p.lathe(0, 0, [[4.4, 0], [4.4, 0.35], [0.1, 0.35]], 0xd9d2c2, { seg: 6, flat: true });
  for (const i of range(6)) { const a = ((i + 0.5) / 6) * Math.PI * 2; p.tube([Math.sin(a) * 3, 0.35, Math.cos(a) * 3], [Math.sin(a) * 3, 3.9, Math.cos(a) * 3], 0.16, RED); }
  p.lathe(0, 0, [[4.7, 3.9], [3.5, 4.5], [2.3, 5.5]], GOLD, { seg: 6, flat: true, from: Math.PI / 6 });
  p.lathe(0, 0, [[4.72, 3.7], [4.72, 3.92]], RED, { seg: 6, flat: true, from: Math.PI / 6 });
  p.lathe(0, 0, [[2, 5.4], [2, 6.4]], RED, { seg: 6, flat: true, from: Math.PI / 6 });
  p.lathe(0, 0, [[3.3, 6.3], [2, 7], [0.9, 8.3], [0.5, 9.2]], GOLD, { seg: 6, flat: true, from: Math.PI / 6 });
  for (const i of range(6)) { const a = ((i + 0.5) / 6) * Math.PI * 2, [s, c] = [Math.sin(a), Math.cos(a)]; p.line([[s * 2.3, 5.5, c * 2.3], [s * 3.5, 4.55, c * 3.5], [s * 4.8, 4, c * 4.8], [s * 5.2, 4.4, c * 5.2]], 0.1, RED, 5); p.line([[s * 0.8, 8.4, c * 0.8], [s * 2, 7.05, c * 2], [s * 3.4, 6.4, c * 3.4], [s * 3.8, 6.8, c * 3.8]], 0.09, RED, 5); }
  for (const i of range(8)) { const a = (i / 8) * Math.PI * 2; p.ball(Math.sin(a) * 0.5, 9.5, Math.cos(a) * 0.5, 0.24, 0xe9e2d0, 0.42); }
  p.ball(0, 9.8, 0, 0.35, 0xc8452c, 0.5);
  // The great bronze censer.
  p.lathe(0, 0, [[0.6, 0.35], [0.9, 0.7], [0.5, 1], [1.1, 1.5], [1.15, 2.1], [1, 2.2], [0.1, 2]], 0xb7863a, { seg: 18 });
  for (const s of [-1, 1]) for (const i of range(5)) { l.tube([s * 7 - 1, 0, 24 + i * 3.4], [s * 7 - 1, 1.2 + (i % 2) * 0.5, 24 + i * 3.4], 0.16, RED, 0.12); l.lathe(s * 7 - 1, 24 + i * 3.4, [[0.3, 4], [0.42, 4.4], [0.3, 4.8]], 0xd8291f, { seg: 9 }); l.tube([s * 7 - 1, 1, 24 + i * 3.4], [s * 7 - 1, 5.2, 24 + i * 3.4], 0.04, 0x5a4a3a); }
  // Street gate.
  const g = l.sub(-1, 44);
  for (const x of [-4, 4]) g.box(x - 0.45, x + 0.45, 0, 4.6, -0.5, 0.5, RED);
  g.box(-5, 5, 4.2, 5, -0.4, 0.4, 0x8b1d16);
  g.box(-2.4, 2.4, 4.25, 4.95, 0.4, 0.46, GOLD);
  g.swept(0, 0, 6, 1.6, 5, 1.4, TILE, { lift: 0.8 });
  for (const s of [-1, 1]) g.box(s > 0 ? 4.5 : -16, s > 0 ? 16 : -4.5, 0, 2.7, -0.2, 0.2, 0xe9dfca);
}

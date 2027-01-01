// Kota Tua: the Dutch town hall and square, the museums round it, the old harbour.

import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';

const WHITE = 0xf2efe6, GREEN = 0x2f5b46, TILE = 0xb0522f, TRIM = 0xe2dccc;

/** Museum Sejarah Jakarta: town hall of Batavia, 1710, with its cupola and portico. */
export function fatahillah(l: Land): void {
  const [z0, z1] = [-1, 16.6];
  // Middle block of two tall storeys and lower wings, as in the mapped outline.
  l.box(-26, 26, 0, 11, z0, z1, WHITE);
  l.box(-51, -26, 0, 6.4, -2, 17, WHITE); l.box(26, 51, 0, 6.4, z0, 15.4, WHITE);
  l.box(-51, -41, 0, 6.4, -19, -2, WHITE);
  l.hip(-26, 26, z0, z1, 11, 6.4, TILE, 1.1);
  l.hip(-51, -25.6, -2, 17, 6.4, 4, TILE, 0.7); l.hip(25.6, 51, z0, 15.4, 6.4, 4, TILE, 0.7);
  l.hip(-51, -41, -19, 0, 6.4, 3, TILE, 0.7);
  const f = l.sub(0, z1);
  for (const x of [-23.4, -19.8, -16.2, -12.6, -9, 9, 12.6, 16.2, 19.8, 23.4]) for (const [y, h] of [[1.7, 3], [6.6, 3]]) f.win(x, y, 1.6, h, { bars: 2, glass: 0x26352f, frame: 0xf7f5ee });
  for (const s of [-1, 1]) for (const i of range(5)) l.sub(0, s > 0 ? 15.4 : 17).win(s * (29.4 + i * 4.6), 1.6, 1.7, 3.2, { shutters: GREEN, glass: 0x26352f });
  for (const s of [-1, 1]) for (const x of [32, 40]) l.sub(s * x, s > 0 ? 15.4 : 17).box(-2.2, 2.2, 3.4, 3.7, 0, 1.6, GREEN);
  f.box(-26.2, 26.2, 5.5, 5.8, 0, 0.25, TRIM); f.box(-26.6, 26.6, 10.5, 11, 0, 0.55, TRIM);
  for (const x of [-26, -7.4, 7.4, 26]) f.box(x - 0.5, x + 0.5, 0, 10.6, 0, 0.3, WHITE);
  l.walls(rect(-26, 26, z0, z1), (w, n, i) => { if (i === 2) w.grid(1, n - 1, 6, 10.4, 11, 1, { w: 1.6, h: 3 }); else if (i % 2) w.grid(1, n - 1, 6.6, 10.4, 4, 1, { w: 1.4, h: 2.6 }); });
  // Dormers.
  for (const x of [-18, -10, 10, 18]) { l.box(x - 0.8, x + 0.8, 11.6, 13.8, 13.4, 15.6, WHITE); l.gable(x - 0.8, x + 0.8, 12.4, 15.6, 13.8, 0.8, TILE, { alongZ: true, over: 0.2 }); l.sub(x, 15.6).win(0, 12.2, 0.9, 1.2, { frame: GREEN, sill: null }); }
  // Middle bay: arched porch, balcony, pediment and the bell cupola.
  f.box(-7.4, 7.4, 0, 12, -0.5, 0.6, WHITE);
  f.plate([[-7.4, 12], [7.4, 12], [0, 15.6]], -2, 0.6, WHITE);
  f.pane(disc(0.9, 16).map(([x, y]): P => [x, y + 13.3]), 0.62, 0x2b3436, 2, TRIM);
  f.steps(-6, 6, 3.6, 6, 1, 0xb7afa1, 5);
  f.box(-6, 6, 0, 1, 0.5, 3.6, 0xb7afa1);
  f.sub(0, 3.2).plate([[-5.6, 1], [5.6, 1], [5.6, 6.2], [-5.6, 6.2]], -0.35, 0.35, WHITE, 'trim', [arch(-3.5, 2.3, 1.01, 3.7), arch(0, 2.7, 1.01, 3.9), arch(3.5, 2.3, 1.01, 3.7)]);
  for (const x of [-5.4, -1.85, 1.85, 5.4]) f.column(x, 3.8, 0.24, 1, 5.9, TRIM);
  f.box(-6.2, 6.2, 6.1, 6.6, 0.4, 4.2, TRIM);
  f.rail([[-6, 0.6], [-6, 4], [6, 4], [6, 0.6]], 6.6, 1, WHITE, { step: 0.5, r: 0.06 });
  f.pane(arch(0, 2, 1.02, 3.6), 0.64, 0x3b2a1f, 0, TRIM);
  for (const x of [-4.6, 0, 4.6]) f.win(x, 6.8, 1.7, 3.6, { z: 0.64, glass: 0x26352f });
  for (const s of [-1, 1]) f.flag(s * 2.4 - (s < 0 ? 0 : 0), 4.2, 5.4, 1.6, 6.6);
  const c = l.sub(0, 8);
  c.lathe(0, 0, [[2.7, 15.5], [2.7, 18], [3.1, 18], [3.1, 18.4], [2.2, 18.5], [2.2, 22.4], [2.8, 22.5], [2.8, 23]], WHITE, { seg: 8, flat: true, from: Math.PI / 8 });
  for (const i of range(8)) c.sub(0, 0, (i / 8) * Math.PI * 2).win(0, 19, 1, 3, { z: 2.05, round: true, frame: TRIM, sill: null });
  c.lathe(0, 0, [[2.8, 23], [2.6, 24.2], [1.6, 25.4], [0.9, 26]], 0x7d8d8a, { seg: 16, soft: true });
  c.lathe(0, 0, [[0.8, 26], [0.8, 27.4], [1, 27.5], [0.05, 28.8]], WHITE, { seg: 8 });
  c.tube([0, 28.6, 0], [0, 31, 0], 0.06, 0x3a3a38); c.box(-0.9, 0.7, 30, 30.5, -0.03, 0.03, 0x3a3a38);
  // Bastion wall and long low benches on the square.
  for (const s of [-1, 1]) l.box(s > 0 ? 9 : -26, s > 0 ? 26 : -9, 0, 1.1, z1 + 1, z1 + 1.6, 0x6b665d);
}

/** Taman Fatahillah: the paved square with its octagonal fountain house. */
export function tamanfatahillah(l: Land): void {
  l.pave(l.ring(), 0x85827d);
  for (const x of spread(-50, 50, 9)) l.flat(rect(x - 0.35, x + 0.35, -36, Math.abs(x) < 24 ? 31 : 45), 0.045, 0x6f6962, 'paint');
  const c = l.sub(-1.5, -11);
  c.lathe(0, 0, [[4.6, 0], [4.6, 0.3], [3.8, 0.3], [3.8, 0.6], [0.1, 0.6]], 0x9a9388, { seg: 8, flat: true, from: Math.PI / 8 });
  c.lathe(0, 0, [[2.4, 0.6], [2.4, 4.6], [2.8, 4.6], [2.8, 5]], 0xece8dc, { seg: 8, flat: true, from: Math.PI / 8 });
  for (const i of range(8)) c.sub(0, 0, (i / 8) * Math.PI * 2).pane(arch(0, 1.2, 0.8, 2.8), 2.24, 0x4a5a58, 2, 0xd9d2c0);
  c.lathe(0, 0, [[3, 5], [2.2, 6.2], [0.6, 7]], TILE, { seg: 8, flat: true, key: 'tiles', from: Math.PI / 8 });
  c.lathe(0, 0, [[0.6, 6.9], [0.6, 7.8], [0.05, 8.6]], WHITE, { seg: 8 });
  // Round stone balls that keep cars out, lamps, and the rental bicycles' colours.
  for (const x of spread(-54, 54, 28)) if (Math.abs(x) > 24) l.ball(x, 0.35, 43, 0.35, 0x57534d, 0.35, 0.35, 8);
  for (const [x, z] of [[-34, -20], [34, -20], [-34, 20], [34, 20], [0, 32]]) l.prop('lamp', x, z, 0.12, 0.7);
  l.trees([[-46, -30], [-46, -14], [-46, 4], [48, -26], [48, -8], [48, 12]], 'treeRound', 1.3);
  for (const i of range(14)) {
    const [x, z] = [-30 + i * 1.1, 26], C = [0xe86a9a, 0x3f8fd0, 0xe5c33a, 0x55b070][i % 4], b = l.sub(x, z, 0.25);
    for (const q of [-0.5, 0.5]) b.sub(0, q, Math.PI / 2).plate(disc(0.32, 12).map(([u, v]): P => [u, v + 0.34]), -0.015, 0.015, 0x26282a, 'trim', [disc(0.27, 12).map(([u, v]): P => [u, v + 0.34])]);
    b.line([[0, 0.34, -0.5], [0, 0.75, -0.2], [0, 0.7, 0.35], [0, 0.34, 0.5]], 0.025, C, 5);
    b.box(-0.09, 0.09, 0.84, 0.9, -0.3, -0.04, 0x2a2a2a); b.box(-0.25, 0.25, 0.95, 0.98, 0.32, 0.36, 0x9a9a9a);
  }
}

/** Museum Wayang: twin white gables of 1912 with green shutters. */
export function wayang(l: Land): void {
  // Two houses side by side, each its mapped 12 m wide and 87 m deep.
  const house = (x: number, stepped: boolean) => {
    const h = l.sub(x, 0);
    h.box(-6.1, 6.1, 0, 9, -43.5, 43, WHITE);
    h.gable(-6.1, 6.1, -43.5, 42.6, 9, 6, TILE, { alongZ: true, over: 0.1, wall: WHITE });
    const f = h.sub(0, 43);
    const s: P[] = stepped ? [[6.2, 0], [6.2, 9.4], [2.6, 13.6], [2.6, 14.8], [1.6, 15.4], [0, 15.9]] : [[6.2, 0], [6.2, 9], [5.6, 9.8], [1.1, 15.4], [0.9, 16.6], [0.6, 17.4], [0, 17.6]];
    f.plate([...s, ...s.slice(0, -1).reverse().map(([a, b]): P => [-a, b])], -0.5, 0.35, WHITE);
    for (const [k, z] of [[0.34, 0.5]] as const) for (let i = 2; i < s.length; i++) for (const e of [-1, 1]) f.line([[s[i - 1][0] * e, s[i - 1][1], z], [s[i][0] * e, s[i][1], z]], k * 0.6, TRIM, 5);
    for (const y of [4.6, 8.8]) f.box(-6.2, 6.2, y, y + 0.22, 0.35, 0.5, TRIM);
    for (const e of [-1, 1]) f.box(e * 5.9 - 0.3, e * 5.9 + 0.3, 0, 9, 0.35, 0.5, WHITE);
    const S = { z: 0.42, frame: 0x24493a, glass: 0x1f3b31, bars: 2 } as const;
    if (stepped) {
      for (const e of [-3.6, 3.6]) { f.win(e - 0.55, 5.3, 0.75, 3, S); f.win(e + 0.55, 5.3, 0.75, 3, S); f.win(e - 0.55, 1.4, 0.75, 2.9, S); f.win(e + 0.55, 1.4, 0.75, 2.9, S); }
      f.win(0, 5, 1.5, 3.2, S); f.box(-1.8, 1.8, 8.2, 8.4, 0.35, 1.7, 0x3d4a45);
      f.win(0, 10.6, 1.5, 1.5, S); f.box(-1, 1, 0, 3.2, 0.36, 0.46, 0x23211f);
    } else {
      for (const x of [-3.6, 0, 3.6]) f.win(x, 5.3, 1.5, 3, S);
      for (const x of [-0.2, 3.6]) f.win(x, 1.3, 1.5, 2.9, S);
      f.win(0, 10.4, 1.4, 2, S);
      for (const e of [-2.6, 2.6]) f.box(e - 0.05, e + 0.05, 9.6, 10.8, 0.36, 0.5, 0x2b2b2a);
      f.box(-4.7, -2.7, 0, 2.7, 0.36, 0.46, 0x24493a); f.pediment(-5.1, -2.3, 2.9, 0.7, 0.36, 0.8, WHITE);
    }
    for (const e of [-1, 1]) h.sub(e * 6.1, 0, (e * Math.PI) / 2).grid(-41, 41, 1, 9, 14, 2, { w: 1.3, h: 2.2, frame: TRIM });
  };
  house(0, false);
  house(12.2, true);
  l.box(4.6, 7.4, 4.3, 5.2, 43.5, 43.62, 0x2a6ea8);
  l.sub(2.2, 43.4).flag(0, 0.4, 5.4, 1.4, 5);
}

/** Museum Seni Rupa dan Keramik: court of justice of 1870, a Doric temple front eight columns wide. */
export function senirupa(l: Land): void {
  const r = l.ring();
  l.prism(r, 0, 1.2, 0xc6bfb0);
  // Wings round two courts.
  for (const [a, b, c, d] of [[-34, 34, -34, -22], [-34, -22, -22, 26], [22, 34, -22, 26], [-34, 34, 18, 26], [-6, 6, -22, 18]]) { l.box(a, b, 1.2, 8.6, c, d, WHITE); l.hip(a, b, c, d, 8.6, 3, TILE, 0.7); }
  l.lawn(rect(-22, -6, -22, 18), 1.24); l.lawn(rect(6, 22, -22, 18), 1.24);
  for (const s of [-1, 1]) {
    l.box(s > 0 ? 24.4 : -36.6, s > 0 ? 36.6 : -24.4, 1.2, 9.4, 18, 29.2, WHITE);
    l.hip(s > 0 ? 24.4 : -36.6, s > 0 ? 36.6 : -24.4, 18, 29.2, 9.4, 3, TILE, 0.7);
    const f = l.sub(s * 30.5, 29.2);
    for (const x of [-3.6, 0, 3.6]) f.win(x, 2.2, 1.7, 4.6, { shutters: GREEN, bars: 2 });
    f.box(-6.4, 6.4, 8.6, 9.4, -0.1, 0.5, TRIM);
    l.sub(s * 16.6, 26).grid(-7, 7, 1.6, 8, 4, 1, { w: 1.6, h: 4.4, bars: 2 });
  }
  const p = l.sub(0, 26.6);
  p.box(-9, 9, 1.2, 11, -9, 1, WHITE);
  p.steps(-10, 10, 7.6, 10.4, 1.2, 0x8c867b, 7);
  p.box(-9.6, 9.6, 0, 1.2, 0, 7.8, 0x9b9488);
  for (const x of spread(-8.4, 8.4, 8)) p.column(x, 6.2, 0.72, 1.2, 10, WHITE, { seg: 16 });
  for (const x of [-8.4, 8.4]) p.column(x, 3, 0.72, 1.2, 10, WHITE, { seg: 16 });
  p.box(-9.6, 9.6, 10, 11.9, 0, 7.2, WHITE);
  for (const x of spread(-9, 9, 19)) p.box(x - 0.18, x + 0.18, 10.9, 11.5, 7.2, 7.3, TRIM);
  p.pediment(-9.8, 9.8, 11.9, 3.4, 0, 7.4, WHITE);
  p.gable(-9.6, 9.6, -9, 7.1, 11.9, 3.3, TILE, { alongZ: true, over: 0.1, wall: WHITE });
  for (const x of [-5, 0, 5]) p.pane([[x - 1.2, 1.25], [x + 1.2, 1.25], [x + 1.2, 6.4], [x - 1.2, 6.4]], 1.02, 0x2a2320, 0, GREEN);
  l.lawn(rect(-38, -10, 32, 48)); l.lawn(rect(10, 38, 32, 48));
  l.trees([[-14, 42], [14, 42], [-26, 40], [26, 40], [-35, 45], [35, 45]], 'palm', 1.4);
}

/** Museum Bahari: spice warehouses of the VOC, thick white walls and a long roof with dormers. */
export function bahari(l: Land): void {
  const T = 0x9c3f2b;
  l.box(-76, 76, 0, 8.4, -5.8, 5.8, WHITE, 'trim');
  l.gable(-76, 76, -5.8, 5.8, 8.4, 6.2, T, { over: 1.1, wall: WHITE });
  for (const x of spread(-68, 68, 14)) {
    if (Math.abs(x) < 7) continue;
    l.box(x - 1.3, x + 1.3, 9.6, 11, 2.2, 4.9, 0x4b2f25);
    l.sub(x, 4.95).box(-1.6, 1.6, 11, 11.25, -2.9, 0.5, T);
    const f = l.sub(x, 5.8);
    f.win(0, 5, 2, 1.6, { frame: 0x5b3426, glass: 0x2a1d18, sill: null });
    f.win(0, 1.4, 1.5, 1.7, { frame: 0x5b3426, glass: 0x2a1d18, sill: null });
    for (const e of [-3.6, 3.6]) f.tube([e, 6.9, 0], [e, 8.2, 1], 0.09, 0x3b2a22);
  }
  // The gate: arched passage, loggia with its own hipped roof, and two anchors.
  const g = l.sub(0, 5.8);
  g.plate([[-5.6, 0], [5.6, 0], [5.6, 8], [-5.6, 8]], 0, 0.8, WHITE, 'trim', [arch(0, 3.4, 0.01, 1.7), [[-2.4, 4.3], [2.4, 4.3], [2.4, 7.6], [-2.4, 7.6]]]);
  g.box(-1.7, 1.7, 0, 3.4, 0.02, 0.06, 0x241c18); g.box(-2.4, 2.4, 4.3, 7.6, 0.02, 0.06, 0x2d211b);
  g.box(-2.2, 2.2, 3.9, 6.3, 0.8, 0.95, 0x2f8f90);
  for (const x of [-3, 3]) g.box(x - 0.16, x + 0.16, 4, 8, 0.8, 2.2, 0x4a2f25);
  g.hip(-3.2, 3.2, -2, 2.2, 8, 2.4, T, 0.8);
  g.box(-9, 9, 0, 1, 4.6, 5.6, 0xe4dfd2); g.box(-9, 9, 0, 0.5, 0.8, 4.6, 0xb7b0a3);
  for (const x of [-7, 7]) {
    const a = g.sub(x, 4), I = 0x27282a;
    a.tube([0, 1, 0], [0, 5, 0], 0.2, I); a.tube([-1.1, 4.4, 0], [1.1, 4.4, 0], 0.14, I);
    a.lathe(0, 0, [[0.4, 5], [0.4, 5.2]], I, { seg: 10 });
    for (const s of [-1, 1]) { a.line([[0, 1, 0], [s * 0.9, 1.25, 0], [s * 1.5, 2.1, 0]], 0.18, I); a.plate([[s * 1.1, 1.9], [s * 1.9, 1.9], [s * 1.5, 2.9]], -0.12, 0.12, I); }
  }
  l.sub(0, -5.8, Math.PI).grid(-72, 72, 1, 8, 26, 2, { w: 1.5, h: 1.7, frame: 0x5b3426 });
}

/** Menara Syahbandar: the harbour master's lookout of 1839, leaning a little to this day. */
export function syahbandar(l: Land): void {
  l.pave(disc(12.5, 24), 0x9b9184);
  l.steps(-4.4, 4.4, -4.4, 6.4, 0.9, 0xb9b1a2, 5);
  const lean = 0.022, at = (h: number, y: number): [number, number, number][] => [[-h + y * lean, y, h], [h + y * lean, y, h], [h + y * lean, y, -h], [-h + y * lean, y, -h]];
  l.sweep([at(4.1, 0.9), at(3.9, 5), at(3.6, 14)], WHITE);
  for (const y of [5, 9.2]) l.sweep([at(4.05, y), at(4.05, y + 0.3)], TRIM);
  for (const i of range(4)) {
    const w = l.sub(0, 0, (i * Math.PI) / 2);
    for (const x of [-2.2, 0, 2.2]) {
      w.pane(arch(x, 1.3, 1.2, 3.2), 4.02, 0x7c2c26, 0, TRIM);
      w.box(x - 0.55, x + 0.55, 1.2, 3.2, 4.02, 4.1, 0x6f9a8e);
      w.win(x + 0.12, 6.2, 1.1, 1.9, { z: 3.9, frame: TRIM, glass: 0x5f8a80 });
    }
  }
  l.sweep([at(4.3, 12.4), at(4.5, 12.8), at(3.4, 13.1)], 0x7a3328);
  l.sweep([at(3, 13.1), at(3, 15.4)], 0x5c241d);
  for (const i of range(4)) for (const x of [-2, 0, 2]) l.sub(0.3, 0, (i * Math.PI) / 2).box(x - 0.8, x + 0.8, 13.6, 15, 3, 3.08, 0xd9d2c0);
  l.sweep([at(3.9, 15.4), at(4, 15.7), at(0.2, 17)], 0x7a3328);
  l.tube([0.36, 17, 0], [0.4, 21, 0], 0.07, 0xd9d2c0);
  for (const s of [-1, 1]) { const c = l.sub(s * 6.8, 7, 0.2 * s); c.tube([0, 0.9, -1.2], [0, 1.1, 1.3], 0.26, 0x2c2e2f, 0.17, 12); for (const e of [-0.5, 0.5]) c.sub(e, -0.4, Math.PI / 2).plate(disc(0.55, 14).map(([a, b]): P => [a, b + 0.55]), -0.06, 0.06, 0x4a3426); }
  l.trees([[-8, 4], [9, 2]], 'treeRound', 1);
}

/** Museum Bank Indonesia: the Javasche Bank of 1828, white neo-Renaissance under red tiles. */
export function museumbi(l: Land): void {
  const r = l.ring();
  l.prism(r, 0, 2.2, 0xd9d4c6);
  const wing = (a: number, b: number, c: number, d: number, h = 13.4, rise = 4.6) => { l.box(a, b, 2.2, h, c, d, WHITE); l.hip(a, b, c, d, h, rise, 0xa84a30, 0.7); };
  const Z = 34.6;
  wing(-51, 50.6, 18, Z); wing(-51, -36, 4, 19); wing(36, 51, -42, 19); wing(-50, 36, -42, -27); wing(-19, -4, -28, 19); wing(8, 20, -28, 19);
  const f = l.sub(0, Z);
  // Two storeys of framed windows between pilasters.
  const bays = [...spread(-47.6, -13, 9), ...spread(16.4, 47, 8)];
  for (const x of bays) {
    f.win(x, 3, 1.9, 3.7, { bars: 3, frame: 0xfaf8f1 }); f.win(x, 8, 1.9, 3.5, { bars: 3, frame: 0xfaf8f1 });
    f.box(x + 1.7, x + 2.3, 2.2, 12.2, 0, 0.4, WHITE); f.box(x - 1.3, x + 1.3, 11.6, 11.9, 0, 0.45, TRIM);
  }
  f.box(-51.2, 50.8, 7, 7.5, 0, 0.5, TRIM); f.box(-51.4, 51, 12.4, 13.5, 0, 0.8, TRIM);
  for (const x of spread(-50, 50, 60)) f.box(x - 0.2, x + 0.2, 12, 12.4, 0, 0.6, TRIM, 'trim', true);
  // Projecting middle pavilion, with the columned upper floor and its own roof.
  const m = l.sub(1.4, Z);
  m.box(-11.6, 11.6, 0, 14.6, -8, 4, WHITE);
  m.prism([[-9, 4], [-7.4, 7], [7.4, 7], [9, 4]], 0, 14.6, WHITE);
  m.hip(-11.6, 11.6, -10, 5.6, 14.6, 5.6, 0xa84a30, 0.5);
  const q = m.sub(0, 7);
  for (const x of spread(-6.6, 6.6, 6)) q.column(x, 0.6, 0.36, 7.4, 12.6, WHITE);
  for (const x of spread(-5.3, 5.3, 5)) { q.win(x, 8, 1.3, 3.6, { bars: 2 }); q.pane(arch(x, 1.7, 2.3, 5, 0.85), 0.05, 0x2f2a26, 0, TRIM); }
  q.box(-7.8, 7.8, 6.6, 7.4, -0.4, 1.2, TRIM); q.box(-8, 8, 12.6, 14.8, -0.4, 1.2, WHITE);
  q.plate([[-3, 14.8], [3, 14.8], [3, 15.8], [1.6, 17.4], [-1.6, 17.4], [-3, 15.8]], 0.2, 1, WHITE);
  for (const x of [-10.4, 10.4]) { m.sub(0, 4).win(x, 8, 1.2, 3.4); m.sub(0, 4).win(x, 3, 1.2, 3.4); }
  m.flag(0, 0, 9, 2.4, 17); l.flag(-48, 28, 7, 1.8, 16);
  // Fence on the pavement.
  for (const s of [-1, 1]) { l.rail([[s * 12, 41], [s * 50, 41]], 0.6, 1.5, 0x2c2e30, { step: 0.35, r: 0.03 }); l.box(s > 0 ? 12 : -50, s > 0 ? 50 : -12, 0, 0.6, 40.8, 41.2, WHITE); for (const x of spread(12, 50, 6)) l.block(s * x, 41, 0.8, 0.8, 0, 2.5, WHITE); }
  l.sub(0, -42, Math.PI).grid(-34, 48, 2.6, 12.6, 18, 2, { w: 1.7, h: 3.2 });
  l.trees([[-42, 38.6], [-24, 38.6], [26, 38.6], [42, 38.6]], 'palm', 1.4);
}

/** Museum Mandiri: Nederlandsche Handel-Maatschappij, 1929, stepped white blocks. */
export function mandiri(l: Land): void {
  const C = 0xdde8e4;
  const r = l.ring();
  l.prism(r, 0, 14.6, C, 'trim', 0xa9a79e);
  l.walls(r, (w, n) => {
    if (n < 6) return;
    const k = Math.max(2, Math.round(n / 4));
    for (const x of spread(0.5, n - 0.5, k + 1)) w.box(x - 0.42, x + 0.42, 1.4, 13, 0, 0.55, C);
    for (const [y, h] of [[1.9, 2.7], [5.6, 3], [9.6, 2.8]]) for (const i of range(k)) w.win(0.5 + ((i + 0.5) * (n - 1)) / k, y, ((n - 1) / k) * 0.56, h, { frame: 0xd9dcd4, bars: 2, sill: null });
    w.box(-0.6, n + 0.6, 12.9, 13.5, -0.3, 1.4, C); w.box(0, n, 5, 5.3, 0, 0.5, C);
  });
  l.walls(inset(r, 0.3), (w, n) => w.box(0, n, 14.6, 15.8, -0.4, 0, C));
  // Middle: tall slot windows between fins, two setbacks and a lantern.
  const m = l.sub(1, 34);
  m.box(-13, 13, 0, 17.6, -7, 1.6, C); m.box(-9.4, 9.4, 0, 20.6, -8, 3, C);
  for (const x of spread(-5.6, 5.6, 6)) { m.win(x, 4.8, 1.55, 9.1, { z: 3.06, frame: 0x596066, glass: 0x222b30, sill: null, bars: 1 }); }
  for (const x of spread(-6.7, 6.7, 7)) m.box(x - 0.35, x + 0.35, 4.6, 14, 3, 3.6, C);
  m.box(-8.6, 8.6, 14, 14.4, 2.6, 4.6, C); m.box(-9.9, 9.9, 15.6, 16, 2.6, 4, C); m.box(-8, 8, 4, 4.5, 2.6, 5, C);
  for (const x of spread(-5, 5, 5)) m.win(x, 16.4, 1.2, 2.4, { z: 3.06, frame: 0xd9dcd4, sill: null });
  m.box(-10.6, 10.6, 20.3, 21.1, -8.6, 4.6, C); m.box(-7, 7, 21, 23, -7, 1.8, C); m.box(-7.6, 7.6, 23, 23.4, -7.6, 2.4, C);
  m.lathe(0, -2.4, [[3, 23.4], [3, 24.4], [2.2, 24.6], [2.2, 27], [2.7, 27.2], [2.7, 27.7], [1.6, 28.4], [0.1, 29]], C, { seg: 8, flat: true, from: Math.PI / 8 });
  for (const i of range(8)) m.sub(0, -2.4, (i / 8) * Math.PI * 2).win(0, 24.9, 0.9, 1.8, { z: 2.05, sill: null, frame: null });
  m.tube([0, 29, -2.4], [0, 34, -2.4], 0.07, 0xb9bdba);
  m.box(-4, 4, 0, 3.6, 3, 3.1, 0x3a2f28); m.steps(-6, 6, 3, 6.4, 0.7, 0xb9b5aa, 4);
  l.flag(-40, 38, 9, 2.4, 14.6);
  l.trees([[-26, 45], [-18, 46], [20, 46], [28, 45]], 'palm', 1.1);
}

/** Stasiun Jakarta Kota (BEOS), 1929: a barrel vault with one great window, between two low towers. */
export function stakota(l: Land): void {
  const C = 0xeeeae0, D = 0x4a4d51, N = 0x5c6167;
  // Front hall on the mapped outline, at the street end.
  l.box(-54, 54, 0, 10.4, 58, 92, C); l.box(-40, 40, 0, 13, 56, 94, C);
  // Dark tiles along the foot of it.
  l.box(-40.1, 40.1, 0, 4.3, 90, 94.2, N);
  for (const s of [-1, 1]) l.hip(s > 0 ? 40 : -54, s > 0 ? 54 : -40, 58, 92, 10.4, 4.4, 0xb0603f, 0.7);
  const v = (r: number, z0: number, z1: number, col: number, y = 9) => l.sweep([range(17).map((i): [number, number, number] => { const a = Math.PI - (i / 16) * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r, z1]; }), range(17).map((i): [number, number, number] => { const a = Math.PI - (i / 16) * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r, z0]; })], col, 'trim', false);
  v(13.4, 40, 97, 0xc9cdcc);
  const f = l.sub(0, 97);
  f.plate([...arch(0, 28.6, 0, 9, 14.6, 24)], -1.4, 0.7, N, 'trim', [arch(0, 26, 0.01, 9, 13.2, 24)]);
  f.plate([...arch(0, 26, 0.02, 9, 13.2, 24)], -1.2, 0.4, C, 'trim', [arch(0, 18, 5.6, 9.4, 9.2, 20)]);
  f.pane(arch(0, 18, 5.6, 9.4, 9.2, 20), -0.3, 0x6a5a32, 0, null);
  f.plate(arch(0, 18.8, 5.2, 9.4, 9.6, 20), 0.4, 0.6, D, 'trim', [arch(0, 17.6, 5.7, 9.4, 9, 20)], false);
  for (const x of spread(-7.2, 7.2, 7)) { const h = 9.4 + Math.sqrt(Math.max(0, 81 - x * x)); f.box(x - 0.2, x + 0.2, 5.6, h, -0.2, 0.1, 0xe6e2d6); }
  for (const y of [8, 10.4, 12.8, 15.2]) { const w = y < 9.4 ? 9 : Math.sqrt(Math.max(0, 81 - (y - 9.4) ** 2)); f.box(-w, w, y - 0.07, y + 0.07, -0.24, 0.02, 0x33363a); }
  // Entrance under a broad canopy with grey tiled piers.
  f.box(-13, 13, 0, 4.2, 0.4, 1, 0x26282b);
  for (const x of [-9.6, -4.8, 0, 4.8, 9.6]) f.box(x - 0.9, x + 0.9, 0, 4.4, 0.8, 2, N);
  f.box(-25, 25, 4.3, 5.2, -1, 4.6, D); f.box(-25.2, 25.2, 4.9, 5.4, -1, 4.8, 0x8b9094);
  f.steps(-16, 16, 2, 5, 0.7, 0x6a6d70, 4);
  for (const s of [-1, 1]) {
    const t = l.sub(s * 20, 92);
    t.box(-5, 5, 4.3, 17.4, -5, 4, C); t.box(-5.1, 5.1, 0, 4.3, -5, 4.1, N); t.box(-5.3, 5.3, 14.8, 15.6, -5.3, 4.3, N); t.box(-5.4, 5.4, 17.4, 18, -5.4, 4.4, C);
    for (const x of [-2.4, 0, 2.4]) t.box(x - 0.25, x + 0.25, 5.4, 14.6, 4, 4.35, 0xd9d5c8);
    l.sub(s * 32.6, 94).grid(-7, 7, 1, 12.4, 4, 3, { h: 2.4, bars: 3 }); l.sub(s * 47, 92).grid(-6.4, 6.4, 1, 9.8, 4, 2, { h: 2.4, bars: 3 }); l.sub(s * 54, 75, (s * Math.PI) / 2).grid(-16, 16, 1, 9.8, 9, 2, { h: 2.4, bars: 3 });
    l.box(s > 0 ? 25 : -55, s > 0 ? 55 : -25, 4.4, 4.7, 92, 94.6, 0xd9d5c8);
    f.tube([s * 15, 14, 0], [s * 15, 25, 0], 0.08, D);
  }
  // Train shed: long platform roofs behind, as mapped.
  for (const x of [-46, -28, -10, 10, 28, 46]) {
    l.box(x - 3, x + 3, 0, 1.1, -100, 54, 0xa8a298);
    for (const z of spread(-96, 50, 12)) l.tube([x, 1.1, z], [x, 6.4, z], 0.2, 0x5b7468);
    l.sweep([[[x - 7, 6.2, 56], [x, 8.2, 56], [x + 7, 6.2, 56], [x, 7.9, 56]], [[x - 7, 6.2, -102], [x, 8.2, -102], [x + 7, 6.2, -102], [x, 7.9, -102]]], 0xb9bdba, 'trim');
  }
  for (const x of [-37, -19, 0, 19, 37]) for (const e of [-0.6, 0.6]) l.box(x + e - 0.04, x + e + 0.04, 0.1, 0.25, -104, 54, 0x7a6a5c);
  l.pave(rect(-57, 57, 98, 116), 0xcfc3ae);
  l.trees([[-34, 104], [-28, 108], [28, 108], [34, 104], [-46, 106], [46, 106]], 'treeRound', 1.4);
}

/** Pelabuhan Sunda Kelapa: pinisi schooners moored bow-in along the old wharf. */
export function sundakelapa(l: Land): void {
  // The quay follows the edge between the wharf and the river.
  const Z = 241;
  l.pave(rect(-420, 420, Z - 16, Z - 1), 0xa59c8f);
  l.box(-420, 420, -0.4, 0.5, Z - 1.4, Z - 0.6, 0x8d867a);
  const HULL = [[0x2f6fa6, 0xe9e6dc], [0xf2efe6, 0xb8302a], [0xe5b53a, 0xb8302a], [0xeeeae0, 0x2d7a58], [0x3a7fb4, 0xd9d4c6], [0xe9e6dc, 0x8a3a2c]];
  for (const i of range(15)) schooner(l.sub(-392 + i * 56, Z + 17, Math.PI + (i % 3) * 0.05 - 0.05), 26 + (i % 4) * 2.4, HULL[i % HULL.length][0], HULL[i % HULL.length][1]);
  for (const x of spread(-400, 400, 30)) l.lathe(x, Z - 2.2, [[0.3, 0], [0.22, 0.6], [0.34, 0.7], [0.1, 0.85]], 0x2f3133, { seg: 8 });
  // Cargo waiting on the wharf.
  for (const i of range(16)) {
    const x = -380 + i * 50 + l.rnd() * 14, z = Z - 11;
    if (i % 3 === 0) for (const k of range(3)) l.box(x - 3 + k * 2, x - 1.2 + k * 2, 0, 1 + (k % 2) * 0.5, z - 1, z + 1, 0xb08d5e);
    else if (i % 3 === 1) for (const k of range(5)) l.box(x - 3, x + 3, k * 0.24, k * 0.24 + 0.2, z - 0.8, z + 0.8, 0xc29a68);
    else for (const k of range(6)) l.ball(x + (k % 3) * 0.9, 0.35 + Math.floor(k / 3) * 0.5, z, 0.55, 0xd8d2c2, 0.35, 0.75, 7);
  }
}

/** A two-masted wooden pinisi, `n` metres long, its bow to the front. */
export function schooner(l: Land, n: number, hull: number, band: number, sails = false): void {
  const h = n / 2, sec = (t: number): [number, number, number, number] => {
    // t from stern -1 to bow 1: half beam at the deck, deck height, keel, half beam at the water.
    const b = n * 0.135 * (t > 0 ? 1 - t ** 2.4 : 1 - Math.abs(t) ** 4 * 0.45);
    return [Math.max(b, 0.12), 2.6 + (t > 0 ? t ** 2 * 3.2 : t * t * 1.2), 0, Math.max(b * 0.6, 0.06)];
  };
  const ring = (t: number, k0: number, k1: number, off = 0): [number, number, number][] => {
    const [b, d, , w] = sec(t), z = t * h + (t > 0 ? 0 : 0), at = (k: number): [number, number] => [w + (b - w) * k ** 0.7 + off, -0.3 + (d + 0.3) * k];
    const [x0, y0] = at(k0), [x1, y1] = at(k1), f = t > 0.4 ? ((t - 0.4) / 0.6) ** 2 * 2.6 : 0;
    return [[-x1, y1, z + f * k1], [-x0, y0, z + f * k0], [x0, y0, z + f * k0], [x1, y1, z + f * k1]];
  };
  const ts = spread(-1, 1, 15);
  l.sweep(ts.map((t) => ring(t, 0, 0.35)).reverse(), band);
  l.sweep(ts.map((t) => ring(t, 0.35, 0.86)).reverse(), hull);
  l.sweep(ts.map((t) => ring(t, 0.86, 1, 0.12)).reverse(), 0xe5dfd0);
  // Deck, house at the stern, hold.
  for (let i = 1; i < ts.length; i++) { const [a, b] = [ring(ts[i - 1], 0.5, 0.86), ring(ts[i], 0.5, 0.86)]; l.sweep([[a[0], a[3], b[3], b[0]], [a[0], a[3], b[3], b[0]]], 0xa9875d); }
  l.box(-n * 0.085, n * 0.085, 2.2, 5.6, -h * 0.86, -h * 0.4, 0xf0ece1);
  l.box(-n * 0.1, n * 0.1, 5.6, 5.85, -h * 0.9, -h * 0.35, band);
  for (const s of [-1, 1]) l.sub(s * n * 0.085, -h * 0.63, (s * Math.PI) / 2).grid(-h * 0.2, h * 0.2, 3.4, 5.2, 4, 1, { w: 0.7, h: 0.8, sill: null, frame: null });
  l.box(-n * 0.06, n * 0.06, 2, 3.1, -h * 0.2, h * 0.3, 0x7d6242);
  // Masts, rigging and the long bowsprit.
  const M = 0xd8cbb0, T = n * 0.92;
  l.tube([0, 2, h * 0.42], [0, T, h * 0.36], 0.24, M, 0.1); l.tube([0, 2, -h * 0.3], [0, T * 0.86, -h * 0.34], 0.22, M, 0.09);
  l.tube([0, 4.6, h * 0.9], [0, 8.4, h * 1.5], 0.2, M, 0.08);
  l.tube([0, 4.4, h * 0.36], [0, 5.4, -h * 0.2], 0.12, M); l.tube([0, T * 0.66, h * 0.38], [0, T * 0.84, -h * 0.05], 0.1, M);
  const R = 0x3a3630;
  for (const [y, z] of [[T, h * 0.36], [T * 0.8, h * 0.38]]) { l.tube([0, y, z], [0, 8.2, h * 1.46], 0.035, R, 0.035, 3); l.tube([0, y, z], [0, 5, h * 1.05], 0.035, R, 0.035, 3); }
  l.tube([0, T, h * 0.36], [0, T * 0.86, -h * 0.34], 0.035, R, 0.035, 3); l.tube([0, T * 0.86, -h * 0.34], [0, 4.5, -h], 0.035, R, 0.035, 3);
  for (const s of [-1, 1]) for (const [z, y] of [[h * 0.36, T * 0.84], [-h * 0.34, T * 0.72]]) for (const e of [-1.4, 0, 1.4]) l.tube([s * n * 0.12, 3, z + e], [0, y, z], 0.03, R, 0.03, 3);
  if (sails) {
    l.sub(0, 0, Math.PI / 2).plate([[-h * 0.34, 5], [h * 0.24, 5.4], [h * 0.05, T * 0.8], [-h * 0.34, T * 0.66]], -0.04, 0.04, 0xf3efe4);
    l.sub(0, 0, Math.PI / 2).plate([[h * 0.38, 4.8], [h * 0.92, 5.2], [h * 0.7, T * 0.66], [h * 0.38, T * 0.56]], -0.04, 0.04, 0xf3efe4);
    for (const k of [0.62, 0.82, 1]) l.sub(0, 0, Math.PI / 2).plate([[-h * 0.42, 5.5], [-h * 1.45 * k, 7.4 * k + 0.6], [-h * 0.42, T * k * 0.94]], -0.03, 0.03, 0xf0ebdd);
  }
}

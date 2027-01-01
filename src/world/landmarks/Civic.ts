// Museums, theatres, stations, the stadium and the hospital.

import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';

const WHITE = 0xf2efe7, TILE = 0xb0522f, TRIM = 0xe0dacb, GREEN = 0x2f5b46;
type V3 = [number, number, number];

/** Museum Nasional, the "elephant building" of 1868: Doric front, bronze elephant, dark new wing. */
export function nationalmuseum(l: Land): void {
  const p = l.sub(-31, 80);
  // Long low wings with square-headed windows, courts behind.
  l.box(-61, 1.6, 0, 1.3, -78, 80, 0xcac4b7);
  const wing = (a: number, b: number, c: number, d: number, h = 7.4) => { l.box(a, b, 1.3, h, c, d, WHITE); l.hip(a, b, c, d, h, 2.6, 0x9b4c33, 0.5); };
  wing(-61, 1.6, 66, 79); wing(-61, -48, -20, 68); wing(-10, 1.6, -20, 68); wing(-61, 1.6, -34, -20);
  wing(-44, -18, 34, 68, 9.4);
  l.lawn(rect(-48, -10, -20, 34), 1.34);
  for (const [x, z] of [[-40, -10], [-20, -8], [-38, 16], [-20, 18]]) { l.block(x, z, 1.4, 1.4, 1.3, 2.1, 0x8d867a); l.figure(x, z, 2.1, 2, 0x77736a); }
  const f = l.sub(0, 79);
  for (const s of [-1, 1]) {
    for (const x of spread(-31 + s * 11.4, -31 + s * 28.6, 7)) f.win(x, 2.3, 1.7, 3.3, { bars: 2, glass: 0x39454a });
    f.box(-31 + (s > 0 ? 9 : -30.4), -31 + (s > 0 ? 32.8 : -9), 6.4, 7, 0, 0.5, TRIM); f.box(-31 + (s > 0 ? 9 : -30.4), -31 + (s > 0 ? 32.8 : -9), 7.2, 8.2, 0, 0.6, WHITE);
  }
  // Portico, with a second pediment set back over the hall.
  p.box(-9, 9, 0, 1.3, -14, 6.4, 0xcac4b7); p.steps(-8.4, 8.4, 6.4, 9.4, 1.3, 0xcac4b7, 7);
  p.box(-9, 9, 1.3, 9, -14, -1.2, WHITE); p.box(-8, 8, 9, 13.6, -14, -2.6, WHITE); p.pediment(-8.2, 8.2, 13.6, 2.6, -14, -2.2, WHITE);
  p.gable(-8, 8, -14, -2.8, 13.6, 2.6, 0x9b4c33, { alongZ: true, over: 0.1, wall: WHITE });
  p.sub(0, -2.6).box(-3, 3, 14.2, 14.9, 0.4, 0.62, 0x6c6a64);
  for (const x of spread(-8, 8, 6)) p.column(x, 5.2, 0.62, 1.3, 8.6, WHITE, { seg: 16 });
  for (const x of [-8, 8]) p.column(x, 1.8, 0.62, 1.3, 8.6, WHITE, { seg: 16 });
  p.box(-9, 9, 8.6, 10.2, -1.2, 6.2, WHITE); p.pediment(-9, 9, 10.2, 2.8, -1.2, 6.4, WHITE);
  for (const x of [-4.8, 0, 4.8]) p.sub(0, -1.2).pane([[x - 1.1, 1.35], [x + 1.1, 1.35], [x + 1.1, 6.4], [x - 1.1, 6.4]], 0.04, 0x3a3a38, 0, TRIM);
  p.tube([0, 12.8, 5], [0, 21, 5], 0.09, 0x55585a);
  // The elephant King Chulalongkorn gave in 1871.
  const e = l.sub(-31, 105.4), B = 0x3a3b37;
  e.pool(rect(-11, 11, -9, 9), 0xc9c3b6, 0.5, 0.6, 0x3a5a5e);
  e.pave(rect(-13.5, 13.5, -11.5, 11.5), 0xcbbf9f, 0.025);
  for (const [w, a, b] of [[5.4, 0, 0.9], [4.6, 0.9, 1.3], [3.8, 1.3, 1.7], [2.9, 1.7, 4.4], [3.5, 4.4, 4.8], [3.9, 4.8, 5.3], [3, 5.3, 5.7]]) e.block(0, 0, w, w * 0.86, a, b, WHITE);
  for (const i of range(4)) e.sub(0, 0, (i * Math.PI) / 2).box(-1, 1, 2.1, 4, 1.2, 1.5, TRIM);
  e.ball(0, 7.7, -0.2, 0.92, B, 0.95, 1.4); e.ball(0, 8.3, 1.3, 0.62, B, 0.72, 0.66);
  for (const s of [-1, 1]) { e.ball(s * 0.72, 8.25, 1.1, 0.12, B, 0.6, 0.45); for (const z of [-0.95, 0.75]) e.tube([s * 0.5, 7.4, z], [s * 0.52, 5.7, z], 0.3, B, 0.25, 9); e.line([[s * 0.28, 7.9, 1.7], [s * 0.36, 7.4, 2.2], [s * 0.3, 7.5, 2.5]], 0.07, 0xd9d2bd); }
  e.line([[0, 8.2, 1.8], [0, 7.3, 2.15], [0, 6.5, 2.1], [0, 6.2, 2.4]], 0.17, B, 8); e.line([[0, 8, -1.6], [0, 6.9, -1.8]], 0.06, B);
  // Arca wing: a dark boxy block of five storeys with narrow slits, joined by a glazed frame.
  const D = 0x565b5f;
  l.prism([[18, 74], [61, 74], [61, -8], [56, -8], [56, -58], [18, -76], [4, -78], [4, -34], [18, -34]], 0, 24, D, 'trim', 0x7c8184);
  l.box(20, 62.4, 9, 24.6, 60, 77, 0x474c50);
  const g = l.sub(18, 77);
  for (const y of [10.6, 15, 19.4]) for (const i of range(13)) g.pane([[3.6 + i * 3 + (i % 3) * 0.5, y], [4.6 + i * 3 + (i % 3) * 0.5, y], [4.6 + i * 3 + (i % 3) * 0.5, y + 3], [3.6 + i * 3 + (i % 3) * 0.5, y + 3]], 0.03, 0x27343b, 4, null);
  l.sub(20, 74).curtain(41, 0.4, 8.6, { floor: 4.1, bay: 3.4, glass: 0x46606a });
  l.sub(61, 74, Math.PI / 2).curtain(80, 1, 23, { floor: 4.4, bay: 5, wide: 0.4, high: 0.6, glass: 0x33434b });
  for (const x of [4.6, 9.4, 14.2]) { l.box(x - 0.2, x + 0.2, 0, 13.6, 60, 60.4, 0x3d4245); l.box(x - 0.2, x + 0.2, 0, 13.6, 76, 76.4, 0x3d4245); l.box(x - 0.2, x + 0.2, 13.2, 13.6, 60, 76.4, 0x3d4245); }
  for (const z of spread(60, 76, 9)) l.box(3, 18, 13.6, 13.8, z - 0.1, z + 0.1, 0x3d4245);
  for (const s of [-1, 1]) l.lawn(rect(-31 + (s > 0 ? 15 : -29), -31 + (s > 0 ? 29 : -15), 90, 116));
  l.pave(rect(-60, 60, 81, 92), 0xcfc0a2); l.lawn(rect(4, 60, 94, 116));
  l.trees([[-57, 113], [-4, 113], [16, 100], [32, 106], [48, 100]], 'treeWide', 1.4);
}

/** Gedung Kesenian Jakarta, 1821: triple-arched portico with paired columns under an ornate parapet. */
export function kesenian(l: Land): void {
  const r = l.ring();
  l.prism(r, 0, 1, 0xd0cabd);
  l.box(-16, 16, 1, 9.4, -26, 29.4, WHITE); l.box(-11, 11, 1, 16, -39, -24, WHITE); l.hip(-11, 11, -39, -24, 16, 4, TILE, 0.5);
  l.hip(-13, 13, -25, 26, 10.4, 6, TILE, 0.4);
  l.walls(rect(-16, 16, -26, 29.4), (w, n, i) => {
    w.box(-0.4, n + 0.4, 8.6, 9.4, 0, 0.6, TRIM); w.box(-0.2, n + 0.2, 9.4, 10.5, -0.5, 0.3, WHITE);
    for (const x of spread(1, n - 1, Math.round(n / 1.4))) w.box(x - 0.22, x + 0.22, 9.6, 10.2, 0.3, 0.36, TRIM, 'trim', true);
    if (i % 2) w.grid(2, n - 2, 1.4, 8.4, 9, 1, { w: 2, h: 4.2, bars: 2, glass: 0x33383a });
  });
  for (const s of [-1, 1]) { const f = l.sub(s * 12.8, 29.4); f.win(0, 2.8, 2, 3.4, { bars: 2, glass: 0x33383a }); f.pediment(-1.6, 1.6, 6.5, 0.7, 0, 0.4, TRIM); }
  const p = l.sub(0.6, 30);
  p.box(-10, 10, 0, 1, 0, 9, 0xd0cabd); p.steps(-7, 7, 9, 11, 1, 0xd0cabd, 5);
  p.box(-10, 10, 1, 10, -0.6, 0.6, WHITE);
  const A = (at: Land, w: number, n: number) => {
    const c = (i: number) => -w + ((i + 0.5) * 2 * w) / n, o = w / n * 1.2;
    at.plate([[-w, 1], [w, 1], [w, 9.4], [-w, 9.4]], -0.6, 0.6, WHITE, 'trim', range(n).map((i) => arch(c(i), o * 1.05, 1.01, 5.6)));
    for (const i of range(n)) at.plate(arch(c(i), o * 1.25, 1, 5.6), 0.6, 0.72, TRIM, 'trim', [arch(c(i), o * 1.05, 1.01, 5.6)], false);
    for (const i of range(n + 1)) for (const e of [-0.42, 0.42]) { const x = Math.max(-w + 0.4, Math.min(w - 0.4, -w + (i * 2 * w) / n + e)); at.column(x, 1, 0.24, 1.6, 7.6, WHITE, { seg: 10 }); }
    for (const i of range(n + 1)) at.box(Math.max(-w, -w + (i * 2 * w) / n - 0.9), Math.min(w, -w + (i * 2 * w) / n + 0.9), 1, 1.6, 0.4, 1.5, WHITE);
  };
  A(p.sub(0, 8.4), 10, 3); A(p.sub(9.4, 4.4, Math.PI / 2), 4.6, 1); A(p.sub(-9.4, 4.4, -Math.PI / 2), 4.6, 1);
  p.box(-10.6, 10.6, 9.4, 10.4, -0.4, 9.8, WHITE); p.box(-11, 11, 10.4, 10.9, -0.6, 10.2, TRIM);
  p.box(-10.4, 10.4, 10.9, 12, 9.2, 9.8, WHITE); for (const s of [-1, 1]) p.box(s * 10.2 - 0.2, s * 10.2 + 0.2, 10.9, 12, 0, 9.8, WHITE);
  for (const x of spread(-9.6, 9.6, 22)) p.box(x - 0.2, x + 0.2, 11.1, 11.8, 9.8, 9.86, 0xcfc8b7, 'trim', true);
  p.plate([[-3.4, 12], [3.4, 12], ...range(9).map((i): P => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 2.7, 12.6 + Math.sin(a) * 1.9]; })], 9.2, 9.8, WHITE);
  p.lathe(0, 9.7, [[0.9, 12.6], [0.95, 13.2], [0.5, 13.9], [0.1, 14.1]], TRIM, { seg: 12, sz: 0.4 });
  for (const x of [-10, 10, -4.6, 4.6]) p.lathe(x, 9.5, [[0.3, 12], [0.4, 12.5], [0.2, 12.9], [0.05, 13.5]], TRIM, { seg: 8 });
  for (const x of [-6.6, 0, 6.6]) p.sub(0, 0.6).pane(arch(x, 2, 1.02, 4.6), 0.02, 0x3d2d22, 0, TRIM);
  p.box(-5, 5, 9.55, 10.2, 9.8, 9.86, 0x4d4a44);
  l.trees([[-15, 44], [15, 44], [-19, 34], [20, 34]], 'palm', 1.2);
}

/** Stasiun Gambir: raised platforms under tiled joglo roofs, on yellow-green columns. */
export function gambir(l: Land): void {
  const LIME = 0x86a52c, T = 0x8f4a3c;
  l.pave(rect(-85, 85, 22, 36), 0xb9b1a4);
  // Ground floor and concourse, open between the columns.
  l.box(-66, 80, 0, 4.6, -14, 14, 0xd8d3c4); l.box(-68, 82, 4.6, 5.4, -21, 21, 0xcfcabc);
  l.box(-85, 85, 9.6, 10.8, -14, 14, 0xc3beb1);
  for (const s of [-1, 1]) {
    const w = l.sub(0, s * 14, s > 0 ? 0 : Math.PI);
    w.sub(-66, 0).curtain(146, 0.4, 4.4, { floor: 4, bay: 3.6, glass: 0x44575a });
    w.sub(-66, 0).curtain(146, 5.6, 9.4, { floor: 3.8, bay: 4.8, glass: 0x3f5358, wide: 0.86 });
    for (const x of spread(-80, 80, 21)) { w.block(x, 5.6, 1.5, 1.5, 0, 9.6, LIME); w.box(x - 0.1, x + 0.1, 0, 9.6, 6.35, 6.37, 0x6d8a24); w.tube([x, 7, 5.6], [x - 1.8, 9.6, 5.6], 0.16, LIME); w.tube([x, 7, 5.6], [x + 1.8, 9.6, 5.6], 0.16, LIME); }
    w.box(-85, 85, 9.4, 11.8, 6.6, 7.2, 0xdedacd); w.box(-85, 85, 9.9, 10.3, 7.2, 7.24, LIME);
    w.box(-85, 85, 9.2, 9.6, 0, 7.2, 0xc3beb1);
    // Platform columns.
    for (const x of spread(-78, 78, 27)) w.box(x - 0.24, x + 0.24, 10.8, 16, -5.4, -4.9, LIME);
  }
  // Two tracks and trains between the platforms.
  for (const z of [-2.6, 2.6]) { for (const e of [-0.6, 0.6]) l.box(-85, 85, 10.8, 10.95, z + e - 0.05, z + e + 0.05, 0x6d5d50); }
  for (const i of range(5)) { const x = -58 + i * 20.4; l.box(x - 9.9, x + 9.9, 11.5, 14.6, 1.2, 4, 0xe4e6e6); l.box(x - 9.9, x + 9.9, 12.8, 13.8, 4, 4.03, 0x22303a); l.box(x - 9.9, x + 9.9, 11.9, 12.2, 4, 4.03, 0xd8672a); l.box(x - 9.8, x + 9.8, 14.6, 15, 1.6, 3.6, 0xbfc3c4); }
  // Roofs step up toward the middle: long tiled slopes, a joglo over the entrance.
  const roof = (a: number, b: number, d: number, y: number, t: number) => { l.tier((a + b) / 2, 0, (b - a) / 2, d, y, (b - a) / 2 - 1.4, t, y + 4.2, T); l.eaves(rect(a, b, -d, d), y, 0xe6dcc4, 0.4); };
  roof(-85, -52, 12, 15.6, 3); roof(-54, -20, 15, 16.2, 4); roof(18, 54, 15, 16.2, 4); roof(52, 85, 12, 15.6, 3);
  l.tier(0, 0, 25, 21.5, 14.6, 14, 11.6, 19.8, T); l.eaves(rect(-25, 25, -21.5, 21.5), 14.6, 0xe6dcc4, 0.5);
  l.tier(0, 0, 13.4, 11, 19.8, 7, 4.6, 26, T); l.tube([-7, 26.1, 0], [7, 26.1, 0], 0.3, 0x71382d);
  for (const [x, z] of [[-22, 19], [22, 19], [-22, -19], [22, -19], [-11, 20], [11, 20]]) { l.block(x, z, 1.9, 1.9, 0, 14.6, LIME); for (const e of [-0.5, 0.5]) l.box(x + e - 0.08, x + e + 0.08, 0, 14.6, z - 0.98, z + 0.98, 0x6d8a24); }
  // Gable screens over the street entrance with the station clock.
  const f = l.sub(0, 15);
  f.box(-18, 18, 5.8, 11.4, 5.6, 6.2, 0xd9d6a2); f.plate(disc(1.2, 20).map(([x, y]): P => [x, y + 9]), 6.2, 6.4, 0xf6f4ec); f.box(-0.05, 0.05, 9, 9.9, 6.4, 6.44, 0x222222); f.box(0, 0.6, 8.96, 9.04, 6.4, 6.44, 0x222222);
  f.box(-20, 20, 4.4, 5, 5, 16, 0xb9bfc2);
  for (const x of spread(-18, 18, 5)) f.tube([x, 0, 15], [x, 4.4, 15], 0.18, 0xd9dcdc);
  l.trees([[-70, 31], [-52, 31], [-36, 31], [36, 31], [52, 31], [70, 31]], 'treeWide', 1.3);
}

/** Stadion Utama Gelora Bung Karno: oval bowl behind raking white fins, the ring roof edged in red steel. */
export function gbk(l: Land): void {
  // Mapped as an oval of 320 by 268 m.
  const E = 0.8375, oval = (r: number, n = 96): P[] => disc(r, n, 0, 0, E), W = 0xeceae3, RED = 0xb3262a;
  const o = { seg: 96, sz: E } as const;
  l.pave(oval(176), 0xb8ada0, 0.02);
  l.lathe(0, 0, [[150, 0], [150, 5.6], [128, 5.6]], 0xd6d1c4, o);
  l.lathe(0, 0, [[128, 27], [128.4, 27.4], [150, 27.4]], W, o);
  l.lathe(0, 0, [[128, 5.6], [128, 27]], 0x9da2a3, o);
  for (const [y, r] of [[5.6, 148], [11.4, 144], [17.2, 141], [23, 139]]) { l.lathe(0, 0, [[128, y - 0.7], [r, y - 0.7], [r, y + 0.5], [r - 0.3, y + 0.5], [r - 0.3, y], [128, y]], W, o); }
  for (const i of range(72)) {
    const a = (i / 72) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a) * E;
    // Each frame leans outward to the ring roof, glass and dark openings between.
    const w = l.sub(0, 0, Math.atan2(s, c)), d = Math.hypot(s, c);
    w.sub(0, 0, Math.PI / 2).plate([[-150 * d, 0], [-146.5 * d, 0], [-140 * d, 23], [-155 * d, 33], [-157 * d, 33]], -0.5, 0.5, W);
    for (const y of [6.6, 12.4, 18.2]) w.box(-4.6, 4.6, y, y + 3.6, 128.1 * d, 128.5 * d, i % 3 ? 0x33424a : 0xb9a878);
    if (i % 6 === 0) { w.box(-4, 4, 0.1, 4.6, 150.4 * d, 151.4 * d, 0x33373a); w.steps(-5, 5, 151 * d, 158 * d, 2.6, 0xc9c3b6, 10); }
  }
  // Seats, in the national red and white with grey.
  for (const [i, col] of [[0, 0xb9302c], [1, 0xc94a40], [2, 0xe6e3dc], [3, 0xb9302c]]) l.lathe(0, 0, range(7).map((k): P => { const t = (i + k / 6) / 4; return [128 - t * 58, 27 - t * 24.4]; }), col as number, { ...o, soft: true });
  for (const i of range(24)) { const a = (i / 24) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a) * E; l.sweep([[[s * 127 - c, 27.3, c * 127 + s], [s * 127 + c, 27.3, c * 127 - s], [s * 71 + c, 3.3, c * 71 - s], [s * 71 - c, 3.3, c * 71 + s]], [[s * 127 - c, 27.31, c * 127 + s], [s * 127 + c, 27.31, c * 127 - s], [s * 71 + c, 3.31, c * 71 - s], [s * 71 - c, 3.31, c * 71 + s]]], 0xbdb8ad); }
  l.flat(oval(70), 0.06, 0xa24a34, 'trim');
  l.flat(rect(-53, 53, -34, 34), 0.09, 0xffffff, 'grass');
  for (const x of [-52, 0, 52]) l.box(x - 0.12, x + 0.12, 0.09, 0.12, -33, 33, WHITE); for (const z of [-33, 33]) l.box(-52, 52, 0.09, 0.12, z - 0.12, z + 0.12, WHITE);
  for (const s of [-1, 1]) { l.lathe(0, 0, [[9.2, 0.12], [9, 0.12]], WHITE, { seg: 28 }); for (const z of [-20, 20]) l.box(s * 44 - 8, s * 44 + 8, 0.09, 0.12, z - 0.1, z + 0.1, WHITE); l.box(s * 36 - 0.1, s * 36 + 0.1, 0.09, 0.12, -20, 20, WHITE); for (const z of [-3.7, 3.7]) l.tube([s * 52.5, 0, z], [s * 52.5, 2.4, z], 0.07, WHITE); l.tube([s * 52.5, 2.4, -3.7], [s * 52.5, 2.4, 3.7], 0.07, WHITE); }
  // The ring roof over every seat, on its steel trusses.
  l.lathe(0, 0, [[158, 33], [156, 35.4], [120, 38.4], [92, 37.2]], 0xdcdedb, o);
  l.lathe(0, 0, [[92, 36.4], [120, 37.4], [158, 32.6]], 0xa9adae, o);
  l.lathe(0, 0, [[92.4, 36.2], [92.4, 38], [91.6, 38], [91.6, 36.2], [92.4, 36.2]], RED, o);
  for (const y of [32, 37.8]) l.line(oval(159.4, 96).concat(oval(159.4, 96)[0] ? [oval(159.4, 96)[0]] : []).map(([x, z]): V3 => [x, y, z]), 0.26, RED, 5);
  for (const i of range(96)) {
    const at = (k: number, y: number, r: number): V3 => { const a = (k / 96) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r * E]; };
    l.tube(at(i, 32, 159.4), at(i + 1, 37.8, 159.4), 0.15, RED, 0.15, 4); l.tube(at(i + 1, 32, 159.4), at(i, 37.8, 159.4), 0.15, RED, 0.15, 4);
    if (i % 2) l.tube(at(i, 37.8, 159.4), at(i, 38.4, 120), 0.14, RED, 0.14, 4);
  }
  for (const i of range(4)) { const a = Math.PI / 4 + (i * Math.PI) / 2; l.box(Math.sin(a) * 96 - 5, Math.sin(a) * 96 + 5, 35, 36, Math.cos(a) * 96 * E - 0.6, Math.cos(a) * 96 * E + 0.6, 0xf6f3e2, 'lamp'); }
  l.trees(range(28).map((i): P => { const a = ((i + 0.5) / 28) * Math.PI * 2; return [Math.sin(a) * 171, Math.cos(a) * 171 * E]; }), 'treeWide', 1.5);
}

/** MOJA Museum: the lively painted entrance within the stadium's rim. */
export function moja(l: Land): void {
  const C = [0xf26b5e, 0xf6c445, 0x49b6a8, 0x5a7fd0, 0xef8fb4, 0x8c6bc4];
  l.box(-15, 15, 0, 6, -4.6, 3.4, 0xf4f1ea);
  for (const i of range(10)) l.box(-15 + i * 3, -12 + i * 3, 0.4, 5.6, 3.4, 3.5, C[i % 6]);
  l.plate(arch(0, 6.6, 0, 2.6, 3.3), 3.4, 5.4, 0xef8fb4, 'trim', [arch(0, 5, 0.01, 2.4)]);
  l.plate(arch(0, 5, 0.02, 2.4), 3.42, 3.56, 0x2c2f3a);
  for (const [x, c] of [[-9.6, 0xf6c445], [9.6, 0x49b6a8]] as const) { l.plate(disc(1.9, 24).map(([a, b]): P => [x + a, 3.2 + b]), 3.5, 3.9, c); l.plate(disc(1, 24).map(([a, b]): P => [x + a, 3.2 + b]), 3.9, 4, 0xffffff); }
  for (const i of range(7)) l.ball(-12 + i * 4, 6.6, 1.6, 0.9, C[(i + 2) % 6], 0.9, 0.9, 12);
  for (const i of range(5)) l.lathe(-8 + i * 4, 10, [[0.35, 0], [0.2, 0.3], [0.2, 0.8], [0.4, 0.95], [0.05, 1]], C[i], { seg: 10 });
}

/** Gedung Joang '45, 1939: the former hotel, white, with a pillared front and tall roof. */
export function joang(l: Land): void {
  l.steps(-7, 7, 4.6, 7.4, 1, 0xc7c1b4, 6);
  l.box(-11.6, 11.6, 0, 1, -4.6, 4.6, 0xc7c1b4); l.box(-11.6, 11.6, 1, 7.6, -4.6, 1.4, WHITE);
  for (const x of spread(-10.8, 10.8, 7)) l.column(x, 3.8, 0.4, 1, 6.8, WHITE);
  l.box(-11.8, 11.8, 6.8, 7.8, 1, 4.6, WHITE); l.hip(-11.8, 11.8, -4.8, 4.6, 7.8, 4, TILE, 0.7);
  l.pediment(-4, 4, 7.8, 2, 0.4, 4.8, WHITE);
  const f = l.sub(0, 1.4);
  for (const x of [-9, -5.4, 5.4, 9]) f.win(x, 1.6, 1.4, 4, { shutters: GREEN });
  f.box(-1.4, 1.4, 1, 5, 0, 0.1, 0x3b2a1f); f.box(-4.6, 4.6, 5.8, 6.4, 3.3, 3.36, 0x8a2620);
  const w = l.ring('wing');
  l.prism(w, 0, 5.4, WHITE); l.walls(w, (q, n) => q.grid(1, n - 1, 1, 5, Math.round(n / 3.4), 1, { w: 1.3, h: 2.6, frame: GREEN }), 5);
  l.hip(-23, -4, -26, -8, 5.4, 4, TILE, 0.4);
  for (const s of [-1, 1]) { l.block(s * 10, 11, 1.4, 1.4, 0, 1.8, 0x8f887b); l.ball(s * 10, 2.5, 11, 0.42, 0x3a3f3b, 0.55, 0.45); l.lathe(s * 10, 11, [[0.6, 1.8], [0.55, 2.05], [0.2, 2.2]], 0x3a3f3b, { seg: 12 }); }
  l.flag(0, 11, 9); l.trees([[-13, 13], [13, 13]], 'treeRound', 1.4);
}

/** Taman Ismail Marzuki: the Jakarta library and artists' lodge, a slab of 200 m striped like piano keys. */
export function tim(l: Land): void {
  const [x0, x1, z0, z1] = [-7, 7, -101, 101];
  l.box(x0, x1, 9, 52, z0, z1, 0xe3e4e1);
  l.tower(rect(x0 + 1.4, x1 - 1.4, z0 + 2, z1 - 2), 0, 9, { floor: 4.5, bay: 4, glass: 0x3e5963, wall: 0x6d767a });
  for (const z of spread(z0 + 3, z1 - 3, 21)) for (const x of [-6, 6]) l.tube([x, 0, z], [x + (z % 2 ? 0.8 : -0.8), 9, z + 2.4], 0.42, 0xd6d7d3, 0.42, 7);
  for (const s of [-1, 1]) {
    const w = l.sub(s * 7, 0, (s * Math.PI) / 2);
    for (const j of range(10)) for (const i of range(48)) {
      const x = -100 + i * 4.17, open = (i * 7 + j * 13) % 5;
      w.pane([[x + 0.3, 10.2 + j * 4.2], [x + (open < 2 ? 3.7 : 2.2), 10.2 + j * 4.2], [x + (open < 2 ? 3.7 : 2.2), 13 + j * 4.2], [x + 0.3, 13 + j * 4.2]], 0.03, 0x34454e, 4, null);
    }
    for (const j of range(11)) w.box(-101, 101, 9 + j * 4.2, 9.5 + j * 4.2, 0, 0.9, 0xf3f3f0);
    // The black keys.
    for (const i of range(28)) if (i % 7 !== 2 && i % 7 !== 6) w.box(-98 + i * 7.2, -96.4 + i * 7.2, 30, 51.4, 0.2, 1.3, 0x2d3134);
  }
  for (const k of [-60, -10, 45]) l.box(-5, 5, 52, 55, k - 9, k + 9, 0xb9bcba);
  l.pave(rect(7, 20, -100, 100), 0xd2c6b2);
  l.trees(spread(-90, 90, 13).map((z): P => [16, z]), 'palm', 1.2);
}

/** Teater Jakarta: grey stone theatre with a folded, leaning roof, beside Graha Bhakti Budaya. */
export function teaterjakarta(l: Land): void {
  const r = l.ring(), C = 0xb3aea2;
  l.prism(r, 0, 13, C); l.box(-29, 30, 13, 21, -34, 12, 0x9b968b); l.box(-16, 14, 21, 30, -30, -4, 0x8b867c);
  l.walls(r, (w, n) => { w.box(0, n, 12, 13.8, -0.4, 0.8, 0xc6c1b5); if (n > 16) { w.sub(1.5, 0).curtain(n - 3, 0.6, 7, { floor: 6.4, bay: 3.2, glass: 0x465a60, wide: 0.86 }); for (const x of spread(1, n - 1, Math.round(n / 5))) w.sub(x, 0, Math.PI / 2).plate([[0, 0], [0, 12], [-3, 12], [-0.9, 0]], -0.3, 0.3, 0xc6c1b5); } }, 4);
  // Broad overhanging roofs step up to the stage tower, like a Javanese ridge.
  for (const [x0, x1, z0, z1, y, d] of [[-34, 34, 8, 40, 14.4, 3.4], [-32, 33, -38, 14, 20.6, 3], [-18.4, 16.4, -32.4, -1.6, 29.4, 2.4]] as const) {
    l.sweep([rect(x0, x1, z0, z1).map(([x, z], i): V3 => [x, y + (i > 1 ? d : 0), z]), rect(x0 + 1.6, x1 - 1.6, z0 + 1.6, z1 - 1.6).map(([x, z], i): V3 => [x, y + 1.3 + (i > 1 ? d : 0), z])], 0x6f5b4c);
  }
  const h = l.ring('hall');
  l.prism(h, 0, 12, 0xd9d5c9); l.prism(inset(h, 6), 12, 15, 0xc2bdb0);
  l.walls(h, (w, n) => { for (const x of spread(0.6, n - 0.6, Math.round(n / 3.4))) w.box(x - 0.24, x + 0.24, 0, 12, 0, 0.8, 0xeceae2); }, 6);
}

/** Planetarium Jakarta, 1968: the white dome riding on a glazed ring of stilts over a pool. */
export function planetarium(l: Land): void {
  const W = 0xe9e7df;
  l.pave(l.ring(), 0xc9c0b0); l.pool(disc(25, 40), 0xd2cdc0, 0.5, 0.7, 0x5c8a86);
  l.lathe(0, 0, [[11, 0], [11, 4.4]], 0xcfcbbf, { seg: 36 });
  for (const i of range(16)) { const a = (i / 16) * Math.PI * 2; l.tube([Math.sin(a) * 15, 0, Math.cos(a) * 15], [Math.sin(a) * 15, 4.4, Math.cos(a) * 15], 0.6, W, 0.6, 10); }
  l.lathe(0, 0, [[11, 4.4], [18, 4.4], [18, 5.8], [17.4, 5.8]], W, { seg: 48 });
  for (const i of range(36)) { const w = l.sub(0, 0, ((i + 0.5) / 36) * Math.PI * 2); w.pane([[-1.42, 5.8], [1.42, 5.8], [1.42, 9], [-1.42, 9]], 17.1, 0x33434a, 4, null); }
  l.lathe(0, 0, [[16.8, 5.8], [16.8, 9]], 0x3a4348, { seg: 48 });
  l.lathe(0, 0, [[17.4, 9], [18.2, 9], [18.2, 10.4], [12.6, 10.9]], W, { seg: 48 });
  l.lathe(0, 0, range(14).map((i): P => { const a = -0.22 + (i / 13) * (Math.PI / 2 + 0.22); return [Math.cos(a) * 15, 16.6 + Math.sin(a) * 14.6]; }), 0xf0efe9, { seg: 44, soft: true });
  for (const i of range(5)) { const a = -0.2 + i * 0.3; l.lathe(0, 0, [[Math.cos(a) * 15.06, 16.6 + Math.sin(a) * 14.65], [Math.cos(a + 0.012) * 15.06, 16.6 + Math.sin(a + 0.012) * 14.65]], 0xc4c2b9, { seg: 44 }); }
  // Observatory drum with its slotted little dome, painted on the side toward the square.
  const o = l.sub(-32, 16);
  o.lathe(0, 0, [[3.9, 0], [3.9, 3.4], [4.8, 3.6], [4.8, 16], [4.4, 16.6]], W, { seg: 28 }); o.dome(0, 0, 16.6, 4.2, 0xdadcd9, 4.2, { seg: 24 });
  o.sub(0, 0, 0.4).box(-0.6, 0.6, 17.6, 21, 1, 3.6, 0x43484a);
  for (const i of range(5)) o.sub(0, 0, -0.44 + i * 0.22).box(-0.55, 0.55, 5 + (i % 2), 13.6 - Math.abs(i - 2) * 1.4, 4.75, 4.86, i % 2 ? 0x7c5b4a : 0x5a463c);
  l.trees([[34, 28], [40, 14], [-42, -26], [40, -28]], 'palm', 1.4);
}

/** A colonial house: veranda on columns under one great hipped roof. */
function villa(l: Land, hx: number, z0: number, z1: number, o: { h?: number; rise?: number; roof?: number; n?: number; col?: number; veranda?: number; shutters?: number } = {}): void {
  const { h = 4.6, rise = 5, roof = 0xc0582f, n = 6, col = WHITE, veranda = 4, shutters } = o, v = z1 - veranda;
  l.box(-hx, hx, 0, 0.6, z0, z1, 0xb9b2a5); l.box(-hx, hx, 0.6, h, z0, v, col);
  for (const x of spread(-hx + 0.5, hx - 0.5, n)) l.column(x, z1 - 0.5, 0.26, 0.6, h, WHITE);
  l.box(-hx - 0.1, hx + 0.1, h, h + 0.35, z0, z1, WHITE); l.hip(-hx, hx, z0, z1, h + 0.35, rise, roof, 1);
  const f = l.sub(0, v);
  f.pane([[-0.9, 0.62], [0.9, 0.62], [0.9, 3.4], [-0.9, 3.4]], 0.04, 0x3b2a1f, 0);
  for (const s of [-1, 1]) for (const x of spread(hx * 0.32, hx * 0.78, Math.max(1, Math.round(hx / 5)))) f.win(s * x, 0.9, 1.2, 2.6, { bars: 2, shutters });
  for (const s of [-1, 1]) l.sub(s * hx, (z0 + v) / 2, (s * Math.PI) / 2).grid(-(v - z0) / 2 + 0.8, (v - z0) / 2 - 0.8, 0.8, h - 0.2, Math.max(2, Math.round((v - z0) / 4)), 1, { w: 1.2, h: 2.2, shutters });
}

/** Museum Sumpah Pemuda: the students' boarding house on Kramat Raya where the pledge was made in 1928. */
export function sumpahpemuda(l: Land): void {
  villa(l, 9, -8.6, 15.6, { rise: 6.4, n: 6, veranda: 5 });
  l.box(3, 9, 0, 4, -16, -8.6, WHITE); l.hip(3, 9, -16, -8, 4, 2.4, 0xc0582f, 0.6);
  l.pave(rect(-10, 10, 16, 26), 0x9a948c); l.flag(3.5, 20, 9);
  // Red and white bunting along the eaves.
  for (const i of range(9)) { const x = -8.6 + i * 1.92, f = l.sub(x, 16.7, 0, 4.7); f.plate(range(9).map((k): P => [Math.cos(Math.PI + (k / 8) * Math.PI) * 0.94 + 0.94, Math.sin(Math.PI + (k / 8) * Math.PI) * 0.7]), 0, 0.03, 0xc8202c); f.plate(range(9).map((k): P => [Math.cos(Math.PI + (k / 8) * Math.PI) * 0.6 + 0.94, Math.sin(Math.PI + (k / 8) * Math.PI) * 0.4]), 0.03, 0.05, 0xf4f3ef); }
}

/** Sasmita Loka Ahmad Yani: the general's Menteng house, with his statue at the corner. */
export function sasmitaloka(l: Land): void {
  villa(l, 6.5, -10, 9.6, { rise: 4.4, roof: 0x9d8a7c, n: 4, veranda: 2.6, h: 4 });
  l.gable(-5.6, 0.6, 2, 10.4, 4.3, 2.6, 0x9d8a7c, { alongZ: true });
  const b = 0x2c3032;
  for (const s of [-1, 1]) l.rail([[s * 1.6, 17], [s * 8.6, 17]], 0.6, 1.1, b, { step: 0.4, r: 0.03 });
  for (const s of [-1, 1]) l.box(s > 0 ? 1.6 : -8.6, s > 0 ? 8.6 : -1.6, 0, 0.6, 16.8, 17.2, 0x3a3e40);
  l.box(-7.4, -2.6, 0.6, 1.9, 17.2, 17.36, b); l.box(-6.6, -3.4, 1, 1.5, 17.36, 17.39, 0xd6b45a);
  l.block(4.6, 14.4, 1.7, 1.7, 0, 2.2, 0xe6e2d8); l.figure(4.6, 14.4, 2.2, 3, 0x7a5534, { r: [[0.3, 1.16, 0.12], [0.24, 0.95, 0.3]] });
  l.flag(-1, 14, 7); l.trees([[-8, 13]], 'palm', 1.1); l.trees([[8.4, 11]], 'treeRound', 1.1);
}

/** RSCM: the hospital's white colonial wing with arches and its eight-sided lookout towers. */
export function rscm(l: Land): void {
  const T = 0x8d5b45;
  l.box(-78, 78, 0, 11, -13, 13, WHITE); l.hip(-78, 78, -13, 13, 11, 6, T, 1.2);
  const f = l.sub(0, 13);
  for (const x of spread(-74, 74, 30)) if (Math.abs(x) > 17) { f.pane(arch(x, 3, 0.4, 1.8, 1.5), 0.05, 0x33403f, 0, 0x6d7b74); f.win(x, 6, 2.4, 2.4, { bars: 3, frame: 0x5a6560 }); }
  f.box(-78, 78, 5, 5.3, 0, 0.3, TRIM);
  l.sub(0, -13, Math.PI).grid(-76, 76, 0.8, 10.6, 32, 2, { w: 2.2, h: 2.2, bars: 3, frame: 0x5a6560 });
  for (const s of [-1, 1]) l.sub(s * 78, 0, (s * Math.PI) / 2).grid(-11, 11, 0.8, 10.6, 5, 2, { w: 2, h: 2.2, frame: 0x5a6560 });
  // Entrance block: low tiled roof over three deep arches, and canopy for cars.
  f.box(-16, 16, 0, 7.4, 0, 7, WHITE); f.tier(0, 3.4, 17.4, 5.2, 7.4, 16, 0.6, 11.4, T);
  const g = f.sub(0, 7);
  for (const x of [-10, -3.4, 3.4, 10]) { g.pane(arch(x, 4, 0.05, 1.7, 1.9), 0.05, 0x2c3534, 0, 0x7a2f27); g.box(x - 1.9, x + 1.9, 6, 6.8, 0.02, 0.1, 0x4c5450); }
  g.box(-7, 7, 4.5, 5.4, 0.02, 0.14, 0x4e4d48);
  g.box(6, 18, 4.4, 5, 0, 9, 0xe3e5e2); for (const x of [6.6, 17.4]) for (const z of [4, 8.4]) g.box(x - 0.2, x + 0.2, 0, 4.4, z - 0.2, z + 0.2, 0xf4f4f0);
  for (const [x, r, h] of [[18, 5.6, 21], [-19, 4.2, 16]] as const) {
    const t = f.sub(x, 1);
    t.lathe(0, 0, [[r, 0], [r, h - 5.4], [r * 1.12, h - 5.2], [r * 1.12, h]], WHITE, { seg: 8, flat: true, from: Math.PI / 8 });
    t.lathe(0, 0, [[r * 1.5, h - 0.2], [r * 1.5, h + 0.1], [0.3, h + r * 0.72], [0.02, h + r * 0.95]], T, { seg: 8, flat: true, from: Math.PI / 8 });
    for (const i of range(8)) { const w = t.sub(0, 0, (i / 8) * Math.PI * 2), z = r * 0.924; for (const e of [-0.9, 0, 0.9]) { w.pane([[e - 0.22, h - 9.6], [e + 0.22, h - 9.6], [e + 0.22, h - 6.8], [e - 0.22, h - 6.8]], z + 0.03, 0x3a4644, 0, null); w.pane([[e * 1.2 - 0.34, h - 3.4], [e * 1.2 + 0.34, h - 3.4], [e * 1.2 + 0.34, h - 1.4], [e * 1.2 - 0.34, h - 1.4]], z * 1.12 + 0.03, 0x3a4644, 0, null); } }
  }
  l.block(-7, 21.6, 1.1, 1.1, 0, 2.4, 0x9d988c); l.ball(-7, 3.3, 21.6, 0.42, 0xb9b5a8, 0.55, 0.45); l.lathe(-7, 21.6, [[0.6, 2.4], [0.55, 2.75], [0.2, 2.95]], 0xb9b5a8, { seg: 12 });
  l.trees([[-30, 19], [-44, 19], [-58, 19], [34, 19], [50, 19], [66, 19]], 'palm', 1.1);
}

/** Museum Tekstil: a nineteenth-century French villa with a deep iron-trimmed veranda. */
export function tekstil(l: Land): void {
  const T = 0xb4633f;
  l.box(-13, 11, 0, 0.8, -24, 24.6, 0xb9b2a5); l.box(-13, 11, 0.8, 6.6, -24, 17.6, WHITE);
  l.box(-14, 13, 6.6, 7.6, -24.4, 18.2, WHITE); l.hip(-9, 8, -20, 15, 7.2, 5.6, T, 0.3);
  for (const s of [-1, 1]) {
    const e = l.sub(s > 0 ? 9.4 : -10.4, 17.6);
    e.box(-3.4, 3.4, 0.8, 6.6, -4, 4.6, WHITE); e.box(-3.8, 3.8, 6.6, 7.8, -4, 5, WHITE); e.box(-2.6, 2.6, 7.8, 8.5, -4, 4.4, WHITE);
    for (const x of [-1.4, 1.4]) e.sub(0, 4.6).pane(arch(x, 1.5, 1.8, 3.9), 0.06, 0x2e3334, 0, TRIM);
    for (const x of [-3.5, 3.5]) { e.lathe(x, 4.6, [[0.22, 7.8], [0.34, 8.4], [0.12, 8.9], [0.2, 9.2], [0.02, 9.8]], TRIM, { seg: 8 }); e.box(x - 0.3, x + 0.3, 0.8, 6.6, 4.5, 4.8, TRIM); }
  }
  // Veranda between the wings, canopy with scalloped edge.
  const v = l.sub(-0.5, 17.6);
  for (const x of spread(-6, 6, 4)) for (const e of [-0.32, 0.32]) v.column(x + e, 6.4, 0.16, 0.8, 5, WHITE, { seg: 10 });
  v.sweep([[[-6.8, 5.6, 0], [6.8, 5.6, 0], [6.8, 5.4, 0], [-6.8, 5.4, 0]], [[-6.8, 4.9, 8], [6.8, 4.9, 8], [6.8, 4.7, 8], [-6.8, 4.7, 8]]].reverse() as V3[][], 0xa8765a);
  for (const x of spread(-6.6, 6.6, 34)) v.plate([[x - 0.18, 4.75], [x + 0.18, 4.75], [x, 4.4]], 7.95, 8, WHITE);
  for (const x of [-4, 0, 4]) v.pane([[x - 1.1, 0.85], [x + 1.1, 0.85], [x + 1.1, 4.4], [x - 1.1, 4.4]], 0.05, 0x241d19, 0, TRIM);
  v.box(-6.8, 6.8, 6.6, 8.2, 0.4, 0.8, WHITE); v.box(-3, 3, 6.9, 7.5, 0.8, 0.84, 0x55524b);
  v.steps(-6, 6, 7, 9.6, 0.8, 0xcfc9bb, 5);
  for (const s of [-1, 1]) l.sub(s > 0 ? 11 : -13, -3, (s * Math.PI) / 2).grid(-20, 16, 1.4, 6.2, 9, 1, { round: true, w: 1.5, h: 3.4, shutters: undefined });
  l.lawn(rect(-16, -3, 29, 49)); l.lawn(rect(2, 15, 29, 49)); l.pave(rect(-3, 2, 27, 50), 0x8f877c); l.path(range(13).map((i): P => [-0.5 + Math.sin((i / 12) * Math.PI * 2) * 7, 38 + Math.cos((i / 12) * Math.PI * 2) * 7]), 1.6, 0x8f877c);
  l.trees([[-14, 46], [13, 46], [-14.5, 31]], 'treeWide', 1.2);
}

/** Museum Satriamandala: long low roofs of the former Wisma Yaso, aircraft and guns on the lawn. */
export function satriamandala(l: Land): void {
  const R = 0x9a4a3c, r = l.ring();
  l.prism(r, 0, 0.6, 0xb5aea1);
  for (const [a, b, c, d] of [[-47, -22, -30, 18], [-32, 14, 6, 28], [-2, 14, 8, 30], [14, 47, 8, 20], [32, 47, 14, 28]]) { l.box(a + 1.6, b - 1.6, 0.6, 4, c + 1.6, d - 1.6, 0xece6d6); l.hip(a, b, c, d, 4, Math.min(b - a, d - c) * 0.27, R, 1.4); }
  l.walls(r, (w, n) => { for (const x of spread(1, n - 1, Math.max(2, Math.round(n / 3.6)))) w.box(x - 0.2, x + 0.2, 0.6, 4, -0.9, -0.5, 0xd9d2c0); }, 5);
  l.sub(0, 26.4).grid(-28, 12, 0.8, 3.8, 11, 1, { w: 2, h: 2.4, bars: 2 });
  l.gable(-5, 5, 24, 34, 4.2, 3.4, R, { alongZ: true, wall: 0xece6d6 }); for (const x of [-4.4, 4.4]) l.column(x, 33, 0.3, 0.2, 4.2, WHITE);
  l.lawn(rect(-48, 48, 35, 61)); l.path([[0, 34], [0, 62]], 5, 0xb5aea1);
  l.flag(8, 50, 15, 3);
  const plane = (x: number, z: number, turn: number, col: number) => {
    const p = l.sub(x, z, turn, 1.5);
    p.tube([0, 0, -4.4], [0, 0.1, 2.6], 0.42, col, 0.62, 12); p.tube([0, 0.1, 2.6], [0, 0, 5], 0.62, col, 0.16, 12); p.ball(0, 0.62, 1, 0.38, 0x9cb8c4, 0.4, 1);
    for (const s of [-1, 1]) { p.sweep([[[s * 0.4, 0, 1.4], [s * 0.4, 0, -1], [s * 0.4, -0.08, -1], [s * 0.4, -0.08, 1.4]], [[s * 5.4, 0.3, 0.2], [s * 5.4, 0.3, -0.9], [s * 5.4, 0.26, -0.9], [s * 5.4, 0.26, 0.2]]].map((q) => (s > 0 ? q : q.slice().reverse())) as V3[][], col); p.box(s * 1.2 - 0.9, s * 1.2 + 0.9, 0.18, 0.24, -4.3, -3.5, col); p.tube([s * 1, -0.1, 0], [s * 1, -1.5, 0], 0.07, 0x55585a); p.ball(s, -1.3, 0, 0.12, 0x222222, 0.25, 0.25, 8); }
    p.sub(0, 0, Math.PI / 2).plate([[4.4, 0.2], [3.1, 0.3], [3.9, 1.9], [4.6, 1.9]], -0.06, 0.06, col);
  };
  plane(-32, 50, 0.5, 0x7c8a6a); plane(-16, 53, 0.3, 0x5f7a88);
  // Pale forecourt with dark steps and a long black wall; the torpedo boat rests in the garden.
  l.pave(rect(-26, 14, 37.6, 46), 0xdcd9d1, 0.07); l.steps(-22, 10, 35.4, 37.6, 0.5, 0x4a4b4c, 3); l.box(-18, -4, 0.5, 2, 34.9, 35.4, 0x26282a);
  const b = l.sub(28, 49, -Math.PI / 2 + 0.25, 1.1), hull = (x: number, w: number, lift = 0): V3[] => [[x, 2.6 + lift, w], [x, 2.6 + lift, -w], [x, 1.1, -w * 0.72], [x, 0.1 + lift * 0.9, -0.1], [x, 0.1 + lift * 0.9, 0.1], [x, 1.1, w * 0.72]];
  b.sweep([hull(-9, 1.7), hull(-3, 2), hull(4, 1.8, 0.2), hull(8, 0.9, 0.6), hull(10, 0.08, 1)], 0x9aa1a3); b.sweep([hull(-9, 1.72), hull(-3, 2.02), hull(4, 1.82, 0.2), hull(8, 0.92, 0.6)].map((q) => q.map(([x, y, z]): V3 => [x, Math.min(y, 1.1), z])), 0x8f3028);
  b.box(-4, 1, 2.6, 4.4, -1.1, 1.1, 0xa9b0b2); b.box(-2.6, 0, 4.4, 5.8, -0.9, 0.9, 0xa9b0b2); b.box(-2.5, 0.05, 5, 5.5, -0.95, 0.95, 0x2f3a40); b.tube([-1.4, 5.8, 0], [-1.4, 9, 0], 0.07, 0x8b9193); b.tube([4.4, 3.4, 0], [6.6, 3.8, 0], 0.1, 0x6f7678); b.lathe(4, 0, [[0.6, 2.8], [0.6, 3.5], [0.1, 3.8]], 0x8b9193, { seg: 10 });
  for (const s of [-1, 1]) b.tube([-7, 2.9, s * 1.3], [-3.6, 2.9, s * 1.3], 0.25, 0x6f7678, 0.25, 8);
  for (const x of [-6, 3]) b.box(x - 0.4, x + 0.4, -1.1, 0.9, -1.1, 1.1, 0x6f6a62);
  for (const x of [-22, 18, 40]) { const g = l.sub(x, 42, 0.1); g.tube([0, 1.2, -0.5], [0, 2, 3.4], 0.16, 0x4d5642, 0.1); g.box(-0.7, 0.7, 0.6, 1.3, -1, 0.5, 0x4d5642); for (const s of [-1, 1]) g.sub(s * 0.9, 0, Math.PI / 2).plate(disc(0.6, 14).map(([a, b]): P => [a, b + 0.6]), -0.1, 0.1, 0x2f332c); }
  l.trees([[-44, 58], [44, 58], [-40, 38], [44, 38]], 'treeWide', 1.4);
}

/** Museum Layang-Layang: a Javanese joglo house full of kites, some flying over the yard. */
export function layang(l: Land): void {
  const T = 0x9c4f33;
  l.box(-11.6, 11.6, 0, 0.6, -12.6, 12.6, 0xa89f90); l.box(-9, 9, 0.6, 4, -10, 6, 0xe6d8b8);
  for (const x of spread(-10.4, 10.4, 6)) l.block(x, 11.4, 0.3, 0.3, 0.6, 4, 0x6a4028);
  l.tier(0, 0, 12.8, 13.8, 3.9, 6, 7, 6.6, T); l.eaves(rect(-12.8, 12.8, -13.8, 13.8), 3.9, 0x6a4028);
  l.tier(0, 0, 5.8, 6.8, 6.6, 0.9, 3.6, 11, T); l.tube([0, 11.1, -3.7], [0, 11.1, 3.7], 0.2, 0x7b3d28);
  const f = l.sub(0, 6); f.box(-1.4, 1.4, 0.6, 3.2, 0, 0.12, 0x5a3322); for (const x of [-5.6, 5.6]) f.box(x - 1.8, x + 1.8, 1.2, 3.2, 0, 0.12, 0x6b3f28);
  const K: Array<[number, number, number, number, number]> = [[-6, 9, 16, 0xd8442f, 0xf4c23a], [4, 11.5, 15, 0x2f7ab8, 0xf4f1e6], [9, 8.4, 18, 0x3f9a5b, 0xf0a93a]];
  for (const [x, y, z, a, b] of K) { const k = l.sub(x, z, x * 0.03, y); k.plate([[0, -1.5], [1.2, 0.2], [0, 1.1], [-1.2, 0.2]], -0.02, 0.02, a); k.plate([[0, -0.9], [0.6, 0.15], [0, 0.6], [-0.6, 0.15]], 0.02, 0.04, b); k.line([[0, -1.5, 0], [0.3, -2.4, 0], [-0.2, -3.3, 0], [0.2, -4.2, 0]], 0.04, b, 4); l.tube([x, y, z], [x * 0.6, 0.4, 20], 0.012, 0xdedede, 0.012, 3); }
  l.pave(rect(-14, 14, 13, 22), 0xa7785e); l.trees([[-12.5, 20], [12.5, 20]], 'treeRound', 1.1); l.trees([[-13, 14]], 'banana', 1);
}

/** Hutan Kota by Plataran: glass-walled pavilions with great thatch-like roofs among the trees. */
export function hutankota(l: Land): void {
  const r = l.ring(), T = 0x6b5443;
  l.lawn(rect(-34, 34, -44, 44), 0.02); l.prism(r, 0, 0.5, 0xb9ab95, 'trim', 0xa9845f);
  l.prism(inset(r, 1.8), 0.5, 4.2, 0x6f7f80); l.walls(inset(r, 1.8), (w, n) => w.curtain(n, 0.6, 4.1, { floor: 3.5, bay: 2.4, glass: 0x4a6460 }), 1.2);
  // One tall pointed roof over each round hall, as on the plan.
  for (const [x, z, a] of [[-3, -20, 9], [0, 1, 11.5], [2.4, 23, 11]] as const) {
    l.lathe(x, z, [[a + 1.6, 3.7], [a + 1.4, 4.1], [a * 0.7, 6.4], [a * 0.28, 9.6], [0.7, 11.6]], T, { seg: 20, soft: true });
    l.lathe(x, z, [[0.9, 11.4], [0.9, 12.2], [0.05, 13]], 0x3f342c, { seg: 10 });
    for (const i of range(10)) { const q = (i / 10) * Math.PI * 2; l.tube([x + Math.sin(q) * (a + 0.6), 0.5, z + Math.cos(q) * (a + 0.6)], [x + Math.sin(q) * (a + 0.6), 4, z + Math.cos(q) * (a + 0.6)], 0.16, 0x7a5a3e); }
  }
  l.gable(4, 9, -34, -26, 4.2, 3, T, { alongZ: true, wall: 0x7a5a3e, key: 'trim' });
  l.path([[-30, 40], [-22, 20], [-24, -4], [-18, -30]], 3, 0xcdbb9d); l.pool(disc(6, 26, 24, 14, 1.6), 0xb9b0a0, 0.3, 0.4);
  for (const i of range(8)) { l.prop('table', 18 + (i % 4) * 3.4, -14 + Math.floor(i / 4) * 5, 0.5); l.lathe(18 + (i % 4) * 3.4, -14 + Math.floor(i / 4) * 5, [[1.7, 2.4], [0.05, 3.2]], 0xf0eada, { seg: 10 }); }
  l.trees([[-30, 32], [-31, 12], [-30, -14], [-28, -36], [30, -34], [32, -20], [32, 2], [31, 30], [20, 38], [-12, 41], [12, -40], [-10, -41]], 'treeWide', 1.6);
}

/** Museum MACAN's tower, AKR Gallery West: museum and offices stacked over a retail podium. */
export function macan(l: Land): void {
  const r = l.ring(), g = 0x4d6e80;
  l.tower(r, 0, 30, { floor: 5, bay: 5, glass: 0x4a5f69, wall: 0xc9ccca, high: 0.62 });
  l.prism(inset(r, -0.8), 29.4, 31, 0xe6e7e4); l.prism(inset(r, -0.8), 4.6, 6, 0xe6e7e4);
  // The museum's blank white band with its red slash.
  const f = l.sub(-28, 27, 0.1);
  l.tower([[-50, 14], [44, 24], [44, -20], [-6, -26], [-50, -16]], 31, 104, { floor: 4, bay: 4.6, glass: g, wall: 0xb9c3c8, fin: 0.35 });
  l.prism(inset([[-50, 14], [44, 24], [44, -20], [-6, -26], [-50, -16]], 5), 104, 111, 0xcdd3d5);
  f.box(-20, 48, 17.4, 28, 0.4, 1.2, 0xf1f1ee); f.plate([[-14, 18.4], [-10, 18.4], [-5, 27], [-9, 27]], 1.2, 1.3, 0xd8332c); f.plate([[-7, 18.4], [-3, 18.4], [2, 27], [-2, 27]], 1.2, 1.3, 0x22262a);
  l.trees([[-46, 32], [-30, 34], [-10, 36]], 'treeRound', 1.3);
}

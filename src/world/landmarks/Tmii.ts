// Taman Mini Indonesia Indah: its halls, museums and houses of the provinces.

import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';

type V3 = [number, number, number];
const WHITE = 0xf2efe6;

/** A snail shell wound along a flat spiral, its mouth to the front. */
function snail(l: Land, r: number, col: number, turns = 2.1): void {
  const n = 54, C = range(n + 1).map((i): { p: V3; k: number; a: number } => {
    const t = i / n, a = t * turns * Math.PI * 2, k = r * Math.exp(-1.45 * t * turns * 0.62), d = k * 0.62;
    // The coil leans back and climbs a little to one side as it tightens.
    return { a, k: k * 0.62, p: [r * 0.5 * t, r * 0.62 + Math.sin(a) * d, -r * 0.35 + Math.cos(a) * d] };
  });
  const ring = (i: number, f = 1): V3[] => { const { p, k, a } = C[i]; return range(16).map((j): V3 => { const q = (j / 16) * Math.PI * 2, u = Math.cos(q) * k * f, v = Math.sin(q) * k * 0.98 * f; return [p[0] + u * 1.12, Math.max(0, p[1] + Math.sin(a) * v), p[2] + Math.cos(a) * v]; }).reverse(); };
  l.sweep(range(n + 1).map((i) => ring(i)), col, 'trim');
  // Darker growth lines round the coil.
  for (let i = 3; i < n; i += 3) { const q = ring(i, 1.012); l.line([...q, q[0]].filter((p) => p[1] > 0.05), r * 0.012, 0xb98324, 4); }
}
/** Teater Keong Emas: the golden snail, with two smaller shells for its halls. */
export function keongemas(l: Land): void {
  const G = 0xe2ae3c;
  l.pave(inset(l.ring(), -6), 0xcfc0a4); l.prism(inset(l.ring(), -1), 0, 0.6, 0xb8ad9b);
  // Great shell: rounded body narrowing back to the coil.
  l.sweep(range(15).map((i): V3[] => { const t = i / 14, z = 22 - t * 58, k = Math.sin(Math.min(1, 0.36 + t * 1.05) * Math.PI * 0.5) * (t > 0.62 ? Math.cos(((t - 0.62) / 0.38) * 1.42) : 1), hx = 21 * k, hy = 17.5 * k; return range(20).map((j): V3 => { const q = (j / 19) * Math.PI; return [Math.cos(q) * hx, 0.5 + Math.sin(q) * hy, z]; }); }).reverse(), G);
  for (const i of range(12)) { const t = 0.05 + i * 0.075, z = 22 - t * 58, k = Math.sin(Math.min(1, 0.36 + t * 1.05) * Math.PI * 0.5) * (t > 0.62 ? Math.cos(((t - 0.62) / 0.38) * 1.42) : 1); l.line(range(20).map((j): V3 => { const q = (j / 19) * Math.PI; return [Math.cos(q) * 21.1 * k, 0.5 + Math.sin(q) * 17.6 * k, z - Math.sin(q) * 2]; }), 0.22, 0xb98324, 5); }
  snail(l.sub(3, -20, -Math.PI / 2), 15, G);
  // Mouth: white lip round a dark glazed entrance.
  const f = l.sub(0, 22); const m = (a: number, b: number): P[] => range(25).map((j): P => { const q = (j / 24) * Math.PI; return [Math.cos(q) * a, Math.sin(q) * b + 0.5]; });
  f.plate(m(13.4, 11.4), -1.6, 1.6, WHITE, 'trim', [m(11, 9.2).map(([x, y]): P => [x, y + 0.02])]); f.plate(m(11, 9.2), -0.2, 0.3, 0x3a4c55);
  for (const x of spread(-9, 9, 7)) f.box(x - 0.12, x + 0.12, 0.5, 0.5 + 9.2 * Math.sqrt(1 - (x / 11) ** 2), 0.3, 0.55, G);
  for (const s of [-1, 1]) { snail(l.sub(s * 23, 14, s * 0.4 + (s > 0 ? 0 : Math.PI)), 8, 0xeabc52); }
  f.steps(-9, 9, 2, 6, 0.5, 0xc4b8a4, 3); for (const s of [-1, 1]) l.pool(disc(3.6, 22, s * 17, 33), WHITE, 0.5, 0.4);
  l.trees([[-30, 34], [30, 34], [-32, -8], [32, -10]], 'palm', 1.6);
}

/** Istana Anak-Anak: a dark brick fairy-tale castle, pink and gold spires over white trim. */
export function istanaanak(l: Land): void {
  const B = 0x7d2f2b, PINK = 0xd86f93, GOLD = 0xe2b33c, r = l.ring();
  l.prism(r, 0, 9, B, 'trim', 0x9b8f86);
  l.walls(r, (w, n) => { w.box(-0.2, n + 0.2, 8.4, 9.2, -0.2, 0.4, WHITE); w.battlements(0, n, 9.2, -0.3, 0.3, WHITE, 0.6, 0.8); if (n > 3) for (const x of spread(1.6, n - 1.6, Math.max(1, Math.round(n / 3)))) { w.win(x, 1.4, 1, 2, { round: true, frame: WHITE }); w.win(x, 5.2, 1, 1.8, { round: true, frame: WHITE }); } }, 1.4);
  const tower = (x: number, z: number, a: number, h: number, cap: number, col: number) => {
    l.lathe(x, z, [[a, 0], [a, h], [a * 1.24, h + 0.6], [a * 1.24, h + 2]], B, { seg: 16 }); l.lathe(x, z, [[a * 1.28, h + 0.5], [a * 1.28, h + 0.9]], WHITE, { seg: 16 });
    for (const i of range(10)) { const q = (i / 10) * Math.PI * 2; l.sub(x, z, q).box(-0.35, 0.35, h + 2, h + 2.8, a * 1.08, a * 1.24, WHITE); if (i % 2) for (const y of [h - 3.4, h * 0.42]) l.sub(x, z, q).win(0, y, 0.8, 1.7, { z: a + 0.02, round: true, frame: WHITE, sill: null }); }
    l.lathe(x, z, [[a * 1.12, h + 2], [a * 0.5, h + 2 + cap * 0.55], [0.03, h + 2 + cap]], col, { seg: 16 }); l.tube([x, h + 1.8 + cap, z], [x, h + 3.8 + cap, z], 0.05, GOLD); l.sub(x, z).plate([[0, h + 3.8 + cap], [1.4, h + 3.4 + cap], [0, h + 3 + cap]], -0.02, 0.02, col === GOLD ? PINK : GOLD);
  };
  // Keep in the middle of the crescent, gate through it.
  l.box(3, 18, 0, 16, -9, 9, B); l.box(2.6, 18.4, 15.6, 16.6, -9.4, 9.4, WHITE);
  for (const [z, t] of [[9, 0], [-9, Math.PI]] as const) { const w = l.sub(10.5, z, t); w.battlements(-7.8, 7.8, 16.6, -0.4, 0.3, WHITE); for (const x of [-4, 0, 4]) w.win(x, 11, 1.5, 3, { round: true, frame: WHITE }); }
  for (const s of [-1, 1]) { const w = l.sub(s > 0 ? 18 : 3, 0, (s * Math.PI) / 2); w.battlements(-9.2, 9.2, 16.6, -0.4, 0.3, WHITE); w.plate(arch(0, 6.4, 0, 3.4, 3.2), 0, 0.5, WHITE, 'trim', [arch(0, 5, 0.01, 3.4)]); w.plate(arch(0, 5, 0.02, 3.4), 0.02, 0.1, 0x3a2520); for (const x of [-5.4, 0, 5.4]) w.win(x, 9.4, 1.5, 3.2, { round: true, frame: WHITE }); w.plate(disc(1.1, 20).map(([a, b]): P => [a, b + 14.2]), 0, 0.2, WHITE); }
  for (const [x, z] of [[3, 9], [3, -9], [18, 9], [18, -9]]) tower(x, z, 2.2, 19, 8, PINK);
  l.lathe(10.5, 0, [[4, 16], [4, 24], [4.8, 24.6], [4.8, 26]], B, { seg: 20 }); l.lathe(10.5, 0, [[4.6, 26], [1.8, 33], [0.03, 40]], GOLD, { seg: 20 }); for (const i of range(8)) l.sub(10.5, 0, (i / 8) * Math.PI * 2).win(0, 19, 1.2, 2.8, { z: 4.02, round: true, frame: WHITE, sill: null });
  for (const s of [-1, 1]) { tower(-15, s * 29, 2.6, 13, 7, GOLD); tower(12, s * 24, 1.9, 13, 6, PINK); tower(-4, s * 40, 2.1, 12, 6, PINK); }
  l.pave([[-16, -22], [2, -10], [2, 10], [-16, 22]], 0xd9b7a4); l.pave(rect(19, 46, -8, 8), 0xd9b7a4);
  l.trees([[24, 14], [24, -14], [36, 12], [36, -12]], 'treeRound', 1.4);
}

/** Sasono Utomo: the grand joglo by the main gate. */
export function sasono(l: Land): void {
  const T = 0x8a4a34, W = 0x5f3a24;
  l.prism(l.ring(), 0, 1, 0xc9bfae, 'trim', 0xe2dccd); l.box(-22, 22, 1, 6, -36, -10, 0xefe6d0); l.sub(0, -10).box(-6, 6, 1, 5, 0, 0.16, W);
  for (const x of [-28, -18, -8, 8, 18, 28]) for (const z of [-36, -20, -6, 8, 21]) l.block(x, z, 0.7, 0.7, 1, 6.4, W);
  l.tier(0, -7.5, 33, 35, 6.2, 17, 18, 11, T); l.eaves(rect(-33, 33, -42.5, 27.5), 6.2, W);
  l.tier(0, -7.5, 16.6, 17.6, 11, 9, 9, 21, T); l.tube([-9, 21.1, -7.5], [9, 21.1, -7.5], 0.5, 0x6a3424); for (const s of [-1, 1]) l.line([[s * 9, 21.1, -7.5], [s * 10.4, 22, -7.5], [s * 10.2, 23.2, -7.5]], 0.3, 0xd6a63a);
  l.steps(-8, 8, 39, 43, 1, 0xc9bfae, 6); l.box(-9, 9, 0, 1, 24, 39.2, 0xc9bfae); l.gable(-10, 10, 24, 39, 6.2, 4, T, { alongZ: true, wall: W }); for (const s of [-1, 1]) for (const z of [30, 38]) l.block(s * 8.4, z, 0.6, 0.6, 1, 6.2, W);
  for (const s of [-1, 1]) l.trees([[s * 34, 34], [s * 36, 10], [s * 36, -20]], 'palm', 1.6);
}

/** Museum Purna Bhakti Pertiwi: white cones like tumpeng rice, a tall one ringed by smaller. */
export function purnabhakti(l: Land): void {
  l.prism(l.ring(), 0, 4.6, 0xe3ddcf, 'trim', 0xcfc9bb); l.walls(l.ring(), (w, n) => { w.box(-0.1, n + 0.1, 4, 5.2, -0.3, 0.7, WHITE); w.pane([[0.1, 0.8], [n - 0.1, 0.8], [n - 0.1, 3.6], [0.1, 3.6]], 0.03, 0x40565c, 4, null); }, 0.8);
  const cone = (x: number, z: number, r: number, h: number, y: number) => { l.lathe(x, z, [[r, y], [r, y + 0.8], [r * 0.93, y + 1]], WHITE, { seg: 36 }); l.lathe(x, z, range(9).map((i): P => { const t = i / 8; return [r * 0.93 * (1 - t) ** 1.12 + 0.05, y + 1 + h * t]; }), 0xf3f1ea, { seg: 36, soft: true }); for (const i of range(7)) { const t = (i + 0.6) / 8; l.lathe(x, z, [[r * 0.93 * (1 - t) ** 1.12 + 0.12, y + 1 + h * t], [r * 0.93 * (1 - t - 0.012) ** 1.12 + 0.16, y + 1 + h * (t + 0.012)]], 0xc9c3b5, { seg: 36 }); } l.lathe(x, z, [[0.4, y + h * 0.97 + 1], [0.7, y + h + 1.6], [0.05, y + h + 4]], 0xe0b03c, { seg: 12 }); };
  cone(-3, -1, 43, 41, 4.6); for (const [x, z] of [[-50, -49], [49, -47], [-49, 48], [44, 47]]) cone(x, z, 13, 14, 4.6);
  for (const i of range(9)) { const a = ((i + 0.5) / 9) * Math.PI * 2; cone(-3 + Math.sin(a) * 45, -1 + Math.cos(a) * 45, 5.4, 6.4, 4.6); }
  const f = l.sub(-3, 50); f.box(-9, 9, 0, 6.6, -4, 5, WHITE); f.box(-3, 3, 0.2, 4.6, 5, 5.1, 0x40565c); f.steps(-10, 10, 5, 9, 0.2, 0xc4b8a4, 1);
}

/** Taman Burung: giant net domes on steel arches with trees within. */
export function aviary(l: Land): void {
  l.prism(l.ring(), 0, 0.9, 0x9b9384, 'trim', 0xffffff, 'grass');
  const net = (x: number, z: number, r: number, h: number) => {
    const at = (a: number, e: number): V3 => [x + Math.sin(a) * Math.cos(e) * r, 0.8 + Math.sin(e) * h, z + Math.cos(a) * Math.cos(e) * r];
    for (const i of range(16)) l.line(range(9).map((k) => at((i / 16) * Math.PI * 2, (k / 8) * Math.PI * 0.5)), 0.11, 0xb9c4c4, 4);
    for (const k of range(6)) l.line(range(25).map((i) => at((i / 24) * Math.PI * 2, (k / 6) * Math.PI * 0.5)), 0.06, 0xb9c4c4, 3);
    for (const i of range(16)) for (const k of range(5)) l.tube(at((i / 16) * Math.PI * 2, (k / 6) * Math.PI * 0.5), at(((i + 1) / 16) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 0.5), 0.035, 0xd6dede, 0.035, 3);
    l.trees([[x - r * 0.4, z], [x + r * 0.35, z + r * 0.3], [x, z - r * 0.4]], 'treeTall', 1.5); l.trees([[x + r * 0.5, z - r * 0.3], [x - r * 0.2, z + r * 0.5]], 'palm', 1.3); l.pool(disc(r * 0.24, 18, x + r * 0.1, z), 0x8d8678, 1.1, 0.4);
  };
  net(6, 4, 27, 17); net(27, -30, 16, 12); net(-32, -8, 13, 10); net(34, 34, 12, 9);
}

/** Museum Keprajuritan: a five-sided fort with bastions and a moat side to the lake. */
export function keprajuritan(l: Land): void {
  const S = 0x8f887c, r = l.ring(), o = inset(r, 0);
  l.walls(o, (w, n) => { w.box(-0.4, n + 0.4, 0, 9, -5, 0, S); w.box(-0.6, n + 0.6, 7.8, 8.4, 0, 0.4, 0xb9b1a2); w.battlements(0, n, 9, -0.9, 0, S, 1, 1.1); w.battlements(3, n - 3, 9, -5, -4.4, S, 1, 0.8); for (const x of spread(6, n - 6, Math.round(n / 7))) w.win(x, 3.6, 1.2, 1.8, { round: true, frame: 0xb9b1a2, sill: null }); }, 8);
  l.flat(inset(r, 5), 0.1, 0xb8a98f, 'paving');
  for (const [x, z] of [[32, -46], [51, 12], [0, 46], [-51, 12], [-32, -46]]) { l.lathe(x, z, [[6.6, 0], [5.8, 9.6], [6.4, 10], [6.4, 11.2]], S, { seg: 18 }); for (const i of range(12)) l.sub(x, z, (i / 12) * Math.PI * 2).box(-0.7, 0.7, 11.2, 12.2, 5.8, 6.4, S); l.lathe(x, z, [[3.4, 10.4], [3.4, 13.2], [4.4, 13.2], [0.05, 17]], 0x9c4f33, { seg: 12, flat: true }); }
  const g = l.sub(0, -46, Math.PI); g.box(-7, 7, 0, 13, -5.6, 2, S); g.battlements(-7, 7, 13, 1, 2, S); g.plate(arch(0, 6.6, 0, 4, 3.3), 2, 2.4, 0xb9b1a2, 'trim', [arch(0, 5, 0.01, 4)]); g.plate(arch(0, 5, 0.02, 4), 2, 2.06, 0x3b2a1e); g.flag(0, 0, 9, 2.6, 13);
  // Two fighting ships of the archipelago lie in the yard's pool.
  l.pool(disc(12, 28, 0, 4), S, 0.6, 0.6); l.box(-12, 12, 0, 7, -30, -22, 0xe2d9c4); l.hip(-12, 12, -30, -22, 7, 3.6, 0x9c4f33);
}

/** The lake with the islands of Indonesia laid out in it. */
export function archipelago(l: Land): void {
  const w = l.ring(); l.pool(w, 0x8d8678, 0.35, 0.5, 0x3f8f9a);
  const isle = (pts: P[], h = 0.8) => { l.prism(inset(pts, -0.5), 0, 0.42, 0xdcc99c); l.prism(pts, 0.3, 0.3 + h * 0.6, 0x6f9a4a, 'trim', 0xffffff, 'grass'); };
  const at = (x: number, z: number, k: number, pts: P[]) => isle(pts.map(([a, b]): P => [x + a * k, z + b * k]));
  at(-58, -4, 1, [[-14, -13], [-9, -13], [0, -2], [10, 9], [8, 13], [1, 9], [-8, -3]]); // Sumatra
  at(-30, 19, 1, [[-14, -2], [-2, -3], [12, 0], [13, 3], [0, 2.6], [-13, 1]]); // Java
  at(-22, -8, 1, [[-10, -8], [-3, -7], [4, -13], [9, -10], [7, -2], [6, 8], [-2, 9], [-9, 4]]); // Kalimantan
  at(6, -4, 1, [[-3, -10], [8, -11], [8, -9], [0, -7], [1, -2], [7, -3], [7, -1], [2, 1], [5, 8], [3, 9], [0, 3], [-2, 9], [-4, 8], [-3, 0]]); // Sulawesi
  for (const [x, z, a] of [[-14, 21, 1.6], [-9, 22, 1.7], [-3, 23, 2.2], [4, 23, 2.8], [12, 24, 2.4], [24, -4, 2.4], [26, 6, 2.6], [31, 8, 2]]) isle(disc(a, 10, x, z, 0.6), 0.6);
  at(58, 2, 1, [[-18, -10], [-12, -14], [-8, -8], [0, -9], [16, -6], [17, 14], [10, 10], [0, 7], [-6, 0], [-14, -2]]); // Papua
  for (const [x, z] of [[-60, -8], [-54, 0], [-26, -10], [-20, 0], [56, 0], [68, 4], [62, -4]]) l.trees([[x, z]], 'treeRound', 0.9);
  for (const [x, z] of [[-34, 19], [-24, 20], [-62, -10], [5, -8], [60, 6]]) l.lathe(x, z, [[1.1, 0.8], [0.4, 2.1], [0.04, 2.7]], 0x8c7f6c, { seg: 8 });
  // Cable cars cross above.
  for (const x of [-70, 0, 70]) { l.tube([x, 0, -46], [x, 21, -46], 0.6, 0xd9dcda, 0.35, 10); l.box(x - 2.6, x + 2.6, 20.6, 21.2, -46.4, -45.6, 0xd9dcda); }
  for (const s of [-2.4, 2.4]) l.line([[-70 + s, 21, -46], [-35 + s, 19.6, -46], [s, 21, -46], [35 + s, 19.6, -46], [70 + s, 21, -46]], 0.05, 0x3a3f42, 4);
  for (const [x, c] of [[-50, 0xd8432f], [-20, 0x3f8fd0], [18, 0xf0c23a], [48, 0x3f9a5b]] as const) { l.tube([x + 2.4, 20.2, -46], [x + 2.4, 18.4, -46], 0.05, 0x3a3f42); l.box(x + 1.4, x + 3.4, 16.4, 18.4, -47, -45, c); l.box(x + 1.38, x + 3.42, 17.2, 18, -46.8, -45.2, 0x2c3a42); }
}

/** Roof like buffalo horns, its ridge swinging up to points at both ends. */
export function horns(l: Land, x: number, z: number, len: number, w: number, y: number, rise: number, lift: number, col: number): void {
  const n = 14, S = range(n + 1).map((i): V3[] => { const u = (i / n) * 2 - 1, X = x + u * len * (1 + 0.12 * Math.abs(u)), top = y + rise + lift * Math.abs(u) ** 2.4, k = w * (1 - 0.72 * Math.abs(u) ** 2.2), e = y + lift * 0.34 * Math.abs(u) ** 2.4; return [[x + u * len * 0.9, e, z + k], [x + u * len * 0.95, (e + top) / 2 - rise * 0.12, z + k * 0.42], [X, top, z + 0.08], [X, top, z - 0.08], [x + u * len * 0.95, (e + top) / 2 - rise * 0.12, z - k * 0.42], [x + u * len * 0.9, e, z - k]]; });
  l.sweep(S.map((q) => q.slice().reverse()), col); for (const s of [0, n]) l.tube(S[s][2], [S[s][2][0] + (s ? 0.25 : -0.25), S[s][2][1] + 1.4, z], 0.09, 0xd6a63a, 0.02, 6);
}
/** Anjungan Sumatera Barat: a Minangkabau rumah gadang with nested gonjong roofs. */
export function padang(l: Land): void {
  const D = 0x4a332a, R = 0x9b3324;
  for (const x of spread(-17, 17, 9)) for (const z of [-5.4, 0, 5.4]) l.tube([x, 0, z], [x, 2, z], 0.22, D);
  l.sweep([-1, 1].map((s): V3[] => [[s * 18, 2, 6.2], [s * 19.4, 6.6, 6.6], [s * 19.4, 6.6, -6.6], [s * 18, 2, -6.2]].map((q) => q as V3).reverse()), R);
  for (const s of [-1, 1]) { const w = l.sub(0, s * 6.42, s > 0 ? 0 : Math.PI); for (const x of spread(-16, 16, 11)) { w.box(x - 0.65, x + 0.65, 3.2, 5.2, 0, 0.16, 0xd9a83a); w.box(x - 0.45, x + 0.45, 3.4, 5, 0.16, 0.2, 0x2c1d17); } w.box(-18.4, 18.4, 2.2, 2.7, -0.14, 0.12, 0xd9a83a); w.box(-19, 19, 6, 6.4, 0, 0.24, 0x3f7a4c); }
  horns(l, 0, 0, 20, 8, 6.4, 5, 5.4, D); horns(l, 0, 0, 12.6, 5.6, 8.6, 4.8, 4.6, D); horns(l, 0, 0, 6, 3.4, 11, 4.4, 4, D);
  const p = l.sub(0, 7.4); p.steps(-1.8, 1.8, 1, 5, 2, 0x8f887c, 9); for (const s of [-1, 1]) p.tube([s * 2.6, 0, 1.6], [s * 2.6, 5.4, 1.6], 0.17, R); horns(p.sub(0, 0.8, Math.PI / 2), 0, 0, 4, 3, 5.2, 2.8, 2.6, D);
  // Rice barns before the house.
  for (const s of [-1, 1]) { const b = l.sub(s * 12, 16); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.tube([a, 0, c], [a * 1.1, 2.2, c * 1.1], 0.14, D); b.box(-1.5, 1.5, 2.2, 4.8, -1.4, 1.4, R); b.box(-1.52, 1.52, 3.2, 3.6, -1.42, 1.42, 0xd9a83a); horns(b, 0, 0, 2.6, 2.1, 4.7, 2.4, 1.9, D); }
}
/** Anjungan Sumatera Utara: Batak houses under leaning saddle roofs. */
export function batak(l: Land): void {
  const D = 0x3f2e26, T = 0x5a4636;
  for (const x of [-7, 5]) {
    const h = l.sub(x, 0); for (const a of [-2.6, 0, 2.6]) for (const z of spread(-6, 5, 4)) h.tube([a, 0, z], [a, 2, z], 0.24, D);
    h.sweep([[[-3, 2, 6], [3, 2, 6], [3, 2, -7], [-3, 2, -7]], [[-3.7, 4.4, 6.6], [3.7, 4.4, 6.6], [3.7, 4.4, -7.4], [-3.7, 4.4, -7.4]]] as V3[][], 0x8a2f22);
    h.sub(0, 6.3).box(-3.2, 3.2, 2.4, 2.9, 0, 0.3, WHITE); h.sub(0, 6.5).box(-3.4, 3.4, 3.7, 4.1, 0, 0.24, 0x26201d);
    // Saddle roof: low in the middle, the front gable leaning far out.
    const at = (t: number, s: number): V3 => { const z = -10 + t * 20.5, top = 8.6 + (t - 0.42) ** 2 * 13; return s === 0 ? [0, top, z * 1.08] : [s * 4.2, 4.2 + (t - 0.45) ** 2 * 2.4, z * 0.82]; };
    h.sweep(range(9).map((i): V3[] => { const t = i / 8; return [at(t, -1), at(t, 0), at(t, 1), [at(t, 0)[0], at(t, 0)[1] - 0.35, at(t, 0)[2]]]; }).reverse(), T);
    const [a, b, c] = [at(0.97, -1), at(0.97, 1), at(0.97, 0)]; const front: V3[] = [[a[0] * 0.92, a[1], a[2] - 0.4], [b[0] * 0.92, b[1], b[2] - 0.4], [c[0], c[1] - 0.6, c[2] - 0.6]]; h.sweep([front, front], 0x8a2f22);
    for (const k of [0.25, 0.5, 0.72]) { const w = 3.7 * (1 - k); h.tube([-w, a[1] + (c[1] - a[1]) * k, a[2] - 0.2 + (c[2] - a[2]) * k], [w, a[1] + (c[1] - a[1]) * k, a[2] - 0.2 + (c[2] - a[2]) * k], 0.12, k === 0.5 ? 0x26201d : WHITE); }
    for (const s of [-1, 1]) h.line([[0, c[1], c[2]], [s * 0.7, c[1] + 0.5, c[2]], [s * 0.6, c[1] + 1.3, c[2]]], 0.1, 0xe2ddcd, 6);
    h.steps(-0.7, 0.7, 6.2, 8, 2, D, 6);
  }
  l.pave(rect(-13, 12, 9, 16), 0xb9ab95); for (const s of [-1, 1]) l.figure(s * 10, 13, 0.4, 2, 0x8f887c);
}
/** Anjungan Nusa Tenggara Barat: Sasak lumbung barns with high bonnet roofs. */
export function lombok(l: Land): void {
  for (const [x, z, k] of [[-4, 5, 1], [4, 5, 1], [0, -6, 1.4]]) {
    const b = l.sub(x, z), w = 2.4 * k; b.box(-w, w, 0, 0.4, -w, w, 0xa89a84); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.tube([i * w * 0.72, 0.4, j * w * 0.72], [i * w * 0.72, 2.6 * k, j * w * 0.72], 0.16, 0x5a3c28); b.lathe(i * w * 0.72, j * w * 0.72, [[0.42, 2.1 * k], [0.42, 2.2 * k]], 0x7a5a3e, { seg: 12 }); }
    b.box(-w * 0.9, w * 0.9, 1, 1.15, -w * 0.9, w * 0.9, 0x8a6240); const p: P[] = [[-w * 1.3, 2.5 * k], [w * 1.3, 2.5 * k], [w * 1.12, 3.1 * k], [w * 0.98, 4.4 * k], [w * 0.62, 5.6 * k], [0, 6.2 * k], [-w * 0.62, 5.6 * k], [-w * 0.98, 4.4 * k], [-w * 1.12, 3.1 * k]];
    b.plate(p, -w * 1.25, w * 1.25, 0x7d684e); b.plate(p.map(([a, c]): P => [a * 0.76, 2.7 * k + (c - 2.5 * k) * 0.78]), w * 1.25, w * 1.27, 0xb08a5a); b.box(-0.45 * k, 0.45 * k, 3.2 * k, 4.3 * k, w * 1.27, w * 1.3, 0x4a3020); for (const s of [-1, 1]) b.line([[s * 0.1, 6.1 * k, w * 1.25], [s * 0.6, 6.9 * k, w * 1.3]], 0.07, 0x5a3c28, 5);
  }
  l.pave(rect(-8, 8, 9, 14), 0xb9ab95); l.trees([[-7, -2], [7, -2]], 'palm', 1.2);
}

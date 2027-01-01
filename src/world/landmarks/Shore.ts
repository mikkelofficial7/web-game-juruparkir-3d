// Ancol, Sunda Kelapa's gates in Chinatown, and the new shore of PIK.

import { schooner } from './OldTown';
import { arch, disc, inset, range, rect, spread, type Land, type P } from './Land';

type V3 = [number, number, number];
const WHITE = 0xf2efe6, SAND = 0xe3d1a4, WOOD = 0x9a6d45, TEAL = 0x2f8f86, RED = 0xb02a1f, GOLD = 0xe2ae3c;

/** Umbrella and two loungers on the sand. */
function parasol(l: Land, x: number, z: number, col: number): void {
  l.tube([x, 0, z], [x, 2.6, z], 0.05, WHITE); l.lathe(x, z, [[1.6, 2.2], [0.05, 2.9]], col, { seg: 10, flat: true });
  for (const s of [-1, 1]) { l.box(x + s * 0.9 - 0.32, x + s * 0.9 + 0.32, 0.25, 0.36, z - 0.9, z + 0.6, WOOD); l.sweep([[[x + s * 0.9 - 0.32, 0.36, z - 0.5], [x + s * 0.9 + 0.32, 0.36, z - 0.5], [x + s * 0.9 + 0.32, 0.26, z - 0.5], [x + s * 0.9 - 0.32, 0.26, z - 0.5]], [[x + s * 0.9 - 0.32, 0.85, z - 1.2], [x + s * 0.9 + 0.32, 0.85, z - 1.2], [x + s * 0.9 + 0.32, 0.75, z - 1.2], [x + s * 0.9 - 0.32, 0.75, z - 1.2]]] as V3[][], WHITE); }
}
function feather(l: Land, x: number, z: number, col: number): void { l.tube([x, 0, z], [x, 3.6, z], 0.03, 0xd9dcdc); l.sub(x, z, 0.5).plate([[0, 1], [0.7, 1.2], [0.75, 3], [0.4, 3.7], [0, 3.8]], -0.01, 0.01, col); }
/** Chinese gate roof in glazed tiles with its brackets. */
function roof(l: Land, x: number, z: number, hx: number, hz: number, y: number, rise: number, col: number): void { l.swept(x, z, hx, hz, y, rise, col, { lift: 0.9, ridge: 0xd9b04a }); for (const q of spread(x - hx * 0.82, x + hx * 0.82, Math.max(3, Math.round(hx * 1.6)))) { l.box(q - 0.16, q + 0.16, y - 0.5, y + 0.1, z - hz * 0.62, z + hz * 0.62, GOLD); l.box(q - 0.28, q + 0.28, y - 0.16, y + 0.12, z - hz * 0.76, z + hz * 0.76, 0x2f6fa0); } }

/** Glodok: the teal gate over Jalan Pancoran, and the old corner tea house. */
export function glodok(l: Land): void {
  for (const x of [-7.4, 7.4]) { l.block(x, 0, 2.2, 2.2, 0, 1.1, 0xc9c1b1); l.box(x - 0.75, x + 0.75, 1.1, 8.4, -0.75, 0.75, TEAL); l.box(x - 0.5, x + 0.5, 2, 7, 0.75, 0.82, GOLD); l.box(x - 0.38, x + 0.38, 2.2, 6.8, 0.82, 0.88, RED); }
  l.box(-8.6, 8.6, 6.4, 7.6, -0.5, 0.5, TEAL); l.box(-6.4, 6.4, 7.6, 9.4, -0.36, 0.36, RED); for (const s of [-1, 1]) { const w = l.sub(0, 0, s > 0 ? 0 : Math.PI); w.box(-3, 3, 7.8, 9.2, 0.36, 0.46, 0x1f4f6a); w.box(-2.7, 2.7, 8, 9, 0.46, 0.5, GOLD); for (const x of spread(-7.8, 7.8, 12)) w.box(x - 0.42, x + 0.42, 6.7, 7.3, 0.5, 0.56, [GOLD, 0x2f6fa0, RED][Math.abs(Math.round(x)) % 3]); }
  roof(l, 0, 0, 7, 2.2, 9.9, 1.9, 0x2f7f6a); for (const s of [-1, 1]) roof(l, s * 8, 0, 2.4, 1.9, 8.3, 1.4, 0x2f7f6a);
  // Pantjoran tea house: white 1920s corner building under a steep brown roof.
  const h = l.sub(-20.5, -2), T = 0x6e4430;
  h.box(-7.5, 7.5, 0, 8, -10, 10, WHITE); h.hip(-7.5, 7.5, -10, 10, 8, 6.4, T, 1.1); h.box(-7.9, 7.9, 3.8, 4.1, -10.4, 11.4, T);
  for (const [z, t, n] of [[10, 0, 7], [7.5, Math.PI / 2, 9.6]] as const) { const w = t ? h.sub(7.5, 0, t) : h.sub(0, z); for (const x of spread(-n + 1.8, n - 1.8, t ? 6 : 4)) { w.win(x, 4.9, 1.2, 2.1, { shutters: 0x4a7a5a, bars: 2 }); w.pane([[x - 0.9, 0.3], [x + 0.9, 0.3], [x + 0.9, 3], [x - 0.9, 3]], 0.04, 0x3a2f28, 0, 0x4a7a5a); } }
  h.gable(-3, 3, 4, 10.9, 8, 4, T, { alongZ: true, wall: WHITE }); for (const i of range(5)) h.lathe(-5 + i * 2.5, 11, [[0.12, 3], [0.32, 3.2], [0.32, 3.45], [0.12, 3.65]], 0xd8291f, { seg: 9 });
  for (const i of range(4)) h.prop('table', -5 + i * 3.4, 12.6, 0.5);
}
/** Petak Sembilan: red market gate and the crowded stalls behind it. */
export function petak9(l: Land): void {
  for (const x of [-3.9, 3.9]) { l.block(x, 0, 1.2, 1.2, 0, 0.7, 0xb9b1a2); l.lathe(x, 0, [[0.36, 0.7], [0.32, 5.6]], RED, { seg: 14 }); }
  l.box(-4.8, 4.8, 4.6, 5.4, -0.3, 0.3, RED); l.box(-2.2, 2.2, 4.7, 5.35, 0.3, 0.38, GOLD); roof(l, 0, 0, 5.4, 1.6, 5.8, 1.5, 0xb5552f);
  const C = [0xd8432f, 0x3f8fd0, 0xf0c23a, 0x3f9a5b, 0xe8842c];
  // Stalls on both sides leave the lane between them open.
  for (const s of [-1, 1]) for (const i of range(12)) { const z = -8 - i * 4.2, x = s * 6.4; l.box(x - 1.2, x + 1.2, 0, 0.85, z - 1.6, z + 1.6, WOOD); for (const k of range(4)) l.ball(x - 0.7 + (k % 2) * 1.4, 0.95, z - 0.8 + Math.floor(k / 2) * 1.6, 0.42, [0xd8632f, 0x7fa83f, 0xe5b53a, 0xc23a2f, 0xd9cdb0][(i + k) % 5], 0.22, 0.5, 8); for (const e of [-1.7, 1.7]) l.tube([x + s * 1.2, 0, z + e], [x + s * 1.2, 2.7, z + e], 0.04, 0x6d7072); l.sweep([[[x - 1.7, s > 0 ? 2.3 : 2.8, z + 2], [x + 1.5, s > 0 ? 2.8 : 2.3, z + 2]], [[x - 1.7, s > 0 ? 2.3 : 2.8, z - 2], [x + 1.5, s > 0 ? 2.8 : 2.3, z - 2]]].map((q) => [q[0], q[1], [q[1][0], q[1][1] - 0.05, q[1][2]], [q[0][0], q[0][1] - 0.05, q[0][2]]]) as V3[][], C[(i * 2 + (s > 0 ? 1 : 0)) % 5]); }
  for (const z of [-12, -24, -36, -48]) { l.line(range(9).map((i): V3 => [-7.4 + i * 1.85, 4.8 - Math.sin((i / 8) * Math.PI) * 0.6, z]), 0.02, 0x222222, 3); for (const i of range(7)) { const x = -5.6 + i * 1.85, y = 4.2 - Math.sin(((i + 1) / 8) * Math.PI) * 0.6; l.lathe(x, z, [[0.12, y - 0.26], [0.33, y], [0.12, y + 0.26]], 0xd8291f, { seg: 9, soft: true }); } for (const s of [-1, 1]) l.tube([s * 7.4, 0, z], [s * 7.4, 4.9, z], 0.06, 0x5a5d5f); }
}
/** Pasar Baru: sandstone gate of 1820's market street with its red Chinese roof and blue masts. */
export function pasarbaru(l: Land): void {
  const S = 0xd2b98e, B = 0x2f6fae;
  for (const s of [-1, 1]) { l.box(s * 6.8 - 2, s * 6.8 + 2, 0, 9.4, -2, 2, S); l.box(s * 6.8 - 2.3, s * 6.8 + 2.3, 0, 1.2, -2.3, 2.3, 0xb39a72); l.box(s * 6.8 - 2.2, s * 6.8 + 2.2, 8.8, 9.6, -2.2, 2.2, 0xe5d3ae); for (const f of [0, Math.PI]) l.sub(s * 6.8, 0, f).pane(arch(0, 1.5, 2.4, 6.2), 2.03, 0x8a2f22, 0, 0xe5d3ae, 0.14); roof(l, s * 6.8, 0, 2.9, 2.7, 9.8, 1.5, RED); }
  l.over(-5, 5, 6.4, 11.4, 8.4, 2.6, -1.3, 1.3, S); l.box(-5, 5, 11.2, 11.8, -1.6, 1.6, 0xe5d3ae); for (const f of [0, Math.PI]) l.sub(0, 0, f).box(-3.4, 3.4, 9.5, 10.9, 1.3, 1.4, 0x8a2f22); roof(l, 0, 0, 5.8, 2.6, 12.2, 2, RED);
  // Lattice masts with cables to the canopy over the shopping street.
  for (const s of [-1, 1]) { const x = s * 11; for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) l.tube([x + a, 0, -4 + b], [x + a * 0.3, 18, -4 + b * 0.3], 0.07, B); for (const i of range(14)) { const y = i * 1.28, k = 0.5 * (1 - (y / 18) * 0.7); l.tube([x - k, y, -4 + k], [x + k, y + 1.28, -4 + k], 0.035, B, 0.035, 3); l.tube([x + k, y, -4 - k], [x - k, y + 1.28, -4 - k], 0.035, B, 0.035, 3); l.tube([x + k, y, -4 + k], [x + k, y + 1.28, -4 - k], 0.035, B, 0.035, 3); } l.tube([x, 17.6, -4], [s * 5, 7.4, -24], 0.04, 0xd9dcdc); l.tube([x, 17.6, -4], [s * 5, 7.4, -40], 0.04, 0xd9dcdc); }
  for (const z of spread(-8, -48, 9)) { for (const s of [-1, 1]) l.tube([s * 5.4, 0, z], [s * 5.4, 6.2, z], 0.12, B); l.line(range(9).map((i): V3 => { const a = Math.PI - (i / 8) * Math.PI; return [Math.cos(a) * 5.4, 6.2 + Math.sin(a) * 1.8, z]; }), 0.09, B, 5); }
  l.sweep([-7, -49].map((z) => range(9).map((i): V3 => { const a = Math.PI - (i / 8) * Math.PI; return [Math.cos(a) * 5.5, 6.3 + Math.sin(a) * 1.8, z]; })).reverse(), 0xb9d0d6);
}

/** Dufan's gate: a stone fairy castle with pink walls and blue spires. */
export function dufan(l: Land): void {
  const S = 0xa9a79f, PK = 0xe0b6a0, BL = 0x7c9cab;
  l.pave(rect(-30, 30, 4, 22), 0xd8b79a);
  for (const s of [-1, 1]) { l.box(s > 0 ? 6 : -22, s > 0 ? 22 : -6, 0, 9, -5, 3, PK); const w = l.sub(s * 14, 3); w.battlements(-8, 8, 9, -0.5, 0.2, S, 0.8, 1); w.box(-8, 8, 0, 1.6, 0, 0.3, S); for (const x of [-4.6, 0, 4.6]) { w.win(x, 2.4, 1.5, 2.6, { round: true, frame: S }); w.win(x, 6, 1, 1.6, { round: true, frame: S }); } }
  const spire = (x: number, z: number, r: number, h: number, c: number) => { l.lathe(x, z, [[r * 1.1, 0], [r, 1.6], [r, h], [r * 1.25, h + 0.8], [r * 1.25, h + 1.8]], S, { seg: 16 }); for (const i of range(8)) l.sub(x, z, (i / 8) * Math.PI * 2).box(-0.36, 0.36, h + 1.8, h + 2.6, r * 1.02, r * 1.24, S); l.lathe(x, z, [[r * 1.12, h + 1.8], [r * 0.5, h + 1.8 + c * 0.5], [0.03, h + 1.8 + c]], BL, { seg: 16 }); l.ball(x, h + 1.9 + c, z, 0.24, GOLD); for (const i of [-1, 0, 1]) l.sub(x, z, i * 0.9).win(0, h - 3, 0.8, 1.8, { z: r + 0.02, round: true, frame: WHITE, sill: null }); };
  for (const s of [-1, 1]) { spire(s * 7, 2, 2.2, 14, 9); spire(s * 22, 0, 2.6, 11, 8); spire(s * 13, -4, 1.6, 15, 7); }
  l.over(-6, 6, 6, 12.4, 9.4, 3.4, -2, 2, PK); l.sub(0, 2).battlements(-5.6, 5.6, 12.4, -0.4, 0.2, S, 0.8, 1); spire(0, -4, 2.4, 18, 10); l.box(-6, 6, 9.4, 12.4, -6, -2, PK);
  // Square towers of grey stone either side of the gate, and a row of gilded pennants over it.
  for (const s of [-1, 1]) { const t = l.sub(s * 7.4, 2.6); t.box(-2.3, 2.3, 0, 11, -1, 2.4, S); t.box(-2.7, 2.7, 10.6, 12.2, -1.3, 2.8, PK); t.sub(0, 2.8).battlements(-2.7, 2.7, 12.2, -0.4, 0, PK, 0.6, 0.8); t.win(0, 5.4, 1.4, 2.6, { z: 2.42, round: true, frame: 0xc9c6bb }); for (const y of range(9)) for (const x of range(3)) t.box(-2.1 + x * 1.45 + (y % 2) * 0.3, -1 + x * 1.45 + (y % 2) * 0.3, 0.5 + y * 1.1, 1.3 + y * 1.1, 2.4, 2.46, [0x97958d, 0xb7b4aa, 0x8c8b84][(x + y) % 3], 'trim', true); }
  for (const i of range(5)) { l.tube([-3.6 + i * 1.8, 13, 1.6], [-3.6 + i * 1.8, 16, 1.6], 0.05, GOLD); l.sub(-3.6 + i * 1.8, 1.6).plate([[0, 16], [1.2, 15.8], [0, 15.1]], -0.02, 0.02, 0xc9a24a); }
  l.box(-3.6, 3.6, 10, 12, 2, 2.3, 0x8a4a33); for (const i of range(7)) l.ball(-3 + i, 11, 2.4, 0.26, [0xd8432f, GOLD, 0x3f9a5b][i % 3]);
  for (const i of range(9)) l.box(-4.6 + i * 1.15, -4.3 + i * 1.15, 0, 1.1, 5, 6.6, 0x9aa0a2);
  l.trees([[-27, 14], [27, 14], [-19, 14], [19, 14]], 'palm', 1.5);
}
/** Bianglala: the big wheel by the sea, 30 m, with umbrella gondolas. */
export function bianglala(l: Land): void {
  const Y = 16.4, R = 13.8, C = [0xd8332c, 0xf0c23a, 0x3f8fd0, 0x3f9a5b, 0xe8842c, 0x8c5bb0];
  l.pave(disc(18, 36), 0xc9b59a); l.box(-5.4, 5.4, 0, 1.4, -4, 4, 0xb9b1a2); l.steps(-2, 2, 4, 6.4, 1.4, 0xb9b1a2, 7);
  for (const z of [-2.6, 2.6]) for (const s of [-1, 1]) { l.tube([s * 7, 0, z * 1.5], [0, Y, z], 0.4, 0xf0c23a, 0.28, 10); l.tube([s * 3.7, 7.6, z * 1.24], [0, 7.6, z * 1.24], 0.16, 0xf0c23a); }
  l.tube([0, Y, -3], [0, Y, 3], 0.55, 0xd9dcdc, 0.55, 14);
  const at = (i: number, r: number, z: number): V3 => { const a = (i / 24) * Math.PI * 2; return [Math.sin(a) * r, Y + Math.cos(a) * r, z]; };
  for (const z of [-1.7, 1.7]) for (const i of range(24)) { l.tube(at(i, R, z), at(i + 1, R, z), 0.13, 0xd8332c, 0.13, 6); l.tube(at(i, R * 0.6, z), at(i + 1, R * 0.6, z), 0.08, 0xd8332c, 0.08, 5); l.tube([0, Y, z], at(i, R, z), 0.08, i % 2 ? 0xd8332c : 0xf0c23a, 0.06, 5); l.tube(at(i, R * 0.6, z), at(i + 1, R, z), 0.05, 0xf0c23a, 0.05, 4); }
  for (const i of range(24)) { const a = at(i, R, -1.7), b = at(i, R, 1.7); l.tube(a, b, 0.06, 0xd9dcdc); const x = a[0], y = a[1] - 2.1, c = C[i % 6]; if (y < 1.3) continue; l.lathe(x, 0, [[0.5, y - 0.4], [1.05, y - 0.1], [1.1, y + 0.6], [0.95, y + 0.6]], c, { seg: 14 }); l.tube([x, y - 0.1, 0], [x, a[1], 0], 0.05, 0xd9dcdc); l.lathe(x, 0, [[1.3, y + 1.6], [0.05, y + 2.15]], c, { seg: 10 }); }
  l.rail(disc(14, 28), 0, 1.1, 0x3f8fd0, { step: 1.2, r: 0.04, closed: true });
}
/** Halilintar: the corkscrew coaster, two loops wound round its own track. */
export function halilintar(l: Land): void {
  const n = 300, T = 0xd8332c;
  const at = (t: number): V3 => {
    const a = t * Math.PI * 2, base: V3 = [Math.cos(a) * 34, 6 + 8 * Math.max(0, Math.sin(a * 1 + 2.4)) ** 2 + 2.4 * Math.sin(a * 3), Math.sin(a) * 18];
    // Corkscrew on the front straight.
    const k = (t - 0.19) / 0.12; if (k > 0 && k < 1) { const b = k * Math.PI * 4, r = 4.8 * Math.sin(k * Math.PI) ** 0.3; return [base[0], base[1] + r * (1 - Math.cos(b)), base[2] + r * Math.sin(b) * 0.8]; } return base;
  };
  const C = range(n + 1).map((i) => at((i % n) / n));
  for (const s of [-0.55, 0.55]) l.line(C.map((p, i): V3 => { const [a, b] = [C[(i + n - 1) % n], C[(i + 1) % n]], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [p[0] + ((b[2] - a[2]) / d) * s, p[1], p[2] - ((b[0] - a[0]) / d) * s]; }), 0.1, T, 5);
  l.line(C.map(([x, y, z]): V3 => [x, y - 0.5, z]), 0.2, 0xb02a24, 6);
  for (const i of range(n)) if (i % 11 === 0) { const [x, y, z] = C[i]; for (const s of [-1, 1]) l.tube([x + s * (1 + y * 0.08), 0, z], [x, Math.max(0.4, y - 0.6), z], 0.17, 0xf2efe6, 0.13, 7); }
  for (const i of range(6)) { const p = C[(i * 3 + 4) % n], q = C[(i * 3 + 6) % n], c = l.sub(p[0], p[2], Math.atan2(q[0] - p[0], q[2] - p[2]), p[1]); c.box(-0.7, 0.7, 0.1, 0.9, -1.1, 1.1, i ? 0x2f62b0 : GOLD); c.box(-0.6, 0.6, 0.9, 1.5, -0.9, -0.6, 0x24272b); }
  l.box(20, 32, 0, 3.8, -6, 6, 0xe5d3ae); l.gable(18, 34, -7, 7, 4.4, 3, 0x2f62b0, { key: 'trim' }); l.rail(rect(-40, 40, -23, 24), 0, 1.3, 0xd9dcdc, { step: 2.4, closed: true });
}
/** Istana Boneka: the doll palace, a pastel front of clocks, gables and little towers. */
export function istanaboneka(l: Land): void {
  const r = l.ring(), C = [0xf3d7d9, 0xcfe3ea, 0xf6e7bb, 0xd5e8cd, 0xe5d3ea];
  l.prism(r, 0, 9, 0xf2ece0, 'trim', 0xb9b3a8);
  l.walls(r, (w, n, i) => { w.box(0, n, 0, 9, 0, 0.1, C[i % 5]); w.box(-0.2, n + 0.2, 8.6, 9.6, -0.3, 0.5, WHITE); if (n > 6) for (const x of spread(3, n - 3, Math.round(n / 5))) { w.win(x, 1.6, 1.5, 2.8, { round: true, frame: WHITE }); w.win(x, 5.6, 1.2, 1.6, { round: true, frame: WHITE }); } }, 1.4);
  const z = Math.max(...r.map((p) => p[1])), f = l.sub(0, z);
  for (const [i, x] of [-20, -10, 0, 10, 20].entries()) { const h = 11 + (2 - Math.abs(i - 2)) * 2.6; f.box(x - 4, x + 4, 0, h, -4, 0.6, C[(i + 1) % 5]); f.plate(i % 2 ? [[x - 4.4, h], [x + 4.4, h], [x, h + 5]] : arch(x, 8.6, h - 0.1, h, 4), -3.6, 0.7, C[(i + 3) % 5]); f.plate(disc(1.3, 24).map(([a, b]): P => [x + a, h - 2.4 + b]), 0.6, 0.8, WHITE); f.plate(disc(1, 24).map(([a, b]): P => [x + a, h - 2.4 + b]), 0.8, 0.85, [0xd8432f, 0x3f8fd0, GOLD][i % 3]); f.win(x, 1.4, 2.2, 3.6, { z: 0.62, round: true, frame: WHITE }); }
  for (const x of [-15, 15]) { f.lathe(x, 0.4, [[1.8, 0], [1.8, 15], [2.3, 15.6], [2.3, 16.6]], WHITE, { seg: 14 }); f.lathe(x, 0.4, [[2.2, 16.6], [2.6, 18], [1.4, 20], [0.3, 21], [0.05, 23]], 0x3f8fd0, { seg: 14, soft: true }); }
}
/** Turangga-Rangga: the carousel. */
export function turangga(l: Land): void {
  const C = [0xd8332c, WHITE]; l.lathe(0, 0, [[10.4, 0], [10.4, 0.7], [0.1, 0.7]], 0xb9a07a, { seg: 32 }); l.lathe(0, 0, [[1.8, 0.7], [1.8, 6.4]], 0xf6e7bb, { seg: 16 }); for (const i of range(16)) l.sub(0, 0, (i / 16) * Math.PI * 2).box(-0.24, 0.24, 1.6, 5, 1.7, 1.86, i % 2 ? GOLD : 0x3f8fd0);
  for (const i of range(16)) { const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2; l.lathe(0, 0, [[10.8, 5.2], [10.8, 6.2], [5, 8.6], [0.4, 10.4]], C[i % 2], { seg: 2, from: a, sweep: b - a, flat: true }); l.tube([Math.sin(a) * 9.8, 0.7, Math.cos(a) * 9.8], [Math.sin(a) * 9.8, 5.6, Math.cos(a) * 9.8], 0.08, GOLD); l.sub(0, 0, (a + b) / 2).plate(disc(0.6, 12).map(([x, y]): P => [x, y + 5.7]), 10.6, 10.75, GOLD); }
  for (const i of range(14)) { const a = (i / 14) * Math.PI * 2, r = i % 2 ? 8 : 5.6, h = l.sub(Math.sin(a) * r, Math.cos(a) * r, a + Math.PI / 2, 0.7), y = 0.35 + 0.3 * Math.sin(i * 2.1); h.tube([0, 0, 0], [0, 5.4, 0], 0.035, GOLD); h.horse(0, 0, y, 1.3, [0xf3f0e8, 0x5a3a28, 0xd9b98a, 0x3a3a3c][i % 4], i); }
  l.tube([0, 10.3, 0], [0, 12.4, 0], 0.06, GOLD); l.sub(0, 0).plate([[0, 12.4], [1.4, 12], [0, 11.6]], -0.02, 0.02, 0xd8332c);
}

/** Sea World: a round hall washed in blue waves, sharks' tunnel within, a shark at the door. */
export function seaworld(l: Land): void {
  const r = l.ring(); l.prism(r, 0, 10.4, 0xdfe9ec, 'trim', 0xb4bcbd);
  l.walls(r, (w, n) => { for (const [y, h, c] of [[0, 2.6, 0x1f5f8f], [2.6, 2.2, 0x2f86b4], [4.8, 1.8, 0x67b3cd]] as const) { const k = Math.max(1, Math.round(n / 3)); w.plate([[0, y], [n, y], ...range(k * 4 + 1).map((i): P => { const x = n * (1 - i / (k * 4)); return [x, y + h + Math.sin((x / n) * k * Math.PI * 2) * 0.5]; })], 0, 0.1 + (6.6 - y) * 0.03, c, 'trim', [], false); } w.box(-0.2, n + 0.2, 9.8, 11, -0.3, 0.6, WHITE); }, 1.6);
  l.dome(6, 4, 10.4, 21, 0x7fb9cc, 8); for (const i of range(12)) l.line(range(7).map((k): V3 => { const a = (i / 12) * Math.PI * 2, e = (k / 6) * Math.PI * 0.5; return [6 + Math.sin(a) * Math.cos(e) * 21.1, 10.4 + Math.sin(e) * 8.1, 4 + Math.cos(a) * Math.cos(e) * 21.1]; }), 0.14, WHITE, 5);
  const f = l.sub(0, 54); f.box(-13, 13, 5.4, 6.4, -4, 9, 0x1f5f8f); for (const x of [-11.6, -4, 4, 11.6]) f.column(x, 8, 0.4, 0, 5.4, WHITE);
  const K = 0x5f7f90, s = f.sub(0, 4, Math.PI / 2, 9.2); s.tube([0, 0, -6.4], [0, 0, 0], 0.5, K, 2, 14); s.tube([0, 0, 0], [0, 0.1, 5.6], 2, K, 0.5, 14); s.ball(0, -0.5, 1, 1.6, 0xe5eaea, 1.7, 4, 14); s.sub(0, 0, Math.PI / 2).plate([[1, 1.6], [-1.4, 1.6], [0.8, 4]], -0.12, 0.12, K); s.sub(0, 0, Math.PI / 2).plate([[6, 0.2], [7.4, 3], [8.2, 3], [7, 0], [7.8, -2], [7, -2]], -0.12, 0.12, K); for (const e of [-1, 1]) { s.sweep([[[e * 1.5, -0.8, 2], [e * 1.5, -0.8, 0.4], [e * 1.5, -1, 0.4], [e * 1.5, -1, 2]], [[e * 4, -2, -0.4], [e * 4, -2, -1], [e * 4, -2.1, -1], [e * 4, -2.1, -0.4]]].map((q) => (e > 0 ? q : q.slice().reverse())) as V3[][], K); s.ball(e * 1, 0.6, 4.2, 0.16, 0x15171a); }
}

/** Ancol's beach: the Balinese split gate of Putri Duyung, sand, a pier and round thatched shelters. */
export function ancolbeach(l: Land): void {
  const S = 0x8f8272, BR = 0xa9553a, T = 0x6b5540;
  // Hall under tiered Balinese roofs on the mapped building.
  l.prism(l.ring(), 0, 0.9, 0xb9b1a2); l.box(-17, 17, 0.9, 4.6, -12, 14, 0xe5d8bc); for (const x of spread(-21, 21, 8)) for (const z of [-15, 17]) l.block(x, z, 0.5, 0.5, 0.9, 4.6, WOOD); l.tier(0, 1, 24, 19, 4.5, 11, 8, 9.6, 0xa5563a); l.tier(0, 1, 11, 8.6, 10.6, 3, 0.3, 14.6, 0xa5563a); l.box(-9, 9, 9.4, 10.8, -5.6, 7.6, 0xe5d8bc);
  // Candi bentar: one stepped tower cut in two.
  for (const s of [-1, 1]) { const g = l.sub(s * 2.4, 31); for (const [i, [w, h]] of ([[5.4, 2.4], [4.6, 2.2], [3.8, 2], [3, 1.8], [2.2, 1.6], [1.4, 1.4]] as P[]).entries()) { const y = [0, 2.4, 4.6, 6.6, 8.4, 10][i]; g.box(s > 0 ? 0 : -w, s > 0 ? w : 0, y, y + h, -1.6 + i * 0.16, 1.6 - i * 0.16, i % 2 ? S : BR); g.box(s > 0 ? 0 : -w - 0.4, s > 0 ? w + 0.4 : 0, y + h - 0.3, y + h, -1.8 + i * 0.16, 1.8 - i * 0.16, S); g.plate([[s * w, y + h], [s * (w + 0.5), y + h], [s * (w + 0.5), y + h + 0.9]], -0.4, 0.4, S); } g.box(s > 0 ? 5.4 : -14, s > 0 ? 14 : -5.4, 0, 1.8, -0.5, 0.5, BR); g.box(s > 0 ? 5.4 : -14, s > 0 ? 14 : -5.4, 1.8, 2.1, -0.7, 0.7, S); }
  l.pave(rect(-4, 4, 18, 44), 0xc4b59c);
  // The strand along the lagoon: sand, palms, parasols.
  const b = l.ring('lagoon'), sand = l.sub(0, 0); sand.flat([[-176, -106], [-120, -92], [-60, -78], [-52, -46], [52, -46], [52, -112], [20, -112], [-40, -124], [-100, -142], [-150, -166], [-176, -160]], 0.12, SAND); l.sea(b, 0.16, 0x4f9fae);
  for (const i of range(12)) parasol(l, -146 + i * 15, -112 + i * 3.2 + (i % 2) * 5, [0xd8432f, 0x3f8fd0, 0xf0c23a, WHITE][i % 4]);
  l.trees([[-160, -118], [-132, -104], [-104, -98], [-76, -92], [-46, -70], [-20, -76], [14, -84], [40, -96], [46, -60], [-48, -54]], 'palm', 1.7);
  // Round pier with thatched shelters.
  const [cx, cz] = [-182, -78]; const pier = l.ring('gazebo'); l.prism(inset(pier, -0.4), 0, 0.7, WOOD); for (const i of range(5)) { const a = -0.4 + i * 1.05 + Math.PI, [x, z] = [cx + Math.sin(a) * 27, cz + Math.cos(a) * 27]; for (const k of range(6)) l.tube([x + Math.sin(k * 1.047) * 2.4, 0.7, z + Math.cos(k * 1.047) * 2.4], [x + Math.sin(k * 1.047) * 2.4, 3.2, z + Math.cos(k * 1.047) * 2.4], 0.1, WOOD); l.lathe(x, z, [[3.2, 3], [1.6, 4.6], [0.06, 6]], T, { seg: 14 }); }
}
/** Allianz Ecopark: green-roofed hall, lake and a garden of topiary dinosaurs. */
export function ecopark(l: Land): void {
  const r = l.ring(); l.prism(r, 0, 9.6, 0xdcd8cb, 'trim', 0xffffff, 'grass'); l.walls(r, (w, n) => { w.curtain(n, 0.6, 7, { floor: 6.4, bay: 3.6, glass: 0x4f7a78, wide: 0.9 }); w.box(-0.4, n + 0.4, 8, 10.4, -0.4, 1.2, 0x5f8f45); for (const x of spread(0.4, n - 0.4, Math.max(2, Math.round(n / 5)))) w.tube([x, 0, 1.6], [x, 8.2, 1], 0.2, WOOD); }, 3);
  l.tier(0, 0, 26, 24, 10, 14, 12, 14, 0x6f9a4a, 'trim'); l.pool(l.ring('lake'), 0x8d8678, 0.35, 0.5, 0x4f8d8a);
  const g = l.sub(0, 70), L = 0x4f8a3a; g.lawn(disc(24, 36)); g.path([[0, -24], [0, 24]], 3, 0xc9a27a); g.path([[-24, 0], [24, 0]], 3, 0xc9a27a);
  const dino = (x: number, z: number, t: number, k: number) => { const d = g.sub(x, z, t); d.ball(0, 2.4 * k, 0, 1.2 * k, L, 1.2 * k, 2 * k, 14); for (const s of [-1, 1]) for (const q of [-1.1, 1.1]) d.tube([s * 0.7 * k, 1.9 * k, q * k], [s * 0.75 * k, 0, q * k], 0.4 * k, L, 0.36 * k, 8); d.line([[0, 2.8 * k, 1.5 * k], [0, 4 * k, 2.6 * k], [0, 5.4 * k, 3 * k], [0, 6 * k, 3.6 * k]], 0.42 * k, L, 9); d.ball(0, 6 * k, 3.9 * k, 0.42 * k, L, 0.36 * k, 0.66 * k, 10); d.line([[0, 2.4 * k, -1.6 * k], [0, 1.6 * k, -3 * k], [0, 0.8 * k, -4.4 * k]], 0.34 * k, L, 8); };
  dino(-11, 10, 0.7, 1); dino(11, 9, -0.5, 1.2); dino(-10, -11, 2.2, 0.8); for (const i of range(10)) { const a = (i / 10) * Math.PI * 2 + 0.3; g.lathe(Math.sin(a) * 20, Math.cos(a) * 20, [[1.2, 0], [1, 1.4], [0.05, 3.4]], L, { seg: 12, soft: true }); }
}
/** Pasar Seni: open pavilions of artists round a yard of sculpture. */
export function pasarseni(l: Land): void {
  l.pave(rect(-32, 32, -32, 34), 0xb9826a, 0.04); const T = 0x9c4f33; l.prism(l.ring(), 0, 0.4, 0xb9b1a2);
  const stall = (x: number, z: number, a: number, b: number) => { l.box(x - a, x + a, 0, 0.4, z - b, z + b, 0xb9b1a2); for (const i of [-1, 1]) for (const q of spread(-b + 0.5, b - 0.5, Math.max(2, Math.round(b / 2)))) l.block(x + i * (a - 0.5), z + q, 0.34, 0.34, 0.4, 3.6, WOOD); l.tier(x, z, a + 1, b + 1, 3.4, a * 0.42, b * 0.42, 5.6, T); l.tier(x, z, a * 0.4, b * 0.4, 6, 0.1, Math.max(0.1, b * 0.4 - a * 0.4), 7.6, T); l.box(x - a * 0.4, x + a * 0.4, 5.4, 6.1, z - b * 0.4, z + b * 0.4, 0xe5d8bc); };
  stall(7.5, -1, 7.5, 24); stall(-9, 2, 5.5, 9.5); for (const s of [-1, 1]) for (const z of [-22, 24]) stall(s * 25, z, 5, 5);
  // Paintings on easels, and totem-like carvings.
  for (const i of range(8)) { const g = l.sub(-26 + (i % 4) * 3.4, -14 + Math.floor(i / 4) * 5, 0.4 - (i % 3) * 0.4); g.tube([-0.4, 0, 0.1], [0, 2, 0], 0.03, WOOD); g.tube([0.4, 0, 0.1], [0, 2, 0], 0.03, WOOD); g.tube([0, 0, -0.6], [0, 1.9, 0], 0.03, WOOD); g.box(-0.6, 0.6, 0.8, 1.8, 0.08, 0.13, [0x3f7fa0, 0xd98a3a, 0x7a3a5a, 0x5f8f5a][i % 4]); g.plate(disc(0.24, 12).map(([x, y]): P => [x + 0.15, y + 1.4]), 0.13, 0.15, [GOLD, WHITE, 0xe8b0a0][i % 3]); }
  for (const [i, x] of [-16, -12, 20].entries()) { l.lathe(x, 27, [[0.6, 0], [0.42, 0.8], [0.6, 1.4], [0.35, 2.2], [0.55, 2.8], [0.3, 3.6], [0.05, 4.2]], [0x5a3a26, 0x8a5f3c, 0x3f3a34][i], { seg: 10 }); }
  l.figure(0, 29, 0.8, 2.6, 0x5a5f52); l.block(0, 29, 1.6, 1.6, 0, 0.8, 0x8f887c); l.trees([[-28, 8], [-18, 18], [28, 2], [18, 30], [-28, -30], [28, -30]], 'treeWide', 1.4);
}

/** Taman Wisata Alam Angke Kapuk: boardwalks among mangroves, A-frame huts on stilts and lookout towers. */
export function mangrove(l: Land): void {
  l.flat(rect(-30, 30, -42, 42), 0.03, 0x5f7f5f, 'water');
  for (const s of [-1, 1]) { l.wall([s * 30, -42], [s * 30, 42]); l.wall([-30, s * 42], [30, s * 42]); }
  const walk = (a: P, b: P) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = l.sub(a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1])); w.box(-0.9, 0.9, 0.7, 0.85, 0, d, WOOD); for (const s of [-0.85, 0.85]) { w.rail([[s, 0], [s, d]], 0.85, 0.9, 0x7a5535, { step: 1.8, r: 0.05 }); for (const z of spread(1, d - 1, Math.max(2, Math.round(d / 4)))) w.tube([s, 0, z], [s, 0.8, z], 0.08, 0x6a4a32); } };
  walk([0, -40], [0, 42]); for (const z of [-27, -9, 9, 27]) { walk([-0.9, z], [-12, z]); walk([0.9, z], [12, z]); }
  for (const s of [-1, 1]) for (const z of [-27, -9, 9, 27]) { const h = l.sub(s * 15.4, z, (-s * Math.PI) / 2); for (const [a, b] of [[-2.4, -3], [2.4, -3], [2.4, 3], [-2.4, 3]]) h.tube([a, 0, b], [a, 1, b], 0.14, 0x6a4a32); h.box(-3, 3, 0.85, 1.05, -3.6, 4.6, WOOD); h.plate([[-2.7, 1.05], [2.7, 1.05], [0, 6.6]], -3.2, 2.6, 0xc49a6a); for (const e of [-1, 1]) h.sweep([[[e * 3.2, 0.95, 3.4], [0, 7.1, 3.8], [0, 6.9, 3.8], [e * 3, 0.95, 3.4]], [[e * 3.2, 0.95, -3.6], [0, 7.1, -3.6], [0, 6.9, -3.6], [e * 3, 0.95, -3.6]]].map((q) => (e < 0 ? q : q.slice().reverse())).reverse() as V3[][], 0x7a5b41); h.box(-0.6, 0.6, 1.05, 3.1, 2.6, 2.7, 0x5a3c28); h.plate([[-0.8, 3.6], [0.8, 3.6], [0, 5.3]], 2.6, 2.7, 0x3f5257); }
  // Mangroves on their arched roots.
  for (const i of range(34)) { const s = i % 2 ? 1 : -1, x = s * (21 + l.rnd() * 8), z = -40 + (i / 34) * 80; l.trees([[x, z]], 'treeRound', 1); for (const k of range(4)) { const a = k * 1.57 + i; l.line([[x, 0.9, z], [x + Math.sin(a) * 0.7, 0.7, z + Math.cos(a) * 0.7], [x + Math.sin(a) * 1.1, 0, z + Math.cos(a) * 1.1]], 0.05, 0x6a5038, 4); } }
  for (const k of ['tower', 'tower2']) { const [x, z] = l.ring(k)[0], t = l.sub(x, z); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) t.tube([a * 1.9, 0, b * 1.9], [a * 1.3, 9, b * 1.3], 0.14, WOOD); for (const y of [3, 6]) for (const s of [-1, 1]) { t.tube([-1.7, y - 2.6, s * 1.7], [1.5, y, s * 1.5], 0.07, WOOD); t.tube([s * 1.7, y - 2.6, 1.7], [s * 1.5, y, -1.5], 0.07, WOOD); } t.box(-1.9, 1.9, 9, 9.2, -1.9, 1.9, WOOD); t.rail(rect(-1.8, 1.8, -1.8, 1.8), 9.2, 1, WOOD, { step: 0.6, r: 0.04, closed: true }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) t.tube([a * 1.7, 9.2, b * 1.7], [a * 1.7, 11.4, b * 1.7], 0.08, WOOD); t.tier(0, 0, 2.5, 2.5, 11.3, 0.05, 0.05, 13.2, 0x7a5b41); for (const i of range(18)) t.box(2 + i * 0.32, 2.3 + i * 0.32, 8.7 - i * 0.5, 8.85 - i * 0.5, -0.6, 0.6, WOOD); }
}

/** Pantjoran PIK: red gate, shop-houses in Chinese dress, and the tall pagoda. */
export function pantjoran(l: Land): void {
  l.pave(rect(-24, 24, 8, 34), 0xc9b8a2);
  // Main hall of three roofs on the mapped footprint.
  for (const [y, w, d] of [[0, 6, 7.6], [4.6, 5, 6.4], [8.4, 3.8, 5]] as const) { l.box(-w, w, y, y + 3.4, -d, d, RED); for (const s of [-1, 1]) { const f = l.sub(0, s * d, s > 0 ? 0 : Math.PI); for (const x of spread(-w * 0.8, w * 0.8, 4)) { f.lathe(x, 0.4, [[0.18, y], [0.18, y + 3.4]], 0x8a1f18, { seg: 8 }); f.box(x + 0.3, x + 0.3 + w * 0.3, y + 0.8, y + 2.6, 0, 0.06, x > w * 0.7 ? RED : GOLD); } } roof(l, 0, 0, w + 1.6, d + 1.5, y + 3.7, y > 8 ? 2.8 : 1.3, 0x2f7f6a); }
  // Paifang of five bays.
  const g = l.sub(0, 27); for (const [x, h] of [[-9.6, 5.6], [-4.4, 7.6], [4.4, 7.6], [9.6, 5.6]]) { g.block(x, 0, 1.3, 1.6, 0, 1, 0xd2cabb); g.lathe(x, 0, [[0.42, 1], [0.36, h]], RED, { seg: 14 }); } g.box(-5, 5, 6.6, 8.2, -0.35, 0.35, 0x1f5f7a); g.box(-2.4, 2.4, 6.8, 8, 0.35, 0.42, GOLD); roof(g, 0, 0, 5.6, 1.7, 8.7, 1.6, 0x2f7f6a); for (const s of [-1, 1]) { g.box(s > 0 ? 4.4 : -10.2, s > 0 ? 10.2 : -4.4, 4.8, 6, -0.3, 0.3, 0x1f5f7a); roof(g, s * 7.4, 0, 3.2, 1.5, 6.4, 1.2, 0x2f7f6a); }
  for (const s of [-1, 1]) { const q = l.sub(s * 13.4, 27); q.block(0, 0, 1.4, 2, 0, 1.2, 0xb9b1a2); q.ball(0, 1.9, -0.1, 0.55, 0xa79f90, 0.6, 0.8, 12); q.ball(0, 2.7, 0.4, 0.46, 0xa79f90, 0.46, 0.44, 12); for (const e of [-0.3, 0.3]) q.tube([e, 2, 0.4], [e, 1.2, 0.7], 0.14, 0xa79f90); }
  for (const z of [12, 17, 22]) { l.line(range(11).map((i): V3 => [-15 + i * 3, 5.6 - Math.sin((i / 10) * Math.PI) * 0.8, z]), 0.02, 0x222222, 3); for (const s of [-1, 1]) l.tube([s * 15, 0, z], [s * 15, 5.7, z], 0.06, 0x8a1f18); for (const i of range(9)) { const y = 4.9 - Math.sin(((i + 1) / 10) * Math.PI) * 0.8; l.lathe(-12 + i * 3, z, [[0.16, y - 0.36], [0.44, y], [0.16, y + 0.36]], 0xd8291f, { seg: 10, soft: true }); } }
  // Pagoda, eight-sided, seven storeys.
  const [px, pz] = l.ring('pagoda')[0], p = l.sub(px, pz); p.lathe(0, 0, [[7, 0], [7, 1], [0.1, 1]], 0xb9b1a2, { seg: 8, flat: true });
  for (const i of range(7)) { const r = 4.6 - i * 0.42, y = 1 + i * 4; p.lathe(0, 0, [[r, y], [r, y + 3]], RED, { seg: 8, flat: true, from: Math.PI / 8 }); for (const k of range(8)) p.sub(0, 0, (k / 8) * Math.PI * 2).pane(arch(0, r * 0.36, y + 0.4, y + 1.6), r * 0.925, 0xf0c26a, 0, GOLD, 0.08); p.lathe(0, 0, [[r + 1.7, y + 2.9], [r + 0.8, y + 3.4], [r - 0.3, y + 4]], 0x2f7f6a, { seg: 8, flat: true, from: Math.PI / 8 }); for (const k of range(8)) { const a = ((k + 0.5) / 8) * Math.PI * 2; p.line([[Math.sin(a) * (r + 0.7), y + 3.45, Math.cos(a) * (r + 0.7)], [Math.sin(a) * (r + 1.6), y + 2.98, Math.cos(a) * (r + 1.6)], [Math.sin(a) * (r + 2.1), y + 3.4, Math.cos(a) * (r + 2.1)]], 0.09, GOLD, 5); } }
  p.lathe(0, 0, [[1.4, 29], [0.5, 30.4], [0.7, 31], [0.3, 32], [0.04, 35]], GOLD, { seg: 10 });
}
/** Cove at Batavia: colonial-style waterfront arcade with a lighthouse and a moored schooner. */
export function cove(l: Land): void {
  const r = l.ring(); l.pave(rect(-28, 28, -28, 32), 0xd2c3a8, 0.04);
  l.prism(r, 0, 8, WHITE, 'trim', 0xb8b0a4); l.walls(r, (w, n) => { w.box(-0.3, n + 0.3, 3.9, 4.3, 0, 1.6, 0x5f3f2c); w.box(-0.3, n + 0.3, 7.6, 8.6, -0.3, 0.5, 0xe2dccc); if (n > 4) for (const x of spread(2, n - 2, Math.max(1, Math.round(n / 3.4)))) { w.pane(arch(x, 1.9, 0.2, 2.3), 0.04, 0x35474a, 0, 0xcfc6b2); w.win(x, 4.9, 1.1, 2, { shutters: 0x3f6f62, bars: 2 }); } }, 1.4);
  l.hip(-13, 13, 11, 19, 8.6, 3.4, 0xa5502f); l.hip(-5, 9, -18, 12, 8.6, 3.6, 0xa5502f);
  const t = l.sub(-18, 22); t.lathe(0, 0, [[2.6, 0], [2.4, 1], [1.7, 13], [2.3, 13.4], [2.3, 14]], WHITE, { seg: 18 }); for (const y of [3.4, 8]) t.lathe(0, 0, [[2.36 - y * 0.052, y], [2.3 - y * 0.052, y + 2]], 0xc23a2f, { seg: 18 }); t.lathe(0, 0, [[1.2, 14], [1.2, 16.2]], 0xf3e3a4, { seg: 12 }); t.lathe(0, 0, [[1.6, 16.2], [0.05, 17.8]], 0xc23a2f, { seg: 12 }); t.rail(disc(2.2, 12), 14, 0.9, 0x3a3f42, { step: 0.6, r: 0.03, closed: true });
  // Boardwalk with railing and tables along the water.
  l.box(-28, 28, 0, 0.3, 26, 32, WOOD); l.rail([[-28, 31.7], [28, 31.7]], 0.3, 1, 0x5f3f2c, { step: 1.6 }); for (const i of range(7)) { l.prop('table', -20 + i * 6.6, 23.4, 0.5); l.lathe(-20 + i * 6.6, 23.4, [[1.8, 2.3], [0.05, 3.1]], [WHITE, 0x3f6f62][i % 2], { seg: 10 }); }
  schooner(l.sub(6, 42, Math.PI / 2), 24, 0x5a3a28, 0xe9e0cc, true); l.trees([[-24, 4], [24, 4], [-24, -18], [24, -18]], 'palm', 1.6);
}
/** San Antonio beach: white sand, wooden sofas, palms and bright feather flags. */
export function sanantonio(l: Land): void {
  l.flat([...range(13).map((i): P => [-68 + i * 11.33, 42 + Math.sin(i * 0.9) * 3]), ...range(13).map((i): P => [68 - i * 11.33, -40 + Math.sin(i * 1.3) * 4])], 0.12, 0xeadcb4);
  l.sea([...range(13).map((i): P => [-68 + i * 11.33, -30 + Math.sin(i * 0.8) * 3]), [68, -46], [-68, -46]], 0.16, 0x4fa3b0);
  for (const i of range(8)) { const g = l.sub(-54 + i * 15.4, 4 + (i % 2) * 11, 0.2 - (i % 3) * 0.2); for (const [x, z, t] of [[0, -1.7, 0], [-2, 0, Math.PI / 2], [2, 0, -Math.PI / 2]] as const) { const s = g.sub(x, z, t); s.box(-1, 1, 0, 0.35, -0.4, 0.4, WOOD); s.box(-1, 1, 0.35, 0.55, -0.4, 0.4, 0xf0e8d6); s.box(-1, 1, 0.35, 1, -0.5, -0.36, WOOD); for (const e of [-0.5, 0.5]) s.box(e - 0.3, e + 0.3, 0.55, 0.95, -0.36, -0.22, [0xe8842c, 0x3f8fb0, 0xd8637a][i % 3]); } g.box(-0.6, 0.6, 0, 0.36, -0.4, 0.4, WOOD); }
  for (const i of range(10)) feather(l, -58 + i * 13, 34, [0xd8432f, 0xf0c23a, 0x3f8fd0, 0x3f9a5b, 0xe05a9a][i % 5]); for (const i of range(9)) parasol(l, -56 + i * 14, -15, [WHITE, 0xf0c23a, 0x3f8fd0][i % 3]);
  // Beach bar in bamboo and thatch.
  const b = l.sub(0, 26); b.box(-5, 5, 0, 0.3, -3, 3, WOOD); b.box(-4, 4, 0.3, 1.4, 1.4, 2.2, 0xb08a5a); b.box(-4.2, 4.2, 1.4, 1.5, 1.2, 2.4, 0x6a4a32); for (const x of [-4.4, 4.4]) for (const z of [-2.4, 2.4]) b.tube([x, 0.3, z], [x, 3, z], 0.12, 0xb08a5a); b.tier(0, 0, 6, 4, 2.9, 2.6, 0.2, 5.4, 0x9a7d52, 'trim'); for (const i of range(5)) b.prop('stool', -3.2 + i * 1.6, 3.2, 0.2);
  l.trees([[-62, 24], [-46, 28], [-28, 30], [-12, 34], [14, 34], [30, 30], [48, 28], [62, 24], [-60, -4], [60, -6], [-34, -8], [36, -10]], 'palm', 1.8);
}

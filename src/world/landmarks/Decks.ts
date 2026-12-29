// Flyovers, footbridges and the places beneath them. Pillars stand where the
// map leaves room between the carriageways, so nothing drives through them.

import { FEET, FRAMES, LOOP } from '../../geo/Pillars';
import { arch, disc, range, spread, type Land, type P } from './Land';
import { along, bench, DARK, deck, stall, STEEL, track, WHITE, WOOD, type V3 } from './Shared';

const C = 0xc3bfb5;

/** Simpang Susun Semanggi: the ring of slender flyovers over the clover leaf, its edges lit after dark. */
export function semanggi(l: Land): void {
  const Y = 7.6, ring: P[] = [...track(l, 'f'), ...track(l, 'g')], road = 0x5d6063; const line = along([...ring, ring[0]], 8).map((q) => q.p);
  deck(l, [...line, line[1]], 8.6, () => Y, 1.3, C, { step: 8, wall: 0.95, wallCol: 0xe3e0d6, top: road }); for (const s of ['a', 'c', 'e']) deck(l, track(l, s), 8, () => Y - 0.05, 1.3, C, { step: 8, top: road });
  for (const { p, n } of along(line, 16)) for (const s of [-1, 1]) l.box(p[0] + n[0] * s * 4.45 - 0.12, p[0] + n[0] * s * 4.45 + 0.12, Y - 0.1, Y + 0.14, p[1] + n[1] * s * 4.45 - 0.12, p[1] + n[1] * s * 4.45 + 0.12, [0x3fa0e0, 0xe05fae, 0x5fd08a][Math.abs(Math.round(p[0] / 40)) % 3]);
  for (const s of [-1, 1]) l.line(along(line, 10).map(({ p, n }): V3 => [p[0] + n[0] * s * 4.5, Y - 0.35, p[1] + n[1] * s * 4.5]), 0.09, s > 0 ? 0x6fc0f0 : 0xf08fc8, 4);
  for (const [x, z, u, v] of LOOP) { l.lathe(x, z, [[0.95, 0], [0.8, 1], [0.8, Y - 2.6]], C, { seg: 12 }); const d = Math.hypot(u - x, v - z), [a, b] = d > 0.6 ? [(u - x) / d, (v - z) / d] : [1, 0], f = l.sub(x, z, Math.atan2(-b, a)); f.sweep([[[-0.9, Y - 2.7, 0.9], [d > 0.6 ? 1.4 : 0.9, Y - 2.7, 0.9], [d > 0.6 ? 1.4 : 0.9, Y - 2.7, -0.9], [-0.9, Y - 2.7, -0.9]], [[d > 0.6 ? -1 : -3.6, Y - 1.2, 1], [d > 0.6 ? 8.4 : 3.6, Y - 1.2, 1], [d > 0.6 ? 8.4 : 3.6, Y - 1.2, -1], [d > 0.6 ? -1 : -3.6, Y - 1.2, -1]]] as V3[][], C); }
}

/** Jalan Layang Non Tol Antasari: two carriageways on one deck, standing on frames across the street. */
export function antasari(l: Land): void {
  const keep = (p: P[]): P[] => p.filter(([, z]) => Math.abs(z) < 440), a = keep(track(l, 'a')), b = keep(track(l, 'b')), Y = 10.4, at = (r: P[], z: number): number => { for (let i = 1; i < r.length; i++) { const [p, q] = [r[i - 1], r[i]]; if ((p[1] - z) * (q[1] - z) <= 0 && p[1] !== q[1]) return p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]); } return r[z > 0 === r[0][1] > 0 ? 0 : r.length - 1][0]; };
  const mid = spread(-420, 420, 61).map((z): P => [(at(a, z) + at(b, z)) / 2, z]); deck(l, mid, 17.6, () => Y, 1.6, C, { step: 14, wall: 1, wallCol: 0xdedad0, top: 0x5d6063 });
  l.sweep(mid.map(([x, z]): V3[] => [[x - 5.4, Y - 1.5, z], [x + 5.4, Y - 1.5, z], [x + 3.8, Y - 2.6, z], [x - 3.8, Y - 2.6, z]]).reverse(), 0xb3afa5); l.sweep(mid.map(([x, z]): V3[] => [[x - 0.3, Y + 0.9, z], [x + 0.3, Y + 0.9, z], [x + 0.3, Y, z], [x - 0.3, Y, z]]).reverse(), 0xdedad0);
  for (const [z, x0, x1] of FRAMES) { for (const x of [x0, x1]) { l.block(x, z, 1.5, 1.7, 0, Y - 4, C); l.block(x, z, 1.8, 2, 0, 0.8, [0xe0b23a, 0x33383b][x === x0 ? 0 : 1]); } l.box(x0 - 1.2, x1 + 1.2, Y - 4.4, Y - 2.6, z - 1.1, z + 1.1, C); }
  for (const [i, [x, z]] of mid.entries()) if (i % 3 === 1) { l.tube([x, Y + 0.9, z], [x, Y + 8.4, z], 0.12, STEEL, 0.08, 6); for (const s of [-1, 1]) { l.tube([x, Y + 8.4, z], [x + s * 2.4, Y + 8.8, z], 0.07, STEEL, 0.06, 5); l.box(x + s * 2.4 - 0.5, x + s * 2.4 + 0.5, Y + 8.7, Y + 8.85, z - 0.15, z + 0.15, WHITE); } }
}

/** Stairs and a lift at one end of a footbridge: they run along the pavement, away from the deck. */
function landing(l: Land, x: number, z: number, y: number, s: number, col: number): void {
  const n = 22, L = 9.4; for (const i of range(n)) l.box(x - 1.1, x + 1.1, (y * (n - 1 - i)) / n, (y * (n - i)) / n, Math.min(z + s * (1.8 + (i * L) / n), z + s * (1.8 + ((i + 1) * L) / n)), Math.max(z + s * (1.8 + (i * L) / n), z + s * (1.8 + ((i + 1) * L) / n)), C); for (const e of [-1.1, 1.1]) for (const i of range(10)) l.tube([x + e, y - (i * y) / 10, z + s * (1.8 + (i * L) / 10)], [x + e, y + 1 - (i * y) / 10, z + s * (1.8 + (i * L) / 10)], 0.03, col, 0.03, 4); for (const e of [-1.1, 1.1]) l.tube([x + e, y + 1, z + s * 1.8], [x + e, 1, z + s * (1.8 + L)], 0.06, col, 0.06, 5);
  l.block(x, z - s * 3.3, 2.4, 2.4, 0, y + 3.2, 0x8fb0bc); for (const [a, b] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) l.tube([x + a, 0, z - s * 3.3 + b], [x + a, y + 3.4, z - s * 3.3 + b], 0.09, col); l.block(x, z - s * 3.3, 2.8, 2.8, y + 3.2, y + 3.5, col); l.block(x, z, 1, 1, 0, y - 0.4, C);
}

/** JPO GBK: the footbridge to the stadium, its deck wrapped in white ribs that open like a fan. */
export function jpogbk(l: Land): void {
  const p = track(l, 'deck'), Y = 6, c = deck(l, p, 3.8, () => Y, 0.5, 0xb9b4a8, { step: 1.6, top: 0xa9805a }); for (const [i, { p: [x, z], n, d }] of c.entries()) { const k = 0.65 + 0.35 * Math.sin(d * 0.16), h = 2.2 + k * 1.5; for (const s of [-1, 1]) l.line([[x + n[0] * s * 1.9, Y - 0.5, z + n[1] * s * 1.9], [x + n[0] * s * (2.2 + k * 0.5), Y + h * 0.5, z + n[1] * s * (2.2 + k * 0.5)], [x + n[0] * s * (1.9 - k), Y + h, z + n[1] * s * (1.9 - k)]], 0.07, i % 6 < 3 ? WHITE : [0xe05f5f, 0x5fa0e0, 0x5fd08a, 0xf0c23a][Math.floor(i / 6) % 4], 5); }
  for (const s of [-1, 1]) l.line(c.map(({ p: [x, z], n }): V3 => [x + n[0] * s * 1.95, Y + 1.1, z + n[1] * s * 1.95]), 0.06, STEEL, 5); for (const [x, z] of [[25.5, -4.1], [2.7, 4.6], [-23.3, 5]]) l.lathe(x, z, [[0.5, 0], [0.42, 0.6], [0.42, Y - 0.5]], C, { seg: 12 }); const [a, b] = [p[0], p[p.length - 1]]; landing(l, a[0], a[1], Y, -1, WHITE); landing(l, b[0], b[1], Y, 1, WHITE);
}
/** JPO Senayan by Ratu Plaza: glass sides in a steel frame, a pitched roof with light along its edges. */
export function jposenayan(l: Land): void {
  const p = track(l, 'deck'), Y = 6, c = deck(l, p, 4, () => Y, 0.6, 0x5a6266, { step: 3.2, top: 0xb9b2a4 }), at = (o: number, y: number): V3[] => c.map(({ p: [x, z], n }): V3 => [x + n[0] * o, y, z + n[1] * o]); for (const s of [-1, 1]) { for (const y of [Y + 1.1, Y + 3]) l.line(at(s * 2, y), 0.09, WHITE, 5); const [lo, hi] = [at(s * 2, Y + 0.1), at(s * 2, Y + 3)]; for (const [i, q] of lo.entries()) { l.tube(q, hi[i], 0.08, WHITE, 0.08, 5); if (i) l.tube(i % 2 ? lo[i - 1] : hi[i - 1], i % 2 ? hi[i] : q, 0.05, WHITE, 0.05, 4); } l.line(at(s * 2.4, Y + 3.05), 0.08, 0x6fd0f0, 4); }
  const roof = (o: number, y: number) => at(o, y); const [A, B, D] = [roof(-2.4, Y + 3.1), roof(0, Y + 3.9), roof(2.4, Y + 3.1)]; l.sweep(A.map((q, i): V3[] => [q, B[i], D[i], [D[i][0], D[i][1] - 0.12, D[i][2]], [q[0], q[1] - 0.12, q[2]]]).reverse(), 0xdfe5e7, 'trim'); const [a, b] = [p[0], p[p.length - 1]]; landing(l, a[0], a[1], Y, 1, 0x5a6266); landing(l, b[0], b[1], Y, -1, 0x5a6266);
}
/** Skywalk Kebayoran: half a kilometre on foot from the station to the bus stop, under a run of small arches. */
export function skywalk(l: Land): void {
  const p = track(l, 'deck'), k = track(l, 'link'), pts = Math.hypot(p[p.length - 1][0] - k[0][0], p[p.length - 1][1] - k[0][1]) < 8 ? [...p, ...k] : p, Y = 6.2, c = deck(l, pts, 4, () => Y, 0.6, 0xb9b4a8, { step: 5, top: 0xc9b9a0 }); for (const s of [-1, 1]) { l.line(c.map(({ p: [x, z], n }): V3 => [x + n[0] * s * 1.95, Y + 1.15, z + n[1] * s * 1.95]), 0.07, 0x3f8fae, 5); l.line(c.map(({ p: [x, z], n }): V3 => [x + n[0] * s * 1.95, Y + 0.6, z + n[1] * s * 1.95]), 0.04, 0x3f8fae, 4); }
  const bow = (q: (typeof c)[0], o = 0) => range(7).map((i): V3 => { const t = Math.PI * (1 - i / 6); return [q.p[0] + q.n[0] * Math.cos(t) * 2.1, Y + 2.2 + Math.sin(t) * 1 + o, q.p[1] + q.n[1] * Math.cos(t) * 2.1]; }); for (const q of c) { for (const s of [-1, 1]) l.tube([q.p[0] + q.n[0] * s * 2, Y, q.p[1] + q.n[1] * s * 2], [q.p[0] + q.n[0] * s * 2.1, Y + 2.2, q.p[1] + q.n[1] * s * 2.1], 0.07, WHITE, 0.07, 5); l.line(bow(q), 0.08, WHITE, 5); } for (let i = 1; i < c.length; i++) if (i % 5) l.sweep([c[i], c[i - 1]].map((q) => [...bow(q, 0.06), ...bow(q, -0.04).reverse()]), 0x9fc6d2, 'trim', false);
  for (const [x, z] of FEET) { l.lathe(x, z, [[0.6, 0], [0.45, 0.7], [0.45, Y - 1.4]], C, { seg: 12 }); const q = c.reduce((m, e) => (Math.hypot(e.p[0] - x, e.p[1] - z) < Math.hypot(m.p[0] - x, m.p[1] - z) ? e : m)); l.line([[x, Y - 1.6, z], [q.p[0], Y - 0.8, q.p[1]]], 0.42, C, 8); } const e = pts[0]; landing(l, e[0], e[1], Y, 1, WHITE);
}
/** Skywalk Senayan Park: a ribbon over the edge of the lake, rising and falling in one long wave. */
export function skywalkspark(l: Land): void {
  const pts = range(41).map((i): P => { const x = -66 + i * 3.3; return [x, 4 + Math.sin(x * 0.055) * 5]; }), y = (d: number) => 6.4 + Math.sin(d * 0.09) * 1.1, c = deck(l, pts, 3.6, y, 0.5, 0xe6e3da, { step: 3, top: 0xb98a5a }); for (const s of [-1, 1]) { l.line(c.map(({ p: [x, z], n, d }): V3 => [x + n[0] * s * 1.8, y(d) + 1.15, z + n[1] * s * 1.8]), 0.06, WHITE, 5); l.line(c.map(({ p: [x, z], n, d }): V3 => [x + n[0] * s * 1.85, y(d) - 0.2, z + n[1] * s * 1.85]), 0.08, 0xf0d08a, 4); for (const { p: [x, z], n, d } of c) l.tube([x + n[0] * s * 1.8, y(d), z + n[1] * s * 1.8], [x + n[0] * s * 1.8, y(d) + 1.15, z + n[1] * s * 1.8], 0.04, WHITE, 0.04, 4); }
  for (const [i, q] of c.entries()) if (i % 6 === 3) { for (const s of [-1, 1]) l.tube([q.p[0] + s * 1.6, 0, q.p[1]], [q.p[0], y(q.d) - 0.5, q.p[1]], 0.22, WHITE, 0.16, 8); } const [a, b] = [c[0], c[c.length - 1]]; landing(l, a.p[0], a.p[1], y(0), 1, WHITE); landing(l, b.p[0], b.p[1], y(b.d), 1, WHITE);
}

/** Terowongan Kendal: painted walls and hanging lamps where the street passes under the avenue. */
export function kendal(l: Land): void {
  const mural = (w: Land, len: number) => { const K = [0xe0567a, 0x3f8fae, 0xf0b23a, 0x5fae7a, 0x7a5fae, 0xd8562f]; for (const i of range(Math.round(len / 2.4))) { const x = 1.2 + i * 2.4, c = K[i % 6]; w.box(x - 1.2, x + 1.2, 0, 3.6, 0, 0.05, [0x2c3a5a, 0xf0e6d2, 0x3a2c4a][i % 3]); if (i % 3 === 0) { w.plate(disc(0.6, 16).map(([a, b]): P => [x + a, 2.1 + b]), 0.05, 0.08, c); w.plate([[x - 0.9, 0], [x + 0.9, 0], [x + 0.5, 1.4], [x - 0.5, 1.4]], 0.05, 0.08, K[(i + 2) % 6]); for (const e of [-0.2, 0.2]) w.plate(disc(0.09, 8).map(([a, b]): P => [x + e + a, 2.2 + b]), 0.08, 0.1, DARK); } else if (i % 3 === 1) for (const k of range(4)) w.plate(arch(x, 2 - k * 0.45, 0.3, 1.2 - k * 0.1, 1.2 - k * 0.25), 0.05 + k * 0.015, 0.06 + k * 0.015, K[(i + k) % 6]); else for (const k of range(5)) w.plate(disc(0.4, 5).map(([a, b]): P => [x - 0.8 + (k % 3) * 0.8 + a, 0.8 + Math.floor(k / 3) * 1.4 + b]), 0.05, 0.08, K[(k + i) % 6]); } };
  for (const s of [-1, 1]) { mural(l.sub(s * -22, s * -5.4, s > 0 ? 0 : Math.PI), 44); l.box(-22, 22, 3.6, 4.2, s * 5.4 - (s > 0 ? 0 : 0.6), s * 5.4 + (s > 0 ? 0.6 : 0), C); l.box(-22, 22, 0, 3.6, s * 5.4 - (s > 0 ? 0 : 0.4), s * 5.4 + (s > 0 ? 0.4 : 0), C); for (const x of spread(-18, 18, 5)) l.prop('bench', x, s * 4.6, 0, 1, s > 0 ? Math.PI : 0); }
  for (const i of range(9)) { const x = -20 + i * 5; l.tube([x, 4.1, -5.4], [x, 4.1, 5.4], 0.03, DARK, 0.03, 4); for (const z of [-3, 0, 3]) l.lathe(x, z, [[0.05, 4.1], [0.05, 3.7], [0.26, 3.5]], [0xf0c23a, 0xe0567a, 0x3f8fae][(i + z + 3) % 3], { seg: 8 }); } for (const s of [-1, 1]) { const g = l.sub(s * 22.4, 0, (s * Math.PI) / 2); g.over(-6, 6, 3.6, 6, 10.4, 0.7, -0.4, 0.4, 0xb98a5a); for (const x of spread(-5.6, 5.6, 15)) g.box(x - 0.1, x + 0.1, 4.6, 5.9, 0.4, 0.55, WOOD); for (const e of [-1, 1]) g.block(e * 5.6, 0, 0.8, 0.8, 0, 3.7, 0xb98a5a); }
}
/** Taman Dukuh Atas: ramps, rails and a bowl for skaters between the stations. */
export function skatepark(l: Land): void {
  const r = l.ring(), G = 0xc3c1ba, K = [0xe0567a, 0x3f8fae, 0xf0b23a, 0x5fae7a]; l.pave(r, 0xb5b3ac, 0.06); for (const i of range(7)) l.flat(disc(1.6 + (i % 3), 6, -44 + i * 14, i % 2 ? 2 : -5), 0.09, K[i % 4], 'paint'); const pipe = (x: number, z: number, w: number, t: number, h = 1.7) => { const g = l.sub(x, z, t); g.sweep([...range(7).map((i): V3[] => { const a = (i / 6) * 1.35; return [[-w, 0, 3 - Math.sin(a) * 3], [w, 0, 3 - Math.sin(a) * 3], [w, h * (1 - Math.cos(a)) * 1.28 + 0.02, 3 - Math.sin(a) * 3], [-w, h * (1 - Math.cos(a)) * 1.28 + 0.02, 3 - Math.sin(a) * 3]].map((q) => q as V3); }), [[-w, 0, -1.4], [w, 0, -1.4], [w, h, -1.4], [-w, h, -1.4]] as V3[]].map((q) => [q[3], q[2], q[1], q[0]]), G); g.tube([-w, h, 0], [w, h, 0], 0.06, STEEL); for (const e of range(3)) g.sub(0, -1.41, Math.PI).plate(disc(0.5, 10).map(([a, b]): P => [a - w * 0.6 + e * w * 0.6, b + h * 0.5]), 0, 0.03, K[e]); };
  pipe(-50, -7, 5, 0); pipe(-28, 2, 4, Math.PI); pipe(6, -8, 6, 0, 2); pipe(34, -8, 5, 0); for (const x of [-14, 22]) { l.box(x - 3, x + 3, 0, 0.6, -2, 0.4, G); l.steps(x - 3, x + 3, 0.4, 2, 0.6, G, 3); l.tube([x, 1.3, -1.4], [x, 0.75, 2.6], 0.05, STEEL); for (const [y, z] of [[0.6, -1.4], [0, 2.6]]) l.tube([x, y, z], [x, y + 0.72, z], 0.05, STEEL); }
  l.lathe(-6, 1, [[2.4, 0.1], [3.4, 0.35], [3.9, 0.9], [4.4, 0.9], [4.8, 0]], G, { seg: 28 }); for (const x of [-56, -38, 14, 50]) { l.trees([[x, -11]], 'treeRound', 1.2); bench(l, x + 3, -10, 0); } for (const i of range(2)) stall(l, 48 + i * 5, 0, 0, i); l.box(-20, 20, 0, 2.6, -13.2, -12.8, 0x2c3a5a); for (const i of range(9)) l.sub(-18 + i * 4.5, -12.8).plate(disc(1 + (i % 2) * 0.2, 7).map(([a, b]): P => [a, b + 1.3]), 0, 0.05, K[i % 4]);
}

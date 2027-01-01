// Free-standing monuments and statues of Jakarta.

import { HEDGES, LAWNS, PLAZA } from '../../geo/Merdeka';
import type { MaterialKey } from '../Materials';
import { arch, disc, inset, outward, triangles, range, rect, spread, type Land, type P } from './Land';

const MARBLE = 0xe9e4d8, BRONZE = 0x3f4a44, DARK = 0x2b2e30, GOLD = 0xe0a92e;

/** The tower itself: cup of 45 m square, obelisk, deck at 115 m and gilded flame, 132 m in all. Also seen from afar (Skyline). */
export function tugu(l: Land): void {
  const flat = { seg: 4, flat: true, from: Math.PI / 4 }, K = Math.SQRT2; // radius to a corner of a square
  // The cup: every side leans out from the foot and ends in an upright rim.
  l.lathe(0, 0, ([[11.6, 6], [11.6, 9.5], [12.4, 11], [14.4, 12.8], [17.6, 14.4], [21, 15.7], [22.5, 16.4], [22.5, 18.2]] as P[]).map(([r, y]): P => [r * K, y]), MARBLE, flat);
  l.flat(rect(-22.5, 22.5, -22.5, 22.5), 18.2, 0xdad4c6, 'paving');
  l.rail(rect(-22, 22, -22, 22), 18.2, 1.1, 0xc9c4b6, { closed: true, solid: true });
  l.block(0, 0, 15, 15, 18.2, 20, MARBLE);
  // The shaft narrows in a short curve, then runs almost straight up to the deck.
  l.lathe(0, 0, ([[6.9, 20], [5.9, 22], [5.1, 25], [4.6, 30], [4.3, 42], [4, 60], [3.6, 85], [3.3, 108]] as P[]).map(([r, y]): P => [r * K, y]), 0xece8de, flat);
  for (const i of range(4)) l.sub(0, 0, (i * Math.PI) / 2).plate([[-0.3, 42], [0.3, 42], [0.22, 107], [-0.22, 107]], 3.3, 3.36, 0xd8d2c4);
  l.lathe(0, 0, [[3.4 * K, 107], [7.8, 109.5], [7.8, 110.2]], MARBLE, flat);
  l.block(0, 0, 11, 11, 110.2, 115, MARBLE);
  for (const i of range(4)) {
    const s = l.sub(0, 0, (i * Math.PI) / 2);
    s.box(-4.9, 4.9, 111.6, 114, 5.5, 5.53, 0x37444b);
    for (const x of spread(-4.9, 4.9, 6)) s.box(x - 0.14, x + 0.14, 111.6, 114, 5.5, 5.62, MARBLE);
  }
  l.block(0, 0, 11.6, 11.6, 115, 115.8, MARBLE);
  // Flame of independence: bronze cup and gilded tongues.
  l.lathe(0, 0, [[2.2, 115.8], [2.6, 116.6], [4.2, 118]], 0xb07f2c, { seg: 20 });
  l.lathe(0, 0, [[2.6, 117.2], [3.1, 119], [3, 121.5], [2.2, 125], [1.1, 128.6], [0.1, 132]], GOLD, { seg: 18, soft: true });
  for (const i of range(9)) {
    const a = (i / 9) * Math.PI * 2, r = 2.3;
    l.tube([Math.sin(a) * r, 118, Math.cos(a) * r], [Math.sin(a + 0.5) * (i % 2 ? 1.3 : 1.6), 124 + (i % 3) * 1.5, Math.cos(a + 0.5) * (i % 2 ? 1.3 : 1.6)], 0.85, i % 2 ? 0xf0bd45 : 0xd89c25, 0.08, 7);
  }
}

/** Monumen Nasional on its square, laid out as mapped (geo/Merdeka): a wide round of stone setts, lawns, hedges, Diponegoro on his horse. */
export function monas(l: Land): void {
  // Dark setts in fans, between two rims of pale stone.
  const at = (k: number): P[] => PLAZA.map(([x, z]): P => [x * k, z * k]);
  const band = (a: number, b: number, y: number, col: number, key: MaterialKey, uv: number) => {
    const [o, i] = [at(b), at(a)];
    o.forEach((p, n) => { const m = (n + 1) % o.length; l.flat([p, o[m], i[m], i[n]], y, col, key, uv); });
  };
  // No paving under the lawns: of two layers on the ground the paving is always the upper one.
  for (const t of triangles(at(0.765), LAWNS)) l.pave(t, 0xcbcac5, 0.02);
  band(0.955, 1, 0.02, 0xcbcac5, 'path', 0.5);
  band(0.765, 0.955, 0.03, 0xffffff, 'setts', 1 / 4);
  for (const k of [0.765, 0.955]) band(k - 0.004, k + 0.004, 0.036, 0xe6dfd0, 'path', 0.5);
  for (const r of LAWNS) for (const t of triangles(outward(r))) l.lawn(t, 0.045);
  for (const h of HEDGES) for (let i = 1; i < h.length; i++) {
    const [a, b] = [h[i - 1], h[i]], n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    l.sub((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(a[1] - b[1], b[0] - a[0])).box(-n / 2, n / 2, 0, 0.95, -0.5, 0.5, 0xb9d68a, 'grass');
  }
  l.prism(l.ring('base'), 0, 6, MARBLE, 'trim', 0xdcd6c8, 'paving');
  l.rail(inset(l.ring('base'), 0.6), 6, 1, 0xd2ccbe, { closed: true, solid: true });
  for (const i of range(4)) {
    const s = l.sub(0, 0, (i * Math.PI) / 2);
    s.steps(-10, 10, 31, 41, 6, 0xdcd7cb, 20);
    for (const x of [-10.6, 10.6]) s.sub(x, 0, Math.PI / 2).plate([[-31, 0], [-31, 7], [-41, 1], [-41.6, 0]], -0.6, 0.6, MARBLE);
    // Sunk reliefs either side of the stairs.
    for (const x of [-21, 21]) {
      s.box(x - 9, x + 9, 1.2, 5, 31, 31.25, 0xc9c1ae);
      for (const k of spread(x - 7.8, x + 7.8, 9)) s.box(k - 0.45, k + 0.45, 1.6, 4.2 + Math.sin(k) * 0.4, 31.2, 31.5, 0xb6ad98);
    }
    // Pots along the edge of the lawns, and hawkers' parasols on the setts.
    for (const x of spread(-96, 96, 13)) s.prop('pot', x, 127, 0.26, 1.15);
    for (const [x, z, c] of [[-62, 133, 0xd8302a], [-31, 131, 0x2f8f5a], [44, 134, 0xe0b02c], [78, 131, 0xd8302a]]) parasol(s.sub(x + i * 6, z), c);
  }
  tugu(l);
  // Pangeran Diponegoro, north of the tower.
  const d = l.sub(0, 97);
  d.prism(rect(-3.4, 3.4, -6.4, 6.4), 0, 0.5, 0xbdb6a6);
  d.tier(0, 0, 2.3, 4.6, 0.5, 1.9, 4.1, 3.4, 0x6a6460, 'trim');
  d.horse(0, 0, 3.4, 3, BRONZE, 0.8);
  d.figure(0, -0.35, 4.75, 3.1, BRONZE, { r: [[0.42, 1.5, 0.3], [0.5, 1.85, 0.62]], feet: [[0.44, 0.3, 0.24], [-0.44, 0.3, 0.24]] });
}

/** A hawker's parasol with its ice box and two stools. */
function parasol(l: Land, col: number): void {
  l.tube([0, 0, 0], [0, 2.35, 0], 0.025, 0xd9dcdb, 0.025, 6);
  for (const i of range(8)) l.sub(0, 0, (i * Math.PI) / 4).lathe(0, 0, [[1.25, 2], [0.03, 2.5]], i % 2 ? 0xf2f0ea : col, { seg: 1, sweep: Math.PI / 4, flat: true });
  l.block(0.55, 0.1, 0.6, 0.42, 0, 0.42, 0x2f74b5);
  l.block(0.55, 0.1, 0.63, 0.45, 0.42, 0.48, 0xf2f0ea);
  for (const x of [-0.5, -0.95]) l.lathe(x, 0.35, [[0.17, 0], [0.13, 0.4], [0.16, 0.42], [0.01, 0.42]], 0xc8342c, { seg: 10 });
}

/** Selamat Datang at Bundaran HI: the couple waving on two tall legs, in the ring of fountains. */
export function selamatdatang(l: Land): void {
  // Cream stone with dark bands winding through each other all round, and a kerb of black and white.
  l.pave(disc(49, 64), 0xdccba6, 0.03);
  for (const [n, high, turn] of [[12, 3.3, 0], [12, -3.3, 0], [24, 1.7, 0.5], [24, -1.7, 0.5]]) {
    const at = (i: number, e: number): P => { const a = (i / 192) * Math.PI * 2, r = 44.9 + Math.sin(a * n + turn) * high + e; return [Math.sin(a) * r, Math.cos(a) * r]; };
    for (const i of range(192)) l.flat([at(i, 0.2), at(i + 1, 0.2), at(i + 1, -0.2), at(i, -0.2)], 0.045, high % 1 ? 0x6b5d4c : 0x8a7a62, 'paint');
  }
  for (const i of range(96)) { const [a, b] = [i, i + 1].map((k) => (k / 96) * Math.PI * 2), q = (t: number, r: number): P => [Math.sin(t) * r, Math.cos(t) * r]; l.flat([q(a, 49), q(b, 49), q(b, 48.6), q(a, 48.6)], 0.05, i % 2 ? 0xeeeae0 : 0x2c2d2e, 'paint'); }
  l.pool(disc(39.5, 64), 0xcdbfa4, 0.7, 1.4, 0x3f8f98);
  for (const r of [26, 17]) l.lathe(0, 0, [[r + 0.5, 0.3], [r + 0.5, 0.7], [r - 0.5, 0.7], [r - 0.5, 0.3]], 0xc3b8a2, { seg: 48 });
  for (const i of range(36)) {
    const a = (i / 36) * Math.PI * 2, [s, c] = [Math.sin(a), Math.cos(a)];
    l.jet(s * 36.5, c * 36.5, -s * 9, -c * 9, 3.8, 0.45, 0.08);
    if (i % 2) l.jet(s * 26, c * 26, -s * 6, -c * 6, 5, 0.5, 0.09);
    l.jet(s * 13, c * 13, s * 0.4, c * 0.4, 2.6 + (i % 3) * 0.7, 0.4, 0.1);
  }
  l.lathe(0, 0, [[9, 0], [9, 1.3], [8.4, 1.5], [6.4, 1.5], [6.4, 2.1], [0.1, 2.1]], 0x4a4c4d, { seg: 40 });
  // Two slabs, joined at the top.
  for (const x of [-1.7, 1.7]) {
    l.box(x - 0.55, x + 0.55, 2.1, 17, -1, 1, 0x50423a);
    l.box(x - 0.6, x + 0.6, 2.1, 3, -1.15, 1.15, 0x4b4e50);
  }
  l.box(-2.5, 2.5, 16.4, 17.5, -1.25, 1.25, 0x463b35);
  l.box(-2.1, 2.1, 17.5, 17.9, -0.95, 0.95, BRONZE);
  l.figure(0.95, 0, 17.9, 6, BRONZE, { r: [[0.42, 1.68, 0.12], [0.5, 2.05, 0.22]], l: [[-0.42, 1.2, 0.02], [-0.5, 0.95, 0.1]], feet: [[0.2, 0, 0.22], [-0.1, 0, -0.15]], lean: 0.05 });
  l.figure(-0.95, 0, 17.9, 5.6, BRONZE, { r: [[0.36, 1.2, 0.18], [0.34, 1.3, 0.42]], l: [[-0.4, 1.66, 0.12], [-0.46, 2.02, 0.24]], feet: [[0.12, 0, 0.2], [-0.14, 0, -0.12]], lean: 0.05, coat: true });
}

/** Arjuna Wijaya: the chariot behind eight horses, breaking out of the rock. */
export function arjuna(l: Land): void {
  const V = 0x4f6870;
  l.lawn(inset(l.ring('pond'), -3.5), 0.03);
  l.pool(l.ring('pond'), 0x6b6e6d, 0.8, 0.7);
  // The horses run to the narrow end of the pool (north), the chariot follows.
  for (const i of range(26)) {
    const x = -14 + (i / 25) * 27, w = 3.6 + ((x + 14) / 27) * 1.6;
    for (const z of [-w * 0.6, 0, w * 0.6]) l.ball(x + l.rnd(), 1.2, z + l.rnd() - 0.4, 1.5 + l.rnd() * 0.6, i % 3 ? 0x4f4d4a : 0x5d5954, 1.25 + l.rnd() * 0.5, 1.5 + l.rnd() * 0.5, 7);
  }
  // Ledges of dark rock, one on another, as if the chariot broke out of a cliff.
  for (const [y, h, out, col] of [[0, 0.75, 1.5, 0x3f3d3b], [0.75, 0.5, 0.9, 0x54504b], [1.25, 0.6, 1.2, 0x454340], [1.85, 0.45, 0.4, 0x5c5751]]) {
    const r = range(40).map((i): P => { const a = (i / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 + (l.rnd() - 0.5) * 0.09; return [-0.5 + Math.sign(c) * Math.abs(c) ** 0.55 * (14.2 + out) * k, Math.sign(s) * Math.abs(s) ** 0.55 * (3.6 + (c + 1) * 0.5 + out * 0.7) * k]; });
    l.prism(r, y, y + h, col);
  }
  const n = l.sub(0, 0.6, -Math.PI / 2);
  for (const i of range(4)) for (const s of [-1, 1]) {
    const [x, z] = [s * (1.25 + (i % 2) * 0.35), 12.6 - i * 4.3 - (s > 0 ? 0.8 : 0)], y = 2.3 + (3 - i) * 0.12;
    n.horse(x, z, y, 2.25, V, i * 1.7 + s);
    n.line([[x * 0.8, y + 2, z + 0.4], [x * 0.3, y + 2.3, z - 3], [0, 5.9, -7.4]], 0.045, 0x3d4f4a, 4);
  }
  n.lathe(0, -8.6, [[1.5, 3.3], [2, 3.7], [2.2, 4.6], [2, 4.9]], V, { seg: 18, sz: 1.35 });
  for (const x of [-2.2, 2.2]) {
    const w = n.sub(x, -8.4, Math.PI / 2);
    w.plate(range(20).map((i): P => [Math.sin((i / 20) * Math.PI * 2) * 1.35, 3.8 + Math.cos((i / 20) * Math.PI * 2) * 1.35]), -0.12, 0.12, V, 'trim', [range(20).map((i): P => [Math.sin((i / 20) * Math.PI * 2) * 1.08, 3.8 + Math.cos((i / 20) * Math.PI * 2) * 1.08])]);
    for (const i of range(4)) w.tube([Math.sin((i / 4) * Math.PI) * 1.2, 3.8 + Math.cos((i / 4) * Math.PI) * 1.2, 0], [-Math.sin((i / 4) * Math.PI) * 1.2, 3.8 - Math.cos((i / 4) * Math.PI) * 1.2, 0], 0.07, V, 0.07, 5);
  }
  // Winged back of the chariot, Kresna driving and Arjuna with his bow.
  for (const s of [-1, 1]) n.sub(s * 1.9, -10, Math.PI / 2).plate([[0, 4.4], [2.6, 5], [3.4, 7.2], [1.6, 6.4], [0, 5.6]], -0.08, 0.08, V);
  n.figure(0, -7.6, 4.3, 3, V, { r: [[0.3, 1.2, 0.25], [0.2, 1.2, 0.55]], l: [[-0.3, 1.2, 0.25], [-0.2, 1.2, 0.55]], coat: true });
  n.figure(0, -9.6, 4.9, 3.3, V, { r: [[0.42, 1.5, -0.18], [0.12, 1.5, -0.12]], l: [[-0.4, 1.46, 0.2], [-0.42, 1.5, 0.62]] });
  n.line(range(9).map((i): [number, number, number] => { const t = -1 + i / 4; return [-0.78, 7.6 + t * 1.9, -8.2 + (1 - t * t) * 0.8]; }), 0.05, V, 5);
  for (const [z, y] of [[-7.6, 7.3], [-9.6, 8.2]]) n.lathe(0, z, [[0.26, y - 0.2], [0.3, y], [0.06, y + 0.75]], 0x6d887f, { seg: 9 });
}

/** Pembebasan Irian Barat in Lapangan Banteng, with the sunken amphitheatre and its pool. */
export function irian(l: Land): void {
  const C = 0xc3bcad;
  l.pave(rect(-34, 34, -30, 19), 0xb9b3a6);
  l.steps(-7, 7, 9, 24, 3.4, 0xd3cdbf, 12);
  for (const x of [-7.4, 7.4]) l.sub(x, 0, Math.PI / 2).plate([[-9, 0], [-9, 4.4], [-24, 1], [-24, 0]], -0.3, 0.3, C);
  l.box(-5.4, 5.4, 0, 3.4, -7, 9, 0x8d877b);
  l.box(-10, 10, 3.4, 4.5, -9.5, 9.5, C);
  l.rail(rect(-9.7, 9.7, -9.2, 9.2), 4.5, 1, 0x9a968c, { closed: true });
  for (const [x, z] of [[-8.6, -8], [8.6, -8], [-8.6, 8], [8.6, 8]]) l.box(x - 0.6, x + 0.6, 0, 3.4, z - 0.6, z + 0.6, C);
  for (const x of [-2.1, 2.1]) l.tier(x, 0, 0.8, 1.2, 4.5, 0.58, 0.95, 28.6, 0xdad5c9);
  l.box(-3, 3, 28.6, 29.4, -1.3, 1.3, 0xcfc9bc);
  // The man breaking his chains, arms thrown wide and up.
  l.figure(0, 0, 29.4, 8.4, 0x3a3f3b, { r: [[0.42, 1.62, 0.02], [0.62, 2.02, 0.05]], l: [[-0.42, 1.62, 0.02], [-0.62, 2.02, 0.05]], feet: [[0.36, 0, 0.1], [-0.36, 0, -0.05]] });
  for (const s of [-1, 1]) {
    l.line([[s * 2.9, 39, 0.2], [s * 3.5, 38, 0.3], [s * 3.3, 37, 0.2]], 0.13, 0x33372f);
    l.line([[s * 1.6, 30, 0.4], [s * 2.6, 29.9, 0.7], [s * 2.9, 28.9, 1.5]], 0.13, 0x33372f);
  }
  l.pool(l.ring('pond'), 0xcfc9bd, 0.4, 0.6, 0x35727d);
  for (const i of range(17)) {
    const a = ((i + 1) / 18) * Math.PI;
    l.jet(Math.cos(a) * 38, 25 + Math.sin(a) * 22, -Math.cos(a) * 6, -Math.sin(a) * 4, 5, 0.3, 0.1);
  }
  // Terraces round the pool.
  const r = l.ring('theatre');
  l.prism(r, 0, 0.5, 0xcac3b4, 'trim', 0xbdb6a8, 'paving');
  for (const [k, h] of [[4, 1.1], [7.5, 1.7]]) for (const i of range(26)) {
    const [a, b] = [0.16 + (i / 26) * 2.82, 0.16 + ((i + 1) / 26) * 2.82], q = (t: number, d: number): P => [Math.cos(t) * (57 + d) * 1.18, 21 + Math.sin(t) * (43 + d)];
    if (i % 9 !== 4) l.prism([q(a, k), q(b, k), q(b, k + 2.6), q(a, k + 2.6)], 0.5, h, 0xd9d3c5);
  }
  l.trees(spread(-70, 70, 9).flatMap((x): P[] => [[x, -44], [x * 1.1, 84]]), 'treeWide', 1.4);
}

/** Taman Proklamasi: seventeen marble fins behind Sukarno and Hatta. */
export function proklamator(l: Land): void {
  l.pave(rect(-26, 26, -12, 24), 0xa8513e);
  l.steps(-20, 20, 8, 12.5, 1.1, 0xcac4b8, 6);
  l.box(-20, 20, 0, 1.1, -7, 8, 0xc6c0b3);
  for (const i of range(17)) {
    const k = i - 8, x = k * 1.3, h = 9.4 - Math.abs(k) ** 1.35 * 0.27, out = Math.sign(k) * Math.abs(k) * 0.05;
    const w = l.sub(x, -4.4 + Math.abs(k) * 0.16, 0, 1.1);
    w.plate([[-0.5, 0], [0.5, 0], [0.4 + out, h * 0.55], [0.34 + out * 2.4, h], [-0.36 + out * 2.4, h - 0.5], [-0.42 + out, h * 0.55]], -0.8, 0.8, i % 2 ? 0xa39a8c : 0xb3aa9a);
  }
  l.box(-2.5, 2.5, 1.1, 3.1, 0.3, 1.3, 0x59626a);
  for (const [x, coat] of [[-5, false], [5, true]] as const) {
    l.box(x - 1.3, x + 1.3, 1.1, 1.6, 1, 3.6, 0x8b867c);
    l.figure(x, 2.3, 1.6, 4.6, DARK, coat ? { coat: true } : { r: [[0.27, 1.14, 0.16], [0.1, 1.2, 0.36]], l: [[-0.27, 1.14, 0.16], [-0.1, 1.2, 0.36]], coat: true });
  }
  l.box(-5.6, -4.4, 4.55, 4.62, 3, 3.9, 0xe8e5da);
  // The older Tugu Proklamasi nearby: a needle carrying the bolt.
  const [tx, tz] = l.ring('tugu')[0];
  const t = l.sub(tx, tz);
  t.pave(disc(8, 24), 0xc4beb2);
  t.steps(-3, 3, -3, 3, 0.6, 0xd2ccc0, 3);
  t.lathe(0, 0, [[1.4, 0.6], [1.4, 1.6], [0.7, 1.8], [0.3, 7]], 0xe4dfd2, { seg: 4, flat: true, from: Math.PI / 4 });
  t.plate([[-0.3, 7], [0.5, 9.3], [0, 9.2], [0.4, 11], [-0.7, 8.6], [-0.1, 8.7]], -0.08, 0.08, GOLD);
  l.flag(-18, 14, 10);
  l.trees([[-24, -10], [24, -10], [-28, 6], [28, 6], [-20, -16], [20, -16], [0, -18], [-9, -17], [9, -17]], 'treeTall', 1.4);
}

/** Pemuda Membangun: the young man holding up a dish of flame at the Senayan roundabout. */
export function pemuda(l: Land): void {
  l.lawn(disc(24, 40), 0.03);
  l.pool(disc(17, 40), 0xb9b3a7, 0.6, 0.8);
  l.lathe(0, 0, [[5.4, 0], [5.4, 1.6], [4.4, 1.9], [3.6, 5.2], [3.9, 5.6], [3.9, 6.4], [0.1, 6.4]], 0x4b4d4e, { seg: 8, flat: true });
  l.figure(0, 0, 6.4, 11, 0x3b3e3e, { r: [[0.3, 1.8, 0.02], [0.2, 2.22, 0.06]], l: [[-0.3, 1.8, 0.02], [-0.2, 2.22, 0.06]], feet: [[0.22, 0.04, 0.5], [-0.2, 0, -0.5]] });
  // Broad chest and hips: no slip of a youth.
  l.ball(0, 14.6, 0.1, 1.5, 0x3b3e3e, 1.5, 0.95, 14); l.ball(0, 12.2, 0, 1.1, 0x3b3e3e, 1, 0.85, 12);
  l.lathe(0, 0.4, [[0.6, 19.8], [2.4, 20.3], [2.9, 21.2], [2.5, 21.3], [0.1, 20.9]], 0x34383a, { seg: 22 });
  // The flame is cast in the same dark bronze.
  for (const i of range(17)) {
    const a = (i / 17) * Math.PI * 2, r = [1.9, 1.1, 0.4][i % 3];
    l.line([[Math.sin(a) * r, 21, 0.4 + Math.cos(a) * r], [Math.sin(a + 0.4) * r * 1.05, 22.6 + (i % 3) * 0.5, 0.4 + Math.cos(a + 0.4) * r * 1.05]], 0.42, i % 2 ? 0x34312f : 0x403b37, 6);
    l.tube([Math.sin(a + 0.4) * r * 1.05, 22.5 + (i % 3) * 0.5, 0.4 + Math.cos(a + 0.4) * r * 1.05], [Math.sin(a + 0.9) * r * 0.7, 24 + (i % 3) * 1.1, 0.4 + Math.cos(a + 0.9) * r * 0.7], 0.42, i % 2 ? 0x34312f : 0x403b37, 0.03, 6);
  }
  // Drapery blown back from the hips.
  l.tube([0.5, 12.2, -0.4], [2, 9.4, -2.6], 0.9, 0x3b3e3e, 0.2, 8);
  for (const i of range(16)) { const a = (i / 16) * Math.PI * 2; l.jet(Math.sin(a) * 15.4, Math.cos(a) * 15.4, -Math.sin(a) * 6, -Math.cos(a) * 6, 2.6, 0.4); }
}

/** Dirgantara at Pancoran: the sweep of a curved pillar, and the airman pointing north. */
export function dirgantara(l: Land): void {
  l.lawn(disc(9.5, 28), 0.03);
  l.prism(disc(5, 24, 0, -5.5), 0, 0.8, 0xa9a498);
  l.sweep(range(15).map((i) => {
    const t = i / 14, [y, z, w, d] = [0.6 + 27 * t ** 0.86, -9.4 + 15.6 * t ** 1.75, 1.75 - 0.95 * t, 1.9 - 1.15 * t];
    return [[-w, y, z + d], [w, y, z + d], [w, y, z - d], [-w, y, z - d]];
  }), 0xe0dcd2);
  l.sweep([[[-1, 26.6, 7.2], [1, 26.6, 7.2], [1, 26.6, 4.4], [-1, 26.6, 4.4]], [[-1.5, 28.1, 9], [1.5, 28.1, 9], [1.5, 28.1, 3], [-1.5, 28.1, 3]]], 0xd2cdc1);
  // Lunging after his own pointing hand, the other arm and his cloth flung back.
  l.figure(0, 4.8, 28.1, 8.6, 0x444b4b, { r: [[0.28, 1.56, 0.42], [0.3, 1.8, 0.86]], l: [[-0.3, 1.5, -0.4], [-0.36, 1.62, -0.84]], feet: [[0.16, 0, 1], [-0.16, 0, -0.42]], lean: 0.5 });
  for (const s of [-0.5, 0.5]) l.line([[s, 34, 7], [s * 1.4, 32.6, 4], [s * 2.2, 32.8, 1.2], [s * 1.6, 33.6, -0.6]], 0.42, 0x444b4b, 7);
}

/** Monumen Pancasila Sakti: the leaning marble wall with the Garuda, and the seven heroes. */
export function lubangbuaya(l: Land): void {
  l.pave(rect(-46, 46, -14, 52), 0xc9c2b4);
  l.steps(-17, 17, 9, 14, 2.2, 0xd6d0c4, 12);
  l.box(-17, 17, 0, 2.2, -7, 9, 0xcfc9bb);
  l.plate([[-12.6, 2.2], [12.6, 2.2], [9.3, 21], [-9.3, 21]], -4.6, -2.6, 0xc9cfd3);
  for (const y of [5.5, 9, 12.5, 16, 19]) l.box(-12.9 + y * 0.17, 12.9 - y * 0.17, y, y + 0.06, -2.62, -2.56, 0xaeb4b8);
  // Garuda: body, spread wings feather by feather, tail and head.
  const G = 0x3d2c24, g = l.sub(0, -2, 0, 9.4);
  g.ball(0, 3.4, 0.5, 1.75, G, 3, 1.1, 16);
  g.ball(0, 7.2, 0.9, 1, G, 1.15, 1, 14);
  g.tube([-0.5, 7.3, 1.1], [-2, 6.8, 1.2], 0.42, G, 0.05, 7);
  for (const i of range(5)) g.tube([0.2 + i * 0.16, 7.9 - i * 0.2, 0.7], [0.5 + i * 0.4, 9 - i * 0.55, 0.4], 0.2, G, 0.05, 5);
  g.plate([[-1, 1.8], [1, 1.8], [1.15, 4.2], [0, 5], [-1.15, 4.2]], 1.5, 1.72, 0x6a4c32);
  // Wings nearly as wide as the wall: three rows of feathers hang from a raised leading edge.
  for (const s of [-1, 1]) {
    const edge = (t: number): [number, number, number] => [s * (1.1 + 7.1 * t), 5 + 1.3 * t + 2.6 * t * t, 0.15];
    g.line(range(7).map((i) => edge(i / 6)), 0.5, G, 7);
    for (const [n, long, z] of [[13, 4.9, 0], [11, 3.3, 0.16], [9, 1.9, 0.32]]) for (const i of range(n)) {
      const t = (i + 0.6) / n, [x, y] = edge(t), k = long * (0.72 + 0.28 * Math.sin(t * Math.PI));
      g.tube([x, y, z], [x + s * (0.15 + t * 2.2) * (long / 4.9), y - k, z], 0.44, i % 2 ? G : 0x49352b, 0.16, 5);
    }
    g.tube([s * 0.7, 1.4, 0.7], [s * 1.3, -0.5, 1], 0.5, G, 0.26, 7);
  }
  for (const i of range(7)) g.tube([(i - 3) * 0.3, 1.2, 0.2], [(i - 3) * 0.75, -1.9, 0.1], 0.38, G, 0.16, 5);
  // Curved relief wall with the seven on top.
  l.lathe(0, -9, [[16, 2.2], [16, 6.2], [15.2, 6.2], [15.2, 5.6]], 0x2f3231, { seg: 22, from: -0.62, sweep: 1.24 });
  for (const i of range(34)) { const a = -0.58 + (i / 33) * 1.16; const f = l.sub(Math.sin(a) * 16, -9 + Math.cos(a) * 16, a, 2.8), h = 1.6 + (i % 4) * 0.22; f.tier(0, 0.05, 0.22, 0.1, 0, 0.3, 0.12, h, 0x454a48, 'trim'); f.ball(0, h + 0.22, 0.05, 0.17, 0x454a48, 0.22, 0.14, 6); }
  for (const i of range(7)) { const a = (i - 3) * 0.145; l.sub(Math.sin(a) * 15.4, -9 + Math.cos(a) * 15.4, a, 6.1).figure(0, 0, 0, 3.3, 0x24282a, i === 3 ? { r: [[0.3, 1.2, 0.2], [0.24, 1.35, 0.5]] } : {}); }
  l.flag(-28, 16, 13);
  // The old well under its open pavilion.
  const c = l.sub(-32, -1);
  c.steps(-4.4, 4.4, -4.4, 4.4, 0.4, 0xc9c2b4, 2);
  for (const [x, z] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) c.block(x, z, 0.35, 0.35, 0.4, 3.4, 0x6a4529);
  c.lathe(0, 0, [[1, 0.4], [1, 1.1], [0.75, 1.1], [0.75, 0.5]], 0xb8322a, { seg: 18 });
  c.hip(-3.6, 3.6, -3.6, 3.6, 3.4, 2.3, 0x8a4a32);
  l.trees([[-22, -14], [22, -14], [-14, -17], [14, -17], [0, -19], [34, -8], [40, 10], [-42, 14]], 'treeWide', 1.5);
}

/** Taman Makam Pahlawan Kalibata: stone petals, temple pylons and the rows of graves. */
export function kalibata(l: Land): void {
  l.pave(rect(-26, 26, -20, 30), 0xc8c2b6);
  l.steps(-14, 14, 4, 8, 1, 0xd9d4c8, 6);
  l.prism(disc(13, 36, 0, -5), 0, 1, 0xd2ccbf);
  // Lotus of tall curved petals, pierced near the tip.
  for (const [n, r, h, w] of [[5, 3.1, 12.5, 4.4], [7, 5.6, 9, 4]] as const) for (const i of range(n)) {
    const a = ((i + (n === 5 ? 0 : 0.5)) / n) * Math.PI * 2, s = l.sub(Math.sin(a) * r, -5 + Math.cos(a) * r, a, 1);
    const side = range(9).map((j): P => { const t = j / 8; return [(w / 2) * Math.sqrt(1 - t) * (0.75 + 0.5 * t), h * t]; });
    s.plate([...side, ...side.slice(0, 8).reverse().map(([x, y]): P => [-x, y])], -0.35, 0.2, n === 5 ? 0xd7cfbd : 0xc6bda9, 'trim', range(3).map((j) => disc(0.3 - j * 0.05, 8, 0, h * (0.62 + j * 0.09))));
  }
  // Pylons in the manner of a Javanese temple.
  for (const x of [-18, 18]) {
    let [y, w] = [0, 4.6];
    for (const i of range(6)) {
      l.block(x, -2, w, w, y, y + 1.5, i % 2 ? 0xc9b594 : 0xd4c2a2);
      l.block(x, -2, w + 0.7, w + 0.7, y + 1.5, y + 1.85, 0xbda984);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) l.lathe(x + (a * w) / 2, -2 + (b * w) / 2, [[0.3, y + 1.85], [0.26, y + 2.3], [0.02, y + 2.8]], 0xc4b08b, { seg: 6 });
      [y, w] = [y + 1.85, w * 0.8];
    }
    l.lathe(x, -2, [[0.8, y], [0.9, y + 0.5], [0.4, y + 1.1], [0.05, y + 2.2]], 0xc9b594, { seg: 12 });
  }
  l.flag(0, 11, 17, 3);
  l.box(-6, 6, 0.4, 3.4, 22, 22.8, 0x24282a);
  l.box(-6.4, 6.4, 0, 0.5, 21.6, 23.2, 0x8a857b);
  for (const y of [1.2, 1.9, 2.6]) l.box(-4.6 + y * 0.5, 4.6 - y * 0.5, y, y + 0.28, 22.8, 22.84, GOLD);
  // Graves, each with its headstone, the flag's colours and a helmet (see Tombs).
  for (const s of [-1, 1]) for (const i of range(8)) for (const j of range(9)) {
    l.prop('tombHero', s * (34 + i * 3.1), -20 + j * 4.6, 0, 1, 0);
  }
  for (const s of [-1, 1]) l.lawn(rect(s * 45.5 - 14, s * 45.5 + 14, -24, 21), 0.02);
  l.trees([[-28, -22], [28, -22], [-28, 26], [28, 26], [0, -24], [-12, -24], [12, -24]], 'treeWide', 1.3);
}

/** Tugu Api Pancasila, the gate pillar of Taman Mini, with its flame. */
export function tuguapi(l: Land): void {
  l.pave(disc(21, 40), 0xc9b79d);
  l.pool(disc(12, 36), 0xcabfa9, 0.5, 0.8);
  l.lathe(0, 0, [[5, 0], [5, 1.6], [4.2, 1.9], [4.2, 3]], 0xd9d2c0, { seg: 5, flat: true });
  // Five sides, for the five principles.
  l.lathe(0, 0, [[2.9, 3], [2, 9], [1.55, 28], [2.7, 31.5], [3.6, 33]], 0xf0ece0, { seg: 5, flat: true });
  for (const i of range(5)) l.sub(0, 0, ((i + 0.5) / 5) * Math.PI * 2).plate([[-0.3, 4], [0.3, 4], [0.22, 29], [-0.22, 29]], 1.2, 2.1, 0xcfa53a);
  l.lathe(0, 0, [[3.6, 33], [3.9, 34], [3.2, 34.2], [0.1, 34]], 0xb98c2c, { seg: 5, flat: true });
  l.lathe(0, 0, [[1.8, 34], [2.5, 35.6], [2, 38], [0.9, 41], [0.05, 43.6]], GOLD, { seg: 14, soft: true });
  for (const i of range(6)) { const a = i * 1.05; l.tube([Math.sin(a) * 1.8, 34.4, Math.cos(a) * 1.8], [Math.sin(a + 0.6) * 1.3, 39.5 + (i % 2), Math.cos(a + 0.6) * 1.3], 0.7, 0xf2c14a, 0.05, 6); }
  // Split temple gate behind.
  for (const s of [-1, 1]) for (const i of range(6)) {
    const w = 5.4 - i * 0.75, y = i * 1.9;
    l.box(s > 0 ? 7 : -7 - w, s > 0 ? 7 + w : -7, y, y + 1.6, -19, -16, i % 2 ? 0x9c6a4b : 0xa87553);
    l.box(s > 0 ? 7 : -7 - w - 0.3, s > 0 ? 7 + w + 0.3 : -7, y + 1.6, y + 1.9, -19.3, -15.7, 0xd6c7ac);
  }
}

/** The plinths, gate and curves that meet a visitor at the zoo's northern gate. */
export function ragunan(l: Land): void {
  l.pave(disc(25, 40), 0x9d8f82);
  for (const i of range(8)) l.sub(0, 0, (i / 8) * Math.PI * 2).flat([[0, 9.6], [3.7, 9.6], [0, 17]], 0.05, 0xe2d8c4, 'paving'), l.sub(0, 0, (i / 8) * Math.PI * 2).flat([[-3.7, 9.6], [0, 9.6], [0, 17]], 0.05, 0x77706a, 'paving');
  l.pool(disc(8, 36), 0xc9bfa6, 1.3, 0.8, 0x5d7560);
  l.lathe(0, 0, [[1.5, 0.4], [1.1, 1.2], [1.1, 2.4], [2.9, 3.1], [3.1, 3.8], [2.4, 4], [0.1, 4]], 0xc4bda8, { seg: 20 });
  // The gorilla, one arm up in greeting, a baby on the other.
  const F = 0x4b4a48, g = l.sub(0, 0, 0, 4);
  for (const s of [-1, 1]) { g.tube([s * 0.55, 1.8, 0], [s * 0.75, 0.2, 0.15], 0.5, F, 0.36); g.ball(s * 0.75, 0.2, 0.4, 0.4, F, 0.25, 0.6); }
  g.lathe(0, 0, [[0.8, 1.2], [1.2, 2], [1.15, 3], [1.35, 3.9], [0.8, 4.6], [0.4, 4.8]], F, { seg: 16, soft: true, sz: 0.8 });
  g.ball(0, 5.2, 0.15, 0.62, F, 0.72, 0.68);
  g.ball(0, 5, 0.65, 0.36, 0x6a6764, 0.32, 0.3);
  g.tube([1.1, 4.1, 0], [2.1, 5.4, 0.2], 0.46, F, 0.36); g.tube([2.1, 5.4, 0.2], [1.95, 7.1, 0.4], 0.36, F, 0.26);
  for (const i of range(5)) g.tube([1.95, 7, 0.4], [1.55 + i * 0.22, 7.75, 0.45], 0.1, F, 0.06, 5);
  g.tube([-1.1, 4, 0], [-1.7, 2.9, 0.7], 0.45, F, 0.36); g.tube([-1.7, 2.9, 0.7], [-0.5, 3, 1.3], 0.36, F, 0.28);
  g.ball(-0.7, 3.7, 1.15, 0.45, 0x5b5855, 0.55, 0.42); g.ball(-0.7, 4.4, 1.25, 0.3, 0x5b5855);
  // Behind: the two curved horns and the shell over the gate.
  for (const s of [-1, 1]) l.sub(s * 7.5, -30, 0).plate([[s * -3, 0], [s * 3.4, 0], [s * 1.1, 4], [s * 0.1, 9], [s * -0.6, 15], [s * -1.6, 19], [s * -2.4, 18.6], [s * -2.2, 12], [s * -2.4, 5]], -0.8, 0.8, 0x5d5d5a);
  const c = 0x6f6e69;
  for (const [x, w, h] of [[-9.5, 9, 4.4], [0, 13, 6.4], [9.5, 9, 4.4]]) l.sub(x, -34).plate(arch(0, w + 1.6, 0, 0.8, h), -5, 4, c, 'trim', [arch(0, w, 0.01, 0.7, h - 0.8)]);
  for (const s of [-1, 1]) for (const i of range(4)) {
    l.block(s * (20 + i * 5), -34, 1.2, 1.2, 0, 3.2, 0xd8d2c2);
    l.rail([[s * (20 + i * 5), -34], [s * (25 + i * 5), -34]], 0, 2.2, 0x3b5a44, { step: 0.35, r: 0.035 });
  }
  l.trees(range(9).map((i): P => [Math.sin(i * 0.7) * 24, Math.cos(i * 0.7) * 22 + 1]), 'palm', 1);
}

/** Ancol's own monument by the beach road: a ring of white sails on a pool. */
export function ancol(l: Land): void {
  l.pave(disc(20, 40), 0xd9cdb4);
  l.pool(disc(12, 36), 0xe3ddce, 0.6, 0.7, 0x3f93a4);
  for (const i of range(7)) {
    const a = (i / 7) * Math.PI * 2, h = 11 + (i % 3) * 2.4;
    l.sub(Math.sin(a) * 4.4, Math.cos(a) * 4.4, a + Math.PI / 2, 0.3).plate([[-1.7, 0], [1.5, 0], [1.2, h * 0.5], [0.1, h], [-0.5, h * 0.55]], -0.15, 0.15, i % 2 ? 0x2f86b0 : 0xf4f3ee);
  }
  l.lathe(0, 0, [[1.8, 0.3], [1.2, 1], [0.5, 9], [1.4, 10], [0.05, 16]], 0xf2f0e8, { seg: 16 });
  for (const i of range(12)) { const a = (i / 12) * Math.PI * 2; l.jet(Math.sin(a) * 10.6, Math.cos(a) * 10.6, -Math.sin(a) * 4, -Math.cos(a) * 4, 3, 0.4); }
  l.trees(range(10).map((i): P => [Math.sin(i * 0.63) * 17.5, Math.cos(i * 0.63) * 17.5]), 'palm', 1.1);
}

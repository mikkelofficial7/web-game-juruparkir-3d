// City parks, Setu Babakan and the primate centre.

import { disc, inset, range, rect, spread, type Land, type P } from './Land';

type V3 = [number, number, number];
const STONE = 0xb8b0a2, WOOD = 0x8a5f3c, PATH = 0xb9826a;

/** Trees strewn over an outline, keeping off the given circles. */
function grove(l: Land, r: P[], step: number, off: Array<[number, number, number]>, keys: Array<'treeWide' | 'treeRound' | 'treeTall' | 'palm'> = ['treeWide', 'treeRound'], scale = 1.5): void {
  const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
  const inside = (x: number, z: number) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) {
    const [a, b] = [x + (l.rnd() - 0.5) * step * 0.7, z + (l.rnd() - 0.5) * step * 0.7];
    if ([[-2, 0], [2, 0], [0, -2], [0, 2]].every(([u, v]) => inside(a + u, b + v)) && !off.some(([u, v, q]) => Math.hypot(a - u, b - v) < q)) l.trees([[a, b]], keys[Math.floor(l.rnd() * keys.length)], scale);
  }
}
function bench(l: Land, x: number, z: number, yaw = 0): void { l.prop('bench', x, z, 0.5, 1, yaw); }
/** Open shelter with a hipped roof. */
function gazebo(l: Land, x: number, z: number, r: number, col = 0x9c4f33, h = 2.9): void {
  l.lathe(x, z, [[r, 0], [r, 0.3], [0.1, 0.3]], STONE, { seg: 8, flat: true });
  for (const i of range(6)) { const a = (i / 6) * Math.PI * 2; l.tube([x + Math.sin(a) * r * 0.84, 0.3, z + Math.cos(a) * r * 0.84], [x + Math.sin(a) * r * 0.84, h, z + Math.cos(a) * r * 0.84], 0.1, WOOD); }
  l.lathe(x, z, [[r * 1.15, h - 0.1], [r * 0.4, h + r * 0.42], [0.05, h + r * 0.72]], col, { seg: 8, flat: true });
}

/** Taman Suropati: round fountain, paths and the ASEAN sculptures beneath old mahoganies. */
export function suropati(l: Land): void {
  l.lawn(l.ring()); l.path([[0, -78], [0, 78]], 5, PATH); l.path([[-52, 0], [52, 0]], 4, PATH);
  l.pave(disc(17, 40), PATH, 0.16);
  l.pool(disc(7.6, 32), STONE, 0.6, 0.5, 0x4f8d8a);
  for (const i of range(16)) { const a = (i / 16) * Math.PI * 2; l.jet(Math.sin(a) * 6.8, Math.cos(a) * 6.8, -Math.sin(a) * 4.6, -Math.cos(a) * 4.6, 2.2, 0.4, 0.05); }
  l.jet(0, 0, 0.3, 0, 4, 0.4, 0.12); l.jet(0, 0, -0.3, 0.1, 4, 0.4, 0.12);
  for (const s of [-1, 1]) for (const z of [-52, 48]) l.pool(disc(4, 24, s * 24, z), STONE, 0.45, 0.35, 0x4f8d8a);
  // Six abstract works, one from each founding neighbour.
  const at = (i: number): Land => { const a = (i / 6) * Math.PI * 2 + 0.52, g = l.sub(Math.sin(a) * 22, Math.cos(a) * 26, a + Math.PI); g.block(0, 0, 1.8, 1.8, 0, 0.9, 0x6b6660); return g; };
  const a = at(0); for (const i of range(5)) a.box(-0.7 + i * 0.12, 0.7 - i * 0.12, 0.9 + i * 0.6, 1.4 + i * 0.6, -0.3, 0.3, 0xd9d3c4);
  const b = at(1); b.plate(disc(1.3, 28).map(([x, y]): P => [x, y + 2.3]), -0.2, 0.2, 0x9a3a2a, 'trim', [disc(0.8, 28).map(([x, y]): P => [x, y + 2.3])]);
  const c = at(2); for (const s of [-1, 1]) c.line([[s * 0.6, 0.9, 0], [s * 0.2, 2.2, 0], [s * 0.7, 3.6, 0], [0, 4.4, 0]], 0.18, 0x5b6d70);
  const d = at(3); d.lathe(0, 0, [[0.7, 0.9], [0.35, 1.8], [0.8, 2.6], [0.3, 3.3], [0.5, 3.9], [0.05, 4.3]], 0xb9894a, { seg: 16, soft: true });
  const e = at(4); e.plate([[-1, 0.9], [1, 0.9], [0.2, 4]], -0.2, 0.2, 0xe2ded2); e.plate([[-0.8, 0.9], [0.4, 0.9], [1, 3.2]], 0.3, 0.6, 0x4a5257);
  const f = at(5); for (const s of [-0.6, 0, 0.6]) f.figure(s, 0, 0.9, 2 + s * 0.4, 0x5a4a3a);
  for (const i of range(12)) { const q = (i / 12) * Math.PI * 2 + 0.26; bench(l, Math.sin(q) * 15, Math.cos(q) * 15, q + Math.PI); }
  for (const s of [-1, 1]) for (const z of spread(-68, 68, 8)) if (Math.abs(z) > 18) l.prop('lamp', s * 4, z, 0.12, 0.7);
  grove(l, l.ring(), 19, [[0, 0, 26], ...spread(-76, 76, 16).map((z): [number, number, number] => [0, z, 5]), ...[-24, 24].flatMap((x) => [-52, 48].map((z): [number, number, number] => [x, z, 7]))], ['treeWide', 'treeTall'], 1.8);
}

/** Taman Menteng: the round fountain, the star plaza and two glasshouses. */
export function mentengpark(l: Land): void {
  const r = l.ring(); l.lawn(r);
  l.path([[-76, -30], [40, -14], [76, 6]], 5, STONE); l.path([[-24, 82], [-24, 28], [-10, -20], [-12, -82]], 4, STONE); l.path([[-24, 28], [28, 24], [76, 60]], 4, STONE);
  const f = l.sub(-24, 28);
  f.pave(disc(16, 40), 0xc9bfae, 0.16); f.pool(disc(8.6, 36), 0xa79f92, 0.7, 0.7, 0x4f8d8a);
  f.lathe(0, 0, [[3.4, 0.3], [3.2, 1.2], [4, 1.5], [3.8, 1.5]], 0x8f877b, { seg: 28 }); f.ball(0, 2.3, 0, 1.3, 0x6e675d, 1.3, 1.3, 20);
  for (const i of range(14)) { const a = (i / 14) * Math.PI * 2; f.jet(Math.sin(a) * 1.4, Math.cos(a) * 1.4, Math.sin(a) * 5, Math.cos(a) * 5, 1.6, 1.6, 0.05); }
  // Star of red and white paving, used for football and markets.
  const p = l.sub(28, 24); p.pave(disc(17, 40), 0xe6e0d4, 0.16);
  const star = (k: number): P[] => range(16).map((i): P => { const a = (i / 16) * Math.PI * 2, q = i % 2 ? k * 0.45 : k; return [Math.sin(a) * q, Math.cos(a) * q]; });
  p.flat(star(15), 0.2, 0xb8392c, 'paint'); p.flat(star(8), 0.24, 0xf2eee4, 'paint'); p.flat(disc(2.2, 24), 0.28, 0xb8392c, 'paint');
  // Glasshouses on the ground of the old football stadium.
  for (const [x, h] of [[31, 6], [51, 6]]) {
    const g = l.sub(x, -39), R = 6.6, sec = (z: number): V3[] => [[-R, 0.4, z], [-R, h * 0.6, z], [-R * 0.5, h, z], [R * 0.7, h * 1.15, z], [R, h * 0.6, z], [R, 0.4, z]].map((q) => q as V3).reverse();
    g.box(-R - 0.2, R + 0.2, 0, 0.4, -10.8, 10.8, 0x9a948a); g.sweep([sec(10.6), sec(-10.6)].reverse(), 0xa9c6c8, 'trim');
    for (const z of spread(-10.6, 10.6, 9)) g.line(sec(z).map(([a, b]): V3 => [a * 1.005, b + 0.03, z]), 0.08, 0x4d5a5c, 5);
    for (const [a, b] of [[-R, h * 0.6], [-R * 0.5, h], [R * 0.7, h * 1.15], [R, h * 0.6]]) g.tube([a, b, -10.6], [a, b, 10.6], 0.08, 0x4d5a5c, 0.08, 5);
    g.box(-1, 1, 0.4, 2.8, 10.6, 10.75, 0x4d5a5c); for (const i of range(6)) l.prop('shrub', x - 4 + (i % 3) * 4, -45 + Math.floor(i / 3) * 12, 0, 1.2);
  }
  for (const i of range(8)) { const a = (i / 8) * Math.PI * 2 + 0.4; bench(l, -24 + Math.sin(a) * 14, 28 + Math.cos(a) * 14, a + Math.PI); }
  grove(l, r, 20, [[-24, 28, 20], [28, 24, 21], [41, -39, 22], [-76, -30, 6], [-40, -26, 6], [0, -20, 7], [40, -14, 6], [-12, -60, 5], [-24, 60, 5]], ['treeRound', 'treeWide', 'treeTall'], 1.4);
}

/** Taman Kodok: a small square with frogs spouting round a pool. */
export function kodok(l: Land): void {
  l.lawn(l.ring()); for (const t of range(4)) l.sub(0, 0, (t * Math.PI) / 2).path([[0, 6], [0, 26]], 3, PATH); l.pave(disc(11, 32), PATH, 0.16);
  l.pool(disc(4.8, 28), STONE, 0.6, 0.5, 0x4f8d8a); l.lathe(0, 0, [[1, 0.3], [0.7, 1.4], [1.6, 1.8], [1.4, 1.8]], STONE, { seg: 18 });
  const frog = (g: Land, s: number, col: number) => {
    g.ball(0, 0.42 * s, 0, 0.5 * s, col, 0.4 * s, 0.62 * s, 14); g.ball(0, 0.72 * s, 0.42 * s, 0.38 * s, col, 0.28 * s, 0.36 * s, 12);
    for (const e of [-1, 1]) { g.ball(e * 0.22 * s, 1 * s, 0.5 * s, 0.13 * s, 0xe9d98a, 0.14 * s, 0.13 * s, 8); g.ball(e * 0.23 * s, 1.02 * s, 0.61 * s, 0.06 * s, 0x1b1b1b, 0.08 * s, 0.05 * s, 6); g.ball(e * 0.5 * s, 0.26 * s, -0.24 * s, 0.2 * s, col, 0.26 * s, 0.44 * s, 9); g.tube([e * 0.34 * s, 0.5 * s, 0.4 * s], [e * 0.44 * s, 0.03, 0.66 * s], 0.09 * s, col, 0.08 * s, 7); }
  };
  frog(l.sub(0, 0, 0, 1.8), 1.3, 0x4f8a3c);
  for (const i of range(6)) { const a = (i / 6) * Math.PI * 2, g = l.sub(Math.sin(a) * 5.9, Math.cos(a) * 5.9, a + Math.PI); g.block(0, 0, 1.3, 1.5, 0, 0.6, 0x8f887c); frog(g.sub(0, 0, 0, 0.6), 0.9, 0x5f9a45); g.jet(0, 0.6, 0, 3.2, 0.9, 1.2, 0.04); }
  for (const i of range(4)) { const a = (i / 4) * Math.PI * 2 + 0.78; bench(l, Math.sin(a) * 9.4, Math.cos(a) * 9.4, a + Math.PI); }
  grove(l, l.ring(), 13, [[0, 0, 13]], ['treeRound', 'treeWide'], 1.2);
}

/** Taman Situ Lembang: a lily lake ringed by a path and tall trees. */
export function situlembang(l: Land): void {
  const r = l.ring(); l.lawn(r); const q = r.map(([x, z]): P => [x * 0.88, z * 0.86]); l.prism(q, 0, 0.14, PATH, 'trim', PATH, 'path'); const w = r.map(([x, z]): P => [x * 0.72, z * 0.66]);
  l.pool(w, STONE, 0.5, 0.5, 0x5a7f62);
  l.rail(w.map(([x, z]): P => [x * 1.03, z * 1.03]), 0.4, 0.8, 0x4a5752, { step: 2, r: 0.04, closed: true });
  for (const i of range(46)) { const a = l.rnd() * 6.28, k = 0.45 + l.rnd() * 0.45, [x, z] = [Math.sin(a) * 33 * k, Math.cos(a) * 20 * k]; l.lathe(x, z, [[0.5 + l.rnd() * 0.3, 0.36], [0.05, 0.38]], 0x4f8f45, { seg: 9 }); if (i % 4 === 0) l.lathe(x + 0.3, z, [[0.05, 0.4], [0.22, 0.62], [0.06, 0.6]], 0xe88fb4, { seg: 7 }); }
  for (const i of range(7)) l.jet(0, 0, Math.sin(i * 0.9) * 3, Math.cos(i * 0.9) * 3, 3.4, 0.3, 0.06);
  l.box(-3, 3, 0.4, 0.65, 14, 25, WOOD); for (const s of [-3, 3]) l.rail([[s, 14.4], [s, 24]], 0.65, 0.9, WOOD, { step: 1.4, r: 0.05 }); l.pave(rect(-4, 4, 25, 35), PATH, 0.1);
  gazebo(l, -36, -23, 2.6); for (const i of range(10)) { const a = (i / 10) * Math.PI * 2; bench(l, Math.sin(a) * 41, Math.cos(a) * 28.6, a + Math.PI); }
  grove(l, r, 11, [[0, 0, 32], [-18, 0, 27], [18, 0, 29], [0, 29, 7], [-36, -23, 4]], ['treeTall', 'treeWide'], 1.4);
}

/** Tebet Eco Park: the orange "Infinity Link" winding through the trees, over the street between the halves. */
export function tebet(l: Land): void {
  const Y = 5.4, W = 1.9, O = 0xe0712a;
  // Middle line and height: level over the street at z 45, down to the paths at both ends.
  const pt = (t: number): V3 => { const z = -34 + t * 158, q = Math.abs(z - 45); return [Math.sin((z - 45) / 25) * 13 * Math.min(1, q / 26), Math.max(0.15, q < 22 ? Y : Y * (1 - (q - 22) / 57)), z]; };
  const n = 80, C = range(n + 1).map((i) => pt(i / n)), N = C.map((_, i): P => { const [a, b] = [C[Math.max(0, i - 1)], C[Math.min(n, i + 1)]], d = Math.hypot(b[0] - a[0], b[2] - a[2]); return [(b[2] - a[2]) / d, -(b[0] - a[0]) / d]; });
  l.sweep(C.map(([x, y, z], i): V3[] => [[x - N[i][0] * W, y, z - N[i][1] * W], [x + N[i][0] * W, y, z + N[i][1] * W], [x + N[i][0] * W, y - 0.45, z + N[i][1] * W], [x - N[i][0] * W, y - 0.45, z - N[i][1] * W]]).reverse(), 0xc7b59a);
  for (const s of [-1, 1]) {
    for (const i of range(n)) for (const k of range(5)) { const t = (i + k / 5) / n, [x, y, z] = pt(t), h = 1.25 + 0.55 * Math.sin(t * 40 + s), e: V3 = [x + N[i][0] * W * s, y - 0.5, z + N[i][1] * W * s]; l.tube(e, [e[0] + N[i][0] * 0.25 * s, y + h, e[2] + N[i][1] * 0.25 * s], 0.045, (i + k) % 7 < 3 ? 0xf0a83a : O, 0.045, 3); }
    l.line(C.map(([x, y, z], i): V3 => [x + N[i][0] * W * s, y - 0.25, z + N[i][1] * W * s]), 0.14, 0xb9531c, 5);
  }
  for (const i of [14, 21, 28, 51, 58, 65]) { const [x, y, z] = C[i]; for (const s of [-1, 1]) l.tube([x + N[i][0] * 2.6 * s, 0, z + N[i][1] * 2.6 * s], [x + N[i][0] * 0.6 * s, y - 0.45, z + N[i][1] * 0.6 * s], 0.2, 0xb9531c, 0.17, 8); }
  l.path([[0, -34], [-4, -60], [6, -84]], 3.4, PATH); { const [x, , z] = pt(1); l.path([[x, z], [x - 8, z + 22]], 3.4, PATH); }
  // Children's slides and climbing frames to the south.
  const p = l.sub(-8, -74); p.flat(disc(11, 28), 0.05, 0xd98a4a, 'paint');
  for (const [x, z, c] of [[-4, -3, 0x3f8fb0], [4, 2, 0xe0b23a]] as const) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.tube([x + a, 0, z + b], [x + a, 3.6, z + b], 0.09, WOOD); p.box(x - 1.1, x + 1.1, 1.7, 1.85, z - 1.1, z + 1.1, WOOD); p.tier(x, z, 1.5, 1.5, 3.5, 0.05, 0.05, 4.6, c, 'trim'); p.sweep([[[x - 0.4, 1.85, z + 1.1], [x + 0.4, 1.85, z + 1.1], [x + 0.4, 1.7, z + 1.1], [x - 0.4, 1.7, z + 1.1]], [[x - 0.4, 0.3, z + 4], [x + 0.4, 0.3, z + 4], [x + 0.4, 0.15, z + 4], [x - 0.4, 0.15, z + 4]]].reverse() as V3[][], 0xd8432f); }
  l.trees([[-14, -26], [13, -22], [-15, -44], [17, -52], [14, -72], [-19, 18], [19, 14], [-17, 78], [18, 74], [20, 98], [-18, 104]], 'treeWide', 1.6);
}

/** Taman Cattleya: round plaza and pool among trees beside the toll road. */
export function cattleya(l: Land): void {
  l.lawn(disc(29, 40)); l.pave(disc(19, 40), PATH, 0.07); l.pool(disc(10.4, 36), STONE, 0.6, 0.6, 0x4f8d8a);
  // An orchid of five petals, the flower the park is named after.
  l.lathe(0, 0, [[1.4, 0.3], [0.6, 1.2], [0.3, 3]], 0x5f7f52, { seg: 14 });
  for (const i of range(5)) { const g = l.sub(0, 0, (i / 5) * Math.PI * 2); g.sweep([0, 0.35, 0.7, 1].map((t): V3[] => { const w = 0.15 + Math.sin(t * Math.PI) * 1, z = 0.2 + t * 2.7, y = 3 + Math.sin(t * 2.2) * 1.3; return [[-w, y, z], [w, y, z], [w, y - 0.1, z], [-w, y - 0.1, z]]; }).reverse(), i % 2 ? 0xc86fae : 0xdb8fc4); }
  l.ball(0, 3.3, 0, 0.55, 0xf0c94a, 0.6, 0.55, 12);
  for (const i of range(12)) { const a = (i / 12) * Math.PI * 2; l.jet(Math.sin(a) * 9.4, Math.cos(a) * 9.4, -Math.sin(a) * 5, -Math.cos(a) * 5, 1.9, 0.4, 0.05); }
  for (const i of range(8)) { const a = (i / 8) * Math.PI * 2 + 0.2; bench(l, Math.sin(a) * 16.4, Math.cos(a) * 16.4, a + Math.PI); }
  grove(l, disc(30, 30), 10, [[0, 0, 21]], ['treeWide', 'treeRound'], 1.4);
}

/** Taman Langsat: a long pond, reeds, and a red steel lookout. */
export function langsat(l: Land): void {
  const p = l.ring('pond'); l.pool(p, 0x8f887b, 0.35, 0.5, 0x5f7f66);
  const R = 0xb5342a, d = l.sub(6, 32);
  l.path([[-6, -60], [2, -10], [4, 32], [-2, 80], [-8, 130]], 2.8, PATH);
  for (const [x, z] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) d.tube([x, 0, z], [x, 6.4, z], 0.14, R);
  d.box(-3.6, 9, 3, 3.2, -3.6, 3.6, WOOD); d.rail([[-3.5, -3.5], [8.9, -3.5], [8.9, 3.5], [-3.5, 3.5]], 3.2, 1.05, R, { step: 0.5, r: 0.03, closed: true });
  for (const z of [-3, 3]) { d.tube([3, 0.4, z], [8.8, 3, z], 0.12, R); d.tube([-3, 3, z], [3, 0.2, z], 0.07, R); }
  d.tier(0, 0, 4.2, 4.2, 6.3, 1.2, 0.2, 8.2, 0x7a4a38);
  for (const i of range(10)) d.box(-3.7 - (10 - i) * 0.36, -3.4 - (10 - i) * 0.36, 0.3 * i, 0.3 * i + 0.12, -1, 1, WOOD);
  for (const i of range(p.length)) if (i % 3 === 0) l.prop(i % 2 ? 'weeds' : 'shrub', p[i][0] * 1.0, p[i][1], 0, 1);
  l.trees([[-14, 4], [-16, 24], [-15, 48], [-13, 72], [12, -8], [10, 66], [8, 92], [-20, 96], [-22, -30], [12, -36]], 'treeWide', 1.7);
}

/** Taman Ayodia: a pond in brick paths, with fountains, gazebos and a small amphitheatre. */
export function ayodia(l: Land): void {
  const r = l.ring(), w = l.ring('pond'); l.lawn(r); l.path([...inset(r, 4), inset(r, 4)[0]], 2.8, PATH);
  l.prism(inset(w, -3.4), 0, 0.14, PATH, 'trim', PATH, 'path'); l.pool(w, STONE, 0.5, 0.5, 0x587f6c);
  for (const [x, z] of [[0, -8], [-8, 14], [8, 18]]) for (const i of range(8)) l.jet(x, z, Math.sin(i * 0.785) * 2.2, Math.cos(i * 0.785) * 2.2, 2.6, 0.3, 0.05);
  // Steps of the amphitheatre fan out round the stage.
  const c: P = [13, 3]; for (const i of range(4)) { const q = range(9).map((k) => 0.25 + (k / 8) * 1.75), o = 12 + i * 2; l.prism([...q.map((a): P => [c[0] + Math.cos(a) * o, c[1] - Math.sin(a) * o]), ...q.slice().reverse().map((a): P => [c[0] + Math.cos(a) * (o + 2), c[1] - Math.sin(a) * (o + 2)])], 0, 0.45 * (i + 1), 0xa95f47, 'trim', 0xc4b8a4); }
  for (const i of range(6)) { const a = 2.2 + i * 0.36; const [x, z] = [-3 + Math.sin(a + 2.6) * 32, 8 + Math.cos(a + 2.6) * 30]; l.block(x, z, 0.8, 0.8, 0, 3.2, 0xa59c8c); l.block(x, z, 1.1, 1.1, 3.2, 3.5, STONE); }
  gazebo(l, -31, 34, 2.8); gazebo(l, 34, 34, 2.8); gazebo(l, 4, -39, 2.4);
  for (const [x, z, y] of [[-24, 34, 2.8], [2, 38, 3.1], [26, 28, -2.4], [-22, -6, 1.3]]) bench(l, x, z, y);
  grove(l, r, 12, [[0, 8, 27], [-14, 18, 20], [12, 22, 19], [18, -6, 19], [0, -14, 16], [-31, 34, 5], [34, 34, 5], [4, -39, 5]], ['treeWide', 'treeRound', 'treeTall'], 1.4);
}

/** A Betawi "kebaya" house: folded roof, open porch with carved green trim. */
function betawi(l: Land, w: number, d: number, col: number): void {
  const G = 0x2f7a4c, Y = 0xe5c24a, T = 0x8a5238;
  l.box(-w, w, 0, 0.5, -d, d, 0xa79c8c); l.box(-w + 0.4, w - 0.4, 0.5, 3.6, -d + 0.4, d - 3.4, col);
  for (const x of spread(-w + 0.3, w - 0.3, 5)) { l.block(x, d - 0.4, 0.22, 0.22, 0.5, 3.4, G); l.block(x, d - 0.4, 0.34, 0.34, 0.5, 0.9, Y); }
  // Main roof with a flatter break over the porch, and "gigi balang" teeth along the edge.
  l.sweep([[[-w - 0.6, 3.1, d + 0.9], [w + 0.6, 3.1, d + 0.9]], [[-w - 0.6, 3.9, d - 3], [w + 0.6, 3.9, d - 3]], [[-w - 0.6, 6.4, 0], [w + 0.6, 6.4, 0]], [[-w - 0.6, 3.4, -d - 0.7], [w + 0.6, 3.4, -d - 0.7]]].map((q) => [q[0], q[1], [q[1][0], q[1][1] - 0.16, q[1][2]], [q[0][0], q[0][1] - 0.16, q[0][2]]]).reverse() as V3[][], T, 'tiles');
  for (const s of [-1, 1]) l.sub(s * (w - 0.3), 0, (s * Math.PI) / 2).plate([[-d + 0.4, 3.4], [d - 3.4, 3.4], [0, 6]].map(([a, b]): P => [s > 0 ? -a : a, b]), -0.1, 0.1, col);
  const n = Math.round(w * 5); for (const i of range(n)) { const x = -w - 0.5 + ((i + 0.5) * (2 * w + 1)) / n, k = (2 * w + 1) / n / 2; l.plate([[x - k, 3.02], [x + k, 3.02], [x, 2.62]], d + 0.85, d + 0.9, i % 2 ? G : Y, 'trim', [], false); }
  l.rail([[-w + 0.3, d - 0.4], [-1.2, d - 0.4]], 0.5, 0.8, G, { step: 0.24, r: 0.04 }); l.rail([[1.2, d - 0.4], [w - 0.3, d - 0.4]], 0.5, 0.8, G, { step: 0.24, r: 0.04 });
  const f = l.sub(0, d - 3.4); f.box(-0.8, 0.8, 0.5, 2.8, 0, 0.08, G); for (const s of [-1, 1]) f.win(s * w * 0.55, 1.2, 1.2, 1.5, { shutters: G, bars: 3, frame: Y });
}
/** An ondel-ondel, the giant Betawi puppet. */
function ondel(l: Land, x: number, z: number, y: number, h: number, man: boolean): void {
  const s = h / 2.6; l.lathe(x, z, [[0.62 * s, y], [0.55 * s, y + 0.9 * s], [0.45 * s, y + 1.6 * s], [0.2 * s, y + 1.8 * s]], man ? 0x24272b : 0xc8322a, { seg: 14 });
  l.lathe(x, z, [[0.47 * s, y + 1.05 * s], [0.52 * s, y + 1.4 * s]], man ? 0xd9452f : 0xf0c23a, { seg: 14 }); l.ball(x, y + 2.05 * s, z, 0.3 * s, man ? 0xc23a2a : 0xf3ece0, 0.34 * s, 0.28 * s, 14);
  for (const e of [-1, 1]) { l.ball(x + e * 0.11 * s, y + 2.12 * s, z + 0.26 * s, 0.05 * s, 0x15171a, 0.05 * s, 0.04 * s, 6); l.tube([x + e * 0.45 * s, y + 1.55 * s, z], [x + e * 0.72 * s, y + 0.8 * s, z + 0.12 * s], 0.09 * s, man ? 0x24272b : 0xc8322a, 0.07 * s, 7); }
  l.lathe(x, z, [[0.31 * s, y + 2.25 * s], [0.33 * s, y + 2.36 * s]], 0xf0c23a, { seg: 12 });
  for (const i of range(13)) { const a = -1.3 + (i / 12) * 2.6; l.tube([x + Math.sin(a) * 0.2 * s, y + 2.33 * s, z], [x + Math.sin(a) * 0.62 * s, y + (2.33 + Math.cos(a) * 0.5) * s, z], 0.022 * s, [0xe8432f, 0x3f9a5b, 0xf0c23a][i % 3], 0.022 * s, 3); }
}
/** Setu Babakan: Betawi houses and their gate beside the long lake. */
export function setubabakan(l: Land): void {
  const v = l.sub(76, 0, -Math.PI / 2); v.pave(rect(-40, 40, -20, 24), 0xbba488);
  for (const [i, x] of [-28, -9.4, 9.4, 28].entries()) betawi(v.sub(x, -9), 7, 6.4, [0xf0e6c8, 0xe5ead2, 0xf2e2b8, 0xe9efe6][i]);
  // Yellow triangle sign with a pair of ondel-ondel on it.
  const g = v.sub(0, 17); for (const s of [-1, 1]) { g.block(s * 5.4, 0, 0.8, 0.8, 0, 4.4, 0x2f7a4c); ondel(g, s * 7.4, 0, 0, 3.4, s < 0); }
  g.box(-6, 6, 4.4, 5, -0.4, 0.4, 0x2f7a4c); g.plate([[-6.4, 5], [6.4, 5], [0, 9]], -0.3, 0.3, 0xf0c23a); g.plate([[-4.4, 5.4], [4.4, 5.4], [0, 8.2]], 0.3, 0.4, 0xc8322a); for (const s of [-1, 1]) ondel(g, s * 1.1, 0.42, 5.4, 1.9, s < 0);
  for (const i of range(26)) { const x = -6 + (i + 0.5) * (12 / 26); g.plate([[x - 0.23, 4.4], [x + 0.23, 4.4], [x, 3.95]], 0.36, 0.4, i % 2 ? 0xf0c23a : 0x2f7a4c, 'trim', [], false); }
  // Swan boats and a jetty on the water's edge.
  for (const i of range(4)) { const b = l.sub(34, -24 + i * 9, 1.4); b.ball(0, 0.35, 0, 0.8, 0xf4f3ee, 0.42, 1.3, 14); b.line([[0, 0.5, 1], [0, 1.3, 1.3], [0, 1.9, 1.1], [0, 1.85, 1.5]], 0.13, 0xf4f3ee, 7); b.lathe(0, 1.5, [[0.09, 1.78], [0.02, 1.9]], 0xe8842c, { seg: 6 }); b.box(-0.8, 0.8, 1.7, 1.8, -1, 0.7, 0x3f8fd0); for (const x of [-0.7, 0.7]) b.tube([x, 0.5, -0.4], [x, 1.7, -0.4], 0.04, 0xdadada); }
  l.trees([[58, -36], [58, 34], [94, -32], [95, 0], [94, 32]], 'palm', 1.5); l.trees([[98, -18], [98, 18]], 'treeWide', 1.4);
}

/** Schmutzer primate centre: planted rocks, a high walk and the bronze gorilla at the gate. */
export function schmutzer(l: Land): void {
  l.lawn(disc(33, 40)); l.pave(disc(12, 30, 0, 18), 0xc4b59c, 0.16);
  const K = 0x2f302e; l.block(0, 14, 4.4, 3.4, 0, 1.2, 0x8f887c); const g = l.sub(0, 14, 0, 1.2);
  g.ball(0, 1.5, -0.3, 0.95, K, 1.1, 0.9, 16); g.ball(0, 2.75, 0.25, 0.52, K, 0.62, 0.56, 14); g.ball(0, 2.6, 0.68, 0.32, 0x474844, 0.28, 0.22, 10); g.ball(0, 3.2, 0, 0.3, K, 0.34, 0.36, 10);
  for (const s of [-1, 1]) { g.line([[s * 0.85, 2.1, 0], [s * 1.35, 1.1, 0.5], [s * 1.05, 0.12, 0.95]], 0.32, K, 9); g.line([[s * 0.6, 0.7, 0], [s * 1, 0.55, 0.6], [s * 0.75, 0.1, 1]], 0.34, K, 9); }
  for (const i of range(18)) { const a = (i / 18) * Math.PI * 2; l.ball(Math.sin(a) * 24, 0.8, -4 + Math.cos(a) * 20 - 6, 2 + l.rnd() * 1.3, [0x9b9384, 0x867f72, 0xa79e8d][i % 3], 1.4 + l.rnd() * 1.6, 2, 7); }
  // Canopy walk on posts.
  const c = range(15).map((i): P => { const a = -1.9 + (i / 14) * 3.8 + Math.PI; return [Math.sin(a) * 19, -8 + Math.cos(a) * 15]; }); l.path(c, 2, WOOD, 4.4, 'trim'); l.rail(c.map(([x, z]): P => [x * 1.05, -8 + (z + 8) * 1.05]), 4.4, 1.1, WOOD, { step: 0.8, r: 0.04 }); for (const [x, z] of c) l.tube([x, 0, z], [x, 4.4, z], 0.17, 0x6a4a32);
  for (const s of [-1, 1]) l.gable(s * 9 - 4, s * 9 + 4, 22, 28, 3.6, 2.4, 0x7a5b3f, { wall: 0xd8c8a8 }); for (const s of [-1, 1]) l.box(s * 9 - 3.6, s * 9 + 3.6, 0, 3.6, 22.4, 27.4, 0xd8c8a8);
  l.trees([[-10, -8], [8, -12], [0, -20], [-26, 12], [26, 12], [-28, -18], [28, -16]], 'treeWide', 1.7);
}

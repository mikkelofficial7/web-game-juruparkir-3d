// Malls, towers and transport along the big avenues.

import type { Steps } from '../../app/steps';
import { arch, disc, inset, range, rect, spread, type GlassLook, type Land, type P } from './Land';

const WHITE = 0xf0f0ec, STEEL = 0xc9cdce;
type V3 = [number, number, number];
type Tower = GlassLook & { y0?: number; crown?: number; bands?: number; plant?: 'block' | 'inset' | 'none' };

/** A tower on its mapped outline and height, with a parapet and plant room. */
function high(l: Land, name: string, h: number, o: Tower = {}): void {
  const r = l.ring(name), { y0 = 0, crown = 5, bands = 0, plant = 'block' } = o;
  l.tower(r, y0, h - crown, { floor: 4.6, bay: 4.6, ...o });
  l.walls(r, (w, n) => { w.box(0, n, h - crown, h - crown + 1.6, -0.5, 0.5, o.finCol ?? STEEL); for (let y = y0 + bands; bands && y < h - crown - 2; y += bands) w.box(0, n, y, y + 1.1, 0, 0.7, o.finCol ?? STEEL); }, 1.4);
  const [x, z] = middle(r), [a, b] = size(r);
  if (plant === 'block') l.block(x, z, a * 0.5, b * 0.5, h - crown, h, o.wall ?? 0x9aa3a7);
  if (plant === 'inset') l.prism(inset(r, Math.min(a, b) * 0.14), h - crown, h, o.wall ?? 0x9aa3a7);
}
const middle = (r: P[]): P => { const [x, z] = [r.map((p) => p[0]), r.map((p) => p[1])]; return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...z) + Math.max(...z)) / 2]; };
const size = (r: P[]): P => { const [x, z] = [r.map((p) => p[0]), r.map((p) => p[1])]; return [Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)]; };

/** A mall: glazed ground floor, plain walls above with bands, plant on the roof. */
function podium(l: Land, r: P[], h: number, o: { wall?: number; band?: number; glass?: number; ground?: number; bands?: number[]; slits?: number } = {}): void {
  const { wall = 0xe3ded3, band = 0xf4f3ee, glass = 0x46606c, ground = 5.6, bands = [h - 1.4], slits = 0 } = o;
  l.prism(r, 0, h, wall, 'trim', 0xb4b3ad);
  l.walls(r, (w, n) => {
    if (n > 3) w.curtain(n, 0.4, ground - 0.5, { floor: ground, bay: 4.4, glass, high: 0.9 });
    w.box(-0.4, n + 0.4, ground - 0.4, ground + 0.5, -0.3, 1.3, band);
    for (const y of bands) w.box(-0.1, n + 0.1, y, y + 1.4, -0.4, 0.5, band);
    if (slits && n > 8) for (const x of spread(2.4, n - 2.4, Math.max(2, Math.round(n / slits)))) w.pane([[x - 0.35, ground + 2.2], [x + 0.35, ground + 2.2], [x + 0.35, h - 2.6], [x - 0.35, h - 2.6]], 0.05, glass, 4, null);
  }, 0.8);
  const [x, z] = middle(r), [a, b] = size(r);
  for (const [u, v] of [[-0.2, -0.16], [0.18, -0.2], [0.08, 0.14]]) l.block(x + a * u, z + b * v, 9, 6, h, h + 2.6, 0xa9acaa);
}

/** Coloured advertising panels, without any words on them. */
function billboard(w: Land, x: number, y: number, a: number, b: number, z: number, i: number): void {
  const C = [[0xd8432f, 0xf4c84a], [0x2b6ca8, 0xe9eef0], [0x2f8f7a, 0xf0e2c0], [0x8a3f8f, 0xf2b8c6], [0x23282c, 0xe08a3a]][i % 5];
  w.box(x - a / 2, x + a / 2, y, y + b, z - 0.3, z, 0x33383b); w.box(x - a / 2 + 0.2, x + a / 2 - 0.2, y + 0.2, y + b - 0.2, z, z + 0.05, C[0]);
  w.plate(disc(Math.min(a, b) * 0.3, 20).map(([u, v]): P => [x + u + a * 0.12, y + b / 2 + v]), z + 0.05, z + 0.08, C[1]);
}

/** Sarinah, 1966: the first department store, a white grid tower over a bronze-louvred podium. */
export function sarinah(l: Land): void {
  const BR = 0x8c6b4b;
  l.box(-45, 45, 0, 14.8, -44, 35, 0xd9d5ca); l.box(0, 15, 0, 9, 35, 44, 0x9a7a57);
  for (const [x, z, t, n] of [[-45, 35, 0, 90], [45, 35, Math.PI / 2, 79], [45, -44, Math.PI, 90], [-45, -44, -Math.PI / 2, 79]] as const) {
    const w = l.sub(x, z, t);
    w.curtain(n, 0.3, 5.4, { floor: 5.2, bay: 4.5, glass: 0x48606a, high: 0.92 });
    w.box(-0.5, n + 0.5, 5.3, 6.2, -0.3, 2.4, WHITE);
    w.box(0, n, 6.2, 13.4, 0, 0.12, 0x5a4634);
    for (const q of spread(0.3, n - 0.3, Math.round(n / 0.9))) w.box(q - 0.12, q + 0.12, 6.2, 13.4, 0.1, 0.65, BR, 'trim', true);
    w.box(-0.6, n + 0.6, 13.4, 15.2, -0.3, 0.9, WHITE);
  }
  l.sub(0, 44).curtain(15, 0.3, 8.4, { floor: 8, bay: 3, glass: 0x48606a }); l.box(-3, 18, 8.6, 9.4, 33, 47, WHITE);
  // The tower: fifteen storeys of deep white frames.
  const t = l.ring('tower');
  l.prism(t, 14.8, 55.5, 0x6d777b, 'trim', 0xc3c5c2);
  l.walls(t, (w, n) => {
    w.curtain(n, 17.4, 54, { floor: 2.62, bay: 3.3, glass: 0x4a6470, high: 0.86, wide: 0.92 });
    for (const x of spread(0, n, Math.round(n / 3.3) + 1)) w.box(x - 0.24, x + 0.24, 15, 55.5, 0, 1.1, WHITE);
    for (const y of range(15)) w.box(-0.6, n + 0.6, 17.1 + y * 2.62, 17.7 + y * 2.62, 0, 1, WHITE);
    w.box(-1.1, n + 1.1, 54.4, 57.2, -0.3, 1.2, WHITE);
  });
  l.box(-14, 28, 55.5, 60.4, -28, 0, 0xdcdcd6); l.box(-15, 29, 60.2, 61, -29, 1, WHITE);
  l.steps(-14, 26, 44.5, 50, 0.9, 0xc9c4b8, 6); l.trees([[-38, 41], [-26, 41], [26, 41], [38, 41]], 'treeRound', 1.4);
}

/** Plaza Indonesia with the Grand Hyatt, the Keraton residence and the office tower. */
export function plazaindonesia(l: Land): Steps {
  return (function* () {
    podium(l, l.ring(), 22.2, { wall: 0xd9cdb8, band: 0xefe6d6, bands: [11, 21], slits: 9 });
    // Hotel: steps back upward, its front hollowed in gold glass toward the roundabout.
    const c = 0xe7dcc8, h = l.sub(-55, 47);
    for (const [a, y0, y1] of [[42, 0, 62], [35, 62, 92], [27, 92, 122]] as const) {
      const r: P[] = [[-a, -a * 0.86], [-a, a * 0.5], [-a * 0.5, a * 0.86], [a * 0.5, a * 0.86], [a, a * 0.5], [a, -a * 0.86]];
      h.prism(r, y0, y1, c, 'trim', 0xbfb7a8); h.walls(r, (w, n, i) => i === 2 ? w.curtain(n, y0 + 1, y1 - 2, { floor: 3.4, bay: 3, glass: 0xb08a45, high: 0.94, wide: 0.98 }) : w.curtain(n, Math.max(24, y0 + 2), y1 - 3, { floor: 3.4, bay: 4, glass: 0x55656a, high: 0.6, wide: 0.6 }));
      h.walls(r, (w, n) => w.box(-0.3, n + 0.3, y1 - 1.6, y1 + 0.8, -0.4, 0.8, 0xf4ecdc));
    }
    h.block(0, -6, 22, 14, 122, 127, c);
    yield;
    high(l, 'office', 208, { glass: 0x5d7f8d, wall: 0xb9c4c8, fin: 0.4, finCol: 0xe6eaea, crown: 8, bands: 46 });
    yield;
    // Keraton: a slim tower standing on the north block.
    const k = l.sub(58, -42), r = rect(-20, 20, -26, 26);
    k.prism(r, 22, 226, 0xcfc7b6, 'trim'); k.walls(r, (w, n) => { w.curtain(n, 26, 214, { floor: 4.4, bay: 4.4, glass: 0x4d5f68, high: 0.72, wide: 0.78 }); for (const x of [0, n / 2, n]) w.box(x - 1, x + 1, 22, 220, 0, 1, 0xe9e2d2); w.box(0, n, 216, 222, 0, 1, 0xe9e2d2); });
    k.tier(0, 0, 16, 21, 226, 9, 13, 233, 0xb7b2a6); 
    const f = l.sub(0, 0); for (const i of range(4)) billboard(f, 38 + i * 12, 9, 9, 8, 93 - i * 3, i);
    l.trees([[-86, 104], [-66, 104], [-46, 104], [34, 104], [54, 103], [74, 100]], 'treeWide', 1.4);
  })();
}

/** Grand Indonesia: two mall blocks, their bridge, Menara BCA and the Kempinski. */
export function grandindonesia(l: Land): Steps {
  return (function* () {
    const diamond = (r: P[], y0: number, y1: number, col: number) => l.walls(r, (w, n) => {
      if (n < 9) return;
      const s = 5.6, nx = Math.max(1, Math.floor(n / s)), ny = Math.max(1, Math.floor((y1 - y0) / s));
      for (const i of range(nx)) for (const j of range(ny)) { const [x, y] = [(n - nx * s) / 2 + (i + 0.5) * s, y0 + (j + 0.5) * s]; w.plate([[x - s / 2, y], [x, y - s / 2], [x + s / 2, y], [x, y + s / 2]], 0.02, 0.32, (i + j) % 2 ? col : 0xf1ece0, 'trim', [], false); }
    });
    podium(l, l.ring('east'), 18.5, { wall: 0xcdbb9c, band: 0xf1ece0, bands: [17] });
    podium(l, l.ring('main'), 51.8, { wall: 0xd9cbb0, band: 0xf1ece0, bands: [18, 50] }); diamond(l.ring('main'), 20, 49, 0xb99c70);
    yield;
    podium(l, l.ring('west'), 29.6, { wall: 0xcdbb9c, band: 0xf1ece0, bands: [28] }); diamond(l.ring('west'), 7, 27, 0xb99c70);
    // The bridge between them leaves the street free.
    const b = l.ring('bridge'); l.prism(b, 7, 18.5, 0xd9cbb0); l.walls(b, (w, n) => w.curtain(n, 8, 17.4, { floor: 4.7, bay: 4, glass: 0x4a6470 }), 2);
    yield;
    high(l, 'bca', 230, { glass: 0x3f6d8c, wall: 0x9fb2bd, fin: 0.35, finCol: 0xdfe7ea, crown: 4, floor: 5 });
    // A glass screen rises beyond the roof on the front of the tower.
    l.walls(l.ring('bca'), (w, n) => { if (n > 22) { w.box(0, n, 226, 241, -0.6, 0, 0x9fc0d2); for (const x of spread(0, n, Math.round(n / 5))) w.box(x - 0.15, x + 0.15, 226, 241.6, -0.7, 0.3, WHITE); } });
    yield;
    high(l, 'kempinski', 215, { glass: 0x4c6673, wall: 0xd7d2c5, high: 0.66, wide: 0.7, floor: 3.9, crown: 9, bands: 60, finCol: 0xeee9dc });
    l.trees([[-40, 75], [-20, 75], [0, 75], [20, 75], [40, 75]], 'treeWide', 1.4);
  })();
}

/** Halte Tosari: a bus station like a ship, its prow toward the welcome statue. */
export function tosari(l: Land): void {
  const D = 0x3f3b39;
  l.box(-73, 72, 0, 1.1, -2.6, 2.6, 0x9a978f);
  for (const s of [-1, 1]) {
    const w = l.sub(0, s * 2.5, s > 0 ? 0 : Math.PI);
    for (const x of spread(-68, 40, 28)) { w.pane([[x - 1.7, 1.3], [x + 1.7, 1.3], [x + 1.7, 3.8], [x - 1.7, 3.8]], 0.02, 0x6b8c96, 4, WHITE, 0.1); w.box(x + 1.85, x + 2.05, 1.1, 4.4, -0.2, 0.1, WHITE); }
    w.box(-73, 44, 3.9, 4.5, -0.3, 0.5, 0x2f63a3);
  }
  // White barrel roof with ribs.
  const barrel = (x: number, r: number, y: number): V3[] => range(9).map((i): V3 => { const a = Math.PI - (i / 8) * Math.PI; return [x, y + Math.sin(a) * r * 0.62, Math.cos(a) * r]; });
  l.sweep([barrel(-73, 3.2, 4.4), barrel(44, 3.2, 4.4)], 0xe9eef0);
  for (const x of spread(-72, 43, 24)) l.line(barrel(x, 3.25, 4.42), 0.09, WHITE, 5);
  // Two-storey hull: dark shingles, arched openings, an upper deck to look out from.
  const at = (x: number, y: number): number => { const t = Math.max(0, (x - 54) / 20); return Math.max(0.06, (3 + (y - 1) * 0.12) * (1 - t ** 1.9)); };
  const xs = [42, 46, 50, 54, 58, 62, 65, 68, 70, 72, 73.4];
  for (const [y0, y1, col] of [[0, 3.6, D], [3.6, 7.6, 0x4a4542], [7.6, 9, WHITE]] as const) l.sweep(xs.map((x): V3[] => { const k = y0 * 0.16 * Math.max(0, (x - 54) / 20), q = y1 * 0.16 * Math.max(0, (x - 54) / 20); return [[x + q, y1, -at(x, y1)], [x + q, y1, at(x, y1)], [x + k, y0, at(x, y0)], [x + k, y0, -at(x, y0)]]; }), col);
  for (const s of [-1, 1]) { const w = l.sub(0, s * 3.36, s > 0 ? 0 : Math.PI); for (const x of [44.6, 48.4, 52.2]) { w.pane(arch(s * x, 2.4, 1.2, 2.4), 0.3, 0x7a9aa2, 4, 0xd9b06a, 0.12); w.pane(arch(s * x, 2.4, 4.4, 5.8), 0.55, 0x7a9aa2, 4, 0xd9b06a, 0.12); } }
  l.rail(xs.map((x): P => [x + 1.4 * Math.max(0, (x - 54) / 20), at(x, 9) - 0.1]), 9, 1, 0xdadedf, { step: 1.2, r: 0.04 }); l.rail(xs.map((x): P => [x + 1.4 * Math.max(0, (x - 54) / 20), 0.1 - at(x, 9)]), 9, 1, 0xdadedf, { step: 1.2, r: 0.04 });
  l.box(42.4, 50, 9, 11.6, -2, 2, 0x6f8d97); l.box(41.6, 52, 11.6, 12, -2.8, 2.8, WHITE);
}

/** Jembatan Pinisi: a footbridge with a schooner's rust-red ribs and a round lookout deck. */
export function pinisi(l: Land): void {
  const R = 0xa2452f, Y = 6.6;
  const zig = (a: P, b: P, y0: number, y1: number, tall = 2.6) => {
    // Slatted sides that rise and fall like folded sails.
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(d / 0.42);
    const top = (t: number) => tall * (0.62 + 0.38 * Math.abs(((t * d) / 7) % 2 - 1));
    for (const i of range(n + 1)) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = y0 + (y1 - y0) * t; l.tube([x, y - 0.5, z], [x, y + top(t), z], 0.05, R, 0.05, 4); }
    const k = Math.max(1, Math.round(d / 7)); l.line(range(k + 1).map((i): V3 => { const t = Math.min(1, (i * 7) / d); return [a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * t + top(t), a[1] + (b[1] - a[1]) * t]; }), 0.1, R, 5);
    l.tube([a[0], y0 - 0.4, a[1]], [b[0], y1 - 0.4, b[1]], 0.16, 0x7d3323);
  };
  const deck = (a: P, b: P, w: number, y0: number, y1: number, sides = true) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P = [((b[1] - a[1]) / d) * w, (-(b[0] - a[0]) / d) * w];
    const e = (p: P, y: number): V3[] => [[p[0] - n[0], y, p[1] - n[1]], [p[0] + n[0], y, p[1] + n[1]], [p[0] + n[0], y - 0.6, p[1] + n[1]], [p[0] - n[0], y - 0.6, p[1] - n[1]]];
    l.sweep([e(a, y0), e(b, y1)], 0xc8bfae); l.sweep([e(b, y1), e(a, y0)], 0xc8bfae);
    if (sides) for (const s of [-1, 1]) zig([a[0] + n[0] * s, a[1] + n[1] * s], [b[0] + n[0] * s, b[1] + n[1] * s], y0, y1);
  };
  deck([0, -31], [0, 31], 2.6, Y, Y);
  for (const s of [-1, 1]) {
    // Ramps for bicycles down both pavements, with stairs the other way.
    deck([2.6, s * 29], [46, s * 29], 1.8, Y, 3.4); deck([46, s * 29], [84, s * 29], 1.8, 3.4, 0.15);
    for (const x of [14, 28, 42, 56]) l.tube([x, 0, s * 29], [x, Y - 0.6 - x * 0.075, s * 29], 0.34, WHITE, 0.34, 10);
    for (const i of range(22)) l.box(-3.2 - i * 0.5, -2.6 - i * 0.5, Y - 0.35 - i * 0.3, Y - i * 0.3, s * 29 - 1.6, s * 29 + 1.6, 0xb9b0a0);
    for (const e of [-1.6, 1.6]) l.rail([[-2.6, s * 29 + e], [-13.6, s * 29 + e]], 0.1, 0.01, R, {});
    for (const e of [-1.6, 1.6]) l.tube([-2.6, Y + 1, s * 29 + e], [-13.6, 1.1, s * 29 + e], 0.07, R);
    l.tube([0, 0, s * 27], [0, Y - 0.6, s * 27], 0.55, WHITE, 0.55, 12);
  }
  // Round deck over the median, under a pale canopy held by leaning columns.
  l.lathe(0, 0, [[0.1, Y - 0.62], [7.6, Y - 0.62], [7.6, Y + 0.02], [0.1, Y + 0.02]], 0xc8bfae, { seg: 36 });
  l.tube([0, 0, 0], [0, Y - 0.6, 0], 0.8, WHITE, 1.4, 16);
  for (const i of range(108)) { const a = (i / 108) * Math.PI * 2; if (Math.abs(Math.sin(a)) * 7.5 < 2.5) continue; l.tube([Math.sin(a) * 7.5, Y - 0.6, Math.cos(a) * 7.5], [Math.sin(a) * 7.9, Y + 1.3 + 0.5 * Math.abs(((i / 9) % 2) - 1), Math.cos(a) * 7.9], 0.05, R, 0.05, 4); }
  for (const i of range(10)) { const a = ((i + 0.5) / 10) * Math.PI * 2; l.tube([Math.sin(a) * 6.4, Y, Math.cos(a) * 6.4], [Math.sin(a) * 7.4, Y + 4.4, Math.cos(a) * 7.4], 0.15, WHITE, 0.12, 7); }
  l.lathe(0, 0, [[4.2, Y + 4.1], [8.6, Y + 4.3], [8.7, Y + 4.7], [4.2, Y + 5.3], [4.2, Y + 4.1]], 0xefe9dc, { seg: 40 });
  // Down to the bus platform on the median.
  deck([7, 0], [13, 0], 1.6, Y, Y);
  const h = l.sub(36, -0.8);
  h.box(-23, 23, 0, 1.1, -2.6, 2.6, 0x9a978f);
  for (const s of [-1, 1]) { const w = h.sub(0, s * 2.5, s > 0 ? 0 : Math.PI); w.sub(-20, 0).curtain(40, 1.2, 4, { floor: 3, bay: 2.6, glass: 0x6b8c96 }); w.box(-23, 23, 4, 4.7, -0.3, 0.5, 0x2f63a3); }
  h.box(-23.6, 23.6, 4.7, 5.1, -3.4, 3.4, 0xe9eef0);
  h.box(-23, -17, 5, Y, -1.7, 1.7, 0xc8bfae);
}

/** Chillax Sudirman: low open pavilions round a garden for a city evening. */
export function chillax(l: Land): void {
  const BLK = 0x3a3c3d, WOOD = 0xa97c50;
  l.pave(rect(-18, 11, -14, 49), 0xb7a68e); l.lawn(rect(-17, -9, 18, 44));
  const hall = (r: P[], h: number, col: number) => {
    l.prism(r, 0, 0.3, 0x8f8a80); l.prism(inset(r, 0.7), 0.3, h - 0.5, 0x7a8486);
    l.walls(inset(r, 0.7), (w, n) => { w.curtain(n, 0.3, h - 0.6, { floor: (h - 0.6) / 2, bay: 2.8, glass: 0x4c666c, high: 0.94, fin: 0.12, finCol: BLK }); }, 2);
    l.prism(inset(r, -1.4), h - 0.5, h, BLK, 'trim', 0x77787a); l.walls(inset(r, -1.4), (w, n) => w.box(0, n, h - 0.9, h + 0.3, 0, 0.12, col), 2);
  };
  hall(l.ring(), 6, WOOD); hall(l.ring('b'), 7.4, 0xd9803a); hall(l.ring('c'), 7.4, 0x3f8f83);
  const b = l.ring('b'); l.rail(inset(b, 0.6), 7.4, 1.1, BLK, { step: 1.4, r: 0.03, closed: true });
  // Strings of lights and tables outdoors.
  for (const i of range(5)) { const z = 16 + i * 6.6; l.line(range(9).map((k): V3 => [-19 + k * 1.4, 5.4 - Math.sin((k / 8) * Math.PI) * 0.9, z]), 0.02, 0x222222, 3); for (const k of range(9)) l.ball(-19 + k * 1.4, 5.25 - Math.sin((k / 8) * Math.PI) * 0.9, z, 0.09, 0xffe0a0, 0.11, 0.09, 6); }
  for (const i of range(8)) l.prop(i % 2 ? 'table' : 'stool', -14 + (i % 4) * 2.2, 2 + Math.floor(i / 4) * 5, 0.5);
  for (const [x, z] of [[-15, 21], [-11, 30], [-15, 39]]) l.lathe(x, z, [[1.9, 2.4], [0.05, 3.3]], 0xf0eada, { seg: 10 });
  l.trees([[-13, 24], [-13, 35], [-14, -8]], 'treeRound', 1.2);
}

/** M Bloc: the old money printer's long hall, now shops and music. */
export function mbloc(l: Land): void {
  const C = 0xe9e4d6;
  l.box(-70, 70, 0, 7.4, -7, 7, C); l.box(-70.6, 70.6, 7.2, 7.9, -7.6, 8.2, WHITE);
  const f = l.sub(0, 7);
  for (const x of spread(-66, 66, 28)) { if (Math.abs(x) < 9) continue; f.pane([[x - 1.8, 0.5], [x + 1.8, 0.5], [x + 1.8, 3.4], [x - 1.8, 3.4]], 0.05, 0x3f5257, 4, 0x3a3d3c, 0.09); f.pane([[x - 1.8, 4.8], [x + 1.8, 4.8], [x + 1.8, 6.3], [x - 1.8, 6.3]], 0.05, 0x3f5257, 4, 0x3a3d3c, 0.09); f.box(x + 2.2, x + 2.55, 0, 7.2, 0, 0.5, WHITE); }
  f.box(-70, 70, 3.8, 4.1, 0, 2.2, 0x53585a);
  // Taller entrance with its brick-red frame.
  l.box(-9, 9, 0, 11, -7, 8.4, C); const g = l.sub(0, 8.4);
  g.plate([[-8, 0], [8, 0], [8, 9.8], [-8, 9.8]], 0, 0.9, 0xb5472f, 'trim', [[[-6.8, 0.01], [6.8, 0.01], [6.8, 8.6], [-6.8, 8.6]]]);
  g.sub(-6.8, 0).curtain(13.6, 0.1, 8.5, { floor: 4.2, bay: 2.3, glass: 0x4a6064 });
  l.box(-9.4, 9.4, 10.8, 11.5, -7.4, 8.9, WHITE);
  for (const [x, c] of [[-40, 0xe0a93a], [-22, 0x3f8f83], [24, 0xc9502f], [44, 0x3b6ea5]] as const) f.box(x - 2, x + 2, 4.15, 4.75, 1.9, 2.1, c);
  l.sub(0, -7, Math.PI).grid(-68, 68, 0.6, 7, 28, 2, { w: 2, h: 1.6 });
  for (const x of spread(-62, 62, 13)) if (Math.abs(x) > 10) l.prop('pot', x, 11, 0.3);
  l.trees([[-54, 12.4], [-30, 12.4], [30, 12.4], [54, 12.4]], 'treeRound', 1.2);
}

/** Little Tokyo, Blok M: a red gate and paper lanterns over a street of small bars. */
export function littletokyo(l: Land): void {
  const R = 0xc0301f;
  for (const x of [-4.8, 4.8]) { l.lathe(x, 0, [[0.55, 0], [0.55, 0.7], [0.36, 0.75], [0.32, 6.6]], R, { seg: 14 }); l.lathe(x, 0, [[0.57, 0], [0.57, 0.6]], 0x26282a, { seg: 14 }); }
  l.box(-6, 6, 5, 5.5, -0.2, 0.2, R); l.box(-0.7, 0.7, 5.5, 6.6, -0.16, 0.16, 0x26282a);
  l.sweep([-1, -0.6, 0, 0.6, 1].map((t): V3[] => { const x = t * 7, y = 6.6 + t * t * 0.6; return [[x, y + 0.7, -0.45], [x, y + 0.7, 0.45], [x, y, 0.35], [x, y, -0.35]]; }), R);
  l.sweep([-1, -0.6, 0, 0.6, 1].map((t): V3[] => { const x = t * 7.3, y = 7.3 + t * t * 0.62; return [[x, y + 0.25, -0.6], [x, y + 0.25, 0.6], [x, y, 0.6], [x, y, -0.6]]; }), 0x2b2c2e);
  for (const z of [-28, -18, -9, 9, 18, 28]) {
    l.line(range(13).map((i): V3 => [-6 + i, 6 - Math.sin((i / 12) * Math.PI) * 0.7, z]), 0.02, 0x222222, 3);
    for (const x of [-6, 6]) l.tube([x, 0, z], [x, 6.1, z], 0.07, 0x3a3c3e);
    for (const i of range(6)) { const x = -5 + i * 2, y = 5.4 - Math.sin(((i * 2 + 1) / 12) * Math.PI) * 0.7; l.lathe(x, z, [[0.12, y - 0.42], [0.3, y - 0.24], [0.33, y], [0.3, y + 0.24], [0.12, y + 0.42]], i % 2 ? 0xf3efe2 : 0xd8321f, { seg: 10, soft: true }); for (const e of [-0.45, 0.42]) l.lathe(x, z, [[0.13, y + e], [0.13, y + e + 0.05]], 0x26282a, { seg: 8 }); }
  }
}

/** Blok M Plaza and the bus terminal beside it. */
export function blokm(l: Land): void {
  const C = 0xd9cdb6;
  podium(l, rect(-66, 66, -57, 57), 25.9, { wall: C, band: 0xf1ebdd, bands: [10.4, 15.4, 24.4], ground: 5.4 });
  const f = l.sub(0, 57);
  f.box(-15, 15, 0, 30, -4, 3.4, 0xc7b797); f.sub(-12, 3.4).curtain(24, 5.8, 27, { floor: 4.2, bay: 3, glass: 0x4a6b78 }); f.pediment(-15, 15, 30, 5, -4, 3.6, C);
  for (const s of [-1, 1]) { l.lathe(s * 62, 54, [[9, 0], [9, 28.4], [9.6, 28.4], [9.6, 30], [0.1, 30.4]], C, { seg: 28 }); for (const i of range(7)) l.sub(s * 62, 54, s * 0.7 + (i - 3) * 0.3).pane([[-1.1, 7], [1.1, 7], [1.1, 24], [-1.1, 24]], 9.02, 0x4a6b78, 4, null); for (const i of range(3)) billboard(f, s * (24 + i * 11), 16.6, 8.6, 7, 0.7, i + (s > 0 ? 2 : 0)); }
  for (const s of [-1, 1]) for (const i of range(6)) l.sub(s * 66, 0, (s * Math.PI) / 2).box(-46 + i * 17, -36 + i * 17, 12.4, 14.6, 0, 0.3, 0x5f7379);
  // Terminal roofs in long parallel lanes.
  for (const i of range(5)) { const z = 100 + i * 9.4; for (const x of spread(-190, 146, 15)) l.tube([x, 0, z], [x, 4.6, z], 0.18, 0x5a6a70); l.sweep([[[-198, 4.6, z - 2.8], [-198, 5.4, z], [-198, 4.6, z + 2.8], [-198, 5.2, z]].reverse() as V3[], [[152, 4.6, z - 2.8], [152, 5.4, z], [152, 4.6, z + 2.8], [152, 5.2, z]].reverse() as V3[]], 0x4d7f9e); l.box(-196, 150, 0, 0.25, z - 1.6, z + 1.6, 0xb1aca1); }
}

/** Senayan City: curved glass front, pale stone wing with slits, dark towers behind. */
export function senayancity(l: Land): Steps {
  return (function* () {
    const r = l.ring();
    podium(l, r, 25.9, { wall: 0xd8cdb9, band: 0xf2eee4, bands: [24.5], slits: 6 });
    // Glass wall along the bowed front.
    l.walls(r, (w, n) => { w.curtain(n, 6.4, 24, { floor: 4.4, bay: 3.4, glass: 0x55808f, high: 0.94 }); w.box(0, n, 24, 27.6, -0.4, 1.8, 0xf2eee4); }, 6.4);
    l.sweep([-1, -0.5, 0, 0.5, 1].map((t): V3[] => { const x = t * 30 + 12, z = 80 - t * t * 5; return [[x, 7.8, z - 9], [x, 7.2, z + 5], [x, 6.6, z + 5], [x, 6.6, z - 9]]; }), 0xdfe4e5);
    yield;
    high(l, 'sctv', 81.4, { glass: 0x2f4552, wall: 0x59666d, finCol: 0x8b989e, fin: 0.25 });
    high(l, 'panin', 92.5, { glass: 0x35505f, wall: 0x46545c, finCol: 0x7d8b92, fin: 0.3, crown: 6 });
    high(l, 'residence', 92.5, { glass: 0x4f6670, wall: 0xe2d9c8, high: 0.6, wide: 0.62, floor: 3.5, finCol: 0xf2ece0, bands: 21 });
    for (const i of range(3)) billboard(l.sub(0, 0), -34 + i * 15, 10, 11, 9, 79.4 - i, i + 1);
    l.trees([[-60, 88], [-40, 88], [-20, 87], [40, 88], [62, 88]], 'palm', 1.5);
  })();
}

/** Pacific Place: a warm stone mall with the prow of the Ritz-Carlton over it. */
export function pacificplace(l: Land): Steps {
  return (function* () {
    podium(l, l.ring(), 29.6, { wall: 0xcabba0, band: 0xe9dfca, bands: [12, 28.2], slits: 7, ground: 7 });
    const f = l.sub(0, 0);
    f.lathe(-8, 58, [[13, 0], [13, 26], [14, 26], [14, 28]], 0x54727f, { seg: 36 }); for (const i of range(18)) f.sub(-8, 58, (i / 18) * Math.PI * 2).box(-0.2, 0.2, 0, 27, 12.8, 13.5, 0xe9dfca); f.dome(-8, 58, 28, 13.6, 0x8fb0ba, 4.4);
    yield;
    high(l, 'ritz', 140.6, { glass: 0x4e6f80, wall: 0xcfc3ab, high: 0.74, fin: 0.35, finCol: 0xe9dfca, crown: 8, bands: 32 });
    for (const k of ['a', 'b']) high(l, k, 129.5, { y0: 28, glass: 0x51666f, wall: 0xdacfb9, high: 0.62, wide: 0.66, floor: 3.7, finCol: 0xefe6d4, bands: 24 });
    l.trees([[-30, 74], [14, 74], [32, 72], [50, 72], [68, 72]], 'palm', 1.5);
  })();
}

/** The Indonesia Stock Exchange: twin wedge towers of blue-grey glass over a shared hall. */
export function bej(l: Land): void {
  const r = l.ring();
  podium(l, r, 11.1, { wall: 0xb9aca0, band: 0xd8cfc4, bands: [9.8] });
  for (const k of ['one', 'two']) high(l, k, 129.5, { glass: 0x4b6b80, wall: 0xb8a596, high: 0.68, wide: 1, floor: 4.3, crown: 7, finCol: 0xcdbcae });
  const f = l.sub(10, 74);
  f.box(-13, 13, 6.6, 7.6, -4, 9, 0xd8cfc4); for (const x of [-11, -4, 4, 11]) f.column(x, 7.6, 0.6, 0, 6.6, 0xd8cfc4);
  // The bull before the exchange.
  const b = l.sub(-6, 88, 0.4), B = 0x6b4a2c; b.block(0, 0, 2.6, 5, 0, 1, 0x4b4d4f); b.ball(0, 2.3, -0.2, 0.62, B, 0.75, 1.5); b.ball(0, 2.8, 1.4, 0.42, B, 0.42, 0.6);
  for (const s of [-1, 1]) { b.line([[s * 0.2, 3.1, 1.5], [s * 0.7, 3.2, 1.7], [s * 0.8, 3.7, 1.9]], 0.08, 0xd9cfb8); for (const z of [-1.2, 0.9]) b.tube([s * 0.36, 2.1, z], [s * 0.4, 1, z + 0.2], 0.2, B, 0.12); }
}
export const equity = (l: Land): void => { high(l, 'main', 220, { glass: 0x3e6a86, wall: 0x9db2bd, fin: 0.45, finCol: 0xdfe8ec, crown: 14 }); l.prism(rect(-15, 15, -15, 15), 206, 216, 0x6f93a6); l.tube([0, 216, 0], [0, 238, 0], 0.5, STEEL, 0.1); lobby(l, 20); };
export const arthagraha = (l: Land): void => { high(l, 'main', 103.6, { glass: 0x3b4f5a, wall: 0xcdbfa6, high: 0.56, wide: 1, floor: 4, finCol: 0xe2d6bf, crown: 6 }); l.gable(-22, 22, -27, 27, 98, 10, 0x8a7a63, { key: 'trim', wall: 0xcdbfa6 }); lobby(l, 27); };
export const pcp = (l: Land): void => { high(l, 'main', 209, { glass: 0x4a7488, wall: 0xc4cfd3, high: 0.86, crown: 10, fin: 0.7, finCol: 0xf0f3f3, bay: 5.8 }); lobby(l, 24); };
export const energy = (l: Land): void => { high(l, 'main', 217, { glass: 0x4f7f88, wall: 0xb4c4c4, crown: 6, fin: 0.3 }); l.walls(l.ring(), (w, n) => { if (n > 20) w.plate([[0, 211], [n, 211], [n, 222], [0, 217]], -0.6, 0.2, 0x8fb4ba); }); };
export const sequis = (l: Land): void => { high(l, 'main', 206, { glass: 0x4b6a74, wall: 0xb5bcba, high: 0.8, crown: 8, fin: 0.9, finCol: 0xe8e6dd, bay: 3.8 }); lobby(l, 23); };
export const prosperity = (l: Land): void => { high(l, 'main', 205, { glass: 0x557686, wall: 0xbec8cb, crown: 9, fin: 0.5, finCol: 0xe5e9e9 }); lobby(l, 34); };
export const langham = (l: Land): void => { high(l, 'main', 175, { glass: 0x4c5f68, wall: 0xd8d0c0, high: 0.7, wide: 0.72, floor: 3.9, crown: 8, bands: 39, finCol: 0xeee7d8 }); lobby(l, 33); };
export const infinity8 = (l: Land): void => { high(l, 'main', 205, { glass: 0x4f6671, wall: 0xdfe0dc, high: 0.62, wide: 0.72, floor: 3.6, crown: 7, bands: 36, finCol: WHITE }); lobby(l, 25); };
/** Treasury Tower: 280 m, its glass faces folded back toward the crown. */
export function treasury(l: Land): void {
  l.tower(rect(-35, 35, -18, 18), 0, 224, { floor: 4.7, bay: 4.4, glass: 0x477894, wall: 0xa3bac5, fin: 0.3, finCol: 0xdfe9ed });
  l.sweep([rect(-35, 35, -18, 18).map(([x, z]): V3 => [x, 224, z]), rect(-29, 35, -14, 18).map(([x, z]): V3 => [x, x < 0 ? 262 : 276, z])], 0x6f9db4);
  for (const y of range(8)) { const t = y / 8; l.walls([[-35 + 6 * t, 18], [35, 18], [35, -18 + 4 * t], [-35 + 6 * t, -18 + 4 * t]], (w, n) => w.box(0, n, 228 + y * 4.6, 228.5 + y * 4.6, 0, 0.35, 0xdfe9ed)); }
  l.tube([30, 274, 14], [30, 280, 14], 0.4, STEEL); lobby(l, 18);
}
/** Canopy and glazed lobby at the foot of a tower. */
function lobby(l: Land, z: number): void { l.box(-9, 9, 5.6, 6.3, z - 0.5, z + 8, 0xd9dddd); for (const x of [-7.6, 7.6]) l.column(x, z + 6.6, 0.4, 0, 5.6, 0xd9dddd); l.trees([[-14, z + 8], [14, z + 8]], 'palm', 1.4); }

/** Central Park: a long curved mall in white stripes, the Pullman's teal glass and Central Park's towers. */
export function centralpark(l: Land): Steps {
  return (function* () {
    const r = l.ring();
    l.prism(r, 0, 37, 0xd5d6d1, 'trim', 0xaeb0ab);
    l.walls(r, (w, n) => {
      w.curtain(n, 0.4, 7, { floor: 6.6, bay: 4.2, glass: 0x4a6872, high: 0.92 });
      w.box(-0.3, n + 0.3, 7, 8.4, -0.4, 1.7, 0x2f9a97);
      for (let y = 9.6; y < 34; y += 2.5) w.box(-0.15, n + 0.15, y, y + 1.3, -0.2, 0.75, WHITE);
      w.box(-0.2, n + 0.2, 35, 38.2, -0.4, 1, WHITE);
    }, 0.6);
    yield;
    high(l, 'apl', 155.4, { glass: 0x4a7584, wall: 0xb9c7c9, fin: 0.4, finCol: WHITE, crown: 7, bands: 37 });
    high(l, 'pullman', 92.5, { y0: 36, glass: 0x2f8f93, wall: 0x86b3b3, high: 0.9, floor: 3.7, crown: 5, finCol: WHITE, bands: 14.8, plant: 'none' });
    yield;
    // Garden and lake held in the bend.
    l.lawn([[-90, -80], [-40, -62], [-22, 0], [-40, 52], [-90, 58]]); l.pool(disc(17, 36, -64, -6, 1.7), 0xc9c4b7, 0.4, 0.6, 0x4f8d8a);
    for (const [x, z] of [[-64, -24], [-64, -6], [-64, 12]]) for (const i of range(8)) l.jet(x, z, Math.sin(i * 0.785) * 2.4, Math.cos(i * 0.785) * 2.4, 4);
    l.path([[-88, 40], [-52, 34], [-36, 4], [-50, -46], [-88, -62]], 3.4, 0xcfc4b0);
    l.trees([[-84, -70], [-70, -66], [-56, -56], [-30, -20], [-29, 16], [-46, 44], [-66, 48], [-84, 50]], 'treeWide', 1.5);
  })();
}

/** Neo Soho: aquarium behind the mall's curved wall, two slabs over it. */
export function aquarium(l: Land): void {
  const r = l.ring();
  podium(l, r, 33.3, { wall: 0xdfe3e3, band: WHITE, bands: [14, 22, 32], ground: 7, glass: 0x3e6f86 });
  // Blue glass scales sweep over the round end, a whale's back at the entrance.
  l.walls(r, (w, n, i) => { if (n > 5) for (const j of range(4)) for (const k of range(Math.floor(n / 4.6))) w.pane(arch(2.4 + k * 4.6, 3.6, 8.4 + j * 5.6, 10.8 + j * 5.6, 1.8, 8), 0.08, [0x2f7fa8, 0x4aa3bd, 0x276a96][(i + j + k) % 3], 4, null); });
  high(l, 'office', 170.2, { glass: 0x466b7e, wall: 0xc3cdd0, fin: 0.35, finCol: WHITE, crown: 7, plant: 'inset' });
  high(l, 'flats', 140.6, { y0: 32, glass: 0x4e646e, wall: 0xe3e4e0, high: 0.6, wide: 0.66, floor: 3.5, finCol: WHITE, bands: 28 });
  const f = l.sub(0, 62);
  f.box(-14, 14, 7, 8.4, -4, 6, 0x2f7fa8); f.ball(-2, 10.6, 3, 5.6, 0x3a6f8c, 2.4, 2.4, 20); for (const s of [-1, 1]) f.ball(-9.4, 12.4, 3 + s * 1.5, 0.8, 0x3a6f8c, 0.3, 1.7, 10); f.ball(1.6, 11, 5.05, 0.25, 0x101416, 0.25, 0.2, 8);
}

/** Kemang Village: a mall with the residences standing round it. */
export function kemangvillage(l: Land): Steps {
  return (function* () {
    podium(l, l.ring(), 24, { wall: 0xd8c8ae, band: 0xf0e7d6, bands: [10, 22.6], slits: 8 });
    const T: Array<[string, number]> = [['empire', 148], ['infinity', 125.8], ['intercon', 125.8], ['hotel', 96.2], ['bloomington', 170.2], ['cosmo', 159.1], ['tiffany', 177.6]];
    for (const [i, [k, h]] of T.entries()) {
      yield;
      high(l, k, h, { y0: i < 4 ? 22 : 0, glass: [0x52656c, 0x4b6470, 0x5a6a6c][i % 3], wall: [0xe3d6bf, 0xd8ccb8, 0xeae0cd][i % 3], high: 0.6, wide: 0.64, floor: 3.6, bay: 4.4, crown: 7, bands: 25, finCol: 0xf3ebdc });
      const [x, z] = middle(l.ring(k)), [a, b] = size(l.ring(k)); l.tier(x, z, a * 0.3, b * 0.3, h, a * 0.16, b * 0.14, h + 6, 0x8a6a55);
    }
    l.tower(l.ring('school'), 22, 77.7, { glass: 0x5a6f78, wall: 0xc98d62, high: 0.6, wide: 0.8, floor: 3.9 });
    const f = l.sub(24, 44);
    f.box(-18, 18, 7, 8.2, 0, 11, 0xf0e7d6); for (const x of [-16, -5.4, 5.4, 16]) f.column(x, 9.4, 0.5, 0, 7, 0xf0e7d6);
    l.trees([[-70, 56], [-52, 58], [-30, 58], [52, 56], [70, 55], [88, 54]], 'palm', 1.5);
  })();
}

/** Pondok Indah Mall 1: low, cream, with a glazed barrel along its street. */
export function pim(l: Land): void {
  const r = l.ring();
  podium(l, r, 18, { wall: 0xdccfb6, band: 0xf3ecdc, bands: [9.6, 16.8], slits: 0 });
  const barrel = (x: number, n = 10): V3[] => range(n + 1).map((i): V3 => { const a = (i / n) * Math.PI; return [x, 18 + Math.sin(a) * 6.4, -14 + Math.cos(a) * 11]; });
  l.sweep([barrel(100), barrel(-100)], 0x8fb0ba); for (const x of spread(-100, 100, 26)) l.line(barrel(x).map(([a, y, z]): V3 => [a, y + 0.05, z]), 0.14, WHITE, 5);
  const f = l.sub(0, 44);
  for (const x of [-96, -52, -8, 36, 80]) { f.box(x - 7, x + 7, 0, 22, -3, 2, 0xcf9f72); f.sub(x - 5, 2).curtain(10, 6, 20, { floor: 4.6, bay: 2.5, glass: 0x4f7280 }); f.gable(x - 7.4, x + 7.4, -3, 2.2, 22, 3.6, 0x9d6b4c, { alongZ: true, wall: 0xcf9f72, key: 'trim' }); }
  for (const [i, x] of [-74, -30, 14, 58].entries()) billboard(f, x, 10.6, 13, 5.6, 0.7, i);
  l.trees(spread(-110, 104, 12).map((x): P => [x, 60]), 'palm', 1.5);
}
/** Pondok Indah Mall 2: the crescent across the road. */
export function pim2(l: Land): void {
  podium(l, l.ring(), 19, { wall: 0xe5dfd2, band: WHITE, bands: [10, 17.8], slits: 7, glass: 0x4d7380 });
  l.lathe(6, 56, [[15, 0], [15, 21], [16.4, 21], [16.4, 22.6]], 0x5b8390, { seg: 40 }); for (const i of range(24)) l.sub(6, 56, (i / 24) * Math.PI * 2).box(-0.18, 0.18, 0, 21.4, 14.8, 15.5, WHITE); l.dome(6, 56, 22.6, 15.6, 0x9dbac2, 5);
  for (const [i, x] of [-72, -46, 62, 92].entries()) billboard(l.sub(0, 52), x, 8, 13, 7, 1, i + 2);
}
/** Pondok Indah Mall 3: rounded glass and white bands, leaves climbing the front. */
export function pim3(l: Land): void {
  const r = l.ring();
  l.prism(r, 0, 24, 0xcfd3d0, 'trim', 0xaeb2ad);
  l.walls(r, (w, n) => { w.curtain(n, 0.4, 22.6, { floor: 5.6, bay: 3.6, glass: 0x4c7079, high: 0.84 }); for (const y of [5.6, 11.2, 16.8, 22.6]) { w.box(-0.4, n + 0.4, y - 0.5, y + 0.9, -0.4, 1.7, WHITE); if (y < 20) w.box(0, n, y + 0.9, y + 1.5, 0.7, 1.5, 0x5c8a4a); } }, 0.6);
  for (const z of [-60, 10, 66]) { l.lathe(0, z, [[14, 24], [14, 25.6]], WHITE, { seg: 32 }); l.dome(0, z, 25.6, 13.6, 0x9dbac2, 5); }
}

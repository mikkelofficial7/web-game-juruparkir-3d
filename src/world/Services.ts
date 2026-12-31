// Everyday services, each with a building of its own kind: bank, clinic, pharmacy, post
// office, library, supermarket, car dealer, sports hall, warehouse, electricity
// substation, pumping station and storage tank. Which one a building is comes from its
// tags on the map (`serviceOf` in geo/Services).

import type { Service } from '../geo/types';
import type { Kit } from './Kit';
import { rgb, shade, type MeshBatch, type RGB } from './MeshBatch';
import { patternUV } from './PatternArt';
import { serviceRatio, serviceUV, type ServiceKey } from './ServiceArt';
import type { Site } from './Site';
import type { WallPen } from './Walls';

type V3 = [number, number, number];
const WHITE: RGB = [1, 1, 1], STEEL = 0x9aa1a4, GLASS = rgb(0x38505a);

/** A board of these at most `wide` by `high`, its middle at (x, y); returns its half width. */
function board(s: Site, k: Kit, key: ServiceKey, x: number, y: number, z: number, wide: number, high: number): number {
  const w = Math.min(wide, high * serviceRatio(key)), h = w / serviceRatio(key);
  k.box(s.out('trim'), x - w / 2 - 0.05, x + w / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05, z, z + 0.08, STEEL);
  k.panel(s.out('services'), x - w / 2, x + w / 2, y - h / 2, y + h / 2, z + 0.088, WHITE, serviceUV(key));
  return w / 2;
}
/** The board on two posts by the way in. */
function post(s: Site, key: ServiceKey, x: number, z: number, high = 0.6): void {
  const w = (high * serviceRatio(key)) / 2, k = s.settle(x, z, w + 0.2, 0.3);
  if (!k) return;
  for (const e of [-1, 1]) k.tube(s.out('trim'), [e * w * 0.8, 0, 0], [e * w * 0.8, 2.1 + high, 0], 0.05, 0x6b7175, 8);
  k.box(s.out('trim'), -w - 0.08, w + 0.08, 2.02, 2.18 + high, -0.07, 0.07, 0x3a3f43);
  board(s, k, key, 0, 2.1 + high / 2, 0.07, w * 2, high);
  s.solid(k, -w * 0.8 - 0.1, w * 0.8 + 0.1, -0.1, 0.1, 2.6);
}

interface Front {
  wall: number; band: number; frame: number; sign: ServiceKey;
  /** Behind the glass: a lit lobby, or shelves of goods. */
  inside?: 'glassDoor' | 'goods' | 'shelves';
  /** Canopy over the door instead of a flat band. */
  porch?: boolean;
  roof?: number;
}
/** A shopfront or office front: glass along the ground floor, a coloured band with the board, windows above. */
function front(s: Site, f: Front): { half: number; high: number; out: number } | null {
  const { b, k, L, floor } = s, wall = rgb(b.colour ?? f.wall), band = rgb(f.band), at = s.walls.indexOf(s.front!), high = Math.min(3.4, floor * 0.95), t = s.out('trim');
  s.pens().forEach((pen, i) => s.facade(pen, { wall, foot: shade(wall, 0.7), frame: rgb(f.frame), glass: GLASS, kind: 4, bay: 3.3, from: i === at ? 1 : 0, belt: [0.14, 0.12, 0.16, band] }));
  if (f.roof !== undefined && s.boxy && s.box.hw < 10) s.tiled(rgb(b.roofColour ?? f.roof), rgb(f.frame));
  else s.flat(wall, band, 0.8, s.area > 150 ? 3 : 1);
  if (!s.front) return null;
  const half = L / 2 - 0.3, n = Math.max(1, Math.round((half * 2) / 3)), door = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const x0 = -half + (2 * half * i) / n, x1 = -half + (2 * half * (i + 1)) / n;
    if (i !== door && f.inside === 'shelves') k.panel(s.out('shelves'), x0, x1, 0.05, high - 0.7, 0.04, WHITE, [0, 0, 1, 0, 1, 1, 0, 1]);
    else s.picture(i === door || f.inside !== 'goods' ? 'glassDoor' : 'goods', x0, x1, 0.05, high - 0.7, 0.04);
    k.box(t, x0 - 0.06, x0 + 0.06, 0, high - 0.7, 0, 0.12, rgb(f.frame));
  }
  k.box(t, half - 0.06, half + 0.06, 0, high - 0.7, 0, 0.12, rgb(f.frame));
  const dx = -half + (2 * half * (door + 0.5)) / n;
  let out = 0.35;
  if (f.porch) out = s.porch(Math.max(-L / 2 + 0.1, dx - 2.6), Math.min(L / 2 - 0.1, dx + 2.6), high - 0.6, high - 0.35, band, wall, 3.4);
  else { k.box(t, -L / 2, L / 2, high - 0.7, high + 0.35, 0, out, band); s.glow(-half, half, 1.5); s.keep(dx, 1.6, 1.4, 1.6); }
  board(s, k, f.sign, f.porch ? dx : 0, f.porch ? high + 0.35 : high - 0.17, f.porch ? 0.1 : out, Math.min(L * 0.86, 7), f.porch ? 0.85 : 0.82);
  // Ramp and mat at the door.
  k.box(t, dx - 1, dx + 1, 0, 0.05, 0, 1.1, 0x5c6063);
  return { half, high, out };
}

/** A cash machine in its glass cabin. */
export function cashCabin(k: Kit, out: Site['out']): void {
  const t = out('trim');
  k.box(t, -0.85, 0.85, 0, 0.12, -0.75, 0.8, 0xb9b6ad);
  k.box(t, -0.8, 0.8, 0.12, 2.3, -0.75, -0.68, 0x1766bd);
  for (const x of [-0.8, 0.76]) k.box(out('glass'), x, x + 0.04, 0.12, 2.3, -0.7, 0.75, 0x9fb8c2);
  k.box(t, -0.9, 0.9, 2.3, 2.85, -0.8, 0.85, 0x1766bd);
  k.panel(out('services'), -0.86, 0.86, 2.42, 2.42 + 1.72 / serviceRatio('atm'), 0.86, WHITE, serviceUV('atm'));
  k.box(t, -0.38, 0.38, 0.12, 1.75, -0.68, -0.15, 0xdfe4e6);
  k.box(out('lamp'), -0.22, 0.22, 1.2, 1.5, -0.15, -0.14, 0x7fc4ff);
  k.box(t, -0.24, 0.24, 0.92, 1.02, -0.15, 0.02, 0x2b3035);
  k.box(out('lamp'), -0.5, 0.5, 2.27, 2.3, -0.3, 0.3, 0xf4f8ff);
}

function bank(s: Site): void {
  const f = front(s, { wall: 0xe9ecee, band: 0x123f7a, frame: 0x2e3a46, sign: s.L > 9 ? 'bankCo' : 'bank', porch: s.L > 9 });
  if (!f) return;
  // Tall stone piers either side, the mark of a bank hall.
  if (s.L > 9) for (const e of [-1, 1]) s.k.box(s.out('trim'), e * (s.L / 2 - 0.45) - 0.4, e * (s.L / 2 - 0.45) + 0.4, 0, s.h + 0.4, 0, 0.35, 0xb9b2a4);
  const c = s.settle(f.half - 1, 1.2, 0.9, 0.85, 6);
  if (c) { cashCabin(c, s.out); s.solid(c, -0.85, 0.85, -0.75, 0.75, 2.85); }
  if (s.area > 200) s.flag(-f.half, 5);
}

function clinic(s: Site): void {
  const name = s.b.name, sign: ServiceKey = /pus?kes/i.test(name) ? 'puskesmas' : /\b(dr|drg|dokter)\b/i.test(name) || s.area < 60 ? 'dokter' : 'klinik', health = sign === 'puskesmas';
  const f = front(s, { wall: 0xf4f7f5, band: health ? 0x0c8f4f : sign === 'dokter' ? 0x1d6fa3 : 0x3fa58a, frame: 0xf4f6f6, sign, porch: true, roof: health ? 0x3f7d4f : undefined });
  if (!f) return;
  // The cross, high on the wall, where there is a floor above.
  if (s.b.levels > 1) for (const [a, c] of [[0.75, 0.25], [0.25, 0.75]]) s.k.box(s.out('lamp'), f.half - 1 - a, f.half - 1 + a, s.h - 1.3 - c, s.h - 1.3 + c, 0.05, 0.16, 0xd8262e);
  // Seats for those who wait.
  const q = s.settle(-f.half + 1, 1.2, 0.95, 0.3, 5);
  if (q) { const t = s.out('trim'); for (let i = 0; i < 3; i++) { q.box(t, -0.9 + i * 0.6, -0.36 + i * 0.6, 0.4, 0.45, -0.2, 0.22, 0x2f7fb0); q.box(t, -0.9 + i * 0.6, -0.36 + i * 0.6, 0.5, 0.85, -0.26, -0.21, 0x2f7fb0); } q.box(t, -0.9, 0.86, 0.34, 0.4, -0.03, 0.03, STEEL); for (const x of [-0.7, 0.66]) q.box(t, x, x + 0.05, 0, 0.36, -0.2, 0.2, STEEL); s.solid(q, -0.9, 0.9, -0.25, 0.25, 0.5); }
  if (health) { s.flag(f.half, 5); post(s, 'puskesmas', -f.half - 1, 5); }
}

function pharmacy(s: Site): void {
  const f = front(s, { wall: 0xf2f5f1, band: 0x0c8f4f, frame: 0xf2f4f3, sign: 'apotek', inside: 'shelves' });
  if (!f) return;
  // A cross on a bracket, seen from along the street.
  const k = s.k, x = f.half - 0.2, y = f.high + 1, t = s.out('lamp');
  k.box(s.out('trim'), x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0, 1, STEEL);
  k.box(t, x - 0.06, x + 0.06, y - 0.42, y + 0.42, 0.55, 0.83, 0x2fd07a);
  k.box(t, x - 0.06, x + 0.06, y - 0.14, y + 0.14, 0.27, 1.11, 0x2fd07a);
}

function postOffice(s: Site): void {
  const f = front(s, { wall: 0xf3f1ea, band: 0xee6b1f, frame: 0x1f3f77, sign: 'pos', porch: s.L > 7, roof: 0x9a5238 });
  if (!f) return;
  const q = s.settle(f.half - 0.6, 1.1, 0.35, 0.3, 6), t = s.out('trim');
  if (q) {
    q.box(t, -0.1, 0.1, 0, 0.75, -0.1, 0.1, 0x3a3f43);
    q.box(t, -0.32, 0.32, 0.7, 1.45, -0.24, 0.24, 0xee6b1f);
    q.tube(t, [-0.32, 1.45, 0], [0.32, 1.45, 0], 0.24, 0xee6b1f, 14, 0.24, true);
    q.box(t, -0.2, 0.2, 1.28, 1.34, 0.24, 0.26, 0x17191c);
    s.solid(q, -0.35, 0.35, -0.28, 0.28, 1.7);
  }
  s.flag(-f.half, 5);
}

function library(s: Site): void {
  const f = front(s, { wall: 0xefe6d2, band: 0x23405f, frame: 0x5a4632, sign: 'perpus', porch: true, roof: 0x7a4536 });
  if (!f) return;
  for (let x = -f.half; x <= f.half + 0.01; x += (2 * f.half) / Math.max(2, Math.round(f.half / 1.6))) s.k.tube(s.out('trim'), [x, 0, 0.16], [x, s.h - 0.1, 0.16], 0.17, 0xf6efe0, 12);
  s.flag(f.half, 6);
}

function supermarket(s: Site): void {
  const f = front(s, { wall: 0xf4f1ea, band: 0xc4161c, frame: 0xe9ebec, sign: 'swalayan', inside: 'goods' });
  if (!f) return;
  const { k, L } = s, t = s.out('trim');
  if (s.h > f.high + 1.8) { k.box(t, -L * 0.42, L * 0.42, f.high + 0.7, f.high + 1.6, 0, 0.12, 0xf3c21d); board(s, k, 'segar', 0, f.high + 1.15, 0.12, L * 0.8, 0.8); }
  // A row of trolleys pushed into each other.
  const q = s.settle(f.half - 1.2, 1.5, 1.1, 0.35, 7);
  if (q) {
    for (let i = 0; i < 5; i++) {
      const x = -0.9 + i * 0.3;
      for (const z of [-0.26, 0.26]) { q.tube(t, [x, 0.12, z], [x + 0.75, 0.2, z], 0.014, STEEL, 5); q.tube(t, [x, 0.95, z], [x + 0.8, 0.72, z * 0.8], 0.014, STEEL, 5); q.tube(t, [x, 0.12, z], [x, 0.98, z], 0.014, STEEL, 5); }
      q.box(t, x + 0.08, x + 0.76, 0.42, 0.45, -0.22, 0.22, 0xb4babd);
      q.tube(t, [x, 0.98, -0.27], [x, 0.98, 0.27], 0.022, 0xc4161c, 6);
    }
    s.solid(q, -1, 1.1, -0.3, 0.3, 1);
  }
}

function dealer(s: Site): void {
  const f = front(s, { wall: 0xe6e9eb, band: 0x16181b, frame: 0x24282c, sign: /motor/i.test(s.b.name) ? 'motor' : 'dealer' });
  if (!f) return;
  const t = s.out('trim');
  // Flags along the forecourt.
  for (const x of [-f.half, 0, f.half]) {
    const q = s.settle(x, 6, 0.3, 0.3, 5);
    if (!q) continue;
    q.tube(t, [0, 0, 0], [0, 4.6, 0], 0.035, 0xd6dadc, 7);
    for (const [z, face] of [[0.01, 1], [-0.01, -1]]) t.quad(q.at(face > 0 ? 0.04 : 0.8, 1.9, z), q.at(face > 0 ? 0.8 : 0.04, 1.9, z), q.at(face > 0 ? 0.62 : 0.04, 4.5, z), q.at(face > 0 ? 0.04 : 0.62, 4.5, z), rgb(x ? 0xc4161c : 0x1d57a8));
    s.solid(q, -0.05, 0.05, -0.05, 0.05, 4);
  }
}

/** Corrugated sheet over part of a wall. */
function sheet(b: MeshBatch, pen: WallPen, y0: number, y1: number, col: RGB): void {
  const L = pen.w.len, n = L / 1.2;
  b.quad(pen.at(L, y0, 0.02), pen.at(0, y0, 0.02), pen.at(0, y1, 0.02), pen.at(L, y1, 0.02), col, [0, 0, n, 0, n, (y1 - y0) / 2.4, 0, (y1 - y0) / 2.4]);
}
/** A roof over the whole length: two slopes, or a barrel. */
function span(s: Site, rise: number, steps: number, col: RGB, under: RGB, over = 0.6): void {
  const { box, h } = s, m = s.out('metal'), t = s.out('trim'), hl = box.hl + over, hw = box.hw + over, n = (hl * 2) / 1.2;
  const P = (u: number, v: number, y: number): V3 => [box.cx + box.ux * u - box.uz * v, y, box.cz + box.uz * u + box.ux * v];
  const line = Array.from({ length: steps + 1 }, (_, i): [number, number] => { const a = i / steps; return [-hw + 2 * hw * a, h + 0.1 + (steps > 2 ? Math.sin(a * Math.PI) : 1 - Math.abs(a * 2 - 1)) * rise]; });
  for (let i = 0; i < steps; i++) {
    const [[v0, y0], [v1, y1]] = [line[i], line[i + 1]], d = Math.hypot(v1 - v0, y1 - y0) / 2.4;
    m.quad(P(hl, v0, y0), P(-hl, v0, y0), P(-hl, v1, y1), P(hl, v1, y1), shade(col, 1 - 0.1 * Math.abs((i + 0.5) / steps - 0.5)), [0, 0, n, 0, n, d, 0, d]);
    t.quad(P(-hl, v0, y0 - 0.06), P(hl, v0, y0 - 0.06), P(hl, v1, y1 - 0.06), P(-hl, v1, y1 - 0.06), shade(under, 0.6));
    // The end walls under it.
    for (const e of [-1, 1]) {
      const u = e * box.hl, a = P(u, Math.max(-box.hw, v0), h), b = P(u, Math.min(box.hw, v1), h), c = P(u, Math.min(box.hw, v1), y1), g = P(u, Math.max(-box.hw, v0), y0);
      if (e > 0) t.quad(b, a, g, c, under); else t.quad(a, b, c, g, under);
    }
  }
  for (const v of [-hw, hw]) t.tube(P(-hl, v, h + 0.06), P(hl, v, h + 0.06), 0.08, 0.08, 6, rgb(0x8f9598));
}

function warehouse(s: Site): void {
  const { b, k, L, h } = s, col = rgb(b.colour ?? [0xb9c3c8, 0x8fa9bb, 0xd2cbb8, 0xa7b59f][b.id % 4]), foot = rgb(0xb5b1a7), m = s.out('metal'), t = s.out('trim');
  for (const pen of s.pens()) {
    s.plain(pen, foot, 0, Math.min(h, 1.3));
    sheet(m, pen, Math.min(h, 1.3), h, col);
    // Light from a row of small panes under the eaves.
    if (pen.w.exposed && pen.w.len > 6 && h > 4.6) for (let u = 1.5; u < pen.w.len - 2.4; u += 4.2) { pen.panel(t, u - 0.06, u + 1.86, h - 1.46, h - 0.64, 0.03, rgb(0x565d61)); pen.panel(s.out('glass'), u, u + 1.8, h - 1.4, h - 0.7, 0.045, GLASS, undefined, undefined, 4.6); }
  }
  if (s.boxy) {
    span(s, Math.min(3.4, s.box.hw * 0.24), 2, rgb(b.roofColour ?? 0xa9b1b4), col);
    // Turning ventilators along the ridge.
    for (let u = -s.box.hl + 4; u < s.box.hl - 3 && s.area > 250; u += 9) { const y = h + 0.1 + Math.min(3.4, s.box.hw * 0.24), x = s.box.cx + s.box.ux * u, z = s.box.cz + s.box.uz * u; t.tube([x, y - 0.1, z], [x, y + 0.35, z], 0.28, 0.28, 10, rgb(0x9aa1a4)); t.ball(x, y + 0.5, z, 0.42, 0.34, 0.42, rgb(0xb9bfc2), 12, 6); }
  } else s.flat(col, foot, 0.5, 2);
  if (!s.front) return;
  // Roller doors with bumpers, a small door beside them, a lamp over each.
  const high = Math.min(4.4, h - 0.9), n = Math.max(1, Math.min(4, Math.floor((L - 1.6) / 5.4))), w = Math.min(4.2, (L - 1.6) / n - 0.8), gap = (L - 1.4) / n;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + 0.7 + gap * (i + 0.5);
    k.box(t, x - w / 2 - 0.16, x + w / 2 + 0.16, 0, high + 0.16, 0, 0.1, 0x4a5257);
    k.panel(s.out('patterns'), x - w / 2, x + w / 2, 0.04, high, 0.11, [0x5f8aa8, 0xb9bfc2, 0x7b9a78][(b.id + i) % 3], patternUV('rollDoor'));
    for (const e of [-1, 1]) { const q = k.at(x + e * (w / 2 + 0.35), 0, 0.3); if (s.clear(x + e * (w / 2 + 0.35), 0.6, 0.1)) { t.tube(q, [q[0], 1, q[2]], 0.09, 0.09, 8, rgb(0xf0b90f), true); } }
    k.box(s.out('lamp'), x - 0.2, x + 0.2, high + 0.42, high + 0.5, 0.1, 0.4, 0xfff1cf);
    s.keep(x, 4, w / 2, 4);
  }
  board(s, k, s.area > 1500 ? 'pabrik' : 'gudang', 0, Math.min(h - 0.35, high + 0.95), 0.06, Math.min(L * 0.7, 6), 0.7);
  // Pallets with boxes stacked beside the way in.
  const q = s.settle(L / 2, 2, 0.75, 0.6, 8);
  if (q) {
    for (let i = 0; i < 4; i++) q.box(t, -0.6, 0.6, i * 0.13, i * 0.13 + 0.03, -0.5, 0.5, 0xa9845a);
    for (const [x, z, y] of [[-0.3, -0.22, 0.45], [0.3, -0.22, 0.45], [-0.3, 0.25, 0.45], [0.3, 0.25, 0.45], [0, 0, 0.93]]) q.box(t, x - 0.27, x + 0.27, y, y + 0.46, z - 0.21, z + 0.21, 0xb98f5f);
    s.solid(q, -0.6, 0.6, -0.5, 0.5, 1.4);
  }
}

/** A transformer as stands in a substation: tank with cooling fins and three bushings. */
function transformer(k: Kit, t: MeshBatch): void {
  k.box(t, -1.3, 1.3, 0, 0.25, -0.9, 0.9, 0xb5b1a7);
  k.box(t, -0.9, 0.9, 0.25, 1.75, -0.45, 0.45, 0x7f8a8c);
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) k.box(t, -0.84 + i * 0.2, -0.79 + i * 0.2, 0.45, 1.6, e > 0 ? 0.45 : -0.75, e > 0 ? 0.75 : -0.45, 0x6f7a7c);
  k.tube(t, [-0.6, 2.25, 0], [0.6, 2.25, 0], 0.2, 0x7f8a8c, 12, 0.2, true);
  for (const x of [-0.55, 0, 0.55]) {
    for (let i = 0; i < 4; i++) k.tube(t, [x, 1.75 + i * 0.16, 0.28], [x, 1.85 + i * 0.16, 0.28], 0.11, 0x7a4a34, 8, 0.07);
    k.tube(t, [x, 2.4, 0.28], [x, 2.65, 0.28], 0.02, 0xc9a24a, 5);
  }
}
function substation(s: Site): void {
  const { k, L, h } = s, t = s.out('trim'), pat = s.out('patterns'), wall = rgb(s.b.colour ?? 0xd9d4c4), at = s.walls.indexOf(s.front!);
  s.pens().forEach((pen, i) => {
    s.plain(pen, wall, 0, h, rgb(0x6f7274));
    // Ventilation louvres high on every side.
    if (pen.w.exposed && i !== at && pen.w.len > 2.4) for (let u = 0.7; u < pen.w.len - 1.6; u += 2.6) pen.panel(pat, u, u + 1.3, h - 1.25, h - 0.45, 0.03, rgb(0xa9b0b2), patternUV('louvre'));
  });
  s.flat(rgb(0xcfcabc), rgb(0xa9a598), 0.35, 0);
  if (!s.front) return;
  const high = Math.min(2.5, h - 0.7), n = Math.max(1, Math.min(4, Math.floor(L / 2.5)));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (L * (i + 0.5)) / n, w = Math.min(1.8, L / n - 0.5) / 2;
    k.box(t, x - w - 0.08, x + w + 0.08, 0, high + 0.08, 0, 0.05, 0x3f4649);
    for (const e of [-1, 1]) k.panel(pat, e > 0 ? x + 0.02 : x - w, e > 0 ? x + w : x - 0.02, 0.05, high, 0.06, rgb(0x4d7f8f), patternUV('louvre'));
  }
  board(s, k, 'gardu', 0, Math.min(h - 0.3, high + 0.38), 0.06, Math.min(L * 0.8, 3.6), 0.42);
  board(s, k, 'awas', -L / 2 + L / (2 * n), 1.5, 0.07, Math.min(1.4, L * 0.4), 0.16);
  const q = s.settle(L / 2 + 1, 2.4, 1.5, 1.1, 9);
  if (!q || s.area < 40) return;
  transformer(q, t);
  // Behind a fence of its own.
  for (const [x0, x1, z0, z1] of [[-1.5, 1.5, 1.1, 1.1], [-1.5, 1.5, -1.1, -1.1], [-1.5, -1.5, -1.1, 1.1], [1.5, 1.5, -1.1, 1.1]]) {
    const d = Math.hypot(x1 - x0, z1 - z0), m = Math.round(d / 0.24);
    for (let i = 0; i <= m; i++) { const x = x0 + ((x1 - x0) * i) / m, z = z0 + ((z1 - z0) * i) / m; q.tube(t, [x, 0, z], [x, 1.9, z], i % 6 ? 0.012 : 0.03, 0x4d5558, 4); }
    for (const y of [0.25, 1.75]) q.tube(t, [x0, y, z0], [x1, y, z1], 0.02, 0x4d5558, 4);
  }
  s.solid(q, -1.5, 1.5, -1.1, 1.1, 2);
}

function pumpHouse(s: Site): void {
  const { k, L, h } = s, t = s.out('trim'), wall = rgb(s.b.colour ?? 0xe3e6e4), blue = 0x1766bd;
  for (const pen of s.pens()) s.facade(pen, { wall, foot: rgb(blue), frame: rgb(0x4d5558), glass: GLASS, bay: 3.6, sill: 1.4, head: 0.9, pier: [0.2, 0.16, rgb(0xcfd4d3)] });
  s.flat(wall, rgb(blue), 0.6, 1);
  if (!s.front) return;
  const high = Math.min(3, h - 0.9);
  k.panel(s.out('patterns'), -1.5, 1.5, 0.04, high, 0.18, 0x7f9fb5, patternUV('rollDoor'));
  board(s, k, 'pompa', 0, Math.min(h - 0.3, high + 0.45), 0.18, Math.min(L * 0.7, 4.4), 0.6);
  // Outlet pipes with their valves.
  for (const x of [-L / 2 + 1, L / 2 - 1]) {
    if (Math.abs(x) < 2.4 || !s.clear(x, 1, 0.4)) continue;
    k.tube(t, [x, 0.75, 0], [x, 0.75, 1], 0.24, blue, 12);
    k.tube(t, [x, 0.98, 1], [x, -0.05, 1], 0.24, blue, 12, 0.24, true);
    k.tube(t, [x, 0.75, 0.42], [x, 0.75, 0.5], 0.34, 0x3a4a5a, 12, 0.34, true);
    k.tube(t, [x, 0.95, 0.46], [x, 1.35, 0.46], 0.03, STEEL, 6);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = a + Math.PI / 4; k.tube(t, [x + Math.cos(a) * 0.18, 1.35, 0.46 + Math.sin(a) * 0.18], [x + Math.cos(c) * 0.18, 1.35, 0.46 + Math.sin(c) * 0.18], 0.018, 0xc4161c, 4); }
    s.solid(k, x - 0.3, x + 0.3, 0, 1.25, 1);
  }
}

/** A storage tank: welded steel plates, a stair winding up, a railing round the roof. */
function tank(s: Site): void {
  const { box, h } = s, t = s.out('trim'), r = Math.min(box.hl, box.hw), n = 28, col = rgb(s.b.colour ?? 0xe6e9e8);
  const P = (a: number, d: number, y: number): V3 => [box.cx + Math.cos(a) * d, y, box.cz + Math.sin(a) * d];
  t.tube([box.cx, 0, box.cz], [box.cx, 0.25, box.cz], r + 0.25, r + 0.25, n, rgb(0xb5b1a7), true);
  for (let y = 0.25, i = 0; y < h - 0.01; i++) { const y1 = Math.min(h, y + 1.8); t.tube([box.cx, y, box.cz], [box.cx, y1, box.cz], r, r, n, shade(col, i % 2 ? 0.97 : 1)); t.tube([box.cx, y1 - 0.03, box.cz], [box.cx, y1, box.cz], r + 0.02, r + 0.02, n, shade(col, 0.72)); y = y1; }
  t.tube([box.cx, h, box.cz], [box.cx, h + r * 0.16, box.cz], r, 0.3, n, shade(col, 0.95), true);
  if (h > 4) t.tube([box.cx, h * 0.62, box.cz], [box.cx, h * 0.62 + 0.7, box.cz], r + 0.015, r + 0.015, n, rgb([0x1766bd, 0xc4161c, 0x0c8f4f][s.b.id % 3]));
  const steps = Math.max(8, Math.round(h / 0.24)), turn = Math.min(Math.PI * 1.6, (h * 1.3) / r);
  for (let i = 0; i < steps; i++) {
    const a = (turn * i) / steps, y = 0.25 + (h * i) / steps, m = P(a, r + 0.4, y);
    t.box(m[0], y, m[2], 0.72, 0.05, 0.3, rgb(STEEL), -a, { bottom: true });
    if (i % 3 === 0) t.tube(P(a, r + 0.75, y), P(a, r + 0.75, y + 1), 0.018, 0.018, 4, rgb(0xe0b02c));
    if (i) t.tube(P((turn * (i - 1)) / steps, r + 0.75, y + 1 - h / steps), P(a, r + 0.75, y + 1), 0.022, 0.022, 4, rgb(0xe0b02c));
  }
  const m = Math.max(12, Math.round(r * 2.4));
  for (let i = 0; i < m; i++) { const [a, c] = [(i * 2 * Math.PI) / m, ((i + 1) * 2 * Math.PI) / m]; t.tube(P(a, r - 0.1, h), P(a, r - 0.1, h + 1), 0.02, 0.02, 4, rgb(0xe0b02c)); for (const y of [0.5, 1]) t.tube(P(a, r - 0.1, h + y), P(c, r - 0.1, h + y), 0.018, 0.018, 4, rgb(0xe0b02c)); }
}

function sportsHall(s: Site): void {
  const { b, k, L, h } = s, t = s.out('trim'), wall = rgb(b.colour ?? 0xe9ebe8), blue = rgb(0x0f5aa5), at = s.walls.indexOf(s.front!);
  s.pens().forEach((pen, i) => {
    s.plain(pen, wall, 0, h, blue);
    if (!pen.w.exposed || pen.w.len < 4) return;
    const n = Math.max(1, Math.round(pen.w.len / 5)), w = pen.w.len / n;
    for (let j = 0; j < n; j++) if (h > 4.4) { pen.panel(t, j * w + 0.6, (j + 1) * w - 0.6, h - 1.7, h - 0.6, 0.03, blue); pen.panel(s.out('glass'), j * w + 0.7, (j + 1) * w - 0.7, h - 1.6, h - 0.7, 0.05, GLASS, undefined, undefined, 4.4); }
    for (let j = 0; j <= n; j++) pen.box(t, Math.max(0, j * w - 0.25), Math.min(pen.w.len, j * w + 0.25), 0, h, 0, 0.45, i === at ? rgb(0xf2f3f1) : shade(wall, 0.92));
  });
  if (s.boxy) span(s, Math.min(5, s.box.hw * 0.36), 10, rgb(b.roofColour ?? 0x3f7fb5), wall, 0.8);
  else s.flat(wall, blue, 0.7, 3);
  if (!s.front) return;
  const half = Math.min(4, L * 0.3), high = Math.min(3.2, h - 1);
  s.picture('glassDoor', -half + 0.4, half - 0.4, 0.05, high - 0.4, 0.47);
  s.porch(-half, half, high - 0.3, high, blue, rgb(0xf2f3f1), 4);
  board(s, k, 'gor', 0, high + 0.55, 0.47, Math.min(L * 0.7, 7), 0.75);
  s.flag(half + 1.5, 6);
}

export const SERVICE: Record<Service, (s: Site) => void> = {
  bank, clinic, pharmacy, post: postOffice, library, supermarket, dealer, warehouse, substation, pump: pumpHouse, tank, sports: sportsHall,
};

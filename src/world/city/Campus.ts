// Universities, schools and police headquarters: rows of classrooms or offices
// on the real blocks of each campus, in its own colours.

import { arch, range, spread } from '../landmarks/Land';
import { school as galleries, schoolBoard } from '../Civic';
import type { SignKey } from '../SignArt';
import type { Site } from '../Site';
import { DARK, doorway, inset, middle, plant, plot, rect, shrink, STONE, WHITE, type Plot } from './Plot';

function tiles(p: Plot, h: number, col: number, over: number, rise: number): void {
  const [x0, x1, z0, z1] = p.core, k = Math.min(x1 - x0, z1 - z0) * rise;
  p.l.hip(x0, x1, z0, z1, h, k, col, over);
}

export function campus(s: Site): void {
  const { look } = s.b, st = look!.style;
  if (st === 'galeri' && s.area < 1500 && s.b.levels < 6) return galleries(s);
  const p = plot(s), { l, ring, h } = p, uni = look!.kind === 'university', wall = look!.wall ?? 0xe9e6dc, trim = look!.trim ?? 0x3f7fae, glass = look!.glass ?? 0x46606a, roof = look!.roof ?? 0x964a36;
  const n = Math.max(1, Math.round(h / 4)), f = h / n, old = st === 'kolonial' || st === 'klasik', brick = st === 'bata' || st === 'kampus' || st === 'tropis';
  l.prism(ring, 0, h, wall, brick || st === 'kaca' ? 'trim' : 'plaster', 0xb2b0a8, 'trim');
  l.walls(ring, (w, len, i) => {
    const k = Math.max(1, Math.round(len / (old ? 3.4 : 4))), b = len / k;
    w.box(-0.05, len + 0.05, 0, 0.7, 0, 0.12, old ? STONE : DARK);
    if (st === 'kaca') { w.curtain(len, 0.6, h - 0.8, { floor: f, bay: 2.6, glass, high: 0.92, fin: 0.2, finCol: WHITE }); for (const j of range(n + 1)) w.box(-0.1, len + 0.1, j * f - 0.3, j * f + 0.3, 0, 0.45, wall); if (i % 2 === 0 && len > 9) w.box(len * 0.08, len * 0.08 + 2.4, 0, h + 1.6, 0, 0.9, trim); }
    else for (const j of range(n)) for (const q of range(k)) {
      const [m, y] = [(q + 0.5) * b, j * f];
      if (old) w.pane(j ? rectangle(m, 1.3, y + 0.8, y + f - 0.7) : arch(m, 1.4, y + 0.8, y + f - 1.4, 0.7), 0.06, glass, 2, trim, 0.13);
      else w.win(m, y + 1, b * (brick ? 0.56 : 0.78), f - 1.9, { glass, mark: 2, frame: brick ? trim : WHITE, sill: null, bars: 1 });
      // Concrete shades between the windows, painted in the colour of the school.
      if (st === 'slab') { w.box(q * b - 0.14, q * b + 0.14, y, y + f, 0, 0.85, wall); w.box(q * b + 0.1, (q + 1) * b - 0.1, y + f - 0.75, y + f - 0.6, 0, 0.85, wall); }
      if (st === 'modern' && (q * 7 + j * 3 + i) % 5 === 0) w.box(q * b + 0.05, q * b + b * 0.22, y + 0.7, y + f - 0.4, 0, 0.3, trim);
      if (st === 'galeri') w.box(m - b * 0.42, m + b * 0.42, y + f - 0.75, y + f - 0.63, 0, 0.75, trim);
    }
    if (st !== 'kaca') for (const j of range(n)) w.box(-0.1, len + 0.1, (j + 1) * f - 0.28, (j + 1) * f + 0.08, 0, st === 'slab' ? 0.95 : 0.3, j === n - 1 || st === 'slab' ? (old || brick ? wall : trim) : brick ? trim : wall);
    if (brick || old) for (const x of spread(0.3, len - 0.3, k + 1)) w.box(x - 0.24, x + 0.24, 0, h, 0, 0.26, brick ? trim : wall);
    if (st === 'modern' || st === 'slab' || st === 'bata' || st === 'kaca') w.box(-0.1, len + 0.1, h, h + 1, -0.3, 0.1, st === 'modern' ? trim : wall);
  }, 1.8);
  if (st === 'tropis') { tiles(p, h, roof, 2, 0.5); const [cx, cz] = middle(ring), a = Math.min(4, (p.core[1] - p.core[0]) * 0.16), up = Math.min(p.core[1] - p.core[0], p.core[3] - p.core[2]) * 0.5 + 1.2; l.prism(rect(cx - a, cx + a, cz - a, cz + a), h, h + up, trim); l.tier(cx, cz, a + 1, a + 1, h + up, 0.1, 0.1, h + up + a * 1.2, roof); }
  else if (st === 'kampus' || st === 'galeri' || old) tiles(p, h, roof, 0.9, 0.32);
  else plant(l, ring, h, 3);
  if (s.b.lead) {
    if (old && s.L > 10) { const a = Math.min(5, s.L * 0.2); l.box(-a, a, h - 0.2, h + 1.2, -1, 0.6, wall); l.pediment(-a - 0.3, a + 0.3, h + 1.2, a * 0.42, -1, 0.8, wall); }
    doorway(p, uni ? 'kampus' : schoolBoard(s.b), { half: Math.min(5, s.L * 0.24), high: Math.min(3.8, f), flag: true, col: old ? wall : trim });
    trees(p);
  }
  p.done();
}
const rectangle = (m: number, w: number, y0: number, y1: number): [number, number][] => [[m - w / 2, y0], [m + w / 2, y0], [m + w / 2, y1], [m - w / 2, y1]];

function trees({ l, s }: Plot): void {
  for (const x of spread(-s.L / 2, s.L / 2, Math.min(6, Math.round(s.L / 9)))) if (Math.abs(x) > 6 && s.clear(x, 6, 1.4)) l.trees([[x, 6]], 'treeRound', 1.2);
}

/** Police headquarters: cream offices with brown ribs, a heavy porch, the shield, and the mast. */
export function headquarters(s: Site): void {
  const p = plot(s), { l, ring, h, look } = p, wall = look.wall ?? 0xe2d8c2, trim = look.trim ?? 0x5a4030, glass = look.glass ?? 0x45565c, n = Math.max(1, Math.round(h / 4)), f = h / n;
  l.prism(ring, 0, h, wall, 'trim', 0xaeaca4);
  l.walls(ring, (w, len) => {
    const k = Math.max(1, Math.round(len / 3.6)), b = len / k;
    w.curtain(len, 0.7, h - 0.6, { floor: f, bay: b, glass, high: 0.6, wide: 0.9 });
    for (const j of range(n + 1)) w.box(-0.1, len + 0.1, Math.max(0, j * f - 0.5), j * f + 0.45, 0, 0.35, j === 0 ? trim : wall);
    for (const x of spread(0, len, k + 1)) w.box(x - 0.2, x + 0.2, 0, h + 0.4, 0, 0.7, trim);
    w.box(-0.4, len + 0.4, h - 0.1, h + 1.3, -0.4, 0.9, wall); w.box(-0.4, len + 0.4, h + 0.3, h + 0.6, 0.9, 0.95, trim);
  }, 1.8);
  if (h > 30) l.prism(shrink(ring, 0.55), h, h + 4, wall); plant(l, inset(ring, 1), h, 3);
  if (s.b.lead) {
    const [cx, cz] = middle(ring), y = h > 30 ? h + 4 : h; for (const i of range(4)) l.tube([cx, y + i * 3.5, cz], [cx, y + (i + 1) * 3.5, cz], 0.16, i % 2 ? WHITE : 0xc8302c);
    if (s.front) { s.board(l.k, 'emblem' as SignKey, 0, Math.min(h - 2, f * 2), 0.75, 2.6, 2.6); s.board(l.k, 'polisiBig', 0, f + 0.5, 0.75, s.L * 0.4, 1); }
    doorway(p, null, { half: Math.min(6, s.L * 0.3), high: Math.min(4.2, f), deep: 6, flag: true, col: trim }); s.monument('polisiBig', -9, 9, trim, 0.7);
  }
  p.done();
}

// Shopping centres and night life. Real footprint and height; the front of each
// follows the real one: panels, columns, ribs, louvres, kiosks or terraces.
// Advertising is colour only, names are the kind of place: never a real brand.

import { arch, disc, range, spread, type Land, type P } from '../landmarks/Land';
import type { SignKey } from '../SignArt';
import type { Site } from '../Site';
import { placeUV } from '../PlaceArt';
import { DARK, doorway, inset, plant, plot, rect, STEEL, WHITE, type Plot } from './Plot';

const POSTER: SignKey[] = ['poster1', 'poster2', 'poster3', 'poster4'];

function poster(p: Plot, w: Land, x: number, y: number, h: number, i: number, z = 0.5): void {
  const a = h / 2.4;
  w.box(x - a - 0.15, x + a + 0.15, y - 0.15, y + h + 0.15, 0, z, DARK);
  w.k.panel(p.s.out('places'), x - a, x + a, y, y + h, z + 0.03, 0xffffff, placeUV(POSTER[i % 4]));
}

export function mall(s: Site): void {
  const p = plot(s), { l, ring, look, h } = p, wall = look.wall ?? 0xe8e0d0, trim = look.trim ?? 0xc97a35, glass = look.glass ?? 0x48626c;
  const g = Math.min(6, h * 0.34), top = h - 1.2, st = look.style;
  l.prism(ring, 0, top, wall, 'trim', 0xb2b1ab);
  l.walls(ring, (w, n, i) => {
    // Shops along the street, under a ledge.
    if (n > 3) w.curtain(n, 0.25, g - 0.7, { floor: g, bay: 4.4, glass: 0x5a747c, high: 0.94, fin: 0.2, finCol: trim });
    w.box(-0.2, n + 0.2, g - 0.6, g + 0.35, -0.2, 1.5, st === 'classic' ? wall : trim);
    w.box(-0.1, n + 0.1, top - 0.9, h, -0.4, 0.5, st === 'classic' ? 0xf4efe3 : trim);
    if (n < 6) return;
    const k = Math.max(1, Math.round(n / 9)), b = n / k, y0 = g + 1, y1 = top - 1.6;
    if (y1 - y0 < 1.5) return;
    if (st === 'glass') { w.curtain(n, y0 - 0.5, y1 + 0.5, { floor: 4.6, bay: 3.2, glass, high: 0.95 }); for (const x of spread(0, n, k + 1)) w.box(x - 0.3, x + 0.3, g, top, 0, 0.8, trim); }
    if (st === 'louvre') for (let y = y0; y < y1; y += 0.95) w.box(0.2, n - 0.2, y, y + 0.32, 0, 0.55 + 0.35 * Math.sin(y * 0.8 + i), (Math.floor(y / 4) + i) % 3 ? wall : trim);
    if (st === 'wave') for (const [j, x] of spread(0.4, n - 0.4, Math.round(n / 1.5)).entries()) w.box(x - 0.16, x + 0.16, y0 - 0.4, y1 + 0.6, 0, 0.5 + 1.5 * (0.5 + 0.5 * Math.sin(j * 0.36 + i)), j % 9 ? wall : trim);
    if (st === 'screen') { w.curtain(n, y0, y1, { floor: y1 - y0, bay: b, glass, high: 1 }); const m = Math.round(n / 3); for (const j of range(m)) for (const q of range(Math.max(1, Math.round((y1 - y0) / 3)))) { const x = (j * n) / m, y = y0 + q * 3; for (const e of [0, 1]) w.tube([x + e * 3, y, 0.35], [x + 3 - e * 3, Math.min(y1, y + 3), 0.35], 0.09, trim, 0.09, 4); } }
    for (const j of range(k)) {
      const a = j * b, c = a + b, m = (a + c) / 2, alt = (i + j) % 3;
      if (st === 'panels') {
        if (alt === 1) { w.box(a + 0.15, c - 0.15, y0 - 0.5, h + 1.3, 0, 0.7, trim); for (let y = y0 + 1; y < h; y += 1.7) w.box(a + 0.15, c - 0.15, y, y + 0.06, 0.7, 0.73, DARK); }
        else if (alt === 2) w.sub(a, 0).curtain(b, y0, y1, { floor: 4.4, bay: 2.8, glass, high: 0.9 });
      }
      if (st === 'classic') {
        w.box(a - 0.5, a + 0.5, g, top - 0.9, 0, 0.7, 0xf4efe3); w.box(a - 0.75, a + 0.75, top - 1.9, top - 0.9, 0, 0.95, trim);
        const rise = Math.min(b * 0.3, 2.6); w.pane(arch(m, b * 0.6, y0, Math.max(y0 + 0.8, y1 - rise), rise, 12), 0.1, glass, 4, 0xf4efe3, 0.3);
      }
      if (st === 'trade') { w.sub(a, 0).grid(0, b, y0 - 0.4, y1, 3, Math.max(1, Math.round((y1 - y0) / 4.6)), { glass, mark: 4, frame: WHITE, h: 1.7, sill: null, bars: 0 }); w.box(a - 0.35, a + 0.35, g, h + 0.6, 0, 0.5, alt ? wall : trim); }
      if (st === 'garden') { for (let y = y0; y < y1; y += 4.8) { w.sub(a, 0).curtain(b, y, Math.min(y1, y + 3.4), { floor: 3.4, bay: 3, glass, high: 0.96 }); w.box(a, c, y - 0.5, y, 0, 2, wall); w.box(a + 0.3, c - 0.3, y, y + 0.65, 1.5, 1.95, trim); for (const x of spread(a + 0.8, c - 0.8, 7)) w.ball(x, y + 0.85, 1.7, 0.55, [0x4f7d3a, 0x5f8d44, 0x47733a][Math.round(x) % 3 < 0 ? 0 : Math.round(x) % 3], 0.42, 0.42, 7); } }
      if ((st === 'panels' && alt === 0) || (st === 'trade' && alt === 1) || (st === 'louvre' && alt === 2 && j % 2)) poster(p, w, m, y0 + 0.4, Math.min(y1 - y0 - 0.6, 8, b * 0.95), i + j + s.b.id, st === 'louvre' ? 1.05 : 0.55);
    }
  }, 0.8);
  plant(l, ring, top, 7);
  // Skylight over the atrium.
  const [x0, x1, z0, z1] = p.core, [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2], [a, b] = [(x1 - x0) * 0.26, (z1 - z0) * 0.2];
  l.prism(rect(cx - a, cx + a, cz - b, cz + b), top, top + 1.5, wall); l.tier(cx, cz, a, b, top + 1.5, a * 0.86, b * 0.1, top + 1.5 + Math.min(4, b * 0.6), 0x8fb0bc, 'trim');
  if (s.front && s.b.lead) portal(p, st, wall, trim, g);
  p.done();
}

/** The main entrance: a tall gate of glass, with the board over the doors. */
function portal(p: Plot, st: string, wall: number, trim: number, g: number): void {
  const { l, s, h } = p, half = Math.min(13, s.L * 0.3), top = h + 1.8;
  if (st === 'classic') {
    l.box(-half, half, 0, top, -2, 1.1, wall); l.pediment(-half - 0.6, half + 0.6, top, half * 0.32, -1.5, 1.6, 0xf4efe3);
    l.pane(arch(0, half * 1.1, g + 0.6, top - half * 0.55 - 1.4, half * 0.55, 18), 1.2, 0x55727d, 4, trim, 0.5);
    for (const x of [-0.92, -0.68, 0.68, 0.92]) l.column(x * half, 1.6, 0.55, 0, top - 0.3, 0xf4efe3);
  } else {
    l.box(-half, half, 0, top, -2, 0.9, st === 'garden' ? wall : WHITE);
    l.sub(-half + 0.9, 0.9).curtain(half * 2 - 1.8, g + 1.9, top - 1, { floor: 3.6, bay: 2.6, glass: 0x4f7382, high: 0.96 });
    for (const x of [-half - 0.6, half + 0.6]) l.box(x - 0.7, x + 0.7, 0, top + 1.6, -2, 1.5, trim);
    if (st === 'wave' || st === 'glass') l.sweep(range(13).map((i) => { const u = -1 + i / 6, y = top + 0.6 + 2.6 * Math.cos(u * 1.4); return [[u * (half + 3), y, 4], [u * (half + 3), y, -3], [u * (half + 3), y - 0.5, -3], [u * (half + 3), y - 0.5, 4]] as [number, number, number][]; }), trim);
  }
  s.board(l.k, 'mal', 0, g + 1.05, 1.15, half * 1.3, 1.5);
  doorway(p, 'mal', { half: Math.min(9, half), high: Math.min(4.6, g - 0.6), deep: 7 });
}

/** Bars and clubs: a dark front with lines of light; an open deck, or a house turned bar. */
export function club(s: Site): void {
  const p = plot(s), { l, ring, look, h, core: [x0, x1, z0, z1] } = p, wall = look.wall ?? 0x1c1c20, neon = look.trim ?? 0xe8b43a;
  const lamp = (w: Land, a: number, b: number, c: number, d: number, z = 0.3) => w.box(a, b, c, d, z - 0.06, z, neon, 'lamp');
  if (look.style === 'rumah') {
    l.prism(ring, 0, h * 0.62, wall, 'trim', 0x8d8a82);
    l.walls(ring, (w, n) => { if (n > 3) { w.grid(0.6, n - 0.6, 0.4, h * 0.6, Math.max(1, Math.round(n / 3)), h > 6.5 ? 2 : 1, { glass: 0xd8a860, frame: neon, sill: null }); lamp(w, 0, n, h * 0.6, h * 0.6 + 0.08, 0.2); } }, 1);
    l.hip(x0, x1, z0, z1, h * 0.62, h * 0.38, 0x5a4a40, 0.8);
  } else {
    const deck = look.style === 'teras', y1 = deck ? h * 0.66 : h;
    l.prism(ring, 0, y1, wall, 'trim', 0x3a3a3c);
    l.walls(ring, (w, n, i) => {
      w.box(-0.1, n + 0.1, y1 - 0.4, y1 + 0.7, -0.3, 0.3, wall);
      if (n < 3) return;
      if (deck) w.curtain(n, 0.3, y1 - 0.8, { floor: y1 / 2, bay: 2.6, glass: 0xc99650, high: 0.86, fin: 0.25, finCol: DARK });
      else for (const x of spread(0.6, n - 0.6, Math.max(2, Math.round(n / 1.4)))) w.box(x - 0.2, x + 0.2, 3.6, y1 - 0.6, 0, 0.2 + 0.3 * Math.abs(Math.sin(x * 0.9 + i)), 0x2b2b30);
      lamp(w, 0.2, n - 0.2, y1 - 0.2, y1 - 0.08); lamp(w, 0.2, n - 0.2, 3.3, 3.42);
      if (!deck) for (const j of range(Math.floor(n / 6))) { const x = 3 + j * 6; for (const [a, b] of [[x - 1.6, x - 1.5], [x + 1.5, x + 1.6]]) lamp(w, a, b, 4.2, y1 - 1.1, 0.6); lamp(w, x - 1.6, x + 1.6, y1 - 1.2, y1 - 1.1, 0.6); lamp(w, x - 1.6, x + 1.6, 4.2, 4.3, 0.6); }
    }, 1);
    if (deck) {
      // Upper deck under a light steel roof, strung with bulbs.
      l.rail(inset(ring, 0.3), y1 + 0.7, 0.6, STEEL, { closed: true, step: 1.4 });
      for (const x of [x0 + 0.8, x1 - 0.8]) for (const z of [z0 + 0.8, z1 - 0.8]) l.tube([x, y1, z], [x, h, z], 0.12, DARK);
      l.box(x0, x1, h, h + 0.3, z0, z1, 0x2d2d31);
      for (const z of spread(z0 + 1, z1 - 1, 4)) for (const x of spread(x0 + 1, x1 - 1, 9)) l.ball(x, h - 0.5 - 0.3 * Math.sin(x), z, 0.1, 0xffd890, 0.1, 0.1, 5, 'lamp');
      for (const x of spread(x0 + 2, x1 - 2, 4)) l.prop('table', x, (z0 + z1) / 2, 0);
    } else plant(l, ring, y1, 3, 0x55585a);
  }
  if (!s.front) return p.done();
  const half = Math.min(3.4, s.L * 0.3), top = Math.min(h * 0.6, 5.2);
  l.box(-half, half, 0, top, 0, 0.8, DARK); l.pane([[-half * 0.55, 0.05], [half * 0.55, 0.05], [half * 0.55, 2.7], [-half * 0.55, 2.7]], 0.84, 0xb98848, 4, neon, 0.12);
  // An emblem of light over the door instead of a name.
  l.plate(disc(0.9, 24).map(([x, y]): P => [x, y + top - 1.15]), 0.8, 0.9, neon, 'lamp', [disc(0.72, 24).map(([x, y]): P => [x, y + top - 1.15])]);
  for (const x of [-half - 0.5, half + 0.5]) { s.solid(l.k, x - 0.2, x + 0.2, 1.4, 1.8, 1); l.tube([x, 0, 1.6], [x, 1, 1.6], 0.06, 0xc9a24a); }
  s.glow(-half, half, 3); s.monument('kelab', -half - 3, 3.5, 0x17181c, 0.55);
  p.done();
}

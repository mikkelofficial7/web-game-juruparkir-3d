// Malls, restaurants, markets, offices, apartment towers and parking
// buildings. After Mal Kelapa Gading (orange and white panels, teal glass, a
// steel canopy hung from masts), Pasar Mandiri (cream, lime fins, blue tower),
// The Habibie Center (cream panels, dark ribbon windows), Nirvana Kemang (white
// balconies all the way up) and The Kensington (cream piers, stepped crown).

import { centroid, pointInPolygon, type P2 } from '../geo/geometry2d';
import { rgb, shade, type RGB } from './MeshBatch';
import { patternUV } from './PatternArt';
import { placeUV } from './PlaceArt';
import { pickFront } from './ShopArt';
import type { SignKey } from './SignArt';
import type { Site } from './Site';
import type { WallPen } from './Walls';

const WHITE = rgb(0xf4f3ee), STEEL = rgb(0xd9dcdd);

const ROOMS = ['store', 'coffee', 'resto', 'mart'] as const;

/** Shop windows along the ground floor with goods or a lit lobby behind them. */
function shops(s: Site, pen: WallPen, high: number, frame: RGB): void {
  const L = pen.w.len, n = Math.max(1, Math.round(L / 4.5)), w = L / n, t = s.out('trim');
  for (let i = 0; i < n; i++) {
    pen.panel(t, i * w + 0.2, (i + 1) * w - 0.2, 0.05, high, 0.02, frame);
    if (s.rnd() < 0.55) pen.panel(s.out('fronts'), i * w + 0.28, (i + 1) * w - 0.28, 0.08, high - 0.08, 0.035, WHITE, pickFront(ROOMS[(s.b.id + i) % 4], w - 0.56, high - 0.16, (s.b.id % 7) / 7).uv);
    else pen.panel(s.out('patternsLit'), i * w + 0.28, (i + 1) * w - 0.28, 0.08, high - 0.08, 0.035, WHITE, patternUV('glassDoor'));
  }
}

export function mall(s: Site): void {
  const { b, h, k, L, rnd } = s, t = s.out('trim'), glass = s.out('glass'), art = s.out('places');
  const white = rgb(b.colour ?? 0xf1ece2), orange = rgb([0xe2702c, 0xd9542f, 0xe39a2e][b.id % 3]), teal = rgb(0x1f8f93), g = Math.min(4.4, Math.max(3, s.floor));
  const posters: SignKey[] = ['poster1', 'poster2', 'poster3', 'poster4'];
  for (const pen of s.pens()) {
    s.plain(pen, white, 0, h);
    if (!pen.w.exposed || pen.w.len < 3) continue;
    const len = pen.w.len, n = Math.max(1, Math.round(len / 9)), w = len / n;
    shops(s, pen, g - 0.6, rgb(0x2c3033));
    pen.box(t, 0, len, g - 0.5, g, 0, 1.1, white);
    // Big blind panels above, white and orange turn about, with posters and bands of teal glass.
    for (let i = 0; i < n; i++) {
      const u0 = i * w, u1 = u0 + w, kind = (i + b.id) % 3;
      if (kind === 1) {
        pen.box(t, u0 + 0.1, u1 - 0.1, g + 0.1, h + 0.5, 0, 0.4, orange);
        for (let y = g + 1.4; y < h; y += 1.5) pen.box(t, u0 + 0.1, u1 - 0.1, y, y + 0.03, 0.4, 0.41, shade(orange, 0.7));
      } else if (kind === 2 && h > g + 2.5) {
        for (let y = g + 0.4; y < h - 1.2; y += s.floor) pen.panel(glass, u0 + 0.3, u1 - 0.3, y, Math.min(h - 0.5, y + s.floor - 0.35), 0.05, shade(teal, 0.6 + rnd() * 0.2), undefined, undefined, 4.05 + rnd() * 0.4);
      } else s.pattern(pen, 'cladding', u0 + 0.1, u1 - 0.1, g + 0.1, h - 0.1, 0.03, 4, white);
      if (kind !== 2 && h > g + 4.5 && rnd() < 0.75) {
        const ph = Math.min(h - g - 1.6, 5.5), pw = Math.min(ph / 1.2, w - 1.4), mid = (u0 + u1) / 2, y = g + 0.8, o = kind === 1 ? 0.44 : 0.07;
        pen.box(t, mid - pw / 2 - 0.12, mid + pw / 2 + 0.12, y - 0.12, y + pw * 1.2 + 0.12, 0, o + 0.05, rgb(0x33373a));
        pen.panel(art, mid - pw / 2, mid + pw / 2, y, y + pw * 1.2, o + 0.06, [1, 1, 1], placeUV(posters[Math.floor(rnd() * 4)]));
      }
    }
  }
  s.flat(white, orange, 1.2, 6);
  if (!s.front || !b.lead) return;
  // Glass hall over the doors, the name on top, a canopy hung from white masts.
  const half = Math.min(9, L * 0.3), top = h + 2.4;
  k.box(t, -half, half, g, top, -2, 1, white);
  k.box(t, -half - 0.6, -half, 0, top + 0.8, -2, 1.3, orange);
  k.box(t, half, half + 0.6, 0, top + 0.8, -2, 1.3, orange);
  const cols = Math.max(2, Math.round((half * 2) / 2.6)), rows = Math.max(1, Math.round((h - g) / 2.4)), y1 = top - 2.4;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = -half + 0.2 + ((half * 2 - 0.4) * i) / cols, c = a + (half * 2 - 0.4) / cols, y = g + 1.1 + ((y1 - g - 1.1) * j) / rows, e = y + (y1 - g - 1.1) / rows; if (e - y > 0.3) k.panel(glass, a + 0.04, c - 0.04, y + 0.04, e - 0.04, 1.03, shade(teal, 0.65 + rnd() * 0.25), undefined, 4.55 + rnd() * 0.4); }
  s.board(k, 'mal', 0, top - 1.2, 1, half * 1.7, 1.8);
  for (let i = 0; i < 4; i++) s.picture('glassDoor', -half * 0.6 + i * half * 0.3, -half * 0.6 + (i + 1) * half * 0.3, 0.05, Math.min(3, g - 0.7), 0.06);
  const d = s.reach(-half, half, 6, 2), o = d || 1.6, y = Math.min(3.9, g + 0.2);
  // The canopy tips up toward the street.
  t.quad(k.at(-half, y + 0.55, o), k.at(half, y + 0.55, o), k.at(half, y + 0.1, 0.6), k.at(-half, y + 0.1, 0.6), STEEL);
  t.quad(k.at(half, y + 0.45, o), k.at(-half, y + 0.45, o), k.at(-half, y, 0.6), k.at(half, y, 0.6), rgb(0xeceeee));
  k.box(t, -half, half, y + 0.35, y + 0.65, o - 0.05, o + 0.12, WHITE);
  for (let x = -half + 0.8; x < half; x += Math.max(2.4, half / 2.5)) { k.tube(t, [x, y + 0.55, o - 0.3], [x, y + 4.4, 1.05], 0.06, 0xf1f2f2, 6); k.box(s.out('lamp'), x - 0.3, x + 0.3, y + 0.2, y + 0.24, o * 0.55, o * 0.55 + 0.2, 0xfff1cf); }
  if (d > 3) for (const x of [-half * 0.55, half * 0.55]) { k.tube(t, [x, 0, d - 1.2], [x, y + 0.4, d - 1.2], 0.22, 0xf1f2f2, 14); s.solid(k, x - 0.22, x + 0.22, d - 1.42, d - 0.98, 4); }
  s.keep(0, o / 2 + 2, half, o / 2 + 2);
  s.glow(-half, half, o);
}

function menuOf(s: Site): SignKey {
  const n = [s.b.name, ...(s.b.tenants ?? [])].join(' ');
  if (/padang|minang|nasi kapau|uda\b/i.test(n)) return 'padang';
  if (/baks?o|mie|mi ayam|noodle/i.test(n)) return 'bakso';
  if (/lele|sea ?food|ikan|pecel/i.test(n)) return 'laut';
  if (/kopi|coffee|cafe|kafe|kupi/i.test(n)) return 'kopi';
  if (/ayam|chicken|burger|bebek/i.test(n)) return 'ayam';
  return 'resto';
}

/** Trade, then walls, awning and roof of the restaurant. */
const EATING: Partial<Record<SignKey, [number, number, number]>> = {
  padang: [0xf0dfa8, 0xb8252a, 0x8a4434], bakso: [0xf2ead2, 0xd9a21e, 0x8a4434], laut: [0xe6ecec, 0x2f63a8, 0x6d4a3c],
  kopi: [0x8c7a68, 0x2e2925, 0x3d3a38], ayam: [0xf4efe6, 0xc92a24, 0x7a4034], resto: [0xe9dcc2, 0x6b3a22, 0x7d4434],
};

export function restaurant(s: Site): void {
  const { b, h, k, L, floor } = s, key = menuOf(s), [w0, a0, r0] = EATING[key]!, t = s.out('trim'), art = s.out('places');
  const wall = rgb(b.colour ?? w0), accent = rgb(a0), wood = rgb(0x5d3d28), front = s.walls.indexOf(s.front!), g = Math.min(3.3, floor * 0.95);
  s.pens().forEach((pen, i) => s.facade(pen, { wall, foot: shade(wall, 0.62), frame: wood, glass: rgb(0x33454b), kind: 2, bay: 3.2, from: i === front ? 1 : 0, belt: [0.12, 0.1, 0.18, accent] }));
  if (s.boxy && s.box.hw < 9) s.tiled(rgb(b.roofColour ?? r0), wood);
  else s.flat(wall, accent, 0.7, 1);
  if (!s.front) return;
  // Open front: warm room, counter, and at a Padang place plates stacked in the window.
  const half = L / 2 - 0.25, n = Math.max(1, Math.round(L / 3.2));
  for (let i = 0; i < n; i++) s.picture('glassDoor', -half + (2 * half * i) / n, -half + (2 * half * (i + 1)) / n, 0.05, g - 0.55, 0.03);
  if (key === 'padang' && L > 5) {
    const x0 = -half + 0.2, x1 = Math.min(-0.9, x0 + 2.6);
    k.box(t, x0, x1, 0, 0.85, 0.05, 0.6, accent);
    k.box(s.out('glass'), x0, x1, 0.85, 2, 0.06, 0.58, 0xa9c0c4);
    k.panel(art, x0 + 0.05, x1 - 0.05, 0.88, 1.95, 0.6, [1, 1, 1], placeUV('menu'));
    s.solid(k, x0, x1, 0, 0.6, 2);
  }
  // Corrugated canopy on thin posts, the menu printed on cloth along its edge.
  const d = s.reach(-half, half, 3.2, 1.5), o = d || 0.9, y = g - 0.45, m = s.out('metal'), w = L / 1.2;
  m.quad(k.at(-half - 0.2, y - 0.35, o), k.at(half + 0.2, y - 0.35, o), k.at(half + 0.2, y + 0.2, 0.05), k.at(-half - 0.2, y + 0.2, 0.05), shade(accent, 1.2), [0, 0, 0, w, 1, w, 1, 0]);
  m.quad(k.at(half + 0.2, y - 0.38, o), k.at(-half - 0.2, y - 0.38, o), k.at(-half - 0.2, y + 0.17, 0.05), k.at(half + 0.2, y + 0.17, 0.05), rgb(0x8a8c8a), [0, 0, 0, w, 1, w, 1, 0]);
  const cloth = Math.min(half * 1.5, 3.4);
  k.box(t, -cloth / 2 - 0.02, cloth / 2 + 0.02, y - 0.38 - cloth / 3.73, y - 0.36, o - 0.03, o, 0x7a1418);
  k.panel(art, -cloth / 2, cloth / 2, y - 0.36 - cloth / 3.73, y - 0.37, o + 0.008, [1, 1, 1], placeUV('menu'));
  if (d) for (const x of [-half, half]) { k.tube(t, [x, 0, d - 0.1], [x, y - 0.3, d - 0.1], 0.035, 0x4a4d50, 6); s.solid(k, x - 0.05, x + 0.05, d - 0.15, d - 0.05, y); }
  // Under a low roof the board stands on the edge of the canopy.
  if (h < g + 0.9) s.board(k, key, 0, y + 0.12, o - 0.1, Math.min(L * 0.8, 5), 0.6);
  else s.board(k, key, 0, g + 0.32, 0.12, Math.min(L * 0.86, 6.4), 0.8);
  s.glow(-half, half, o);
  // Tables under the canopy.
  if (d >= 2.5 && s.place) for (const x of [-half + 1.1, half - 1.1]) {
    if (x < 0 && L < 5) continue;
    if (!s.clear(x, 1.5, 0.9)) continue;
    const p = k.spot(x, 1.6);
    s.place('table', p.x, p.z, 0.5, { yaw: k.yaw });
    for (const [a, c] of [[-0.6, 0.35], [0.6, 0.3], [0, -0.7]]) { const q = k.spot(x + a, 1.6 + c); s.place('stool', q.x, q.z, 0.19, { yaw: a }); }
  }
}

export function market(s: Site): void {
  const { b, h, k, L, floor } = s, t = s.out('trim'), pat = s.out('patterns'), lit = s.out('patternsLit'), cream = rgb(b.colour ?? 0xecd9a2), lime = rgb(0xb4d150), blue = rgb(0x79a8cc);
  for (const pen of s.pens()) {
    const len = pen.w.len, n = Math.max(1, Math.round(len / 3.4)), w = len / n;
    s.plain(pen, cream, 0, h, rgb(0x8a7a62));
    if (!pen.w.exposed || len < 2) continue;
    for (let i = 0; i < n; i++) {
      const u = i * w, open = s.rnd() < 0.6;
      // Kiosks: heaps of goods, or a rolling door.
      pen.panel(open ? lit : pat, u + 0.25, u + w - 0.25, 0.08, 2.4, 0.03, open ? WHITE : [0x8fb3c9, 0xc9ccce, 0xa8c08a].map(rgb)[(i + b.id) % 3], patternUV(open ? 'goods' : 'rollDoor'));
      if (open && pen.w.gap > 1.4) {
        const m = s.out('metal'), col = [0x3f78b0, 0xc9632e, 0x4f8f4a].map(rgb)[(i * 5 + b.id) % 3];
        m.quad(pen.at(u + w - 0.1, 2.25, 1.15), pen.at(u + 0.1, 2.25, 1.15), pen.at(u + 0.1, 2.75, 0.03), pen.at(u + w - 0.1, 2.75, 0.03), col, [0, 0, 0, w, 1, w, 1, 0]);
        m.quad(pen.at(u + 0.1, 2.22, 1.15), pen.at(u + w - 0.1, 2.22, 1.15), pen.at(u + w - 0.1, 2.72, 0.03), pen.at(u + 0.1, 2.72, 0.03), shade(col, 0.45), [0, 0, 0, w, 1, w, 1, 0]);
      }
      for (let l = 1; l < b.levels; l++) pen.panel(pat, u + 0.45, u + w - 0.45, l * floor + 0.7, (l + 1) * floor - 0.7, 0.03, WHITE, patternUV('louvre'));
      pen.box(t, u - 0.12, u + 0.12, 0, h, 0, 0.16, shade(cream, 0.94));
      // Fins in pairs above the kiosks, taller than the roof.
      if (b.levels > 1 || h > 4.5) for (const e of [0.3, 0.62]) pen.box(t, u + e - 0.09, u + e + 0.09, Math.min(3.1, h * 0.6), h + 0.9, 0, 0.55, lime);
    }
    pen.box(t, 0, len, Math.min(floor, 3.3) - 0.2, Math.min(floor, 3.3) + 0.1, 0, 0.3, blue);
  }
  s.flat(cream, blue, 0.7, 0);
  // Raised corrugated roof letting the heat out.
  const { box } = s, m = s.out('metal');
  if (s.boxy) {
    const P = (u: number, v: number, y: number): [number, number, number] => [box.cx + box.ux * u - box.uz * v, y, box.cz + box.uz * u + box.ux * v], a = box.hl * 0.8, c = box.hw * 0.7, y0 = h + 1.1, y1 = y0 + Math.min(2.6, c * 0.35), col = rgb(b.roofColour ?? 0x9fb0b8), uv = [0, 0, 0, a, c / 2, a, c / 2, 0];
    m.quad(P(a, c, y0), P(-a, c, y0), P(-a, 0, y1), P(a, 0, y1), col, uv); m.quad(P(-a, c, y0), P(a, c, y0), P(a, 0, y1), P(-a, 0, y1), col, uv);
    m.quad(P(-a, -c, y0), P(a, -c, y0), P(a, 0, y1), P(-a, 0, y1), col, uv); m.quad(P(a, -c, y0), P(-a, -c, y0), P(-a, 0, y1), P(a, 0, y1), col, uv);
    for (const u of [-a, a]) { m.triangle(P(u, -c, y0), P(u, c, y0), P(u, 0, y1), shade(col, 0.7)); m.triangle(P(u, c, y0), P(u, -c, y0), P(u, 0, y1), shade(col, 0.7)); }
    for (const u of [-a, 0, a]) for (const v of [-c, c]) { const p = P(u, v, h); t.box(p[0], h + 0.55, p[2], 0.14, 1.1, 0.14, rgb(0x6f7578)); }
  }
  if (!s.front || !b.lead) return;
  // Blue tower with a screen over the way in, the name along the canopy.
  const half = Math.min(4, L * 0.24), top = h + 2.2, y = Math.min(3.2, floor);
  k.box(t, -half, half, y, top, -0.5, 0.7, blue);
  const w = half * 1.2 / 2; for (let yy = y + 1.5; yy + w < top - 0.4; yy += w) for (const e of [-1, 0]) k.panel(pat, e * w, (e + 1) * w, yy, yy + w, 0.72, rgb(0xd9b878), patternUV('roster'));
  k.box(t, -half * 0.8, half * 0.8, 0, y - 0.2, 0, 0.06, 0x2a2420);
  for (const e of [-1, 0, 1]) k.panel(lit, (e - 0.5) * half * 0.5, (e + 0.5) * half * 0.5, 0.05, y - 0.35, 0.07, 0xb9b0a4, patternUV('goods'));
  const wide = Math.min(half + 2.5, L / 2 - 0.2), d = s.porch(-wide, wide, y - 0.1, y + 0.95, blue, rgb(0x6f6a62), 4.5, WHITE);
  s.board(k, 'pasar', 0, y + 0.43, d, wide * 1.8, 0.85);
  s.monument('pasar', -wide - 3, d + 4, 0x5d92bd, 0.55);
}

export function office(s: Site): void {
  const { b, h, k, L, rnd, floor } = s, t = s.out('trim'), glass = s.out('glass'), tall = b.levels > 8;
  // Habibie Center itself, then the same manner, blue curtain wall, or grey with fins.
  const style = b.id === 481740482 || !tall ? (b.id % 3 === 1 && b.id !== 481740482 ? 2 : 0) : 1 + (b.id % 2), dark = rgb([0x25303a, 0x2f5f82, 0x33444c][style]);
  const wall = rgb(b.colour ?? [0xe5d6c2, 0xd4dadd, 0xb9bfc2][style]);
  for (const pen of s.pens()) {
    const len = pen.w.len;
    s.plain(pen, wall, 0, h, style ? rgb(0x5f6467) : rgb(0x8a7f72));
    if (!pen.w.exposed || len < 2) continue;
    const n = Math.max(1, Math.round(len / 3.4)), w = len / n;
    if (style === 0) {
      // Ribbon windows, set back between plain panels.
      for (let l = 0; l < b.levels; l++) {
        const y0 = l * floor + 1.15, y1 = (l + 1) * floor - 0.35;
        for (let i = 0; i < n; i++) pen.panel(glass, i * w + (i ? 0.02 : 0.5), (i + 1) * w - (i < n - 1 ? 0.02 : 0.5), y0, y1, 0.02, shade(dark, 0.9 + rnd() * 0.3), undefined, undefined, 4.02 + rnd() * 0.44);
        pen.box(t, 0, len, l * floor + (l ? -0.3 : 0.7), y0, 0, 0.22, wall);
        pen.box(t, 0, len, l * floor + (l ? 0.35 : 1.0), l * floor + (l ? 0.37 : 1.02), 0.22, 0.225, shade(wall, 0.6));
        for (let i = 1; i < n; i++) pen.box(t, i * w - 0.012, i * w + 0.012, l * floor + (l ? -0.3 : 0.7), y0, 0.22, 0.225, shade(wall, 0.6));
      }
    } else {
      for (let l = 0; l < b.levels; l++) {
        const y = l * floor;
        for (let i = 0; i < n; i++) pen.panel(glass, i * w + 0.05, (i + 1) * w - 0.05, y + (l ? 0.55 : 0.1), y + floor - 0.02, 0.05, shade(dark, 0.85 + rnd() * 0.35), undefined, undefined, 4.02 + rnd() * 0.44);
        pen.box(t, 0, len, y - 0.05, y + 0.52, 0, 0.09, style === 1 ? shade(dark, 1.5) : shade(wall, 0.95));
      }
      if (style === 2) for (let i = 0; i <= n * 2; i++) { const u = Math.min(len - 0.06, Math.max(0.06, (i * w) / 2)); pen.box(t, u - 0.06, u + 0.06, floor, h + 0.5, 0, 0.5, wall); }
      else for (const u of [0.35, len - 0.35]) pen.box(t, u - 0.35, u + 0.35, 0, h + 0.3, 0, 0.25, wall);
    }
  }
  s.flat(wall, shade(wall, 0.85), tall ? 1.6 : 0.8, tall ? 6 : 3);
  if (!s.front) return;
  // Tower of panels beside a strip of dark glass, name at the top, lobby below.
  const half = Math.min(3, L * 0.16), top = h + (tall ? 3 : 1.7), g = Math.min(3.3, floor * 0.95);
  if (L > 9) {
    k.box(t, 0, half * 1.5, 0, top, -2, 0.95, wall);
    const f = k.put(0, 0);
    for (let y = 1.2; y < top; y += 1.2) f.box(t, 0, half * 1.5, y, y + 0.02, 0.95, 0.955, shade(wall, 0.65));
    for (let l = 0; l < b.levels; l++) k.panel(glass, -half * 1.5, -0.02, l * floor + 0.05, (l + 1) * floor - 0.03, 0.62, shade(dark, 0.8 + rnd() * 0.2), undefined, 4.55 + rnd() * 0.4);
    k.box(t, -half * 1.5 - 0.12, -half * 1.5, 0, h, 0, 0.7, wall); k.box(t, -half * 1.5, 0, h - 0.1, h + 0.3, -0.5, 0.7, wall);
    s.board(k, 'wisma', half * 0.75, top - 1, 0.95, half * 1.35, 0.8);
  }
  s.picture('glassDoor', -1.9, 1.9, 0.05, g - 0.4, L > 9 ? 0.97 : 0.06);
  s.porch(-2.8, 2.8, g - 0.2, g + 0.15, shade(wall, 0.8), rgb(0x55595c), 3.6);
  s.monument('wisma', -L * 0.3, 5.5, 0x3a4a52, 0.6);
  s.flag(4.4, 5);
  if (s.place) for (let x = -L / 2 + 0.8; x < L / 2; x += 1.1) if (Math.abs(x) > 3.4 && s.clear(x, 0.9, 0.35)) { const p = k.spot(x, 0.85); s.place('shrub', p.x, p.z, 0.2, { yaw: x, scale: 0.65 }); }
}

export function apartments(s: Site): void {
  const { b, h, k, L, rnd, floor } = s, t = s.out('trim'), glass = s.out('glass'), names = b.name.toLowerCase(), hotel = /hotel|inn\b/.test(names);
  // Nirvana's white balconies, The Kensington's cream piers, or the red and white grid of the newer blocks.
  const style = b.id === 157363990 ? 0 : b.levels > 14 ? 1 + (b.id % 2) : b.id % 3, wall = rgb(b.colour ?? [0xf3f4f3, 0xe3d3b8, 0xefeae2][style]), dark = rgb([0x3f7f8c, 0x3a4650, 0x3d4d56][style]), second = rgb([0xdfe5e6, 0x7a5a44, 0xb8432f][style]);
  for (const pen of s.pens()) {
    const len = pen.w.len;
    s.plain(pen, wall, 0, h, rgb(0x77716a));
    if (!pen.w.exposed || len < 2) continue;
    const n = Math.max(1, Math.round(len / 3.6)), w = len / n;
    for (let l = 1; l < b.levels; l++) {
      const y = l * floor;
      for (let i = 0; i < n; i++) {
        const deck = style === 0 || (i + (style === 1 ? 0 : l)) % 2 === 0;
        pen.panel(glass, i * w + 0.35, (i + 1) * w - 0.35, y + (deck ? 0.1 : 0.9), y + floor - 0.45, 0.03, shade(dark, 0.85 + rnd() * 0.3), undefined, undefined, 2.02 + rnd() * 0.95);
        if (deck && style) { pen.box(t, i * w + 0.25, (i + 1) * w - 0.25, y - 0.12, y + 0.05, 0, 0.95, wall); pen.box(t, i * w + 0.25, (i + 1) * w - 0.25, y + 0.05, y + 0.95, 0.88, 0.95, style === 1 ? shade(second, 0.8) : second); }
      }
      // Slabs run the whole length, with a planter here and there.
      if (style === 0) {
        pen.box(t, 0, len, y - 0.14, y + 0.08, 0, 1.25, wall); pen.box(t, 0, len, y + 0.08, y + 0.8, 1.17, 1.25, second);
        if (len > 6 && (l + b.id) % 2) { const u = 1 + rnd() * (len - 4); pen.box(t, u, u + 2, y + 0.8, y + 1.15, 1.02, 1.35, rgb(0x5f8a3f)); }
      }
    }
    if (style === 1) for (let i = 0; i <= n; i++) pen.box(t, Math.max(0, i * w - 0.3), Math.min(len, i * w + 0.3), 0, h + (i % 2 ? 0 : 1.6), 0, 0.5, i % 2 ? wall : shade(wall, 1.08));
    if (style === 2) for (let i = 0; i <= n; i++) pen.box(t, Math.max(0, i * w - 0.14), Math.min(len, i * w + 0.14), 0, h, 0, 0.18, wall);
    // Lobby and shops on the ground.
    pen.panel(glass, 0.4, len - 0.4, 0.15, floor - 0.6, 0.03, shade(dark, 0.7), undefined, undefined, 4.3);
  }
  s.flat(wall, second, 1.1, 2);
  // Stepped crown with the lift room.
  const c = centroid(b.ring);
  if (b.levels > 6 && pointInPolygon(c, b.ring)) for (const [q, y] of [[0.52, 3], [0.3, 5.4]]) t.box(c.x, h + y / 2, c.z, s.box.hl * 2 * q, y, s.box.hw * 2 * q, y > 4 ? second : wall, Math.atan2(-s.box.uz, s.box.ux));
  if (!s.front) return;
  const half = Math.min(3.6, L * 0.35), g = Math.min(3.2, floor * 0.95), key: SignKey = hotel ? 'hotel' : /rusun|susun/.test(names) || (b.levels > 3 && b.levels < 7) ? 'rusun' : 'apartemen';
  s.picture('glassDoor', -2, 2, 0.05, g - 0.35, 0.06);
  const d = s.porch(-half, half, g - 0.1, g + 0.6, second, wall, 5);
  s.board(k, key, 0, g + 0.26, d, half * 1.8, 0.6);
  s.monument(key, half + 3, d + 3, 0x55483a, 0.6);
  if (s.place) for (const x of [-half - 0.6, half + 0.6]) if (s.clear(x, 1, 0.4)) { const p = k.spot(x, 0.9); s.place('pot', p.x, p.z, 0.3, { yaw: 0, scale: 1.3 }); }
}

export function parkingBuilding(s: Site): void {
  const { b, k, L, floor, rnd } = s, t = s.out('trim'), pat = s.out('patternsLit'), grey = rgb(b.colour ?? 0xc3c1b9), stripe = rgb([0x1f6fb5, 0xe08a24, 0x2f8f5f][b.id % 3]);
  const mid: P2 = centroid(b.ring);
  for (const pen of s.pens()) {
    const len = pen.w.len, n = Math.max(1, Math.round(len / 5)), w = len / n;
    s.plain(pen, grey, 0, s.h, rgb(0x6d6c67));
    if (!pen.w.exposed || len < 2) continue;
    for (let l = 0; l < b.levels; l++) {
      const y = l * floor;
      // Dark decks with cars behind waist-high walls.
      for (let i = 0; i < n; i++) pen.panel(pat, i * w, (i + 1) * w, y + 0.9, y + floor - 0.35, 0.02, WHITE, patternUV('deck', 0, 1, 0.1, 1));
      pen.box(t, 0, len, y - 0.25, y + 1, 0, 0.3, grey);
      pen.box(t, 0, len, y + 0.35, y + 0.65, 0.3, 0.32, stripe);
      pen.box(t, 0, len, y + 1.15, y + 1.2, 0.18, 0.24, rgb(0x8f9396));
    }
    pen.box(t, 0, len, s.h - 0.3, s.h + 1, -0.15, 0.3, grey);
    pen.box(t, 0, len, s.h + 0.3, s.h + 0.6, 0.3, 0.32, stripe);
    for (let i = 0; i <= n; i++) pen.box(t, Math.max(0, i * w - 0.25), Math.min(len, i * w + 0.25), 0, s.h, 0, 0.36, shade(grey, 0.92));
    // The top deck is open: cars along its edge.
    if (len > 8) for (let u = 2; u < len - 2; u += 2.6) {
      const p = pen.at(u, 0, -3.2);
      if (rnd() < 0.45 || !pointInPolygon({ x: p[0], z: p[2] }, b.ring)) continue;
      const col = [0xe9eaea, 0x24272a, 0x9a9ea1, 0x7d1c20, 0x3a4a5c].map(rgb)[Math.floor(rnd() * 5)];
      pen.box(t, u - 0.85, u + 0.85, s.h + 0.25, s.h + 0.95, -5.2, -1.1, col);
      pen.box(t, u - 0.72, u + 0.72, s.h + 0.95, s.h + 1.5, -4.6, -2.3, rgb(0x20272c));
      pen.box(t, u - 0.7, u + 0.7, s.h + 1.48, s.h + 1.54, -4.3, -2.6, col);
    }
  }
  s.out('plaster').polygon(b.ring, s.h + 0.05, rgb(0x7d7c78), 0.2);
  if (pointInPolygon(mid, b.ring)) t.box(mid.x, s.h + 1.5, mid.z, 3, 3, 3, grey, k.yaw);
  if (!s.front) return;
  // Way in and out with a height bar, barrier and ticket post.
  const half = Math.min(4, L * 0.4), g = Math.min(2.9, floor - 0.3);
  k.panel(t, -half, half, 0.02, g, 0.38, 0x16181a);
  k.panel(pat, -half, half, 0.02, g, 0.385, [0.75, 0.75, 0.75], patternUV('deck', 0, 1, 0.28, 1));
  k.box(t, -half - 0.3, half + 0.3, g, g + 1, 0, 0.75, 0x1766bd);
  s.board(k, 'parkirG', 0, g + 0.5, 0.75, half * 1.9, 0.72);
  s.board(k, 'maks', -half / 2, g - 0.28, 0.55, 1.9, 0.36);
  s.board(k, 'sisa', half / 2, g - 0.28, 0.55, 1.9, 0.36);
  for (let i = 0; i < 12; i++) k.box(t, -half + (half * i) / 6, -half + (half * (i + 1)) / 6, g - 0.58, g - 0.46, 0.55, 0.65, i % 2 ? 0x1b1c1e : 0xf0b90f);
  for (const e of [-1, 0, 1]) { k.box(t, e * half - 0.2, e * half + 0.2, 0, g, 0.36, 0.7, e ? 0xe0ddd2 : 0xf0b90f); }
  for (const e of [-1, 1]) {
    const x = e * half * 0.5 + half * 0.4, z = 2.4;
    if (!s.clear(x, z, 0.5)) continue;
    k.box(t, x - 0.18, x + 0.18, 0, 1.15, z - 0.2, z + 0.2, 0xf0a21c);
    k.box(t, x - 0.13, x + 0.13, 0.7, 1.0, z + 0.2, z + 0.22, 0x1d2a33);
    s.solid(k, x - 0.2, x + 0.2, z - 0.2, z + 0.2, 1.2);
    // Barrier arm, raised for the way out.
    for (let i = 0; i < 6; i++) { const a = e > 0 ? 1.1 : 0.04, q0 = 0.2 + i * 0.42, q1 = q0 + 0.42; k.tube(t, [x - Math.cos(a) * q0, 1 + Math.sin(a) * q0, z], [x - Math.cos(a) * q1, 1 + Math.sin(a) * q1, z], 0.04, i % 2 ? 0xf4f4f0 : 0xd0202a, 6); }
    if (s.place) for (const q of [-0.7, 0.7]) { const p = k.spot(x + 0.5, z + 1.4 + q); if (s.clear(x + 0.5, z + 1.4 + q, 0.25)) s.place('cone', p.x, p.z, 0.2, { yaw: 0 }); }
  }
  s.keep(0, 4, half, 4);
  s.glow(-half, half, 2);
  const p = s.settle(half + 1.8, 3, 0.45, 0.25, 8);
  if (p) { p.tube(t, [0, 0, 0], [0, 3.4, 0], 0.06, 0xc9cccd, 8); p.box(t, -0.6, 0.6, 2.3, 3.7, -0.05, 0.05, 0xf4f4f0); p.sign(s.out('places'), 'parkir', -0.55, 0.55, 2.35, 3.65, 0.06); s.solid(p, -0.12, 0.12, -0.12, 0.12, 3.4); }
}

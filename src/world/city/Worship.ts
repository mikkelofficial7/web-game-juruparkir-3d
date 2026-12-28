// Well-known churches, mosques and temples: the hall on its real footprint, and
// over it the roof, dome, towers or gate the real one is known by.

import { arch, disc, range, rect, spread, type Land, type P } from '../landmarks/Land';
import { horns } from '../landmarks/Tmii';
import type { Site } from '../Site';
import { cross, DARK, doorway, inset, plot, skew, STONE, type Plot, type V3 } from './Plot';

const GOLD = 0xd8a93c;

/** The main hall, standing so that `z` runs from its far end to its entrance. */
function nave(p: Plot): { n: Land; hx: number; hz: number } {
  const [x0, x1, z0, z1] = p.core, [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2], turn = w > d * 1.35;
  return { n: p.l.sub((x0 + x1) / 2, (z0 + z1) / 2, turn ? Math.PI / 2 : 0), hx: turn ? d : w, hz: turn ? w : d };
}
/** A spot for a tower in front of or beside the hall that is not in the street. */
function beside(p: Plot, r: number): P {
  const [x0, x1, z0, z1] = p.core;
  for (const [x, z] of [[x0 - r - 1, z1 + r], [x1 + r + 1, z1 + r], [x0 - r - 0.6, z1 - r], [x1 + r + 0.6, z1 - r], [x0 - r - 0.6, z0 + r], [x1 + r + 0.6, z0 + r]]) if (p.s.clear(x, z, r + 0.3)) return [x, z];
  return [x0 + r + 0.3, z1 - r - 0.3];
}

export function church(s: Site): void {
  const p = plot(s), { l, look, ring } = p, wall = look.wall ?? 0xf0ebdf, trim = look.trim ?? 0x8a5a40, roof = look.roof ?? 0x8f4a36, glass = look.glass ?? 0x46586a;
  const { n, hx, hz } = nave(p), st = look.style, big = Math.min(hx, hz), H = Math.max(4, Math.min(p.h, st === 'modern' || st === 'grand' ? 14 : 7.5, big * 1.3)), hall = rect(-hx, hx, -hz, hz);
  const windows = (r: P[], y1: number, colour = 0) => l.walls(r, (w, len) => {
    for (const x of spread(1.6, len - 1.6, Math.max(1, Math.round(len / 3.8)))) w.pane(arch(x, 1.2, 1.1, y1 - 1.6, st === 'gothic' ? 1.2 : 0.6), 0.05, colour || glass, 0, trim, 0.14);
    w.box(-0.1, len + 0.1, 0, 0.6, 0, 0.14, STONE); w.box(-0.1, len + 0.1, y1 - 0.3, y1 + 0.2, -0.3, 0.3, trim);
  }, 3);
  const tower = (x: number, z: number, r: number, h: number, on: Land = l) => {
    const t = on.sub(x, z); t.prism(rect(-r, r, -r, r), 0, h * 0.74, wall);
    t.walls(rect(-r, r, -r, r), (w, q) => { w.pane(arch(r, r * 0.7, h * 0.52, h * 0.64), 0.05, 0x3a3f42, 0, trim, 0.12); w.box(-0.15, q + 0.15, h * 0.72, h * 0.75, 0, 0.25, trim); w.box(-0.1, q + 0.1, h * 0.46, h * 0.475, 0, 0.18, trim); });
    t.tier(0, 0, r + 0.25, r + 0.25, h * 0.75, 0.06, 0.06, h * (st === 'gothic' ? 1 : 0.9), roof, 'trim'); cross(t, 0, h * (st === 'gothic' ? 0.99 : 0.89), 0, h * 0.09, 0xd9dcda);
    if (on === l) s.solid(l.k, x - r, x + r, z - r, z + r, h);
  };
  if (st === 'klenteng') { klenteng(p, 1); cross(l, 0, H + 4.2, -1, 1.6, GOLD); return p.done(); }
  l.prism(ring, 0, H, wall, 'plaster', 0xa5a49d, 'trim'); windows(ring, H);
  if (st === 'gothic' || st === 'dutch' || st === 'hall') {
    const up = st === 'gothic' ? Math.min(13, hx * 1.25) : hx * (st === 'dutch' ? 0.7 : 0.62);
    n.gable(-hx, hx, -hz, hz, H, up, roof, { alongZ: true, wall, over: 0.5 });
    const f = n.sub(0, hz);
    if (st === 'gothic') { f.pane(disc(up * 0.18, 20).map(([x, y]): P => [x, y + H + up * 0.32]), 0.06, 0x6a4f7a, 0, trim, 0.25); for (const e of [-1, 1]) for (const z of spread(-hz + 1, hz - 1, Math.max(3, Math.round(hz / 2.4)))) n.sweep([[[e * hx, 0, z - 0.3], [e * hx, 0, z + 0.3], [e * (hx + 1), 0, z + 0.3], [e * (hx + 1), 0, z - 0.3]], [[e * hx, H, z - 0.3], [e * hx, H, z + 0.3], [e * (hx + 0.1), H, z + 0.3], [e * (hx + 0.1), H, z - 0.3]]], wall); }
    if (st === 'dutch') { f.box(-hx * 0.42, hx * 0.42, 0, H * 0.72, 0, 1.6, wall); f.pediment(-hx * 0.46, hx * 0.46, H * 0.72, hx * 0.26, 0, 1.9, wall); f.pane(arch(0, Math.min(2.2, hx * 0.4), 0, H * 0.42), 1.65, trim, 0, 0xe2dccb, 0.2); }
    cross(f, 0, H + up, -0.4, 1.7, 0xe6e6e0);
  } else if (st === 'tent') {
    // Two broad slopes nearly to the ground, the ridge rising toward the altar.
    const e = 1.3, y0 = H * 0.55, a = H + hx * 0.55, b = H + hx * 1.05;
    for (const q of [-1, 1]) n.sweep([[[q * (hx + e), y0, hz + e], [0, a, hz + 2 * e], [0, a + 0.35, hz + 2 * e], [q * (hx + e), y0 + 0.35, hz + e]], [[q * (hx + e), y0, -hz - e], [0, b, -hz], [0, b + 0.35, -hz], [q * (hx + e), y0 + 0.35, -hz - e]]], roof, 'tiles');
    for (const [z, y, d] of [[hz, a, 1], [-hz, b, -1]] as const) { const f = n.sub(0, z, d > 0 ? 0 : Math.PI); f.plate([[-hx, H - 0.1], [hx, H - 0.1], [0, y - 0.4]], -0.2, 0, wall); f.plate([[-hx * 0.42, H + 0.3], [hx * 0.42, H + 0.3], [0, y - (y - H) * 0.36]], 0, 0.06, 0x6f6f9a, 'trim'); for (const x of spread(-hx * 0.3, hx * 0.3, 4)) f.box(x - 0.06, x + 0.06, H + 0.3, H + (y - H) * (0.62 - Math.abs(x / hx) * 1.2), 0.06, 0.16, trim); }
    n.line([[0, a + 0.4, hz + 2 * e], [0, b + 0.4, -hz]], 0.16, trim); cross(n, 0, b + 0.3, -hz + 0.6, 2, 0xe9e9e4);
  } else if (st === 'modern') {
    skew(l, inset(ring, 0.4), H - 0.1, (_, z) => H + 1 + (0.5 + 0.5 * Math.cos(((z - p.core[2]) / Math.max(1, p.core[3] - p.core[2])) * Math.PI)) * big * 0.5, roof);
    const f = l.sub((p.core[0] + p.core[1]) / 2, p.core[3]), a = Math.min(9, (p.core[1] - p.core[0]) * 0.34);
    f.sub(-a, 0.1).curtain(a * 2, 0.4, H - 0.6, { floor: 4.6, bay: 2.4, glass, high: 0.97, fin: 0.5, finCol: trim }); for (const e of [-1, 1]) f.box(e * (a + 0.5) - 0.5, e * (a + 0.5) + 0.5, 0, H + 2, -0.5, 1, trim);
    cross(f, 0, H * 0.4, 0.75, H * 0.5, 0xf6f6f2);
  } else if (st === 'grand') {
    const r = Math.min(big * 0.55, 15), y = H + r * 0.45;
    n.prism(disc(r, 28), H, y, wall); n.dome(0, 0, y, r * 1.02, roof, look.t && !look.n ? Math.max(r * 0.8, look.t - y) : r * 0.8); cross(n, 0, y + (look.t && !look.n ? Math.max(r * 0.8, look.t - y) : r * 0.8), 0, 3, GOLD);
    const f = l.sub((p.core[0] + p.core[1]) / 2, p.core[3]), a = Math.min(12, (p.core[1] - p.core[0]) * 0.36);
    if (s.reach(-a, a, 4, 3)) for (const x of spread(-a + 0.8, a - 0.8, 6)) f.column(x, 3, 0.55, 0, H * 0.8, 0xf4efe2);
    f.box(-a, a, H * 0.8, H * 0.92, 0, 3.7, wall); f.pediment(-a - 0.4, a + 0.4, H * 0.92, a * 0.34, 0, 4, wall);
  } else if (st === 'batak' || st === 'toraja') {
    if (st === 'toraja') for (const [i, z] of spread(-hz + hz / 3, hz - hz / 3, 3).entries()) horns(n, 0, z, hx * 1.15, hz / 3, H, hx * 0.3, hx * (i === 1 ? 0.55 : 0.42), roof);
    else { n.gable(-hx, hx, -hz, hz, H, hx * 0.5, roof, { alongZ: true, wall }); const g = n.sub(0, hz - 2.5, Math.PI / 2); horns(g, 0, 0, Math.min(7, hz * 0.5), hx * 0.62, H + hx * 0.12, hx * 0.62, hx * 0.42, roof); }
    n.sub(0, hz).plate([[-hx * 0.5, H], [hx * 0.5, H], [0, H + hx * 0.55]], 0, 0.2, trim); for (const k of [0.15, 0.3, 0.45]) n.sub(0, hz).box(-hx * (0.42 - k * 0.8), hx * (0.42 - k * 0.8), H + hx * k * 0.7, H + hx * k * 0.7 + 0.18, 0.2, 0.28, k === 0.3 ? 0xf0ebdc : DARK);
    n.sub(0, hz).box(-hx, hx, H - 0.8, H - 0.1, 0, 0.35, trim); cross(n, 0, H + hx * 1.05, hz * 0.5, 1.8, 0xe9e9e4);
  } else l.prism(hall, H, H + 0.5, roof);
  // Bell towers: two on the front corners, or one standing free.
  const k = look.n ?? 0, th = look.t ?? 20;
  if (k === 2) for (const e of [-1, 1]) { const r = Math.min(2.6, hx * 0.24); tower(e * (hx - r), hz - r - 0.1, r, th, n); }
  if (k === 1) {
    const r = st === 'tent' || st === 'modern' ? 0.9 : Math.min(2, big * 0.3);
    if (st === 'gothic' || st === 'dutch') tower(0, hz - (st === 'dutch' ? 2 : r) + 0.3, r, Math.max(th, H + hx), n);
    else { const [x, z] = beside(p, r + 0.4); if (st === 'tent' || st === 'modern') { for (const e of [-1, 1]) l.box(x + e * 0.9 - 0.22, x + e * 0.9 + 0.22, 0, th * (e > 0 ? 0.9 : 0.8), z - 0.8, z + 0.8, wall); for (const y of spread(3, th * 0.7, 5)) l.box(x - 0.9, x + 0.9, y, y + 0.3, z - 0.6, z + 0.6, trim); l.lathe(x, z, [[0.55, th * 0.6], [0.42, th * 0.63], [0.2, th * 0.67]], GOLD, { seg: 12 }); cross(l, x + 0.9, th * 0.88, z, th * 0.14, trim); s.solid(l.k, x - 1.2, x + 1.2, z - 0.8, z + 0.8, th); } else tower(x, z, r, th); }
  }
  doorway(p, 'gereja', { half: Math.min(3.4, s.L * 0.25), high: Math.min(3.4, H * 0.6) });
  p.done();
}

/** Star and crescent on a rod. */
function crescent(l: Land, x: number, y: number, z: number, h: number): void {
  l.tube([x, y, z], [x, y + h * 0.6, z], h * 0.035, GOLD); l.ball(x, y + h * 0.3, z, h * 0.09, GOLD);
  l.line(range(11).map((i): V3 => { const a = -2.2 + (i / 10) * 4.4; return [x + Math.sin(a) * h * 0.2, y + h * 0.8 - Math.cos(a) * h * 0.2, z]; }), h * 0.035, GOLD);
}
function onion(l: Land, x: number, z: number, y: number, r: number, col: number, wall: number, trim: number): void {
  l.lathe(x, z, [[r * 0.96, y], [r * 0.96, y + r * 0.42], [r * 1.04, y + r * 0.42], [r * 1.04, y + r * 0.52]], wall, { seg: 28 });
  if (r > 2) for (const i of range(12)) { const a = (i / 12) * Math.PI * 2; l.sub(x + Math.sin(a) * r * 0.96, z + Math.cos(a) * r * 0.96, a).pane(arch(0, r * 0.26, y + r * 0.06, y + r * 0.2, r * 0.16), 0.05, 0x46606a, 2, trim, 0.08); }
  l.lathe(x, z, range(13).map((i): P => { const t = i / 12; return [r * Math.max(0.02, t < 0.3 ? 1 + Math.sin((t / 0.3) * Math.PI) * 0.07 : Math.cos(((t - 0.3) / 0.7) * Math.PI * 0.5) ** 0.82), y + r * 0.52 + t * r * 1.12]; }), col, { seg: 32, soft: true });
  crescent(l, x, y + r * 1.6, z, Math.max(1, r * 0.55));
}

export function mosque(s: Site): void {
  const p = plot(s), { l, look, ring, core: [x0, x1, z0, z1] } = p, wall = look.wall ?? 0xf2eee2, trim = look.trim ?? 0x3f8f5a, roof = look.roof ?? 0x3f8f6a, glass = look.glass ?? 0x4a6264;
  const st = look.style, [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2], [hx, hz] = [(x1 - x0) / 2, (z1 - z0) / 2], big = Math.min(hx, hz), H = Math.min(look.h ?? 9, big * 1.5 + 2), low = st === 'tiers' || st === 'betawi' ? Math.min(H, 6) : H;
  if (st === 'klenteng') { klenteng(p, 2); for (const e of [-1, 1]) l.pane(arch(e * 2.6, 1.3, 1, 2.6, 0.8), 0.4, glass, 2, GOLD, 0.1); crescent(l, cx, low + 5.6, cz, 2); return p.done(); }
  l.prism(ring, 0, low, wall, 'trim', 0xc9c6bb);
  l.walls(ring, (w, n) => {
    const k = Math.max(1, Math.round(n / (low > 11 ? 5.2 : 3.8))), b = n / k;
    if (st === 'kubus') { for (const x of spread(0.4, n - 0.4, Math.max(2, Math.round(n / 1.1)))) w.box(x - 0.16, x + 0.16, 3.4, low - 0.8, 0, 0.5, trim); w.box(0, n, 3.5, low - 0.9, 0.02, 0.06, glass); w.curtain(n, 0.3, 3.1, { floor: 3, bay: 3, glass, high: 0.95 }); }
    else for (const i of range(k)) {
      const m = (i + 0.5) * b, a = b * 0.62, rise = a * (st === 'moor' ? 0.75 : 0.62), top = low - 1.3;
      w.pane(arch(m, a, 0.5, Math.max(1.2, top - rise), rise, 12), 0.06, glass, 2, trim, 0.2);
      if (low > 7) w.box(m - a / 2, m + a / 2, low * 0.44, low * 0.44 + 0.5, 0.06, 0.2, trim);
      w.box(i * b - 0.3, i * b + 0.3, 0, low - 0.6, 0, st === 'arches' ? 0.8 : 0.35, wall);
      if (st === 'arches') w.plate(arch(m, b * 0.86, 0, top - rise * 0.7, rise * 1.2, 12), 0.1, 0.5, trim, 'trim', [arch(m, b * 0.68, 0.4, top - rise * 0.8, rise, 12)]);
    }
    w.box(-0.4, n + 0.4, low - 0.5, low + 0.5, -0.4, 0.7, st === 'arches' ? trim : wall); w.box(-0.4, n + 0.4, low - 0.1, low + 0.1, 0.7, 0.74, trim);
    if (st === 'moor') w.battlements(0, n, low + 0.5, -0.3, 0.1, wall);
  }, 1.6);
  if (st === 'tiers') { let [a, b, y] = [hx + 1, hz + 1, low]; for (const i of range(3)) { const up = Math.min(a, b) * 0.34; l.tier(cx, cz, a, b, y, a * 0.62, b * 0.62, y + up, roof); l.eaves(rect(cx - a, cx + a, cz - b, cz + b), y, 0xe8e2d4); [a, b, y] = [a * 0.7, b * 0.7, y + up + 0.1]; if (i < 2) { l.prism(rect(cx - a * 0.86, cx + a * 0.86, cz - b * 0.86, cz + b * 0.86), y - 0.2, y + 0.9, wall); y += 0.9; } } l.tier(cx, cz, a, b, y, 0.05, 0.05, y + Math.min(a, b) * 0.9, roof); crescent(l, cx, y + Math.min(a, b) * 0.85, cz, 1.8); }
  else if (st === 'betawi') {
    // Gigi balang boards under wide tiled gables, one over each wing.
    l.prism(rect(cx - hx * 0.66, cx + hx * 0.66, cz - hz * 0.66, cz + hz * 0.66), low, H, wall); l.hip(cx - hx * 0.66, cx + hx * 0.66, cz - hz * 0.66, cz + hz * 0.66, H, big * 0.42, roof, 1.6);
    l.hip(cx - hx * 0.3, cx + hx * 0.3, cz - hz * 0.3, cz + hz * 0.3, H + big * 0.3, big * 0.3, roof, 1.2);
    const eave = rect(cx - hx * 0.66 - 1.6, cx + hx * 0.66 + 1.6, cz - hz * 0.66 - 1.6, cz + hz * 0.66 + 1.6); l.walls(eave, (w, n) => { for (const x of spread(0.6, n - 0.6, Math.round(n / 1.2))) w.plate([[x, H - 1.3], [x + 0.45, H - 0.3], [x - 0.45, H - 0.3]], 0, 0.1, trim); });
    for (const e of [-1, 1]) l.gable(cx + e * hx * 0.36 - hx * 0.24, cx + e * hx * 0.36 + hx * 0.24, z1 - big * 0.5, z1, low + 0.4, hx * 0.16, roof, { alongZ: true, wall });
  } else {
    const r = Math.min(big * (st === 'kubus' ? 0.42 : 0.56), 14), y = low + r * 0.24;
    l.prism(rect(cx - r * 1.2, cx + r * 1.2, cz - r * 1.2, cz + r * 1.2), low, y, wall); l.walls(rect(cx - r * 1.2, cx + r * 1.2, cz - r * 1.2, cz + r * 1.2), (w, n) => w.box(-0.2, n + 0.2, y - 0.3, y + 0.15, 0, 0.3, trim));
    if (st === 'kubus') { l.dome(cx, cz, y, r, roof, r * 0.62); crescent(l, cx, y + r * 0.6, cz, 1.8); } else onion(l, cx, cz, y, r, roof, wall, trim);
    if (st !== 'kubus' && big > 7) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = Math.min(2.2, big * 0.14); onion(l, cx + a * (hx - q - 0.9), cz + b * (hz - q - 0.9), low + 0.3, q, roof, wall, trim); }
  }
  minarets(p, st, wall, trim, roof);
  doorway(p, 'masjid', { half: Math.min(3.6, s.L * 0.26), high: Math.min(3.6, low * 0.6), col: trim });
  p.done();
}

function minarets(p: Plot, st: string, wall: number, trim: number, roof: number): void {
  const { l, s, look, core: [x0, x1, z0, z1] } = p, n = look.n ?? 0, h = look.t ?? 24, r = Math.max(1.1, Math.min(3.4, h * 0.036));
  if (!n) return;
  const spots: P[] = [[x0 - r - 0.6, z1 - r], [x1 + r + 0.6, z1 - r], [x0 - r - 0.6, z0 + r], [x1 + r + 0.6, z0 + r], [(x0 + x1) / 2, z0 - r - 0.6]];
  const free = spots.slice(0, Math.max(n, 2)).filter(([x, z]) => s.clear(x, z, r + 0.2)), use = n === 1 ? [free[0] ?? ([x0 + r + 0.4, z1 - r - 0.4] as P)] : spots.slice(0, n);
  for (const [i, [x, z]] of use.entries()) {
    const t = l.sub(x, z), H = i === 4 ? h * 0.75 : h, seg = st === 'arches' ? 8 : 6;
    t.lathe(0, 0, [[r * 1.25, 0], [r * 1.25, H * 0.12], [r, H * 0.13], [r * 0.86, H * 0.66]], wall, { seg });
    t.box(-0.06 * r, 0.06 * r, H * 0.16, H * 0.62, r * 0.7, r * 0.96, trim);
    for (const [y, k] of [[0.42, 1.25], [0.66, 1.5]]) { t.lathe(0, 0, [[r * 0.9, H * y - r * 0.6], [r * k, H * y], [r * k, H * y + 0.9], [r * 0.8, H * y + 0.9]], wall, { seg: 16 }); t.lathe(0, 0, [[r * k + 0.05, H * y + 0.75], [r * k + 0.05, H * y + 0.95]], trim, { seg: 16 }); }
    for (const q of range(8)) { const a = (q / 8) * Math.PI * 2; t.tube([Math.sin(a) * r * 0.75, H * 0.66, Math.cos(a) * r * 0.75], [Math.sin(a) * r * 0.75, H * 0.78, Math.cos(a) * r * 0.75], r * 0.1, wall); }
    t.lathe(0, 0, [[r * 1.05, H * 0.78], [r * 1.05, H * 0.8], [r * 0.7, H * 0.8]], trim, { seg: 16 });
    if (st === 'betawi') t.tier(0, 0, r * 1.2, r * 1.2, H * 0.8, 0.05, 0.05, H * 0.95, roof, 'tiles'); else t.lathe(0, 0, range(9).map((j): P => [r * 0.85 * Math.cos((j / 8) * Math.PI * 0.49) ** 0.8, H * 0.8 + (j / 8) * H * 0.14]), roof, { seg: 16, soft: true });
    crescent(t, 0, H * 0.94, 0, H * 0.06); s.solid(l.k, x - r, x + r, z - r, z + r, H);
  }
}

/** Red hall under a hollow tiled roof with dragons on the ridge; `calm`: a church (1) or mosque (2) in that dress. */
function klenteng(p: Plot, calm = 0): void {
  const { l, look, ring, core: [x0, x1, z0, z1], s } = p, wall = look.wall ?? 0xb0261f, trim = look.trim ?? GOLD, roof = look.roof ?? 0x9a4632, H = Math.max(3.6, Math.min(look.h ? 5.4 : 4.6, p.h));
  const [cx, w] = [(x0 + x1) / 2, (x1 - x0) / 2], d = z1 - z0, k = Math.max(1, Math.min(3, Math.round(d / 11))), q = d / k;
  l.prism(ring, 0, H, wall, 'trim', 0x9d968a);
  l.walls(ring, (o, n) => { o.box(-0.1, n + 0.1, 0, 0.5, 0, 0.15, STONE); o.box(-0.1, n + 0.1, H - 0.5, H, 0, 0.2, trim); for (const x of spread(0.3, n - 0.3, Math.max(2, Math.round(n / 3.6)))) o.box(x - 0.18, x + 0.18, 0.4, H - 0.4, 0, 0.2, 0x7d1a1c); if (n > 5) for (const x of spread(n * 0.18, n * 0.82, Math.max(2, Math.round(n / 5)))) { o.plate(disc(0.85, 20).map(([a, b]): P => [x + a, b + 2.3]), 0, 0.14, trim); o.plate(disc(0.66, 20).map(([a, b]): P => [x + a, b + 2.3]), 0.14, 0.17, 0x35514e); } }, 2);
  // One roof behind another, the first the highest over the altar.
  for (const i of range(k)) {
    const z = z0 + q * (i + 0.5), rise = Math.min(3.8, q * 0.34), y = H + (k - 1 - i) * 0.5;
    if (i < k - 1) l.box(x0 + 0.4, x1 - 0.4, H, y - 0.25, z - q / 2, z + q / 2, wall);
    l.swept(cx, z, w + 0.9, q / 2 + 0.9, y, rise, roof, { lift: Math.min(1.5, w * 0.14), ridge: calm ? trim : 0x2f8a6a });
    if (calm) continue;
    l.ball(cx, y + rise + 0.8, z, 0.36, 0xd6452c);
    for (const e of [-1, 1]) l.line([[1, 0.5], [2, 1.2], [3.1, 0.7], [4.2, 1.2], [5, 0.6]].map(([a, b]): V3 => [cx + e * a * Math.min(1, w / 7), y + rise + b, z]), 0.14, 0x2f8a6a);
  }
  if (!s.front || calm === 1 && !s.b.lead) return;
  const a = Math.min(4.6, s.L * 0.34), out = s.reach(-a, a, 3, 1.5);
  l.box(-1.5, 1.5, 0.1, 3.1, 0.2, 0.3, 0x5a1512); for (const x of [-1.6, 0, 1.6]) l.box(x - 0.1, x + 0.1, 0, 3.2, 0.28, 0.4, trim); l.box(-1.8, 1.8, 3.2, 3.9, 0.2, 0.42, 0x1d1a18); l.box(-1.5, 1.5, 3.35, 3.75, 0.42, 0.45, trim);
  if (out) { for (const x of [-a, -a * 0.42, a * 0.42, a]) { l.tube([x, 0, out - 0.4], [x, H - 0.3, out - 0.4], 0.2, wall, 0.2, 10); s.solid(l.k, x - 0.2, x + 0.2, out - 0.6, out - 0.2, H); } l.box(-a - 0.3, a + 0.3, H - 0.6, H - 0.2, 0, out, trim); l.swept(0, out / 2, a + 1, out / 2 + 0.9, H - 0.2, 1.4, roof, { lift: 0.9, ridge: calm ? trim : 0x2f8a6a }); for (const x of spread(-a * 0.8, a * 0.8, 4)) { l.tube([x, H - 0.6, out], [x, H - 0.9, out], 0.02, DARK); l.ball(x, H - 1.25, out, 0.34, 0xd8231c, 0.38, 0.34, 10, 'lamp'); } }
  s.glow(-a, a, out); s.keep(0, 3, 2, 3);
  if (calm) return void s.monument(calm === 1 ? 'gereja' : 'masjid', -a - 3, out + 4, 0x7d1a1c, 0.6);
  s.monument('kelenteng', -a - 4, out + 4, 0x7d1a1c, 0.6);
  // Incense burner and a pair of lions before the door.
  if (s.clear(0, out + 4, 1)) { l.lathe(0, out + 4, [[0.5, 0], [0.35, 0.4], [0.7, 0.8], [0.75, 1.3], [0.6, 1.35]], 0x8a6a2c, { seg: 16 }); l.swept(0, out + 4, 0.8, 0.7, 2.2, 0.5, roof, { lift: 0.3, ridge: trim }); for (const x of [-0.55, 0.55]) l.tube([x, 1.2, out + 4], [x, 2.2, out + 4], 0.05, trim); s.solid(l.k, -0.8, 0.8, out + 3.3, out + 4.7, 2); }
  for (const e of [-1, 1]) if (s.clear(e * 2.8, out + 1, 0.6)) { l.block(e * 2.8, out + 1, 0.9, 1.1, 0, 0.7, STONE); l.ball(e * 2.8, 1.1, out + 0.9, 0.36, 0xa8a394, 0.45, 0.5); l.ball(e * 2.8, 1.65, out + 1.2, 0.33, 0xa8a394); s.solid(l.k, e * 2.8 - 0.45, e * 2.8 + 0.45, out + 0.4, out + 1.6, 1.8); }
}

export function temple(s: Site): void {
  const p = plot(s), { l, look, ring, core: [x0, x1, z0, z1] } = p, wall = look.wall ?? 0xefe4c8, trim = look.trim ?? GOLD, roof = look.roof ?? 0x9a4a30, st = look.style;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2], [hx, hz] = [(x1 - x0) / 2, (z1 - z0) / 2], big = Math.min(hx, hz);
  if (st === 'klenteng') { klenteng(p); return p.done(); }
  if (st === 'pura') { pura(p, wall, trim); return p.done(); }
  const H = st === 'hall' ? (look.h ?? 15) * 0.78 : st === 'kuil' ? look.h ?? 7 : Math.min(6, big * 1.1 + 1.5);
  l.prism(ring, 0, H, wall, 'trim', 0xb3aea2);
  l.walls(ring, (w, n) => {
    const f = Math.max(1, Math.round(H / 4.4)), k = Math.max(1, Math.round(n / 3.6));
    for (const j of range(f)) { const y = (j * H) / f; for (const i of range(k)) w.pane(arch(((i + 0.5) * n) / k, (n / k) * 0.5, y + 0.9, y + H / f - 1.7, 0.6), 0.05, 0x4a5558, 2, trim, 0.12); w.box(-0.2, n + 0.2, y + H / f - 0.45, y + H / f - 0.05, 0, 0.4, trim); }
    for (const x of spread(0.25, n - 0.25, k + 1)) w.box(x - 0.22, x + 0.22, 0, H - 0.4, 0, 0.35, st === 'hall' ? 0xb8322a : wall);
  }, 2);
  if (st === 'hall') { for (const [k, y] of [[1, H], [0.62, H + big * 0.32 + 1.6]]) { if (k < 1) l.prism(rect(cx - hx * 0.55, cx + hx * 0.55, cz - hz * 0.55, cz + hz * 0.55), H, y, wall); l.swept(cx, cz, hx * k + 1, hz * k + 1, y, big * (k < 1 ? 0.34 : 0.3), roof, { lift: 1.3, ridge: trim }); } }
  if (st === 'vihara') { let y = H; for (const k of [1, 0.66, 0.36]) { const [a, b] = [hx * k + 1, hz * k + 1], up = big * k * 0.5; l.tier(cx, cz, a, b, y, a * (k < 0.4 ? 0.12 : 0.6), b * (k < 0.4 ? 0.12 : 0.6), y + up, roof); l.eaves(rect(cx - a, cx + a, cz - b, cz + b), y, trim); for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) l.line([[cx + e * a, y, cz + f * b], [cx + e * (a + 0.6), y + 0.5, cz + f * (b + 0.6)], [cx + e * (a + 0.6), y + 1.2, cz + f * (b + 0.6)]], 0.1, trim); y += up; if (k > 0.4) { l.prism(rect(cx - hx * k * 0.62, cx + hx * k * 0.62, cz - hz * k * 0.62, cz + hz * k * 0.62), y - 0.2, y + 1.4, wall); y += 1.4; } } l.lathe(cx, cz, [[0.7, y], [0.5, y + 0.8], [0.12, y + 1.6], [0.03, y + 4]], trim, { seg: 12 }); }
  if (st === 'stupa') {
    // Thai hall: steep gables in steps, gold edges ending in flames; a bell-shaped stupa beside it.
    const { n, hx: a, hz: b } = nave(p); for (const [k, m, y] of [[1, 1, H], [0.8, 0.78, H + a * 0.34], [0.6, 0.52, H + a * 0.68]]) { n.gable(-a * k, a * k, -b * m, b * m, y, a * k * 0.95, roof, { alongZ: true, wall, over: 0.7 }); for (const e of [-1, 1]) { const top = y + a * k * 0.95, z = e * (b * m + 0.75); for (const q of [-1, 1]) n.line([[q * (a * k + 0.7), y - 0.6, z], [q * a * k * 0.5, y + a * k * 0.45, z], [0, top, z]], 0.16, trim); n.line([[0, top, z], [0, top + 1, z + e * 0.4], [0, top + 2, z + e * 0.1]], 0.12, trim); } }
    const [x, z] = beside(p, 2); l.lathe(x, z, [[2, 0], [2, 0.8], [1.7, 0.8], [1.6, 1.6], [1.5, 2.6], [0.9, 3.8], [0.5, 4.3], [0.42, 5], [0.04, 8.6]], trim, { seg: 24, soft: true }); s.solid(l.k, x - 2, x + 2, z - 2, z + 2, 4);
  }
  if (st === 'japan') { l.hip(x0, x1, z0, z1, H, big * 0.55, roof, 2); l.swept(cx, cz, hx * 0.66, hz * 0.66, H + big * 0.4, big * 0.4, roof, { lift: 0.5, ridge: DARK, soffit: 0x5a4436 }); }
  if (st === 'kuil') {
    // Gopuram: storeys of painted figures narrowing to a barrel roof with gold finials.
    const t = look.t ?? 15, a = Math.min(4.6, s.L * 0.24), f = l.sub(0, -a * 0.6 - 0.3), n = 6, P = [0x3f86b8, 0xd8573c, 0xe0b13c, 0x4f9a5a, 0xc8609a];
    for (const i of range(n)) { const [k, y, y2] = [1 - i * 0.12, H * 0.5 + ((t - H * 0.5) * i) / n, H * 0.5 + ((t - H * 0.5) * (i + 1)) / n], r = rect(-a * k, a * k, -a * 0.6 * k, a * 0.6 * k); f.prism(i ? r : rect(-a, a, -a * 0.6, a * 0.6), i ? y : 0, y2, wall); f.walls(r, (w, q) => { w.box(-0.2, q + 0.2, y2 - 0.25, y2, 0, 0.3, trim); for (const [j, x] of spread(0.5, q - 0.5, Math.max(2, Math.round(q / 0.95))).entries()) { w.box(x - 0.22, x + 0.22, y + 0.15, y2 - 0.7, 0, 0.28, P[(i + j) % 5]); w.ball(x, y2 - 0.55, 0.16, 0.17, 0xe0b48a, 0.17, 0.17, 6); } }); }
    f.sweep(spread(-a * 0.4, a * 0.4, 2).map((x) => range(9).map((i): V3 => { const g = (i / 8) * Math.PI; return [x, t + Math.sin(g) * 1.5, Math.cos(g) * a * 0.26]; })), trim); for (const x of spread(-a * 0.34, a * 0.34, 5)) f.lathe(x, 0, [[0.18, t + 1.4], [0.22, t + 1.7], [0.02, t + 2.5]], GOLD, { seg: 8 });
    f.pane(arch(0, 2, 0, H * 0.36, 0.8), a * 0.6 + 0.05, 0x3a2a20, 0, trim, 0.25); l.dome(cx, z0 + big * 0.5, H, big * 0.32, 0xd8902c, big * 0.5);
  }
  doorway(p, 'vihara', { half: Math.min(3.2, s.L * 0.24), high: Math.min(3.4, H * 0.6), col: trim });
  p.done();
}

/** Balinese temple: split gate, meru towers of black thatch and shrines inside a brick wall. */
function pura(p: Plot, brick: number, stone: number): void {
  const { l, ring, core: [x0, x1, z0, z1] } = p, B = 0x35302c, [w, d] = [x1 - x0, z1 - z0], u = Math.min(1, Math.min(w, d) / 16);
  l.pave(ring, 0xb7aa98); l.walls(ring, (o, n) => { o.box(0, n, 0, 1.9, -0.4, 0, brick); o.box(0, n, 1.9, 2.15, -0.5, 0.1, stone); for (const x of spread(0.3, n - 0.3, Math.max(2, Math.round(n / 5)))) { o.box(x - 0.35, x + 0.35, 0, 2.5, -0.55, 0.15, stone); o.ball(x, 2.7, -0.2, 0.26, stone); } }, 1.5);
  const cx = (x0 + x1) / 2;
  for (const e of [-1, 1]) for (const i of range(6)) { const a = 2.6 - i * 0.4; l.box(cx + (e > 0 ? 0.9 : -0.9 - a), cx + (e > 0 ? 0.9 + a : -0.9), i * 1.05 * u, (i + 1) * 1.05 * u, z1 - 1 - a * 0.3, z1 + 0.4 + a * 0.12, i % 2 ? stone : brick); }
  const meru = (x: number, z: number, n: number, r: number) => { l.block(x, z, r * 1.7, r * 1.7, 0, 1.4, stone); l.block(x, z, r, r, 1.4, 3, 0x7a4a2c); let y = 3; for (const i of range(n)) { const k = r * (1 - i / (n + 2)); l.tier(x, z, k, k, y, k * 0.42, k * 0.42, y + 0.8, B, 'trim'); y += 0.95; l.block(x, z, k * 0.5, k * 0.5, y - 0.2, y + 0.1, 0x7a4a2c); } l.lathe(x, z, [[0.2, y], [0.02, y + 0.9]], GOLD, { seg: 8 }); };
  meru(cx - w * 0.24, z0 + d * 0.2, 5, 2.2 * u); meru(cx, z0 + d * 0.16, 9, 2.6 * u); meru(cx + w * 0.24, z0 + d * 0.2, 3, 2 * u);
  for (const x of spread(x0 + w * 0.14, x1 - w * 0.14, 5)) { l.block(x, z0 + d * 0.42, 0.8, 0.8, 0, 1.5, stone); l.tier(x, z0 + d * 0.42, 0.8, 0.8, 1.9, 0.05, 0.05, 2.7, B, 'trim'); l.block(x, z0 + d * 0.42, 0.55, 0.55, 1.5, 1.9, GOLD); }
  for (const e of [-1, 1]) { const x = cx + e * w * 0.3, z = z0 + d * 0.68, a = Math.min(3, w * 0.14); l.block(x, z, a * 2, a * 1.6, 0, 0.6, stone); for (const [q, r] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) l.tube([x + q * a * 0.8, 0.6, z + r * a * 0.62], [x + q * a * 0.8, 3, z + r * a * 0.62], 0.1, 0x7a4a2c); l.hip(x - a, x + a, z - a * 0.8, z + a * 0.8, 3, a * 0.6, 0x5a4636, 0.4, 'trim'); }
  p.s.monument('vihara', cx - 6, z1 + 3, stone, 0.5);
}

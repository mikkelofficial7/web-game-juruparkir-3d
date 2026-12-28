// Stations, bus terminals and Transjakarta haltes on their real outlines. The
// elevated ones stand on columns with the street passing below.

import { arch, outward, range, spread, type Land, type P } from '../landmarks/Land';
import type { Site } from '../Site';
import { OVER_STREET } from '../../geo/GeoConfig';
import { DARK, doorway, inset, local, plot, rect, STEEL, STONE, WHITE, type Plot, type V3 } from './Plot';

const BLUE = 0x1f4f9a;
/** A train of cars along x: floor height, middle line, colour of its stripe. */
function train(l: Land, x0: number, x1: number, y: number, z: number, stripe: number, col = 0xdfe3e4): void {
  const n = Math.max(1, Math.floor((x1 - x0) / 20)), w = (x1 - x0) / n;
  for (const i of range(n)) { const [a, b] = [x0 + i * w + 0.25, x0 + (i + 1) * w - 0.25]; l.box(a, b, y, y + 3.2, z - 1.4, z + 1.4, col); l.box(a + 0.4, b - 0.4, y + 1.2, y + 2.3, z - 1.43, z + 1.43, 0x23303a); l.box(a, b, y + 0.35, y + 0.75, z - 1.44, z + 1.44, stripe); l.box(a + 1, b - 1, y + 3.2, y + 3.55, z - 0.9, z + 0.9, 0xb7bcbe); }
}
/** Curved roof along x over a hall `d` deep. */
function vault(l: Land, x0: number, x1: number, z: number, d: number, y: number, up: number, col: number, thick = 0.35): void {
  const g = spread(0, Math.PI, 13), at = (x: number, a: number, o: number): V3 => [x, y + Math.sin(a) * (up + o), z + Math.cos(a) * (d + o)];
  l.sweep([x0, x1].map((x) => [...g.map((a) => at(x, a, thick)), ...g.slice().reverse().map((a) => at(x, a, 0))]), col);
}

/** Railway line, MRT or LRT station above the street. */
function elevated(p: Plot): void {
  const { l, ring, s, look, core: [x0, x1, z0, z1] } = p, st = look.style, [cz, d] = [(z0 + z1) / 2, (z1 - z0) / 2];
  const o = ({
    mrt: { a: 6.6, b: 12.6, h: 21, wall: 0xd9dcdb, band: 0x1f3f7a, roof: 0xc9cfd1, stripe: 0x2456a0 },
    lrt: { a: 6.4, b: 12.4, h: 20.5, wall: 0xe6e7e4, band: 0xc22f36, roof: 0xe9ebea, stripe: 0xc22f36 },
    lrtj: { a: 6, b: 9.6, h: 17, wall: 0xe4e4df, band: 0xd8572c, roof: 0xdfe2e1, stripe: 0xd8572c },
    viaduct: { a: 5.6, b: 10.2, h: 17, wall: 0xcfcabc, band: 0x7f9a4a, roof: 0xa9523a, stripe: 0xd8672a },
  } as Record<string, { a: number; b: number; h: number; wall: number; band: number; roof: number; stripe: number }>)[st];
  // Columns where they miss the carriageway: down the middle, else at the sides.
  const n = Math.max(2, Math.round((x1 - x0) / 15));
  for (const x of spread(x0 + 3, x1 - 3, n)) {
    const want = d > 9 ? [-0.72, 0.72] : [0], rest = [0, -0.4, 0.4, -0.85, 0.85, -0.6, 0.6], free = (u: number) => { const q = l.k.spot(x, cz + u * d), e = s.index.nearestRoad(q.x, q.z, 3, (r) => r.cls !== 'path'); return !e || e.edge > 1.1; };
    let at = want.filter(free); if (!at.length) at = rest.filter(free).slice(0, 1);
    for (const u of at) { const z = cz + u * d; l.prism(rect(x - 1, x + 1, z - 0.9, z + 0.9), 0, o.a - 1.2, 0xb4b3ad); s.solid(l.k, x - 1, x + 1, z - 0.9, z + 0.9, o.a); }
    l.box(x - 1.1, x + 1.1, o.a - 1.5, o.a, z0 + 0.4, z1 - 0.4, 0xb4b3ad);
  }
  l.prism(ring, o.a, o.a + 0.9, 0xc4c3bd); l.prism(inset(ring, 0.7), o.a + 0.9, o.b - 0.8, 0x59646a, 'trim', null); l.prism(ring, o.b - 0.8, o.b + 0.2, 0xc4c3bd);
  l.walls(ring, (w, len, i) => {
    w.box(-0.1, len + 0.1, o.a, o.a + 1.5, -0.1, 0.3, o.wall); w.box(-0.1, len + 0.1, o.a + 0.5, o.a + 0.95, 0.3, 0.34, o.band);
    w.box(-0.1, len + 0.1, o.b - 0.9, o.b + 1.3, -0.2, 0.35, o.wall); w.box(-0.1, len + 0.1, o.b + 0.1, o.b + 0.4, 0.35, 0.39, o.band);
    for (const x of spread(0.2, len - 0.2, Math.max(2, Math.round(len / 4)))) { w.box(x - 0.12, x + 0.12, o.a + 1.4, o.b - 0.8, -0.5, 0, o.wall); }
    if (len > 9 && st !== 'viaduct') for (let y = o.b + 1.5; y < o.b + 3.8; y += 0.42) w.box(0, len, y, y + 0.14, -0.15, 0.1, i % 2 ? STEEL : o.wall);
    if (st === 'viaduct') for (const x of spread(0.3, len - 0.3, Math.max(2, Math.round(len / 6)))) w.tube([x, o.b, -0.6], [x, o.h - 3, -0.6], 0.16, o.band);
  }, 1);
  const len = x1 - x0;
  for (const e of [-1, 1]) for (const g of [-0.55, 0.55]) l.box(x0, x1, o.b + 0.2, o.b + 0.35, cz + e * Math.min(2.4, d * 0.4) + g - 0.04, cz + e * Math.min(2.4, d * 0.4) + g + 0.04, 0x6d5d50);
  train(l, x0 + len * 0.1, x0 + len * (st === 'lrtj' || st === 'lrt' ? 0.55 : 0.82), o.b + 0.5, cz + Math.min(2.4, d * 0.4), o.stripe, st === 'lrt' ? 0xe9e9e6 : 0xdfe3e4);
  if (st === 'viaduct') { for (const e of [-1, 1]) { const q = Math.max(2.6, d * 0.52); l.gable(x0 + 1, x1 - 1, cz + e * (d - q * 0.5) - q * 0.6, cz + e * (d - q * 0.5) + q * 0.6, o.h - 3.4, 1.5, o.roof, { wall: null, over: 0.4 }); } l.hip(-14 + (x0 + x1) / 2, 14 + (x0 + x1) / 2, z0 + 0.4, z1 - 0.4, o.h - 2.6, 3.4, o.roof, 0.8); }
  else {
    vault(l, x0 + len * 0.03, x1 - len * 0.03, cz, d + 0.5, o.b + 3.6, o.h - o.b - 3.6, o.roof);
    for (const x of spread(x0 + len * 0.04, x1 - len * 0.04, Math.round(len / 8))) { vault(l, x - 0.16, x + 0.16, cz, d + 0.6, o.b + 3.6, o.h - o.b - 3.5, st === 'lrt' ? o.band : WHITE); for (const e of [-1, 1]) l.tube([x, o.b + 1, cz + e * (d - 0.1)], [x, o.b + 3.8, cz + e * (d + 0.4)], 0.14, WHITE); }
  }
  s.board(l.sub((x0 + x1) / 2, z1).k, 'stasiun', 0, o.a + 2.6, 0.4, 9, 1.1);
  s.board(l.sub((x0 + x1) / 2, z0, Math.PI).k, 'stasiun', 0, o.a + 2.6, 0.4, 9, 1.1);
}

/** Stairs down to an underground station, under glass with a slab roof. */
function entrance(p: Plot): void {
  const { l, ring, core: [x0, x1, z0, z1] } = p, h = 3.5;
  l.prism(ring, 0, 0.35, 0xbdbbb4); l.walls(ring, (w, n) => { w.box(0, n, 0, 1.1, -0.25, 0, 0xc9cac6); if (n > 1.5) for (const i of range(Math.max(1, Math.round(n / 1.6)))) { const b = n / Math.max(1, Math.round(n / 1.6)); w.pane([[i * b + 0.04, 1.1], [(i + 1) * b - 0.04, 1.1], [(i + 1) * b - 0.04, h - 0.4], [i * b + 0.04, h - 0.4]], -0.1, 0x8fb0ba, 0, 0x5a6468, 0.05); } }, 0.5);
  l.prism(inset(ring, -0.6), h, h + 0.4, 0xe6e8e7); l.prism(inset(ring, -0.64), h + 0.1, h + 0.24, 0x1f3f7a, 'trim', null);
  const m = (z0 + z1) / 2; for (const [x, t] of [[x1, Math.PI / 2], [x0, -Math.PI / 2]]) { const g = l.sub(x, m, t), a = Math.max(0.8, (z1 - z0) / 2 - 0.4); g.box(-a, a, 0.35, h - 0.5, 0.02, 0.06, x === x1 ? 0x30373b : 0x5a6468); if (x === x1) { for (const i of range(6)) g.box(-a, a, 0.35, 1.5 - i * 0.2, 0.06 + i * 0.01, 0.07 + i * 0.01, i % 2 ? 0x8d9294 : 0x6d7274); p.s.board(g.k, 'stasiun', 0, h + 0.2, 0.65, a * 2, 0.5); } }
}

export function station(s: Site): void {
  const st = s.b.look!.style;
  if (s.b.open) { const p = plot(s, true); elevated(p); return p.done(); }
  if (st === 'entrance') { const p = plot(s, true); entrance(p); return p.done(); }
  const p = plot(s), { l, ring, h, core: [x0, x1, z0, z1] } = p, [w, d] = [x1 - x0, z1 - z0];
  if (st === 'old') {
    // 1900s to 1920s: plastered walls, round windows over the street, tall hipped tiles.
    const y = h * 0.62; l.prism(ring, 0, y, 0xf0ebdd, 'plaster', 0xa8a69e, 'trim'); l.walls(ring, (o, n) => { for (const x of spread(2, n - 2, Math.max(1, Math.round(n / 4.2)))) o.pane(arch(x, 2, 0.6, y - 2.6, 1), 0.06, 0x4a5a5c, 2, 0xb9ad92, 0.18); o.box(-0.1, n + 0.1, 0, 0.9, 0, 0.2, 0x8a8274); o.box(-0.2, n + 0.2, y - 0.6, y + 0.3, -0.3, 0.5, 0xe0d8c4); }, 3);
    l.hip(x0, x1, z0, z1, y, Math.min(w, d) * 0.3, 0x9a4a32, 1); const a = Math.min(7, w * 0.16), g = l.sub((x0 + x1) / 2, z1); g.box(-a, a, 0, h * 0.86, -2, 0.7, 0xf0ebdd); g.pediment(-a - 0.4, a + 0.4, h * 0.86, a * 0.4, -2, 1, 0xf0ebdd); g.pane(arch(0, a * 1.3, y * 0.5, h * 0.86 - a * 0.65 - 0.6), 0.75, 0x54686e, 2, 0xb9ad92, 0.3);
  } else if (st === 'small') {
    const y = Math.min(4, h); l.prism(ring, 0, y, 0xe9e8e2, 'trim', 0xa9aba8); l.walls(ring, (o, n) => { o.curtain(n, 0.9, y - 0.6, { floor: y - 1.5, bay: 2.6, glass: 0x5a747e, high: 1, wide: 0.92 }); o.box(0, n, 0, 0.9, 0, 0.1, 0x5f6a70); o.box(-0.5, n + 0.5, y - 0.2, y + 0.35, -0.4, 1.1, 0xf0f0ec); o.box(-0.5, n + 0.5, y - 0.05, y + 0.12, 1.1, 1.14, 0xc8402f); }, 0.8);
    if (Math.min(w, d) > 5) l.tier((x0 + x1) / 2, (z0 + z1) / 2, w / 2 + 0.6, d / 2 + 0.6, y + 0.35, w * 0.3, d * 0.08, y + 1.6 + Math.min(w, d) * 0.12, 0x7f8c92, 'trim');
  } else {
    // Hall of glass and steel under a wide curved or folded roof.
    const fast = st === 'whoosh', y = h * 0.66, band = fast ? 0xb8262c : BLUE; l.prism(ring, 0, y, 0xdfe1df, 'trim', 0xb4b8b8);
    l.walls(ring, (o, n) => { o.curtain(n, 0.3, y - 1, { floor: 4.4, bay: 3, glass: 0x5d7f8c, high: 0.95 }); for (const x of spread(0, n, Math.max(2, Math.round(n / 7)))) o.box(x - 0.3, x + 0.3, 0, y, 0, 0.8, WHITE); o.box(-0.5, n + 0.5, y - 1, y + 0.4, -0.3, 1.5, WHITE); o.box(-0.5, n + 0.5, y - 0.5, y - 0.1, 1.5, 1.55, band); }, 1.5);
    if (w > d) vault(l, x0, x1, (z0 + z1) / 2, d / 2, y + 0.3, h - y, fast ? 0xdfe3e5 : 0xbfc8cb); else { const q = l.sub((x0 + x1) / 2, (z0 + z1) / 2, Math.PI / 2); vault(q, -d / 2, d / 2, 0, w / 2, y + 0.3, h - y, fast ? 0xdfe3e5 : 0xbfc8cb); }
  }
  doorway(p, 'stasiun', { half: Math.min(6, s.L * 0.3), high: 3.4, col: st === 'old' ? 0xe0d8c4 : 0xe9ebea });
  if (s.front && h > 7) s.board(l.k, 'stasiun', 0, 4.8, 1.25, Math.min(9, s.L * 0.5), 1.1);
  p.done();
}

/** Bus terminal: island platforms under butterfly roofs, buses standing between them. */
export function terminal(s: Site): void {
  const p = plot(s, true), { l, ring, core: [x0, x1, z0, z1], look } = p, n = Math.max(1, Math.min(6, Math.floor((z1 - z0) / 13))), step = (z1 - z0) / n, [a, b] = [x0 + (x1 - x0) * 0.06, x1 - (x1 - x0) * 0.06], big = look.style === 'large', C = [0x2f7fb8, 0xd8632c, 0x3f9a5a, 0xc9ccce, 0x1f4f9a];
  l.flat(ring, 0.045, 0xc4c3bc, 'paving');
  const open = (x: number, z: number, r: number) => { const q = l.k.spot(x, z), e = s.index.nearestRoad(q.x, q.z, r + 1, (o) => o.cls !== 'path'), t = s.index.buildingAt(q.x, q.z, s.b); return (!e || e.edge > r) && !t; };
  for (const i of range(n)) {
    const z = z0 + (i + 0.5) * step; let from: number | null = null;
    // Platforms only where the lanes of the terminal leave room.
    for (let x = a; x <= b + 6; x += 6) {
      const ok = x <= b - 6 && open(x, z, 2) && open(x + 6, z, 2) && open(x + 3, z, 2);
      if (ok && from === null) from = x; if (ok || from === null) continue;
      const [u, v] = [from, x]; from = null; if (v - u < 6) continue;
      l.box(u, v, 0, 0.3, z - 1.6, z + 1.6, STONE); s.solid(l.k, u, v, z - 1.5, z + 1.5, 0.3);
      for (const q of spread(u + 1, v - 1, Math.max(2, Math.round((v - u) / 6)))) { l.tube([q, 0.3, z], [q, 4.4, z], 0.16, 0x5f6e74); s.solid(l.k, q - 0.2, q + 0.2, z - 0.2, z + 0.2, 4); for (const e of [-1, 1]) l.tube([q, 3.6, z], [q, 4.9, z + e * 2.6], 0.08, 0x5f6e74); }
      for (const e of [-1, 1]) l.sweep([u - 0.4, v + 0.4].map((q): V3[] => [[q, 4.5, z], [q, 5.2, z + e * 3.2], [q, 5.4, z + e * 3.2], [q, 4.7, z]]), big ? 0x3f7fa8 : 0x4a8a6a);
      for (let q = u + 3; q < v - 2; q += 6) l.box(q - 1, q + 1, 0.3, 0.75, z - 0.35, z + 0.35, 0x8a6a4a);
      for (let q = u + 6; q < v - 6; q += 14) if (l.rnd() < 0.75 && open(q, z + 4.4, 1.6) && open(q - 5, z + 4.4, 1.6) && open(q + 5, z + 4.4, 1.6) && z + 6 < z1) bus(l, s, q, z + 4.4, C[Math.floor(l.rnd() * 5)]);
    }
  }
  s.monument('terminal', 0, 6, 0x0f5a3c, 0.8); p.done();
}
function bus(l: Land, s: Site, x: number, z: number, col: number): void {
  const w = 5.4; l.box(x - w, x + w, 0.45, 3.1, z - 1.2, z + 1.2, col); l.box(x - w + 0.2, x + w + 0.02, 1.5, 2.5, z - 1.22, z + 1.22, 0x20292e); l.box(x - w, x + w, 0.45, 0.8, z - 1.23, z + 1.23, 0xe9eaea); l.box(x - 3, x + 2, 3.1, 3.4, z - 0.8, z + 0.8, 0xd3d6d6);
  for (const q of [-3.3, 3.4]) for (const e of [-1, 1]) l.tube([x + q, 0.48, z + e * 0.95], [x + q, 0.48, z + e * 1.25], 0.48, 0x1c1d1f, 0.48, 12); s.solid(l.k, x - w, x + w, z - 1.2, z + 1.2, 3.2);
}

/** Covered bridge or concourse over a street: a deck on columns that keep off the carriageway, windows all round, a slab roof. */
export function skybridge(s: Site): void {
  const p = plot(s, true), { l } = p, a = OVER_STREET, n = s.b.levels, h = s.b.height, f = (h - a) / n;
  // With an opening the outline runs once round the outside, over to the opening and back round that.
  const hole = s.b.hole && outward(s.b.hole.map((q) => local(l.k, q))).reverse();
  const N = p.ring.length, ring = hole ? [...p.ring, p.ring[0], ...hole, hole[0]] : p.ring, seam = new Set(hole ? [N, N + hole.length + 1] : []);
  const free = (x: number, z: number) => { const q = l.k.spot(x, z), e = s.index.nearestRoad(q.x, q.z, 3, (r) => r.cls !== 'path'); return (!e || e.edge > 0.9) && !s.index.buildingAt(q.x, q.z, s.b); };
  const feet: P[] = [];
  l.walls(ring, (w, len, i) => {
    if (seam.has(i)) return;
    w.box(-0.05, len + 0.05, a - 0.1, a + 1.1, -0.15, 0.12, 0xdfe1df); w.box(-0.05, len + 0.05, a + 0.35, a + 0.6, 0.12, 0.15, BLUE);
    for (let k = 0; k < n; k++) {
      const y = a + k * f; if (len > 1.2) w.curtain(len, y + 1.1, y + f - 0.5, { floor: f - 1.6, bay: 2.4, glass: 0x6f8f9b, high: 1, wide: 0.94 });
      w.box(-0.05, len + 0.05, y + f - 0.5, y + f, -0.15, 0.14, 0xdfe1df);
    }
    w.box(-0.4, len + 0.4, h - 0.1, h + 0.3, -0.5, 0.6, 0xeceeec);
  });
  // Columns round the edge, a step in.
  ring.forEach((u, i) => {
    const v = ring[(i + 1) % ring.length], len = Math.hypot(v[0] - u[0], v[1] - u[1]); if (seam.has(i) || !len) return;
    const [dx, dz] = [(v[0] - u[0]) / len, (v[1] - u[1]) / len];
    for (let d = Math.min(1.2, len / 2); d < len; d += 2) {
      const x = u[0] + dx * d + dz * 1.2, z = u[1] + dz * d - dx * 1.2;
      if (feet.some((q) => Math.hypot(q[0] - x, q[1] - z) < 10) || !free(x, z)) continue;
      feet.push([x, z]); l.tube([x, 0, z], [x, a - 0.5, z], 0.42, 0xb4b3ad); s.solid(l.k, x - 0.42, x + 0.42, z - 0.42, z + 0.42, a);
    }
  });
  l.prism(ring, a - 0.6, a, 0xc4c3bd); l.prism(ring, a, h - 0.05, 0x59646a, 'trim', 0xb9bcba);
  if (s.b.look!.kind === 'halte') for (const e of [-1, 1]) s.board(l.sub((p.core[0] + p.core[1]) / 2, e > 0 ? p.core[3] : p.core[2], e > 0 ? 0 : Math.PI).k, 'halte', 0, h - 0.25, 0.35, 4, 0.42);
  p.done();
}

/** Transjakarta halte in the middle of the road: floor level with the bus, doors of glass on both sides, a ramp at the end. */
export function halte(s: Site): void {
  if (s.b.open) return skybridge(s);
  const p = plot(s, true), { l, ring, look, core: [x0, x1, z0, z1] } = p, grand = look.style === 'grand', h = grand ? 5.8 : 4.1, y = 1;
  l.prism(ring, 0, y, 0xb9b8b2); l.prism(inset(ring, 0.25), y, h, 0x6f8a94, 'trim', null);
  l.walls(ring, (w, n) => {
    w.box(0, n, y - 0.12, y, -0.1, 0.06, 0xf0c020);
    if (n < 2) return void w.box(0, n, y, h, -0.24, -0.1, 0xd9dcdc);
    const k = Math.max(1, Math.round(n / 2.6)), b = n / k;
    for (const i of range(k)) {
      const door = n > 9 && i % 5 === 2, z = -0.18; w.pane([[i * b + 0.05, y + (door ? 0.02 : 0.75)], [(i + 1) * b - 0.05, y + (door ? 0.02 : 0.75)], [(i + 1) * b - 0.05, h - 0.75], [i * b + 0.05, h - 0.75]], z, door ? 0x5a7884 : 0x86a6b0, 0, door ? 0x2b3236 : STEEL, 0.06);
      if (door) { w.box((i + 0.5) * b - 0.03, (i + 0.5) * b + 0.03, y, h - 0.75, z, z + 0.08, DARK); w.box(i * b, (i + 1) * b, h - 1, h - 0.75, z, 0.02, 0xd8332c); } else w.box(i * b, (i + 1) * b, y, y + 0.75, z, -0.08, grand ? 0xe4e6e5 : 0xc3c8c9);
      w.box(i * b - 0.07, i * b + 0.07, y, h, -0.25, -0.05, grand ? 0xf0f1f0 : 0x8d979b);
    }
  }, 0.4);
  l.prism(inset(ring, grand ? -0.9 : -0.5), h - 0.1, h + 0.35, grand ? 0xf2f3f2 : 0xd5d9da); l.prism(inset(ring, grand ? -0.94 : -0.54), h, h + 0.24, BLUE, 'trim', null);
  if (grand) { l.prism(inset(ring, 0.6), h + 0.35, h + 0.9, 0xc9d0d2); const w = x1 - x0; if (w > 24) l.box(x0 + w * 0.4, x0 + w * 0.6, h + 0.35, h + 2.6, z0 + 0.3, z1 - 0.3, 0x9fb7bf); }
  const m = (z0 + z1) / 2, half = Math.max(0.7, Math.min(1.3, (z1 - z0) / 2 - 0.3));
  for (const e of [-1, 1]) {
    const g = l.sub(e > 0 ? x1 : x0, m, (e * Math.PI) / 2), q = l.k.spot((e > 0 ? x1 : x0) + e * 5, m), r = s.index.nearestRoad(q.x, q.z, 2, (o) => o.cls !== 'path');
    s.board(g.k, 'halte', 0, h - 0.45, 0.02, half * 2.6, 0.45);
    if (r && r.edge < half + 0.1) continue;
    g.sweep([[[-half, 0, 8], [half, 0, 8], [half, 0.04, 8], [-half, 0.04, 8]], [[-half, 0, 0], [half, 0, 0], [half, y, 0], [-half, y, 0]]], 0xa9a8a2); for (const t of [-half, half]) g.line([[t, 1, 8], [t, y + 1, 0]], 0.04, STEEL); for (const z of spread(0.3, 7.8, 5)) for (const t of [-half, half]) g.tube([t, y * (1 - z / 8), z], [t, y * (1 - z / 8) + 1, z], 0.03, STEEL);
  }
  for (const e of [-1, 1]) s.board(l.sub((x0 + x1) / 2, e > 0 ? z1 : z0, e > 0 ? 0 : Math.PI).k, 'halte', 0, h + 0.13, grand ? 0.95 : 0.55, 4, 0.42);
  p.done();
}

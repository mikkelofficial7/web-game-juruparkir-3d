// Mosques, churches and temples. After Masjid Al Akhyar in Kemang (green waves
// along every floor), Masjid Nurul Amal in Cengkareng (cream and maroon arches),
// the churches of Cengkareng (white gable, red tiles) and the stacked maroon
// roofs with gold edges of Vihara Hemadhiro Mettavati.

import type { P2 } from '../geo/geometry2d';
import type { Kit } from './Kit';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import { patternUV } from './PatternArt';
import type { Site } from './Site';

type V3 = [number, number, number];
const GOLD = rgb(0xd8b04a), WHITE = rgb(0xf4f2ea);

/** Lower storeys and dome colours of the mosques seen by the start areas, and two common ones. */
const MOSQUES: Array<{ wall: number; band: number; dome: number; waves: boolean }> = [
  { wall: 0xf3e6de, band: 0x58b848, dome: 0x62bfa4, waves: true }, // Al Akhyar
  { wall: 0xf0ead8, band: 0x8a5a4e, dome: 0x4d8f63, waves: false }, // Nurul Amal
  { wall: 0xf5f4ee, band: 0x2f8a5b, dome: 0x2f8a5b, waves: false },
  { wall: 0xefe6cf, band: 0xc49a3c, dome: 0x3a78a8, waves: false },
];
const KNOWN_MOSQUE: Record<number, number> = { 510656756: 0, 220412504: 1 };

/** Onion dome in enamelled lozenges on a drum, with its crescent. */
function dome(s: Site, x: number, y: number, z: number, r: number, col: RGB, drum: RGB): void {
  const t = s.out('trim'), b = s.out('patterns'), lift = r * 0.35, seg = r > 2 ? 20 : 12, rings = r > 2 ? 9 : 6;
  t.tube([x, y, z], [x, y + lift, z], r * 0.92, r * 0.92, seg, drum);
  t.tube([x, y + lift * 0.75, z], [x, y + lift, z], r * 1.02, r * 1.02, seg, col, true);
  // Bulging a little over the drum, drawn in to a point at the top.
  const prof = (j: number): [number, number] => { const a = (j / rings) * Math.PI * 0.5; return [r * Math.cos(a) * (1 + 0.1 * Math.sin(a * 2)), r * 1.12 * Math.sin(a) + (j === rings ? r * 0.14 : 0)]; };
  const at = (i: number, j: number): V3 => { const [q, h] = prof(j), a = (i / seg) * Math.PI * 2; return [x + Math.cos(a) * q, y + lift + h, z + Math.sin(a) * q]; };
  const base: number[] = [];
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= rings; j++) {
    const p = at(i, j), a = (i / seg) * Math.PI * 2, e = (j / rings) * Math.PI * 0.5, n: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    // Every fourth of the way round shows the picture once, there and back, so no seam shows.
    const w = (i % (seg / 4)) / (seg / 4), half = Math.floor(i / (seg / 4)) % 2 ? 1 - w : w, uv = patternUV('dome', half, 1, j / rings, 1);
    base.push(b.vertex(p, n, uv[0], uv[1], shade(col, 1.25)));
  }
  const m = rings + 1;
  for (let i = 0; i < seg; i++) for (let j = 0; j < rings; j++) { const a = base[i * m + j], c = base[i * m + j + 1], d = base[(i + 1) * m + j + 1], e = base[(i + 1) * m + j]; b.tri(a, c, d); b.tri(a, d, e); }
  const top = y + lift + r * 1.24;
  t.tube([x, top, z], [x, top + r * 0.5 + 0.4, z], 0.05, 0.03, 6, GOLD);
  t.ball(x, top + r * 0.18, z, 0.14, 0.14, 0.14, GOLD, 8, 6);
  // Crescent.
  const cy = top + r * 0.5 + 0.62;
  for (let i = 0; i < 9; i++) { const a = -2.4 + (i / 9) * 4.8 - Math.PI / 2, c = a + 4.8 / 9; t.tube([x + Math.cos(a) * 0.22, cy + Math.sin(a) * 0.22, z], [x + Math.cos(c) * 0.22, cy + Math.sin(c) * 0.22, z], 0.035, 0.035, 5, GOLD); }
}

export function mosque(s: Site): void {
  const c = MOSQUES[KNOWN_MOSQUE[s.b.id] ?? s.b.id % MOSQUES.length], { b, box, k, L } = s, t = s.out('trim');
  const wall = rgb(b.colour ?? c.wall), band = rgb(c.band), col = rgb(b.roofColour ?? c.dome), levels = Math.min(b.levels, 4), H = Math.max(4.4, Math.min(b.height, levels * 4)), floor = H / levels;
  const small = s.area < 200;
  const turned: Kit[] = s.pens().map((pen) => { const o = pen.at(pen.w.len / 2, 0, 0); return s.k.x === o[0] && s.k.z === o[2] ? s.k : kitAt(o, pen.yaw, s.k); });
  s.pens().forEach((pen, i) => {
    const q = turned[i], len = pen.w.len;
    s.plain(pen, wall, 0, H, shade(wall, 0.7));
    if (pen.w.exposed && len > 2) {
      const n = Math.max(1, Math.floor(len / 2.7)), glass = s.out('glass'), pat = s.out('patterns');
      for (let l = 0; l < levels; l++) for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) / n - 0.5) * len, y = l * floor + 0.55, top = (l + 1) * floor - 0.75;
        if (pen.w === s.front && l === 0 && Math.abs(x) < 1.6) continue;
        s.arch(q, t, x, 0.82, y - 0.1, top + 0.12, 0.02, band, 1);
        // Lattice above, glass below.
        s.arch(q, pat, x, 0.68, y, top, 0.035, WHITE, 1, 'lattice');
        q.panel(glass, x - 0.6, x + 0.6, y + 0.05, y + (top - y) * 0.52, 0.05, 0x2f4a46, undefined, 2.5 + s.rnd() * 0.2);
      }
    }
    for (let l = 1; l <= levels; l++) {
      const y = l * floor;
      if (c.waves && pen.w.exposed) {
        // Al Akhyar's parapets rise and fall like waves, green under a white line.
        const n = Math.max(1, Math.round(len / 3.2)) * 6, up = (j: number) => Math.abs(Math.sin((j / 6) * Math.PI)) * 0.42;
        for (let j = 0; j < n; j++) {
          const u0 = (j / n) * len, u1 = ((j + 1) / n) * len, o = 0.3, y0 = y - 0.3, a = up(j), e = up(j + 1);
          t.quad(pen.at(u1, y0 + e * 0.8, o), pen.at(u0, y0 + a * 0.8, o), pen.at(u0, y0 + a + 0.5, o), pen.at(u1, y0 + e + 0.5, o), band);
          t.quad(pen.at(u1, y0 + e + 0.5, o), pen.at(u0, y0 + a + 0.5, o), pen.at(u0, y0 + a + 0.5, -0.1), pen.at(u1, y0 + e + 0.5, -0.1), WHITE);
          t.quad(pen.at(u0, y0 + a * 0.8, o), pen.at(u1, y0 + e * 0.8, o), pen.at(u1, y0 + e * 0.8, 0), pen.at(u0, y0 + a * 0.8, 0), shade(band, 0.6));
        }
      } else pen.box(t, -0.1, len + 0.1, y - 0.28, y + (l === levels ? 0.5 : 0.06), -0.1, 0.24, l === levels ? band : shade(band, 1.1));
      // Stepped points along the roof edge.
      if (l === levels && !c.waves) for (let u = 0.5; u < len - 0.2; u += 1) pen.box(t, u - 0.2, u + 0.2, y + 0.5, y + 0.8, -0.06, 0.12, WHITE);
    }
  });
  s.out('plaster').polygon(b.ring, H, rgb(0xa8a69c), 0.2);
  const at = (u: number, v: number): P2 => ({ x: box.cx + box.ux * u - box.uz * v, z: box.cz + box.uz * u + box.ux * v });
  const r = Math.min(small ? 1.7 : 4.6, box.hw * 0.62);
  dome(s, box.cx, H, box.cz, r, col, wall);
  // Little domes on the corners of a big one.
  if (s.area > 260 && s.boxy) for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = at(u * (box.hl - 1.3), v * (box.hw - 1.3)); dome(s, p.x, H, p.z, 0.85, col, wall); }

  if (!s.front) return;
  // Arcade in front of the doors.
  let n = Math.max(1, Math.min(5, Math.floor((L - 0.4) / 2.6)));
  const w = Math.min(3, (L - 0.4) / n);
  // Fewer arches where a tree or a wall stands in the way.
  while (n > 2 && !s.reach((-n * w) / 2, (n * w) / 2, 2.6, 1.6)) n -= 2;
  const x0 = (-n * w) / 2, high = Math.min(3.6, floor - 0.3);
  s.picture('woodDoor', -1.15, 1.15, 0.12, 2.5, 0.05);
  const d = s.reach(x0, -x0, 2.6, 1.6);
  if (d) {
    k.box(t, x0 - 0.15, -x0 + 0.15, high, high + 0.35, 0, d, wall);
    k.box(t, x0 - 0.25, -x0 + 0.25, high + 0.35, high + 0.62, d - 0.25, d + 0.12, band);
    k.box(t, x0, -x0, 0, 0.14, 0, d, 0xd9d4c4);
    const spring = high - Math.min(1.25, w / 2 - 0.1);
    for (let i = 0; i <= n; i++) { const x = x0 + i * w; k.box(t, x - 0.17, x + 0.17, 0, high, d - 0.36, d, wall); k.box(t, x - 0.22, x + 0.22, spring - 0.12, spring, d - 0.41, d + 0.05, band); s.solid(k, x - 0.18, x + 0.18, d - 0.36, d, high); }
    // Each opening closes in a pointed arch: the wall above it, piece by piece.
    for (let i = 0; i < n; i++) {
      const mid = x0 + (i + 0.5) * w, hw = w / 2 - 0.17, rise = high - 0.08 - spring, N = 10;
      const y = (q: number) => spring + rise * Math.pow(1 - Math.pow(Math.abs(q), 1.5), 0.8);
      for (let j = 0; j < N; j++) { const a = -1 + (2 * j) / N, e = a + 2 / N; for (const [z, back] of [[d, false], [d - 0.3, true]] as const) { const A = k.at(mid + a * hw, y(a), z), B = k.at(mid + e * hw, y(e), z), C = k.at(mid + e * hw, high, z), D = k.at(mid + a * hw, high, z); back ? t.quad(B, A, D, C, shade(wall, 0.9)) : t.quad(A, B, C, D, wall); } }
    }
  } else k.box(t, -1.8, 1.8, 2.75, 2.9, 0, 0.8, band);
  const y = Math.min(high + 1.15, H + 0.1);
  s.board(k, small ? 'musholla' : 'masjid', 0, d ? y : 3.25, d ? d - 0.25 : 0.1, Math.min(4.2, L * 0.7), small ? 0.5 : 0.72);
  s.glow(x0, -x0, d);
  s.keep(0, d + 2, 1.6, 2);
  // Minaret beside the entrance, or on the roof of a musholla.
  if (!small) {
    const m = s.settle(L / 2 - 0.5, d + 1.6, 0.95, 0.95, 9), p = m ? { x: m.x, z: m.z } : at(box.hl - 1.1, box.hw - 1.1), y0 = m ? 0 : H, up = H + 9;
    t.tube([p.x, y0, p.z], [p.x, y0 + (m ? 2.2 : 0.4), p.z], 0.95, 0.9, 8, band, true);
    t.tube([p.x, y0, p.z], [p.x, up, p.z], 0.68, 0.56, 12, wall);
    for (const q of [up - 5, up - 0.2]) { t.tube([p.x, q - 0.35, p.z], [p.x, q, p.z], 0.6, 1.05, 12, band); t.tube([p.x, q, p.z], [p.x, q + 0.55, p.z], 1.05, 1.05, 12, WHITE, true); }
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; t.tube([p.x + Math.cos(a) * 0.6, up, p.z + Math.sin(a) * 0.6], [p.x + Math.cos(a) * 0.6, up + 1.7, p.z + Math.sin(a) * 0.6], 0.08, 0.08, 6, wall); }
    for (const a of [0.5, 2.6, 4.7]) t.tube([p.x + Math.cos(a) * 0.5, up + 1.1, p.z + Math.sin(a) * 0.5], [p.x + Math.cos(a) * 0.95, up + 1.1, p.z + Math.sin(a) * 0.95], 0.06, 0.24, 10, rgb(0xb9bdbf), true); // loudspeakers
    dome(s, p.x, up + 1.65, p.z, 0.82, col, wall);
    if (m) s.solid(m, -0.8, 0.8, -0.8, 0.8, up);
  }
  s.monument(small ? 'musholla' : 'masjid', -L / 2 + 1, d + 5, 0xe9e4d6, 0.55);
}

/** A kit at the middle of another wall. */
function kitAt(o: V3, yaw: number, like: Kit): Kit {
  const p = like.put(0, 0, yaw - like.yaw);
  const dx = o[0] - like.x, dz = o[2] - like.z, c = Math.cos(yaw), s = Math.sin(yaw);
  return p.put(dx * c - dz * s, dx * s + dz * c);
}

/** Box of the footprint seen from the front: half width across, half depth, and a kit at its middle. */
function middle(s: Site): { m: Kit; hx: number; hz: number } {
  const { box, k } = s, across = Math.abs(Math.cos(k.yaw) * box.ux - Math.sin(k.yaw) * box.uz) > 0.7;
  let yaw = Math.atan2(-box.uz, box.ux) + (across ? 0 : Math.PI / 2);
  if (Math.cos(yaw - k.yaw) < 0) yaw += Math.PI;
  return { m: kitAt([box.cx, 0, box.cz], yaw, k), hx: across ? box.hl : box.hw, hz: across ? box.hw : box.hl };
}

/** Sloping sides from a ridge running front to back, hollowed by `bend` and swept up at the ends by `sweep`. */
function gable(k: Kit, b: MeshBatch, hx: number, z0: number, z1: number, y: number, rise: number, col: RGB, bend = 0, sweep = 0): void {
  const N = bend ? 6 : 1, M = sweep ? 8 : 1;
  const at = (e: number, i: number, j: number): V3 => {
    const q = i / N, r = j / M, far = Math.pow(Math.abs(r * 2 - 1), 3);
    return k.at(e * hx * (1 - q), y + rise * (q * (1 - bend) + q * q * bend) + sweep * far * (1 - q * 0.45), z0 + (z1 - z0) * r);
  };
  const l = Math.hypot(hx, rise) * 0.42, w = (z1 - z0) * 0.42;
  for (const e of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const A = at(e, i, j), B = at(e, i, j + 1), C = at(e, i + 1, j + 1), D = at(e, i + 1, j);
    const [u0, u1, v0, v1] = [(j / M) * w, ((j + 1) / M) * w, (i / N) * l, ((i + 1) / N) * l], lo = shade(col, 0.88 + 0.2 * (i / N)), hi = shade(col, 0.88 + 0.2 * ((i + 1) / N));
    if (e < 0) { b.quad(A, B, C, D, lo, [u0, v0, u1, v0, u1, v1, u0, v1], hi); b.quad(B, A, D, C, shade(col, 0.4), [u1, v0, u0, v0, u0, v1, u1, v1]); }
    else { b.quad(B, A, D, C, lo, [u1, v0, u0, v0, u0, v1, u1, v1], hi); b.quad(A, B, C, D, shade(col, 0.4), [u0, v0, u1, v0, u1, v1, u0, v1]); }
  }
}

function crossOn(k: Kit, t: MeshBatch, x: number, y: number, z: number, h: number, col: number): void {
  const w = h * 0.055;
  k.box(t, x - w, x + w, y, y + h, z - w, z + w, col);
  k.box(t, x - h * 0.3, x + h * 0.3, y + h * 0.62, y + h * 0.62 + w * 2, z - w, z + w, col);
}

export function church(s: Site): void {
  const { b, k, L } = s, t = s.out('trim'), pat = s.out('patternsLit'), warm = b.id % 2 === 0;
  const wall = rgb(b.colour ?? (warm ? 0xf2e7cc : 0xf5f4f0)), roof = rgb(b.roofColour ?? (warm ? 0x9c4a34 : 0x6d3a34)), edge = rgb(warm ? 0x7a4a34 : 0x8f9396);
  const H = Math.max(4.6, Math.min(b.height, 9));
  s.pens().forEach((pen) => {
    s.plain(pen, wall, 0, H, rgb(0x8d867a));
    const n = Math.max(1, Math.floor(pen.w.len / 3)), o = pen.at(pen.w.len / 2, 0, 0), q = kitAt(o, pen.yaw, k);
    pen.box(t, 0, pen.w.len, H - 0.25, H, 0, 0.18, edge);
    if (!pen.w.exposed || pen.w === s.front) return;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * pen.w.len;
      s.arch(q, t, x, 0.62, 0.95, H - 0.6, 0.02, WHITE, 1);
      s.arch(q, pat, x, 0.5, 1.08, H - 0.72, 0.035, WHITE, 1, 'glassArt');
      pen.box(t, x + pen.w.len / 2 - 0.2 + 1.45, x + pen.w.len / 2 + 0.2 + 1.45, 0, H - 0.9, 0, 0.32, shade(wall, 0.96));
    }
  });
  const { m, hx, hz } = middle(s), rise = Math.min(6.5, hx * 0.85);
  if (s.boxy && hx < 14) {
    gable(m, s.out('cleanTiles'), hx + 0.5, -hz - 0.35, hz + 0.35, H - 0.1, rise, roof);
    for (const z of [-hz, hz]) { const [a, c, d] = [m.at(-hx, H - 0.05, z), m.at(hx, H - 0.05, z), m.at(0, H + rise * 0.98, z)]; z > 0 ? t.triangle(a, c, d, wall) : t.triangle(c, a, d, wall); }
    for (const e of [-1, 1]) t.tube(m.at(e * (hx + 0.5), H - 0.12, hz + 0.36), m.at(0, H - 0.1 + rise, hz + 0.36), 0.1, 0.1, 6, WHITE);
    m.tube(s.out('cleanTiles'), [0, H + rise - 0.08, -hz - 0.35], [0, H + rise - 0.08, hz + 0.35], 0.12, b.roofColour ?? 0x7d3a2a, 6);
    // Rose window and the cross in the gable.
    if (rise > 2.4) { m.tube(t, [0, H + rise * 0.33, hz], [0, H + rise * 0.33, hz + 0.1], rise * 0.17, 0xf4f2ea, 20, rise * 0.17, true); const r = rise * 0.14, mid = m.at(0, H + rise * 0.33, hz + 0.115); for (let i = 0; i < 16; i++) { const p = (a: number): V3 => m.at(Math.cos(a) * r, H + rise * 0.33 + Math.sin(a) * r, hz + 0.115), uv = (a: number) => patternUV('glassArt', 0.5 + Math.cos(a) * 0.5, 1, 0.5 + Math.sin(a) * 0.5, 1).slice(0, 2), a = (i / 16) * Math.PI * 2, e = a + Math.PI / 8; pat.triangle(mid, p(a), p(e), WHITE, [...patternUV('glassArt', 0.5, 1, 0.5, 1).slice(0, 2), ...uv(a), ...uv(e)]); } }
    crossOn(m, t, 0, H + rise * 0.98, hz + 0.1, 1.7, 0xf4f2ea);
  } else s.tiled(roof, edge, 0.4, H, wall);
  if (!s.front) return;
  // Pointed doorway, windows either side, a small gabled porch.
  s.arch(k, t, 0, 1.45, 0, 3.55, 0.03, edge, 1);
  s.picture('woodDoor', -1.1, 1.1, 0.05, 2.35, 0.06);
  for (const e of [-1, 1]) for (let x = 2.8; x < L / 2 - 0.7; x += 2.4) { s.arch(k, t, e * x, 0.62, 0.95, H - 0.6, 0.02, WHITE, 1); s.arch(k, pat, e * x, 0.5, 1.08, H - 0.72, 0.035, WHITE, 1, 'glassArt'); }
  const d = s.reach(-2, 2, 2.6, 1.6);
  if (d) {
    for (const e of [-1, 1]) { k.box(t, e * 1.8 - 0.17, e * 1.8 + 0.17, 0, 3, d - 0.4, d - 0.06, wall); s.solid(k, e * 1.8 - 0.17, e * 1.8 + 0.17, d - 0.4, d - 0.06, 3); }
    k.box(t, -2.1, 2.1, 3, 3.2, 0, d, WHITE);
    gable(k, s.out('cleanTiles'), 2.35, 0, d + 0.25, 3.15, 1.5, roof);
    t.triangle(k.at(-2.1, 3.18, d - 0.02), k.at(2.1, 3.18, d - 0.02), k.at(0, 4.5, d - 0.02), wall);
    crossOn(k, t, 0, 3.4, d + 0.03, 0.9, 0x5a3a26);
    k.box(t, -2.1, 2.1, 0, 0.14, 0, d, 0xc9c4b6);
  }
  s.keep(0, d + 2, 1.6, 2);
  s.glow(-2, 2, d);
  // Bell tower with a spire.
  const tw = s.area > 130 ? s.settle(-L / 2 + 0.6, d + 2.2, 1.3, 1.3, 9) : null;
  if (tw) {
    const up = H + rise + 1.2;
    tw.box(t, -1.15, 1.15, 0, up, -1.15, 1.15, wall);
    for (const y of [0.9, up - 3.1, up - 0.15]) tw.box(t, -1.28, 1.28, y, y + 0.22, -1.28, 1.28, edge);
    for (let i = 0; i < 4; i++) { const f = tw.put(0, 0, (i * Math.PI) / 2); s.arch(f, s.out('patterns'), 0, 0.62, up - 2.75, up - 0.5, 1.165, WHITE, 1, 'louvre'); s.arch(f, pat, 0, 0.42, 2.4, 5, 1.165, WHITE, 1, 'glassArt'); }
    t.tube(tw.at(0, up, 0), tw.at(0, up + 4, 0), 1.75, 0.05, 4, roof);
    crossOn(tw, t, 0, up + 3.9, 0, 1.5, 0xd8b04a);
    s.solid(tw, -1.15, 1.15, -1.15, 1.15, up);
  }
  s.monument('gereja', L / 2 - 1, d + 5, 0x8d6a4c, 0.6);
}

export function temple(s: Site): void {
  const { b, k, L } = s, t = s.out('trim'), pat = s.out('patterns');
  // A kelenteng is red under gold tiles; a vihara cream under stacked maroon roofs.
  const names = [b.name, ...(b.tenants ?? [])].join(' '), china = /k[e]?lenteng|bio\b|tridharma|panglima|dewi|kwan|kong/i.test(names) || (!/thera|budd?ha|dham|metta/i.test(names) && b.id % 2 === 0);
  const wall = rgb(b.colour ?? (china ? 0xa9262a : 0xf1e2c2)), roof = rgb(b.roofColour ?? (china ? 0xd99a2b : 0x7a3230)), ridge = china ? 0x2f7a5a : 0xd8a93c;
  const H = Math.max(3.8, Math.min(b.height, 5.6)), { m, hx, hz } = middle(s), tiles = s.out('cleanTiles');
  for (const pen of s.pens()) {
    s.plain(pen, wall, 0, H, rgb(0x7d746a));
    pen.box(t, 0, pen.w.len, H - 0.5, H, 0, 0.14, china ? rgb(0x2a6b52) : GOLD);
    if (pen.w.exposed) s.pattern(pen, 'gold', 0.05, pen.w.len - 0.05, H - 0.45, H - 0.05, 0.15, 0.8, china ? rgb(0xf4e3b0) : WHITE);
    if (!pen.w.exposed) continue;
    const n = Math.max(1, Math.floor(pen.w.len / 3)), q = kitAt(pen.at(pen.w.len / 2, 0, 0), pen.yaw, k);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * pen.w.len;
      if (pen.w === s.front && Math.abs(x) < 2.3) continue;
      pen.box(t, (i / n) * pen.w.len, (i / n) * pen.w.len + 0.3, 0, H - 0.5, 0, 0.16, china ? rgb(0x7d1a1c) : GOLD);
      if (china) { q.tube(t, [x, 2.1, 0], [x, 2.1, 0.08], 0.75, 0xe3b548, 20, 0.75, true); q.tube(t, [x, 2.1, 0.08], [x, 2.1, 0.09], 0.62, 0x3a1a14, 20, 0.62, true); for (const e of [-0.3, 0, 0.3]) { q.box(t, x + e - 0.03, x + e + 0.03, 1.6, 2.6, 0.09, 0.12, 0xe3b548); q.box(t, x - 0.5, x + 0.5, 2.07 + e, 2.13 + e, 0.09, 0.12, 0xe3b548); } }
      else { s.arch(q, t, x, 0.72, 0.9, 3, 0.02, GOLD, 1); s.arch(q, pat, x, 0.58, 1, 2.85, 0.035, rgb(0xc98a4a), 1, 'lattice'); }
    }
  }
  t.polygon(b.ring, H, rgb(0x8d867a));
  if (s.boxy) {
    // Both have the ridge across for China, front to back for Siam.
    const r = china ? m.put(0, 0, Math.PI / 2) : m, across = china ? hz : hx, along = china ? hx : hz, rise = Math.min(4.4, across * (china ? 0.62 : 0.95));
    const tiers: Array<[number, number, number, number]> = china ? [[across + 0.9, along + 0.9, H, rise]] : [[across + 0.8, along + 0.9, H, rise * 0.72], [across * 0.74, along * 0.8, H + rise * 0.3, rise * 0.8], [across * 0.48, along * 0.58, H + rise * 0.68, rise * 0.75]];
    const long = china && along > across * 2;
    const parts = long ? [[0, along * 0.36, 0.9], [-0.66, along * 0.34, 0], [0.66, along * 0.34, 0]].map(([mid, half, lift]) => ({ r: r.put(0, along * mid), tier: [across + 0.9, half + 0.7, H + lift, rise * (lift ? 1 : 0.8)] as [number, number, number, number], main: !mid })) : tiers.map((tier) => ({ r, tier, main: true }));
    if (long) { const c = r.at(0, H + 0.45, 0); t.box(c[0], c[1], c[2], across * 2, 0.9, along * 0.72, wall, r.yaw); }
    for (const { r, tier: [x, z, y, up], main } of parts) {
      gable(r, tiles, x, -z, z, y, up, roof, 0.55, china ? 0.75 : 0.35);
      const lift = china ? 0.41 : 0.19;
      for (const e of [-1, 1]) {
        const [a, c, d] = [r.at(-x * 0.86, y + 0.02, e * (z - 0.55)), r.at(x * 0.86, y + 0.02, e * (z - 0.55)), r.at(0, y + up * 0.9, e * (z - 0.55))];
        e > 0 ? t.triangle(a, c, d, china ? wall : GOLD) : t.triangle(c, a, d, china ? wall : GOLD);
        // Gold boards down the edges, ending in a flame that curls up and out.
        for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { const g = (j: number): V3 => { const w = j / 5; return [q * x * (1 - w), y + up * (w * 0.45 + w * w * 0.55) + (china ? 0.75 : 0.35) * (1 - w * 0.45) + 0.06, e * z]; }; r.tube(t, g(i), g(i + 1), 0.09, ridge, 6); }
        for (const q of [-1, 1]) r.hose(t, [[q * x, y + (china ? 0.8 : 0.4), e * z], [q * (x + 0.35), y + (china ? 1.05 : 0.75), e * (z + 0.05)], [q * (x + 0.3), y + (china ? 1.55 : 1.35), e * (z + 0.1)]], 0.07, ridge, 3);
        r.hose(t, china ? [[0, y + up + lift, e * (z - 0.3)], [0, y + up + 0.75, e * z], [0, y + up + 1.35, e * (z + 0.35)]] : [[0, y + up + lift, e * z], [0, y + up + 0.8, e * (z + 0.35)], [0, y + up + 1.5, e * (z + 0.15)], [0, y + up + 1.9, e * (z + 0.4)]], 0.085, ridge, 4);
      }
      // Ridge, sagging in the middle.
      const M = 8; for (let i = 0; i < M; i++) { const g = (j: number): V3 => [0, y + up + (china ? 0.75 : 0.35) * 0.55 * Math.pow(Math.abs((j / M) * 2 - 1), 3) + 0.05, -z + (2 * z * j) / M]; r.tube(t, g(i), g(i + 1), 0.14, ridge, 6); }
      // Two dragons and the pearl between them.
      if (china && main) { r.tube(t, [0, y + up, 0], [0, y + up + 0.75, 0], 0.05, 0xe3b548, 6); const p = r.at(0, y + up + 0.85, 0); t.ball(p[0], p[1], p[2], 0.24, 0.24, 0.24, rgb(0xd5231d), 10, 8); for (const e of [-1, 1]) r.hose(t, [[0, y + up + 0.75, e * 0.7], [0, y + up + 0.35, e * 1.1], [0, y + up + 0.65, e * 1.6], [0, y + up + 0.2, e * 2.2], [0, y + up + 0.5, e * Math.min(2.8, z - 0.6)]], 0.1, 0x2f8a5b, 4); }
    }
  } else s.tiled(roof, rgb(ridge), 0.5, H, wall);
  if (!s.front) return;
  s.picture('woodDoor', -1.2, 1.2, 0.15, 2.7, 0.06, china ? rgb(0xff5a50) : WHITE);
  // Porch on round columns, lanterns, lions or a bell, the censer in the yard.
  const half = Math.min(4, L / 2 - 0.1), d = s.reach(-half, half, 2.8, 1.6);
  if (d) {
    k.box(t, -half, half, 0, 0.18, 0, d, 0xb9b2a4);
    k.box(t, -half, half, 3.05, 3.4, d - 0.35, d - 0.05, china ? 0x2a6b52 : 0xd8b04a);
    // Tiles run from the wall down over the columns.
    const y1 = Math.min(H - 0.55, 4.3), w = half * 0.84;
    tiles.quad(k.at(-half - 0.5, 3.3, d + 0.5), k.at(half + 0.5, 3.3, d + 0.5), k.at(half + 0.2, y1, 0.05), k.at(-half - 0.2, y1, 0.05), roof, [0, 0, w, 0, w, 1.2, 0, 1.2]);
    t.quad(k.at(half + 0.5, 3.27, d + 0.5), k.at(-half - 0.5, 3.27, d + 0.5), k.at(-half - 0.2, y1 - 0.05, 0.05), k.at(half + 0.2, y1 - 0.05, 0.05), rgb(0x5a2018));
    for (const e of [-1, 1]) for (const x of half > 2.6 ? [half - 0.3, 1.5] : [half - 0.3]) {
      k.tube(t, [e * x, 0.18, d - 0.2], [e * x, 3.1, d - 0.2], 0.17, china ? 0xb81d22 : 0xc79a3a, 12);
      k.tube(t, [e * x, 0.18, d - 0.2], [e * x, 0.45, d - 0.2], 0.27, 0xd9d2c0, 12, 0.2, true);
      s.solid(k, e * x - 0.18, e * x + 0.18, d - 0.38, d - 0.02, 3);
      if (china) lantern(k, s, e * (x - 0.75), 2.62, d - 0.1);
    }
  }
  s.board(k, china ? 'kelenteng' : 'vihara', 0, d ? 2.85 : 3.1, d ? d - 0.05 : 0.05, 2.4, 0.42);
  s.keep(0, d + 1.4, 1.1, 1.4);
  for (const e of [-1, 1]) { const g = s.settle(e * 1.9, d + 0.9, 0.35, 0.4, 3); if (g) { guardian(g, t, china, e); s.solid(g, -0.35, 0.35, -0.4, 0.4, 1.5); } }
  const urn = s.settle(0, d + 3.8, 0.5, 0.5, 6);
  if (urn) {
    for (let i = 0; i < 3; i++) { const a = i * 2.09; urn.tube(t, [Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33], [Math.cos(a) * 0.28, 0.4, Math.sin(a) * 0.28], 0.07, 0xb8862c, 6); }
    urn.tube(t, [0, 0.36, 0], [0, 0.85, 0], 0.34, 0xc9962f, 14, 0.46, true);
    for (let i = 0; i < 6; i++) urn.tube(t, [Math.cos(i) * 0.2, 0.8, Math.sin(i * 2) * 0.2], [Math.cos(i) * 0.22, 1.35, Math.sin(i * 2) * 0.22], 0.012, 0xc4322c, 4);
    s.solid(urn, -0.42, 0.42, -0.42, 0.42, 0.9);
  }
  s.glow(-2, 2, d);
}

function lantern(k: Kit, s: Site, x: number, y: number, z: number): void {
  const t = s.out('trim'), p = k.at(x, y, z);
  s.out('lamp').ball(p[0], p[1], p[2], 0.23, 0.2, 0.23, rgb(0xd8261f), 10, 7);
  for (const e of [-0.2, 0.16]) k.tube(t, [x, y + e, z], [x, y + e + 0.05, z], 0.11, 0xe3b548, 10, 0.11, true);
  k.tube(t, [x, y - 0.42, z], [x, y - 0.18, z], 0.02, 0xe3b548, 5);
  k.tube(t, [x, y + 0.2, z], [x, y + 0.5, z], 0.008, 0x3a1a14, 3);
}

/** Stone lion for a kelenteng, seated golden Buddha for a vihara. */
function guardian(k: Kit, t: MeshBatch, china: boolean, side: number): void {
  k.box(t, -0.34, 0.34, 0, 0.55, -0.38, 0.38, china ? 0x9d998f : 0xe6dcc4);
  const ball = (x: number, y: number, z: number, r: V3, col: number) => { const p = k.at(x, y, z); t.ball(p[0], p[1], p[2], r[0], r[1], r[2], rgb(col), 10, 7); };
  if (china) {
    const c = 0xb5b0a4;
    ball(0, 0.85, -0.08, [0.24, 0.34, 0.27], c); ball(0, 1.22, 0.1, [0.25, 0.25, 0.25], c); ball(0, 1.15, 0.31, [0.13, 0.11, 0.1], c);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 1.3 - 0.45; ball(Math.cos(a) * 0.25, 1.24 + Math.sin(a) * 0.23, 0.02, [0.08, 0.08, 0.08], 0x9d998f); }
    for (const e of [-0.14, 0.14]) { k.tube(t, [e, 1, 0.12], [e, 0.55, 0.26], 0.075, c, 7); ball(e, 1.27, 0.33, [0.035, 0.035, 0.03], 0x2a2622); }
    ball(side * 0.14, 0.62, 0.3, [0.1, 0.1, 0.1], 0xc9c4b6);
  } else {
    const c = 0xd9a62e;
    ball(0, 0.66, 0.02, [0.34, 0.12, 0.3], c); ball(0, 0.95, -0.02, [0.19, 0.27, 0.14], c); ball(0, 1.3, 0, [0.12, 0.15, 0.13], c); ball(0, 1.46, -0.01, [0.06, 0.07, 0.06], c);
    for (const e of [-1, 1]) k.tube(t, [e * 0.2, 1.08, 0], [e * 0.1, 0.75, 0.2], 0.05, c, 7);
  }
}

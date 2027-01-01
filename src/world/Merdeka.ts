// The edge of Merdeka Square: the green fence round the park, and on Jalan Medan Merdeka Barat the
// concrete barriers, clipped hedges and palms between the two carriageways.

import type { Steps } from '../app/steps';
import { FENCES } from '../geo/Merdeka';
import type { P2 } from '../geo/geometry2d';
import { toMap, type PlacedLandmark } from '../geo/Landmarks';
import type { MapData } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { Kit } from './Kit';
import { MeshBatch } from './MeshBatch';
import type { PropKey } from './Props';
import type { StreetIndex } from './RoadBuilder';
import type { Batches } from './Walls';

/** The four streets round the square. */
export const AROUND_MONAS = /^Jalan Medan Merdeka/;
const BARRIERS = 'Jalan Medan Merdeka Barat';

/** Fence: a post every `bay` metres. Barrier: blocks of `block` metres, a way through for walkers after every `run` of them. */
const FENCE = { bay: 3, high: 2.2 }, BARRIER = { block: 2.4, run: 14, high: 0.82, off: 0.55 };
const GREEN = 0x2f6b4a, WHITE = 0xe9e7df, YELLOW = 0xe0a81e, CONCRETE = 0xb9b4a9;

export interface SquareSite {
  /** Where the monument stands, from wherever this stretch of map is. */
  tower: PlacedLandmark;
  map: MapData;
  index: StreetIndex;
  get: Batches;
  collision: CollisionWorld;
  owns: (p: P2) => boolean;
  barred: (x: number, z: number) => boolean;
  put: (key: PropKey, x: number, z: number, r: number, o?: { yaw?: number; scale?: number; tint?: number }) => void;
  take: (x: number, z: number) => void;
}

/** The fence's bays on the map: each open, dry and off every street and path. */
export function fenceBays(s: Pick<SquareSite, 'tower' | 'index' | 'owns' | 'barred' | 'collision'>): Array<[P2, P2]> {
  const out: Array<[P2, P2]> = [];
  for (const line of FENCES) {
    const pts = line.map((p) => toMap(s.tower, p));
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(l / FENCE.bay));
      const at = (t: number): P2 => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      for (let k = 0; k < n; k++) {
        const [p, q, m] = [at(k / n), at((k + 1) / n), at((k + 0.5) / n)];
        if (!s.owns(m)) continue;
        if ([p, m, q].every((c) => s.index.isOpen(c.x, c.z, 0.45) && !s.barred(c.x, c.z) && !s.collision.wetAt(c.x, c.z))) out.push([p, q]);
      }
    }
  }
  return out;
}

/** Places between the carriageways: on the side of the western one that looks to the tower. */
function* median(s: SquareSite): Generator<{ x: number; z: number; nx: number; nz: number; wide: number; step: number }> {
  for (const r of s.map.roads) {
    if (r.name !== BARRIERS || !r.drivable) continue;
    let gone = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 0.1) continue;
      const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l];
      for (; gone < l; gone += BARRIER.block) {
        const x = a.x + ux * gone, z = a.z + uz * gone, side = (s.tower.x - x) * -uz + (s.tower.z - z) * ux > 0 ? 1 : -1, [nx, nz] = [-uz * side, ux * side];
        const from = r.width / 2, at = (t: number): P2 => ({ x: x + nx * (from + t), z: z + nz * (from + t) });
        if (!s.owns({ x, z })) continue;
        // The first open ground on the way over, past the bus lane if that runs alongside, up to the next street.
        let start = 0, wide = 0;
        for (let t = 0.2; t < 60; t += 0.4) {
          const p = at(t);
          if (s.index.isOpen(p.x, p.z, 0.05)) continue;
          if (t - start >= 4) { wide = t - start; break; }
          start = t + 0.4;
        }
        if (!wide) continue;
        const edge = at(start), far = at(start + wide + 0.5), road = s.index.nearestRoad(far.x, far.z, 8, (q) => q.drivable && (q.cls === 'primary' || q.cls === 'secondary'));
        if (road) yield { ...edge, nx, nz, wide, step: BARRIER.block };
      }
      gone -= l;
    }
  }
}

export function* buildMerdeka(s: SquareSite): Steps {
  const t = s.get('trim'), few = MeshBatch.lod < 1, { collision } = s;
  let n = 0;
  for (const [a, b] of fenceBays(s)) {
    if (n++ % 20 === 0) yield;
    const l = Math.hypot(b.x - a.x, b.z - a.z), k = new Kit((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(a.z - b.z, b.x - a.x)), h = l / 2;
    k.box(t, -h - 0.14, -h + 0.14, 0, FENCE.high + 0.1, -0.14, 0.14, WHITE);
    k.box(t, -h - 0.19, -h + 0.19, FENCE.high + 0.1, FENCE.high + 0.18, -0.19, 0.19, WHITE);
    k.box(t, -h + 0.14, h - 0.14, 0, 0.3, -0.1, 0.1, 0xcfcabd);
    for (const y of [0.42, FENCE.high - 0.25]) k.box(t, -h + 0.14, h - 0.14, y, y + 0.05, -0.02, 0.02, GREEN);
    const bars = few ? 7 : 15;
    for (let i = 1; i <= bars; i++) { const x = -h + 0.14 + ((l - 0.28) * i) / (bars + 1); k.tube(t, [x, 0.3, 0], [x, FENCE.high, 0], 0.016, GREEN, 4, 0.01); }
    collision.addPolygon([[-h - 0.1, -0.1], [h + 0.1, -0.1], [h + 0.1, 0.1], [-h - 0.1, 0.1]].map(([x, z]) => k.spot(x, z)), FENCE.high);
    for (const x of [-1, 0, 1]) { const p = k.spot(x, 0); s.take(p.x, p.z); }
    // Big shade trees just inside it.
    if (n % 3 === 0) {
      const inward = (s.tower.x - a.x) * Math.sin(k.yaw) + (s.tower.z - a.z) * Math.cos(k.yaw) > 0 ? 1 : -1, p = k.spot(0, inward * (4.5 + (n % 5)));
      if (s.index.isOpen(p.x, p.z, 1.2) && !s.barred(p.x, p.z) && !collision.blocked(p.x, p.z, 0.5)) s.put('treeWide', p.x, p.z, 0.3, { yaw: n, scale: 1.15 + ((n * 7) % 10) * 0.035, tint: 0.82 + ((n * 3) % 7) * 0.04 });
    }
    if (n % 2) { const p = k.spot(0.6, -0.7), q = k.spot(-0.7, 0.75); for (const c of [p, q]) if (s.index.isOpen(c.x, c.z, 0.5)) s.put('shrub', c.x, c.z, 0, { yaw: n, scale: 0.9 }); }
  }
  let i = 0;
  for (const m of median(s)) {
    if (i % 12 === 0) yield;
    const k = new Kit(m.x + m.nx * BARRIER.off, m.z + m.nz * BARRIER.off, Math.atan2(m.nx, m.nz)), h = m.step / 2, gap = i++ % (BARRIER.run + 1) === BARRIER.run;
    const open = (x: number, z: number, r: number) => { const p = k.spot(x, z); return s.index.isOpen(p.x, p.z, r) && !s.barred(p.x, p.z) && !collision.blocked(p.x, p.z, 0.2) && !s.index.roofed(p.x, p.z, 0.3, 2); };
    const side = h - 0.5; // short of the block before it
    if (!gap && open(-side, 0, 0.1) && open(side, 0, 0.1)) {
      // Wide at the foot, steep above, a yellow band along the top.
      const c = s.get('cast'), shape: Array<[number, number]> = [[-0.3, 0], [-0.3, 0.1], [-0.14, 0.34], [-0.1, BARRIER.high], [0.1, BARRIER.high], [0.14, 0.34], [0.3, 0.1], [0.3, 0]];
      const e = h - 0.03;
      for (let j = 1; j < shape.length; j++) { const [[z0, y0], [z1, y1]] = [shape[j - 1], shape[j]]; c.quad(k.at(-e, y0, z0), k.at(-e, y1, z1), k.at(e, y1, z1), k.at(e, y0, z0), [0.73, 0.71, 0.66]); }
      for (const x of [-e, e]) { const v = shape.map(([z, y]) => k.at(x, y, z)), o = k.at(x, 0.3, 0); for (let j = 1; j < v.length; j++) x > 0 ? c.triangle(o, v[j], v[j - 1], [0.6, 0.58, 0.54]) : c.triangle(o, v[j - 1], v[j], [0.6, 0.58, 0.54]); }
      k.box(t, -e, e, BARRIER.high - 0.12, BARRIER.high + 0.01, -0.125, 0.125, YELLOW);
      k.box(t, -0.14, 0.14, 0.4, 0.47, -0.17, -0.12, YELLOW);
      collision.addPolygon([[-h, -0.28], [h, -0.28], [h, 0.28], [-h, 0.28]].map(([x, z]) => k.spot(x, z)), BARRIER.high);
      const p = k.spot(0, 0); s.take(p.x, p.z);
    }
    if (m.wide < 6 || gap) continue;
    // A clipped hedge, and palms in the grass before it.
    const z = Math.min(m.wide * 0.5, 6);
    if (Math.floor(i / 6) % 5 < 4 && open(-side, z, 0.7) && open(side, z, 0.7)) {
      k.box(s.get('grass'), -h, h, 0, 0.62, z - 0.45, z + 0.45, 0xb9d68a);
      for (const x of few ? [0] : [-0.8, 0, 0.8]) { const p = k.spot(x, z); s.put('shrub', p.x, p.z, 0, { yaw: i + x, scale: 0.85, tint: 1.05 }); }
    }
    if (i % 6 === 2 && open(0, z * 0.5, 0.8)) { const p = k.spot(0, z * 0.5); s.put('palm', p.x, p.z, 0.2, { yaw: i, scale: 0.72 + (i % 4) * 0.08 }); }
    if (i % 5 === 4 && m.wide > 9 && open(0, m.wide * 0.72, 1.2)) { const p = k.spot(0, m.wide * 0.72); s.put('treeWide', p.x, p.z, 0.3, { yaw: i, scale: 1.1 + (i % 3) * 0.1 }); }
  }
}

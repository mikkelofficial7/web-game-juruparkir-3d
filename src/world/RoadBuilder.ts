// Streets as real 3D surfaces: carriageways, junctions, kerbs, pavements,
// gutters, lane markings and zebra crossings, all from OSM centrelines.

import type { Steps } from '../app/steps';
import { closestOnSegment, dist, Grid, pointInPolygon, polylineLength, type P2 } from '../geo/geometry2d';
import { HighIndex } from '../geo/Highways';
import { offsetPolyline } from '../geo/RoadGraph';
import type { Building, MapData, Road, RoadClass } from '../geo/types';
import type { LotLayout } from '../sim/LotLayout';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';

/** Height of each kind of street over open ground, so the bigger lies on top where they meet. */
export const LIFT: Record<RoadClass, number> = { path: 0.012, service: 0.016, living: 0.02, residential: 0.024, tertiary: 0.028, secondary: 0.032, primary: 0.036 };
const TONE: Record<RoadClass, RGB> = {
  path: rgb(0xd8d2c6), service: rgb(0xd2cfc8), living: rgb(0xcfccc6), residential: rgb(0xc9c7c3), tertiary: rgb(0xbdbcbb), secondary: rgb(0xb2b2b3), primary: rgb(0xacacae),
};
const WHITE = rgb(0xe4e2da);
const YELLOW = rgb(0xd9a92a);
const KERB = rgb(0xc9c5ba);

interface Seg {
  a: P2;
  b: P2;
  road: Road;
}

/** Spatial queries about streets and footprints, shared by several builders. */
export class StreetIndex {
  private segs = new Grid<Seg>(14);
  private blds = new Grid<Building>(14);

  /** Decks, railways and the like (geo/Highways). */
  readonly high: HighIndex;

  constructor(readonly map: MapData) {
    this.high = new HighIndex(map.highs);
    for (const road of map.roads) {
      for (let i = 1; i < road.pts.length; i++) {
        const [a, b] = [road.pts[i - 1], road.pts[i]];
        const m = road.width / 2;
        this.segs.insert({ a, b, road }, Math.min(a.x, b.x) - m, Math.min(a.z, b.z) - m, Math.max(a.x, b.x) + m, Math.max(a.z, b.z) + m);
      }
    }
    for (const b of map.buildings) {
      const xs = b.ring.map((p) => p.x);
      const zs = b.ring.map((p) => p.z);
      this.blds.insert(b, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
    }
  }

  /** Closest street edge: distance from its kerb line (negative = on the road). */
  nearestRoad(x: number, z: number, max: number, want?: (r: Road) => boolean): { edge: number; road: Road; x: number; z: number } | null {
    let best: { edge: number; road: Road; x: number; z: number } | null = null;
    for (const s of this.segs.query(x - max, z - max, x + max, z + max)) {
      if (want && !want(s.road)) continue;
      const h = closestOnSegment(x, z, s.a.x, s.a.z, s.b.x, s.b.z);
      const edge = h.d - s.road.width / 2;
      if (edge < max && (!best || edge < best.edge)) best = { edge, road: s.road, x: h.x, z: h.z };
    }
    return best;
  }

  /** Every street within r of a spot. */
  roadsAt(x: number, z: number, r: number): Set<Road> {
    return new Set([...this.segs.query(x - r, z - r, x + r, z + r)].map((s) => s.road));
  }

  buildingAt(x: number, z: number, not?: Building): Building | null {
    for (const b of this.blds.query(x, z, x, z)) if (b !== not && pointInPolygon({ x, z }, b.ring)) return b;
    return null;
  }

  /** In the built-up city: a street for vehicles or a building within 40 m (the maps know that much beyond their edges). */
  builtUp(x: number, z: number): boolean {
    const R = 40;
    if (this.nearestRoad(x, z, R, (r) => r.drivable)) return true;
    for (const b of this.blds.query(x - R, z - R, x + R, z + R)) {
      if (b.ring.some((p, i) => { const q = b.ring[(i + 1) % b.ring.length]; return closestOnSegment(x, z, p.x, p.z, q.x, q.z).d < R; })) return true;
    }
    return false;
  }

  /** A toll road, ramp, busway or railway on the ground here, or too low above it to stand under. */
  lowAt(x: number, z: number, r: number): boolean {
    return !!this.high.at(x, z, r, (_, h) => h < 3);
  }
  /** A deck above this spot that something `tall` metres high would reach. */
  roofed(x: number, z: number, r: number, tall: number): boolean {
    return !!this.high.at(x, z, r, (l, h) => h < tall + (l.kind === 'foot' ? 0.6 : 2.2));
  }

  /** Free of buildings and carriageways within r. */
  isOpen(x: number, z: number, r: number): boolean {
    const road = this.nearestRoad(x, z, r + 0.01);
    if ((road && road.edge < r) || this.lowAt(x, z, r)) return false;
    for (const b of this.blds.query(x - r, z - r, x + r, z + r)) {
      if (pointInPolygon({ x, z }, b.ring)) return false;
      for (let i = 0; i < b.ring.length; i++) {
        const p = b.ring[i];
        const q = b.ring[(i + 1) % b.ring.length];
        if (closestOnSegment(x, z, p.x, p.z, q.x, q.z).d < r) return false;
      }
    }
    return true;
  }
}

export interface RoadMeshes {
  asphalt: MeshBatch;
  path: MeshBatch;
  paint: MeshBatch;
  paving: MeshBatch;
  trim: MeshBatch;
  /** Centre lines pedestrians can follow. */
  walkways: P2[][];
  /** Kerbside spots for lamps, poles and trees: position + direction away from the street. */
  kerbs: Array<{ x: number; z: number; nx: number; nz: number; s: number; road: Road; run: number }>;
  /** Raised pavement slabs, one quad per stretch, to stand people on. */
  pavements: Array<{ ring: P2[]; top: number }>;
  /** Drains and their lids beside the smaller streets: stepped on, but no pavement. */
  drains: Array<{ ring: P2[]; top: number }>;
}

export function* buildRoads(map: MapData, index: StreetIndex, lot: LotLayout): Steps<RoadMeshes> {
  const m: RoadMeshes = { asphalt: new MeshBatch(), path: new MeshBatch(), paint: new MeshBatch(), paving: new MeshBatch(), trim: new MeshBatch(), walkways: [], kerbs: [], pavements: [], drains: [] };
  const degree = new Map<number, number>();
  for (const r of map.roads) for (const id of r.nodeIds) degree.set(id, (degree.get(id) ?? 0) + 1);

  let run = 0;
  for (const r of map.roads) {
    const y = LIFT[r.cls];
    const batch = r.cls === 'path' ? m.path : m.asphalt;
    ribbon(batch, r.pts, r.width / 2, y, TONE[r.cls]);
    // Round joints so junctions and bends have no notches.
    r.pts.forEach((p, i) => {
      if (i === 0 || i === r.pts.length - 1 || (degree.get(r.nodeIds[i]) ?? 0) > 1) disc(batch, p, r.width / 2, y, TONE[r.cls]);
    });
    if (r.cls === 'path') {
      if (polylineLength(r.pts) > 14) m.walkways.push(r.pts);
      continue;
    }
    markings(m.paint, r, index, y + 0.004);
    for (const side of [1, -1] as const) {
      kerbSide(m, r, side, index, lot, run++);
      yield;
    }
  }

  for (const poi of map.pois) {
    if (poi.kind !== 'crossing') continue;
    const hit = index.nearestRoad(poi.at.x, poi.at.z, 1, (r) => r.drivable && r.cls !== 'service');
    if (hit) zebra(m.paint, hit.road, { x: hit.x, z: hit.z });
  }
  // One crossing by the lot, clear of the driveways, so customers can get across.
  const front = index.nearestRoad(lot.width / 2 + 9, lot.roadZ, 4, (r) => r.cls !== 'path');
  if (front) zebra(m.paint, front.road, { x: front.x, z: front.z });
  return m;
}

function ribbon(b: MeshBatch, pts: P2[], hw: number, y: number, col: RGB): void {
  const l = offsetPolyline(pts, hw);
  const r = offsetPolyline(pts, -hw);
  const base = b.vertexCount;
  pts.forEach((_, i) => {
    b.vertex([l[i].x, y, l[i].z], [0, 1, 0], l[i].x / 6, -l[i].z / 6, col, 1);
    b.vertex([r[i].x, y, r[i].z], [0, 1, 0], r[i].x / 6, -r[i].z / 6, col, -1);
  });
  for (let i = 0; i + 1 < pts.length; i++) {
    const k = base + i * 2;
    b.tri(k, k + 1, k + 3);
    b.tri(k, k + 3, k + 2);
  }
}

function disc(b: MeshBatch, p: P2, r: number, y: number, col: RGB): void {
  const n = 14;
  const c = b.vertex([p.x, y, p.z], [0, 1, 0], p.x / 6, -p.z / 6, col, 0.45);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = p.x + Math.cos(t) * r;
    const z = p.z - Math.sin(t) * r;
    b.vertex([x, y, z], [0, 1, 0], x / 6, -z / 6, col, 0.45);
    if (i) b.tri(c, c + i, c + i + 1);
  }
}

/** Flat painted rectangle centred at (x, z) along heading (ux, uz). */
export function stripe(b: MeshBatch, x: number, z: number, ux: number, uz: number, len: number, wid: number, y: number, col: RGB): void {
  const hx = (ux * len) / 2, hz = (uz * len) / 2;
  const nx = (-uz * wid) / 2, nz = (ux * wid) / 2;
  b.quad([x - hx + nx, y, z - hz + nz], [x + hx + nx, y, z + hz + nz], [x + hx - nx, y, z + hz - nz], [x - hx - nx, y, z - hz - nz], col);
}

/** Walk a polyline in even steps. */
export function eachStep(pts: P2[], step: number, f: (x: number, z: number, ux: number, uz: number, s: number) => void, start = step / 2): void {
  let s = 0;
  let next = start;
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i - 1], pts[i]);
    if (l < 1e-6) continue;
    const ux = (pts[i].x - pts[i - 1].x) / l;
    const uz = (pts[i].z - pts[i - 1].z) / l;
    while (next <= s + l) {
      f(pts[i - 1].x + ux * (next - s), pts[i - 1].z + uz * (next - s), ux, uz, next);
      next += step;
    }
    s += l;
  }
}

const isCarriageway = (own: Road) => (o: Road) => o !== own && o.id !== own.id && o.cls !== 'path';

function markings(b: MeshBatch, r: Road, index: StreetIndex, y: number): void {
  const major = r.cls === 'primary' || r.cls === 'secondary';
  const clear = (x: number, z: number) => !index.nearestRoad(x, z, 2.5, isCarriageway(r));
  if ((major || r.cls === 'tertiary') && r.width >= 5.5) {
    const lanes = r.oneway ? Math.max(1, Math.round(r.width / 3.3)) : 2;
    for (let k = 1; k < lanes; k++) {
      const line = offsetPolyline(r.pts, r.width * (k / lanes - 0.5));
      eachStep(line, 5, (x, z, ux, uz) => clear(x, z) && stripe(b, x, z, ux, uz, 2.4, 0.13, y, WHITE));
    }
  }
  if (major) {
    for (const side of [1, -1]) {
      eachStep(offsetPolyline(r.pts, side * (r.width / 2 - 0.28)), 3, (x, z, ux, uz) => clear(x, z) && stripe(b, x, z, ux, uz, 3.02, 0.11, y, r.oneway && side < 0 ? YELLOW : WHITE));
    }
  }
}

function zebra(b: MeshBatch, r: Road, at: P2): void {
  let best = { d: Infinity, ux: 1, uz: 0 };
  for (let i = 1; i < r.pts.length; i++) {
    const [p, q] = [r.pts[i - 1], r.pts[i]];
    const h = closestOnSegment(at.x, at.z, p.x, p.z, q.x, q.z);
    const l = dist(p, q) || 1;
    if (h.d < best.d) best = { d: h.d, ux: (q.x - p.x) / l, uz: (q.z - p.z) / l };
  }
  const n = Math.floor((r.width - 0.4) / 0.95);
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * 0.95;
    stripe(b, at.x - best.uz * o, at.z + best.ux * o, best.ux, best.uz, 2.8, 0.5, LIFT[r.cls] + 0.006, WHITE);
  }
}

/** Raised pavement with a kerb on larger streets, a concrete gutter elsewhere. */
function kerbSide(m: RoadMeshes, r: Road, side: 1 | -1, index: StreetIndex, lot: LotLayout, run: number): void {
  const wide = r.sidewalk && r.cls !== 'residential' && r.cls !== 'living' && r.cls !== 'service';
  const hw = r.width / 2;
  const line = offsetPolyline(r.pts, side * hw);
  type S = { x: number; z: number; nx: number; nz: number; w: number; s: number };
  let cur: S[] = [];
  const half = lot.width / 2;

  const flush = () => {
    if (cur.length > 2) emit(cur);
    cur = [];
  };
  const emit = (ss: S[]) => {
    const top = wide ? 0.15 : 0.06;
    const batch = wide ? m.paving : m.trim;
    const col = wide ? rgb(0xc8c4bc) : rgb(0x9a968c);
    const band = 0.2;
    for (let i = 1; i < ss.length; i++) {
      const [p, q] = [ss[i - 1], ss[i]];
      const P = (s: S, o: number, y: number): [number, number, number] => [s.x + s.nx * o, y, s.z + s.nz * o];
      const quad = (b: MeshBatch, o0: number, y0: number, o1: number, y1: number, w0: number, w1: number, c: RGB) => {
        const a = P(p, o0 * w0, y0), d = P(p, o1 * w0, y1), e = P(q, o1 * w1, y1), f = P(q, o0 * w1, y0);
        const uv = (v: number[]) => [v[0] / 2, -v[2] / 2];
        side > 0 ? b.quad(a, f, e, d, c, [...uv(a), ...uv(f), ...uv(e), ...uv(d)]) : b.quad(f, a, d, e, c, [...uv(f), ...uv(a), ...uv(d), ...uv(e)]);
      };
      if (wide) {
        const kc = Math.floor(p.s / 1.2) % 2 && r.cls !== 'tertiary' ? rgb(0x3a3b3d) : KERB; // painted kerbs on main roads
        quad(m.trim, 0, 0, 0, top, 1, 1, shade(kc, 0.8));
        quad(m.trim, 0, top, band, top, 1, 1, kc);
        const a = P(p, band, top), d = P(p, p.w, top), e = P(q, q.w, top), f = P(q, band, top);
        m.pavements.push({ ring: [P(p, 0, top), P(p, p.w, top), P(q, q.w, top), P(q, 0, top)].map(([x, , z]) => ({ x, z })), top });
        const uv = (v: number[]) => [v[0] / 2, -v[2] / 2];
        // 2 at the kerb to 3 at the back: where the shader lays the guiding blocks.
        const [m0, m1] = p.w > 1.4 && q.w > 1.4 && r.cls !== 'tertiary' ? [2, 3] : [1, 1];
        side > 0 ? batch.quad(a, f, e, d, col, [...uv(a), ...uv(f), ...uv(e), ...uv(d)], col, m0, m1) : batch.quad(f, a, d, e, col, [...uv(f), ...uv(a), ...uv(d), ...uv(e)], col, m0, m1);
        const g = P(p, p.w, 0), h = P(q, q.w, 0);
        side > 0 ? m.trim.quad(h, g, d, e, shade(KERB, 0.7)) : m.trim.quad(g, h, e, d, shade(KERB, 0.7));
      } else {
        quad(m.trim, 0, 0.01, 0, top, 1, 1, shade(col, 0.7));
        m.drains.push({ ring: [P(p, 0, top), P(p, 0.34, top), P(q, 0.34, top), P(q, 0, top)].map(([x, , z]) => ({ x, z })), top });
        // The got: a narrow open drain between two concrete lips, slabbed over here and there.
        const lid = Math.floor((p.s + run * 3.7) / 2.4) % 5;
        if (lid < 3) {
          quad(m.trim, 0, top, 0.07, top, 1, 1, col);
          quad(m.trim, 0.07, top - 0.004, 0.26, top - 0.004, 1, 1, rgb(0x23241f));
          quad(m.trim, 0.26, top, 0.34, top, 1, 1, col);
        } else quad(m.trim, 0, top, 0.34, top, 1, 1, shade(col, lid === 3 ? 0.8 : 1.1));
      }
    }
    // Close both ends of a raised slab.
    if (wide) {
      for (const [s, f] of [[ss[0], 1], [ss[ss.length - 1], -1]] as const) {
        const a: [number, number, number] = [s.x, 0, s.z], b: [number, number, number] = [s.x + s.nx * s.w, 0, s.z + s.nz * s.w];
        const c: [number, number, number] = [b[0], 0.15, b[2]], d: [number, number, number] = [a[0], 0.15, a[2]];
        side * f > 0 ? m.trim.quad(a, b, c, d, KERB) : m.trim.quad(b, a, d, c, KERB);
      }
    }
    if (ss[ss.length - 1].s - ss[0].s > 9) {
      m.walkways.push(ss.filter((_, i) => i % 3 === 0 || i === ss.length - 1).map((s) => ({ x: s.x + s.nx * (wide ? s.w * 0.55 : -0.45), z: s.z + s.nz * (wide ? s.w * 0.55 : -0.45) })));
      for (const s of ss) if (s.s - ss[0].s > 1.5 && ss[ss.length - 1].s - s.s > 1.5) m.kerbs.push({ x: s.x, z: s.z, nx: s.nx, nz: s.nz, s: s.s, road: r, run });
    }
  };

  eachStep(line, 0.8, (x, z, ux, uz, s) => {
    const nx = uz * side, nz = -ux * side;
    // Driveway mouths of the lot stay level with the street.
    const lotSide = z > -1 && z < lot.roadZ && Math.abs(x) < half + 1;
    const mouth = lotSide && ((x > lot.mouthIn.x0 - 0.4 && x < lot.mouthIn.x1 + 0.2) || (x > lot.mouthOut.x0 - 0.2 && x < lot.mouthOut.x1 + 0.4));
    let w = 0;
    const max = wide ? (lotSide ? 1.6 : 1.8) : 0.34;
    if (!mouth && !index.nearestRoad(x + nx * 0.1, z + nz * 0.1, 0.35, isCarriageway(r))) {
      for (w = max; w > 0.3; w -= 0.25) {
        const [ox, oz] = [x + nx * w, z + nz * w];
        const road = index.nearestRoad(ox, oz, 0.2, isCarriageway(r));
        if (!index.buildingAt(ox, oz) && !road && !index.lowAt(ox, oz, 0.1)) break;
      }
    }
    if (w < (wide ? 0.5 : 0.3)) flush();
    else cur.push({ x, z, nx, nz, w, s });
  }, 0.1);
  flush();
}

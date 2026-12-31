// Chooses where the parking lot sits: a street frontage in the real map that is
// straight enough, wide enough, on the left of traffic, and as free of existing
// buildings as possible — preferring mapped parking areas and minimarkets.

import { clipToRect, closestOnSegment, Grid, pointInPolygon, polylineLength, signedArea, type P2 } from './geometry2d';
import { RigidFrame } from './Projection';
import { RoadGraph, type DirectedEdge } from './RoadGraph';
import type { MapData, Road } from './types';

export interface SiteSize {
  width: number;
  depth: number;
}

export interface Site extends SiteSize {
  /** Lot frame: origin at mid-frontage, +X with traffic, +Z toward the street. */
  frame: RigidFrame;
  /** z of the street centreline in the lot frame. */
  roadZ: number;
  road: Road;
  roadWidth: number;
  score: number;
}

const SIDEWALK = 1.7;
const MIN_FRONT_WIDTH = 6.4; // two cars must be able to pass outside the lot
const CLASS_COST: Partial<Record<Road['cls'], number>> = { tertiary: 0, secondary: 25, residential: 30, primary: 90 };

export function findSite(map: MapData, sizes: SiteSize[], street: string, beside = false, barred: (p: P2) => boolean = () => false): Site | null {
  const graph = new RoadGraph(map.roads);
  const segs = new Grid<{ a: P2; b: P2; r: Road }>(16);
  for (const r of map.roads) {
    for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1], r.pts[i]];
      const m = r.width / 2 + 1;
      segs.insert({ a, b, r }, Math.min(a.x, b.x) - m, Math.min(a.z, b.z) - m, Math.max(a.x, b.x) + m, Math.max(a.z, b.z) + m);
    }
  }

  for (const size of sizes) {
    let best: Site | null = null;
    for (const edge of graph.edges) {
      const cost = CLASS_COST[edge.road.cls];
      if (!edge.road.name.includes(street) || cost === undefined || edge.road.width < 5) continue;
      for (const forward of [true, false]) {
        if ((edge.road.oneway === 1 && !forward) || (edge.road.oneway === -1 && forward)) continue;
        const site = scanChain(map, graph, segs, { edge, forward }, size, cost, beside ? 8 : 0.2, barred);
        if (site && (!best || site.score < best.score)) best = site;
      }
    }
    if (best) return best;
  }
  return null;
}

function scanChain(map: MapData, graph: RoadGraph, segs: Grid<{ a: P2; b: P2; r: Road }>, d: DirectedEdge, size: SiteSize, classCost: number, pull: number, barred: (p: P2) => boolean): Site | null {
  const chain = graph.through(d, 60, 60);
  const idx = chain.indexOf(d);
  const line: P2[] = [];
  let startAt = 0;
  chain.forEach((c, i) => {
    if (i === idx) startAt = polylineLength(line);
    const p = RoadGraph.pts(c);
    line.push(...(line.length ? p.slice(1) : p));
  });
  const total = polylineLength(line);
  const at = sampler(line);
  const half = size.width / 2;
  const road = d.edge.road;
  let best: Site | null = null;

  for (let s = startAt; s <= startAt + d.edge.len; s += 3) {
    if (s < half + 28 || total - s < half + 22) continue; // vehicles need a run-up and a run-out
    const a = at(s - half);
    const b = at(s + half);
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l < size.width * 0.98) continue;
    const ux = (b.x - a.x) / l;
    const uz = (b.z - a.z) / l;
    // Straightness over the frontage plus the turn-in zone.
    let dev = 0;
    for (let k = -half - 8; k <= half + 8; k += 2) {
      const p = at(s + k);
      dev = Math.max(dev, Math.abs(-(p.x - a.x) * uz + (p.z - a.z) * ux));
    }
    if (dev > 0.7) continue;

    const roadWidth = Math.max(road.width, MIN_FRONT_WIDTH);
    const back = roadWidth / 2 + SIDEWALK;
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    const frame = new RigidFrame(mx + uz * back, mz - ux * back, ux, uz);
    // Stay well inside the extract: near its rim, "empty" only means "not loaded".
    const off = Math.hypot(mx, mz);
    if (off > map.radius * 0.55) continue;
    const narrow = Math.max(0, 6.6 - road.width) * 30;
    // Nor on a railway, or under a toll road.
    const spots = [-1, -0.5, 0, 0.5, 1].flatMap((u) => [0, 0.25, 0.5, 0.75, 1].map((v) => ({ x: frame.ox + ux * half * u + uz * size.depth * v, z: frame.oz + uz * half * u - ux * size.depth * v })));
    if (spots.some(barred)) continue;
    const score = scoreSite(map, segs, frame, size, road, pull > 1) + classCost + narrow + off * pull;
    if (!best || score < best.score) best = { ...size, frame, roadZ: back, road, roadWidth, score };
  }
  return best && best.score < 1e5 ? best : null;
}

function scoreSite(map: MapData, segs: Grid<{ a: P2; b: P2; r: Road }>, f: RigidFrame, size: SiteSize, own: Road, spare: boolean): number {
  const half = size.width / 2;
  const cx = f.ox + f.uz * (size.depth / 2);
  const cz = f.oz - f.ux * (size.depth / 2);
  const reach = Math.hypot(half, size.depth / 2) + 2;

  // No other street may cross the lot.
  let score = 0;
  for (const s of segs.query(cx - reach, cz - reach, cx + reach, cz + reach)) {
    const a = f.apply(s.a);
    const b = f.apply(s.b);
    for (let k = 0; k <= 6; k++) {
      const x = a.x + ((b.x - a.x) * k) / 6;
      const z = a.z + ((b.z - a.z) * k) / 6;
      const m = s.r.width / 2 + 0.6;
      if (Math.abs(x) < half + m && z < m && z > -size.depth - m) {
        if (s.r.cls === 'path') {
          score += 12;
        } else if (s.r.id !== own.id || z < -1) return 1e6;
      }
    }
  }
  if (spare && map.buildings.some((b) => overLot(b.ring.map((p) => f.apply(p)), size))) return 1e6;
  let neighbours = 0;
  let facing = 0; // buildings across the street, which frame the view
  for (const b of map.buildings) {
    const c = b.ring[0];
    if (Math.abs(c.x - cx) > 70 || Math.abs(c.z - cz) > 70) continue;
    neighbours++;
    const l = f.apply(c);
    if (l.z > 0 && l.z < 32 && Math.abs(l.x) < 42) facing++;
    const clip = clipToRect(b.ring.map((p) => f.apply(p)), -half, -size.depth, half, 0);
    if (clip.length > 2) score += Math.abs(signedArea(clip)) * (b.use === 'house' ? 0.35 : 0.8);
  }
  score += Math.max(0, 45 - neighbours) * 3 + Math.max(0, 9 - facing) * 14; // a lively street beats an empty field
  for (const w of map.waterways) {
    for (let i = 1; i < w.pts.length; i++) {
      if (closestOnSegment(cx, cz, w.pts[i - 1].x, w.pts[i - 1].z, w.pts[i].x, w.pts[i].z).d < reach) return 1e6;
    }
  }
  for (const a of map.areas) {
    if (pointInPolygon({ x: cx, z: cz }, a.ring)) score += a.kind === 'parking' ? -70 : a.kind === 'water' ? 1e6 : 40;
  }
  for (const p of map.pois) {
    if (p.kind === 'convenience' && Math.hypot(p.at.x - cx, p.at.z - cz) < 26) score -= 35;
  }
  return score;
}

function sampler(line: P2[]): (s: number) => P2 {
  const acc = [0];
  for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  return (s) => {
    let i = 1;
    while (i < acc.length - 1 && acc[i] < s) i++;
    const t = (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
    return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, z: line[i - 1].z + (line[i].z - line[i - 1].z) * t };
  };
}

/** Whether an outline in the lot frame reaches into the lot: such a building has to go. */
function overLot(ring: P2[], size: SiteSize): boolean {
  const half = size.width / 2 + 0.6;
  const c = clipToRect(ring, -half, -size.depth - 0.6, half, 0.2);
  return c.length > 2 && Math.abs(signedArea(c)) > 0.5;
}

/** Re-express the whole map in the lot frame (rigid, so geography is preserved). */
export function moveToSite(map: MapData, site: Site): MapData {
  const f = site.frame;
  const t = (pts: P2[]) => pts.map((p) => f.apply(p));
  const half = site.width / 2 + 0.6;
  return {
    radius: map.radius,
    roads: map.roads
      .map((r) => ({ ...r, pts: t(r.pts), width: r.id === site.road.id ? Math.max(r.width, site.roadWidth) : r.width }))
      .filter((r) => r.cls !== 'path' || !r.pts.some((p) => Math.abs(p.x) < half && p.z < 0 && p.z > -site.depth)),
    buildings: map.buildings.map((b) => ({ ...b, ring: t(b.ring) })).filter((b) => !overLot(b.ring, site)),
    areas: map.areas.map((a) => ({ ...a, ring: t(a.ring) })),
    waterways: map.waterways.map((w) => ({ ...w, pts: t(w.pts) })),
    pois: map.pois.map((p) => ({ ...p, at: f.apply(p.at) })),
  };
}

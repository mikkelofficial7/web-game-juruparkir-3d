// Where vehicles can stand at a blue P, and how they drive there: bays on the
// ground in front of a place (or along its kerb), each with a real way in from
// a street lane, turning no tighter than the vehicle can.

import { centroid, closestOnSegment, dist, type P2 } from '../geo/geometry2d';
import { lanePolyline, RoadGraph } from '../geo/RoadGraph';
import type { MapData } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { axleToCentre, bodyAt } from '../sim/LotLayout';
import { obbOverlap, type OBB, type Pose } from '../sim/obb';
import { PathTrack } from '../sim/PathTrack';
import type { VehicleDef } from './Fleet';
import { VEHICLE_DEFS } from './GameConfig';
import type { StreetGround } from './StreetCars';

/** Metres between the points of a way in. */
export const WAY_STEP = 0.25;

/** From a street lane into a bay. */
export interface WayIn {
  lane: PathTrack;
  /** Where along the lane it turns off (m). */
  turn: number;
  /** From there to the bay, rear axle first to last. */
  path: Pose[];
}

export interface BaySpot extends Pose {
  moto: boolean;
}

const mod = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

/** The four curve–straight–curve ways from one pose to another, turning at radius `r`; first turn, straight, last turn. */
function curves(a: Pose, b: Pose, r: number): Array<{ turns: [1 | -1, 1 | -1]; t: number; p: number; q: number }> {
  // In the plane with x and z as axes and angles from x: a left turn there is +1.
  const dx = (b.x - a.x) / r, dz = (b.z - a.z) / r, d = Math.hypot(dx, dz), th = Math.atan2(dz, dx);
  const al = mod(Math.PI / 2 - a.h - th), be = mod(Math.PI / 2 - b.h - th);
  const [sa, sb, ca, cb] = [Math.sin(al), Math.sin(be), Math.cos(al), Math.cos(be)], cab = Math.cos(al - be);
  const out: ReturnType<typeof curves> = [];
  const lsl = 2 + d * d - 2 * cab + 2 * d * (sa - sb);
  if (lsl >= 0) {
    const k = Math.atan2(cb - ca, d + sa - sb);
    out.push({ turns: [1, 1], t: mod(k - al), p: Math.sqrt(lsl), q: mod(be - k) });
  }
  const rsr = 2 + d * d - 2 * cab + 2 * d * (sb - sa);
  if (rsr >= 0) {
    const k = Math.atan2(ca - cb, d - sa + sb);
    out.push({ turns: [-1, -1], t: mod(al - k), p: Math.sqrt(rsr), q: mod(k - be) });
  }
  const lsr = -2 + d * d + 2 * cab + 2 * d * (sa + sb);
  if (lsr >= 0) {
    const p = Math.sqrt(lsr), k = Math.atan2(-ca - cb, d + sa + sb) - Math.atan2(-2, p);
    out.push({ turns: [1, -1], t: mod(k - al), p, q: mod(k - be) });
  }
  const rsl = d * d - 2 + 2 * cab - 2 * d * (sa + sb);
  if (rsl >= 0) {
    const p = Math.sqrt(rsl), k = Math.atan2(ca + cb, d - sa - sb) - Math.atan2(2, p);
    out.push({ turns: [-1, 1], t: mod(al - k), p, q: mod(be - k) });
  }
  return out;
}

/** Points along such a way, `WAY_STEP` apart, ending exactly in `b`. */
function trace(a: Pose, b: Pose, r: number, c: ReturnType<typeof curves>[number]): Pose[] {
  const parts: Array<[number, number]> = [[c.t * r, c.turns[0] / r], [c.p * r, 0], [c.q * r, c.turns[1] / r]];
  const total = parts.reduce((s, x) => s + x[0], 0), n = Math.max(2, Math.round(total / WAY_STEP));
  const out: Pose[] = [];
  for (let i = 0; i <= n; i++) {
    let left = (total * i) / n, x = a.x, z = a.z, th = Math.PI / 2 - a.h;
    for (const [len, k] of parts) {
      const s = Math.min(left, len);
      if (k === 0) [x, z] = [x + Math.cos(th) * s, z + Math.sin(th) * s];
      else {
        x += (Math.sin(th + k * s) - Math.sin(th)) / k;
        z -= (Math.cos(th + k * s) - Math.cos(th)) / k;
        th += k * s;
      }
      left -= s;
    }
    out.push({ x, z, h: Math.PI / 2 - th });
  }
  out[n] = { ...b, h: out[n].h };
  return out;
}

/** Nothing solid where this body would be. */
export function clearOf(col: CollisionWorld, b: OBB): boolean {
  const n = Math.max(1, Math.ceil((b.hl - b.hw) / b.hw));
  for (let i = -n; i <= n; i++) {
    const o = ((b.hl - b.hw) * i) / n;
    if (col.blocked(b.x + Math.sin(b.h) * o, b.z + Math.cos(b.h) * o, b.hw)) return false;
  }
  return true;
}

/** The rear axle of a vehicle standing in the middle of a bay. */
export function axleIn(bay: Pose, def: VehicleDef): Pose {
  const c = axleToCentre(def);
  return { x: bay.x - Math.sin(bay.h) * c, z: bay.z - Math.cos(bay.h) * c, h: bay.h };
}

/** The shortest clear way from one of these lanes into a bay, or null. `taken`: vehicles in the other bays. */
export function wayIn(lanes: readonly PathTrack[], bay: Pose, def: VehicleDef, col: CollisionWorld, taken: readonly OBB[]): WayIn | null {
  const goal = axleIn(bay, def), r = Math.max(2.2, def.minRadius);
  let best: WayIn | null = null, least = 75;
  for (const lane of lanes) {
    let sn = 0, bd = Infinity;
    for (let s = 0; s <= lane.length; s += 1) {
      const p = lane.at(s), d = Math.hypot(p.x - bay.x, p.z - bay.z);
      if (d < bd) [sn, bd] = [s, d];
    }
    if (bd > 48) continue;
    const tries: Array<{ turn: number; from: Pose; c: ReturnType<typeof curves>[number]; cost: number }> = [];
    for (let s = Math.max(8, sn - 14 - bd); s <= Math.min(lane.length - 6, sn + 3 + bd / 3); s += 1) {
      const from = lane.at(s);
      for (const c of curves(from, goal, r)) {
        const cost = (c.t + c.p + c.q) * r + (c.t + c.q) * 2.5;
        if (c.t + c.q < 2.9 && cost < least) tries.push({ turn: s, from, c, cost }); // no loops
      }
    }
    tries.sort((a, b) => a.cost - b.cost);
    for (const t of tries.slice(0, 80)) {
      const path = trace(t.from, goal, r, t.c);
      const ok = path.every((p, i) => {
        if (i % 2 && i < path.length - 1) return true;
        const b = bodyAt(p, def, 0.08);
        return !taken.some((o) => obbOverlap(b, o)) && clearOf(col, b);
      });
      if (!ok) continue;
      best = { lane, turn: t.turn, path };
      least = t.cost;
      break;
    }
  }
  return best;
}

const graphs = new WeakMap<MapData, { graph: RoadGraph; lanes: Map<string, PathTrack | null> }>();

/** The lanes of the streets nearest to a point, service roads of a car park among them. */
export function lanesBy(map: MapData, p: P2, reach = 48): PathTrack[] {
  let g = graphs.get(map);
  if (!g) graphs.set(map, (g = { graph: new RoadGraph(map.roads, 3), lanes: new Map() }));
  const near: Array<{ i: number; d: number }> = [];
  g.graph.edges.forEach((e, i) => {
    let d = Infinity;
    for (let k = 1; k < e.pts.length; k++) {
      const [a, b] = [e.pts[k - 1], e.pts[k]];
      if (Math.min(a.x, b.x) - reach > p.x || Math.max(a.x, b.x) + reach < p.x || Math.min(a.z, b.z) - reach > p.z || Math.max(a.z, b.z) + reach < p.z) continue;
      d = Math.min(d, closestOnSegment(p.x, p.z, a.x, a.z, b.x, b.z).d - e.road.width / 2);
    }
    if (d < reach) near.push({ i, d });
  });
  const out: PathTrack[] = [];
  for (const { i } of near.sort((a, b) => a.d - b.d).slice(0, 3)) for (const forward of [true, false]) {
    const edge = g.graph.edges[i];
    if ((edge.road.oneway === 1 && !forward) || (edge.road.oneway === -1 && forward)) continue;
    const key = `${i}${forward}`;
    let lane = g.lanes.get(key);
    if (lane === undefined) {
      const line = lanePolyline(g.graph.through({ edge, forward }, 70, 60));
      const track = line.length > 1 ? PathTrack.fromPolyline(line, 0.5) : null;
      g.lanes.set(key, (lane = track && track.length > 20 ? track : null));
    }
    if (lane) out.push(lane);
  }
  return out;
}

export const CAR = VEHICLE_DEFS.mpv;
export const BIKE = VEHICLE_DEFS.scooter;
/** The room a bay takes. */
export const bayBox = (b: BaySpot): OBB => ({ x: b.x, z: b.z, h: b.h, hw: b.moto ? 0.5 : 1.2, hl: b.moto ? 1.05 : 2.4 });

export interface PostBay extends BaySpot {
  /** The way in its first visitor could take: kept free of others. */
  way: WayIn;
}

/**
 * Bays for one P: nose in on open ground beside the street, then along the
 * kerb, then for motorbikes where a car does not fit; last, on a street wide
 * enough to pass, at the kerb itself.
 */
export function planBays(spot: P2, g: StreetGround, col: CollisionWorld, room: (b: OBB) => boolean): PostBay[] {
  const lanes = lanesBy(g.map, spot, 45);
  const road = g.index.nearestRoad(spot.x, spot.z, 45, (r) => r.drivable);
  if (!lanes.length || !road) return [];
  const bays: PostBay[] = [];
  const add = (b: BaySpot, limit: number, open: (o: OBB) => boolean): void => {
    if (bays.filter((o) => o.moto === b.moto).length >= limit) return;
    const box = bayBox(b);
    if (bays.some((o) => obbOverlap(box, bayBox(o))) || !open(box)) return;
    // Neither across the way into another bay, nor another in its own way.
    const def = b.moto ? BIKE : CAR;
    if (bays.some((o) => o.way.path.some((p, i) => i % 3 === 0 && obbOverlap(box, bodyAt(p, o.moto ? BIKE : CAR, 0.1))))) return;
    const way = wayIn(lanes, b, def, col, bays.map(bayBox));
    if (way) bays.push({ ...b, way });
  };
  // Along the street, from the P outward to both sides.
  const l = Math.hypot(spot.x - road.x, spot.z - road.z) || 1;
  const n = { x: (spot.x - road.x) / l, z: (spot.z - road.z) / l }, half = road.road.width / 2;
  const row = (step: number, each: (foot: P2, out: P2) => void) => {
    for (let k = 0; k <= 7; k++) for (const s of k ? [1, -1] : [1]) {
      const q = { x: road.x - n.z * step * k * s, z: road.z + n.x * step * k * s };
      const f = g.index.nearestRoad(q.x + n.x * half, q.z + n.z * half, 6, (r) => r === road.road);
      if (!f) continue;
      // Square to the street where it bends.
      const [dx, dz] = [q.x + n.x * (half + 6) - f.x, q.z + n.z * (half + 6) - f.z], m = Math.hypot(dx, dz) || 1;
      each(f, { x: dx / m, z: dz / m });
    }
  };
  const inward = (o: P2) => Math.atan2(o.x, o.z), at = (f: P2, o: P2, d: number) => ({ x: f.x + o.x * d, z: f.z + o.z * d });
  for (const gap of [0.4, 2.4, 4.8, 7.5]) row(2.7, (f, o) => add({ ...at(f, o, half + gap + 2.4), h: inward(o), moto: false }, 4, room));
  row(5.6, (f, o) => { for (const turn of [1, -1]) add({ ...at(f, o, half + 0.35 + 1.2), h: inward(o) + (turn * Math.PI) / 2, moto: false }, 4, room); });
  for (const gap of [0.3, 2, 4]) row(1.1, (f, o) => add({ ...at(f, o, half + gap + 1.05), h: inward(o), moto: true }, 3, room));
  // In an alley: motorbikes along the wall.
  if (!bays.length) row(2.3, (f, o) => { for (const turn of [1, -1]) add({ ...at(f, o, half + 0.1 + 0.5), h: inward(o) + (turn * Math.PI) / 2, moto: true }, 3, room); });
  if (!bays.some((b) => !b.moto) && road.road.width >= 6) {
    const other = (p: P2, r: number) => !!g.index.nearestRoad(p.x, p.z, r, (q) => q !== road.road && q.drivable);
    const clear = (b: OBB) => clearOf(col, b) && !other(b, 8) && !g.stalls.some((s) => dist(s, b) < 9)
      && !g.map.pois.some((p) => (p.kind === 'crossing' || p.kind === 'signals') && dist(p.at, b) < 9);
    row(6.2, (f, o) => { for (const turn of [1, -1]) add({ ...at(f, o, half - 0.3 - 0.95), h: inward(o) + (turn * Math.PI) / 2, moto: false }, 2, clear); });
  }
  return bays;
}

/** Where the people of a bay go: the nearest wall of the building it is for, or of any building near. */
export function doorFor(bay: P2, map: MapData, ring?: readonly P2[]): P2 | null {
  let best: P2 | null = null, bd = 45;
  const wall = (r: readonly P2[]) => {
    for (let i = 0; i < r.length; i++) {
      const [a, b] = [r[i], r[(i + 1) % r.length]], h = closestOnSegment(bay.x, bay.z, a.x, a.z, b.x, b.z);
      if (h.d < bd && h.d > 0.1) [best, bd] = [{ x: h.x + ((bay.x - h.x) / h.d) * 0.45, z: h.z + ((bay.z - h.z) / h.d) * 0.45 }, h.d];
    }
  };
  if (ring) wall(ring);
  if (!best) for (const b of map.buildings) if (!b.open && dist(centroid(b.ring), bay) < 90) wall(b.ring);
  return best;
}

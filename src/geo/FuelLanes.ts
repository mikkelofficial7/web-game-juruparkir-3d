// The way traffic takes to a filling station and out again: off its street in a
// gentle S, along the pumps, and back into the lane.

import type { TrafficRoute } from '../game/TrafficManager';
import { PathTrack } from '../sim/PathTrack';
import type { Pose } from '../sim/obb';
import { closestOnSegment, type P2 } from './geometry2d';
import type { DirectedEdge, RoadGraph } from './RoadGraph';
import { trafficRoute } from './WorldSource';

/** Where a vehicle stands to fill up (its middle), and which way the lane runs (either way round). */
export type PumpLane = P2 & { yaw: number };

const TIGHT = 1 / 4.6; // sharpest bend a car takes here
const NEAR = 38; // farthest a street may be from the pump

function bezier(a: Pose, b: Pose): P2[] {
  const k = Math.hypot(b.x - a.x, b.z - a.z) * 0.42, n = Math.max(4, Math.ceil(k * 2.4));
  const c = [a, { x: a.x + Math.sin(a.h) * k, z: a.z + Math.cos(a.h) * k }, { x: b.x - Math.sin(b.h) * k, z: b.z - Math.cos(b.h) * k }, b];
  return Array.from({ length: n - 1 }, (_, i) => {
    const t = (i + 1) / n, m = 1 - t, w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
    return { x: c.reduce((s, p, q) => s + p.x * w[q], 0), z: c.reduce((s, p, q) => s + p.z * w[q], 0) };
  });
}

/** This route by way of the pump, or null where there is no room to swing in and out. */
export function viaPump(r: TrafficRoute, lane: PumpLane, open: (p: P2) => boolean): TrafficRoute | null {
  const t = r.track, s0 = t.project(lane.x, lane.z), on = t.at(s0);
  // Keep left: nobody crosses the oncoming lane; a one-way street may have its pumps on either side.
  if (Math.hypot(on.x - lane.x, on.z - lane.z) > NEAR) return null;
  const h = Math.cos(lane.yaw - on.h) > 0 ? lane.yaw : lane.yaw + Math.PI;
  if (Math.cos(h - on.h) < 0.5) return null;
  const pose = (d: number): Pose => ({ x: lane.x + Math.sin(h) * d, z: lane.z + Math.cos(h) * d, h });
  for (const out of [9, 13, 18, 24, 32]) for (const way of [9, 13, 18, 24, 32]) for (const half of [6, 3.5]) {
    const a = s0 - half - way, b = s0 + half + out;
    if (a < 2 || b > t.length - 8) continue;
    const pts: P2[] = [];
    for (let s = 0; s < a; s += 0.5) pts.push(t.at(s));
    pts.push(...bezier(t.at(a), pose(-half)));
    for (let d = -half; d <= half; d += 0.5) pts.push(pose(d));
    pts.push(...bezier(pose(half), t.at(b)));
    for (let s = b; s < t.length; s += 0.5) pts.push(t.at(s));
    const track = PathTrack.fromPolyline(pts, 0.5, 4), pump = track.project(lane.x, lane.z), end = track.length - (t.length - b);
    let fine = true;
    for (let s = a; s <= end && fine; s += 0.7) {
      if (Math.abs(track.curvature(s)) > TIGHT) fine = false;
      const p = track.at(s);
      if (s > a + 1.5 && s < end - 1.5) for (const f of [-0.6, 1.2, 3]) fine &&= open({ x: p.x + Math.sin(p.h) * f, z: p.z + Math.cos(p.h) * f });
    }
    if (fine) return { track, weight: 0, speed: r.speed, pump, leave: a };
  }
  return null;
}

/** A way to the pumps for each lane that can be reached from a street of this graph. */
export function pumpRoutes(graph: RoadGraph, lanes: readonly PumpLane[], open: (p: P2) => boolean): TrafficRoute[] {
  const out: TrafficRoute[] = [];
  for (const lane of lanes) {
    const near = graph.edges.map((edge) => {
      let d = Infinity;
      for (let i = 1; i < edge.pts.length; i++) d = Math.min(d, closestOnSegment(lane.x, lane.z, edge.pts[i - 1].x, edge.pts[i - 1].z, edge.pts[i].x, edge.pts[i].z).d);
      return { edge, d };
    }).filter((e) => e.d < NEAR).sort((a, b) => a.d - b.d).slice(0, 4);
    const ways: DirectedEdge[] = near.flatMap(({ edge }) => [true, false].filter((f) => edge.road.oneway !== (f ? -1 : 1)).map((forward) => ({ edge, forward })));
    for (const way of ways) {
      const r = trafficRoute(graph.through(way, 90, 120), 0);
      if (!r) continue;
      const p = r.track.at(r.track.project(lane.x, lane.z));
      const right = (lane.x - p.x) * -Math.cos(p.h) + (lane.z - p.z) * Math.sin(p.h);
      if (!way.edge.road.oneway && right > 0) continue;
      const via = viaPump(r, lane, open);
      if (!via) continue;
      out.push(via);
      break;
    }
  }
  return out;
}

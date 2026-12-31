// Where traffic lights stand: at the left kerb of every way into the junction, before
// it, facing whoever comes. The map gives a point on the street.

import { closestOnSegment, dist, type P2 } from '../geo/geometry2d';
import type { Road } from '../geo/types';
import type { StreetIndex } from './RoadBuilder';

/** A line leaving the point: the way (u), as far as it goes, and its street. */
interface Arm { road: Road; ux: number; uz: number; len: number; /** Traffic comes in along it. */ comes: boolean }

function arms(at: P2, roads: Iterable<Road>): Arm[] {
  const out: Arm[] = [];
  for (const road of roads) {
    if (!road.drivable) continue;
    for (let i = 1; i < road.pts.length; i++) {
      const [a, b] = [road.pts[i - 1], road.pts[i]], h = closestOnSegment(at.x, at.z, a.x, a.z, b.x, b.z);
      if (h.d > 1) continue;
      for (const [to, ahead] of [[b, true], [a, false]] as const) {
        const l = dist(h, to);
        if (l < 2) continue;
        const [ux, uz] = [(to.x - h.x) / l, (to.z - h.z) / l];
        if (out.some((o) => o.ux * ux + o.uz * uz > 0.97)) continue;
        // One way along the line: it comes in over the part behind the point.
        out.push({ road, ux, uz, len: l, comes: !road.oneway || (road.oneway === 1) !== ahead });
      }
    }
  }
  return out;
}

export function signalSpots(at: P2, index: StreetIndex): Array<P2 & { yaw: number }> {
  const all = arms(at, index.roadsAt(at.x, at.z, 1));
  if (!all.length) return [];
  let coming = all.filter((a) => a.comes);
  // A point on one street, short of the junction: only for those who still have it ahead.
  if (all.length <= 2 && coming.length === 2) {
    const ahead = (a: Arm) => { for (let d = 4; d < 45; d += 3) if (index.nearestRoad(at.x - a.ux * d, at.z - a.uz * d, 0.5, (o) => o.drivable && o.id !== a.road.id && o.name !== a.road.name)) return d; return 99; };
    coming = [ahead(coming[0]) <= ahead(coming[1]) ? coming[0] : coming[1]];
  }
  const widest = Math.max(...all.map((a) => a.road.width));
  return coming.slice(0, 4).map((a) => {
    const back = all.length > 2 ? Math.min(widest / 2 + 1.6, a.len) : 0, o = a.road.width / 2 + 0.55;
    // They drive towards -u, so their left is (-uz, ux).
    return { x: at.x + a.ux * back - a.uz * o, z: at.z + a.uz * back + a.ux * o, yaw: Math.atan2(a.ux, a.uz) };
  });
}

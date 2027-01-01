// The protocol roads of Jakarta: the great avenues, which always have a steady stream of
// traffic in all their lanes. Told by their names on the map.

import type { TrafficRoute } from '../game/TrafficManager';
import { PathTrack } from '../sim/PathTrack';
import { closestOnSegment, pointInPolygon, type P2 } from './geometry2d';
import { lanePolyline, laneOffset, RoadGraph, type DirectedEdge } from './RoadGraph';
import type { Building, MapData, Road } from './types';

const NAMES = new RegExp(`^(Jalan|Jl\\.?) (${[
  'Jenderal Sudirman', 'M\\.? ?H\\.? Thamrin', 'Mohammad Husni Thamrin', 'Jenderal Gatot Subroto', '.*Rasuna Said', 'Medan Merdeka (Barat|Timur|Utara|Selatan)', 'Gajah Mada', 'Hayam Wuruk',
  'Letnan Jenderal Siswondo Parman', 'Letnan Jenderal MT Haryono', 'Jenderal Ahmad Yani', 'D\\. ?I\\. ?Panjaitan', 'Mayor Jenderal Sutoyo', 'Sisingamangaraja', 'Asia Afrika', 'Profesor Do[kc]tor Satrio',
  'Kyai Haji Mas Mansyur', 'Pangeran Diponegoro', 'Imam Bonjol', 'Letnan Jenderal Suprapto', 'Perintis Kemerdekaan', 'Gunung Sahari Raya', 'Kramat Raya', 'Salemba Raya', 'Matraman Raya', 'Pramuka', 'Pemuda',
  'Yos Sudarso', 'Daan Mogot', 'Mampang Prapatan Raya', 'Panglima Polim Raya', 'Majapahit',
].join('|')})$`);

export const isProtocol = (r: Pick<Road, 'name' | 'cls' | 'drivable'>): boolean => r.drivable && (r.cls === 'primary' || r.cls === 'secondary') && NAMES.test(r.name);

/** Width of a lane (m). */
const LANE = 3.2;
/** Lanes one way, and how far left of the line on the map the one by the kerb lies. */
export function lanesOf(r: Pick<Road, 'width' | 'oneway'>): { n: number; kerb: number } {
  const n = Math.max(1, Math.min(4, Math.floor((r.oneway ? r.width : r.width / 2) / LANE + 0.1)));
  return { n, kerb: r.oneway ? ((n - 1) / 2) * LANE : Math.min(r.width / 4, LANE / 2) + (n - 1) * LANE };
}

/** Room from the middle of a lane to the edge of the road (m). */
const EDGE = 1.3;
/** Where a lane `o` left of the line lies on this road: on the asphalt, also where the road is narrower than elsewhere. */
function within(o: number, r: Road): number {
  const most = Math.max(0, r.width / 2 - EDGE);
  return Math.max(r.oneway ? -most : Math.min(most, EDGE), Math.min(most, o));
}

/** The longest stretch of a route on which no vehicle touches a building: the route itself if that is all of it. */
export function clearOf(track: PathTrack, buildings: readonly Building[]): PathTrack | null {
  const box = (ps: readonly P2[]) => [Math.min(...ps.map((p) => p.x)), Math.min(...ps.map((p) => p.z)), Math.max(...ps.map((p) => p.x)), Math.max(...ps.map((p) => p.z))];
  const line: P2[] = [];
  for (let s = 0; s < track.length; s += 1) line.push(track.at(s));
  line.push(track.at(track.length));
  const [x0, z0, x1, z1] = box(line), near = buildings.filter((b) => { if (b.open) return false; const [a, c, d, e] = box(b.ring); return d > x0 - 1 && a < x1 + 1 && e > z0 - 1 && c < z1 + 1; });
  const hit = (p: P2) => near.some((b) => pointInPolygon(p, b.ring) || b.ring.some((a, i) => { const c = b.ring[(i + 1) % b.ring.length]; return closestOnSegment(p.x, p.z, a.x, a.z, c.x, c.z).d < 0.95; }));
  let best: P2[] = [], run: P2[] = [];
  for (const p of line) { if (hit(p)) run = []; else run.push(p); if (run.length > best.length) best = run; }
  return best.length === line.length ? track : best.length > 25 ? PathTrack.fromPolyline(best, 0.5) : null;
}

/** One route for every lane of the protocol roads on a stretch of map, each running on a little beyond its end. */
export function protocolRoutes(map: Pick<MapData, 'roads'> & Partial<Pick<MapData, 'buildings'>>, skip?: (r: Road) => boolean): TrafficRoute[] {
  const mine = (r: Road) => isProtocol(r) && r.width >= 5.4 && !skip?.(r);
  if (!map.roads.some(mine)) return [];
  const graph = new RoadGraph(map.roads), no = new Map(graph.edges.map((e, i) => [e, i])), used = new Set<string>(), out: TrafficRoute[] = [];
  const key = (d: DirectedEdge) => `${no.get(d.edge)}${d.forward ? '+' : '-'}`;
  const on = (d: DirectedEdge, back: boolean) => (back ? graph.previous(d) : graph.next(d))
    .filter((o) => mine(o.edge.road) && !!o.edge.road.oneway === !!d.edge.road.oneway && !used.has(key(o)))
    .map((o) => ({ o, a: Math.abs(back ? RoadGraph.turn(o, d) : RoadGraph.turn(d, o)) })).filter((x) => x.a < 0.6).sort((p, q) => p.a - q.a)[0]?.o;
  for (const edge of graph.edges) for (const forward of [true, false]) {
    if (!mine(edge.road) || edge.road.oneway === (forward ? -1 : 1) || used.has(key({ edge, forward }))) continue;
    const chain: DirectedEdge[] = [{ edge, forward }];
    used.add(key(chain[0]));
    for (let n; (n = on(chain[chain.length - 1], false)); ) { chain.push(n); used.add(key(n)); }
    for (let n; (n = on(chain[0], true)); ) { chain.unshift(n); used.add(key(n)); }
    // The lanes lie the same all along, as many as there is room for everywhere but at a few narrow spots.
    const narrow = [...chain].sort((a, b) => a.edge.road.width - b.edge.road.width)[Math.floor(chain.length / 4)].edge.road;
    const { n, kerb } = lanesOf(narrow), len = chain.reduce((s, d) => s + d.edge.len, 0);
    if (len < 25) continue;
    // On into the next street, so that nobody has to stop in the middle of a junction.
    const last = chain[chain.length - 1], after = graph.through(last, 0, 90).slice(1).filter((d) => !chain.some((c) => c.edge === d.edge));
    for (let lane = 0; lane < n; lane++) {
      const line: P2[] = lanePolyline([...chain, ...after], (r) => (mine(r) && !!r.oneway === !!narrow.oneway ? within(kerb - lane * LANE, r) : laneOffset(r)));
      if (line.length < 2) continue;
      const track = clearOf(PathTrack.fromPolyline(line, 0.5), map.buildings ?? []);
      if (track) out.push({ track, weight: len, speed: 10.5, protocol: lane + 1 });
    }
  }
  return out;
}

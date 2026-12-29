// Looks for the roadside pumps ("pom mini") of the five cities: one in about
// every square of 1.5 km, by a road or in an alley as chance has it, wherever
// there is a clear spot beside the asphalt: no house, water, park, parking area,
// landmark, rail or street in it. The same map gives the same spots. Written to
// src/geo/MiniFuel.ts. Reads public/city, so run it after `npm run cities`,
// `npm run fuel` and `npm run bridges`.  npm run minifuel
// Data © OpenStreetMap contributors, ODbL 1.0.
import { readFileSync, writeFileSync } from 'node:fs';
import { addBridges } from '../src/geo/Bridges';
import { CITY_DATA } from '../src/geo/CityData';
import { CITIES, cityAt, type CityId } from '../src/geo/Cities';
import { CityPack } from '../src/geo/CityPack';
import { pumpRoutes } from '../src/geo/FuelLanes';
import { FUEL_STATIONS } from '../src/geo/FuelStations';
import { closestOnSegment, pointInPolygon, polygonsOverlap, seededRandom, type P2 } from '../src/geo/geometry2d';
import { BLOCK, buildable, miniRing, MINI_ROOM } from '../src/geo/Kampung';
import { addLandmarks } from '../src/geo/Landmarks';
import { parseOsm } from '../src/geo/OsmParser';
import { Projection, RigidFrame } from '../src/geo/Projection';
import { RoadGraph } from '../src/geo/RoadGraph';
import { WorldFrame } from '../src/geo/Tiles';
import type { MapData, Road } from '../src/geo/types';

const EVERY = 1500, APART = 800, FROM_STATION = 300, LOOK = 170, TRIES = 9;
const M = { lat: 110574, lon: 110660 };
type Geo = { lat: number; lon: number };
const far = (a: Geo, b: Geo) => Math.hypot((a.lat - b.lat) * M.lat, (a.lon - b.lon) * M.lon);

const packs = new Map<CityId, CityPack>(await Promise.all((Object.keys(CITIES) as CityId[]).map(async (id) =>
  [id, await CityPack.read(new Blob(Array.from({ length: CITY_DATA[id].files }, (_, k) => readFileSync(`public/city/${id}.${k}.bin`))))] as const)));

/** By a road, or in an alley. */
const ofKind = (r: Road): 'road' | 'alley' | null => (!r.drivable || r.cls === 'path' ? null : r.cls === 'service' || r.cls === 'living' || (r.cls === 'residential' && r.width < 5.6) ? 'alley' : 'road');
const toLine = (ring: P2[], pts: P2[]): number => {
  let d = Infinity;
  for (let k = 1; k < pts.length; k++) {
    const [a, b] = [pts[k - 1], pts[k]];
    if (closestOnSegment(ring[0].x, ring[0].z, a.x, a.z, b.x, b.z).d > 40) continue;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      for (let t = 0; t < 1; t += 0.1) d = Math.min(d, closestOnSegment(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t, a.x, a.z, b.x, b.z).d);
      d = Math.min(d, closestOnSegment(a.x, a.z, p.x, p.z, q.x, q.z).d, closestOnSegment(b.x, b.z, p.x, p.z, q.x, q.z).d);
    });
    if (pointInPolygon(a, ring)) d = 0;
  }
  return d;
};
const toRing = (ring: P2[], other: P2[]): number => (polygonsOverlap(ring, other) || pointInPolygon(ring[0], other) || pointInPolygon(other[0], ring) ? 0 : toLine(ring, [...other, other[0]]));

interface Spot { lat: number; lon: number; bearing: number; kind: 'road' | 'alley' }
/** A clear spot by a road or in an alley near one place, picked by chance; null when there is none. */
async function spotNear(o: Geo, want: 'road' | 'alley', rnd: () => number): Promise<Spot | null> {
  const city = cityAt(o.lat, o.lon);
  if (!city) return null;
  const wf = new WorldFrame(new Projection(o.lat, o.lon), new RigidFrame(0, 0, 1, 0));
  const base = parseOsm(await packs.get(city)!.around(o, 330), wf.proj, 330);
  const real: MapData = addBridges(addLandmarks(base, wf, () => true), wf, () => true);
  const shops = real.buildings.filter((b) => b.use !== 'house' || b.tenants).map((b) => b.ring), homes = real.buildings.filter((b) => b.use === 'house' && !b.tenants).map((b) => b.ring);
  const areas = [...real.areas.map((a) => a.ring), ...(real.clear ?? [])], graph = new RoadGraph(real.roads);
  const all: Array<P2 & { yaw: number }> = [];
  for (const e of graph.edges) {
    if (ofKind(e.road) !== want) continue;
    for (let i = 1; i < e.pts.length; i++) {
      const [a, b] = [e.pts[i - 1], e.pts[i]], len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 4; s < len - 4; s += 4) for (const side of [1, -1]) {
        const n = { x: (-(b.z - a.z) / len) * side, z: ((b.x - a.x) / len) * side }, d = e.road.width / 2 + (want === 'alley' ? 1.3 : 2.75) + MINI_ROOM.front;
        const p = { x: a.x + ((b.x - a.x) * s) / len + n.x * d, z: a.z + ((b.z - a.z) * s) / len + n.z * d, yaw: Math.atan2(-n.x, -n.z) };
        if (Math.hypot(p.x, p.z) < LOOK) all.push(p);
      }
    }
  }
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  for (const p of all) {
    const ring = miniRing(p), g = wf.geo(p), near = (r: P2[]) => r.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 60) || r.some((q, i) => { const t = r[(i + 1) % r.length]; return closestOnSegment(p.x, p.z, q.x, q.z, t.x, t.z).d < 25; }) || pointInPolygon(p, r);
    // On one block of the grid with a little to spare: the next one knows nothing of it.
    const cell = ring.map((q) => { const w = wf.geo(q); return [w.lon / BLOCK.deg, w.lat / BLOCK.deg]; });
    const [i, j] = cell[0].map(Math.floor);
    if (!cell.every(([u, v]) => u - i > 0.05 && u - i < 0.95 && v - j > 0.05 && v - j < 0.95)) continue;
    if (cityAt(g.lat, g.lon) !== city || !ring.every((q) => { const w = wf.geo(q); return buildable(w.lat, w.lon); })) continue;
    if (real.roads.some((r) => toLine(ring, r.pts) < r.width / 2 + MINI_ROOM.street + 0.15)) continue;
    if (real.waterways.some((r) => toLine(ring, r.pts) < r.width / 2 + 5)) continue;
    if (homes.some((r) => near(r) && toRing(ring, r) < 0.9) || shops.some((r) => near(r) && toRing(ring, r) < 3) || areas.some((r) => near(r) && toRing(ring, r) < 2.5)) continue;
    const solid = [...homes, ...shops, ...areas].filter(near);
    const lane = { x: p.x + Math.sin(p.yaw) * (1.75 + 1.35) - 0.75 * Math.cos(p.yaw), z: p.z + Math.cos(p.yaw) * (1.75 + 1.35) + 0.75 * Math.sin(p.yaw), yaw: p.yaw + Math.PI / 2 };
    // By a road traffic calls in as well; an alley has its own people, and the attendant.
    if (want === 'road' && !pumpRoutes(graph, [lane], (q) => !solid.some((r) => pointInPolygon(q, r) || toLine([q, q, q], [...r, r[0]]) < 1)).length) continue;
    return { lat: g.lat, lon: g.lon, bearing: (((Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw)) * 180) / Math.PI) + 360) % 360, kind: want };
  }
  return null;
}

const stations = FUEL_STATIONS.map(([lat, lon]) => ({ lat, lon })), found: Spot[] = [], n = { road: 0, alley: 0, none: 0 };
const [S, N, W, E] = [-6.4, -6.05, 106.66, 107.0];
const rows = Math.ceil(((N - S) * M.lat) / EVERY), cols = Math.ceil(((E - W) * M.lon) / EVERY);
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const rnd = seededRandom((r * 7919 + c * 104729 + 17) >>> 0), first = rnd() < 0.5 ? 'road' : 'alley';
  let got: Spot | null = null, land = false;
  for (let t = 0; t < TRIES && !got; t++) {
    const o = { lat: S + ((r + rnd()) * EVERY) / M.lat, lon: W + ((c + rnd()) * EVERY) / M.lon };
    if (!cityAt(o.lat, o.lon) || !buildable(o.lat, o.lon)) continue;
    land = true;
    const s = await spotNear(o, t < TRIES - 3 ? first : first === 'road' ? 'alley' : 'road', rnd);
    if (s && !found.some((f) => far(f, s) < APART) && !stations.some((f) => far(f, s) < FROM_STATION)) got = s;
  }
  if (got) { found.push(got); n[got.kind]++; } else if (land) n.none++;
  if (c === cols - 1) console.log(`row ${r + 1}/${rows}: ${found.length}`);
}
writeFileSync('src/geo/MiniFuel.ts', `// Roadside pumps ("pom mini") of the five cities, about one in every square of 1.5 km, by a
// road or in an alley. Made by scripts/find-minifuel.ts, never by hand.
// Data © OpenStreetMap contributors, ODbL 1.0.

/** Where its middle stands, and where its front looks (degrees clockwise from north). */
export const MINI_FUEL: ReadonlyArray<readonly [lat: number, lon: number, bearing: number]> = [
${found.map((b) => `  [${b.lat.toFixed(6)}, ${b.lon.toFixed(6)}, ${b.bearing.toFixed(1)}], // ${b.kind}`).join('\n')}
];
`);
console.log(found.length, 'pumps', n);

// Looks for the roadside pumps ("pom mini"): one about every 6 km over Jakarta,
// each on a block of weeds or old cement that the map leaves empty (see
// src/geo/Kampung.ts), beside a street traffic can turn off. Written to
// src/geo/MiniFuel.ts. Run: npm run minifuel. Data © OpenStreetMap contributors, ODbL 1.0.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GEO } from '../src/geo/GeoConfig';
import { addLandmarks } from '../src/geo/Landmarks';
import { BLOCK, buildable, kindOf, miniRing, MINI_ROOM, settle } from '../src/geo/Kampung';
import { pumpRoutes } from '../src/geo/FuelLanes';
import { overpassBoxQuery } from '../src/geo/OsmClient';
import { parseOsm } from '../src/geo/OsmParser';
import { Projection, RigidFrame } from '../src/geo/Projection';
import { RoadGraph } from '../src/geo/RoadGraph';
import { WorldFrame } from '../src/geo/Tiles';
import { closestOnSegment, pointInPolygon, polygonsOverlap, type P2 } from '../src/geo/geometry2d';
import type { MapData, OsmExtract } from '../src/geo/types';

const EVERY = 6000, FIRST = { lat: -6.1275, lon: 106.7285 }, ROWS = 5, COLS = 5;
const cache = process.env.CACHE ?? 'node_modules/.tmp/minifuel';
mkdirSync(cache, { recursive: true });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function extract(lat: number, lon: number, half: number): Promise<OsmExtract> {
  const file = `${cache}/${lat.toFixed(4)},${lon.toFixed(4)},${half}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const [dy, dx] = [half / 110570, half / 110690];
  for (let i = 0; i < 16; i++) {
    const url = GEO.endpoints[i % GEO.endpoints.length];
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'parking-sim-snapshot/1.0', Accept: '*/*' }, signal: AbortSignal.timeout(120000), body: new URLSearchParams({ data: overpassBoxQuery(lat - dy, lon - dx, lat + dy, lon + dx) }) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json() as OsmExtract;
      writeFileSync(file, JSON.stringify(json));
      await wait(8000); // gently
      return json;
    } catch (e) {
      console.log('  ', url, String(e).slice(0, 80));
      await wait(String(e).includes('429') ? 120000 : 20000);
    }
  }
  throw new Error('no map server answered');
}

const distTo = (p: P2, ring: P2[]) => Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; return closestOnSegment(p.x, p.z, a.x, a.z, b.x, b.z).d; }));

/** The best spot around one point of the grid, or null. */
function spotIn(json: OsmExtract, lat: number, lon: number, half: number): { lat: number; lon: number; bearing: number; kind: string; off: number } | null {
  const wf = new WorldFrame(new Projection(lat, lon), new RigidFrame(0, 0, 1, 0));
  const real = addLandmarks(parseOsm(json, wf.proj), wf, () => true);
  const inner = half - 170; // its street has to run on inside the box
  const map: MapData = settle(real, real, wf, (p) => Math.hypot(p.x, p.z) < inner, { x: 0, z: 0 }, inner);
  const graph = new RoadGraph(real.roads), found: Array<{ p: P2 & { yaw: number }; kind: string; off: number }> = [];
  const solid = [...real.buildings.map((b) => b.ring), ...real.areas.map((a) => a.ring), ...(real.clear ?? [])];
  for (const l of map.plots ?? []) {
    if (l.kind !== 'weeds' && l.kind !== 'cement') continue;
    for (const e of graph.edges) for (let i = 1; i < e.pts.length; i++) {
      const [a, b] = [e.pts[i - 1], e.pts[i]], len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 3; s < len; s += 5) for (const side of [1, -1]) {
        const n = { x: (-(b.z - a.z) / len) * side, z: ((b.x - a.x) / len) * side }, d = e.road.width / 2 + 2.75 + 1.75;
        const p = { x: a.x + ((b.x - a.x) * s) / len + n.x * d, z: a.z + ((b.z - a.z) * s) / len + n.z * d, yaw: Math.atan2(-n.x, -n.z) };
        if (!pointInPolygon(p, l.outer)) continue;
        // On this very block of the grid, and all of it on free, dry ground.
        const g = wf.geo(p), m = wf.geo({ x: (l.outer[0].x + l.outer[8].x) / 2, z: (l.outer[0].z + l.outer[8].z) / 2 });
        const [bi, bj] = [Math.floor(g.lon / BLOCK.deg), Math.floor(g.lat / BLOCK.deg)];
        if (bi !== Math.floor(m.lon / BLOCK.deg) || bj !== Math.floor(m.lat / BLOCK.deg) || kindOf(bi, bj) !== l.kind) continue;
        const ring = miniRing(p);
        if (!ring.every((q) => { const w = wf.geo(q); return buildable(w.lat, w.lon); })) continue;
        if (solid.some((r) => polygonsOverlap(ring, r) || pointInPolygon(p, r) || distTo(p, r) < 6)) continue;
        if (real.roads.some((r) => r.pts.some((q, k) => k && closest(ring, p, r.pts[k - 1], q) < r.width / 2 + MINI_ROOM.street + 0.2))) continue; // never on asphalt
        if (real.waterways.some((r) => r.pts.some((q, k) => k && closestOnSegment(p.x, p.z, r.pts[k - 1].x, r.pts[k - 1].z, q.x, q.z).d < r.width / 2 + 6))) continue;
        found.push({ p, kind: l.kind, off: Math.hypot(p.x, p.z) });
      }
    }
  }
  found.sort((a, b) => a.off - b.off);
  console.log('   spots', found.length, 'blocks', (map.plots ?? []).length);
  // The nearest one that traffic can reach.
  for (const f of found) {
    const lane = { x: f.p.x + Math.sin(f.p.yaw) * (1.75 + 1.35) - 0.75 * Math.cos(f.p.yaw), z: f.p.z + Math.cos(f.p.yaw) * (1.75 + 1.35) + 0.75 * Math.sin(f.p.yaw), yaw: f.p.yaw + Math.PI / 2 };
    if (!pumpRoutes(graph, [lane], (q) => !solid.some((r) => pointInPolygon(q, r) || distTo(q, r) < 1)).length) continue;
    const g = wf.geo(f.p);
    return { lat: g.lat, lon: g.lon, bearing: (((Math.atan2(Math.sin(f.p.yaw), -Math.cos(f.p.yaw)) * 180) / Math.PI) + 360) % 360, kind: f.kind, off: f.off };
  }
  return null;
}
/** Nearest the outline comes to a line. */
function closest(ring: P2[], mid: P2, a: P2, b: P2): number {
  if (closestOnSegment(mid.x, mid.z, a.x, a.z, b.x, b.z).d > 40) return 40;
  let d = closestOnSegment(mid.x, mid.z, a.x, a.z, b.x, b.z).d < 1.5 ? 0 : Infinity;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; for (let t = 0; t < 1; t += 0.1) { const c = { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }; d = Math.min(d, closestOnSegment(c.x, c.z, a.x, a.z, b.x, b.z).d); } });
  return d;
}

const out: string[] = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const lat = FIRST.lat - (r * EVERY) / 110570, lon = FIRST.lon + (c * EVERY) / 110690;
  let best: ReturnType<typeof spotIn> = null;
  console.log(`${r},${c} ${lat.toFixed(4)},${lon.toFixed(4)}`);
  // Off the coast, or past the edge of the city: nothing to look for.
  if (![0, 1, 2, 3, 4, 5, 6, 7, 8].some((q) => buildable(lat + ((q % 3) - 1) * 0.004, lon + (Math.floor(q / 3) - 1) * 0.004))) { console.log('   no land'); continue; }
  for (const half of [600, 1100]) if (!best) best = spotIn(await extract(lat, lon, half), lat, lon, half);
  if (!best) { console.log('   nothing'); continue; }
  console.log(`   ${best.kind} ${best.off.toFixed(0)} m off`);
  out.push(`  [${best.lat.toFixed(6)}, ${best.lon.toFixed(6)}, ${best.bearing.toFixed(1)}], // ${best.kind}`);
}
writeFileSync('src/geo/MiniFuel.ts', `// Roadside pumps ("pom mini"), one about every 6 km, on empty blocks of weeds or old
// cement beside a street. Made by scripts/find-minifuel.ts, never by hand.
// Data © OpenStreetMap contributors, ODbL 1.0.

/** Where its middle stands, and where its front looks (degrees clockwise from north). */
export const MINI_FUEL: ReadonlyArray<readonly [lat: number, lon: number, bearing: number]> = [
${out.join('\n')}
];
`);
console.log(out.length, 'pumps');

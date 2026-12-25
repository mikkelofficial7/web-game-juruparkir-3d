// Orchestrates the geographic pipeline: extract -> map -> site -> lot frame,
// and derives the drivable routes. Output is plain data for game and renderer.

import { buildLot, type LotLayout } from '../sim/LotLayout';
import { PathTrack } from '../sim/PathTrack';
import type { TrafficRoute } from '../game/TrafficManager';
import { GEO } from './GeoConfig';
import { loadExtract } from './OsmClient';
import { parseOsm } from './OsmParser';
import { Projection } from './Projection';
import { kerbOffset, lanePolyline, RoadGraph, type DirectedEdge } from './RoadGraph';
import { findSite, moveToSite, type SiteSize } from './SiteFinder';
import { dist, polylineLength, seededRandom } from './geometry2d';
import type { GeoLocation, MapData, OsmExtract, Road } from './types';

export interface WorldData {
  location: GeoLocation;
  map: MapData; // in the lot frame
  lot: LotLayout;
  routes: TrafficRoute[];
  road: Road; // the street in front of the lot
}

export class NoSiteError extends Error {}

export function buildWorldData(location: GeoLocation, extract: OsmExtract, sizes: SiteSize[]): WorldData {
  const raw = parseOsm(extract, new Projection(location.lat, location.lon));
  if (raw.buildings.length < GEO.minBuildings) throw new NoSiteError('Data bangunan di lokasi ini terlalu sedikit.');
  const site = findSite(raw, sizes, location.street);
  if (!site) throw new NoSiteError('Tidak ada lahan yang cocok untuk area parkir di lokasi ini.');
  const map = moveToSite(raw, site);

  // The frontage edge, oriented along +X.
  const graph = new RoadGraph(map.roads);
  let front: DirectedEdge | null = null;
  let best = Infinity;
  for (const edge of graph.edges) {
    if (edge.road.id !== site.road.id) continue;
    for (let i = 1; i < edge.pts.length; i++) {
      const [a, b] = [edge.pts[i - 1], edge.pts[i]];
      const l = dist(a, b) || 1;
      const t = Math.max(0, Math.min(1, -(a.x * (b.x - a.x) + (a.z - site.roadZ) * (b.z - a.z)) / (l * l)));
      const d = Math.hypot(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t - site.roadZ);
      if (d < best) {
        best = d;
        front = { edge, forward: b.x > a.x };
      }
    }
  }
  if (!front) throw new NoSiteError('Jalan depan area parkir tidak ditemukan.');

  const chain = graph.through(front, 150, 130);
  const lot = buildLot(site.width, site.depth, site.roadZ, lanePolyline(chain, kerbOffset));

  const routes: TrafficRoute[] = [];
  const addRoute = (c: DirectedEdge[], weight: number) => {
    const line = lanePolyline(c);
    if (polylineLength(line) < 70) return;
    const cls = c[0].edge.road.cls;
    routes.push({ track: PathTrack.fromPolyline(line, 0.5), weight, speed: cls === 'primary' ? 10 : cls === 'secondary' ? 8.5 : cls === 'tertiary' ? 7.5 : 5.5 });
  };
  addRoute(chain, 4);
  if (!front.edge.road.oneway) addRoute(graph.through({ edge: front.edge, forward: !front.forward }, 150, 130), 5);

  const rnd = seededRandom(front.edge.road.id);
  const used = new Set(chain.map((c) => c.edge));
  const near = graph.edges.filter((e) => !used.has(e) && e.len > 25 && e.road.width >= 5.4 && e.pts.some((p) => Math.hypot(p.x, p.z) < 170));
  for (let i = 0; i < 7 && near.length; i++) {
    const edge = near.splice(Math.floor(rnd() * near.length), 1)[0];
    const c = graph.through({ edge, forward: edge.road.oneway !== -1 }, 90, 120);
    const w = edge.road.cls === 'primary' || edge.road.cls === 'secondary' ? 1.6 : 0.7;
    addRoute(c, w);
  }
  return { location, map, lot, routes, road: front.edge.road };
}

export async function loadWorldData(location: GeoLocation, sizes: SiteSize[], onStatus?: (s: string) => void): Promise<WorldData> {
  const extract = await loadExtract(location, onStatus);
  onStatus?.('Menyusun peta 3D…');
  return buildWorldData(location, extract, sizes);
}

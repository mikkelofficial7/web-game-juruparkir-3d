// Orchestrates the geographic pipeline: extract -> map -> site -> lot frame,
// and derives the drivable routes. Output is plain data for game and renderer.

import { buildLot, type LotLayout } from '../sim/LotLayout';
import { PathTrack } from '../sim/PathTrack';
import type { TrafficRoute } from '../game/TrafficManager';
import { GEO } from './GeoConfig';
import { loadCity, type CityPack } from './CityPack';
import { parseOsm } from './OsmParser';
import { Projection, RigidFrame } from './Projection';
import { kerbOffset, lanePolyline, RoadGraph, type DirectedEdge } from './RoadGraph';
import { findSite, moveToSite, type SiteSize } from './SiteFinder';
import { closestOnSegment, dist, polylineLength, seededRandom } from './geometry2d';
import type { GeoLocation, MapData, OsmExtract, Road } from './types';
import { addBridges } from './Bridges';
import { clearDecks } from './ClearStreets';
import { greensNear, loadGreens } from './Greens';
import { decksOf, HighIndex, highsNear, loadHighways } from './Highways';
import { addLandmarks } from './Landmarks';
import { clearOf } from './Protocol';
import { coastOf, settle, START_FILL } from './Kampung';
import { waterPiece, startLimit, WorldFrame } from './Tiles';

export interface WorldData {
  location: GeoLocation;
  map: MapData; // in the lot frame
  lot: LotLayout;
  routes: TrafficRoute[];
  road: Road; // the street in front of the lot
  /** Between the lot frame and the map projection, for loading more map. */
  frame: WorldFrame;
  /** All map data of the city. */
  pack: CityPack;
}

/** A drivable lane along a chain of streets, or null when too short. */
export function trafficRoute(c: DirectedEdge[], weight: number): TrafficRoute | null {
  const line = lanePolyline(c);
  if (polylineLength(line) < 70) return null;
  const cls = c[0].edge.road.cls;
  return { track: PathTrack.fromPolyline(line, 0.5), weight, speed: cls === 'primary' ? 10 : cls === 'secondary' ? 8.5 : cls === 'tertiary' ? 7.5 : 5.5 };
}

/** Some through routes on the wider streets of a stretch of map. */
export function streetRoutes(map: MapData, count: number, rnd: () => number, skip = new Set<unknown>(), near?: (p: { x: number; z: number }) => boolean): TrafficRoute[] {
  const graph = new RoadGraph(map.roads);
  const out: TrafficRoute[] = [];
  const pool = graph.edges.filter((e) => !skip.has(e) && e.road.drivable && e.len > 25 && e.road.width >= 5.4 && (!near || e.pts.some(near)));
  for (let i = 0; i < count && pool.length; i++) {
    const edge = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    const c = graph.through({ edge, forward: edge.road.oneway !== -1 }, 90, 120);
    const r = trafficRoute(c, edge.road.cls === 'primary' || edge.road.cls === 'secondary' ? 1.6 : 0.7), track = r && clearOf(r.track, map.buildings ?? []);
    if (r && track) out.push({ ...r, track });
  }
  return out;
}

/** Routes along the streets that ramps and flyovers come down to or go up from. */
export function rampRoutes(map: MapData, owns: (p: { x: number; z: number }) => boolean): TrafficRoute[] {
  const lines = (map.highs?.lines ?? []).filter((l) => (l.kind === 'toll' || l.kind === 'street') && l.pts.length > 1), out: TrafficRoute[] = [];
  if (!lines.length) return out;
  const graph = new RoadGraph(map.roads), used = new Set<unknown>();
  for (const l of lines) for (const last of [false, true]) {
    const n = l.pts.length, p = l.pts[last ? n - 1 : 0], q = l.pts[last ? n - 2 : 1];
    if (l.h[last ? n - 1 : 0] > 0.3 || (last ? l.after : l.before) || !owns(p)) continue;
    // The way the traffic goes there, up or down.
    for (const down of l.oneway ? [last] : [true, false]) {
      const len = dist(p, q) || 1, ux = ((p.x - q.x) / len) * (down ? 1 : -1), uz = ((p.z - q.z) / len) * (down ? 1 : -1);
      let best: DirectedEdge | null = null, k = 0;
      for (const edge of graph.edges) for (let i = 1; i < edge.pts.length; i++) {
        const c = closestOnSegment(p.x, p.z, edge.pts[i - 1].x, edge.pts[i - 1].z, edge.pts[i].x, edge.pts[i].z);
        if (c.d > 9) continue;
        const e = dist(edge.pts[i - 1], edge.pts[i]) || 1, on = ((edge.pts[i].x - edge.pts[i - 1].x) * ux + (edge.pts[i].z - edge.pts[i - 1].z) * uz) / e;
        if ((edge.road.oneway === 1 && on < 0) || (edge.road.oneway === -1 && on > 0) || Math.abs(on) < 0.5) continue;
        if (Math.abs(on) - c.d / 20 > k) [best, k] = [{ edge, forward: on > 0 }, Math.abs(on) - c.d / 20];
      }
      if (!best || used.has(best.edge)) continue;
      used.add(best.edge);
      const r = trafficRoute(graph.through(best, 120, 160), 1.4);
      if (r) out.push(r);
    }
  }
  return out;
}

export class NoSiteError extends Error {}

/** What the start area is made of: lines are cut 40 m past its rim (`startLimit`). */
export const startExtract = (pack: CityPack, at: { lat: number; lon: number }): Promise<OsmExtract> => pack.around(at, GEO.radius + 60);

export function buildWorldData(location: GeoLocation, extract: OsmExtract, sizes: SiteSize[], pack: CityPack): WorldData {
  const proj = new Projection(location.lat, location.lon);
  const raw = parseOsm(extract, proj);
  if (raw.buildings.length < GEO.minBuildings) throw new NoSiteError('Gedung di area ini terlalu sedikit buat bikin parkir.');
  const onDeck = new HighIndex(highsNear(new WorldFrame(proj, new RigidFrame(0, 0, 1, 0)), { x: 0, z: 0 }, GEO.radius));
  const site = findSite(raw, sizes, location.street, location.beside, (p) => !!onDeck.at(p.x, p.z, 0.6, () => true));
  if (!site) throw new NoSiteError('Nggak ada lahan kosong yang cocok di sini.');
  const frame = new WorldFrame(proj, site.frame);
  const out = (p: { x: number; z: number }) => { const q = frame.fromLot(p); return Math.hypot(q.x, q.z); };
  const highs = highsNear(frame, frame.toLot({ x: 0, z: 0 }), startLimit() + 60);
  const placed = { ...moveToSite(raw, site), highs }, R = startLimit(), here = { x0: -R, z0: -R, x1: R, z1: R };
  placed.areas = placed.areas.flatMap((a) => (a.kind === 'water' ? waterPiece({ ...a, ring: a.ring.map((p) => frame.fromLot(p)) }, here, frame) : [a]));
  placed.areas.push(...greensNear(frame, frame.toLot({ x: 0, z: 0 }), R).flatMap((a) => waterPiece(a, here, frame)));
  placed.buildings = clearDecks(placed.buildings, decksOf(highs));
  const real = addBridges(addLandmarks(placed, frame, (p) => out(p) <= startLimit()), frame, (p) => out(p) <= startLimit());
  const w = site.width / 2 + 6, yard = [{ x: -w, z: -site.depth - 6 }, { x: w, z: -site.depth - 6 }, { x: w, z: site.roadZ }, { x: -w, z: site.roadZ }];
  const map: MapData = { ...settle(real, real, frame, (p) => out(p) <= START_FILL, frame.toLot({ x: 0, z: 0 }), startLimit(), [yard]), coast: coastOf(frame) };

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
  if (!front) throw new NoSiteError('Jalan depan parkirnya nggak ketemu.');

  const chain = graph.through(front, 150, 130);
  const lot = buildLot(site.width, site.depth, site.roadZ, lanePolyline(chain, kerbOffset));

  const routes: TrafficRoute[] = [];
  const addRoute = (c: DirectedEdge[], weight: number) => {
    const r = trafficRoute(c, weight);
    if (r) routes.push(r);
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
  return { location, map, lot, routes, road: front.edge.road, frame, pack };
}

export async function loadWorldData(location: GeoLocation, sizes: SiteSize[], onDownload?: (part: number) => void): Promise<WorldData> {
  const [pack] = await Promise.all([loadCity(location.city, onDownload), loadHighways(), loadGreens()]);
  return buildWorldData(location, await startExtract(pack, location), sizes, pack);
}

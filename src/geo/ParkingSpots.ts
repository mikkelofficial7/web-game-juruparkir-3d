// Where people park at the places on the map: the parking areas mapped in
// OpenStreetMap, and for places that have parking of their own but none mapped
// (few are, in Jakarta) the ground between the front and the street. Only the
// real parking lots are a blue P on the maps, and work for the attendant: the
// public ones mapped, and those of the places that run one for their customers
// (minimarkets, malls, markets, food places, hotels, hospitals). At the others
// vehicles only stand; taxis and bajaj wait at those of the famous places.

import { centroid, closestOnSegment, dist, Grid, pointInPolygon, signedArea, type P2 } from './geometry2d';
import type { LandmarkId } from './Landmarks';
import type { Building, MapData } from './types';

/** A bay of a mapped parking area and the aisle between two rows (m). */
export const BAY = { width: 2.7, length: 5, aisle: 6 };

/** Green, water and the like mapped inside a parking area (not one that holds it): no bays there. */
export function islands<A extends { kind: string; ring: P2[] }>(lot: P2[], areas: readonly A[]): A[] {
  const size = Math.abs(signedArea(lot));
  return areas.filter((a) => a.kind !== 'parking' && a.ring.length > 2 && Math.abs(signedArea(a.ring)) < size && (pointInPolygon(centroid(a.ring), lot) || a.ring.every((p) => pointInPolygon(p, lot))));
}

export interface ParkingSpot extends P2 {
  /** On the map as a parking area, not worked out from the kind of place. */
  mapped: boolean;
  /** Mapped, but not for the public. */
  closed?: true;
  /** Mapped with its outline (AreaParking lays it out); otherwise a point. */
  area?: true;
  /** The lot of a place that runs one for its customers. */
  own?: true;
  /** The building it is for. */
  building?: Building;
  /** The famous place it is for. */
  landmark?: LandmarkId;
}

/** Public places with room to park for whoever comes. */
const PARKED_AT = new Set(['mall', 'market', 'school', 'church', 'temple', 'government', 'police', 'parking']);
const TRANSIT = new Set(['station', 'halte', 'terminal', 'bridge']);
/** A park smaller than this (m²) is a patch of green, without parking. */
const PARK = 1500;
/** A minimarket in a building larger than this (m²) is inside a mall or an office, without a lot of its own. */
const OWN_LOT = 1500;

/** A real parking lot, open to the public: a blue P. */
export const isOfficial = (s: ParkingSpot): boolean => (s.mapped ? !s.closed : !!s.own);

/** Kinds of place with a parking lot for their customers. A smaller restaurant (m²) has none. */
const SERVES = new Set(['mall', 'market', 'parking']);
const RESTAURANT = 120;
const runsLot = (b: Building): boolean => !!b.hall || !!b.hotel || b.look?.kind === 'mall' || b.look?.kind === 'hospital'
  || (!!b.lead && (!!b.hospital || SERVES.has(b.facility ?? ''))) || (b.facility === 'restaurant' && Math.abs(signedArea(b.ring)) > RESTAURANT);
/** Famous places that are a mall, market, hospital or somewhere to eat. */
const SERVING = new Set<LandmarkId>(['grandindonesia', 'plazaindonesia', 'sarinah', 'senayancity', 'pacificplace', 'centralpark', 'kemangvillage', 'pim', 'pim2', 'pim3', 'blokm', 'pasarbaru', 'chillax', 'mbloc', 'cove', 'pantjoran', 'hutankota', 'rscm']);

const made = new WeakMap<MapData, ParkingSpot[]>();

/** Every parking spot on a stretch of map: mapped ones, then the famous places, then the rest. */
export function parkingSpots(map: MapData): readonly ParkingSpot[] {
  let out = made.get(map);
  if (!out) made.set(map, (out = work(map)));
  return out;
}

function work(map: MapData): ParkingSpot[] {
  interface Seg { a: P2; b: P2; hw: number }
  const roads = new Grid<Seg>(24), walls = new Grid<Building>(24);
  for (const r of map.roads) if (r.cls !== 'path') for (let i = 1; i < r.pts.length; i++) {
    const [a, b] = [r.pts[i - 1], r.pts[i]];
    roads.insert({ a, b, hw: r.width / 2 }, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z));
  }
  for (const b of map.buildings) if (!b.open) {
    const xs = b.ring.map((p) => p.x), zs = b.ring.map((p) => p.z);
    walls.insert(b, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  const inWall = (p: P2) => [...walls.query(p.x, p.z, p.x, p.z)].some((b) => pointInPolygon(p, b.ring));

  /** On the ground between an outline and the street nearest to it. */
  const front = (ring: readonly P2[], reach: number): P2 | null => {
    let best: P2 | null = null, bd = Infinity;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], n = Math.min(12, Math.max(1, Math.round(dist(p, q) / 6)));
      for (let k = 0; k < n; k++) {
        const w = { x: p.x + ((q.x - p.x) * (k + 0.5)) / n, z: p.z + ((q.z - p.z) * (k + 0.5)) / n };
        for (const s of roads.query(w.x - reach, w.z - reach, w.x + reach, w.z + reach)) {
          const h = closestOnSegment(w.x, w.z, s.a.x, s.a.z, s.b.x, s.b.z), gap = h.d - s.hw;
          // Room for a motorbike at least; the nearest such front wins.
          if (gap < 2 || gap >= bd) continue;
          const t = Math.min(gap / 2, 6) / h.d, at = { x: w.x + (h.x - w.x) * t, z: w.z + (h.z - w.z) * t };
          if (!inWall(at)) [best, bd] = [at, gap];
        }
      }
    });
    return best;
  };

  const out: ParkingSpot[] = [];
  const near = (p: P2, d: number) => out.find((o) => dist(o, p) < d);
  for (const a of map.areas) if (a.kind === 'parking' && a.ring.length >= 3) {
    const c = centroid(a.ring);
    out.push({ ...(pointInPolygon(c, a.ring) ? c : a.ring[0]), mapped: true, area: true, closed: a.closed });
  }
  for (const p of map.pois) if (p.kind === 'parking' && !near(p.at, 45)) out.push({ ...p.at, mapped: true, closed: p.closed });
  for (const p of map.landmarks ?? []) {
    const rings = (map.clear ?? []).filter((_, i) => map.clearOf?.[i] === p.id);
    // Its own parking area, if one is mapped at its grounds.
    const own = out.filter((o) => o.mapped && !o.closed && !o.landmark && dist(o, p) < p.reach + 60).sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (own) {
      own.landmark = p.id;
      continue;
    }
    // Large grounds reach the street somewhere; otherwise the street nearest to its middle.
    const spots = rings.map((r) => front(r, 60)).filter((q): q is P2 => !!q).sort((a, b) => dist(a, p) - dist(b, p));
    const at = spots.find((q) => !rings.some((r) => pointInPolygon(q, r))) ?? spots[0];
    if (at) out.push({ ...at, mapped: false, landmark: p.id, ...(SERVING.has(p.id) && { own: true as const }) });
    // In the middle of wide grounds (Monas): see famousSpots.
  }
  const add = (b: Building, apart: number, own?: true) => {
    const at = b.open ? null : front(b.ring, 40);
    if (at && !(own ? out.some((o) => isOfficial(o) && dist(o, at) < apart) : near(at, apart))) out.push({ ...at, mapped: false, building: b, ...(own && { own }) });
  };
  // The minimarkets first: theirs is a real lot, whatever stands beside it.
  const shops = map.pois.filter((p) => p.kind === 'convenience' || p.hall)
    .map((p) => ({ p, b: [...walls.query(p.at.x - 8, p.at.z - 8, p.at.x + 8, p.at.z + 8)].find((q) => pointInPolygon(p.at, q.ring)) }))
    .filter(({ b }) => !(b?.look && TRANSIT.has(b.look.kind))); // a kiosk in a station
  const ownLot = ({ p, b }: (typeof shops)[number]) => p.kind === 'convenience' && !b?.landmark && (!b || Math.abs(signedArea(b.ring)) < OWN_LOT);
  for (const s of shops) if (ownLot(s)) {
    if (s.b) add(s.b, 25, true);
    // No room before its door, or no building mapped: at the shop itself.
    if (!out.some((o) => isOfficial(o) && dist(o, s.p.at) < 45)) out.push({ ...s.p.at, mapped: false, own: true, building: s.b });
  }
  for (const b of map.buildings) if (!b.landmark && runsLot(b)) add(b, 30, true);
  for (const b of map.buildings) {
    if (b.landmark || runsLot(b) || (b.look && TRANSIT.has(b.look.kind))) continue;
    if ((b.lead && (b.look || b.hospital || (b.facility && PARKED_AT.has(b.facility)))) || (b.use === 'mosque' && Math.abs(signedArea(b.ring)) > 250)) add(b, 45);
  }
  for (const a of map.areas) if (a.kind === 'park' && Math.abs(signedArea(a.ring)) > PARK) {
    const at = front(a.ring, 30);
    if (at && !near(at, 60)) out.push({ ...at, mapped: false });
  }
  for (const s of shops) if (!ownLot(s)) {
    if (s.b) add(s.b, 25);
    if (!near(s.p.at, 45)) out.push({ ...s.p.at, mapped: false, building: s.b });
  }
  return out;
}

/** Taller than this (floors) is an office or flats with a shop in it. */
const MART_FLOORS = 8;
const marts = new WeakMap<MapData, Set<Building>>();
/**
 * The minimarkets with an official parking lot, a P within 25 m: large on the maps, and
 * people walk in (world/Mart). Not one inside a mall, station or other building with a
 * design of its own.
 */
export function walkInMarts(map: MapData): ReadonlySet<Building> {
  let out = marts.get(map);
  if (out) return out;
  marts.set(map, (out = new Set()));
  const lots = parkingSpots(map).filter(isOfficial);
  for (const b of map.buildings) {
    if (!b.store || b.open || b.landmark || b.look || b.hospital || b.hotel || b.hall || b.levels > MART_FLOORS) continue;
    if ((b.facility && b.facility !== 'restaurant') || b.use === 'mosque' || b.use === 'office' || b.use === 'apartments' || Math.abs(signedArea(b.ring)) >= OWN_LOT) continue;
    const n = b.ring.length;
    if (lots.some((s) => s.building === b || (Math.abs(s.x - b.ring[0].x) < 90 && Math.abs(s.z - b.ring[0].z) < 90 && b.ring.some((p, i) => closestOnSegment(s.x, s.z, p.x, p.z, b.ring[(i + 1) % n].x, b.ring[(i + 1) % n].z).d < 25)))) out.add(b);
  }
  return out;
}

const shops = new WeakMap<MapData, Set<Building>>();
/**
 * The clothes and shoe shops people walk into (world/Shop): every building with one in it,
 * but not a minimarket one, nor a mall, station or other building with a design of its own.
 */
export function walkInShops(map: MapData): ReadonlySet<Building> {
  let out = shops.get(map);
  if (out) return out;
  shops.set(map, (out = new Set()));
  const marts = walkInMarts(map);
  for (const b of map.buildings) {
    if (!b.boutique || marts.has(b) || b.open || b.landmark || b.look || b.hospital || b.hotel || b.hall || b.levels > MART_FLOORS) continue;
    if (b.facility || b.use === 'mosque' || b.use === 'apartments') continue;
    out.add(b);
  }
  return out;
}

/**
 * The parking of every famous place on these maps. Its grounds may lie in another
 * tile than the street or parking area nearest to it, so all are searched.
 */
export function famousSpots(maps: readonly MapData[]): ParkingSpot[] {
  const all = maps.flatMap((m) => [...parkingSpots(m)]), out = all.filter((s) => s.landmark);
  const had = new Set(out.map((s) => s.landmark));
  for (const p of maps.flatMap((m) => m.landmarks ?? [])) {
    if (had.has(p.id)) continue;
    let best: P2 | null = null, bd = 550;
    for (const s of all) if (s.mapped && !s.closed && !s.landmark && dist(s, p) < bd) [best, bd] = [s, dist(s, p)];
    const mapped = !!best;
    if (!best) for (const m of maps) for (const r of m.roads) if (r.drivable) for (let i = 1; i < r.pts.length; i++) {
      const h = closestOnSegment(p.x, p.z, r.pts[i - 1].x, r.pts[i - 1].z, r.pts[i].x, r.pts[i].z);
      if (h.d >= bd) continue;
      const t = Math.min(1, (r.width / 2 + 3) / (h.d || 1)); // beside the street, on the side of the place
      [best, bd] = [{ x: h.x + (p.x - h.x) * t, z: h.z + (p.z - h.z) * t }, h.d];
    }
    if (best) out.push({ x: best.x, z: best.z, mapped, landmark: p.id });
  }
  return out;
}

/** The famous places with a parking area on the map, open to the public; several may share one. */
export function officialParking(maps: readonly MapData[]): Set<LandmarkId> {
  const open = maps.flatMap((m) => parkingSpots(m).filter((s) => s.mapped && !s.closed));
  const out = new Set(famousSpots(maps).filter((s) => s.mapped).map((s) => s.landmark!));
  for (const p of maps.flatMap((m) => m.landmarks ?? [])) if (open.some((s) => dist(s, p) < p.reach + 60)) out.add(p.id);
  return out;
}

/** The P signs for several stretches of map together: real parking lots only, clear of those already there. `none`: known to have no room. */
export function parkingSigns(maps: readonly MapData[], have: readonly P2[], none: (p: P2) => boolean = () => false): P2[] {
  const grid = new Grid<P2>(50), out: P2[] = [];
  const put = (p: P2) => { out.push(p); grid.insert(p, p.x, p.z, p.x, p.z); };
  have.forEach(put);
  for (const s of maps.flatMap((m) => parkingSpots(m).filter(isOfficial))) {
    if (none(s)) continue;
    const d = s.mapped ? 40 : 25;
    if (![...grid.query(s.x - d, s.z - d, s.x + d, s.z + d)].some((o) => dist(o, s) < d)) put(s);
  }
  return out;
}

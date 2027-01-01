// Raw OSM elements -> typed, metric MapData. Missing tags are filled in with
// values derived from footprint size, road class and a per-way seed.

import { GEO, OVER_STREET, ROAD_WIDTH } from './GeoConfig';
import { clearStreets } from './ClearStreets';
import { centroid, closestOnSegment, dist, Grid, minAreaBox, pointInPolygon, polylineLength, seededRandom, signedArea, simplifyRing, type P2 } from './geometry2d';
import { addTransit, dressCity } from './City';
import { onGround } from './Highways';
import { houseServices, serviceHeight, serviceOf } from './Services';
import type { Projection } from './Projection';
import { middleLine } from './Rivers';
import { isBarber, isBoutique } from './Boutiques';
import type { Area, AreaKind, Boutique, Building, BuildingUse, Facility, MapData, MarkKind, OsmElement, OsmExtract, Poi, PoiKind, Road, RoadClass, Waterway } from './types';

const ROAD_CLASS: Record<string, RoadClass> = {
  trunk: 'primary', trunk_link: 'secondary', primary: 'primary', primary_link: 'secondary',
  secondary: 'secondary', secondary_link: 'tertiary', tertiary: 'tertiary', tertiary_link: 'residential',
  unclassified: 'residential', residential: 'residential', living_street: 'living', service: 'service',
  footway: 'path', path: 'path', pedestrian: 'path', cycleway: 'path',
};

const num = (s: string | undefined): number | null => {
  const n = parseFloat((s ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function parseOsm(extract: OsmExtract, proj: Projection, radius = GEO.radius): MapData {
  const map: MapData = { roads: [], buildings: [], areas: [], waterways: [], pois: [], radius };
  /** Every street, alley and path as mapped, also past the loaded radius: no building may stand on one. */
  const whole: Road[] = [];
  const limit = radius + 40;
  /** Mapped as a bridge, or on a layer above the ground; with the opening in its middle. */
  const above = new Map<number, { bridge: boolean; hole?: P2[] }>();
  const grounds: Array<{ id: number; mark?: MarkKind; ring: P2[]; hospital?: 'public' | 'private'; facility?: Facility }> = [];
  const line = (el: { geometry?: OsmElement['geometry'] }): P2[] =>
    (el.geometry ?? []).filter((g): g is { lat: number; lon: number } => !!g).map((g) => proj.toLocal(g.lat, g.lon));

  for (const el of extract.elements) {
    const t = el.tags ?? {};
    if (el.type === 'node') {
      const poi = parsePoi(el, t, proj);
      if (poi) map.pois.push(poi);
    } else if (t.amenity === 'fuel') {
      // A filling station, drawn as its forecourt, canopy or building: one point in the middle, and the game's own station there.
      const ring = line(el);
      if (ring.length >= 3) map.pois.push({ id: el.id, kind: 'fuel', name: t.name ?? '', at: centroid(ring) });
    } else if (t.building && t.building !== 'no' && t.building !== 'roof') {
      if (t.building === 'bridge' || t.bridge === 'yes' || Number(t.layer ?? 0) >= 1) {
        const hole = el.members?.find((m) => m.role === 'inner');
        above.set(el.id, { bridge: t.building === 'bridge' || t.bridge === 'yes', hole: hole && line(hole) });
      }
      if (el.type === 'relation') {
        for (const m of el.members ?? []) {
          if (m.role === 'outer') addBuilding(map.buildings, el.id, line(m), t, limit);
        }
      } else addBuilding(map.buildings, el.id, line(el), t, limit);
    } else if (t.highway) {
      const pts = line(el);
      if (pts.length === el.nodes?.length) addRoad(map.roads, el, t, pts, limit, whole);
    } else if (t.waterway && t.waterway !== 'dam' && t.tunnel !== 'yes' && t.tunnel !== 'culvert') {
      for (const run of clipLine(line(el), limit)) {
        const w: Waterway = { id: el.id, pts: run.pts, width: num(t.width) ?? (t.waterway === 'river' ? 12 : t.waterway === 'canal' ? 6 : 1.6) };
        map.waterways.push(w);
      }
    } else {
      const kind = areaKind(t);
      const ring = simplifyRing(line(el));
      // The grounds of a school or hospital: one mark in the middle.
      const mark = markOf(t);
      const facility = facilityOf(t);
      if ((mark || facility) && ring.length >= 3) grounds.push({ mark, ring, id: el.id, hospital: hospitalOf(t), facility });
      // Wide water may reach in here with all its corners further out.
      const reaches = (r: P2[]) => r.some((p) => Math.hypot(p.x, p.z) < limit) || (kind === 'water' && (pointInPolygon({ x: 0, z: 0 }, r) || r.some((p, i) => { const q = r[(i + 1) % r.length]; return closestOnSegment(0, 0, p.x, p.z, q.x, q.z).d < limit; })));
      if (kind && ring.length >= 3 && reaches(ring)) {
        const area: Area = { id: el.id, kind, ring, ...(t.leisure === 'playground' ? { play: true as const } : {}), ...(kind === 'parking' && notPublic(t) ? { closed: true as const } : {}), ...(kind === 'water' && middleLine(ring) ? { river: true as const } : {}) };
        map.areas.push(area);
      }
    }
  }

  leadHospitals(map, grounds.flatMap((g) => (g.hospital ? [{ ring: g.ring, kind: g.hospital }] : [])));
  leadFacilities(map, grounds.flatMap((g) => (g.facility ? [{ ring: g.ring, kind: g.facility }] : [])));
  for (const { id, mark, ring } of grounds) {
    if (!mark) continue;
    // Its buildings share that one mark.
    for (const b of map.buildings) if (b.mark === mark && pointInPolygon(centroid(b.ring), ring)) b.mark = undefined;
    const at = centroid(ring);
    if (Math.hypot(at.x, at.z) < limit) map.pois.push({ id, kind: 'other', name: '', at, mark });
  }
  // Several canopies, or a canopy and a point, of one filling station count once.
  map.pois = map.pois.filter((p, i) => p.kind !== 'fuel' || !map.pois.some((q, j) => j < i && q.kind === 'fuel' && dist(p.at, q.at) < 35));
  applyPoiUses(map);
  fitRoadWidths(map);
  dressCity(map, grounds);
  addTransit(map, proj, limit);
  raiseOverStreets(map, above);
  housePois(map);
  houseServices(map);
  clearStreets(map, whole, leastWidth, (r) => clipLine(r.pts, limit, r.nodeIds)); // last: nothing stands on a street, an alley or a path
  return map;
}

/** A masjid or a small musholla; other places of worship are not drawn as one. */
function isMosque(t: Record<string, string>): boolean {
  if (t.religion) return t.religion === 'muslim' && (t.building === 'mosque' || t.amenity === 'place_of_worship');
  return t.building === 'mosque' || (t.amenity === 'place_of_worship' && /\b(mas?jid|mus[h]?[ao]l+a|langgar|surau)/i.test(t.name ?? ''));
}

/** Schools up to university; hospitals, clinics and doctors; repair shops for cars and motorbikes; convenience stores; clothes and shoe shops. */
function markOf(t: Record<string, string>): MarkKind | undefined {
  const a = t.amenity ?? '', b = t.building ?? '', s = t.shop ?? '';
  if (/^(school|kindergarten|college|university)$/.test(a) || (!a && /^(school|kindergarten|college|university)$/.test(b))) return 'school';
  if (/^(hospital|clinic|doctors)$/.test(a) || (!a && /^(hospital|clinic)$/.test(b))) return 'health';
  if (/^(car_repair|motorcycle_repair|tyres)$/.test(s)) return 'workshop';
  // Shops selling parts often do the work too: go by the name.
  if (/^(car_parts|motorcycle_parts|motorcycle|car)$/.test(s) && /\b(bengkel|ban|servis|service|speed ?shop)\b/i.test(t.name ?? '')) return 'workshop';
  // The chains are now and then mapped as a supermarket.
  if (s === 'convenience' || (s === 'supermarket' && /alfa ?(mart|midi|express)|indomaret|family ?mart|lawson|circle ?k\b/i.test(t.name ?? ''))) return 'store';
  if (s === 'clothes') return 'clothes';
  if (s === 'shoes') return 'shoes';
  if (isBarber(t)) return 'barber';
  return undefined;
}

/** A hospital, not a clinic: public when it is an RSUD or run by the government. */
export function hospitalOf(t: Record<string, string>): 'public' | 'private' | undefined {
  if (t.amenity !== 'hospital' && t.building !== 'hospital') return undefined;
  const names = `${t.name ?? ''} ${t.official_name ?? ''} ${t.operator ?? ''}`;
  if (/\bRSUD\b|umum daerah/i.test(names)) return 'public';
  return t['operator:type'] === 'government' || t['operator:type'] === 'public' ? 'public' : 'private';
}

/** Which of the public places with a building style of their own this is, if any. */
export function facilityOf(t: Record<string, string>): Facility | undefined {
  const a = t.amenity ?? '', b = t.building ?? '', name = t.name ?? '';
  if (a === 'police') return 'police';
  if (a === 'fire_station' || b === 'fire_station') return 'fire';
  if (/^(school|kindergarten|college|university)$/.test(a) || (!a && /^(school|kindergarten|college|university)$/.test(b))) return 'school';
  const faith = t.religion ?? '';
  if (a === 'place_of_worship' || /^(church|cathedral|chapel|temple)$/.test(b)) {
    if (faith === 'christian' || (!faith && (/^(church|cathedral|chapel)$/.test(b) || /\bgereja\b/i.test(name)))) return 'church';
    if (/^(buddhist|taoist|confucian|chinese_folk|tridharma)$/.test(faith) || (!faith && /\b(vihara|wihara|k[e]?lenteng)\b/i.test(name))) return 'temple';
    return undefined; // a masjid has its own use; a pura is left a plain public building
  }
  if (a === 'marketplace' || (b && !t.highway && /^pasar\b/i.test(name) && !t.shop)) return 'market';
  if (t.shop === 'mall' || t.shop === 'department_store' || b === 'mall') return 'mall';
  if (b === 'parking' || (t.parking === 'multi-storey' && b)) return 'parking';
  if (/^(restaurant|fast_food|food_court|cafe)$/.test(a)) return 'restaurant';
  if (/^(government|government_office|community_group_office|village_office|subdistrict_office|townhall|courthouse)$/.test(b) || t.office === 'government' || a === 'townhall' || (b && /^(kantor (ke)?(lurah|camat)|kantor (ke)?(lurahan|camatan)|sekretariat rw|sekertariat rw|dinas |kantor uppr?d|unit pelayanan)/i.test(name))) return 'government';
  return undefined;
}

/** `#rrggbb`, or one of the plain names mappers use. */
function colourOf(s: string | undefined): number | undefined {
  if (!s) return undefined;
  const named: Record<string, number> = { white: 0xf2f1ec, cream: 0xeadfc4, beige: 0xe3d6b8, yellow: 0xe9b92e, orange: 0xd9772f, red: 0xb23a30, maroon: 0x7a2f35, brown: 0x7d5238, green: 0x4d9162, blue: 0x3f6fa3, grey: 0x9a9d9e, gray: 0x9a9d9e, pink: 0xdca4a4, black: 0x2a2c2e };
  const hex = /^#([0-9a-f]{6})$/i.exec(s.trim());
  return hex ? parseInt(hex[1], 16) : named[s.trim().toLowerCase()];
}

/** Smallest footprint (m²) a facility known only as a point may take over. */
const POINT_AREA: Record<Facility, number> = { police: 40, fire: 40, church: 60, temple: 30, school: 60, mall: 800, market: 120, restaurant: 0, parking: 300, government: 60 };

/** Spreads facilities from points and grounds to their buildings, and picks the one with the entrance. */
function leadFacilities(map: MapData, grounds: Array<{ ring: P2[]; kind: Facility }>): void {
  const size = (b: Building) => Math.abs(signedArea(b.ring));
  const settle = (b: Building, kind: Facility) => {
    b.facility = kind;
    b.use = kind === 'mall' || kind === 'market' ? 'commercial' : kind === 'restaurant' ? 'shophouse' : kind === 'parking' ? 'industrial' : kind === 'government' ? 'office' : 'civic';
  };
  const free = (b: Building) => !b.facility && !b.hospital && b.use !== 'mosque' && b.use !== 'apartments';
  for (const g of grounds) {
    if (g.kind === 'restaurant') continue;
    const mine = map.buildings.filter((b) => (b.facility === g.kind || (free(b) && b.use !== 'shophouse')) && pointInPolygon(centroid(b.ring), g.ring));
    const top = mine.reduce<Building | null>((m, b) => (!m || size(b) > size(m) ? b : m), null);
    // Of a church or temple only the sanctuary looks like one.
    const alone = g.kind === 'church' || g.kind === 'temple';
    for (const b of mine) if (b === top || (!alone && size(b) > 60)) settle(b, g.kind);
  }
  for (const p of map.pois) {
    if (!p.facility || grounds.some((g) => g.kind === p.facility && pointInPolygon(p.at, g.ring))) continue;
    const b = map.buildings.find((x) => pointInPolygon(p.at, x.ring));
    if (!b || !free(b) || b.use === 'office') continue;
    if (size(b) < POINT_AREA[p.facility] || (p.facility === 'restaurant' && size(b) > 600)) continue;
    settle(b, p.facility);
  }
  // One entrance per place: the largest of the buildings standing together, but every named one.
  for (const b of map.buildings) {
    if (!b.facility) continue;
    b.lead = !!b.name || !map.buildings.some((o) => o !== b && o.facility === b.facility && size(o) > size(b) && dist(centroid(o.ring), centroid(b.ring)) < 45);
  }
}

/** Buildings standing in the grounds of a hospital belong to it; the largest of each hospital leads. */
function leadHospitals(map: MapData, grounds: Array<{ ring: P2[]; kind: 'public' | 'private' }>): void {
  const size = (b: Building) => Math.abs(signedArea(b.ring));
  for (const p of map.pois) {
    // Known only as a point inside a building. A small one is a mapping slip for a practice.
    if (!p.hospital || grounds.some((g) => pointInPolygon(p.at, g.ring))) continue;
    const b = map.buildings.find((x) => pointInPolygon(p.at, x.ring));
    if (b && !b.hospital && size(b) > 250) b.hospital = p.hospital;
  }
  const done = new Set<Building>();
  const lead = (all: Building[]) => {
    const top = all.reduce<Building | null>((m, b) => (!m || size(b) > size(m) ? b : m), null);
    if (top && size(top) > 120) top.lead = true;
  };
  for (const g of grounds) {
    const mine = map.buildings.filter((b) => (b.hospital || b.use === 'house' || b.use === 'civic') && !b.mark?.startsWith('school') && pointInPolygon(centroid(b.ring), g.ring));
    for (const b of mine) {
      if (!b.hospital && size(b) < 60) continue; // guard posts and sheds stay plain
      b.hospital = g.kind;
      b.use = 'civic';
      done.add(b);
    }
    lead(mine.filter((b) => b.hospital));
  }
  // Without mapped grounds: buildings of one hospital stand close together.
  for (const b of map.buildings) {
    if (!b.hospital || done.has(b)) continue;
    const group = [b];
    done.add(b);
    for (const m of group) for (const o of map.buildings) {
      if (!o.hospital || done.has(o) || !o.ring.some((p) => m.ring.some((q) => dist(p, q) < 25))) continue;
      done.add(o);
      group.push(o);
    }
    if (group.some((m) => m.hospital === 'public')) for (const m of group) m.hospital = 'public';
    for (const m of group) m.use = 'civic';
    lead(group);
  }
}

const notPublic = (t: Record<string, string>) => t.access === 'private' || t.access === 'no';

function areaKind(t: Record<string, string>): AreaKind | null {
  if (t.amenity === 'parking') return 'parking';
  if (t.natural === 'water') return 'water';
  if (t.leisure === 'pitch') return 'pitch';
  if (t.leisure) return 'park';
  if (t.landuse || t.natural) return 'grass';
  return null;
}

function parsePoi(el: OsmElement, t: Record<string, string>, proj: Projection): Poi | null {
  if (el.lat == null || el.lon == null) return null;
  let kind: PoiKind = 'other';
  if (t.highway === 'crossing') kind = 'crossing';
  else if (t.highway === 'traffic_signals') kind = 'signals';
  else if (t.natural === 'tree') kind = 'tree';
  else if (t.shop === 'convenience' || t.shop === 'supermarket') kind = 'convenience';
  else if (t.shop) kind = 'shop';
  else if (t.amenity === 'parking_entrance' || t.amenity === 'parking') kind = 'parking';
  else if (/^(restaurant|cafe|fast_food|food_court|bar)$/.test(t.amenity ?? '')) kind = 'food';
  else if (t.amenity === 'fuel') kind = 'fuel';
  else if (isMosque(t)) kind = 'mosque';
  else if (!t.amenity && t.highway !== 'bus_stop') return null;
  const stand = t.highway === 'bus_stop' ? 'bus' : t.amenity === 'charging_station' ? 'charge' : t.amenity === 'atm' ? 'atm' : undefined;
  return { id: el.id, kind, name: t.name ?? '', at: proj.toLocal(el.lat, el.lon), service: serviceOf(t), ...(stand ? { stand } : {}), mark: markOf(t), hospital: hospitalOf(t), facility: facilityOf(t), ...(t.amenity === 'food_court' ? { hall: true as const } : {}), ...(kind === 'parking' && notPublic(t) ? { closed: true as const } : {}) };
}

function buildingUse(t: Record<string, string>): BuildingUse {
  const b = t.building;
  if (isMosque(t)) return 'mosque';
  if (t.amenity === 'place_of_worship' || /^(church|temple|cathedral|chapel)$/.test(b)) return 'civic';
  if (/^(apartments|dormitory|hotel)$/.test(b) || t.tourism === 'hotel') return 'apartments';
  if (t.amenity === 'police' || t.amenity === 'fire_station' || b === 'fire_station') return 'civic';
  if (t.amenity === 'marketplace' || t.shop === 'mall' || t.shop === 'department_store') return 'commercial';
  if (/^(office|government)$/.test(b) || t.office) return 'office';
  if (/^(school|hospital|university|civic|public|college|kindergarten)$/.test(b) || /^(school|hospital|clinic)$/.test(t.amenity ?? '')) return 'civic';
  if (/^(commercial|retail|supermarket|mall)$/.test(b)) return 'commercial';
  if (t.shop || /^(restaurant|cafe|fast_food|bank|pharmacy)$/.test(t.amenity ?? '')) return 'shophouse';
  if (/^(industrial|warehouse|parking)$/.test(b) || t.parking === 'multi-storey') return 'industrial';
  // Nobody's own house has six floors.
  if ((num(t['building:levels']) ?? 0) >= 6) return 'apartments';
  return 'house';
}

function addBuilding(out: Building[], id: number, raw: P2[], t: Record<string, string>, limit: number): void {
  let ring = simplifyRing(raw);
  if (ring.length < 3) return;
  const c = centroid(ring);
  if (Math.hypot(c.x, c.z) > limit) return;
  const area = signedArea(ring);
  if (Math.abs(area) < 8) return;
  if (area < 0) ring = ring.slice().reverse();

  const rnd = seededRandom(id);
  const use = buildingUse(t);
  const taggedLevels = num(t['building:levels']);
  const taggedHeight = num(t.height);
  const guess = facilityOf(t) === 'parking' ? 4 : facilityOf(t) === 'fire' ? 2 : defaultLevels(use, Math.abs(area), rnd());
  const levels = Math.max(1, Math.round(taggedLevels ?? (taggedHeight ? taggedHeight / 3.4 : guess)));
  const floor = use === 'house' ? 3.1 : 3.5;
  const service = facilityOf(t) || hospitalOf(t) ? undefined : serviceOf(t), own = taggedLevels ? undefined : serviceHeight(service, Math.abs(area));
  const height = Math.min(use === 'house' ? 24 : 230, taggedHeight ?? own ?? levels * floor + (use === 'house' ? 0.2 : 0.7) + (rnd() - 0.5) * 0.5);
  out.push({ id, ring, use, name: t.name ?? '', levels, height, heightTagged: !!(taggedHeight || taggedLevels), mark: markOf(t), ...(markOf(t) === 'store' ? { store: true as const } : {}), ...(isBoutique(markOf(t)) ? { boutique: markOf(t) as Boutique } : {}), hospital: hospitalOf(t), facility: facilityOf(t), service, ...(t.amenity === 'food_court' ? { hall: true as const } : {}), ...(t.building === 'hotel' || /^(hotel|motel)$/.test(t.tourism ?? '') ? { hotel: true as const } : {}), colour: colourOf(t['building:colour']), roofColour: colourOf(t['roof:colour']) });
}

function defaultLevels(use: BuildingUse, area: number, r: number): number {
  switch (use) {
    case 'house': return area < 45 ? 1 : area > 420 ? 2 + Math.floor(r * 2) : r < 0.42 ? 1 : r < 0.94 ? 2 : 3;
    case 'shophouse': return r < 0.25 ? 2 : r < 0.85 ? 3 : 4;
    case 'commercial': return area > 1500 ? 4 : 2 + Math.floor(r * 2.4);
    case 'office': return area > 900 ? 7 : 4;
    case 'apartments': return area > 700 ? 9 : 4;
    case 'civic': return 2 + Math.floor(r * 2);
    default: return 1;
  }
}

function addRoad(out: Road[], el: OsmElement, t: Record<string, string>, pts: P2[], limit: number, whole?: Road[]): void {
  const cls = ROAD_CLASS[t.highway];
  if (!cls || t.tunnel === 'yes' || t.area === 'yes' || t.indoor === 'yes' || Number(t.layer ?? 0) >= 2) return;
  if (t.footway === 'sidewalk' || t.footway === 'crossing') return; // sidewalks are generated along the carriageway
  if (cls === 'path' && (t.bridge === 'yes' || Number(t.layer ?? 0) !== 0)) return; // pedestrian overpasses
  const lanes = num(t.lanes);
  const major = cls === 'primary' || cls === 'secondary';
  const byLanes = lanes ? lanes * (major ? 3.3 : 3) : null;
  const wide = num(t.width);
  // A width that cannot hold the tagged lanes is a mapping slip (often one lane's width).
  const tagged = wide && !(major && lanes && wide / lanes < 2.6) ? wide : byLanes ?? wide;
  const oneway = t.oneway === '-1' ? -1 : t.oneway === 'yes' || t.junction === 'roundabout' ? 1 : 0;
  const base = ROAD_WIDTH[cls] * (oneway && major ? 0.7 : 1);
  const width = Math.max(cls === 'path' ? 1.2 : 3, Math.min(24, tagged ?? base));
  const road = (run: { pts: P2[]; ids: number[] }): Road => ({
    id: el.id, cls, name: t.name ?? '', pts: run.pts, nodeIds: run.ids, width, widthTagged: tagged != null, oneway,
    sidewalk: /^(both|left|right|yes)$/.test(t.sidewalk ?? '') || cls === 'primary' || cls === 'secondary' || cls === 'tertiary',
    drivable: cls !== 'path' && t.access !== 'no',
  });
  // A flyover and its ramps are no street on the ground (Highways).
  for (const [a, b] of onGround(el.id, pts.length)) {
    const [p, ids] = [pts.slice(a, b + 1), (el.nodes ?? []).slice(a, b + 1)];
    for (const run of clipLine(p, limit, ids)) out.push(road(run));
    whole?.push(road({ pts: p, ids }));
  }
}

/** Split a line into the runs that lie inside the loaded radius. */
function clipLine(pts: P2[], limit: number, ids: number[] = []): Array<{ pts: P2[]; ids: number[] }> {
  const runs: Array<{ pts: P2[]; ids: number[] }> = [];
  let cur: { pts: P2[]; ids: number[] } | null = null;
  let synthetic = -1;
  const inside = (p: P2) => Math.hypot(p.x, p.z) <= limit;
  const cross = (a: P2, b: P2): P2 => {
    let lo = 0;
    let hi = 1;
    const ia = inside(a);
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2;
      const p = { x: a.x + (b.x - a.x) * m, z: a.z + (b.z - a.z) * m };
      if (inside(p) === ia) lo = m;
      else hi = m;
    }
    return { x: a.x + (b.x - a.x) * lo, z: a.z + (b.z - a.z) * lo };
  };
  pts.forEach((p, i) => {
    const inP = inside(p);
    if (i > 0 && inP !== inside(pts[i - 1])) {
      const c = cross(pts[i - 1], p);
      if (inP) cur = { pts: [c], ids: [(ids[i] ?? 0) * -10 + synthetic--] };
      else if (cur) {
        cur.pts.push(c);
        cur.ids.push((ids[i] ?? 0) * -10 + synthetic--);
        runs.push(cur);
        cur = null;
      }
    }
    if (inP) {
      cur ??= { pts: [], ids: [] };
      const last = cur.pts[cur.pts.length - 1];
      if (!last || dist(last, p) > 0.05) {
        cur.pts.push(p);
        cur.ids.push(ids[i] ?? 0);
      }
    }
  });
  if (cur) runs.push(cur);
  return runs.filter((r) => r.pts.length >= 2 && polylineLength(r.pts) > 1);
}

/** A shop POI inside a plain building:yes tells us that building is commercial. */
function applyPoiUses(map: MapData): void {
  for (const poi of map.pois) {
    if (poi.kind === 'mosque') {
      const b = map.buildings.find((x) => x.use === 'house' && pointInPolygon(poi.at, x.ring));
      if (b) b.use = 'mosque';
    }
    if (poi.kind !== 'shop' && poi.kind !== 'convenience' && poi.kind !== 'food') continue;
    const b = map.buildings.find((x) => pointInPolygon(poi.at, x.ring));
    if (!b || b.use !== 'house') continue;
    b.use = 'shophouse';
    if (!b.heightTagged && b.levels < 2) {
      b.levels = 2;
      b.height = 7.7;
    }
  }
  // Buildings fronting larger streets are mostly mixed-use in Indonesian cities.
  const big = map.roads.filter((r) => r.cls === 'primary' || r.cls === 'secondary' || r.cls === 'tertiary');
  for (const b of map.buildings) {
    if (b.use !== 'house') continue;
    const near = big.some((r) => r.pts.some((p, i) => i > 0 && b.ring.some((q) => closestOnSegment(q.x, q.z, r.pts[i - 1].x, r.pts[i - 1].z, p.x, p.z).d < r.width / 2 + 9)));
    if (near && seededRandom(b.id + 7)() < 0.72) {
      b.use = 'shophouse';
      const box = minAreaBox(b.ring);
      if (!b.heightTagged) {
        b.levels = Math.max(b.levels, box.hw < 6 ? 2 : 3);
        b.height = b.levels * 3.5 + 0.7;
      }
    }
  }
}

/**
 * Gives every named shop point a building: the one around it, the nearest one,
 * or, where none is mapped, a small shop of estimated size facing the street.
 */
function housePois(map: MapData): void {
  const grid = buildingGrid(map.buildings);
  for (const poi of map.pois) {
    const boutique = isBoutique(poi.mark) ? poi.mark : undefined; // people walk in: a building even without a name
    if ((!poi.name && !boutique) || poi.kind === 'crossing' || poi.kind === 'signals' || poi.kind === 'tree') continue;
    const { x, z } = poi.at;
    let home: Building | null = null;
    let best = poi.kind === 'fuel' ? 5 : 9;
    for (const b of grid.query(x - 10, z - 10, x + 10, z + 10)) {
      const d = pointInPolygon(poi.at, b.ring) ? 0 : Math.min(...b.ring.map((p, i) => {
        const q = b.ring[(i + 1) % b.ring.length];
        return closestOnSegment(x, z, p.x, p.z, q.x, q.z).d;
      }));
      if (d < best) [best, home] = [d, b];
    }
    if (home && poi.kind === 'mosque' && home.use === 'mosque') continue;
    if (home) {
      if (poi.name) (home.tenants ??= []).push(poi.name);
      if (poi.mark === 'store') home.store = true;
      if (boutique) {
        // Clothes or shoes and a barber's in one building: the barber is on the floor above.
        const had = home.boutique;
        if (had && had !== boutique && (had === 'barber' || boutique === 'barber')) {
          home.upstairs = 'barber';
          home.boutique = had === 'barber' ? boutique : had;
          if (home.levels < 2 && !home.heightTagged) [home.levels, home.height] = [2, 2 * 3.5 + 0.7];
        } else home.boutique = had ?? boutique;
        poi.home = home.id;
      }
      continue;
    }
    if (poi.kind === 'fuel' || poi.hospital) continue; // a canopy and pumps instead; a hospital is no corner shop
    if (Math.hypot(x, z) > map.radius) continue;
    let near = { d: 60, ux: 1, uz: 0 };
    const roadGap = (px: number, pz: number) => {
      let g = 99;
      for (const r of map.roads) {
        if (r.cls === 'path') continue;
        for (let i = 1; i < r.pts.length; i++) {
          const a = r.pts[i - 1], b = r.pts[i];
          const d = closestOnSegment(px, pz, a.x, a.z, b.x, b.z).d - r.width / 2;
          g = Math.min(g, d);
          if (px === x && pz === z && d < near.d) {
            const l = dist(a, b) || 1;
            near = { d, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l };
          }
        }
      }
      return g;
    };
    roadGap(x, z);
    const { ux, uz } = near;
    const ring = [[-4.6, -4], [4.6, -4], [4.6, 4], [-4.6, 4]].map(([u, v]) => ({ x: x + ux * u - uz * v, z: z + uz * u + ux * v }));
    const probes = [...ring, ...ring.map((p, i) => ({ x: (p.x + ring[(i + 1) % 4].x) / 2, z: (p.z + ring[(i + 1) % 4].z) / 2 })), poi.at];
    if (probes.some((p) => roadGap(p.x, p.z) < 1.8 || distanceToBuildings(grid, p.x, p.z, 3) < 1)) continue;
    if (signedArea(ring) < 0) ring.reverse();
    const small = { id: poi.id, ring, levels: 1, height: 4.4, heightTagged: false };
    const b: Building = poi.kind === 'mosque' ? { ...small, use: 'mosque', name: poi.name } : poi.facility ? { ...small, use: poi.facility === 'restaurant' ? 'shophouse' : 'civic', name: '', facility: poi.facility, lead: true, mark: undefined, tenants: [poi.name] }
      : { ...small, use: 'shophouse', name: '', ...(poi.name ? { tenants: [poi.name] } : {}), ...(poi.mark === 'store' ? { store: true as const } : {}), ...(boutique ? { boutique } : {}) };
    if (boutique) poi.home = b.id;
    map.buildings.push(b);
    grid.insert(b, Math.min(...ring.map((p) => p.x)), Math.min(...ring.map((p) => p.z)), Math.max(...ring.map((p) => p.x)), Math.max(...ring.map((p) => p.z)));
  }
}

/** The narrowest an untagged street is made by fitRoadWidths. */
const leastWidth = (cls: RoadClass): number => (cls === 'path' ? 1.2 : cls === 'primary' || cls === 'secondary' ? 7 : cls === 'tertiary' ? 6 : 3);

/** Untagged streets take the width the surrounding buildings actually leave free. */
function fitRoadWidths(map: MapData): void {
  const grid = buildingGrid(map.buildings);
  for (const r of map.roads) {
    if (r.widthTagged) continue;
    const gaps: number[] = [];
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1];
      const b = r.pts[i];
      const n = Math.max(1, Math.round(dist(a, b) / 4));
      for (let k = 0; k < n; k++) {
        const x = a.x + ((b.x - a.x) * k) / n;
        const z = a.z + ((b.z - a.z) * k) / n;
        gaps.push(distanceToBuildings(grid, x, z, 12));
      }
    }
    gaps.sort((a, b) => a - b);
    const tight = gaps[Math.floor(gaps.length * 0.15)] ?? 12;
    r.width = Math.max(leastWidth(r.cls), Math.min(r.width, (tight - 0.5) * 2));
  }
}

function buildingGrid(buildings: Building[]): Grid<Building> {
  const grid = new Grid<Building>(16);
  for (const b of buildings) {
    const xs = b.ring.map((p) => p.x);
    const zs = b.ring.map((p) => p.z);
    grid.insert(b, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  return grid;
}

function distanceToBuildings(grid: Grid<Building>, x: number, z: number, max: number): number {
  let best = max;
  for (const b of grid.query(x - max, z - max, x + max, z + max)) {
    if (pointInPolygon({ x, z }, b.ring)) continue; // mapped through a passage; ignore
    for (let i = 0; i < b.ring.length; i++) {
      const p = b.ring[i];
      const q = b.ring[(i + 1) % b.ring.length];
      best = Math.min(best, closestOnSegment(x, z, p.x, p.z, q.x, q.z).d);
    }
  }
  return best;
}

/**
 * A building with a street running through its outline stands above that street,
 * on columns: covered footbridges, interchanges, raised haltes. Driveways do not
 * count (they end under a building, or in it), unless it is mapped as a bridge.
 */
function raiseOverStreets(map: MapData, above: ReadonlyMap<number, { bridge: boolean; hole?: P2[] }>): void {
  const grid = buildingGrid(map.buildings.filter((b) => !b.open));
  const under = new Map<Building, { street: number; any: number; wide: boolean }>();
  for (const r of map.roads) {
    if (r.cls === 'path') continue;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = dist(a, b);
      for (let d = 0.5; d < l; d += 1) {
        const p = { x: a.x + ((b.x - a.x) * d) / l, z: a.z + ((b.z - a.z) * d) / l };
        for (const q of grid.query(p.x, p.z, p.x, p.z)) {
          if (!pointInPolygon(p, q.ring)) continue;
          const u = under.get(q) ?? { street: 0, any: 0, wide: false };
          u.any++;
          if (r.cls !== 'service') u.street++;
          if (r.cls !== 'service' && r.width >= 5) u.wide = true;
          under.set(q, u);
        }
      }
    }
  }
  for (const [b, u] of under) {
    const tag = above.get(b.id), halte = b.look?.kind === 'halte';
    // Not mapped as raised: only when a real street, not an alley, clearly passes through.
    if (!(tag?.bridge ? u.any >= 3 : tag || halte ? u.street >= 3 : u.street >= 6 && u.wide)) continue;
    if (b.look && !halte) continue; // drawn after the real one
    b.open = true;
    b.hole = tag?.hole && tag.hole.length > 3 ? tag.hole : undefined;
    b.levels = halte ? 1 : Math.min(b.levels, 3);
    b.height = OVER_STREET + b.levels * 3.6;
    if (!halte) {
      b.look = { kind: 'bridge', name: b.name, style: '' };
      b.lead = undefined;
      b.facility = b.hospital = b.mark = undefined;
    }
  }
}


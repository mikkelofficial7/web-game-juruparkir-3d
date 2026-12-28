// Puts the well-known buildings and every station, terminal and halte on a
// parsed map: which building gets which look, and the outlines the map lacks.

import { CITY, type Look } from './CityPlaces';
import { centroid, pointInPolygon, signedArea, type P2 } from './geometry2d';
import type { Projection } from './Projection';
import { TRANSIT } from './TransitData';
import type { Building, BuildingUse, Facility, MapData } from './types';

const USE: Record<Look['kind'], BuildingUse> = {
  tower: 'office', mall: 'commercial', church: 'civic', mosque: 'mosque', temple: 'civic', university: 'civic', school: 'civic', hospital: 'civic', police: 'civic', bridge: 'civic', club: 'commercial', station: 'civic', halte: 'civic', terminal: 'civic',
};
const FACILITY: Partial<Record<Look['kind'], Facility>> = { mall: 'mall', church: 'church', temple: 'temple', university: 'school', school: 'school', police: 'police' };
const size = (b: Building) => Math.abs(signedArea(b.ring));

function dress(b: Building, look: Look, lead: boolean): void {
  b.look = look;
  b.lead = lead;
  if (lead) b.name ||= look.name;
  b.use = USE[look.kind];
  b.facility = FACILITY[look.kind];
  if (look.kind === 'hospital') b.hospital ??= /RSUD|RSUP|RSKD/.test(look.name) ? 'public' : 'private';
  else b.hospital = undefined;
  if (look.h && lead) {
    b.height = look.h;
    b.heightTagged = true;
    b.levels = Math.max(1, Math.round(look.h / (look.kind === 'tower' ? 4.1 : look.kind === 'mall' ? 5.4 : 4)));
  }
}

/** Looks for the buildings on this map, from their own id or that of the grounds round them. */
export function dressCity(map: MapData, grounds: ReadonlyArray<{ id: number; ring: P2[] }>): void {
  for (const b of map.buildings) {
    const look = CITY.get(b.id);
    if (look) dress(b, look, true);
  }
  for (const g of grounds) {
    const look = CITY.get(g.id);
    if (!look) continue;
    const mine = map.buildings.filter((b) => !b.look && b.use !== 'mosque' && b.use !== 'shophouse' && size(b) > 90 && pointInPolygon(centroid(b.ring), g.ring));
    // A church stands among a hall and a rectory: only the church itself is one.
    const top = mine.reduce<Building | null>((m, b) => (!m || size(b) > size(m) ? b : m), null);
    for (const b of mine) if (b === top || !/^(church|mosque|temple|mall)$/.test(look.kind)) dress(b, look, b === top);
  }
}

/** Every station, terminal and halte within `limit` of the middle, on its real outline. */
export function addTransit(map: MapData, proj: Projection, limit: number): void {
  for (const [kind, style, name, id, lat, lon, r] of TRANSIT) {
    const c = proj.toLocal(lat, lon);
    if (Math.hypot(c.x, c.z) > limit) continue;
    // Outlines are kept in metres on the ground; the map's own scale differs by less than a centimetre here.
    let ring = Array.from({ length: r.length / 2 }, (_, i): P2 => ({ x: c.x + r[i * 2] / 10, z: c.z + r[i * 2 + 1] / 10 }));
    if (signedArea(ring) < 0) ring = ring.reverse();
    const high = HEIGHT[style] ?? 5, open = kind === 'terminal' || HIGH.test(style);
    map.buildings = map.buildings.filter((b) => b.id !== id && (kind === 'terminal' || b.look || !pointInPolygon(centroid(b.ring), ring)));
    map.buildings.push({ id, ring, use: 'civic', name, levels: Math.max(1, Math.round(high / 5)), height: high, heightTagged: true, lead: true, look: { kind, name, style }, ...(open ? { open } : {}) });
  }
}
/** Stations over the street. */
const HIGH = /^(mrt|lrt|lrtj|viaduct)$/;
const HEIGHT: Record<string, number> = { mrt: 21, lrt: 21, lrtj: 18, viaduct: 18, whoosh: 24, hall: 13, old: 13, small: 5, entrance: 3.6, plain: 4.4, grand: 6.4, large: 6, terminal: 6 };

// Which buildings of a map have a clothes or shoe shop people walk into (see Shop). Every such
// shop on the map gets one: in its own building where a room fits, else (a stall in a mall, a
// tower, a famous place, no building at all) in the nearest ordinary building that can take it.

import { centroid, dist, type P2, pointInPolygon } from '../geo/geometry2d';
import { MART_FLOORS, walkInMarts } from '../geo/ParkingSpots';
import type { Building, MapData } from '../geo/types';
import { brandFor } from './Brands';
import { StreetIndex } from './RoadBuilder';
import { shopOf } from './Shop';

type Kind = NonNullable<Building['boutique']>;
/** How far from its place on the map a shop may move (m), and how far round one others of its kind need none of their own. */
const MOVE = 300, SHARE = 150;
const shops = new WeakMap<MapData, Set<Building>>();

/** The clothes and shoe shops people walk into: every one of them has its room and an open door. */
export function walkInShops(map: MapData, index?: StreetIndex): ReadonlySet<Building> {
  let out = shops.get(map);
  if (out) return out;
  shops.set(map, (out = new Set()));
  const own = map.buildings.filter((b) => b.boutique), there = new Set(own.map((b) => b.id));
  /** Those without a way in where they are. */
  const lost: Array<{ kind: Kind; at: P2 }> = [];
  if (own.length || map.pois.some((p) => boutique(p.mark))) index ??= new StreetIndex(map);
  const marts = walkInMarts(map);
  for (const b of own) {
    // A restaurant's design gives way to the shop; so does that of a market which is one shop.
    const free = !b.facility || b.facility === 'restaurant' || (b.facility === 'market' && boutique(b.mark));
    if (free && ordinary(b, marts) && shopOf(b, index!)) out.add(b);
    else lost.push({ kind: b.boutique!, at: centroid(b.ring) });
  }
  for (const p of map.pois) {
    if (!boutique(p.mark) || (p.home !== undefined && there.has(p.home))) continue;
    // Its building is in the next tile of the map; or a famous place stands there now.
    if (p.home !== undefined && !map.clear?.some((r) => pointInPolygon(p.at, r)) && !map.buildings.some((b) => b.landmark && pointInPolygon(p.at, b.ring))) continue;
    lost.push({ kind: p.mark as Kind, at: p.at });
  }
  for (const { kind, at } of lost) {
    if ([...out].some((b) => b.boutique === kind && dist(centroid(b.ring), at) < SHARE)) continue;
    const near = map.buildings.filter((b) => !out!.has(b) && !b.boutique && !b.facility && plain(b) && ordinary(b, marts))
      .map((b) => ({ b, d: dist(centroid(b.ring), at) })).filter((o) => o.d < MOVE)
      // Among shops rather than homes.
      .map((o) => ({ ...o, d: o.d + (o.b.use === 'house' ? 80 : 0) })).sort((a, b) => a.d - b.d);
    for (const { b } of near) {
      b.boutique = kind;
      if (shopOf(b, index!)) {
        out.add(b);
        break;
      }
      b.boutique = undefined;
    }
  }
  return out;
}

const boutique = (m: MapData['pois'][number]['mark']): m is Kind => m === 'clothes' || m === 'shoes';
const ordinary = (b: Building, marts: ReadonlySet<Building>): boolean =>
  !marts.has(b) && !b.open && !b.landmark && !b.look && !b.hospital && !b.hotel && !b.hall && b.levels <= MART_FLOORS && b.use !== 'mosque' && b.use !== 'apartments';
/** Nobody else's: no name, no shop of a known name in it. */
const plain = (b: Building): boolean => !b.store && !b.name && !b.mark && b.use !== 'civic' && b.use !== 'industrial' && b.use !== 'office' && !(b.tenants ?? []).some((t) => brandFor(t) >= 0);

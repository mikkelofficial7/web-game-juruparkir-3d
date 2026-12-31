// Which design a public building gets. The same for the starting areas and for
// every tile of map streamed in beyond them: it depends on nothing but the
// building's own map tags.

import type { Building } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { fireStation, government, police, school } from './Civic';
import { apartments, mall, market, office, parkingBuilding, restaurant } from './Commerce';
import type { StreetIndex } from './RoadBuilder';
import { SERVICE } from './Services';
import { Site } from './Site';
import type { Batches, Place } from './Walls';
import { church, mosque, temple } from './Worship';

type Design = (s: Site) => void;
const DESIGN: Record<NonNullable<Building['facility']>, Design> = {
  police, fire: fireStation, church, temple, school, mall, restaurant, market, parking: parkingBuilding, government,
};

/** The design for this building, or null for an ordinary house, shop or shed. `branded`: a chain shop keeps its own front. */
export function designOf(b: Building, branded: boolean): Design | null {
  if (b.use === 'mosque') return mosque;
  if (b.facility === 'restaurant' && (branded || (b.tenants?.length ?? 0) > 1)) return null;
  if (b.facility) return DESIGN[b.facility];
  if (branded || b.store || b.boutique) return null;
  if (b.service) return SERVICE[b.service];
  if (b.use === 'office') return office;
  return b.use === 'apartments' ? apartments : null;
}

export function buildFacility(design: Design, b: Building, index: StreetIndex, out: Batches, world: CollisionWorld, place?: Place): void {
  design(new Site(b, index, out, world, place));
}

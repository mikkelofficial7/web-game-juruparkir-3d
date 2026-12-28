// Which design draws which kind of well-known building.

import type { CityKind } from '../../geo/CityPlaces';
import type { Building } from '../../geo/types';
import type { CollisionWorld } from '../../sim/CollisionWorld';
import type { StreetIndex } from '../RoadBuilder';
import { police } from '../Civic';
import { Site } from '../Site';
import type { Batches, Place } from '../Walls';
import { campus, headquarters } from './Campus';
import { club, mall } from './Malls';
import { tower } from './Towers';
import { halte, skybridge, station, terminal } from './Transit';
import { church, mosque, temple } from './Worship';

/** Hospitals keep the design of their kind and only change its colours: see Hospital.ts. */
export const CITY_DESIGN: Record<Exclude<CityKind, 'hospital'>, (s: Site) => void> = {
  tower, mall, church, mosque, temple, university: campus, school: campus, police: (s) => (s.b.look!.style === 'hq' ? headquarters(s) : police(s)), club, station, halte, terminal, bridge: skybridge,
};

/** Draws `b` if it is well known; false leaves it to the design of its category. */
export function buildKnown(b: Building, index: StreetIndex, out: Batches, world: CollisionWorld, place?: Place): boolean {
  if (!b.look || b.look.kind === 'hospital') return false;
  // Seen from far off by their shape: none of it belongs to the detail that gets hidden.
  CITY_DESIGN[b.look.kind](new Site(b, index, (key) => out(key), world, place));
  return true;
}

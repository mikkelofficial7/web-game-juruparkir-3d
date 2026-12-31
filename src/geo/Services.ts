// Which everyday service a building is, from its tags on the map; and which one a point
// inside a building makes of it. Only the look depends on it (world/Services): every
// rule of the game goes on as for any other building.

import { pointInPolygon, signedArea } from './geometry2d';
import type { Building, MapData, Service } from './types';

export function serviceOf(t: Record<string, string>): Service | undefined {
  const a = t.amenity ?? '', b = t.building ?? '', s = t.shop ?? '';
  if (a === 'bank' || b === 'bank') return 'bank';
  if (a === 'pharmacy' || b === 'pharmacy' || s === 'chemist') return 'pharmacy';
  if (/^(clinic|doctors|dentist)$/.test(a) || b === 'clinic') return 'clinic';
  if (a === 'post_office' || b === 'post_office') return 'post';
  if (a === 'library' || b === 'library') return 'library';
  if (s === 'supermarket' || b === 'supermarket') return 'supermarket';
  if (s === 'car' || s === 'motorcycle') return 'dealer';
  if (b === 'power_substation' || (b && t.power === 'substation')) return 'substation';
  if (b === 'pumping_station') return 'pump';
  if (/^(gasometer|storage_tank)$/.test(b)) return 'tank';
  if (/^(sports_centre|sports_hall)$/.test(b) || (b && t.leisure === 'sports_centre')) return 'sports';
  if (/^(warehouse|industrial|factory|hangar)$/.test(b)) return 'warehouse';
  return undefined;
}

/** Height of one the map gives none for (m). */
export function serviceHeight(s: Service | undefined, area: number): number | undefined {
  if (s === 'warehouse') return area > 1500 ? 9 : area > 250 ? 7 : 4.6;
  if (s === 'sports') return area > 700 ? 8.5 : 6;
  if (s === 'tank') return Math.min(13, Math.max(2.6, Math.sqrt(area / Math.PI) * 1.15));
  if (s === 'substation') return area > 200 ? 6 : 3.6;
  if (s === 'pump') return 5;
  return undefined;
}

/** A bank, pharmacy and so on known only as a point takes the small shop building it is in. */
export function houseServices(map: MapData): void {
  const plain = (b: Building) => !b.service && !b.facility && !b.hospital && !b.look && !b.landmark && !b.store && !b.boutique && !b.mark && !b.hotel && (b.tenants?.length ?? 0) < 2 && /^(house|shophouse|commercial)$/.test(b.use);
  for (const p of map.pois) {
    if (!p.service) continue;
    const b = map.buildings.find((x) => pointInPolygon(p.at, x.ring));
    if (!b || !plain(b)) continue;
    const area = Math.abs(signedArea(b.ring));
    if (area > 28 && area < 700 && b.levels <= 5) b.service = p.service;
  }
}

// The five cities of Jakarta: names, borders, and which one a place is in.

import { CITY_DATA } from './CityData';

export type CityId = keyof typeof CITY_DATA;

export const CITIES: Record<CityId, { name: string; short: string }> = {
  jakpus: { name: 'Jakarta Pusat', short: 'Jakpus' },
  jakut: { name: 'Jakarta Utara', short: 'Jakut' },
  jakbar: { name: 'Jakarta Barat', short: 'Jakbar' },
  jaksel: { name: 'Jakarta Selatan', short: 'Jaksel' },
  jaktim: { name: 'Jakarta Timur', short: 'Jaktim' },
};
export const isCity = (s: unknown): s is CityId => typeof s === 'string' && s in CITY_DATA;

interface Outline {
  id: CityId;
  rings: number[][]; // lat, lon, lat, lon… in millionths of a degree
  box: [number, number, number, number]; // south, west, north, east
}

const outlines: Outline[] = (Object.keys(CITY_DATA) as CityId[]).map((id) => {
  const box: Outline['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  const rings = CITY_DATA[id].border.map((steps) => {
    const r: number[] = [];
    for (let i = 0; i < steps.length; i += 2) {
      const a = (r[i - 2] ?? 0) + steps[i], b = (r[i - 1] ?? 0) + steps[i + 1];
      r.push(a, b);
      box[0] = Math.min(box[0], a);
      box[1] = Math.min(box[1], b);
      box[2] = Math.max(box[2], a);
      box[3] = Math.max(box[3], b);
    }
    return r;
  });
  return { id, rings, box };
});

/** The city a place is in; null outside Jakarta and at sea. Neighbours share their border point for point. */
export function cityAt(lat: number, lon: number): CityId | null {
  const y = lat * 1e6, x = lon * 1e6;
  for (const { id, rings, box } of outlines) {
    if (y < box[0] || y > box[2] || x < box[1] || x > box[3]) continue;
    let inside = false;
    for (const r of rings) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        if (r[i] > y !== r[j] > y && x < r[i + 1] + ((r[j + 1] - r[i + 1]) * (y - r[i])) / (r[j] - r[i])) inside = !inside;
      }
    }
    if (inside) return id;
  }
  return null;
}

type Place = { lat: number; lon: number };
/** The border of each city as closed lines of places. */
export const BORDERS_OF = Object.fromEntries(outlines.map(({ id, rings }) => [id,
  rings.map((r) => Array.from({ length: r.length / 2 + 1 }, (_, i) => ({ lat: r[(i * 2) % r.length] / 1e6, lon: r[(i * 2 + 1) % r.length] / 1e6 })))])) as unknown as Record<CityId, ReadonlyArray<readonly Place[]>>;
/** All of them, to draw on the map. */
export const BORDERS: ReadonlyArray<readonly Place[]> = Object.values(BORDERS_OF).flat();

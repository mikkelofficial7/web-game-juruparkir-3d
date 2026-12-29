// Every filling station of the five cities that the game builds, for the maps:
// they point to the nearest ones, also where the streets are not loaded yet.
// Reads public/city, so run it after `npm run cities`.  npm run fuel

import { readFileSync, writeFileSync } from 'node:fs';
import { CITIES, cityAt, type CityId } from '../src/geo/Cities';
import { CITY_DATA } from '../src/geo/CityData';
import { CityPack } from '../src/geo/CityPack';
import { pointInPolygon } from '../src/geo/geometry2d';
import { parseOsm } from '../src/geo/OsmParser';
import { Projection } from '../src/geo/Projection';

const found = new Map<string, [number, number]>();
for (const id of Object.keys(CITIES) as CityId[]) {
  const { files, version } = CITY_DATA[id];
  const pack = await CityPack.read(new Blob(Array.from({ length: files }, (_, k) => readFileSync(`public/city/${id}.${k}.bin`))));
  let n = 0;
  for (const e of await pack.tagged('amenity', 'fuel')) {
    const pts = (e.geometry ?? [e]).filter((p): p is { lat: number; lon: number } => !!p && p.lat !== undefined);
    const lat = pts.reduce((s, p) => s + p.lat, 0) / pts.length, lon = pts.reduce((s, p) => s + p.lon, 0) / pts.length;
    if (!pts.length || cityAt(lat, lon) !== id) continue;
    const proj = new Projection(lat, lon), map = parseOsm(await pack.around({ lat, lon }, 90), proj);
    // As in World: a point inside a building is that building, not a station of its own.
    for (const p of map.pois) {
      if (p.kind !== 'fuel' || Math.hypot(p.at.x, p.at.z) > 40) continue;
      if (map.buildings.some((b) => pointInPolygon(p.at, b.ring))) continue;
      const g = proj.toGeo(p.at);
      if ([...found.values()].some((q) => Math.hypot(q[0] - g.lat, q[1] - g.lon) < 0.00035)) continue;
      found.set(`${id}${p.id}`, [Math.round(g.lat * 1e5) / 1e5, Math.round(g.lon * 1e5) / 1e5]);
      n++;
    }
  }
  console.log(id, version, n, 'filling stations');
}
writeFileSync('src/geo/FuelStations.ts', `// Filling stations of the five cities, as [latitude, longitude]. Made by scripts/list-fuel.ts, never by hand.
// Map data © OpenStreetMap contributors, ODbL.
export const FUEL_STATIONS: ReadonlyArray<readonly [number, number]> = [
${[...found.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((p) => `  [${p.join(', ')}],`).join('\n')}
];
`);

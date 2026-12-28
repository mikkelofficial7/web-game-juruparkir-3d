// Fetching OSM data: bundled snapshot -> browser cache -> Overpass mirrors.
// Everything is keyless and client-side, so no backend is needed.

import { t } from '../i18n';
import { GEO } from './GeoConfig';
import type { GeoLocation, OsmExtract } from './types';
import { asExtract, keepMaps, readMap, saveMap, tileKey, type GeoBox } from './MapStore';
import { LIGHT } from '../game/Light';

export function overpassQuery(lat: number, lon: number, radius: number): string {
  return queryFor(`(around:${radius},${lat.toFixed(6)},${lon.toFixed(6)})`);
}

/** The same features inside a south, west, north, east box (cheaper for the server). */
export function overpassBoxQuery(s: number, w: number, n: number, e: number): string {
  return queryFor(`(${[s, w, n, e].map((v) => v.toFixed(6)).join(',')})`);
}

function queryFor(a: string): string {
  return (
    `[out:json][timeout:60];(` +
    `way${a}[building];relation${a}[building];way${a}[highway];` +
    `way${a}[amenity=parking];way${a}[amenity=fuel];way${a}[amenity~"^(school|kindergarten|college|university|hospital|clinic|police|fire_station|place_of_worship|marketplace)$"];way${a}[shop=mall];way${a}[leisure~"^(park|garden|pitch|playground)$"];` +
    `way${a}[landuse~"^(grass|recreation_ground|forest|cemetery|village_green)$"];` +
    `way${a}[natural~"^(water|wood|grassland|scrub)$"];way${a}[waterway];` +
    `node${a}[shop];node${a}[amenity];node${a}[highway~"^(crossing|traffic_signals)$"];node${a}[natural=tree];` +
    `);out geom qt;`
  );
}

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const cacheKey = (loc: GeoLocation) =>
  `https://cache.invalid/osm/${loc.lat.toFixed(4)},${loc.lon.toFixed(4)},${GEO.radius}`;

export async function loadExtract(loc: GeoLocation, onStatus?: (msg: string) => void): Promise<OsmExtract> {
  if (loc.snapshot) {
    try {
      return asExtract(await fetchJson(loc.snapshot, {}, GEO.requestTimeoutMs));
    } catch (err) {
      console.warn('[osm] snapshot gagal dimuat, mencoba Overpass.', err);
    }
  }
  return fetchOverpass(overpassQuery(loc.lat, loc.lon, GEO.radius), cacheKey(loc), onStatus);
}

/** One tile of map past the starting area, by its box, from the map servers; kept in the browser for good. */
export async function fetchTileExtract(id: string, box: GeoBox): Promise<OsmExtract> {
  // On a slow link a tile takes longer to arrive: give it the time.
  const data = await fetchOverpass(overpassBoxQuery(box.s, box.w, box.n, box.e), tileKey(id, box), undefined, LIGHT.net ? 45000 : 25000);
  keepMaps();
  return data;
}

/** The mirror that answered last; asked first next time. */
let lastGood = 0;
/**
 * Mirrors that just refused or timed out are not asked at all for a while, also
 * after a page reload: asking again while blocked makes the block longer.
 */
const REST_KEY = 'pas.maprest.v1';
const REST_MS = 120000;
const REST_BLOCKED_MS = 300000; // HTTP 429: too many requests from here
const restUntil = new Map<string, number>(savedRests());

function savedRests(): Array<[string, number]> {
  try {
    const all = Object.entries(JSON.parse(localStorage.getItem(REST_KEY) ?? '{}') as Record<string, unknown>);
    return all.filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] < Date.now() + REST_BLOCKED_MS);
  } catch {
    return [];
  }
}

function rest(url: string, until: number): void {
  restUntil.set(url, until);
  try {
    localStorage.setItem(REST_KEY, JSON.stringify(Object.fromEntries(restUntil)));
  } catch {
    /* storage unavailable: remembered until the page closes */
  }
}

async function fetchOverpass(query: string, key: string, onStatus?: (msg: string) => void, timeoutMs = GEO.requestTimeoutMs): Promise<OsmExtract> {
  const cached = await readMap(key);
  if (cached) return cached;

  let last: unknown = null;
  // The last good mirror first; those still resting not at all.
  const order = GEO.endpoints.map((_, k) => (lastGood + k) % GEO.endpoints.length).filter((i) => (restUntil.get(GEO.endpoints[i]) ?? 0) <= Date.now());
  for (const [k, i] of order.entries()) {
    onStatus?.(t(k === 0 ? 'Ambil data peta…' : 'Peta masih sibuk, coba server {n}…', { n: k + 1 }));
    try {
      const data = asExtract(await fetchJson(GEO.endpoints[i], { method: 'POST', body: new URLSearchParams({ data: query }) }, timeoutMs));
      lastGood = i;
      void saveMap(key, data);
      return data;
    } catch (err) {
      last = err;
      rest(GEO.endpoints[i], Date.now() + ((err as { status?: number }).status === 429 ? REST_BLOCKED_MS : REST_MS));
    }
  }
  throw last instanceof Error ? last : new Error('Server peta lagi nggak bisa diakses');
}

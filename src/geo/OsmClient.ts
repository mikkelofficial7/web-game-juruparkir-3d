// Fetching OSM data: bundled snapshot -> browser cache -> Overpass mirrors.
// Everything is keyless and client-side, so no backend is needed.

import { t } from '../i18n';
import { GEO } from './GeoConfig';
import type { GeoLocation, OsmExtract } from './types';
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
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function asExtract(data: unknown): OsmExtract {
  const e = (data as OsmExtract | null)?.elements;
  if (!Array.isArray(e)) throw new Error('Data OSM-nya nggak valid');
  return data as OsmExtract;
}

const cacheKey = (loc: GeoLocation) =>
  `https://cache.invalid/osm/${loc.lat.toFixed(4)},${loc.lon.toFixed(4)},${GEO.radius}`;

async function readCache(key: string): Promise<OsmExtract | null> {
  try {
    const hit = await (await caches.open(GEO.cacheName)).match(key);
    return hit ? asExtract(await hit.json()) : null;
  } catch {
    return null; // Cache API unavailable (e.g. plain http) — just go to the network
  }
}

async function writeCache(key: string, data: OsmExtract): Promise<void> {
  try {
    await (await caches.open(GEO.cacheName)).put(key, new Response(JSON.stringify(data)));
  } catch {
    /* quota / unsupported — ignore */
  }
}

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

/** One tile of map past the starting area, by its box; cached in the browser. */
export async function loadTileExtract(id: string, box: { s: number; w: number; n: number; e: number }): Promise<OsmExtract> {
  // On a slow link a tile takes longer to arrive: give it the time.
  return fetchOverpass(overpassBoxQuery(box.s, box.w, box.n, box.e), tileCacheKey(id, box), undefined, LIGHT.net ? 45000 : 25000);
}

/** The number goes up when the query asks for more, so saved tiles are fetched again. */
const TILE_PREFIX = 'https://cache.invalid/osm-tile/2/';
export const tileCacheKey = (id: string, box: { s: number; w: number }): string => `${TILE_PREFIX}${id}/${box.s.toFixed(5)},${box.w.toFixed(5)}`;

/**
 * Tidy the browser's map store: tiles other than `keep` go, and so do stores
 * left by older versions. Returns how many entries were removed.
 */
export async function pruneMapCache(keep: ReadonlySet<string>): Promise<number> {
  let removed = 0;
  try {
    for (const name of await caches.keys()) {
      if (name.startsWith('parkir-osm-') && name !== GEO.cacheName && (await caches.delete(name))) removed++;
    }
    const cache = await caches.open(GEO.cacheName);
    for (const req of await cache.keys()) {
      if (req.url.startsWith('https://cache.invalid/osm-tile/') && !keep.has(req.url) && (await cache.delete(req))) removed++;
    }
  } catch {
    /* Cache API unavailable: nothing to tidy */
  }
  return removed;
}

/** The mirror that answered last; asked first next time. */
let lastGood = 0;
/** Mirrors that just refused or timed out are left alone for a while (ms timestamps). */
const restUntil = new Map<number, number>();
const REST_MS = 120000;

async function fetchOverpass(query: string, key: string, onStatus?: (msg: string) => void, timeoutMs = GEO.requestTimeoutMs): Promise<OsmExtract> {
  const cached = await readCache(key);
  if (cached) return cached;

  let last: unknown = null;
  // The last good mirror first, then the rested ones; mirrors still resting go last.
  const now = Date.now();
  const order = GEO.endpoints.map((_, k) => (lastGood + k) % GEO.endpoints.length);
  order.sort((a, b) => Number((restUntil.get(a) ?? 0) > now) - Number((restUntil.get(b) ?? 0) > now));
  for (const [k, i] of order.entries()) {
    onStatus?.(t(k === 0 ? 'Ambil data peta…' : 'Peta masih sibuk, coba server {n}…', { n: k + 1 }));
    try {
      const data = asExtract(await fetchJson(GEO.endpoints[i], { method: 'POST', body: new URLSearchParams({ data: query }) }, timeoutMs));
      lastGood = i;
      restUntil.delete(i);
      void writeCache(key, data);
      return data;
    } catch (err) {
      last = err;
      restUntil.set(i, Date.now() + REST_MS);
    }
  }
  throw last instanceof Error ? last : new Error('Server peta lagi nggak bisa diakses');
}

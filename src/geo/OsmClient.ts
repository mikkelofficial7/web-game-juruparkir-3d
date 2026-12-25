// Fetching OSM data: bundled snapshot -> browser cache -> Overpass mirrors.
// Everything is keyless and client-side, so no backend is needed.

import { GEO } from './GeoConfig';
import type { GeoLocation, OsmExtract } from './types';

export function overpassQuery(lat: number, lon: number, radius: number): string {
  const a = `(around:${radius},${lat.toFixed(6)},${lon.toFixed(6)})`;
  return (
    `[out:json][timeout:25];(` +
    `way${a}[building];relation${a}[building];way${a}[highway];` +
    `way${a}[amenity=parking];way${a}[leisure~"^(park|garden|pitch|playground)$"];` +
    `way${a}[landuse~"^(grass|recreation_ground|forest|cemetery|village_green)$"];` +
    `way${a}[natural~"^(water|wood|grassland|scrub)$"];way${a}[waterway];` +
    `node${a}[shop];node${a}[amenity];node${a}[highway~"^(crossing|traffic_signals)$"];node${a}[natural=tree];` +
    `);out geom;`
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
  if (!Array.isArray(e)) throw new Error('Respons OSM tidak valid');
  return data as OsmExtract;
}

const cacheKey = (loc: GeoLocation) =>
  `https://cache.invalid/osm/${loc.lat.toFixed(4)},${loc.lon.toFixed(4)},${GEO.radius}`;

async function readCache(loc: GeoLocation): Promise<OsmExtract | null> {
  try {
    const hit = await (await caches.open(GEO.cacheName)).match(cacheKey(loc));
    return hit ? asExtract(await hit.json()) : null;
  } catch {
    return null; // Cache API unavailable (e.g. plain http) — just go to the network
  }
}

async function writeCache(loc: GeoLocation, data: OsmExtract): Promise<void> {
  try {
    await (await caches.open(GEO.cacheName)).put(cacheKey(loc), new Response(JSON.stringify(data)));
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
  const cached = await readCache(loc);
  if (cached) return cached;

  let last: unknown = null;
  for (let i = 0; i < GEO.endpoints.length; i++) {
    onStatus?.(i === 0 ? 'Mengambil data OpenStreetMap…' : `Server sibuk, mencoba server ${i + 1}…`);
    try {
      const data = asExtract(
        await fetchJson(
          GEO.endpoints[i],
          { method: 'POST', body: new URLSearchParams({ data: overpassQuery(loc.lat, loc.lon, GEO.radius) }) },
          GEO.requestTimeoutMs,
        ),
      );
      void writeCache(loc, data);
      return data;
    } catch (err) {
      last = err;
    }
  }
  throw last instanceof Error ? last : new Error('Layanan OpenStreetMap tidak tersedia');
}

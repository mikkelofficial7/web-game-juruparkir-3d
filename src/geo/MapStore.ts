// Map downloaded from the public servers, for places outside the five cities
// (their own map comes as one file each, see CityPack). Kept in the browser
// (Cache API): a place visited once does not have to be fetched again.

import { GEO } from './GeoConfig';
import type { OsmElement, OsmExtract } from './types';

export interface GeoBox {
  s: number;
  w: number;
  n: number;
  e: number;
}

const ANY_TILE = 'https://cache.invalid/osm-tile/';
/** The number goes up when the query asks for more, so saved tiles are fetched again. */
const TILE_PREFIX = `${ANY_TILE}2/`;
export const tileKey = (id: string, box: GeoBox): string => `${TILE_PREFIX}${id}/${box.s.toFixed(5)},${box.w.toFixed(5)}`;

/** Degrees; saved corners are rounded to five decimals (about a metre), tiles overlap by more. */
const SLACK = 1.2e-5;

export function asExtract(data: unknown): OsmExtract {
  const e = (data as OsmExtract | null)?.elements;
  if (!Array.isArray(e)) throw new Error('Data OSM-nya nggak valid');
  return data as OsmExtract;
}

export async function readMap(key: string): Promise<OsmExtract | null> {
  try {
    const hit = await (await caches.open(GEO.cacheName)).match(key);
    return hit ? asExtract(await hit.json()) : null;
  } catch {
    return null; // Cache API unavailable (e.g. plain http) — just go to the network
  }
}

/** Keep a piece of map. Only when the browser is out of room do the oldest tiles go. */
export async function saveMap(key: string, data: OsmExtract): Promise<void> {
  for (let left = 4; left > 0; left--) {
    try {
      await (await caches.open(GEO.cacheName)).put(key, new Response(JSON.stringify(data)));
      return;
    } catch (err) {
      if ((err as Error | null)?.name !== 'QuotaExceededError' || !(await dropOldest(8))) return;
    }
  }
}

async function dropOldest(n: number): Promise<boolean> {
  try {
    const cache = await caches.open(GEO.cacheName);
    const old = (await cache.keys()).filter((r) => r.url.startsWith(ANY_TILE)).slice(0, n); // in the order they were saved
    for (const r of old) await cache.delete(r);
    return old.length > 0;
  } catch {
    return false;
  }
}

/**
 * A tile from what is saved: the same one, or saved tiles that cover it between
 * them. Tiles are laid out from the start place, so the same street lies in
 * other tiles when reached from another start.
 */
export async function readTile(id: string, box: GeoBox): Promise<OsmExtract | null> {
  const same = await readMap(tileKey(id, box));
  if (same) return same;
  try {
    const keys = (await (await caches.open(GEO.cacheName)).keys()).map((r) => r.url);
    const use = covering(savedTiles(keys, box), box);
    if (!use) return null;
    const parts = await Promise.all(use.map((t) => readMap(t.key)));
    return parts.every((p): p is OsmExtract => !!p) ? merge(parts) : null;
  } catch {
    return null;
  }
}

/** Saved tiles that touch this box. All tiles are the same size, so the corner in the key says it all. */
export function savedTiles(keys: readonly string[], box: GeoBox): Array<GeoBox & { key: string }> {
  const out: Array<GeoBox & { key: string }> = [];
  for (const key of keys) {
    if (!key.startsWith(TILE_PREFIX)) continue;
    const [s, w] = key.slice(key.lastIndexOf('/') + 1).split(',').map(Number);
    const t = { key, s, w, n: s + box.n - box.s, e: w + box.e - box.w };
    if (Number.isFinite(s + w) && t.s < box.n && t.n > box.s && t.w < box.e && t.e > box.w) out.push(t);
  }
  return out;
}

/** Those of the tiles needed to cover the whole box, or null when some of it is missing. */
export function covering<T extends GeoBox>(tiles: readonly T[], box: GeoBox): T[] | null {
  const cuts = (a: number, b: number, at: number[]) => [a, ...at.filter((v) => v > a && v < b), b].sort((p, q) => p - q);
  const ys = cuts(box.s, box.n, tiles.flatMap((t) => [t.s, t.n]));
  const xs = cuts(box.w, box.e, tiles.flatMap((t) => [t.w, t.e]));
  const use = new Set<T>();
  for (let i = 1; i < ys.length; i++) {
    for (let j = 1; j < xs.length; j++) {
      if (ys[i] - ys[i - 1] < SLACK || xs[j] - xs[j - 1] < SLACK) continue;
      const y = (ys[i] + ys[i - 1]) / 2, x = (xs[j] + xs[j - 1]) / 2;
      const over = tiles.filter((t) => t.s < y && t.n > y && t.w < x && t.e > x);
      if (!over.length) return null;
      if (!over.some((t) => use.has(t))) use.add(over[0]);
    }
  }
  return [...use];
}

/** Pieces of map as one; what crosses a border is in several, whole in each. */
export function merge(parts: readonly OsmExtract[]): OsmExtract {
  const all = new Map<string, OsmElement>();
  for (const p of parts) for (const e of p.elements) all.set(`${e.type}${e.id}`, e);
  return { elements: [...all.values()] };
}

/** Clear all map that older versions of the game saved; cities saved by this one stay. Returns how many entries went. */
export async function pruneMaps(): Promise<number> {
  let removed = 0;
  try {
    for (const name of await caches.keys()) {
      if (/^parkir-(osm|map)-/.test(name) && name !== GEO.cacheName && (await caches.delete(name))) removed++;
    }
    const cache = await caches.open(GEO.cacheName);
    for (const req of await cache.keys()) {
      if (req.url.startsWith(ANY_TILE) && !req.url.startsWith(TILE_PREFIX) && (await cache.delete(req))) removed++;
    }
  } catch {
    /* Cache API unavailable: nothing to tidy */
  }
  return removed;
}

let asked = false;
/** Ask the browser not to clear the saved map by itself. Not in Firefox, which would show the player a question. */
export function keepMaps(): void {
  if (asked || /firefox/i.test(navigator.userAgent)) return;
  asked = true;
  void navigator.storage?.persist?.().catch(() => {});
}

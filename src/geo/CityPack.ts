// All map data of one city in one file: compressed squares of about 400 m that
// are unpacked only when the player comes near. The file is downloaded once,
// when its city is chosen, and kept in the browser; no 3D model is in it or is
// ever stored. Written by scripts/build-cities.py, which holds the other half
// of this format.
//
// uint32 (little endian): length of the index. Index: JSON { cell, cells: { "i,j": [start, length] } }.
// Then the squares, each gzipped JSON [words, rows]; ids and points are steps from the one before.

import { CITY_DATA } from './CityData';
import type { CityId } from './Cities';
import { GEO } from './GeoConfig';
import { keepMaps, merge, type GeoBox } from './MapStore';
import type { OsmElement, OsmExtract } from './types';

type Point = { lat: number; lon: number };
type Row = [kind: 0 | 1 | 2, id: number, tags: number[], shape: number[] | Array<[number, number[]]>, nodes?: number[]];

const KIND = ['node', 'way', 'relation'] as const;
/** Unpacked squares kept for the next tile, which mostly lies in the same ones. */
const RECENT = 6;

export class CityPack {
  private recent = new Map<string, Promise<OsmExtract>>();

  private constructor(
    private file: Blob,
    private start: number,
    private size: number,
    private cells: Record<string, [number, number]>,
  ) {}

  static async read(file: Blob): Promise<CityPack> {
    const n = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0, true);
    const { cell, cells } = JSON.parse(await file.slice(4, 4 + n).text()) as { cell: number; cells: Record<string, [number, number]> };
    return new CityPack(file, 4 + n, cell, cells);
  }

  /** Squares under a box, and whether this file has them all. */
  private under(box: GeoBox): { keys: string[]; whole: boolean } {
    const keys: string[] = [];
    let whole = true;
    for (let i = Math.floor(box.s / this.size); i <= Math.floor(box.n / this.size); i++) {
      for (let j = Math.floor(box.w / this.size); j <= Math.floor(box.e / this.size); j++) {
        if (`${i},${j}` in this.cells) keys.push(`${i},${j}`);
        else whole = false;
      }
    }
    return { keys, whole };
  }

  /** The map under a box, and whether that is all of it; null where this city has nothing. */
  async tile(box: GeoBox): Promise<{ extract: OsmExtract; whole: boolean } | null> {
    const { keys, whole } = this.under(box);
    if (!keys.length) return null;
    return { extract: merge(await Promise.all(keys.map((k) => this.square(k)))), whole };
  }

  /** Everything that comes within r metres of a place. */
  async around(at: Point, r: number): Promise<OsmExtract> {
    const mLat = 110574, mLon = 111320 * Math.cos((at.lat * Math.PI) / 180);
    const { keys } = this.under({ s: at.lat - r / mLat, n: at.lat + r / mLat, w: at.lon - r / mLon, e: at.lon + r / mLon });
    const all = merge(await Promise.all(keys.map((k) => this.square(k))));
    const near = (line: Array<Point | null>) => line.some((p, i) => {
      if (!p) return false;
      const x = (p.lon - at.lon) * mLon, y = (p.lat - at.lat) * mLat, q = line[i + 1];
      const dx = q ? (q.lon - p.lon) * mLon : 0, dy = q ? (q.lat - p.lat) * mLat : 0;
      const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x + dx * t, y + dy * t) < r;
    });
    return { elements: all.elements.filter((e) => (e.type === 'node' ? near([e as Point]) : [e.geometry, ...(e.members ?? []).map((m) => m.geometry)].some((g) => g && near(g)))) };
  }

  /** Everything in the city that `keep` wants (for the scripts: unpacks the whole file). */
  async pick(keep: (e: OsmElement) => boolean): Promise<OsmElement[]> {
    const out = new Map<string, OsmElement>();
    for (const k of Object.keys(this.cells)) for (const e of (await this.square(k)).elements) if (keep(e)) out.set(e.type + e.id, e);
    return [...out.values()];
  }
  tagged(key: string, value: string): Promise<OsmElement[]> {
    return this.pick((e) => e.tags?.[key] === value);
  }

  private square(key: string): Promise<OsmExtract> {
    let s = this.recent.get(key);
    if (s) this.recent.delete(key); // to the back of the line
    else {
      s = this.unpack(key);
      s.catch(() => this.recent.delete(key));
    }
    this.recent.set(key, s);
    for (const k of this.recent.keys()) if (this.recent.size > RECENT) this.recent.delete(k);
    return s;
  }

  private async unpack(key: string): Promise<OsmExtract> {
    const [at, n] = this.cells[key];
    if (!n) return { elements: [] };
    const part = this.file.slice(this.start + at, this.start + at + n);
    const [words, rows] = (await new Response(part.stream().pipeThrough(new DecompressionStream('gzip'))).json()) as [string[], Row[]];
    const line = (steps: number[]): Point[] => {
      const out: Point[] = [];
      for (let i = 0, a = 0, b = 0; i < steps.length; i += 2) out.push({ lat: (a += steps[i]) / 1e6, lon: (b += steps[i + 1]) / 1e6 });
      return out;
    };
    let id = 0;
    return { elements: rows.map(([kind, step, t, shape, nodes]) => {
      const tags: Record<string, string> = {};
      for (let i = 0; i < t.length; i += 2) tags[words[t[i]]] = words[t[i + 1]];
      const e: OsmElement = { type: KIND[kind], id: (id += step), tags };
      if (kind === 0) Object.assign(e, line(shape as number[])[0]);
      else if (kind === 1) e.geometry = line(shape as number[]);
      else e.members = (shape as Array<[number, number[]]>).map(([role, l]) => ({ type: 'way', role: words[role], geometry: line(l) }));
      let node = 0;
      if (nodes) e.nodes = nodes.map((s) => (node += s));
      return e;
    }) };
  }
}

const PREFIX = 'https://cache.invalid/city/';
const keyOf = (id: CityId) => `${PREFIX}${id}/${CITY_DATA[id].version}`;
const open = new Map<CityId, Promise<CityPack>>();

export const megabytes = (id: CityId): number => Math.max(1, Math.round(CITY_DATA[id].bytes / 1e6));

/** Which cities are saved in this browser. */
export async function savedCities(): Promise<Set<CityId>> {
  try {
    const have = new Set((await (await caches.open(GEO.cacheName)).keys()).map((r) => r.url));
    return new Set((Object.keys(CITY_DATA) as CityId[]).filter((id) => have.has(keyOf(id))));
  } catch {
    return new Set();
  }
}

/** The map of a city: from the browser when it is saved, otherwise downloaded and saved. `onProgress` gets 0..1. */
export function loadCity(id: CityId, onProgress?: (part: number) => void): Promise<CityPack> {
  let p = open.get(id);
  if (p) return p;
  p = (async () => {
    const saved = await readFile(id);
    if (saved) {
      try {
        return await CityPack.read(saved);
      } catch (err) {
        console.warn('[kota] saved map of', id, 'unusable', err);
      }
    }
    const file = await download(id, onProgress);
    const pack = await CityPack.read(file);
    void saveFile(id, file);
    return pack;
  })();
  open.set(id, p);
  p.catch(() => open.delete(id)); // so that it can be tried again
  return p;
}

async function download(id: CityId, onProgress?: (part: number) => void): Promise<Blob> {
  const { bytes, files, version } = CITY_DATA[id];
  const parts: BlobPart[] = [];
  let done = 0;
  for (let k = 0; k < files; k++) {
    const res = await fetch(`city/${id}.${k}.bin?v=${version}`);
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const reader = res.body.getReader();
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      parts.push(value);
      done += value.length; // not inside the call below: without a listener that would never run
      onProgress?.(Math.min(1, done / bytes));
    }
  }
  if (done !== bytes) throw new Error(`peta ${id}: ${done} dari ${bytes} byte`);
  return new Blob(parts);
}

async function readFile(id: CityId): Promise<Blob | null> {
  try {
    const hit = await (await caches.open(GEO.cacheName)).match(keyOf(id));
    return hit ? await hit.blob() : null;
  } catch {
    return null; // Cache API unavailable (plain http): downloaded each time
  }
}

/** Kept until a newer version of it comes. Without room it is simply downloaded again next time. */
async function saveFile(id: CityId, file: Blob): Promise<void> {
  try {
    const cache = await caches.open(GEO.cacheName);
    for (const r of await cache.keys()) if (r.url.startsWith(`${PREFIX}${id}/`)) await cache.delete(r);
    await cache.put(keyOf(id), new Response(file));
    keepMaps();
  } catch (err) {
    console.warn('[kota] map of', id, 'not saved', err);
  }
}

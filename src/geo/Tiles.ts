// Streaming the map beyond the starting area. The first location's extract
// (a circle around it) is loaded as usual; past it the plane is cut into
// square tiles on a grid in the projection frame, each fetched as a circle
// around its centre and trimmed to its own square, so neighbours meet without
// gaps or duplicates.

import { GEO } from './GeoConfig';
import { centroid, clipToRect, polylineLength, type P2 } from './geometry2d';
import { parseOsm } from './OsmParser';
import { addBridges } from './Bridges';
import { clearDecks } from './ClearStreets';
import { greensNear } from './Greens';
import { decksOf, highsNear } from './Highways';
import { addLandmarks } from './Landmarks';
import { settle, START_FILL } from './Kampung';
import { Projection, RigidFrame } from './Projection';
import type { Area, MapData, OsmExtract, Road, Waterway } from './types';

export const TILE = {
  /** Side of a tile in metres; fetched as a box with a margin, so lines run on. */
  size: 400,
  margin: 60,
};

/** The starting circle as loaded: lines are cut at the parser's limit. */
export const startLimit = (): number => GEO.radius + 40;

export interface TileKey {
  i: number;
  j: number;
}
export const tileId = (t: TileKey): string => `${t.i},${t.j}`;

/** Projection-frame (east, south) <-> lot frame. */
export class WorldFrame {
  constructor(
    readonly proj: Projection,
    readonly frame: RigidFrame,
  ) {}

  toLot(p: P2): P2 {
    return this.frame.apply(p);
  }

  fromLot(p: P2): P2 {
    const f = this.frame;
    return { x: f.ox + p.x * f.ux - p.z * f.uz, z: f.oz + p.x * f.uz + p.z * f.ux };
  }

  tileAt(lot: P2): TileKey {
    const p = this.fromLot(lot);
    return { i: Math.round(p.x / TILE.size), j: Math.round(p.z / TILE.size) };
  }

  /** A point of the lot frame as latitude/longitude. */
  geo(lot: P2): { lat: number; lon: number } {
    return this.proj.toGeo(this.fromLot(lot));
  }

  /** Centre of a tile as latitude/longitude. */
  centre(t: TileKey): { lat: number; lon: number } {
    return this.proj.toGeo({ x: t.i * TILE.size, z: t.j * TILE.size });
  }

  /** The box to ask the server for: the tile plus a margin. */
  box(t: TileKey): { s: number; w: number; n: number; e: number } {
    const h = TILE.size / 2 + TILE.margin;
    const sw = this.proj.toGeo({ x: t.i * TILE.size - h, z: t.j * TILE.size + h });
    const ne = this.proj.toGeo({ x: t.i * TILE.size + h, z: t.j * TILE.size - h });
    return { s: sw.lat, w: sw.lon, n: ne.lat, e: ne.lon };
  }

  /** Inside the starting circle, which is always loaded. */
  inStart(lot: P2): boolean {
    const p = this.fromLot(lot);
    return Math.hypot(p.x, p.z) < GEO.radius;
  }

  /** A random point in a tile, in the lot frame. */
  sampleTile(t: TileKey, rnd: () => number): P2 {
    const s = TILE.size;
    return this.toLot({ x: (t.i + rnd() - 0.5) * s, z: (t.j + rnd() - 0.5) * s });
  }
}

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

function tileRect(t: TileKey): Rect {
  const h = TILE.size / 2;
  return { x0: t.i * TILE.size - h, z0: t.j * TILE.size - h, x1: t.i * TILE.size + h, z1: t.j * TILE.size + h };
}

const inRect = (p: P2, r: Rect) => p.x >= r.x0 && p.x < r.x1 && p.z >= r.z0 && p.z < r.z1;

/**
 * Keep the parts of a line inside `keep`, cutting it where it leaves. Cut
 * points get unique negative ids so they never look like shared junctions.
 */
function clipLine(pts: P2[], ids: number[], keep: (p: P2) => boolean, serial: { n: number }): Array<{ pts: P2[]; ids: number[] }> {
  const runs: Array<{ pts: P2[]; ids: number[] }> = [];
  let cur: { pts: P2[]; ids: number[] } | null = null;
  const cross = (a: P2, b: P2): P2 => {
    let lo = 0;
    let hi = 1;
    const ka = keep(a);
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2;
      if (keep({ x: a.x + (b.x - a.x) * m, z: a.z + (b.z - a.z) * m }) === ka) lo = m;
      else hi = m;
    }
    const m = ka ? lo : hi;
    return { x: a.x + (b.x - a.x) * m, z: a.z + (b.z - a.z) * m };
  };
  pts.forEach((p, i) => {
    const k = keep(p);
    if (i > 0 && k !== keep(pts[i - 1])) {
      const c = cross(pts[i - 1], p);
      if (k) cur = { pts: [c], ids: [-1e9 - serial.n++] };
      else if (cur) {
        cur.pts.push(c);
        cur.ids.push(-1e9 - serial.n++);
        runs.push(cur);
        cur = null;
      }
    }
    if (k) {
      cur ??= { pts: [], ids: [] };
      cur.pts.push(p);
      cur.ids.push(ids[i] ?? 0);
    }
  });
  if (cur) runs.push(cur);
  return runs.filter((r) => r.pts.length >= 2 && polylineLength(r.pts) > 0.5);
}

/** The part of some water or green land, its outline in the projection frame, inside a rectangle; that part in the lot frame. */
export function waterPiece(a: Area, r: Rect, wf: WorldFrame): Area[] {
  const ring = clipToRect(a.ring, r.x0, r.z0, r.x1, r.z1), e = 1e-3;
  if (ring.length < 3) return [];
  const on = (p: P2, q: P2, k: 'x' | 'z', v: number) => Math.abs(p[k] - v) < e && Math.abs(q[k] - v) < e;
  const cut = ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return on(p, q, 'x', r.x0) || on(p, q, 'x', r.x1) || on(p, q, 'z', r.z0) || on(p, q, 'z', r.z1); });
  return [{ ...a, ring: ring.map((p) => wf.toLot(p)), cut }];
}

/** Ids already in the world, so a tile never repeats what is loaded. */
export interface Loaded {
  buildings: Set<number>;
  areas: Set<number>;
  pois: Set<number>;
}

export function loadedFrom(map: MapData): Loaded {
  return { buildings: new Set(map.buildings.map((b) => b.id)), areas: new Set(map.areas.filter((a) => a.kind !== 'water').map((a) => a.id)), pois: new Set(map.pois.map((p) => p.id)) };
}

/**
 * One tile of map in the lot frame: parsed around the tile's own centre,
 * moved into the world's projection, trimmed to the tile's square and out of
 * the starting circle, then turned into the lot frame. Empty land is filled in
 * (see Kampung) only on a `whole` tile: elsewhere it may just be missing.
 */
export function buildTileMap(extract: OsmExtract, t: TileKey, wf: WorldFrame, loaded: Loaded, whole = true): MapData {
  const c = wf.centre(t);
  const local = new Projection(c.lat, c.lon);
  const raw = parseOsm(extract, local);
  const move = (p: P2) => {
    const g = local.toGeo(p);
    return wf.proj.toLocal(g.lat, g.lon);
  };
  const rect = tileRect(t);
  const limit = startLimit();
  const outsideStart = (p: P2) => Math.hypot(p.x, p.z) > limit;
  const keep = (p: P2) => inRect(p, rect) && outsideStart(p);
  const serial = { n: t.i * 100003 + t.j * 7919 + 1 };
  const lot = (pts: P2[]) => pts.map((p) => wf.toLot(p));

  const roads: Road[] = [];
  for (const r of raw.roads) {
    for (const run of clipLine(r.pts.map(move), r.nodeIds, keep, serial)) roads.push({ ...r, pts: lot(run.pts), nodeIds: run.ids });
  }
  const waterways: Waterway[] = [];
  for (const w of raw.waterways) for (const run of clipLine(w.pts.map(move), [], keep, serial)) waterways.push({ ...w, pts: lot(run.pts) });

  // Areas and buildings belong to the tile holding their centre.
  const own = (ring: P2[]) => {
    const m = centroid(ring);
    return inRect(m, rect);
  };
  // A building cut in pieces by a street goes by where the whole of it was.
  const middle = (b: { ring: P2[]; origin?: P2 }) => b.origin ?? centroid(b.ring);
  const highs = highsNear(wf, wf.toLot({ x: t.i * TILE.size, z: t.j * TILE.size }), TILE.size * 0.71 + 60), decks = decksOf(highs);
  const buildings = clearDecks(raw.buildings
    .map((b) => ({ ...b, ring: b.ring.map(move), hole: b.hole?.map(move), origin: b.origin && move(b.origin) }))
    .filter((b) => inRect(middle(b), rect) && !loaded.buildings.has(b.id) && outsideStart(middle(b)))
    .map((b) => ({ ...b, ring: lot(b.ring), hole: b.hole && lot(b.hole), origin: b.origin && lot([b.origin])[0] })), decks);
  const all = raw.areas.map((a) => ({ ...a, ring: a.ring.map(move) })).filter((a) => !loaded.areas.has(a.id));
  const areas: Area[] = all.filter((a) => a.kind !== 'water' && own(a.ring)).map((a) => ({ ...a, ring: lot(a.ring) }));
  const pois = raw.pois
    .map((p) => ({ ...p, at: move(p.at) }))
    .filter((p) => inRect(p.at, rect) && !loaded.pois.has(p.id))
    .map((p) => ({ ...p, at: wf.toLot(p.at) }));
  for (const b of buildings) loaded.buildings.add(b.id);
  for (const a of areas) loaded.areas.add(a.id);
  // A river or a lake lies in many tiles: each has its own piece, with the wall round it (World.ground).
  for (const a of all) if (a.kind === 'water') areas.push(...waterPiece(a, rect, wf));
  const middleOf = wf.toLot({ x: t.i * TILE.size, z: t.j * TILE.size }), greens = greensNear(wf, middleOf, TILE.size * 0.71 + 60);
  for (const a of greens) areas.push(...waterPiece(a, rect, wf));
  for (const p of pois) loaded.pois.add(p.id);
  const owns = (p: P2) => keep(wf.fromLot(p));
  const map = addBridges(addLandmarks({ roads, buildings, areas, waterways, pois, radius: TILE.size / 2, highs }, wf, owns), wf, owns);
  if (!whole) return map;
  // Judged by all that is known here, over the edges too.
  const put = (l: P2[]) => lot(l.map(move));
  const around = addBridges(addLandmarks({
    ...raw, highs,
    roads: raw.roads.map((r) => ({ ...r, pts: put(r.pts) })), waterways: raw.waterways.map((w) => ({ ...w, pts: put(w.pts) })),
    buildings: clearDecks(raw.buildings.map((b) => ({ ...b, ring: put(b.ring), origin: undefined })), decks), areas: [...raw.areas.map((a) => ({ ...a, ring: put(a.ring) })), ...greens.map((a) => ({ ...a, ring: lot(a.ring) }))],
    pois: raw.pois.map((p) => ({ ...p, at: wf.toLot(move(p.at)) })),
  }, wf, owns), wf, () => true);
  const mine = (p: P2) => { const q = wf.fromLot(p); return inRect(q, rect) && Math.hypot(q.x, q.z) > START_FILL; };
  return settle(map, around, wf, mine, wf.toLot({ x: t.i * TILE.size, z: t.j * TILE.size }), TILE.size * 0.71);
}

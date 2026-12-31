// No building of the map stands on a street, an alley or a path, unless it is
// raised on columns over it (`open`, see raiseOverStreets in OsmParser): traffic and
// people go along the lines of the streets and would walk through its walls.
// A street that ends inside a building (a driveway, a gang up to a door) stops
// at its wall; one that passes through has its width cut out of the building.

import { centroid, Grid, pointInPolygon, signedArea, simplifyRing, type P2 } from './geometry2d';
import type { Building, MapData, Road, RoadClass as RoadCls } from './types';

/** Room kept between a building and the side of what passes it (m). */
export const STREET_ROOM = { road: 0.35, path: 0.2 } as const;
/** Half the width a building may not stand on, from the middle of the line. */
export const halfClear = (r: Road): number => r.width / 2 + (r.cls === 'path' ? STREET_ROOM.path : STREET_ROOM.road);

/** A piece of a building smaller or thinner than this is not built (m², m). */
const LEAST = { area: 4, thick: 1 };
/** Overlaps smaller than this do not count: a piece cut off along a side touches it (m). */
const TOUCH = 0.02;
/** A street cut short ends this far before the wall, beyond its own half width (m). */
const SHORT_OF_WALL = 0.3;
/** How far past the end of a line its ground goes on, under the cut (m): less than SHORT_OF_WALL. */
const END_CAP = 0.25;
/** A street shorter than this after being cut short is no street (m). */
const SHORTEST = 3;

let serial = -9e12; // ends made here: never an OSM node, never one of clipLine's
const freshNode = (): number => serial--;

/**
 * `whole`: the same streets as mapped, not cut at the loaded radius, and `clip` cuts one
 * to it. Whether a street ends inside a building is judged on the whole of it, so that
 * every stretch of map (the start, each tile) agrees; the streets of the map are then cut
 * from those, keeping the width fitted to them. Buildings keep off the whole streets at
 * the widest any stretch of map may fit them (`least`), so one near the rim also keeps off
 * what goes on past it.
 */
export function clearStreets(map: MapData, whole: Road[], least: (cls: RoadCls) => number, clip: (r: Road) => Array<{ pts: P2[]; ids: number[] }>): void {
  const solid = map.buildings.filter((b) => !b.open);
  const fitted = new Map<number, number>();
  for (const r of map.roads) fitted.set(r.id, Math.max(fitted.get(r.id) ?? 0, r.width));
  const lines = stopAtWalls(whole.map((r) => ({ ...r, width: Math.max(r.width, least(r.cls)) })), solid);
  map.roads = lines.flatMap((r) => clip(r).map((run) => ({ ...r, pts: run.pts, nodeIds: run.ids, width: fitted.get(r.id) ?? r.width })));
  cutThrough(map, solid, lines);
}

// --- Streets that end inside a building ----------------------------------------

/** The streets, each that ends inside a building cut back to stop short of its wall. */
function stopAtWalls(roads: Road[], solid: Building[]): Road[] {
  const grid = gridOf(solid, (b) => b.ring);
  const at = (p: P2) => [...grid.query(p.x, p.z, p.x, p.z)].find((b) => pointInPolygon(p, b.ring)) ?? null;
  // How many lines meet at a node: an end of the map's own (not where the loaded radius cut the line) used by nothing else is a dead end.
  const uses = new Map<number, number>();
  for (const r of roads) for (const id of r.nodeIds) uses.set(id, (uses.get(id) ?? 0) + 1);
  const dead = (r: Road, i: number) => r.nodeIds[i] > 0 && (uses.get(r.nodeIds[i]) ?? 0) <= 1;

  const out: Road[] = [];
  for (const road of roads) {
    let r: Road | null = road;
    for (const end of ['last', 'first'] as const) {
      if (!r) break;
      const i = end === 'last' ? r.pts.length - 1 : 0;
      const b = dead(road, end === 'last' ? road.pts.length - 1 : 0) ? at(r.pts[i]) : null;
      if (b) r = shortOf(r, end, b.ring, halfClear(r) + SHORT_OF_WALL);
    }
    if (r) out.push(r);
  }
  return out;
}

/** The road cut back from its `end`, which lies inside `ring`, to `back` metres outside it; null when nothing is left. */
function shortOf(r: Road, end: 'first' | 'last', ring: P2[], back: number): Road | null {
  const pts = end === 'last' ? [...r.pts].reverse() : [...r.pts];
  const ids = end === 'last' ? [...r.nodeIds].reverse() : [...r.nodeIds];
  // From the end inside: the first step that leaves the building.
  let k = 1;
  while (k < pts.length && pointInPolygon(pts[k], ring)) k++;
  if (k >= pts.length) return null; // all of it inside: a way within the building
  const exit = leaving(pts[k - 1], pts[k], ring) ?? pts[k];
  // Then on, away from the wall, as far again as it is wide.
  let p = exit, left = back, j = k;
  while (j < pts.length) {
    const l = Math.hypot(pts[j].x - p.x, pts[j].z - p.z);
    if (l > left) {
      p = { x: p.x + ((pts[j].x - p.x) * left) / l, z: p.z + ((pts[j].z - p.z) * left) / l };
      left = 0;
      break;
    }
    left -= l;
    p = pts[j];
    j++;
  }
  if (left > 0) return null;
  const kept = [p, ...pts.slice(j)], keptIds = [freshNode(), ...ids.slice(j)];
  let length = 0;
  for (let q = 1; q < kept.length; q++) length += Math.hypot(kept[q].x - kept[q - 1].x, kept[q].z - kept[q - 1].z);
  if (kept.length < 2 || length < SHORTEST) return null;
  return { ...r, pts: end === 'last' ? kept.reverse() : kept, nodeIds: end === 'last' ? keptIds.reverse() : keptIds };
}

/** Where the step from `a` (inside) to `b` (outside) crosses the outline: the crossing nearest `b`. */
function leaving(a: P2, b: P2, ring: P2[]): P2 | null {
  let best: P2 | null = null, bt = -1;
  for (let i = 0; i < ring.length; i++) {
    const t = crossAt(a, b, ring[i], ring[(i + 1) % ring.length]);
    if (t !== null && t > bt) [best, bt] = [{ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, t];
  }
  return best;
}

/** Where along a→b it crosses c→d (0..1), if it does. */
function crossAt(a: P2, b: P2, c: P2, d: P2): number | null {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

// --- Streets that pass through a building --------------------------------------

/** A stretch of street as the rectangle no building may stand on. */
interface Strip { a: P2; b: P2; ux: number; uz: number; hw: number; before: number; after: number; box: [number, number, number, number] }

function stripsOf(roads: Road[]): Strip[] {
  const out: Strip[] = [];
  for (const r of roads) {
    const hw = halfClear(r);
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 1e-6) continue;
      // Over a bend the next stretch takes over; past either end of the line a little more.
      const before = i > 1 ? hw : END_CAP, after = i < r.pts.length - 1 ? hw : END_CAP;
      const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, s = strip(a, b, ux, uz, hw, before, after);
      out.push(s);
    }
  }
  return out;
}
function strip(a: P2, b: P2, ux: number, uz: number, hw: number, before: number, after: number): Strip {
  const xs = [a.x - ux * before, b.x + ux * after], zs = [a.z - uz * before, b.z + uz * after];
  return { a, b, ux, uz, hw, before, after, box: [Math.min(...xs) - hw, Math.min(...zs) - hw, Math.max(...xs) + hw, Math.max(...zs) + hw] };
}
const cornersOf = (s: Strip): P2[] => {
  const nx = -s.uz, nz = s.ux, a = { x: s.a.x - s.ux * s.before, z: s.a.z - s.uz * s.before }, b = { x: s.b.x + s.ux * s.after, z: s.b.z + s.uz * s.after };
  return [{ x: a.x + nx * s.hw, z: a.z + nz * s.hw }, { x: b.x + nx * s.hw, z: b.z + nz * s.hw }, { x: b.x - nx * s.hw, z: b.z - nz * s.hw }, { x: a.x - nx * s.hw, z: a.z - nz * s.hw }];
};

/** Whether the rectangle and the outline share any ground (more than a touch along a side). */
function overlaps(ring: P2[], strip: Strip): boolean {
  const s = { ...strip, hw: strip.hw - TOUCH, before: strip.before - TOUCH, after: strip.after - TOUCH };
  const c = cornersOf(s);
  if (c.some((p) => pointInPolygon(p, ring))) return true;
  if (ring.some((p) => inStrip(p, s, 1e-6))) return true;
  for (let i = 0; i < ring.length; i++) for (let j = 0; j < 4; j++) if (crossAt(ring[i], ring[(i + 1) % ring.length], c[j], c[(j + 1) % 4]) !== null) return true;
  return false;
}
function inStrip(p: P2, s: Strip, eps = 0): boolean {
  const dx = p.x - s.a.x, dz = p.z - s.a.z, along = dx * s.ux + dz * s.uz, side = -dx * s.uz + dz * s.ux;
  const l = (s.b.x - s.a.x) * s.ux + (s.b.z - s.a.z) * s.uz;
  return Math.abs(side) < s.hw - eps && along > -s.before + eps && along < l + s.after - eps;
}

function cutThrough(map: MapData, solid: Building[], roads: Road[]): void {
  const strips = stripsOf(roads), grid = new Grid<Strip>(16);
  for (const s of strips) grid.insert(s, ...s.box);
  const keep = new Set(solid);
  const out: Building[] = [];
  for (const b of map.buildings) {
    if (!keep.has(b)) {
      out.push(b);
      continue;
    }
    const box = boxOf(b.ring);
    const hit = [...grid.query(...box)].filter((s) => overlaps(b.ring, s));
    if (!hit.length) {
      out.push(b);
      continue;
    }
    out.push(...cutBuilding(b, hit));
  }
  map.buildings = out;
}

/** What is left of a building beside the strips that cross it. */
function cutBuilding(b: Building, hit: Strip[]): Building[] {
  let pieces: P2[][] = [b.ring];
  for (const s of hit) pieces = pieces.flatMap((p) => (overlaps(p, s) ? minus(p, s) : [p]));
  pieces = pieces.map((p) => simplifyRing(p, 0.05, 0.005)).filter((p) => p.length >= 3 && sound(p) && !hit.some((s) => overlaps(p, s)));
  // The biggest piece is the building; the rest are plain parts of it, with no name, shop or sign of their own.
  pieces.sort((p, q) => Math.abs(signedArea(q)) - Math.abs(signedArea(p)));
  const origin = b.origin ?? centroid(b.ring);
  return pieces.map((ring, i) => (i === 0 ? { ...b, ring, origin } : {
    ...b, ring, origin, name: '', tenants: undefined, store: undefined, boutique: undefined, mark: undefined, lead: undefined, look: undefined, facility: undefined, hall: undefined,
  }));
}

/** Big and thick enough to be built. */
function sound(ring: P2[]): boolean {
  const area = Math.abs(signedArea(ring));
  if (area < LEAST.area) return false;
  let edge = 0;
  for (let i = 0; i < ring.length; i++) edge += Math.hypot(ring[(i + 1) % ring.length].x - ring[i].x, ring[(i + 1) % ring.length].z - ring[i].z);
  return (2 * area) / edge >= LEAST.thick / 2;
}

/** The outline without the rectangle: what lies beyond each of its four sides in turn. */
function minus(ring: P2[], s: Strip): P2[][] {
  const nx = -s.uz, nz = s.ux, l = (s.b.x - s.a.x) * s.ux + (s.b.z - s.a.z) * s.uz;
  const side = s.a.x * nx + s.a.z * nz, along = s.a.x * s.ux + s.a.z * s.uz;
  // Each as (normal, offset): the half where normal·p >= offset.
  const halves: Array<[number, number, number]> = [
    [nx, nz, side + s.hw],
    [-nx, -nz, -side + s.hw],
    [-s.ux, -s.uz, -along + s.before],
    [s.ux, s.uz, along + l + s.after],
  ];
  const out: P2[][] = [];
  let rest: P2[][] = [ring];
  for (const [hx, hz, c] of halves) {
    out.push(...rest.flatMap((p) => half(p, hx, hz, c)));
    rest = rest.flatMap((p) => half(p, -hx, -hz, -c));
    if (!rest.length) break;
  }
  return out;
}

/**
 * The parts of a simple outline on the side where nx·x + nz·z >= c, each a simple
 * outline of its own: runs on that side joined along the line, between crossings
 * paired in their order along it.
 */
export function half(ring: P2[], nx: number, nz: number, c: number): P2[][] {
  const EPS = 1e-7;
  const d = ring.map((p) => {
    const v = p.x * nx + p.z * nz - c;
    return Math.abs(v) < EPS ? EPS : v; // on the line counts as on the kept side
  });
  if (d.every((v) => v > 0)) return [ring];
  if (d.every((v) => v < 0)) return [];
  interface Cross { p: P2; t: number; into: boolean }
  type Item = { p: P2 } | Cross;
  const list: Item[] = [];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (d[i] > 0) list.push({ p: ring[i] });
    if (d[i] > 0 !== d[j] > 0) {
      const k = d[i] / (d[i] - d[j]);
      const p = { x: ring[i].x + (ring[j].x - ring[i].x) * k, z: ring[i].z + (ring[j].z - ring[i].z) * k };
      list.push({ p, t: -p.x * nz + p.z * nx, into: d[j] > 0 });
    }
  }
  const isCross = (x: Item): x is Cross => 't' in x;
  // Start at a crossing into the kept side; cut the list into runs from one in to the next out.
  const first = list.findIndex((x) => isCross(x) && x.into);
  const loop = [...list.slice(first), ...list.slice(0, first)];
  const runs: P2[][] = [], runOf = new Map<Cross, number>(), ends: Cross[] = [];
  let cur: P2[] = [];
  for (const x of loop) {
    if (isCross(x) && x.into) {
      runOf.set(x, runs.length);
      cur = [x.p];
    } else if (isCross(x)) {
      cur.push(x.p);
      runs.push(cur);
      ends.push(x);
    } else cur.push(x.p);
  }
  // Along the line the inside of the outline lies between crossings 0-1, 2-3, ...
  const all = list.filter(isCross).sort((a, b) => a.t - b.t);
  const partner = new Map<Cross, Cross>();
  for (let i = 0; i + 1 < all.length; i += 2) {
    partner.set(all[i], all[i + 1]);
    partner.set(all[i + 1], all[i]);
  }
  const done = new Set<number>(), out: P2[][] = [];
  for (let r0 = 0; r0 < runs.length; r0++) {
    if (done.has(r0)) continue;
    const piece: P2[] = [];
    let r = r0;
    for (let guard = 0; guard <= runs.length; guard++) {
      done.add(r);
      piece.push(...runs[r]);
      const next = partner.get(ends[r]);
      const nr = next && next.into ? runOf.get(next) : undefined;
      if (nr === undefined) return []; // not a simple outline: build nothing rather than something on the street
      if (nr === r0) break;
      r = nr;
    }
    out.push(piece);
  }
  return out;
}

// --- Decks and railways ----------------------------------------------------------

/** A road or railway beside or above the streets, as far as buildings are concerned. */
export interface Deck { a: P2; b: P2; hw: number; /** Nothing higher than this may stand below it. */ under: number; /** It goes on past a, past b. */ on?: [boolean, boolean]; /** Only shops and houses give way (a footbridge and the ground at its ends). */ shops?: true }

/** Rows of shops and small houses: none stands at the end of a footbridge. Whatever has a design or a purpose of its own does. */
export const givesWay = (b: Building): boolean => !b.open && !b.landmark && !b.look && !b.hospital && !b.hotel && !b.hall && !b.mark && (!b.facility || b.facility === 'restaurant') && (!b.service || /^(bank|clinic|pharmacy|post)$/.test(b.service)) && (b.use === 'shophouse' || b.use === 'house' || b.use === 'commercial');
/** Up to this size such a building goes altogether; of a larger one the part in the way, and pieces of it smaller than `rest` (m²). */
const SHOP = { whole: 400, rest: 60 };

/** No building stands on a toll road or a railway, nor reaches up into a deck above it: what does is cut like for a street. */
export function clearDecks(buildings: Building[], decks: readonly Deck[]): Building[] {
  if (!decks.length) return buildings;
  const grid = new Grid<Strip & { under: number; shops?: true }>(24);
  for (const d of decks) {
    const l = Math.hypot(d.b.x - d.a.x, d.b.z - d.a.z);
    if (l < 1e-6) continue;
    const s = { ...strip(d.a, d.b, (d.b.x - d.a.x) / l, (d.b.z - d.a.z) / l, d.hw, d.on?.[0] ? d.hw : END_CAP, d.on?.[1] ? d.hw : END_CAP), under: d.under, shops: d.shops };
    grid.insert(s, ...s.box);
  }
  return buildings.flatMap((b) => {
    if (b.open || b.landmark || b.look) return [b];
    const soft = givesWay(b), hit = [...grid.query(...boxOf(b.ring))].filter((s) => (soft || !s.shops) && s.under < b.height && overlaps(b.ring, s));
    if (!hit.length) return [b];
    if (!hit.some((s) => s.shops)) return cutBuilding(b, hit);
    return Math.abs(signedArea(b.ring)) <= SHOP.whole ? [] : cutBuilding(b, hit).filter((p) => Math.abs(signedArea(p.ring)) >= SHOP.rest);
  });
}

// --- Helpers -----------------------------------------------------------------

function boxOf(ring: P2[]): [number, number, number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of ring) [x0, z0, x1, z1] = [Math.min(x0, p.x), Math.min(z0, p.z), Math.max(x1, p.x), Math.max(z1, p.z)];
  return [x0, z0, x1, z1];
}
function gridOf<T>(items: T[], ring: (t: T) => P2[]): Grid<T> {
  const g = new Grid<T>(16);
  for (const t of items) g.insert(t, ...boxOf(ring(t)));
  return g;
}


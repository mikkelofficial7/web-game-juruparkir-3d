// What runs above, beside and between the streets: toll roads and their ramps,
// flyovers, busways, footbridges, railways, toll gates and power lines, at their real
// place. From public/highways.json (scripts/build-highways.py), which also knows how
// high every deck is. Nothing here is a street of the game: its own traffic drives there
// (game/HighwayTraffic), and nobody parks.

import { LIFTED } from './LiftedData';
import { closestOnSegment, Grid, type P2 } from './geometry2d';
import type { WorldFrame } from './Tiles';

export type HighKind = 'toll' | 'street' | 'bus' | 'foot' | 'rail';
const KINDS: readonly HighKind[] = ['toll', 'street', 'bus', 'foot', 'rail'];

/** One line in the lot frame; `h` is the top of its deck at each point (m), 0 on the ground. */
export interface HighLine {
  /** Its place in the file: the same on every stretch of map. */
  no: number;
  kind: HighKind;
  /** OpenStreetMap way. */
  id: number;
  name: string;
  /** Where its signs point to. */
  dest: string;
  lanes: number;
  width: number;
  /** A ramp; stairs; traffic one way only, along the points; a light railway. */
  link: boolean;
  stairs: boolean;
  oneway: boolean;
  light: boolean;
  pts: P2[];
  h: number[];
  /** Where the line it joins at its start and at its end goes on, to meet it without a kink; its width there. */
  before?: P2;
  after?: P2;
  wide: [number, number];
  /** Of a footbridge that has fewer than two ways down on the map: it gets stairs wherever its pieces meet too. */
  shut?: true;
}
export interface TollGate { at: P2; /** The way the traffic goes: (x, z) of length 1. */ ux: number; uz: number; lanes: number; h: number }
export interface HighMap {
  lines: HighLine[];
  gates: TollGate[];
  /** Level crossings of a railway. */
  crossings: P2[];
  /** High-voltage towers, each with the way its arms point, and the spans of wire between two of them. */
  towers: Array<P2 & { yaw: number }>;
  spans: Array<[P2, P2]>;
}

type Row = [kind: number, id: number, flags: number, lanes: number, name: number, dest: number, pts: number[], h?: number[]];
export interface HighFile { names: string[]; lines: Row[]; gates: number[][]; crossings: number[][]; towers: number[][]; wires: number[][] }

/** Lane and shoulder widths (m) by kind. */
const LANE: Record<HighKind, number> = { toll: 3.5, street: 3.3, bus: 3.4, foot: 1, rail: 1 };
export function highWidth(kind: HighKind, lanes: number, link: boolean): number {
  if (kind === 'rail') return 4.2;
  if (kind === 'foot') return 2.8;
  return Math.max(kind === 'bus' ? 3.6 : 5, lanes * LANE[kind] + (kind === 'toll' ? (link ? 1.8 : 3) : kind === 'street' ? 1 : 0.4));
}

const CELL = 0.002, U = 1e6;
interface Raw { row: Row; geo: number[]; box: [number, number, number, number]; before?: [number, number]; after?: [number, number]; wide: [number, number]; shut?: true }
interface Store { file: HighFile; lines: Raw[]; cells: Map<string, number[]> }
let store: Store | null = null;

/** Takes in the file; null forgets it again (then the map has none of this). */
export function setHighways(file: HighFile | null): void {
  store = null;
  if (!file) return;
  const lines: Raw[] = file.lines.map((row) => {
    const geo: number[] = [], box: Raw['box'] = [Infinity, Infinity, -Infinity, -Infinity], p = row[6];
    for (let i = 0, y = 0, x = 0; i < p.length; i += 2) {
      geo.push((y += p[i]), (x += p[i + 1]));
      box[0] = Math.min(box[0], y); box[1] = Math.min(box[1], x); box[2] = Math.max(box[2], y); box[3] = Math.max(box[3], x);
    }
    const w = highWidth(KINDS[row[0]], row[3], !!(row[2] & 1));
    return { row, geo, box, wide: [w, w] };
  });
  // Lines that share an end point: the straightest pair of a kind runs on into each other.
  const ends = new Map<string, Array<{ i: number; last: boolean }>>();
  lines.forEach((l, i) => {
    const g = l.geo, n = g.length;
    for (const last of [false, true]) {
      const k = `${KINDS[l.row[0]] === 'rail' ? 'r' : KINDS[l.row[0]] === 'foot' ? 'f' : 'd'}${last ? g[n - 2] : g[0]},${last ? g[n - 1] : g[1]}`;
      const a = ends.get(k);
      if (a) a.push({ i, last });
      else ends.set(k, [{ i, last }]);
    }
  });
  const inner = (e: { i: number; last: boolean }): [number, number] => { const g = lines[e.i].geo, n = g.length; return e.last ? [g[n - 4], g[n - 3]] : [g[2], g[3]]; };
  for (const list of ends.values()) {
    const free = new Set(list);
    while (free.size > 1) {
      let best: { a: typeof list[number]; b: typeof list[number]; turn: number } | null = null;
      const all = [...free];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const [a, b] = [all[i], all[j]], g = lines[a.i].geo, [oy, ox] = a.last ? [g[g.length - 2], g[g.length - 1]] : [g[0], g[1]], [ay, ax] = inner(a), [by, bx] = inner(b);
        const turn = ((ay - oy) * (by - oy) + (ax - ox) * (bx - ox)) / (Math.hypot(ay - oy, ax - ox) * Math.hypot(by - oy, bx - ox) || 1);
        if (!best || turn < best.turn) best = { a, b, turn };
      }
      if (!best || best.turn > -0.5) break;
      for (const [e, o] of [[best.a, best.b], [best.b, best.a]]) {
        const l = lines[e.i], w = lines[o.i], mid = (l.wide[e.last ? 1 : 0] + w.wide[o.last ? 1 : 0]) / 2;
        l[e.last ? 'after' : 'before'] = inner(o);
        (e as { mid?: number }).mid = mid;
      }
      for (const e of [best.a, best.b]) lines[e.i].wide[e.last ? 1 : 0] = (e as { mid?: number }).mid!;
      free.delete(best.a);
      free.delete(best.b);
    }
  }
  const cells = new Map<string, number[]>(), c = CELL * U;
  lines.forEach((l, i) => {
    for (let y = Math.floor(l.box[0] / c); y <= Math.floor(l.box[2] / c); y++) for (let x = Math.floor(l.box[1] / c); x <= Math.floor(l.box[3] / c); x++) {
      const k = `${y},${x}`, a = cells.get(k);
      if (a) a.push(i);
      else cells.set(k, [i]);
    }
  });
  store = { file, lines, cells };
  lowerBridges(lines, cells);
  waysDown(lines);
}

/** Which footbridges, with all that is joined to them, one can leave at one place only, or nowhere: see `shut`. */
function waysDown(lines: Raw[]): void {
  const M = 0.1106, foot = lines.map((l, i) => ({ l, i })).filter(({ l }) => KINDS[l.row[0]] === 'foot'), root = new Map(foot.map(({ i }) => [i, i])), at = new Map<string, number[]>();
  const find = (i: number): number => { while (root.get(i) !== i) i = root.get(i)!; return i; };
  const height = (l: Raw, k: number) => (l.row[7]?.[k / 2] ?? 0) / 10;
  // Ends that touch, or nearly do, belong together.
  const cell = (y: number, x: number) => `${Math.round(y / 16)},${Math.round(x / 16)}`;
  for (const { l, i } of foot) for (let k = 0; k < l.geo.length; k += 2) {
    const key = cell(l.geo[k], l.geo[k + 1]), a = at.get(key);
    if (a) a.push(i, k); else at.set(key, [i, k]);
  }
  const touching = (l: Raw, i: number, k: number): number => {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const a = at.get(cell(l.geo[k] + dy * 16, l.geo[k + 1] + dx * 16)) ?? [];
      for (let q = 0; q < a.length; q += 2) {
        const o = lines[a[q]];
        if (a[q] === i || Math.hypot(o.geo[a[q + 1]] - l.geo[k], o.geo[a[q + 1] + 1] - l.geo[k + 1]) > 8 || Math.abs(height(o, a[q + 1]) - height(l, k)) > 1) continue;
        root.set(find(i), find(a[q]));
        n++;
      }
    }
    return n;
  };
  const down = new Map<number, Array<[number, number]>>(), found: Array<[number, number, number]> = [];
  for (const { l, i } of foot) for (const k of [0, l.geo.length - 2]) {
    const alone = !touching(l, i, k), h = height(l, k);
    // Steps that would stop just over the pavement go down to it.
    if (alone && h > 0 && h <= 2.2) l.row = [...l.row.slice(0, 7), l.row[7]!.map((v, q) => (q === k / 2 ? 0 : v))] as unknown as Row;
    if (alone || h < 1) found.push([i, l.geo[k], l.geo[k + 1]]);
  }
  for (const [i, y, x] of found) { const r = find(i), a = down.get(r); if (a) a.push([y, x]); else down.set(r, [[y, x]]); }
  for (const { l, i } of foot) {
    const d = down.get(find(i)) ?? [];
    if (!d.some((p) => d.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) * M > 15))) l.shut = true;
  }
}

/** Room to walk between a footbridge and the road over it (m), and the lowest a footbridge may come over a street. */
const HEADROOM = 2.1, LOWEST = 4.6;
/** Footbridges that pass under a flyover or toll road hang lower, with all that is joined to them, so that one can walk there. */
function lowerBridges(lines: Raw[], cells: ReadonlyMap<string, number[]>): void {
  const KY = 0.11057, KX = 0.11069, c = CELL * U, foot = lines.map((l, i) => ({ l, i })).filter(({ l }) => KINDS[l.row[0]] === 'foot' && l.row[7]?.some((h) => h > LOWEST * 10));
  const root = new Map<number, number>(), ends = new Map<string, number>(), cap = new Map<number, number>();
  const find = (i: number): number => { while (root.get(i) !== i) i = root.get(i)!; return i; };
  for (const { l, i } of foot) {
    root.set(i, i);
    for (let k = 0; k < l.geo.length; k += 2) { const key = `${l.geo[k]},${l.geo[k + 1]}`, o = ends.get(key); if (o === undefined) ends.set(key, i); else root.set(find(i), find(o)); }
  }
  for (const { l, i } of foot) {
    const g = l.geo, h = l.row[7]!;
    for (let k = 2; k < g.length; k += 2) {
      const n = Math.max(1, Math.ceil(Math.hypot((g[k] - g[k - 2]) * KY, (g[k + 1] - g[k - 1]) * KX) / 3));
      for (let j = 0; j <= n; j++) {
        const y = g[k - 2] + ((g[k] - g[k - 2]) * j) / n, x = g[k - 1] + ((g[k + 1] - g[k - 1]) * j) / n, at = (h[k / 2 - 1] + ((h[k / 2] - h[k / 2 - 1]) * j) / n) / 10;
        if (at <= LOWEST) continue;
        for (const q of cells.get(`${Math.floor(y / c)},${Math.floor(x / c)}`) ?? []) {
          const d = lines[q], kind = KINDS[d.row[0]], over = d.row[7];
          if (!over || kind === 'foot' || kind === 'rail') continue;
          const under = Math.max(...d.wide) > 9 ? 2 : 1.5;
          for (let e = 2; e < d.geo.length; e += 2) {
            const [a, b] = [over[e / 2 - 1] / 10, over[e / 2] / 10];
            if (Math.max(a, b) <= at || Math.min(a, b) - under - HEADROOM >= at) continue;
            const near = closestOnSegment(x * KX, y * KY, d.geo[e - 1] * KX, d.geo[e - 2] * KY, d.geo[e + 1] * KX, d.geo[e] * KY);
            if (near.d > d.wide[0] / 2 + 1.5) continue;
            const room = Math.min(a, b) - under - HEADROOM;
            if (room >= LOWEST && room < at) cap.set(find(i), Math.min(cap.get(find(i)) ?? Infinity, room));
          }
        }
      }
    }
  }
  for (const { l, i } of foot) {
    const most = cap.get(find(i));
    if (most !== undefined) l.row = [...l.row.slice(0, 7), l.row[7]!.map((h) => Math.min(h, Math.round(most * 10)))] as unknown as Row;
  }
}

let coming: Promise<void> | null = null;
/** Fetch it once. Without it the game goes on, only without these roads. */
export function loadHighways(): Promise<void> {
  if (store) return Promise.resolve();
  return (coming ??= fetch('highways.json')
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<HighFile>; })
    .then(setHighways)
    .catch((err) => { coming = null; console.warn('[jalan tol]', err); }));
}

/** Everything of it within `reach` metres of a spot of the lot frame. */
export function highsNear(wf: WorldFrame, middle: P2, reach: number): HighMap | undefined {
  if (!store) return undefined;
  const g = wf.geo(middle), dy = reach / 110570 * U, dx = reach / 110690 * U, y0 = g.lat * U - dy, x0 = g.lon * U - dx, y1 = g.lat * U + dy, x1 = g.lon * U + dx;
  const lot = (y: number, x: number): P2 => wf.toLot(wf.proj.toLocal(y / U, x / U)), inside = (p: readonly number[]) => p[0] > y0 && p[0] < y1 && p[1] > x0 && p[1] < x1;
  const c = CELL * U, found = new Set<number>();
  for (let y = Math.floor(y0 / c); y <= Math.floor(y1 / c); y++) for (let x = Math.floor(x0 / c); x <= Math.floor(x1 / c); x++) for (const i of store.cells.get(`${y},${x}`) ?? []) found.add(i);
  const { names, gates, crossings, towers, wires } = store.file;
  const lines: HighLine[] = [];
  for (const no of [...found].sort((a, b) => a - b)) {
    const { row: [k, id, f, lanes, name, dest, , h], geo, box, before, after, wide, shut } = store.lines[no];
    if (box[2] < y0 || box[0] > y1 || box[3] < x0 || box[1] > x1) continue;
    const pts = Array.from({ length: geo.length / 2 }, (_, i) => lot(geo[i * 2], geo[i * 2 + 1])), kind = KINDS[k];
    lines.push({
      no, kind, id, name: names[name], dest: names[dest], lanes, width: highWidth(kind, lanes, !!(f & 1)), link: !!(f & 1), stairs: !!(f & 4), oneway: !!(f & 8), light: !!(f & 16),
      pts, h: h ? h.map((v) => v / 10) : pts.map(() => 0), wide, ...(before ? { before: lot(...before) } : {}), ...(after ? { after: lot(...after) } : {}), ...(shut ? { shut } : {}),
    });
  }
  const spans = wires.filter(([a, b]) => inside(towers[a]) || inside(towers[b])).map(([a, b]): [P2, P2] => [lot(towers[a][0], towers[a][1]), lot(towers[b][0], towers[b][1])]);
  const gate = gates.filter(inside).map(([y, x, deg, n, h]): TollGate => {
    const at = lot(y, x), a = (deg * Math.PI) / 180, q = lot(y + Math.cos(a) * 100, x + Math.sin(a) * 100), l = Math.hypot(q.x - at.x, q.z - at.z) || 1;
    return { at, ux: (q.x - at.x) / l, uz: (q.z - at.z) / l, lanes: n, h: h / 10 };
  });
  return {
    lines, gates: gate, crossings: crossings.filter(inside).map(([y, x]) => lot(y, x)), spans,
    towers: towers.filter(inside).map(([y, x]) => {
      const p = lot(y, x), on = spans.flatMap(([a, b]) => (same(a, p) ? [b] : same(b, p) ? [a] : []));
      // The arms stand across the line: square to it, or halfway round a corner.
      let sx = 0, sz = 0;
      for (const q of on) { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1, s = sx * (q.x - p.x) + sz * (q.z - p.z) < 0 ? -1 : 1; sx += ((q.x - p.x) / l) * s; sz += ((q.z - p.z) / l) * s; }
      return { ...p, yaw: Math.atan2(sx, sz) };
    }),
  };
}
const same = (a: P2, b: P2) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) < 0.01;

/** One step of a line, for asking what is where. */
export interface HighSeg { line: HighLine; a: P2; b: P2; ha: number; hb: number; hw: number }

/** What lies where, quickly. */
export class HighIndex {
  private grid = new Grid<HighSeg>(24);
  constructor(readonly map: HighMap | undefined) {
    for (const line of map?.lines ?? []) for (let i = 1; i < line.pts.length; i++) {
      const [a, b] = [line.pts[i - 1], line.pts[i]], hw = line.width / 2;
      this.grid.insert({ line, a, b, ha: line.h[i - 1], hb: line.h[i], hw }, Math.min(a.x, b.x) - hw, Math.min(a.z, b.z) - hw, Math.max(a.x, b.x) + hw, Math.max(a.z, b.z) + hw);
    }
  }
  /** The first one, if any, over (or on) a spot or within `r` of it, that `want` takes; h is its height there. */
  at(x: number, z: number, r: number, want: (l: HighLine, h: number, d: number) => boolean): { line: HighLine; h: number } | null {
    let hit: { line: HighLine; h: number } | null = null;
    this.grid.some(x - r, z - r, x + r, z + r, (s) => {
      const c = closestOnSegment(x, z, s.a.x, s.a.z, s.b.x, s.b.z);
      if (c.d >= s.hw + r) return false;
      const l = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) || 1, h = s.ha + (s.hb - s.ha) * (Math.hypot(c.x - s.a.x, c.z - s.a.z) / l);
      if (!want(s.line, h, c.d - s.hw)) return false;
      hit = { line: s.line, h };
      return true;
    });
    return hit;
  }
  query(x0: number, z0: number, x1: number, z1: number): Set<HighSeg> {
    return this.grid.query(x0, z0, x1, z1);
  }
}

/** Where a footbridge comes down (or ends high up, and gets stairs): the open ground kept there, along the street. */
export interface BridgeFoot { at: P2; /** On past its end (length 1). */ ux: number; uz: number; high: boolean; a: P2; b: P2; hw: number }
export function bridgeFeet(map: HighMap | undefined): BridgeFoot[] {
  const out: BridgeFoot[] = [];
  for (const l of map?.lines ?? []) {
    if (l.kind !== 'foot' || Math.max(...l.h) < 3) continue;
    for (const last of [false, true]) {
      if (last ? l.after : l.before) continue;
      const n = l.pts.length, at = l.pts[last ? n - 1 : 0], q = l.pts[last ? n - 2 : 1], high = l.h[last ? n - 1 : 0] > 2;
      const d = Math.hypot(at.x - q.x, at.z - q.z) || 1, ux = (at.x - q.x) / d, uz = (at.z - q.z) / d, side = high ? 13 : 7, c = { x: at.x + ux, z: at.z + uz };
      out.push({ at, ux, uz, high, a: { x: c.x + uz * side, z: c.z - ux * side }, b: { x: c.x - uz * side, z: c.z + ux * side }, hw: 4 });
    }
  }
  return out;
}

/** Kinds and heights of what no building may stand in: see `clearDecks`. Footbridges end in stations and malls: only shops and houses give way to them. */
export function decksOf(map: HighMap | undefined): Array<{ a: P2; b: P2; hw: number; under: number; on: [boolean, boolean]; shops?: true }> {
  const free = bridgeFeet(map).map((f) => ({ a: f.a, b: f.b, hw: f.hw, under: 0, on: [false, false] as [boolean, boolean], shops: true as const }));
  const over = (map?.lines ?? []).flatMap((l) => (l.kind !== 'foot' || Math.max(...l.h) < 3 ? [] : l.pts.slice(1).map((b, i) => ({ a: l.pts[i], b, hw: l.width / 2 + 0.5, under: Math.max(0, Math.min(l.h[i], l.h[i + 1]) - 0.6), on: [i > 0, i < l.pts.length - 2] as [boolean, boolean], shops: true as const }))));
  // The feet of a power tower.
  const feet = (map?.towers ?? []).map((t) => ({ a: { x: t.x - 3.6, z: t.z }, b: { x: t.x + 3.6, z: t.z }, hw: 4, under: 0, on: [false, false] as [boolean, boolean] }));
  return [...free, ...over, ...feet].concat((map?.lines ?? []).flatMap((l) => (l.kind === 'foot' ? [] : l.pts.slice(1).map((b, i) => {
    const h = Math.min(l.h[i], l.h[i + 1]);
    return { a: l.pts[i], b, hw: l.width / 2 + 0.35, under: h < 4.4 ? 0 : h - 2.2, on: [i > 0, i < l.pts.length - 2] as [boolean, boolean] };
  }))));
}

/** Below this a road lies on the ground; up to `wall` its sides are solid walls down to the ground, above that it stands on piers. */
export const DECK_AT = { ground: 0.3, wall: 4.4 } as const;

/** Stretches of streets that are flyovers: first and last point of each, by way. */
let lifts: Map<number, Array<[number, number]>> | null = null;
export function liftedOf(way: number): ReadonlyArray<readonly [number, number]> | undefined {
  if (!lifts) {
    lifts = new Map();
    for (let i = 0, id = 0; i < LIFTED.length; i += 3) {
      id += LIFTED[i];
      const l = lifts.get(id);
      if (l) l.push([LIFTED[i + 1], LIFTED[i + 2]]);
      else lifts.set(id, [[LIFTED[i + 1], LIFTED[i + 2]]]);
    }
  }
  return lifts.get(way);
}
/** The parts of a street that stay on the ground, as first and last point. */
export function onGround(way: number, points: number): Array<[number, number]> {
  const up = liftedOf(way);
  if (!up) return [[0, points - 1]];
  const out: Array<[number, number]> = [];
  let from = 0;
  for (const [a, b] of up) {
    if (a > from) out.push([from, a]);
    from = b;
  }
  if (from < points - 1) out.push([from, points - 1]);
  return out;
}

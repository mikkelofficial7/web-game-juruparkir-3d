// What stands on land the map leaves empty. Four kinds of ground, all lawn in
// shades (dark: lush, light: dry, cement: worn, weeds: overgrown; see PlotGround),
// in blocks on a fixed grid of latitude and longitude: houses along alleys on the
// first three, with trees, bushes and a bin by each house on the first two; trees,
// bushes, rocks and little ponds among the weeds. Everything follows from the coordinates and the map, never from chance,
// so a place looks the same after every reload and from every start.

import { GEO } from './GeoConfig';
import { Coast } from './Coast';
import { closestOnSegment, Grid, pointInPolygon, polygonsOverlap, seededRandom, signedArea, type P2 } from './geometry2d';
import { bridgeFeet } from './Highways';
import { MINI_FUEL } from './MiniFuel';
import { CORNER, GROUNDS, LAND, RAILS } from './KeepClear';
import type { WorldFrame } from './Tiles';
import type { Area, Building, MapData, Plot, PlotKind, PlotProp, Road } from './types';

/** Side of a block in degrees (about 100 m), and what its rows of houses take up (m).
 * A front yard of 3.2 m makes the usual porch, fence and gate, with room for a bin outside. */
export const BLOCK = { deg: 0.0009, half: 42, alley: 2.4, pitch: 28, yard: 3.2 };
/** Farthest any part of a block reaches from its middle. */
export const BLOCK_REACH = 58;
/** The starting area fills the blocks this near to its middle, where its map is complete; the tiles do the rest. */
export const START_FILL = GEO.radius - BLOCK_REACH;
const KINDS: PlotKind[] = ['dark', 'dark', 'dark', 'light', 'light', 'light', 'cement', 'cement', 'cement', 'weeds', 'weeds'];
/** Numbers of invented things, well away from those of the map. */
const FIRST_ID = 4e12;

type Seg = { a: P2; b: P2; hw: number };
const box = (r: readonly P2[]): [number, number, number, number] => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of r) [x0, z0, x1, z1] = [Math.min(x0, p.x), Math.min(z0, p.z), Math.max(x1, p.x), Math.max(z1, p.z)];
  return [x0, z0, x1, z1];
};

// --- Sea, rails, big grounds ----------------------------------------------

/** Metres east and north of the corner of the kept data; good enough over one city. */
const metric = (lat: number, lon: number): P2 => ({ x: (lon - CORNER.lon) * 110690, z: (lat - CORNER.lat) * 110570 });
let kept: { land: P2[][]; rails: Grid<Seg>; grounds: Grid<P2[]> } | null = null;
function keepClear() {
  if (kept) return kept;
  const lines = (s: string) => s.split('\n').map((l) => {
    const n = l.split(' ').map(Number), out: P2[] = [];
    for (let i = 0, x = 0, y = 0; i + 1 < n.length; i += 2) out.push(metric(CORNER.lat + (y += n[i + 1]) * 2e-5, CORNER.lon + (x += n[i]) * 2e-5));
    return out;
  });
  kept = { land: lines(LAND), rails: new Grid<Seg>(300), grounds: new Grid<P2[]>(300) };
  for (const l of lines(RAILS)) for (let i = 1; i < l.length; i++) kept.rails.insert({ a: l[i - 1], b: l[i], hw: 0 }, ...box([l[i - 1], l[i]]));
  for (const r of lines(GROUNDS)) kept.grounds.insert(r, ...box(r));
  return kept;
}

/** The sea's edge in the lot frame. */
export function coastOf(wf: WorldFrame): Coast {
  return new Coast(keepClear().land.map((r) => r.map((p) => wf.toLot(wf.proj.toLocal(CORNER.lat + p.z / 110570, CORNER.lon + p.x / 110690)))));
}

/** Dry land, off the rails and outside any large ground: somewhere people could have built. */
export function buildable(lat: number, lon: number, rail = 10): boolean {
  const k = keepClear(), p = metric(lat, lon);
  if (!k.land.some((r) => pointInPolygon(p, r))) return false;
  if (k.grounds.some(p.x, p.z, p.x, p.z, (r) => pointInPolygon(p, r))) return false;
  return !k.rails.some(p.x - rail, p.z - rail, p.x + rail, p.z + rail, (s) => closestOnSegment(p.x, p.z, s.a.x, s.a.z, s.b.x, s.b.z).d < rail);
}

// --- What the map already has ----------------------------------------------

class Taken {
  private houses = new Grid<P2[]>(20);
  private places = new Grid<P2[]>(30);
  private areas = new Grid<P2[]>(60);
  private lines = new Grid<Seg>(30);
  /** Asphalt alone, without the room kept beside it: streets, and parking areas. */
  private asphalt = new Grid<Seg>(30);
  private lots: P2[][];

  constructor(map: MapData, also: readonly P2[][]) {
    for (const b of map.buildings) (b.use === 'house' && !b.tenants ? this.houses : this.places).insert(b.ring, ...box(b.ring));
    for (const r of [...map.areas.map((a) => a.ring), ...(map.clear ?? []), ...also]) this.areas.insert(r, ...box(r));
    for (const r of map.roads) this.line(r.pts, r.width / 2 + (r.cls === 'path' ? 0.8 : r.cls === 'service' || r.cls === 'residential' || r.cls === 'living' ? 2.4 : 5));
    for (const r of map.roads) for (let i = 1; i < r.pts.length; i++) this.asphalt.insert({ a: r.pts[i - 1], b: r.pts[i], hw: r.width / 2 }, ...box([r.pts[i - 1], r.pts[i]]));
    this.lots = map.areas.filter((a) => a.kind === 'parking').map((a) => a.ring);
    for (const w of map.waterways) this.line(w.pts, w.width / 2 + 2.5);
    // Off railways and toll roads, and not under a deck.
    for (const h of map.highs?.lines ?? []) this.line(h.pts, h.width / 2 + (h.kind === 'foot' ? 1 : 2.5));
    // Room for the stairs where a footbridge ends high up (world/Highways).
    for (const f of bridgeFeet(map.highs)) { this.line([f.at, f.at], f.high ? 10 : 6); this.line([f.a, f.b], f.hw + 1); }
    for (const p of map.highs?.towers ?? []) this.line([p, p], 7);
    // Room for the forecourt of a filling station, or a car park known as a point only.
    for (const p of map.pois) if (p.kind === 'fuel' || p.kind === 'parking') this.line([p.at, p.at], p.kind === 'fuel' ? 34 : 18);
  }
  private line(pts: P2[], hw: number): void {
    for (let i = 1; i < pts.length; i++) this.lines.insert({ a: pts[i - 1], b: pts[i], hw }, ...box([pts[i - 1], pts[i]]));
  }
  addLine(pts: P2[], hw: number): void {
    this.line(pts, hw);
  }
  /** Whether an outline keeps at least `m` metres off all asphalt. */
  offAsphalt(r: P2[], m: number): boolean {
    const b = box(r), far = 20;
    for (const s of this.asphalt.query(b[0] - far, b[1] - far, b[2] + far, b[3] + far)) if (gap(r, s) < s.hw + m) return false;
    return !this.lots.some((q) => polygonsOverlap(r, q) || pointInPolygon(r[0], q));
  }
  /** Whether an alley can pass: other streets are no obstacle. */
  walk(p: P2, r: number): boolean {
    return ![this.houses, this.places, this.areas].some((g) => g.some(p.x - r, p.z - r, p.x + r, p.z + r, (q) => pointInPolygon(p, q) || q.some((a, i) => closestOnSegment(p.x, p.z, a.x, a.z, q[(i + 1) % q.length].x, q[(i + 1) % q.length].z).d < r)));
  }
  add(ring: P2[]): void {
    this.houses.insert(ring, ...box(ring));
  }
  /** Whether a rectangle is free; `out(m)` gives it with `m` metres more all round. */
  free(out: (more: number) => P2[]): boolean {
    const r = out(0), b = box(r), far = 40;
    for (const s of this.lines.query(b[0] - far, b[1] - far, b[2] + far, b[3] + far)) if (gap(r, s) < s.hw) return false;
    const hit = (g: Grid<P2[]>, more: number) => { const o = out(more); return g.some(...box(o), (q) => polygonsOverlap(o, q) || pointInPolygon(o[0], q) || pointInPolygon(q[0], o)); };
    // Shops, offices and the like keep the ground in front of them, where people park.
    return !hit(this.houses, 0.9) && !hit(this.areas, 1) && !hit(this.places, 13);
  }
  /** Whether a round thing has room; the same whichever way the map is turned. */
  open(p: P2, r: number): boolean {
    for (const s of this.lines.query(p.x - r - 40, p.z - r - 40, p.x + r + 40, p.z + r + 40)) if (closestOnSegment(p.x, p.z, s.a.x, s.a.z, s.b.x, s.b.z).d < s.hw + r) return false;
    return this.walk(p, r);
  }
}

/** Distance between a convex outline and a line. */
function gap(r: readonly P2[], s: Seg): number {
  if (pointInPolygon(s.a, r as P2[]) || pointInPolygon(s.b, r as P2[])) return 0;
  let d = Infinity;
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length];
    d = Math.min(d, closestOnSegment(p.x, p.z, s.a.x, s.a.z, s.b.x, s.b.z).d, closestOnSegment(s.a.x, s.a.z, p.x, p.z, q.x, q.z).d, closestOnSegment(s.b.x, s.b.z, p.x, p.z, q.x, q.z).d);
    const side = (a: P2, b: P2, c: P2) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    if (side(p, q, s.a) * side(p, q, s.b) < 0 && side(s.a, s.b, p) * side(s.a, s.b, q) < 0) d = 0;
  });
  return d;
}

// --- Laying out -------------------------------------------------------------

const hash = (i: number, j: number, k: number): number => seededRandom((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) >>> 0)();

/** Room a roadside pump takes round its middle (m): half its width, behind, in front. */
export const MINI_ROOM = { half: 3, back: 3.6, front: 2, /** and to the nearest asphalt */ street: 1 };
/** The roadside pumps by block, as the script found them; looked up by the numbers of the block. */
let minis: Map<string, (typeof MINI_FUEL)[number]> | null = null;
const miniOf = (i: number, j: number) => (minis ??= new Map(MINI_FUEL.map((m) => [`${Math.floor(m[1] / BLOCK.deg)},${Math.floor(m[0] / BLOCK.deg)}`, m]))).get(`${i},${j}`);
/** A roadside pump in the lot frame; `bearing` is where its front looks, degrees clockwise from north. */
export function placeMini(m: (typeof MINI_FUEL)[number], wf: WorldFrame): P2 & { yaw: number } {
  const p = wf.toLot(wf.proj.toLocal(m[0], m[1])), a = (m[2] * Math.PI) / 180, l = wf.fromLot(p);
  const q = wf.toLot({ x: l.x + Math.sin(a), z: l.z - Math.cos(a) });
  return { ...p, yaw: Math.atan2(q.x - p.x, q.z - p.z) };
}
export function miniRing(m: P2 & { yaw: number }): P2[] {
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)], r = MINI_ROOM;
  return [[-r.half, -r.back], [r.half, -r.back], [r.half, r.front], [-r.half, r.front]].map(([x, z]) => ({ x: m.x + x * c + z * s, z: m.z - x * s + z * c }));
}

/** The kind of ground of a block: neighbours often share it. */
export function kindOf(i: number, j: number): PlotKind {
  const own = hash(i, j, 1) < 0.4;
  return KINDS[Math.floor((own ? hash(i, j, 2) : hash(i >> 1, j >> 1, 3)) * KINDS.length)];
}

/**
 * Fill the empty land of one stretch of map. `around` is everything known there
 * (also beyond its edge), `owns` tells whose a block is by its middle, `also` is
 * more ground to keep off.
 */
export function settle(map: MapData, around: MapData, wf: WorldFrame, owns: (middle: P2) => boolean, middle: P2, reach: number, also: readonly P2[][] = []): MapData {
  const taken = new Taken(around, also);
  const g = wf.geo(middle), d = BLOCK.deg, n = Math.ceil(reach / 95) + 1;
  const [i0, j0] = [Math.floor(g.lon / d), Math.floor(g.lat / d)];
  const roads: Road[] = [], buildings: Building[] = [], areas: Area[] = [], plots: Plot[] = [];
  for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) {
    const lat = (j + 0.5) * d, lon = (i + 0.5) * d, at = wf.toLot(wf.proj.toLocal(lat, lon));
    if (!owns(at)) continue;
    const b = block(i, j, at, wf, taken, around);
    if (!b) continue;
    roads.push(...b.roads);
    buildings.push(...b.buildings);
    areas.push(...b.areas);
    plots.push(b.plot);
  }
  const town = { roads: [...around.roads, ...roads], buildings: [...around.buildings, ...buildings] };
  if (!plots.length) return { ...map, town };
  return { ...map, town, roads: [...map.roads, ...roads], buildings: [...map.buildings, ...buildings], areas: [...map.areas, ...areas], plots };
}

function block(i: number, j: number, at: P2, wf: WorldFrame, taken: Taken, around: MapData): { roads: Road[]; buildings: Building[]; areas: Area[]; plot: Plot } | null {
  const kind = kindOf(i, j), rnd = seededRandom((Math.imul(i, 7919) ^ Math.imul(j, 104729)) >>> 0);
  // Its own axes: u roughly east, v roughly north, turned a little.
  const e = wf.toLot(wf.fromLot({ x: at.x, z: at.z })), east = (() => { const p = wf.fromLot(at), q = wf.toLot({ x: p.x + 1, z: p.z }); return { x: q.x - e.x, z: q.z - e.z }; })();
  const turn = (hash(i >> 2, j >> 2, 5) - 0.5) * 0.36, [c, s] = [Math.cos(turn), Math.sin(turn)];
  const U = { x: east.x * c - east.z * s, z: east.x * s + east.z * c }, V = { x: U.z, z: -U.x };
  const pt = (u: number, v: number): P2 => ({ x: at.x + U.x * u + V.x * v, z: at.z + U.z * u + V.z * v });
  const rect = (u: number, v: number, hu: number, hv: number) => (more: number): P2[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => pt(u + a * (hu + more), v + b * (hv + more)));
  const dry = (p: P2, rail = 10) => { const q = wf.geo(p); return buildable(q.lat, q.lon, rail); };
  const H = BLOCK.half, base = FIRST_ID + ((i & 0xffff) * 65536 + (j & 0xffff)) * 256;
  const props: PlotProp[] = [], rocks: Plot['rocks'] = [], wires: Plot['wires'] = [];
  const plant = (key: PlotProp['key'], p: P2, r: number, scale: number): boolean => {
    const yaw = rnd() * 6.283; // drawn either way: what fails here changes nothing further on
    if (!taken.open(p, r) || props.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (r + q.r) * 1.1)) return false;
    props.push({ key, x: p.x, z: p.z, r, yaw, scale });
    return true;
  };
  const roads: Road[] = [], buildings: Building[] = [], areas: Area[] = [];
  // A roadside pump comes first; everything else keeps off it.
  const spot = miniOf(i, j), mini = spot && ((m) => {
    // Never on or over a street: a step back where one has been drawn nearer since, else none here.
    for (let back = 0; back <= 2; back += 0.25) {
      const p = { x: m.x - Math.sin(m.yaw) * back, z: m.z - Math.cos(m.yaw) * back, yaw: m.yaw };
      if (taken.offAsphalt(miniRing(p), MINI_ROOM.street)) return p;
    }
    return undefined;
  })(placeMini(spot, wf));
  if (mini) taken.add(miniRing(mini));
  // Hardly any empty land here: the pump stands between what the map has, and the ground stays as it is.
  const alone = () => (mini ? { roads: [], buildings: [], areas: [], plot: { kind, inner: [], outer: [], props: [], rocks: [], wires: [], mini, shore: true as const } } : null);

  if (kind === 'weeds') {
    for (let k = 0; k < 2; k++) {
      const [u, v, a, b, wave] = [(rnd() - 0.5) * 60, (rnd() - 0.5) * 60, 3 + rnd() * 4.5, 2.4 + rnd() * 3, rnd() * 6];
      if (!taken.free(rect(u, v, a + 1.2, b + 1.2)) || !dry(pt(u, v))) continue;
      const ring = Array.from({ length: 18 }, (_, q) => { const t = (q / 18) * Math.PI * 2, w = 1 + Math.sin(t * 2 + wave) * 0.13 + Math.sin(t * 3 + wave * 2) * 0.1; return pt(u + Math.cos(t) * a * w, v + Math.sin(t) * b * w); });
      areas.push({ id: base + 200 + k, kind: 'water', ring });
      taken.add(ring);
      // Rocks and reeds round the edge.
      for (let q = 0; q < 7; q++) {
        const t = rnd() * 6.283, p = pt(u + Math.cos(t) * (a * 1.25 + 0.8), v + Math.sin(t) * (b * 1.25 + 0.8));
        if (q < 4) rocks.push({ ...p, r: 0.25 + rnd() * 0.4, yaw: rnd() * 6 });
        else plant('shrub', p, 0.4, 0.8 + rnd() * 0.5);
      }
    }
    for (let k = 0; k < 110; k++) {
      const [q, p, size] = [rnd(), pt((rnd() - 0.5) * 2 * H, (rnd() - 0.5) * 2 * H), rnd()];
      if (!dry(p, 5)) continue;
      if (q < 0.26) plant('treeRound', p, 1.6, 0.8 + size * 0.6);
      else if (q < 0.32) plant('treeWide', p, 2.4, 0.8 + size * 0.3);
      else if (q < 0.4) plant('palm', p, 1.2, 0.8 + size * 0.5);
      else if (q < 0.48) plant('banana', p, 0.8, 0.8 + size * 0.5);
      else if (q < 0.8) plant('shrub', p, 0.5, 0.8 + size * 0.7);
      else if (taken.open(p, 0.9)) for (let w = 0; w < 1 + size * 3; w++) rocks.push({ x: p.x + (rnd() - 0.5) * 1.8, z: p.z + (rnd() - 0.5) * 1.8, r: 0.25 + rnd() * 0.55, yaw: rnd() * 6 });
    }
    if (props.length + rocks.length < 6) return alone();
  } else {
    const node = (k: number) => -(3e9 + ((i & 0x3fff) * 16384 + (j & 0x3fff)) * 16 + k);
    const alley = (pts: P2[], ids: number[]) => roads.push({ id: base + 220 + roads.length, cls: 'path', name: '', pts, nodeIds: ids, width: BLOCK.alley, widthTagged: true, oneway: 0, sidewalk: false, drivable: false });
    const homes: Array<{ u: number; v: number; hu: number; hv: number; face: 1 | -1; row: number }> = [];
    for (let row = -1; row <= 1; row++) for (const face of [1, -1] as const) {
      // Along the alley, a gap in the middle where another alley crosses.
      for (const way of [1, -1]) for (let u = 2.6; ; ) {
        const [w, deep, stay, tall] = [6.4 + rnd() * 2.6, 6.8 + rnd() * 1.4, rnd(), rnd()], mid = u + w / 2;
        if (u + w > H) break;
        u += w + 1 + (stay > 0.8 ? 1.6 : 0.3) + rnd() * 0.8;
        if (stay < 0.13) continue; // a yard between two houses
        const v = row * BLOCK.pitch + face * (BLOCK.alley / 2 + BLOCK.yard + deep / 2), hu = w / 2, hv = deep / 2;
        // With the strip in front of it down to the alley.
        const r = rect(way * mid, v, hu, hv), front = rect(way * mid, v - (face * BLOCK.yard) / 2, hu, hv + BLOCK.yard / 2);
        if (!taken.free(front) || !r(0.5).every((p) => dry(p))) continue;
        const ring = r(0), levels = tall < 0.55 ? 1 : 2;
        if (signedArea(ring) < 0) ring.reverse();
        taken.add(ring);
        homes.push({ u: way * mid, v, hu, hv, face, row });
        buildings.push({ id: base + buildings.length, ring, use: 'house', name: '', levels, height: levels * 3.1 + 0.2, heightTagged: false });
      }
    }
    if (homes.length < 3) return alone();
    // Alleys as far as there are houses on them, with one across that joins them.
    const rows = [-1, 0, 1].map((row) => homes.filter((q) => q.row === row)).map((l) => (l.length ? { from: Math.min(0, ...l.map((q) => q.u - q.hu)), to: Math.max(0, ...l.map((q) => q.u + q.hu)) } : null));
    const clear = (a: P2, b: P2): boolean => {
      const l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.round(l / 1.5));
      for (let q = 0; q <= k; q++) { const p = { x: a.x + ((b.x - a.x) * q) / k, z: a.z + ((b.z - a.z) * q) / k }; if (!taken.walk(p, BLOCK.alley / 2)) return false; }
      return true;
    };
    const live = [-1, 0, 1].filter((r) => rows[r + 1]);
    live.forEach((row) => {
      const r = rows[row + 1]!, v = row * BLOCK.pitch, us = [r.from, 0, r.to].filter((u, k, l) => !k || u > l[k - 1] + 0.5);
      // Where something old stands in the way the alley stops short of it.
      let run: number[] = [];
      us.forEach((u, k) => {
        if (k && !clear(pt(us[k - 1], v), pt(u, v))) { if (run.length > 1) alley(run.map((q) => pt(q, v)), run.map((q) => node(q === 0 ? row + 1 : 4 + (row + 1) * 2 + (q > 0 ? 1 : 0)))); run = []; }
        run.push(u);
      });
      if (run.length > 1) alley(run.map((q) => pt(q, v)), run.map((q) => node(q === 0 ? row + 1 : 4 + (row + 1) * 2 + (q > 0 ? 1 : 0))));
    });
    for (let k = 1; k < live.length; k++) { const [a, b] = [live[k - 1], live[k]]; if (clear(pt(0, a * BLOCK.pitch), pt(0, b * BLOCK.pitch))) alley([pt(0, a * BLOCK.pitch), pt(0, b * BLOCK.pitch)], [node(a + 1), node(b + 1)]); }
    // Out to the middle of each side of the block, where the alley of the next block arrives.
    const edge = (di: number, dj: number) => wf.toLot(wf.proj.toLocal((j + 0.5 + dj / 2) * BLOCK.deg, (i + 0.5 + di / 2) * BLOCK.deg));
    const rim = (di: number, dj: number) => -(1.2e10 + (((2 * i + di) & 0x7fff) * 32768 + ((2 * j + dj) & 0x7fff)));
    const reach = (di: number, dj: number, from: P2, corner: P2, id: number) => {
      const end = edge(di, dj);
      if (clear(from, corner) && clear(corner, end)) alley([from, corner, end], [id, node(8 + (di + 1) + (dj + 1) * 2), rim(di, dj)]);
    };
    for (const face of [1, -1] as const) {
      const row = face > 0 ? Math.max(...live) : Math.min(...live);
      reach(0, face, pt(0, row * BLOCK.pitch), pt(0, face * (H + 1)), node(row + 1));
      const mid = rows[1];
      if (mid) { const u = face > 0 ? mid.to : mid.from; reach(face, 0, pt(u, 0), pt(face * (H + 1), 0), node(u === 0 ? 1 : 6 + (u > 0 ? 1 : 0))); }
    }
    // And one to the nearest real street that runs through or along the block.
    const ends = live.flatMap((row) => { const r = rows[row + 1]!, v = row * BLOCK.pitch; return [r.from, 0, r.to].map((u) => ({ p: pt(u, v), k: u === 0 ? row + 1 : 4 + (row + 1) * 2 + (u > 0 ? 1 : 0) })); });
    const inside = (p: P2) => { const q = wf.geo(p); return Math.abs(q.lat / BLOCK.deg - j - 0.5) <= 0.52 && Math.abs(q.lon / BLOCK.deg - i - 0.5) <= 0.52; };
    let out: { d: number; a: P2; b: P2; k: number } | null = null;
    for (const r of around.roads) if (r.cls !== 'path') for (let q = 1; q < r.pts.length; q++) for (const x of ends) {
      const h = closestOnSegment(x.p.x, x.p.z, r.pts[q - 1].x, r.pts[q - 1].z, r.pts[q].x, r.pts[q].z);
      if (h.d < r.width / 2 + 1 || h.d > 75 || (out && h.d >= out.d) || !inside(h)) continue;
      const k = r.width / 2 / h.d, b = { x: h.x + (x.p.x - h.x) * k, z: h.z + (x.p.z - h.z) * k };
      if (clear(x.p, b)) out = { d: h.d, a: x.p, b, k: x.k };
    }
    if (out) alley([out.a, out.b], [node(out.k), node(15)]);
    for (const r of roads) taken.addLine(r.pts, r.width / 2 + 0.05);

    // Electric poles down one side of each alley, between two front doors, with cables from one to the next.
    for (const row of live) {
      const face = hash(i, j, 20 + row) < 0.5 ? 1 : -1, v = row * BLOCK.pitch + face * (BLOCK.alley / 2 + 0.42);
      const r = rows[row + 1]!, spots = homes.filter((q) => q.row === row && q.face === face).flatMap((q) => [q.u - q.hu - 0.15, q.u + q.hu + 0.15]).filter((u) => Math.abs(u) > 2 && u > r.from - 0.5 && u < r.to + 0.5).sort((a, b) => a - b);
      let last = -Infinity, before = -1;
      for (const u of spots) {
        if (u - last < 17) continue;
        const p = pt(u, v);
        if (!plant('pole', p, 0.2, 1)) continue;
        const at = props.length - 1;
        props[at].yaw = Math.atan2(-V.x * face, -V.z * face); // its lamp hangs over the alley
        if (before >= 0 && u - last < 42) wires.push([before, at]);
        [last, before] = [u, at];
      }
    }

    if (kind !== 'cement') for (const q of homes) {
      const near = q.v - q.face * (q.hv + BLOCK.yard), side = rnd() < 0.5 ? 1 : -1;
      // The bin stands outside the fence, by the alley.
      if (!plant('bin', pt(q.u + side * (q.hu - 0.9), near + q.face * 0.62), 0.42, 1)) plant('bin', pt(q.u - side * (q.hu - 0.9), near + q.face * 0.62), 0.42, 1);
      const back = q.v + q.face * (q.hv + 1.7);
      plant(rnd() < 0.55 ? 'treeRound' : rnd() < 0.5 ? 'banana' : 'palm', pt(q.u + (rnd() - 0.5) * q.hu, back), 0.8, 0.75 + rnd() * 0.35);
      plant('shrub', pt(q.u - side * (q.hu * 0.6), back - q.face * 0.7), 0.4, 0.8 + rnd() * 0.5);
      for (const k of [1, -1]) plant('shrub', pt(q.u + k * (q.hu + 0.65), q.v + (rnd() - 0.5) * q.hv * 1.6), 0.35, 0.7 + rnd() * 0.4);
      plant('shrub', pt(q.u + side * (q.hu - 2.4), near + q.face * 0.5), 0.35, 0.7 + rnd() * 0.3);
    }
  }
  const ring = (more: number) => rect(0, 0, H + 2, H + 2)(more);
  const outer = round(ring(5));
  const shore = outer.some((p) => { const q = wf.geo(p), m = metric(q.lat, q.lon); return !keepClear().land.some((r) => pointInPolygon(m, r)); });
  return { roads, buildings, areas, plot: { kind, inner: round(ring(-6)), outer, props, rocks, wires, ...(mini ? { mini } : {}), ...(shore ? { shore } : {}) } };
}

/** A square with its sides cut into short pieces, so the paint on it can fade unevenly. */
function round(r: P2[]): P2[] {
  return r.flatMap((p, i) => { const q = r[(i + 1) % r.length]; return [0, 1, 2, 3].map((k) => ({ x: p.x + ((q.x - p.x) * k) / 4, z: p.z + ((q.z - p.z) * k) / 4 })); });
}

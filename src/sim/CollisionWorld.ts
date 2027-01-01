// Static collision: building footprints, walls and round props in a grid.
// Used by the player, pedestrians and the camera boom.

import type { Coast } from '../geo/Coast';
import type { Mart } from './Mart';
import { Decks, type DeckKind } from './Decks';
import { isShut } from './Door';
import { crosses, Shells } from './Shells';
import { ceilingOver } from './Storeys';
import { obbOverlap, type OBB } from './obb';
import { closestOnSegment, Grid, pointInPolygon, type P2 } from '../geo/geometry2d';
import { DITCH } from '../geo/Rivers';

interface Solid {
  ring: P2[];
  height: number;
  layer: number;
  box: [number, number, number, number];
}
interface Post {
  x: number;
  z: number;
  r: number;
  height: number;
  layer: number;
  /** What the post stands for (a prop's name: treeRound, bin…), if known. */
  kind?: string;
}

/** A surface to do something at: where to stand and the way it faces out. */
export interface Spot {
  x: number;
  z: number;
  /** Outward normal: from the surface towards whoever is there. */
  nx: number;
  nz: number;
  r: number;
  kind: string;
}

/** A place to sit: the seat's middle, its height, and the way a sitter faces. */
export interface Seat {
  x: number;
  z: number;
  y: number;
  heading: number;
  layer: number;
  /** Whoever sits here now (the player or a pedestrian), if anyone. */
  by: object | null;
}

/** Anything at most this tall can be stood on (with a jump). */
export const STEP_TOP = 0.7;

interface Level {
  ring: P2[] | null;
  a: P2;
  b: P2;
  hw: number;
  top: number;
  layer: number;
  box: [number, number, number, number];
}
/** Water is this deep (m): three quarters of the attendant. */
export const DEEP = 1.3;
/** The bed falls away this steeply from the edge. */
const BANK = 1.7;
/** Rivers and canals are this deep (m), from half a metre off their sides on. */
export const RIVER_DEEP = 100;
/** Out of their depth, the attendant floats with the feet this far down (m): head and shoulders out. */
export const AFLOAT = 1.42;
/** The low wall along water in the city: half its thickness (m). */
const WALL_HW = 0.11;
interface Wall { a: P2; b: P2; hw: number; dam: boolean; top: number; layer: number; box: [number, number, number, number] }
interface Wet { deep: boolean; ring: P2[] | null; cut?: readonly boolean[]; a: P2; b: P2; hw: number; layer: number; of?: object; box: [number, number, number, number] }
/** On a deck higher than this, the poles and trees that stand below are not in the way. */
const ALOFT = 2.5;
/** Open land, grass and single bays of asphalt: a hair above zero. */
const BARE = 0.01;

export class CollisionWorld {
  private solids = new Grid<Solid>(12);
  private posts = new Grid<Post>(12);
  private allSolids: Solid[] = [];
  private allPosts: Post[] = [];
  private wet = new Grid<Wet>(12);
  private allWet: Wet[] = [];
  private walls = new Grid<Wall>(12);
  private allWalls: Wall[] = [];
  private seatGrid = new Grid<Seat>(12);
  private allSeats: Seat[] = [];
  private pave = new Grid<{ ring: P2[]; top: number; layer: number; box: [number, number, number, number] }>(12);
  private allPave: Array<{ ring: P2[]; top: number; layer: number; box: [number, number, number, number] }> = [];
  /** Everything added is tagged with this, so a map tile can be taken out again. */
  layer = 0;
  /** Everything level that is laid on open ground (streets, lawns, paths, sand, lots) and how high its top is. */
  private surfaces = new Grid<Level>(16);
  private allSurfaces: Level[] = [];

  /** Walls, columns and roofs as drawn, where the outlines of buildings do not have them. */
  readonly shells = new Shells();

  /** Footbridges, ramps, flyovers and toll roads: walked and driven on at their own height. */
  readonly decks = new Decks();
  addDeck(ring: P2[], a: P2, b: P2, ha: number, hb: number, thick: number, kind: DeckKind): void {
    this.decks.add(ring, a, b, ha, hb, thick, kind, this.layer);
  }
  /** A wall or rail from `lo` to `hi` (at a and at b): only for those whose body is at that height. */
  addRail(a: P2, b: P2, lo: [number, number], hi: [number, number]): void {
    this.decks.rail(a, b, lo, hi, this.layer);
  }
  /** What somebody at height `y` stands on: the deck there, else the ground. */
  levelAt(x: number, z: number, y: number): number {
    const d = this.decks.heightAt(x, z, y);
    return d !== null && y > 1 ? d : Math.max(d ?? 0, this.surfaceAt(x, z));
  }

  /** On a toll road, a flyover or a ramp to one (or an elevated busway) at height `y`: closed to some vehicles. Where a ramp meets a street, the street counts. */
  highwayAt(x: number, z: number, y: number): boolean {
    return this.decks.on(x, z, y, y > 0.6 ? ['toll', 'street', 'bus'] : ['toll', 'street']) && !(y < 0.6 && this.crossed(x, z));
  }

  /** Remove everything added under one layer. */
  drop(layer: number): void {
    this.decks.drop(layer);
    this.shells.drop(layer);
    this.allSolids = this.allSolids.filter((s) => s.layer !== layer);
    this.allPosts = this.allPosts.filter((p) => p.layer !== layer);
    this.solids = new Grid<Solid>(12);
    this.posts = new Grid<Post>(12);
    for (const s of this.allSolids) this.solids.insert(s, ...s.box);
    for (const p of this.allPosts) {
      const r = Math.abs(p.r) + 1; // one taken out of the way for now may come back
      this.posts.insert(p, p.x - r, p.z - r, p.x + r, p.z + r);
    }
    this.shops = this.shops.filter((s) => s.layer !== layer);
    this.marts = this.marts.filter((m) => m.layer !== layer);
    this.allPave = this.allPave.filter((w) => w.layer !== layer);
    this.pave = new Grid(12);
    for (const w of this.allPave) this.pave.insert(w, ...w.box);
    this.allSurfaces = this.allSurfaces.filter((w) => w.layer !== layer);
    this.surfaces = new Grid(16);
    for (const w of this.allSurfaces) this.surfaces.insert(w, ...w.box);
    this.allWet = this.allWet.filter((w) => w.layer !== layer);
    this.bays = this.bays.filter((b) => b.layer !== layer);
    this.wet = new Grid(12);
    for (const w of this.allWet) this.wet.insert(w, ...w.box);
    this.allWalls = this.allWalls.filter((w) => w.layer !== layer);
    this.walls = new Grid(12);
    for (const w of this.allWalls) this.walls.insert(w, ...w.box);
    for (const s of this.allSeats) if (s.layer === layer) s.by = null;
    this.allSeats = this.allSeats.filter((s) => s.layer !== layer);
    this.seatGrid = new Grid<Seat>(12);
    for (const s of this.allSeats) this.seatGrid.insert(s, s.x, s.z, s.x, s.z);
  }

  private shops: Array<{ x: number; z: number; store: boolean; layer: number }> = [];

  /** A place to buy, standing at (x, z): a warung counter, or the front of a minimarket (`store`). */
  addShop(x: number, z: number, store = false): void {
    this.shops.push({ x, z, store, layer: this.layer });
  }

  /** The minimarkets people can walk into. */
  marts: Mart[] = [];
  addMart(m: Mart): void {
    this.marts.push(m);
  }
  /** The minimarket whose room this is in. */
  martAt(x: number, z: number): Mart | null {
    return this.marts.find((m) => Math.abs(m.front.x - x) < 25 && Math.abs(m.front.z - z) < 25 && pointInPolygon({ x, z }, m.room)) ?? null;
  }
  /** The same, for somebody whose feet are at `feet`: not when they are above its ceiling. */
  indoors(x: number, z: number, feet: number): Mart | null {
    const m = this.martAt(x, z);
    return m && feet < ceilingOver(m, feet) ? m : null;
  }
  /** Standing here would shut people out of (or in) a minimarket. */
  inDoorway(b: OBB): boolean {
    return this.marts.some((m) => Math.abs(m.front.x - b.x) < 20 && Math.abs(m.front.z - b.z) < 20 && obbOverlap(b, m.doorway));
  }

  /** What was put in the doorway of a shop before the shop was there. */
  inWay(m: Mart): Array<{ x: number; z: number; kind: string }> {
    const { x, z } = m.doorway;
    return [...this.posts.query(x - 3, z - 3, x + 3, z + 3)].flatMap((p) => (p.kind && p.r > 0 && obbOverlap({ x: p.x, z: p.z, h: 0, hw: p.r, hl: p.r }, m.doorway) ? [{ x: p.x, z: p.z, kind: p.kind }] : []));
  }

  /** The nearest place to buy within `r`. */
  shopNear(x: number, z: number, r: number, counters = false): { x: number; z: number; store: boolean } | null {
    let best: { x: number; z: number; store: boolean } | null = null;
    let bd = r;
    for (const s of this.shops) {
      if (counters && s.store) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bd) [best, bd] = [s, d];
    }
    return best;
  }

  /** A raised pavement slab (or terrace) whose top people walk on. */
  addPavement(ring: P2[], top: number): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) [x0, z0, x1, z1] = [Math.min(x0, p.x), Math.min(z0, p.z), Math.max(x1, p.x), Math.max(z1, p.z)];
    const w = { ring, top, layer: this.layer, box: [x0, z0, x1, z1] as [number, number, number, number] };
    this.allPave.push(w);
    this.pave.insert(w, ...w.box);
  }

  /** Height of the walking surface at a point: a pavement top, or 0 on the road and open ground. */
  paveAt(x: number, z: number): number {
    let top = 0;
    for (const w of this.pave.query(x, z, x, z)) if (w.top > top && pointInPolygon({ x, z }, w.ring)) top = w.top;
    return top;
  }

  addSurface(ring: P2[], top: number): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) [x0, z0, x1, z1] = [Math.min(x0, p.x), Math.min(z0, p.z), Math.max(x1, p.x), Math.max(z1, p.z)];
    this.level({ ring, a: ring[0], b: ring[0], hw: 0, top, layer: this.layer, box: [x0, z0, x1, z1] });
  }

  /** A stretch of street, `hw` either side of a to b, round at its ends. */
  addSurfaceLine(a: P2, b: P2, hw: number, top: number): void {
    this.level({ ring: null, a, b, hw, top, layer: this.layer, box: [Math.min(a.x, b.x) - hw, Math.min(a.z, b.z) - hw, Math.max(a.x, b.x) + hw, Math.max(a.z, b.z) + hw] });
  }

  private level(w: Level): void {
    this.allSurfaces.push(w);
    this.surfaces.insert(w, ...w.box);
  }

  /**
   * How high the ground really is at a point, whatever it is made of: feet and
   * wheels stand here. (`paveAt` knows raised pavements only.)
   */
  surfaceAt(x: number, z: number): number {
    let top = Math.max(BARE, this.paveAt(x, z));
    for (const w of this.surfaces.query(x, z, x, z)) {
      if (w.top <= top) continue;
      if (w.ring ? pointInPolygon({ x, z }, w.ring) : closestOnSegment(x, z, w.a.x, w.a.z, w.b.x, w.b.z).d <= w.hw) top = w.top;
    }
    return top;
  }

  /** A pond, lake or river: whoever steps in gets wet feet. `cut`: sides that are only where a map tile ends, no bank. */
  addWater(ring: P2[], of?: object, cut?: readonly boolean[], deep = false): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) [x0, z0, x1, z1] = [Math.min(x0, p.x), Math.min(z0, p.z), Math.max(x1, p.x), Math.max(z1, p.z)];
    const w = { deep, ring, cut, a: ring[0], b: ring[0], hw: 0, layer: this.layer, of, box: [x0, z0, x1, z1] as [number, number, number, number] };
    this.allWet.push(w);
    this.wet.insert(w, ...w.box);
  }

  /** A stretch of ditch, stream or canal, `hw` either side of a to b. */
  addWaterLine(a: P2, b: P2, hw: number, of?: object, deep = false): void {
    const box: [number, number, number, number] = [Math.min(a.x, b.x) - hw, Math.min(a.z, b.z) - hw, Math.max(a.x, b.x) + hw, Math.max(a.z, b.z) + hw];
    const w = { deep, ring: null, a, b, hw, layer: this.layer, of, box };
    this.allWet.push(w);
    this.wet.insert(w, ...box);
  }

  /**
   * A stretch of the wall along water, from a to b. It holds up the attendant only: who else goes near water keeps off by themselves.
   * `dam`: half the thickness of a dam along a river, which stops what the attendant drives too.
   */
  addWall(a: P2, b: P2, top: number, dam = 0): void {
    const hw = dam || WALL_HW;
    const w: Wall = { a, b, hw, dam: dam > 0, top, layer: this.layer, box: [Math.min(a.x, b.x) - hw, Math.min(a.z, b.z) - hw, Math.max(a.x, b.x) + hw, Math.max(a.z, b.z) + hw] };
    this.allWalls.push(w);
    this.walls.insert(w, ...w.box);
  }
  /** Something to walk on lies over the wall here: a street, a path, a deck. */
  private over(x: number, z: number): boolean {
    return this.surfaceAt(x, z) > 0.06 || this.crossed(x, z);
  }
  /** Keep a circle whose feet are at `feet` off the walls along water, unless they are above them. */
  resolveWalls(p: P2, r: number, feet: number): void {
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const w of this.walls.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
        if (w.top <= feet + 0.06) continue;
        const h = closestOnSegment(p.x, p.z, w.a.x, w.a.z, w.b.x, w.b.z), min = r + w.hw;
        if (h.d >= min - 1e-6 || this.over(h.x, h.z)) continue;
        const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
        const [nx, nz] = h.d > 1e-4 ? [(p.x - h.x) / h.d, (p.z - h.z) / h.d] : [(w.b.z - w.a.z) / l, -(w.b.x - w.a.x) / l];
        p.x = h.x + nx * min;
        p.z = h.z + nz * min;
        hit = true;
      }
      if (!hit) return;
    }
  }
  /** The top of a wall along water under a circle, 0 where there is none; only one the feet are already above, if any `feet` are given. */
  wallTop(x: number, z: number, r: number, feet = Infinity): number {
    let top = 0;
    for (const w of this.walls.query(x - r, z - r, x + r, z + r)) {
      if (w.top <= top || w.top > feet + 0.06) continue;
      const h = closestOnSegment(x, z, w.a.x, w.a.z, w.b.x, w.b.z);
      if (h.d < w.hw + r * 0.45 && !this.over(h.x, h.z)) top = w.top;
    }
    return top;
  }

  /** Standing in water (a pond, or a ditch and its wet edge). */
  wetAt(x: number, z: number): boolean {
    for (const w of this.wet.query(x - 0.5, z - 0.5, x + 0.5, z + 0.5)) {
      if (w.ring ? pointInPolygon({ x, z }, w.ring) : closestOnSegment(x, z, w.a.x, w.a.z, w.b.x, w.b.z).d < w.hw + 0.25) return true;
    }
    return false;
  }

  /** How far inside the edge of the water a point is (m), 0 on dry land; `wide` leaves ditches out, `not` one water. */
  private inWater(x: number, z: number, wide = false, not?: object, deep = false): number {
    let d = 0;
    for (const w of this.wet.query(x, z, x, z)) {
      if ((not && w.of === not) || (deep && !w.deep)) continue;
      if (!w.ring) {
        if (!wide || w.hw * 2 > DITCH) d = Math.max(d, w.hw - closestOnSegment(x, z, w.a.x, w.a.z, w.b.x, w.b.z).d);
      } else if (pointInPolygon({ x, z }, w.ring)) {
        let edge = 50; // far from any bank
        for (let i = 0, n = w.ring.length; i < n; i++) { if (w.cut?.[i]) continue; const p = w.ring[i], q = w.ring[(i + 1) % n]; edge = Math.min(edge, closestOnSegment(x, z, p.x, p.z, q.x, q.z).d); }
        d = Math.max(d, edge);
      }
    }
    return d;
  }
  /** How far inside a river or canal a point is (m), whatever lies over it. */
  riverAt(x: number, z: number): number {
    return this.inWater(x, z, false, undefined, true);
  }
  /** Whether any river or canal comes into this box. */
  riverIn(x0: number, z0: number, x1: number, z1: number): boolean {
    return this.wet.some(x0, z0, x1, z1, (w) => w.deep);
  }
  /** Well inside some other water than its own, or with other water right behind it (`out`: the way there): no edge here. */
  inOtherWater(x: number, z: number, own?: object, out: P2 = { x: 0, z: 0 }): boolean {
    return this.inWater(x, z, false, own) > 0.4 || this.inWater(x + out.x * 0.6, z + out.z * 0.6, false, own) > 0;
  }
  /** How deep the water is at a point: 0 on land and on whatever lies over the water (streets, decks, bridges). */
  depthAt(x: number, z: number): number {
    const d = this.inWater(x, z);
    if (d <= 0 || this.surfaceAt(x, z) > BARE) return 0;
    // The side of a river drops off: shallow for half a step, then to the bottom within half a metre.
    const river = this.inWater(x, z, false, undefined, true) - 0.5;
    return river > 0 ? Math.min(RIVER_DEEP, DEEP + river * 200) : Math.min(DEEP, d * BANK);
  }
  /** Where feet stand: on the ground, or on the bed of the water; over a river they float. */
  footAt(x: number, z: number): number {
    return this.surfaceAt(x, z) - Math.min(AFLOAT, this.depthAt(x, z));
  }
  /** Water too wide and deep for anything on wheels, or the dam before it: how far in from the edge (m). */
  drowns(x: number, z: number): number {
    const d = this.inWater(x, z, true);
    if (d <= 0.25) for (const w of this.walls.query(x, z, x, z)) {
      const h = w.dam ? closestOnSegment(x, z, w.a.x, w.a.z, w.b.x, w.b.z) : null;
      if (h && h.d < w.hw && !this.over(h.x, h.z)) return 0.01 + w.hw - h.d;
    }
    return d > 0.25 && this.surfaceAt(x, z) <= BARE ? d : 0;
  }

  /** The sea's edge, once known. */
  coast: Coast | null = null;
  private bays: Array<{ ring: P2[]; layer: number }> = [];

  /** A stretch of sea drawn inside a real place (a lagoon, the surf). */
  addSea(ring: P2[]): void {
    this.bays.push({ ring, layer: this.layer });
  }

  /** Open sea, where nobody walks or drives: not on a pier, a bridge or anything else laid over the water. */
  seaAt(x: number, z: number): boolean {
    const p = { x, z };
    if (this.bays.some((b) => pointInPolygon(p, b.ring))) return !this.crossed(x, z);
    return !!this.coast && !this.coast.isLand(x, z) && this.surfaceAt(x, z) <= BARE;
  }
  /** Where the attendant may not go for now: a neighbouring city not entered yet. */
  barred: ((x: number, z: number) => boolean) | null = null;
  /** The sea, or barred: the attendant and what they drive stay out. */
  offLimits(x: number, z: number): boolean {
    return this.seaAt(x, z) || !!this.barred?.(x, z);
  }

  /** On a street or path. */
  private crossed(x: number, z: number): boolean {
    return this.surfaces.some(x, z, x, z, (w) => !w.ring && closestOnSegment(x, z, w.a.x, w.a.z, w.b.x, w.b.z).d <= w.hw);
  }

  /**
   * Keep the attendant out of the sea and of where it is barred: along the edge where that is
   * possible, otherwise where they were. Who is in it already (their pier not
   * loaded yet) can only go towards land.
   */
  ashore(from: P2, p: P2, r: number): void {
    const dx = p.x - from.x, dz = p.z - from.z, l = Math.hypot(dx, dz);
    if (l < 1e-6) return;
    const wet = (a: number, k: number) => { const c = Math.cos(a), s = Math.sin(a), ux = (dx * c - dz * s) / l, uz = (dx * s + dz * c) / l; return this.offLimits(from.x + ux * (l * k + r), from.z + uz * (l * k + r)) || this.offLimits(from.x + ux * l * k, from.z + uz * l * k); };
    if (!wet(0, 1)) return;
    if (this.offLimits(from.x, from.z)) {
      const a = this.coast?.shore(from.x, from.z), b = this.coast?.shore(p.x, p.z);
      if (a && b && b.d < a.d) return;
    } else for (const t of [0.35, 0.7, 1.05, 1.4]) for (const a of [t, -t]) {
      const k = Math.cos(t);
      if (wet(a, k)) continue;
      p.x = from.x + (dx * Math.cos(a) - dz * Math.sin(a)) * k;
      p.z = from.z + (dx * Math.sin(a) + dz * Math.cos(a)) * k;
      return;
    }
    p.x = from.x;
    p.z = from.z;
  }

  /** The nearest dry spot for someone out at sea. */
  landing(x: number, z: number): P2 | null {
    const h = this.coast?.shore(x, z);
    if (!h) return null;
    for (let d = 1.5; d < 14; d += 1.5) for (let k = 0; k < 16; k++) {
      const p = { x: h.x + Math.sin(k * 0.3927) * d, z: h.z + Math.cos(k * 0.3927) * d };
      if (!this.seaAt(p.x, p.z) && this.coast!.isLand(p.x, p.z) && !this.blocked(p.x, p.z, 0.6)) return p;
    }
    return null;
  }

  /** A seat facing `heading` (0 faces +z). */
  addSeat(x: number, z: number, y: number, heading: number): void {
    const s: Seat = { x, z, y, heading, layer: this.layer, by: null };
    this.allSeats.push(s);
    this.seatGrid.insert(s, x, z, x, z);
  }

  /** The nearest free seat within `r` of a point. */
  freeSeat(x: number, z: number, r: number): Seat | null {
    let best: Seat | null = null;
    let bd = r;
    for (const s of this.seatGrid.query(x - r, z - r, x + r, z + r)) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (!s.by && d < bd) [best, bd] = [s, d];
    }
    return best;
  }

  /** Posts (poles, trees, bollards…) a person would have to walk round, near a point. */
  postsNear(x: number, z: number, reach: number, minHeight = 0.5): Array<{ x: number; z: number; r: number }> {
    const out: Array<{ x: number; z: number; r: number }> = [];
    for (const p of this.posts.query(x - reach - 1, z - reach - 1, x + reach + 1, z + reach + 1)) {
      if (p.height < minHeight) continue;
      if (Math.hypot(x - p.x, z - p.z) - p.r < reach) out.push(p);
    }
    return out;
  }

  /** The nearest post of one of these kinds whose edge is within `reach` of a point. */
  postNear(x: number, z: number, reach: number, kinds: readonly string[]): Spot | null {
    let best: Spot | null = null;
    let bd = reach;
    for (const p of this.posts.query(x - reach - 1, z - reach - 1, x + reach + 1, z + reach + 1)) {
      if (!p.kind || !kinds.includes(p.kind)) continue;
      const c = Math.hypot(x - p.x, z - p.z);
      const d = c - p.r;
      if (d < bd) {
        bd = d;
        best = { x: p.x, z: p.z, nx: c > 1e-3 ? (x - p.x) / c : 0, nz: c > 1e-3 ? (z - p.z) / c : 1, r: p.r, kind: p.kind };
      }
    }
    return best;
  }

  /** Take one post out of the way for now; call the result to put it back. */
  lift(x: number, z: number, kind: string): () => void {
    const p = [...this.posts.query(x - 0.5, z - 0.5, x + 0.5, z + 0.5)].find((o) => o.kind === kind && Math.hypot(o.x - x, o.z - z) < 0.01);
    if (!p) return () => undefined;
    const r = p.r;
    p.r = -100; // nothing comes near enough to touch it
    return () => void (p.r = r);
  }

  /** The nearest point within `reach` on the side of a wall (anything taller than a person can step on). */
  wallNear(x: number, z: number, reach: number): Spot | null {
    let best: Spot | null = null;
    let bd = reach;
    for (const s of this.solids.query(x - reach, z - reach, x + reach, z + reach)) {
      if (s.height < 1.2) continue;
      const n = s.ring.length;
      for (let i = 0; i < n; i++) {
        const a = s.ring[i], b = s.ring[(i + 1) % n];
        const h = closestOnSegment(x, z, a.x, a.z, b.x, b.z);
        if (h.d >= bd || h.d < 1e-3) continue;
        bd = h.d;
        best = { x: h.x, z: h.z, nx: (x - h.x) / h.d, nz: (z - h.z) / h.d, r: 0, kind: 'wall' };
      }
    }
    return best;
  }

  /** Every free seat within `r` of a point. */
  freeSeats(x: number, z: number, r: number): Seat[] {
    return [...this.seatGrid.query(x - r, z - r, x + r, z + r)].filter((s) => !s.by && Math.hypot(s.x - x, s.z - z) < r);
  }

  /** Whether a seat is still part of the world (its map tile not dropped). */
  hasSeat(s: Seat): boolean {
    return this.allSeats.includes(s);
  }

  addPolygon(ring: P2[], height: number): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      z0 = Math.min(z0, p.z);
      z1 = Math.max(z1, p.z);
    }
    const s: Solid = { ring, height, layer: this.layer, box: [x0 - 1, z0 - 1, x1 + 1, z1 + 1] };
    this.allSolids.push(s);
    this.solids.insert(s, ...s.box);
  }

  addRect(x0: number, z0: number, x1: number, z1: number, height: number): void {
    this.addPolygon([{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], height);
  }

  /** A round obstacle; `height` makes it low enough to jump onto. */
  addPost(x: number, z: number, r: number, height = 9, kind?: string): void {
    const p: Post = { x, z, r, height, layer: this.layer, kind };
    this.allPosts.push(p);
    this.posts.insert(p, x - r - 1, z - r - 1, x + r + 1, z + r + 1);
  }

  /**
   * The top of whatever low thing is under a circle whose feet are at `feet`
   * (0 when only open ground is there). Only tops the feet are already above count.
   */
  floorAt(x: number, z: number, r: number, feet: number): number {
    let top = 0;
    const p = { x, z };
    const reach = r * 0.45;
    for (const c of this.posts.query(x - r, z - r, x + r, z + r)) {
      if (c.height > STEP_TOP || c.height > feet + 0.06 || c.height <= top) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.r + reach) top = c.height;
    }
    for (const s of this.solids.query(x - r, z - r, x + r, z + r)) {
      if (s.height > STEP_TOP || s.height > feet + 0.06 || s.height <= top) continue;
      if (pointInPolygon(p, s.ring)) top = s.height;
    }
    return top;
  }

  /** The highest top under somebody whose feet are at `feet`, however tall: a roof landed on after a very high jump (0: none). */
  roofAt(x: number, z: number, feet: number): number {
    const p = { x, z };
    let top = 0;
    // A shop's building is solid only round its room (`hollow`), which has a corner of the room in its outline.
    const corner = this.martAt(x, z)?.room[2];
    const over = (s: Solid) => pointInPolygon(p, s.ring) || (!!corner && s.ring.some((q) => Math.hypot(q.x - corner.x, q.z - corner.z) < 0.01));
    const near = corner ?? p;
    for (const s of this.solids.query(Math.min(x, near.x), Math.min(z, near.z), Math.max(x, near.x), Math.max(z, near.z))) {
      if (s.height > top && s.height <= feet + 0.06 && over(s)) top = s.height;
    }
    return top;
  }

  /**
   * Push a circle out of everything it touches, except what its feet are above; `reach`: rails lower than this are climbed over.
   * `from`: where it was: however hard it is pushed, it never ends up inside a building or behind a wall.
   */
  resolve(p: P2, r: number, feet = 0, reach = feet, from?: P2): void {
    this.pushOut(p, r, feet, reach);
    if (!from || (p.x === from.x && p.z === from.z)) return;
    if (!this.entered(from, p, feet) && (!this.squeezed(p, r, feet) || this.squeezed(from, r, feet))) return;
    p.x = from.x;
    p.z = from.z;
  }
  /** Jammed between walls closer than a body is wide. */
  private squeezed(p: P2, r: number, feet: number): boolean {
    return this.blocked(p.x, p.z, r * 0.7, feet);
  }
  /** Whether the way from a to b leads into something solid, or through it and out on the other side. Out of it is free. */
  entered(a: P2, b: P2, feet = 0): boolean {
    const x0 = Math.min(a.x, b.x), z0 = Math.min(a.z, b.z), x1 = Math.max(a.x, b.x), z1 = Math.max(a.z, b.z);
    return this.shells.between(a, b, feet) || this.solids.some(x0, z0, x1, z1, (s) => {
      if (feet > 0 && s.height <= feet + 0.06) return false;
      if (x1 < s.box[0] || x0 > s.box[2] || z1 < s.box[1] || z0 > s.box[3] || pointInPolygon(a, s.ring)) return false;
      for (let i = 0, n = s.ring.length; i < n; i++) if (crosses(a, b, s.ring[i], s.ring[i + 1 === n ? 0 : i + 1])) return true;
      return pointInPolygon(b, s.ring);
    });
  }
  /** Keep a circle out of shop doors that are shut; `never`: a vehicle, for which none is open. */
  resolveDoors(p: P2, r: number, from: P2, never = false): boolean {
    let hit = false;
    for (const { door: d, front } of this.marts) {
      if (!d || Math.abs(front.x - p.x) > 8 || Math.abs(front.z - p.z) > 8 || (!never && !isShut(d))) continue;
      const h = closestOnSegment(p.x, p.z, d.a.x, d.a.z, d.b.x, d.b.z);
      if (h.d >= r && !crosses(from, p, d.a, d.b)) continue;
      // Back to the side they were on.
      const side = (from.x - d.a.x) * d.nx + (from.z - d.a.z) * d.nz >= 0 ? 1 : -1;
      p.x = h.x + d.nx * side * r;
      p.z = h.z + d.nz * side * r;
      hit = true;
    }
    return hit;
  }

  private pushOut(p: P2, r: number, feet: number, reach: number): void {
    const under = (h: number) => feet > 0 && h <= feet + 0.06;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const s of this.solids.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
        if (under(s.height)) continue;
        const inside = pointInPolygon(p, s.ring);
        let best = { d: Infinity, x: 0, z: 0 };
        for (let i = 0; i < s.ring.length; i++) {
          const a = s.ring[i];
          const b = s.ring[(i + 1) % s.ring.length];
          const h = closestOnSegment(p.x, p.z, a.x, a.z, b.x, b.z);
          if (h.d < best.d) best = h;
        }
        if (!inside && best.d >= r) continue;
        const l = best.d || 1e-4;
        const k = inside ? -(r + best.d) / l : (r - best.d) / l;
        p.x += (p.x - best.x) * k;
        p.z += (p.z - best.z) * k;
        hit = true;
      }
      for (const c of this.posts.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
        if (under(c.height) || feet > ALOFT) continue;
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const d = Math.hypot(dx, dz) || 1e-4;
        if (d >= r + c.r) continue;
        p.x = c.x + (dx / d) * (r + c.r);
        p.z = c.z + (dz / d) * (r + c.r);
        hit = true;
      }
      if (this.shells.push(p, r, feet)) hit = true;
      if (this.decks.push(p, r, feet, reach)) hit = true;
      if (!hit) return;
    }
  }

  /** Asked thousands of times a second, so it makes no garbage and skips far solids by their box. */
  blocked(x: number, z: number, r: number, feet = 0): boolean {
    const p = { x, z }, r2 = r * r;
    return this.decks.blocked(x, z, r, feet) || this.shells.blocked(x, z, r, feet) || this.solids.some(x - r, z - r, x + r, z + r, (s) => {
      if (feet > 0 && s.height <= feet + 0.06) return false;
      const b = s.box; // a metre wider than the ring
      if (x + r < b[0] + 1 || x - r > b[2] - 1 || z + r < b[1] + 1 || z - r > b[3] - 1) return false;
      if (pointInPolygon(p, s.ring)) return true;
      for (let i = 0, n = s.ring.length; i < n; i++) {
        const a = s.ring[i], e = s.ring[i + 1 === n ? 0 : i + 1];
        const ux = e.x - a.x, uz = e.z - a.z, l = ux * ux + uz * uz;
        const t = l ? Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / l)) : 0;
        const dx = a.x + ux * t - x, dz = a.z + uz * t - z;
        if (dx * dx + dz * dz < r2) return true;
      }
      return false;
    }) || feet <= ALOFT && this.posts.some(x - r, z - r, x + r, z + r, (c) => r + c.r > 0 && (x - c.x) ** 2 + (z - c.z) ** 2 < (r + c.r) ** 2);
  }

  /** Fraction 0..1 of the ray from a to b that is free of taller solids. */
  raycast(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
    let best = this.decks.raycast(a, b);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    for (const s of this.solids.query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))) {
      for (let i = 0; i < s.ring.length; i++) {
        const p = s.ring[i];
        const q = s.ring[(i + 1) % s.ring.length];
        const ex = q.x - p.x;
        const ez = q.z - p.z;
        const den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((p.x - a.x) * ez - (p.z - a.z) * ex) / den;
        const u = ((p.x - a.x) * dz - (p.z - a.z) * dx) / den;
        if (t < 0 || t >= best || u < 0 || u > 1) continue;
        if (a.y + (b.y - a.y) * t < s.height) best = t;
      }
    }
    return best;
  }
}

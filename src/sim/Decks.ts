// What is walked and driven on above the ground: footbridges and their stairs, ramps,
// flyovers and toll roads, with the walls and rails along them. Every deck has a height
// of its own at each point, so somebody can be on it while others pass below; a rail only
// stops those whose body is at its height.

import { closestOnSegment, Grid, pointInPolygon, type P2 } from '../geo/geometry2d';

export type DeckKind = 'toll' | 'street' | 'bus' | 'foot';
type Box = [number, number, number, number];
export interface Deck {
  ring: P2[];
  /** Along its middle, with the height of its top at both ends. */
  a: P2;
  b: P2;
  ha: number;
  hb: number;
  thick: number;
  kind: DeckKind;
  layer: number;
  box: Box;
}
export interface Rail {
  a: P2;
  b: P2;
  /** Its foot and its top at both ends. */
  lo: [number, number];
  hi: [number, number];
  layer: number;
  box: Box;
}

/** Feet and wheels go up this much without a jump: ramps, stairs. */
export const STEP_UP = 0.5;
/** Room a person needs above the feet. */
const HEAD = 1.6;
/** Half the thickness of a rail or wall. */
const HALF = 0.1;
/** Two things further apart in height than this have nothing to do with each other. */
export const LEVEL = 2.4;
export const sameLevel = (a: { y?: number }, b: { y?: number }): boolean => Math.abs((a.y ?? 0) - (b.y ?? 0)) < LEVEL;

const slope = (d: Deck, x: number, z: number): number => {
  const ux = d.b.x - d.a.x, uz = d.b.z - d.a.z;
  return ((x - d.a.x) * ux + (z - d.a.z) * uz) / (ux * ux + uz * uz || 1);
};
const topOf = (d: Deck, x: number, z: number): number => d.ha + (d.hb - d.ha) * Math.max(0, Math.min(1, slope(d, x, z)));

export class Decks {
  private grid = new Grid<Deck>(12);
  private all: Deck[] = [];
  private railGrid = new Grid<Rail>(12);
  private rails: Rail[] = [];

  add(ring: P2[], a: P2, b: P2, ha: number, hb: number, thick: number, kind: DeckKind, layer: number): void {
    const xs = ring.map((p) => p.x), zs = ring.map((p) => p.z);
    const d: Deck = { ring, a: { x: a.x, z: a.z }, b: { x: b.x, z: b.z }, ha, hb, thick, kind, layer, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
    this.all.push(d);
    this.grid.insert(d, ...d.box);
  }

  rail(a: P2, b: P2, lo: [number, number], hi: [number, number], layer: number): void {
    const r: Rail = { a: { x: a.x, z: a.z }, b: { x: b.x, z: b.z }, lo, hi, layer, box: [Math.min(a.x, b.x) - HALF, Math.min(a.z, b.z) - HALF, Math.max(a.x, b.x) + HALF, Math.max(a.z, b.z) + HALF] };
    this.rails.push(r);
    this.railGrid.insert(r, ...r.box);
  }

  drop(layer: number): void {
    if (this.all.some((d) => d.layer === layer)) {
      this.all = this.all.filter((d) => d.layer !== layer);
      this.grid = new Grid(12);
      for (const d of this.all) this.grid.insert(d, ...d.box);
    }
    if (this.rails.some((r) => r.layer === layer)) {
      this.rails = this.rails.filter((r) => r.layer !== layer);
      this.railGrid = new Grid(12);
      for (const r of this.rails) this.railGrid.insert(r, ...r.box);
    }
  }

  /** The deck under feet at `feet`, or a step up from there: the highest there is. */
  at(x: number, z: number, feet: number): { h: number; kind: DeckKind } | null {
    let best: { h: number; kind: DeckKind } | null = null;
    for (const d of this.grid.query(x, z, x, z)) {
      if (x < d.box[0] || x > d.box[2] || z < d.box[1] || z > d.box[3] || !pointInPolygon({ x, z }, d.ring)) continue;
      const h = topOf(d, x, z);
      if (h <= feet + STEP_UP && (!best || h > best.h)) best = { h, kind: d.kind };
    }
    return best;
  }
  heightAt(x: number, z: number, feet: number): number | null {
    return this.at(x, z, feet)?.h ?? null;
  }
  /** On (not above or below) a deck of one of these kinds. */
  on(x: number, z: number, feet: number, kinds: readonly DeckKind[]): boolean {
    return this.grid.some(x, z, x, z, (d) => kinds.includes(d.kind) && Math.abs(topOf(d, x, z) - feet) < 0.9 && pointInPolygon({ x, z }, d.ring));
  }

  private stops(r: Rail, x: number, z: number, reach: number, feet: number, over = feet): { x: number; z: number; d: number; top: number } | null {
    const c = closestOnSegment(x, z, r.a.x, r.a.z, r.b.x, r.b.z);
    if (c.d >= reach) return null;
    const l = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z) || 1, t = Math.hypot(c.x - r.a.x, c.z - r.a.z) / l;
    const lo = r.lo[0] + (r.lo[1] - r.lo[0]) * t, top = r.hi[0] + (r.hi[1] - r.hi[0]) * t;
    return top > over + 0.06 && lo < feet + HEAD ? { ...c, top } : null;
  }

  /** Off every rail at the height of whoever stands at `feet`; true if there was one. */
  push(p: P2, r: number, feet: number, over = feet): boolean {
    let hit = false;
    for (const w of this.railGrid.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
      const c = this.stops(w, p.x, p.z, r + HALF - 1e-6, feet, over);
      if (!c) continue;
      const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
      const [nx, nz] = c.d > 1e-4 ? [(p.x - c.x) / c.d, (p.z - c.z) / c.d] : [(w.b.z - w.a.z) / l, -(w.b.x - w.a.x) / l];
      p.x = c.x + nx * (r + HALF);
      p.z = c.z + nz * (r + HALF);
      hit = true;
    }
    return hit;
  }

  blocked(x: number, z: number, r: number, feet: number): boolean {
    return this.railGrid.some(x - r, z - r, x + r, z + r, (w) => !!this.stops(w, x, z, r + HALF, feet))
      // No headroom: under the low end of a ramp or a flight of stairs.
      || this.grid.some(x, z, x, z, (d) => { const h = topOf(d, x, z); return h > feet + STEP_UP && h - d.thick < feet + HEAD && pointInPolygon({ x, z }, d.ring); });
  }

  /** The top of a rail under a circle whose feet are already above it (0: none). */
  railTop(x: number, z: number, r: number, feet: number): number {
    let top = 0;
    for (const w of this.railGrid.query(x - r, z - r, x + r, z + r)) {
      const c = this.stops(w, x, z, HALF + r * 0.45, -1);
      if (c && c.top > top && c.top <= feet + 0.06) top = c.top;
    }
    return top;
  }

  /** How much (0..1) of the way from a to b is free of decks and of the walls along them. */
  raycast(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
    let best = 1;
    const box: Box = [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)], dx = b.x - a.x, dz = b.z - a.z;
    for (const d of this.grid.query(...box)) {
      const flat = (p: { x: number; z: number }) => d.ha + (d.hb - d.ha) * slope(d, p.x, p.z), over = a.y >= flat(a), off = over ? 0 : d.thick;
      const s = a.y - flat(a) + off, e = b.y - flat(b) + off;
      if (s * e >= 0) continue;
      const t = s / (s - e);
      if (t < best && pointInPolygon({ x: a.x + dx * t, z: a.z + dz * t }, d.ring)) best = t;
    }
    for (const r of this.railGrid.query(...box)) {
      const ex = r.b.x - r.a.x, ez = r.b.z - r.a.z, den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((r.a.x - a.x) * ez - (r.a.z - a.z) * ex) / den, u = ((r.a.x - a.x) * dz - (r.a.z - a.z) * dx) / den, y = a.y + (b.y - a.y) * t;
      if (t > 0 && t < best && u >= 0 && u <= 1 && y < r.hi[0] + (r.hi[1] - r.hi[0]) * u && y > r.lo[0] + (r.lo[1] - r.lo[0]) * u) best = t;
    }
    return best;
  }
}

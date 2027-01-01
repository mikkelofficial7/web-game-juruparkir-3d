// What is solid of buildings beyond their outlines: the walls, columns, porches and fences
// that are drawn outside them, and the tops of roofs. world/Shell works both out from the
// finished drawing, so they are where one sees them, whatever the level of detail on screen.

import { closestOnSegment, Grid, type P2 } from '../geo/geometry2d';

/** A stretch of drawn wall from a to b, from `lo` to `hi` metres high. */
export interface Shell { a: P2; b: P2; lo: number; hi: number; layer: number }

/** From the feet to the top of the head (m). */
const BODY = 1.7;
/** Roof heights are kept per cell of this size (m), in blocks of so many cells square. */
const CELL = 0.5, N = 16;
/** One step of height in a cell (m). */
const UNIT = 0.05;

/** Whether the straight ways a-b and p-q cross. */
export function crosses(a: P2, b: P2, p: P2, q: P2): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, ex = q.x - p.x, ez = q.z - p.z, den = dx * ez - dz * ex;
  if (Math.abs(den) < 1e-12) return false;
  const t = ((p.x - a.x) * ez - (p.z - a.z) * ex) / den, u = ((p.x - a.x) * dz - (p.z - a.z) * dx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

export class Shells {
  private all: Shell[] = [];
  private grid = new Grid<Shell>(4);
  private roofs = new Map<number, Array<{ layer: number; cells: Uint16Array }>>();

  add(a: P2, b: P2, lo: number, hi: number, layer: number): void {
    const s = { a, b, lo, hi, layer };
    this.all.push(s);
    this.put(s);
  }
  private put(s: Shell): void {
    this.grid.insert(s, Math.min(s.a.x, s.b.x), Math.min(s.a.z, s.b.z), Math.max(s.a.x, s.b.x), Math.max(s.a.z, s.b.z));
  }
  get size(): number {
    return this.all.length;
  }

  drop(layer: number): void {
    const left = this.all.filter((s) => s.layer !== layer);
    if (left.length !== this.all.length) {
      this.all = left;
      this.grid = new Grid<Shell>(4);
      for (const s of left) this.put(s);
    }
    for (const [k, l] of this.roofs) {
      const rest = l.filter((b) => b.layer !== layer);
      if (!rest.length) this.roofs.delete(k);
      else if (rest.length < l.length) this.roofs.set(k, rest);
    }
  }

  private static stops(s: Shell, feet: number): boolean {
    return s.hi > feet + 0.06 && s.lo < feet + BODY;
  }
  blocked(x: number, z: number, r: number, feet: number): boolean {
    return this.grid.some(x - r, z - r, x + r, z + r, (s) => {
      if (!Shells.stops(s, feet)) return false;
      const ux = s.b.x - s.a.x, uz = s.b.z - s.a.z, l = ux * ux + uz * uz;
      const t = l ? Math.max(0, Math.min(1, ((x - s.a.x) * ux + (z - s.a.z) * uz) / l)) : 0;
      return (s.a.x + ux * t - x) ** 2 + (s.a.z + uz * t - z) ** 2 < r * r;
    });
  }
  /** Push a circle off them; true when it touched one. */
  push(p: P2, r: number, feet: number): boolean {
    let hit = false;
    for (const s of this.grid.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
      if (!Shells.stops(s, feet)) continue;
      const h = closestOnSegment(p.x, p.z, s.a.x, s.a.z, s.b.x, s.b.z);
      if (h.d >= r - 1e-6) continue;
      const l = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) || 1;
      const [nx, nz] = h.d > 1e-4 ? [(p.x - h.x) / h.d, (p.z - h.z) / h.d] : [(s.b.z - s.a.z) / l, -(s.b.x - s.a.x) / l];
      p.x = h.x + nx * r;
      p.z = h.z + nz * r;
      hit = true;
    }
    return hit;
  }
  /** Whether a step from a to b leads through one. */
  between(a: P2, b: P2, feet: number): boolean {
    return this.grid.some(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), (s) => Shells.stops(s, feet) && crosses(a, b, s.a, s.b));
  }

  private static key(i: number, j: number): number {
    return (i + 32768) * 65536 + (j + 32768);
  }
  /** A piece of roof (or of anything else one may come down on): a triangle, x, y, z of each corner. */
  addRoof(a: readonly number[], b: readonly number[], c: readonly number[], layer: number): void {
    const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(den) < 1e-6) return;
    // The cells whose middle lies within its box: for most small pieces there are none.
    const i0 = Math.ceil(Math.min(a[0], b[0], c[0]) / CELL - 0.5), i1 = Math.floor(Math.max(a[0], b[0], c[0]) / CELL - 0.5);
    const j0 = Math.ceil(Math.min(a[2], b[2], c[2]) / CELL - 0.5), j1 = Math.floor(Math.max(a[2], b[2], c[2]) / CELL - 0.5);
    const ux = (b[2] - c[2]) / den, uz = (c[0] - b[0]) / den, vx = (c[2] - a[2]) / den, vz = (a[0] - c[0]) / den;
    let cells: Uint16Array | null = null, bi = NaN, bj = NaN;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = (i + 0.5) * CELL - c[0], z = (j + 0.5) * CELL - c[2], u = ux * x + uz * z, v = vx * x + vz * z, w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const pi = Math.floor(i / N), pj = Math.floor(j / N);
      if (!cells || pi !== bi || pj !== bj) cells = this.block((bi = pi), (bj = pj), layer);
      const y = Math.min(65535, Math.round((u * a[1] + v * b[1] + w * c[1]) / UNIT)), at = (i - bi * N) * N + (j - bj * N);
      if (y > cells[at]) cells[at] = y;
    }
  }
  private block(i: number, j: number, layer: number): Uint16Array {
    const k = Shells.key(i, j);
    let l = this.roofs.get(k);
    if (!l) this.roofs.set(k, (l = []));
    let b = l.find((o) => o.layer === layer);
    if (!b) l.push((b = { layer, cells: new Uint16Array(N * N) }));
    return b.cells;
  }
  /** The top of the roofs at a point, 0 where there is none. */
  roofAt(x: number, z: number): number {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), bi = Math.floor(i / N), bj = Math.floor(j / N);
    let top = 0;
    for (const b of this.roofs.get(Shells.key(bi, bj)) ?? []) top = Math.max(top, b.cells[(i - bi * N) * N + (j - bj * N)]);
    return top * UNIT;
  }
}

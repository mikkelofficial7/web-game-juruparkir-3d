// The coastline: which ground is land and which is sea, in the lot frame.

import { clipToRect, closestOnSegment, corners2d, Grid, pointInPolygon, signedArea, type P2 } from './geometry2d';

const CELL = 60;
/** A stretch of shore; at both ends the way inland (see corners2d). */
type Edge = { a: P2; b: P2; inA: P2; inB: P2 };

/** The part of an outline on the inner side of the line a to b. */
function cut(r: readonly P2[], a: P2, b: P2): P2[] {
  const side = (p: P2) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
  return r.flatMap((p, i) => {
    const q = r[(i + 1) % r.length], f = side(p), g = side(q), t = f / (f - g);
    const at = { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
    return f >= 0 ? (g >= 0 ? [p] : [p, at]) : g >= 0 ? [at] : [];
  });
}

export class Coast {
  private edges = new Grid<Edge>(CELL);
  /** Whether a square without any shore in it is land. */
  private whole = new Map<string, boolean>();

  /** `land`: outlines of the mainland and the islands. */
  constructor(readonly land: readonly P2[][]) {
    for (const r of land) {
      const way = signedArea(r as P2[]) > 0 ? -1 : 1, inland = corners2d(r, true).map((n) => ({ x: n.x * way, z: n.z * way }));
      r.forEach((a, i) => {
        const j = (i + 1) % r.length, b = r[j];
        if (Math.hypot(b.x - a.x, b.z - a.z) > 20000) return; // where the mainland is closed far inland
        this.edges.insert({ a, b, inA: inland[i], inB: inland[j] }, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z));
      });
    }
  }

  private inside(p: P2): boolean {
    return this.land.some((r) => pointInPolygon(p, r));
  }

  isLand(x: number, z: number): boolean {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    const [x0, z0] = [i * CELL, j * CELL];
    if (this.shoreIn(x0, z0, x0 + CELL, z0 + CELL)) return this.inside({ x, z });
    const k = `${i},${j}`;
    let l = this.whole.get(k);
    if (l === undefined) this.whole.set(k, (l = this.inside({ x: x0 + CELL / 2, z: z0 + CELL / 2 })));
    return l;
  }

  /** Whether there may be a stretch of shore in a box. */
  shoreIn(x0: number, z0: number, x1: number, z1: number): boolean {
    return this.edges.some(x0, z0, x1, z1, () => true);
  }

  /** The stretches of shore that may run through a box. */
  edgesIn(x0: number, z0: number, x1: number, z1: number): Iterable<Readonly<Edge>> {
    return this.edges.query(x0, z0, x1, z1);
  }

  /** The nearest point of the shore, within 2 km or so. */
  shore(x: number, z: number): { x: number; z: number; d: number } | null {
    for (const reach of [80, 400, 2200]) {
      let best: { x: number; z: number; d: number } | null = null;
      for (const e of this.edges.query(x - reach, z - reach, x + reach, z + reach)) {
        const h = closestOnSegment(x, z, e.a.x, e.a.z, e.b.x, e.b.z);
        if (!best || h.d < best.d) best = h;
      }
      if (best && best.d <= reach) return best;
    }
    return null;
  }

  /** The dry part of an area, given as triangles of its outline; null when no shore runs through it. */
  dry(tris: ReadonlyArray<readonly [P2, P2, P2]>): P2[][] | null {
    const all = tris.flat(), xs = all.map((p) => p.x), zs = all.map((p) => p.z);
    const b = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const;
    if (!this.shoreIn(...b)) return this.isLand(xs[0], zs[0]) ? null : [];
    const land = this.land.map((r) => clipToRect(r as P2[], ...b)).filter((r) => r.length > 2);
    return tris.flatMap(([p, q, r]) => {
      const turn = (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x) < 0 ? [p, r, q] : [p, q, r];
      return land.map((l) => turn.reduce<P2[]>((o, a, i) => cut(o, a, turn[(i + 1) % 3]), l)).filter((l) => l.length > 2);
    });
  }

  /** The land inside a square, cut at its sides; null when it is land all over. */
  landIn(x: number, z: number, half: number): P2[][] | null {
    if (!this.shoreIn(x - half, z - half, x + half, z + half)) return this.isLand(x, z) ? null : [];
    return this.land.map((r) => clipToRect(r as P2[], x - half, z - half, x + half, z + half)).filter((r) => r.length > 2);
  }
}

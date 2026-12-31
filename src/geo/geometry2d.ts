// Pure 2D geometry helpers on the ground plane (x, z). No rendering, no game state.

export interface P2 {
  x: number;
  z: number;
}
/** A line people walk; one that leads up onto a footbridge or a big road has the height at each point. */
export type WalkLine = Array<P2 & { y?: number }> & { /** Along the side of a toll road, ramp or flyover. */ road?: true };
/** Height of a spot, for whatever has one. */
export const yOf = (p: P2 & { y?: number }): number => p.y ?? 0;

export const p2 = (x: number, z: number): P2 => ({ x, z });
export const dist = (a: P2, b: P2): number => Math.hypot(a.x - b.x, a.z - b.z);

export function polylineLength(pts: P2[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

/** Signed area; positive when the ring runs from +x toward +z. */
export function signedArea(r: P2[]): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].z - r[i].x * r[j].z;
  return a / 2;
}

export function centroid(r: P2[]): P2 {
  let x = 0;
  let z = 0;
  for (const p of r) {
    x += p.x;
    z += p.z;
  }
  return { x: x / r.length, z: z / r.length };
}

export function pointInPolygon(p: P2, r: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i];
    const b = r[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export interface SegHit {
  d: number; // distance to the segment
  t: number; // 0..1 parameter of the closest point
  x: number;
  z: number;
}

export function closestOnSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): SegHit {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  const x = ax + dx * t;
  const z = az + dz * t;
  return { d: Math.hypot(px - x, pz - z), t, x, z };
}

export function segmentsIntersect(a: P2, b: P2, c: P2, d: P2): boolean {
  const o = (p: P2, q: P2, r: P2) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

export function polygonsOverlap(a: P2[], b: P2[]): boolean {
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segmentsIntersect(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
    }
  }
  return pointInPolygon(a[0], b) || pointInPolygon(b[0], a);
}

/** Sutherland–Hodgman against an axis-aligned rectangle. */
export function clipToRect(r: P2[], x0: number, z0: number, x1: number, z1: number): P2[] {
  const planes: Array<[(p: P2) => number]> = [[(p) => p.x - x0], [(p) => x1 - p.x], [(p) => p.z - z0], [(p) => z1 - p.z]];
  let out = r;
  for (const [f] of planes) {
    const src = out;
    out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i];
      const b = src[(i + 1) % src.length];
      const fa = f(a);
      const fb = f(b);
      if (fa >= 0) out.push(a);
      if (fa >= 0 !== fb >= 0) {
        const t = fa / (fa - fb);
        out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      }
    }
    if (!out.length) return out;
  }
  return out;
}

/** At each corner of a line or outline, the way to its side (right of its direction, seen with z down) such that strips along its sides meet. */
export function corners2d(pts: readonly P2[], closed: boolean): P2[] {
  const n = pts.length, side = (i: number): P2 | null => {
    if (!closed && (i < 0 || i >= n - 1)) return null;
    const a = pts[(i + n) % n], b = pts[(i + 1 + n) % n], l = Math.hypot(b.x - a.x, b.z - a.z);
    return l > 1e-6 ? { x: (b.z - a.z) / l, z: -(b.x - a.x) / l } : null;
  };
  return pts.map((_, i) => {
    const p = side(i - 1) ?? side(i) ?? { x: 0, z: 0 }, q = side(i) ?? p;
    const x = p.x + q.x, z = p.z + q.z, k = 2 / Math.max(0.6, x * x + z * z); // a sharp corner is not drawn out for ever
    return { x: x * k, z: z * k };
  });
}

/** Drop duplicate and near-collinear vertices so facades aren't split into slivers. */
export function simplifyRing(ring: P2[], minEdge = 0.35, maxDeviation = 0.12): P2[] {
  let r = ring.slice();
  if (r.length > 1 && dist(r[0], r[r.length - 1]) < 0.01) r.pop();
  let changed = true;
  while (changed && r.length > 3) {
    changed = false;
    for (let i = 0; i < r.length && r.length > 3; i++) {
      const a = r[(i + r.length - 1) % r.length];
      const b = r[i];
      const c = r[(i + 1) % r.length];
      if (dist(a, b) < minEdge || closestOnSegment(b.x, b.z, a.x, a.z, c.x, c.z).d < maxDeviation) {
        r = r.filter((_, k) => k !== i);
        changed = true;
      }
    }
  }
  return r;
}

export interface OrientedBox {
  cx: number;
  cz: number;
  ux: number; // unit vector of the long axis
  uz: number;
  hl: number; // half length (long axis)
  hw: number; // half width
}

/** Minimum-area oriented box, trying every edge direction. */
export function minAreaBox(r: P2[]): OrientedBox {
  let best: OrientedBox | null = null;
  let bestA = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i];
    const b = r[(i + 1) % r.length];
    const l = dist(a, b);
    if (l < 0.2) continue;
    const ux = (b.x - a.x) / l;
    const uz = (b.z - a.z) / l;
    let u0 = Infinity;
    let u1 = -Infinity;
    let v0 = Infinity;
    let v1 = -Infinity;
    for (const p of r) {
      const u = p.x * ux + p.z * uz;
      const v = -p.x * uz + p.z * ux;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < bestA) {
      bestA = area;
      const cu = (u0 + u1) / 2;
      const cv = (v0 + v1) / 2;
      const cx = cu * ux - cv * uz;
      const cz = cu * uz + cv * ux;
      best =
        u1 - u0 >= v1 - v0
          ? { cx, cz, ux, uz, hl: (u1 - u0) / 2, hw: (v1 - v0) / 2 }
          : { cx, cz, ux: -uz, uz: ux, hl: (v1 - v0) / 2, hw: (u1 - u0) / 2 };
    }
  }
  return best ?? { cx: r[0].x, cz: r[0].z, ux: 1, uz: 0, hl: 0.1, hw: 0.1 };
}

/** Uniform hash grid of items indexed by their bounding boxes. */
export class Grid<T> {
  private cells = new Map<number, T[]>();
  constructor(readonly size = 12) {}

  private key(i: number, j: number): number {
    return (i + 4096) * 8192 + (j + 4096);
  }

  insert(item: T, x0: number, z0: number, x1: number, z1: number): void {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++) {
      for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
        const k = this.key(i, j);
        const c = this.cells.get(k);
        if (c) c.push(item);
        else this.cells.set(k, [item]);
      }
    }
  }

  /** Whether `f` holds for anything near this box. Makes no garbage; may ask about the same item twice. */
  some(x0: number, z0: number, x1: number, z1: number, f: (item: T) => boolean): boolean {
    const i1 = Math.floor(x1 / this.size), j1 = Math.floor(z1 / this.size);
    for (let i = Math.floor(x0 / this.size); i <= i1; i++) {
      for (let j = Math.floor(z0 / this.size); j <= j1; j++) {
        const c = this.cells.get(this.key(i, j));
        if (c) for (let k = 0; k < c.length; k++) if (f(c[k])) return true;
      }
    }
    return false;
  }

  query(x0: number, z0: number, x1: number, z1: number, out: Set<T> = new Set()): Set<T> {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++) {
      for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
        const c = this.cells.get(this.key(i, j));
        if (c) for (const it of c) out.add(it);
      }
    }
    return out;
  }
}

/** Small deterministic RNG so the same place always looks the same. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

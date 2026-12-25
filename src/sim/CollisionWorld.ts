// Static collision: building footprints, walls and round props in a grid.
// Used by the player, pedestrians and the camera boom.

import { closestOnSegment, Grid, pointInPolygon, type P2 } from '../geo/geometry2d';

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
}

/** Anything at most this tall can be stood on (with a jump). */
export const STEP_TOP = 0.7;

export class CollisionWorld {
  private solids = new Grid<Solid>(12);
  private posts = new Grid<Post>(12);
  private allSolids: Solid[] = [];
  private allPosts: Post[] = [];
  /** Everything added is tagged with this, so a map tile can be taken out again. */
  layer = 0;

  /** Remove everything added under one layer. */
  drop(layer: number): void {
    this.allSolids = this.allSolids.filter((s) => s.layer !== layer);
    this.allPosts = this.allPosts.filter((p) => p.layer !== layer);
    this.solids = new Grid<Solid>(12);
    this.posts = new Grid<Post>(12);
    for (const s of this.allSolids) this.solids.insert(s, ...s.box);
    for (const p of this.allPosts) this.posts.insert(p, p.x - p.r - 1, p.z - p.r - 1, p.x + p.r + 1, p.z + p.r + 1);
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
  addPost(x: number, z: number, r: number, height = 9): void {
    const p: Post = { x, z, r, height, layer: this.layer };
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

  /** Push a circle out of everything it touches, except what its feet are above. */
  resolve(p: P2, r: number, feet = 0): void {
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
        if (under(c.height)) continue;
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const d = Math.hypot(dx, dz) || 1e-4;
        if (d >= r + c.r) continue;
        p.x = c.x + (dx / d) * (r + c.r);
        p.z = c.z + (dz / d) * (r + c.r);
        hit = true;
      }
      if (!hit) return;
    }
  }

  blocked(x: number, z: number, r: number): boolean {
    const p = { x, z };
    for (const s of this.solids.query(x - r, z - r, x + r, z + r)) {
      if (pointInPolygon(p, s.ring)) return true;
      for (let i = 0; i < s.ring.length; i++) {
        const a = s.ring[i];
        const b = s.ring[(i + 1) % s.ring.length];
        if (closestOnSegment(x, z, a.x, a.z, b.x, b.z).d < r) return true;
      }
    }
    for (const c of this.posts.query(x - r, z - r, x + r, z + r)) if (Math.hypot(x - c.x, z - c.z) < r + c.r) return true;
    return false;
  }

  /** Fraction 0..1 of the ray from a to b that is free of taller solids. */
  raycast(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
    let best = 1;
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

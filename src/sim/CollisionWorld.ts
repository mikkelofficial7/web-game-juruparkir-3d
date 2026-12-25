// Static collision: building footprints, walls and round props in a grid.
// Used by the player, pedestrians and the camera boom.

import { closestOnSegment, Grid, pointInPolygon, type P2 } from '../geo/geometry2d';

interface Solid {
  ring: P2[];
  height: number;
}
interface Post {
  x: number;
  z: number;
  r: number;
}

export class CollisionWorld {
  private solids = new Grid<Solid>(12);
  private posts = new Grid<Post>(12);

  addPolygon(ring: P2[], height: number): void {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      z0 = Math.min(z0, p.z);
      z1 = Math.max(z1, p.z);
    }
    this.solids.insert({ ring, height }, x0 - 1, z0 - 1, x1 + 1, z1 + 1);
  }

  addRect(x0: number, z0: number, x1: number, z1: number, height: number): void {
    this.addPolygon([{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], height);
  }

  addPost(x: number, z: number, r: number): void {
    this.posts.insert({ x, z, r }, x - r - 1, z - r - 1, x + r + 1, z + r + 1);
  }

  /** Push a circle out of everything it touches. */
  resolve(p: P2, r: number): void {
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const s of this.solids.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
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

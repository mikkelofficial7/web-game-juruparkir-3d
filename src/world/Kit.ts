// A free-standing thing and its own axes: x to the right and z toward someone
// standing in front of it. Used for the filling station and hospital grounds.

import { MeshBatch, rgb, type RGB } from './MeshBatch';
import { placeUV, type PlaceKey } from './PlaceArt';

type V3 = [number, number, number];
export type Point = { x: number; z: number };

export class Kit {
  private s: number;
  private c: number;
  constructor(readonly x: number, readonly z: number, readonly yaw: number, readonly y = 0) {
    this.s = Math.sin(yaw);
    this.c = Math.cos(yaw);
  }
  at(x: number, y: number, z: number): V3 {
    return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c];
  }
  spot(x: number, z: number): Point {
    const p = this.at(x, 0, z);
    return { x: p[0], z: p[2] };
  }
  /** Whether a spot lies within `hx` and `hz` of the middle. */
  covers(x: number, z: number, hx: number, hz: number): boolean {
    const [a, b] = [x - this.x, z - this.z];
    return Math.abs(a * this.c - b * this.s) < hx && Math.abs(a * this.s + b * this.c) < hz;
  }
  /** Another kit standing in this one, turned by `turn`. */
  put(x: number, z: number, turn = 0, y = 0): Kit {
    const p = this.at(x, y, z);
    return new Kit(p[0], p[2], this.yaw + turn, p[1]);
  }
  /** Box from corner to corner. */
  box(b: MeshBatch, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: number | RGB): void {
    const p = this.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    b.box(p[0], p[1], p[2], x1 - x0, y1 - y0, z1 - z0, typeof col === 'number' ? rgb(col) : col, this.yaw, { bottom: true });
  }
  tube(b: MeshBatch, from: V3, to: V3, r: number, col: number, seg = 8, r2 = r, caps = false): void {
    b.tube(this.at(...from), this.at(...to), r, r2, seg, rgb(col), caps);
  }
  /** A flat panel facing front. */
  panel(b: MeshBatch, x0: number, x1: number, y0: number, y1: number, z: number, col: number | RGB = 0xffffff, uv?: number[], mark?: number): void {
    b.quad(this.at(x0, y0, z), this.at(x1, y0, z), this.at(x1, y1, z), this.at(x0, y1, z), typeof col === 'number' ? rgb(col) : col, uv, undefined, mark);
  }
  sign(b: MeshBatch, key: PlaceKey, x0: number, x1: number, y0: number, y1: number, z: number): void {
    this.panel(b, x0, x1, y0, y1, z, [1, 1, 1], placeUV(key));
  }
  /** Hanging or looping hose through these points. */
  hose(b: MeshBatch, pts: V3[], r: number, col: number, steps = 5): void {
    let last = pts[0];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [p0, p1, p2, p3] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const q = [0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t)) as V3;
        this.tube(b, last, q, r, col, 5);
        last = q;
      }
    }
  }
  /** Outline of a rectangle with round corners, anticlockwise from above. */
  round(hx: number, hz: number, r: number, per = 5): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    for (const [cx, cz, a] of [[hx - r, hz - r, 0], [hx - r, r - hz, 1], [r - hx, r - hz, 2], [r - hx, hz - r, 3]]) {
      for (let i = 0; i <= per; i++) {
        const t = ((a + i / per) * Math.PI) / 2;
        out.push([cx + Math.sin(t) * r, cz + Math.cos(t) * r]);
      }
    }
    return out;
  }
  /** A slab of that outline; its edge may change colour from stretch to stretch. */
  slab(b: MeshBatch, o: Array<[number, number]>, y0: number, y1: number, side: number, top: number | null, under: number | null = null): void {
    const c = this.at(0, y1, 0), d = this.at(0, y0, 0);
    b.loft([o.map(([x, z]) => this.at(x, y0, z)), o.map(([x, z]) => this.at(x, y1, z))], rgb(side));
    o.forEach(([x, z], i) => {
      const [p, q] = o[(i + 1) % o.length];
      if (top !== null) b.triangle(this.at(x, y1, z), this.at(p, y1, q), c, rgb(top));
      if (under !== null) b.triangle(this.at(p, y0, q), this.at(x, y0, z), d, rgb(under));
    });
  }
  /** Kerb stones round a planter or island, in two colours turn about. */
  kerb(b: MeshBatch, hx: number, hz: number, r: number, h: number, colours: [number, number], stone = 0.55): void {
    const o = this.round(hx, hz, r, 6);
    let run = 0;
    o.forEach(([x0, z0], i) => {
      const [x1, z1] = o[(i + 1) % o.length], l = Math.hypot(x1 - x0, z1 - z0);
      if (l < 1e-4) return;
      for (let d = 0; d < l - 1e-6;) {
        const e = Math.min(l, d + stone - (run % stone) + 1e-9);
        const at = (t: number, y: number, k: number): V3 => this.at((x0 + ((x1 - x0) * t) / l) * k, y, (z0 + ((z1 - z0) * t) / l) * k);
        const col = rgb(colours[Math.floor(run / stone + 1e-6) % 2]), inner = 1 - 0.16 / Math.min(hx, hz);
        b.quad(at(d, 0, 1), at(e, 0, 1), at(e, h, 0.995), at(d, h, 0.995), col);
        b.quad(at(d, h, 0.995), at(e, h, 0.995), at(e, h, inner), at(d, h, inner), col);
        run += e - d;
        d = e;
      }
    });
  }
}

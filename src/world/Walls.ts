// What every kind of building is made with: the frame of one wall, and a hipped roof.

import { dist, type OrientedBox, type P2 } from '../geo/geometry2d';
import type { Building } from '../geo/types';
import type { MaterialKey } from './Materials';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import type { PropField, PropKey } from './Props';
import type { StreetIndex } from './RoadBuilder';

/** Stand a prop by a building; `radius` makes it solid. */
export type Place = (key: PropKey, x: number, z: number, radius: number, o: Parameters<PropField['add']>[3]) => void;
export type Batches = (key: MaterialKey, detail?: boolean) => MeshBatch;
type V3 = [number, number, number];

/** One wall of a footprint with its own (u along, y up, o outward) frame. */
export interface Wall {
  a: P2;
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  len: number;
  front: boolean;
  exposed: boolean;
  gap: number; // open ground between the wall and the street
}

export class WallPen {
  readonly yaw: number;
  constructor(readonly w: Wall) {
    this.yaw = Math.atan2(w.nx, w.nz);
  }
  at(u: number, y: number, o: number): V3 {
    const { a, dx, dz, nx, nz } = this.w;
    return [a.x + dx * u + nx * o, y, a.z + dz * u + nz * o];
  }
  /** Rectangle on the wall, seen from outside; UV (0,0) is bottom-left. */
  panel(b: MeshBatch, u0: number, u1: number, y0: number, y1: number, o: number, c: RGB, uv = [0, 0, 1, 0, 1, 1, 0, 1], top?: RGB, mark?: number, markTop?: number): void {
    b.quad(this.at(u1, y0, o), this.at(u0, y0, o), this.at(u0, y1, o), this.at(u1, y1, o), c, uv, top, mark, markTop);
  }
  box(b: MeshBatch, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: RGB): void {
    const p = this.at((u0 + u1) / 2, (y0 + y1) / 2, (o0 + o1) / 2);
    b.box(p[0], p[1], p[2], u1 - u0, y1 - y0, o1 - o0, c, this.yaw, { bottom: true });
  }
}

export function makeWall(a: P2, c: P2, b: Building, index: StreetIndex): Wall {
  const len = dist(a, c) || 1e-3;
  const dx = (c.x - a.x) / len;
  const dz = (c.z - a.z) / len;
  const nx = dz;
  const nz = -dx;
  const mx = (a.x + c.x) / 2;
  const mz = (a.z + c.z) / 2;
  const exposed = !index.buildingAt(mx + nx * 0.7, mz + nz * 0.7, b);
  let gap = 60;
  if (exposed) {
    for (let d = 1; d < 40; d += 1.5) {
      const x = mx + nx * d;
      const z = mz + nz * d;
      if (d > 1 && index.buildingAt(x, z, b)) break;
      const r = index.nearestRoad(x, z, 0.8);
      if (r && r.edge < 0.8) {
        gap = d;
        break;
      }
    }
  }
  return { a, dx, dz, nx, nz, len, exposed, gap, front: exposed && len > 2.6 && gap < 14 };
}

export function hipRoof(box: OrientedBox, y: number, tiles: MeshBatch, trim: MeshBatch, col: RGB, pitch: number): void {
  const over = 0.55;
  const hl = box.hl + over;
  const hw = box.hw + over;
  const rise = Math.min(3.6, hw * pitch);
  const drop = 0.18;
  const P = (u: number, v: number, h: number): V3 => [box.cx + box.ux * u - box.uz * v, y + h, box.cz + box.uz * u + box.ux * v];
  const r = Math.max(0, hl - hw);
  const slope = Math.hypot(hw, rise + drop);
  const k = 0.42;
  const A = P(-hl, -hw, -drop), B = P(hl, -hw, -drop), C = P(hl, hw, -drop), D = P(-hl, hw, -drop);
  const R0 = P(-r, 0, rise), R1 = P(r, 0, rise);
  // Shallow top highlight, darker eaves: reads as weathered terracotta.
  const lo = shade(col, 0.82);
  const hi = shade(col, 1.12);
  tiles.quad(D, C, R1, R0, lo, [-hl * k, 0, hl * k, 0, r * k, slope * k, -r * k, slope * k], hi);
  tiles.quad(B, A, R0, R1, lo, [-hl * k, 0, hl * k, 0, r * k, slope * k, -r * k, slope * k], hi);
  tiles.triangle(C, B, R1, col, [-hw * k, 0, hw * k, 0, 0, slope * k]);
  tiles.triangle(A, D, R0, col, [-hw * k, 0, hw * k, 0, 0, slope * k]);
  // Soffit, fascia and ridge caps.
  trim.quad(A, B, C, D, rgb(0x8f8a80));
  for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]] as const) trim.tube(p, q, 0.06, 0.06, 4, rgb(0xe3ddd0));
  for (const [p, q] of [[R0, R1], [A, R0], [D, R0], [B, R1], [C, R1]] as const) tiles.tube(p, q, 0.09, 0.09, 5, shade(col, 0.9));
}

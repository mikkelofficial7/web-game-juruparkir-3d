// Geographic -> local metric coordinates.
//
// Local frame: x = east, z = south, in metres. The scale factors are the WGS84
// lengths of a degree at the origin's latitude; over the few hundred metres we
// load, the error against a true geodesic is well below a centimetre per 10 m.

import type { P2 } from './geometry2d';

export class Projection {
  private readonly mLat: number;
  private readonly mLon: number;

  constructor(
    readonly lat0: number,
    readonly lon0: number,
  ) {
    const f = (lat0 * Math.PI) / 180;
    this.mLat = 111132.92 - 559.82 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f) - 0.0023 * Math.cos(6 * f);
    this.mLon = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f) + 0.118 * Math.cos(5 * f);
  }

  toLocal(lat: number, lon: number): P2 {
    return { x: (lon - this.lon0) * this.mLon, z: -(lat - this.lat0) * this.mLat };
  }

  toGeo(p: P2): { lat: number; lon: number } {
    return { lat: this.lat0 - p.z / this.mLat, lon: this.lon0 + p.x / this.mLon };
  }
}

/** Rigid transform (rotation + translation) — distances are preserved exactly. */
export class RigidFrame {
  constructor(
    readonly ox: number,
    readonly oz: number,
    readonly ux: number, // unit vector that becomes +X
    readonly uz: number,
  ) {}

  apply(p: P2): P2 {
    const dx = p.x - this.ox;
    const dz = p.z - this.oz;
    return { x: dx * this.ux + dz * this.uz, z: -dx * this.uz + dz * this.ux };
  }
}

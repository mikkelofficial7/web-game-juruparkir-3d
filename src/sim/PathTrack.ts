// Arc-length parameterised rear-axle paths. A vehicle whose rear axle follows
// the path tangent is exactly a kinematic bicycle: steering = atan(L * curvature).

import { type P2 } from '../geo/geometry2d';
import { wrapAngle, type Pose } from './obb';

export class PathTrack {
  readonly length: number;
  private constructor(
    private readonly px: Float32Array,
    private readonly pz: Float32Array,
    private readonly ph: Float32Array, // unwrapped headings (direction of increasing s)
    private readonly ds: number,
  ) {
    this.length = (px.length - 1) * ds;
  }

  /** From poses at a uniform spacing. */
  static fromPoses(poses: Pose[], ds: number): PathTrack {
    const n = poses.length;
    const x = new Float32Array(n);
    const z = new Float32Array(n);
    const h = new Float32Array(n);
    poses.forEach((p, i) => {
      x[i] = p.x;
      z[i] = p.z;
      h[i] = i ? h[i - 1] + wrapAngle(p.h - h[i - 1]) : p.h;
    });
    return new PathTrack(x, z, h, ds);
  }

  static fromPolyline(pts: P2[], ds = 0.25, smooth = 3): PathTrack {
    const res: P2[] = [];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      let d = carry;
      while (d < l) {
        res.push({ x: a.x + ((b.x - a.x) * d) / l, z: a.z + ((b.z - a.z) * d) / l });
        d += ds;
      }
      carry = d - l;
    }
    if (res.length < 2) res.push({ ...pts[pts.length - 1] });
    const heads = res.map((_, i) => {
      const a = res[Math.max(0, i - 1)];
      const b = res[Math.min(res.length - 1, i + 1)];
      return Math.atan2(b.x - a.x, b.z - a.z);
    });
    for (let i = 1; i < heads.length; i++) heads[i] = heads[i - 1] + wrapAngle(heads[i] - heads[i - 1]);
    let h = heads;
    for (let k = 0; k < smooth; k++) h = h.map((v, i) => (h[Math.max(0, i - 1)] + 2 * v + h[Math.min(h.length - 1, i + 1)]) / 4);
    return PathTrack.fromPoses(res.map((p, i) => ({ ...p, h: h[i] })), ds);
  }

  at(s: number): Pose {
    const f = Math.max(0, Math.min(this.px.length - 1.0001, s / this.ds));
    const i = Math.floor(f);
    const t = f - i;
    return {
      x: this.px[i] + (this.px[i + 1] - this.px[i]) * t,
      z: this.pz[i] + (this.pz[i + 1] - this.pz[i]) * t,
      h: this.ph[i] + (this.ph[i + 1] - this.ph[i]) * t,
    };
  }

  curvature(s: number): number {
    const d = 0.6;
    const a = Math.max(0, s - d);
    const b = Math.min(this.length, s + d);
    return b > a ? (this.at(b).h - this.at(a).h) / (b - a) : 0;
  }

  /** Arc length of the closest sample to (x, z). */
  project(x: number, z: number, from = 0, to = this.length): number {
    let best = from;
    let bd = Infinity;
    for (let s = from; s <= to; s += this.ds) {
      const p = this.at(s);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    // Refine between samples along the local tangent.
    const p = this.at(best);
    const along = (x - p.x) * Math.sin(p.h) + (z - p.z) * Math.cos(p.h);
    return Math.max(from, Math.min(to, best + Math.max(-this.ds, Math.min(this.ds, along))));
  }
}

/** Round the corners of a polyline with circular fillets. */
export function filletPolyline(pts: P2[], radius: number): P2[] {
  const out: P2[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const l1 = Math.hypot(b.x - a.x, b.z - a.z);
    const l2 = Math.hypot(c.x - b.x, c.z - b.z);
    const h1 = Math.atan2(b.x - a.x, b.z - a.z);
    const turn = wrapAngle(Math.atan2(c.x - b.x, c.z - b.z) - h1);
    if (Math.abs(turn) < 0.02 || l1 < 1e-3 || l2 < 1e-3) {
      out.push(b);
      continue;
    }
    const cut = Math.min(radius * Math.tan(Math.abs(turn) / 2), l1 * 0.5, l2 * 0.5);
    const r = cut / Math.tan(Math.abs(turn) / 2);
    let x = b.x - Math.sin(h1) * cut;
    let z = b.z - Math.cos(h1) * cut;
    const n = Math.max(3, Math.ceil((r * Math.abs(turn)) / 0.25));
    out.push({ x, z });
    let h = h1;
    const step = turn / n;
    const chord = 2 * r * Math.sin(Math.abs(step) / 2);
    for (let k = 0; k < n; k++) {
      x += Math.sin(h + step / 2) * chord;
      z += Math.cos(h + step / 2) * chord;
      h += step;
      out.push({ x, z });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Integrate a sequence of constant-curvature arcs (k > 0 turns left). */
export function driveArcs(start: Pose, arcs: Array<{ len: number; k: number }>, dir: 1 | -1, ds = 0.1): Pose[] {
  const total = arcs.reduce((s, a) => s + a.len, 0);
  const n = Math.max(1, Math.round(total / ds));
  const out: Pose[] = [];
  for (let i = 0; i <= n; i++) {
    let left = (total * i) / n;
    let { x, z, h } = start;
    for (const a of arcs) {
      const l = Math.min(left, a.len);
      if (l <= 0) break;
      const turn = a.k * l * dir;
      if (Math.abs(a.k) < 1e-9) {
        x += Math.sin(h) * l * dir;
        z += Math.cos(h) * l * dir;
      } else {
        const chord = (2 * Math.sin(Math.abs(turn) / 2)) / Math.abs(a.k);
        x += Math.sin(h + turn / 2) * chord * dir;
        z += Math.cos(h + turn / 2) * chord * dir;
        h += turn;
      }
      left -= l;
    }
    out.push({ x, z, h });
  }
  return out;
}

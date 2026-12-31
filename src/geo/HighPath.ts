// The run of a big road as it is built and driven: one smooth line through the points of the map.

import { dist, type P2 } from './geometry2d';
import type { HighLine } from './Highways';

/** A point along a line: where, how high, the way on (u) and to its right (n), how far along, half the width. */
export interface Stop { x: number; z: number; h: number; ux: number; uz: number; nx: number; nz: number; s: number; hw: number }

/** The line in steps: at every bend of the map, and every `step` metres on the straight; rounded where it turns. */
export function stops(l: HighLine, step = 12): Stop[] {
  const n = l.pts.length, dir: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = l.pts[i - 1] ?? l.before ?? l.pts[i], b = l.pts[i + 1] ?? l.after ?? l.pts[i], p = l.pts[i];
    const la = dist(a, p) || 1, lb = dist(p, b) || 1;
    let x = (p.x - a.x) / la + (b.x - p.x) / lb, z = (p.z - a.z) / la + (b.z - p.z) / lb;
    const d = Math.hypot(x, z);
    if (d < 0.2) [x, z] = [(b.x - p.x) / lb || (p.x - a.x) / la, (b.z - p.z) / lb || (p.z - a.z) / la];
    const k = Math.hypot(x, z) || 1;
    dir.push({ x: x / k, z: z / k });
  }
  let total = 0;
  for (let i = 1; i < n; i++) total += dist(l.pts[i - 1], l.pts[i]);
  const half = (s: number) => {
    const [w0, w1] = l.wide, near = 18, w = l.width;
    return (s < near && s <= total / 2 ? w0 + (w - w0) * (s / Math.min(near, total / 2 || 1)) : total - s < near ? w1 + (w - w1) * ((total - s) / Math.min(near, total / 2 || 1)) : w) / 2;
  };
  const out: Stop[] = [];
  let s = 0;
  for (let i = 1; i < n; i++) {
    const [p, q, a, b] = [l.pts[i - 1], l.pts[i], dir[i - 1], dir[i]], d = dist(p, q);
    if (d < 0.05) continue;
    const turn = Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.z * b.z))), k = Math.max(1, Math.ceil(d / step), Math.min(Math.ceil(d / 2.5), Math.ceil(turn / 0.09)));
    // No swinging out where the map has a sharp corner.
    const pull = turn > 0.9 ? d * 0.4 : d;
    for (let j = out.length ? 1 : 0; j <= k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t, [h0, h1, h2, h3] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
      const [g0, g1, g2, g3] = [6 * t2 - 6 * t, 3 * t2 - 4 * t + 1, 6 * t - 6 * t2, 3 * t2 - 2 * t];
      const x = p.x * h0 + a.x * pull * h1 + q.x * h2 + b.x * pull * h3, z = p.z * h0 + a.z * pull * h1 + q.z * h2 + b.z * pull * h3;
      let ux = p.x * g0 + a.x * pull * g1 + q.x * g2 + b.x * pull * g3, uz = p.z * g0 + a.z * pull * g1 + q.z * g2 + b.z * pull * g3;
      const m = Math.hypot(ux, uz) || 1;
      ux /= m; uz /= m;
      out.push({ x, z, h: l.h[i - 1] + (l.h[i] - l.h[i - 1]) * t, ux, uz, nx: -uz, nz: ux, s: s + d * t, hw: half(s + d * t) });
    }
    s += d;
  }
  return out;
}

/** Where a line is `s` metres along. */
export function along(st: Stop[], s: number): Stop {
  let i = 1;
  while (i < st.length - 1 && st[i].s < s) i++;
  const [a, b] = [st[i - 1], st[i]], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))), f = (k: keyof Stop) => a[k] + (b[k] - a[k]) * t;
  return { x: f('x'), z: f('z'), h: f('h'), ux: f('ux'), uz: f('uz'), nx: f('nx'), nz: f('nz'), s, hw: f('hw') };
}

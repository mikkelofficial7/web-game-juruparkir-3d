// Walking route between a parked vehicle's door and the shop entrance.

import { dist, type P2 } from '../geo/geometry2d';
import type { Bay, LotLayout } from './LotLayout';

export const CUSTOMER_SPEED = 1.6;

export function customerPath(lot: Pick<LotLayout, 'storeDoor' | 'terrace' | 'backRow' | 'aisleZ'>, bay: Bay): P2[] {
  const { x, z, h, hw, hl } = bay.box;
  const s = Math.sin(h);
  const c = Math.cos(h);
  // Local (right, forward) -> world. The driver sits on the right.
  const at = (r: number, f: number): P2 => ({ x: x - c * r + s * f, z: z + s * r + c * f });
  const walkZ = lot.terrace.z1 + 0.3;
  const door = [{ x: lot.storeDoor.x, z: walkZ }, { x: lot.storeDoor.x, z: lot.storeDoor.z + 0.2 }];
  const back = bay.kind === 'perpendicular' || bay.kind === 'angled';
  if (back) return rounded([at(hw - 0.12, 0.3), at(hw - 0.12, hl), { x: at(hw - 0.12, hl).x, z: walkZ }, ...door]);
  const aisleSide = { x, z: bay.box.z - (bay.kind === 'parallel' ? hw + 0.35 : hl + 0.3) };
  const side = x < 2 ? lot.backRow.x0 - 1 : lot.backRow.x1 + 1.1;
  return rounded([aisleSide, { x: side, z: lot.aisleZ - 4 }, { x: side, z: walkZ }, ...door]);
}

/** Replaces each corner with a short curve, as people actually walk it. */
function rounded(p: P2[], radius = 0.9): P2[] {
  const out: P2[] = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const la = dist(a, b), lc = dist(b, c);
    const r = Math.min(radius, la * 0.45, lc * 0.45);
    if (r < 0.05) continue;
    const s = { x: b.x + ((a.x - b.x) * r) / la, z: b.z + ((a.z - b.z) * r) / la };
    const e = { x: b.x + ((c.x - b.x) * r) / lc, z: b.z + ((c.z - b.z) * r) / lc };
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      out.push({ x: u * u * s.x + 2 * u * t * b.x + t * t * e.x, z: u * u * s.z + 2 * u * t * b.z + t * t * e.z });
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

export function pathLength(p: P2[]): number {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]);
  return l;
}

/** Position and heading a fraction f along a path. */
export function alongPath(p: P2[], f: number): { x: number; z: number; h: number } {
  let left = pathLength(p) * Math.max(0, Math.min(1, f));
  for (let i = 1; i < p.length; i++) {
    const l = dist(p[i - 1], p[i]) || 1e-6;
    if (left <= l || i === p.length - 1) {
      const t = Math.min(1, left / l);
      return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, z: p[i - 1].z + (p[i].z - p[i - 1].z) * t, h: Math.atan2(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z) };
    }
    left -= l;
  }
  return { ...p[0], h: 0 };
}

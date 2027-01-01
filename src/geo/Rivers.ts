// Long water is a river: told by the shape of its outline.

import type { Area, Waterway } from './types';
import { polylineLength, signedArea, type P2 } from './geometry2d';

/** From this length on (m), if it is also this many times longer than wide. */
export const LONG = 250;
const SLIM = 5;
/** Ditches up to this wide (m) are no river, and no obstacle on wheels. */
export const DITCH = 2.6;

/** A river or canal, long by nature: very deep, with a dam along both sides. Ponds, lakes and ditches are not. */
export const isRiver = (w: Area | Waterway): boolean => ('kind' in w ? !!w.river : w.width > DITCH);

/** The line down the middle of a long, slim outline, end to end; null for a pond or lake. */
export function middleLine(ring: readonly P2[]): P2[] | null {
  const n = ring.length, round = polylineLength([...ring, ring[0]]);
  // The two longest sides of anything slim make up most of its outline.
  const half = round / 2, wide = Math.abs(signedArea(ring as P2[])) / (half || 1);
  if (n < 4 || half < LONG || half / (wide || 1) < SLIM) return null;
  let a = 0, b = 0, best = -1;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = Math.hypot(ring[i].x - ring[j].x, ring[i].z - ring[j].z);
    if (d > best) [a, b, best] = [i, j, d];
  }
  const one = ring.slice(a, b + 1), other = [...ring.slice(b), ...ring.slice(0, a + 1)].reverse(), steps = Math.max(4, Math.ceil(half / 25));
  const at = (l: readonly P2[], t: number): P2 => {
    let left = polylineLength(l as P2[]) * t;
    for (let i = 1; i < l.length; i++) {
      const d = Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z);
      if (left <= d && d) return { x: l[i - 1].x + ((l[i].x - l[i - 1].x) * left) / d, z: l[i - 1].z + ((l[i].z - l[i - 1].z) * left) / d };
      left -= d;
    }
    return l[l.length - 1];
  };
  return Array.from({ length: steps + 1 }, (_, i) => { const p = at(one, i / steps), q = at(other, i / steps); return { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }; });
}

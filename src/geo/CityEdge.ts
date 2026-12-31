// Which parts of a waterside lie in the built-up city (walled) and which in open country (a bank of earth).

import { dist, type P2 } from './geometry2d';

const STEP = 4;
/** Shorter stretches (m) go with what is on both sides of them. */
export const SHORTEST = 40;

/**
 * Along a line or a closed outline: `isCity` at a point, null where it is not known (another
 * tile's). A stretch that ends where nothing is known goes on next door, and stays.
 */
export function cityAlong(line: readonly P2[], closed: boolean, isCity: (p: P2) => boolean | null): (segment: number, t: number) => boolean {
  const n = closed ? line.length : line.length - 1, first: number[] = [], count: number[] = [], is: Array<boolean | null> = [], size: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = line[i], b = line[(i + 1) % line.length], l = dist(a, b), k = Math.max(1, Math.round(l / STEP));
    first.push(is.length);
    count.push(k);
    for (let j = 0; j < k; j++) {
      const t = (j + 0.5) / k;
      is.push(isCity({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }));
      size.push(l / k);
    }
  }
  // Gaps in the city close first, then lone bits of city in the country go.
  for (const what of [false, true]) {
    const N = is.length, start = closed ? is.findIndex((v) => v !== what) : 0;
    if (start < 0) continue;
    for (let i = 0; i < N; ) {
      const at = (q: number) => (start + q) % N;
      if (is[at(i)] !== what) { i++; continue; }
      let j = i, l = 0;
      while (j < N && is[at(j)] === what) l += size[at(j++)];
      const before = i > 0 ? is[at(i - 1)] : null, after = j < N ? is[at(j)] : closed ? is[start] : null;
      if (l < SHORTEST && before === !what && after === !what) for (let q = i; q < j; q++) is[at(q)] = !what;
      i = j;
    }
  }
  return (s, t) => is[first[s] + Math.min(count[s] - 1, Math.floor(t * count[s]))] ?? true;
}

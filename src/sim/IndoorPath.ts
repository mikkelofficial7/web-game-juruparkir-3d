// The way through a room with things standing in it: from one spot to another round racks, chairs and counters.

import { pointInPolygon, type P2 } from '../geo/geometry2d';

const CELL = 0.15;

/** From `from` to `to` inside `room`, where `blocked` says what stands in the way; straight there when no way is found. Without `from` itself. */
export function wayThrough(room: readonly P2[], blocked: (x: number, z: number) => boolean, from: P2, to: P2): P2[] {
  const free = (a: P2, b: P2): boolean => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.08);
    for (let i = 1; i < n; i++) if (shut(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  };
  // Close to either end never mind: one already stands there, or is to.
  const shut = (x: number, z: number): boolean =>
    Math.hypot(x - from.x, z - from.z) > 0.3 && Math.hypot(x - to.x, z - to.z) > 0.3 && (!pointInPolygon({ x, z }, room as P2[]) || blocked(x, z));
  if (free(from, to)) return [to];
  const key = (i: number, k: number): string => `${i},${k}`, at = (i: number, k: number): P2 => ({ x: from.x + i * CELL, z: from.z + k * CELL });
  const cost = new Map<string, number>([[key(0, 0), 0]]), came = new Map<string, [number, number]>(), done = new Set<string>();
  const open: Array<[number, number, number]> = [[0, 0, 0]];
  while (open.length && done.size < 12000) {
    let best = 0;
    for (let n = 1; n < open.length; n++) if (open[n][2] < open[best][2]) best = n;
    const [i, k] = open.splice(best, 1)[0], me = key(i, k);
    if (done.has(me)) continue;
    done.add(me);
    const p = at(i, k);
    if (Math.hypot(p.x - to.x, p.z - to.z) < CELL) {
      const cells: P2[] = [to];
      for (let c: [number, number] | undefined = [i, k]; c && (c[0] || c[1]); c = came.get(key(c[0], c[1]))) cells.unshift(at(c[0], c[1]));
      // Straight on past every corner that is not needed.
      const way: P2[] = [];
      for (let a: P2 = from, n = 0; n < cells.length;) {
        let m = cells.length - 1;
        while (m > n && !free(a, cells[m])) m--;
        way.push((a = cells[m]));
        n = m + 1;
      }
      return way;
    }
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const q = at(i + di, k + dk), id = key(i + di, k + dk), g = cost.get(me)! + Math.hypot(di, dk) * CELL;
      if (done.has(id) || g >= (cost.get(id) ?? Infinity) || shut(q.x, q.z)) continue;
      cost.set(id, g);
      came.set(id, [i, k]);
      open.push([i + di, k + dk, g + Math.hypot(q.x - to.x, q.z - to.z)]);
    }
  }
  return [to];
}

// The concrete parapet beside streets and paths that run over a river or canal.

import { isFootbridge } from '../geo/Bridges';
import { dist, type P2 } from '../geo/geometry2d';
import { offsetPolyline } from '../geo/RoadGraph';
import type { MapData } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { type MeshBatch, rgb, type RGB } from './MeshBatch';
import { eachStep, type StreetIndex } from './RoadBuilder';

/** The parapet beside a street over a river, in section from the street over the top to the water: [metres aside, height, shade]. */
const PARAPET_SIDE = [[-0.12, 0, 0.78], [-0.12, 0.86, 1], [-0.17, 0.86, 0.8], [-0.17, 1, 1.12], [0.17, 1, 1.12], [0.17, 0.86, 0.8], [0.12, 0.86, 1], [0.12, -0.02, 0.6]] as const;
const PARAPET = { top: 1, hw: 0.17, pier: 6 };
/** Its middle line, with the way to the water and how far it stands from the edge of the street. */
type Run = Array<P2 & { nx: number; nz: number; o: number }>;

/**
 * Where a street or path runs over a river or canal there is no dam: a concrete parapet along either side of it,
 * outside its pavement or gutter, from dam to dam. Open where another street or path joins.
 */
export function parapetRuns(map: MapData, index: StreetIndex, collision: CollisionWorld): Array<[Run, number]> {
  const step = 0.5, runs: Array<[Run, number]> = [];
  // First along both sides of every street, then round the ends that stop at the water, where nothing stands yet.
  for (const caps of [false, true]) for (const road of map.roads) {
    if (isFootbridge(road)) continue;
    const hw = road.width / 2, xs = road.pts.map((p) => p.x), zs = road.pts.map((p) => p.z), m = hw + 3;
    if (!collision.riverIn(Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m)) continue;
    for (const [side, cap] of (caps ? [[1, 0], [1, road.pts.length - 1]] : [[1, null], [-1, null]]) as Array<[number, number | null]>) {
      const line: Array<{ x: number; z: number; nx: number; nz: number; out: number; wet: boolean } | null> = [];
      const edge = offsetPolyline(road.pts, side * hw), n = edge.length, spot = (x: number, z: number, ux: number, uz: number) => {
        const nx = uz * side, nz = -ux * side;
        line.push(null);
        if (!collision.riverIn(x - m, z - m, x + m, z + m)) return;
        let out = 0.05;
        // Out past the pavement, and past whatever runs close along it.
        while (out < 2.6 && (collision.surfaceAt(x + nx * out, z + nz * out) > 0.011 || !index.isOpen(x + nx * (out + PARAPET.hw), z + nz * (out + PARAPET.hw), PARAPET.hw))) out += 0.05;
        if (out >= (caps ? 0.4 : 2.6) || (caps && runs.some(([run]) => run.some((p) => Math.hypot(p.x - x - nx * (out + PARAPET.hw), p.z - z - nz * (out + PARAPET.hw)) < 0.45)))) return;
        line[line.length - 1] = { x, z, nx, nz, out, wet: collision.riverAt(x + nx * (out + 0.4), z + nz * (out + 0.4)) > 0 };
      };
      // From its very first point to its last: the next stretch of street goes on right there.
      const end = (p: P2, a: P2, b: P2) => { const l = dist(a, b) || 1; spot(p.x, p.z, (b.x - a.x) / l, (b.z - a.z) / l); };
      if (cap !== null && road.nodeIds[cap] < 0) continue; // only cut there: it goes on in the next stretch of map
      if (cap === null) {
        end(edge[0], edge[0], edge[1]);
        eachStep(edge, step, spot);
        end(edge[n - 1], edge[n - 2], edge[n - 1]);
      } else {
        const p = road.pts[cap], q = road.pts[cap ? cap - 1 : 1], h = Math.atan2(p.x - q.x, p.z - q.z), k = Math.ceil((Math.PI * hw) / step);
        for (let i = 0; i <= k; i++) { const a = h + Math.PI / 2 - (Math.PI * i) / k; spot(p.x + Math.sin(a) * hw, p.z + Math.cos(a) * hw, -Math.cos(a), Math.sin(a)); }
      }
      // Over the water, and a little way on to either side: up to the dam.
      const on = line.map((p, i) => !!p && line.slice(Math.max(0, i - 3), i + 4).some((q) => q?.wet));
      for (let i = 0; i < line.length; i++) {
        if (!on[i]) continue;
        let j = i;
        while (on[j + 1]) j++;
        // Straight along, also where the pavement gets a little narrower.
        const run = line.slice(i, j + 1).map((p, k, all) => { const q = p!, o = Math.max(...all.slice(Math.max(0, k - 3), k + 4).map((a) => a!.out)) + PARAPET.hw; return { x: q.x + q.nx * o, z: q.z + q.nz * o, nx: q.nx, nz: q.nz, o }; });
        if (run.length > 2) runs.push([run, side]);
        i = j;
      }
    }
  }
  return runs;
}

/** All parapets of a stretch of map: found first and then built, for what one lays down is no street to the next. */
export function parapets(map: MapData, index: StreetIndex, collision: CollisionWorld, b: MeshBatch, paving: MeshBatch): void {
  for (const [run, side] of parapetRuns(map, index, collision)) parapet(collision, b, paving, run, side);
}

/** One length of parapet along `run`, whose normals point to the water; `side`: 1 when that is to the left of the way it runs. */
function parapet(collision: CollisionWorld, b: MeshBatch, paving: MeshBatch, run: Run, side: number): void {
  const grey = (k: number) => rgb(0xb3b0a6).map((c) => c * k) as RGB;
  // Only the points where it bends, and one every few metres.
  const keep = [run[0]];
  for (let i = 1, last = 0; i < run.length; i++) {
    const a = run[last], c = run[i], n = run[i + 1], l = Math.hypot(c.x - a.x, c.z - a.z);
    const off = n ? Math.abs((n.x - c.x) * (c.z - a.z) - (n.z - c.z) * (c.x - a.x)) / (l || 1) : 1;
    if (!n || off > 0.01 || l > PARAPET.pier) { keep.push(c); last = i; }
  }
  let s = 0;
  keep.forEach((q, i) => {
    if (!i) return;
    const p = keep[i - 1], l = Math.hypot(q.x - p.x, q.z - p.z);
    if (l < 0.01) return;
    collision.addWall(p, q, PARAPET.top, PARAPET.hw);
    // The edge of the deck: no water between the street and its parapet.
    const deck = [[p, 0], [q, 0], [q, 1], [p, 1]].map(([c, e]) => { const a = c as typeof p, d = e ? 0 : -a.o - 0.1; return { x: a.x + a.nx * d, z: a.z + a.nz * d }; });
    collision.addSurface(deck, 0.011);
    const f = deck.map((c) => paving.vertex([c.x, 0.011, c.z], [0, 1, 0], c.x / 6, -c.z / 6, rgb(0xd8d2c6), 0.45)); // under the streets, over the water
    for (const [i0, i1, i2] of [[0, 1, 2], [0, 2, 3]]) side > 0 ? paving.tri(f[i0], f[i1], f[i2]) : paving.tri(f[i0], f[i2], f[i1]);
    for (let k = 1; k < PARAPET_SIDE.length; k++) {
      const [d0, y0, k0] = PARAPET_SIDE[k - 1], [d1, y1, k1] = PARAPET_SIDE[k], w = Math.hypot(d1 - d0, y1 - y0), out = -(y1 - y0) / w;
      const v = ([[p, d0, y0, s, k0], [q, d0, y0, s + l, k0], [q, d1, y1, s + l, k1], [p, d1, y1, s, k1]] as const).map(([c, d, y, u, t]) => b.vertex([c.x + c.nx * d, y, c.z + c.nz * d], [c.nx * out, (d1 - d0) / w, c.nz * out], u / 3, (y + d) / 3, grey(t)));
      for (const [e, f, g] of [[0, 1, 2], [0, 2, 3]]) side > 0 ? b.tri(v[e], v[f], v[g]) : b.tri(v[e], v[g], v[f]);
    }
    s += l;
  });
  // A pier at both ends, and where it is long some in between.
  const yaw = (p: { nx: number; nz: number }) => Math.atan2(p.nx, p.nz);
  for (let k = 0, n = Math.max(1, Math.round(((run.length - 1) * 0.5) / PARAPET.pier)); k <= n; k++) {
    const p = run[Math.round(((run.length - 1) * k) / n)];
    b.box(p.x, 0.54, p.z, 0.4, 1.12, 0.4, grey(0.95), yaw(p));
  }
}

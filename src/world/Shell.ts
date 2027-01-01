// Works out from the finished drawing of buildings what is solid beyond their outlines:
// every upright face at the height of a body that no outline or post covers yet becomes a
// stretch of wall, and everything one could come down on becomes roof (sim/Shells).
// Thus the collision shape is a few lines, not the mesh, and never depends on what is on screen.

import type { Steps } from '../app/steps';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { MeshBatch } from './MeshBatch';

/** Walked through or under: plants, water, light, cloth and what lies flat. */
const SOFT = new Set(['leaves', 'frond', 'water', 'grass', 'pool', 'lamp', 'decor', 'plates', 'decals', 'ground', 'plot', 'path', 'asphalt', 'paint', 'basin']);
/** A body, above the low things one steps or hops onto, and how high something must reach to count (m). */
const LOW = 0.5, HEAD = 1.7, TALL = 0.75;
/** A face this close to something solid already is covered by it (m). */
const NEAR = 0.12;
/** Ways are looked at in pieces of this length (m). */
const PIECE = 0.25;
/** Where slopes stop a body (m). */
const SLOPE = [0.8, 0.95, 1.2, 1.5];
/** Nothing lower than this is a roof (m). */
const ROOF = 2.2;

/** `open`: where nothing may be added, as people or vehicles go through there. */
export function* shell(batches: Iterable<readonly [string, MeshBatch]>, world: CollisionWorld, open: (x: number, z: number) => boolean): Steps {
  let n = 0;
  for (const [key, b] of batches) {
    if (SOFT.has(key)) continue;
    const { pos, idx } = b.faces;
    const at = (i: number): [number, number, number] => [pos[idx[i] * 3], pos[idx[i] * 3 + 1], pos[idx[i] * 3 + 2]];
    for (let i = 0; i < idx.length; i += 3) {
      if (++n % 2500 === 0) yield;
      const ya = pos[idx[i] * 3 + 1], yb = pos[idx[i + 1] * 3 + 1], yc = pos[idx[i + 2] * 3 + 1], lo = Math.min(ya, yb, yc), hi = Math.max(ya, yb, yc);
      const body = lo < HEAD && hi >= TALL;
      if (!body && hi < ROOF) continue;
      const a = at(i), p = at(i + 1), q = at(i + 2);
      const ux = p[0] - a[0], uy = p[1] - a[1], uz = p[2] - a[2], vx = q[0] - a[0], vy = q[1] - a[1], vz = q[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, flat = Math.hypot(nx, nz), l = Math.hypot(flat, ny);
      if (l < 1e-9) continue;
      if (hi >= ROOF && Math.abs(ny) > 0.25 * l) world.shells.addRoof(a, p, q, world.layer);
      if (!body || flat < 0.03 * l) continue;
      if (Math.abs(ny) < 0.6 * l) wall([a, p, q], nz / flat, -nx / flat, lo, hi, LOW, HEAD, world, open);
      // Of a slope the lines along it at a few heights, from where it is too high to step onto.
      else for (const y of SLOPE) if (lo < y && hi > y) wall([a, p, q], nz / flat, -nx / flat, lo, hi, y - 0.03, y + 0.03, world, open);
    }
  }
}

/** The part of an upright face at the height of a body, seen from above: a line along (dx, dz). */
function wall(t: Array<[number, number, number]>, dx: number, dz: number, lo: number, hi: number, y0: number, y1: number, world: CollisionWorld, open: (x: number, z: number) => boolean): void {
  let from = Infinity, to = -Infinity, sx = 0, sz = 0, n = 0;
  const take = (x: number, z: number) => { const s = x * dx + z * dz; from = Math.min(from, s); to = Math.max(to, s); sx += x; sz += z; n++; };
  for (let k = 0; k < 3; k++) {
    const a = t[k], b = t[(k + 1) % 3];
    if (a[1] >= y0 && a[1] <= y1) take(a[0], a[2]);
    for (const y of [y0, y1]) if ((a[1] - y) * (b[1] - y) < 0) { const f = (y - a[1]) / (b[1] - a[1]); take(a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f); }
  }
  if (!n || to - from < 0.015) return;
  // The line goes through the middle of the face.
  const off = (sx / n) * dx + (sz / n) * dz, ox = sx / n - off * dx, oz = sz / n - off * dz;
  const len = to - from, m = Math.max(1, Math.ceil(len / PIECE));
  let run = -1;
  for (let k = 0; k <= m; k++) {
    const s = from + (len * (k + 0.5)) / m, x = ox + s * dx, z = oz + s * dz;
    // Low things do not cover it: one hops onto them.
    const bare = k < m && !world.blocked(x, z, NEAR, TALL - 0.07) && !open(x, z);
    if (bare && run < 0) run = k;
    if (bare || run < 0) continue;
    const s0 = from + (len * run) / m, s1 = from + (len * k) / m;
    world.shells.add({ x: ox + s0 * dx, z: oz + s0 * dz }, { x: ox + s1 * dx, z: oz + s1 * dz }, lo, hi, world.layer);
    run = -1;
  }
}

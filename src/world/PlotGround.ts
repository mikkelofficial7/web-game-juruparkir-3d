// The ground of the blocks laid out on empty land (geo/Kampung): lawn in four shades
// (lush, dry, worn, overgrown), ending raggedly where the next kind begins.

import { rgb, type MeshBatch } from './MeshBatch';
import type { Plot, PlotKind } from '../geo/types';

/** Told to the shader in tens; the units fade from 1 inside to 0 at the rim (SurfaceSkin, 'ground'). */
export const PLOT_MARK: Record<PlotKind, number> = { dark: 10, light: 20, cement: 30, weeds: 40 };
/** Bare earth along water, from the waterline up the bank and from there into the water: the units fade in the same way. */
export const BANK_MARK = { up: 50, down: 60 };
const Y = 0.003;

export function plotGround(plots: readonly Plot[], out: MeshBatch): void {
  const c = rgb(0xffffff);
  for (const l of plots) {
    if (l.shore) continue;
    const at = (p: { x: number; z: number }, mark: number) => out.vertex([p.x, Y, p.z], [0, 1, 0], p.x / 5, -p.z / 5, c, mark);
    const n = l.inner.length, k = PLOT_MARK[l.kind];
    const mid = at({ x: (l.inner[0].x + l.inner[n / 2].x) / 2, z: (l.inner[0].z + l.inner[n / 2].z) / 2 }, k + 1.5);
    const inner = l.inner.map((p) => at(p, k + 1.5)), outer = l.outer.map((p) => at(p, k));
    const area = l.inner.reduce((s, p, i) => s + p.x * l.inner[(i + 1) % n].z - l.inner[(i + 1) % n].x * p.z, 0);
    const face = (a: number, b: number, d: number) => (area < 0 ? out.tri(a, b, d) : out.tri(a, d, b)); // seen from above
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      face(mid, inner[i], inner[j]);
      face(inner[i], outer[i], outer[j]);
      face(inner[i], outer[j], inner[j]);
    }
  }
}

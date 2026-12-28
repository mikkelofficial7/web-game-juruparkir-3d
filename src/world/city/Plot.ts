// The ground one well-known building stands on: its real outline in metres from
// the middle of its front wall (x to the right, z toward the street), and the
// parts that many of them share. Styles are in the other files of this folder.

import { minAreaBox, type P2 } from '../../geo/geometry2d';
import type { Look } from '../../geo/CityPlaces';
import { Kit } from '../Kit';
import { inset, Land, outward, range, rect, type P } from '../landmarks/Land';
import type { MaterialKey } from '../Materials';
import type { MeshBatch } from '../MeshBatch';
import type { Site } from '../Site';
import type { SignKey } from '../SignArt';

export type V3 = [number, number, number];
export const WHITE = 0xf1f1ed, STEEL = 0xc6cacc, DARK = 0x33383b, STONE = 0xb9b3a6;

export interface Plot {
  l: Land;
  s: Site;
  look: Look;
  ring: P[];
  /** Largest plain rectangle inside the outline: x0, x1, z0 (back), z1 (front). */
  core: [number, number, number, number];
  h: number;
  /** Put the wear of ordinary walls back on: the batches are shared with the houses next door. */
  done: () => void;
}

export const local = (k: Kit, p: P2): P => {
  const [a, b, s, c] = [p.x - k.x, p.z - k.z, Math.sin(k.yaw), Math.cos(k.yaw)];
  return [a * c - b * s, a * s + b * c];
};
const inside = (r: P[], x: number, z: number): boolean => {
  let on = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on;
  return on;
};

/** Largest upright rectangle inside an outline, on a grid of 26 by 26. */
export function within(ring: P[]): [number, number, number, number] {
  const n = 26, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], [w, d] = [(x1 - x0) / n, (z1 - z0) / n];
  const up = new Array<number>(n).fill(0);
  let best = 0, out: [number, number, number, number] = [x0, x1, z0, z1];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) up[i] = inside(ring, x0 + (i + 0.5) * w, z0 + (j + 0.5) * d) ? up[i] + 1 : 0;
    for (let i = 0; i < n; i++) for (let e = i, low = up[i]; e < n && low; e++, low = Math.min(low, up[e] ?? 0)) {
      const a = (e - i + 1) * low;
      if (a > best) [best, out] = [a, [x0 + i * w, x0 + (e + 1) * w, z0 + (j + 1 - low) * d, z0 + (j + 1) * d]];
    }
  }
  return out;
}

/** `along`: x runs down the length of the building instead of along its front wall, from its middle. */
export function plot(s: Site, along = false): Plot {
  const { b } = s, used = new Set<MeshBatch>();
  const out = (key: MaterialKey, fine?: boolean): MeshBatch => {
    const m = s.out(key, fine);
    used.add(m);
    m.tag = key === 'plaster' ? 1 : 0;
    return m;
  };
  const box = minAreaBox(b.ring), turned = box.hl < box.hw;
  const k = along ? new Kit(box.cx, box.cz, Math.atan2(-box.uz, box.ux) + (turned ? Math.PI / 2 : 0)) : s.k;
  const ring = outward(b.ring.map((p) => local(k, p)));
  const l = new Land(k, out, s.place ?? (() => {}), { lat: 0, lon: 0, yaw: 0, half: [0, 0], osm: [], high: {}, rings: { main: ring.flat() } }, b.id % 9973);
  return { l, s, look: b.look!, ring, core: within(ring), h: b.height, done: () => used.forEach((m) => (m.tag = 1)) };
}

export const middle = (r: P[]): P => { const [x, z] = [r.map((p) => p[0]), r.map((p) => p[1])]; return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...z) + Math.max(...z)) / 2]; };
export const size = (r: P[]): P => { const [x, z] = [r.map((p) => p[0]), r.map((p) => p[1])]; return [Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)]; };
/** The outline drawn in toward its middle. */
export const shrink = (r: P[], k: number, [x, z] = middle(r)): P[] => r.map(([a, b]) => [x + (a - x) * k, z + (b - z) * k]);

/** Walls up to a top that is not level: `high` gives the height over each corner. */
export function skew(l: Land, ring: P[], y0: number, high: (x: number, z: number) => number, col: number, key: MaterialKey = 'trim'): void {
  const r = outward(ring);
  const top = r.map(([x, z]): V3 => [x, high(x, z), z]);
  r.forEach((a, i) => {
    const j = (i + 1) % r.length;
    l.sweep([[[a[0], y0, a[1]], [r[j][0], y0, r[j][1]]], [top[i], top[j]]], col, key, false);
  });
  const c: V3 = [top.reduce((s, p) => s + p[0], 0) / r.length, top.reduce((s, p) => s + p[1], 0) / r.length, top.reduce((s, p) => s + p[2], 0) / r.length];
  top.forEach((a, i) => l.sweep([[a, top[(i + 1) % r.length], c]], col, key));
}

export function cross(l: Land, x: number, y: number, z: number, h: number, col: number): void {
  const t = h * 0.06;
  l.box(x - t, x + t, y, y + h, z - t, z + t, col);
  l.box(x - h * 0.3, x + h * 0.3, y + h * 0.6, y + h * 0.6 + t * 2, z - t, z + t, col);
}

/** Glass doors under a slab, light on the pavement, the kind of place on a low wall, and the flag. */
export function doorway(p: Plot, key: SignKey | null, o: { half?: number; high?: number; col?: number; flag?: boolean; deep?: number } = {}): number {
  const { s, l, look } = p;
  if (!s.front || !s.b.lead) return 0;
  const half = Math.min(o.half ?? 5, s.L * 0.4), high = o.high ?? 3.6, col = o.col ?? look.trim ?? WHITE;
  for (const i of range(Math.max(1, Math.round(half / 1.4)))) { const w = (half * 1.7) / Math.max(1, Math.round(half / 1.4)), x = -half * 0.85 + i * w; l.pane([[x + 0.05, 0.06], [x + w - 0.05, 0.06], [x + w - 0.05, high - 0.5], [x + 0.05, high - 0.5]], 0.32, 0x5f7d86, 4, 0x3a4144, 0.08); }
  const d = s.reach(-half, half, o.deep ?? 5, 1.5) || 1.2;
  l.box(-half, half, high, high + 0.55, 0, d, col);
  if (d > 1.5) for (const x of [-half + 0.5, half - 0.5]) { l.tube([x, 0, d - 0.6], [x, high, d - 0.6], 0.2, STEEL, 0.2, 10); s.solid(l.k, x - 0.2, x + 0.2, d - 0.8, d - 0.4, high); }
  s.keep(0, d / 2 + 1.5, half, d / 2 + 1.5);
  s.glow(-half, half, d);
  if (key) s.monument(key, -half - 4, d + 3, 0x4a4f52, 0.7);
  if (o.flag) s.flag(half + 2.5, d + 3);
  return d;
}

/** Air handling, lift rooms and tanks on a flat roof. */
export function plant(l: Land, ring: P[], y: number, n = 4, col = 0xa9acaa): void {
  const [x0, x1, z0, z1] = within(ring), [w, d] = [x1 - x0, z1 - z0];
  for (const i of range(n)) { const [a, b, u] = [x0 + w * (0.18 + l.rnd() * 0.64), z0 + d * (0.18 + l.rnd() * 0.64), Math.min(w, d) * (0.07 + l.rnd() * 0.06)]; l.block(a, b, u * 2, u * 1.5, y, y + 1.4 + (i % 3) * 0.7, col); }
}
export { inset, rect };

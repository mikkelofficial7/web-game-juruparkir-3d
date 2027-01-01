// The building set for real places: walls, roofs, columns, domes and statues,
// placed in a site's own axes (x to the right, z toward someone standing in
// front, y up, all in metres). Every wall of a footprint is itself such a frame.

import * as THREE from 'three';
import { seededRandom } from '../../geo/geometry2d';
import type { Measured } from '../../geo/LandmarkData';
import { Kit } from '../Kit';
import type { MaterialKey } from '../Materials';
import { rgb, shade, type RGB } from '../MeshBatch';
import type { PropKey } from '../Props';
import type { Batches, Place } from '../Walls';

type V3 = [number, number, number];
/** x, z on the ground, or x, y on a wall. */
export type P = [number, number];

/** Repeats of a picture per metre. */
const UV: Partial<Record<MaterialKey, number>> = { plaster: 0.2, tiles: 0.42, cleanTiles: 0.42, concrete: 0.25, paving: 0.5, path: 0.5, grass: 0.22, metal: 0.4 };

export interface LatheOptions {
  seg?: number;
  key?: MaterialKey;
  /** Stretch along x and z. */
  sx?: number;
  sz?: number;
  /** Flat sides with sharp edges (a hexagon, not a circle). */
  flat?: boolean;
  /** One smooth curve from bottom to top. */
  soft?: boolean;
  /** Start angle and sweep (0 = front, turning to the right). */
  from?: number;
  sweep?: number;
}

export interface Pose {
  /** Elbow and hand of the right and the left arm, then the feet, for a person 1.8 m tall. */
  r?: [V3, V3];
  l?: [V3, V3];
  feet?: [V3, V3];
  lean?: number;
  coat?: boolean;
}

export interface GlassLook {
  /** Height of a storey and width of a pane. */
  floor?: number;
  bay?: number;
  glass?: number;
  wall?: number;
  /** Share of a storey and of a bay that is glass. */
  high?: number;
  wide?: number;
  /** Upright fins standing out this far. */
  fin?: number;
  finCol?: number;
  from?: number;
}

/** An outline with hollow corners, or with holes in it, cut into triangles for `Land.flat`. */
export function triangles(ring: P[], holes: P[][] = []): P[][] {
  const all = [ring, ...holes].flat(), v = (r: P[]) => r.map(([x, z]) => new THREE.Vector2(x, z));
  return THREE.ShapeUtils.triangulateShape(v(ring), holes.map(v)).map((t) => outward(t.map((i) => all[i])));
}

/** Counter-clockwise as seen from above with z down: outward walls. */
export function outward(r: P[]): P[] {
  let a = 0;
  r.forEach(([x, z], i) => {
    const [p, q] = r[(i + 1) % r.length];
    a += x * q - p * z;
  });
  return a > 0 ? r.slice().reverse() : r;
}
/** Every edge moved in by `d` (out when negative). */
export function inset(ring: P[], d: number): P[] {
  const r = outward(ring), n = r.length;
  return r.map((p, i) => {
    const a = r[(i + n - 1) % n], c = r[(i + 1) % n];
    const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, Math.hypot(c[0] - p[0], c[1] - p[1]) || 1];
    // Outward normals of the two edges meeting here.
    const n1: P = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1], n2: P = [-(c[1] - p[1]) / l2, (c[0] - p[0]) / l2];
    const k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] - ((n1[0] + n2[0]) * d) / k, p[1] - ((n1[1] + n2[1]) * d) / k];
  });
}
export const rect = (x0: number, x1: number, z0: number, z1: number): P[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export const disc = (r: number, n = 32, x = 0, z = 0, sz = 1): P[] => Array.from({ length: n }, (_, i) => [x + Math.sin((i / n) * Math.PI * 2) * r, z + Math.cos((i / n) * Math.PI * 2) * r * sz]);
/** Outline of an arched opening on a wall; `rise` above half the width makes it pointed. */
export function arch(x: number, w: number, y0: number, spring: number, rise = w / 2, n = 10): P[] {
  const out: P[] = [[x - w / 2, y0], [x + w / 2, y0]];
  const pointed = rise > w * 0.6;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI;
    out.push([x + Math.cos(t) * (w / 2) * (pointed ? 0.35 + 0.65 * Math.abs(Math.cos(t)) : 1), spring + Math.sin(t) * rise]);
  }
  return out;
}
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** `n` places spread evenly from a to b, both ends included. */
export const spread = (a: number, b: number, n: number): number[] => range(n).map((i) => (n < 2 ? (a + b) / 2 : a + ((b - a) * i) / (n - 1)));

/** Told of every level piece of ground laid out, with its height; also of sea, and of a wall along water (its two ends). */
export type Surface = (ring: Array<{ x: number; z: number }>, top: number, as?: 'sea' | 'wall') => void;

export class Land {
  readonly rnd: () => number;
  constructor(readonly k: Kit, readonly out: Batches, readonly place: Place, readonly m: Measured, seed = 7, private readonly surface?: Surface) {
    this.rnd = seededRandom(seed);
  }
  /** Another frame standing in this one. */
  sub(x: number, z: number, turn = 0, y = 0): Land {
    return new Land(this.k.put(x, z, turn, y), this.out, this.place, this.m, Math.abs(Math.round(x * 31 + z * 17 + y * 7)) + 3, this.surface);
  }
  /** A measured outline, in this site's metres. */
  ring(name = 'main'): P[] {
    const f = this.m.rings[name];
    return outward(range(f.length / 2).map((i): P => [f[i * 2], f[i * 2 + 1]]));
  }
  high(name = 'main', or = 10): number {
    return this.m.high[name] ?? or;
  }

  // --- Plain solids -------------------------------------------------------

  private quad(a: V3, b: V3, c: V3, d: V3, col: number | RGB, key: MaterialKey, uv?: number[], mark?: number, fine = false): void {
    this.out(key, fine).quad(this.k.at(...a), this.k.at(...b), this.k.at(...c), this.k.at(...d), typeof col === 'number' ? rgb(col) : col, uv, undefined, mark);
  }
  /** Box from corner to corner. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: number, key: MaterialKey = 'trim', fine = false): void {
    const p = this.k.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.out(key, fine).box(p[0], p[1], p[2], x1 - x0, y1 - y0, z1 - z0, rgb(col), this.k.yaw, { bottom: y0 + this.k.y > 0.05, uvScale: UV[key] });
  }
  /** Box standing on y0 with its middle at x, z. */
  block(x: number, z: number, w: number, d: number, y0: number, y1: number, col: number, key: MaterialKey = 'trim', fine = false): void {
    this.box(x - w / 2, x + w / 2, y0, y1, z - d / 2, z + d / 2, col, key, fine);
  }
  tube(a: V3, b: V3, r: number, col: number, r2 = r, seg = 8, key: MaterialKey = 'trim', fine = false): void {
    this.out(key, fine).tube(this.k.at(...a), this.k.at(...b), r, r2, seg, rgb(col), r > 0.05);
  }
  /** A tube along several points. */
  line(pts: V3[], r: number, col: number, seg = 6, key: MaterialKey = 'trim'): void {
    for (let i = 1; i < pts.length; i++) this.tube(pts[i - 1], pts[i], r, col, r, seg, key);
  }
  ball(x: number, y: number, z: number, rx: number, col: number, ry = rx, rz = rx, seg = 14, key: MaterialKey = 'trim'): void {
    const p = this.k.at(x, y, z);
    this.out(key).ball(p[0], p[1], p[2], rx, ry, rz, rgb(col), seg, Math.max(6, Math.round(seg * 0.6)));
  }
  flat(ring: P[], y: number, col: number, key: MaterialKey = 'trim', uv = UV[key] ?? 1): void {
    const at = ring.map(([x, z]) => this.k.spot(x, z)), top = this.k.y + y;
    this.out(key).polygon(at, top, rgb(col), uv);
    // Low enough to walk or drive on.
    if (top > 0.01 && top <= 0.2) this.surface?.(at, top);
  }
  /** Sea inside a real place: seen, never entered. */
  sea(ring: P[], y: number, col: number): void {
    this.out('basin').polygon(ring.map(([x, z]) => this.k.spot(x, z)), this.k.y + y, rgb(col), UV.basin ?? 1);
    this.surface?.(ring.map(([x, z]) => this.k.spot(x, z)), 0, 'sea');
  }
  /** The low wall along water in the city (World.embank), from a to b. */
  wall(a: P, b: P): void {
    const h = 0.34, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.sub((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0])).box(-l / 2 - 0.1, l / 2 + 0.1, 0, h, -0.11, 0.11, 0xa8a498);
    this.surface?.([a, b].map(([x, z]) => this.k.spot(x, z)), h, 'wall');
  }
  /** Upright walls on an outline, with a flat top. */
  prism(ring: P[], y0: number, y1: number, col: number, key: MaterialKey = 'trim', top: number | null = col, topKey: MaterialKey = key === 'glass' ? 'trim' : key): void {
    const r = outward(ring), k = UV[key] ?? 1;
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * k;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, key, [0, y0 * k, l, y0 * k, l, y1 * k, 0, y1 * k]);
    });
    if (top !== null) this.flat(r, y1, top, topKey);
    if (y0 + this.k.y > 0.3) this.under(r, y0, col);
  }
  private under(r: P[], y: number, col: number): void {
    const pts = r.map(([x, z]) => new THREE.Vector2(x, -z)), b = this.out('trim'), base = b.vertexCount;
    const c = shade(rgb(col), 0.75);
    for (const [x, z] of r) b.vertex(this.k.at(x, y, z), [0, -1, 0], 0, 0, c);
    for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const cross = (pts[j].x - pts[i].x) * (pts[l].y - pts[i].y) - (pts[j].y - pts[i].y) * (pts[l].x - pts[i].x);
      if (cross >= 0) b.tri(base + i, base + l, base + j);
      else b.tri(base + i, base + j, base + l);
    }
  }
  /** Each side of an outline as a frame of its own: x runs along it from 0, z points out. */
  walls(ring: P[], f: (w: Land, len: number, i: number) => void, least = 0): void {
    const r = outward(ring);
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > least) f(this.sub(a[0], a[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0])), l, i);
    });
  }
  /** Four-cornered (or more) rings joined by flat faces, bottom ring first, for things that bend. */
  sweep(rings: V3[][], col: number, key: MaterialKey = 'trim', caps = true): void {
    for (let i = 1; i < rings.length; i++) rings[i].forEach((d, j) => {
      const n = (j + 1) % rings[i].length;
      this.quad(rings[i - 1][j], rings[i - 1][n], rings[i][n], d, col, key);
    });
    const e = rings[rings.length - 1];
    if (caps) for (let j = 1; j + 1 < e.length; j++) this.out(key).triangle(this.k.at(...e[0]), this.k.at(...e[j]), this.k.at(...e[j + 1]), rgb(col));
  }
  /** An upright plate cut to a shape in x and y, with holes right through it. */
  plate(shape: P[], z0: number, z1: number, col: number, key: MaterialKey = 'trim', holes: P[][] = [], back = true): void {
    const v = (r: P[]) => r.map(([x, y]) => new THREE.Vector2(x, y));
    const area = (r: P[]) => r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * y, 0);
    const [o, h] = [area(shape) < 0 ? shape.slice().reverse() : shape, holes.map((q) => (area(q) > 0 ? q.slice().reverse() : q))];
    const pts = [o, ...h].flat(), faces = THREE.ShapeUtils.triangulateShape(v(o), h.map(v)), b = this.out(key), c = rgb(col), k = UV[key] ?? 1;
    const n = this.k.at(0, 0, 1).map((q, i) => q - this.k.at(0, 0, 0)[i]) as V3;
    for (const [z, s] of back ? ([[z1, 1], [z0, -1]] as const) : ([[z1, 1]] as const)) {
      const base = b.vertexCount;
      for (const [x, y] of pts) b.vertex(this.k.at(x, y, z), [n[0] * s, 0, n[2] * s], x * k, y * k, c);
      for (const [i, j, l] of faces) {
        const [p, q, r] = [pts[i], pts[j], pts[l]];
        const ccw = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0;
        if (ccw === s > 0) b.tri(base + i, base + j, base + l);
        else b.tri(base + i, base + l, base + j);
      }
    }
    for (const r of [o, ...h]) r.forEach((p, i) => {
      const q = r[(i + 1) % r.length];
      this.quad([p[0], p[1], z1], [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], col, key);
    });
  }
  /** A wall from x0 to x1 above an open arch that starts at y0. */
  over(x0: number, x1: number, y0: number, y1: number, wide: number, rise: number, z0: number, z1: number, col: number): void {
    const m = (x0 + x1) / 2;
    this.plate([[x1, y1], [x0, y1], [x0, y0], ...arch(m, wide, y0, y0, rise, 14).slice(2).reverse(), [x1, y0]], z0, z1, col);
  }
  /** Turned on an upright axis from a profile of radius and height, bottom first. */
  lathe(x: number, z: number, prof: P[], col: number, o: LatheOptions = {}): void {
    const { seg = 24, key = 'trim', sx = 1, sz = 1, from = 0, sweep = Math.PI * 2 } = o, b = this.out(key), c = rgb(col), k = UV[key] ?? 1;
    const closed = sweep > 6.28, n = closed ? seg : seg + 1;
    const at = (i: number, [r, y]: P): V3 => {
      const t = from + (i / seg) * sweep;
      return this.k.at(x + Math.sin(t) * r * sx, y, z + Math.cos(t) * r * sz);
    };
    if (o.flat) {
      let run = 0;
      for (let j = 1; j < prof.length; j++) {
        const [p, q] = [prof[j - 1], prof[j]], h = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let i = 0; i < seg; i++) {
          const w0 = Math.sin(sweep / seg / 2) * p[0] * k, w1 = Math.sin(sweep / seg / 2) * q[0] * k;
          const uv = [-w0, run * k, w0, run * k, w1, (run + h) * k, -w1, (run + h) * k];
          if (q[0] < 1e-3) b.triangle(at(i, p), at(i + 1, p), at(i, q), c, [uv[0], uv[1], uv[2], uv[3], 0, uv[5]]);
          else if (p[0] < 1e-3) b.triangle(at(i, p), at(i + 1, q), at(i, q), c, [0, uv[1], uv[4], uv[5], uv[6], uv[7]]);
          else b.quad(at(i, p), at(i + 1, p), at(i + 1, q), at(i, q), c, uv);
        }
        run += h;
      }
      return;
    }
    const ring = (p: P) => range(n).map((i) => at(i, [Math.max(p[0], 0.001), p[1]]));
    if (o.soft) b.loft(prof.map(ring), c, closed);
    else for (let j = 1; j < prof.length; j++) b.loft([ring(prof[j - 1]), ring(prof[j])], c, closed);
  }
  /** `h` over `r`: a flat or a tall dome. */
  dome(x: number, z: number, y: number, r: number, col: number, h = r, o: LatheOptions = {}): void {
    this.lathe(x, z, range(9).map((i): P => [Math.cos((i / 8) * Math.PI / 2) * r, y + Math.sin((i / 8) * Math.PI / 2) * h]), col, { seg: 32, soft: true, ...o });
  }

  // --- Roofs --------------------------------------------------------------

  /** Four sloping sides from one rectangle up to a smaller one. */
  tier(x: number, z: number, hx: number, hz: number, y: number, hx2: number, hz2: number, y2: number, col: number, key: MaterialKey = 'tiles', cap = true): void {
    const k = UV[key] ?? 1, lo = shade(rgb(col), 0.86);
    const c = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as P[]).map(([a, b]) => [[x + a * hx, y, z + b * hz], [x + a * hx2, y2, z + b * hz2]] as [V3, V3]);
    c.forEach(([a, d], i) => {
      const [b, e] = c[(i + 1) % 4], w = (i % 2 ? hz : hx) * k, t = (i % 2 ? hz2 : hx2) * k, s = Math.hypot(y2 - y, i % 2 ? hx - hx2 : hz - hz2) * k;
      const q = (p: V3) => this.k.at(...p);
      this.out(key).quad(q(a), q(b), q(e), q(d), lo, [-w, 0, w, 0, t, s, -t, s], rgb(col));
    });
    if (cap && hx2 > 0.05 && hz2 > 0.05) this.flat(rect(x - hx2, x + hx2, z - hz2, z + hz2), y2, col, key);
  }
  /** Hipped roof over a rectangle, eaves reaching out by `over`. */
  hip(x0: number, x1: number, z0: number, z1: number, y: number, rise: number, col: number, over = 0.8, key: MaterialKey = 'tiles'): void {
    const [x, z, hx, hz] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + over, (z1 - z0) / 2 + over];
    const [rx, rz] = hx > hz ? [hx - hz, 0.02] : [0.02, hz - hx];
    this.under(rect(x - hx, x + hx, z - hz, z + hz), y, 0xd8d2c4);
    this.tier(x, z, hx, hz, y, rx, rz, y + rise, col, key, false);
    this.eaves(rect(x - hx, x + hx, z - hz, z + hz), y, 0xe8e2d4);
    const cap = key === 'tiles' || key === 'cleanTiles' ? shadeHex(col, 0.85) : col;
    this.tube([x - rx, y + rise, z - rz], [x + rx, y + rise, z + rz], 0.16, cap, 0.16, 6);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.tube([x + a * hx, y, z + b * hz], [x + a * rx, y + rise, z + b * rz], 0.12, cap, 0.12, 5);
  }
  /** Board along the foot of a roof. */
  eaves(ring: P[], y: number, col: number, h = 0.22): void {
    this.prism(inset(ring, -0.04), y - h * 0.6, y + h * 0.4, col, 'trim', null);
  }
  /** Two slopes with the ridge along x (or along z). */
  gable(x0: number, x1: number, z0: number, z1: number, y: number, rise: number, col: number, o: { alongZ?: boolean; over?: number; wall?: number | null; key?: MaterialKey } = {}): void {
    const { over = 0.6, wall = 0xf3f1ea, key = 'tiles' } = o;
    if (o.alongZ) return this.sub((x0 + x1) / 2, (z0 + z1) / 2, Math.PI / 2).gable(-(z1 - z0) / 2, (z1 - z0) / 2, -(x1 - x0) / 2, (x1 - x0) / 2, y, rise, col, { ...o, alongZ: false });
    const m = (z0 + z1) / 2, h = (z1 - z0) / 2, drop = (over * rise) / h, k = UV[key] ?? 1, s = Math.hypot(h + over, rise + drop) * k, w = (x1 - x0 + over * 2) * k;
    const [a, b] = [x0 - over, x1 + over];
    for (const d of [1, -1]) {
      const [l, r] = d > 0 ? [a, b] : [b, a], e = m + d * (h + over);
      this.quad([l, y - drop, e], [r, y - drop, e], [r, y + rise, m], [l, y + rise, m], col, key, [0, 0, w, 0, w, s, 0, s]);
      this.quad([r, y - drop - 0.14, e], [l, y - drop - 0.14, e], [l, y + rise - 0.14, m], [r, y + rise - 0.14, m], 0xcfc6b4, 'trim');
      this.quad([l, y - drop - 0.2, e], [r, y - drop - 0.2, e], [r, y - drop, e], [l, y - drop, e], 0xe8e2d4, 'trim');
    }
    this.tube([a, y + rise, m], [b, y + rise, m], 0.14, shadeHex(col, 0.85), 0.14, 6);
    if (wall !== null) for (const [x, d] of [[x0, -1], [x1, 1]] as const) this.sub(x, m, (d * Math.PI) / 2).plate([[-h, y - 0.02], [h, y - 0.02], [0, y + rise - 0.05]], -0.15, 0.02, wall, 'plaster');
  }
  /** Chinese roof: a hollow curve down from the ridge, its corners turned up. */
  swept(x: number, z: number, hx: number, hz: number, y: number, rise: number, col: number, o: { lift?: number; ridge?: number; key?: MaterialKey; soffit?: number } = {}): void {
    const { lift = 0.9, ridge = 0xc8452c, key = 'tiles', soffit = 0x9a2a1c } = o, n = 12, m = 5, k = UV[key] ?? 1;
    const at = (u: number, v: number, d: number, off = 0): V3 => [x + u * hx * (0.9 + 0.1 * v), y + rise * (1 - v) ** 1.7 + lift * Math.abs(u) ** 3 * (0.45 + 0.55 * v) + off, z + d * hz * v];
    for (const d of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const [u0, u1] = [-1 + (2 * i) / n, -1 + (2 * (i + 1)) / n].map((u) => u * d), [v0, v1] = [(j + 1) / m, j / m];
      this.quad(at(u0, v0, d), at(u1, v0, d), at(u1, v1, d), at(u0, v1, d), col, key, [u0 * hx * k, -v0 * hz * k, u1 * hx * k, -v0 * hz * k, u1 * hx * k, -v1 * hz * k, u0 * hx * k, -v1 * hz * k]);
      this.quad(at(u1, v0, d, -0.2), at(u0, v0, d, -0.2), at(u0, v1, d, -0.2), at(u1, v1, d, -0.2), soffit, 'trim');
      if (!j) continue;
      if (j === m - 1) this.quad(at(u0, 1, d, -0.2), at(u1, 1, d, -0.2), at(u1, 1, d), at(u0, 1, d), ridge, 'trim');
    }
    const top = spread(-1, 1, 13).map((u): V3 => [x + u * hx * 1.02, y + rise + 0.12 + lift * 1.1 * Math.abs(u) ** 3, z]);
    this.line(top, 0.2, ridge, 6);
    for (const u of [-1, 1]) {
      const [e, s] = [at(u, 0, 1), u * 0.8];
      this.line([[e[0], e[1] + 0.1, z], [e[0] + s, e[1] + 0.6, z], [e[0] + s * 1.3, e[1] + 1.4, z]], 0.13, ridge);
      for (const d of [1, -1]) this.line(range(m + 1).map((j) => at(u, j / m, d, 0.06)), 0.13, ridge, 5);
      // The end wall under the slopes.
      this.sub(x + u * hx * 0.88, z, (u * Math.PI) / 2).plate([[-hz * 0.86, y - 0.4], [hz * 0.86, y - 0.4], [hz * 0.5, y + rise * 0.32 + lift * 0.3], [0, y + rise * 0.98 + lift * 0.3], [-hz * 0.5, y + rise * 0.32 + lift * 0.3]], -0.2, 0, 0xf1ede2);
    }
  }

  // --- Openings -----------------------------------------------------------

  /** A window or dark opening on a wall. `mark` 2: a room behind it, 4: an office. */
  pane(shape: P[], z: number, glass = 0x2b3840, mark = 2, frame: number | null = 0xf4f2ea, border = 0.12): void {
    if (frame !== null) {
      const big = inset(shape.map(([x, y]): P => [x, -y]), -border).map(([x, y]): P => [x, -y]);
      this.plate(big, z - 0.1, z, frame, 'trim', [], false);
    }
    const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // Plain or half-drawn pale curtains only; `mark` 0 is a door or stained glass, with nothing behind it.
    const seed = mark === 2 ? 2.46 + this.rnd() * 0.5 : mark === 4 ? 4.02 + this.rnd() * 0.46 : mark;
    if (shape.length === 4) return this.quad([x0, y0, z + 0.04], [x1, y0, z + 0.04], [x1, y1, z + 0.04], [x0, y1, z + 0.04], glass, 'glass', undefined, seed);
    const pts = shape.map(([x, y]) => new THREE.Vector2(x, y)), b = this.out('glass'), base = b.vertexCount, n = this.k.at(0, 0, 1).map((q, i) => q - this.k.at(0, 0, 0)[i]) as V3;
    for (const [x, y] of shape) b.vertex(this.k.at(x, y, z + 0.04), n, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0), rgb(glass), seed);
    for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const ccw = (pts[j].x - pts[i].x) * (pts[l].y - pts[i].y) - (pts[j].y - pts[i].y) * (pts[l].x - pts[i].x) > 0;
      if (ccw) b.tri(base + i, base + j, base + l);
      else b.tri(base + i, base + l, base + j);
    }
  }
  win(x: number, y: number, w: number, h: number, o: { z?: number; glass?: number; mark?: number; frame?: number | null; sill?: number | null; round?: boolean; shutters?: number; bars?: number } = {}): void {
    const { z = 0.06, frame = 0xf4f2ea } = o;
    this.pane(o.round ? arch(x, w, y, y + h - w / 2) : [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], z, o.glass, o.mark, frame);
    // Glazing bars: a cross in each window.
    const n = o.bars ?? (w > 1.1 ? 2 : 1), top = o.round ? y + h - w / 2 : y + h;
    if (frame !== null) {
      for (let i = 1; i < n; i++) this.box(x - w / 2 + (w * i) / n - 0.04, x - w / 2 + (w * i) / n + 0.04, y, top, z + 0.03, z + 0.08, frame, 'trim', true);
      if (n) this.box(x - w / 2, x + w / 2, y + h * 0.62 - 0.04, y + h * 0.62 + 0.04, z + 0.03, z + 0.08, frame, 'trim', true);
    }
    if (o.sill !== null) this.box(x - w / 2 - 0.2, x + w / 2 + 0.2, y - 0.22, y - 0.08, 0, z + 0.16, o.sill ?? 0xe7e3d8, 'trim', true);
    if (o.shutters) for (const s of [-1, 1]) this.box(x + s * (w * 0.75 + 0.1) - w * 0.25, x + s * (w * 0.75 + 0.1) + w * 0.25, y, top, 0, z + 0.05, o.shutters, 'trim', true);
  }
  /** Rows of windows over a stretch of wall. */
  grid(x0: number, x1: number, y0: number, y1: number, nx: number, ny: number, o: Parameters<Land['win']>[4] & { w?: number; h?: number } = {}): void {
    const [cw, ch] = [(x1 - x0) / nx, (y1 - y0) / ny], w = o.w ?? cw * 0.6, h = o.h ?? ch * 0.62;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) this.win(x0 + (i + 0.5) * cw, y0 + j * ch + (ch - h) / 2, w, h, o);
  }
  /** Storeys of glass in front of the wall this frame stands on. */
  curtain(len: number, y0: number, y1: number, o: GlassLook = {}): void {
    const { floor = 3.9, bay = 4.5, glass = 0x3f5f70, high = 0.8, wide = 0.96, fin = 0, finCol = 0xdfe3e4 } = o;
    const ny = Math.max(1, Math.round((y1 - y0) / floor)), h = (y1 - y0) / ny, nx = Math.max(1, Math.round(len / bay)), w = len / nx, g = rgb(glass);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const [a, b, c, d] = [i * w + (w * (1 - wide)) / 2, (i + 1) * w - (w * (1 - wide)) / 2, y0 + j * h + h * (1 - high) * 0.7, y0 + (j + 1) * h - h * (1 - high) * 0.3];
      this.quad([a, c, 0.12], [b, c, 0.12], [b, d, 0.12], [a, d, 0.12], shade(g, 0.85 + this.rnd() * 0.3), 'glass', undefined, 4.02 + this.rnd() * 0.46);
    }
    if (fin) for (let i = 0; i <= nx; i++) this.box(Math.max(0, i * w - 0.12), Math.min(len, i * w + 0.12), y0, y1, 0, 0.12 + fin, finCol);
  }
  /** A glazed block on an outline. */
  tower(ring: P[], y0: number, y1: number, o: GlassLook = {}): void {
    this.prism(ring, y0, y1, o.wall ?? 0x8b979d, 'trim', 0x8e9294);
    this.walls(ring, (w, l) => w.curtain(l, y0 + (o.from ?? 0), y1, o), 1.4);
  }

  // --- Classical parts ----------------------------------------------------

  column(x: number, z: number, r: number, y0: number, y1: number, col: number, o: { taper?: number; square?: boolean; seg?: number; cap?: number; key?: MaterialKey } = {}): void {
    const t = o.taper ?? 0.84, c = o.cap ?? col, h = Math.min(r * 0.9, (y1 - y0) * 0.1);
    this.block(x, z, r * 2.7, r * 2.7, y0, y0 + h * 0.5, c);
    if (o.square) this.tier(x, z, r, r, y0 + h * 0.5, r * t, r * t, y1 - h, col, o.key ?? 'trim', false);
    else this.lathe(x, z, [[r * 1.22, y0 + h * 0.5], [r * 1.22, y0 + h * 0.9], [r, y0 + h * 1.15], [r * 0.97, y0 + (y1 - y0) * 0.4], [r * t, y1 - h * 1.3], [r * 1.25, y1 - h * 0.5]], col, { seg: o.seg ?? 14, key: o.key });
    this.block(x, z, r * 2.6, r * 2.6, y1 - h * 0.5, y1, c);
  }
  /** Low triangle over a front, with its raised edge. */
  pediment(x0: number, x1: number, y: number, h: number, z0: number, z1: number, col: number, field = shadeHex(col, 0.93)): void {
    const m = (x0 + x1) / 2, t = Math.min(0.6, h * 0.22);
    this.plate([[x0, y], [x1, y], [m, y + h]], z0, z1 - 0.25, field);
    this.plate([[x0 - 0.3, y - 0.02], [x1 + 0.3, y - 0.02], [x1 + 0.3, y + t * 0.6], [m, y + h + t], [x0 - 0.3, y + t * 0.6]], z0, z1, col, 'trim', [[[x0 + t * 2.2, y + t * 0.8], [x1 - t * 2.2, y + t * 0.8], [m, y + h - t * 0.8]]]);
  }
  steps(x0: number, x1: number, z0: number, z1: number, h: number, col: number, n = Math.max(1, Math.round(h / 0.17)), y = 0): void {
    for (let i = 0; i < n; i++) this.box(x0, x1, y + (h * i) / n, y + (h * (i + 1)) / n, z0, z1 - ((z1 - z0) * i) / n, col);
  }
  /** Rail on small posts. */
  rail(pts: P[], y: number, h: number, col: number, o: { step?: number; r?: number; closed?: boolean; solid?: boolean } = {}): void {
    const { step = 0.9, r = 0.05 } = o, all = o.closed ? [...pts, pts[0]] : pts;
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1], all[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05) continue;
      if (o.solid) this.sub((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0])).box(-l / 2 - 0.08, l / 2 + 0.08, y, y + h, -0.09, 0.09, col);
      else {
        this.tube([a[0], y + h, a[1]], [b[0], y + h, b[1]], r * 1.3, col, r * 1.3, 5);
        for (let d = 0; d < l; d += step) this.tube([a[0] + ((b[0] - a[0]) * d) / l, y, a[1] + ((b[1] - a[1]) * d) / l], [a[0] + ((b[0] - a[0]) * d) / l, y + h, a[1] + ((b[1] - a[1]) * d) / l], r, col, r, 4, 'trim', true);
      }
    }
  }
  /** Teeth along the top of a castle wall this frame stands on. */
  battlements(x0: number, x1: number, y: number, z0: number, z1: number, col: number, w = 0.7, h = 0.9): void {
    const n = Math.max(1, Math.round((x1 - x0) / (w * 2)));
    for (const x of spread(x0 + w / 2, x1 - w / 2, n)) this.box(x - w / 2, x + w / 2, y, y + h, z0, z1, col);
  }

  // --- Grounds ------------------------------------------------------------

  pave(ring: P[], col = 0xd6d0c4, y = 0.03): void {
    this.flat(ring, y, col, 'path');
  }
  lawn(ring: P[], y = 0.05): void {
    this.flat(ring, y, 0xffffff, 'grass');
  }
  pool(ring: P[], rim = 0xcfcac0, h = 0.45, w = 0.4, col = 0x4a7f86): void {
    this.flat(ring, h * 0.6, col, 'basin');
    const [r, o] = [outward(ring), inset(ring, -w)];
    this.prism(o, 0, h, rim, 'trim', null);
    r.forEach((a, i) => {
      const j = (i + 1) % r.length;
      this.quad([o[i][0], h, o[i][1]], [o[j][0], h, o[j][1]], [r[j][0], h, r[j][1]], [a[0], h, a[1]], rim, 'trim');
      this.quad([r[j][0], 0, r[j][1]], [a[0], 0, a[1]], [a[0], h, a[1]], [r[j][0], h, r[j][1]], rim, 'trim');
    });
  }
  /** A path of paving along these points. */
  path(pts: P[], w: number, col = 0xc9b7a2, y = 0.12, key: MaterialKey = 'path'): void {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, [nx, nz] = [(-(b[1] - a[1]) / l) * (w / 2), ((b[0] - a[0]) / l) * (w / 2)];
      this.flat([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y, col, key);
      if (i > 1) this.flat(disc(w / 2, 12, a[0], a[1]), y - 0.004, col, key);
    }
  }
  prop(key: PropKey, x: number, z: number, r = 0.2, scale = 1, yaw = this.rnd() * 6): void {
    const p = this.k.spot(x, z);
    this.place(key, p.x, p.z, r, { yaw: this.k.yaw + yaw, scale, tint: 0.88 + this.rnd() * 0.24, y: this.k.y });
  }
  trees(pts: P[], key: PropKey = 'treeRound', scale = 1.3): void {
    for (const [x, z] of pts) this.prop(key, x, z, 0.25, scale * (0.88 + this.rnd() * 0.24));
  }
  /** Water thrown up in an arc. */
  jet(x: number, z: number, dx: number, dz: number, h: number, y = 0.2, r = 0.06): void {
    this.line(range(8).map((i): V3 => { const t = i / 7; return [x + dx * t, y + h * 4 * t * (1 - t) + 0.01, z + dz * t]; }), r, 0xe4f1f5, 4);
  }
  flag(x: number, z: number, h: number, w = 2.4, y = 0): void {
    this.tube([x, y, z], [x, y + h, z], 0.09, 0xeceeee, 0.05, 8);
    this.ball(x, y + h, z, 0.12, 0xd9b04a);
    for (const [i, c] of [[0, 0xf4f3ef], [1, 0xc8202c]] as const) this.box(x + 0.06, x + 0.06 + w, y + h - w * 0.72 + (i * w) / 3, y + h - w * 0.72 + ((i + 1) * w) / 3, z - 0.015, z + 0.015, c);
  }

  // --- Statues ------------------------------------------------------------

  /** A person cast in bronze, `h` metres tall, looking to the front. */
  figure(x: number, z: number, y: number, h: number, col: number, pose: Pose = {}): void {
    const s = h / 1.8, lean = pose.lean ?? 0;
    const v = (p: V3): V3 => [x + p[0] * s, y + p[1] * s, z + (p[2] + lean * p[1]) * s];
    const limb = (a: V3, b: V3, r: number, r2: number) => this.tube(v(a), v(b), r * s, col, r2 * s, 9);
    const joint = (a: V3, r: number, ry = r) => this.ball(...v(a), r * s, col, ry * s, r * s, 10);
    const [fr, fl] = pose.feet ?? [[0.13, 0, 0.02], [-0.13, 0, 0.02]];
    for (const [f, side] of [[fr, 1], [fl, -1]] as const) {
      const hip: V3 = [side * 0.1, 0.92, 0], knee: V3 = [(hip[0] + f[0]) / 2 + side * 0.02, 0.48 + f[1] * 0.5, (hip[2] + f[2]) / 2 + 0.06];
      limb(hip, knee, 0.095, 0.07);
      limb(knee, [f[0], f[1] + 0.06, f[2]], 0.068, 0.045);
      joint(knee, 0.07);
      this.ball(...v([f[0], f[1] + 0.05, f[2] + 0.07]), 0.055 * s, col, 0.05 * s, 0.13 * s, 8);
    }
    this.lathe(v([0, 0, 0])[0], v([0, 1.2, 0])[2], ([[0.13, 0.86], [0.165, 0.95], [0.14, 1.1], [0.185, 1.32], [0.2, 1.42], [0.09, 1.52], [0.055, 1.56]] as P[]).map(([r, q]): P => [r * s, y + q * s]), col, { seg: 14, soft: true, sz: 0.72 });
    if (pose.coat) this.lathe(v([0, 0, 0])[0], v([0, 0.9, 0])[2], ([[0.23, 0.68], [0.2, 0.9], [0.165, 1.12], [0.2, 1.36], [0.14, 1.48]] as P[]).map(([r, q]): P => [r * s, y + q * s]), col, { seg: 14, soft: true, sz: 0.78 });
    limb([0, 1.5, 0], [0, 1.62, 0.01], 0.055, 0.052);
    joint([0, 1.7, 0.015], 0.095, 0.12);
    const arms: Array<[[V3, V3], number]> = [[pose.r ?? [[0.27, 1.13, -0.02], [0.27, 0.86, 0.06]], 1], [pose.l ?? [[-0.27, 1.13, -0.02], [-0.27, 0.86, 0.06]], -1]];
    for (const [[elbow, hand], side] of arms) {
      const sh: V3 = [side * 0.2, 1.41, 0];
      joint(sh, 0.075);
      limb(sh, elbow, 0.062, 0.048);
      joint(elbow, 0.05);
      limb(elbow, hand, 0.047, 0.034);
      joint(hand, 0.05);
    }
  }
  /** A horse `h` metres at the shoulder, running to the front; `phase` moves the legs. */
  horse(x: number, z: number, y: number, h: number, col: number, phase = 0): void {
    const s = h / 1.6, v = (a: number, b: number, c: number): V3 => [x + a * s, y + b * s, z + c * s];
    this.ball(...v(0, 1.2, 0), 0.33 * s, col, 0.36 * s, 0.85 * s, 14);
    this.ball(...v(0, 1.28, 0.55), 0.3 * s, col, 0.38 * s, 0.4 * s, 12);
    this.ball(...v(0, 1.28, -0.6), 0.34 * s, col, 0.37 * s, 0.4 * s, 12);
    this.tube(v(0, 1.35, 0.68), v(0, 2.0, 1.15), 0.24 * s, col, 0.14 * s, 10);
    this.tube(v(0, 2.02, 1.1), v(0, 1.78, 1.62), 0.15 * s, col, 0.08 * s, 9);
    for (const e of [-0.07, 0.07]) this.tube(v(e, 2.1, 1.08), v(e * 1.2, 2.28, 1.1), 0.04 * s, col, 0.01 * s, 5);
    this.line([v(0, 2.12, 1.0), v(0, 1.95, 0.78), v(0, 1.62, 0.55)], 0.09 * s, col);
    this.line([v(0, 1.35, -0.95), v(0, 1.4, -1.3), v(0, 1.0, -1.65)], 0.08 * s, col);
    [[0.17, 0.6, 0], [-0.17, 0.6, 1.4], [0.18, -0.6, 2.6], [-0.18, -0.6, 3.8]].forEach(([a, c, p]) => {
      const w = Math.sin(p + phase), front = c > 0;
      const knee = v(a, 0.72 + 0.12 * Math.abs(w), c + w * 0.4 + (front ? 0.15 : -0.12)), foot = v(a, 0.25 * Math.max(0, w) + 0.06, c + w * 0.75 + (front ? 0.05 : -0.25));
      this.tube(v(a, 1.15, c), knee, 0.13 * s, col, 0.07 * s, 8);
      this.tube(knee, foot, 0.065 * s, col, 0.045 * s, 7);
      this.ball(...foot, 0.075 * s, col, 0.06 * s, 0.09 * s, 7);
    });
  }
}

export function shadeHex(c: number, k: number): number {
  const f = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * k)) << s;
  return f(16) | f(8) | f(0);
}

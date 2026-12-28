// A public building being put up: its walls, the side its entrance is on, the
// open ground in front, and the parts most of them share (window rows, tiled
// roofs, sign boards, flag pole). Styles live in Civic, Worship and Commerce.

import { minAreaBox, pointInPolygon, seededRandom, signedArea, type OrientedBox, type P2 } from '../geo/geometry2d';
import type { Building } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { Kit } from './Kit';
import { rgb, shade, type MeshBatch, type RGB } from './MeshBatch';
import { patternMat, patternUV, type PatternKey } from './PatternArt';
import { placeUV } from './PlaceArt';
import type { StreetIndex } from './RoadBuilder';
import { signRatio, type SignKey } from './SignArt';
import { type Batches, hipRoof, makeWall, type Place, type Wall, WallPen } from './Walls';

type V3 = [number, number, number];
const WHITE: RGB = [1, 1, 1];
const METAL = rgb(0x8f9396);

/** The side for the entrance: long, and looking onto the nearest street with room to walk up to it. */
export function faceOf(walls: Wall[], index: StreetIndex): Wall | null {
  let best: Wall | null = null, low = Infinity;
  for (const w of walls) {
    if (!w.exposed || w.len < 3) continue;
    const pen = new WallPen(w);
    const [x, , z] = pen.at(w.len / 2, 0, 1);
    const road = index.nearestRoad(x, z, 120, (r) => r.cls !== 'path');
    let free = 0;
    while (free < 14) { const p = pen.at(w.len / 2, 0, free + 1.5); if (index.buildingAt(p[0], p[2])) break; free += 1.5; }
    const major = road && /primary|secondary|tertiary/.test(road.road.cls) ? 12 : 0;
    const score = (road?.edge ?? 120) - Math.min(w.len, 32) * 1.1 - Math.min(free, 12) * 3 - major;
    if (score < low) [low, best] = [score, w];
  }
  return best;
}

/** Red over white on a pole, hanging in folds. */
export function flagPole(k: Kit, t: MeshBatch, height = 8.4): void {
  k.box(t, -0.4, 0.4, 0, 0.3, -0.4, 0.4, 0xd9d9d5);
  k.tube(t, [0, 0.3, 0], [0, height, 0], 0.055, 0xe4e6e7, 8, 0.035);
  k.tube(t, [0, height, 0], [0, height + 0.15, 0], 0.08, 0xd6d9da, 8, 0.05, true);
  const N = 8, fold = (i: number): [number, number] => [(i / N) * 1.85 + 0.05, Math.sin(i * 1.15) * 0.13 * (i / N)];
  for (let i = 0; i < N; i++) for (const [c, y] of [[0xd8101a, height - 0.7], [0xf6f6f4, height - 1.3]]) {
    const [x0, z0] = fold(i), [x1, z1] = fold(i + 1), s0 = (i / N) * 0.35, s1 = ((i + 1) / N) * 0.35;
    t.quad(k.at(x0, y - s0, z0), k.at(x1, y - s1, z1), k.at(x1, y + 0.6 - s1, z1), k.at(x0, y + 0.6 - s0, z0), rgb(c));
    t.quad(k.at(x1, y - s1, z1 - 0.01), k.at(x0, y - s0, z0 - 0.01), k.at(x0, y + 0.6 - s0, z0 - 0.01), k.at(x1, y + 0.6 - s1, z1 - 0.01), rgb(c));
  }
}

/** The footprint without corners that change it by less than `least` square metres. */
function plainer(ring: P2[], least: number): P2[] {
  const r = [...ring];
  while (r.length > 4) {
    const cost = r.map((p, i) => Math.abs(signedArea([r[(i + r.length - 1) % r.length], p, r[(i + 1) % r.length]])));
    const i = cost.indexOf(Math.min(...cost));
    if (cost[i] >= Math.max(least, 0.05)) break;
    r.splice(i, 1);
  }
  return r;
}

/** A tiled slope all round a flat middle, for footprints no simple roof fits. */
export function tiledEdge(ring: P2[], h: number, col: RGB, trim: RGB, under: RGB, tiles: MeshBatch, t: MeshBatch): boolean {
  for (const least of [0, 5, 14, 30]) if (edge(plainer(ring, least))) return true;
  return false;
  function edge(r: P2[]): boolean {
    const n = r.length;
    const shift = (d: number): P2[] | null => {
      const q = r.map((p, i): P2 => {
        const a = r[(i + n - 1) % n], c = r[(i + 1) % n];
        const l1 = Math.hypot(p.x - a.x, p.z - a.z) || 1, l2 = Math.hypot(c.x - p.x, c.z - p.z) || 1;
        const [ax, az, bx, bz] = [(p.z - a.z) / l1, -(p.x - a.x) / l1, (c.z - p.z) / l2, -(c.x - p.x) / l2];
        const k = d / Math.max(0.35, 1 + ax * bx + az * bz);
        return { x: p.x + (ax + bx) * k, z: p.z + (az + bz) * k };
      });
      const ok = q.every((p, i) => {
        const c = q[(i + 1) % n], a = r[i], e = r[(i + 1) % n];
        return (c.x - p.x) * (e.x - a.x) + (c.z - p.z) * (e.z - a.z) > 0 && (d > 0 || pointInPolygon(p, r));
      });
      return ok ? q : null;
    };
    const eave = shift(0.75);
    let deep = 0, inner: P2[] | null = null;
    for (const d of [4.5, 3.4, 2.4, 1.6]) if ((inner = shift(-d))) { deep = d; break; }
    if (!eave || !inner) return false;
    const y0 = h + 0.12, y1 = y0 + (deep + 0.75) * 0.5, slope = Math.hypot(deep + 0.75, y1 - y0) * 0.42;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, A = eave[i], B = eave[j], C = inner[j], D = inner[i];
      const l = Math.hypot(B.x - A.x, B.z - A.z) * 0.42;
      tiles.quad([B.x, y0 + 0.2, B.z], [A.x, y0 + 0.2, A.z], [D.x, y1, D.z], [C.x, y1, C.z], shade(col, 0.9), [0, 0, l, 0, l, slope, 0, slope], shade(col, 1.12));
      t.quad([B.x, y0 - 0.1, B.z], [A.x, y0 - 0.1, A.z], [A.x, y0 + 0.2, A.z], [B.x, y0 + 0.2, B.z], trim);
      t.quad([A.x, y0 - 0.1, A.z], [B.x, y0 - 0.1, B.z], [r[j].x, y0 - 0.1, r[j].z], [r[i].x, y0 - 0.1, r[i].z], under);
      tiles.tube([D.x, y1, D.z], [C.x, y1, C.z], 0.1, 0.1, 5, shade(col, 0.9));
      tiles.tube([A.x, y0 + 0.22, A.z], [D.x, y1, D.z], 0.09, 0.09, 5, shade(col, 0.9));
    }
    t.polygon(inner, y1 - 0.12, rgb(0xa9a7a0));
    return true;
  }
}

/** One face of a wall drawn as rows of windows between piers and belts. */
export interface Facade {
  wall: RGB;
  foot?: RGB;
  bay?: number;
  /** Half width, depth, colour. */
  pier?: [number, number, RGB];
  /** Belt at every floor: below, above, depth, colour. */
  belt?: [number, number, number, RGB];
  sill?: number;
  head?: number;
  frame: RGB;
  glass: RGB;
  /** Sort of window for the glass shader: 2 home, 3 barred, 4 office. */
  kind?: 2 | 3 | 4;
  /** First floor that has windows. */
  from?: number;
  /** Little concrete shade over each window. */
  hood?: RGB;
}

export class Site {
  readonly walls: Wall[];
  readonly front: Wall | null;
  readonly box: OrientedBox;
  readonly area: number;
  readonly boxy: boolean;
  readonly h: number;
  readonly floor: number;
  readonly rnd: () => number;
  /** Stands at the middle of the front wall, looking out. */
  readonly k: Kit;
  readonly L: number;
  private taken: Array<[number, number, number, number]> = [];

  constructor(readonly b: Building, readonly index: StreetIndex, readonly out: Batches, readonly world: CollisionWorld, readonly place?: Place) {
    this.walls = b.ring.map((a, i) => makeWall(a, b.ring[(i + 1) % b.ring.length], b, index));
    this.front = faceOf(this.walls, index);
    this.box = minAreaBox(b.ring);
    this.area = Math.abs(signedArea(b.ring));
    this.boxy = this.area / (this.box.hl * this.box.hw * 4) > 0.86;
    this.h = b.height;
    this.floor = b.height / b.levels;
    this.rnd = seededRandom(b.id * 17 + 3);
    this.L = this.front?.len ?? 0;
    if (this.front) {
      const pen = new WallPen(this.front), o = pen.at(this.L / 2, 0, 0);
      this.k = new Kit(o[0], o[2], pen.yaw);
    } else this.k = new Kit(this.box.cx, this.box.cz, 0);
  }

  pens(): WallPen[] {
    return this.walls.map((w) => new WallPen(w));
  }

  clear(x: number, z: number, r: number): boolean {
    const p = this.k.spot(x, z);
    return this.index.isOpen(p.x, p.z, r) && !this.world.blocked(p.x, p.z, r);
  }

  solid(k: Kit, x0: number, x1: number, z0: number, z1: number, h: number): void {
    this.world.addPolygon([k.spot(x0, z0), k.spot(x1, z0), k.spot(x1, z1), k.spot(x0, z1)], h);
  }

  /** How far something may stand out from the front between x0 and x1; 0 where there is no room. */
  reach(x0: number, x1: number, most: number, least: number): number {
    for (let d = most; d >= least; d -= 0.5) {
      let ok = true;
      for (let i = 0; ok && i <= 5; i++) for (let z = 1.2; ok && z <= d + 0.3; z += 0.8) ok = this.clear(x0 + ((x1 - x0) * i) / 5, z, 0.3);
      if (ok) return d;
    }
    return 0;
  }

  /** Keep the way to the door open for whatever is set down later. */
  keep(x: number, z: number, hx: number, hz: number): void {
    this.taken.push([x, z, hx, hz]);
  }

  /** The free spot in front nearest to (x, z) for something 2 hx by 2 hz. */
  settle(x: number, z: number, hx: number, hz: number, far = 12): Kit | null {
    let best: [number, number] | null = null, low = Infinity;
    for (let u = -this.L / 2 - 6; u <= this.L / 2 + 6; u += 1) for (let v = 1 + hz; v <= 20; v += 1) {
      const c = Math.hypot(u - x, v - z);
      if (c >= low || c > far) continue;
      if (this.taken.some(([a, q, ha, hq]) => Math.abs(a - u) < ha + hx + 0.5 && Math.abs(q - v) < hq + hz + 0.5)) continue;
      let ok = true;
      for (let i = -1; ok && i <= 1; i += 0.5) for (let j = -1; ok && j <= 1; j += 1) ok = this.clear(u + hx * i, v + hz * j, 0.3);
      if (ok) [best, low] = [[u, v], c];
    }
    if (!best) return null;
    this.taken.push([best[0], best[1], hx, hz]);
    return this.k.put(best[0], best[1]);
  }

  /** Flat wall in one colour, with the city's plaster wear. */
  plain(pen: WallPen, col: RGB, y0 = 0, y1 = this.h, foot = shade(col, 0.78)): void {
    const p = this.out('plaster'), L = pen.w.len, m = Math.min(y1, y0 + 0.9), top = this.h; // the mark: metres below the top, for the rain streaks
    const uv = (a: number, b: number) => [0, a / 5, L / 5, a / 5, L / 5, b / 5, 0, b / 5];
    pen.panel(p, 0, L, y0, m, 0, foot, uv(y0, m), col, y0 - top - 0.01, m - top - 0.01);
    if (y1 > m) pen.panel(p, 0, L, m, y1, 0, col, uv(m, y1), shade(col, 1.03), m - top - 0.01, y1 - top - 0.01);
  }

  /** Cover part of a wall with a pattern, one picture every `size` metres. */
  pattern(pen: WallPen, key: PatternKey, u0: number, u1: number, y0: number, y1: number, o: number, size: number, tint: RGB = WHITE): void {
    const b = this.out(patternMat(key));
    if (u1 - u0 < 0.05 || y1 - y0 < 0.05) return;
    const n = Math.max(1, Math.round((u1 - u0) / size)), w = (u1 - u0) / n;
    for (let y = y0; y < y1 - 0.01; y += w) {
      const top = Math.min(y1, y + w), v = (top - y) / w;
      for (let i = 0; i < n; i++) pen.panel(b, u0 + i * w, u0 + (i + 1) * w, y, top, o, tint, patternUV(key, 0, 1, 1 - v, 1));
    }
  }

  facade(pen: WallPen, f: Facade): void {
    const { out, floor, b, rnd } = this, t = out('trim'), glass = out('glass'), L = pen.w.len;
    this.plain(pen, f.wall, 0, this.h, f.foot);
    if (!pen.w.exposed || L < 1.8) return;
    const n = Math.max(1, Math.round(L / (f.bay ?? 3.4))), bay = L / n;
    const side = (f.pier?.[0] ?? 0.45) + 0.08;
    for (let l = f.from ?? 0; l < b.levels; l++) {
      const y0 = l * floor + (f.sill ?? 0.95), y1 = (l + 1) * floor - (f.head ?? 0.6);
      for (let i = 0; i < n; i++) {
        const u0 = i * bay + side, u1 = (i + 1) * bay - side;
        if (u1 - u0 < 0.4) continue;
        pen.panel(t, u0 - 0.07, u1 + 0.07, y0 - 0.07, y1 + 0.07, 0.02, f.frame);
        const kind = f.kind ?? 4, parts = kind === 4 ? 1 : Math.max(1, Math.round((u1 - u0) / 0.75)), w = (u1 - u0) / parts, seed = rnd();
        for (let q = 0; q < parts; q++) pen.panel(glass, u0 + q * w + (q ? 0.03 : 0), u0 + (q + 1) * w, y0, y1, 0.035, shade(f.glass, 0.9 + rnd() * 0.25), undefined, undefined, kind === 4 ? (u1 - u0 > 1.6 ? 4.02 : 4.52) + seed * 0.44 : (kind === 3 && l ? 2 : kind) + 0.02 + seed * 0.95);
        if (f.hood) pen.box(t, u0 - 0.12, u1 + 0.12, y1 + 0.1, y1 + 0.18, 0, 0.45, f.hood);
      }
    }
    if (f.belt) for (let l = 1; l < b.levels; l++) pen.box(t, 0, L, l * floor - f.belt[0], l * floor + f.belt[1], 0, f.belt[2], f.belt[3]);
    if (f.pier) for (let i = 0; i <= n; i++) pen.box(t, Math.max(0, i * bay - f.pier[0]), Math.min(L, i * bay + f.pier[0]), 0, this.h, 0, f.pier[1], f.pier[2]);
  }

  /** Hipped tiles where the footprint is simple, else a tiled slope round a flat middle. */
  tiled(col: RGB, trim: RGB, pitch = 0.42, y = this.h, wall: RGB = rgb(0xb3b0a8)): void {
    const tiles = this.out('cleanTiles'), t = this.out('trim');
    t.polygon(this.b.ring, y + 0.05, shade(wall, 0.7));
    if (this.boxy && this.box.hw < 15) {
      hipRoof(this.box, y + 0.22, tiles, t, col, pitch);
      for (const pen of this.pens()) pen.box(t, -0.3, pen.w.len + 0.3, y - 0.1, y + 0.16, 0, 0.42, trim);
    } else tiledEdge(this.b.ring, y, col, trim, shade(trim, 0.7), tiles, t);
  }

  /** Flat roof behind a parapet, with air handling where there is room. */
  flat(wall: RGB, cap: RGB, up = 0.8, units = 3): void {
    const { box, b, h, rnd } = this, t = this.out('trim');
    this.out('plaster').polygon(b.ring, h + 0.04, rgb(0x9d9a92), 0.2);
    for (const pen of this.pens()) {
      pen.box(t, -0.02, pen.w.len + 0.02, h - 0.02, h + up, -0.2, 0.05, wall);
      pen.box(t, -0.05, pen.w.len + 0.05, h + up, h + up + 0.14, -0.25, 0.14, cap);
    }
    for (let i = 0; i < units; i++) {
      const u = (rnd() - 0.5) * box.hl * 1.4, v = (rnd() - 0.5) * box.hw * 1.2;
      const p = { x: box.cx + box.ux * u - box.uz * v, z: box.cz + box.uz * u + box.ux * v };
      if ([[1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]].every(([x, z]) => pointInPolygon({ x: p.x + x, z: p.z + z }, b.ring))) t.box(p.x, h + 0.65, p.z, 2, 1.2, 1.3, rgb(0xb9bcbc), Math.atan2(-box.uz, box.ux));
    }
  }

  /** Name board at most `wide` by `high`, its middle at (x, y) and its back at `z`; returns its half width. */
  board(k: Kit, key: SignKey, x: number, y: number, z: number, wide: number, high: number): number {
    const w = Math.min(wide, high * signRatio(key)), h = w / signRatio(key);
    k.box(this.out('trim'), x - w / 2 - 0.05, x + w / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05, z, z + 0.08, METAL);
    k.panel(this.out('places'), x - w / 2, x + w / 2, y - h / 2, y + h / 2, z + 0.088, WHITE, placeUV(key));
    return w / 2;
  }

  /** The board on a low wall of its own by the street. */
  monument(key: SignKey, x: number, z: number, col: number, high = 0.62): void {
    const w = high * signRatio(key) / 2, k = this.settle(x, z, w + 0.35, 0.35);
    if (!k) return;
    const t = this.out('trim');
    k.box(t, -w - 0.3, w + 0.3, 0, 0.45, -0.25, 0.25, 0x6f7274);
    k.box(t, -w - 0.2, w + 0.2, 0.45, 0.75 + high, -0.14, 0.14, col);
    this.board(k, key, 0, 0.62 + high / 2, 0.14, w * 2, high);
    this.solid(k, -w - 0.3, w + 0.3, -0.25, 0.25, 0.8 + high);
  }

  flag(x: number, z: number): void {
    const k = this.settle(x, z, 0.4, 0.4);
    if (!k) return;
    flagPole(k, this.out('trim'));
    this.solid(k, -0.2, 0.2, -0.2, 0.2, 8);
  }

  /** Slab on two columns over the entrance; it keeps close to the wall where there is no room to stand. */
  porch(x0: number, x1: number, y0: number, y1: number, col: RGB, post: RGB, most = 4, cap: RGB = shade(col, 1.15)): number {
    const t = this.out('trim'), k = this.k, d = this.reach(x0, x1, most, 1.5), o = d || 1.1;
    k.box(t, x0, x1, y0, y1, 0, o, col);
    k.box(t, x0 - 0.1, x1 + 0.1, y1, y1 + 0.12, 0, o + 0.1, cap);
    if (d) for (const x of [x0 + 0.35, x1 - 0.35]) {
      k.box(t, x - 0.2, x + 0.2, 0, y0, d - 0.55, d - 0.15, post);
      this.solid(k, x - 0.2, x + 0.2, d - 0.55, d - 0.15, y0);
    }
    const lamp = this.out('lamp');
    for (let x = x0 + 0.9; x < x1 - 0.4; x += 2.2) k.box(lamp, x - 0.25, x + 0.25, y0 - 0.03, y0, o * 0.5 - 0.09, o * 0.5 + 0.09, 0xfff1cf);
    this.keep((x0 + x1) / 2, o / 2 + 1.5, (x1 - x0) / 2, o / 2 + 1.5);
    this.glow(x0, x1, o);
    return o;
  }

  /** Light from the door on the ground after dark. */
  glow(x0: number, x1: number, d: number): void {
    const k = this.k;
    this.out('pool').quad(k.at(x0 - 1, 0.17, d + 3), k.at(x1 + 1, 0.17, d + 3), k.at(x1 + 1, 0.17, -0.5), k.at(x0 - 1, 0.17, -0.5), [0.32, 0.3, 0.24]);
  }

  /** A picture from the pattern sheet on the front, such as a door. */
  picture(key: PatternKey, x0: number, x1: number, y0: number, y1: number, z: number, tint: RGB = WHITE, k = this.k): void {
    k.panel(this.out(patternMat(key)), x0, x1, y0, y1, z, tint, patternUV(key));
  }

  /** An opening with a round or pointed head, as a fan of triangles. */
  arch(k: Kit, b: MeshBatch, x: number, hw: number, y0: number, y1: number, z: number, col: RGB, pointed = 0, uv?: PatternKey): void {
    const rise = hw * (1 + pointed * 0.6), spring = y1 - rise, pts: Array<[number, number]> = [[-hw, y0], [hw, y0]];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI, c = Math.cos(a);
      pts.push([hw * c, spring + rise * (pointed ? Math.pow(1 - Math.pow(Math.abs(c), 1.5), 0.8) : Math.sin(a))]);
    }
    const at = uv ? (p: [number, number]) => patternUV(uv, (p[0] + hw) / (2 * hw), 1, (p[1] - y0) / (y1 - y0), 1).slice(0, 2) : (p: [number, number]) => [(p[0] + hw) / (2 * hw), (p[1] - y0) / (y1 - y0)];
    const mid: [number, number] = [0, (y0 + spring) / 2], P = (p: [number, number]): V3 => k.at(x + p[0], p[1], z);
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      b.triangle(P(mid), P(p), P(q), col, [...at(mid), ...at(p), ...at(q)]);
    });
  }
}

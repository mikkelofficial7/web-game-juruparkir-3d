// The inside of a minimarket with a parking lot of its own: a room behind the front
// of its building with an open door, shelves, coolers and a till. The room is cut
// out of the solid footprint, so everybody can walk in.

import { closestOnSegment, pointInPolygon, type P2 } from '../geo/geometry2d';
import type { Building } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { shopDoor } from '../sim/Door';
import type { Mart, MartSpot } from '../sim/Mart';
import { BRANDS, brandFor } from './Brands';
import { rgb, type RGB } from './MeshBatch';
import type { StreetIndex } from './RoadBuilder';
import { type Batches, makeWall, type Wall, WallPen } from './Walls';

/** The brands that are minimarkets (see Brands), with the two colours their cashiers wear. */
export const MINIMARKET: ReadonlyMap<string, readonly [number, number]> = new Map([
  ['indomerat', [0x0055a5, 0xffd400]], ['alfamerat', [0xe31b23, 0xffd200]], ['alfamedi', [0xe31b23, 0x0a4ea2]], ['familimerat', [0x00a040, 0x0085ca]],
]);
/** Those of a shop without a known name. */
const PLAIN = [[0x0055a5, 0xffd400], [0xd8231d, 0xffd400], [0x1d6fd1, 0xe2231a]] as const;
export const coloursOf = (id: number, sign?: number): readonly [number, number] =>
  (sign !== undefined && MINIMARKET.get(BRANDS[sign].id)) || PLAIN[Math.abs(id) % 3];

export const SIDE = 0.35, AISLE = 1.15;
const COOLER = 0.5, GONDOLA = 0.7;
/** Between the till and the first shelves (m from the front). */
export const LANE = 1.85, SHELF = 2.3, TILL = 1.4;
/** Thickness of the glazed front. */
export const GLASS = 0.16;

export interface Rect { u0: number; u1: number; v0: number; v1: number; high: number }
/** A room `W` wide and `D` deep seen from its door: u along the front, v inward. */
interface Plan {
  W: number;
  D: number;
  door: [number, number];
  till: Rect;
  left: Rect;
  right: Rect;
  cooler: Rect;
  gondolas: Rect[];
  spots: Array<{ u: number; v: number; side: 1 | -1 }>;
}

export function planRoom(W: number, D: number): Plan {
  const tw = Math.min(2.4, Math.max(1, W * 0.25)), wide = W < 4.2 ? 1.4 : 1.7;
  const mid = W < 5.2 ? (W - tw) / 2 : W / 2;
  const end = D - COOLER, long = end - AISLE - SHELF;
  const across = W - 2 * SIDE;
  const n = long < 0.8 ? 0 : Math.max(0, Math.floor((across - AISLE) / (GONDOLA + AISLE)));
  const aisle = (across - n * GONDOLA) / (n + 1);
  const gondolas: Rect[] = [];
  const spots: Plan['spots'] = [];
  for (let k = 0; k <= n; k++) {
    const u = SIDE + k * (aisle + GONDOLA);
    if (k < n) gondolas.push({ u0: u + aisle, u1: u + aisle + GONDOLA, v0: SHELF, v1: end - AISLE, high: 1.4 });
    let i = k;
    for (let v = Math.min(SHELF + 0.4, end - 0.55); v <= end - 0.5; v += 1.3) spots.push({ u: u + aisle / 2, v, side: i++ % 2 ? 1 : -1 });
  }
  return {
    W, D, door: [mid - wide / 2, mid + wide / 2], gondolas, spots,
    till: { u0: W - tw, u1: W, v0: 0.95, v1: TILL, high: 1 },
    left: { u0: 0, u1: SIDE, v0: 1.1, v1: end, high: 2 },
    right: { u0: W - SIDE, u1: W, v0: SHELF, v1: end, high: 2 },
    cooler: { u0: 0, u1: W, v0: end, v1: D, high: 2.2 },
  };
}

/** A room behind part of a wall, starting `u0` along it: a minimarket's or a clothes shop's (see Shop). */
export interface RoomBase {
  wall: Wall;
  u0: number;
  plan: { W: number; D: number; door: [number, number] };
  floor: number;
  roof: number;
}
export interface MartRoom extends RoomBase {
  plan: Plan;
}

/** What is solid of a building with this room in it: the walls all round, open at the door. */
export function hollow(ring: readonly P2[], edge: number, r: { wall: Wall; u0: number; plan: { W: number; D: number; door: [number, number] } }): P2[] {
  const pen = new WallPen(r.wall), { W, D, door } = r.plan;
  const at = (u: number, v: number): P2 => { const p = pen.at(r.u0 + u, 0, -v); return { x: p[0], z: p[2] }; };
  return ring.flatMap((p, i) => (i !== edge ? [p] : [
    p, at(door[0], 0), at(door[0], GLASS), at(0, GLASS), at(0, D), at(W, D), at(W, GLASS), at(door[1], GLASS), at(door[1], 0),
  ]));
}

/** Make the room known: its floor, its furniture, and the way in. */
export function openMart(id: number, r: MartRoom, world: CollisionWorld, colours: readonly [number, number]): Mart {
  const pen = new WallPen(r.wall), { W, D, door, till, spots } = r.plan, w = r.wall;
  const at = (u: number, v: number): P2 => { const p = pen.at(r.u0 + u, 0, -v); return { x: p[0], z: p[2] }; };
  const box = (b: Rect): P2[] => [at(b.u0, b.v0), at(b.u1, b.v0), at(b.u1, b.v1), at(b.u0, b.v1)];
  const { left, right, cooler, gondolas } = r.plan;
  for (const b of [left, right, cooler, ...gondolas, { ...till, v0: 0 }]) world.addPolygon(box(b), b.high);
  const room = [at(0, 0), at(W, 0), at(W, D), at(0, D)];
  world.addPavement(room, r.floor);
  const mid = (door[0] + door[1]) / 2, front = at(mid, -1), way = at(mid, -1.2);
  const mart: Mart = {
    id, layer: world.layer, room, floor: r.floor, roof: r.roof, front,
    door: shopDoor(at(door[0], 0), at(door[1], 0), w, r.floor, r.roof - 0.12),
    doorway: { ...way, h: pen.yaw, hw: 0.95, hl: 1.2 },
    colours,
    keeper: { ...at((till.u0 + till.u1) / 2, 0.5), h: Math.atan2(-w.nx, -w.nz) },
    spots: spots.map((s): MartSpot => ({
      path: [front, at(mid, 0.8), at(mid, LANE), at(s.u, LANE), at(s.u, s.v)],
      h: Math.atan2(w.dx * s.side, w.dz * s.side), used: 0,
    })),
    till: { at: at((till.u0 + till.u1) / 2, LANE), h: Math.atan2(w.nx, w.nz), by: null, serving: 0, sold: 0 },
  };
  world.addMart(mart);
  return mart;
}

const FLOOR = rgb(0xe4e1d8), WALL = rgb(0xf1eee5), CEILING = rgb(0xe6e3db), FRAME = rgb(0x5b6266), RACK = rgb(0xd0ccc2);

/** Floor, walls, ceiling, goods and till. `front`: colours of the glazed front, where the building has none of its own. */
export function drawMart(r: MartRoom, out: Batches, front?: readonly [RGB, RGB]): void {
  const pen = new WallPen(r.wall), { W, D, door, till, gondolas } = r.plan;
  const { floor: y0, roof: y1 } = r;
  // Under a low ceiling the tall shelves are lower.
  const [left, right, cooler] = [r.plan.left, r.plan.right, r.plan.cooler].map((b) => ({ ...b, high: Math.min(b.high, y1 - y0 - 0.15) }));
  const at = (u: number, y: number, v: number) => pen.at(r.u0 + u, y, -v);
  const room = out('room'), trim = out('trim'), shelves = out('shelves'), lamp = out('lamp');
  const box = (key: ReturnType<Batches>, b: Omit<Rect, 'high'>, a: number, c: number, col: RGB) => pen.box(key, r.u0 + b.u0, r.u0 + b.u1, a, c, -b.v1, -b.v0, col);
  /** An upright face from a to b, seen from the side on the right of somebody walking that way with the room's front behind them. */
  const face = (b: ReturnType<Batches>, a: [number, number], c: [number, number], lo: number, hi: number, col: RGB, uv?: number[]) =>
    b.quad(at(a[0], lo, a[1]), at(c[0], lo, c[1]), at(c[0], hi, c[1]), at(a[0], hi, a[1]), col, uv);
  const goods = (a: [number, number], c: [number, number], lo: number, hi: number, from: number) => {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) / 4.5;
    face(shelves, a, c, lo, hi, [1, 1, 1], [from, 0, from + l, 0, from + l, 1, from, 1]);
  };
  room.quad(at(0, y0, D), at(W, y0, D), at(W, y0, 0), at(0, y0, 0), FLOOR);
  room.quad(at(0, y1, 0), at(W, y1, 0), at(W, y1, D), at(0, y1, D), CEILING);
  face(room, [0, D], [0, 0], y0, y1, WALL);
  face(room, [W, 0], [W, D], y0, y1, WALL);
  face(room, [W, D], [0, D], y0, y1, WALL);
  for (let v = 1.2; v < D - 0.4; v += 2) for (let u = W / 2 - Math.floor((W - 1.6) / 6) * 1.5; u < W - 0.7; u += 3) box(lamp, { u0: u - 0.6, u1: u + 0.6, v0: v - 0.1, v1: v + 0.1 }, y1 - 0.06, y1 - 0.01, [1, 1, 1]);

  // Along the walls, then the islands with goods on all four sides.
  for (const b of [left, right, cooler]) box(trim, b, y0, y0 + b.high, RACK);
  const e = 0.006;
  goods([left.u1 + e, left.v1], [left.u1 + e, left.v0], y0 + 0.08, y0 + left.high - 0.04, 0.1);
  goods([right.u0 - e, right.v0], [right.u0 - e, right.v1], y0 + 0.08, y0 + right.high - 0.04, 0.6);
  goods([cooler.u1, cooler.v0 - e], [cooler.u0, cooler.v0 - e], y0 + 0.08, y0 + cooler.high - 0.04, 0.35);
  gondolas.forEach((g, i) => {
    box(trim, g, y0, y0 + g.high, RACK);
    const [a, b] = [y0 + 0.08, y0 + g.high - 0.04];
    goods([g.u1 + e, g.v1], [g.u1 + e, g.v0], a, b, i * 0.37);
    goods([g.u0 - e, g.v0], [g.u0 - e, g.v1], a, b, i * 0.37 + 0.5);
    goods([g.u1, g.v0 - e], [g.u0, g.v0 - e], a, b, i * 0.21);
    goods([g.u0, g.v1 + e], [g.u1, g.v1 + e], a, b, i * 0.21 + 0.4);
  });
  // The till, with its screen.
  box(trim, till, y0, y0 + 0.95, rgb(0x0055a5));
  box(trim, { ...till, v0: till.v0 - 0.04, v1: till.v1 + 0.04 }, y0 + 0.95, y0 + 1, rgb(0xe9e7df));
  const c = (till.u0 + till.u1) / 2 + 0.33; // beside the cashier, not in front of their face
  box(trim, { u0: c - 0.15, u1: c + 0.15, v0: 1.1, v1: 1.15 }, y0 + 1.04, y0 + 1.27, rgb(0x2a2c2f));
  box(trim, { u0: c - 0.03, u1: c + 0.03, v0: 1.08, v1: 1.17 }, y0 + 1, y0 + 1.05, rgb(0x2a2c2f));
  if (!front) return;

  // Glazed front: a low wall in the shop's colours, slim frames, and the door left open.
  box(trim, { u0: door[0], u1: door[1], v0: -0.05, v1: GLASS }, 0, y0 + 0.005, rgb(0x3b3f42));
  for (const [a, b] of [[0, door[0]], [door[1], W]]) {
    if (b - a < 0.05) continue;
    box(trim, { u0: a, u1: b, v0: 0, v1: GLASS }, 0, 0.5, front[0]);
    box(trim, { u0: a, u1: b, v0: -0.012, v1: GLASS }, 0.5, 0.57, front[1]);
    const n = Math.max(1, Math.round((b - a) / 1.5));
    for (let i = 0; i <= n; i++) {
      const u = a + ((b - a) * i) / n;
      box(trim, { u0: Math.max(0, u - 0.04), u1: Math.min(W, u + 0.04), v0: 0.03, v1: 0.12 }, 0.5, y1, FRAME);
    }
  }
  box(trim, { u0: 0, u1: W, v0: 0, v1: GLASS }, y1 - 0.12, y1, FRAME);
}

/** Which units of a shop front the minimarket could take, the best first, and whose name it carries. */
function unitsOf(b: Building, len: number, brands: number[]): { runs: Array<[number, number]>; uw: number; sign?: number } | null {
  const units = Math.max(1, Math.round(len / 4.6)), uw = len / units;
  const isMart = (n: number) => MINIMARKET.has(BRANDS[n].id);
  const own = brands.findIndex(isMart), sign = own < 0 ? undefined : brands[own];
  // Under its own name if that is one of the chains', else beside the shops that have one.
  const home = own < 0 ? brands.length : own;
  const free = (i: number) => i < units && (units <= 2 && own >= 0 || i >= brands.length || isMart(brands[i]));
  const runs: Array<[number, number]> = [];
  for (let n = 3; n > 0; n--) for (let i = 0; i + n <= units; i++) if (Array.from({ length: n }, (_, k) => free(i + k)).every(Boolean)) runs.push([i, i + n - 1]);
  const off = ([i, j]: [number, number]) => (home >= i && home <= j ? 0 : 1);
  runs.sort((x, y) => off(x) - off(y) || y[1] - y[0] - (x[1] - x[0]) || Math.abs(x[0] - home) - Math.abs(y[0] - home));
  return runs.length ? { runs, uw, sign } : null;
}

export interface BuildingMart {
  edge: number;
  room: RoomBase;
  /** A clothes or shoe shop rather than a minimarket: its own room (see Shop). */
  shop?: import('./Shop').ShopRoom;
  first: number;
  last: number;
  sign?: number;
}
const known = new WeakMap<Building, BuildingMart | null>();
/** The minimarket's room of one that is not a clothes shop. */
export const martRoom = (m: BuildingMart): MartRoom => m.room as MartRoom;

/** The room of a minimarket people can walk into, or null: not one, or no room for it. */
export function martOf(b: Building, index: StreetIndex): BuildingMart | null {
  let m = known.get(b);
  if (m === undefined) known.set(b, (m = work(b, index)));
  return m;
}

/** A room from `u0` to `u1` along the wall of edge `edge`, `D` deep, clear of the other walls of the building. */
export function roomFits(b: Building, edge: number, pen: WallPen, u0: number, u1: number, D: number, fine = false): boolean {
  const n = b.ring.length;
  const at = (u: number, v: number): P2 => { const q = pen.at(u, 0, -v); return { x: q[0], z: q[2] }; };
  const k1 = fine ? Math.max(8, Math.ceil(D)) : 8, w1 = fine ? Math.max(8, Math.ceil(u1 - u0)) : 8;
  const qs = [...Array.from({ length: w1 + 1 }, (_, k) => at(u0 + ((u1 - u0) * k) / w1, D)), ...Array.from({ length: k1 + 1 }, (_, k) => [at(u0, 0.3 + ((D - 0.3) * k) / k1), at(u1, 0.3 + ((D - 0.3) * k) / k1)]).flat()];
  for (const q of qs) {
    if (!pointInPolygon(q, b.ring)) return false;
    for (let i = 0; i < n; i++) {
      const [a, c] = [b.ring[i], b.ring[(i + 1) % n]];
      if (i !== edge && closestOnSegment(q.x, q.z, a.x, a.z, c.x, c.z).d < 0.1) return false;
    }
  }
  return true;
}

function work(b: Building, index: StreetIndex): BuildingMart | null {
  const roof = Math.min(b.height / b.levels, 3.7) - 0.95;
  if (roof < 2.1) return null;
  const brands = [b.name, ...(b.tenants ?? [])].map(brandFor).filter((i) => i >= 0);
  const n = b.ring.length;
  let best: BuildingMart | null = null, most = 0;
  b.ring.forEach((p, edge) => {
    const wall = makeWall(p, b.ring[(edge + 1) % n], b, index);
    if (!wall.exposed || wall.len < 3.6 || wall.gap > 40) return;
    const pen = new WallPen(wall), units = unitsOf(b, wall.len, brands);
    if (!units) return;
    const fits = (u0: number, u1: number, D: number) => roomFits(b, edge, pen, u0, u1, D);
    for (const [first, last] of units.runs) {
      const u0 = first * units.uw + 0.26, u1 = (last + 1) * units.uw - 0.26, W = u1 - u0;
      if (W < 3.1) continue;
      let D = 9;
      while (D >= 3.4 && !fits(u0, u1, D)) D -= 0.4;
      if (D < 3.4) continue;
      // The front nearest the street, unless another gives far more room.
      const score = Math.min(W * D, 60) / (6 + wall.gap);
      if (score <= most) break;
      const plan = planRoom(W, D), mid = u0 + (plan.door[0] + plan.door[1]) / 2;
      if ([0.6, 1.3].some((o) => { const q = pen.at(mid, 0, o); return index.buildingAt(q[0], q[2], b); })) continue;
      most = score;
      best = { edge, first, last, sign: units.sign, room: { wall, u0, plan, floor: 0.12, roof } };
      break;
    }
  });
  return best;
}

/** A footprint as people bump into it; the minimarkets among `marts` are solid only round their room. */
export function addSolid(b: Building, index: StreetIndex, marts: ReadonlySet<Building>, world: CollisionWorld): void {
  const m = marts.has(b) ? martOf(b, index) : null;
  world.addPolygon(m ? hollow(b.ring, m.edge, m.room) : b.ring, b.height);
  if (m) openMart(b.id, martRoom(m), world, coloursOf(b.id, m.sign));
}

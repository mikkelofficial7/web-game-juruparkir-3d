// A clothes or shoe shop or a barber's people walk into, like the minimarkets (see Mart): a room behind the
// front of its building with an open door, racks of clothes or shelves of shoes, and two tills,
// a man at one and a woman at the other; in one no wider than a ruko a single till with the door beside it. Clothes shops have a fitting room. In a building of more floors a flight of stairs runs up
// along its left-hand wall (seen from the door) to each floor above, laid out as the ground floor but without the tills
// (see sim/Storeys for who stands on which floor). A barber's has only the ground floor: chairs in front of mirrors, no till (one pays the barber) and a bench to wait on;
// or it is the floor above a clothes or shoe shop mapped in the same building (`upper`).

import { shopDoor } from '../sim/Door';
import type { P2 } from '../geo/geometry2d';
import type { Boutique, Building } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { Mart, MartBooth, MartChair, MartSpot, Till } from '../sim/Mart';
import { AISLE, type BuildingMart, GLASS, LANE, type Rect, type RoomBase, roomFits, SHELF, SIDE, TILL } from './Mart';
import { type MeshBatch, rgb, type RGB, shade } from './MeshBatch';
import { chairFoot, drawChair } from './BarberChair';
import { fittingSign, LOOKS, saleFigures, salePlain, saleWords, UP_TO } from './SaleArt';
import { sneaker } from './Sneaker';

type V3 = [number, number, number];
import type { StreetIndex } from './RoadBuilder';
import { type Batches, makeWall, WallPen } from './Walls';

/** What the two cashiers wear, always the same: navy with white for him, maroon with white for her. */
export const SHOP_CASHIERS = { man: [0x23395d, 0xf2efe6], woman: [0x8c1d40, 0xf2efe6] } as const;

/** Stair: how wide, the room left at its head, and how steep it may be (run per metre of rise). */
const STAIR_W = 1, LANDING = 1, STEEP = 1.15, EASY = 1.6;
/** The racks along the walls, and the depth of those at the back. */
const RACK_H = 1.9, BACK = 0.45;
/** From this width there are two tills, the door between them; the narrowest room is that of one ruko. */
const WIDE = 4.2, RUKO = 2.8;
/** The fitting room: how wide and deep, and how high. */
const BOOTH = 1.05, BOOTH_H = 2.05;

export interface ShopPlan {
  W: number;
  D: number;
  door: [number, number];
  /** One or two; none at a barber's. */
  tills: Rect[];
  /** To wait on, at a barber's. */
  bench?: Rect;
  /** `face`: at a barber's, the way the mirror or the chair looks along u. */
  racks: Array<Rect & { face?: number }>;
  islands: Array<Rect & { face?: number }>;
  spots: Array<{ u: number; v: number; side: 1 | -1 }>;
  /** From its foot (`v0`, at the front) to its head (`v1`), between `u0` and `u1`. */
  stair: Rect | null;
  /** The fitting room of a clothes shop, in a corner at the back, its curtain toward the door. */
  booth?: Rect;
}

export interface ShopRoom extends RoomBase {
  id: number;
  plan: ShopPlan;
  kind: Boutique;
  storeys: number;
  /** From one floor to the next (m). */
  rise: number;
  /** The barber's on the floor above. */
  upper?: ShopPlan;
}

/** What stands at the front of a room `W` wide: the door between two tills, or beside the only one. */
function planFront(W: number): { door: [number, number]; tills: Rect[] } | null {
  if (W < RUKO) return null;
  const till = (u0: number, u1: number): Rect => ({ u0, u1, v0: 0.95, v1: TILL, high: 1 });
  if (W < WIDE) return { door: [W - 0.3 - (W < 3.1 ? 1.1 : 1.3), W - 0.3], tills: [till(0, 1.1)] };
  const tw = Math.min(1.8, Math.max(1.1, W * 0.2)), wide = W < 5 ? 1.3 : 1.6;
  return { door: [W / 2 - wide / 2, W / 2 + wide / 2], tills: [till(0, tw), till(W - tw, W)] };
}

/** A shop `W` wide and `D` deep from its door, or null when a till and a door do not fit across. */
export function planShop(W: number, D: number, kind: Boutique, rise: number, levels: number): ShopPlan | null {
  if (kind === 'barber') return planBarber(W, D);
  const front = planFront(W);
  if (!front) return null;
  const end = D - BACK;
  let stair: Rect | null = null;
  if (levels > 1 && W >= WIDE) {
    const head = D - 0.15 - LANDING, L = Math.min(head - SHELF - 0.2, rise * EASY);
    if (L >= rise * STEEP) stair = { u0: W - 0.15 - STAIR_W, u1: W - 0.15, v0: head - L, v1: head, high: 0 };
  }
  const right = stair ? stair.u0 - 0.15 : W - SIDE;
  const booth: Rect | undefined = kind === 'clothes' ? { u0: 0, u1: BOOTH, v0: D - BOOTH, v1: D, high: BOOTH_H } : undefined;
  const racks: Rect[] = [{ u0: booth ? BOOTH + 0.02 : 0, u1: stair ? right : W, v0: end, v1: D, high: RACK_H }];
  const side = booth ? booth.v0 - 0.02 : end;
  if (side - 2 > 0.5) racks.unshift({ u0: 0, u1: SIDE, v0: 2, v1: side, high: RACK_H });
  if (!stair) racks.push({ u0: W - SIDE, u1: W, v0: SHELF, v1: end, high: RACK_H });
  const GW = kind === 'clothes' ? 0.75 : 0.85, v0 = SHELF + 0.1, v1 = end - AISLE;
  const across = right - SIDE;
  const n = v1 - v0 < 0.8 ? 0 : Math.max(0, Math.floor((across - AISLE) / (GW + AISLE)));
  const aisle = (across - n * GW) / (n + 1);
  const islands: Rect[] = [];
  const spots: ShopPlan['spots'] = [];
  for (let k = 0; k <= n; k++) {
    const u = SIDE + k * (aisle + GW);
    if (k < n) islands.push({ u0: u + aisle, u1: u + aisle + GW, v0, v1, high: kind === 'clothes' ? 1.35 : 1.05 });
    let i = k;
    for (let v = Math.min(SHELF + 0.4, end - 0.55); v <= end - 0.5; v += 1.3) {
      // Nobody stands in front of the curtain.
      if (booth && u + aisle / 2 < BOOTH + 0.4 && v > booth.v0 - 1) continue;
      spots.push({ u: u + aisle / 2, v, side: i++ % 2 ? 1 : -1 });
    }
  }
  return { W, D, ...front, racks, islands, spots, stair, ...(booth ? { booth } : {}) };
}

/** How deep the shelf under a mirror is, how far apart the chairs are, and where one stands from the wall. */
const MIRROR = 0.35, CHAIRS = 1.55, CHAIR_U = 1.15;
/** How high a row of mirrors in the middle of the room is. */
const PARTITION = 2;

/** A barber's: mirrors along both walls with chairs before them (`islands`), and a bench beside the door.
 * In one no wider than a ruko there are mirrors along one wall, and no bench. In a wide one there are more rows in the middle, mirrors back to back. Along the stairs there are none. */
function planBarber(W: number, D: number, stair: Rect | null = null): ShopPlan | null {
  const front = planFront(W);
  if (!front) return null;
  const racks: ShopPlan['racks'] = [], islands: ShopPlan['islands'] = [], from = Math.min(2.5, D - 0.1 - CHAIRS), n = Math.max(1, Math.floor((D - 0.3 - from) / CHAIRS));
  /** A row of `rows` chairs before mirrors at `wall`, which look toward `face`. */
  const row = (wall: number, face: number, rows: number, high: number) => {
    racks.push({ u0: face > 0 ? wall : wall - MIRROR, u1: face > 0 ? wall + MIRROR : wall, v0: from, v1: from + rows * CHAIRS, high, face });
    for (let i = 0; i < rows; i++) {
      const u = wall + face * CHAIR_U, v = from + (i + 0.5) * CHAIRS;
      islands.push({ u0: u - 0.3, u1: u + 0.3, v0: v - 0.3, v1: v + 0.3, high: 1.15, face: -face });
    }
  };
  row(0, 1, n, 0.85);
  if (!stair && W >= WIDE) row(W, -1, n, 0.85);
  // As many as leave room to walk between them and behind them.
  const half = CHAIR_U + 0.3, left = half, right = stair ? stair.u0 : W - half, rows = Math.floor((D - 1.1 - from) / CHAIRS);
  const mids = rows < 1 ? 0 : Math.max(0, Math.floor((right - left - 1.4) / (2 * half + 1.4))), gap = (right - left - mids * 2 * half) / (mids + 1);
  for (let k = 0; k < mids; k++) {
    const u = left + gap + half + k * (2 * half + gap);
    row(u, 1, rows, PARTITION);
    row(u, -1, rows, PARTITION);
  }
  return { W, D, door: front.door, racks, islands, spots: [], stair, tills: [], ...(front.tills[1] ? { bench: { ...front.tills[1], v0: 0.25, v1: 0.75, high: 0.45 } } : {}) };
}

const known = new WeakMap<Building, BuildingMart | null>();

/** The room of a clothes or shoe shop people can walk into, or null: not one, or no room for it. */
export function shopOf(b: Building, index: StreetIndex): BuildingMart | null {
  let m = known.get(b);
  if (m === undefined) known.set(b, (m = work(b, index)));
  return m;
}

/** The way in of the shop found in this building, in front of its door; undefined when it has none. */
export function shopEntry(b: Building): P2 | undefined {
  const s = known.get(b)?.shop;
  if (!s) return undefined;
  const p = new WallPen(s.wall).at(s.u0 + (s.plan.door[0] + s.plan.door[1]) / 2, 0, 1);
  return { x: p[0], z: p[2] };
}

/** Wide enough for two tills if the building allows, else the width of one ruko. */
function work(b: Building, index: StreetIndex): BuildingMart | null {
  return fit(b, index, WIDE) ?? fit(b, index, RUKO);
}

function fit(b: Building, index: StreetIndex, least: number): BuildingMart | null {
  const kind = b.boutique;
  if (!kind) return null;
  const rise = b.height / b.levels, roof = Math.min(rise, 3.7) - 0.95;
  if (roof < 2.1) return null;
  const n = b.ring.length;
  /** Where in the building it is mapped: in a long row its door is there, not at the other end. */
  const spot = index.map.pois.find((p) => p.home === b.id && p.mark === kind)?.at;
  let best: BuildingMart | null = null, most = 0;
  b.ring.forEach((p, edge) => {
    const wall = makeWall(p, b.ring[(edge + 1) % n], b, index);
    if (!wall.exposed || wall.len < least + 0.4 || wall.gap > 40) return;
    const pen = new WallPen(wall), units = Math.max(1, Math.round(wall.len / 4.6)), uw = wall.len / units;
    // The whole front if it is free, else as much of it as will do.
    for (let size = Math.min(units, 4); size > 0; size--) {
      let done = false;
      for (let first = 0; first + size <= units && (spot || !done); first++) {
        const last = first + size - 1, u0 = first * uw + 0.26, u1 = (last + 1) * uw - 0.26, W = u1 - u0;
        if (W < least) continue;
        let D = 11;
        while (D >= 3.4 && !roomFits(b, edge, pen, u0, u1, D, true)) D -= 0.4;
        if (D < 3.4) continue;
        const plan = planShop(W, D, kind, rise, b.levels), upper = (b.upstairs && plan?.stair && planBarber(W, D, plan.stair)) || undefined;
        // For two shops, above all a front with room for the stairs.
        if (!plan) continue;
        const mid = u0 + (plan.door[0] + plan.door[1]) / 2, at = pen.at(mid, 0, 0);
        const score = (Math.min(W * D, 80) / (6 + wall.gap)) * (upper ? 100 : 1) / (spot ? 1 + Math.max(0, Math.hypot(at[0] - spot.x, at[2] - spot.z) - 8) / 12 : 1);
        if (score <= most) { done = true; continue; }
        if ([0.6, 1.3].some((o) => { const q = pen.at(mid, 0, o); return index.buildingAt(q[0], q[2], b); })) continue;
        most = score;
        const storeys = upper ? 2 : plan.stair ? b.levels : 1;
        const shop: ShopRoom = { id: b.id, wall, u0, plan, floor: 0.12, roof, kind, storeys, rise, ...(upper ? { upper } : {}) };
        best = { edge, first, last, room: shop, shop };
        done = true;
      }
      if (done) break;
    }
  });
  return best;
}

/** Make the shop known: its floors, its racks, its stairs and the way in. */
export function openShop(id: number, r: ShopRoom, world: CollisionWorld): Mart {
  const pen = new WallPen(r.wall), { W, D, door, tills, racks, islands, spots, stair, booth, bench } = r.plan, w = r.wall;
  const at = (u: number, v: number): P2 => { const p = pen.at(r.u0 + u, 0, -v); return { x: p[0], z: p[2] }; };
  const box = (b: Rect): P2[] => [at(b.u0, b.v0), at(b.u1, b.v0), at(b.u1, b.v1), at(b.u0, b.v1)];
  // The racks stand on every floor, one above the other: solid all the way up; not so below another shop. The tills only downstairs.
  const up = r.upper ? 0 : (r.storeys - 1) * r.rise;
  if (r.upper) {
    // What stands upstairs is solid from its floor to its ceiling, and nothing below it.
    const lo = r.floor + r.rise, hi = lo + r.roof - r.floor;
    for (const b of [...r.upper.racks, ...r.upper.islands, ...(r.upper.bench ? [r.upper.bench] : [])]) {
      const q = box(b);
      q.forEach((p, i) => world.shells.add(p, q[(i + 1) % 4], lo, hi, world.layer));
    }
  }
  for (const b of [...racks, ...islands, ...(booth ? [booth] : []), ...(bench ? [bench] : [])]) world.addPolygon(box(b), r.floor + up + b.high);
  const barber = r.kind === 'barber';
  for (const t of tills) world.addPolygon(box({ ...t, v0: 0 }), t.high);
  const room = [at(0, 0), at(W, 0), at(W, D), at(0, D)];
  world.addPavement(room, r.floor);
  const mid = (door[0] + door[1]) / 2, front = at(mid, -1), way = at(mid, -1.2);
  const inward = Math.atan2(-w.nx, -w.nz), outward = Math.atan2(w.nx, w.nz);
  const till = (t: Rect): Till => ({ at: at((t.u0 + t.u1) / 2, LANE), h: outward, by: null, serving: 0, sold: 0 });
  // The only cashier of a small shop is a man or a woman, always the same one.
  const only = tills.length < 2 && Math.abs(r.id) % 2 === 1;
  /** At the chair `c`, turned to it. */
  const beside = (c: Rect): P2 & { h: number } => ({ ...at(c.u1 + 0.32, (c.v0 + c.v1) / 2), h: Math.atan2(-w.dx, -w.dz) });
  /** The barber, at the first chair; one pays them there, without a till. */
  const master = (c: Rect) => ({ ...beside(c), woman: false, till: { at: at(c.u1 + 0.9, (c.v0 + c.v1) / 2), h: outward, by: null, serving: 0, sold: 0 } as Till });
  /** Beside the door, clear of the way in, turned to whoever comes through it; and the corner on the way from there to the chair. */
  const welcome = (c: Rect) => {
    const p = at(door[0] - 0.55, 1.05), to = at((door[0] + door[1]) / 2, 0);
    return { greet: { ...p, h: Math.atan2(to.x - p.x, to.z - p.z) }, via: at(c.u1 + 0.32, Math.min(1.6, c.v0 - 0.5)) };
  };
  const cashiers: NonNullable<Mart['cashiers']> = barber ? [{ ...master(islands[0]), ...welcome(islands[0]) }] : tills.map((t, i) => ({ ...at((t.u0 + t.u1) / 2, 0.5), h: inward, woman: i === 1 || only, till: till(t) }));
  const ts = cashiers.map((c) => c.till);
  /** The barber's own chair, and where one stands before sitting down in it, on the side of the door. */
  const chair = (p: ShopPlan, storey: number): MartChair => {
    const c = p.islands[0], u = (c.u0 + c.u1) / 2, v = (c.v0 + c.v1) / 2, f = c.face ?? 1;
    return { ...at(u, v), h: Math.atan2(w.dx * f, w.dz * f), beside: at(u, v - CHAIRS / 2), out: outward, storey, lift: 0, rest: 0 };
  };
  const chairs = [...(barber ? [chair(r.plan, 0)] : []), ...(r.upper ? [chair(r.upper, 1)] : [])];
  const booths = booth ? Array.from({ length: r.upper ? 1 : r.storeys }, (_, storey): MartBooth => ({
    ...at((booth.u0 + booth.u1) / 2, (booth.v0 + booth.v1) / 2), h: outward, out: at(Math.max(SIDE + 0.5, BOOTH / 2), booth.v0 - 0.62), storey, open: 0,
  })) : [];
  const above = r.upper ? [{ ...master(r.upper.islands[0]), storey: 1 }] : [];
  const su = stair ? (stair.u0 + stair.u1) / 2 : 0;
  const mart: Mart = {
    id, layer: world.layer, room, floor: r.floor, roof: r.roof, front,
    door: shopDoor(at(door[0], 0), at(door[1], 0), w, r.floor, r.roof - 0.12),
    doorway: { ...way, h: pen.yaw, hw: 0.95, hl: 1.2 },
    colours: SHOP_CASHIERS.man,
    keeper: cashiers[0],
    spots: spots.map((s): MartSpot => ({
      path: [front, at(mid, 0.8), at(mid, LANE), at(s.u, LANE), at(s.u, s.v)],
      h: Math.atan2(w.dx * s.side, w.dz * s.side), used: 0,
    })),
    till: ts[0], tills: ts, cashiers: [...cashiers, ...above], kind: r.kind, ...(r.upper ? { upper: 'barber' as const } : {}),
    ...(chairs.length ? { chairs } : {}), ...(barber ? { entry: [at(mid, 0.3), at(mid, 1.75)] } : {}), ...(booths.length ? { booths } : {}),
    storeys: r.storeys, rise: r.rise,
    ...(stair ? { stair: { a: at(su, stair.v0), b: at(su, stair.v1), hw: (stair.u1 - stair.u0) / 2 } } : {}),
  };
  world.addMart(mart);
  return mart;
}

const FLOOR = rgb(0xe9e3d8), WALL = rgb(0xf4efe6), CEILING = rgb(0xe8e4dc), FRAME = rgb(0x3b3f42), RAIL = rgb(0xb9bcbf), WOOD = rgb(0x8a6440);
type Facing = 'u+' | 'u-' | 'v+' | 'v-';
type GoodsKind = 'cap' | 'cloth' | 'pants';
/** Goods modelled in the round (see cap and shoe in drawShop): how wide across the front, how deep and how high (m). */
type Modelled = 'cap' | 'shoes';
const ITEM: Record<Modelled, { w: number; d: number; h: number }> = {
  cap: { w: 0.18, d: 0.27, h: 0.12 },
  shoes: { w: 0.094, d: 0.26, h: 0.1 },
};
/** The pictures of the folded clothes (public/goods/<kind>.webp, made by scripts/build-goods.py). */
const GOODS = { cloth: 'goodsCloth', pants: 'goodsPants' } as const;
/** The five colours of the caps, which are drawn in the round (not from pictures): sand, navy, red, black, olive. */
const CAPS = [0xd8cbb3, 0x1f2f55, 0xb02a2a, 0x2a2a2c, 0x5d6b3a];
/** Which way round the crown's faces are wound to face outward. */
const CAP_FLIP = true;
/** T-shirts and trousers folded and laid flat in piles: how wide across the front, how long front to back, and how thick each (m). */
type Laid = 'cloth' | 'pants';
const LAID: Record<Laid, { w: number; l: number; t: number }> = {
  cloth: { w: 0.25, l: 0.26, t: 0.045 },
  pants: { w: 0.24, l: 0.28, t: 0.04 },
};
const frac = (x: number): number => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); };
const seedOf = (u: number, v: number, h: number): number => u * 7.1 + v * 3.7 + h * 11.3;
/** By where across a clothes shop (see sideOf): shirts, caps, trousers. */
const CLOTHES: readonly GoodsKind[] = ['cloth', 'cap', 'pants'];

/** The curtain of the fitting room: how wide, how far in front of the middle of it, and its middle to the side of that. */
export const CURTAIN = { wide: BOOTH - 0.11, ahead: BOOTH / 2 - 0.03, aside: 0 };
/** How high the boards of the fitting room are under a ceiling `clear` m up. */
export const boothHigh = (clear: number): number => Math.min(BOOTH_H, clear - 0.04);

/** The stripes of a barber's pole round `c`, from `lo` to `hi`: each a ribbon winding round it, its edges cut in the mesh itself, so they are sharp from close by on every preset. */
export function poleStripes(b: MeshBatch, c: V3, lo: number, hi: number): void {
  const N = 24, R = 0.07, TURN = 0.48, cols = [0xf4f2ec, 0xc1202a, 0xf4f2ec, 0x1f4aa0].map((x) => rgb(x));
  // An edge drops one row from each side of the pole to the next, so that it meets both ends at a corner.
  const rows = Math.round(((hi - lo) * N) / TURN), wide = N / cols.length;
  const corner = (i: number, row: number, col: RGB) => {
    const q = (i / N) * Math.PI * 2, j = Math.max(0, Math.min(rows, row)), n: V3 = [Math.sin(q), 0, Math.cos(q)];
    return b.vertex([c[0] + n[0] * R, lo + ((hi - lo) * j) / rows, c[2] + n[2] * R], n, i / N, j / rows, col);
  };
  for (let i = 0; i < N; i++) for (let k = Math.floor(i / wide); k * wide - i - 1 < rows; k++) {
    const from = k * wide - i, to = from + wide, col = cols[k % cols.length];
    if (to <= 0) continue;
    const p = corner(i, from, col), q = corner(i + 1, from - 1, col), s = corner(i + 1, to - 1, col), t = corner(i, to, col);
    b.tri(p, q, s);
    b.tri(p, s, t);
  }
}

/** Floors, walls, ceilings, goods, tills and stairs; and the glazed front with its door. */
export function drawShop(r: ShopRoom, out: Batches): void {
  const pen = new WallPen(r.wall), { W, D, door, tills, racks, islands, stair, booth } = r.plan;
  const at = (u: number, y: number, v: number) => pen.at(r.u0 + u, y, -v);
  const room = out('room'), trim = out('trim'), fine = out('trim', true), lamp = out('lamp');
  const box = (key: ReturnType<Batches>, b: Omit<Rect, 'high'>, a: number, c: number, col: RGB) => pen.box(key, r.u0 + b.u0, r.u0 + b.u1, a, c, -b.v1, -b.v0, col);
  /** An upright face from a to c, seen from inside the room (as in Mart). */
  const face = (b: ReturnType<Batches>, a: [number, number], c: [number, number], lo: number, hi: number, col: RGB) =>
    b.quad(at(a[0], lo, a[1]), at(c[0], lo, c[1]), at(c[0], hi, c[1]), at(a[0], hi, a[1]), col);
  /** A level rectangle, seen from above (up) or below. */
  const flat = (b: ReturnType<Batches>, u0: number, u1: number, v0: number, v1: number, y: number, col: RGB, upward: boolean) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
    if (upward) b.quad(at(u0, y, v1), at(u1, y, v1), at(u1, y, v0), at(u0, y, v0), col);
    else b.quad(at(u0, y, v0), at(u1, y, v0), at(u1, y, v1), at(u0, y, v1), col);
  };
  /** The room but the stair well: four rectangles round it. */
  const holed = (y: number, col: RGB, upward: boolean, hole: boolean) => {
    if (!stair || !hole) return flat(room, 0, W, 0, D, y, col, upward);
    flat(room, 0, W, 0, stair.v0, y, col, upward);
    flat(room, 0, W, stair.v1, D, y, col, upward);
    flat(room, 0, stair.u0, stair.v0, stair.v1, y, col, upward);
    flat(room, stair.u1, W, stair.v0, stair.v1, y, col, upward);
  };
  const clear = r.roof - r.floor, top = r.storeys - 1, barber = r.kind === 'barber';
  for (let s = 0; s <= top; s++) {
    const y0 = r.floor + s * r.rise, y1 = y0 + clear;
    holed(y0, FLOOR, true, s > 0);
    holed(y1, CEILING, false, s < top);
    face(room, [0, D], [0, 0], y0, y1, WALL);
    face(room, [W, 0], [W, D], y0, y1, WALL);
    face(room, [W, D], [0, D], y0, y1, WALL);
    if (stair && s < top) {
      // Round the well, from this ceiling up to the next floor.
      const y2 = y0 + r.rise;
      face(room, [stair.u0, stair.v1], [stair.u0, stair.v0], y1, y2, WALL);
      face(room, [stair.u1, stair.v0], [stair.u1, stair.v1], y1, y2, WALL);
      face(room, [stair.u0, stair.v0], [stair.u1, stair.v0], y1, y2, WALL);
      face(room, [stair.u1, stair.v1], [stair.u0, stair.v1], y1, y2, WALL);
    }
    if (s > 0) {
      // Upstairs the front is a wall with windows.
      face(room, [0, GLASS], [W, GLASS], y0, y1, WALL);
      const n = Math.max(1, Math.round(W / 2.2));
      for (let i = 0; i < n; i++) {
        const a = (W * i) / n + 0.3, c = (W * (i + 1)) / n - 0.3;
        fine.quad(at(a, y0 + 0.9, GLASS + 0.01), at(c, y0 + 0.9, GLASS + 0.01), at(c, y1 - 0.25, GLASS + 0.01), at(a, y1 - 0.25, GLASS + 0.01), rgb(0x9fc0cf));
      }
    }
    for (let v = 1.2; v < D - 0.4; v += 2) for (let u = W / 2 - Math.floor((W - 1.6) / 6) * 1.5; u < W - 0.7; u += 3) {
      if (stair && u > stair.u0 - 0.6 && v > stair.v0 - 0.1 && v < stair.v1 + 0.1) continue;
      box(lamp, { u0: u - 0.6, u1: u + 0.6, v0: v - 0.1, v1: v + 0.1 }, y1 - 0.06, y1 - 0.01, [1, 1, 1]);
    }
    // Goods along the walls and on the islands.
    const cuts = barber ? r.plan : s > 0 ? r.upper : undefined;
    if (cuts) {
      cuts.racks.forEach((b) => mirrors(b, y0, y1));
      cuts.islands.forEach((b, i) => chair(b, y0, i === 0));
      if (cuts.bench) bench(cuts.bench, y0);
      if (stair) guard(s, y0);
      pole();
      continue;
    }
    for (const b of racks) wallRack(b, y0, Math.min(b.high, clear - 0.15), s);
    islands.forEach((b, i) => island(b, y0, s * 17 + i));
    if (s === 0) for (const t of tills) counter(t, y0);
    if (booth) fittingRoom(booth, y0);
    if (stair) guard(s, y0);
    sales(s, y0, y1);
  }
  if (stair) for (let k = 0; k < top; k++) flight(k);
  frontage();

  /** A shelf along the wall with bottles and brushes, and over it a mirror with lamps for each chair. */
  function mirrors(b: ShopPlan['racks'][number], y0: number, y1: number): void {
    const left = (b.face ?? 1) > 0, wall = left ? b.u0 : b.u1, to = left ? 1 : -1, n = Math.round((b.v1 - b.v0) / CHAIRS), hi = Math.min(y0 + 2.05, y1 - 0.15);
    /** A box standing out from the wall, from `a` to `c` metres off it. */
    const out1 = (key: ReturnType<Batches>, a: number, c: number, v0: number, v1: number, lo: number, up: number, col: RGB) => box(key, left ? { u0: wall + a, u1: wall + c, v0, v1 } : { u0: wall - c, u1: wall - a, v0, v1 }, lo, up, col);
    out1(trim, 0, 0.3, b.v0, b.v1, y0 + 0.12, y0 + 0.8, rgb(0x2a2522));
    out1(trim, 0, MIRROR, b.v0, b.v1, y0 + 0.8, y0 + 0.85, rgb(0xe9e7df));
    if (b.high === PARTITION) out1(trim, 0, 0.03, b.v0, b.v1, y0, hi + 0.08, rgb(0x2a2522));
    for (let i = 0; i < n; i++) {
      const v0 = b.v0 + i * CHAIRS + 0.24, v1 = b.v0 + (i + 1) * CHAIRS - 0.24, u = wall + to * 0.052;
      out1(trim, 0, 0.04, v0 - 0.05, v1 + 0.05, y0 + 0.98, hi + 0.05, rgb(0x15161a));
      const [p, q] = left ? [v1, v0] : [v0, v1];
      fine.quad(at(u, y0 + 1.03, p), at(u, y0 + 1.03, q), at(u, hi, q), at(u, hi, p), rgb(0x8fa6b2), undefined, rgb(0xdbe8ee));
      for (const v of [v0 - 0.02, v1 + 0.02]) out1(lamp, 0.04, 0.06, v - 0.02, v + 0.02, y0 + 1.1, hi - 0.08, [1, 1, 1]);
      const goods = [0xb02a2a, 0x2a63b8, 0xe9e4d6, 0x2f8f4a, 0xd8a23c];
      for (let k = 0; k < 4; k++) { const c = at(wall + to * (0.1 + 0.05 * (k % 2)), y0, v0 + 0.1 + k * 0.13); fine.tube([c[0], y0 + 0.85, c[2]], [c[0], y0 + 0.97 + 0.05 * ((k + i) % 3), c[2]], 0.022, 0.016, 7, rgb(goods[(k + i) % 5]), true); }
    }
  }

  /** A corner boarded off, open toward the door, where the curtain hangs (see ShopDoors): in it a mirror, two hooks and a mat; over it its name. */
  function fittingRoom(b: Rect, y0: number): void {
    const hi = y0 + boothHigh(clear), t = 0.04, inside = rgb(0xd9c3a0);
    box(trim, { u0: b.u1 - t, u1: b.u1, v0: b.v0, v1: b.v1 }, y0, hi, WOOD);
    box(trim, { u0: b.u0, u1: b.u0 + 0.05, v0: b.v0, v1: b.v0 + 0.06 }, y0, hi, WOOD);
    box(trim, { u0: b.u0 + 0.05, u1: b.u1 - t, v0: b.v0, v1: b.v0 + 0.06 }, hi - 0.19, hi, WOOD);
    box(trim, { u0: b.u0, u1: b.u1 - t, v0: b.v1 - 0.02, v1: b.v1 }, y0, hi, inside);
    box(trim, { u0: b.u0, u1: b.u0 + 0.02, v0: b.v0 + 0.06, v1: b.v1 - 0.02 }, y0, hi, inside);
    box(trim, { u0: b.u0 + 0.1, u1: b.u1 - 0.14, v0: b.v0 + 0.16, v1: b.v1 - 0.12 }, y0, y0 + 0.015, rgb(0x6d1f24));
    const m = { u0: b.u0 + 0.27, u1: b.u1 - 0.31 }, v = b.v1 - 0.045;
    box(fine, { ...m, v0: v, v1: b.v1 - 0.02 }, y0 + 0.35, y0 + 1.8, rgb(0xc9a24a));
    fine.quad(at(m.u1 - 0.03, y0 + 0.38, v - 0.003), at(m.u0 + 0.03, y0 + 0.38, v - 0.003), at(m.u0 + 0.03, y0 + 1.77, v - 0.003), at(m.u1 - 0.03, y0 + 1.77, v - 0.003), rgb(0x8fa6b2), undefined, rgb(0xdbe8ee));
    for (const k of [0.35, 0.6]) box(fine, { u0: b.u0 + 0.02, u1: b.u0 + 0.09, v0: b.v0 + k, v1: b.v0 + k + 0.025 }, y0 + 1.6, y0 + 1.63, rgb(0xc4c8cc));
    const w = 0.5, mu = (b.u0 + b.u1) / 2, sv = b.v0 - 0.006;
    out('sale', true).quad(at(mu + w, hi - 0.17, sv), at(mu - w, hi - 0.17, sv), at(mu - w, hi - 0.02, sv), at(mu + w, hi - 0.02, sv), [1, 1, 1], fittingSign());
  }

  /** A barber's chair, facing its mirror. Of the one the barber works at only the foot: the rest of it moves (see ShopDoors). */
  function chair(b: ShopPlan['islands'][number], y0: number, works: boolean): void {
    const u = (b.u0 + b.u1) / 2, v = (b.v0 + b.v1) / 2, f = b.face ?? 1, o = at(u, y0, v), q = at(u + f, y0, v), F = [q[0] - o[0], q[2] - o[2]];
    (works ? chairFoot : drawChair)(trim, (x, y, z) => [o[0] + F[1] * x + F[0] * z, y0 + y, o[2] - F[0] * x + F[1] * z]);
  }

  function bench(b: Rect, y0: number): void {
    box(trim, b, y0 + 0.3, y0 + 0.45, rgb(0x8e1c20));
    for (const u of [b.u0 + 0.06, b.u1 - 0.06]) box(trim, { u0: u - 0.03, u1: u + 0.03, v0: b.v0 + 0.05, v1: b.v1 - 0.05 }, y0, y0 + 0.3, rgb(0xc4c8cc));
  }

  /** The striped pole on the front, above everybody's head. */
  function pole(): void {
    const c = at(door[0] - 0.3, 0, -0.16), lo = 1.78, hi = Math.min(2.5, r.roof - 0.02);
    for (const [y0, y1] of [[lo - 0.07, lo], [hi, hi + 0.07]]) fine.tube([c[0], y0, c[2]], [c[0], y1, c[2]], 0.085, 0.085, 24, rgb(0xc4c8cc), true);
    poleStripes(fine, c, lo, hi);
    const back = at(door[0] - 0.3, 0, 0);
    for (const y of [lo + 0.05, hi - 0.05]) fine.tube([c[0], y, c[2]], [back[0], y, back[2]], 0.015, 0.015, 6, rgb(0x8a8d90));
  }

  function wallRack(b: Rect, y0: number, high: number, s: number): void {
    // A panel on the wall, shelves in front of it with the goods on them, all within the rack's footprint.
    const alongV = b.v1 - b.v0 > b.u1 - b.u0, left = b.u0 < W / 2;
    const inner: Omit<Rect, 'high'> = alongV ? (left ? { ...b, u0: b.u0 + 0.05 } : { ...b, u1: b.u1 - 0.05 }) : { ...b, v1: b.v1 - 0.05 };
    box(trim, alongV ? (left ? { ...b, u1: b.u0 + 0.05 } : { ...b, u0: b.u1 - 0.05 }) : { ...b, v0: b.v1 - 0.05 }, y0, y0 + high, WOOD);
    const len = alongV ? b.v1 - b.v0 : b.u1 - b.u0, from = alongV ? b.v0 : b.u0;
    const facing: Facing = alongV ? (left ? 'u+' : 'u-') : 'v-';
    /** Where an item `d` deep stands on the shelf, `x` along it and `back` further in from its front edge. */
    const spot = (x: number, d: number, back = 0): [number, number] => alongV
      ? [left ? inner.u1 - d / 2 - 0.03 - back : inner.u0 + d / 2 + 0.03 + back, from + x]
      : [from + x, inner.v0 + d / 2 + 0.03 + back];
    const step = r.kind === 'clothes' ? 0.45 : 0.38;
    for (let h = 0.3, row = 0; h < high - 0.25; h += step, row++) {
      box(trim, inner, y0 + h - 0.03, y0 + h, rgb(0xefe9df));
      if (r.kind === 'clothes') {
        // Facing into the room, the kind by where across the room (see sideOf): caps one by one, T-shirts and trousers in piles.
        for (let x = 0.06, i = 0; ; i++) {
          const kind = CLOTHES[sideOf(alongV ? (left ? 0 : W) : from + x + 0.15)], c = (i + row * 2 + s) % 5;
          const w = kind === 'cap' ? ITEM.cap.w : LAID[kind as Laid].w, d = kind === 'cap' ? ITEM.cap.d : LAID[kind as Laid].l;
          if (x + w > len - 0.04) break;
          const [u, v] = spot(x + w / 2, d);
          if (kind === 'cap') item(kind, u, v, y0 + h, facing, c);
          else pile(kind as Laid, u, v, y0 + h, facing, c, 4 + ((i + row + s) % 3), seedOf(u, v, h));
          x += w + 0.07;
        }
      } else {
        // Shoes side on, toes toward the door (or along the back wall), in pairs one beside the other.
        const it = ITEM.shoes, to: Facing = alongV ? 'v-' : 'u+';
        for (let x = 0.06, i = 0; x + it.d < len - 0.04; x += it.d + 0.06, i++) {
          const c = (i * 2 + row * 3 + s) % 5;
          for (const k of [0, 1]) {
            const [u, v] = spot(x + it.d / 2, it.w, k * (it.w + 0.02));
            item('shoes', u, v, y0 + h, to, c);
          }
        }
      }
    }
  }

  function island(b: Rect, y0: number, seed: number): void {
    const mu = (b.u0 + b.u1) / 2, lo = r.kind === 'clothes' ? 0.5 : 0.45, hi = r.kind === 'clothes' ? 0.95 : 0.85;
    if (r.kind === 'clothes' && CLOTHES[rowOf(b)] !== 'cap') {
      // T-shirts or trousers: piles in two rows on a plain table, each facing its side.
      const kind = CLOTHES[rowOf(b)] as Laid, it = LAID[kind], top = y0 + 0.75;
      box(trim, b, y0, top, WOOD);
      for (let v = b.v0 + 0.06 + it.w / 2, i = 0; v < b.v1 - 0.06 - it.w / 2; v += it.w + 0.07, i++) {
        pile(kind, b.u0 + it.l / 2 + 0.03, v, top, 'u-', (i + seed) % 5, 4 + ((i + seed) % 3), seedOf(b.u0, v, 1));
        pile(kind, b.u1 - it.l / 2 - 0.03, v, top, 'u+', (i + seed + 2) % 5, 4 + ((i + seed + 1) % 3), seedOf(b.u1, v, 2));
      }
      return;
    }
    // A table of two steps: goods along both sides of the low step, and on the high one.
    box(trim, b, y0, y0 + lo, WOOD);
    box(trim, { u0: mu - 0.2, u1: mu + 0.2, v0: b.v0 + 0.05, v1: b.v1 - 0.05 }, y0 + lo, y0 + hi, WOOD);
    if (r.kind === 'clothes') {
      const kind = 'cap', it = ITEM.cap;
      for (let v = b.v0 + 0.1 + it.w / 2, i = 0; v < b.v1 - 0.1 - it.w / 2; v += it.w + 0.08, i++) {
        item(kind, b.u0 + it.d / 2 + 0.02, v, y0 + lo, 'u-', (i + seed) % 5);
        item(kind, b.u1 - it.d / 2 - 0.02, v, y0 + lo, 'u+', (i + seed + 2) % 5);
        item(kind, mu, v, y0 + hi, i % 2 ? 'u+' : 'u-', (i + seed + 4) % 5);
      }
      item(kind, mu, b.v0 + 0.04 - it.d / 2, y0 + lo, 'v-', seed % 5);
    } else {
      const it = ITEM.shoes;
      for (let v = b.v0 + 0.1 + it.d / 2, i = 0; v < b.v1 - 0.1 - it.d / 2; v += it.d + 0.08, i++) {
        const c = (k: number) => (i * 3 + seed + k) % 5;
        item('shoes', b.u0 + it.w / 2 + 0.03, v, y0 + lo, 'v-', c(0));
        item('shoes', b.u1 - it.w / 2 - 0.03, v, y0 + lo, 'v-', c(1));
        for (const o of [-1, 1]) item('shoes', mu + o * (it.w / 2 + 0.01), v, y0 + hi, 'v-', c(2));
      }
    }
  }

  /**
   * Which goods stand there, by where across the room as seen walking in at the door (u runs from
   * right to left then): shirts on the left, caps in the middle, trousers on the right.
   */
  function sideOf(u: number): 0 | 1 | 2 {
    return u > (2 * W) / 3 ? 0 : u < W / 3 ? 2 : 1;
  }
  /** The islands: the middle ones caps; with three or more, the outer ones shirts (left) and trousers (right). */
  function rowOf(b: Rect): 0 | 1 | 2 {
    const k = islands.indexOf(b), n = islands.length;
    return n < 3 ? 1 : k === n - 1 ? 0 : k === 0 ? 2 : 1;
  }
  /** A cap in colour `c` of five, at (u, v) on a surface at y, its brim toward `to`: a rounded crown with a button, the brim curving down at its sides. */
  function cap(u: number, v: number, y: number, to: Facing, c: number): void {
    const g = out('trim', true), col = rgb(CAPS[c]), under = shade(col, 0.72);
    const [fu, fv] = to === 'u+' ? [1, 0] : to === 'u-' ? [-1, 0] : to === 'v+' ? [0, 1] : [0, -1];
    const o = at(u, y, v), q = at(u + fu, y, v + fv), F = [q[0] - o[0], q[2] - o[2]], R = [F[1], -F[0]];
    // The crown sits back from the middle, so that crown and brim together are centred.
    const back = -0.035, base = 0.018, rf = 0.1, rs = 0.088, rh = 0.1;
    const P = (f: number, s: number, up: number): V3 => [o[0] + F[0] * (f + back) + R[0] * s, y + base + up, o[2] + F[1] * (f + back) + R[1] * s];
    const N = 14, rings: V3[][] = [];
    for (let j = 0; j <= 5; j++) {
      const p = (j / 5) * (Math.PI / 2), ring: V3[] = [];
      // A little flatter on top, as a cap is.
      for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2; ring.push(P(rf * Math.sin(p) * Math.cos(t), rs * Math.sin(p) * Math.sin(t), rh * Math.pow(Math.cos(p), 0.8))); }
      rings.push(ring);
    }
    g.loft(rings, col, true, CAP_FLIP);
    g.ball(...P(0, 0, rh + 0.004), 0.012, 0.007, 0.012, col, 6, 3);
    // The brim: from the front of the crown's rim, longest in the middle, its sides bent down.
    const inner: V3[] = [], outer: V3[] = [], M = 8;
    for (let i = 0; i <= M; i++) {
      const t = (-0.42 + (0.84 * i) / M) * Math.PI, cs = Math.cos(t), sn = Math.sin(t), L = 0.08 * Math.pow(Math.max(0, cs), 0.7) + 0.004;
      inner.push(P(rf * cs, rs * sn, 0.002));
      outer.push(P((rf + L) * cs, (rs + L * 0.55) * sn, -0.004 - 0.016 * Math.abs(sn)));
    }
    g.loft([inner, outer], col, false, !CAP_FLIP);
    g.loft([inner.map((p): V3 => [p[0], p[1] - 0.004, p[2]]), outer.map((p): V3 => [p[0], p[1] - 0.004, p[2]])], under, false, CAP_FLIP);
  }

  /** A sneaker in colour `c` of five (see Sneaker), at (u, v) on a surface at y, its toe toward `to`. */
  function shoe(u: number, v: number, y: number, to: Facing, c: number): void {
    const [fu, fv] = to === 'u+' ? [1, 0] : to === 'u-' ? [-1, 0] : to === 'v+' ? [0, 1] : [0, -1];
    const o = at(u, y, v), q = at(u + fu, y, v + fv), F = [q[0] - o[0], q[2] - o[2]], R = [F[1], -F[0]];
    sneaker(out('trim', true), (f, s, up) => [o[0] + F[0] * f + R[0] * s, y + up, o[2] + F[1] * f + R[1] * s], c);
  }


  /**
   * A pile of `n` folded T-shirts or trousers in colour `c`, lying at (u, v) on a surface at y,
   * their fronts toward `to`: on top the folded front (view 0 of the sheet), round the sides the
   * layered folds (the side view, turned on its side). Each lies a little askew on the one below.
   */
  function pile(kind: Laid, u: number, v: number, y: number, to: Facing, c: number, n: number, seed: number): void {
    const { w, l, t } = LAID[kind], g = out(GOODS[kind]);
    const [fu, fv] = to === 'u+' ? [1, 0] : to === 'u-' ? [-1, 0] : to === 'v+' ? [0, 1] : [0, -1];
    const o = at(u, y, v), q = at(u + fu, y, v + fv), F = [q[0] - o[0], q[2] - o[2]], R = [F[1], -F[0]];
    const e = 0.003, v0 = 1 - (c + 1) / 5 + e, v1 = 1 - c / 5 - e;
    const uv = (col: number, turned: boolean) => {
      const u0 = col / 5 + e, u1 = (col + 1) / 5 - e;
      return turned ? [u1, v0, u1, v1, u0, v1, u0, v0] : [u0, v0, u1, v0, u1, v1, u0, v1];
    };
    for (let k = 0; k < n; k++) {
      const jf = (frac(seed + k * 7.31) - 0.5) * 0.02, js = (frac(seed + k * 3.17) - 0.5) * 0.02, lo = k * t, hi = lo + t - 0.003;
      const P = (f: number, s: number, up: number): [number, number, number] => [o[0] + F[0] * (f + jf) + R[0] * (s + js), y + up, o[2] + F[1] * (f + jf) + R[1] * (s + js)];
      const [x, z] = [l / 2, w / 2];
      g.quad(P(x, -z, lo), P(x, z, lo), P(x, z, hi), P(x, -z, hi), [1, 1, 1], uv(2, true)); // front edge
      g.quad(P(-x, z, lo), P(-x, -z, lo), P(-x, -z, hi), P(-x, z, hi), [1, 1, 1], uv(3, true)); // back edge
      g.quad(P(-x, -z, lo), P(x, -z, lo), P(x, -z, hi), P(-x, -z, hi), [1, 1, 1], uv(2, true)); // sides
      g.quad(P(x, z, lo), P(-x, z, lo), P(-x, z, hi), P(x, z, hi), [1, 1, 1], uv(3, true));
      if (k === n - 1) g.quad(P(x, -z, hi), P(x, z, hi), P(-x, z, hi), P(-x, -z, hi), [1, 1, 1], uv(0, false)); // the folded front on top, collar away
    }
  }

  /** One cap or one shoe in colour `c` of five, at (u, v) on a surface at y, its front toward `to`. */
  function item(kind: Modelled, u: number, v: number, y: number, to: Facing, c: number): void {
    if (kind === 'cap') cap(u, v, y, to, c);
    else shoe(u, v, y, to, c);
  }


  /**
   * Sale boards on two cords from the ceiling, printed on both sides, each with a percentage of its own:
   * over the tables, where nobody walks under them, facing the door; and one in each window, over the tills.
   */
  function sales(s: number, y0: number, y1: number): void {
    const rnd = (k: number) => frac(Math.abs(r.id % 9973) * 0.37 + s * 5.3 + k * 1.91);
    let n = 0;
    const next = (u: number, v: number, most: number) => {
      // As high as the room allows, above the heads and the goods.
      const drop = clear > 2.4 ? 0.24 : 0.1, w = Math.min(0.92, most), h = Math.min(w * 0.58, clear - drop - 1.55);
      if (h > 0.22) saleBoard(u, v, y1, drop, Math.min(w, h / 0.5), h, (Math.floor(rnd(0) * 4) + n) % 4, (k) => rnd(k + 10 * n + 1));
      n++;
    };
    islands.forEach((b) => {
      const mid = (b.u0 + b.u1) / 2, L = b.v1 - b.v0;
      if (L < 3.4) return next(mid, b.v0 + L * 0.4, b.u1 - b.u0 + 0.06);
      for (const v of [b.v0 + 0.7, b.v1 - 0.9]) next(mid, v, b.u1 - b.u0 + 0.06);
    });
    if (s === 0) for (const t of tills) next((t.u0 + t.u1) / 2, 0.27, t.u1 - t.u0 - 0.2);
  }
  function saleBoard(u: number, v: number, top: number, drop: number, w: number, h: number, look: number, rnd: (k: number) => number): void {
    const art = out('sale', true), upTo = UP_TO.includes(look);
    // In steps of five: 10 to 50 as it is, 15 to 70 at the most.
    const percent = upTo ? 15 + 5 * Math.floor(rnd(1) * 12) : 10 + 5 * Math.floor(rnd(1) * 9);
    const turn = (rnd(2) - 0.5) * 0.24, [cu, cv] = [Math.cos(turn), Math.sin(turn)], hi = top - drop, lo = hi - h, edge = rgb(LOOKS[look].edge);
    /** A point of the board: `x` across it, y up, `z` off its middle. */
    const P = (x: number, y: number, z: number): V3 => at(u + x * cu - z * cv, y, v + x * cv + z * cu);
    /** One side of it; `d` 1 faces the back of the shop, -1 the door. */
    const side = (d: 1 | -1, x0: number, x1: number, a: number, c: number, off: number, uv: number[]) =>
      art.quad(P(x0 * d, a, off * d), P(x1 * d, a, off * d), P(x1 * d, c, off * d), P(x0 * d, c, off * d), [1, 1, 1], uv);
    for (const d of [1, -1] as const) {
      // Its edge shows all round as a slim frame.
      const e = 0.014, q = (x0: number, x1: number, a: number, c: number, off: number) => fine.quad(P(x0 * d, a, off * d), P(x1 * d, a, off * d), P(x1 * d, c, off * d), P(x0 * d, c, off * d), edge);
      q(-w / 2 - e, w / 2 + e, lo - e, hi + e, 0.008);
      side(d, -w / 2, w / 2, lo, hi, 0.011, salePlain(look));
      const words = h * 0.3, wide = Math.min(w * 0.94, words * 4);
      side(d, -wide / 2, wide / 2, hi - h * 0.05 - words, hi - h * 0.05, 0.014, saleWords(look, rnd(3) < 0.5 ? 0 : 1));
      const figures = saleFigures(look, percent), all = figures.reduce((sum, f) => sum + f.wide, 0), high = Math.min(h * 0.6, (w * 0.92) / all);
      let x = (-all * high) / 2;
      const base = lo + (h * 0.65 - high) / 2;
      for (const f of figures) side(d, x, (x += f.wide * high), base, base + high, 0.014, f.uv);
    }
    for (const x of [-w * 0.4, w * 0.4]) {
      const p = P(x, 0, 0);
      fine.box(p[0], (hi + top) / 2, p[2], 0.008, drop, 0.008, FRAME, pen.yaw);
    }
  }

  function counter(t: Rect, y0: number): void {
    box(trim, t, y0, y0 + 0.95, rgb(0x2b2b2e));
    box(trim, { ...t, v0: t.v0 - 0.04, v1: t.v1 + 0.04 }, y0 + 0.95, y0 + 1, rgb(0xe9e7df));
    const c = (t.u0 + t.u1) / 2 + (t.u0 < W / 2 ? 0.33 : -0.33);
    box(trim, { u0: c - 0.15, u1: c + 0.15, v0: 1.1, v1: 1.15 }, y0 + 1.04, y0 + 1.27, rgb(0x2a2c2f));
    box(trim, { u0: c - 0.03, u1: c + 0.03, v0: 1.08, v1: 1.17 }, y0 + 1, y0 + 1.05, rgb(0x2a2c2f));
    // Carrier bags waiting at the till.
    box(fine, { u0: c - 0.6, u1: c - 0.35, v0: 1.0, v1: 1.12 }, y0 + 1, y0 + 1.3, rgb(0xf3efe4));
  }

  /** From floor k up to floor k + 1. */
  function flight(k: number): void {
    const s = stair!, L = s.v1 - s.v0, n = Math.max(8, Math.round(r.rise / 0.19)), h = r.rise / n, run = L / n, yb = r.floor + k * r.rise;
    for (let i = 0; i < n; i++) box(trim, { u0: s.u0, u1: s.u1, v0: s.v0 + i * run, v1: s.v0 + (i + 1) * run }, yb + i * h - 0.18, yb + (i + 1) * h, rgb(0xd6d0c4));
    // A handrail on the open side.
    const u = s.u0 + 0.02, rail = (a: number, b: number) => {
      const ya = yb + a * r.rise + 0.9, yc = yb + b * r.rise + 0.9, va = s.v0 + a * L, vb = s.v0 + b * L;
      fine.quad(at(u, ya, va), at(u, yc, vb), at(u, yc + 0.05, vb), at(u, ya + 0.05, va), FRAME);
      fine.quad(at(u, ya + 0.05, va), at(u, yc + 0.05, vb), at(u, yc, vb), at(u, ya, va), FRAME);
    };
    rail(0, 1);
    for (let t = 0; t <= 1.001; t += 0.25) {
      const v = s.v0 + t * L, y = yb + Math.min(n, Math.ceil(t * n)) * h;
      box(fine, { u0: u - 0.02, u1: u + 0.02, v0: v - 0.02, v1: v + 0.02 }, y, y + 0.9, FRAME);
    }
  }

  /** Upstairs, a rail round the well where nobody steps in: open where a flight starts or ends. */
  function guard(s: number, y0: number): void {
    const st = stair!, L = st.v1 - st.v0, u = st.u0 - 0.02;
    const span = (a: number, b: number) => {
      if (b - a < 0.05) return;
      box(fine, { u0: u - 0.02, u1: u + 0.02, v0: st.v0 + a * L, v1: st.v0 + b * L }, y0 + 0.95, y0 + 1, FRAME);
      for (let t = a; t <= b + 0.001; t += Math.max(0.1, (b - a) / Math.ceil((b - a) * L / 1.2))) box(fine, { u0: u - 0.02, u1: u + 0.02, v0: st.v0 + t * L - 0.02, v1: st.v0 + t * L + 0.02 }, y0, y0 + 1, FRAME);
    };
    if (s === 0) return;
    span(s < top ? 0.1 : 0, 0.9);
    if (s === top) box(fine, { u0: st.u0, u1: st.u1, v0: st.v0 - 0.02, v1: st.v0 + 0.02 }, y0 + 0.95, y0 + 1, FRAME);
  }

  /** Glazed front: a low wall in dark wood and brass, slim frames, and the door left open. */
  function frontage(): void {
    const y1 = r.roof;
    box(trim, { u0: door[0], u1: door[1], v0: -0.05, v1: GLASS }, 0, r.floor + 0.005, FRAME);
    for (const [a, b] of [[0, door[0]], [door[1], W]]) {
      if (b - a < 0.05) continue;
      box(trim, { u0: a, u1: b, v0: 0, v1: GLASS }, 0, 0.5, rgb(0x3a2c22));
      box(trim, { u0: a, u1: b, v0: -0.012, v1: GLASS }, 0.5, 0.57, rgb(0xc9a24a));
      const n = Math.max(1, Math.round((b - a) / 1.5));
      for (let i = 0; i <= n; i++) {
        const u = a + ((b - a) * i) / n;
        box(trim, { u0: Math.max(0, u - 0.04), u1: Math.min(W, u + 0.04), v0: 0.03, v1: 0.12 }, 0.5, y1, FRAME);
      }
    }
    box(trim, { u0: 0, u1: W, v0: 0, v1: GLASS }, y1 - 0.12, y1, FRAME);
  }
}

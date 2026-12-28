// Turns OSM footprints into Indonesian townscape: shop-houses with rolling
// doors and sign bands, tiled-roof houses with porches and gates, offices,
// mosques. Everything is seeded by the OSM id, so a place never changes.

import { centroid, dist, minAreaBox, pointInPolygon, seededRandom, signedArea, type OrientedBox, type P2 } from '../geo/geometry2d';
import type { Building } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { MeshBatch, mix, rgb, shade, type RGB } from './MeshBatch';
import type { MaterialKey } from './Materials';
import type { StreetIndex } from './RoadBuilder';
import { BANNERS, BRANDS, brandFor, decal, decalUV, FRONT, GREETINGS, REAR } from './Brands';
import { houseMark } from './CrackTexture';
import { FESTIVE } from './Festive';
import { SIGN_COLS, SIGN_COUNT, SIGN_ROWS } from './Textures';
import { gardenBush, type PropField, type PropKey } from './Props';

/** Stand a prop by a building; `radius` makes it solid. */
export type Place = (key: PropKey, x: number, z: number, radius: number, o: Parameters<PropField['add']>[3]) => void;
export type Batches = (key: MaterialKey, detail?: boolean) => MeshBatch;

// Mostly the whites, creams and greys of Jakarta streets, with the odd pastel.
const HOUSE = [0xf4f2ec, 0xefe9da, 0xe9dfc6, 0xf6f5f1, 0xdcd8ce, 0xe4d2ae, 0xcfcac0, 0xefeade, 0xd9c7a6, 0xb8c9bd, 0xc9b39c, 0xe6cf9a, 0xa9c4b4, 0xe0b48a, 0x9fb8c6, 0xd98f6a, 0xc7d08f].map(rgb);
const SHOP = [0xf2efe7, 0xe6dfce, 0xf5f4f0, 0xc9ccce, 0xdccba6, 0xb9bdbd, 0xe9e2d2, 0xcfc4b0, 0xd8b26a, 0x8fb0a4, 0xc98a6c, 0x9aa9b8, 0xe3d08a].map(rgb);
const OFFICE = [0xd5d8da, 0xc2c7ca, 0xe2ded5, 0xaab2b8].map(rgb);
const ROOF = [0x9a5238, 0x86452f, 0xa55d3b, 0x6e3e30, 0x5d5a58, 0x7f4c3a, 0x4b4a4b].map(rgb);
const ACCENT = [0xb4452f, 0x2f6f8f, 0x3f7d4f, 0xd19a2a, 0x7a3b46, 0x44546a].map(rgb);
const FRAME = [0xf2f0ea, 0x4b3a2c, 0x2e3236, 0x6b4a30, 0xe9e6de].map(rgb);
const GLASS = [0x2c3a42, 0x243038, 0x35464c, 0x1f2a33].map(rgb);
const SHUTTER = [0x9aa3a8, 0x4f7ea3, 0x5e8a6b, 0xb9a98a, 0x8a4b3f, 0x6f767b].map(rgb);
const CONCRETE = rgb(0xb7b3a9);
const DARK = rgb(0x1c1d1f);

type V3 = [number, number, number];

/** One wall of a footprint with its own (u along, y up, o outward) frame. */
interface Wall {
  a: P2;
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  len: number;
  front: boolean;
  exposed: boolean;
  gap: number; // open ground between the wall and the street
}

class WallPen {
  readonly yaw: number;
  constructor(readonly w: Wall) {
    this.yaw = Math.atan2(w.nx, w.nz);
  }
  at(u: number, y: number, o: number): V3 {
    const { a, dx, dz, nx, nz } = this.w;
    return [a.x + dx * u + nx * o, y, a.z + dz * u + nz * o];
  }
  /** Rectangle on the wall, seen from outside; UV (0,0) is bottom-left. */
  panel(b: MeshBatch, u0: number, u1: number, y0: number, y1: number, o: number, c: RGB, uv = [0, 0, 1, 0, 1, 1, 0, 1], top?: RGB, mark?: number, markTop?: number): void {
    b.quad(this.at(u1, y0, o), this.at(u0, y0, o), this.at(u0, y1, o), this.at(u1, y1, o), c, uv, top, mark, markTop);
  }
  box(b: MeshBatch, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: RGB): void {
    const p = this.at((u0 + u1) / 2, (y0 + y1) / 2, (o0 + o1) / 2);
    b.box(p[0], p[1], p[2], u1 - u0, y1 - y0, o1 - o0, c, this.yaw, { bottom: true });
  }
}

export function buildBuilding(b: Building, index: StreetIndex, out: Batches, world: CollisionWorld, frontEdge = -1, place?: Place): void {
  const rnd = seededRandom(b.id * 31 + 5);
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  world.addPolygon(b.ring, b.height);
  if (b.use === 'mosque') return mosque(b, index, out, rnd);

  const box = minAreaBox(b.ring);
  const area = signedArea(b.ring);
  const boxy = area / (box.hl * box.hw * 4) > 0.86;
  const brands = [b.name, ...(b.tenants ?? [])].map(brandFor).filter((i) => i >= 0);
  const shop = b.use === 'shophouse' || b.use === 'commercial' || brands.length > 0;
  const tall = b.use === 'office' || b.use === 'apartments' || (b.use === 'commercial' && b.levels > 3);
  const own = pick(b.use === 'house' ? HOUSE : tall ? OFFICE : SHOP);
  const base = brands.length && !tall ? rgb(BRANDS[brands[0]].wall) : own;
  const accent = pick(ACCENT);
  const frame = pick(FRAME);
  const pitched = boxy && !tall && box.hw < 9 && (b.use === 'house' ? rnd() < 0.86 : b.use === 'civic' || b.use === 'industrial' || rnd() < 0.12);
  const floor = b.height / b.levels;

  // Windows of a tall building are seen from far off: never part of the detail that gets hidden.
  if (b.height > 13) {
    const near = out;
    out = (key) => near(key);
  }
  const plaster = out('plaster');
  const walls = b.ring.map((a, i) => makeWall(a, b.ring[(i + 1) % b.ring.length], b, index));
  if (frontEdge >= 0) walls.forEach((w, i) => (w.front = i === frontEdge));
  // A known shop shows its sign on every side that looks onto a street.
  if (brands.length && frontEdge < 0) for (const w of walls) if (w.exposed && w.len > 3.5 && w.gap < 26) w.front = true;
  // Always give the building one face: the exposed wall nearest a street.
  if (!walls.some((w) => w.front)) {
    const best = walls.filter((w) => w.exposed && w.len > 2.2).sort((p, q) => p.gap - q.gap || q.len - p.len)[0];
    if (best && best.gap < 40) best.front = true;
  }

  // Only homes have cracked walls; a house with a shop in it is kept up.
  const below = (m: number) => (b.use === 'house' && !shop ? houseMark(b.id, m) : -m);
  for (const w of walls) {
    const pen = new WallPen(w);
    const uv = [w.len / 5, 0, 0, 0, 0, b.height / 5, w.len / 5, b.height / 5];
    const flipped = [0, 0, uv[0], 0, uv[0], uv[5], 0, uv[5]];
    // Grime at the foot of the wall doubles as cheap ambient occlusion.
    const foot = Math.min(1.1, b.height * 0.3);
    pen.panel(plaster, 0, w.len, 0, foot, 0, shade(base, 0.72), [0, 0, uv[0], 0, uv[0], foot / 5, 0, foot / 5], base, below(b.height - 0.01), below(b.height - foot));
    pen.panel(plaster, 0, w.len, foot, b.height, 0, base, [0, foot / 5, uv[0], foot / 5, flipped[4], flipped[5], 0, flipped[7]], shade(base, 1.03), below(b.height - foot), below(0.01));
    if (!w.exposed || w.len < 1.6) continue;
    if (tall) officeWall(pen, b, floor, out, accent, rnd, brands);
    else if (w.front && shop) shopFront(pen, b, floor, out, base, accent, frame, rnd, brands, world, index, place);
    else if (w.front) houseFront(pen, b, floor, out, base, accent, frame, rnd, index, world);
    else sideWall(pen, b, floor, out, frame, rnd);
    pipes(pen, b, out, rnd);
    if (w.front && !shop && place && w.gap > 3.4 && rnd() < 0.6) bikes(pen, index, place, w.len * (0.2 + rnd() * 0.6), 1, rnd);
    if (place && rnd() < 0.7) {
      const p = pen.at(rnd() * w.len, 0, 0.14);
      if (index.isOpen(p[0], p[2], 0.05)) place('weeds', p[0], p[2], 0, { yaw: rnd() * 6, scale: 0.8 + rnd() * 0.8 });
    }
  }

  if (pitched) hipRoof(box, b.height, out('tiles'), out('trim'), pick(ROOF), b.use === 'house' ? 0.5 : 0.35);
  else flatRoof(b, walls, base, accent, out, rnd);
}

function makeWall(a: P2, c: P2, b: Building, index: StreetIndex): Wall {
  const len = dist(a, c) || 1e-3;
  const dx = (c.x - a.x) / len;
  const dz = (c.z - a.z) / len;
  const nx = dz;
  const nz = -dx;
  const mx = (a.x + c.x) / 2;
  const mz = (a.z + c.z) / 2;
  const exposed = !index.buildingAt(mx + nx * 0.7, mz + nz * 0.7, b);
  let gap = 60;
  if (exposed) {
    for (let d = 1; d < 40; d += 1.5) {
      const x = mx + nx * d;
      const z = mz + nz * d;
      if (d > 1 && index.buildingAt(x, z, b)) break;
      const r = index.nearestRoad(x, z, 0.8);
      if (r && r.edge < 0.8) {
        gap = d;
        break;
      }
    }
  }
  return { a, dx, dz, nx, nz, len, exposed, gap, front: exposed && len > 2.6 && gap < 14 };
}

/** A row of parked motorbikes, noses to the wall, where there is room for them. */
function bikes(pen: WallPen, index: StreetIndex, place: Place, u: number, n: number, rnd: () => number): void {
  for (let i = 0; i < n; i++) {
    const p = pen.at(u + i * 0.78, 0, 1.35 + rnd() * 0.15);
    if (u + i * 0.78 > pen.w.len - 0.4 || !index.isOpen(p[0], p[2], 1.05)) continue;
    const road = index.nearestRoad(p[0], p[2], 3.4);
    if (road && road.edge < 3.1) continue; // leave the pavement to people
    place(rnd() < 0.5 ? 'motor' : 'scooter', p[0], p[2], 0.42, { yaw: pen.yaw + Math.PI + (rnd() - 0.5) * 0.25, roll: -0.12, tint: 0.85 + rnd() * 0.3 });
  }
}

/** Rainwater pipe down a corner, and a run of conduit under the eaves. */
function pipes(pen: WallPen, b: Building, out: Batches, rnd: () => number): void {
  const t = out('trim', true);
  const L = pen.w.len;
  if (rnd() < 0.6) {
    const u = rnd() < 0.5 ? 0.18 : L - 0.18;
    t.tube(pen.at(u, 0.1, 0.09), pen.at(u, b.height - 0.1, 0.09), 0.045, 0.045, 6, rnd() < 0.6 ? rgb(0xc9c7bf) : rgb(0x7d8184));
    t.tube(pen.at(u, 0.12, 0.09), pen.at(u, 0.04, 0.24), 0.045, 0.045, 6, rgb(0x9a9a94));
  }
  if (rnd() < 0.35) {
    const y = Math.min(b.height - 0.35, 3.05);
    t.tube(pen.at(0.2, y, 0.03), pen.at(L - 0.2, y - 0.05, 0.03), 0.014, 0.014, 3, DARK);
  }
}

function windowUnit(pen: WallPen, u: number, y: number, w: number, h: number, out: Batches, frame: RGB, rnd: () => number, ledge = true): void {
  const trim = out('trim', true);
  const glass = out('glass', true);
  pen.panel(trim, u - w / 2 - 0.07, u + w / 2 + 0.07, y - 0.07, y + h + 0.07, 0.035, frame);
  const g = GLASS[Math.floor(rnd() * GLASS.length)];
  // Which curtain, how far drawn, lit or not: read by the glass shader. 3.x has security bars.
  const seed = (y < 3.4 && rnd() < 0.62 ? 3 : 2) + 0.02 + rnd() * 0.96;
  const panes = w > 1.3 ? 3 : w > 0.75 ? 2 : 1;
  for (let i = 0; i < panes; i++) {
    const p0 = u - w / 2 + (w / panes) * i + 0.03;
    pen.panel(glass, p0, p0 + w / panes - 0.06, y + 0.03, y + h - 0.03, 0.05, g, undefined, undefined, seed);
  }
  // Sill, with the reveal's shadow above the glass.
  pen.box(trim, u - w / 2 - 0.1, u + w / 2 + 0.1, y - 0.13, y - 0.05, 0, 0.13, shade(frame, 0.9));
  pen.panel(trim, u - w / 2, u + w / 2, y + h - 0.09, y + h, 0.052, shade(frame, 0.25));
  if (ledge) pen.box(trim, u - w / 2 - 0.2, u + w / 2 + 0.2, y + h + 0.1, y + h + 0.18, 0, 0.42, CONCRETE);
}

function acUnit(pen: WallPen, u: number, y: number, out: Batches): void {
  const t = out('trim', true);
  pen.box(t, u - 0.4, u + 0.4, y, y + 0.55, 0.08, 0.38, rgb(0xe4e4df));
  const c = pen.at(u - 0.1, y + 0.27, 0.385);
  const n = pen.at(u - 0.1, y + 0.27, 0.4);
  t.tube(c, n, 0.2, 0.2, 10, rgb(0x55595c), true);
  // Brackets, the insulated pipe into the wall and the drip hose with its stain.
  for (const e of [-0.28, 0.28]) pen.box(t, u + e - 0.02, u + e + 0.02, y - 0.04, y, 0, 0.4, rgb(0x6a6e70));
  t.tube(pen.at(u + 0.42, y + 0.15, 0.2), pen.at(u + 0.55, y + 0.62, 0.02), 0.022, 0.022, 4, rgb(0xd8d6cc));
  pen.panel(t, u + 0.4, u + 0.52, Math.max(0.05, y - 1.5), y + 0.1, 0.012, rgb(0x6f6b60));
}

function sideWall(pen: WallPen, b: Building, floor: number, out: Batches, frame: RGB, rnd: () => number): void {
  const n = Math.floor(pen.w.len / 3.6);
  for (let l = 0; l < b.levels; l++) {
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.3) continue;
      const u = ((i + 0.5) / n) * pen.w.len;
      windowUnit(pen, u, l * floor + 1.15, 0.8 + rnd() * 0.3, 1.15, out, frame, rnd, rnd() < 0.5);
      if (rnd() < 0.22) acUnit(pen, u + 1.05, l * floor + 1.5, out);
    }
  }
}

function officeWall(pen: WallPen, b: Building, floor: number, out: Batches, accent: RGB, rnd: () => number, brands: number[]): void {
  const glass = out('glass');
  const trim = out('trim');
  const L = pen.w.len;
  const bay = L / Math.max(1, Math.round(L / 3.2));
  const g = GLASS[Math.floor(rnd() * GLASS.length)];
  for (let l = 0; l < b.levels; l++) {
    const y = l * floor;
    const ground = l === 0 && pen.w.front;
    for (let u = 0; u < L - 0.5; u += bay) pen.panel(glass, u + 0.22, u + bay - 0.22, y + (ground ? 0.25 : 0.95), y + floor - 0.45, 0.03, shade(g, 0.85 + rnd() * 0.5), undefined, undefined, 4.02 + rnd() * 0.46);
    pen.box(trim, 0, L, y + floor - 0.2, y + floor + 0.02, 0, 0.22, rgb(0xd9d6ce));
  }
  for (let u = 0; u <= L + 0.01; u += bay) pen.box(trim, Math.max(0, u - 0.14), Math.min(L, u + 0.14), 0, b.height, 0, 0.16, shade(rgb(0xd9d6ce), 0.94));
  if (pen.w.front && L > 7) {
    pen.box(trim, L / 2 - 3, L / 2 + 3, floor - 0.45, floor - 0.1, 0, 2.4, accent);
    signPanel(pen, L / 2 - 2.6, L / 2 + 2.6, floor + 0.15, floor + 0.8, 0.26, out, brands[0] ?? b.id);
  }
}

function signPanel(pen: WallPen, u0: number, u1: number, y0: number, y1: number, o: number, out: Batches, n: number): void {
  const i = ((n % SIGN_COUNT) + SIGN_COUNT) % SIGN_COUNT;
  const c = Math.floor(i / SIGN_ROWS) / SIGN_COLS;
  const r = 1 - ((i % SIGN_ROWS) + 1) / SIGN_ROWS;
  const e = 0.001;
  pen.box(out('trim', true), u0 - 0.05, u1 + 0.05, y0 - 0.05, y1 + 0.05, 0, o - 0.01, rgb(0x5a5c5e));
  pen.panel(out('signs'), u0, u1, y0, y1, o, [1, 1, 1], [c + e, r + e, c + 1 / SIGN_COLS - e, r + e, c + 1 / SIGN_COLS - e, r + 1 / SIGN_ROWS - e, c + e, r + 1 / SIGN_ROWS - e]);
}

function shopFront(pen: WallPen, b: Building, floor: number, out: Batches, base: RGB, accent: RGB, frame: RGB, rnd: () => number, brands: number[], world: CollisionWorld, index: StreetIndex, place?: Place): void {
  const L = pen.w.len;
  const units = Math.max(1, Math.round(L / 4.6));
  const uw = L / units;
  const trim = out('trim');
  const fine = out('trim', true);
  const metal = out('metal');
  const g = Math.min(floor, 3.7); // ground-floor clear height
  for (let i = 0; i < units; i++) {
    const u0 = i * uw;
    const u1 = u0 + uw;
    const roll = rnd();
    // Mapped tenants take the first units; one alone fills a small frontage.
    const brand = brands[i] ?? (units <= 2 && brands.length ? brands[0] : undefined);
    const kind = brand === undefined ? roll : 1;
    const col = SHUTTER[Math.floor(rnd() * SHUTTER.length)];
    const top = g - 0.95;
    if (kind < 0.3) {
      // Closed rolling door.
      pen.panel(out('shutter', true), u0 + 0.25, u1 - 0.25, 0.08, top, 0.03, col);
      pen.box(fine, u0 + 0.2, u1 - 0.2, top - 0.02, top + 0.22, 0, 0.3, shade(col, 0.8));
    } else if (kind < 0.72) {
      // Open shop: recessed goods, half-raised shutter, counter.
      pen.panel(out('shelves', true), u0 + 0.25, u1 - 0.25, 0.1, top, 0.02, [0.72, 0.7, 0.66], shelfUV(rnd() * 0.5, uw / 5.5));
      pen.panel(metal, u0 + 0.22, u1 - 0.22, top - 0.45, top, 0.06, col, [0, 0, uw / 2, 0, uw / 2, 0.4, 0, 0.4]);
      // A solid footprint on the street side, so nobody walks through it.
      const block = (c0: number, c1: number, o0: number, o1: number, hgt: number) =>
        world.addPolygon([pen.at(c0, 0, o0), pen.at(c1, 0, o0), pen.at(c1, 0, o1), pen.at(c0, 0, o1)].map(([x, , z]) => ({ x, z })), hgt);
      spill(pen, (u0 + u1) / 2, uw, out);
      const wr = out('warung', true);
      if (rnd() < 0.7) {
        // Counter: glass snack case over a painted front with a poster and prices.
        const c0 = u0 + 0.6, c1 = u1 - uw * 0.45;
        pen.box(fine, c0, c1, 0, 0.95, 0.1, 0.65, shade(accent, 1.1));
        pen.panel(wr, c0 + 0.01, c1 - 0.01, 0.02, 0.93, 0.655, [1, 1, 1], [0, 0.5, 1, 0.5, 1, 1, 0, 1]);
        pen.box(fine, c0 - 0.02, c1 + 0.02, 0.95, 0.98, 0.08, 0.68, rgb(0xd8d4c8)); // worn counter top
        // Jars of crackers and sweets on top.
        for (let k = 0; k < 3; k++) {
          const cu = c0 + 0.25 + k * 0.28;
          if (cu > c1 - 0.15) break;
          const p = pen.at(cu, 0.98, 0.42);
          fine.box(p[0], 1.06, p[2], 0.17, 0.16, 0.17, [rgb(0xe3b45a), rgb(0xd98a3a), rgb(0xe8d39a)][k], pen.yaw); // crackers inside
          out('glass', true).box(p[0], 1.08, p[2], 0.2, 0.2, 0.2, rgb(0xbcd0d4), pen.yaw);
          fine.box(p[0], 1.19, p[2], 0.21, 0.03, 0.21, ACCENT[(k + i) % ACCENT.length], pen.yaw);
        }
        block(c0, c1, 0.1, 0.65, 0.98);
        world.addShop(...((p) => [p[0], p[2]] as [number, number])(pen.at((c0 + c1) / 2, 0, 1.2)), Math.floor(rnd() * 1000));
      }
      if (rnd() < 0.5) {
        // Stacked drink crates.
        for (let k = 0; k < 3; k++) {
          const k0 = u1 - uw * 0.38 + k * 0.36, k1 = k0 + 0.3, hgt = 0.35 + rnd() * 0.5;
          pen.box(fine, k0, k1, 0, hgt, 0.1, 0.5, rgb(0xc7262a));
          pen.panel(wr, k0 + 0.005, k1 - 0.005, 0.01, hgt - 0.01, 0.505, [1, 1, 1], [0, 0, 1, 0, 1, Math.min(0.5, hgt * 0.7), 0, Math.min(0.5, hgt * 0.7)]);
        }
        block(u1 - uw * 0.38, u1 - uw * 0.38 + 1.02, 0.1, 0.5, 0.85);
      }
    } else {
      // Glass shopfront with a door.
      if (brand !== undefined) spill(pen, (u0 + u1) / 2, uw, out);
      const n = 3;
      pen.panel(fine, u0 + 0.22, u1 - 0.22, 0.05, top, 0.02, rgb(0x34373a));
      for (let k = 0; k < n; k++) {
        const p0 = u0 + 0.28 + ((uw - 0.56) / n) * k;
        const p1 = p0 + (uw - 0.56) / n - 0.04;
        // Chain shops are lit and stocked; anonymous ones keep dark glass.
        if (brand !== undefined && !BRANDS[brand].goods) {
          // Café, bank or courier: warm wall, menu boards, counter.
          pen.panel(fine, p0 + 0.04, p1, 0.12, top - 0.06, 0.045, rgb(0xe8d9bd), undefined, rgb(0xfaf3e2));
          pen.panel(fine, p0 + 0.14, p1 - 0.1, top * 0.56, top * 0.8, 0.05, k === 1 ? rgb(0x2a2320) : shade(rgb(0x6b4a30), 0.9));
          pen.panel(fine, p0 + 0.04, p1, 0.12, 1.05, 0.05, rgb(0x7a5638));
          pen.panel(fine, p0 + 0.04, p1, 1.05, 1.1, 0.052, rgb(0xefe9dc));
        } else if (brand !== undefined) {
          pen.panel(out('shelves', true), p0 + 0.04, p1, 0.55, top - 0.5, 0.045, [0.95, 0.94, 0.9], [k * 0.31, 0, k * 0.31 + 0.3, 0, k * 0.31 + 0.3, 0.68, k * 0.31, 0.68]);
          pen.panel(fine, p0 + 0.04, p1, top - 0.5, top - 0.06, 0.045, rgb(0xf4f1e6));
          pen.panel(fine, p0 + 0.04, p1, 0.12, 0.55, 0.045, shade(base, 0.8));
        } else pen.panel(out('glass', true), p0 + 0.04, p1, 0.14, top - 0.06, 0.045, rgb(0x3b4c52), undefined, undefined, 2.5 + rnd() * 0.48);
      }
    }
    // Pilaster, sign band, canopy.
    pen.box(trim, u0 - 0.02, u0 + 0.24, 0, b.height, 0, 0.14, shade(base, 0.93));
    if (rnd() < 0.9 || brand !== undefined) signPanel(pen, u0 + 0.3, u1 - 0.2, g - 0.82, g - 0.12, 0.2, out, brand ?? b.id * 5 + i * 7 + Math.round(L));
    if (rnd() < 0.75 && brand === undefined) awning(pen, u0 + 0.15, u1 - 0.1, g - 0.9, Math.min(1.5, Math.max(0.7, pen.w.gap - 0.3)), out, rnd() < 0.55 ? null : accent, rnd);
    // Upper floors.
    for (let l = 1; l < b.levels; l++) {
      const y = l * floor;
      const style = (b.id + l) % 3;
      if (style === 0 && pen.w.gap > 1.2) balcony(pen, u0 + 0.3, u1 - 0.2, y, out, frame, accent, rnd);
      else {
        windowUnit(pen, (u0 + u1) / 2, y + 0.95, uw * 0.58, 1.5, out, frame, rnd);
        if (rnd() < 0.45) acUnit(pen, u1 - 0.62, y + 0.25, out);
      }
    }
  }
  if (place && pen.w.gap > 3.6) for (let u = 0.7 + rnd() * 2; u < L - 1; u += 5 + rnd() * 5) bikes(pen, index, place, u, 1 + Math.floor(rnd() * 4), rnd);
  if (b.levels > 1 && L > 4 && rnd() < 0.3) {
    // Banner tied across the upper floor.
    const c = L * (0.3 + rnd() * 0.4), y = floor + 0.32;
    pen.panel(out('decals', true), c - 1.5, c + 1.5, y, y + 0.72, 0.24, [1, 1, 1], decalUV(FESTIVE.now && b.id % 3 ? GREETINGS[FESTIVE.now][b.id % 2] : BANNERS[b.id % BANNERS.length]));
    pen.box(out('trim', true), c - 1.5, c + 1.5, y, y + 0.72, 0.2, 0.232, rgb(0xd9d4c6));
  }
  pen.box(trim, L - 0.22, L + 0.02, 0, b.height, 0, 0.14, shade(base, 0.93));
  for (let l = 1; l < b.levels; l++) pen.box(trim, 0, L, l * floor - 0.12, l * floor + 0.06, 0, 0.2, shade(base, 0.86));
}

/** Light from an open shop on the ground in front of it, after dark. */
function spill(pen: WallPen, u: number, w: number, out: Batches): void {
  out('pool').quad(pen.at(u + w * 0.8, 0.17, 3.6), pen.at(u - w * 0.8, 0.17, 3.6), pen.at(u - w * 0.8, 0.17, -2.2), pen.at(u + w * 0.8, 0.17, -2.2), [0.3, 0.27, 0.2]);
}

/** Upright stretch of the stocked-shelf texture. */
function shelfUV(u: number, w: number): number[] {
  return [u, 0.02, u + w, 0.02, u + w, 0.98, u, 0.98];
}

function awning(pen: WallPen, u0: number, u1: number, y: number, depth: number, out: Batches, stripe: RGB | null, rnd: () => number): void {
  const drop = depth * 0.32;
  if (stripe) {
    const t = out('trim', true);
    const n = Math.max(4, Math.round((u1 - u0) / 0.4));
    for (let i = 0; i < n; i++) {
      const a = u0 + ((u1 - u0) * i) / n;
      const c = u0 + ((u1 - u0) * (i + 1)) / n;
      const col = i % 2 ? rgb(0xf0ece2) : stripe;
      t.quad(pen.at(c, y - drop, depth), pen.at(a, y - drop, depth), pen.at(a, y, 0.05), pen.at(c, y, 0.05), col);
      t.quad(pen.at(a, y - drop - 0.03, depth), pen.at(c, y - drop - 0.03, depth), pen.at(c, y - 0.03, 0.05), pen.at(a, y - 0.03, 0.05), shade(col, 0.5));
      t.quad(pen.at(c, y - drop - 0.22, depth), pen.at(a, y - drop - 0.22, depth), pen.at(a, y - drop, depth), pen.at(c, y - drop, depth), col);
    }
  } else {
    const m = out('metal', true);
    const col = mix(rgb(0xc4c9cb), rgb(0x8d6f5a), rnd() * 0.6);
    const w = (u1 - u0) / 1.2;
    m.quad(pen.at(u1, y - drop, depth), pen.at(u0, y - drop, depth), pen.at(u0, y, 0.05), pen.at(u1, y, 0.05), col, [0, 0, 0, w, 1, w, 1, 0]);
    m.quad(pen.at(u0, y - drop - 0.03, depth), pen.at(u1, y - drop - 0.03, depth), pen.at(u1, y - 0.03, 0.05), pen.at(u0, y - 0.03, 0.05), shade(col, 0.45));
    for (const u of [u0 + 0.1, u1 - 0.1]) out('trim', true).tube(pen.at(u, y - drop - 0.7, 0.03), pen.at(u, y - drop, depth - 0.1), 0.02, 0.02, 5, DARK);
  }
}

function balcony(pen: WallPen, u0: number, u1: number, y: number, out: Batches, frame: RGB, accent: RGB, rnd: () => number): void {
  const t = out('trim', true);
  pen.box(t, u0, u1, y - 0.12, y + 0.06, 0, 1.05, CONCRETE);
  windowUnit(pen, (u0 + u1) / 2 + 0.5, y + 0.1, 0.9, 2.05, out, frame, rnd, false);
  windowUnit(pen, (u0 + u1) / 2 - 0.75, y + 0.9, 0.9, 1.25, out, frame, rnd, false);
  const rail = rnd() < 0.5 ? DARK : accent;
  pen.box(t, u0, u1, y + 0.92, y + 0.98, 0.98, 1.03, rail);
  for (let u = u0 + 0.05; u < u1; u += 0.16) {
    const a = pen.at(u, y + 0.05, 1.0);
    const b = pen.at(u, y + 0.93, 1.0);
    t.tube(a, b, 0.012, 0.012, 3, rail);
  }
  if (rnd() < 0.5) for (let k = 0; k < 4; k++) pen.box(t, u0 + 0.3 + k * 0.42, u0 + 0.62 + k * 0.42, y + 0.45, y + 0.93, 1.03, 1.05, [0xd9dde0, 0x8f3f4a, 0x3e6f9a, 0xdcc65a].map(rgb)[Math.floor(rnd() * 4)]); // laundry
}

function houseFront(pen: WallPen, b: Building, floor: number, out: Batches, base: RGB, accent: RGB, frame: RGB, rnd: () => number, index: StreetIndex, world: CollisionWorld): void {
  const L = pen.w.len;
  const t = out('trim', true);
  const door = L * (0.3 + rnd() * 0.4);
  const wood = [0x6b4226, 0x4e3524, 0x8a5a33, 0x3f4a50].map(rgb)[Math.floor(rnd() * 4)];
  pen.panel(t, door - 0.52, door + 0.52, 0.05, 2.18, 0.03, frame);
  pen.panel(out('door', true), door - 0.44, door + 0.44, 0.05, 2.1, 0.045, wood);
  pen.panel(out('glass', true), door - 0.44, door + 0.44, 2.22, 2.5, 0.045, GLASS[0], undefined, undefined, 2.75);
  pen.box(t, door + 0.62, door + 0.84, 1.55, 1.85, 0, 0.1, rgb(0xb9bcbc)); // PLN meter
  t.tube(pen.at(door + 0.73, 1.85, 0.03), pen.at(door + 0.73, Math.min(b.height - 0.2, 2.9), 0.03), 0.012, 0.012, 3, DARK);
  for (const side of [-1, 1]) {
    const room = side < 0 ? door - 0.8 : L - door - 0.8;
    if (room > 1.5) windowUnit(pen, door + side * (0.8 + room / 2), 0.9, Math.min(1.9, room * 0.6), 1.3, out, frame, rnd);
  }
  for (let l = 1; l < b.levels; l++) {
    const y = l * floor;
    pen.box(t, 0, L, y - 0.1, y + 0.05, 0, 0.12, shade(base, 0.85));
    if (L > 4 && rnd() < 0.5 && pen.w.gap > 1.4) balcony(pen, L * 0.12, L * 0.88, y, out, frame, accent, rnd);
    else {
      const n = Math.max(1, Math.floor(L / 3));
      for (let i = 0; i < n; i++) windowUnit(pen, ((i + 0.5) / n) * L, y + 0.95, 1.2, 1.25, out, frame, rnd);
    }
  }
  if (rnd() < 0.5) acUnit(pen, Math.min(L - 0.5, door + 1.2), 2.5, out);

  const gap = pen.w.gap;
  if (gap > 2.2 && gap < 14) {
    // Porch roof on slim columns, then a wall with a gate along the street.
    const d = Math.min(2.1, gap - 0.9);
    const p0 = Math.max(0.1, door - 1.7);
    const p1 = Math.min(L - 0.1, door + 1.7);
    if (rnd() < 0.7) {
      out('tiles', true).quad(pen.at(p1, 2.55, d), pen.at(p0, 2.55, d), pen.at(p0, 3.0, 0), pen.at(p1, 3.0, 0), ROOF[b.id % ROOF.length], [0, 0, 1.7, 0, 1.7, 1, 0, 1]);
      t.quad(pen.at(p0, 2.5, d), pen.at(p1, 2.5, d), pen.at(p1, 2.95, 0), pen.at(p0, 2.95, 0), shade(CONCRETE, 0.6));
      for (const u of [p0 + 0.12, p1 - 0.12]) pen.box(t, u - 0.08, u + 0.08, 0, 2.52, d - 0.24, d - 0.08, rgb(0xefece4));
    }
    const o = Math.min(gap - 0.55, 5);
    const gate = Math.min(2.6, L * 0.45);
    const clear = (u: number) => {
      const p = pen.at(u, 0, o);
      return index.isOpen(p[0], p[2], 0.12);
    };
    if (o > 1.5 && clear(0.2) && clear(L / 2) && clear(L - 0.2)) {
      const g0 = Math.max(0.2, door - gate / 2);
      const g1 = Math.min(L - 0.2, g0 + gate);
      for (const [a, c] of [[0, g0], [g1, L]]) {
        if (c - a < 0.3) continue;
        pen.box(out('plaster', true), a, c, 0, 0.75, o - 0.08, o + 0.08, shade(base, 0.9));
        pen.box(t, a, c, 0.75, 0.8, o - 0.1, o + 0.1, CONCRETE);
        for (let u = a + 0.12; u < c; u += 0.17) t.tube(pen.at(u, 0.8, o), pen.at(u, 1.5, o), 0.014, 0.01, 3, DARK);
        pen.box(t, a, c, 1.38, 1.42, o - 0.02, o + 0.02, DARK);
      }
      for (const u of [g0, g1]) pen.box(t, u - 0.14, u + 0.14, 0, 1.7, o - 0.14, o + 0.14, shade(base, 0.95));
      // Wrought-iron gate, see-through between the bars.
      pen.panel(out('gate', true), g0 + 0.15, g1 - 0.15, 0.08, 1.45, o, mix(accent, DARK, 0.35));
      // The fence and its shut gate are solid, too tall to hop over.
      const strip = [pen.at(0, 0, o - 0.14), pen.at(L, 0, o - 0.14), pen.at(L, 0, o + 0.14), pen.at(0, 0, o + 0.14)].map((v) => ({ x: v[0], z: v[2] }));
      world.addPolygon(strip, 1.5);
      if (rnd() < 0.8) {
        const p = pen.at(g0 > L / 2 ? L * 0.2 : L * 0.82, 0, Math.max(0.6, o - 0.7));
        gardenBush(out('trim', true), out('leaves', true), p[0], p[2], 0.55, b.id);
      }
    }
  }
}

function flatRoof(b: Building, walls: Wall[], base: RGB, accent: RGB, out: Batches, rnd: () => number): void {
  out('plaster').polygon(b.ring, b.height, shade(CONCRETE, 0.8), 0.2);
  const t = out('trim');
  const h = 0.55 + rnd() * 0.45;
  for (const w of walls) {
    const pen = new WallPen(w);
    pen.box(t, -0.02, w.len + 0.02, b.height, b.height + h, -0.16, 0.02, shade(base, 0.92));
    if (w.front && b.use !== 'house') pen.box(t, -0.04, w.len + 0.04, b.height + h, b.height + h + 0.12, -0.2, 0.1, rnd() < 0.5 ? accent : shade(base, 0.8));
  }
  const c = centroid(b.ring);
  if (!pointInPolygon(c, b.ring)) return;
  // Every Indonesian roofline has its water tank.
  const fine = out('trim', true);
  if (rnd() < 0.75) {
    const x = c.x + (rnd() - 0.5) * 2;
    const z = c.z + (rnd() - 0.5) * 2;
    const col = rnd() < 0.6 ? rgb(0xd9772b) : rgb(0x2f6fa8);
    for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) fine.tube([x + ox, b.height, z + oz], [x + ox, b.height + 1.5, z + oz], 0.05, 0.05, 4, DARK);
    fine.box(x, b.height + 1.52, z, 1.3, 0.06, 1.3, DARK);
    fine.tube([x, b.height + 1.55, z], [x, b.height + 2.7, z], 0.55, 0.55, 14, col);
    fine.ball(x, b.height + 2.7, z, 0.55, 0.24, 0.55, shade(col, 0.92), 14, 4, 0, Math.PI / 2);
    for (const [r, s] of [[FRONT, 1], [REAR, -1]] as const) decal(out('decals', true), 'pinguin', [x, b.height + 2.1, z + s * 0.57], r, 0.8);
  }
  // What collects on a flat roof: a lean-to of corrugated sheet, washing, aerials, a dish.
  const area = signedArea(b.ring);
  const spot = (r: number): P2 | null => {
    const p = { x: c.x + (rnd() - 0.5) * Math.sqrt(area) * 0.6, z: c.z + (rnd() - 0.5) * Math.sqrt(area) * 0.6 };
    return [[r, r], [-r, r], [r, -r], [-r, -r]].every(([x, z]) => pointInPolygon({ x: p.x + x, z: p.z + z }, b.ring)) ? p : null;
  };
  const y = b.height;
  const shed = area > 45 && rnd() < 0.45 ? spot(1.9) : null;
  if (shed) {
    const w = 1.8, m = out('metal', true), col = [0xa8adb0, 0x8f5a44, 0x4f7ea3, 0x9aa08f].map(rgb)[Math.floor(rnd() * 4)];
    m.quad([shed.x - w, y + 2.0, shed.z + w], [shed.x + w, y + 2.0, shed.z + w], [shed.x + w, y + 2.6, shed.z - w], [shed.x - w, y + 2.6, shed.z - w], col, [0, 0, 0, 3, 3, 3, 3, 0]);
    m.quad([shed.x + w, y + 1.97, shed.z + w], [shed.x - w, y + 1.97, shed.z + w], [shed.x - w, y + 2.57, shed.z - w], [shed.x + w, y + 2.57, shed.z - w], shade(col, 0.45));
    for (const [ox, oz, h1] of [[-1, 1, 2], [1, 1, 2], [-1, -1, 2.6], [1, -1, 2.6]]) fine.tube([shed.x + ox * (w - 0.1), y, shed.z + oz * (w - 0.1)], [shed.x + ox * (w - 0.1), y + h1, shed.z + oz * (w - 0.1)], 0.035, 0.035, 4, DARK);
    for (let i = 0; i < 6; i++) fine.box(shed.x - 1.3 + i * 0.5, y + 1.35, shed.z + 1.2, 0.36, 0.6, 0.02, [0xd9dde0, 0x8f3f4a, 0x3e6f9a, 0xdcc65a, 0x4a5a48].map(rgb)[Math.floor(rnd() * 5)]);
    fine.tube([shed.x - 1.7, y + 1.66, shed.z + 1.2], [shed.x + 1.7, y + 1.66, shed.z + 1.2], 0.008, 0.008, 3, DARK);
  }
  const mast = rnd() < 0.5 ? spot(0.3) : null;
  if (mast) {
    fine.tube([mast.x, y, mast.z], [mast.x, y + 3.4, mast.z], 0.022, 0.016, 4, rgb(0x8d9296));
    fine.box(mast.x, y + 3.3, mast.z, 1.3, 0.025, 0.025, rgb(0x9ca1a4));
    for (let i = 0; i < 6; i++) fine.box(mast.x - 0.6 + i * 0.24, y + 3.3, mast.z, 0.014, 0.014, 0.75 - i * 0.07, rgb(0x9ca1a4));
  }
  const dish = rnd() < 0.4 ? spot(0.6) : null;
  if (dish) {
    fine.tube([dish.x, y, dish.z], [dish.x, y + 0.9, dish.z], 0.03, 0.03, 5, rgb(0x6f757a));
    fine.tube([dish.x, y + 0.95, dish.z], [dish.x + 0.16, y + 1.12, dish.z + 0.12], 0.08, 0.5, 12, rgb(0xc9cccb));
    fine.tube([dish.x + 0.16, y + 1.12, dish.z + 0.12], [dish.x, y + 0.95, dish.z], 0.49, 0.07, 12, rgb(0xaeb2b1));
  }
  if (b.levels > 2 && area > 90) fine.box(c.x - 2.2, b.height + 1.1, c.z + 1.2, 2.4, 2.2, 2.2, shade(base, 0.9));
}

function hipRoof(box: OrientedBox, y: number, tiles: MeshBatch, trim: MeshBatch, col: RGB, pitch: number): void {
  const over = 0.55;
  const hl = box.hl + over;
  const hw = box.hw + over;
  const rise = Math.min(3.6, hw * pitch);
  const drop = 0.18;
  const P = (u: number, v: number, h: number): V3 => [box.cx + box.ux * u - box.uz * v, y + h, box.cz + box.uz * u + box.ux * v];
  const r = Math.max(0, hl - hw);
  const slope = Math.hypot(hw, rise + drop);
  const k = 0.42;
  const A = P(-hl, -hw, -drop), B = P(hl, -hw, -drop), C = P(hl, hw, -drop), D = P(-hl, hw, -drop);
  const R0 = P(-r, 0, rise), R1 = P(r, 0, rise);
  // Shallow top highlight, darker eaves: reads as weathered terracotta.
  const lo = shade(col, 0.82);
  const hi = shade(col, 1.12);
  tiles.quad(D, C, R1, R0, lo, [-hl * k, 0, hl * k, 0, r * k, slope * k, -r * k, slope * k], hi);
  tiles.quad(B, A, R0, R1, lo, [-hl * k, 0, hl * k, 0, r * k, slope * k, -r * k, slope * k], hi);
  tiles.triangle(C, B, R1, col, [-hw * k, 0, hw * k, 0, 0, slope * k]);
  tiles.triangle(A, D, R0, col, [-hw * k, 0, hw * k, 0, 0, slope * k]);
  // Soffit, fascia and ridge caps.
  trim.quad(A, B, C, D, rgb(0x8f8a80));
  for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]] as const) trim.tube(p, q, 0.06, 0.06, 4, rgb(0xe3ddd0));
  for (const [p, q] of [[R0, R1], [A, R0], [D, R0], [B, R1], [C, R1]] as const) tiles.tube(p, q, 0.09, 0.09, 5, shade(col, 0.9));
}

function mosque(b: Building, index: StreetIndex, out: Batches, rnd: () => number): void {
  const box = minAreaBox(b.ring);
  const h = Math.max(5, Math.min(b.height, 8));
  const white = rgb(0xf1efe6);
  const green = rnd() < 0.6 ? rgb(0x2f7d55) : rgb(0xc79a3a);
  const p = out('plaster');
  const t = out('trim');
  const walls = b.ring.map((a, i) => makeWall(a, b.ring[(i + 1) % b.ring.length], b, index));
  for (const w of walls) {
    const pen = new WallPen(w);
    pen.panel(p, 0, w.len, 0, h, 0, shade(white, 0.75), [0, 0, w.len / 5, 0, w.len / 5, h / 5, 0, h / 5], white);
    pen.box(t, 0, w.len, h - 0.3, h + 0.35, -0.1, 0.18, green);
    if (!w.exposed) continue;
    const n = Math.max(1, Math.floor(w.len / 2.6));
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * w.len;
      pen.panel(t, u - 0.62, u + 0.62, 0.7, 3.2, 0.03, green);
      pen.panel(out('glass'), u - 0.5, u + 0.5, 0.8, 3.05, 0.05, rgb(0x2c4a44));
      const c = pen.at(u, 3.1, 0.02);
      t.tube(c, pen.at(u, 3.1, 0.06), 0.62, 0.62, 16, green, true);
    }
  }
  p.polygon(b.ring, h, shade(CONCRETE, 0.85), 0.2);
  const r = Math.min(4.2, box.hw * 0.6);
  t.tube([box.cx, h, box.cz], [box.cx, h + 1.1, box.cz], r, r, 20, white);
  t.ball(box.cx, h + 1.1, box.cz, r * 1.04, r * 1.05, r * 1.04, green, 24, 10, 0, Math.PI / 2);
  t.tube([box.cx, h + 1 + r, box.cz], [box.cx, h + 2.3 + r, box.cz], 0.09, 0.03, 6, rgb(0xd8b04a));
  t.ball(box.cx, h + 1.7 + r, box.cz, 0.2, 0.2, 0.2, rgb(0xd8b04a), 8, 6);
  // Minaret in one corner.
  const mx = box.cx + box.ux * (box.hl - 1) - box.uz * (box.hw - 1);
  const mz = box.cz + box.uz * (box.hl - 1) + box.ux * (box.hw - 1);
  if (pointInPolygon({ x: mx, z: mz }, b.ring)) {
    t.tube([mx, 0, mz], [mx, h + 7, mz], 0.75, 0.6, 12, white);
    t.tube([mx, h + 5, mz], [mx, h + 5.3, mz], 1.05, 1.05, 12, green, true);
    t.ball(mx, h + 7, mz, 0.72, 1.0, 0.72, green, 14, 6, 0, Math.PI / 2);
  }
}

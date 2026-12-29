// The parking lot itself: paving, painted bays, the minimarket with a visible
// interior, neighbouring units, walls, booth and lot furniture.

import * as THREE from 'three';
import type { Building } from '../geo/types';
import { planManoeuvre, type Bay, type LotLayout } from '../sim/LotLayout';
import type { PathTrack } from '../sim/PathTrack';
import { VEHICLE_DEFS } from '../game/Fleet';
import { seededRandom } from '../geo/geometry2d';
import { corners } from '../sim/obb';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { decal, GREETINGS, paintIndomerat } from './Brands';
import { CENTRE_RADIUS, FESTIVE, festoon } from './Festive';
import { buildBuilding } from './BuildingBuilder';
import type { Batches } from './Walls';
import type { Materials } from './Materials';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import { addSeats, STAND_TOP, type PropField } from './Props';
import { stripe, type StreetIndex } from './RoadBuilder';
import { labelTexture } from './Textures';

const WHITE = rgb(0xe9e7df);
const YELLOW = rgb(0xe0ae2c);
const BLUE = rgb(0x0055a5);
const RED = rgb(0xe2231a);
const GOLD = rgb(0xffd400);
const PAINT_Y = 0.034;

export const STORE_HALF = 9;

export function buildLot(lot: LotLayout, index: StreetIndex, mats: Materials, out: Batches, props: PropField, world: CollisionWorld): THREE.Group {
  const g = new THREE.Group();
  const half = lot.width / 2;

  // --- Surfaces ---------------------------------------------------------
  const asphalt = out('asphalt');
  const rect = (b: MeshBatch, x0: number, z0: number, x1: number, z1: number, y: number, c: RGB, uv = 1 / 6) =>
    b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, [x0 * uv, -z1 * uv, x1 * uv, -z1 * uv, x1 * uv, -z0 * uv, x0 * uv, -z0 * uv]);
  rect(asphalt, -half, -lot.depth, half, 0.02, 0.03, rgb(0xa9a9aa));
  world.addSurface([{ x: -half, z: -lot.depth }, { x: half, z: -lot.depth }, { x: half, z: 0.02 }, { x: -half, z: 0.02 }], PAINT_Y);
  for (const m of [lot.mouthIn, lot.mouthOut]) world.addSurface([{ x: m.x0 - 0.6, z: 0 }, { x: m.x1 + 0.4, z: 0 }, { x: m.x1 + 0.4, z: lot.roadZ - 0.5 }, { x: m.x0 - 0.6, z: lot.roadZ - 0.5 }], PAINT_Y);
  // Driveway aprons across the pavement.
  for (const m of [lot.mouthIn, lot.mouthOut]) rect(asphalt, m.x0 - 0.6, 0, m.x1 + 0.4, lot.roadZ - 0.5, 0.027, rgb(0xb9b7b2));
  // Terrace in front of the shops.
  const t = lot.terrace;
  const paving = out('paving');
  rect(paving, -half + 0.1, t.z0 - 0.3, half - 0.1, t.z1, 0.15, rgb(0xd9d2c4), 0.5);
  world.addPavement([{ x: -half + 0.1, z: t.z0 - 0.3 }, { x: half - 0.1, z: t.z0 - 0.3 }, { x: half - 0.1, z: t.z1 }, { x: -half + 0.1, z: t.z1 }], 0.15);
  out('trim').box(0, 0.075, t.z1 + 0.05, lot.width - 0.2, 0.15, 0.12, YELLOW);

  // --- Markings ---------------------------------------------------------
  const paint = out('paint');
  const line = (a: { x: number; z: number }, b: { x: number; z: number }, c: RGB, w = 0.1) => {
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    stripe(paint, (a.x + b.x) / 2, (a.z + b.z) / 2, (b.x - a.x) / l, (b.z - a.z) / l, l, w, PAINT_Y, c);
  };
  for (const bay of lot.bays) {
    const [fl, fr, rr, rl] = corners(bay.box);
    const c = bay.kind === 'motorcycle' ? YELLOW : WHITE;
    line(fl, rl, c);
    line(fr, rr, c);
    if (bay.kind === 'parallel') line(rr, fr, c), line(rl, fl, c);
    line(fl, fr, c);
    if (bay.kind === 'parallel') line(rl, rr, c);
    if (bay.kind === 'perpendicular' || bay.kind === 'angled') {
      // Wheel stop.
      const s = Math.sin(bay.box.h), k = Math.cos(bay.box.h);
      const d = bay.box.hl - 0.25;
      out('trim').box(bay.box.x + s * d, 0.09, bay.box.z + k * d, 1.7, 0.13, 0.17, YELLOW, bay.box.h);
    }
  }
  // Direction arrows along the aisle.
  for (let x = -half + 13; x < half - 11; x += 9) {
    stripe(paint, x, lot.aisleZ - 1.6, 1, 0, 1.6, 0.16, PAINT_Y, WHITE);
    paint.triangle([x + 0.75, PAINT_Y, lot.aisleZ - 1.2], [x + 1.6, PAINT_Y, lot.aisleZ - 1.6], [x + 0.75, PAINT_Y, lot.aisleZ - 2.0], WHITE);
  }
  // Entry stop line.
  const s0 = lot.main.at(lot.serviceS + 0.25);
  stripe(paint, s0.x, s0.z, Math.cos(s0.h), -Math.sin(s0.h), 3, 0.28, PAINT_Y, WHITE);
  g.add(bayNumbers(lot.bays));

  // --- Shops ------------------------------------------------------------
  minimarket(lot, out, g, mats, world);
  const unit = (id: number, x0: number, x1: number, levels: number, use: Building['use'], tenants: string[]): Building => ({
    id, use, levels, tenants, name: '', height: levels * 3.5 + 0.6, heightTagged: false,
    ring: [{ x: x0, z: lot.store.z0 }, { x: x1, z: lot.store.z0 }, { x: x1, z: lot.store.z1 }, { x: x0, z: lot.store.z1 }],
  });
  buildBuilding(unit(9001, -half + 0.6, -STORE_HALF - 0.1, 2, 'shophouse', ['Kopi Kenangan', 'JNE', 'Apotek K-24']), index, out, world, 2);
  buildBuilding(unit(9007, STORE_HALF + 0.1, half - 0.6, 3, 'shophouse', ['BCA', 'Mixue', 'Holland Bakery']), index, out, world, 2);

  // --- Boundary walls ---------------------------------------------------
  const wall = out('plaster');
  const trim = out('trim');
  for (const x of [-half + 0.1, half - 0.1]) {
    wall.box(x, 0.65, (lot.store.z1 - 1.2) / 2 - 0.6, 0.2, 1.3, -lot.store.z1 - 1.4, rgb(0xd9d3c4), 0, { uvScale: 0.2 });
    trim.box(x, 1.34, (lot.store.z1 - 1.2) / 2 - 0.6, 0.28, 0.08, -lot.store.z1 - 1.4, BLUE);
    world.addRect(x - 0.12, lot.store.z1, x + 0.12, -1.3, 1.3);
  }

  // --- Furniture --------------------------------------------------------
  const post = (key: Parameters<PropField['add']>[0], x: number, z: number, r: number, o: Parameters<PropField['add']>[3] = {}) => {
    props.add(key, x, z, o);
    const top = STAND_TOP[key];
    if (r) world.addPost(x, z, r, top ? top * (o.scale ?? 1) + (o.y ?? 0) : undefined, key);
    addSeats(world, key, x, z, o.yaw ?? 0, o.scale ?? 1, o.y ?? 0);
  };
  const isl = lot.island;
  post('signParking', isl.x1 + 0.2, -0.5, 0.08);
  pylon((isl.x0 + isl.x1) / 2, 0.02, out, world);
  for (const x of [isl.x0 - 0.3, isl.x1 + 0.3]) for (const z of [-2.4, -1.4]) post('bollard', x, z, 0.09);
  for (let x = isl.x0 + 0.4; x < isl.x1; x += 1.15) post('shrub', x, 0.02, 0, { scale: 0.62, yaw: x * 3 });
  world.addRect(isl.x0, -0.12, isl.x1, 0.16, 0.6);
  post('cone', lot.mouthIn.x0 + 0.1, -0.7, 0.18);
  post('cone', lot.mouthOut.x1 - 0.1, -0.7, 0.18);
  for (const p of lotCones(lot, (x, z) => !world.blocked(x, z, 0.3))) post('cone', p.x, p.z, 0.18, { yaw: p.yaw });

  // Corner by the entrance: tree shade, food cart, plastic stools.
  const cx = (-half + lot.backRow.x0) / 2 - 0.6;
  post('treeRound', cx - 1.8, -13.6, 0.25, { scale: 0.95 });
  post('cart', cx - 0.6, -10.6, 0.95, { yaw: 0.25 });
  post('table', cx + 0.4, -13.2, 0.5, { yaw: 0.3 });
  // Stools round the table, each sitter facing it.
  for (const [dx, dz] of [[-0.6, 0.6], [0.5, 0.75], [1.2, 0.1], [0.2, -0.8]]) post('stool', cx + 0.4 + dx, -13.2 + dz, 0.19, { yaw: Math.atan2(-dx, -dz) });
  post('treeTall', half - 1.6, -13.4, 0.22);
  post('bin', half - 2.6, -15.0, 0.6, { y: 0 });
  for (const x of [-7.6, 7.4]) post('pot', x, -15.75, 0.28, { y: 0.15 });
  post('bench', 5.2, -16.3, 0.5, { y: 0.15 });
  post('freezer', -5.4, -16.35, 0.55, { y: 0.15 });
  post('galon', -8.3, -16.5, 0.4, { y: 0.15 });
  for (const x of [-half + 1.2, half - 1.2, isl.x0 - 0.2, isl.x1 + 0.2]) props.add('flag', x, 0.3, { yaw: x });
  post('lamp', isl.x0 - 0.2, -0.5, 0.12, { yaw: Math.PI });
  post('lamp', half - 0.7, -9.5, 0.12, { yaw: -Math.PI / 2 });

  booth(lot, out, world);
  celebrate(lot, out, post, world);
  return g;
}

/** Points along the middle of every vehicle on its way through the lot and into each bay. */
function sweptWay(lot: LotLayout): Array<{ x: number; z: number }> {
  const half = lot.width / 2;
  const swept: Array<{ x: number; z: number }> = [];
  const sweep = (t: PathTrack) => {
    // Middle of the rear axle, and the nose some 3 m ahead of it.
    for (let s = 0; s <= t.length; s += 0.4) {
      const p = t.at(s);
      if (Math.abs(p.x) < half + 2 && p.z < 2) for (const d of [-0.8, 0, 1.5, 3.2]) swept.push({ x: p.x + Math.sin(p.h) * d, z: p.z + Math.cos(p.h) * d });
    }
  };
  sweep(lot.main);
  for (const bay of lot.bays) sweep(planManoeuvre(lot, bay, VEHICLE_DEFS[bay.accepts === 'car' ? 'mpv' : 'scooter']).track);
  return swept;
}

/**
 * A handful of loose traffic cones, set down where attendants leave them: along
 * the side walls, at the ends of the bay rows and of the island. Never where a
 * vehicle passes on its way through the lot or into any bay.
 */
export function lotCones(lot: LotLayout, open: (x: number, z: number) => boolean): Array<{ x: number; z: number; yaw: number }> {
  const rnd = seededRandom(Math.round(lot.width * 97 + lot.depth * 31));
  const half = lot.width / 2;
  const swept = sweptWay(lot);
  const spots: Array<{ x: number; z: number }> = [];
  for (let z = -1.2; z > -14.9; z -= 0.7) for (const x of [-half + 0.45, half - 0.45, -half + 0.65, half - 0.65, lot.backRow.x0 - 0.45, lot.backRow.x1 + 0.45]) spots.push({ x: x + (rnd() - 0.5) * 0.2, z: z + (rnd() - 0.5) * 0.4 });
  for (const z of [-0.6, -1.3, -2]) for (const x of [lot.island.x0 - 0.75, lot.island.x1 + 0.75]) spots.push({ x, z });
  // On the lines between the back bays, up by the shop front.
  for (const bay of lot.bays) if (bay.kind === 'perpendicular') spots.push({ x: bay.box.x + bay.box.hw, z: lot.backRow.z0 + 0.15 });
  const out: Array<{ x: number; z: number; yaw: number }> = [];
  const want = 8 + Math.floor(rnd() * 4);
  while (spots.length && out.length < want) {
    const p = spots.splice(Math.floor(rnd() * spots.length), 1)[0];
    if (!open(p.x, p.z) || Math.hypot(p.x - lot.storeDoor.x, p.z - lot.storeDoor.z) < 3) continue;
    if (swept.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.2) || out.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1)) continue;
    out.push({ ...p, yaw: rnd() * 6 });
  }
  return out;
}

/** On a celebration: strings from the lamps to the shop, a greeting on the wall by the booth, and the centrepiece. */
function celebrate(lot: LotLayout, out: Batches, post: (key: 'festive', x: number, z: number, r: number, o: { y: number }) => void, world: CollisionWorld): void {
  if (!FESTIVE.now) return;
  const half = lot.width / 2, front = lot.store.z1 + 1.5;
  const mast: [number, number, number] = [lot.island.x0 - 0.2, 6.4, -0.5];
  for (const x of [-STORE_HALF, 0, STORE_HALF]) festoon(out, mast, [x, 4.75, front], 0.3);
  festoon(out, [half - 0.7, 6.4, -9.5], [STORE_HALF, 4.75, front], 0.3);
  festoon(out, mast, [half - 0.7, 6.4, -9.5], 0.5);
  decal(out('decals'), GREETINGS[FESTIVE.now][0], [-half + 0.215, 0.72, -10], [0, 0, -1], 3.8, 0.95);
  const at = centreSpot(lot, CENTRE_RADIUS[FESTIVE.now], (x, z, r) => !world.blocked(x, z, r));
  if (at) post('festive', at.x, at.z, CENTRE_RADIUS[FESTIVE.now] * 0.8, { y: world.paveAt(at.x, at.z) });
}

/** Where a piece of radius r can stand in the lot: clear of every vehicle's way and of the shop door, the closest such spot to the booth. */
export function centreSpot(lot: LotLayout, r: number, open: (x: number, z: number, r: number) => boolean): { x: number; z: number } | null {
  const swept = sweptWay(lot);
  const b = boothAt(lot);
  let best: { x: number; z: number; d: number } | null = null;
  for (let x = -lot.width / 2 + r + 0.3; x <= lot.width / 2 - r - 0.3; x += 0.4) {
    for (let z = lot.terrace.z0 + r; z <= -r - 0.5; z += 0.4) {
      const d = Math.hypot(x - b.x, z - b.z);
      if ((best && d >= best.d) || d < 3.5 + r || Math.hypot(x - lot.storeDoor.x, z - lot.storeDoor.z) < 2.5 + r) continue;
      if (!open(x, z, r + 0.1) || swept.some((q) => Math.hypot(q.x - x, q.z - z) < r + 1.15)) continue;
      best = { x, z, d };
    }
  }
  return best;
}

/** The minimarket's roadside sign, readable from both directions. */
function pylon(x: number, z: number, out: Batches, world: CollisionWorld): void {
  const t = out('trim');
  t.tube([x, 0, z], [x, 4.4, z], 0.09, 0.08, 10, rgb(0xc9ced1));
  t.box(x, 4.75, z, 0.24, 0.9, 2.7, BLUE, 0, { bottom: true });
  const d = out('decals');
  for (const s of [1, -1]) decal(d, 'indomerat', [x + s * 0.13, 4.75, z], [0, 0, -s], 2.6, 0.8);
  world.addPost(x, z, 0.12);
}

/** The parking post: beside the entrance wall, out of the driving line and the camera's way. */
export function boothAt(lot: LotLayout): { x: number; z: number; half: number } {
  return { x: -lot.width / 2 + 1.25, z: -4.6, half: 0.78 };
}

function booth(lot: LotLayout, out: Batches, world: CollisionWorld): void {
  const { x, z, half } = boothAt(lot);
  const t = out('trim');
  // Painted steel sides (stencil, tariff card, rust), a galvanised counter
  // ledge, corner posts and roof.
  out('booth', true).box(x, 0.55, z, 1.5, 1.1, 1.5, [1, 1, 1], 0, { uvScale: 1 / 1.5 });
  const galv = out('galv', true);
  galv.box(x, 1.12, z, 1.56, 0.06, 1.56, rgb(0xe9e7df));
  out('glass').box(x, 1.65, z, 1.42, 1.0, 1.42, rgb(0x56707a));
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) galv.box(x + a * 0.71, 1.65, z + b * 0.71, 0.09, 1.05, 0.09, rgb(0xe9e7df));
  out('metal', true).box(x, 2.25, z, 2.0, 0.14, 2.0, GOLD);
  t.box(x, 2.36, z, 1.7, 0.1, 1.7, shade(GOLD, 0.85));
  world.addRect(x - half, z - half, x + half, z + half, 2.4);
}

function bayNumbers(bays: Bay[]): THREE.Mesh {
  // All bay numbers share one atlas and one mesh.
  const cols = 6;
  const rows = Math.ceil(bays.length / cols);
  const tex = labelTexture(cols * 128, rows * 128, (c) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '800 74px Arial, sans-serif';
    bays.forEach((b, i) => {
      c.fillStyle = b.kind === 'motorcycle' ? '#e8b52e' : '#efede6';
      c.fillText(b.id, (i % cols) * 128 + 64, Math.floor(i / cols) * 128 + 68);
    });
  });
  const b = new MeshBatch();
  bays.forEach((bay, i) => {
    const { x, z, h, hl } = bay.box;
    // Read from the aisle, near the open end of the bay.
    const fx = Math.sin(h), fz = Math.cos(h);
    const s = bay.kind === 'motorcycle' ? 0.3 : 0.55;
    const parallel = bay.kind === 'parallel';
    const cx = parallel ? x : x - fx * (hl - s - 0.15), cz = parallel ? z : z - fz * (hl - s - 0.15);
    const ux = parallel ? [1, 0] : [-fz, fx]; // text "right"
    const up = parallel ? [0, -1] : [fx, fz]; // text "up"
    const p = (a: number, d: number): [number, number, number] => [cx + ux[0] * a + up[0] * d, 0.036, cz + ux[1] * a + up[1] * d];
    const u = (i % cols) / cols, v = 1 - (Math.floor(i / cols) + 1) / rows;
    b.quad(p(-s, -s), p(s, -s), p(s, s), p(-s, s), [1, 1, 1], [u, v, u + 1 / cols, v, u + 1 / cols, v + 1 / rows, u, v + 1 / rows]);
  });
  const m = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 }));
  m.receiveShadow = true;
  return m;
}

function minimarket(lot: LotLayout, out: Batches, g: THREE.Group, mats: Materials, world: CollisionWorld): void {
  const { z0, z1 } = lot.store;
  const W = STORE_HALF * 2;
  const H = 4.4;
  const mid = (z0 + z1) / 2;
  const D = z1 - z0;
  const plaster = out('plaster');
  const t = out('trim');
  const cream = rgb(0xf1eee5);
  world.addRect(-STORE_HALF, z0, STORE_HALF, z1, H);
  world.addShop(0, z1 + 0.8, true); // at its doors

  plaster.box(-STORE_HALF + 0.1, H / 2, mid, 0.2, H, D, cream, 0, { uvScale: 0.2 });
  plaster.box(STORE_HALF - 0.1, H / 2, mid, 0.2, H, D, cream, 0, { uvScale: 0.2 });
  plaster.box(0, H / 2, z0 + 0.1, W, H, 0.2, cream, 0, { uvScale: 0.2 });
  t.box(0, H, mid, W, 0.2, D, rgb(0xb9b5ab), 0, { bottom: true });
  t.box(0, H + 0.35, mid, W + 0.1, 0.6, D + 0.1, cream);
  // Interior: lit floor, aisles of goods, back wall of coolers, cashier.
  t.box(0, 0.09, mid, W - 0.4, 0.14, D - 0.2, rgb(0xe9e6de));
  const lamp = out('lamp');
  for (let x = -6.5; x <= 6.5; x += 3.25) lamp.box(x, 3.35, mid + 0.8, 1.6, 0.05, 0.22, [1, 1, 1], 0, { bottom: true });
  t.box(0, 3.45, mid, W - 0.4, 0.08, D - 0.3, rgb(0xdedbd3), 0, { bottom: true });
  const shelves = out('shelves');
  const face = (x0: number, x1: number, y0: number, y1: number, z: number, u: number) =>
    shelves.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [1, 1, 1], [u, 0, u + (x1 - x0) / 4.5, 0, u + (x1 - x0) / 4.5, 1, u, 1]);
  face(-STORE_HALF + 0.3, STORE_HALF - 0.3, 0.2, 2.7, z0 + 0.35, 0);
  for (const [z, u] of [[z1 - 2.4, 0.13], [z1 - 4.6, 0.47]]) {
    for (const [a, b] of [[-8.2, -4.4], [-3.4, 0.4], [1.4, 4.6]]) {
      t.box((a + b) / 2, 0.85, z - 0.25, b - a, 1.5, 0.46, rgb(0xd0ccc2));
      face(a, b, 0.2, 1.6, z, u + a * 0.07);
    }
  }
  t.box(6.9, 0.65, z1 - 1.7, 2.6, 1.0, 0.7, BLUE);
  t.box(6.9, 1.17, z1 - 1.7, 2.75, 0.06, 0.85, rgb(0xe9e7df));
  t.box(6.5, 1.4, z1 - 1.7, 0.42, 0.34, 0.08, rgb(0x2a2c2f));

  // Glazed front with mullions and automatic doors.
  const zf = z1 - 0.05;
  t.box(0, 0.28, zf, W, 0.42, 0.18, BLUE);
  t.box(0, 3.15, zf, W, 0.22, 0.2, rgb(0x5b6266));
  for (const [y, col] of [[0.52, GOLD], [0.58, RED]] as const) t.box(0, y, zf, W, 0.06, 0.182, col);
  for (let x = -STORE_HALF; x <= STORE_HALF + 0.01; x += 2.25) t.box(Math.max(-8.9, Math.min(8.9, x)), 1.7, zf, 0.1, 2.9, 0.16, rgb(0x5b6266));
  t.box(0, 0.28, zf + 0.012, 2.1, 0.44, 0.2, rgb(0x3b3f42));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, 2.75), new THREE.MeshStandardMaterial({ color: 0xbfd6d8, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.3, envMapIntensity: 1.6 }));
  glass.position.set(0, 1.82, zf + 0.04);
  g.add(glass);
  // Posters on the glass.
  const poster = labelTexture(1024, 256, (c) => {
    [['PROMO', 'HARI INI', '#d32f2f'], ['TEBUS', 'MURAH', '#f57c00'], ['BELI 2', 'GRATIS 1', '#0055a5'], ['KOPI', 'Rp 8.000', '#4e342e']].forEach(([a, b, bg], i) => {
      c.fillStyle = bg;
      c.fillRect(i * 256, 0, 256, 256);
      c.fillStyle = '#ffe082';
      c.fillRect(i * 256 + 14, 14, 228, 10);
      c.textAlign = 'center';
      c.fillStyle = '#fff';
      c.font = '900 62px Arial';
      c.fillText(a, i * 256 + 128, 112, 230);
      c.fillStyle = '#ffeb3b';
      c.font = '900 56px Arial';
      c.fillText(b, i * 256 + 128, 192, 230);
    });
  });
  const pb = new MeshBatch();
  [-7.9, -5.6, 3.4, 5.6].forEach((x, i) => pb.quad([x - 0.45, 0.75, zf + 0.06], [x + 0.45, 0.75, zf + 0.06], [x + 0.45, 1.65, zf + 0.06], [x - 0.45, 1.65, zf + 0.06], [1, 1, 1], [i / 4, 0, (i + 1) / 4, 0, (i + 1) / 4, 1, i / 4, 1]));
  g.add(new THREE.Mesh(pb.build(), new THREE.MeshStandardMaterial({ map: poster, roughness: 0.6 })));

  // Canopy and illuminated fascia.
  const out1 = z1 + 1.5;
  t.box(0, 3.42, (z1 + out1) / 2, W + 0.4, 0.14, out1 - z1, rgb(0xe9e7df), 0, { bottom: true });
  for (let x = -7; x <= 7; x += 3.5) lamp.box(x, 3.34, z1 + 0.8, 0.5, 0.03, 0.5, [1, 1, 1], 0, { bottom: true });
  const fascia = labelTexture(2048, 160, (c, w, h) => {
    paintIndomerat(c, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${h * 0.24}px Arial, sans-serif`;
    c.fillStyle = '#e2231a';
    c.fillText('BUKA 24 JAM', w * 0.12, h * 0.47);
    c.fillText('ATM • PULSA • KOPI', w * 0.87, h * 0.47);
  });
  const f = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 1.3, 0.25), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? new THREE.MeshStandardMaterial({ map: fascia, roughness: 0.4, emissive: 0xffffff, emissiveMap: fascia, emissiveIntensity: 0.22 }) : new THREE.MeshStandardMaterial({ color: 0x0055a5, roughness: 0.6 }))));
  f.position.set(0, 4.05, out1);
  f.castShadow = true;
  g.add(f);
  void mats;
}

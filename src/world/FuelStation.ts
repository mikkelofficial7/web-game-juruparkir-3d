// A filling station after the owner's reference picture: one island per canopy
// with a two-sided pump, the column with the grades, a poster, a hoop and a bin.

import type { CollisionWorld } from '../sim/CollisionWorld';
import { Kit, type Point } from './Kit';
import type { Batches } from './Walls';

/** Half sizes of the island and of the canopy over it. */
export const STATION = { island: [4.3, 0.95], canopy: [5.4, 3.2] } as const;
const WHITE = 0xf6f7f7, RED = 0xe31b23, GREY = 0x6b7075, BLACK = 0x17181a, STEEL = 0xb9bdc0;
const SOFFIT = 4.05, TOP = 5.0, FLOOR = 0.17;

export function fuelStation(k: Kit, get: Batches, world: CollisionWorld): void {
  const t = get('trim'), art = get('places'), lamp = get('lamp');
  const [ix, iz] = STATION.island, [cx, cz] = STATION.canopy;
  const solid = (x: number, z: number, hx: number, hz: number, h: number) => world.addPolygon([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => k.spot(x + a, z + b)), h);

  // Forecourt and island.
  t.quad(k.at(-cx - 0.8, 0.014, cz + 0.1), k.at(cx + 0.8, 0.014, cz + 0.1), k.at(cx + 0.8, 0.014, -cz - 0.1), k.at(-cx - 0.8, 0.014, -cz - 0.1), [0.42, 0.41, 0.39]);
  k.slab(t, k.round(ix - 0.1, iz - 0.1, 0.55), 0, FLOOR - 0.012, 0x8c8b87, 0x9b9a96);
  k.kerb(t, ix, iz, 0.6, FLOOR, [0xf2b90c, 0x232528], 0.62);
  world.addPavement(k.round(ix, iz, 0.6).map(([x, z]) => k.spot(x, z)), FLOOR);

  // Canopy: white lip below, red band above, ribbed ceiling with light panels.
  k.slab(t, k.round(cx, cz, 0.75, 7), SOFFIT, SOFFIT + 0.2, WHITE, WHITE, 0xdfe1e2);
  k.slab(t, k.round(cx - 0.03, cz - 0.03, 0.72, 7), SOFFIT + 0.2, TOP, RED, 0xc9cbca);
  for (let z = -cz + 0.5; z < cz - 0.3; z += 0.46) k.box(t, -cx + 0.4, cx - 0.4, SOFFIT - 0.012, SOFFIT, z - 0.012, z + 0.012, 0xb4b8ba);
  for (const x of [-2.7, 1.1]) for (const z of [-1.5, 1.5]) {
    k.box(t, x - 0.62, x + 0.62, SOFFIT - 0.03, SOFFIT, z - 0.24, z + 0.24, WHITE);
    k.box(lamp, x - 0.54, x + 0.54, SOFFIT - 0.045, SOFFIT - 0.03, z - 0.17, z + 0.17, 0xfff3d6);
  }
  get('pool').quad(k.at(-cx, 0.03, cz + 1), k.at(cx, 0.03, cz + 1), k.at(cx, 0.03, -cz - 1), k.at(-cx, 0.03, -cz - 1), [0.42, 0.4, 0.34]);

  // The pillar stands on the right as seen from the street side.
  const px = 2.55, wide = 0.52, deep = 0.3;
  k.box(t, px - wide, px + wide, FLOOR, SOFFIT, -deep, deep, WHITE);
  k.box(t, px - wide - 0.015, px + wide + 0.015, FLOOR, FLOOR + 0.5, -deep - 0.015, deep + 0.015, GREY);
  solid(px, 0, wide, deep, SOFFIT);

  for (const turn of [0, Math.PI]) {
    const s = turn ? -1 : 1, f = k.put(0, 0, turn);
    f.sign(art, 'canopy', -cx + 0.75, cx - 0.75, SOFFIT + 0.21, TOP - 0.01, cz - 0.02);
    // What hangs on the pillar.
    const x = px * s;
    f.box(t, x - 0.1, x + 0.48, 1.93, 3.72, deep, deep + 0.03, 0xd6d9da);
    f.sign(art, 'grades', x - 0.08, x + 0.46, 1.95, 3.7, deep + 0.035);
    f.sign(art, 'safety', x - 0.43, x - 0.19, 1.62, 2.4, deep + 0.01);
    f.tube(t, [x - 0.28, 0.78, deep + 0.11], [x - 0.28, 1.3, deep + 0.11], 0.085, 0xd5161e, 10, 0.085, true);
    f.tube(t, [x - 0.28, 1.3, deep + 0.11], [x - 0.28, 1.38, deep + 0.11], 0.08, 0xd5161e, 10, 0.03);
    f.box(t, x - 0.335, x - 0.225, 0.98, 1.15, deep + 0.17, deep + 0.2, 0xf2efe6);
    f.box(t, x - 0.36, x - 0.23, 1.38, 1.43, deep + 0.09, deep + 0.13, BLACK);
    f.hose(t, [[x - 0.33, 1.39, deep + 0.11], [x - 0.42, 1.28, deep + 0.12], [x - 0.41, 0.95, deep + 0.12]], 0.014, BLACK, 3);
    pump(f, get);
    // Poster stand and bin have both faces too.
    f.sign(art, 'advert', -2.35 * s - 0.4, -2.35 * s + 0.4, 0.86, 2.25, 0.085);
    f.sign(art, 'bin', 3.6 * s - 0.13, 3.6 * s + 0.13, 0.5, 0.82, 0.243);
  }
  solid(0, 0, 0.75, 0.38, 2.6);

  k.box(t, -2.8, -1.9, FLOOR, FLOOR + 0.1, -0.24, 0.24, GREY);
  k.box(t, -2.62, -2.08, FLOOR + 0.1, 0.8, -0.13, 0.13, 0x7d8286);
  k.box(t, -2.81, -1.89, 0.78, 2.33, -0.08, 0.08, 0x767b7f);
  solid(-2.35, 0, 0.46, 0.2, 2.3);

  k.box(t, 3.36, 3.84, FLOOR, 1.0, -0.24, 0.24, 0xd5161e);
  k.box(t, 3.32, 3.88, 1.0, 1.2, -0.28, 0.28, 0xb81118);
  for (const z of [-0.285, 0.285]) k.box(t, 3.42, 3.78, 1.04, 1.13, z - 0.004, z + 0.004, BLACK);
  solid(3.6, 0, 0.28, 0.28, 1.2);

  // Red and white hoop guarding the end.
  const hoop = 0.38;
  for (const z of [-hoop, hoop]) {
    [0xd9161e, 0xf4f5f5, 0xd9161e].forEach((c, i) => k.tube(t, [-3.65, FLOOR + i * 0.32, z], [-3.65, FLOOR + (i + 1) * 0.32, z], 0.055, c, 10));
  }
  k.hose(t, [[-3.65, 1.1, -hoop], [-3.65, 1.24, -hoop + 0.09], [-3.65, 1.3, 0], [-3.65, 1.24, hoop - 0.09], [-3.65, 1.1, hoop]], 0.055, 0xd9161e, 4);
  solid(-3.65, 0, 0.08, hoop + 0.05, 1.3);
}

/** One face of the pump: display, keys, three nozzles and their hoses. */
function pump(f: Kit, get: Batches): void {
  const t = get('trim'), art = get('places');
  const half = 0.33;
  f.box(t, -0.62, 0.62, FLOOR, FLOOR + 0.17, 0, half + 0.02, BLACK);
  f.box(t, -0.6, 0.6, FLOOR + 0.17, 0.92, 0, half, RED);
  f.box(t, -0.56, 0.56, 0.92, 2.02, 0, half - 0.02, WHITE);
  for (const x of [-0.56, 0.56]) f.box(t, x - 0.075, x + 0.075, 0.92, 2.26, 0, half - 0.05, WHITE);
  f.box(t, -0.8, 0.8, 2.26, 2.54, 0, half + 0.09, WHITE);
  f.sign(art, 'header', -0.78, 0.78, 2.29, 2.515, half + 0.095);
  f.sign(art, 'pump', -0.46, 0.46, 0.97, 1.98, half - 0.012);
  [[0x1d62bd, -0.285], [0xd5161e, 0], [0x3f9f35, 0.285]].forEach(([ink, x], i) => {
    // Body, handle and spout of a nozzle resting in its bay.
    f.box(t, x - 0.032, x + 0.032, 1.2, 1.38, half, half + 0.1, ink);
    f.box(t, x - 0.027, x + 0.027, 1.05, 1.22, half + 0.05, half + 0.105, ink);
    f.tube(t, [x, 1.35, half + 0.03], [x, 1.46, half - 0.03], 0.017, STEEL, 6);
    f.tube(t, [x, 1.05, half + 0.08], [x, 0.98, half + 0.08], 0.022, STEEL, 6);
    const side = i === 0 ? -1 : 1, far = 0.66 + (i === 1 ? 0.12 : 0);
    f.hose(t, [[x, 0.98, half + 0.08], [x + side * 0.02, 0.5, half + 0.15], [x + side * 0.16, 0.24, half + 0.18], [side * far * 0.78, 0.42, half + 0.17], [side * far, 1.2, half + 0.06], [side * 0.62, 2.1, half - 0.08]], 0.019, BLACK);
    if (i !== 1) f.tube(t, [side * 0.62, 2.1, half - 0.08], [side * 0.6, 2.26, half - 0.08], 0.026, STEEL, 6);
  });
}

/**
 * Where the station fits best around its mapped place: `open` tells whether a
 * spot is free for the island, `roof` whether a canopy may hang over it.
 */
export function stationSite(at: Point, yaw: number, open: (x: number, z: number) => boolean, roof: (x: number, z: number) => boolean): Kit[] {
  const [ix, iz] = STATION.island, [cx, cz] = STATION.canopy;
  const fits = (k: Kit): number => {
    let bad = 0;
    for (let x = -ix; x <= ix + 0.01; x += ix / 4) for (const z of [-iz, 0, iz]) { const p = k.spot(x, z); if (!open(p.x, p.z)) bad += 2; }
    for (let x = -cx; x <= cx + 0.01; x += cx / 3) for (const z of [-cz, 0, cz]) { const p = k.spot(x, z); if (!roof(p.x, p.z)) bad++; }
    return bad;
  };
  let best: { kits: Kit[]; cost: number } | null = null;
  for (const turn of [0, Math.PI / 2]) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const away = Math.hypot(i, j) * 2;
    if (away > 16) continue;
    const c = new Kit(at.x, at.z, yaw).put(i * 2, j * 2, turn);
    const pair = [c.put(0, -cz - 0.05), c.put(0, cz + 0.05)];
    // Two islands where there is room, else one; nearness decides between equals.
    for (const kits of [pair, [c]]) {
      const cost = kits.reduce((s, k) => s + fits(k), 0) * 100 + away + (kits.length === 1 ? 14 : 0) + (turn ? 5 : 0);
      if (!best || cost < best.cost) best = { kits, cost };
    }
  }
  return best!.kits;
}

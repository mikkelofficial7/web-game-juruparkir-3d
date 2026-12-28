// Hospitals on their real footprint and with their real number of floors, in
// two designs after the owner's reference pictures: a public one (RSUD: white
// with green piers under red tiles) and every other (cream with dark windows).
// The main building of each gets a tower, entrance, emergency bay and signs.

import { minAreaBox, pointInPolygon, seededRandom, signedArea } from '../geo/geometry2d';
import type { Building } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { Kit } from './Kit';
import { rgb, shade, type RGB } from './MeshBatch';
import { leafCards } from './Props';
import type { StreetIndex } from './RoadBuilder';
import { faceOf, flagPole, tiledEdge } from './Site';
import { type Batches, hipRoof, makeWall, type Place, WallPen } from './Walls';

interface Look { wall: RGB; band: RGB; accent: RGB; foot: RGB; glass: RGB; frame: RGB; roof: RGB | null }
const LOOK: Record<'public' | 'private', Look> = {
  public: { wall: rgb(0xf7f8f7), band: rgb(0xffffff), accent: rgb(0x0f9a58), foot: rgb(0x6a6f73), glass: rgb(0x3f9fb4), frame: rgb(0xe9efef), roof: rgb(0xd8452f) },
  private: { wall: rgb(0xe9dfcb), band: rgb(0xf3ebda), accent: rgb(0x35835b), foot: rgb(0xd0c8b8), glass: rgb(0x2a3f55), frame: rgb(0x23282d), roof: null },
};
/** A well-known hospital wears its own colours over the design of its kind. */
function lookOf(b: Building, kind: 'public' | 'private'): Look {
  const c = b.look, o = LOOK[kind];
  if (!c) return o;
  const glassy = c.style === 'glass';
  return { ...o, wall: rgb(c.wall ?? 0xf1f3f1), band: rgb(glassy ? c.trim! : 0xffffff), accent: rgb(c.trim ?? 0x0f9a58), glass: rgb(c.glass ?? 0x3f9fb4), frame: glassy ? rgb(0x2b3236) : o.frame, roof: c.style === 'tile' ? rgb(c.roof ?? 0x964a36) : null };
}
const GREY = 0x8f9396;

export function hospital(b: Building, kind: 'public' | 'private', index: StreetIndex, out: Batches, world: CollisionWorld, place?: Place): void {
  const look = lookOf(b, kind), rnd = seededRandom(b.id * 17 + 3);
  // Windows and piers make up the whole look, so none of it belongs to the detail hidden far off.
  const t = out('trim'), h = b.height, floor = h / b.levels;
  const walls = b.ring.map((a, i) => makeWall(a, b.ring[(i + 1) % b.ring.length], b, index));
  const front = b.lead ? faceOf(walls, index) : null;
  const box = minAreaBox(b.ring), area = Math.abs(signedArea(b.ring));
  const boxy = area / (box.hl * box.hw * 4) > 0.86;

  for (const w of walls) facade(new WallPen(w), b, floor, look, kind, out, w === front, rnd);

  if (look.roof && boxy && box.hw < 15) {
    hipRoof(box, h + 0.35, out('cleanTiles'), t, look.roof, 0.4);
    t.polygon(b.ring, h + 0.1, shade(look.wall, 0.7));
  } else {
    flatTop(b, h, look, out, rnd);
    if (look.roof) tiledEdge(b.ring, h, look.roof, look.accent, shade(look.band, 0.7), out('cleanTiles'), t);
  }
  if (!look.roof) for (const w of walls) {
    const pen = new WallPen(w);
    pen.box(t, -0.1, w.len + 0.1, h - 0.1, h + 0.75, -0.25, 0.16, look.wall);
    pen.box(t, -0.3, w.len + 0.3, h + 0.75, h + 1.0, -0.3, 0.34, look.band);
  }
  if (front) entrance(new WallPen(front), b, kind, look, index, out, world, place);
}

function facade(pen: WallPen, b: Building, floor: number, look: Look, kind: 'public' | 'private', out: Batches, front: boolean, rnd: () => number): void {
  const t = out('trim'), glass = out('glass'), L = pen.w.len, h = b.height;
  pen.panel(t, 0, L, 0, h, 0, look.wall);
  if (kind === 'public') pen.panel(t, 0, L, 0, Math.min(1, floor * 0.3), 0.02, look.foot);
  if (!pen.w.exposed || L < 2.4) return;
  const n = Math.max(1, Math.round(L / (kind === 'public' ? 3.5 : 4.1))), bay = L / n;
  const pier = kind === 'public' ? 0.24 : 0.5;
  for (let l = 0; l < b.levels; l++) {
    const y = l * floor, y0 = y + (l ? 0.95 : 0.6), y1 = y + floor - (kind === 'public' ? 0.6 : 0.75);
    for (let i = 0; i < n; i++) {
      const u0 = i * bay + pier + 0.06, u1 = (i + 1) * bay - pier - 0.06;
      if (u1 - u0 < 0.5) continue;
      pen.panel(t, u0 - 0.07, u1 + 0.07, y0 - 0.07, y1 + 0.07, 0.02, look.frame);
      pen.panel(glass, u0, u1, y0, y1, 0.035, shade(look.glass, 0.9 + rnd() * 0.25), undefined, undefined, (u1 - u0 > 1.6 ? 4.02 : 4.52) + rnd() * 0.44);
      if (kind === 'public') pen.box(t, u0, u1, y0 + (y1 - y0) * 0.68, y0 + (y1 - y0) * 0.68 + 0.06, 0.03, 0.07, look.frame);
      else pen.box(t, u0 - 0.1, u1 + 0.1, y0 - 0.16, y0 - 0.05, 0, 0.14, look.band);
    }
    // White belts between the floors.
    if (l) pen.box(t, 0, L, y - 0.28, y + 0.62, 0, kind === 'public' ? 0.13 : 0.07, look.band);
  }
  for (let i = 0; i <= n; i++) {
    const u = i * bay, u0 = Math.max(0, u - pier), u1 = Math.min(L, u + pier), edge = i === 0 || i === n;
    if (kind === 'private') pen.box(t, u0, u1, 0, h, 0, 0.13, look.wall);
    else if (edge) pen.box(t, u0, u1, 0, h, 0, 0.22, look.wall);
    else {
      pen.box(t, u0, u1, 0, b.levels > 1 ? floor * 0.95 : h, 0, 0.2, look.foot);
      if (b.levels > 1) pen.box(t, u0, u1, floor * 0.95, h - 0.75, 0, 0.24, look.accent);
    }
  }
  if (kind === 'public') pen.box(t, -0.35, L + 0.35, h - 0.8, h + 0.2, -0.1, 0.55, look.band);
  // The other design has a green ledge over its ground floor.
  else if (b.levels > 1 && !front && b.lead) pen.box(t, 0, L, floor - 0.45, floor - 0.05, 0, 0.7, look.accent);
}

function flatTop(b: Building, h: number, look: Look, out: Batches, rnd: () => number): void {
  const t = out('trim');
  t.polygon(b.ring, h + 0.05, rgb(0xb3b0a8));
  // Air handling on the roof.
  const box = minAreaBox(b.ring), yaw = Math.atan2(box.uz, box.ux) * -1;
  for (let i = 0; i < 5; i++) {
    const u = (rnd() - 0.5) * box.hl * 1.4, v = (rnd() - 0.5) * box.hw * 1.2;
    const p = { x: box.cx + box.ux * u - box.uz * v, z: box.cz + box.uz * u + box.ux * v };
    if ([[1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]].every(([x, z]) => pointInPolygon({ x: p.x + x, z: p.z + z }, b.ring))) t.box(p.x, h + 0.65, p.z, 2, 1.2, 1.3, shade(look.band, 0.75), yaw);
  }
}

function entrance(pen: WallPen, b: Building, kind: 'public' | 'private', look: Look, index: StreetIndex, out: Batches, world: CollisionWorld, place?: Place): void {
  const L = pen.w.len, t = out('trim'), art = out('places'), glass = out('glass'), lamp = out('lamp');
  const pub = kind === 'public';
  const o = pen.at(L / 2, 0, 0), k = new Kit(o[0], o[2], pen.yaw);
  const white = look.band, half = Math.min(13, Math.max(5.5, L * 0.36), L * 0.94) / 2;
  const clear = (x: number, z: number, r: number) => { const p = k.spot(x, z); return index.isOpen(p.x, p.z, r) && !world.blocked(p.x, p.z, r); };
  const solid = (x0: number, x1: number, z0: number, z1: number, h: number) => world.addPolygon([k.spot(x0, z0), k.spot(x1, z0), k.spot(x1, z1), k.spot(x0, z1)], h);
  /** A roof may hang over open ground and the hospital's own lanes, not over a street. */
  const over = (x: number, z: number) => {
    const p = k.spot(x, z), road = index.nearestRoad(p.x, p.z, 0.4, (r) => r.cls !== 'service' && r.cls !== 'path');
    return !road && !index.buildingAt(p.x, p.z);
  };
  /** Depth of a roof between x0 and x1 whose columns, at `posts`, stand clear of the lanes; `stand` is false where it has to hang. */
  const span = (x0: number, x1: number, posts: number[], best: number): { d: number; stand: boolean } => {
    let most = 0;
    for (let z = 1; z <= 10; z += 0.5) {
      let ok = true;
      for (let x = x0; ok && x <= x1 + 0.01; x += (x1 - x0) / 6) ok = over(x, z);
      if (!ok) break;
      most = z;
    }
    const depths = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, 3, 3.5, 4].map((e) => best + e);
    const d = depths.find((e) => e <= most && posts.every((x) => clear(x, e - 0.62, 0.5)));
    if (d) return { d, stand: true };
    return { d: most < 2 ? 0 : Math.min(most, best - 0.8), stand: false };
  };
  /** How far something may stand out from the wall between x0 and x1. */
  const reach = (x0: number, x1: number, most: number, least: number): number => {
    for (let d = most; d >= least; d -= 0.5) {
      let ok = true;
      for (let x = x0; ok && x <= x1 + 0.01; x += (x1 - x0) / 5) for (let z = 1.2; ok && z <= d + 0.3; z += 0.8) ok = clear(x, z, 0.3);
      if (ok) return d;
    }
    return 0;
  };

  // --- Tower -----------------------------------------------------------------
  const out1 = 1.3, low = 4.35;
  const boardH = pub ? ((half * 2 * 0.72) / 620) * 250 : ((half * 2 * 0.94) / 900) * 140;
  const H = Math.max(b.height + (pub ? 2.6 : 2.2), low + 3.2 + boardH);
  const pier = half * 0.27;
  k.box(t, -half, half, low, H, -2.5, out1, white);
  k.box(t, -half, half, 0, low, -0.5, 0.25, look.wall);
  if (pub) {
    const inner = half - pier;
    for (const s of [-1, 1]) {
      const [a, c] = s < 0 ? [-half, -inner] : [inner, half];
      k.box(t, a - (s < 0 ? 0.12 : 0), c + (s > 0 ? 0.12 : 0), 0, H - 0.55, -0.6, out1 + 0.35, look.accent);
      for (let y = low + 1.4; y < H - 1; y += 1.5) k.box(t, a - 0.13, c + 0.13, y, y + 0.03, out1, out1 + 0.36, shade(look.accent, 0.6));
    }
    k.box(t, -half - 0.25, half + 0.25, H - 0.6, H, -2.6, out1 + 0.5, white);
    const y1 = H - 0.35, y0 = y1 - boardH;
    k.box(t, -inner, inner, y0 - 0.1, y1 + 0.05, out1, out1 + 0.5, white);
    k.sign(art, 'rsudBoard', -inner * 0.985, inner * 0.985, y0, y1, out1 + 0.51);
    curtain(k, -inner + 0.05, inner - 0.05, low + 0.15, y0 - 0.2, out1 + 0.03, look, glass, t, 1.15);
    const r = k.spot(0, -0.5);
    hipRoof({ cx: r.x, cz: r.z, ux: Math.cos(pen.yaw), uz: -Math.sin(pen.yaw), hl: half + 0.5, hw: 2.4 }, H + 0.55, out('cleanTiles'), t, look.roof ?? look.accent, 0.62);
    k.box(t, -half + 0.4, half - 0.4, H, H + 0.4, -2.4, out1 - 0.2, shade(white, 0.92));
    k.box(t, -half - 1.0, half + 1.0, H + 0.22, H + 0.4, -3.4, out1 + 1.05, look.accent);
  } else {
    const y1 = H - 0.45, y0 = y1 - boardH, gt = y0 - 0.55;
    k.box(t, -half - 0.3, half + 0.3, H, H + 0.3, -2.8, out1 + 0.35, white);
    k.box(t, -half - 0.12, half + 0.12, y0 - 0.35, H, out1 - 0.05, out1 + 0.2, look.wall);
    k.sign(art, 'rs', -half * 0.94, half * 0.94, y0, y1, out1 + 0.21);
    for (const s of [-1, 1]) k.box(t, s < 0 ? -half - 0.05 : half - 0.5, s < 0 ? -half + 0.5 : half + 0.05, 0, y0 - 0.35, -0.5, out1 + 0.12, look.accent);
    // Two tall windows in one green frame.
    const g = half * 0.6;
    k.box(t, -g - 0.35, g + 0.35, gt - 0.05, gt + 0.35, out1, out1 + 0.55, look.accent);
    for (const [a, c] of [[-g - 0.2, -g + 0.15], [-0.35, 0.35], [g - 0.15, g + 0.2]]) k.box(t, a, c, low, gt, out1, out1 + 0.32, look.accent);
    curtain(k, -g + 0.15, -0.35, low + 0.1, gt - 0.05, out1 + 0.03, look, glass, t, 1.7);
    curtain(k, 0.35, g - 0.15, low + 0.1, gt - 0.05, out1 + 0.03, look, glass, t, 1.7);
  }
  if (clear(0, 1.6, 0.5)) solid(-half, half, -0.2, 0.3, H);

  // --- Doors behind the porch --------------------------------------------------
  const doors = (x0: number, x1: number, z: number) => {
    const n = Math.max(2, Math.round((x1 - x0) / 1.25)), w = (x1 - x0) / n;
    k.panel(t, x0, x1, 0, 2.95, z, pub ? 0xdfe5e4 : 0x23282d);
    for (let i = 0; i < n; i++) {
      k.panel(glass, x0 + i * w + 0.05, x0 + (i + 1) * w - 0.05, 0.08, 2.2, z + 0.015, pub ? 0x4fa39a : 0x55605c, undefined, 4.6);
      k.panel(glass, x0 + i * w + 0.05, x0 + (i + 1) * w - 0.05, 2.28, 2.88, z + 0.015, pub ? 0x5fb0a8 : 0x4a5552, undefined, 4.7);
      k.box(t, x0 + (i + (i % 2 ? 0.1 : 0.86)) * w, x0 + (i + (i % 2 ? 0.14 : 0.9)) * w, 0.9, 1.4, z + 0.02, z + 0.07, 0xc9cdcf);
    }
    out('pool').quad(k.at(x0 - 1, 0.17, z + 5), k.at(x1 + 1, 0.17, z + 5), k.at(x1 + 1, 0.17, z), k.at(x0 - 1, 0.17, z), [0.34, 0.33, 0.28]);
  };
  doors(-half * 0.62, half * 0.62, 0.27);

  // --- Porch, and the emergency bay beside it -----------------------------------
  /** A roof on columns: its height, edge and columns differ from one to the other. */
  const porch = (x0: number, x1: number, d: number, y0: number, y1: number, edge: RGB, cap: RGB, posts: Array<[number, RGB, RGB]>) => {
    k.box(t, x0, x1, y0, y1, 0, d, edge);
    k.box(t, x0 - 0.12, x1 + 0.12, y1, y1 + 0.22, 0, d + 0.12, cap);
    k.box(t, x0 + 0.05, x1 - 0.05, y0 - 0.04, y0, 0, d - 0.05, 0xf3efe4);
    for (let x = x0 + 1.3; x < x1 - 0.6; x += 2.4) for (const z of [d * 0.35, d * 0.72]) k.box(lamp, x - 0.3, x + 0.3, y0 - 0.06, y0 - 0.04, z - 0.09, z + 0.09, 0xfff1cf);
    for (const [x, upper, foot] of posts) {
      k.box(t, x - 0.42, x + 0.42, 1.0, y0, d - 1.05, d - 0.2, upper);
      k.box(t, x - 0.46, x + 0.46, 0, 1.0, d - 1.09, d - 0.16, foot);
      solid(x - 0.46, x + 0.46, d - 1.09, d - 0.16, y0);
    }
  };
  const grey = rgb(0x5f6468), pale = rgb(0xe6e6e2);
  const wide = pub ? half + 0.4 : half + 1.1;
  const { d, stand } = span(-wide, wide, [0.75 - wide, wide - 0.75], pub ? 5.6 : 6.6);
  let bay: { x: number; d: number } | null = null;
  if (d) {
    porch(-wide, wide, d, 3.25, 4.25, pub ? look.accent : look.wall, white, (stand ? [-1, 1] : []).map((s) => [s * (wide - 0.75), pub ? pale : look.wall, pub ? grey : look.accent]));
    if (pub) k.sign(art, 'rsud', -2.2, 2.2, 3.28, 4.22, d + 0.012);
    else {
      k.box(t, -1.75, 1.75, 3.2, 4.4, d, d + 0.1, 0xb8141b);
      k.sign(art, 'igd', -1.7, 1.7, 3.25, 4.35, d + 0.112);
      bay = { x: Math.min(wide - 2.4, 3), d };
    }
    if (place) for (const x of [-half * 0.78, half * 0.78]) { const p = k.spot(x, 1); place('pot', p.x, p.z, 0.3, { yaw: 0, scale: 1.3 }); }
  }
  // Emergency on the left as you face it; on the right where only that side has room.
  for (const s of [-1, 1]) {
    const room = L / 2 - wide - 0.3, w = Math.min(9, room);
    if (w < 4.5) break;
    const [x0, x1] = s < 0 ? [-wide - w, -wide - 0.12] : [wide + 0.12, wide + w];
    const outer = s < 0 ? x0 + 0.6 : x1 - 0.6;
    const hang = pub ? span(x0, x1, [outer], (d || 5.4) - 0.4) : null;
    const e = hang ? hang.d : reach(x0, x1, 3, 2.4);
    if (!e) continue;
    if (hang) {
      porch(x0, x1, e, 3.3, 4.3, rgb(0xdc1a21), white, hang.stand ? [[outer, pale, grey]] : []);
      const m = (x0 + x1) / 2, hw = Math.min(3.4, (w - 0.4) / 2);
      k.sign(art, 'igdLong', m - hw, m + hw, 3.32, 4.28, e + 0.012);
      doors(x0 + 0.8, x1 - 0.8, 0.27);
      bay = { x: m, d: e };
      break;
    }
    // A slim green roof over the walk along the ground floor.
    k.box(t, x0, x1, 3.2, 3.55, 0, e, look.accent);
    for (const x of [x0 + 0.3, x1 - 0.3]) { k.box(t, x - 0.09, x + 0.09, 0, 3.2, e - 0.3, e - 0.12, look.accent); solid(x - 0.1, x + 0.1, e - 0.32, e - 0.1, 3); }
  }

  // --- In front: ambulance, signs, flag -------------------------------------------
  const taken: Array<[number, number, number, number]> = [];
  /** The free place nearest to where the picture has it. */
  const settle = (x: number, z: number, hx: number, hz: number, far = 14): Kit | null => {
    let best: [number, number] | null = null, low1 = Infinity;
    for (let u = -L / 2 - 6; u <= L / 2 + 6; u += 1) for (let v = Math.max(hz + 0.4, 1.4 + hz); v <= 24; v += 1) {
      const c = Math.hypot(u - x, v - z);
      if (c >= low1 || c > far) continue;
      if (d && Math.abs(u) < 2 + hx && v < d + 5) continue; // leave the way in open
      if (taken.some(([a, q, ha, hq]) => Math.abs(a - u) < ha + hx + 0.7 && Math.abs(q - v) < hq + hz + 0.7)) continue;
      let ok = true;
      for (let i = -1; ok && i <= 1; i += 0.5) for (let j = -1; ok && j <= 1; j += 1) ok = clear(u + hx * i, v + hz * j, 0.35);
      if (ok) [best, low1] = [[u, v], c];
    }
    if (!best) return null;
    taken.push([best[0], best[1], hx, hz]);
    return k.put(best[0], best[1]);
  };
  const shrubs = (g: Kit, hx: number, hz: number, step = 0.75) => {
    if (place) for (let x = -hx; x <= hx + 0.01; x += step) for (const z of hz > 0.8 ? [-hz, hz] : [hz]) { const p = g.spot(x, z); place('shrub', p.x, p.z, 0, { yaw: x * 5, scale: 0.55 }); }
  };
  const bed = (g: Kit, hx: number, hz: number) => {
    g.slab(t, g.round(hx - 0.1, hz - 0.1, Math.min(0.6, hz * 0.6)), 0, 0.17, 0x5b4a38, 0x57683a);
    g.kerb(t, hx, hz, Math.min(0.65, hz * 0.65), 0.19, [0xf2f2ef, 0x2b2d30], 0.6);
  };
  const leaves = out('leaves', true), fine = out('trim', true);
  const flowers = (g: Kit, x: number, z: number, r: number) => {
    const p = g.spot(x, z), id = Math.abs(b.id) + Math.round((x + 5) * 90), seed = seededRandom(id), y = 0.15 + r * 0.85;
    fine.ball(p.x, y, p.z, r * 0.8, r * 0.75, r * 0.8, rgb(0x3f5a24), 10, 7);
    leafCards(leaves, [[p.x, y, p.z, r]], 26, r * 0.42, id);
    for (let i = 0; i < 40; i++) {
      const a = seed() * Math.PI * 2, e = Math.acos(1 - 1.4 * seed()), q = Math.sin(e) * r * 1.03;
      fine.ball(p.x + q * Math.cos(a), y + Math.cos(e) * r * 0.97, p.z + q * Math.sin(a), 0.055, 0.04, 0.055, shade(rgb(0xe0568f), 0.85 + seed() * 0.3), 5, 3);
    }
  };
  const base = d || 3;
  bay ??= { x: half + 4, d: 4 };
  { const a = settle(bay.x, pub ? Math.max(2.9, bay.d * 0.55) : bay.d + 1.6, 2.75, 1.05, 16); if (a) { ambulance(a.put(0, 0, Math.PI / 2), out); fence(a, 2.75, 1.05, 2.3, world); } }
  if (pub) {
    const g = settle(3.5, base + 6.5, 3.9, 1.1);
    if (g) {
      bed(g, 3.9, 1.1);
      g.box(t, -3, 3, 0.15, 1.5, -0.2, 0.2, 0x33363a);
      for (const x of [-3.1, 3.1]) g.box(t, x - 0.2, x + 0.2, 0.15, 1.65, -0.28, 0.28, white);
      g.box(t, -3.3, 3.3, 1.55, 1.75, -0.3, 0.3, white);
      g.sign(art, 'monument', -2.85, 2.85, 0.42, 1.48, 0.21);
      shrubs(g, 3.0, 0.68);
      // Flowers at both ends, garden lights shining up at the sign.
      for (const x of [-3.45, 3.45]) flowers(g, x, 0.1, 0.42);
      for (const x of [-1.8, 0, 1.8]) {
        g.box(t, x - 0.1, x + 0.1, 0.17, 0.42, 0.9, 1.0, 0x3a3d40);
        g.box(lamp, x - 0.08, x + 0.08, 0.24, 0.4, 0.88, 0.9, 0xffe9a8);
        g.box(lamp, x - 0.08, x + 0.08, 0.24, 0.4, 1.0, 1.015, 0xffe9a8);
      }
      fence(g, 3.3, 0.3, 1.7, world);
    }
  }
  const tw = settle(-half - 5, base + 5, pub ? 1.5 : 2.2, 1);
  if (tw) {
    const [w1, y1] = pub ? [0.76, 3.1] : [0.62, 4.0];
    bed(tw, pub ? 1.5 : 2.2, 1);
    tw.box(t, -w1 - 0.14, w1 + 0.14, 0.12, 0.5, -0.3, 0.3, GREY);
    tw.box(t, -w1 - 0.06, w1 + 0.06, 0.45, y1 + 0.05, -0.17, 0.17, 0xdadddd);
    tw.sign(art, pub ? 'totemPublic' : 'totemPrivate', -w1, w1, 0.5, y1, 0.18);
    tw.put(0, 0, Math.PI).sign(art, pub ? 'totemPublic' : 'totemPrivate', -w1, w1, 0.5, y1, 0.18);
    shrubs(tw, pub ? 1.0 : 1.8, 0.62, 0.65);
    if (pub) flowers(tw, 1.2, 0, 0.32);
    fence(tw, w1 + 0.1, 0.3, y1, world);
  }
  const fl = settle(pub ? half + 1.5 : -half - 1.5, base + 2.5, 0.4, 0.4);
  if (fl) {
    flagPole(fl, t);
    fence(fl, 0.2, 0.2, 8, world);
  }
  if (pub) for (const [key, x, z] of [['masuk', -half + 1, base + 8.5], ['keluar', half + 7, base + 6], ['parkir', half + 9, base + 3]] as const) {
    const s = settle(x, z, 0.45, 0.2, 9);
    if (!s) continue;
    const y = key === 'parkir' ? 1.9 : 0.75;
    s.tube(t, [0, 0, 0], [0, y + 0.1, 0], 0.045, 0xc9cccd, 8);
    s.box(t, -0.42, 0.42, y, y + 0.95, -0.03, 0.03, 0xf3f4f4);
    s.sign(art, key, -0.39, 0.39, y + 0.03, y + 0.92, 0.035);
    fence(s, 0.12, 0.12, y + 0.9, world);
  }
}

function fence(k: Kit, hx: number, hz: number, h: number, world: CollisionWorld): void {
  world.addPolygon([k.spot(-hx, -hz), k.spot(hx, -hz), k.spot(hx, hz), k.spot(-hx, hz)], h);
}

/** Glass wall in panes about `size` high behind a grid of thin bars. */
function curtain(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, look: Look, glass: ReturnType<Batches>, t: ReturnType<Batches>, size: number): void {
  if (y1 - y0 < 0.6) return;
  const n = Math.max(1, Math.round((x1 - x0) / 3.3)), m = Math.max(1, Math.round((y1 - y0) / size));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    k.panel(glass, x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, y0 + ((y1 - y0) * j) / m, y0 + ((y1 - y0) * (j + 1)) / m, z, shade(look.glass, 0.95 + ((i * 7 + j * 5) % 5) * 0.05), undefined, 4.05 + ((i * 3 + j) % 7) * 0.06);
  }
  const cols = n * 3;
  for (let i = 0; i <= cols; i++) { const x = x0 + ((x1 - x0) * i) / cols; k.box(t, x - 0.03, x + 0.03, y0, y1, z, z + 0.05, look.frame); }
  for (let j = 0; j <= m; j++) { const y = y0 + ((y1 - y0) * j) / m; k.box(t, x0, x1, y - 0.03, y + 0.03, z, z + 0.05, look.frame); }
}

/** A parked ambulance, nose along +z. */
function ambulance(k: Kit, out: Batches): void {
  const t = out('trim'), art = out('places'), glass = out('glass'), lamp = out('lamp');
  const white = 0xf5f6f6;
  // Cross-sections from tail to nose: where, how wide, bonnet or roof height, how far the sides lean in.
  const cut: Array<[number, number, number, number]> = [[-2.7, 0.9, 2.3, 0.1], [-2.62, 0.95, 2.4, 0.12], [0.75, 0.95, 2.42, 0.13], [1.0, 0.95, 2.36, 0.14], [1.85, 0.94, 1.36, 0.1], [2.45, 0.9, 1.12, 0.12], [2.68, 0.82, 0.92, 0.12]];
  const ring = ([z, w, h, lean]: (typeof cut)[number]): Array<[number, number, number]> => {
    const waist = Math.min(1.25, h * 0.8);
    return [[-w, 0.38, z], [w, 0.38, z], [w, waist, z], [w - lean, h - 0.1, z], [w - lean - 0.12, h, z], [-w + lean + 0.12, h, z], [-w + lean, h - 0.1, z], [-w, waist, z]];
  };
  t.loft(cut.map((c) => ring(c).map((p) => k.at(...p))), rgb(white));
  for (const [c, turn] of [[cut[0], true], [cut[6], false]] as const) {
    const r = ring(c).map((p) => k.at(...p));
    for (let i = 1; i < 7; i++) turn ? t.triangle(r[0], r[i + 1], r[i], rgb(white)) : t.triangle(r[0], r[i], r[i + 1], rgb(white));
  }
  // Windscreen, side windows, stripe, crosses.
  const dark = rgb(0x1f2a31);
  glass.quad(k.at(-0.8, 1.42, 1.83), k.at(0.8, 1.42, 1.83), k.at(0.7, 2.24, 1.13), k.at(-0.7, 2.24, 1.13), dark);
  for (const s of [-1, 1]) {
    const f = k.put(0, 0, (s * Math.PI) / 2); // facing out on this side; its x runs along the van
    const at = (z: number) => -s * z;
    const strip = (b: ReturnType<Batches>, z0: number, z1: number, y0: number, y1: number, col: number, o = 0.957) => f.panel(b, Math.min(at(z0), at(z1)), Math.max(at(z0), at(z1)), y0, y1, o, col);
    strip(t, -2.55, 2.3, 0.82, 1.02, 0xd3161d);
    strip(t, -2.55, 1.8, 0.72, 0.76, 0xd3161d);
    // The glass leans with the side.
    const lean = (z: number, y: number): [number, number, number] => f.at(at(z), y, 0.955 - (y - 1.25) * 0.115 + 0.006);
    const pane = (z0: number, z1: number, y0: number, y1: number, top = z1) => {
      const [a, b1, c] = s < 0 ? [z0, z1, top] : [z1, z0, top];
      if (s < 0) glass.quad(lean(a, y0), lean(b1, y0), lean(c, y1), lean(a, y1), dark);
      else glass.quad(lean(a, y0), lean(b1, y0), lean(b1, y1), lean(c, y1), dark);
    };
    pane(0.3, 1.62, 1.36, 2.12, 1.08);
    const x = at(-1.3);
    for (const [w, y0, y1] of [[0.075, 1.42, 1.9], [0.24, 1.585, 1.735]]) {
      const q = (u: number, y: number) => f.at(x + u, y, 0.962 - (y - 1.25) * 0.115);
      t.quad(q(-w, y0), q(w, y0), q(w, y1), q(-w, y1), rgb(0xd3161d));
    }
    strip(t, 0.2, 0.22, 0.45, 2.2, 0xa9adaf, 0.958);
    for (const z of [-1.75, 1.75]) {
      f.tube(t, [at(z), 0.36, 0.7], [at(z), 0.36, 0.965], 0.36, 0x191a1c, 16, 0.36, true);
      f.tube(t, [at(z), 0.36, 0.9], [at(z), 0.36, 0.975], 0.2, 0xb4b8ba, 12, 0.19, true);
    }
    k.box(t, s * 0.98 - 0.1, s * 0.98 + 0.1, 1.38, 1.62, 1.5, 1.58, 0x1d1f21);
    k.box(lamp, s * 0.62 - 0.17, s * 0.62 + 0.17, 0.78, 0.94, 2.62, 2.7, 0xe9eef0);
    k.box(lamp, s * 0.82 - 0.05, s * 0.82 + 0.05, 1.0, 1.5, -2.73, -2.69, 0xc4161c);
  }
  k.box(t, -0.88, 0.88, 0.36, 0.7, 2.6, 2.78, 0x3a3e41);
  k.box(t, -0.42, 0.42, 0.76, 0.92, 2.66, 2.71, 0x1d1f21);
  k.box(t, -0.9, 0.9, 0.34, 0.6, -2.8, -2.66, 0x3a3e41);
  k.box(t, -0.7, 0.7, 2.4, 2.47, 0.55, 0.85, 0x2b2e31);
  k.box(lamp, -0.68, -0.06, 2.46, 2.62, 0.58, 0.82, 0x2456d8);
  k.box(lamp, 0.06, 0.68, 2.46, 2.62, 0.58, 0.82, 0xe01a20);
  k.box(t, -0.46, 0.46, 2.36, 2.55, 0.86, 1.02, white);
  k.sign(art, 'ambulance', -0.44, 0.44, 2.37, 2.54, 1.026);
}

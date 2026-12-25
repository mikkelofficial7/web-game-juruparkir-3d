// Procedural Indonesian street vehicles: MPV, city car, SUV, pickup, angkot,
// box truck, scooter and underbone. Models face +Z, centred on the ground.

import * as THREE from 'three';
import type { VehicleDef } from '../game/GameConfig';
import { decal, flank, FRONT, REAR, type DecalKey } from './Brands';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import type { Materials } from './Materials';
import { tintGlow } from './SurfaceSkin';
import { skin } from './VehicleSkin';

type V3 = [number, number, number];
export interface VehicleParts {
  paint: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  glass: THREE.BufferGeometry | null;
  decals: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  lamp: THREE.BufferGeometry;
  wheel: THREE.BufferGeometry;
  wheels: V3[]; // x, y, z; front wheels first
  plates: Array<{ y: number; z: number; w: number; front: boolean }>;
  seat?: V3;
  /** Police light bar: the red and the blue half, flashed in turn. */
  beacon?: { red: THREE.BufferGeometry; blue: THREE.BufferGeometry };
}

const W: RGB = [1, 1, 1];
const BLACK = rgb(0x17181a);
const DARK = rgb(0x2a2c2f);
const GREY = rgb(0x6d7277);
const CHROME = rgb(0xc9ced1);
const GLASS = rgb(0x27333a);

interface CarShape {
  sill: number; // lower edge
  belt: number; // window line
  hoodY: number; // height at the leading edge of the bonnet
  hood: number; // fraction of length from nose to windscreen base
  wind: number; // windscreen run (fraction)
  rear: number; // rear glass run (fraction)
  tail: number; // fraction from the tail to the rear glass base
  roofIn: number; // tumblehome per side
  wheelR: number;
  roofEnd?: number; // cabin stops here (pickup), fraction from the tail
}

const SHAPES: Record<string, CarShape> = {
  mpv: { sill: 0.24, belt: 0.98, hoodY: 0.86, hood: 0.215, wind: 0.17, rear: 0.045, tail: 0.02, roofIn: 0.13, wheelR: 0.31 },
  hatch: { sill: 0.22, belt: 0.9, hoodY: 0.78, hood: 0.215, wind: 0.19, rear: 0.09, tail: 0.03, roofIn: 0.14, wheelR: 0.295 },
  suv: { sill: 0.31, belt: 1.08, hoodY: 0.98, hood: 0.25, wind: 0.14, rear: 0.05, tail: 0.02, roofIn: 0.12, wheelR: 0.36 },
  pickup: { sill: 0.3, belt: 1.05, hoodY: 0.9, hood: 0.13, wind: 0.13, rear: 0.03, tail: 0.02, roofIn: 0.1, wheelR: 0.31, roofEnd: 0.56 },
  van: { sill: 0.24, belt: 1.0, hoodY: 0.84, hood: 0.12, wind: 0.16, rear: 0.04, tail: 0.02, roofIn: 0.09, wheelR: 0.29 },
};

function car(d: VehicleDef, k: CarShape): VehicleParts {
  const paint = new MeshBatch(), trim = new MeshBatch(), glass = new MeshBatch(), tail = new MeshBatch(), lamp = new MeshBatch();
  const L = d.length, hw = d.width / 2 - 0.03, H = d.height;
  const zf = L / 2 - 0.02, zr = -L / 2 + 0.02;
  const rearAxle = -L / 2 + d.rearOverhang;
  const frontAxle = rearAxle + d.wheelbase;
  const cabinRear = k.roofEnd ? zr + L * k.roofEnd : zr + L * k.tail;
  const wsBase = zf - L * k.hood;

  // --- Body shell: stations along z; [z, half width, bottom, top] ----------
  const bedY = 0.72;
  const top = (z: number): number => {
    if (z >= wsBase) return k.belt + 0.02 - (k.belt + 0.02 - k.hoodY) * Math.pow((z - wsBase) / (zf - wsBase), 1.7);
    if (k.roofEnd && z < cabinRear) return bedY;
    return k.belt;
  };
  const zs: Array<[number, number, number]> = [[zr, 0.9, 0.1], [zr + 0.03, 0.96, 0.03], [zr + 0.14, 0.99, 0]];
  const inner = [rearAxle, cabinRear - 0.02, cabinRear + 0.02, (rearAxle + frontAxle) / 2, wsBase - 0.02, wsBase + 0.03, frontAxle, zf - 0.35].filter((z) => z > zr + 0.2 && z < zf - 0.3).sort((a, b) => a - b);
  for (const z of inner) zs.push([z, 1, 0]);
  zs.push([zf - 0.2, 0.975, 0.01], [zf - 0.07, 0.91, 0.05], [zf - 0.015, 0.83, 0.12], [zf, 0.74, 0.18]);
  const ring = (z: number, wf: number, lift: number): V3[] => {
    const w = hw * wf;
    const y0 = k.sill + lift;
    const y1 = top(z) - lift * 0.55;
    const waist = y0 + (y1 - y0) * 0.55;
    const pts: Array<[number, number]> = [[w * 0.86, y0], [w * 0.97, y0 + 0.05], [w, waist - 0.12], [w * 0.982, waist - 0.02], [w * 0.999, waist + 0.045], [w * 0.985, waist + 0.075], [w * 0.962, y1 - 0.05], [w * 0.9, y1 - 0.012], [w * 0.55, y1 + (z > wsBase ? 0.02 : 0)]];
    return [...pts.map(([x, y]) => [x, y, z] as V3), ...pts.slice().reverse().map(([x, y]) => [-x, y, z] as V3)];
  };
  const rings = zs.map(([z, w, l]) => ring(z, w, l));
  paint.loft(rings, W);
  // Flat nose, tail and floor.
  const cap = (r: V3[], front: boolean) => {
    const c: V3 = [0, (k.sill + top(r[0][2])) / 2, r[0][2]];
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      front ? paint.triangle(c, a, b, W) : paint.triangle(c, b, a, W);
    }
  };
  cap(rings[0], false);
  cap(rings[rings.length - 1], true);
  trim.box(0, k.sill - 0.02, (zf + zr) / 2, hw * 1.75, 0.1, L - 0.3, BLACK, 0, { bottom: true });

  // --- Cabin -----------------------------------------------------------
  const beltY = k.belt - 0.015;
  const roofY = H - 0.035;
  const wb = hw * 0.925;
  const wt = hw - k.roofIn;
  const tf = wsBase - L * k.wind;
  const tr = cabinRear + L * k.rear;
  const B = (x: number, z: number): V3 => [x, beltY, z];
  const T = (x: number, z: number): V3 => [x, roofY, z];
  const fb = wsBase + 0.03, rb = cabinRear;
  glass.quad(B(-wb * 0.97, fb), B(wb * 0.97, fb), T(wt, tf), T(-wt, tf), GLASS);
  // Tailgate: painted frame with the rear window set into it, wiper and washer.
  const rq = [B(wb * 0.97, rb), B(-wb * 0.97, rb), T(-wt, tr), T(wt, tr)];
  paint.quad(rq[0], rq[1], rq[2], rq[3], W);
  const inset = (u: number, v: number, out: number): V3 => {
    const p = [0, 1, 2].map((q) => lerp1(lerp1(rq[1][q], rq[0][q], u), lerp1(rq[2][q], rq[3][q], u), v));
    return [p[0], p[1], p[2] - out];
  };
  trim.quad(inset(0.93, 0.1, 0.006), inset(0.07, 0.1, 0.006), inset(0.07, 0.93, 0.006), inset(0.93, 0.93, 0.006), BLACK);
  glass.quad(inset(0.91, 0.13, 0.01), inset(0.09, 0.13, 0.01), inset(0.09, 0.9, 0.01), inset(0.91, 0.9, 0.01), GLASS);
  trim.tube(inset(0.5, 0.1, 0.02), inset(0.28, 0.42, 0.022), 0.008, 0.006, 4, BLACK);
  glass.quad(B(wb, fb), B(wb, rb), T(wt, tr), T(wt, tf), GLASS);
  glass.quad(B(-wb, rb), B(-wb, fb), T(-wt, tf), T(-wt, tr), GLASS);
  // Roof: gently crowned loft with soft edges.
  const roofRing = (z: number, s: number, y: number): V3[] => {
    const w = (wt + 0.02) * s;
    const p: Array<[number, number]> = [[w * 0.9, y - 0.05], [w, y - 0.02], [w * 0.95, y + 0.012], [w * 0.55, y + 0.032]];
    return [...p.map(([x, yy]) => [x, yy, z] as V3), ...p.slice().reverse().map(([x, yy]) => [-x, yy, z] as V3)];
  };
  const rr = [roofRing(tr - 0.05, 0.94, roofY - 0.025), roofRing(tr + 0.05, 1, roofY), roofRing((tr + tf) / 2, 1.005, roofY + 0.008), roofRing(tf - 0.06, 1, roofY), roofRing(tf + 0.03, 0.95, roofY - 0.025)];
  paint.loft(rr, W);
  // Pillars.
  const pil = (x: number, z0: number, z1: number, w: number, col: RGB, b = paint) => {
    const s = Math.sign(x);
    const o = 0.008 * s;
    const a = B(s * wb + o, z0 - w / 2), c = B(s * wb + o, z0 + w / 2), e = T(s * wt + o, z1 + w * 0.42), f = T(s * wt + o, z1 - w * 0.42);
    s > 0 ? b.quad(c, a, f, e, col) : b.quad(a, c, e, f, col);
  };
  for (const s of [-1, 1]) {
    paint.tube([s * wb * 0.975, beltY, fb], [s * wt, roofY - 0.01, tf], 0.036, 0.034, 6, W);
    paint.tube([s * wb * 0.975, beltY, rb], [s * wt, roofY - 0.01, tr], 0.04, 0.04, 6, W);
    const midB = k.roofEnd ? null : lerp1(rb, fb, 0.56);
    if (midB !== null) {
      pil(s, midB, lerp1(tr, tf, 0.56), 0.085, BLACK, trim);
      const q = lerp1(rb, fb, d.style === 'hatch' ? 0.14 : 0.24);
      pil(s, q, lerp1(tr, tf, d.style === 'hatch' ? 0.14 : 0.24), d.style === 'hatch' ? 0.42 : 0.1, d.style === 'hatch' ? W : BLACK, d.style === 'hatch' ? paint : trim);
    }
    trim.box(s * (wb + 0.012), beltY + 0.012, (fb + rb) / 2, 0.02, 0.022, fb - rb - 0.1, d.style === 'mpv' || d.style === 'suv' ? CHROME : BLACK);
    // Door shut lines, handles, mirrors, sill trim.
    const doors = k.roofEnd ? [wsBase - 0.12, cabinRear + 0.12] : [wsBase - 0.1, lerp1(rb, fb, 0.56), Math.max(rearAxle + k.wheelR + 0.12, lerp1(rb, fb, 0.24))];
    for (const z of doors) trim.box(s * (hw + 0.001), (k.sill + k.belt) / 2 + 0.06, z, 0.012, k.belt - k.sill - 0.16, 0.012, BLACK);
    for (const z of doors.slice(1)) trim.box(s * (hw + 0.012), k.belt - 0.17, z + 0.14, 0.03, 0.03, 0.15, d.style === 'mpv' ? CHROME : DARK);
    paint.box(s * (hw + 0.075), k.belt + 0.06, wsBase - L * k.wind * 0.32, 0.17, 0.12, 0.08, W, 0, { bottom: true });
    trim.box(s * (hw + 0.075), k.belt + 0.06, wsBase - L * k.wind * 0.32 - 0.045, 0.14, 0.09, 0.01, GREY);
    trim.box(s * (hw - 0.01), k.sill + 0.03, (rearAxle + frontAxle) / 2, 0.05, 0.1, d.wheelbase - k.wheelR * 2.3, d.style === 'suv' ? DARK : BLACK);
    // Wheel arches.
    for (const z of [rearAxle, frontAxle]) {
      // Opening painted on the flank, cut off level with the sill.
      const x = s * (hw + 0.003), n = 20, rad = k.wheelR + 0.06;
      const pt = (i: number): V3 => {
        const a = (i / n) * Math.PI * 2;
        return [x, Math.max(k.sill - 0.06, k.wheelR + Math.sin(a) * rad), z + Math.cos(a) * rad];
      };
      for (let i = 0; i < n; i++) s > 0 ? trim.triangle([x, k.wheelR, z], pt(i + 1), pt(i), BLACK) : trim.triangle([x, k.wheelR, z], pt(i), pt(i + 1), BLACK);
    }
  }

  // --- Face and tail ----------------------------------------------------
  const face = zf - 0.03;
  const hy = k.hoodY - 0.14;
  const wide = (y: number, w: number, h: number, d: number, c: RGB, o = 0) => trim.box(0, y, face + o, w, h, d, c);
  wide(k.sill + 0.12, hw * 1.45, 0.2, 0.1, BLACK, -0.01); // lower intake
  if (d.style === 'mpv') {
    // Broad trapezoid grille with two bright bars.
    wide(hy, hw * 1.12, 0.17, 0.09, BLACK, -0.005);
    wide(hy + 0.05, hw * 1.18, 0.026, 0.014, CHROME, 0.044);
    wide(hy - 0.035, hw * 1.04, 0.022, 0.014, CHROME, 0.044);
    for (const q of [-1, 1]) trim.box(q * hw * 0.72, k.sill + 0.16, face + 0.02, 0.035, 0.17, 0.06, CHROME);
  } else if (d.style === 'hatch') {
    // Slim mask with one thick wing between the lamps.
    wide(hy, hw * 1.2, 0.12, 0.09, BLACK, -0.005);
    wide(hy + 0.045, hw * 1.28, 0.04, 0.016, CHROME, 0.044);
    for (const q of [-1, 1]) trim.box(q * hw * 0.74, k.sill + 0.13, face + 0.0, 0.2, 0.16, 0.08, BLACK);
  } else if (d.style === 'suv') {
    // Upright framed grille, dark lower bumper and skid plate.
    wide(hy - 0.02, hw * 1.04, 0.25, 0.085, CHROME, -0.008);
    wide(hy - 0.02, hw * 0.96, 0.2, 0.095, BLACK, -0.004);
    for (const y of [-0.07, 0, 0.06]) wide(hy - 0.02 + y, hw * 0.94, 0.012, 0.012, GREY, 0.046);
    wide(k.sill + 0.1, hw * 1.7, 0.16, 0.09, DARK, -0.004);
    wide(k.sill + 0.02, hw * 0.9, 0.07, 0.1, rgb(0xc3c7c9), 0.0);
  } else {
    // Plain commercial face: a dark slot in painted metal.
    wide(hy + 0.01, hw * 0.92, 0.075, 0.09, BLACK, -0.005);
  }
  trim.ball(0, hy + (d.style === 'suv' ? -0.02 : 0.01), face + 0.05, 0.062, 0.042, 0.014, CHROME, 14, 8);
  for (const s of [-1, 1]) {
    lamp.ball(s * hw * 0.73, hy + 0.02, face - 0.09, 0.17, 0.075, 0.13, [1, 0.98, 0.92], 12, 8);
    lamp.ball(s * hw * 0.72, k.sill + 0.15, face - 0.01, 0.045, 0.045, 0.05, [1, 0.95, 0.8], 8, 6);
    const ty = k.roofEnd ? 0.6 : k.belt - 0.13;
    tail.box(s * hw * 0.84, ty, zr + 0.045, 0.15, k.roofEnd ? 0.13 : 0.26, 0.1, W);
    if (d.style === 'mpv') tail.box(s * hw * 0.6, ty + 0.075, zr + 0.022, 0.24, 0.07, 0.05, W);
    if (d.style === 'hatch') tail.box(s * hw * 0.66, ty - 0.08, zr + 0.022, 0.18, 0.06, 0.05, W);
    lamp.box(s * hw * 0.84, ty - (k.roofEnd ? 0.085 : 0.16), zr + 0.045, 0.14, 0.05, 0.095, rgb(0xe6a35a));
  }
  trim.box(0, k.sill + 0.08, zr + 0.03, hw * 1.5, 0.12, 0.08, DARK);
  // Rear wiper line / tailgate gap.
  if (!k.roofEnd) trim.box(0, k.belt - 0.03, zr + 0.012, hw * 1.55, 0.012, 0.03, BLACK);

  if (d.style === 'suv') {
    for (const s of [-1, 1]) trim.tube([s * (wt - 0.06), roofY + 0.07, tr + 0.15], [s * (wt - 0.06), roofY + 0.07, tf - 0.15], 0.018, 0.018, 6, CHROME);
    // Tailgate-mounted spare wheel, the regional SUV signature.
    trim.tube([0, 0.83, zr - 0.0], [0, 0.83, zr + 0.12], 0.3, 0.3, 20, BLACK, true);
    paint.tube([0, 0.83, zr - 0.012], [0, 0.83, zr + 0.02], 0.2, 0.2, 18, W, true);
  }
  if (d.style === 'pickup') {
    // Cargo bed with load.
    const z0 = zr + 0.05, z1 = cabinRear - 0.06;
    const zm = (z0 + z1) / 2, len = z1 - z0;
    for (const s of [-1, 1]) paint.box(s * (hw - 0.03), bedY + 0.17, zm, 0.05, 0.36, len, W);
    paint.box(0, bedY + 0.17, z0, hw * 2 - 0.02, 0.36, 0.05, W);
    paint.box(0, bedY + 0.17, z1, hw * 2 - 0.02, 0.36, 0.05, W);
    trim.box(0, bedY + 0.02, zm, hw * 1.9, 0.04, len, DARK);
    const crate = [0xb58a55, 0x9c7443, 0x5f7f96].map(rgb);
    for (let i = 0; i < 6; i++) trim.box(-hw * 0.5 + (i % 2) * hw, bedY + 0.2 + (i > 3 ? 0.3 : 0), z0 + 0.45 + Math.floor((i % 4) / 2) * 0.62, 0.62, 0.32, 0.5, crate[i % 3], i * 0.04);
    trim.box(0, H - 0.25, z1 + 0.03, hw * 1.6, 0.04, 0.04, DARK);
  }
  // --- Badges and liveries -----------------------------------------------
  const decals = new MeshBatch();
  const [maker, model] = ({ mpv: ['toyoda', 'avanca'], hatch: ['hondo', 'bria'], suv: ['toyoda', 'rusk'], pickup: ['suzuka', 'carri'], van: ['suzuka', 'carri'] } as Record<string, [DecalKey, DecalKey]>)[d.style];
  const by = k.roofEnd ? bedY + 0.17 : k.belt - 0.2;
  const bz = zr - (k.roofEnd ? 0.012 : 0.012);
  decal(decals, maker, [hw * 0.42, by, bz], REAR, 0.36);
  decal(decals, model, [-hw * 0.42, by, bz], REAR, 0.36);
  if (d.livery === 'taxi') {
    trim.box(0, roofY + 0.12, (tr + tf) / 2 + 0.3, 0.62, 0.17, 0.16, [0.95, 0.96, 0.97]);
    decal(decals, 'taxiSign', [0, roofY + 0.12, (tr + tf) / 2 + 0.384], FRONT, 0.56, 0.14);
    decal(decals, 'taxiSign', [0, roofY + 0.12, (tr + tf) / 2 + 0.216], REAR, 0.56, 0.14);
    for (const s of [-1, 1]) {
      decal(decals, 'taxi', [s * (hw + 0.014), 0.66, 0.42], flank(s), 0.95);
      decal(decals, 'bluLogo', [s * (hw + 0.014), 0.66, -0.52], flank(s), 0.85);
    }
  }
  let beacon: VehicleParts['beacon'];
  if (d.livery === 'police') {
    // Patrol car: dark blue band along the sides, POLISI on the doors, light bar on the roof.
    for (const s of [-1, 1]) {
      trim.box(s * (hw + 0.004), 0.66, 0, 0.012, 0.16, L * 0.9, rgb(0x0d2a6b));
      decal(decals, 'polisiW', [s * (hw + 0.014), 0.66, 0.1], flank(s), 0.8, 0.13);
      decal(decals, 'polisi', [s * (hw + 0.014), 0.88, -0.35], flank(s), 0.7);
    }
    decal(decals, 'polisi', [0, k.hoodY + 0.02, zf - 0.03], FRONT, 0.6);
    const by = roofY + 0.05, bz = (tr + tf) / 2;
    trim.box(0, by, bz, 1.1, 0.06, 0.26, DARK);
    const red = new MeshBatch(), blue = new MeshBatch();
    red.box(-0.3, by + 0.08, bz, 0.48, 0.1, 0.22, W);
    blue.box(0.3, by + 0.08, bz, 0.48, 0.1, 0.22, W);
    beacon = { red: red.build(), blue: blue.build() };
  }
  if (d.livery === 'army') {
    // Army jeep: matt olive, bull bar, spare wheel, TNI AD on the doors and the bonnet.
    for (const s of [-1, 1]) decal(decals, 'tni', [s * (hw + 0.014), 0.8, 0.2], flank(s), 0.7);
    decal(decals, 'tni', [0, k.hoodY + 0.02, zf - 0.03], FRONT, 0.55);
    trim.box(0, 0.55, zf + 0.06, hw * 1.7, 0.06, 0.06, DARK);
    for (const s of [-1, 1]) trim.box(s * hw * 0.6, 0.62, zf + 0.06, 0.06, 0.4, 0.06, DARK);
    trim.tube([0, 0.75, zr - 0.02], [0, 0.75, zr - 0.24], 0.33, 0.33, 14, BLACK, true);
  }
  if (d.style === 'van') {
    // Angkot: white waistband with lettering, route board, open side door.
    for (const s of [-1, 1]) {
      trim.box(s * (hw + 0.002), 0.72, -0.1, 0.012, 0.2, L * 0.86, rgb(0xf4f5f3));
      decal(decals, 'jeklingko', [s * (hw + 0.012), 0.72, s > 0 ? -1.05 : 0], flank(s), 0.78);
    }
    trim.box(0, roofY - 0.03, tf + 0.07, 0.84, 0.17, 0.04, rgb(0xf3f1e8));
    decal(decals, 'route', [0, roofY - 0.03, tf + 0.094], FRONT, 0.82, 0.17);
    decal(decals, 'mikrolet', [0, k.belt + 0.32, cabinRear - 0.01], REAR, 0.8);
    trim.box(hw + 0.0, 0.78, -0.15, 0.012, 1.15, 0.72, BLACK);
  }
  const plateY = k.sill + 0.17;
  return {
    beacon,
    paint: paint.build(), trim: trim.build(), glass: glass.build(), decals: decals.build(), tail: tail.build(), lamp: lamp.build(),
    wheel: carWheel(k.wheelR, 0.19),
    wheels: [[hw - 0.065, k.wheelR, frontAxle], [-hw + 0.065, k.wheelR, frontAxle], [hw - 0.065, k.wheelR, rearAxle], [-hw + 0.065, k.wheelR, rearAxle]],
    plates: [{ y: plateY, z: zf + 0.035, w: 0.42, front: true }, { y: k.roofEnd ? plateY + 0.02 : plateY + 0.16, z: zr - 0.015, w: 0.42, front: false }],
  };
}

const lerp1 = (a: number, b: number, t: number) => a + (b - a) * t;

/** Wheel centred at the origin, axle along x, symmetrical on both faces. */
function carWheel(r: number, w: number): THREE.BufferGeometry {
  const b = new MeshBatch();
  const seg = 24;
  const prof: Array<[number, number, RGB]> = [[r * 0.66, -w / 2, BLACK], [r * 0.93, -w / 2, BLACK], [r, -w * 0.36, rgb(0x232426)], [r, w * 0.36, rgb(0x232426)], [r * 0.93, w / 2, BLACK], [r * 0.66, w / 2, BLACK]];
  b.loft(prof.map(([rr, x]) => Array.from({ length: seg }, (_, i) => {
    const t = (i / seg) * Math.PI * 2;
    return [x, Math.cos(t) * rr, Math.sin(t) * rr] as V3;
  })), (i) => prof[i][2], true);
  const rim = rgb(0xb9bec2);
  for (const s of [-1, 1]) {
    const x = (s * w) / 2;
    b.tube([x - s * 0.024, 0, 0], [x - s * 0.02, 0, 0], r * 0.68, r * 0.68, 20, rgb(0x33363a), true);
    b.tube([x - s * 0.05, 0, 0], [x + s * 0.004, 0, 0], r * 0.17, r * 0.14, 12, rim, true);
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2;
      const c = Math.cos(t), q = Math.sin(t), h = r * 0.075;
      const p = (rad: number, side: number): V3 => [x - s * (rad > 0.4 * r ? 0.012 : 0.004), c * rad - q * side, q * rad + c * side];
      const a = p(r * 0.1, -h), e = p(r * 0.1, h), f = p(r * 0.67, h * 1.3), g = p(r * 0.67, -h * 1.3);
      s > 0 ? b.quad(g, f, e, a, rim) : b.quad(a, e, f, g, rim);
      s > 0 ? b.quad(a, e, f, g, shade(rim, 0.6)) : b.quad(g, f, e, a, shade(rim, 0.6));
    }
  }
  return b.build();
}

function truck(d: VehicleDef): VehicleParts {
  const paint = new MeshBatch(), trim = new MeshBatch(), glass = new MeshBatch(), tail = new MeshBatch(), lamp = new MeshBatch();
  const L = d.length, hw = d.width / 2;
  const zf = L / 2, zr = -L / 2;
  const r = 0.4;
  const rear = zr + d.rearOverhang, front = rear + d.wheelbase;
  const cab0 = zf - 1.55;
  const cw = hw - 0.08;
  // Cab-over.
  const sec = (z: number, w: number, y0: number, y1: number): V3[] => {
    const p: Array<[number, number]> = [[w * 0.96, y0], [w, y0 + 0.08], [w, 1.25], [w * 0.95, y1 - 0.1], [w * 0.86, y1]];
    return [...p.map(([x, y]) => [x, y, z] as V3), ...p.slice().reverse().map(([x, y]) => [-x, y, z] as V3)];
  };
  const rs = [sec(cab0, cw, 0.5, 2.1), sec(zf - 0.45, cw, 0.5, 2.12), sec(zf - 0.12, cw * 0.98, 0.5, 1.9), sec(zf - 0.02, cw * 0.95, 0.52, 1.25)];
  paint.loft(rs, W);
  for (const [q, f] of [[rs[0], false], [rs[3], true]] as const) {
    const c: V3 = [0, 0.9, q[0][2]];
    q.forEach((a, i) => (f ? paint.triangle(c, a, q[(i + 1) % q.length], W) : paint.triangle(c, q[(i + 1) % q.length], a, W)));
  }
  glass.quad([-cw * 0.88, 1.3, zf - 0.005], [cw * 0.88, 1.3, zf - 0.005], [cw * 0.84, 1.88, zf - 0.095], [-cw * 0.84, 1.88, zf - 0.095], GLASS);
  for (const s of [-1, 1]) {
    const x = s * (cw + 0.006);
    const q: V3[] = [[x, 1.27, cab0 + 0.35], [x, 1.27, zf - 0.22], [x * 0.965, 1.86, zf - 0.4], [x * 0.965, 1.86, cab0 + 0.35]];
    s > 0 ? glass.quad(q[1], q[0], q[3], q[2], GLASS) : glass.quad(q[0], q[1], q[2], q[3], GLASS);
    trim.box(s * (cw + 0.12), 1.55, zf - 0.12, 0.1, 0.36, 0.06, BLACK, 0, { bottom: true });
    lamp.box(s * cw * 0.72, 0.82, zf - 0.02, 0.3, 0.17, 0.06, [1, 0.98, 0.9]);
    tail.box(s * 0.75, 0.68, zr + 0.03, 0.26, 0.12, 0.06, W);
  }
  trim.box(0, 0.6, zf - 0.03, cw * 1.95, 0.22, 0.12, DARK, 0, { bottom: true });
  trim.box(0, 0.98, zf + 0.0, cw * 1.1, 0.1, 0.02, BLACK);
  // Chassis and aluminium box.
  trim.box(0, 0.55, (zr + cab0) / 2, 0.8, 0.18, cab0 - zr, BLACK, 0, { bottom: true });
  const bl = cab0 - 0.1 - zr;
  const zm = zr + bl / 2;
  const army = d.livery === 'army';
  const decals = new MeshBatch();
  if (army) {
    // Troop carrier: olive canvas over hoops, open at the back, bench seats inside.
    const tarp = rgb(0x56603c);
    trim.box(0, 0.86, zm, hw * 2 - 0.02, 0.28, bl, shade(tarp, 0.85), 0, { bottom: true });
    trim.box(0, 1.85, zm, hw * 2 - 0.06, 0.06, bl, tarp);
    for (const s of [-1, 1]) trim.box(s * (hw - 0.04), 1.43, zm, 0.04, 0.86, bl, tarp);
    trim.box(0, 1.43, cab0 - 0.13, hw * 2 - 0.06, 0.86, 0.04, tarp);
    for (let i = 0; i <= 4; i++) trim.box(0, 1.89, zr + 0.1 + (i * (bl - 0.2)) / 4, hw * 2, 0.05, 0.05, shade(tarp, 0.7));
    for (const s of [-1, 1]) trim.box(s * (hw - 0.32), 1.08, zm, 0.36, 0.06, bl - 0.3, rgb(0x3c3a30));
    for (const s of [-1, 1]) decal(decals, 'tni', [s * (hw + 0.004), 1.08, cab0 + 0.55], flank(s), 0.7);
  } else {
    trim.box(0, 0.72 + 0.93, zm, hw * 2 - 0.02, 1.86, bl, d.livery === 'jnd' ? rgb(0xe1001a) : rgb(0xf0f1f0), 0, { bottom: true });
    const box: DecalKey = d.livery === 'jnd' ? 'jnd' : 'indomerat';
    for (const s of [-1, 1]) decal(decals, box, [s * (hw + 0.004), 1.68, zm], flank(s), bl * 0.88, box === 'jnd' ? bl * 0.22 : 1.1);
    for (const s of [-1, 1]) decal(decals, box, [s * hw * 0.48, 1.85, zr - 0.012], REAR, hw * 0.86);
  }
  decal(decals, 'mitsubisi', [0, 1.13, zf + 0.012], FRONT, 0.62);
  if (!army) {
    for (const [y, zz] of [[0.74, 0], [2.57, 0]]) trim.box(0, y, zm + zz, hw * 2 + 0.02, 0.07, bl + 0.02, GREY);
    trim.box(0, 1.65, zr - 0.006, 0.03, 1.75, 0.02, GREY);
  }
  trim.box(0, 0.45, zr + 0.06, hw * 1.7, 0.1, 0.08, rgb(0xc9b13a));
  return {
    paint: paint.build(), trim: trim.build(), glass: glass.build(), decals: decals.build(), tail: tail.build(), lamp: lamp.build(), wheel: carWheel(r, 0.24),
    wheels: [[hw - 0.2, r, front], [-hw + 0.2, r, front], [hw - 0.2, r, rear], [-hw + 0.2, r, rear]],
    plates: [{ y: 0.6, z: zf + 0.04, w: 0.42, front: true }, { y: 0.6, z: zr - 0.02, w: 0.42, front: false }],
  };
}

function bikeWheel(r: number): MeshBatch {
  const b = new MeshBatch();
  const seg = MeshBatch.lod < 1 ? 9 : 20, w = 0.045;
  const prof: Array<[number, number]> = [[r * 0.8, -w * 0.7], [r * 0.93, -w], [r, 0], [r * 0.93, w], [r * 0.8, w * 0.7], [r * 0.76, 0], [r * 0.8, -w * 0.7]];
  b.loft(prof.map(([rr, x]) => Array.from({ length: seg }, (_, i) => [x, Math.cos((i / seg) * Math.PI * 2) * rr, Math.sin((i / seg) * Math.PI * 2) * rr] as V3)), rgb(0x1b1c1e));
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    b.tube([0, 0, 0], [0, Math.cos(t) * r * 0.79, Math.sin(t) * r * 0.79], 0.017, 0.012, 5, rgb(0x9a9fa3));
  }
  b.tube([-0.05, 0, 0], [0.05, 0, 0], 0.045, 0.045, 10, GREY, true);
  b.tube([0.028, 0, 0], [0.034, 0, 0], r * 0.4, r * 0.4, 16, CHROME, true);
  return b;
}

/** A parked motorbike as one prop: painted body and everything else. */
export function parkedBike(def: VehicleDef, color: number, body: MeshBatch, rest: MeshBatch, decals: MeshBatch): void {
  const p = bikeBatches(def);
  body.append(p.paint, [0, 0, 0], rgb(color));
  rest.append(p.trim);
  rest.append(p.tail, [0, 0, 0], rgb(0x9a1a16));
  rest.append(p.lamp);
  decals.append(p.decals);
  for (const w of p.wheels) rest.append(p.wheel, w);
}

function motorbike(d: VehicleDef): VehicleParts {
  const p = bikeBatches(d);
  return { ...p, paint: p.paint.build(), trim: p.trim.build(), glass: null, decals: p.decals.build(), tail: p.tail.build(), lamp: p.lamp.build(), wheel: p.wheel.build() };
}

function bikeBatches(d: VehicleDef) {
  const paint = new MeshBatch(), trim = new MeshBatch(), tail = new MeshBatch(), lamp = new MeshBatch();
  const scooter = d.style === 'scooter';
  const r = scooter ? 0.255 : 0.285;
  const rear = -d.length / 2 + d.rearOverhang, front = rear + d.wheelbase;
  // Loft along z: [z, half width, y bottom, y top]
  const hull = (b: MeshBatch, st: Array<[number, number, number, number]>, col: RGB) => {
    const n = MeshBatch.lod < 1 ? 6 : 12;
    const rs = st.map(([z, w, y0, y1]) => Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2 - Math.PI / 2;
      const c = Math.cos(t), s = Math.sin(t);
      return [Math.sign(c) * Math.pow(Math.abs(c), 0.7) * w, (y0 + y1) / 2 + Math.sign(s) * Math.pow(Math.abs(s), 0.75) * ((y1 - y0) / 2), z] as V3;
    }));
    b.loft(rs, col);
    [[rs[0], false], [rs[rs.length - 1], true]].forEach(([q, f]) => {
      const p = q as V3[];
      const c: V3 = [0, p.reduce((s, v) => s + v[1], 0) / n, p[0][2]];
      p.forEach((a, i) => (f ? b.triangle(c, a, p[(i + 1) % n], col) : b.triangle(c, p[(i + 1) % n], a, col)));
    });
  };
  const steerTop: V3 = [0, 0.94, front - 0.27];
  for (const s of [-1, 1]) trim.tube([s * 0.075, r, front], [s * 0.05, 0.72, front - 0.17], 0.02, 0.024, 7, GREY);
  hull(paint, [[front - 0.2, 0.03, r + 0.2, r + 0.24], [front - 0.08, 0.07, r + 0.23, r + 0.31], [front + 0.06, 0.07, r + 0.2, r + 0.3], [front + 0.2, 0.05, r + 0.1, r + 0.17]], W); // front mudguard
  if (scooter) {
    // Apron, floorboard, body with seat.
    hull(paint, [[front - 0.42, 0.17, 0.34, 0.78], [front - 0.33, 0.2, 0.36, 0.92], [front - 0.22, 0.17, 0.5, 0.96], [front - 0.13, 0.08, 0.62, 0.9]], W);
    hull(trim, [[rear + 0.36, 0.13, 0.27, 0.34], [front - 0.36, 0.15, 0.27, 0.35]], DARK);
    hull(paint, [[rear - 0.27, 0.05, 0.66, 0.74], [rear - 0.12, 0.12, 0.52, 0.76], [rear + 0.12, 0.15, 0.42, 0.75], [rear + 0.36, 0.13, 0.3, 0.72], [rear + 0.44, 0.1, 0.32, 0.66]], W);
  } else {
    // Underbone: leg shields around a sloping spine.
    hull(paint, [[rear + 0.42, 0.06, 0.5, 0.64], [front - 0.42, 0.09, 0.5, 0.76], [front - 0.28, 0.17, 0.42, 0.92], [front - 0.17, 0.13, 0.5, 0.9]], W);
    hull(paint, [[rear - 0.27, 0.04, 0.68, 0.76], [rear - 0.1, 0.1, 0.58, 0.77], [rear + 0.2, 0.12, 0.5, 0.75], [rear + 0.45, 0.09, 0.48, 0.7]], W);
    hull(trim, [[rear + 0.34, 0.1, 0.26, 0.46], [rear + 0.62, 0.12, 0.24, 0.48]], GREY);
    hull(paint, [[rear - 0.22, 0.05, r + 0.22, r + 0.3], [rear, 0.075, r + 0.27, r + 0.33], [rear + 0.2, 0.06, r + 0.2, r + 0.27]], W);
  }
  hull(trim, [[rear - 0.26, 0.09, 0.75, 0.81], [rear, 0.135, 0.74, 0.84], [rear + 0.22, 0.14, 0.73, 0.82], [rear + 0.46, 0.08, 0.7, 0.77]], BLACK); // seat
  hull(trim, [[rear - 0.05, 0.05, r - 0.06, r + 0.09], [rear + 0.4, 0.08, r - 0.07, r + 0.12]], DARK); // engine and swing arm
  trim.tube([-0.15, r + 0.02, rear - 0.24], [-0.13, r - 0.04, rear + 0.22], 0.05, 0.034, 10, GREY, true); // exhaust
  for (const s of [-1, 1]) {
    trim.tube([s * 0.13, 0.78, rear - 0.12], [s * 0.1, 0.82, rear - 0.32], 0.012, 0.012, 5, GREY);
    trim.tube([s * 0.1, r, rear], [s * 0.1, 0.6, rear + 0.02], 0.026, 0.026, 7, rgb(0xb23b32));
    // Handlebar, grips, mirrors, indicators.
    trim.tube([0, steerTop[1] + 0.03, steerTop[2]], [s * 0.31, steerTop[1] + 0.07, steerTop[2] - 0.08], 0.012, 0.012, 6, DARK);
    trim.tube([s * 0.21, steerTop[1] + 0.056, steerTop[2] - 0.054], [s * 0.33, steerTop[1] + 0.073, steerTop[2] - 0.086], 0.019, 0.019, 7, BLACK, true);
    trim.tube([s * 0.2, steerTop[1] + 0.05, steerTop[2] - 0.05], [s * 0.25, steerTop[1] + 0.2, steerTop[2] - 0.02], 0.006, 0.006, 4, BLACK);
    trim.ball(s * 0.26, steerTop[1] + 0.22, steerTop[2] - 0.02, 0.05, 0.035, 0.012, BLACK, 9, 6);
    lamp.ball(s * 0.14, 0.72, front - 0.17, 0.03, 0.02, 0.03, rgb(0xe8953a), 7, 5);
  }
  hull(paint, [[steerTop[2] - 0.08, 0.1, steerTop[1] - 0.02, steerTop[1] + 0.07], [steerTop[2] + 0.02, 0.13, steerTop[1] - 0.05, steerTop[1] + 0.08], [steerTop[2] + 0.09, 0.07, steerTop[1] - 0.03, steerTop[1] + 0.04]], W);
  lamp.ball(0, steerTop[1] + 0.005, steerTop[2] + 0.08, 0.075, 0.045, 0.04, [1, 0.98, 0.92], 10, 7);
  tail.ball(0, 0.7, rear - 0.27, 0.07, 0.035, 0.035, W, 9, 6);
  trim.box(0, 0.48, rear - 0.26, 0.03, 0.26, 0.05, BLACK, 0);
  const decals = new MeshBatch();
  for (const s of [-1, 1]) {
    if (scooter) decal(decals, 'beit', [s * 0.162, 0.6, rear + 0.13], flank(s), 0.34);
    else decal(decals, 'supri', [s * 0.13, 0.63, rear + 0.2], flank(s), 0.34);
  }
  // Side stand.
  trim.tube([0.1, 0.28, rear + 0.5], [0.24, 0.01, rear + 0.44], 0.011, 0.011, 5, GREY);
  let beacon: VehicleParts['beacon'];
  if (d.livery === 'police') {
    // Patrol bike: a rear rack with a box and a pair of lamps on a short mast.
    trim.box(0, 0.86, rear - 0.12, 0.36, 0.3, 0.34, rgb(0xf3f4f3));
    trim.box(0, 0.86, rear - 0.12, 0.37, 0.07, 0.35, rgb(0x0d2a6b));
    trim.tube([0, 1.0, rear - 0.24], [0, 1.32, rear - 0.24], 0.012, 0.012, 5, DARK);
    const red = new MeshBatch(), blue = new MeshBatch();
    red.box(-0.05, 1.35, rear - 0.24, 0.08, 0.06, 0.06, W);
    blue.box(0.05, 1.35, rear - 0.24, 0.08, 0.06, 0.06, W);
    beacon = { red: red.build(), blue: blue.build() };
  }
  return {
    beacon, paint, trim, decals, tail, lamp, wheel: bikeWheel(r),
    wheels: [[0, r, front], [0, r, rear]] as V3[],
    plates: [{ y: 0.5, z: rear - 0.29, w: 0.26, front: false }],
    seat: [0, 0, rear + 0.32] as V3,
  };
}

export class VehicleFactory {
  private parts = new Map<string, VehicleParts>();
  private paints = new Map<number, THREE.MeshStandardMaterial>();
  private plates: THREE.BufferGeometry[] = [];
  readonly tailOff = new THREE.MeshStandardMaterial({ color: 0x8c1512, roughness: 0.3, emissive: 0x300402 });
  readonly beaconOff = new THREE.MeshStandardMaterial({ color: 0x5a5e66, roughness: 0.2, transparent: true, opacity: 0.85 });
  readonly beaconRed = new THREE.MeshStandardMaterial({ color: 0xff2a20, emissive: 0xff1a10, emissiveIntensity: 3 });
  readonly beaconBlue = new THREE.MeshStandardMaterial({ color: 0x2a6bff, emissive: 0x1050ff, emissiveIntensity: 3 });
  readonly tailOn = new THREE.MeshStandardMaterial({ color: 0xff3b2a, roughness: 0.3, emissive: 0xff2414, emissiveIntensity: 1.8 });
  readonly trim = skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, envMapIntensity: 0.8 }), 'trim', 0.6);
  readonly glass = skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.55, envMapIntensity: 1.6 }), 'glass', 0.5);
  readonly lamp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2, envMapIntensity: 1.2 });
  /** Headlights and tail lights switched on after dark, and the beam on the road ahead. */
  readonly lampOn = tintGlow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, emissive: 0xffffff, emissiveIntensity: 2.6 }));
  readonly tailNight = new THREE.MeshStandardMaterial({ color: 0xa01a15, roughness: 0.3, emissive: 0xff1a10, emissiveIntensity: 0.32 });
  readonly beam = (() => {
    const b = new MeshBatch();
    b.quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, 0, 0], [-0.5, 0, 0], [0.62, 0.58, 0.48]);
    return b.build();
  })();

  constructor(readonly mats: Materials) {
    for (let i = 0; i < 16; i++) {
      const b = new MeshBatch();
      const u = (i % 4) / 4, v = 1 - (Math.floor(i / 4) + 1) / 4;
      b.quad([-0.5, -0.25, 0], [0.5, -0.25, 0], [0.5, 0.25, 0], [-0.5, 0.25, 0], W, [u, v, u + 0.25, v, u + 0.25, v + 0.25, u, v + 0.25]);
      this.plates.push(b.build());
    }
  }

  get(def: VehicleDef): VehicleParts {
    let p = this.parts.get(def.label);
    if (!p) this.parts.set(def.label, (p = def.style === 'truck' ? truck(def) : def.type === 'motorcycle' ? motorbike(def) : car(def, SHAPES[def.style])));
    return p;
  }

  /** Body paint; `grime` 0..2 picks how long since the last wash (clean, dusty, filthy). */
  paint(color: number, grime = 1): THREE.MeshStandardMaterial {
    const key = color * 4 + grime;
    let m = this.paints.get(key);
    if (!m) this.paints.set(key, (m = skin(new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.17, metalness: 0.3, envMapIntensity: 1.15 }), 'paint', [0.45, 0.8, 1.15][grime])));
    return m;
  }

  plate(n: number): THREE.BufferGeometry {
    return this.plates[n % 16];
  }
}

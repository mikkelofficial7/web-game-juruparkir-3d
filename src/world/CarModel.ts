// Builds anything on four or more wheels from a CarLook (src/world/FleetShapes.ts):
// one smooth body shell, a glasshouse on top, and lamps, grilles and trim laid
// onto the shell's own surface, so they wrap round the corners like real ones.
// Models face +z, centred on the ground, and are as large as their definition.

import type { VehicleDef } from '../game/Fleet';
import { badge, decal, flank, FRONT, REAR, type DecalKey } from './Brands';
import type { CarLook, Patch } from './FleetShapes';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import type { VehicleParts } from './VehicleFactory';
import { wheelModel } from './WheelModel';

type V3 = [number, number, number];

const W: RGB = [1, 1, 1];
const BLACK = rgb(0x17181a);
const DARK = rgb(0x2a2c2f);
const GREY = rgb(0x6d7277);
const SILVER = rgb(0xaeb4b8);
const CHROME = rgb(0xc9ced1);
const GLASS = rgb(0x27333a);
const LAMP: RGB = [1, 0.98, 0.92];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function carModel(d: VehicleDef, k: CarLook): VehicleParts {
  const paint = new MeshBatch(), trim = new MeshBatch(), glass = new MeshBatch(), tail = new MeshBatch(), lamp = new MeshBatch(), decals = new MeshBatch();
  const L = d.length, H = d.height, hw = d.width / 2 - 0.03;
  const zf = L / 2 - 0.02, end = -L / 2 + 0.02;
  const deck = k.bed && k.bed.kind !== 'tub';
  const zr = deck ? end + k.bed!.from : end; // back of the shell: behind the cab when the bed is separate
  const rearAxle = -L / 2 + d.rearOverhang, frontAxle = rearAxle + d.wheelbase;
  const big = !!k.truck || !!k.bus;
  const cabW = hw * (k.cabWidth ?? 1);

  // --- The shell's surface --------------------------------------------------
  const cowlZ = zf - k.hood;
  const backZ = k.bed?.kind === 'tub' ? end + k.bed.from : zr + k.glassEnd; // foot of the rear window
  const [beltF, beltR] = k.belt;
  const beltAt = (z: number) => lerp(beltF, beltR, clamp01((cowlZ - z) / (cowlZ - backZ)));
  const topAt = (z: number): number => {
    if (z >= cowlZ) return k.nose + (beltF - k.nose) * (1 - Math.pow((z - cowlZ) / (zf - cowlZ), 1.8));
    if (z < backZ - 0.001) return k.bed?.kind === 'tub' ? k.bed.rail! : lerp(k.deck ?? beltR, beltR, clamp01((z - zr) / Math.max(0.01, backZ - zr)));
    return beltAt(z);
  };
  const Rf = k.rf ?? 0.55, Rr = Math.min(k.rr ?? 0.3, 0.6), nf = k.sq ?? 3.1, nr = k.sqr ?? 4;
  /** Plan outline of an end: 0 centre .. 0.92 across, then metres back along the side. */
  const plan = (p: number, R: number, n: number): [number, number] => {
    const at = (q: number) => R * (1 - Math.pow(1 - Math.pow(q, n), 1 / n));
    if (p <= 0.92) return [p, at(p)];
    const dz = at(0.92) + (p - 0.92);
    return [dz >= R ? 1 : Math.pow(1 - Math.pow((R - dz) / R, n), 1 / n), dz];
  };
  const lip = k.sill + 0.3;
  const offF = (y: number) => k.rake * Math.pow(clamp01((y - lip) / Math.max(0.05, k.nose - lip)), 1.5) + 0.06 * Math.pow(clamp01((k.sill + 0.16 - y) / 0.16), 2);
  const offR = (y: number) => (y > lip + 0.06 ? (k.step ?? 0.035) : 0) + k.rakeR * clamp01((y - lip) / Math.max(0.05, topAt(zr) - lip)) + 0.05 * Math.pow(clamp01((k.sill + 0.16 - y) / 0.16), 2);
  const axles = [frontAxle, rearAxle, ...(k.axles ?? []).map((o) => rearAxle + o)];
  const rw = k.wheel;
  const widthAt = (y: number, z: number): number => {
    const t = clamp01((y - k.sill) / (topAt(z) - k.sill));
    let f = 1 - 0.035 * Math.pow(clamp01(1 - t / 0.22), 2) - (k.shoulder ?? 0.045) * Math.pow(clamp01((t - 0.62) / 0.38), 1.6);
    if (!big) f += 0.011 * Math.exp(-Math.pow((t - 0.6) / 0.05, 2)) - 0.012 * Math.exp(-Math.pow((t - 0.45) / 0.16, 2));
    if (k.flare) for (const a of axles) f += k.flare * Math.exp(-Math.pow((z - a) / (rw * 1.35), 4)) * clamp01((rw * 2 + 0.3 - y) / 0.2);
    return cabW * f;
  };
  const front = (p: number, y: number, out = 0): V3 => {
    const [xf, dz] = plan(Math.abs(p), Rf, nf);
    const f = clamp01(1 - dz / Rf), z = zf - dz - offF(y) * f;
    return [Math.sign(p || 1) * (xf * widthAt(y, z) + out * (1 - f)), y, z + out * f];
  };
  const rb = backZ, tr = zr + k.roofEnd, tf = zf - k.wind;
  const roofAt = (z: number): number => {
    const mid = lerp(tr, tf, 0.52);
    const q = clamp01(z > mid ? (z - mid) / (tf - mid) : (mid - z) / (mid - tr));
    return z > mid ? H - 0.03 - (k.dropF ?? 0.07) * q * q : H - 0.03 - (H - 0.03 - k.roofR) * q * q;
  };
  const wb = cabW * (1 - (k.shoulder ?? 0.045)) - 0.022, wt = cabW - k.inn;
  const rear = (p: number, y: number, out = 0): V3 => {
    const s = Math.sign(p || 1), q = Math.abs(p);
    if (y > beltR && !k.deck && !k.bed) {
      // Above the window line the lamps climb the rear pillars.
      const v = clamp01((y - beltR) / (roofAt(tr) - beltR));
      const x = lerp(wb, wt, v), z = lerp(rb, tr, v);
      return q <= 1 ? [s * q * (x + 0.012), y, z - out - 0.01 - 0.05 * (1 - q * q)] : [s * (x + out + 0.006), y, z + (q - 1)];
    }
    const [xf, dz] = plan(q, Rr, nr);
    const f = clamp01(1 - dz / Rr), z = zr + dz + offR(y) * f;
    return [s * (xf * widthAt(y, z) + out * (1 - f)), y, z - out * f];
  };
  const side = (s: number, z: number, y: number, out = 0): V3 => {
    let xf = 1;
    if (z > zf - Rf) xf = Math.pow(Math.max(0, 1 - Math.pow((Rf - (zf - z)) / Rf, nf)), 1 / nf);
    else if (z < zr + Rr) xf = Math.pow(Math.max(0, 1 - Math.pow((Rr - (z - zr)) / Rr, nr)), 1 / nr);
    return [s * (widthAt(y, z) * xf + out), y, z];
  };

  /** Four-cornered patch on a surface, split finely enough to follow it. */
  const lay = (b: MeshBatch, at: (u: number, v: number) => V3, nu: number, nv: number, col: RGB, flip: boolean) => {
    const rows: V3[][] = [];
    for (let j = 0; j <= nv; j++) rows.push(Array.from({ length: nu + 1 }, (_, i) => at(i / nu, j / nv)));
    b.loft(rows, col, false, flip);
  };
  const onEnd = (surf: typeof front, isFront: boolean, b: MeshBatch, [p0, b0, t0, p1, b1, t1]: number[], col: RGB, out: number) => {
    const nu = Math.max(1, Math.ceil(Math.abs(p1 - p0) / (Math.max(p0, p1) > 0.88 ? 0.055 : 0.16))), nv = Math.max(t0 - b0, t1 - b1) > 0.18 ? 2 : 1;
    for (const s of [-1, 1]) lay(b, (u, v) => surf(s * lerp(p0, p1, u), lerp(lerp(b0, b1, u), lerp(t0, t1, u), v), out), nu, nv, col, (s > 0) !== isFront);
  };
  const patch = (surf: typeof front, isFront: boolean, [m, ...q]: Patch) => {
    const put = (b: MeshBatch, col: RGB, out: number, r: number[] = q) => onEnd(surf, isFront, b, r, col, out);
    const [p0, b0, t0, p1, b1, t1] = q;
    const inner = (a: number, z: number, lo: number, hi: number): number[] => {
      const at = (u: number, v: number) => lerp(lerp(b0, b1, u), lerp(t0, t1, u), v);
      return [lerp(p0, p1, a), at(a, lo), at(a, hi), lerp(p0, p1, z), at(z, lo), at(z, hi)];
    };
    switch (m) {
      case 'k': return put(trim, BLACK, 0.006);
      case 'K': return put(glass, rgb(0x0b0c0e), 0.009);
      case 'x': return put(trim, DARK, 0.008);
      case 'g': return put(trim, SILVER, 0.012);
      case 'c': return put(trim, CHROME, 0.019);
      case 'b': return put(paint, W, 0.012);
      case 'r': return put(tail, W, 0.014);
      case 'w': return put(trim, rgb(0xdfe3e4), 0.016);
      case 'a': return put(trim, rgb(0xd9822b), 0.016);
      case 'd': return put(lamp, W, 0.02);
      case 'm': // mesh grille
        put(trim, BLACK, 0.006);
        for (let i = 1; i < 5; i++) put(trim, rgb(0x3b3f44), 0.01, inner(0, 1, i / 5 - 0.025, i / 5 + 0.025));
        return;
      case 's': // chrome slats
        put(trim, BLACK, 0.006);
        for (let i = 1; i < 5; i++) put(trim, CHROME, 0.013, inner(0, 1, i / 5 - 0.05, i / 5 + 0.05));
        return;
      case 'l': // headlamp: dark housing behind the lens, bright element inside
        put(glass, rgb(0x4b565e), 0.011);
        put(lamp, LAMP, 0.016, inner(0.14, 0.56, 0.2, 0.78));
        put(lamp, [0.86, 0.9, 0.94], 0.015, inner(0.62, 0.9, 0.3, 0.72));
        return;
      case 'o': { // round lamp: centre and radius
        for (const s of [-1, 1]) {
          const c = surf(s * p0, b0, 0.0);
          trim.tube([c[0], c[1], c[2] - (isFront ? 0.03 : -0.03)], [c[0], c[1], c[2] + (isFront ? 0.022 : -0.022)], t0 * 1.16, t0 * 1.12, 18, isFront ? CHROME : DARK, true);
          (isFront ? lamp : tail).ball(c[0], c[1], c[2] + (isFront ? 0.014 : -0.014), t0, t0, 0.035, isFront ? LAMP : W, 16, 8);
        }
        return;
      }
    }
  };

  // --- Body shell -------------------------------------------------------------
  interface Pt { xf: number; z: number; f: number; e: 1 | 0 | -1 }
  const half: Pt[] = [];
  const f93 = plan(0.93, Rf, nf)[1], r93 = plan(0.93, Rr, nr)[1];
  for (const p of [0, 0.3, 0.55, 0.74, 0.86, 0.93, ...[0.3, 0.65, 1].map((q) => 0.93 + (Rf - f93) * q)]) {
    const [xf, dz] = plan(p, Rf, nf);
    half.push({ xf, z: zf - dz, f: clamp01(1 - dz / Rf), e: 1 });
  }
  const zs = new Set<number>([cowlZ]);
  for (const a of axles) for (const o of k.flare ? [-rw * 1.3, -rw * 0.6, 0, rw * 0.6, rw * 1.3] : [0]) zs.add(a + o);
  const n = Math.max(3, Math.round((zf - Rf - zr - Rr) / 0.55));
  for (let i = 1; i < n; i++) zs.add(lerp(zf - Rf, zr + Rr, i / n));
  if (k.bed?.kind === 'tub' || k.deck) for (const o of [-0.004, 0.004]) zs.add(backZ + o);
  for (const z of [...zs].filter((q) => q < zf - Rf - 0.02 && q > zr + Rr + 0.02).sort((a, b) => b - a)) half.push({ xf: 1, z, f: 0, e: 0 });
  for (const p of [...[1, 0.65, 0.3].map((q) => 0.93 + (Rr - r93) * q), 0.93, 0.86, 0.74, 0.55, 0.3, 0]) {
    const [xf, dz] = plan(p, Rr, nr);
    half.push({ xf, z: zr + dz, f: clamp01(1 - dz / Rr), e: -1 });
  }
  const point = (q: Pt, t: number, inset: number): V3 => {
    const y0 = k.sill + 0.025 * q.f, y1 = topAt(q.z) - (inset ? 0 : 0.012);
    const y = lerp(y0, y1, t);
    const z = q.z - q.e * (q.e > 0 ? offF(y) : offR(y)) * q.f - q.e * inset * q.f;
    return [q.xf * widthAt(y, q.z) - inset * Math.min(1, q.xf * 2), y, z];
  };
  const mirror = (h: V3[]): V3[] => [...h, ...h.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z] as V3)];
  const levels: Array<[number, number]> = big ? [[0, 0], [0.1, 0], [0.5, 0], [0.96, 0], [1, 0.02]] : [[0, 0], [0.1, 0], [0.26, 0], [0.45, 0], [0.55, 0], [0.61, 0], [0.7, 0], [0.86, 0], [0.96, 0], [1, 0.022]];
  paint.loft(levels.map(([t, i]) => mirror(half.map((q) => point(q, t, i)))), W);
  // Bonnet, shoulders and boot lid, in one gently crowned sheet.
  const tubZ = k.bed?.kind === 'tub' ? backZ : -Infinity;
  const top = half.filter((q) => q.z >= tubZ);
  const crown = k.crown ?? 0.035;
  paint.loft(top.map((q) => {
    const [x, y, z] = point(q, 1, 0.022);
    const c = crown * clamp01((x / cabW - 0.3) * 2) * (q.z > cowlZ ? 1 : 0.6);
    return [-1, -0.72, -0.4, 0, 0.4, 0.72, 1].map((u) => [u * Math.max(0.01, x), y + c * (1 - u * u) + (k.power && Math.abs(Math.abs(u) - 0.72) < 0.01 && q.z > cowlZ && q.f < 0.9 ? k.power : 0), z] as V3);
  }), W, false);
  const floorLen = zf - zr - 0.3;
  const under = big ? floorLen - 0.25 : Math.min(floorLen - 0.4, d.wheelbase + 0.3);
  trim.box(0, k.sill - 0.02, big || deck ? (zf + zr) / 2 : (frontAxle + rearAxle) / 2, cabW * 1.62, 0.1, under, BLACK, 0, { bottom: true });

  // --- Glasshouse -------------------------------------------------------------
  const fb = cowlZ + (big ? 0 : 0.03);
  const bow = k.bow ?? 0.1;
  const by = beltF + 0.004;
  /** Side of the cabin: u 0 front .. 1 rear, v 0 belt .. 1 roof. */
  const cab = (s: number, u: number, v: number, out = 0): V3 => {
    const z0 = lerp(fb - bow * 0.1, rb, u), z1 = lerp(tf, tr, u);
    const x = lerp(wb, wt, v) + 0.05 * v * (1 - v);
    return [s * (x + out), lerp(beltAt(z0) - 0.012, roofAt(z1) - 0.01, v), lerp(z0, z1, v)];
  };
  const screen = (u: number, v: number, out = 0): V3 => {
    const q = u * 2 - 1;
    return [q * lerp(wb, wt, v), lerp(by, roofAt(tf) - 0.012, v), lerp(fb, tf, v) + bow * (1 - q * q) * lerp(1, 0.6, v) - bow * 0.1 + out];
  };
  const back = (u: number, v: number, out = 0): V3 => {
    const q = u * 2 - 1;
    return [q * lerp(wb, wt, v), lerp(beltAt(rb) - 0.012, roofAt(tr) - 0.01, v), lerp(rb, tr, v) - (k.bed || big ? 0.01 : 0.05) * (1 - q * q) - out];
  };
  lay(glass, (u, v) => screen(u, v), 8, 2, GLASS, false);
  lay(trim, (u, v) => screen(u, v * (big ? 0.03 : 0.05), 0.004), 8, 1, BLACK, false);
  const pane = (s: number, u0: number, u1: number, l0: number, l1: number, b: MeshBatch, col: RGB, out: number, v0 = 0, v1 = 1) =>
    lay(b, (u, v) => { const vv = lerp(v0, v1, v); return cab(s, lerp(lerp(u0, u1, u), lerp(l0, l1, u), vv), vv, out); }, Math.max(1, Math.ceil((u1 - u0) * 9)), 2, col, s < 0);
  for (const s of [-1, 1]) {
    pane(s, 0, 1, 0, 1, glass, GLASS, 0);
    pane(s, 0, 1, 0, 1, k.roofBlack ? trim : paint, k.roofBlack ? BLACK : W, 0.006, k.railV ?? 0.92, 1);
    pane(s, 0, 1, 0, 1, trim, k.chrome ? CHROME : BLACK, 0.008, 0, big ? 0.02 : 0.045);
    for (const [u0, u1, r0, r1, c] of k.pillars) {
      // Posts between the doors stand nearly upright; only the ends follow the screens.
      const up = (u: number) => clamp01((tf - lerp(fb, rb, u) + 0.05) / (tf - tr));
      const post = u0 > 0.05 && u1 < 0.86;
      const l0 = post ? up(u0) : r0, l1 = post ? up(u1) : r1;
      pane(s, u0, u1, l0, l1, c === 'b' ? paint : trim, c === 'b' ? W : c === 'c' ? CHROME : BLACK, 0.007);
    }
    // Windscreen pillars.
    const pb: V3 = screen(s > 0 ? 1 : 0, 0), pt: V3 = screen(s > 0 ? 1 : 0, 1);
    (k.pillarBlack ? trim : paint).tube([pb[0] * 0.99, pb[1], pb[2]], [pt[0], pt[1], pt[2]], big ? 0.05 : 0.036, big ? 0.05 : 0.033, 7, k.pillarBlack ? BLACK : W);
    const bb = back(s > 0 ? 1 : 0, 0), bt = back(s > 0 ? 1 : 0, 1);
    (k.pillarBlack && !k.bus ? trim : paint).tube([bb[0] * 0.985, bb[1], bb[2] + 0.02], [bt[0] * 0.99, bt[1], bt[2] + 0.02], 0.042, 0.04, 7, k.pillarBlack && !k.bus ? BLACK : W);
  }
  // Tailgate: painted frame with the rear window set into it, wiper and washer.
  lay(paint, (u, v) => back(u, v), 6, 1, W, true);
  const rg = k.backGlass ?? [0.08, 0.12, 0.9];
  lay(trim, (u, v) => back(lerp(rg[0] - 0.015, 1.015 - rg[0], u), lerp(rg[1] - 0.03, rg[2] + 0.02, v), 0.006), 6, 1, BLACK, true);
  lay(glass, (u, v) => back(lerp(rg[0], 1 - rg[0], u), lerp(rg[1], rg[2], v), 0.01), 6, 1, GLASS, true);
  if (!k.bed && !k.deck && !big) trim.tube(back(0.5, rg[1] - 0.02, 0.03), back(0.72, lerp(rg[1], rg[2], 0.45), 0.03), 0.008, 0.006, 4, BLACK);
  // Wipers.
  for (const q of big ? [0.3, 0.62] : [0.28, 0.58]) trim.tube(screen(q, 0.01, 0.02), screen(q + 0.27, big ? 0.3 : 0.16, 0.018), 0.009, 0.007, 4, BLACK);
  // Roof skin.
  const roofRows: V3[][] = [];
  const nz = Math.max(4, Math.round((tf - tr) / 0.45));
  for (let j = 0; j <= nz; j++) {
    const q = j / nz, z = lerp(tf + 0.02, tr - 0.02, q);
    const lipDown = j === 0 || j === nz ? 0.03 : 0;
    const drop = [[0, 0.03], [0.45, 0.026], [0.82, 0.012], [0.97, -0.02], [1, -0.05]];
    roofRows.push([-1, -0.97, -0.82, -0.45, 0, 0.45, 0.82, 0.97, 1].map((u) => {
      const bend = j === 0 ? bow * 0.6 * (1 - u * u) : j === nz && !k.bed && !big ? -0.05 * (1 - u * u) : 0;
      return [u * (wt + 0.022), roofAt(z) - lipDown + drop.find(([e]) => e === Math.abs(u))![1], z + bend] as V3;
    }));
  }
  (k.roofBlack ? trim : paint).loft(roofRows, k.roofBlack ? BLACK : W, false);

  // --- Doors, mirrors, arches, cladding ---------------------------------------
  const strip = (b: MeshBatch, s: number, z0: number, l0: number, h0: number, z1: number, l1: number, h1: number, col: RGB, out: number) =>
    lay(b, (u, v) => side(s, lerp(z0, z1, u), lerp(lerp(l0, l1, u), lerp(h0, h1, u), v), out), Math.max(1, Math.ceil(Math.abs(z0 - z1) / 0.5)), 3, col, s < 0);
  const cabDoors = k.doors ?? (k.bed ? [fb - 0.16, rb + 0.12] : [fb - 0.14, lerp(fb, rb, 0.47), Math.max(rearAxle + rw + 0.1, lerp(fb, rb, 0.8))]);
  for (const s of [-1, 1]) {
    for (const z of cabDoors) strip(trim, s, z + 0.006, k.sill + 0.09, topAt(z) - 0.02, z - 0.006, k.sill + 0.09, topAt(z) - 0.02, BLACK, 0.002);
    if (!k.bus) strip(trim, s, cabDoors[0], k.sill + 0.09, k.sill + 0.1, cabDoors[cabDoors.length - 1], k.sill + 0.09, k.sill + 0.1, BLACK, 0.002);
    for (const z of cabDoors.slice(1, k.doors ? undefined : 3)) {
      const p = side(s, z + 0.15, beltAt(z) - (big ? 0.16 : 0.15), 0.014);
      (k.handle === 'c' ? trim : k.handle === 'k' ? trim : paint).box(p[0], p[1], p[2], 0.03, 0.026, 0.17, k.handle === 'c' ? CHROME : k.handle === 'k' ? DARK : W);
    }
    if (k.clad) strip(trim, s, frontAxle - rw - 0.05, k.sill, k.sill + k.clad, rearAxle + rw + 0.05, k.sill, k.sill + k.clad, DARK, 0.012);
    else if (!big) strip(trim, s, frontAxle - rw - 0.05, k.sill, k.sill + 0.035, rearAxle + rw + 0.05, k.sill, k.sill + 0.035, BLACK, 0.006);
    if (k.slide) strip(trim, s, lerp(fb, rb, 0.55), beltAt(rb) - 0.3, beltAt(rb) - 0.27, zr + 0.35, beltAt(rb) - 0.3, beltAt(rb) - 0.27, BLACK, 0.004);
    // Fuel flap.
    if (!big) strip(trim, s < 0 ? -1 : 1, rearAxle + 0.02, beltR - 0.29, beltR - 0.284, rearAxle - 0.14, beltR - 0.29, beltR - 0.284, BLACK, 0.002);
    for (const z of axles) {
      if (z > zf || z < zr) continue;
      const rad = rw + (big ? 0.09 : 0.055), wide = k.clad || k.archBlack ? 0.06 : 0.028, m = 18;
      const lo = k.sill - 0.05;
      const at = (r: number, i: number, out: number): V3 => {
        const a = -0.35 + (i / m) * (Math.PI + 0.7);
        const y = Math.max(lo, rw + Math.sin(a) * r);
        return side(s, z + Math.cos(a) * r, y, out);
      };
      const hub = Array.from({ length: m + 1 }, (_, i) => at(rad * 0.55, i, 0.007));
      trim.loft([hub, Array.from({ length: m + 1 }, (_, i) => at(rad * 0.8, i, 0.007)), Array.from({ length: m + 1 }, (_, i) => at(rad, i, 0.006))], BLACK, false, s < 0);
      const mid = side(s, z, rw, 0.007);
      for (let i = 0; i < m; i++) s > 0 ? trim.triangle(mid, hub[i + 1], hub[i], BLACK) : trim.triangle(mid, hub[i], hub[i + 1], BLACK);
      const lipB = k.clad || k.archBlack ? trim : paint, c = k.clad || k.archBlack ? DARK : W;
      lipB.loft([Array.from({ length: m + 1 }, (_, i) => at(rad, i, 0.016)), Array.from({ length: m + 1 }, (_, i) => at(rad + wide, i, k.clad ? 0.014 : 0.003))], c, false, s < 0);
    }
    // Mirrors.
    const mz = fb - (fb - tf) * 0.3 - (big ? 0 : 0.04);
    if (k.truck || k.bus) {
      const my = lerp(by, H, k.bus ? 0.55 : 0.5), x = s * (Math.min(d.width / 2 + 0.06, cabW + 0.17));
      trim.tube([s * (wb - 0.02), my + 0.26, fb - 0.12], [x, my + 0.24, fb + 0.1], 0.013, 0.013, 5, BLACK);
      trim.box(x, my, fb + 0.1, 0.16, 0.4, 0.07, BLACK, 0, { bottom: true });
    } else {
      const c: V3 = [s * (hw + 0.075), by + 0.055, mz - 0.06];
      trim.tube([s * (wb - 0.01), by + 0.02, mz - 0.02], [c[0] - s * 0.04, c[1] - 0.03, c[2]], 0.022, 0.018, 6, BLACK);
      (k.handle === 'k' ? trim : paint).ball(c[0], c[1], c[2] + 0.02, 0.095, 0.062, 0.055, k.handle === 'k' ? BLACK : W, 12, 8);
      trim.box(c[0], c[1], c[2] - 0.034, 0.145, 0.085, 0.008, rgb(0x9fb0ba));
    }
  }

  // --- Face and tail, model by model -------------------------------------------
  for (const p of k.face) patch(front, true, p);
  if (!deck) for (const p of k.tail) patch(rear, false, p);
  if (k.logo) {
    const c = front(0, k.logo[0], 0.022);
    trim.ball(0, c[1], c[2], k.logo[1], k.logo[1] * (k.logo[2] ?? 0.7), 0.014, CHROME, 14, 7);
  }
  const roofMid = (tr + tf) / 2;
  if (k.rails) for (const s of [-1, 1]) {
    trim.tube([s * (wt - 0.05), roofAt(tf - 0.2) + 0.045, tf - 0.2], [s * (wt - 0.05), roofAt(roofMid) + 0.05, roofMid], 0.016, 0.016, 5, k.rails === 'c' ? CHROME : BLACK);
    trim.tube([s * (wt - 0.05), roofAt(roofMid) + 0.05, roofMid], [s * (wt - 0.05), roofAt(tr + 0.2) + 0.045, tr + 0.2], 0.016, 0.016, 5, k.rails === 'c' ? CHROME : BLACK);
    for (const z of [tf - 0.22, tr + 0.22]) trim.box(s * (wt - 0.05), roofAt(z) + 0.02, z, 0.03, 0.05, 0.08, BLACK);
  }
  if (k.spoiler) {
    const y = roofAt(tr) + 0.012;
    paint.loft([-1, -0.6, 0, 0.6, 1].map((u) => {
      const x = u * (wt - 0.02), z = tr + 0.05 - 0.05 * (1 - u * u);
      return [[x, y - 0.03, z], [x, y - 0.035, z - k.spoiler!], [x, y - 0.004, z - k.spoiler! - 0.01], [x, y + 0.016, z]] as V3[];
    }), W, true, true);
    tail.box(0, y - 0.022, tr - k.spoiler - 0.045, 0.24, 0.016, 0.012, W);
  }
  if (!big && !k.bed) trim.ball(0, roofAt(tr + 0.25) + 0.045, tr + 0.25, 0.016, 0.03, 0.07, BLACK, 8, 6);
  if (k.exhaust) trim.tube([hw * 0.55, k.sill + 0.01, zr + 0.12], [hw * 0.55, k.sill, zr - 0.02], 0.03, 0.03, 10, CHROME, true);

  // --- Beds, bodies and frames ---------------------------------------------------
  const deckY = k.bed?.floor ?? 0;
  if (k.bed) cargo(d, k, { paint, trim, glass, tail, lamp, decals, hw: d.width / 2, z0: end, z1: deck ? zr - 0.05 : rb - 0.03, H, rearAxle, frontAxle, axles, zr });

  // --- Badges and liveries --------------------------------------------------------
  const face = front(0, k.nameY ?? k.nose, 0.03);
  if (big) badge(decals, d.badge[0], [0, face[1], face[2]], FRONT, Math.min(0.95, cabW * 0.9));
  const onTail = !k.bed || k.bed.kind === 'tub';
  if (onTail && !k.bus) {
    const y = k.bed ? k.bed.rail! - 0.22 : (k.badgeY ?? beltR - 0.09);
    const z = rear(0.4, y, 0.02)[2] - 0.004;
    badge(decals, d.badge[0], [cabW * 0.5, y, z], REAR, 0.3);
    badge(decals, d.badge[1], [-cabW * 0.5, y, z], REAR, 0.32);
    if (!k.bed) {
      const c = rear(0, y + 0.02, 0.02);
      trim.ball(0, c[1], c[2], 0.055, 0.04, 0.012, CHROME, 12, 6);
    }
  } else if (!k.bus) for (const s of [-1, 1]) {
    const p = side(s, cabDoors[0] - 0.4, k.sill + 0.28, 0.012);
    if (!big) badge(decals, d.badge[1], p, flank(s), 0.42);
  }
  let beacon: VehicleParts['beacon'];
  const doorX = (s: number, z: number, y: number) => side(s, z, y, 0.016);
  if (d.livery === 'taxi') {
    trim.box(0, H + 0.075, roofMid + 0.3, 0.62, 0.17, 0.16, [0.95, 0.96, 0.97]);
    decal(decals, 'taxiSign', [0, H + 0.075, roofMid + 0.384], FRONT, 0.56, 0.14);
    decal(decals, 'taxiSign', [0, H + 0.075, roofMid + 0.216], REAR, 0.56, 0.14);
    for (const s of [-1, 1]) {
      decal(decals, 'taxi', doorX(s, 0.42, 0.72), flank(s), 0.8);
      decal(decals, 'bluLogo', doorX(s, -0.55, 0.72), flank(s), 0.7);
    }
  }
  if (d.livery === 'police') {
    // Patrol car: dark blue band along the sides, POLISI on the doors, light bar on the roof.
    for (const s of [-1, 1]) {
      strip(trim, s, zf - 0.6, 0.6, 0.76, zr + 0.35, 0.6, 0.76, rgb(0x0d2a6b), 0.01);
      decal(decals, 'polisiW', doorX(s, 0.3, 0.68), flank(s), 0.8, 0.13);
      decal(decals, 'polisi', doorX(s, -0.35, 0.86), flank(s), 0.6);
    }
    trim.box(0, H + 0.03, roofMid + 0.3, 1.1, 0.06, 0.26, DARK);
    const red = new MeshBatch(), blue = new MeshBatch();
    red.box(-0.3, H + 0.11, roofMid + 0.3, 0.48, 0.1, 0.22, W);
    blue.box(0.3, H + 0.11, roofMid + 0.3, 0.48, 0.1, 0.22, W);
    beacon = { red: red.build(), blue: blue.build() };
  }
  if (d.livery === 'army' && !big) {
    for (const s of [-1, 1]) decal(decals, 'tni', doorX(s, 0.2, 0.8), flank(s), 0.6);
    for (const y of [0.5, 0.78]) trim.tube([-hw * 0.7, y, zf + 0.05], [hw * 0.7, y, zf + 0.05], 0.028, 0.028, 7, DARK, true);
    for (const s of [-1, 1]) trim.tube([s * hw * 0.55, 0.4, zf + 0.04], [s * hw * 0.55, 0.9, zf + 0.04], 0.028, 0.028, 7, DARK, true);
  }
  if (d.livery === 'angkot') {
    // White waistband with lettering, route board, open side door.
    for (const s of [-1, 1]) {
      strip(trim, s, zf - 0.5, 0.64, 0.82, zr + 0.3, 0.64, 0.82, rgb(0xf4f5f3), 0.008);
      decal(decals, 'jeklingko', doorX(s, s > 0 ? -1.2 : 0, 0.73), flank(s), 0.72);
    }
    trim.box(0, H - 0.12, tf + 0.1, 0.84, 0.17, 0.04, rgb(0xf3f1e8));
    decal(decals, 'route', [0, H - 0.12, tf + 0.124], FRONT, 0.82, 0.17);
    decal(decals, 'mikrolet', [0, beltR + 0.34, zr - 0.05], REAR, 0.8);
    strip(trim, 1, 0.42, k.sill + 0.1, beltAt(0) - 0.02, -0.35, k.sill + 0.1, beltAt(0) - 0.02, BLACK, 0.011);
  }
  if (k.bus) busDress(d, k, { trim, decals, lamp, strip, H, zf, zr, tf, wt, beltF, front, cabW });

  const tw = k.tread ?? (big ? 0.24 : 0.19);
  const x = big ? d.width / 2 - tw / 2 - 0.04 : hw - tw / 2 + 0.03;
  const wheels: V3[] = [];
  for (const z of axles) wheels.push([x, rw, z], [-x, rw, z]);
  const plateY = k.plateY ?? k.sill + 0.17;
  const rp = deck ? null : rear(0, k.plateR ?? plateY + 0.22, 0.022);
  return {
    beacon,
    paint: paint.build(), trim: trim.build(), glass: glass.build(), decals: decals.build(), tail: tail.build(), lamp: lamp.build(),
    wheel: wheelModel(rw, tw, k.rim), wheelRear: big ? wheelModel(rw, tw + 0.1, 'dual') : undefined,
    wheels,
    plates: [
      { y: plateY, z: front(0, plateY, 0.03)[2], w: 0.42, front: true },
      { y: rp ? rp[1] : deckY - 0.2, z: rp ? rp[2] : end - 0.02, w: 0.42, front: false },
    ],
  };
}

interface Bed {
  paint: MeshBatch; trim: MeshBatch; glass: MeshBatch; tail: MeshBatch; lamp: MeshBatch; decals: MeshBatch;
  hw: number; z0: number; z1: number; H: number; rearAxle: number; frontAxle: number; axles: number[]; zr: number;
}

/** What is carried behind the cab: beds, boxes, tanks, tippers, and the frame under them. */
function cargo(d: VehicleDef, k: CarLook, o: Bed): void {
  const { trim, paint, tail, decals, hw, z0, z1, H } = o;
  const bed = k.bed!, y = bed.floor, len = z1 - z0, zm = (z0 + z1) / 2;
  const col = bed.color === undefined ? W : rgb(bed.color), b = bed.color === undefined ? paint : trim;
  if (bed.kind === 'tub') {
    // Bed inside the body sides: floor, inner walls, rail caps, wheel boxes.
    const w = hw - 0.12;
    trim.box(0, y, zm, w * 2, 0.03, len, DARK);
    for (const s of [-1, 1]) {
      trim.box(s * w, (y + bed.rail!) / 2, zm, 0.03, bed.rail! - y, len, DARK);
      trim.box(s * (hw - 0.085), bed.rail! + 0.006, zm, 0.11, 0.025, len, BLACK);
      trim.box(s * (w - 0.1), y + 0.1, o.rearAxle, 0.2, 0.2, 0.7, DARK);
    }
    for (const z of [z0 + 0.09, z1]) trim.box(0, (y + bed.rail!) / 2, z, w * 2, bed.rail! - y, 0.03, DARK);
    trim.box(0, bed.rail! + 0.006, z0 + 0.05, w * 2, 0.025, 0.08, BLACK);
    if (bed.bar) {
      for (const s of [-1, 1]) trim.tube([s * w, bed.rail!, z1 - 0.1], [s * w * 0.94, H - 0.06, z1 - 0.05], 0.03, 0.03, 7, BLACK);
      trim.tube([-w * 0.94, H - 0.06, z1 - 0.05], [w * 0.94, H - 0.06, z1 - 0.05], 0.03, 0.03, 7, BLACK);
    }
    return;
  }
  // Ladder frame, fuel tank, mudflaps, lamps on the tail beam.
  const heavy = !!k.truck, fr = heavy ? 0.42 : 0.38;
  for (const s of [-1, 1]) {
    trim.box(s * fr, y - (heavy ? 0.2 : 0.12), (z0 + o.zr) / 2, 0.07, heavy ? 0.24 : 0.12, o.zr - z0 + 0.3, BLACK, 0, { bottom: true });
    tail.box(s * (hw - 0.24), y - 0.16, z0 + 0.02, 0.24, 0.1, 0.05, W);
    trim.box(s * (hw - 0.43), y - 0.16, z0 + 0.02, 0.1, 0.1, 0.05, rgb(0xd9822b));
    trim.box(s * (hw - 0.18), k.wheel * 0.85, Math.min(...o.axles) - k.wheel - 0.1, 0.3, k.wheel, 0.015, BLACK);
  }
  trim.box(0, y - 0.16, z0 + 0.05, hw * 1.9, 0.12, 0.06, DARK, 0, { bottom: true });
  if (heavy) {
    const g0 = o.frontAxle - k.wheel - 0.35, g1 = Math.max(...o.axles.slice(1)) + k.wheel + 0.2;
    const gm = (g0 + g1) / 2, gl = Math.max(0.3, g0 - g1);
    trim.tube([hw - 0.32, y - 0.42, gm - Math.min(0.5, gl / 2.4)], [hw - 0.32, y - 0.42, gm + Math.min(0.5, gl / 2.4)], 0.25, 0.25, 12, SILVER, true);
    trim.box(-hw + 0.32, y - 0.42, gm, 0.42, 0.36, Math.min(0.7, gl * 0.7), DARK, 0, { bottom: true });
    // Side guards and a striped under-run bar, as the road rules ask.
    for (const s of [-1, 1]) for (const h of [0, 0.22]) trim.box(s * (hw - 0.03), y - 0.32 - h, gm, 0.03, 0.09, gl, h ? rgb(0xc9b13a) : SILVER);
    for (const s of [-1, 1]) trim.box(s * 0.42, y * 0.5 + 0.2, z0 + 0.1, 0.06, y - 0.5, 0.05, BLACK);
    for (let i = 0; i < 8; i++) trim.box(-hw * 0.88 + (i + 0.5) * hw * 0.22, 0.5, z0 + 0.06, hw * 0.22, 0.1, 0.05, i % 2 ? rgb(0xb3141c) : rgb(0xe9e6dc), 0, { bottom: true });
  }
  const wall = (h: number, ribs: number, c: RGB, m: MeshBatch) => {
    m.box(0, y, zm, hw * 2 - 0.02, 0.07, len, shade(c, 0.8), 0, { bottom: true });
    for (const s of [-1, 1]) {
      m.box(s * (hw - 0.025), y + h / 2, zm, 0.04, h, len, c);
      for (let i = 0; i <= ribs; i++) m.box(s * (hw - 0.002), y + h / 2, lerp(z0 + 0.04, z1 - 0.04, i / ribs), 0.03, h, 0.06, shade(c, 0.86));
      m.box(s * (hw - 0.02), y + h, zm, 0.06, 0.05, len, shade(c, 0.86));
    }
    m.box(0, y + h / 2, z0 + 0.02, hw * 2 - 0.04, h, 0.04, c);
    m.box(0, y + h / 2, z1 - 0.02, hw * 2 - 0.04, h, 0.04, c);
  };
  switch (bed.kind) {
    case 'deck': { // low drop-side bed of a small pickup, with a frame behind the window
      const h = bed.wall ?? 0.31;
      wall(h, 4, col, b);
      for (const s of [-1, 1]) {
        for (const z of [z0 + len * 0.3, z0 + len * 0.7]) trim.box(s * (hw + 0.004), y + h - 0.06, z, 0.02, 0.09, 0.05, GREY);
        trim.tube([s * (hw - 0.09), y + h, z1 - 0.03], [s * (hw - 0.12), H - 0.12, z1 - 0.03], 0.018, 0.018, 6, BLACK);
      }
      for (const v of [0.5, 1]) trim.tube([-hw + 0.11, lerp(y + h, H - 0.12, v), z1 - 0.03], [hw - 0.11, lerp(y + h, H - 0.12, v), z1 - 0.03], 0.016, 0.016, 6, BLACK);
      badge(decals, d.badge[1], [0, y + h * 0.5, z0 - 0.004], REAR, 0.8);
      if (bed.load) {
        const crate = [0xb58a55, 0x9c7443, 0x5f7f96, 0x2f6f4f].map(rgb);
        for (let i = 0; i < 6; i++) trim.box((i % 2 ? 1 : -1) * hw * 0.46, y + 0.2 + (i > 3 ? 0.32 : 0), z0 + 0.42 + Math.floor((i % 4) / 2) * 0.66, hw * 0.8, 0.32, 0.56, crate[i % 4], i * 0.05);
      }
      return;
    }
    case 'bak': { // high-sided cargo bed with a tarpaulin lashed over the load
      const h = bed.wall ?? 1.1;
      wall(h, Math.round(len / 0.55), col, b);
      for (const v of [0.35, 0.68]) for (const s of [-1, 1]) b.box(s * (hw - 0.001), y + h * v, zm, 0.02, 0.05, len, shade(col, 0.9));
      if (bed.load) {
        const tarp = rgb(bed.load);
        trim.loft(Array.from({ length: 6 }, (_, j) => {
          const z = lerp(z0 + 0.1, z1 - 0.1, j / 5), q = (j === 0 || j === 5 ? 0.25 : 0.42) + (j % 2 ? 0.05 : 0);
          return [-1, -0.8, -0.35, 0, 0.35, 0.8, 1].map((u) => [u * (hw - 0.02), y + h + q * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.6), z] as V3);
        }), (_, i) => shade(tarp, i % 2 ? 0.88 : 1), false, true);
      } else trim.box(0, y + 0.05, zm, hw * 1.9, 0.03, len - 0.1, rgb(0x6b5a43));
      badge(decals, d.badge[0], [0, y + h * 0.55, z0 - 0.004], REAR, hw * 1.3);
      return;
    }
    case 'box': case 'wing': { // aluminium box with corner posts, rivet lines, rear doors
      const h = H - y - 0.04, c = col === W ? rgb(0xeef0ef) : col;
      trim.box(0, y + h / 2, zm, hw * 2 - 0.02, h, len, c, 0, { bottom: true });
      for (const q of [0.03, h - 0.03]) trim.box(0, y + q, zm, hw * 2 + 0.012, 0.07, len + 0.012, GREY);
      for (const s of [-1, 1]) {
        for (const z of [z0 + 0.03, z1 - 0.03]) trim.box(s * (hw - 0.02), y + h / 2, z, 0.06, h, 0.07, GREY);
        if (bed.kind === 'wing') trim.box(s * (hw - 0.004), y + h * 0.42, zm, 0.014, 0.04, len, GREY);
        for (let i = 1; i < Math.round(len / 0.6); i++) trim.box(s * (hw - 0.008), y + h / 2, z0 + i * 0.6, 0.008, h - 0.12, 0.012, shade(c, 0.86));
        trim.tube([s * hw * 0.32, y + 0.1, z0 - 0.02], [s * hw * 0.32, y + h - 0.1, z0 - 0.02], 0.014, 0.014, 5, GREY);
        trim.box(s * hw * 0.32, y + h * 0.4, z0 - 0.03, 0.2, 0.03, 0.02, DARK);
      }
      trim.box(0, y + h / 2, z0 - 0.006, 0.025, h - 0.1, 0.02, DARK);
      const art: DecalKey | null = d.livery === 'jnd' ? 'jnd' : d.livery === 'indomerat' ? 'indomerat' : null;
      if (art) {
        for (const s of [-1, 1]) decal(decals, art, [s * (hw + 0.004), y + h * 0.54, zm], flank(s), len * 0.86, art === 'jnd' ? len * 0.215 : h * 0.6);
        for (const s of [-1, 1]) decal(decals, art, [s * hw * 0.5, y + h * 0.66, z0 - 0.022], REAR, hw * 0.84);
      } else for (const s of [-1, 1]) badge(decals, d.badge[0], [s * (hw + 0.004), y + h * 0.62, zm], flank(s), Math.min(2.4, len * 0.6));
      return;
    }
    case 'tank': { // fuel tanker: oval barrel, catwalk, ladder
      const h = H - y - 0.12, seg = 22, c = rgb(bed.color ?? 0xb3141c);
      const ring = (z: number, q: number): V3[] => Array.from({ length: seg }, (_, i) => {
        const a = (i / seg) * Math.PI * 2, s = Math.sin(a), e = Math.cos(a);
        return [Math.sign(e) * Math.pow(Math.abs(e), 0.8) * (hw - 0.03) * q, y + 0.08 + h / 2 + Math.sign(s) * Math.pow(Math.abs(s), 0.85) * (h / 2) * q, z] as V3;
      });
      const stations: Array<[number, number]> = [[z0 + 0.06, 0.01], [z0 + 0.06, 0.86], [z0 + 0.16, 1], [lerp(z0, z1, 0.35), 1], [lerp(z0, z1, 0.65), 1], [z1 - 0.14, 1], [z1 - 0.04, 0.86], [z1 - 0.04, 0.01]];
      trim.loft(stations.map(([z, q]) => ring(z, q)), (r, i) => (Math.sin((i / seg) * Math.PI * 2) < -0.1 ? rgb(0xe9ebea) : c));
      for (const q of [0.25, 0.5, 0.75]) trim.tube([0, y + h + 0.05, lerp(z0, z1, q)], [0, y + h + 0.2, lerp(z0, z1, q)], 0.2, 0.2, 14, SILVER, true);
      trim.box(hw * 0.5, y + h + 0.06, zm, 0.36, 0.03, len * 0.86, GREY);
      for (const s of [-1, 1]) {
        trim.tube([s * 0.18, y - 0.1, z0 + 0.02], [s * 0.18, y + h + 0.3, z0 + 0.04], 0.016, 0.016, 5, SILVER);
        decal(decals, 'pertamana', [s * (hw - 0.015), y + h * 0.56, zm], flank(s), Math.min(2.6, len * 0.5));
      }
      for (let i = 0; i < 7; i++) trim.tube([-0.18, y + i * (h / 6.5), z0 + 0.03], [0.18, y + i * (h / 6.5), z0 + 0.03], 0.012, 0.012, 4, SILVER);
      return;
    }
    case 'dump': { // tipper: tapered steel body with ribs, cab guard and a load
      const h = bed.wall ?? 1.05, c = col;
      wall(h, Math.round(len / 0.62), c, b);
      b.box(0, y + h + 0.1, z1 + 0.22, hw * 1.8, 0.06, 0.62, shade(c, 0.9), 0, { bottom: true });
      trim.box(0, y - 0.12, zm, 0.5, 0.18, len * 0.9, BLACK, 0, { bottom: true });
      trim.loft(Array.from({ length: 7 }, (_, j) => [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u, i) => [u * (hw - 0.05), y + h * 0.8 + 0.42 * (1 - u * u) * (1 - Math.pow(j / 3 - 1, 2) * 0.8) + (((i * 7 + j * 5) % 4) - 1.5) * 0.03, lerp(z0 + 0.06, z1 - 0.06, j / 6)] as V3)), (r, i) => shade(rgb(0x7d6a50), 0.8 + (((r * 5 + i * 3) % 5) / 5) * 0.35), false, true);
      badge(decals, d.badge[0], [0, y + h * 0.55, z0 - 0.004], REAR, hw * 1.2);
      return;
    }
    case 'mixer': { // concrete mixer drum, tilted, with spiral bands and a chute
      const seg = 20, c = rgb(bed.color ?? 0xe9ebea), r = Math.min(hw * 0.94, (H - y) * 0.52);
      const st: Array<[number, number, number]> = [[0, 0.3, 0.34], [0.05, 0.45, 0.34], [0.28, 0.92, 0.42], [0.45, 1, 0.5], [0.62, 0.95, 0.58], [0.86, 0.6, 0.7], [1, 0.42, 0.78], [1, 0.05, 0.78]];
      trim.loft(st.map(([q, s, hy]) => Array.from({ length: seg }, (_, i) => {
        const a = (i / seg) * Math.PI * 2;
        return [Math.cos(a) * r * s, y + (H - y) * hy + 0.12 + Math.sin(a) * r * s, lerp(z1 - 0.35, z0 + 0.35, q)] as V3;
      })), (j, i) => ((i + j * 3) % 10 < 2 ? rgb(0xb3141c) : c), true, true);
      trim.box(0, y + 0.35, z1 - 0.2, 0.8, 0.8, 0.3, GREY, 0, { bottom: true });
      for (const s of [-1, 1]) trim.tube([s * 0.5, y, z0 + 0.4], [s * 0.35, y + (H - y) * 0.7, z0 + 0.5], 0.05, 0.05, 6, GREY);
      trim.tube([0, y + (H - y) * 0.62, z0 + 0.25], [0.15, y + 0.1, z0 - 0.0], 0.2, 0.16, 8, GREY);
      return;
    }
    case 'army': { // troop carrier: olive canvas over hoops, benches inside
      const tarp = rgb(0x56603c), h = 0.3, top = H - 0.08;
      trim.box(0, y + h / 2, zm, hw * 2 - 0.02, h, len, shade(tarp, 0.85), 0, { bottom: true });
      trim.box(0, top, zm, hw * 2 - 0.06, 0.06, len, tarp);
      for (const s of [-1, 1]) {
        trim.box(s * (hw - 0.04), (y + h + top) / 2, zm, 0.04, top - y - h, len, tarp);
        trim.box(s * (hw - 0.32), y + h + 0.2, zm, 0.36, 0.06, len - 0.3, rgb(0x3c3a30));
        decal(decals, 'tni', [s * (hw + 0.004), y + h / 2 + 0.02, z1 - 0.6], flank(s), 0.7);
      }
      trim.box(0, (y + h + top) / 2, z1 - 0.03, hw * 2 - 0.06, top - y - h, 0.04, tarp);
      for (let i = 0; i <= 4; i++) trim.box(0, top + 0.04, lerp(z0 + 0.1, z1 - 0.1, i / 4), hw * 2, 0.05, 0.05, shade(tarp, 0.7));
    }
  }
}

interface BusCtx {
  trim: MeshBatch; decals: MeshBatch; lamp: MeshBatch; H: number; zf: number; zr: number; tf: number; wt: number; beltF: number; cabW: number;
  front: (p: number, y: number, out?: number) => V3;
  strip: (b: MeshBatch, s: number, z0: number, l0: number, h0: number, z1: number, l1: number, h1: number, col: RGB, out: number) => void;
}

/** Bodywork of a coach: sweeping stripes, luggage doors, roof units, route board. */
function busDress(d: VehicleDef, k: CarLook, o: BusCtx): void {
  const { trim, decals, H, zf, zr, tf, wt, beltF, strip, front } = o;
  const [c1, c2] = k.bus!.stripes.map(rgb);
  for (const s of [-1, 1]) {
    strip(trim, s, zf - 1.2, k.sill + 0.05, k.sill + 0.1, zr + 2.6, k.sill + 0.05, beltF - 0.22, c1, 0.006);
    strip(trim, s, zr + 2.6, k.sill + 0.05, beltF - 0.22, zr + 0.4, k.sill + 0.05, beltF - 0.03, c1, 0.006);
    strip(trim, s, zf - 2.4, k.sill + 0.13, k.sill + 0.16, zr + 2.6, beltF - 0.2, beltF - 0.1, c2, 0.009);
    // Luggage bay doors between the axles, passenger doors at the front (left side of the road).
    for (let z = 1.4; z > -1.6; z -= 1.15) strip(trim, s, z, k.sill + 0.08, beltF - 0.2, z - 0.014, k.sill + 0.08, beltF - 0.2, BLACK, 0.011);
    badge(decals, d.badge[0], [s * (o.cabW + 0.02), beltF - 0.28, 0.6], flank(s), 1.5);
  }
  strip(trim, 1, zf - 0.75, k.sill - 0.05, beltF - 0.02, zf - 1.65, k.sill - 0.05, beltF - 0.02, rgb(0x1d2328), 0.013);
  strip(trim, 1, zf - 1.19, k.sill - 0.05, beltF - 0.02, zf - 1.21, k.sill - 0.05, beltF - 0.02, SILVER, 0.018);
  // Air conditioning on the roof.
  trim.box(0, H + 0.06, -0.6, wt * 1.35, 0.2, 2.6, rgb(0xe3e6e6));
  for (let i = 0; i < 4; i++) trim.box(0, H + 0.165, -1.5 + i * 0.6, wt * 0.9, 0.01, 0.4, DARK);
  if (k.bus!.board) {
    const y = H - 0.27, z = tf + (k.bow ?? 0.1) * 0.6 + 0.03;
    trim.box(0, y, z, 1.7, 0.26, 0.05, rgb(0x101214));
    decal(decals, 'route', [0, y, z + 0.03], FRONT, 1.5, 0.22);
    trim.box(0, y, z + 0.027, 1.6, 0.2, 0.002, rgb(0xe0a514));
  }
  for (const s of [-1, 1]) {
    const p = front(s * 0.88, H - 0.12);
    o.lamp.box(p[0] * 0.9, H - 0.08, tf - 0.1, 0.12, 0.05, 0.06, rgb(0xe6a35a));
  }
}

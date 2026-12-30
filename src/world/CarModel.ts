// Builds anything on four or more wheels from a CarLook (src/world/FleetShapes.ts):
// one smooth body shell, a glasshouse on top, and lamps, grilles and trim laid
// onto the shell's own surface, so they wrap round the corners like real ones.
// Models face +z, centred on the ground, and are as large as their definition.

import type { VehicleDef } from '../game/Fleet';
import { badge, decal, flank, FRONT, REAR, wrapDecal, type DecalKey } from './Brands';
import type { CarLook, Patch } from './FleetShapes';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import { LENS, on, PAINT, TrimBatch, V } from './MotorSkin';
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
const RUBBER = rgb(0x202123);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Spans between the first posts of the side windows: the panes that belong to doors. */
const doorPanes = (pillars: CarLook['pillars']): Array<[number, number]> =>
  pillars.slice(0, 3).flatMap((p, i) => (pillars[i + 1] ? [[p[1], pillars[i + 1][0]] as [number, number]] : [])).filter(([a, b]) => b - a > 0.1);

/** Everything under a bonnet, inside the outline `rim` (from the middle of the nose back to the cowl, left half). */
function engineBay(trim: TrimBatch, paint: MeshBatch, rim: V3[], floor: number, cowlZ: number, cowlY: number, zf: number): void {
  const IN = 0.86, at = zf - 0.15;
  on(trim, V.plain, () => {
    for (const s of [-1, 1]) {
      // The tops of the wings and the nose, then down inside.
      const lip = [rim.map(([x, y, z]) => [s * x, y, z] as V3), rim.map(([x, y, z]) => [s * x * IN, y - 0.012, Math.min(z, at)] as V3)];
      paint.loft(lip, W, false, s > 0);
      trim.loft([lip[1], lip[1].map(([x, , z]) => [x, floor, z] as V3)], DARK, false, s > 0);
    }
    const w = Math.max(...rim.map((p) => p[0])) * IN;
    trim.quad([-w, floor, at], [w, floor, at], [w, floor, cowlZ], [-w, floor, cowlZ], rgb(0x0b0c0d));
    trim.quad([-w, floor, cowlZ + 0.004], [w, floor, cowlZ + 0.004], [w, cowlY, cowlZ + 0.004], [-w, cowlY, cowlZ + 0.004], BLACK);
    const top = Math.min(...rim.map((p) => p[1])) - 0.03, deep = at - cowlZ, mid = cowlZ + deep * 0.5;
    // Battery, washer bottle, air filter, fuse box.
    trim.box(w * 0.66, (floor + top - 0.02) / 2, mid + deep * 0.2, 0.2, top - floor - 0.02, 0.16, rgb(0x22252a));
    for (const [x, c] of [[-0.05, 0xb3201c], [0.05, 0x1a1b1d]]) trim.tube([w * 0.66 + x, top - 0.02, mid + deep * 0.2], [w * 0.66 + x, top + 0.005, mid + deep * 0.2], 0.018, 0.018, 8, rgb(c), true);
    trim.box(-w * 0.72, (floor + top) / 2, mid + deep * 0.28, 0.14, top - floor, 0.13, rgb(0xc9d0cf));
    trim.tube([-w * 0.72, top, mid + deep * 0.28], [-w * 0.72, top + 0.02, mid + deep * 0.28], 0.03, 0.03, 10, rgb(0x2a5fae), true);
    trim.box(-w * 0.62, top - 0.06, mid - deep * 0.16, 0.26, 0.1, 0.22, rgb(0x1d1f22));
    trim.box(w * 0.7, top - 0.06, mid - deep * 0.18, 0.16, 0.09, 0.2, rgb(0x141517));
    for (const s of [-1, 1]) trim.tube([s * w * 0.8, floor, cowlZ + 0.13], [s * w * 0.8, top + 0.01, cowlZ + 0.13], 0.075, 0.06, 12, GREY, true);
    // Radiator hoses and wiring.
    trim.tube([0.12, top - 0.04, mid + deep * 0.1], [0.26, top - 0.03, at - 0.05], 0.022, 0.022, 8, BLACK);
    trim.tube([-w * 0.5, top - 0.04, mid - deep * 0.1], [-0.12, top - 0.02, mid], 0.035, 0.03, 10, BLACK);
    trim.tube([w * 0.6, top + 0.004, mid + deep * 0.2], [0.18, top - 0.02, mid], 0.009, 0.009, 5, rgb(0x9a1f1b));
    trim.box(0, (floor + top) / 2, at - 0.03, w * 1.3, top - floor, 0.045, rgb(0x2b2e31));
  });
  const y = Math.min(...rim.map((p) => p[1])) - 0.03, mid = cowlZ + (at - cowlZ) * 0.45, L = (at - cowlZ) * 0.42;
  on(trim, V.steel, () => {
    trim.box(0, (floor + y - 0.06) / 2, mid, 0.42, y - 0.06 - floor, L, GREY);
    trim.tube([0.27, (floor + y) / 2, mid + 0.03], [0.27, (floor + y) / 2, mid + 0.12], 0.06, 0.06, 12, SILVER, true); // alternator
  });
  on(trim, V.plastic, () => trim.box(0, y - 0.035, mid, 0.36, 0.06, L * 0.86, DARK));
  for (let i = -1; i <= 1; i++) trim.tube([i * 0.09, y - 0.005, mid], [i * 0.09, y + 0.006, mid], 0.022, 0.022, 8, BLACK, true);
}

/** Round or oval lamp glass facing forwards, slightly domed. */
export function lens(b: MeshBatch, [x, y, z]: V3, rx: number, ry: number, deep: number, kind: number = LENS.round): void {
  const n = MeshBatch.lod < 1 ? 7 : 18;
  on(b, kind, () => {
    const ring = [1, 0.7, 0.35, 0.02];
    b.loft(ring.map((q) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, z + deep * (1 - q * q)] as V3;
    })), (j, i) => [0.5 + 0.5 * ring[j] * Math.cos((i / n) * Math.PI * 2), 0, 0.5 + 0.5 * ring[j] * Math.sin((i / n) * Math.PI * 2)]);
  });
}

/** `open`: with the bonnet gone, or the panel under the windscreen where there is none. */
export function carModel(d: VehicleDef, k: CarLook, open_ = false): VehicleParts {
  const paint = new MeshBatch(), trim = new TrimBatch(), glass = new MeshBatch(), tail = new MeshBatch(), lamp = new MeshBatch(), decals = new MeshBatch();
  const L = d.length, H = d.height, hw = d.width / 2 - 0.03;
  const zf = L / 2 - 0.02, end = -L / 2 + 0.02;
  const deck = k.bed && k.bed.kind !== 'tub';
  const zr = deck ? end + k.bed!.from : end; // back of the shell: behind the cab when the bed is separate
  const rearAxle = -L / 2 + d.rearOverhang, frontAxle = rearAxle + d.wheelbase;
  const big = !!k.truck || !!k.bus;
  const cabW = hw * (k.cabWidth ?? 1);
  glass.tag = k.belt[0]; // seats show through at this height
  if (d.livery === 'jeklungko') paint.tag = PAINT.duo;
  const van = d.livery === 'angkot' || d.livery === 'jeklungko';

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
  const lay = (b: MeshBatch, at: (u: number, v: number) => V3, nu: number, nv: number, col: RGB | ((row: number, pt: number) => RGB), flip: boolean) => {
    const rows: V3[][] = [];
    for (let j = 0; j <= nv; j++) rows.push(Array.from({ length: nu + 1 }, (_, i) => at(i / nu, j / nv)));
    b.loft(rows, col, false, flip);
  };
  const onEnd = (surf: typeof front, isFront: boolean, b: MeshBatch, [p0, b0, t0, p1, b1, t1]: number[], col: RGB | ((v: number, u: number) => RGB), out: number, most = 2) => {
    const nu = Math.max(1, Math.ceil(Math.abs(p1 - p0) / (Math.max(p0, p1) > 0.88 ? 0.055 : 0.16))), nv = Math.max(t0 - b0, t1 - b1) > 0.18 ? most : 1;
    const paintAt = typeof col === 'function' ? (j: number, i: number) => col(j / nv, i / nu) : col;
    for (const s of [-1, 1]) lay(b, (u, v) => surf(s * lerp(p0, p1, u), lerp(lerp(b0, b1, u), lerp(t0, t1, u), v), out), nu, nv, paintAt, (s > 0) !== isFront);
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
      case 'K': return on(glass, 0, () => put(glass, rgb(0x0b0c0e), 0.009));
      case 'x': return put(trim, DARK, 0.008);
      case 'g': return put(trim, SILVER, 0.012);
      case 'c': return put(trim, CHROME, 0.019);
      case 'b': return put(paint, W, 0.012);
      case 'r': return put(tail, W, 0.014);
      case 'w': return put(trim, rgb(0xdfe3e4), 0.016);
      case 'a': return put(trim, rgb(0xd9822b), 0.016);
      case 'd': return on(lamp, LENS.strip, () => put(lamp, W, 0.02));
      case 'm': // mesh grille
        on(trim, V.mesh, () => put(trim, BLACK, 0.006));
        for (const [lo, hi] of [[0, 0.05], [0.95, 1]]) on(trim, V.plain, () => put(trim, BLACK, 0.012, inner(0, 1, lo, hi)));
        return;
      case 's': // chrome slats
        on(trim, V.mesh, () => put(trim, BLACK, 0.006));
        for (let i = 1; i < 5; i++) put(trim, CHROME, 0.013, inner(0, 1, i / 5 - 0.05, i / 5 + 0.05));
        return;
      case 'l': { // headlamp: its layout goes into the vertex colours (see lampMaterial)
        const w = (Math.min(p1, 0.92) - Math.min(p0, 0.92)) * cabW + Math.max(0, p1 - 0.92) - Math.max(0, p0 - 0.92);
        const wide = Math.max(1, w / Math.max(0.04, (t0 - b0 + t1 - b1) / 2)) / 10;
        on(trim, V.plain, () => onEnd(surf, isFront, trim, [p0 - 0.012, b0 - 0.01, t0 + 0.008, p1 + 0.012, b1 - 0.01, t1 + 0.008], BLACK, 0.0185));
        on(lamp, LENS.head, () => onEnd(surf, isFront, lamp, q, (v, u) => [u, wide, v], 0.0215, 3));
        return;
      }
      case 'q': // square sealed-beam lamp in a black surround
        on(trim, V.plain, () => onEnd(surf, isFront, trim, [p0 - 0.012, b0 - 0.012, t0 + 0.012, p1 + 0.012, b1 - 0.012, t1 + 0.012], BLACK, 0.0185));
        on(lamp, LENS.flute, () => onEnd(surf, isFront, lamp, q, (v, u) => [u, 0, v], 0.0215, 3));
        return;
      case 't': // amber lens
        return on(lamp, LENS.amber, () => put(lamp, W, 0.02));
      case 'h': // black grille with dark slats
        put(trim, BLACK, 0.006);
        for (let i = 1; i < 6; i++) on(trim, V.plain, () => put(trim, rgb(0x34383d), 0.016, inner(0, 1, i / 6 - 0.035, i / 6 + 0.035)));
        return;
      case 'o': { // round lamp: centre and radius
        for (const s of [-1, 1]) {
          const c = surf(s * p0, b0, k.bare ? -0.018 : 0);
          trim.tube([c[0], c[1], c[2] - (isFront ? 0.03 : -0.03)], [c[0], c[1], c[2] + (isFront ? 0.018 : -0.018)], t0 * 1.16, t0 * 1.12, 18, isFront ? CHROME : DARK, true);
          if (isFront) lens(lamp, [c[0], c[1], c[2] + 0.016], t0, t0, 0.02);
          else tail.ball(c[0], c[1], c[2] - 0.014, t0, t0, 0.03, W, 14, 7);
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
  // Doors: the shell gets a ring at every gap, so the gaps lie exactly on it.
  const fb = cowlZ + (big ? 0 : 0.03);
  const cabDoors = k.doors ?? (k.bed ? [fb - 0.16, backZ + 0.12] : [fb - 0.14, lerp(fb, backZ, 0.47), Math.max(rearAxle + rw + 0.1, lerp(fb, backZ, 0.8))]);
  for (const z of cabDoors) for (const o of [-0.005, 0.005]) zs.add(z + o);
  // An open side door on the kerb side: the shell, shelf and glass are left out there.
  const open = k.doorway;
  if (open) for (const z of open) zs.add(z);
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
  const curl = [0.05, 0.1, 0.16, 0.3].map((h): [number, number] => [h / (Math.max(k.nose, k.belt[0]) - k.sill), 0]); // where the skirt tucks under
  const levels: Array<[number, number]> = big ? [[0, 0], ...curl, [0.55, 0], [0.96, 0], [1, 0.02]] : [[0, 0], ...curl.slice(0, 3), [0.3, 0], [0.45, 0], [0.55, 0], [0.61, 0], [0.7, 0], [0.86, 0], [0.96, 0], [1, 0.022]];
  paint.loft(levels.map(([t, i]) => mirror(half.map((q) => point(q, t, i)))), W, true, false, open && ((r, i) => r >= 2 && i + 1 < half.length && half[i].z <= open[0] + 1e-4 && half[i + 1].z >= open[1] - 1e-4));
  // Bonnet, shoulders and boot lid, in one gently crowned sheet.
  const tubZ = k.bed?.kind === 'tub' ? backZ : -Infinity;
  const top = half.filter((q) => q.z >= (open ? cowlZ - 0.25 : tubZ));
  const crown = k.crown ?? 0.035;
  const flat = big || k.hood < 0.7;
  const sheetOf = (rows: Pt[], us = [-1, -0.72, -0.4, 0, 0.4, 0.72, 1]) => rows.map((q) => {
    const [x, y, z] = point(q, 1, 0.022);
    const c = crown * clamp01((x / cabW - 0.3) * 2) * (q.z > cowlZ ? 1 : 0.6);
    return us.map((u) => [u * Math.max(0.01, x), y + c * (1 - u * u) + (k.power && Math.abs(Math.abs(u) - 0.72) < 0.01 && q.z > cowlZ && q.f < 0.9 ? k.power : 0), z] as V3);
  });
  const bonnet = open_ && !flat ? top.filter((q) => q.z >= cowlZ - 1e-6) : [];
  paint.loft(sheetOf(bonnet.length ? top.filter((q) => q.z <= cowlZ + 1e-6) : top), W, false);
  let lid: VehicleParts['lid'];
  /** What came off, seen from both sides and round its own middle. */
  const loose = (rows: V3[][]) => {
    const b = new MeshBatch(), all = rows.flat(), mid = [0, 1, 2].map((i) => (Math.min(...all.map((p) => p[i])) + Math.max(...all.map((p) => p[i]))) / 2) as V3;
    const own = rows.map((r) => r.map((p) => [p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]] as V3));
    b.loft(own, W, false);
    b.loft(own, rgb(0x55585c), false, true);
    lid = { geo: b.build(), at: mid };
  };
  if (bonnet.length) {
    loose(sheetOf(bonnet.filter((q) => q.xf > 0.3)).map((r) => r.map(([x, y, z]) => [x * 0.9, y, z] as V3)));
    engineBay(trim, paint, bonnet.map((q) => point(q, 1, 0.022)), Math.max(k.sill + 0.12, k.nose - 0.36), cowlZ, beltF, zf);
  } else if (open_) {
    // A flat face: the cover under the windscreen is gone, radiator and pipes behind it.
    const y1 = Math.min(k.nose, beltF) - 0.04, y0 = Math.max(k.sill + 0.28, y1 - 0.52), P = 0.6, h = y1 - y0;
    const face = (b: MeshBatch, p0: number, p1: number, a: number, c: number, col: RGB, out: number) => {
      const n = Math.max(1, Math.ceil((p1 - p0) / 0.12));
      b.loft([0, 0.5, 1].map((v) => Array.from({ length: n + 1 }, (_, i) => front(lerp(p0, p1, i / n), y0 + h * lerp(a, c, v), out))), col, false);
    };
    on(trim, V.plain, () => {
      face(trim, -P, P, 0, 1, rgb(0x08090a), 0.032);
      for (const s of [-1, 1]) face(trim, Math.min(s * P, s * (P - 0.03)), Math.max(s * P, s * (P - 0.03)), 0, 1, SILVER, 0.036);
      face(trim, -P, P, 0.96, 1, SILVER, 0.036);
      face(trim, -P, P, 0, 0.05, SILVER, 0.036);
    });
    on(trim, V.mesh, () => face(trim, -0.34, 0.3, 0.14, 0.8, GREY, 0.038));
    on(trim, V.steel, () => {
      trim.tube(front(-0.34, y0 + h * 0.83, 0.05), front(0.3, y0 + h * 0.83, 0.05), 0.03, 0.03, 8, SILVER, true);
      trim.tube(front(-0.34, y0 + h * 0.12, 0.05), front(0.3, y0 + h * 0.12, 0.05), 0.03, 0.03, 8, SILVER, true);
    });
    trim.tube(front(0.36, y0 + h * 0.8, 0.045), front(0.5, y0 + h * 0.2, 0.045), 0.024, 0.024, 8, BLACK, true);
    trim.tube(front(-0.42, y0 + h * 0.85, 0.045), front(-0.5, y0 + h * 0.15, 0.045), 0.016, 0.016, 8, rgb(0x7a2019), true);
    loose([0, 1].map((v) => Array.from({ length: 9 }, (_, i) => front(-P + (2 * P * i) / 8, y0 + h * v, 0.03))));
  }
  // With the cabin open to view, only a narrow sill runs under the side windows.
  if (open) for (const s of [-1, 1]) {
    const run = half.filter((q) => q.z <= cowlZ);
    paint.loft(run.map((q) => [1, 0.92].map((u) => { const [x, y, z] = point(q, 1, 0.022); return [s * u * x, y, z] as V3; })), W, false, s < 0, (r) => s > 0 && run[r].z <= open[0] + 1e-4 && run[r + 1].z >= open[1] - 1e-4);
  }
  const floorLen = zf - zr - 0.3;
  const under = big ? floorLen - 0.25 : Math.min(floorLen - 0.4, d.wheelbase + 0.3);
  trim.box(0, k.sill - 0.02, big || deck ? (zf + zr) / 2 : (frontAxle + rearAxle) / 2, cabW * 1.62, 0.1, under, BLACK, 0, { bottom: true });

  // --- Glasshouse -------------------------------------------------------------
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
  /** Share of the side glass at z, at the window line and at the roof. */
  const footAt = (z: number) => clamp01((fb - z) / (fb - rb)), headAt = (z: number) => clamp01((tf - z) / (tf - tr));
  /** Ends of the side glass, in front of and behind an open door. */
  const spans = (s: number): number[][] => (open && s > 0 ? [[0, footAt(open[0]), 0, headAt(open[0])], [footAt(open[1]), 1, headAt(open[1]), 1]] : [[0, 1, 0, 1]]);
  for (const s of [-1, 1]) {
    for (const [a, z, a1, z1] of spans(s)) pane(s, a, z, a1, z1, glass, GLASS, 0);
    pane(s, 0, 1, 0, 1, k.roofBlack ? trim : paint, k.roofBlack ? BLACK : W, 0.006, k.railV ?? 0.92, 1);
    for (const [a, z, a1, z1] of spans(s)) pane(s, a, z, a1, z1, trim, k.chrome ? CHROME : BLACK, 0.008, 0, big ? 0.02 : 0.045);
    for (const [u0, u1, r0, r1, c] of k.pillars) {
      // Posts between the doors stand nearly upright; only the ends follow the screens.
      const up = (u: number) => clamp01((tf - lerp(fb, rb, u) + (k.bare ? 0 : 0.05)) / (tf - tr));
      const post = u0 > 0.05 && u1 < 0.86;
      const l0 = post ? up(u0) : r0, l1 = post ? up(u1) : r1;
      on(trim, 0, () => pane(s, u0, u1, l0, l1, c === 'b' ? paint : trim, c === 'b' ? W : c === 'c' ? CHROME : BLACK, 0.007, 0, (k.railV ?? 0.92) + 0.004));
    }
    // Smoked rain visors over the door windows, fitted to nearly every family car here.
    if (!big && !k.bare && !k.pillarBlack && !k.roofBlack) for (const [a, b] of doorPanes(k.pillars)) on(trim, V.plain, () => pane(s, a + 0.012, b - 0.012, a + 0.015, b - 0.01, trim, rgb(0x14171a), 0.022, 0.8, 0.93));
    // Windscreen pillars.
    const slim = k.bare ? 0.7 : 1, tip = k.bare ? 0.95 : 1; // ends kept under the roof's edge
    const pb: V3 = screen(s > 0 ? 1 : 0, 0), pt: V3 = screen(s > 0 ? 1 : 0, tip);
    (k.pillarBlack ? trim : paint).tube([pb[0] * 0.99, pb[1], pb[2]], [pt[0], pt[1], pt[2]], big ? 0.05 : 0.036 * slim, big ? 0.05 : 0.033 * slim, 7, k.pillarBlack ? BLACK : W);
    const bb = back(s > 0 ? 1 : 0, 0), bt = back(s > 0 ? 1 : 0, tip);
    (k.pillarBlack && !k.bus ? trim : paint).tube([bb[0] * 0.985, bb[1], bb[2] + 0.02], [bt[0] * 0.99, bt[1], bt[2] + 0.02], 0.042 * slim, 0.04 * slim, 7, k.pillarBlack && !k.bus ? BLACK : W);
  }
  // Tailgate: painted frame with the rear window set into it, wiper and washer.
  lay(paint, (u, v) => back(u, v), 6, 1, W, true);
  const rg = k.backGlass ?? [0.08, 0.12, 0.9];
  lay(trim, (u, v) => back(lerp(rg[0] - 0.015, 1.015 - rg[0], u), lerp(rg[1] - 0.03, rg[2] + 0.02, v), 0.006), 6, 1, BLACK, true);
  lay(glass, (u, v) => back(lerp(rg[0], 1 - rg[0], u), lerp(rg[1], rg[2], v), 0.01), 6, 1, GLASS, true);
  if (!k.bed && !k.deck && !big) trim.tube(back(0.5, rg[1] - 0.02, 0.03), back(0.72, lerp(rg[1], rg[2], 0.45), 0.03), 0.008, 0.006, 4, BLACK);
  // Wipers.
  for (const q of big ? [0.3, 0.62] : [0.28, 0.58]) trim.tube(screen(q, 0.01, 0.02), screen(q + 0.27, big ? 0.3 : 0.16, 0.018), 0.009, 0.007, 4, BLACK);
  if (!big) for (const u of bonnet.length ? [] : [0.24, 0.5, 0.76]) trim.ball(...screen(u, 0.004, 0.05), 0.012, 0.008, 0.012, BLACK, 6, 4); // washer jets
  on(glass, 0, () => lay(glass, (u, v) => screen(lerp(0.43, 0.57, u), lerp(0.9, 1, v), 0.004), 2, 1, rgb(0x0b0c0e), false)); // mirror mount
  // Bonnet and boot shut lines, on the sheet they are cut into.
  const sheetAt = (q: Pt, u: number): V3 => {
    const [x, y, z] = point(q, 1, 0.022), c = crown * clamp01((x / cabW - 0.3) * 2) * (q.z > cowlZ ? 1 : 0.6);
    const ridge = k.power && q.z > cowlZ && q.f < 0.9 ? k.power * ((1 - u) / 0.28) : 0;
    return [u * x, y + lerp(0, c * (1 - 0.72 * 0.72), (1 - u) / 0.28) + ridge, z];
  };
  const shut = (rows: Pt[]) => {
    if (rows.length > 1) for (const s of [-1, 1]) on(trim, V.plain, () => trim.loft(rows.map((q) => [0.93, 0.915].map((u) => { const [x, y, z] = sheetAt(q, u); return [s * x, y + 0.0025, z] as V3; })), rgb(0x0a0b0c), false, s < 0));
  };
  if (!big && !bonnet.length) shut(half.filter((q) => q.z >= cowlZ && q.xf > 0.9));
  if (k.deck) shut(half.filter((q) => q.z <= backZ && q.xf > 0.9));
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
  /** Shut line up the side at z, and along the side at a share `t` of its height. */
  const inside = (z: number) => z < zf - Rf - 0.03 && z > zr + Rr + 0.03;
  const gap = (s: number, z: number, t0 = 0.1) => {
    const ts = [t0, ...levels.map(([t]) => t).filter((t) => t > t0 && t < 0.99), 0.995];
    const at = (zz: number, t: number) => side(s, zz, lerp(k.sill, topAt(zz) - 0.012, t), inside(z) ? 0.0025 : 0.007);
    on(trim, V.plain, () => trim.loft(ts.map((t) => [at(z + 0.0045, t), at(z - 0.0045, t)]), rgb(0x0a0b0c), false, s < 0));
  };
  const along = (s: number, z0: number, z1: number, t: number, wide = 0.009) => {
    const run = [z0, ...[...zs].filter((z) => z < z0 - 0.03 && z > z1 + 0.03).sort((a, b) => b - a), z1];
    const at = (z: number, o: number) => side(s, z, lerp(k.sill, topAt(z) - 0.012, t) + o, 0.0035);
    on(trim, V.plain, () => trim.loft([0, wide].map((o) => run.map((z) => at(z, o))), rgb(0x0a0b0c), false, s < 0));
  };
  for (const s of [-1, 1]) {
    for (const z of cabDoors) gap(s, z);
    if (!k.bus) along(s, cabDoors[0], cabDoors[cabDoors.length - 1], 0.1);
    for (const z of cabDoors.slice(1, k.doors ? undefined : 3)) {
      if (open && s > 0 && z === open[1]) continue; // that door stands open
      const slides = van && z === cabDoors[2]; // gripped at its front edge
      const p = side(s, slides ? cabDoors[1] - 0.13 : z + 0.15, beltAt(z) - (big ? 0.16 : 0.15), 0.014);
      // Finger recess, lock and the grip in front of it.
      on(trim, V.plain, () => trim.ball(p[0] - s * 0.014, p[1] - 0.004, p[2], 0.008, 0.034, 0.07, rgb(0x0d0e10), 10, 6));
      trim.ball(p[0] - s * 0.006, p[1] + 0.002, p[2] - 0.115, 0.01, 0.011, 0.011, CHROME, 8, 5);
      (k.handle === 'c' ? trim : k.handle === 'k' ? trim : paint).box(p[0] + s * 0.006, p[1], p[2], 0.022, 0.026, 0.17, k.handle === 'c' ? CHROME : k.handle === 'k' ? DARK : W);
    }
    if (k.clad) strip(trim, s, frontAxle - rw - 0.05, k.sill, k.sill + k.clad, rearAxle + rw + 0.05, k.sill, k.sill + k.clad, DARK, 0.012);
    else if (!big) strip(trim, s, frontAxle - rw - 0.05, k.sill, k.sill + 0.035, rearAxle + rw + 0.05, k.sill, k.sill + 0.035, BLACK, 0.006);
    if (k.slide) strip(trim, s, lerp(fb, rb, 0.55), beltAt(rb) - 0.3, beltAt(rb) - 0.27, zr + 0.35, beltAt(rb) - 0.3, beltAt(rb) - 0.27, BLACK, 0.004);
    // Fuel flap on the left, protective moulding, step, mudflap.
    if (!big && !deck && !van && s > 0) {
      const z0 = rearAxle + 0.05, z1 = z0 - 0.17, y0 = beltR - 0.3, y1 = beltR - 0.15, c = rgb(0x0a0b0c);
      on(trim, V.plain, () => {
        for (const y of [y0, y1]) strip(trim, s, z0, y, y + 0.006, z1, y, y + 0.006, c, 0.005);
        for (const z of [z0, z1]) strip(trim, s, z + 0.003, y0, y1, z - 0.003, y0, y1, c, 0.005);
      });
    }
    if (!big && !k.bare && (k.handle === 'k' || k.chrome)) strip(trim, s, cabDoors[0] - 0.04, k.sill + 0.24, k.sill + 0.29, deck ? cabDoors[cabDoors.length - 1] + 0.04 : rearAxle + rw + 0.12, k.sill + 0.24, k.sill + 0.29, DARK, 0.013);
    if (k.sill > 0.35 && !big && !deck) {
      const z0 = frontAxle - rw - 0.12, z1 = Math.max(rearAxle + rw + 0.12, zr + 0.4);
      on(trim, V.ribbed, () => trim.box(s * (hw + 0.005), k.sill - 0.03, (z0 + z1) / 2, 0.16, 0.035, z0 - z1, DARK, 0, { bottom: true }));
      trim.tube([s * (hw + 0.085), k.sill - 0.03, z1], [s * (hw + 0.085), k.sill - 0.03, z0], 0.02, 0.02, 7, SILVER, true);
    }
    if (!big) for (const z of deck ? [frontAxle] : axles) on(trim, V.plastic, () => trim.box(s * (hw - 0.1), rw * 0.72, z - rw - 0.05, 0.19, rw * 0.75, 0.012, RUBBER));
    for (const z of axles) {
      if (z > zf || z < zr) continue;
      const rad = rw + (big ? 0.09 : 0.055), wide = k.clad || k.archBlack ? 0.06 : 0.028, m = 18;
      const lo = k.sill - 0.05, low = k.bare ? 0.62 : 0.35; // how far below the axle the dark arch reaches
      const at = (r: number, i: number, out: number): V3 => {
        const a = -low + (i / m) * (Math.PI + 2 * low);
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
      trim.box(x, my, fb + 0.1, 0.17, 0.4, 0.07, BLACK, 0, { bottom: true });
      on(trim, V.mirror, () => trim.box(x, my + 0.05, fb + 0.063, 0.14, 0.24, 0.006, CHROME));
      on(trim, V.mirror, () => trim.box(x, my - 0.13, fb + 0.063, 0.14, 0.09, 0.006, CHROME));
      if (k.truck) {
        // Steps up to the cab, grab handle behind the screen pillar.
        for (const q of [0, 1]) on(trim, V.ribbed, () => trim.box(s * (cabW - 0.05), k.sill - 0.07 - q * 0.2, frontAxle - rw - 0.24, 0.12, 0.035, 0.32, DARK, 0, { bottom: true }));
        trim.tube([s * (wb + 0.045), by + 0.1, rb + 0.1], [s * (wb + 0.025), by + 0.62, rb + 0.1], 0.012, 0.012, 6, BLACK);
      }
    } else if (k.mirror === 'box') {
      // Upright boxes on two bent arms.
      const c: V3 = [s * (hw + 0.1), by + 0.16, fb - 0.1];
      for (const h of [0.02, 0.24]) trim.tube([s * (wb - 0.03), by + h, fb - 0.2], [c[0], c[1] + (h - 0.13) * 0.6, c[2] - 0.01], 0.011, 0.011, 6, BLACK);
      trim.loft([[0.8, 0.045], [1, 0.03], [1, -0.02], [0.92, -0.03]].map(([q, z]) => [[-0.055, -0.115], [0.055, -0.115], [0.065, 0], [0.055, 0.115], [-0.055, 0.115], [-0.065, 0]].map(([x, y]) => [c[0] + x * q, c[1] + y * q, c[2] + z] as V3)), BLACK, true, true);
      trim.ball(c[0], c[1], c[2] + 0.03, 0.05, 0.1, 0.03, BLACK, 10, 6);
      on(trim, V.mirror, () => trim.box(c[0], c[1], c[2] - 0.028, 0.1, 0.2, 0.008, CHROME));
    } else {
      const inBody = k.mirror === 'b' || k.handle !== 'k';
      const c: V3 = [s * (hw + 0.075), by + 0.055, mz - 0.06];
      trim.tube([s * (wb - 0.01), by + 0.02, mz - 0.02], [c[0] - s * 0.04, c[1] - 0.03, c[2]], 0.022, 0.018, 6, BLACK);
      (inBody ? paint : trim).ball(c[0], c[1], c[2] + 0.02, 0.095, 0.062, 0.055, inBody ? W : BLACK, 12, 8);
      on(trim, V.mirror, () => trim.box(c[0], c[1], c[2] - 0.034, 0.145, 0.085, 0.008, CHROME));
      if (k.handle !== 'k') on(lamp, LENS.amber, () => lamp.ball(c[0] + s * 0.03, c[1] - 0.012, c[2] + 0.055, 0.055, 0.008, 0.02, W, 8, 4));
    }
  }

  // --- Face and tail, model by model -------------------------------------------
  for (const p of k.face) patch(front, true, p);
  if (!deck) for (const p of k.tail) patch(rear, false, p);
  if (k.bumper) {
    // Bumpers standing proud of the body and wrapping round its corners.
    const { front: f, rear: r, out, color } = k.bumper, m = color === undefined ? paint : trim, c = color === undefined ? W : rgb(color);
    for (const [surf, [y0, y1], end] of [[front, f, 1], [rear, r, -1]] as const) {
      const ps = [-1.34, -1.2, -1.06, -0.97, -0.9, -0.7, -0.35, 0, 0.35, 0.7, 0.9, 0.97, 1.06, 1.2, 1.34];
      const rows = [[y1, 0], [y1 - 0.006, out * 0.75], [y1 - 0.03, out], [y0 + 0.03, out], [y0 + 0.004, out * 0.7], [y0, 0]];
      m.loft(rows.map(([y, o]) => ps.map((p) => surf(p, y, o * (Math.abs(p) > 1.3 ? 0.3 : 1)))), c, false, end > 0);
      if (color !== undefined) on(trim, V.plain, () => trim.loft([0.44, 0.52].map((v) => ps.slice(1, -1).map((p) => surf(p, y0 + (y1 - y0) * v, out + 0.002))), rgb(0x0c0d0e), false, end < 0));
    }
  }
  const bent = (surf: typeof front, end: number, key: DecalKey, p: number, y: number, w: number, h: number, out = 0.012) =>
    wrapDecal(decals, key, (u, v) => surf(p + (end * (u - 0.5) * w) / cabW, y + (v - 0.5) * h, out));
  /** Lettering along the flank, centred at z. */
  const written = (s: number, key: DecalKey, z: number, y: number, w: number, h = w / 4) => wrapDecal(decals, key, (u, v) => side(s, z - s * (u - 0.5) * w, y + (v - 0.5) * h, 0.009), 8, 2);
  if (open_ && flat) { /* went with the panel */ } else if (k.emblem && k.logo) bent(front, 1, k.emblem, 0, k.logo[0], k.logo[1] * 2, k.logo[1] * 2, 0.026);
  else if (k.logo) {
    const c = front(0, k.logo[0], 0.022);
    trim.ball(0, c[1], c[2], k.logo[1], k.logo[1] * (k.logo[2] ?? 0.7), 0.014, CHROME, 14, 7);
  }
  const roofMid = (tr + tf) / 2;
  if (k.truck) {
    // Marker lamps along the roof edge, sun visor and horns on the heavy cabs.
    for (const u of [-0.7, -0.35, 0, 0.35, 0.7]) on(lamp, LENS.amber, () => lamp.ball(u * wt, roofAt(tf) + 0.025, tf + 0.0, 0.045, 0.022, 0.035, W, 8, 5));
    if (k.wheel > 0.45) {
      on(trim, V.plain, () => trim.loft([0, 1].map((v) => [-1, -0.5, 0, 0.5, 1].map((u) => [u * (wt - 0.02), roofAt(tf) - 0.03 - v * 0.17, tf + 0.08 + bow * 0.6 * (1 - u * u) + v * 0.17] as V3)), rgb(0x14171a), false));
      on(trim, V.plain, () => trim.loft([0, 1].map((v) => [-1, -0.5, 0, 0.5, 1].map((u) => [u * (wt - 0.02), roofAt(tf) - 0.036 - v * 0.17, tf + 0.08 + bow * 0.6 * (1 - u * u) + v * 0.17] as V3)), rgb(0x14171a), false, true));
      for (const s of [-1, 1]) trim.tube([s * 0.3, H + 0.05, tf - 0.55], [s * 0.3, H + 0.06, tf - 0.12], 0.018, 0.05, 10, CHROME, true);
    }
  }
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
  if (!big && !k.bed && !k.bare) trim.ball(0, roofAt(tr + 0.25) + 0.045, tr + 0.25, 0.016, 0.03, 0.07, BLACK, 8, 6);
  if (!big && !k.pillarBlack && !deck) {
    // Silencer and pipe under the tail; twin tips on the sporty ones.
    on(trim, V.steel, () => trim.tube([-hw * 0.5, k.sill - 0.05, zr + 0.3], [-hw * 0.5, k.sill - 0.05, zr + 0.75], 0.08, 0.08, 10, GREY, true));
    if (!k.exhaust) trim.tube([-hw * 0.5, k.sill - 0.04, zr + 0.3], [-hw * 0.5, k.sill - 0.05, zr + 0.05], 0.024, 0.024, 8, GREY, true);
  }
  if (k.exhaust) trim.tube([hw * 0.55, k.sill + 0.01, zr + 0.12], [hw * 0.55, k.sill, zr - 0.02], 0.03, 0.03, 10, CHROME, true);

  // --- Beds, bodies and frames ---------------------------------------------------
  const deckY = k.bed?.floor ?? 0;
  if (k.bed) cargo(d, k, { paint, trim, glass, tail, lamp, decals, hw: d.width / 2, z0: end, z1: deck ? zr - 0.05 : rb - 0.03, H, rearAxle, frontAxle, axles, zr });

  // --- Badges and liveries --------------------------------------------------------
  const face = front(0, k.nameY ?? k.nose, 0.03);
  if (big && !open_) badge(decals, d.badge[0], [0, face[1], face[2]], FRONT, Math.min(0.95, cabW * 0.9));
  const onTail = !k.bed || k.bed.kind === 'tub';
  if (onTail && !k.bus) {
    const y = k.bed ? k.bed.rail! - 0.22 : (k.badgeY ?? beltR - 0.09);
    const z = rear(0.4, y, 0.02)[2] - 0.004;
    if (d.badge[0]) badge(decals, d.badge[0], [cabW * 0.5, y, z], REAR, 0.3);
    if (d.badge[1]) badge(decals, d.badge[1], [-cabW * 0.5, y, z], REAR, 0.32);
    if (k.emblem) {
      if (k.emblemY) bent(rear, -1, k.emblem, 0, k.emblemY, 0.15, 0.15, 0.014);
    } else if (!k.bed) {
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
    // Domed light on the roof, the firm's name along the doors, its bird on the tail.
    const z0 = roofMid + 0.18, y0 = roofAt(z0) + 0.022, dark = rgb(d.colors[0])[2] < 0.1;
    roofSign(lamp, [[0.235, 0], [0.235, 0.05], [0.215, 0.085], [0.165, 0.1], [0.135, 0.125], [0.115, 0.17], [0.075, 0.215], [0, 0.235]], y0, z0, 0.055);
    trim.box(0, y0 - 0.002, z0, 0.5, 0.012, 0.13, BLACK);
    for (const [e, dir] of [[1, FRONT], [-1, REAR]] as const) {
      decal(decals, 'taxiMark', [0, y0 + 0.155, z0 + e * 0.058], dir, 0.12, 0.12);
      decal(decals, 'taxiName', [0, y0 + 0.052, z0 + e * 0.058], dir, 0.4, 0.092);
    }
    for (const s of [-1, 1]) written(s, dark ? 'taxiW' : 'taxi', 0.1, 0.66, 1.16);
    bent(rear, -1, 'taxiMark', -0.63, 0.47, 0.18, 0.18);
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
  if (van) {
    const jak = d.livery === 'jeklungko';
    // Gutter along the roof, pressed ribs over it, rail of the sliding door.
    for (const s of [-1, 1]) {
      const rail = [0, 0.2, 0.4, 0.6, 0.8, 1].map((q) => { const z = lerp(tf - 0.02, tr + 0.02, q); return [s * (wt + 0.024), roofAt(z) - 0.045, z] as V3; });
      for (let i = 0; i + 1 < rail.length; i++) paint.tube(rail[i], rail[i + 1], 0.012, 0.012, 6, W);
      if (!jak) strip(trim, s, cabDoors[2] - 0.02, 0.72, 0.765, zr + 0.1, 0.72, 0.765, BLACK, 0.006);
      // Rubber round each window, and the bar where the two panes slide.
      for (const z of jak ? (s > 0 ? [[-0.46, -1.57]] : [[0.46, -0.37], [-0.46, -1.57]]) : [[0.48, -0.455], [-0.58, -1.57]]) {
        for (const [a, b] of [[z[0], z[0] - 0.022], [(z[0] + z[1]) / 2 + 0.011, (z[0] + z[1]) / 2 - 0.011], [z[1] + 0.022, z[1]]]) on(trim, V.plain, () => pane(s, footAt(a), footAt(b), headAt(a), headAt(b), trim, BLACK, 0.0085, 0, (k.railV ?? 0.92) + 0.004));
      }
      for (const [a, b] of spans(s).map((q) => [q[0], q[1], q[2], q[3]]).map((q) => [q, 0] as const)) on(trim, V.plain, () => pane(s, a[0], a[1], a[2], a[3], trim, BLACK, 0.0088 + b, (k.railV ?? 0.92) - 0.02, (k.railV ?? 0.92) + 0.01));
    }
    for (const u of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const at = (q: number): V3 => { const z = lerp(tf - 0.16, tr + 0.12, q); return [u * wt, roofAt(z) + 0.03 - 0.02 * Math.pow(Math.abs(u), 1.6), z]; };
      for (let i = 0; i < 5; i++) paint.tube(at(i / 5), at((i + 1) / 5), 0.011, 0.011, 6, W);
    }
    if (jak) {
      for (const s of [-1, 1]) {
        written(s, 'jeklungko', 1.04, 0.85, 0.62, 0.155);
        written(s, 'jeklungko', -0.83, 0.95, 0.72, 0.18);
      }
      bent(rear, -1, 'jeklungko', 0, 0.93, 0.7, 0.175);
      // Lit board on the front of the roof.
      const z0 = tf - 0.22, y0 = roofAt(z0) + 0.03;
      roofSign(lamp, [[0.37, 0.022], [0.365, 0.06], [0.33, 0.16], [0.31, 0.178], [0, 0.182]], y0, z0, 0.075);
      trim.box(0, y0 + 0.01, z0, 0.76, 0.028, 0.16, rgb(0x1560c0));
      decal(decals, 'jeklungkoName', [0, y0 + 0.1, z0 + 0.078], FRONT, 0.52, 0.125);
      decal(decals, 'jeklungkoName', [0, y0 + 0.1, z0 - 0.078], REAR, 0.52, 0.125);
    }
  }
  // Where the code of its line goes on an angkot: low on both flanks behind the sliding door, on the
  // back under the window, and on a card behind the windscreen on the kerb side.
  const codes = van ? [
    ...[-1, 1].map((s) => ({ at: side(s, zr + 0.62, 0.6, 0.012), h: (s * Math.PI) / 2, w: 0.64 })),
    { at: rear(0, 0.83, 0.016), h: Math.PI, w: 0.42 },
    { at: [-0.3, beltF + 0.09, cowlZ - 0.14] as V3, h: 0, w: 0.34 },
  ] : undefined;
  if (open) {
    // The cabin behind the open door: lined walls, benches along the sides, pole and step.
    const x1 = cabW - 0.03, xt = wt - 0.03, x0 = -cabW + 0.07, xl = -wt + 0.04, y0 = k.sill + 0.1, y1 = roofAt(0) - 0.07, za = open[0] + 0.3, zb = zr + 0.16;
    const belt = beltAt(0), lining = rgb(0x3b4046), pale = rgb(0x767d82);
    on(trim, V.plain, () => {
      trim.quad([x0, y0, za], [x0, y0, zb], [x0, belt, zb], [x0, belt, za], lining);
      trim.quad([x0, belt, za], [x0, belt, zb], [xl, y1, zb], [xl, y1, za], rgb(0x8b979d)); // daylight in the far windows
      for (const z of [0.42, -0.5, -1.5]) trim.quad([x0 + 0.006, belt, z + 0.045], [x0 + 0.006, belt, z - 0.045], [xl + 0.006, y1, z - 0.045], [xl + 0.006, y1, z + 0.045], lining);
      trim.quad([x0, y1, zb], [xt, y1, zb], [xt, y1, za], [x0, y1, za], pale);
      // End walls lean in above the window line, inside the glass.
      for (const [a, b, xa, xb] of [[y0, belt, x1, x1], [belt, y1, wb - 0.03, xt]]) {
        trim.quad([x0, a, zb], [xa, a, zb], [xb, b, zb], [x0, b, zb], shade(lining, 0.8));
        trim.quad([xa, a, za], [x0, a, za], [x0, b, za], [xb, b, za], shade(lining, 0.6));
      }
      // Jambs of the opening.
      for (const [z, e] of [[open[0], 1], [open[1], -1]] as const) for (const [a, b, xa, xb] of [[y0, belt, cabW - 0.012, cabW - 0.022], [belt, y1, wb, wt - 0.005]]) {
        const p: V3[] = [[xa, a, z], [xa - 0.07, a, z], [xb - 0.07, b, z], [xb, b, z]];
        e > 0 ? trim.quad(p[1], p[0], p[3], p[2], rgb(0x15171a)) : trim.quad(p[0], p[1], p[2], p[3], rgb(0x15171a));
      }
    });
    on(trim, V.ribbed, () => {
      trim.quad([x0, y0, za], [x1, y0, za], [x1, y0, zb], [x0, y0, zb], rgb(0x5b6066));
      trim.box(x1 - 0.045, y0 + 0.012, (open[0] + open[1]) / 2, 0.16, 0.024, open[0] - open[1] - 0.02, rgb(0x9aa0a4)); // tread plate
    });
    const seat = rgb(0x24272b);
    on(trim, V.vinyl, () => {
      trim.box(x0 + 0.2, y0 + 0.36, (za + zb) / 2 - 0.1, 0.36, 0.1, za - zb - 0.3, seat, 0, { bottom: true });
      trim.box(x0 + 0.05, y0 + 0.62, (za + zb) / 2 - 0.1, 0.08, 0.4, za - zb - 0.3, seat);
      trim.box(x1 - 0.24, y0 + 0.36, (open[1] + zb) / 2, 0.36, 0.1, open[1] - zb - 0.1, seat, 0, { bottom: true });
      trim.box(0.33, y0 + 0.55, za - 0.07, 0.46, 0.75, 0.1, seat); // back of the front seat
    });
    on(trim, V.plain, () => {
      const pole = rgb(0xf0a010), z = open[1] + 0.07;
      trim.tube([x1 - 0.09, y0, z], [wt - 0.06, y1, z], 0.016, 0.016, 8, pole);
      trim.tube([x1 - 0.1, y0 + 0.45, z], [x1 - 0.1, y0 + 0.45, z - 0.12], 0.012, 0.012, 6, pole);
      trim.tube([0.1, y1 - 0.05, za - 0.05], [0.1, y1 - 0.05, zb + 0.1], 0.013, 0.013, 6, pole);
    });
  }
  if (k.bus) busDress(d, k, { trim, glass, decals, lamp, side, strip, H, zf, zr, tf, wt, beltF, front, cabW });

  const tw = k.tread ?? (big ? 0.24 : 0.19);
  const x = big ? d.width / 2 - tw / 2 - 0.04 : hw - tw / 2 + 0.03;
  const wheels: V3[] = [];
  for (const z of axles) wheels.push([x, rw, z], [-x, rw, z]);
  const plateY = k.plateY ?? k.sill + 0.17;
  const rp = deck ? null : rear(0, k.plateR ?? plateY + 0.22, 0.022);
  // Holders behind the number plates, lamp over the rear one.
  const fpz = front(0, plateY, 0.03)[2] + (k.bumper?.out ?? 0);
  trim.box(0, plateY, fpz - 0.012, 0.45, 0.24, 0.02, BLACK, 0, { bottom: true });
  if (rp && k.bumper && rp[1] < k.bumper.rear[1]) rp[2] -= k.bumper.out;
  if (rp) {
    trim.box(0, rp[1], rp[2] + 0.012, 0.45, 0.24, 0.02, BLACK, 0, { bottom: true });
    trim.box(0, rp[1] + 0.135, rp[2] - 0.01, 0.3, 0.02, 0.05, k.chrome ? CHROME : BLACK, 0, { bottom: true });
  }
  return {
    beacon, lid,
    nose: flat ? 0.5 : k.hood,
    engine: flat ? [0, Math.min(k.nose, beltF) - 0.15, zf + 0.02] : [0, k.nose + 0.02, zf - k.hood * 0.5],
    paint: paint.build(), trim: trim.build(), glass: glass.build(), decals: decals.build(), tail: tail.build(), lamp: lamp.build(),
    wheel: wheelModel(rw, tw, k.rim), wheelRear: big ? wheelModel(rw, tw + 0.1, 'dual') : undefined,
    wheels,
    codes,
    plates: [
      { y: plateY, z: fpz, w: 0.42, front: true },
      { y: rp ? rp[1] : deckY - 0.2, z: rp ? rp[2] : end - 0.02, w: 0.42, front: false },
    ],
  };
}

/** Lit sign standing across the roof: half its outline from the foot up, and half its depth. */
function roofSign(lamp: MeshBatch, half: Array<[number, number]>, y: number, z: number, deep: number): void {
  const line = [...half, ...half.slice(0, -1).reverse().map(([x, h]) => [-x, h] as [number, number])];
  const mid = half[half.length - 1][1] * 0.42;
  const ring = (q: number, dz: number): V3[] => line.map(([x, h]) => [x * q, y + mid + (h - mid) * q, z + dz]);
  on(lamp, LENS.sign, () => {
    const c: RGB = [0.93, 0.94, 0.95];
    lamp.loft([ring(1, deep * 0.72), ring(1, -deep * 0.72)], c, true, true);
    for (const e of [1, -1]) {
      lamp.loft([ring(1, e * deep * 0.72), ring(0.96, e * deep)], c, true, e < 0);
      const f = ring(0.96, e * deep), m: V3 = [0, y + mid, z + e * deep];
      f.forEach((p, i) => { const o = f[(i + 1) % f.length]; e > 0 ? lamp.triangle(m, p, o, c) : lamp.triangle(m, o, p, c); });
    }
  });
}

interface Bed {
  paint: MeshBatch; trim: MeshBatch; glass: MeshBatch; tail: MeshBatch; lamp: MeshBatch; decals: MeshBatch;
  hw: number; z0: number; z1: number; H: number; rearAxle: number; frontAxle: number; axles: number[]; zr: number;
}

/** What is carried behind the cab: beds, boxes, tanks, tippers, and the frame under them. */
function cargo(d: VehicleDef, k: CarLook, o: Bed): void {
  const { trim, paint, tail, lamp, decals, hw, z0, z1, H } = o;
  const bed = k.bed!, y = bed.floor, len = z1 - z0, zm = (z0 + z1) / 2;
  const col = bed.color === undefined ? W : rgb(bed.color), b = bed.color === undefined ? paint : trim;
  const work = bed.wood ? (b === paint ? PAINT.plank : V.plank) : b === paint ? PAINT.steel : V.steel;
  if (bed.kind === 'tub') {
    // Bed inside the body sides: floor, inner walls, rail caps, wheel boxes.
    const w = hw - 0.12;
    on(trim, V.ribbed, () => trim.box(0, y, zm, w * 2, 0.03, len, DARK));
    for (const s of [-1, 1]) {
      trim.box(s * w, (y + bed.rail!) / 2, zm, 0.03, bed.rail! - y, len, DARK);
      trim.box(s * (hw - 0.085), bed.rail! + 0.006, zm, 0.11, 0.025, len, BLACK);
      trim.box(s * (w - 0.1), y + 0.1, o.rearAxle, 0.2, 0.2, 0.7, DARK);
    }
    for (const z of [z0 + 0.09, z1]) trim.box(0, (y + bed.rail!) / 2, z, w * 2, bed.rail! - y, 0.03, DARK);
    trim.box(0, bed.rail! + 0.006, z0 + 0.05, w * 2, 0.025, 0.08, BLACK);
    // Tie-down hooks, tailgate handle and the step bumper's tread.
    for (const s of [-1, 1]) for (const z of [z0 + len * 0.3, z0 + len * 0.75]) trim.tube([s * (hw - 0.03), bed.rail! + 0.02, z - 0.05], [s * (hw - 0.03), bed.rail! + 0.045, z + 0.05], 0.008, 0.008, 5, CHROME);
    on(trim, V.ribbed, () => trim.box(0, k.sill + 0.21, z0 - 0.05, hw * 1.5, 0.02, 0.12, DARK));
    if (bed.bar) {
      for (const s of [-1, 1]) trim.tube([s * w, bed.rail!, z1 - 0.1], [s * w * 0.94, H - 0.06, z1 - 0.05], 0.03, 0.03, 7, BLACK);
      trim.tube([-w * 0.94, H - 0.06, z1 - 0.05], [w * 0.94, H - 0.06, z1 - 0.05], 0.03, 0.03, 7, BLACK);
    }
    return;
  }
  // Ladder frame, fuel tank, mudflaps, lamps on the tail beam.
  const heavy = !!k.truck, fr = heavy ? 0.42 : 0.38;
  for (const s of [-1, 1]) {
    on(trim, V.steel, () => trim.box(s * fr, y - (heavy ? 0.2 : 0.12), (z0 + o.zr) / 2, 0.07, heavy ? 0.24 : 0.12, o.zr - z0 + 0.3, BLACK, 0, { bottom: true }));
    tail.box(s * (hw - 0.24), y - 0.16, z0 + 0.02, 0.24, 0.1, 0.05, W);
    on(lamp, LENS.amber, () => lamp.box(s * (hw - 0.43), y - 0.16, z0 + 0.018, 0.1, 0.1, 0.05, W));
    trim.box(s * (hw - 0.18), k.wheel * 0.85, Math.min(...o.axles) - k.wheel - 0.1, 0.3, k.wheel, 0.015, BLACK);
  }
  trim.box(0, y - 0.16, z0 + 0.05, hw * 1.9, 0.12, 0.06, DARK, 0, { bottom: true });
  if (heavy) {
    // Axle beams, propeller shaft, leaf springs and air tanks.
    on(trim, V.steel, () => {
      for (const z of o.axles.slice(1)) {
        trim.tube([-hw + 0.3, k.wheel, z], [hw - 0.3, k.wheel, z], 0.07, 0.07, 8, BLACK);
        trim.ball(0, k.wheel, z, 0.19, 0.19, 0.17, BLACK, 12, 8);
        for (const s of [-1, 1]) trim.box(s * fr, k.wheel + 0.13, z, 0.08, 0.07, 0.95, BLACK, 0, { bottom: true });
      }
      trim.tube([0, k.wheel + 0.08, o.zr], [0, k.wheel, o.axles[1]], 0.045, 0.045, 8, GREY);
    });
    for (const z of [0, 0.26]) trim.tube([-hw + 0.62, y - 0.42, o.zr - 0.2 - z], [-hw + 0.62, y - 0.42, o.zr - 0.42 - z], 0.1, 0.1, 10, rgb(0x3c4146), true);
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
    m.tag = work;
    m.box(0, y, zm, hw * 2 - 0.02, 0.07, len, shade(c, 0.8), 0, { bottom: true });
    on(trim, bed.wood ? V.plank : V.steel, () => trim.box(0, y + 0.04, zm, hw * 2 - 0.1, 0.012, len - 0.08, bed.wood ? rgb(0x7a6148) : GREY));
    for (const s of [-1, 1]) {
      m.box(s * (hw - 0.025), y + h / 2, zm, 0.04, h, len, c);
      for (let i = 0; i <= ribs; i++) m.box(s * (hw - 0.002), y + h / 2, lerp(z0 + 0.04, z1 - 0.04, i / ribs), 0.03, h, 0.06, shade(c, 0.86));
      m.box(s * (hw - 0.02), y + h, zm, 0.06, 0.05, len, shade(c, 0.86));
    }
    m.box(0, y + h / 2, z0 + 0.02, hw * 2 - 0.04, h, 0.04, c);
    m.box(0, y + h / 2, z1 - 0.02, hw * 2 - 0.04, h, 0.04, c);
    if (h > 0.6) for (const q of [-0.8, -0.27, 0.27, 0.8]) m.box(q * hw, y + h / 2, z0 - 0.006, 0.06, h, 0.03, shade(c, 0.86)); // tailgate posts
    m.tag = m === paint ? PAINT.gloss : 0;
    // Hinges, latches and rope hooks along the bottom edge.
    for (const s of [-1, 1]) {
      const n = Math.max(3, Math.round(len / 0.7));
      for (let i = 0; i < n; i++) on(trim, V.steel, () => trim.box(s * (hw + 0.006), y - 0.02, lerp(z0 + 0.25, z1 - 0.25, i / (n - 1)), 0.03, 0.07, 0.05, GREY));
      on(trim, V.steel, () => trim.box(s * (hw - 0.05), y + h * 0.75, z0 - 0.012, 0.06, 0.12, 0.03, GREY));
    }
  };
  switch (bed.kind) {
    case 'deck': { // low drop-side bed of a small pickup, with a frame behind the window
      const h = bed.wall ?? 0.31;
      wall(h, 4, col, b);
      // Two pressed swages along each side, ribbed steel floor.
      for (const s of [-1, 1]) for (const v of [0.34, 0.66]) on(b, work, () => b.box(s * (hw + 0.002), y + h * v, zm, 0.014, 0.025, len - 0.12, shade(col, 0.95)));
      on(trim, V.ribbed, () => trim.box(0, y + 0.05, zm, hw * 2 - 0.12, 0.008, len - 0.1, GREY));
      for (const s of [-1, 1]) {
        for (const z of [z0 + len * 0.3, z0 + len * 0.7]) trim.box(s * (hw + 0.004), y + h - 0.06, z, 0.02, 0.09, 0.05, GREY);
        trim.tube([s * (hw - 0.09), y + h, z1 - 0.03], [s * (hw - 0.12), H - 0.12, z1 - 0.03], 0.018, 0.018, 6, BLACK);
      }
      for (const v of [0.5, 1]) trim.tube([-hw + 0.11, lerp(y + h, H - 0.12, v), z1 - 0.03], [hw - 0.11, lerp(y + h, H - 0.12, v), z1 - 0.03], 0.016, 0.016, 6, BLACK);
      badge(decals, d.badge[1], [0, y + h * 0.5, z0 - 0.004], REAR, 0.8);
      if (bed.load) {
        // A tradesman's load: cartons, plastic crates with their slots, a sack or two.
        const at = (i: number): V3 => [(i % 2 ? 1 : -1) * hw * 0.46, y + 0.21 + (i > 3 ? 0.32 : 0), z0 + 0.42 + Math.floor((i % 4) / 2) * 0.66];
        for (let i = 0; i < 6; i++) {
          const [bx, bry, bz] = at(i);
          if (i % 3 === 2) {
            const c = rgb(i > 3 ? 0x2f6f4f : 0xb3272d);
            on(trim, V.plain, () => trim.box(bx, bry, bz, hw * 0.78, 0.3, 0.54, c));
            for (const q of [-0.09, 0, 0.09]) on(trim, V.plain, () => trim.box(bx, bry + q, bz, hw * 0.785, 0.035, 0.545, shade(c, 0.35)));
          } else {
            on(trim, V.canvas, () => trim.box(bx, bry, bz, hw * 0.8, 0.31, 0.56, rgb(i % 2 ? 0x9c7443 : 0xb58a55), i * 0.05));
            on(trim, V.plain, () => trim.box(bx, bry, bz, hw * 0.804, 0.313, 0.05, rgb(0xc9a26a), i * 0.05)); // tape
          }
        }
        on(trim, V.tarp, () => trim.ball(0, y + 0.18, z0 + len * 0.82, hw * 0.55, 0.17, 0.24, rgb(0xd8d2bf), 14, 8));
      }
      return;
    }
    case 'bak': { // high-sided cargo bed with a tarpaulin lashed over the load
      const h = bed.wall ?? 1.1;
      wall(h, Math.round(len / 0.55), col, b);
      on(b, work, () => { for (const v of [0.35, 0.68]) for (const s of [-1, 1]) b.box(s * (hw - 0.001), y + h * v, zm, 0.02, 0.05, len, shade(col, 0.9)); });
      if (bed.load) {
        const tarp = rgb(bed.load);
        const rows = Math.max(8, Math.round(len / 0.45));
        const over = (u: number, q: number, out = 0): V3 => {
          const ends = Math.min(1, Math.min(q, 1 - q) * 5), lump = 0.05 * Math.sin(q * 23 + u * 3) + 0.03 * Math.sin(q * 41 - u * 5);
          const a = Math.abs(u), rise = (0.2 + 0.24 * Math.sqrt(ends) + lump) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(a, 1), 2.6)), 0.6);
          return a > 1 ? [Math.sign(u) * (hw + 0.02 + out), y + h - (a - 1), lerp(z0 - 0.01, z1 - 0.05, q)] : [u * (hw + 0.015), y + h + 0.03 + rise + out, lerp(z0 - 0.01, z1 - 0.05, q)];
        };
        const cut = [-1.16, -1, -0.8, -0.35, 0, 0.35, 0.8, 1, 1.16];
        on(trim, V.tarp, () => trim.loft(Array.from({ length: rows + 1 }, (_, j) => cut.map((u) => over(u, j / rows))), tarp, false, true));
        // Rope thrown over it and down to the hooks.
        for (let j = 1; j < rows; j += 2) for (let i = 0; i + 1 < cut.length; i++) trim.tube(over(cut[i], j / rows, 0.012), over(cut[i + 1], j / rows, 0.012), 0.009, 0.009, 4, rgb(0xc8b88f));
      } else on(trim, V.plank, () => trim.box(0, y + 0.05, zm, hw * 1.9, 0.03, len - 0.1, rgb(0x6b5a43)));
      truckArt(d, decals, [0, y + h * 0.55, z0 - 0.024], hw);
      return;
    }
    case 'box': case 'wing': { // aluminium box with corner posts, rivet lines, rear doors
      const h = H - y - 0.04, c = col === W ? rgb(0xeef0ef) : col;
      on(trim, V.sheet, () => trim.box(0, y + h / 2, zm, hw * 2 - 0.02, h, len, c, 0, { bottom: true }));
      for (const q of [0.03, h - 0.03]) trim.box(0, y + q, zm, hw * 2 + 0.012, 0.07, len + 0.012, GREY);
      for (const s of [-1, 1]) {
        for (const z of [z0 + 0.03, z1 - 0.03]) trim.box(s * (hw - 0.02), y + h / 2, z, 0.06, h, 0.07, GREY);
        if (bed.kind === 'wing') trim.box(s * (hw - 0.004), y + h * 0.42, zm, 0.014, 0.04, len, GREY);
        if (bed.kind === 'wing') {
          // Wing body: hinged roof edge, drop gates below with their latches.
          trim.tube([s * (hw - 0.01), y + h - 0.02, z0], [s * (hw - 0.01), y + h - 0.02, z1], 0.03, 0.03, 7, GREY);
          for (let i = 1; i < 4; i++) trim.box(s * (hw - 0.002), y + h * 0.2, lerp(z0, z1, i / 4), 0.02, h * 0.4, 0.05, GREY);
          for (let i = 0; i < 8; i++) trim.box(s * (hw + 0.002), y + h * 0.38, lerp(z0, z1, (i + 0.5) / 8), 0.025, 0.12, 0.05, DARK);
        }
        // Side marker lamps under the edge; three hinges on each rear door.
        for (let i = 0; i < 4; i++) on(lamp, LENS.amber, () => lamp.box(s * (hw + 0.004), y + 0.03, lerp(z0 + 0.3, z1 - 0.3, i / 3), 0.012, 0.03, 0.07, W));
        for (const v of [0.18, 0.5, 0.82]) trim.box(s * (hw - 0.05), y + h * v, z0 - 0.014, 0.1, 0.06, 0.02, GREY);
        trim.box(s * (hw - 0.1), y - 0.02, z0 - 0.03, 0.12, 0.1, 0.05, RUBBER); // dock buffers
        trim.tube([s * hw * 0.32, y + 0.1, z0 - 0.02], [s * hw * 0.32, y + h - 0.1, z0 - 0.02], 0.016, 0.016, 6, CHROME);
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
      on(trim, V.plain, () => trim.loft(stations.map(([z, q]) => ring(z, q)), c));
      // White belt round the lower half, weld seams, hose tubes, valve cabinet.
      on(trim, V.plain, () => {
        const lowRing = (z: number): V3[] => ring(z, 1.004).filter((_, i) => i >= seg / 2 && i <= seg).concat([ring(z, 1.004)[0]]);
        trim.loft([lowRing(z0 + 0.17), lowRing(zm), lowRing(z1 - 0.15)], rgb(0xe9ebea), false);
      });
      for (const q of [0.2, 0.4, 0.6, 0.8]) on(trim, V.steel, () => trim.loft([ring(lerp(z0, z1, q) - 0.02, 1.008), ring(lerp(z0, z1, q) + 0.02, 1.008)], SILVER));
      for (const s of [-1, 1]) trim.tube([s * (hw - 0.14), y - 0.02, z0 + 0.3], [s * (hw - 0.14), y - 0.02, z1 - 0.3], 0.07, 0.07, 10, SILVER, true);
      trim.box(hw - 0.3, y - 0.25, z0 + 0.55, 0.4, 0.4, 0.5, SILVER, 0, { bottom: true });
      for (let i = 0; i < 3; i++) trim.tube([hw - 0.09, y - 0.3, z0 + 0.4 + i * 0.15], [hw - 0.04, y - 0.3, z0 + 0.4 + i * 0.15], 0.05, 0.05, 8, DARK, true);
      for (const s of [-1, 1]) trim.tube([s * hw * 0.62, y + h + 0.12, z0 + 0.4], [s * hw * 0.62, y + h + 0.12, z1 - 0.4], 0.014, 0.014, 5, SILVER); // hand rails
      for (const q of [0.25, 0.5, 0.75]) trim.tube([0, y + h + 0.05, lerp(z0, z1, q)], [0, y + h + 0.2, lerp(z0, z1, q)], 0.2, 0.2, 14, SILVER, true);
      on(trim, V.ribbed, () => trim.box(hw * 0.5, y + h + 0.06, zm, 0.36, 0.03, len * 0.86, GREY));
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
      on(b, work, () => b.box(0, y + h + 0.1, z1 + 0.22, hw * 1.8, 0.06, 0.62, shade(c, 0.9), 0, { bottom: true }));
      trim.tube([0, y - 0.1, z1 - 0.1], [0, y + h * 0.85, z1 + 0.05], 0.09, 0.075, 12, SILVER, true); // hoist ram
      for (const s of [-1, 1]) on(trim, V.steel, () => trim.tube([s * (hw - 0.1), y + h - 0.06, z0 - 0.03], [s * (hw - 0.02), y + h - 0.06, z0 - 0.03], 0.045, 0.045, 8, DARK, true)); // tailgate pivots
      trim.box(0, y - 0.12, zm, 0.5, 0.18, len * 0.9, BLACK, 0, { bottom: true });
      on(trim, V.load, () => trim.loft(Array.from({ length: 7 }, (_, j) => [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u, i) => [u * (hw - 0.05), y + h * 0.8 + 0.42 * (1 - u * u) * (1 - Math.pow(j / 3 - 1, 2) * 0.8) + (((i * 7 + j * 5) % 4) - 1.5) * 0.03, lerp(z0 + 0.06, z1 - 0.06, j / 6)] as V3)), (r, i) => shade(rgb(0x7d6a50), 0.8 + (((r * 5 + i * 3) % 5) / 5) * 0.35), false, true));
      truckArt(d, decals, [0, y + h * 0.55, z0 - 0.024], hw);
      return;
    }
    case 'mixer': { // concrete mixer drum, tilted, with spiral bands and a chute
      const seg = 26, c = rgb(bed.color ?? 0xe9ebea), r = Math.min(hw * 0.94, (H - y) * 0.52);
      const st: Array<[number, number, number]> = [[0, 0.3, 0.34], [0.05, 0.45, 0.34], [0.28, 0.92, 0.42], [0.45, 1, 0.5], [0.62, 0.95, 0.58], [0.86, 0.6, 0.7], [1, 0.42, 0.78], [1, 0.05, 0.78]];
      on(trim, V.drum, () => trim.loft(st.map(([q, s, hy]) => Array.from({ length: seg }, (_, i) => {
        const a = (i / seg) * Math.PI * 2;
        return [Math.cos(a) * r * s, y + (H - y) * hy + 0.12 + Math.sin(a) * r * s, lerp(z1 - 0.35, z0 + 0.35, q)] as V3;
      })), c, true, true));
      on(trim, V.steel, () => trim.box(0, y + 0.35, z1 - 0.2, 0.8, 0.8, 0.3, GREY, 0, { bottom: true }));
      // Water tank, filling hopper on its frame, ladder and support rollers.
      trim.tube([-0.75, y + 0.62, z1 - 0.12], [0.75, y + 0.62, z1 - 0.12], 0.24, 0.24, 14, rgb(0x2a62a8), true);
      on(trim, V.steel, () => {
        for (const flip of [true, false]) trim.loft([0.2, 0.42].map((q, j) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [u * q, y + (H - y) * (0.86 + j * 0.13), z0 + 0.36 + v * q * 0.7] as V3)), GREY, true, flip);
        for (const s of [-1, 1]) trim.ball(s * 0.45, y + (H - y) * 0.42, z0 + 1.1, 0.12, 0.12, 0.09, DARK, 10, 7);
        for (let i = 0; i < 6; i++) trim.box(-0.72, y + 0.2 + i * 0.24, z0 + 0.3, 0.02, 0.025, 0.3, GREY);
      });
      for (const s of [-1, 1]) trim.tube([s * 0.5, y, z0 + 0.4], [s * 0.35, y + (H - y) * 0.7, z0 + 0.5], 0.05, 0.05, 6, GREY);
      on(trim, V.steel, () => trim.tube([0, y + (H - y) * 0.62, z0 + 0.25], [0.15, y + 0.1, z0 - 0.0], 0.2, 0.16, 10, GREY));
      return;
    }
    case 'army': { // troop carrier: olive canvas over hoops, benches inside
      const tarp = rgb(0x56603c), h = 0.42, top = H - 0.08;
      on(trim, V.steel, () => trim.box(0, y + h / 2, zm, hw * 2 - 0.02, h, len, shade(tarp, 0.85), 0, { bottom: true }));
      // Cover sagging a little between five hoops, laced along the bottom edge.
      const arch = (q: number): V3[] => {
        const dip = 0.035 * Math.abs(Math.sin(q * Math.PI * 4));
        return [[-1, 0], [-1.005, 0.4], [-0.98, 0.82], [-0.86, 0.97], [-0.4, 1.02], [0, 1.03], [0.4, 1.02], [0.86, 0.97], [0.98, 0.82], [1.005, 0.4], [1, 0]].map(([u, v]) =>
          [u * (hw - 0.01 - dip * (v > 0 ? 1 : 0)), lerp(y + h - 0.08, top, v) - dip * (v > 0.9 ? 1 : 0), lerp(z0 + 0.03, z1 - 0.02, q)] as V3);
      };
      on(trim, V.canvas, () => {
        for (const flip of [true, false]) trim.loft(Array.from({ length: 17 }, (_, i) => arch(i / 16)), flip ? tarp : shade(tarp, 0.6), false, flip);
        const f = arch(1), m: V3 = [0, (y + h + top) / 2, z1 - 0.02];
        for (let i = 0; i + 1 < f.length; i++) trim.triangle(m, f[i], f[i + 1], tarp), trim.triangle(m, f[i + 1], f[i], tarp);
        for (const s of [-1, 1]) trim.box(s * hw * 0.8, (y + h + top) / 2, z0 + 0.05, hw * 0.34, top - y - h, 0.03, shade(tarp, 0.92)); // flaps tied back
      });
      for (const s of [-1, 1]) {
        on(trim, V.plank, () => trim.box(s * (hw - 0.32), y + h + 0.1, zm, 0.36, 0.05, len - 0.3, rgb(0x6b5a43)));
        for (let i = 0; i < 9; i++) trim.box(s * (hw + 0.004), y + h - 0.1, lerp(z0 + 0.2, z1 - 0.2, i / 8), 0.012, 0.09, 0.02, rgb(0xb8ae8a));
        decal(decals, 'tni', [s * (hw + 0.004), y + h / 2 - 0.06, z1 - 0.7], flank(s), 0.8);
        // Jerrycans strapped behind the cab.
        on(trim, V.steel, () => trim.box(s * (hw - 0.16), y - 0.02, z1 + 0.02, 0.18, 0.44, 0.14, shade(tarp, 0.7), 0, { bottom: true }));
      }
    }
  }
}

/** Slogan and scenery painted on the tailgate, as on so many trucks here. */
function truckArt(d: VehicleDef, decals: MeshBatch, at: V3, hw: number): void {
  const art: DecalKey[] = ['bakGunung', 'bakDoa', 'bakRindu', 'bakSawah'];
  decal(decals, art[[...d.label].reduce((h, c) => h + c.charCodeAt(0), 0) % art.length], at, REAR, hw * 1.72, hw * 0.52);
  badge(decals, d.badge[0], [at[0], at[1] - hw * 0.36, at[2]], REAR, hw * 0.8);
}

interface BusCtx {
  trim: MeshBatch; glass: MeshBatch; decals: MeshBatch; lamp: MeshBatch; side: (s: number, z: number, y: number, out?: number) => V3; H: number; zf: number; zr: number; tf: number; wt: number; beltF: number; cabW: number;
  front: (p: number, y: number, out?: number) => V3;
  strip: (b: MeshBatch, s: number, z0: number, l0: number, h0: number, z1: number, l1: number, h1: number, col: RGB, out: number) => void;
}

/** Bodywork of a coach: sweeping stripes, luggage doors, roof units, route board. */
function busDress(d: VehicleDef, k: CarLook, o: BusCtx): void {
  const { trim, decals, lamp, H, zf, zr, tf, wt, beltF, strip, front } = o;
  const [c1, c2] = k.bus!.stripes.map(rgb);
  for (const s of [-1, 1]) {
    strip(trim, s, zf - 1.2, k.sill + 0.05, k.sill + 0.1, zr + 2.6, k.sill + 0.05, beltF - 0.22, c1, 0.006);
    strip(trim, s, zr + 2.6, k.sill + 0.05, beltF - 0.22, zr + 0.4, k.sill + 0.05, beltF - 0.03, c1, 0.006);
    strip(trim, s, zf - 2.4, k.sill + 0.13, k.sill + 0.16, zr + 2.6, beltF - 0.2, beltF - 0.1, c2, 0.009);
    // Luggage bay doors between the axles, passenger doors at the front (left side of the road).
    for (let z = 1.4; z > -1.6; z -= 1.15) {
      strip(trim, s, z, k.sill + 0.08, beltF - 0.2, z - 0.014, k.sill + 0.08, beltF - 0.2, BLACK, 0.011);
      if (z > -0.8) strip(trim, s, z - 0.5, k.sill + 0.16, k.sill + 0.2, z - 0.66, k.sill + 0.16, k.sill + 0.2, DARK, 0.016); // flap handle
    }
    // Skirt moulding, amber side markers, vents over the engine at the back.
    strip(trim, s, zf - 1.8, k.sill, k.sill + 0.045, zr + 0.5, k.sill, k.sill + 0.045, SILVER, 0.012);
    for (let i = 0; i < 5; i++) on(lamp, LENS.amber, () => strip(lamp, s, zf - 2.2 - i * 1.9, k.sill + 0.06, k.sill + 0.1, zf - 2.32 - i * 1.9, k.sill + 0.06, k.sill + 0.1, W, 0.018));
    on(trim, V.mesh, () => strip(trim, s, zr + 1.5, k.sill + 0.16, beltF - 0.32, zr + 0.6, k.sill + 0.16, beltF - 0.32, BLACK, 0.014));
    badge(decals, d.badge[0], [s * (o.cabW + 0.02), beltF - 0.28, 0.6], flank(s), 1.5);
  }
  // Two-leaf door: rubber frame, glass in both leaves, grab bars.
  strip(trim, 1, zf - 0.75, k.sill - 0.05, beltF - 0.02, zf - 1.65, k.sill - 0.05, beltF - 0.02, rgb(0x17181a), 0.013);
  for (const z of [zf - 0.8, zf - 1.24]) {
    on(o.glass, 0, () => strip(o.glass, 1, z, k.sill + 0.12, beltF - 0.06, z - 0.36, k.sill + 0.12, beltF - 0.06, GLASS, 0.018));
    const g = o.side(1, z - 0.3, k.sill + 0.5, 0.04), q = o.side(1, z - 0.3, beltF - 0.2, 0.04);
    trim.tube(g, q, 0.011, 0.011, 6, CHROME);
  }
  strip(trim, 1, zf - 1.19, k.sill - 0.05, beltF - 0.02, zf - 1.21, k.sill - 0.05, beltF - 0.02, SILVER, 0.018);
  // Air conditioning on the roof.
  trim.box(0, H + 0.06, -0.6, wt * 1.35, 0.2, 2.6, rgb(0xe3e6e6));
  for (let i = 0; i < 4; i++) {
    on(trim, V.mesh, () => trim.box(0, H + 0.165, -1.5 + i * 0.6, wt * 0.9, 0.012, 0.44, DARK));
    for (const s of [-1, 1]) trim.tube([s * wt * 0.24, H + 0.165, -1.5 + i * 0.6], [s * wt * 0.24, H + 0.18, -1.5 + i * 0.6], 0.17, 0.17, 14, DARK, true); // fans
  }
  for (const z of [2.2, -3.4]) trim.box(0, H + 0.02, z, 0.8, 0.07, 0.75, rgb(0xd9dcdc)); // roof hatches
  if (k.bus!.board) {
    const y = H - 0.27, z = tf + (k.bow ?? 0.1) * 0.6 + 0.03;
    trim.box(0, y, z, 1.7, 0.26, 0.05, rgb(0x101214));
    decal(decals, 'route', [0, y, z + 0.03], FRONT, 1.5, 0.22);
    trim.box(0, y, z + 0.027, 1.6, 0.2, 0.002, rgb(0xe0a514));
  }
  for (const s of [-1, 1]) {
    const p = front(s * 0.88, H - 0.12);
    on(o.lamp, LENS.amber, () => o.lamp.box(p[0] * 0.9, H - 0.08, tf - 0.1, 0.12, 0.05, 0.06, W));
  }
}

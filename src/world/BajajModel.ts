// The bajaj: a three-wheeled taxi with an open cabin. Pressed-steel nose and
// tub in the body colour, half doors, a vinyl hood over tubes, handlebars and a
// bench behind the driver. Faces +z, centred on the ground.

import type { VehicleDef } from '../game/Fleet';
import { decal, wrapDecal } from './Brands';
import { lens } from './CarModel';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import { LENS, on, TrimBatch, V } from './MotorSkin';
import type { VehicleParts } from './VehicleFactory';
import { wheelModel } from './WheelModel';

type V3 = [number, number, number];

const W: RGB = [1, 1, 1];
const BLACK = rgb(0x17181a);
const DARK = rgb(0x2a2c2f);
const CHROME = rgb(0xc9ced1);
const LINING = rgb(0x24272a);
const HOOD = rgb(0x34363a);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A sheet seen from both sides: `out` on the side away from `from`, `inside` on the other. */
function sheet(b: MeshBatch, rows: V3[][], from: V3, out: RGB, lining?: { b: MeshBatch; col: RGB }): void {
  let sum = 0;
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < rows[0].length; i++) {
    const a = rows[r][i], c = rows[r + 1][i + 1], p = rows[r][i + 1], q = rows[r + 1][i];
    const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    sum += (e[1] * f[2] - e[2] * f[1]) * (a[0] - from[0]) + (e[2] * f[0] - e[0] * f[2]) * (a[1] - from[1]) + (e[0] * f[1] - e[1] * f[0]) * (a[2] - from[2]);
  }
  b.loft(rows, out, false, sum < 0);
  if (lining) lining.b.loft(rows, lining.col, false, sum >= 0);
}

/** `open`: without the hatch over the engine at the back. */
export function bajajModel(d: VehicleDef, open = false): VehicleParts {
  const paint = new MeshBatch(), trim = new TrimBatch(), glass = new MeshBatch(), tail = new MeshBatch(), lamp = new MeshBatch(), decals = new MeshBatch();
  const L = d.length, end = -L / 2, rearZ = end + d.rearOverhang, frontZ = rearZ + d.wheelbase, r = 0.212;
  const core: V3 = [0, 0.8, 0];
  const inner = { b: trim, col: LINING };
  glass.tag = 0;

  // --- Nose: narrow over the front wheel, full width at the lamps ----------------
  const LEVEL = [0.32, 0.4, 0.48, 0.58, 0.68, 0.8, 0.92, 1.0, 1.06];
  const WIDE = [0.4, 0.46, 0.52, 0.565, 0.59, 0.602, 0.6, 0.592, 0.582];
  const NOSE = [0.8, 0.9, 1.03, 1.13, 1.18, 1.2, 1.185, 1.16, 1.125];
  const along = (t: number[], y: number) => {
    const i = Math.max(0, Math.min(LEVEL.length - 2, LEVEL.findIndex((q) => q > y) - 1 + (y >= LEVEL[LEVEL.length - 1] ? LEVEL.length : 0)));
    return lerp(t[i], t[i + 1], Math.max(0, Math.min(1, (y - LEVEL[i]) / (LEVEL[i + 1] - LEVEL[i]))));
  };
  const back = 0.6, N = 2.9;
  /** On the nose: q -1..1 across it, standing `out` from the metal. */
  const nose = (q: number, y: number, out = 0): V3 => {
    const w = along(WIDE, y), deep = along(NOSE, y) - back, a = Math.min(1, Math.abs(q)), f = Math.pow(1 - Math.pow(a, N), 1 / N);
    const nx = Math.pow(a, N - 1) / w, nz = Math.pow(f, N - 1) / deep, l = Math.hypot(nx, nz) || 1;
    return [Math.sign(q) * (a * w + (nx / l) * out), y, back + deep * f + (nz / l) * out];
  };
  const across = [0, 0.2, 0.4, 0.55, 0.68, 0.79, 0.87, 0.93, 0.97, 0.99, 1];
  const qs = [...across.slice(1).reverse().map((q) => -q), ...across];
  sheet(paint, LEVEL.map((y) => qs.map((q) => nose(q, y))), [0, 0.7, 0.6], W, inner);
  /** Patch on the nose; both halves when `twice`. */
  const patch = (b: MeshBatch, q0: number, b0: number, t0: number, q1: number, b1: number, t1: number, col: RGB, out: number, twice = true) => {
    const n = Math.max(2, Math.ceil(Math.abs(q1 - q0) / 0.09));
    for (const s of twice ? [-1, 1] : [1]) sheet(b, [0, 0.5, 1].map((v) => Array.from({ length: n + 1 }, (_, i) => nose(s * lerp(q0, q1, i / n), lerp(lerp(b0, b1, i / n), lerp(t0, t1, i / n), v), out))), [0, 0.8, 0.5], col);
  };
  // Black mask round the lamps, dipping in the middle, where the name stands.
  const mask = on.bind(null, trim, V.plain);
  mask(() => {
    patch(trim, 0, 0.6, 0.96, 0.32, 0.62, 0.95, BLACK, 0.014);
    patch(trim, 0.32, 0.62, 0.95, 0.46, 0.7, 0.94, BLACK, 0.014);
    patch(trim, 0.46, 0.7, 0.94, 0.95, 0.72, 0.92, BLACK, 0.014);
  });
  wrapDecal(decals, 'bajaiName', (u, v) => nose((u - 0.5) * 0.52, 0.645 + v * 0.078, 0.02));
  for (const s of [-1, 1]) {
    const c = nose(s * 0.6, 0.822, 0);
    trim.tube([c[0], c[1], c[2] - 0.06], [c[0], c[1], c[2] + 0.034], 0.1, 0.094, 20, CHROME, true);
    trim.tube([c[0], c[1], c[2] - 0.04], [c[0], c[1], c[2] + 0.02], 0.122, 0.112, 20, BLACK);
    lens(lamp, [c[0], c[1], c[2] + 0.034], 0.086, 0.086, 0.022);
    on(lamp, LENS.amber, () => sheet(lamp, [0.755, 0.822, 0.89].map((y) => [0.85, 0.9, 0.945, 0.975].map((q) => nose(s * q, y, 0.026))), [0, 0.8, 0.5], W));
    mask(() => patch(trim, 0.84, 0.742, 0.902, 0.985, 0.742, 0.902, BLACK, 0.019));
  }
  // Seam under the mask and the crease above the wheel.
  mask(() => patch(trim, 0, 0.985, 0.991, 1, 0.985, 0.991, rgb(0x0a0b0c), 0.002));

  // --- Front wheel: mudguard and trailing arm ---------------------------------------
  const guard = (a: number, u: number, drop = 0): V3 => {
    const R = r + 0.055 + 0.022 * (1 - u * u) - drop;
    return [u * 0.098, r + Math.sin(a) * R, frontZ + Math.cos(a) * R];
  };
  const arc = Array.from({ length: 13 }, (_, i) => lerp(0.02, 2.5, i / 12));
  sheet(paint, arc.map((a) => [-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((u) => guard(a, u))), [0, r, frontZ], W, inner);
  for (const s of [-1, 1]) sheet(paint, arc.map((a) => [guard(a, s), guard(a, s, 0.05)]), [0, r, frontZ], W, inner);
  for (const s of [-1, 1]) {
    trim.tube([s * 0.085, r, frontZ], [s * 0.085, 0.36, frontZ - 0.3], 0.022, 0.026, 8, BLACK);
    trim.tube([s * 0.1, r + 0.02, frontZ - 0.03], [s * 0.1, 0.5, frontZ - 0.13], 0.017, 0.022, 8, BLACK);
  }
  trim.tube([-0.1, r, frontZ], [0.1, r, frontZ], 0.018, 0.018, 8, CHROME, true);
  trim.box(0, 0.23, frontZ - r - 0.075, 0.17, 0.2, 0.012, rgb(0x202123));

  // --- Windscreen -------------------------------------------------------------------------
  const Y0 = 1.045, Y1 = 1.585;
  const screen = (u: number, v: number, out = 0): V3 => [u * lerp(0.575, 0.53, v), lerp(Y0, Y1, v), lerp(1.125, 0.95, v) - 0.17 * Math.pow(Math.abs(u), 3.2) + out];
  const us = [-1, -0.92, -0.8, -0.6, -0.3, 0, 0.3, 0.6, 0.8, 0.92, 1];
  on(trim, V.screen, () => sheet(trim, [0.05, 0.35, 0.65, 0.95].map((v) => us.map((u) => screen(u * 0.97, v))), core, rgb(0x59666d), { b: trim, col: rgb(0x59666d) }));
  const frame = (u0: number, u1: number, v0: number, v1: number, b: MeshBatch, col: RGB, out: number) => {
    const n = Math.max(1, Math.round((u1 - u0) / 0.2)), m = Math.max(1, Math.round((v1 - v0) / 0.3));
    sheet(b, Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => screen(lerp(u0, u1, i / n), lerp(v0, v1, j / m), out))), core, col, inner);
  };
  frame(-1, 1, 0, 0.09, paint, W, 0.006);
  frame(-1, 1, 0.92, 1, paint, W, 0.006);
  for (const s of [-1, 1]) {
    frame(s < 0 ? -1 : 0.9, s < 0 ? -0.9 : 1, 0.05, 0.96, paint, W, 0.006);
    mask(() => frame(s < 0 ? -0.905 : 0.885, s < 0 ? -0.885 : 0.905, 0.08, 0.93, trim, BLACK, 0.009));
    for (let i = 0; i < 4; i++) paint.tube(screen(s, i / 4), screen(s, (i + 1) / 4), 0.026, 0.026, 8, W);
  }
  mask(() => { frame(-0.9, 0.9, 0.085, 0.105, trim, BLACK, 0.009); frame(-0.9, 0.9, 0.905, 0.925, trim, BLACK, 0.009); });
  // Top of the nose: body colour out to the glass, padded shelf inside.
  const shelf = (k: number, y: number) => qs.map((q) => { const p = nose(q, 1.06); return [p[0] * k, y, back + (p[2] - back) * k] as V3; });
  sheet(paint, [shelf(1, 1.06), shelf(0.93, 1.066)], [0, 0, 0.8], W);
  sheet(trim, [shelf(0.93, 1.066), shelf(0.5, 1.05), shelf(0.02, 1.04)], [0, 0, 0.8], DARK);
  // One long wiper from the top corner.
  mask(() => {
    trim.tube(screen(-0.42, 0.93, 0.02), screen(0.12, 0.13, 0.022), 0.008, 0.006, 5, BLACK);
    trim.tube(screen(-0.2, 0.66, 0.018), screen(0.18, 0.09, 0.018), 0.011, 0.011, 5, BLACK);
    trim.ball(...screen(-0.42, 0.93, 0.012), 0.022, 0.022, 0.016, BLACK, 8, 5);
  });

  // --- Half doors, sill, tub ------------------------------------------------------------------
  const doorEnd = 0.2, tubFront = -0.16;
  const doorTop = (z: number) => lerp(0.95, 1.06, Math.max(0, (z - doorEnd) / (back - doorEnd)));
  const flankAt = (s: number, z: number, y: number, out = 0): V3 => [s * (Math.max(along(WIDE, y), lerp(0.55, 0.585, Math.min(1, (y - 0.32) / 0.3))) + out), y, z];
  for (const s of [-1, 1]) {
    const from: V3 = [0, 0.7, 0.4];
    sheet(paint, [0, 0.08, 0.2, 0.45, 0.75, 1].map((v) => [back, 0.46, 0.33, doorEnd].map((z) => {
      const y = lerp(0.32, doorTop(z), v), a = flankAt(s, z, y), n = nose(s, y);
      return z === back ? n : a;
    })), from, W, inner);
    paint.tube([s * 0.592, 1.06, back], [s * 0.6, 0.95, doorEnd], 0.018, 0.018, 8, W);
    paint.tube([s * 0.6, 0.95, doorEnd], [s * 0.555, 0.32, doorEnd], 0.018, 0.018, 8, W);
    mask(() => {
      for (const z of [back - 0.03, doorEnd + 0.045]) sheet(trim, [0.05, 0.3, 0.6, 0.93].map((v) => [z, z - 0.007].map((q) => flankAt(s, q, lerp(0.32, doorTop(q), v), 0.004))), from, rgb(0x0a0b0c));
      sheet(trim, [0.355, 0.362].map((y) => [back - 0.03, 0.4, doorEnd + 0.045].map((z) => flankAt(s, z, y, 0.004))), from, rgb(0x0a0b0c));
    });
    trim.box(s * 0.612, 0.9, doorEnd + 0.09, 0.02, 0.026, 0.09, BLACK);
    wrapDecal(decals, 'kota', (u, v) => flankAt(s, 0.41 - s * (u - 0.5) * 0.21, lerp(0.52, 0.79, v), 0.007), 3, 5);
    paint.box(s * 0.545, 0.305, (doorEnd + tubFront) / 2, 0.09, 0.06, doorEnd - tubFront + 0.08, W, 0, { bottom: true });
  }
  on(trim, V.ribbed, () => trim.box(0, 0.3, 0.32, 1.02, 0.03, 1.16, DARK, 0, { bottom: true }));
  // Tub round the bench and the engine, rounded at the back corners.
  const turn = -1.02;
  const tub = (t: number, y: number, out = 0): V3 => {
    // t 0 at the left front edge, round the tail to 1 at the right front edge.
    const h = Math.abs(t - 0.5) * 2, s = t < 0.5 ? 1 : -1, w = 0.615 - 0.02 * Math.pow(Math.max(0, (0.5 - y) / 0.2), 2) - 0.015 * Math.max(0, (y - 0.8) / 0.2);
    if (h > 0.5) return [s * (w + out), y, lerp(turn, tubFront - 0.07 * Math.max(0, (0.9 - y) / 0.6), (h - 0.5) * 2)];
    const a = h * Math.PI, k = 2 / 4.4, deep = end + 0.035 - turn;
    const c = Math.pow(Math.max(0, Math.cos(a)), k), q = Math.pow(Math.max(0, Math.sin(a)), k);
    return [s * (w + out) * q, y, turn + (deep - out) * c];
  };
  const ts = [0, 0.06, 0.13, 0.2, 0.25, 0.29, 0.33, 0.36, 0.39, 0.42, 0.46, 0.5];
  const round = [...ts, ...ts.slice(0, -1).reverse().map((t) => 1 - t)];
  sheet(paint, [0.3, 0.34, 0.45, 0.6, 0.78, 0.9, 0.95].map((y) => round.map((t) => tub(t, y))), [0, 0.6, -0.7], W, inner);
  const rim = round.map((t) => tub(t, 0.952));
  for (let i = 0; i + 1 < rim.length; i++) paint.tube(rim[i], rim[i + 1], 0.017, 0.017, 6, W);
  for (const s of [-1, 1]) paint.tube(tub(s > 0 ? 0 : 1, 0.3), tub(s > 0 ? 0 : 1, 0.95), 0.02, 0.018, 8, W);
  // Pressed ribs round the tub.
  for (const y of [0.7, 0.83]) sheet(paint, [[-0.014, 0.001], [-0.006, 0.009], [0.006, 0.009], [0.014, 0.001]].map(([o, q]) => round.slice(1, -1).map((t) => tub(t, y + o, q))), [0, 0.6, -0.7], W);
  const lidded = round.filter((t) => t > 0.36 && t < 0.64);
  mask(() => { // engine hatch
    for (const y of [0.46, 0.65]) sheet(trim, [y, y + 0.007].map((q) => lidded.map((t) => tub(t, q, 0.004))), [0, 0.6, -0.7], rgb(0x0a0b0c));
  });
  on(trim, V.mesh, () => sheet(trim, [0.53, 0.6].map((y) => lidded.slice(1, -1).map((t) => tub(t, y, 0.005))), [0, 0.6, -0.7], BLACK));

  let lid: VehicleParts['lid'];
  if (open) {
    const across = Array.from({ length: 9 }, (_, i) => 0.37 + (0.26 * i) / 8), at = (y0: number, y1: number, out: number, t = across) => [y0, y1].map((y) => t.map((q) => tub(q, y, out)));
    const from: V3 = [0, 0.6, -0.7];
    mask(() => {
      sheet(trim, at(0.44, 0.77, 0.012), from, rgb(0x08090a));
      sheet(trim, at(0.76, 0.775, 0.016), from, rgb(0xaeb4b8));
      trim.tube(tub(0.41, 0.72, 0.02), tub(0.47, 0.6, 0.02), 0.018, 0.018, 8, BLACK, true);
      trim.tube(tub(0.6, 0.74, 0.02), tub(0.56, 0.58, 0.02), 0.01, 0.01, 6, rgb(0x9a1f1b), true);
    });
    on(trim, V.steel, () => {
      // Finned cylinder and the clutch cover.
      for (let i = 0; i < 6; i++) trim.box(-0.02, 0.6 + i * 0.026, tub(0.5, 0.6)[2] - 0.02, 0.2, 0.01, 0.04, rgb(0xaeb4b8), 0, { bottom: true });
      const c = tub(0.42, 0.66);
      trim.tube([c[0], 0.66, c[2] + 0.01], [c[0], 0.66, c[2] - 0.035], 0.07, 0.06, 14, rgb(0x8c9297), true);
    });
    const b = new MeshBatch(), rows = at(0.46, 0.77, 0), mid: V3 = [0, 0.615, rows[0][4][2]];
    sheet(b, rows.map((r) => r.map(([x, y, z]) => [x, y - mid[1], z - mid[2]] as V3)), [0, 0, 1], W, { b, col: LINING });
    lid = { geo: b.build(), at: mid };
  }

  // --- Rear wheels and arches ---------------------------------------------------------------
  const wx = d.width / 2 - 0.058;
  for (const s of [-1, 1]) {
    const at = (R: number, i: number, out: number): V3 => {
      const a = -0.3 + (i / 16) * (Math.PI + 0.6);
      return [s * (0.615 + out), Math.max(0.27, r + Math.sin(a) * R), rearZ + Math.cos(a) * R];
    };
    const from: V3 = [0, 0.6, rearZ], ring = (R: number, out: number) => Array.from({ length: 17 }, (_, i) => at(R, i, out));
    sheet(trim, [ring(0.01, 0.004), ring(0.15, 0.004), ring(r + 0.045, 0.004)], from, BLACK);
    // Flared lip over the wheel.
    sheet(paint, [ring(r + 0.09, 0), ring(r + 0.07, 0.03), ring(r + 0.045, 0.04), ring(r + 0.04, 0.02)], from, W);
    trim.tube([0, r + 0.02, rearZ], [s * wx, r, rearZ], 0.035, 0.028, 8, BLACK);
    trim.box(s * (wx - 0.02), 0.2, rearZ - r - 0.045, 0.16, 0.22, 0.012, rgb(0x202123));
    // Lamps upright at the corners.
    const T = (t: number) => (s > 0 ? t : 1 - t);
    const strip = (b: MeshBatch, y0: number, y1: number, col: RGB, out: number, grow = 0) => sheet(b, [y0 - grow, (y0 + y1) / 2, y1 + grow].map((y) => [0.312 - grow * 0.3, 0.33, 0.35, 0.372 + grow * 0.3].map((t) => tub(T(t), y, out))), [0, 0.6, -0.7], col);
    mask(() => strip(trim, 0.46, 0.76, BLACK, 0.008, 0.014));
    strip(tail, 0.46, 0.62, W, 0.02);
    on(lamp, LENS.amber, () => strip(lamp, 0.63, 0.7, W, 0.02));
    on(lamp, LENS.flute, () => strip(lamp, 0.71, 0.76, [0.5, 0, 0.5], 0.02));
  }
  // Under the floor: engine, silencer, bumper tube.
  on(trim, V.steel, () => {
    trim.box(0, 0.27, -0.55, 0.9, 0.1, 1.2, BLACK, 0, { bottom: true });
    trim.tube([0.3, 0.22, end + 0.14], [-0.2, 0.22, end + 0.14], 0.06, 0.06, 10, rgb(0x6d7277), true);
  });
  trim.box(0, 0.24, -0.86, 0.4, 0.2, 0.34, DARK, 0, { bottom: true });
  for (const [a, b] of [[-0.54, -0.42], [-0.42, 0.42], [0.42, 0.54]]) trim.tube([a, 0.33, a === -0.54 ? end + 0.09 : end + 0.018], [b, 0.33, b === 0.54 ? end + 0.09 : end + 0.018], 0.026, 0.026, 8, BLACK, true);

  // --- Hood --------------------------------------------------------------------------------------
  const crest = (z: number) => 1.695 - 0.06 * Math.pow((z + 0.1) / 1.1, 2) - (z < -1.15 ? 0.075 * Math.pow((-1.15 - z) / 0.13, 2) : 0);
  const eave = 1.49;
  const roofLine: Array<[number, number]> = [[0.625, 0], [0.625, 0.35], [0.6, 0.68], [0.52, 0.88], [0.34, 0.97], [0, 1]];
  const hoop = (z: number, out = 0): V3[] => {
    const h = crest(z), k = z < -1.1 ? 1 - 0.17 * Math.pow((-1.1 - z) / 0.185, 2) : z > 0.9 ? 0.97 : 1;
    const half = roofLine.map(([x, v]) => [x * k + (x > 0.1 ? out : 0), lerp(eave, h, v) + (v > 0.3 ? out : 0), z] as V3);
    return [...half, ...half.slice(0, -1).reverse().map(([x, y, q]) => [-x, y, q] as V3)];
  };
  const curtainFront = -0.42;
  const wall = (t: number, y: number, out = 0): V3 => {
    const p = tub(t, 0.8, out);
    // Leaning in a little towards the top, pushed out by the hoops.
    const v = (y - 0.93) / (eave - 0.93), edge = Math.abs(t - 0.5) > 0.25;
    return [p[0] * (1 + 0.015 * v), y, edge ? lerp(turn, curtainFront + 0.05 * v, (Math.abs(t - 0.5) * 2 - 0.5) * 2) : p[2] + 0.03 * v * (p[2] < turn - 0.1 ? 1 : 0)];
  };
  on(trim, V.canvas, () => {
    const lined = { b: trim, col: shade(HOOD, 0.55) };
    sheet(trim, [1.0, 0.9, 0.6, 0.28, -0.05, -0.4, -0.75, -1.05, -1.17, -1.24, -1.285].map((z) => hoop(z)), [0, 1, -0.1], HOOD, lined);
    sheet(trim, [0.925, 1.0, 1.15, 1.3, 1.45, eave + 0.02].map((y) => round.map((t) => wall(t, y))), [0, 1.2, -0.7], HOOD, lined);
    // Back of the roof, closed down to the curtain.
    const last = hoop(-1.285);
    sheet(trim, [last, last.map(([x, y, z]) => [x, Math.min(y, eave - 0.01), z] as V3)], [0, 1.5, -0.7], HOOD);
  });
  mask(() => {
    // Seams over the hoops, piping along the edges.
    for (const z of [0.99, 0.28, curtainFront + 0.03, -1.0]) { const a = hoop(z, 0.002); for (let i = 0; i + 1 < a.length; i++) trim.tube(a[i], a[i + 1], 0.0085, 0.0085, 5, rgb(0x222427)); }
    for (const s of [-1, 1]) {
      trim.tube([s * 0.627, eave, 0.98], [s * 0.627, eave, -1.1], 0.013, 0.013, 6, BLACK);
      trim.tube(wall(s > 0 ? 0 : 1, 0.93), wall(s > 0 ? 0 : 1, eave), 0.014, 0.014, 7, BLACK);
      trim.tube([s * 0.6, 0.95, doorEnd], [s * 0.61, eave, doorEnd + 0.03], 0.014, 0.014, 7, BLACK);
      trim.tube([s * 0.592, 1.06, back], [s * 0.6, eave, back + 0.1], 0.013, 0.013, 7, BLACK);
    }
    const hem = round.map((t) => wall(t, 0.935, 0.006));
    for (let i = 0; i + 1 < hem.length; i++) trim.tube(hem[i], hem[i + 1], 0.011, 0.011, 5, BLACK);
  });
  // Clear window sewn into the back.
  const pane = (x: number, y: number, o: number): V3 => [x, y, wall(0.5, y)[2] - o];
  const window = (b: MeshBatch, w: number, h: number, o: number, col: RGB) => sheet(b, [1.3 - h, 1.3 + h].map((y) => [-w, -w * 0.4, w * 0.4, w].map((x) => pane(x, y, o))), [0, 1.3, -0.5], col);
  mask(() => window(trim, 0.262, 0.112, 0.008, rgb(0x55595d)));
  window(glass, 0.235, 0.088, 0.013, rgb(0x46545c));

  // --- Cabin ----------------------------------------------------------------------------------------
  const seat = rgb(0x26282b);
  on(trim, V.vinyl, () => {
    trim.box(0, 0.625, 0.12, 0.56, 0.1, 0.36, seat, 0, { bottom: true });
    trim.box(0, 0.86, -0.075, 0.5, 0.26, 0.05, seat);
    trim.box(0, 0.6, -0.6, 1.14, 0.12, 0.46, seat, 0, { bottom: true });
    trim.box(0, 0.94, -0.86, 1.14, 0.56, 0.1, seat);
  });
  paint.box(0, 0.44, 0.12, 0.5, 0.27, 0.32, W);
  trim.box(0, 0.43, -0.6, 1.1, 0.24, 0.4, DARK);
  mask(() => {
    for (const s of [-1, 1]) trim.tube([s * 0.24, 0.7, -0.08], [s * 0.24, 1.0, -0.08], 0.012, 0.012, 6, BLACK);
    trim.tube([-0.58, 1.04, -0.1], [0.58, 1.04, -0.1], 0.015, 0.015, 7, BLACK); // rail for the passengers
    for (const s of [-1, 1]) trim.tube([s * 0.58, 1.04, -0.1], [s * 0.61, 0.95, tubFront - 0.02], 0.015, 0.015, 7, BLACK);
    trim.tube([0, 0.34, 0.9], [0, 0.98, 0.7], 0.035, 0.03, 10, BLACK);
    trim.ball(0, 1.0, 0.7, 0.13, 0.055, 0.07, DARK, 14, 8);
    trim.tube([-0.3, 1.02, 0.63], [0.3, 1.02, 0.63], 0.013, 0.013, 8, CHROME);
    for (const s of [-1, 1]) trim.tube([s * 0.2, 1.02, 0.63], [s * 0.33, 1.02, 0.62], 0.019, 0.019, 8, BLACK, true);
    trim.tube([0, 1.03, 0.68], [0, 1.065, 0.66], 0.05, 0.05, 12, CHROME, true);
  });
  // Mirrors on bent arms from the pillars.
  for (const s of [-1, 1]) {
    const root = screen(s, 0.3), c: V3 = [s * 0.7, 1.25, root[2] + 0.06];
    trim.tube(root, c, 0.01, 0.01, 6, BLACK);
    trim.ball(c[0], c[1], c[2] + 0.012, 0.055, 0.088, 0.026, BLACK, 12, 8);
    on(trim, V.mirror, () => trim.box(c[0], c[1], c[2] - 0.012, 0.085, 0.145, 0.006, CHROME));
  }
  decal(decals, 'bajaiName', [0, 0.87, tub(0.5, 0.87)[2] - 0.006], [-1, 0, 0], 0.26, 0.05);

  const plateY = 0.905, pz = nose(0, plateY, 0.03)[2], bz = tub(0.5, 0.42, 0.02)[2] - 0.012;
  trim.box(0, plateY, pz - 0.01, 0.34, 0.176, 0.016, BLACK, 0, { bottom: true });
  trim.box(0, 0.45, bz + 0.01, 0.34, 0.176, 0.016, BLACK, 0, { bottom: true });
  const seatAt: V3 = [0, 0.67 - 0.77, 0.24];
  return {
    paint: paint.build(), trim: trim.build(), glass: glass.build(), decals: decals.build(), tail: tail.build(), lamp: lamp.build(),
    wheel: wheelModel(r, 0.105, 'steel'),
    wheels: [[0, r, frontZ], [wx, r, rearZ], [-wx, r, rearZ]],
    steered: 1, lid, nose: 0.45, engine: [0, 0.75, end + 0.02],
    plates: [{ y: plateY, z: pz, w: 0.32, front: true }, { y: 0.45, z: bz, w: 0.32, front: false }],
    seat: seatAt,
    ride: { lean: 0.04, feet: 0.05, grip: [0.27, 1.02 - seatAt[1], 0.625 - seatAt[2]] },
  };
}

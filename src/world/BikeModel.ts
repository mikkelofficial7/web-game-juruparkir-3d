// Motorbikes and bicycles, one BikeLook per model key in src/game/Fleet.ts:
// scooters, step-throughs, faired sport bikes, a trail bike and mountain bikes.
// Models face +z, centred on the ground, with the wheelbase of the real one.

import * as THREE from 'three';
import type { VehicleDef } from '../game/Fleet';
import { badge, flank } from './Brands';
import { lens } from './CarModel';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import { LENS, on, TrimBatch, V } from './MotorSkin';

type V3 = [number, number, number];
type P2 = [z: number, y: number];

const W: RGB = [1, 1, 1];
const BLACK = rgb(0x17181a);
const DARK = rgb(0x2a2c2f);
const GREY = rgb(0x6d7277);
const CHROME = rgb(0xc9ced1);
const TYRE = rgb(0x1d1e20);
const SMOKE = rgb(0x1b2024);

export interface BikeLook {
  kind: 'matic' | 'bebek' | 'sport' | 'trail' | 'sepeda';
  wheel: [front: number, rear: number];
  tyre?: number;
  seat: number; // seat height
  /** Headlamp: on the front apron or on the handlebar, and its shape. */
  lamp: 'v' | 'twin' | 'round' | 'oval' | 'hex' | 'slim';
  lampOn?: 'apron' | 'bar';
  apron?: number; // half width of the leg shield
  tunnel?: number; // height of the centre tunnel instead of a flat floor
  screen?: number; // windshield height
  tail?: number; // how far the tail kicks up
  body?: number; // half width of the rear body
  round?: number; // plump, retro body
  seatCol?: number;
  two?: number; // second colour, for panels
  metal?: boolean; // bright trim
  shock?: 'mono' | 'twin';
  spokes?: number; // cast wheel spokes; 0 = wire wheel
  exhaust?: 'low' | 'up';
}

export const BIKE_SHAPES: Record<string, BikeLook> = {
  scooter: { kind: 'matic', wheel: [0.27, 0.27], seat: 0.74, lamp: 'v', apron: 0.19, tail: 0.05, body: 0.13, spokes: 5 },
  scoopy: { kind: 'matic', wheel: [0.245, 0.245], seat: 0.746, lamp: 'oval', lampOn: 'bar', apron: 0.2, round: 1, body: 0.16, seatCol: 0x5a3422, metal: true, spokes: 6 },
  vario125: { kind: 'matic', wheel: [0.275, 0.28], seat: 0.769, lamp: 'twin', apron: 0.21, tail: 0.07, body: 0.14, two: 0x33363a, spokes: 5 },
  vario160: { kind: 'matic', wheel: [0.28, 0.285], tyre: 0.055, seat: 0.778, lamp: 'twin', apron: 0.225, tail: 0.08, body: 0.155, two: 0x1c1e21, spokes: 5, screen: 0.06 },
  pcx: { kind: 'matic', wheel: [0.285, 0.275], tyre: 0.06, seat: 0.764, lamp: 'slim', apron: 0.27, tunnel: 0.5, tail: 0.04, body: 0.18, screen: 0.3, metal: true, spokes: 6 },
  underbone: { kind: 'bebek', wheel: [0.285, 0.295], seat: 0.765, lamp: 'v', lampOn: 'bar', apron: 0.17, tail: 0.05, body: 0.11, spokes: 6 },
  revo: { kind: 'bebek', wheel: [0.282, 0.29], seat: 0.76, lamp: 'hex', lampOn: 'bar', apron: 0.16, tail: 0.02, body: 0.11, spokes: 0, two: 0x2a2c2f },
  cbr: { kind: 'sport', wheel: [0.295, 0.31], tyre: 0.06, seat: 0.788, lamp: 'twin', body: 0.13, tail: 0.13, two: 0x1c1e21, screen: 0.18, spokes: 6, shock: 'mono', exhaust: 'up' },
  nmax: { kind: 'matic', wheel: [0.28, 0.275], tyre: 0.062, seat: 0.765, lamp: 'hex', apron: 0.265, tunnel: 0.52, tail: 0.07, body: 0.18, screen: 0.22, two: 0x1c1e21, spokes: 5 },
  aerox: { kind: 'matic', wheel: [0.285, 0.29], tyre: 0.066, seat: 0.79, lamp: 'twin', apron: 0.22, tunnel: 0.48, tail: 0.13, body: 0.16, screen: 0.1, two: 0x17181a, spokes: 5 },
  mio: { kind: 'matic', wheel: [0.272, 0.275], seat: 0.75, lamp: 'v', apron: 0.18, tail: 0.07, body: 0.125, two: 0x2a2c2f, spokes: 5 },
  fazzio: { kind: 'matic', wheel: [0.25, 0.25], seat: 0.75, lamp: 'round', apron: 0.21, round: 0.8, body: 0.16, seatCol: 0x4a3024, spokes: 8, screen: 0.02 },
  gear: { kind: 'matic', wheel: [0.272, 0.275], seat: 0.75, lamp: 'twin', apron: 0.19, tail: 0.05, body: 0.135, two: 0x23262a, spokes: 6 },
  jupiter: { kind: 'bebek', wheel: [0.283, 0.292], seat: 0.765, lamp: 'twin', lampOn: 'apron', apron: 0.175, tail: 0.08, body: 0.11, spokes: 5, two: 0x1c1e21 },
  r15: { kind: 'sport', wheel: [0.295, 0.315], tyre: 0.062, seat: 0.815, lamp: 'slim', body: 0.12, tail: 0.16, two: 0x17181a, screen: 0.2, spokes: 5, shock: 'mono' },
  satria: { kind: 'bebek', wheel: [0.283, 0.3], seat: 0.764, lamp: 'hex', lampOn: 'bar', apron: 0.12, tail: 0.14, body: 0.095, spokes: 5, shock: 'mono', exhaust: 'up', two: 0x1c1e21 },
  nex: { kind: 'matic', wheel: [0.27, 0.272], seat: 0.755, lamp: 'hex', apron: 0.18, tail: 0.04, body: 0.125, spokes: 5 },
  ninja: { kind: 'sport', wheel: [0.3, 0.315], tyre: 0.068, seat: 0.795, lamp: 'twin', body: 0.15, tail: 0.14, two: 0x17181a, screen: 0.2, spokes: 5, shock: 'mono' },
  klx: { kind: 'trail', wheel: [0.35, 0.32], tyre: 0.05, seat: 0.87, lamp: 'hex', body: 0.1, spokes: 0, two: 0x17181a, exhaust: 'up', shock: 'mono' },
  vespa: { kind: 'matic', wheel: [0.25, 0.25], tyre: 0.056, seat: 0.79, lamp: 'hex', lampOn: 'bar', apron: 0.235, round: 1.15, body: 0.19, seatCol: 0x2a2320, metal: true, spokes: 5 },
  cascade: { kind: 'sepeda', wheel: [0.345, 0.345], tyre: 0.026, seat: 0.92, lamp: 'round', spokes: 0, two: 0x17181a },
  miami: { kind: 'sepeda', wheel: [0.33, 0.33], tyre: 0.026, seat: 0.9, lamp: 'round', spokes: 0, two: 0xd8dcde },
};

/** Closed loft along z of rounded sections: [z, half width, bottom, top]. */
function hull(b: MeshBatch, st: Array<[number, number, number, number]>, col: RGB, x = 0, pow = 0.72): void {
  const n = MeshBatch.lod < 1 ? 6 : 14;
  const rs = st.map(([z, w, y0, y1]) => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2 - Math.PI / 2, c = Math.cos(t), s = Math.sin(t);
    return [x + Math.sign(c) * Math.pow(Math.abs(c), pow) * w, (y0 + y1) / 2 + Math.sign(s) * Math.pow(Math.abs(s), pow) * ((y1 - y0) / 2), z] as V3;
  }));
  b.loft(rs, col);
  for (const [q, f] of [[rs[0], false], [rs[rs.length - 1], true]] as const) {
    const c: V3 = [x, q.reduce((s, v) => s + v[1], 0) / n, q[0][2]];
    q.forEach((a, i) => (f ? b.triangle(c, a, q[(i + 1) % n], col) : b.triangle(c, q[(i + 1) % n], a, col)));
  }
}

/** Panel cut to a side-view outline (z, y), bulging to `w` with a bevelled rim. */
function panel(b: MeshBatch, line: P2[], w: number, col: RGB, x = 0, bevel = 0.02): void {
  const area = line.reduce((s, [z, y], i) => s + z * line[(i + 1) % line.length][1] - line[(i + 1) % line.length][0] * y, 0);
  const pts = area < 0 ? line.slice().reverse() : line;
  const cz = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const inner = pts.map(([z, y]): P2 => {
    const d = Math.hypot(z - cz, y - cy) || 1, k = Math.max(0.2, 1 - bevel / d);
    return [cz + (z - cz) * k, cy + (y - cy) * k];
  });
  const faces = THREE.ShapeUtils.triangulateShape(inner.map(([z, y]) => new THREE.Vector2(z, y)), []);
  for (const s of [-1, 1]) {
    const at = ([z, y]: P2, q: number): V3 => [x + s * q, y, z];
    for (const [i, j, k] of faces) s > 0 ? b.triangle(at(inner[k], w), at(inner[j], w), at(inner[i], w), col) : b.triangle(at(inner[i], w), at(inner[j], w), at(inner[k], w), col);
    b.loft([pts.map((p) => at(p, w * 0.45)), inner.map((p) => at(p, w))], shade(col, 0.96), true, s > 0);
  }
  b.loft([pts.map(([z, y]) => [x - w * 0.45, y, z] as V3), pts.map(([z, y]) => [x + w * 0.45, y, z] as V3)], col, true, true);
}

/** Wheel on its axle: cast spokes in pairs or thin wires; a drilled disc, or a drum at the rear of the simpler ones. */
function wheel(r: number, w: number, spokes: number, brake: 'disc' | 'drum' | 'none'): MeshBatch {
  const b = new TrimBatch(), far = MeshBatch.lod < 1;
  const seg = far ? 9 : 28, rim = spokes ? 0.78 : 0.85;
  const ring = (rr: number, x: number) => Array.from({ length: seg }, (_, i) => [x, Math.cos((i / seg) * Math.PI * 2) * rr, Math.sin((i / seg) * Math.PI * 2) * rr] as V3);
  for (const s of [-1, 1]) on(b, V.wall, () => b.loft([ring(r * rim, s * w * 0.62), ring(r * (rim + 0.06), s * w * 0.95), ring(r * 0.91, s * w)], TYRE, true, s > 0));
  on(b, V.tread, () => b.loft([[0.91, -1], [0.965, -0.72], [1, -0.25], [1, 0.25], [0.965, 0.72], [0.91, 1]].map(([q, x]) => ring(r * q, x * w)), TYRE));
  const rimCol = spokes ? rgb(0x34383c) : CHROME;
  on(b, spokes ? V.alloy : V.chrome, () => {
    b.loft([ring(r * rim, w * 0.62), ring(r * (rim - 0.05), w * 0.5), ring(r * (rim - 0.055), 0), ring(r * (rim - 0.05), -w * 0.5), ring(r * rim, -w * 0.62)], rimCol, true, false);
    if (spokes) for (let i = 0; i < spokes; i++) {
      // Each spoke leaves the hub as one and splits before the rim.
      const t = (i / spokes) * Math.PI * 2, at = (q: number, k: number): V3 => [0, Math.cos(q) * r * k, Math.sin(q) * r * k];
      b.tube([0, 0, 0], at(t, 0.4), 0.021, 0.016, 6, rimCol);
      for (const o of [-0.17, 0.17]) b.tube(at(t, 0.38), at(t + o, rim - 0.04), 0.014, 0.01, 5, rimCol);
    }
    else for (let i = 0; i < (far ? 0 : 32); i++) {
      const t = (i / 32) * Math.PI * 2, s = i % 2 ? 1 : -1, lean = (i % 4 < 2 ? 1 : -1) * 0.35;
      b.tube([s * 0.028, Math.cos(t + lean) * 0.035, Math.sin(t + lean) * 0.035], [0, Math.cos(t) * r * rim, Math.sin(t) * r * rim], 0.0016, 0.0016, 3, CHROME);
    }
  });
  const hub = brake === 'none' ? 0.022 : 0.038;
  b.tube([-0.055, 0, 0], [0.055, 0, 0], hub, hub, 12, GREY, true);
  if (brake === 'drum') b.tube([-0.045, 0, 0], [0.03, 0, 0], r * 0.3, r * 0.3, 18, GREY, true);
  if (brake === 'disc') {
    on(b, V.disc, () => b.tube([0.046, 0, 0], [0.05, 0, 0], r * 0.44, r * 0.44, 24, CHROME, true));
    b.tube([0.044, 0, 0], [0.053, 0, 0], r * 0.21, r * 0.21, 12, DARK, true);
  }
  return b;
}

export function bikeBatches(d: VehicleDef) {
  const k = BIKE_SHAPES[d.model];
  const paint = new MeshBatch(), trim = new TrimBatch(), tail = new MeshBatch(), lamp = new MeshBatch(), decals = new MeshBatch();
  const rear = -d.length / 2 + d.rearOverhang, front = rear + d.wheelbase;
  const [rF, rR] = k.wheel, ty = k.tyre ?? 0.045;
  const two = k.two === undefined ? W : rgb(k.two), twoB = k.two === undefined ? paint : trim;
  const seatY = k.seat, bw = k.body ?? 0.13, up = k.tail ?? 0;
  const seatCol = rgb(k.seatCol ?? 0x17181a);
  const back = -d.length / 2 + 0.02;
  const wheels: V3[] = [[0, rF, front], [0, rR, rear]];
  // Steering axis: front axle up to the bars.
  const sport = k.kind === 'sport', trail = k.kind === 'trail', cycle = k.kind === 'sepeda';
  const barY = cycle ? 0.98 : sport ? 0.88 : trail ? 1.06 : 0.95, barZ = front - (cycle ? 0.3 : sport ? 0.34 : trail ? 0.36 : 0.3);
  const axis = (y: number): number => front + ((barZ - front) * (y - rF)) / (barY - rF);
  const legs = (r: number, top: number, col: RGB, gap = 0.075) => {
    for (const s of [-1, 1]) {
      trim.tube([s * gap, rF, front], [s * gap, lerp(rF, top, 0.45), axis(lerp(rF, top, 0.45))], r * 1.25, r * 1.2, 8, col === CHROME ? GREY : BLACK);
      trim.tube([s * gap, lerp(rF, top, 0.45), axis(lerp(rF, top, 0.45))], [s * gap * 0.9, top, axis(top)], r, r, 8, col);
    }
  };
  /** Ribbed footboards, grained seats and the like: a hull with its own surface. */
  const made = (kind: number, st: Array<[number, number, number, number]>, col: RGB, x = 0, pow = 0.72) => on(trim, kind, () => hull(trim, st, col, x, pow));
  const caliper = (gap: number) => {
    trim.box(gap, rF + 0.075, front - 0.075, 0.035, 0.085, 0.05, d.model === 'pcx' || d.model === 'aerox' ? rgb(0xb98b2e) : GREY, 0, { bottom: true });
    trim.tube([gap + 0.01, rF + 0.1, front - 0.08], [0.06, barY - 0.12, barZ + 0.05], 0.005, 0.005, 4, BLACK); // brake hose
  };
  /** Instruments: a hooded panel with a dial or a flat screen, key switch beside it. */
  const dash = (y: number, z: number, w: number, dial: boolean) => {
    trim.box(0, y, z, w * 2, 0.03, 0.085, BLACK, 0, { bottom: true });
    on(trim, V.plain, () => {
      if (dial) {
        trim.tube([0, y + 0.012, z], [0, y + 0.02, z], w * 0.62, w * 0.62, 16, rgb(0xe6e2d6), true);
        trim.box(0, y + 0.022, z + 0.012, 0.005, 0.003, w * 0.5, rgb(0xb3141c), 0.7);
      } else {
        trim.box(0, y + 0.016, z, w * 1.6, 0.004, 0.06, rgb(0x10262c));
        for (const q of [-0.45, 0.1, 0.5]) trim.box(q * w, y + 0.019, z, w * 0.3, 0.002, 0.022, rgb(0x9fd6dc));
      }
    });
    trim.ball(w * 0.9, y - 0.05, z - 0.045, 0.012, 0.012, 0.008, CHROME, 8, 5);
  };
  /** Sticker flash along the flank: a broad stroke and a thin one beside it. */
  const flash = (pts: P2[], x: number, wide: number, col: RGB) => {
    for (const s of [-1, 1]) on(trim, V.plain, () => {
      for (const [o, k2, c] of [[0, wide, col], [-wide * 1.05, wide * 0.3, two === W ? rgb(0x17181a) : rgb(0xe8eaea)]] as const) {
        const line = pts.map(([z, y], i) => [[s * x, y + o + k2 * (1 - (0.75 * i) / pts.length), z], [s * x, y + o, z]] as V3[]);
        trim.loft(line, c, false, s < 0), trim.loft(line, c, false, s > 0);
      }
    });
  };
  let grip: V3 = [0.27, barY, barZ];
  const bars = (half: number, rise: number, sweep: number) => {
    grip = [half * 0.85, barY + rise * 0.85 + 0.012, barZ - sweep * 0.83];
    for (const s of [-1, 1]) {
      trim.tube([0, barY, barZ], [s * half * 0.45, barY + rise, barZ - sweep * 0.3], 0.012, 0.012, 6, DARK);
      trim.tube([s * half * 0.45, barY + rise, barZ - sweep * 0.3], [s * half, barY + rise * 0.8, barZ - sweep], 0.012, 0.012, 6, DARK);
      trim.tube([s * half * 0.7, barY + rise * 0.9, barZ - sweep * 0.65], [s * (half + 0.01), barY + rise * 0.8, barZ - sweep * 1.02], 0.019, 0.019, 8, BLACK, true);
      on(trim, V.ribbed, () => trim.tube([s * half * 0.72, barY + rise * 0.9, barZ - sweep * 0.67], [s * half, barY + rise * 0.8, barZ - sweep], 0.0205, 0.0205, 9, BLACK, true));
      trim.box(s * half * 0.6, barY + rise * 0.92, barZ - sweep * 0.47, 0.045, 0.045, 0.045, BLACK, 0, { bottom: true }); // switches
      trim.tube([s * half * 0.62, barY + rise * 0.9 - 0.01, barZ - sweep * 0.5 + 0.05], [s * half * 0.98, barY + rise * 0.75, barZ - sweep + 0.05], 0.006, 0.005, 4, GREY);
    }
  };
  const mirrors = (x: number, y: number, z: number) => {
    for (const s of [-1, 1]) {
      trim.tube([s * (x - 0.05), y - 0.15, z], [s * x, y, z + 0.01], 0.006, 0.006, 4, BLACK);
      trim.ball(s * x, y + 0.015, z + 0.012, 0.058, 0.038, 0.016, k.metal ? CHROME : BLACK, 14, 6);
      on(trim, V.mirror, () => trim.ball(s * x, y + 0.015, z + 0.0, 0.05, 0.031, 0.008, CHROME, 14, 5));
    }
  };
  /** Headlamp by shape, centred at y, z, `w` half width. */
  const head = (y: number, z: number, w: number) => {
    if (k.lamp === 'round' || k.lamp === 'oval') {
      const ry = k.lamp === 'round' ? 0.68 : 0.5;
      trim.ball(0, y, z - 0.018, w * 0.76, w * (ry + 0.08), 0.045, CHROME, 20, 8);
      lens(lamp, [0, y, z + 0.018], w * 0.66, w * ry, 0.022);
    } else if (k.lamp === 'hex') {
      trim.ball(0, y, z - 0.018, w * 0.84, w * 0.56, 0.045, k.metal ? CHROME : BLACK, 14, 7);
      lens(lamp, [0, y, z + 0.018], w * 0.7, w * 0.43, 0.022);
      if (!k.metal) lamp.box(0, y - w * 0.47, z + 0.015, w * 0.8, 0.008, 0.012, W); // running light
    } else if (k.lamp === 'slim') {
      trim.ball(0, y, z - 0.02, w * 1.05, w * 0.3, 0.04, BLACK, 18, 6);
      for (const s of [-1, 1]) {
        lamp.tube([s * w * 0.12, y + 0.018, z + 0.014], [s * w * 0.95, y + 0.034, z - 0.04], 0.012, 0.008, 6, W, true);
        lens(lamp, [s * w * 0.36, y - 0.008, z + 0.016], 0.022, 0.014, 0.008);
      }
    } else for (const s of [-1, 1]) {
      // Swept wedges: meeting in a V, or two narrower eyes set apart.
      const g = k.lamp === 'twin' ? 0.26 : 0.05, th = k.lamp === 'twin' ? 0.8 : 1.1;
      const wedge = (b: MeshBatch, m: number, dz: number, glassy: boolean) => {
        const at = (x: number, yy: number): V3 => [s * w * x, y + yy * th, z + dz - 0.075 * x * x];
        const q = [at(g - m * 0.5, -0.042 - m * 0.12), at(0.62 + m * 0.3, -0.014 - m * 0.12), at(1 + m, 0.05 + m * 0.06), at(g - m * 0.5, 0.012 + m * 0.12)];
        if (!glassy) return void (s > 0 ? b.quad(q[0], q[1], q[2], q[3], BLACK) : b.quad(q[1], q[0], q[3], q[2], BLACK));
        const v = q.map((p, i) => b.vertex(p, [0, 0, 1], 0, 0, [i === 0 || i === 3 ? 0 : 0.8, 0.28, i < 2 ? 0 : 1], LENS.head));
        s > 0 ? (b.tri(v[0], v[1], v[2]), b.tri(v[0], v[2], v[3])) : (b.tri(v[1], v[0], v[3]), b.tri(v[1], v[3], v[2]));
      };
      wedge(trim, 0.12, 0.014, false);
      wedge(lamp, 0, 0.02, true);
    }
  };
  const indicators = (y: number, z: number, x: number) => {
    for (const s of [-1, 1]) on(lamp, LENS.amber, () => lamp.ball(s * x, y, z, 0.034, 0.017, 0.024, W, 10, 6));
  };
  const tailLamp = (y: number, z: number, w: number, h = 0.03) => tail.ball(0, y, z, w, h, 0.03, W, 12, 6);
  const plateArm = (y: number, z: number) => {
    trim.box(0, y - 0.06, z + 0.03, 0.05, 0.2, 0.02, BLACK);
    trim.box(0, y - 0.13, z + 0.015, 0.16, 0.12, 0.012, BLACK);
    on(trim, V.plain, () => trim.ball(0, y + 0.02, z - 0.0, 0.022, 0.014, 0.01, rgb(0xa01218), 8, 5)); // reflector
  };
  const shocks = () => {
    if (k.shock === 'mono') return on(trim, V.coil, () => trim.tube([0, rR + 0.05, rear + 0.24], [0, 0.6, rear + 0.34], 0.034, 0.034, 10, rgb(0xb23b32)));
    for (const s of k.kind === 'matic' ? [-1] : [-1, 1]) {
      trim.tube([s * 0.11, rR, rear + 0.01], [s * 0.105, 0.6, rear + 0.05], 0.011, 0.011, 6, CHROME);
      on(trim, V.coil, () => trim.tube([s * 0.11, rR + 0.09, rear + 0.02], [s * 0.106, rR + 0.3, rear + 0.04], 0.029, 0.029, 10, rgb(k.metal ? 0xc9ced1 : 0xb23b32)));
    }
  };
  const pipe = () => {
    if (k.exhaust === 'up') {
      trim.tube([-0.12, 0.4, rear + 0.34], [-0.16, 0.56, rear - 0.16], 0.036, 0.05, 12, GREY, true);
      trim.tube([-0.16, 0.56, rear - 0.16], [-0.162, 0.57, rear - 0.19], 0.05, 0.03, 12, BLACK, true);
    } else {
      trim.tube([-0.14, rR + 0.01, rear - 0.17], [-0.135, rR - 0.03, rear + 0.22], 0.043, 0.034, 12, DARK, true);
      trim.box(-0.187, rR + 0.02, rear, 0.012, 0.066, 0.24, k.metal ? CHROME : GREY, 0, { bottom: true });
      for (const q of [-0.07, 0, 0.07]) trim.box(-0.194, rR + 0.02, rear + q, 0.004, 0.04, 0.03, BLACK);
      trim.tube([-0.14, rR + 0.012, rear - 0.17], [-0.141, rR + 0.014, rear - 0.2], 0.02, 0.018, 10, CHROME, true);
      trim.tube([-0.135, rR - 0.05, rear + 0.22], [-0.08, 0.24, rear + 0.55], 0.018, 0.016, 7, GREY);
    }
  };
  const mudguard = (r: number, z: number, y: number, a0: number, a1: number, w: number, b: MeshBatch, col: RGB) => {
    b.loft(Array.from({ length: 9 }, (_, i) => {
      const a = lerp(a0, a1, i / 8), R = r + 0.035, sq = i === 0 || i === 8 ? 0.7 : 1;
      return [-1, -0.8, 0, 0.8, 1].map((u) => [u * w * sq, y + Math.sin(a) * (R - Math.abs(u) ** 3 * 0.05), z + Math.cos(a) * (R - Math.abs(u) ** 3 * 0.05)] as V3);
    }), col, false, false);
    b.loft(Array.from({ length: 9 }, (_, i) => {
      const a = lerp(a0, a1, i / 8), R = r + 0.03;
      return [-1, 0, 1].map((u) => [u * w * 0.95, y + Math.sin(a) * (R - Math.abs(u) * 0.05), z + Math.cos(a) * (R - Math.abs(u) * 0.05)] as V3);
    }), BLACK, false, true);
  };
  let seat: V3 = [0, seatY - 0.77, rear + 0.32];

  if (k.kind === 'matic') {
    const ro = k.round ?? 0, ap = k.apron!, az = axis(0.62) + 0.05;
    legs(0.018, 0.66, GREY);
    caliper(0.075);
    mudguard(rF, front, rF, 0.35, 2.5, 0.07 + ro * 0.02, paint, W);
    // Leg shield: a broad curved sheet, narrowing to the nose.
    const low = 0.3, high = k.lampOn === 'bar' ? 0.84 : 0.9;
    hull(paint, ro
      ? [[az - 0.12, ap * 0.94, low + 0.02, high - 0.03], [az - 0.07, ap, low, high], [az, ap * 0.92, low + 0.08, high + 0.01], [az + 0.055, ap * 0.62, low + 0.22, high - 0.02], [az + 0.085, ap * 0.22, low + 0.32, high - 0.09]]
      : [[az - 0.13, ap * 0.9, low + 0.02, high - 0.02], [az - 0.07, ap, low + 0.01, high + 0.01], [az + 0.01, ap * 0.88, low + 0.12, high + 0.01], [az + 0.09, ap * 0.66, low + 0.27, high - 0.05], [az + 0.15, ap * 0.4, low + 0.36, high - 0.15], [az + 0.18, ap * 0.14, low + 0.39, high - 0.23]], W, 0, 0.62);
    // Steering neck between the shield and the bars.
    hull(k.lampOn === 'bar' ? paint : trim, [[barZ - 0.06, ap * 0.34, high - 0.08, barY - 0.02], [barZ + 0.04, ap * 0.4, high - 0.1, barY - 0.01], [barZ + 0.09, ap * 0.24, high - 0.1, barY - 0.02]], k.lampOn === 'bar' ? W : BLACK);
    if (k.two !== undefined) for (const s of [-1, 1]) panel(trim, [[az - 0.1, 0.36], [az + 0.03, 0.5], [az + 0.06, 0.64], [az - 0.03, 0.62], [az - 0.12, 0.5]], 0.014, two, s * ap * 0.86);
    if (ro) trim.box(0, 0.62, az + 0.09, 0.045, 0.26, 0.016, k.metal ? CHROME : GREY); // the tie down the front
    // Floor or centre tunnel.
    hull(trim, [[rear + 0.4, 0.13, 0.25, 0.325], [az - 0.1, 0.16, 0.25, 0.325]], DARK);
    if (!k.tunnel) on(trim, V.ribbed, () => trim.box(0, 0.329, (rear + 0.4 + az - 0.12) / 2, 0.24, 0.01, az - rear - 0.56, BLACK));
    // Inside of the leg shield: dark panel, cubby holes, bag hook.
    hull(trim, [[az - 0.152, ap * 0.7, 0.36, high - 0.09], [az - 0.12, ap * 0.86, 0.33, high - 0.04]], DARK, 0, 0.6);
    if (!k.tunnel) for (const s of [-1, 1]) on(trim, V.plain, () => trim.ball(s * ap * 0.4, high - 0.2, az - 0.15, ap * 0.26, 0.05, 0.008, rgb(0x08090a), 12, 5));
    trim.tube([0, high - 0.14, az - 0.15], [0, high - 0.16, az - 0.19], 0.008, 0.008, 6, CHROME, true);
    if (k.tunnel) hull(paint, [[rear + 0.42, 0.1, 0.3, seatY - 0.06], [lerp(rear + 0.42, az, 0.5), 0.085, 0.3, k.tunnel], [az - 0.1, 0.1, 0.3, 0.74]], W);
    if (k.tunnel) for (const s of [-1, 1]) panel(twoB, [[rear + 0.42, 0.26], [az - 0.08, 0.26], [az + 0.02, 0.42], [az - 0.12, 0.44], [rear + 0.44, 0.36]], 0.03, two, s * 0.17);
    // Rear body: side panels whose outline gives each model its flank.
    const b0 = back + 0.05, top = seatY - 0.045;
    hull(paint, [[b0, bw * 0.35, top - 0.1 + up, top - 0.01 + up], [b0 + 0.14, bw * 0.82, top - (ro ? 0.24 : 0.17) + up * 0.7, top + up * 0.6], [rear + 0.06, bw * (1 + ro * 0.12), 0.46 - ro * 0.06, top + up * 0.15], [rear + 0.26, bw * (0.98 + ro * 0.08), 0.38 - ro * 0.04, top], [rear + 0.42, bw * 0.8, 0.31, top - 0.02], [rear + 0.5, bw * 0.55, 0.32, top - 0.1]], W, 0, ro ? 0.8 : 0.66);
    if (!ro) for (const s of [-1, 1]) {
      panel(twoB, [[b0 + 0.08, top - 0.09 + up * 0.8], [rear + 0.12, 0.5], [rear + 0.4, 0.36], [rear + 0.44, 0.46], [rear + 0.16, 0.58], [b0 + 0.12, top - 0.05 + up * 0.8]], 0.016, two, s * bw * 0.93);
    } else if (k.metal) for (const s of [-1, 1]) trim.tube([s * bw * 1.08, 0.5, rear - 0.1], [s * bw * 1.02, 0.42, rear + 0.34], 0.007, 0.007, 5, CHROME);
    // Panel under the front of the seat, moulded edge round the flanks.
    trim.ball(0, 0.5, rear + 0.488, bw * 0.46, 0.13, 0.02, DARK, 14, 7);
    made(V.vinyl, [[b0 + 0.02, bw * 0.55, top - 0.01 + up * 0.8, top + 0.035 + up * 0.9], [rear - 0.02, bw * 0.98, top - 0.01, top + 0.065 + up * 0.35], [rear + 0.14, bw * 1.0, top - 0.015, top + 0.06], [rear + 0.34, bw * 0.92, top - 0.02, top + 0.045], [rear + 0.5, bw * 0.5, top - 0.03, top + 0.015]], seatCol, 0, 0.6);
    if (!ro) flash([[az + 0.02, high - 0.24], [az - 0.03, high - 0.3], [az - 0.07, high - 0.42]], ap * 0.985, 0.035, k.two === undefined ? rgb(0xe8eaea) : rgb(0xb5bac0));
    // Air cleaner, kick starter and the ribbed cover of the drive belt.
    on(trim, V.fins, () => trim.box(0.165, rR + 0.01, rear + 0.2, 0.006, 0.075, 0.2, GREY));
    trim.box(0.13, rR + 0.15, rear + 0.02, 0.07, 0.11, 0.24, BLACK, 0, { bottom: true });
    trim.tube([0.17, rR - 0.02, rear + 0.32], [0.19, rR + 0.08, rear + 0.16], 0.008, 0.008, 6, GREY, true);
    for (const s of [-1, 1]) trim.box(s * 0.17, 0.3, rear + 0.34, 0.08, 0.022, 0.05, BLACK, 0, { bottom: true }); // passenger pegs
    // Engine and transmission case, on the left, and belly.
    hull(trim, [[rear - 0.08, 0.035, rR - 0.08, rR + 0.09], [rear + 0.05, 0.05, rR - 0.09, rR + 0.1], [rear + 0.36, 0.055, rR - 0.08, rR + 0.09], [rear + 0.46, 0.03, rR - 0.03, rR + 0.05]], GREY, 0.11);
    mudguard(rR, rear, rR, 0.9, 2.45, 0.07, trim, BLACK);
    // Handlebar cowl.
    const hw = ap * (k.lampOn === 'bar' ? 0.7 : 0.6);
    hull(paint, [[barZ - 0.09, hw * 0.8, barY - 0.045, barY + 0.05], [barZ + 0.02, hw, barY - 0.07, barY + 0.065], [barZ + 0.09, hw * 0.72, barY - 0.05, barY + 0.045], [barZ + 0.115, hw * 0.3, barY - 0.03, barY + 0.02]], W);
    dash(barY + 0.058, barZ - 0.035, hw * 0.55, !!ro);
    if (k.lampOn === 'bar') head(barY - 0.002, barZ + 0.105, hw * 1.05);
    else head(high - 0.155, az + (ro ? 0.09 : 0.165), ap * (k.lamp === 'hex' ? 0.58 : k.lamp === 'slim' ? 0.66 : k.lamp === 'round' ? 0.62 : 0.86));
    indicators(k.lampOn === 'bar' ? 0.74 : barY - 0.02, k.lampOn === 'bar' ? az + 0.03 : barZ + 0.08, k.lampOn === 'bar' ? ap * 0.72 : hw * 0.72);
    bars(0.31, 0.03, 0.1);
    mirrors(0.27, barY + 0.2, barZ - 0.01);
    if (k.screen) {
      const y0 = k.tunnel ? high + 0.01 : barY + 0.05, z0 = k.tunnel ? az + 0.03 : barZ + 0.07;
      on(trim, V.screen, () => trim.loft([0, 0.5, 1].map((v) => [-1, -0.6, 0, 0.6, 1].map((u) => [u * ap * (0.72 - v * 0.2), y0 + v * k.screen!, z0 - v * k.screen! * 0.55 + 0.05 * (1 - u * u)] as V3)), SMOKE, false));
      on(trim, V.screen, () => trim.loft([0, 0.5, 1].map((v) => [-1, -0.6, 0, 0.6, 1].map((u) => [u * ap * (0.72 - v * 0.2), y0 + v * k.screen!, z0 - v * k.screen! * 0.55 + 0.05 * (1 - u * u) - 0.006] as V3)), SMOKE, false, true));
    }
    tailLamp(top - 0.06 + up, b0 - 0.012, bw * (ro ? 0.5 : 0.72), ro ? 0.045 : 0.03);
    // Grab rail, stand, plate.
    for (const s of [-1, 1]) trim.tube([s * bw * 0.95, top + 0.03 + up * 0.3, rear - 0.04], [s * bw * 0.5, top + 0.07 + up, b0 - 0.0], 0.012, 0.012, 6, k.metal ? CHROME : GREY);
    trim.tube([bw * 0.5, top + 0.07 + up, b0], [-bw * 0.5, top + 0.07 + up, b0], 0.012, 0.012, 6, k.metal ? CHROME : GREY);
    plateArm(0.56, back + 0.02);
    shocks();
    pipe();
    for (const s of [-1, 1]) badge(decals, d.badge[1], [s * (bw * (ro ? 1.09 : 1.0) + 0.022), top - 0.13, rear + 0.1], flank(s), 0.3);
  } else if (k.kind === 'bebek') {
    const ap = k.apron!, az = axis(0.64) + 0.02, b0 = back + 0.06, top = seatY - 0.04;
    legs(0.018, 0.7, k.shock === 'mono' ? CHROME : GREY);
    caliper(0.075);
    mudguard(rF, front, rF, 0.3, 2.6, 0.06, paint, W);
    // Leg shields sweeping down either side of the engine, and the sloping spine.
    for (const s of [-1, 1]) {
      panel(paint, [[az + 0.06, 0.84], [az + 0.08, 0.7], [az - 0.02, 0.5], [az - 0.2, 0.32], [az - 0.3, 0.33], [az - 0.22, 0.52], [az - 0.12, 0.74], [az - 0.04, 0.86]], 0.02, W, s * ap * 0.86, 0.03);
      panel(twoB, [[az + 0.03, 0.66], [az - 0.14, 0.42], [az - 0.22, 0.4], [az - 0.12, 0.6], [az, 0.74]], 0.012, two, s * (ap * 0.86 + 0.016));
    }
    hull(paint, [[az - 0.1, ap * 0.8, 0.6, 0.84], [az, ap * 0.86, 0.58, 0.88], [az + 0.07, ap * 0.5, 0.62, 0.84]], W);
    hull(paint, [[rear + 0.36, bw * 0.75, top - 0.16, top - 0.02], [lerp(rear + 0.36, az, 0.5), 0.07, 0.48, 0.62], [az - 0.08, 0.08, 0.56, 0.78]], W);
    // Horizontal engine with finned barrel.
    hull(trim, [[rear + 0.42, 0.1, 0.24, 0.42], [rear + 0.64, 0.12, 0.23, 0.44], [rear + 0.72, 0.06, 0.28, 0.4]], GREY);
    on(trim, V.fins, () => trim.box(0, 0.36, rear + 0.79, 0.15, 0.13, 0.13, GREY, 0, { bottom: true }));
    trim.tube([0.1, 0.33, rear + 0.5], [0.135, 0.33, rear + 0.5], 0.062, 0.055, 16, GREY, true); // clutch cover
    trim.tube([-0.1, 0.33, rear + 0.52], [-0.125, 0.33, rear + 0.52], 0.07, 0.062, 16, GREY, true);
    trim.tube([-0.06, 0.32, rear + 0.86], [-0.13, 0.24, rear + 0.55], 0.017, 0.017, 7, CHROME); // header pipe
    trim.tube([0.12, 0.27, rear + 0.76], [0.15, 0.27, rear + 0.42], 0.008, 0.008, 6, GREY, true); // gear pedal
    for (const s of [-1, 1]) on(trim, V.ribbed, () => { for (const z of [0.6, 0.3]) trim.tube([s * 0.13, 0.27 + (z < 0.5 ? 0.05 : 0), rear + z], [s * 0.22, 0.27 + (z < 0.5 ? 0.05 : 0), rear + z], 0.017, 0.017, 8, BLACK, true); });
    flash([[az + 0.03, 0.79], [az - 0.08, 0.6], [az - 0.2, 0.43]], ap * 0.86 + 0.0235, 0.03, k.two === undefined ? rgb(0xb3141c) : rgb(0xe0a514));
    // Tail: slim flanks rising to the lamp.
    hull(paint, [[b0, bw * 0.4, top - 0.06 + up, top + up], [b0 + 0.14, bw * 0.85, top - 0.13 + up * 0.7, top + up * 0.7], [rear + 0.14, bw, 0.54, top + up * 0.12], [rear + 0.42, bw * 0.8, 0.5, top - 0.01]], W, 0, 0.66);
    for (const s of [-1, 1]) panel(twoB, [[b0 + 0.1, top - 0.08 + up * 0.8], [rear + 0.1, 0.56], [rear + 0.36, 0.52], [rear + 0.3, 0.62], [b0 + 0.16, top - 0.03 + up * 0.7]], 0.012, two, s * bw * 0.95);
    made(V.vinyl, [[b0 + 0.02, bw * 0.5, top + up * 0.85, top + 0.035 + up * 0.9], [rear - 0.02, bw * 1.1, top + up * 0.2, top + 0.07 + up * 0.3], [rear + 0.2, bw * 1.15, top - 0.02, top + 0.05], [rear + 0.5, bw * 0.6, top - 0.06, top]], seatCol, 0, 0.6);
    mudguard(rR, rear, rR, 0.8, 2.45, 0.06, trim, BLACK);
    // Chain case, swing arm, foot pegs, gear side.
    hull(trim, [[rear - 0.06, 0.02, rR - 0.05, rR + 0.06], [rear + 0.42, 0.022, rR - 0.03, rR + 0.09]], BLACK, 0.09);
    trim.tube([-0.2, 0.27, rear + 0.6], [0.2, 0.27, rear + 0.6], 0.013, 0.013, 6, BLACK, true);
    const hw = ap * 0.8;
    hull(paint, [[barZ - 0.08, hw * 0.8, barY - 0.04, barY + 0.05], [barZ + 0.03, hw, barY - 0.08, barY + 0.065], [barZ + 0.11, hw * 0.6, barY - 0.06, barY + 0.035]], W);
    dash(barY + 0.056, barZ - 0.03, hw * 0.55, k.spokes === 0);
    if (k.lampOn === 'bar') head(barY - 0.012, barZ + 0.115, hw * 1.05);
    else head(0.77, az + 0.085, ap * 0.85);
    indicators(k.lampOn === 'bar' ? 0.76 : barY - 0.02, k.lampOn === 'bar' ? az + 0.07 : barZ + 0.1, ap * 0.72);
    bars(0.32, 0.03, 0.1);
    mirrors(0.28, barY + 0.2, barZ - 0.01);
    tailLamp(top - 0.03 + up, b0 - 0.012, bw * 0.75);
    trim.tube([bw * 0.9, top + 0.02 + up * 0.4, rear - 0.1], [bw * 0.5, top + 0.06 + up, b0], 0.012, 0.012, 6, GREY);
    trim.tube([-bw * 0.9, top + 0.02 + up * 0.4, rear - 0.1], [-bw * 0.5, top + 0.06 + up, b0], 0.012, 0.012, 6, GREY);
    plateArm(0.58, back + 0.02);
    shocks();
    pipe();
    for (const s of [-1, 1]) badge(decals, d.badge[1], [s * (ap * 0.86 + 0.034), 0.6, az - 0.09], flank(s), 0.26);
  } else if (sport) {
    const top = seatY - 0.03, nose = front - 0.02, b0 = back + 0.05;
    legs(0.024, 0.78, d.model === 'r15' ? rgb(0xb98b2e) : GREY, 0.09);
    caliper(0.092);
    mudguard(rF, front, rF, 0.25, 2.5, 0.075, paint, W);
    // Full fairing: nose cone, flank sheets with a dark lower half and an air outlet.
    hull(paint, [[nose - 0.42, 0.17, 0.66, 0.9], [nose - 0.24, 0.2, 0.64, 0.98], [nose - 0.1, 0.17, 0.68, 0.97], [nose + 0.02, 0.1, 0.72, 0.9], [nose + 0.07, 0.04, 0.76, 0.84]], W, 0, 0.7);
    for (const s of [-1, 1]) {
      panel(paint, [[nose + 0.0, 0.8], [nose - 0.12, 0.6], [nose - 0.34, 0.44], [nose - 0.72, 0.36], [nose - 0.78, 0.5], [nose - 0.62, 0.74], [nose - 0.4, 0.86]], 0.03, W, s * 0.165, 0.035);
      panel(trim, [[nose - 0.3, 0.44], [nose - 0.72, 0.36], [nose - 0.84, 0.24], [nose - 0.44, 0.2], [nose - 0.28, 0.32]], 0.026, two, s * 0.14, 0.03);
      on(trim, V.mesh, () => panel(trim, [[nose - 0.36, 0.7], [nose - 0.56, 0.52], [nose - 0.62, 0.62], [nose - 0.5, 0.74]], 0.01, BLACK, s * 0.192));
    }
    // Tank, two-piece seat, sharp tail.
    hull(paint, [[rear + 0.5, 0.1, 0.66, top + 0.06], [rear + 0.62, 0.15, 0.64, top + 0.17], [rear + 0.8, 0.155, 0.64, top + 0.2], [rear + 0.94, 0.1, 0.66, top + 0.12]], W);
    made(V.vinyl, [[rear + 0.12, 0.13, top - 0.05, top + 0.02], [rear + 0.32, 0.15, top - 0.06, top + 0.03], [rear + 0.52, 0.09, top - 0.06, top + 0.03]], seatCol);
    hull(paint, [[b0, 0.05, top - 0.02 + up, top + 0.05 + up], [b0 + 0.16, bw * 0.85, top - 0.1 + up * 0.8, top + 0.04 + up * 0.85], [rear + 0.16, bw, top - 0.17, top + 0.02 + up * 0.35], [rear + 0.38, bw * 0.8, top - 0.2, top - 0.05]], W, 0, 0.62);
    made(V.vinyl, [[b0 + 0.08, 0.07, top + 0.04 + up * 0.9, top + 0.075 + up * 0.95], [rear + 0.1, 0.11, top + 0.02 + up * 0.35, top + 0.07 + up * 0.5]], seatCol);
    // Engine, perimeter frame, swing arm, chain.
    hull(trim, [[rear + 0.42, 0.13, 0.26, 0.52], [rear + 0.72, 0.14, 0.24, 0.56], [rear + 0.86, 0.1, 0.3, 0.52]], GREY);
    for (const s of [-1, 1]) {
      trim.tube([s * 0.09, rR, rear], [s * 0.1, 0.42, rear + 0.44], 0.026, 0.032, 7, DARK);
      trim.tube([s * 0.12, 0.44, rear + 0.44], [s * 0.1, 0.8, nose - 0.38], 0.03, 0.03, 7, BLACK);
      trim.tube([s * 0.13, 0.34, rear + 0.4], [s * 0.22, 0.35, rear + 0.38], 0.012, 0.012, 6, GREY, true);
    }
    mudguard(rR, rear, rR, 1.2, 2.5, 0.06, trim, BLACK);
    // Filler cap, chain on its sprocket, race stripes, instruments, header pipes.
    trim.tube([0, top + 0.19, rear + 0.76], [0, top + 0.204, rear + 0.76], 0.035, 0.033, 14, CHROME, true);
    trim.tube([0.075, rR, rear], [0.082, rR, rear], 0.095, 0.095, 20, GREY, true);
    for (const y of [0.09, -0.09]) trim.tube([0.08, rR + y, rear], [0.09, 0.4 + y * 0.35, rear + 0.44], 0.007, 0.007, 5, DARK);
    on(trim, V.fins, () => trim.box(0, 0.48, rear + 0.84, 0.18, 0.2, 0.1, GREY, 0, { bottom: true }));
    flash([[nose - 0.06, 0.74], [nose - 0.36, 0.76], [nose - 0.62, 0.68]], 0.1965, 0.035, d.model === 'ninja' ? rgb(0x17181a) : rgb(0xe8eaea));
    dash(0.95, nose - 0.2, 0.06, false);
    on(trim, V.screen, () => trim.loft([0, 0.5, 1].map((v) => [-1, -0.6, 0, 0.6, 1].map((u) => [u * 0.15 * (1 - v * 0.25), 0.93 + v * k.screen!, nose - 0.08 - v * 0.17 + 0.06 * (1 - u * u)] as V3)), SMOKE, false));
    on(trim, V.screen, () => trim.loft([0, 0.5, 1].map((v) => [-1, -0.6, 0, 0.6, 1].map((u) => [u * 0.15 * (1 - v * 0.25), 0.93 + v * k.screen!, nose - 0.086 - v * 0.17 + 0.06 * (1 - u * u)] as V3)), SMOKE, false, true));
    head(0.82, nose + 0.05, 0.16);
    bars(0.31, -0.01, 0.1);
    mirrors(0.27, 1.05, nose - 0.14);
    indicators(0.72, nose - 0.08, 0.2);
    tailLamp(top + 0.01 + up, b0 - 0.012, 0.07, 0.02);
    plateArm(0.68, back + 0.03);
    shocks();
    if (k.exhaust === 'up') pipe();
    else {
      trim.tube([-0.15, 0.3, rear + 0.3], [-0.17, 0.42, rear - 0.12], 0.045, 0.055, 12, GREY, true);
      trim.tube([-0.17, 0.42, rear - 0.12], [-0.171, 0.425, rear - 0.15], 0.055, 0.03, 12, BLACK, true);
    }
    for (const s of [-1, 1]) badge(decals, d.badge[1], [s * 0.212, 0.56, nose - 0.5], flank(s), 0.34);
    seat = [0, seatY - 0.77, rear + 0.34];
  } else if (trail) {
    const top = seatY - 0.02, b0 = back + 0.06;
    legs(0.024, 0.94, CHROME, 0.095);
    caliper(0.098);
    on(trim, V.ribbed, () => { for (const s of [-1, 1]) trim.tube([s * 0.09, 0.62, axis(0.62)], [s * 0.088, 0.78, axis(0.78)], 0.034, 0.031, 9, BLACK); }); // fork gaiters
    // High beak, tank with shrouds, long flat seat.
    panel(paint, [[front + 0.2, 0.84], [front + 0.02, 0.8], [front - 0.26, 0.82], [front - 0.26, 0.87], [front, 0.88]], 0.06, W, 0, 0.02);
    hull(paint, [[rear + 0.56, 0.08, 0.72, top + 0.02], [rear + 0.74, 0.12, 0.7, top + 0.09], [rear + 0.92, 0.09, 0.74, top + 0.1]], W);
    for (const s of [-1, 1]) {
      panel(paint, [[rear + 0.7, 0.84], [rear + 1.02, 0.9], [rear + 1.1, 0.8], [rear + 0.96, 0.56], [rear + 0.84, 0.56]], 0.016, W, s * 0.13, 0.03);
      panel(trim, [[b0 + 0.14, top - 0.04], [rear + 0.3, top - 0.08], [rear + 0.44, 0.62], [rear + 0.24, 0.62], [b0 + 0.16, top - 0.12]], 0.014, two, s * 0.1, 0.02);
      trim.tube([s * 0.08, rR, rear], [s * 0.09, 0.44, rear + 0.48], 0.022, 0.028, 7, GREY);
      trim.tube([s * 0.09, 0.44, rear + 0.5], [s * 0.06, 0.92, front - 0.32], 0.022, 0.022, 7, BLACK);
      trim.tube([s * 0.1, 0.32, rear + 0.5], [s * 0.2, 0.33, rear + 0.5], 0.013, 0.013, 6, GREY, true);
    }
    made(V.vinyl, [[b0 + 0.1, 0.07, top - 0.03, top + 0.03], [rear + 0.3, 0.1, top - 0.05, top + 0.03], [rear + 0.7, 0.07, top - 0.03, top + 0.07]], seatCol);
    panel(paint, [[b0 - 0.0, top - 0.0], [b0 + 0.36, top - 0.03], [b0 + 0.36, top - 0.07], [b0 + 0.02, top - 0.04]], 0.06, W, 0, 0.01);
    hull(trim, [[rear + 0.42, 0.1, 0.3, 0.52], [rear + 0.72, 0.11, 0.28, 0.6], [rear + 0.84, 0.06, 0.34, 0.56]], GREY);
    on(trim, V.fins, () => trim.box(0, 0.6, rear + 0.66, 0.14, 0.16, 0.15, GREY, 0, { bottom: true }));
    trim.tube([-0.05, 0.56, rear + 0.76], [-0.12, 0.42, rear + 0.34], 0.02, 0.02, 8, CHROME);
    trim.tube([0.085, rR, rear], [0.092, rR, rear], 0.1, 0.1, 20, GREY, true);
    for (const y of [0.095, -0.095]) trim.tube([0.09, rR + y, rear], [0.1, 0.42 + y * 0.35, rear + 0.48], 0.007, 0.007, 5, DARK);
    dash(barY + 0.02, barZ + 0.07, 0.045, false);
    flash([[rear + 1.06, 0.8], [rear + 0.96, 0.72], [rear + 0.88, 0.62]], 0.1475, 0.04, rgb(0xe8eaea));
    panel(paint, [[barZ + 0.1, 0.78], [barZ + 0.05, 1.04], [barZ + 0.1, 1.06], [barZ + 0.17, 0.92], [barZ + 0.17, 0.8]], 0.11, W, 0, 0.02);
    head(0.9, barZ + 0.17, 0.11);
    bars(0.37, 0.03, 0.08);
    mirrors(0.3, barY + 0.17, barZ);
    indicators(0.88, barZ + 0.08, 0.15);
    tailLamp(top - 0.03, b0 + 0.02, 0.05, 0.022);
    plateArm(0.74, back + 0.08);
    shocks();
    pipe();
    for (const s of [-1, 1]) badge(decals, d.badge[1], [s * 0.15, 0.78, rear + 0.94], flank(s), 0.22);
    seat = [0, seatY - 0.77, rear + 0.36];
  } else {
    // Hardtail mountain bike: tube frame, suspension fork, cranks and pedals.
    const bb: V3 = [0, 0.3, rear + 0.43], st: V3 = [0, 0.74, rear + 0.27], ht: V3 = [0, 0.8, axis(0.8)], hb: V3 = [0, 0.68, axis(0.68)];
    const tube = (a: V3, b: V3, r: number, m = paint, c = W) => m.tube(a, b, r, r, 8, c, true);
    tube(bb, st, 0.017);
    tube([0, 0.69, rear + 0.285], ht, 0.02);
    tube(bb, hb, 0.024);
    tube(hb, [0, 0.84, axis(0.84)], 0.022);
    for (const s of [-1, 1]) {
      tube([s * 0.03, bb[1], bb[2]], [s * 0.065, rR, rear], 0.009);
      tube([s * 0.02, 0.68, rear + 0.285], [s * 0.065, rR, rear], 0.008);
      trim.tube([s * 0.06, rF, front], [s * 0.06, 0.55, axis(0.55)], 0.018, 0.019, 8, BLACK);
      trim.tube([s * 0.06, 0.55, axis(0.55)], [s * 0.055, 0.68, axis(0.68)], 0.014, 0.014, 8, CHROME);
      const a = s > 0 ? 0.6 : 0.6 + Math.PI, c: V3 = [s * 0.08, bb[1] + Math.sin(a) * 0.17, bb[2] + Math.cos(a) * 0.17];
      trim.tube([s * 0.07, bb[1], bb[2]], c, 0.012, 0.01, 7, GREY);
      trim.box(c[0] + s * 0.055, c[1], c[2], 0.09, 0.02, 0.06, DARK, 0, { bottom: true });
    }
    trim.box(0, 0.69, axis(0.69), 0.15, 0.03, 0.04, BLACK);
    trim.tube([0.05, bb[1], bb[2]], [0.056, bb[1], bb[2]], 0.075, 0.075, 18, two, true);
    trim.tube([0.05, rR, rear], [0.058, rR, rear], 0.055, 0.03, 14, GREY, true);
    for (const y of [0.07, -0.07]) trim.tube([0.053, bb[1] + y, bb[2]], [0.053, rR + y * 0.6, rear], 0.004, 0.004, 4, DARK);
    trim.tube([0, 0.73, rear + 0.273], [0, seatY - 0.03, rear + 0.215], 0.013, 0.013, 7, two);
    made(V.vinyl, [[rear + 0.08, 0.07, seatY - 0.02, seatY + 0.025], [rear + 0.18, 0.06, seatY - 0.03, seatY + 0.018], [rear + 0.33, 0.018, seatY - 0.02, seatY + 0.012]], seatCol);
    tube([0, 0.83, axis(0.83)], [0, barY, barZ + 0.03], 0.014, trim, BLACK);
    bars(0.32, 0.015, 0.04);
    lens(lamp, [0, barY + 0.02, barZ + 0.075], 0.022, 0.022, 0.01);
    trim.tube([0, barY + 0.02, barZ + 0.03], [0, barY + 0.02, barZ + 0.074], 0.02, 0.024, 10, BLACK, true);
    // Cassette and derailleur, linear-pull brakes, cables, bottle in its cage, bell.
    for (let i = 0; i < 4; i++) trim.tube([0.034 + i * 0.006, rR, rear], [0.037 + i * 0.006, rR, rear], 0.052 - i * 0.008, 0.052 - i * 0.008, 16, CHROME, true);
    trim.tube([0.058, rR - 0.03, rear - 0.005], [0.056, rR - 0.11, rear + 0.03], 0.012, 0.009, 6, BLACK, true);
    for (const s of [-1, 1]) {
      trim.tube([s * 0.035, rF + rF * 0.84, axis(rF * 1.84) + 0.045], [s * 0.032, rF * 1.84 + 0.1, axis(rF * 1.84) + 0.04], 0.007, 0.006, 5, CHROME);
      trim.box(s * 0.024, rF * 1.84 + 0.01, axis(rF * 1.84) + 0.05, 0.012, 0.014, 0.055, BLACK);
      trim.tube([s * 0.17, barY, barZ + 0.02], [0, 0.72, axis(0.72) + 0.06], 0.003, 0.003, 4, BLACK);
    }
    const mid = (q: number, o: number): V3 => [0, lerp(bb[1], hb[1], q) + o, lerp(bb[2], hb[2], q) - o * 0.6];
    on(trim, V.plain, () => trim.tube(mid(0.38, 0.055), mid(0.66, 0.055), 0.034, 0.034, 12, rgb(0xd7e4ea), true));
    trim.tube(mid(0.66, 0.055), mid(0.71, 0.055), 0.017, 0.014, 8, two, true);
    trim.ball(0.13, barY + 0.035, barZ + 0.0, 0.02, 0.014, 0.02, CHROME, 10, 6);
    tail.ball(0, seatY - 0.12, rear + 0.2, 0.02, 0.025, 0.015, W, 8, 6);
    for (const s of [-1, 1]) badge(decals, d.badge[0], [s * 0.026, 0.52, lerp(bb[2], hb[2], 0.55)], flank(s), 0.2);
    seat = [0, seatY - 0.77, rear + 0.24];
  }
  if (!cycle) trim.tube([0.1, 0.27, rear + 0.5], [0.24, 0.01, rear + 0.44], 0.011, 0.011, 5, GREY);
  else trim.tube([0.06, 0.32, rear + 0.05], [0.2, 0.01, rear + 0.0], 0.007, 0.007, 5, GREY);
  /** Front number plate: hung under the headlamp or on the apron. */
  const nosePlate = (): { y: number; z: number } => {
    if (sport) return { y: 0.66, z: front - 0.0 };
    if (trail) return { y: 0.72, z: barZ + 0.19 };
    if (k.kind === 'bebek') return { y: 0.68, z: axis(0.64) + 0.115 };
    return k.round ? { y: 0.615, z: axis(0.62) + 0.155 } : { y: 0.632, z: axis(0.62) + 0.235 };
  };
  if (!cycle) {
    const p = nosePlate();
    trim.box(0, p.y, p.z - 0.01, 0.235, 0.125, 0.012, BLACK, 0, { bottom: true });
    trim.box(0, p.y + 0.02, p.z - 0.035, 0.03, 0.05, 0.05, BLACK, 0, { bottom: true });
  }
  let beacon: { red: THREE.BufferGeometry; blue: THREE.BufferGeometry } | undefined;
  if (d.livery === 'police') {
    // Patrol bike: a rear rack with a box and a pair of lamps on a short mast.
    trim.box(0, seatY + 0.14, rear - 0.12, 0.36, 0.3, 0.34, rgb(0xf3f4f3));
    trim.box(0, seatY + 0.14, rear - 0.12, 0.37, 0.07, 0.35, rgb(0x0d2a6b));
    trim.tube([0, seatY + 0.28, rear - 0.24], [0, 1.36, rear - 0.24], 0.012, 0.012, 5, DARK);
    const red = new MeshBatch(), blue = new MeshBatch();
    red.box(-0.05, 1.39, rear - 0.24, 0.08, 0.06, 0.06, W);
    blue.box(0.05, 1.39, rear - 0.24, 0.08, 0.06, 0.06, W);
    beacon = { red: red.build(), blue: blue.build() };
  }
  return {
    beacon, paint, trim, decals, tail, lamp,
    wheel: wheel(rF, ty, k.spokes ?? 5, cycle ? 'none' : 'disc'), wheelRear: wheel(rR, ty * 1.12, k.spokes ?? 5, cycle ? 'none' : sport || trail || !!k.tunnel || k.shock === 'mono' ? 'disc' : 'drum'), wheels,
    plates: cycle ? [] : [{ y: (trail ? 0.6 : sport ? 0.54 : 0.43), z: back + (trail ? 0.07 : 0.02), w: 0.24, front: false }, { ...nosePlate(), w: 0.22, front: true }],
    seat,
    ride: { lean: sport ? 0.42 : trail ? 0.05 : cycle ? 0.3 : 0.1, feet: sport ? 0.55 : trail ? 0.2 : cycle ? 0.35 : k.kind === 'bebek' ? 0.12 : 0, grip: [grip[0] - seat[0], grip[1] - seat[1], grip[2] - seat[2]] as V3 },
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// What a barber's chair looks like: a chrome foot and column that stay, and on them what goes up and down
// (seat, backrest, armrests) and the footrest that slides out. Its measures are in sim/BarberChair.

import { SEAT, seatHigh } from '../sim/BarberChair';
import { type MeshBatch, rgb, type RGB, type V3 } from './MeshBatch';

/** A point of the chair: to the left of whoever sits in it, up, and toward the mirror. */
type At = (x: number, y: number, z: number) => V3;
const CHROME = rgb(0xc4c8cc), HIDE = rgb(0x1a1a1d), RED = rgb(0x8e1c20);

/** A shape of this outline (y, z), from `x0` to `x1` across. */
function slab(b: MeshBatch, at: At, x0: number, x1: number, line: Array<[y: number, z: number]>, col: RGB): void {
  const my = line.reduce((s, p) => s + p[0], 0) / line.length, mz = line.reduce((s, p) => s + p[1], 0) / line.length, mid = at((x0 + x1) / 2, my, mz);
  /** Wound so that it is seen from outside. */
  const face = (p: V3, q: V3, r: V3, s: V3): void => {
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = n[0] * ((p[0] + r[0]) / 2 - mid[0]) + n[1] * ((p[1] + r[1]) / 2 - mid[1]) + n[2] * ((p[2] + r[2]) / 2 - mid[2]);
    if (out >= 0) b.quad(p, q, r, s, col);
    else b.quad(p, s, r, q, col);
  };
  line.forEach(([y, z], i) => {
    const [y2, z2] = line[(i + 1) % line.length];
    face(at(x0, y, z), at(x1, y, z), at(x1, y2, z2), at(x0, y2, z2));
    for (const x of [x0, x1]) face(at(x, my, mz), at(x, y, z), at(x, (y + y2) / 2, (z + z2) / 2), at(x, y2, z2));
  });
}
const block = (b: MeshBatch, at: At, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: RGB): void => slab(b, at, x0, x1, [[y0, z0], [y0, z1], [y1, z1], [y1, z0]], col);

/** What stands still, on a floor at 0. */
export function chairFoot(b: MeshBatch, at: At): void {
  b.tube(at(0, 0, 0), at(0, 0.03, 0), 0.27, 0.26, 20, CHROME, true);
  b.tube(at(0, 0.03, 0), at(0, 0.05, 0), 0.26, 0.1, 20, CHROME, true);
  b.tube(at(0, 0.05, 0), at(0, 0.25, 0), 0.06, 0.06, 12, CHROME, true);
}

/** What goes up and down, the leather of the seat at 0. */
export function chairSeat(b: MeshBatch, at: At): void {
  const { front, back, tilt, backHigh, arm, side } = SEAT, lean = (y: number): number => back - tilt * y;
  b.tube(at(0, -0.36, 0), at(0, -0.12, 0), 0.045, 0.045, 10, CHROME);
  slab(b, at, -0.22, 0.22, [[-0.15, -0.16], [-0.15, 0.17], [-0.12, 0.17], [-0.12, -0.16]], CHROME);
  // The seat falls away toward the knees.
  slab(b, at, -0.24, 0.24, [[-0.12, back - 0.05], [-0.12, front - 0.02], [-0.095, front], [-0.065, front - 0.005], [-0.035, front - 0.035], [-0.012, front - 0.09], [0, front - 0.16], [0, back - 0.05]], HIDE);
  slab(b, at, -0.24, 0.24, [[0.01, lean(0.01)], [backHigh, lean(backHigh)], [backHigh + 0.02, lean(backHigh) - 0.03], [backHigh, lean(backHigh) - 0.07], [-0.05, lean(-0.05) - 0.07], [-0.05, lean(-0.05)]], HIDE);
  for (const y of [0.1, 0.24, 0.38]) slab(b, at, -0.18, 0.18, [[y, lean(y)], [y + 0.02, lean(y) + 0.003], [y + 0.1, lean(y + 0.12) + 0.003], [y + 0.12, lean(y + 0.12)], [y + 0.06, lean(y) - 0.02]], RED);
  // The headrest on its rod.
  slab(b, at, -0.02, 0.02, [[backHigh - 0.05, lean(0.5) - 0.045], [backHigh + 0.13, lean(0.68) - 0.045], [backHigh + 0.13, lean(0.68) - 0.065], [backHigh - 0.05, lean(0.5) - 0.065]], CHROME);
  slab(b, at, -0.12, 0.12, [[0.61, lean(0.61) - 0.012], [0.64, lean(0.64)], [0.73, lean(0.73)], [0.76, lean(0.76) - 0.012], [0.76, lean(0.76) - 0.06], [0.61, lean(0.61) - 0.06]], HIDE);
  for (const s of [-1, 1]) {
    const x = s * side;
    slab(b, at, x - 0.032, x + 0.032, [[arm - 0.045, -0.2], [arm - 0.045, 0.12], [arm - 0.03, 0.14], [arm - 0.01, 0.14], [arm, 0.12], [arm, -0.2]], HIDE);
    for (const z of [-0.13, 0.05]) block(b, at, x - 0.012, x + 0.012, -0.14, arm - 0.04, z - 0.012, z + 0.012, CHROME);
    block(b, at, Math.min(x, s * 0.2) - 0.01, Math.max(x, s * 0.2) + 0.01, -0.15, -0.125, -0.14, 0.06, CHROME);
  }
}

/** The footrest when it is out, seen from the seat (its leather at 0). */
export function chairRest(b: MeshBatch, at: At): void {
  const y = -SEAT.rest, z = SEAT.out;
  block(b, at, -0.17, 0.17, y - 0.03, y, z - 0.07, z + 0.09, CHROME);
  for (const k of [-0.03, 0.01, 0.05]) block(b, at, -0.15, 0.15, y - 0.002, y + 0.003, z + k - 0.008, z + k + 0.008, HIDE);
  for (const s of [-1, 1]) block(b, at, s * 0.13 - 0.011, s * 0.13 + 0.011, y - 0.025, y - 0.003, z - 0.4, z - 0.07, CHROME);
}

/** A chair nobody works at: low, with its footrest in. */
export function drawChair(b: MeshBatch, at: At): void {
  const y0 = seatHigh(0);
  chairFoot(b, at);
  chairSeat(b, (x, y, z) => at(x, y0 + y, z));
  chairRest(b, (x, y, z) => at(x, y0 + y, z - (SEAT.out - SEAT.in)));
}

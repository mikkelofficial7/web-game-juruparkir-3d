// Generates the parking lot for a site: bays, drive aisle, driveway mouths, and
// the exact manoeuvre each vehicle class uses to enter and leave every bay.
//
// Lot frame: x along the street with traffic, z = 0 at the frontage, -z deeper
// into the lot, +z the street.

import type { P2 } from '../geo/geometry2d';
import type { VehicleBodySpec, VehicleType } from '../game/types';
import { driveArcs, filletPolyline, PathTrack } from './PathTrack';
import { corners, obbOverlap, type OBB, type Pose } from './obb';

export type BayKind = 'perpendicular' | 'angled' | 'parallel' | 'motorcycle';

export interface Bay {
  id: string;
  kind: BayKind;
  accepts: VehicleType;
  /** Centre, heading a parked vehicle should have, and half extents. */
  box: OBB;
}

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface LotLayout {
  width: number;
  depth: number;
  roadZ: number;
  bays: Bay[];
  store: Rect;
  terrace: Rect;
  island: Rect;
  backRow: Rect;
  mouthIn: { x0: number; x1: number };
  mouthOut: { x0: number; x1: number };
  aisleZ: number;
  storeDoor: P2;
  /** Street -> entry -> aisle -> exit -> street, as one continuous path. */
  main: PathTrack;
  serviceS: number; // where the front bumper of the served vehicle stops
  aisleS: number; // aisle begins (vehicles may be assigned bays beyond this)
  exitHoldS: number; // stop line before crossing the pavement
  mergeS: number; // back in the street lane
}

const AISLE_Z = -4.5; // drive line hugs the street side for a wider swing into the back row
const BACK_Z = -9.5; // front line of the back row
const ISLAND_Z = -2.6;
const BAY_W = 2.9;
const BAY_L = 5.0;
const ANGLE = Math.PI / 3;
const TURN = (50 * Math.PI) / 180;

export function buildLot(width: number, depth: number, roadZ: number, lane: P2[]): LotLayout {
  const half = width / 2;
  const a0 = -half + 10.5; // aisle straight starts
  const a1 = half - 9.5; // ... and ends
  const bays: Bay[] = [];
  const add = (kind: BayKind, accepts: VehicleType, x: number, z: number, h: number, w: number, l: number, prefix: string) => {
    const n = bays.filter((b) => b.id.startsWith(prefix)).length + 1;
    bays.push({ id: `${prefix}${n}`, kind, accepts, box: { x, z, h, hw: w / 2, hl: l / 2 } });
  };

  // Back row: perpendicular bays first, 60° bays toward the exit.
  const rowStart = a0 + 3.0;
  const rowEnd = half - 4.6;
  const step = BAY_W / Math.sin(ANGLE);
  const nAngled = rowEnd - rowStart > 20 ? 3 : 2;
  const angledLen = nAngled * step + 1.3;
  const nPerp = Math.max(1, Math.floor((rowEnd - rowStart - angledLen) / BAY_W));
  for (let i = 0; i < nPerp; i++) add('perpendicular', 'car', rowStart + BAY_W * (i + 0.5), BACK_Z - BAY_L / 2, Math.PI, BAY_W, BAY_L, 'A');
  const ax0 = rowStart + nPerp * BAY_W + 0.35;
  const cz = BACK_Z - (Math.sin(ANGLE) * BAY_L) / 2 - (Math.cos(ANGLE) * BAY_W) / 2;
  const slant = (Math.cos(ANGLE) * BAY_L) / 2;
  for (let i = 0; i < nAngled; i++) add('angled', 'car', ax0 + slant - 0.35 + step * (i + 0.5), cz, Math.PI / 2 + ANGLE, BAY_W, BAY_L, 'B');

  // Street-side island: parallel bays, then motorcycles.
  const islandX0 = a0 - 0.6;
  const islandX1 = a1 + 0.6;
  const nPar = islandX1 - islandX0 > 22 ? 2 : 1;
  for (let i = 0; i < nPar; i++) add('parallel', 'car', islandX0 + 3.6 + i * 6.6, ISLAND_Z + 1.2, Math.PI / 2, 2.3, 6.4, 'P');
  const motoX0 = islandX0 + 0.4 + nPar * 6.6 + 1.0;
  const motoStep = 1.12 / Math.sin(ANGLE); // slanted, the way attendants line motorbikes up
  const nMoto = Math.min(10, Math.floor((islandX1 - 0.9 - motoX0) / motoStep));
  for (let i = 0; i < nMoto; i++) add('motorcycle', 'motorcycle', motoX0 + (i + 0.5) * motoStep, ISLAND_Z + 1.28, Math.PI / 2 - ANGLE, 1.0, 2.2, 'M');

  // Main path: leave the street lane at 50°, straight aisle, mirror out.
  const R = 4.8;
  const slope = 1 / Math.tan(TURN);
  const cIn = { x: a0 - R * Math.tan(TURN / 2), z: AISLE_Z };
  const cOut = { x: a1 + R * Math.tan(TURN / 2), z: AISLE_Z };
  const laneAt = (x: number) => laneZ(lane, x);
  const solve = (c: P2, dir: 1 | -1): P2 => {
    let x = c.x + dir * 8;
    for (let i = 0; i < 12; i++) x = c.x + dir * (laneAt(x) - AISLE_Z) * slope;
    return { x, z: laneAt(x) };
  };
  const pIn = solve(cIn, -1);
  const pOut = solve(cOut, 1);
  const margin = R * Math.tan(TURN / 2) + 0.3;
  const before = lane.slice(0, firstBeyond(lane, pIn.x - margin));
  const after = lane.slice(firstBeyond(lane, pOut.x + margin));
  const main = PathTrack.fromPolyline(filletPolyline([...before, pIn, cIn, cOut, pOut, ...after], R));

  const aisleS = main.project(a0, AISLE_Z);
  const crossS = (z: number, from: number, to: number, down: boolean) => {
    for (let s = from; s < to; s += 0.1) if (down ? main.at(s).z <= z : main.at(s).z >= z) return s;
    return to;
  };
  const inS = main.project(pIn.x, pIn.z, 0, aisleS);
  const endAisle = main.project(a1, AISLE_Z, aisleS);
  const outS = main.project(pOut.x, pOut.z, endAisle);

  return {
    width,
    depth,
    roadZ,
    bays,
    store: { x0: -half + 5, z0: -depth + 0.4, x1: half - 5, z1: -16.9 },
    terrace: { x0: -half + 3, z0: -16.9, x1: half - 3, z1: -15.4 },
    island: { x0: islandX0, z0: ISLAND_Z, x1: islandX1, z1: -0.1 },
    backRow: { x0: rowStart, z0: -15.35, x1: rowEnd, z1: BACK_Z },
    mouthIn: { x0: Math.max(-half + 0.3, cIn.x - 5 * slope - 4.2), x1: islandX0 - 0.5 },
    mouthOut: { x0: islandX1 + 0.5, x1: Math.min(half - 0.3, cOut.x + 5 * slope + 4.2) },
    aisleZ: AISLE_Z,
    storeDoor: { x: 0, z: -16.5 },
    main,
    serviceS: crossS(-2.6, inS - 4, aisleS, true),
    aisleS,
    exitHoldS: crossS(-0.9, endAisle, outS + 6, false),
    mergeS: outS + 3,
  };
}

function laneZ(lane: P2[], x: number): number {
  let best = lane[0].z;
  let bd = Infinity;
  for (let i = 1; i < lane.length; i++) {
    const [a, b] = [lane[i - 1], lane[i]];
    if (b.x <= a.x) continue;
    const c = Math.max(a.x, Math.min(b.x, x));
    const z = a.z + ((b.z - a.z) * (c - a.x)) / (b.x - a.x);
    const d = Math.abs(c - x) * 10 + Math.abs(z);
    if (d < bd) {
      bd = d;
      best = z;
    }
  }
  return best;
}

/** Index of the first lane point past x, on the stretch in front of the lot. */
function firstBeyond(lane: P2[], x: number): number {
  let near = 0;
  lane.forEach((p, i) => {
    if (Math.hypot(p.x, p.z) < Math.hypot(lane[near].x, lane[near].z)) near = i;
  });
  let i = near;
  if (lane[i].x > x) while (i > 0 && lane[i - 1].x > x) i--;
  else while (i < lane.length && lane[i].x <= x) i++;
  return i;
}

export interface Manoeuvre {
  /** Rear-axle path from the aisle to the bay; headings are the body heading. */
  track: PathTrack;
  /** +1 nose-in, -1 reversing in. Leaving drives the same path backwards. */
  dir: 1 | -1;
  /** Where on the main path the manoeuvre starts. */
  mainS: number;
  /** Stretch of the main path swept by the manoeuvre. */
  claim: [number, number];
}

/** Whether a vehicle of this kind can be sent to a bay at all. */
export const roomFor = (v: { type: VehicleType; long?: boolean }, bay: Bay): boolean => bay.accepts === v.type && !(v.long && bay.kind === 'perpendicular');

/** Distance from the rear axle to the body centre. */
export const axleToCentre = (v: VehicleBodySpec): number => v.length / 2 - v.rearOverhang;

export function planManoeuvre(lot: LotLayout, bay: Bay, v: VehicleBodySpec): Manoeuvre {
  const co = axleToCentre(v);
  const R = v.minRadius;
  const { x, z, h } = bay.box;
  const end: Pose = { x: x - Math.sin(h) * co, z: z - Math.cos(h) * co, h };
  let poses: Pose[]; // from the bay back to the aisle
  let dir: 1 | -1 = 1;

  if (bay.kind === 'parallel') {
    // Leave forwards with an S-curve; entering is the same S in reverse.
    dir = -1;
    const d = end.z - lot.aisleZ;
    const alpha = Math.acos(1 - d / (2 * R));
    poses = driveArcs(end, [{ len: R * alpha, k: 1 / R }, { len: R * alpha, k: -1 / R }], 1);
  } else {
    const phi = Math.atan2(Math.sin(h - Math.PI / 2), Math.cos(h - Math.PI / 2)); // turn from the aisle heading
    const a = Math.abs(phi);
    const side = Math.sign(phi); // +1: bays on the left (-z)
    const straight = Math.max(0, (Math.abs(end.z - lot.aisleZ) - R * (1 - Math.cos(a))) / Math.sin(a));
    poses = driveArcs(end, [{ len: straight, k: 0 }, { len: R * a, k: side / R }], -1);
  }
  poses.reverse();
  const len = poses.reduce((s, p, i) => (i ? s + Math.hypot(p.x - poses[i - 1].x, p.z - poses[i - 1].z) : 0), 0);
  const track = PathTrack.fromPoses(poses, len / (poses.length - 1));
  const mainS = lot.main.project(poses[0].x, poses[0].z, lot.aisleS - 2, lot.exitHoldS);

  // Everything the body sweeps while still in the aisle.
  let lo = mainS;
  let hi = mainS;
  for (const p of poses) {
    for (const c of corners(bodyAt(p, v))) {
      if (c.z < BACK_Z || c.z > ISLAND_Z) continue;
      const s = mainS + (c.x - poses[0].x);
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
  }
  return { track, dir, mainS, claim: [lo - 0.8, hi + 0.4] };
}

/** Body box for a rear-axle pose. */
export function bodyAt(axle: Pose, v: VehicleBodySpec, pad = 0): OBB {
  const co = axleToCentre(v);
  return { x: axle.x + Math.sin(axle.h) * co, z: axle.z + Math.cos(axle.h) * co, h: axle.h, hw: v.width / 2 + pad, hl: v.length / 2 + pad };
}

/** Sanity check used by tests and at load: bays must not overlap anything. */
export function layoutProblems(lot: LotLayout): string[] {
  const out: string[] = [];
  const half = lot.width / 2;
  lot.bays.forEach((a, i) => {
    for (const c of corners(a.box)) {
      if (Math.abs(c.x) > half || c.z > 0.05 || c.z < lot.terrace.z1 - 0.05) out.push(`${a.id} keluar dari area parkir`);
      for (const m of [lot.mouthIn, lot.mouthOut]) if (c.x > m.x0 && c.x < m.x1 && c.z > ISLAND_Z) out.push(`${a.id} menutup akses`);
    }
    for (const b of lot.bays.slice(i + 1)) {
      if (obbOverlap({ ...a.box, hw: a.box.hw - 0.02, hl: a.box.hl - 0.02 }, b.box)) out.push(`${a.id} bertumpuk dengan ${b.id}`);
    }
  });
  return [...new Set(out)];
}

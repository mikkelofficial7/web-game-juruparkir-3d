// Body shapes of the four-wheeled fleet, one entry per model key in
// src/game/Fleet.ts. Lengths are metres. Side profile first, then the face and
// the tail as patches laid on the body surface:
//   [material, p0, bottom0, top0, p1, bottom1, top1]
// p runs from 0 (centre line) to 0.92 (corner), then in metres back along the
// side; both halves are drawn. Materials: l headlamp, d light strip, r tail
// lamp, w reverse lamp, a amber, k matt black, K gloss black, m mesh grille,
// s chrome slats, c chrome, g silver, x dark plastic, b body colour,
// o round lamp (p, centre height, radius).

import type { Rim } from './WheelModel';

export type Patch = [mat: string, p0: number, b0: number, t0: number, p1: number, b1: number, t1: number];
/** Pillar between the side windows: span at the belt, span at the roof (0 front .. 1 rear), black, body or chrome. */
type Pillar = [u0: number, u1: number, l0: number, l1: number, col: 'k' | 'b' | 'c'];

export interface CarLook {
  sill: number;
  nose: number; // height of the bonnet's front edge
  hood: number; // nose to foot of the windscreen
  wind: number; // nose to top of the windscreen
  belt: [front: number, rear: number]; // window line
  roofR: number; // roof height at its rear edge
  roofEnd: number; // tail to rear edge of the roof
  glassEnd: number; // tail to foot of the rear window
  deck?: number; // boot lid height at the tail (saloon)
  inn: number; // how far the cabin leans in at the roof, per side
  rake: number; // how far the face leans back
  rakeR: number;
  step?: number; // rear bumper stand-out
  wheel: number;
  rim: Rim;
  tread?: number;
  rf?: number; // corner depth and squareness, front and rear
  rr?: number;
  sq?: number;
  sqr?: number;
  bow?: number; // windscreen curve
  crown?: number;
  power?: number; // bonnet ridges
  dropF?: number;
  shoulder?: number;
  flare?: number;
  cabWidth?: number;
  pillars: Pillar[];
  railV?: number;
  roofBlack?: boolean;
  pillarBlack?: boolean;
  chrome?: boolean;
  clad?: number;
  archBlack?: boolean;
  doors?: number[];
  slide?: boolean;
  handle?: 'c' | 'k';
  backGlass?: [side: number, bottom: number, top: number];
  rails?: 'c' | 'k';
  spoiler?: number;
  exhaust?: boolean;
  logo?: [y: number, r: number, squash?: number];
  nameY?: number;
  badgeY?: number;
  plateY?: number;
  plateR?: number;
  face: Patch[];
  tail: Patch[];
  bed?: { kind: 'tub' | 'deck' | 'bak' | 'box' | 'wing' | 'tank' | 'dump' | 'mixer' | 'army'; from: number; floor: number; rail?: number; wall?: number; color?: number; load?: number; bar?: boolean; /** Timber sides, as built locally. */ wood?: boolean };
  truck?: boolean;
  bus?: { stripes: [number, number]; board?: boolean };
  axles?: number[]; // further rear axles, metres from the first
}

// Window divisions seen on most five-door bodies.
const MPV: Pillar[] = [[0, 0.03, 0, 0.05, 'k'], [0.42, 0.47, 0.43, 0.48, 'k'], [0.73, 0.77, 0.72, 0.76, 'k'], [0.96, 1, 0.94, 1, 'b']];
const HATCH: Pillar[] = [[0, 0.03, 0, 0.06, 'k'], [0.47, 0.52, 0.48, 0.53, 'k'], [0.8, 1, 0.84, 1, 'b']];
const CAB: Pillar[] = [[0, 0.04, 0, 0.08, 'k'], [0.86, 1, 0.84, 1, 'b']];
const TRUCK: Pillar[] = [[0, 0.06, 0, 0.1, 'b'], [0.8, 1, 0.8, 1, 'b']];

// --- Toyota family ------------------------------------------------------------
const avanza: CarLook = {
  sill: 0.23, nose: 0.92, hood: 0.98, wind: 1.72, belt: [1.02, 1.08], roofR: 1.6, roofEnd: 0.2, glassEnd: 0.07, inn: 0.13, rake: 0.1, rakeR: 0.03,
  wheel: 0.31, rim: 'twin', pillars: MPV, chrome: true, spoiler: 0.12, flare: 0.012, logo: [0.83, 0.06],
  face: [
    ['K', 0, 0.76, 0.86, 0.52, 0.78, 0.86], ['c', 0, 0.745, 0.76, 0.6, 0.77, 0.782], ['l', 0.5, 0.77, 0.87, 1.12, 0.84, 0.94], ['d', 0.5, 0.765, 0.78, 1.0, 0.82, 0.835],
    ['m', 0, 0.36, 0.7, 0.42, 0.36, 0.7], ['m', 0.42, 0.36, 0.7, 0.66, 0.34, 0.5], ['g', 0, 0.27, 0.32, 0.7, 0.27, 0.32],
    ['k', 0.72, 0.38, 0.68, 0.9, 0.42, 0.66], ['c', 0.7, 0.36, 0.68, 0.73, 0.36, 0.7], ['o', 0.81, 0.47, 0.035, 0, 0, 0],
  ],
  tail: [['r', 0.56, 0.9, 1.0, 1.2, 0.93, 1.05], ['k', 0, 0.93, 0.98, 0.56, 0.92, 0.99], ['c', 0, 0.9, 0.915, 0.56, 0.9, 0.915], ['w', 0.6, 0.91, 0.94, 0.86, 0.92, 0.95], ['x', 0, 0.25, 0.4, 0.86, 0.27, 0.42], ['r', 0.72, 0.46, 0.5, 0.9, 0.46, 0.52]],
};
const innova: CarLook = {
  sill: 0.25, nose: 0.98, hood: 1.12, wind: 1.86, belt: [1.09, 1.16], roofR: 1.72, roofEnd: 0.2, glassEnd: 0.08, inn: 0.14, rake: 0.08, rakeR: 0.03,
  wheel: 0.34, rim: 'ten', pillars: MPV, chrome: true, spoiler: 0.14, flare: 0.012, handle: 'c', power: 0.012, logo: [0.79, 0.075],
  face: [ // big hexagonal grille framed in chrome, lamps drawn far back
    ['s', 0, 0.62, 0.9, 0.44, 0.62, 0.9], ['m', 0, 0.36, 0.6, 0.36, 0.36, 0.6], ['c', 0.44, 0.56, 0.92, 0.5, 0.6, 0.92], ['c', 0.36, 0.35, 0.62, 0.42, 0.38, 0.66], ['c', 0, 0.9, 0.92, 0.5, 0.9, 0.92],
    ['l', 0.5, 0.76, 0.9, 1.22, 0.9, 1.03], ['d', 0.52, 0.735, 0.755, 0.95, 0.82, 0.84], ['k', 0.6, 0.36, 0.6, 0.92, 0.42, 0.66], ['o', 0.76, 0.47, 0.045, 0, 0, 0],
  ],
  tail: [['r', 0.64, 0.86, 1.05, 1.3, 0.96, 1.12], ['r', 0.84, 1.08, 1.3, 1.08, 1.12, 1.36], ['c', 0, 0.98, 1.01, 0.64, 0.98, 1.01], ['w', 0.68, 0.87, 0.91, 0.9, 0.9, 0.94], ['x', 0, 0.27, 0.42, 0.86, 0.27, 0.42], ['r', 0.7, 0.5, 0.54, 0.9, 0.5, 0.56]],
};
const fortuner: CarLook = {
  sill: 0.36, nose: 1.02, hood: 1.18, wind: 1.86, belt: [1.13, 1.24], roofR: 1.74, roofEnd: 0.26, glassEnd: 0.1, inn: 0.14, rake: 0.09, rakeR: 0.05,
  wheel: 0.385, rim: 'six', pillars: [[0, 0.03, 0, 0.05, 'k'], [0.42, 0.47, 0.43, 0.48, 'k'], [0.7, 0.78, 0.72, 0.76, 'b'], [0.93, 1, 0.94, 1, 'b']], chrome: true, spoiler: 0.16,
  flare: 0.02, clad: 0.07, rails: 'c', handle: 'c', power: 0.02, exhaust: true, logo: [0.86, 0.075],
  face: [
    ['s', 0, 0.76, 0.94, 0.46, 0.76, 0.95], ['c', 0, 0.735, 0.76, 0.5, 0.75, 0.78], ['l', 0.5, 0.86, 0.96, 1.2, 0.94, 1.03], ['d', 0.5, 0.84, 0.855, 1.0, 0.9, 0.915],
    ['m', 0, 0.5, 0.72, 0.6, 0.5, 0.7], ['c', 0.64, 0.54, 0.8, 0.7, 0.5, 0.84], ['k', 0.7, 0.5, 0.74, 0.94, 0.56, 0.78], ['o', 0.82, 0.62, 0.045, 0, 0, 0], ['g', 0, 0.38, 0.46, 0.55, 0.4, 0.46],
  ],
  tail: [['r', 0.5, 1.03, 1.11, 1.32, 1.06, 1.17], ['c', 0, 1.05, 1.085, 0.5, 1.05, 1.085], ['w', 0.62, 1.035, 1.06, 0.86, 1.05, 1.075], ['x', 0, 0.38, 0.52, 0.86, 0.38, 0.54], ['r', 0.74, 0.6, 0.66, 0.9, 0.62, 0.68]],
};
const rush: CarLook = {
  sill: 0.33, nose: 0.98, hood: 1.02, wind: 1.68, belt: [1.07, 1.13], roofR: 1.63, roofEnd: 0.2, glassEnd: 0.06, inn: 0.13, rake: 0.07, rakeR: 0.03,
  wheel: 0.345, rim: 'five', pillars: MPV, spoiler: 0.13, flare: 0.018, clad: 0.1, rails: 'c', power: 0.015, logo: [0.83, 0.065],
  face: [ // trapezoid grille with heavy dark lower half
    ['s', 0, 0.74, 0.9, 0.42, 0.76, 0.91], ['c', 0, 0.72, 0.745, 0.44, 0.74, 0.765], ['l', 0.46, 0.8, 0.92, 1.1, 0.87, 0.98], ['d', 0.46, 0.785, 0.8, 0.86, 0.82, 0.835],
    ['m', 0, 0.46, 0.7, 0.56, 0.44, 0.66], ['x', 0.56, 0.38, 0.62, 1.05, 0.4, 0.66], ['o', 0.76, 0.54, 0.045, 0, 0, 0], ['g', 0, 0.36, 0.43, 0.5, 0.36, 0.43],
  ],
  tail: [['r', 0.62, 0.94, 1.08, 1.22, 0.98, 1.12], ['K', 0, 0.97, 1.03, 0.62, 0.96, 1.05], ['w', 0.66, 0.945, 0.98, 0.88, 0.955, 0.99], ['x', 0, 0.34, 0.56, 1.0, 0.34, 0.6], ['g', 0, 0.36, 0.42, 0.5, 0.36, 0.42], ['r', 0.76, 0.48, 0.53, 0.92, 0.48, 0.54]],
};
const agya: CarLook = {
  sill: 0.21, nose: 0.84, hood: 0.86, wind: 1.56, belt: [0.95, 1.03], roofR: 1.42, roofEnd: 0.28, glassEnd: 0.09, inn: 0.14, rake: 0.09, rakeR: 0.04,
  wheel: 0.295, rim: 'five', pillars: HATCH, spoiler: 0.13, flare: 0.012, logo: [0.75, 0.055],
  face: [
    ['K', 0, 0.71, 0.78, 0.5, 0.72, 0.79], ['l', 0.48, 0.68, 0.79, 1.12, 0.77, 0.86], ['d', 0.5, 0.665, 0.68, 0.9, 0.7, 0.715],
    ['m', 0, 0.3, 0.62, 0.62, 0.28, 0.5], ['m', 0, 0.6, 0.64, 0.45, 0.58, 0.62], ['k', 0.7, 0.32, 0.58, 0.9, 0.36, 0.62], ['b', 0.66, 0.28, 0.56, 0.71, 0.3, 0.6], ['o', 0.8, 0.42, 0.03, 0, 0, 0],
  ],
  tail: [['r', 0.6, 0.82, 0.96, 1.16, 0.88, 1.0], ['w', 0.62, 0.8, 0.83, 0.86, 0.83, 0.86], ['k', 0, 0.23, 0.38, 0.8, 0.25, 0.4], ['r', 0.76, 0.4, 0.5, 0.88, 0.42, 0.52]],
};
const calya: CarLook = {
  sill: 0.22, nose: 0.88, hood: 0.86, wind: 1.52, belt: [0.99, 1.04], roofR: 1.54, roofEnd: 0.16, glassEnd: 0.06, inn: 0.12, rake: 0.09, rakeR: 0.03,
  wheel: 0.295, rim: 'five', pillars: MPV, spoiler: 0.1, logo: [0.79, 0.055],
  face: [
    ['s', 0, 0.72, 0.84, 0.46, 0.74, 0.85], ['c', 0, 0.705, 0.725, 0.5, 0.735, 0.75], ['l', 0.48, 0.74, 0.86, 1.08, 0.83, 0.92],
    ['m', 0, 0.32, 0.6, 0.5, 0.32, 0.54], ['k', 0.6, 0.34, 0.54, 0.92, 0.4, 0.58], ['o', 0.76, 0.45, 0.04, 0, 0, 0],
  ],
  tail: [['r', 0.66, 0.78, 1.0, 1.14, 0.84, 1.02], ['c', 0, 0.86, 0.885, 0.6, 0.86, 0.885], ['w', 0.7, 0.79, 0.83, 0.9, 0.81, 0.85], ['k', 0, 0.24, 0.36, 0.8, 0.25, 0.37], ['r', 0.76, 0.42, 0.46, 0.92, 0.42, 0.47]],
};
const raize: CarLook = {
  sill: 0.29, nose: 0.95, hood: 0.92, wind: 1.55, belt: [1.04, 1.12], roofR: 1.55, roofEnd: 0.24, glassEnd: 0.07, inn: 0.13, rake: 0.05, rakeR: 0.04,
  wheel: 0.33, rim: 'twin', pillars: [[0, 0.03, 0, 0.06, 'k'], [0.48, 0.53, 0.49, 0.54, 'k'], [0.82, 0.95, 0.86, 0.95, 'k'], [0.95, 1, 0.95, 1, 'b']], spoiler: 0.13, flare: 0.02, clad: 0.11, rails: 'k', roofBlack: true, logo: [0.84, 0.06],
  face: [ // wide trapezoid mouth reaching to the bumper
    ['K', 0, 0.8, 0.88, 0.5, 0.8, 0.88], ['l', 0.5, 0.78, 0.9, 1.08, 0.85, 0.95], ['m', 0, 0.36, 0.74, 0.44, 0.36, 0.74], ['m', 0.44, 0.36, 0.74, 0.76, 0.34, 0.44],
    ['d', 0.78, 0.5, 0.68, 0.82, 0.5, 0.7], ['k', 0.74, 0.46, 0.72, 0.92, 0.48, 0.7], ['g', 0, 0.31, 0.36, 0.6, 0.31, 0.36],
  ],
  tail: [['r', 0.58, 0.93, 1.05, 1.18, 0.97, 1.09], ['K', 0, 0.95, 1.03, 0.58, 0.95, 1.03], ['x', 0, 0.3, 0.52, 1.0, 0.3, 0.55], ['g', 0, 0.32, 0.38, 0.5, 0.32, 0.38], ['r', 0.76, 0.44, 0.49, 0.92, 0.44, 0.5]],
};
const hilux: CarLook = {
  sill: 0.42, nose: 1.04, hood: 1.2, wind: 1.86, belt: [1.14, 1.18], roofR: 1.74, roofEnd: 1.8, glassEnd: 1.55, inn: 0.13, rake: 0.08, rakeR: 0.02, step: 0.1,
  wheel: 0.385, rim: 'six', pillars: [[0, 0.03, 0, 0.06, 'k'], [0.52, 0.58, 0.54, 0.6, 'k'], [0.93, 1, 0.92, 1, 'b']], flare: 0.028, clad: 0.05, archBlack: true, handle: 'c', power: 0.02, logo: [0.87, 0.075],
  bed: { kind: 'tub', from: 1.55, floor: 0.72, rail: 1.14, bar: true },
  doors: [1.32, 0.32, -0.75],
  face: [
    ['m', 0, 0.62, 0.96, 0.46, 0.68, 0.96], ['c', 0, 0.955, 0.985, 0.52, 0.945, 0.975], ['c', 0.46, 0.6, 0.95, 0.52, 0.7, 0.95], ['l', 0.52, 0.83, 0.97, 1.14, 0.9, 1.03],
    ['k', 0, 0.46, 0.6, 0.6, 0.46, 0.6], ['k', 0.66, 0.5, 0.7, 0.92, 0.54, 0.72], ['o', 0.8, 0.6, 0.045, 0, 0, 0],
  ],
  tail: [['r', 0.84, 0.76, 1.1, 1.06, 0.78, 1.1], ['w', 0.85, 0.86, 0.92, 1.0, 0.86, 0.92], ['c', 0, 0.98, 1.02, 0.14, 0.98, 1.02], ['g', 0, 0.44, 0.6, 0.92, 0.46, 0.6], ['k', 0, 0.6, 0.63, 0.92, 0.6, 0.63]],
};

// --- Honda --------------------------------------------------------------------
const brio: CarLook = {
  sill: 0.2, nose: 0.86, hood: 0.88, wind: 1.6, belt: [0.94, 1.04], roofR: 1.4, roofEnd: 0.34, glassEnd: 0.12, inn: 0.14, rake: 0.08, rakeR: 0.05,
  wheel: 0.295, rim: 'twin', pillars: [[0, 0.03, 0, 0.06, 'k'], [0.48, 0.53, 0.5, 0.55, 'k'], [0.78, 1, 0.86, 1, 'b']], spoiler: 0.15, flare: 0.014, logo: [0.77, 0.055, 0.85],
  backGlass: [0.06, 0.04, 0.92],
  face: [ // thick wing between the lamps over a dark mask
    ['K', 0, 0.69, 0.83, 0.5, 0.71, 0.84], ['c', 0, 0.755, 0.8, 0.56, 0.79, 0.825], ['l', 0.5, 0.7, 0.84, 1.1, 0.78, 0.89], ['d', 0.52, 0.685, 0.7, 0.9, 0.72, 0.735],
    ['m', 0, 0.28, 0.54, 0.54, 0.27, 0.48], ['k', 0.62, 0.3, 0.58, 0.94, 0.34, 0.62], ['o', 0.78, 0.42, 0.038, 0, 0, 0],
  ],
  tail: [['r', 0.62, 0.8, 0.98, 1.18, 0.88, 1.03], ['w', 0.64, 0.79, 0.825, 0.86, 0.82, 0.855], ['k', 0, 0.22, 0.38, 0.78, 0.23, 0.38], ['r', 0.76, 0.36, 0.5, 0.86, 0.38, 0.5]],
};
const mobilio: CarLook = {
  sill: 0.23, nose: 0.88, hood: 0.88, wind: 1.6, belt: [0.99, 1.02], roofR: 1.53, roofEnd: 0.22, glassEnd: 0.07, inn: 0.13, rake: 0.09, rakeR: 0.03,
  wheel: 0.305, rim: 'twin', spoiler: 0.12, logo: [0.77, 0.055, 0.85], backGlass: [0.06, 0.06, 0.92],
  pillars: [[0, 0.03, 0, 0.06, 'k'], [0.42, 0.47, 0.44, 0.49, 'k'], [0.72, 0.76, 0.74, 0.77, 'k'], [0.95, 1, 0.95, 1, 'b']],
  face: [
    ['K', 0, 0.7, 0.83, 0.52, 0.73, 0.84], ['c', 0, 0.77, 0.81, 0.56, 0.8, 0.83], ['l', 0.52, 0.72, 0.85, 1.12, 0.81, 0.91],
    ['m', 0, 0.3, 0.56, 0.52, 0.29, 0.5], ['k', 0.62, 0.34, 0.56, 0.92, 0.4, 0.6], ['o', 0.78, 0.44, 0.04, 0, 0, 0],
  ],
  tail: [['r', 0.6, 0.8, 0.95, 1.2, 0.86, 0.99], ['c', 0, 0.86, 0.9, 0.6, 0.86, 0.9], ['w', 0.64, 0.8, 0.835, 0.86, 0.82, 0.855], ['k', 0, 0.24, 0.38, 0.8, 0.25, 0.38], ['r', 0.76, 0.42, 0.46, 0.92, 0.42, 0.47]],
};
const hrv: CarLook = {
  sill: 0.27, nose: 0.94, hood: 1.02, wind: 1.82, belt: [1.02, 1.1], roofR: 1.43, roofEnd: 0.6, glassEnd: 0.16, inn: 0.16, rake: 0.05, rakeR: 0.04,
  wheel: 0.335, rim: 'five', spoiler: 0.16, flare: 0.012, clad: 0.08, rails: undefined, logo: [0.79, 0.06, 0.85],
  pillars: [[0, 0.03, 0, 0.06, 'k'], [0.47, 0.52, 0.49, 0.54, 'k'], [0.84, 1, 0.88, 1, 'b']], backGlass: [0.07, 0.06, 0.94],
  face: [ // body-coloured slatted grille, thin lamps, light strips along the top
    ['k', 0, 0.62, 0.86, 0.52, 0.66, 0.86], ['b', 0, 0.65, 0.675, 0.52, 0.69, 0.71], ['b', 0, 0.71, 0.735, 0.52, 0.74, 0.76], ['b', 0, 0.77, 0.795, 0.52, 0.785, 0.805], ['b', 0, 0.825, 0.845, 0.52, 0.83, 0.845],
    ['l', 0.52, 0.76, 0.86, 1.2, 0.87, 0.93], ['d', 0.52, 0.86, 0.875, 1.15, 0.925, 0.94], ['m', 0, 0.34, 0.52, 0.62, 0.34, 0.5], ['k', 0.7, 0.36, 0.54, 0.92, 0.4, 0.56], ['x', 0, 0.28, 0.33, 0.8, 0.28, 0.33],
  ],
  tail: [['r', 0, 0.94, 0.985, 0.62, 0.94, 0.985], ['r', 0.62, 0.92, 1.0, 1.24, 0.95, 1.03], ['w', 0.64, 0.905, 0.925, 0.88, 0.92, 0.94], ['x', 0, 0.28, 0.46, 1.0, 0.28, 0.48], ['r', 0.72, 0.52, 0.55, 0.92, 0.52, 0.55]],
};
const crv: CarLook = {
  sill: 0.29, nose: 0.98, hood: 1.18, wind: 1.95, belt: [1.07, 1.14], roofR: 1.58, roofEnd: 0.32, glassEnd: 0.08, inn: 0.15, rake: 0.05, rakeR: 0.04,
  wheel: 0.355, rim: 'five', spoiler: 0.14, flare: 0.014, clad: 0.09, rails: 'k', chrome: true, power: 0.01, logo: [0.81, 0.065, 0.85], exhaust: true,
  pillars: [[0, 0.03, 0, 0.05, 'k'], [0.45, 0.5, 0.46, 0.51, 'k'], [0.78, 0.82, 0.78, 0.82, 'k'], [0.95, 1, 0.94, 1, 'b']],
  face: [
    ['m', 0, 0.62, 0.9, 0.5, 0.66, 0.9], ['K', 0, 0.89, 0.92, 0.56, 0.89, 0.92], ['l', 0.52, 0.83, 0.92, 1.16, 0.9, 0.97], ['d', 0.52, 0.92, 0.935, 1.1, 0.965, 0.978],
    ['k', 0, 0.34, 0.52, 0.7, 0.34, 0.5], ['k', 0.7, 0.38, 0.66, 0.92, 0.42, 0.68], ['g', 0, 0.3, 0.34, 0.6, 0.3, 0.34],
  ],
  tail: [['r', 0.86, 1.0, 1.44, 1.04, 1.02, 1.46], ['r', 0.6, 0.93, 1.03, 1.16, 0.96, 1.08], ['w', 0.64, 0.93, 0.96, 0.86, 0.945, 0.975], ['k', 0, 0.98, 1.02, 0.6, 0.98, 1.02], ['x', 0, 0.3, 0.5, 1.0, 0.3, 0.52], ['r', 0.74, 0.55, 0.58, 0.92, 0.55, 0.58]],
};
const civic: CarLook = {
  sill: 0.19, nose: 0.78, hood: 1.28, wind: 2.05, belt: [0.92, 0.99], roofR: 1.22, roofEnd: 1.42, glassEnd: 0.62, deck: 1.02, inn: 0.18, rake: 0.09, rakeR: 0.03,
  wheel: 0.325, rim: 'five', chrome: false, flare: 0.012, logo: [0.7, 0.055, 0.85], exhaust: true, sq: 2.8, backGlass: [0.04, 0.06, 0.94], badgeY: 0.86,
  pillars: [[0, 0.03, 0, 0.05, 'k'], [0.44, 0.49, 0.46, 0.51, 'k'], [0.76, 0.78, 0.79, 0.81, 'k'], [0.93, 1, 0.93, 1, 'b']],
  face: [
    ['K', 0, 0.63, 0.74, 0.54, 0.66, 0.75], ['l', 0.54, 0.66, 0.76, 1.2, 0.75, 0.82], ['d', 0.54, 0.755, 0.768, 1.12, 0.81, 0.822], ['m', 0, 0.24, 0.52, 0.6, 0.23, 0.46], ['k', 0.68, 0.26, 0.54, 0.92, 0.32, 0.56],
  ],
  tail: [['r', 0.52, 0.84, 0.95, 1.18, 0.86, 0.97], ['w', 0.56, 0.835, 0.86, 0.8, 0.84, 0.865], ['k', 0, 0.21, 0.38, 0.82, 0.22, 0.4], ['r', 0.76, 0.44, 0.47, 0.92, 0.44, 0.47], ['K', 0, 1.0, 1.025, 0.9, 1.0, 1.02]],
};

// --- Suzuki ---------------------------------------------------------------------
const ertiga: CarLook = {
  sill: 0.22, nose: 0.9, hood: 1.0, wind: 1.74, belt: [1.02, 1.09], roofR: 1.6, roofEnd: 0.22, glassEnd: 0.08, inn: 0.13, rake: 0.09, rakeR: 0.03,
  wheel: 0.31, rim: 'ten', pillars: [[0, 0.03, 0, 0.05, 'k'], [0.42, 0.47, 0.43, 0.48, 'k'], [0.72, 0.76, 0.72, 0.76, 'k'], [0.89, 0.97, 0.9, 0.97, 'k'], [0.97, 1, 0.97, 1, 'b']], spoiler: 0.12, handle: 'c', logo: [0.79, 0.06, 1],
  face: [ // chrome studded grille, angular swept lamps
    ['s', 0, 0.7, 0.86, 0.42, 0.72, 0.86], ['c', 0, 0.68, 0.705, 0.48, 0.71, 0.73], ['l', 0.46, 0.74, 0.87, 1.16, 0.86, 0.95], ['m', 0, 0.32, 0.56, 0.54, 0.32, 0.5], ['k', 0.64, 0.36, 0.6, 0.94, 0.42, 0.64], ['o', 0.78, 0.46, 0.04, 0, 0, 0], ['c', 0.62, 0.34, 0.6, 0.65, 0.34, 0.62],
  ],
  tail: [['r', 0.62, 0.9, 1.05, 1.24, 0.94, 1.09], ['r', 0.88, 1.08, 1.34, 1.04, 1.1, 1.36], ['c', 0, 0.955, 0.985, 0.62, 0.955, 0.985], ['w', 0.66, 0.895, 0.93, 0.86, 0.905, 0.94], ['k', 0, 0.24, 0.38, 0.84, 0.25, 0.39], ['r', 0.76, 0.44, 0.48, 0.92, 0.44, 0.49]],
};
const xl7: CarLook = {
  ...ertiga, sill: 0.28, nose: 0.96, clad: 0.11, rails: 'k', flare: 0.02, wheel: 0.33, rim: 'five', roofBlack: true, handle: undefined, logo: [0.82, 0.065, 1],
  face: [
    ['m', 0, 0.7, 0.92, 0.48, 0.72, 0.92], ['c', 0, 0.8, 0.84, 0.56, 0.82, 0.86], ['l', 0.48, 0.78, 0.92, 1.16, 0.89, 0.98], ['d', 0.5, 0.765, 0.78, 0.95, 0.84, 0.855],
    ['m', 0, 0.42, 0.64, 0.6, 0.42, 0.6], ['x', 0.62, 0.36, 0.66, 1.05, 0.38, 0.7], ['o', 0.78, 0.52, 0.042, 0, 0, 0], ['g', 0, 0.32, 0.39, 0.6, 0.32, 0.39],
  ],
  tail: [...ertiga.tail.slice(0, 4), ['x', 0, 0.3, 0.54, 1.0, 0.3, 0.58], ['g', 0, 0.32, 0.38, 0.5, 0.32, 0.38], ['r', 0.76, 0.46, 0.5, 0.92, 0.46, 0.51]],
};
const apv: CarLook = {
  sill: 0.26, nose: 0.94, hood: 0.62, wind: 1.32, belt: [1.08, 1.12], roofR: 1.8, roofEnd: 0.14, glassEnd: 0.05, inn: 0.11, rake: 0.1, rakeR: 0.02, rf: 0.45, sq: 3.4, rr: 0.22,
  wheel: 0.305, rim: 'five', pillars: MPV, slide: true, logo: [0.82, 0.06, 1], backGlass: [0.08, 0.1, 0.86],
  face: [['s', 0, 0.76, 0.88, 0.42, 0.77, 0.88], ['l', 0.44, 0.74, 0.92, 1.0, 0.84, 1.0], ['m', 0, 0.36, 0.54, 0.6, 0.36, 0.52], ['o', 0.78, 0.46, 0.04, 0, 0, 0]],
  tail: [['r', 0.86, 0.86, 1.42, 1.03, 0.88, 1.44], ['w', 0.86, 0.8, 0.86, 1.02, 0.82, 0.88], ['c', 0, 0.86, 0.9, 0.5, 0.86, 0.9], ['k', 0, 0.28, 0.4, 0.8, 0.28, 0.4]],
};
const carry: CarLook = {
  sill: 0.3, nose: 0.96, hood: 0.5, wind: 1.06, belt: [1.1, 1.1], roofR: 1.8, roofEnd: 0.1, glassEnd: 0.03, inn: 0.1, rake: 0.1, rakeR: 0.0, step: 0, rf: 0.4, sq: 3.6, rr: 0.08, sqr: 8, cabWidth: 0.95,
  wheel: 0.3, rim: 'steel', pillars: CAB, handle: 'k', logo: [0.85, 0.06, 1], bed: { kind: 'deck', from: 2.36, floor: 0.72, wall: 0.36, load: 1 },
  face: [['k', 0, 0.8, 0.9, 0.48, 0.81, 0.9], ['l', 0.5, 0.76, 0.93, 1.0, 0.84, 1.0], ['x', 0, 0.36, 0.56, 0.9, 0.38, 0.56], ['a', 0.92, 0.9, 0.95, 1.04, 0.95, 1.0]],
  tail: [],
};

// --- Mitsubishi -----------------------------------------------------------------
const xpander: CarLook = {
  sill: 0.27, nose: 0.98, hood: 1.02, wind: 1.72, belt: [1.09, 1.17], roofR: 1.65, roofEnd: 0.22, glassEnd: 0.07, inn: 0.13, rake: 0.05, rakeR: 0.04,
  wheel: 0.34, rim: 'twin', pillars: [[0, 0.03, 0, 0.05, 'k'], [0.42, 0.47, 0.43, 0.48, 'k'], [0.73, 0.77, 0.72, 0.76, 'k'], [0.92, 0.98, 0.9, 0.97, 'k'], [0.98, 1, 0.97, 1, 'b']], spoiler: 0.13, flare: 0.016, clad: 0.05, handle: 'c', logo: [0.86, 0.06, 1],
  face: [ // thin running lamps on top, big lamps low in the bumper, bright brackets around a dark mask
    ['K', 0, 0.62, 0.92, 0.44, 0.7, 0.92], ['c', 0, 0.8, 0.82, 0.44, 0.8, 0.82], ['c', 0, 0.88, 0.9, 0.44, 0.88, 0.9], ['d', 0.46, 0.9, 0.945, 1.1, 0.95, 0.99], ['K', 0.46, 0.86, 0.9, 1.0, 0.91, 0.95],
    ['c', 0.4, 0.62, 0.72, 0.6, 0.78, 0.86], ['c', 0.4, 0.4, 0.62, 0.45, 0.4, 0.72], ['l', 0.6, 0.6, 0.82, 0.98, 0.62, 0.82], ['c', 0.45, 0.4, 0.44, 0.98, 0.52, 0.58], ['m', 0, 0.36, 0.6, 0.4, 0.36, 0.6], ['o', 0.76, 0.46, 0.035, 0, 0, 0],
  ],
  tail: [['r', 0.66, 0.94, 1.06, 1.24, 0.98, 1.12], ['r', 0.84, 1.1, 1.3, 1.04, 1.14, 1.34], ['r', 0.66, 0.84, 0.94, 0.78, 0.88, 0.95], ['w', 0.8, 0.87, 0.92, 0.94, 0.89, 0.94], ['c', 0, 0.98, 1.0, 0.66, 0.98, 1.0], ['x', 0, 0.29, 0.46, 0.9, 0.29, 0.46], ['r', 0.76, 0.5, 0.56, 0.92, 0.5, 0.56]],
};
const pajero: CarLook = {
  sill: 0.37, nose: 1.05, hood: 1.18, wind: 1.85, belt: [1.15, 1.23], roofR: 1.72, roofEnd: 0.3, glassEnd: 0.1, inn: 0.14, rake: 0.06, rakeR: 0.05,
  wheel: 0.385, rim: 'six', pillars: [[0, 0.03, 0, 0.05, 'k'], [0.42, 0.47, 0.43, 0.48, 'k'], [0.72, 0.76, 0.72, 0.76, 'k'], [0.93, 1, 0.92, 1, 'b']], chrome: true, spoiler: 0.16, flare: 0.022, clad: 0.07, rails: 'c', handle: 'c', power: 0.016, exhaust: true, logo: [0.92, 0.065, 1],
  face: [
    ['s', 0, 0.8, 0.99, 0.44, 0.82, 0.99], ['l', 0.46, 0.88, 1.0, 1.1, 0.95, 1.05], ['c', 0.42, 0.6, 0.82, 0.54, 0.82, 0.92], ['c', 0.42, 0.44, 0.62, 0.48, 0.44, 0.74], ['c', 0.48, 0.44, 0.48, 0.96, 0.6, 0.66],
    ['m', 0, 0.46, 0.76, 0.42, 0.46, 0.76], ['k', 0.6, 0.62, 0.8, 0.9, 0.66, 0.82], ['o', 0.75, 0.72, 0.045, 0, 0, 0], ['g', 0, 0.39, 0.45, 0.5, 0.39, 0.45],
  ],
  tail: [['r', 0.8, 0.98, 1.2, 1.26, 1.06, 1.22], ['r', 0.82, 0.62, 0.98, 1.0, 0.64, 1.06], ['w', 0.7, 1.02, 1.08, 0.8, 1.02, 1.1], ['c', 0, 1.02, 1.06, 0.6, 1.02, 1.06], ['x', 0, 0.39, 0.55, 0.8, 0.39, 0.55]],
};
const l300: CarLook = {
  sill: 0.34, nose: 1.02, hood: 0.12, wind: 0.62, belt: [1.14, 1.14], roofR: 1.84, roofEnd: 0.08, glassEnd: 0.04, inn: 0.13, rake: 0.05, rakeR: 0.01, rf: 0.24, sq: 4.4, rr: 0.16, sqr: 5, bow: 0.06,
  wheel: 0.32, rim: 'steel', pillars: MPV, slide: true, handle: 'k', logo: [0.86, 0.055, 1], backGlass: [0.1, 0.1, 0.86],
  face: [['k', 0, 0.78, 0.94, 0.5, 0.78, 0.94], ['c', 0, 0.94, 0.955, 0.86, 0.94, 0.955], ['l', 0.52, 0.78, 0.94, 0.84, 0.78, 0.94], ['a', 0.86, 0.78, 0.94, 0.98, 0.78, 0.94], ['x', 0, 0.42, 0.6, 1.0, 0.42, 0.6], ['c', 0, 0.76, 0.775, 0.86, 0.76, 0.775]],
  tail: [['r', 0.84, 0.72, 0.98, 1.0, 0.72, 0.98], ['w', 0.84, 0.66, 0.72, 0.96, 0.66, 0.72], ['x', 0, 0.36, 0.5, 0.94, 0.36, 0.5]],
};

// --- Others -----------------------------------------------------------------------
const granmax: CarLook = {
  sill: 0.27, nose: 0.98, hood: 0.4, wind: 1.0, belt: [1.1, 1.1], roofR: 1.86, roofEnd: 0.1, glassEnd: 0.04, inn: 0.1, rake: 0.09, rakeR: 0.01, rf: 0.36, sq: 3.8, rr: 0.16, sqr: 5,
  wheel: 0.29, rim: 'steel', pillars: MPV, slide: true, handle: 'k', logo: [0.86, 0.055, 0.7], backGlass: [0.08, 0.06, 0.84],
  face: [['s', 0, 0.8, 0.92, 0.4, 0.81, 0.92], ['l', 0.44, 0.76, 0.95, 0.98, 0.84, 1.02], ['m', 0, 0.4, 0.56, 0.62, 0.4, 0.54], ['o', 0.78, 0.48, 0.035, 0, 0, 0]],
  tail: [['r', 0.86, 0.74, 1.06, 1.02, 0.74, 1.08], ['w', 0.86, 0.68, 0.74, 1.0, 0.68, 0.74], ['x', 0, 0.29, 0.42, 0.92, 0.29, 0.42]],
};
const stargazer: CarLook = {
  sill: 0.23, nose: 0.86, hood: 0.86, wind: 1.72, belt: [1.0, 1.09], roofR: 1.6, roofEnd: 0.24, glassEnd: 0.06, inn: 0.15, rake: 0.13, rakeR: 0.03, sq: 2.7, rf: 0.6, bow: 0.14,
  wheel: 0.315, rim: 'twin', spoiler: 0.13, crown: 0.05, logo: [0.7, 0.055, 0.6], pillars: [[0, 0.03, 0, 0.04, 'k'], [0.43, 0.48, 0.44, 0.49, 'k'], [0.74, 0.78, 0.74, 0.77, 'k'], [0.96, 1, 0.95, 1, 'b']],
  face: [ // one light bar across the nose, square lamps low down in a dark mesh
    ['d', 0, 0.785, 0.81, 1.1, 0.82, 0.845], ['K', 0, 0.765, 0.785, 1.0, 0.795, 0.82], ['m', 0, 0.36, 0.62, 0.56, 0.36, 0.62], ['K', 0.54, 0.42, 0.68, 0.94, 0.44, 0.7], ['l', 0.6, 0.48, 0.64, 0.9, 0.5, 0.65], ['g', 0, 0.28, 0.32, 0.6, 0.28, 0.32],
  ],
  tail: [['r', 0, 1.0, 1.03, 0.9, 1.0, 1.03], ['r', 0.72, 0.78, 1.0, 0.82, 0.78, 1.0], ['r', 0.86, 0.78, 1.36, 1.0, 0.8, 1.38], ['K', 0, 0.94, 1.0, 0.72, 0.94, 1.0], ['w', 0.74, 0.72, 0.78, 0.94, 0.72, 0.78], ['k', 0, 0.24, 0.4, 0.84, 0.25, 0.4]],
};
const creta: CarLook = {
  sill: 0.28, nose: 0.97, hood: 1.0, wind: 1.68, belt: [1.05, 1.13], roofR: 1.53, roofEnd: 0.28, glassEnd: 0.09, inn: 0.14, rake: 0.05, rakeR: 0.05,
  wheel: 0.335, rim: 'five', spoiler: 0.15, flare: 0.022, clad: 0.1, rails: 'k', roofBlack: true, logo: [0.87, 0.055, 0.6], pillars: [[0, 0.03, 0, 0.06, 'k'], [0.47, 0.52, 0.48, 0.53, 'k'], [0.8, 1, 0.86, 1, 'b'], [0.79, 0.81, 0.84, 0.86, 'c']],
  face: [ // jewel grille running into hidden light segments, lamps below
    ['m', 0, 0.62, 0.92, 0.5, 0.66, 0.92], ['K', 0.5, 0.8, 0.92, 1.05, 0.86, 0.96], ['d', 0.54, 0.86, 0.905, 0.66, 0.86, 0.91], ['d', 0.7, 0.87, 0.915, 0.82, 0.875, 0.925], ['d', 0.86, 0.88, 0.93, 1.0, 0.89, 0.945],
    ['l', 0.6, 0.6, 0.76, 0.92, 0.62, 0.78], ['k', 0, 0.38, 0.56, 0.66, 0.38, 0.56], ['g', 0, 0.3, 0.36, 0.6, 0.3, 0.36],
  ],
  tail: [['r', 0.5, 0.95, 1.05, 1.2, 0.98, 1.1], ['r', 0.72, 0.8, 0.95, 0.9, 0.82, 0.98], ['K', 0, 0.99, 1.03, 0.5, 0.99, 1.03], ['w', 0.56, 0.93, 0.95, 0.72, 0.93, 0.95], ['x', 0, 0.3, 0.52, 1.0, 0.3, 0.55]],
};
const airev: CarLook = {
  sill: 0.2, nose: 0.98, hood: 0.36, wind: 1.05, belt: [1.02, 1.04], roofR: 1.56, roofEnd: 0.2, glassEnd: 0.07, inn: 0.13, rake: 0.05, rakeR: 0.03, rf: 0.42, sq: 3.6, rr: 0.36, sqr: 3.6, bow: 0.08,
  wheel: 0.265, rim: 'aero', tread: 0.15, roofBlack: true, pillarBlack: true, doors: [0.86, -0.22], logo: [0.86, 0.04, 1], backGlass: [0.06, 0.04, 0.94],
  pillars: [[0, 0.04, 0, 0.08, 'k'], [0.58, 0.66, 0.6, 0.66, 'k'], [0.93, 1, 0.92, 1, 'k']],
  face: [['K', 0, 0.78, 0.94, 0.86, 0.78, 0.94], ['d', 0, 0.93, 0.955, 1.06, 0.93, 0.955], ['l', 0.6, 0.62, 0.74, 0.84, 0.62, 0.74], ['k', 0, 0.28, 0.42, 0.66, 0.28, 0.42], ['g', 0, 0.42, 0.44, 0.7, 0.42, 0.44]],
  tail: [['K', 0, 0.8, 0.95, 0.86, 0.8, 0.95], ['r', 0, 0.94, 0.965, 1.02, 0.94, 0.965], ['r', 0.6, 0.62, 0.74, 0.84, 0.62, 0.74], ['k', 0, 0.24, 0.4, 0.66, 0.24, 0.4]],
};
const pantherPu: CarLook = {
  sill: 0.36, nose: 1.0, hood: 1.02, wind: 1.52, belt: [1.1, 1.1], roofR: 1.68, roofEnd: 0.1, glassEnd: 0.03, inn: 0.11, rake: 0.05, rakeR: 0, rf: 0.42, sq: 3.8, rr: 0.08, sqr: 8, cabWidth: 0.97,
  wheel: 0.335, rim: 'cap', pillars: CAB, handle: 'k', clad: 0.05, logo: [0.87, 0.06, 0.4], bed: { kind: 'deck', from: 2.22, floor: 0.74, wall: 0.4 },
  face: [['s', 0, 0.78, 0.95, 0.5, 0.78, 0.95], ['c', 0, 0.95, 0.97, 0.52, 0.95, 0.97], ['l', 0.52, 0.78, 0.95, 0.92, 0.8, 0.96], ['a', 0.92, 0.8, 0.96, 1.06, 0.82, 0.97], ['x', 0, 0.42, 0.62, 1.0, 0.44, 0.62], ['o', 0.72, 0.52, 0.04, 0, 0, 0]],
  tail: [],
};

// --- Trucks: flat cabs, everything else is what they carry ---------------------------
/** Light-duty cab-over: height of floor, foot of the windscreen and roof. */
const lightCab = (from: number, bed: CarLook['bed'], more: Partial<CarLook>): CarLook => ({
  sill: 0.52, nose: 1.24, hood: 0.05, wind: 0.36, belt: [1.27, 1.27], roofR: 2.06, roofEnd: 0.1, glassEnd: 0.03, inn: 0.09, rake: 0.05, rakeR: 0, step: 0, rf: 0.22, sq: 4.4, rr: 0.1, sqr: 8, bow: 0.05, dropF: 0.05, cabWidth: 0.93,
  wheel: 0.385, rim: 'truck', tread: 0.2, truck: true, pillars: TRUCK, handle: 'k', nameY: 1.13, plateY: 0.66, crown: 0.01, bed: { ...bed!, from }, face: [], tail: [], ...more,
});
const heavyCab = (from: number, bed: CarLook['bed'], more: Partial<CarLook>): CarLook => lightCab(from, bed, {
  sill: 0.62, nose: 1.52, wind: 0.42, belt: [1.56, 1.56], roofR: 2.62, rf: 0.26, wheel: 0.5, tread: 0.26, nameY: 1.38, plateY: 0.62, cabWidth: 0.96, ...more,
});
const canterFace: Patch[] = [['k', 0, 0.96, 1.05, 0.6, 0.96, 1.05], ['c', 0, 0.94, 0.955, 0.6, 0.94, 0.955], ['l', 0.6, 0.86, 1.02, 0.96, 0.88, 1.08], ['a', 0.96, 0.9, 1.08, 1.06, 0.92, 1.08], ['w', 0, 0.54, 0.74, 1.02, 0.54, 0.74], ['k', 0, 0.58, 0.66, 0.4, 0.58, 0.66], ['o', 0.72, 0.64, 0.05, 0, 0, 0]];
const dutroFace: Patch[] = [['K', 0, 0.98, 1.06, 0.88, 1.0, 1.08], ['c', 0, 0.86, 0.9, 0.55, 0.86, 0.9], ['m', 0, 0.76, 0.86, 0.5, 0.76, 0.86], ['l', 0.6, 0.74, 0.94, 0.98, 0.78, 1.0], ['a', 0.98, 0.8, 1.0, 1.08, 0.82, 1.0], ['w', 0, 0.54, 0.72, 1.02, 0.54, 0.72], ['k', 0.1, 0.57, 0.66, 0.6, 0.57, 0.66], ['o', 0.76, 0.62, 0.05, 0, 0, 0]];
const elfFace: Patch[] = [['m', 0, 0.86, 1.06, 0.5, 0.9, 1.06], ['c', 0, 1.05, 1.075, 0.56, 1.05, 1.075], ['l', 0.58, 0.8, 1.04, 0.96, 0.86, 1.1], ['a', 0.96, 0.88, 1.1, 1.08, 0.9, 1.08], ['w', 0, 0.54, 0.74, 1.02, 0.54, 0.74], ['k', 0, 0.58, 0.68, 0.5, 0.58, 0.68], ['o', 0.74, 0.64, 0.05, 0, 0, 0]];
const rangerFace: Patch[] = [['K', 0, 1.16, 1.3, 0.9, 1.18, 1.3], ['c', 0, 1.02, 1.07, 0.8, 1.04, 1.09], ['m', 0, 0.86, 1.02, 0.62, 0.88, 1.02], ['x', 0, 0.62, 0.84, 1.1, 0.62, 0.84], ['l', 0.64, 0.68, 0.86, 1.0, 0.7, 0.92], ['a', 1.0, 0.72, 0.9, 1.1, 0.74, 0.9], ['k', 0, 0.66, 0.78, 0.5, 0.66, 0.78]];
const gigaFace: Patch[] = [['m', 0, 1.02, 1.28, 0.56, 1.06, 1.28], ['c', 0, 1.27, 1.31, 0.6, 1.27, 1.31], ['K', 0.6, 1.1, 1.28, 0.96, 1.12, 1.28], ['w', 0, 0.62, 0.94, 1.1, 0.62, 0.94], ['l', 0.6, 0.7, 0.88, 0.98, 0.72, 0.92], ['a', 0.98, 0.74, 0.9, 1.1, 0.76, 0.9], ['k', 0, 0.68, 0.84, 0.5, 0.68, 0.84]];
const fighterFace: Patch[] = [['k', 0, 1.14, 1.28, 0.62, 1.16, 1.28], ['c', 0, 1.19, 1.23, 0.66, 1.2, 1.24], ['c', 0, 1.1, 1.13, 0.66, 1.12, 1.15], ['w', 0, 0.62, 0.9, 1.1, 0.62, 0.9], ['l', 0.56, 0.7, 0.86, 0.94, 0.7, 0.86], ['a', 0.94, 0.7, 0.86, 1.08, 0.7, 0.86], ['k', 0, 0.68, 0.84, 0.46, 0.68, 0.84]];
/** European tall cab. */
const euroCab = (from: number, bed: CarLook['bed'], face: Patch[], more: Partial<CarLook> = {}): CarLook => heavyCab(from, bed, { nose: 1.66, belt: [1.7, 1.7], roofR: 2.9, nameY: 1.55, sill: 0.56, rf: 0.34, sq: 3.6, wind: 0.46, plateY: 0.6, face, ...more });
const TANDEM = [-1.32]; // second rear axle

/** Coach on a rear-engined chassis. */
const coach = (stripes: [number, number], face: Patch[], tail: Patch[], more: Partial<CarLook> = {}): CarLook => ({
  sill: 0.34, nose: 1.26, hood: 0.03, wind: 0.42, belt: [1.38, 1.42], roofR: 3.3, roofEnd: 0.14, glassEnd: 0.03, inn: 0.1, rake: 0.04, rakeR: 0.02, step: 0.02, rf: 0.42, sq: 3.6, rr: 0.36, sqr: 3.8, bow: 0.22, crown: 0,
  wheel: 0.5, rim: 'truck', tread: 0.28, bus: { stripes, board: true }, doors: [], railV: 0.86, pillarBlack: true, backGlass: [0.14, 0.18, 0.72], nameY: 1.1, plateY: 0.56, plateR: 0.72,
  pillars: [[0.1, 0.112, 0.1, 0.112, 'k'], [0.25, 0.256, 0.25, 0.256, 'k'], [0.4, 0.406, 0.4, 0.406, 'k'], [0.55, 0.556, 0.55, 0.556, 'k'], [0.7, 0.706, 0.7, 0.706, 'k'], [0.85, 0.856, 0.85, 0.856, 'k'], [0.97, 1, 0.965, 1, 'b']],
  face, tail, ...more,
});

export const FLEET_SHAPES: Record<string, CarLook> = {
  mpv: avanza,
  innova,
  zenix: {
    ...innova, sill: 0.24, nose: 1.0, hood: 1.0, wind: 1.86, belt: [1.09, 1.15], clad: 0.09, rails: 'c', rim: 'five', wheel: 0.35, flare: 0.016, logo: [0.86, 0.075],
    face: [ // tall upright grille, slim lamps joined to it
      ['m', 0, 0.5, 0.92, 0.5, 0.56, 0.92], ['c', 0, 0.91, 0.94, 0.54, 0.91, 0.94], ['c', 0.5, 0.5, 0.92, 0.545, 0.58, 0.94], ['l', 0.55, 0.85, 0.95, 1.18, 0.92, 1.01], ['d', 0.55, 0.835, 0.85, 0.95, 0.87, 0.885],
      ['k', 0.68, 0.42, 0.66, 0.92, 0.46, 0.68], ['d', 0.7, 0.62, 0.64, 0.9, 0.63, 0.65], ['g', 0, 0.3, 0.36, 0.7, 0.3, 0.36],
    ],
    tail: [['r', 0.56, 0.96, 1.05, 1.28, 0.99, 1.1], ['c', 0, 0.99, 1.03, 0.56, 0.99, 1.03], ['w', 0.6, 0.955, 0.98, 0.84, 0.965, 0.99], ['x', 0, 0.28, 0.5, 1.0, 0.28, 0.52], ['r', 0.76, 0.54, 0.58, 0.92, 0.54, 0.58]],
  },
  fortuner,
  suv: rush,
  agya,
  calya,
  yaris: {
    ...agya, nose: 0.88, hood: 1.0, wind: 1.74, belt: [0.98, 1.05], roofR: 1.4, roofEnd: 0.36, glassEnd: 0.12, wheel: 0.315, rim: 'twin', rake: 0.11, logo: [0.79, 0.055],
    face: [ // slim upper bar over a deep keen mouth
      ['K', 0, 0.75, 0.81, 0.46, 0.76, 0.82], ['l', 0.42, 0.72, 0.82, 1.2, 0.84, 0.93], ['d', 0.46, 0.705, 0.72, 0.98, 0.77, 0.785], ['m', 0, 0.28, 0.66, 0.4, 0.28, 0.66], ['m', 0.4, 0.28, 0.66, 0.7, 0.26, 0.4], ['k', 0.74, 0.34, 0.62, 0.92, 0.38, 0.64], ['o', 0.83, 0.44, 0.032, 0, 0, 0],
    ],
    tail: [['r', 0.56, 0.86, 0.99, 1.22, 0.92, 1.03], ['K', 0, 0.9, 0.95, 0.56, 0.9, 0.95], ['w', 0.6, 0.855, 0.885, 0.84, 0.87, 0.9], ['k', 0, 0.23, 0.42, 0.84, 0.24, 0.44], ['r', 0.78, 0.44, 0.56, 0.9, 0.46, 0.56]],
  },
  raize,
  hilux,
  hatch: brio,
  hrv,
  crv,
  civic,
  mobilio,
  ertiga,
  xl7,
  apv,
  xpander,
  pajero,
  l300,
  sigra: {
    ...calya, logo: [0.78, 0.055, 0.8],
    face: [['K', 0, 0.71, 0.85, 0.48, 0.74, 0.85], ['c', 0, 0.76, 0.79, 0.48, 0.79, 0.815], ['l', 0.48, 0.74, 0.86, 1.08, 0.83, 0.92], ['m', 0, 0.3, 0.6, 0.6, 0.3, 0.48], ['k', 0.68, 0.36, 0.58, 0.92, 0.42, 0.6], ['o', 0.8, 0.46, 0.036, 0, 0, 0]],
  },
  terios: {
    ...rush, logo: [0.84, 0.06, 0.8],
    face: [['m', 0, 0.72, 0.92, 0.44, 0.74, 0.92], ['c', 0, 0.81, 0.85, 0.46, 0.83, 0.87], ['l', 0.46, 0.8, 0.92, 1.1, 0.87, 0.98], ['m', 0, 0.44, 0.66, 0.5, 0.44, 0.62], ['x', 0.52, 0.38, 0.64, 1.05, 0.4, 0.68], ['o', 0.74, 0.54, 0.045, 0, 0, 0], ['c', 0.62, 0.66, 0.68, 0.9, 0.68, 0.7], ['g', 0, 0.36, 0.42, 0.6, 0.36, 0.42]],
  },
  granmax,
  ayla: {
    ...agya, logo: [0.75, 0.05, 0.8],
    face: [['K', 0, 0.68, 0.79, 0.5, 0.71, 0.8], ['c', 0, 0.7, 0.715, 0.5, 0.735, 0.75], ['l', 0.48, 0.68, 0.79, 1.12, 0.77, 0.86], ['m', 0, 0.28, 0.58, 0.56, 0.28, 0.52], ['k', 0.64, 0.32, 0.6, 0.92, 0.36, 0.62], ['o', 0.8, 0.44, 0.032, 0, 0, 0]],
  },
  stargazer,
  creta,
  livina: {
    ...xpander, logo: [0.83, 0.065, 1], rim: 'five', clad: undefined,
    face: [ // V-shaped chrome around the grille, boomerang lamps
      ['m', 0, 0.6, 0.93, 0.32, 0.62, 0.93], ['c', 0.16, 0.56, 0.62, 0.32, 0.6, 0.76], ['c', 0.3, 0.62, 0.8, 0.46, 0.84, 0.95], ['c', 0, 0.56, 0.595, 0.18, 0.56, 0.61], ['l', 0.48, 0.84, 0.95, 1.16, 0.93, 1.01], ['d', 0.5, 0.825, 0.84, 1.0, 0.89, 0.905],
      ['m', 0, 0.34, 0.52, 0.56, 0.34, 0.5], ['k', 0.64, 0.4, 0.64, 0.94, 0.44, 0.68], ['o', 0.79, 0.52, 0.04, 0, 0, 0],
    ],
    tail: [['r', 0.62, 0.96, 1.08, 1.26, 1.0, 1.14], ['r', 0.62, 0.88, 0.96, 0.74, 0.9, 0.97], ['w', 0.76, 0.9, 0.95, 0.92, 0.92, 0.97], ['c', 0, 0.99, 1.02, 0.62, 0.99, 1.02], ['x', 0, 0.29, 0.44, 0.9, 0.29, 0.44], ['r', 0.76, 0.5, 0.54, 0.92, 0.5, 0.54]],
  },
  airev,
  pickup: carry,
  granmaxPu: { ...granmax, slide: false, roofR: 1.78, roofEnd: 0.1, glassEnd: 0.03, rr: 0.08, sqr: 8, step: 0, cabWidth: 0.96, pillars: CAB, backGlass: undefined, bed: { kind: 'deck', from: 2.5, floor: 0.7, wall: 0.3, load: 1 }, tail: [] },
  l300Pu: { ...l300, slide: false, roofR: 1.78, roofEnd: 0.09, glassEnd: 0.03, rr: 0.08, sqr: 8, step: 0, cabWidth: 0.95, pillars: CAB, backGlass: undefined, bed: { kind: 'deck', from: 2.78, floor: 0.74, wall: 0.31 }, tail: [] },
  hiluxSc: { ...hilux, roofR: 1.62, roofEnd: 2.62, glassEnd: 2.42, belt: [1.1, 1.1], nose: 1.0, wheel: 0.355, rim: 'steel', flare: 0.018, handle: 'k', pillars: CAB, doors: [1.32, 0.2], bed: { kind: 'tub', from: 2.42, floor: 0.7, rail: 1.08 },
    face: hilux.face.map(([m, a, b, c, e, f, g]) => [m === 'c' ? 'x' : m, a, b - 0.03, m === 'o' ? c : c - 0.03, e, f - 0.03, g - 0.03] as Patch) },
  traga: {
    ...l300, sill: 0.36, nose: 1.1, hood: 0.1, wind: 0.62, belt: [1.2, 1.2], roofR: 1.9, roofEnd: 0.09, glassEnd: 0.03, rr: 0.08, sqr: 8, step: 0, cabWidth: 0.95, slide: false, pillars: CAB, wheel: 0.33, backGlass: undefined, logo: [0.96, 0.05, 0.4],
    bed: { kind: 'deck', from: 2.92, floor: 0.78, wall: 0.33, load: 1 }, tail: [],
    face: [['K', 0, 0.9, 1.03, 0.56, 0.92, 1.03], ['l', 0.54, 0.84, 1.03, 0.98, 0.9, 1.1], ['m', 0, 0.62, 0.8, 0.5, 0.64, 0.8], ['x', 0, 0.44, 0.6, 1.0, 0.44, 0.6], ['a', 0.98, 0.92, 1.08, 1.06, 0.94, 1.06]],
  },
  pantherPu,
  formo: {
    ...carry, nose: 0.94, hood: 0.78, wind: 1.42, belt: [1.04, 1.04], roofR: 1.68, sill: 0.28, rake: 0.09, logo: [0.83, 0.05, 1], rim: 'cap', bed: { kind: 'deck', from: 2.78, floor: 0.72, wall: 0.39 },
    face: [['s', 0, 0.74, 0.88, 0.42, 0.75, 0.88], ['c', 0, 0.72, 0.74, 0.46, 0.73, 0.75], ['l', 0.46, 0.72, 0.89, 1.08, 0.82, 0.97], ['m', 0, 0.34, 0.54, 0.6, 0.34, 0.5], ['x', 0.64, 0.36, 0.56, 0.94, 0.38, 0.58]],
  },
  t120ss: {
    ...carry, nose: 1.0, hood: 0.2, wind: 0.72, belt: [1.1, 1.1], roofR: 1.76, rf: 0.24, sq: 4.6, bow: 0.05, wheel: 0.275, logo: [0.86, 0.045, 1], bed: { kind: 'deck', from: 2.24, floor: 0.68, wall: 0.3 },
    face: [['k', 0, 0.78, 0.92, 0.46, 0.78, 0.92], ['l', 0.48, 0.78, 0.92, 0.82, 0.78, 0.92], ['a', 0.84, 0.78, 0.92, 0.98, 0.78, 0.92], ['x', 0, 0.38, 0.54, 1.0, 0.38, 0.54]],
  },
  superAce: {
    ...carry, nose: 0.98, hood: 0.34, wind: 0.9, belt: [1.1, 1.1], roofR: 1.78, sq: 3.6, logo: [0.84, 0.05, 0.7], bed: { kind: 'deck', from: 2.66, floor: 0.74, wall: 0.31 },
    face: [['K', 0, 0.8, 0.9, 0.4, 0.8, 0.9], ['c', 0, 0.78, 0.8, 0.5, 0.79, 0.81], ['l', 0.44, 0.72, 0.95, 0.96, 0.78, 1.0], ['x', 0, 0.38, 0.58, 0.96, 0.38, 0.58], ['o', 0.76, 0.48, 0.04, 0, 0, 0]],
  },
  angkot: { ...carry, sill: 0.25, cabWidth: 1, roofR: 1.8, roofEnd: 0.1, glassEnd: 0.05, rr: 0.18, sqr: 5, pillars: MPV, bed: undefined, backGlass: [0.1, 0.1, 0.84], tail: [['r', 0.84, 0.7, 1.0, 1.0, 0.7, 1.0], ['x', 0, 0.28, 0.42, 0.92, 0.28, 0.42]] },

  // Trucks
  dutro110: lightCab(3.2, { kind: 'bak', from: 0, floor: 0.9, wall: 0.95, color: 0x2f6fae, wood: true }, { face: dutroFace, wheel: 0.355 }),
  dutro130: lightCab(4.35, { kind: 'dump', from: 0, floor: 1.05, wall: 0.85 }, { face: dutroFace }),
  dutroBox: lightCab(4.35, { kind: 'box', from: 0, floor: 1.0, color: 0xe1001a }, { face: dutroFace }),
  rangerFg: heavyCab(6.05, { kind: 'dump', from: 0, floor: 1.3, wall: 1.15, color: 0xd8a512 }, { face: rangerFace }),
  rangerFl: heavyCab(7.7, { kind: 'wing', from: 0, floor: 1.2 }, { face: rangerFace, axles: TANDEM }),
  elfNmr: lightCab(4.75, { kind: 'box', from: 0, floor: 1.0 }, { face: elfFace }),
  // The NLR is seen mostly as a locally bodied microbus.
  elfNlr: { ...coach([0x1c5aa8, 0xe0a514], elfFace.filter((p) => p[0] !== 'w'), [['r', 0.84, 0.8, 1.1, 1.0, 0.8, 1.1], ['x', 0, 0.46, 0.62, 0.94, 0.46, 0.62]], { sill: 0.42, nose: 1.24, belt: [1.27, 1.27], roofR: 2.42, wheel: 0.375, tread: 0.2, rf: 0.24, sq: 4.2, bow: 0.06, railV: 0.8, nameY: 1.13, plateY: 0.62, plateR: 0.7 }), bus: undefined, truck: false, rim: 'steel', slide: false, pillars: [[0, 0.03, 0, 0.05, 'b'], [0.2, 0.23, 0.2, 0.23, 'b'], [0.4, 0.42, 0.4, 0.42, 'k'], [0.6, 0.62, 0.6, 0.62, 'k'], [0.8, 0.82, 0.8, 0.82, 'k'], [0.96, 1, 0.96, 1, 'b']], doors: [2.75, 1.75, -2.0] },
  gigaFvr: heavyCab(5.5, { kind: 'bak', from: 0, floor: 1.25, wall: 1.05, load: 0x2c5a8f }, { face: gigaFace }),
  gigaFvm: heavyCab(6.85, { kind: 'wing', from: 0, floor: 1.2 }, { face: gigaFace, axles: TANDEM }),
  canter71: lightCab(3.1, { kind: 'box', from: 0, floor: 0.92 }, { face: canterFace, wheel: 0.355 }),
  canter74: lightCab(4.3, { kind: 'bak', from: 0, floor: 1.02, wall: 1.0, load: 0x8a5a2a, wood: true }, { face: canterFace }),
  canterBox: lightCab(4.3, { kind: 'box', from: 0, floor: 1.0 }, { face: canterFace }),
  canterArmy: lightCab(4.3, { kind: 'army', from: 0, floor: 1.0 }, { face: canterFace }),
  fighter62: heavyCab(7.7, { kind: 'bak', from: 0, floor: 1.25, wall: 1.25, color: 0x8b2a1e, load: 0x3a5f3f, wood: true }, { face: fighterFace, axles: TANDEM }),
  fighter61: heavyCab(5.8, { kind: 'dump', from: 0, floor: 1.3, wall: 1.15 }, { face: fighterFace }),
  fj2523: heavyCab(7.4, { kind: 'mixer', from: 0, floor: 1.25 }, { face: [['m', 0, 0.98, 1.34, 0.6, 1.02, 1.34], ['c', 0, 1.1, 1.13, 0.6, 1.12, 1.15], ['c', 0, 1.22, 1.25, 0.6, 1.23, 1.26], ['w', 0, 0.62, 0.92, 1.1, 0.62, 0.92], ['l', 0.6, 0.68, 0.9, 1.0, 0.72, 0.94], ['k', 0, 0.68, 0.84, 0.5, 0.68, 0.84]], axles: TANDEM }),
  axor: euroCab(6.65, { kind: 'tank', from: 0, floor: 1.2, color: 0xb3141c }, [['m', 0, 0.96, 1.46, 0.66, 1.0, 1.46], ['c', 0, 1.12, 1.15, 0.64, 1.13, 1.16], ['c', 0, 1.29, 1.32, 0.64, 1.3, 1.33], ['w', 0, 0.56, 0.9, 1.1, 0.56, 0.9], ['l', 0.56, 0.66, 0.86, 1.0, 0.7, 0.9], ['k', 0, 0.62, 0.78, 0.46, 0.62, 0.78]], { axles: TANDEM, logo: [1.2, 0.11, 1] }),
  scaniaP: euroCab(6.75, { kind: 'dump', from: 0, floor: 1.35, wall: 1.2, color: 0x3d4248 }, [['m', 0, 0.92, 1.48, 0.62, 0.96, 1.48], ['b', 0, 1.06, 1.1, 0.62, 1.08, 1.12], ['b', 0, 1.24, 1.28, 0.62, 1.25, 1.29], ['b', 0, 1.4, 1.43, 0.62, 1.4, 1.43], ['x', 0, 0.56, 0.88, 1.1, 0.56, 0.88], ['l', 0.58, 0.66, 0.9, 1.02, 0.72, 0.96]], { axles: TANDEM }),
  volvoFm: euroCab(6.75, { kind: 'dump', from: 0, floor: 1.35, wall: 1.2, color: 0xd8a512 }, [['m', 0, 0.94, 1.42, 0.5, 0.94, 1.42], ['K', 0, 1.42, 1.56, 0.86, 1.44, 1.56], ['x', 0, 0.56, 0.9, 1.1, 0.56, 0.9], ['l', 0.56, 0.78, 1.0, 1.04, 0.86, 1.12], ['d', 0.56, 0.75, 0.77, 1.0, 0.82, 0.845], ['g', 0.0, 1.2, 1.24, 0.5, 1.2, 1.24]], { axles: TANDEM, logo: [1.22, 0.1, 1] }),
  quester: euroCab(7.0, { kind: 'wing', from: 0, floor: 1.2 }, [['m', 0, 0.94, 1.44, 0.58, 0.98, 1.44], ['c', 0.58, 0.94, 1.44, 0.64, 1.0, 1.48], ['c', 0, 1.43, 1.47, 0.64, 1.43, 1.47], ['w', 0, 0.56, 0.9, 1.1, 0.56, 0.9], ['l', 0.6, 0.66, 0.88, 1.02, 0.7, 0.96], ['k', 0, 0.62, 0.8, 0.5, 0.62, 0.8]], { axles: TANDEM }),
  tataUltra: lightCab(4.25, { kind: 'box', from: 0, floor: 1.0 }, { sq: 3.4, rf: 0.3, rake: 0.09, bow: 0.08, face: [['K', 0, 0.98, 1.1, 0.9, 1.02, 1.12], ['c', 0, 0.96, 0.985, 0.56, 0.98, 1.0], ['l', 0.56, 0.76, 0.96, 1.04, 0.84, 1.06], ['m', 0, 0.56, 0.72, 0.56, 0.56, 0.72], ['k', 0.64, 0.56, 0.7, 0.94, 0.58, 0.72]] }),

  // Coaches
  busHino: coach([0xe0a514, 0xf2f3f2], [['K', 0, 0.98, 1.18, 0.7, 1.0, 1.18], ['c', 0, 0.95, 0.98, 0.7, 0.97, 1.0], ['l', 0.56, 0.7, 0.92, 1.16, 0.84, 1.08], ['d', 0.6, 0.68, 0.7, 1.05, 0.8, 0.82], ['k', 0, 0.42, 0.6, 0.62, 0.42, 0.6], ['o', 0.78, 0.5, 0.05, 0, 0, 0]], [['r', 0.76, 0.8, 1.2, 1.04, 0.86, 1.3], ['k', 0, 0.9, 1.24, 0.66, 0.9, 1.24], ['x', 0, 0.38, 0.56, 1.0, 0.38, 0.56]]),
  oh1526: coach([0xf2f3f2, 0xe0a514], [['K', 0, 0.9, 1.2, 0.5, 0.94, 1.2], ['l', 0.5, 0.74, 0.98, 1.1, 0.82, 1.06], ['a', 1.1, 0.86, 1.04, 1.22, 0.88, 1.04], ['m', 0, 0.44, 0.66, 0.66, 0.44, 0.62], ['o', 0.8, 0.52, 0.05, 0, 0, 0]], [['r', 0.8, 0.7, 1.3, 1.0, 0.7, 1.3], ['m', 0, 0.86, 1.2, 0.6, 0.86, 1.2], ['x', 0, 0.38, 0.54, 1.0, 0.38, 0.54]], { logo: [1.06, 0.1, 1], rf: 0.36, sq: 4 }),
  oh1626: coach([0x7a1f6b, 0xe8792b], [['K', 0, 0.7, 1.22, 0.42, 0.86, 1.22], ['l', 0.44, 0.76, 0.96, 1.24, 0.96, 1.14], ['d', 0.44, 0.735, 0.755, 1.2, 0.93, 0.95], ['d', 0.7, 0.5, 0.66, 0.76, 0.5, 0.7], ['k', 0, 0.42, 0.58, 0.64, 0.42, 0.58]], [['r', 0.6, 1.0, 1.1, 1.2, 1.08, 1.24], ['r', 0.84, 0.72, 1.02, 1.0, 0.74, 1.08], ['K', 0, 1.0, 1.1, 0.6, 1.0, 1.1], ['x', 0, 0.38, 0.6, 1.0, 0.38, 0.6]], { logo: [1.08, 0.1, 1], rf: 0.5, sq: 3, bow: 0.26 }),
  // High-deck coach: windscreen reaching low, tall glass sides.
  scaniaBus: coach([0xc4a35a, 0x9aa0a4], [['K', 0, 0.82, 1.22, 0.56, 0.9, 1.22], ['c', 0, 0.8, 0.825, 0.56, 0.88, 0.9], ['l', 0.56, 0.72, 0.92, 1.24, 0.9, 1.1], ['d', 0.56, 0.93, 0.95, 1.2, 1.11, 1.13], ['m', 0, 0.42, 0.62, 0.7, 0.42, 0.6]], [['r', 0.68, 0.94, 1.26, 1.14, 1.02, 1.34], ['K', 0, 1.0, 1.26, 0.68, 1.0, 1.26], ['x', 0, 0.38, 0.58, 1.0, 0.38, 0.58]], { roofR: 3.56, belt: [1.52, 1.56], rf: 0.5, sq: 3, bow: 0.28, axles: [-1.35] }),
};

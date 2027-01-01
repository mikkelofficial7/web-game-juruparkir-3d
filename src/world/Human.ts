// A jointed character in one skinned draw call. Feet are placed by inverse
// kinematics from the distance actually walked, so they never slide.

import { rigged } from './Rig';
import { FLAT, getUp } from './GetUp';
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../game/utils';
import { bagFor, type BagKind } from './Bags';
import { decalUV, type DecalKey } from './Brands';
import { castModel, type CastModel, dyed } from './Cast';
import { shopping } from './Shopping';
import { type DecalSide, layOn, restInverses } from './Decal';
import { backOf, lidsOf } from './Lids';
import { type Poise, SEAT } from '../sim/BarberChair';
import { MeshBatch, mix, rgb, shade, type RGB } from './MeshBatch';
import { seededRandom } from '../geo/geometry2d';

export interface HumanLook {
  dye?: readonly [number, number]; // a cashier's model: the shirt, then its collar and sleeves
  model?: string; // a finished model from Cast.ts instead of a body sewn from the fields below
  vary?: number; // small personal difference in height
  skin: number;
  top: number;
  bottom: number;
  shoes: number;
  hair: number;
  head: 'hair' | 'long' | 'hijab' | 'cap' | 'helmet' | 'open' | 'peci' | 'pet'; // open: open-face helmet with a raised visor; // pet: peaked service cap
  headColor: number;
  sleeves: 'short' | 'long' | 'rolled';
  skirt?: boolean;
  shorts?: boolean;
  towel?: number; // small checked towel over the shoulder, as street vendors wear
  vest?: number;
  reflective?: boolean;
  camo?: boolean;
  army?: boolean; // two-green blotch camouflage over everything in the shirt colour
  uniform?: 'dushub' | 'satpum'; // buttoned service shirt: open collar, flap pockets, shoulder straps
  print?: 'fdr' | 'grid'; // club T-shirt with a big print on the back
  flag?: boolean; // red-and-white patch on the right sleeve
  hat?: string; // on a finished model: its file in public/gear
  haircut?: string; // on a finished model: what the barber made of it (Hair.ts)
  tools?: string[]; // at the thighs and in the hand: their files in public/gear
  /** One of the fixed cast (People.ts): no random belt, buttons or hair. */
  plain?: boolean;
  child?: boolean; // a larger head on a small body
  slim?: boolean; // narrower across
  hairdo?: 'bob' | 'shoulder' | 'ponytail' | 'curly' | 'tousled';
  beard?: 'full' | 'goatee';
  glasses?: boolean;
  topFabric?: number; // FABRIC numbers from People.ts
  bottomFabric?: number;
  overFabric?: number;
  scarfFabric?: number;
  scarf?: 'draped' | 'back'; // headscarf with a point behind, and (draped) an end hanging in front
  sleeve?: number; // sleeves in another colour (shirt under a sweater vest)
  neck?: 'vest' | 'collar' | 'polo';
  collar?: number;
  tunic?: boolean; // the top reaches over the hips
  over?: number; // open cardigan or jacket, worn over the top
  overHem?: number; // height of its hem
  overButtons?: boolean;
  hood?: number;
  jacket?: 'touring' | 'ojek';
  wide?: boolean; // straight, wide trouser legs
  cargo?: boolean;
  belt?: boolean;
  sole?: number;
  laces?: boolean;
  sandals?: number; // flip-flops: strap colour (`shoes` is the sole)
  gloves?: number;
  watch?: number;
  sling?: number; // small bag on a strap across the body
  pouch?: boolean;
  cane?: boolean;
  bag?: BagKind; // worn over the clothes (Bags.ts)
  apron?: number;
  apronHem?: number;
  waistTowel?: boolean;
  towelSide?: 1 | -1;
  badge?: DecalKey; // lettering across the back
  dad?: boolean; // the main character's build: broad, round belly, thick neck and limbs, stubble
  eyes?: number; // iris colour
  scale: number;
}

export type HumanPose = 'stand' | 'direct' | 'stop' | 'interact' | 'pick' | 'ride' | 'push' | 'call' | 'surprise' | 'wave';

const SKIN = [0xc68a5e, 0xb5794f, 0xd29a6e, 0x9c6541, 0xc08058];
const TOPS = [0xf0eee6, 0x2f4d73, 0x8a2f35, 0x3f6b4f, 0xd6a53a, 0x6a6f78, 0x2a2c30, 0x9c5d7c, 0x4f8fa8, 0x5e2430, 0x7d8f4e];
const BOTTOMS = [0x2c3442, 0x3b3f45, 0x5b5142, 0x23262b, 0x6d6a5c, 0x40506b];

// Clothing seen every weekday: white shirt, civil-service khaki, batik browns,
// school white-and-grey, minimarket blue. [top, bottom, long sleeves]
const OUTFITS: Array<[number, number, boolean]> = [
  [0xf2f1ec, 0x23262e, true], [0xa58c5f, 0x8b744c, true], [0x4a2618, 0x1f2024, true], [0x5b1f1c, 0x23262b, false],
  [0xf4f4f1, 0x8d9299, false], [0x0055a5, 0x1d2027, false], [0x9fc0dc, 0x2a3142, true],
];

/** Base for officers, who then get their uniform. */
function randomLook(rnd: () => number, rider = false): HumanLook {
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const f = rnd() < 0.48;
  const head = rider ? 'helmet' : f ? (rnd() < 0.62 ? 'hijab' : 'long') : rnd() < 0.2 ? 'cap' : 'hair';
  const fit = rnd() < 0.42 ? pick(OUTFITS) : null;
  return {
    skin: pick(SKIN), top: fit?.[0] ?? pick(TOPS), bottom: fit?.[1] ?? pick(BOTTOMS), shoes: pick([0x23262b, 0x6b4a30, 0xd8d6d0, 0x4a4f57]),
    hair: pick([0x17130f, 0x221a14, 0x2b221b]), head, headColor: pick(rider ? [0x23262b, 0xc23a34, 0xf0eee6, 0x2f6fa8] : TOPS),
    sleeves: head === 'hijab' || (fit ? fit[2] : rnd() < 0.3) ? 'long' : 'short', skirt: f && rnd() < 0.35, scale: (f ? 0.93 : 1) * (0.96 + rnd() * 0.08),
  };
}

/** Police on foot: brown uniform, peaked cap, black shoes, POLISI on the back. */
export function policeLook(rnd: () => number): HumanLook {
  const l = randomLook(rnd);
  return { ...l, model: 'police', top: 0x6e5a3f, bottom: 0x4e3e2b, shoes: 0x141414, head: 'cap', headColor: 0x4e3e2b, sleeves: 'short', skirt: false, shorts: false, towel: undefined, vest: undefined, badge: 'polisiW', scale: 1 + rnd() * 0.05 };
}

/** Soldier: olive fatigues, helmet, boots, TNI AD on the back. */
export function soldierLook(rnd: () => number): HumanLook {
  const l = randomLook(rnd);
  return { ...l, model: 'soldier', top: 0x4c5634, bottom: 0x434b2e, shoes: 0x1c1a16, head: 'helmet', headColor: 0x4a5432, sleeves: 'long', skirt: false, shorts: false, towel: undefined, vest: undefined, badge: 'tni', scale: 1.01 + rnd() * 0.05 };
}

export const ATTENDANT: HumanLook = {
  skin: 0xcf9470, top: 0x2b3646, bottom: 0x23272e, shoes: 0x17181a, hair: 0x40352e, eyes: 0x61798a, head: 'cap', headColor: 0xe8691c, sleeves: 'short', vest: 0xf26a16, scale: 1.02, dad: true,
};

const HIP = 0.9;
const THIGH = 0.42;
const SHIN = 0.41;
const ANKLE = 0.08;
const HIP_X = 0.095;
const STAND = 0.9; // hip height with the knees nearly straight
const SHOULDER: [number, number] = [0.19, 1.395];
const BALL = 0.1; // ball of the foot ahead of the ankle, where it bends

type BoneName = 'hips' | 'chest' | 'head' | 'armL' | 'foreL' | 'armR' | 'foreR' | 'legL' | 'shinL' | 'footL' | 'toeL' | 'legR' | 'shinR' | 'footR' | 'toeR';
const ORDER: BoneName[] = ['hips', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR'];
const REST: Record<BoneName, { parent: BoneName | null; at: [number, number, number] }> = {
  hips: { parent: null, at: [0, HIP, 0] },
  chest: { parent: 'hips', at: [0, 1.04, 0] },
  head: { parent: 'chest', at: [0, 1.47, 0] },
  armL: { parent: 'chest', at: [SHOULDER[0], SHOULDER[1], 0] },
  foreL: { parent: 'armL', at: [SHOULDER[0] + 0.02, 1.13, 0] },
  armR: { parent: 'chest', at: [-SHOULDER[0], SHOULDER[1], 0] },
  foreR: { parent: 'armR', at: [-SHOULDER[0] - 0.02, 1.13, 0] },
  legL: { parent: 'hips', at: [HIP_X, HIP, 0] },
  shinL: { parent: 'legL', at: [HIP_X, HIP - THIGH, 0] },
  footL: { parent: 'shinL', at: [HIP_X, ANKLE, 0] },
  toeL: { parent: 'footL', at: [HIP_X, 0.02, BALL] },
  legR: { parent: 'hips', at: [-HIP_X, HIP, 0] },
  shinR: { parent: 'legR', at: [-HIP_X, HIP - THIGH, 0] },
  footR: { parent: 'shinR', at: [-HIP_X, ANKLE, 0] },
  toeR: { parent: 'footR', at: [-HIP_X, 0.02, BALL] },
};

type Region = 'torso' | 'head' | 'armL' | 'armR' | 'legL' | 'legR' | 'footL' | 'footR' | 'skirt';
type Weights = Array<[BoneName, number]>;
const blend = (a: BoneName, b: BoneName, w: number): Weights => [[a, 1 - w], [b, w]];

/** Which bones carry a point. Weights fade across each joint, so it bends like cloth and skin. */
function weigh(r: Region, x: number, y: number, z: number): Weights {
  if (r === 'torso') return blend('hips', 'chest', smoothstep((y - 0.97) / 0.2));
  if (r === 'head') return blend('chest', 'head', smoothstep((y - 1.41) / 0.11));
  const knee = smoothstep((HIP - THIGH + 0.055 - y) / 0.11);
  const hip = smoothstep((0.97 - y) / 0.12);
  if (r === 'skirt') {
    const left = smoothstep(x / 0.2 + 0.5);
    if (y > 0.6) return [['hips', 1 - hip], ['legL', hip * left], ['legR', hip * (1 - left)]];
    return [['legL', left * (1 - knee)], ['legR', (1 - left) * (1 - knee)], ['shinL', left * knee], ['shinR', (1 - left) * knee]];
  }
  const s = r.endsWith('L') ? 'L' : 'R';
  if (r.startsWith('foot')) return blend(`foot${s}`, `toe${s}`, smoothstep((z - BALL + 0.03) / 0.06));
  if (r.startsWith('arm')) return y > 1.28 ? blend('chest', `arm${s}`, smoothstep((1.465 - y) / 0.1)) : blend(`arm${s}`, `fore${s}`, smoothstep((1.18 - y) / 0.1));
  return y > 0.7 ? blend('hips', `leg${s}`, hip) : blend(`leg${s}`, `shin${s}`, knee);
}

/** Loft of elliptical rings stacked in y: [y, rx, rz, z offset, colour?]. */
type Hoop = [number, number, number, number, RGB?];
function body(b: MeshBatch, rings: Hoop[], col: RGB, x = 0, seg = 14): void {
  b.loft(
    rings.map(([y, rx, rz, z]) => Array.from({ length: seg }, (_, i) => {
      const t = (i / seg) * Math.PI * 2;
      return [x + Math.cos(t) * rx, y, z - Math.sin(t) * rz] as [number, number, number];
    })),
    (r) => rings[r][4] ?? col,
  );
}

type Ring = [number, number, number, number, number, RGB];
/** Loft along a limb: [y, x, z, rx, rz, colour], from the bottom up. */
function limb(b: MeshBatch, rings: Ring[], seg = 12): void {
  b.loft(
    rings.map(([y, x, z, rx, rz]) => Array.from({ length: seg }, (_, i) => {
      const t = (i / seg) * Math.PI * 2;
      return [x + Math.cos(t) * rx, y, z - Math.sin(t) * rz] as [number, number, number];
    })),
    (r) => rings[r][5],
  );
}

const GOLD = rgb(0xd9a92c);

/** Torso outlines of the shirt and of the vest over it: [y, rx, rz, z]. */
const SHIRT: Hoop[] = [
    [0.97, 0.162, 0.118, 0], [1.08, 0.158, 0.114, 0.004], [1.22, 0.178, 0.124, 0.008], [1.33, 0.188, 0.12, 0.004], [1.385, 0.186, 0.108, 0], [1.418, 0.166, 0.094, -0.004], [1.447, 0.108, 0.074, -0.006], [1.472, 0.052, 0.055, 0],
];
const VEST: Hoop[] = [
  [0.985, 0.176, 0.131, 0], [1.075, 0.171, 0.128, 0.004], [1.076, 0.173, 0.13, 0.004], [1.125, 0.176, 0.131, 0.005], [1.126, 0.174, 0.129, 0.005],
  [1.22, 0.189, 0.136, 0.008], [1.33, 0.196, 0.131, 0.004], [1.388, 0.193, 0.118, 0], [1.428, 0.158, 0.101, -0.004], [1.456, 0.1, 0.08, -0.006],
];

/** The same outline with a ring every 2 cm, fine enough to bend round a belly. */
function fine(hoops: Hoop[]): Hoop[] {
  const out: Hoop[] = [];
  for (let i = 0; i < hoops.length - 1; i++) {
    const a = hoops[i], b = hoops[i + 1];
    const n = Math.max(1, Math.ceil((b[0] - a[0]) / 0.02));
    for (let k = 0; k < n; k++) out.push([0, 1, 2, 3].map((j) => lerp(a[j] as number, b[j] as number, k / n)) as unknown as Hoop);
  }
  out.push(hoops[hoops.length - 1]);
  return out;
}
const SHIRT_FINE = fine(SHIRT), VEST_FINE = fine(VEST);

const bell = (v: number, at: number, below: number, above: number) => Math.exp(-0.5 * ((v - at) / (v < at ? below : above)) ** 2);

/**
 * The dad build, as a bend of the slim body: everything laid on it (vest,
 * pockets, lettering) goes through the same bend and so stays on the cloth.
 */
function dadBod(r: Region, x: number, y: number, z: number): [number, number, number] {
  const s = Math.sign(x);
  if (r === 'torso') {
    // Belly: hangs low, drops away quickly over the belt, fades up to the ribs.
    const front = smoothstep((z + 0.035) / 0.12);
    const belly = 0.118 * bell(y, 1.09, 0.072, 0.15) * front * Math.max(0, 1 - (x / 0.25) ** 2);
    const chest = 0.018 * bell(y, 1.3, 0.045, 0.05) * front * bell(Math.abs(x), 0.085, 0.045, 0.05);
    const waist = 1 + 0.27 * bell(y, 1.06, 0.09, 0.14) + 0.06 * bell(y, 1.32, 0.12, 0.05);
    const neck = 1 + 0.24 * smoothstep((y - 1.405) / 0.045); // collars open up for a thick neck
    // Soft back: a roll above the belt, rounded shoulders.
    const back = (0.02 * bell(y, 1.07, 0.05, 0.08) + 0.012 * bell(y, 1.33, 0.09, 0.06)) * smoothstep((-z + 0.02) / 0.1);
    return [x * waist * neck, y - 0.012 * bell(y, 1.08, 0.07, 0.1) * front, z * neck + belly + chest - back];
  }
  if (r === 'head') {
    // Full neck and cheeks.
    const k = 1 + 0.36 * bell(y, 1.455, 0.08, 0.045) + 0.13 * bell(y, 1.575, 0.045, 0.04);
    return [x * k, y, z > 0 ? z * (1 + 0.12 * bell(y, 1.51, 0.05, 0.03)) : z * k];
  }
  if (r === 'armL' || r === 'armR') {
    const c = s * (SHOULDER[0] + 0.012);
    const k = 1 + 0.22 * bell(y, 1.27, 0.1, 0.08) + 0.26 * bell(y, 1.07, 0.08, 0.06);
    return [c + (x - c) * k + s * 0.02, y, z * k];
  }
  if (r === 'legL' || r === 'legR') {
    const c = s * HIP_X;
    const k = 1 + 0.12 * smoothstep((y - 0.45) / 0.3) + 0.24 * bell(y, 0.33, 0.13, 0.1); // heavy calves
    return [c + (x - c) * k, y, z * k];
  }
  return [x, y, z];
}

/** The point on the cloth at (x, y), front or back, lifted `out` metres off it. */
function onBody(hoops: Hoop[], x: number, y: number, out: number, front = true): [number, number, number] {
  let i = 0;
  while (i < hoops.length - 2 && hoops[i + 1][0] < y) i++;
  const a = hoops[i], b = hoops[i + 1];
  const k = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const rx = lerp(a[1], b[1], k), rz = lerp(a[2], b[2], k);
  const u = clamp(x / rx, -0.97, 0.97), c = Math.sqrt(1 - u * u);
  const nx = u / rx, nz = c / rz, n = Math.hypot(nx, nz);
  const s = front ? 1 : -1;
  return [u * rx + (nx / n) * out, y, lerp(a[3], b[3], k) + s * (c * rz + (nz / n) * out)];
}

/** A piece of cloth lying on the torso, with turned-down edges so no gap shows. */
function panel(b: MeshBatch, hoops: Hoop[], x0: number, x1: number, y0: number, y1: number, out: number, col: RGB, front = true): void {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 0.022));
  const ys = [y0, ...hoops.map((h) => h[0]).filter((y) => y > y0 + 0.002 && y < y1 - 0.002), y1];
  const row = (y: number, o: number) => {
    const p = [onBody(hoops, x0, y, -0.002, front)];
    for (let i = 0; i <= nx; i++) p.push(onBody(hoops, lerp(x0, x1, i / nx), y, o, front));
    p.push(onBody(hoops, x1, y, -0.002, front));
    return p;
  };
  b.loft([row(y0, -0.002), ...ys.map((y) => row(y, out)), row(y1, -0.002)], col, false, !front);
}

/** The same for a sleeve or trouser leg: a patch on its outer side, `half` radians to each side. */
function limbPanel(b: MeshBatch, cx: number, s: number, half: number, rings: Array<[y: number, rx: number, rz: number]>, out: number, col: RGB): void {
  const row = ([y, rx, rz]: [number, number, number], o: number) => {
    const at = (t: number, e: number): [number, number, number] => [cx + s * Math.cos(t) * (rx + e), y, s * Math.sin(t) * (rz + e)];
    const p = [at(half, -0.003)];
    for (let i = 0; i <= 6; i++) p.push(at(half * (1 - i / 3), o));
    p.push(at(-half, -0.003));
    return p;
  };
  b.loft([row(rings[0], -0.003), ...rings.map((q) => row(q, out)), row(rings[rings.length - 1], -0.003)], col, false);
}

/** Outline of the shoulder cap: [y, offset from the shoulder joint, rx, rz], as built for the sleeves. */
const SHOULDER_CAP: Array<[number, number, number, number]> = [
  [1.24, 0.012, 0.055, 0.059], [1.29, 0.007, 0.052, 0.057], [1.34, -0.002, 0.051, 0.057], [1.38, -0.012, 0.049, 0.056], [1.41, -0.028, 0.044, 0.052], [1.434, -0.05, 0.034, 0.043], [1.45, -0.075, 0.018, 0.026], [1.455, -0.085, 0.003, 0.005],
];

/** Half-depth of the shoulder at (x, y), or 0 outside it. */
function shoulderDepth(x: number, y: number): number {
  const c = SHOULDER_CAP;
  if (y < c[0][0] || y > c[c.length - 1][0]) return 0;
  let i = 0;
  while (i < c.length - 2 && c[i + 1][0] < y) i++;
  const k = (y - c[i][0]) / (c[i + 1][0] - c[i][0]);
  const at = (j: 1 | 2 | 3) => lerp(c[i][j], c[i + 1][j], k);
  const u = (Math.abs(x) - SHOULDER[0] - at(1)) / at(2);
  return Math.abs(u) < 1 ? at(3) * Math.sqrt(1 - u * u) : 0;
}

/** Height of the shoulder line at x. */
function shoulderTop(hoops: Hoop[], x: number): number {
  let y = 1.47;
  for (; y > 1.36; y -= 0.002) {
    let i = 0;
    while (i < hoops.length - 2 && hoops[i + 1][0] < y) i++;
    const k = clamp((y - hoops[i][0]) / (hoops[i + 1][0] - hoops[i][0]), 0, 1);
    if (Math.abs(x) < 0.97 * lerp(hoops[i][1], hoops[i + 1][1], k) || shoulderDepth(x, y) > 0) break;
  }
  return y;
}

/**
 * A band over the shoulder (towel, bag strap): up the chest, over the top and
 * down the back, lying on the cloth all the way. `cx` gives the middle of the
 * band from the front end (0) to the shoulder (1).
 */
function overShoulder(b: MeshBatch, hoops: Hoop[], cx: (t: number, front: boolean) => number, half: number, yFront: number, yBack: number, out: (u: number, t: number) => number, col: RGB): void {
  const N = 12, M = 6;
  const rows: Array<Array<[number, number, number]>> = [];
  for (const front of [true, false]) for (let j = 0; j <= N; j++) {
    const t = front ? j / N : 1 - j / N;
    const at = (u: number, lift: number): [number, number, number] => {
      const x = cx(t, front) + u * half;
      const top = shoulderTop(hoops, x);
      const y = lerp(front ? yFront : yBack, top, Math.sin((t * Math.PI) / 2));
      const p = onBody(hoops, x, y, lift, front);
      const z = shoulderDepth(x, y) + lift;
      return [x, y + lift * smoothstep((y - top + 0.03) / 0.03), front ? Math.max(p[2], z) : Math.min(p[2], -z)];
    };
    const row = [at(-1, -0.003)];
    for (let i = 0; i <= M; i++) row.push(at((i / M) * 2 - 1, out((i / M) * 2 - 1, front ? t : 2 - t)));
    row.push(at(1, -0.003));
    rows.push(row);
  }
  b.loft(rows, col, false);
}

/**
 * A soft pack on the back: its inner side takes the shape of the back (or of
 * `base`, what lies under it), its outer side is rounded at every edge.
 */
function pack(b: MeshBatch, hoops: Hoop[], y0: number, y1: number, half: number, deep: number, base: (x: number, y: number) => number, col: RGB, N = 14, cx = 0): void {
  const rows: Array<Array<[number, number, number]>> = [];
  for (let j = 0; j <= N; j++) {
    const v = -Math.cos((j / N) * Math.PI); // closer rings at the rounded ends
    const y = lerp(y0, y1, (v + 1) / 2), round = Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 5));
    const w = half * (0.82 + 0.18 * round);
    const ring: Array<[number, number, number]> = [];
    for (let i = 0; i <= 14; i++) {
      const u = Math.cos((i / 14) * Math.PI);
      ring.push(onBody(hoops, cx + u * w, y, base(u * w, y) + deep * round * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 4)), false));
    }
    for (let i = 0; i <= 8; i++) ring.push(onBody(hoops, cx + (i / 4 - 1) * w * 0.98, y, base((i / 4 - 1) * w, y) - 0.003, false));
    rows.push(ring);
  }
  b.loft(rows, col);
}

/** Outline of a sarong or long skirt, and of anything hanging over the hips. */
const SKIRT: Hoop[] = [
  [0.14, 0.2, 0.165, 0], [0.24, 0.196, 0.16, 0], [0.34, 0.191, 0.155, 0], [0.43, 0.187, 0.15, 0], [0.48, 0.185, 0.147, 0], [0.53, 0.183, 0.145, 0], [0.62, 0.181, 0.14, 0], [0.75, 0.178, 0.134, 0], [0.86, 0.173, 0.126, -0.003], [0.95, 0.166, 0.12, -0.004], [1.02, 0.156, 0.112, 0],
];

/**
 * Cloth wrapped round the body from angle `a0` to `a1` (0 = front, growing to
 * the wearer's left and on round the back), with its edges turned in.
 */
function wrap(b: MeshBatch, hoops: Hoop[], a0: number, a1: number, y0: number, y1: number, out: number, col: RGB): void {
  const n = Math.max(2, Math.ceil((a1 - a0) / 0.22));
  const ys = [y0, ...hoops.map((h) => h[0]).filter((y) => y > y0 + 0.004 && y < y1 - 0.004), y1];
  const row = (y: number, o: number) => {
    let i = 0;
    while (i < hoops.length - 2 && hoops[i + 1][0] < y) i++;
    const k = clamp((y - hoops[i][0]) / (hoops[i + 1][0] - hoops[i][0]), 0, 1);
    const v = (j: 1 | 2 | 3) => lerp(hoops[i][j], hoops[i + 1][j], k);
    const at = (a: number, e: number): [number, number, number] => [Math.sin(a) * (v(1) + e), y, v(3) + Math.cos(a) * (v(2) + e)];
    return [at(a0, -0.004), ...Array.from({ length: n + 1 }, (_, q) => at(lerp(a0, a1, q / n), o)), at(a1, -0.004)];
  };
  b.loft([row(y0, -0.004), ...ys.map((y) => row(y, out)), row(y1, -0.004)], col, false);
}

/** Four corners, counter-clockwise seen from outside, laid on the cloth in small steps. */
function drape(t: MeshBatch, hoops: Hoop[], q: Array<[number, number]>, out: number, c: RGB, front = true): void {
  const n = 6;
  const pt = (i: number, j: number) => {
    const u = i / n, v = j / n;
    const f = (k: 0 | 1) => lerp(lerp(q[0][k], q[1][k], u), lerp(q[3][k], q[2][k], u), v);
    return onBody(hoops, f(0), f(1), out, front);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), c);
}

/** Open collar: two points lying on the chest, and what shows in the opening. */
function openCollar(t: MeshBatch, hoops: Hoop[], col: RGB, inside: RGB, out = 0.0115): void {
  drape(t, hoops, [[-0.001, 1.374], [0.001, 1.374], [0.04, 1.456], [-0.04, 1.456]], out - 0.004, inside);
  for (const s of [-1, 1]) for (const [k, o, c] of [[1.07, out - 0.0025, shade(col, 0.72)], [1, out, col]] as Array<[number, number, RGB]>) {
    const p = [[0.004, 1.392], [0.066, 1.362], [0.098, 1.42], [0.044, 1.46]].map(([x, y]): [number, number] => [s * (0.053 + (x - 0.053) * k), 1.41 + (y - 1.41) * k]);
    drape(t, hoops, s > 0 ? p : [p[1], p[0], p[3], p[2]], o, c);
  }
}

/** Open-face helmet: shell cut away round the face, black rim, clear visor pushed up. */
function openHelmet(h: MeshBatch, col: RGB, clear: (f: () => void) => void): void {
  const C = [0, 1.648, -0.012], R = [0.126, 0.13, 0.138];
  const at = (a: number, y: number, k = 1): [number, number, number] => {
    const e = Math.sqrt(Math.max(0, 1 - ((y - C[1]) / R[1]) ** 2)) * k;
    return [Math.sin(a) * R[0] * e, y, C[2] + Math.cos(a) * R[2] * e];
  };
  const TOP = 1.686, GAP = 0.98, black = rgb(0x121315);
  h.ball(0, C[1], C[2], R[0], R[1], R[2], col, 24, 8, 0, Math.acos((TOP - C[1]) / R[1]));
  const rows = [1.548, 1.57, 1.6, 1.63, 1.66, TOP + 0.001];
  const band = (y: number, k: number) => Array.from({ length: 25 }, (_, i) => at(lerp(GAP, Math.PI * 2 - GAP, i / 24), y, k));
  h.loft([band(1.55, 0.8), ...rows.map((y) => band(y, 1))], col, false);
  // Lining and rim round the opening.
  for (const s of [-1, 1]) for (let i = 0; i < rows.length - 1; i++) h.tube(at(s * GAP, rows[i], 0.96), at(s * GAP, rows[i + 1], 0.96), 0.009, 0.009, 6, black);
  for (let i = 0; i < 10; i++) h.tube(at(lerp(-GAP, GAP, i / 10), TOP, 0.98), at(lerp(-GAP, GAP, (i + 1) / 10), TOP, 0.98), 0.0085, 0.0085, 6, black);
  h.tube(at(-GAP - 0.1, 1.55, 0.8), [0, 1.506, 0.055], 0.004, 0.004, 5, black);
  h.tube([0, 1.506, 0.055], at(GAP + 0.1, 1.55, 0.8), 0.004, 0.004, 5, black);
  for (const s of [-1, 1]) h.ball(s * 0.124, 1.668, 0.02, 0.008, 0.016, 0.016, black, 10, 6);
  clear(() => {
    const vis = (t: number, o: number) => Array.from({ length: 15 }, (_, i): [number, number, number] => {
      const a = lerp(-1.3, 1.3, i / 14), f = Math.cos(a / 1.3 * (Math.PI / 2));
      return [Math.sin(a) * (0.13 + o), 1.69 + t * 0.075 * (0.35 + 0.65 * f), -0.012 + Math.cos(a) * (0.142 + o) + t * 0.075 * f];
    });
    const sheet = [vis(0, 0), vis(0.5, 0.004), vis(1, 0)];
    h.loft(sheet, rgb(0xdfe8ec), false);
    h.loft(sheet, rgb(0xdfe8ec), false, true);
  });
}

/** Printing that lies on the attendant's shirt or vest, relative to the chest bone. */
export function printOn(look: HumanLook, x: number, y: number, w: number, h: number, front: boolean, out = 0.0075): THREE.BufferGeometry {
  const hoops = look.dad ? (look.vest ? VEST_FINE : SHIRT_FINE) : look.vest ? VEST : SHIRT;
  const nx = 12, ny = Math.max(4, Math.ceil(h / 0.022));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    // Seen from behind, the text runs the other way round the body.
    let p = onBody(hoops, x + (front ? 1 : -1) * w * (i / nx - 0.5), y + h * (j / ny - 0.5), out, front);
    if (look.dad) p = dadBod('torso', ...p);
    pos.push(p[0], p[1] - REST.chest.at[1], p[2]);
    uv.push(i / nx, j / ny);
    if (i < nx && j < ny) {
      const a = j * (nx + 1) + i, c = a + nx + 1;
      idx.push(a, a + 1, c + 1, a, c + 1, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Front of a youth-organisation field shirt: covered button strip, open collar,
 * two flapped pockets, gold-edged emblem patches, a name tape and a shield.
 * The emblem is our own (a star over crossed batons). `plain` leaves out every
 * emblem: the army costume carries only pockets, collar and name tape.
 */
function fatigues(t: MeshBatch, top: RGB, ink: RGB, SHIRT: Hoop[], plain = false): void {
  panel(t, SHIRT, -0.018, 0.018, 0.99, 1.4, 0.006, ink);
  for (const s of [-1, 1]) {
    // Collar points lying open.
    const c = [[0.012, 1.42], [0.075, 1.385], [0.1, 1.425], [0.04, 1.46]].map(([x, y]) => onBody(SHIRT, s * x, y, 0.006));
    if (s > 0) t.quad(c[0], c[1], c[2], c[3], ink);
    else t.quad(c[1], c[0], c[3], c[2], ink);
    // Pocket and flap.
    const px = s * 0.086;
    panel(t, SHIRT, px - 0.046, px + 0.046, 1.148, 1.262, 0.006, top);
    panel(t, SHIRT, px - 0.05, px + 0.05, 1.245, 1.279, 0.01, top);
    if (plain) continue;
    // Emblem patch above it.
    const at = (u: number, v: number, out: number): [number, number, number] => onBody(SHIRT, s * 0.087 + u, v, out);
    const cy = 1.335;
    panel(t, SHIRT, s * 0.087 - 0.045, s * 0.087 + 0.045, cy - 0.033, cy + 0.033, 0.004, GOLD);
    panel(t, SHIRT, s * 0.087 - 0.041, s * 0.087 + 0.041, cy - 0.029, cy + 0.029, 0.0055, ink);
    for (const m of [-1, 1]) t.quad(at(-0.028 * m - 0.003, cy - 0.022, 0.0085), at(-0.028 * m + 0.003, cy - 0.022, 0.0085), at(0.028 * m + 0.003, cy + 0.022, 0.0085), at(0.028 * m - 0.003, cy + 0.022, 0.0085), GOLD);
    for (let i = 0; i < 5; i++) {
      const p = (k: number, r: number) => at(Math.sin((k * Math.PI) / 5) * r, cy + Math.cos((k * Math.PI) / 5) * r, 0.0095);
      t.triangle(at(0, cy, 0.0095), p(i * 2 + 1, 0.0075), p(i * 2, 0.018), GOLD);
      t.triangle(at(0, cy, 0.0095), p(i * 2, 0.018), p(i * 2 - 1, 0.0075), GOLD);
    }
    if (s < 0) continue;
    // Shield on the wearer's left pocket.
    const shield = (k: number, out: number, c: RGB) => {
      const y = 1.2;
      t.quad(at(-0.021 * k, y - 0.008 * k, out), at(0.021 * k, y - 0.008 * k, out), at(0.021 * k, y + 0.026 * k, out), at(-0.021 * k, y + 0.026 * k, out), c);
      t.triangle(at(-0.021 * k, y - 0.008 * k, out), at(0, y - 0.034 * k, out), at(0.021 * k, y - 0.008 * k, out), c);
    };
    shield(1.12, 0.0085, rgb(0xe9e6da));
    shield(1, 0.0095, rgb(0xb3171d));
    t.quad(at(0, 1.2, 0.0105), at(0.02, 1.2, 0.0105), at(0.02, 1.225, 0.0105), at(0, 1.225, 0.0105), rgb(0xf0efe8));
    t.quad(at(-0.02, 1.193, 0.0105), at(0, 1.193, 0.0105), at(0, 1.2, 0.0105), at(-0.02, 1.2, 0.0105), GOLD);
  }
}

/** Peak of a cap: a crescent round the brow, `reach` long in the middle and sloping down by `slope`. */
function visor(h: MeshBatch, y: number, rx: number, rz: number, reach: number, slope: number, half: number, col: RGB): void {
  const N = 16;
  const row = (k: number, drop: number) => Array.from({ length: N + 1 }, (_, i): [number, number, number] => {
    const a = (i / N) * 2 * half - half;
    const out = reach * k * Math.pow(Math.max(0, Math.cos((a / half) * (Math.PI / 2))), 0.75);
    return [Math.sin(a) * (rx + out * 0.6), y - out * slope - drop, Math.cos(a) * rz + out];
  });
  const sheet = (a: Array<[number, number, number]>, b: Array<[number, number, number]>) => {
    for (let i = 0; i < N; i++) h.quad(a[i], a[i + 1], b[i + 1], b[i], col);
  };
  const inner = row(0, 0), mid = row(0.55, -0.003), edge = row(1, 0);
  const edgeU = row(1, 0.004);
  sheet(mid, inner);
  sheet(edge, mid);
  sheet(edgeU, edge);
  sheet(row(0, 0.004), edgeU);
}

/**
 * Peaked service cap (topi pet PDH): a stiff band, a wide flat crown standing
 * higher in front, a glossy visor, a gold chin strap and a round badge with a
 * star (our own, no real emblem).
 */
function peakedCap(h: MeshBatch, col: RGB): void {
  const SEG = 32;
  // [y, rx, rz, how much higher the front is than the back]
  const hoops = (rows: Array<[number, number, number, number]>, c: RGB) => h.loft(rows.map(([y, rx, rz, up]) => Array.from({ length: SEG }, (_, i) => {
    const t = (i / SEG) * Math.PI * 2;
    return [Math.cos(t) * rx, y - Math.sin(t) * up, -Math.sin(t) * rz] as [number, number, number];
  })), () => c);
  hoops([[1.656, 0.05, 0.06, 0], [1.655, 0.092, 0.102, 0], [1.6555, 0.0995, 0.1095, 0], [1.692, 0.1, 0.11, 0.002], [1.6925, 0.094, 0.104, 0.002]], shade(col, 0.55));
  hoops([[1.69, 0.096, 0.106, 0.002], [1.697, 0.102, 0.112, 0.004], [1.72, 0.121, 0.131, 0.013], [1.739, 0.137, 0.147, 0.019], [1.746, 0.1405, 0.1505, 0.021], [1.752, 0.139, 0.149, 0.021], [1.757, 0.13, 0.14, 0.019], [1.761, 0.09, 0.1, 0.012], [1.762, 0.003, 0.003, 0]], col);
  hoops([[1.744, 0.139, 0.149, 0.0208], [1.7455, 0.1422, 0.1522, 0.021], [1.7475, 0.1422, 0.1522, 0.021], [1.749, 0.139, 0.149, 0.021]], shade(col, 0.6)); // piping
  visor(h, 1.653, 0.099, 0.109, 0.066, 0.52, 1.22, rgb(0x0b0c0e));
  // Chin strap across the front, a button at each end.
  const strap = Array.from({ length: 15 }, (_, i): [number, number, number] => {
    const a = (i / 14) * 2 * 1.3 - 1.3;
    return [Math.sin(a) * 0.102, 1.663 + 0.004 * (a / 1.3) ** 2, Math.cos(a) * 0.112];
  });
  for (let i = 0; i < 14; i++) h.tube(strap[i], strap[i + 1], 0.0042, 0.0042, 6, GOLD);
  for (const s of [-1, 1]) h.ball(s * 0.1, 1.667, 0.03, 0.005, 0.0075, 0.0075, GOLD, 8, 5);
  // Badge, lying on the slope of the crown.
  const at = (x: number, v: number, out: number): [number, number, number] => [x, 1.7175 + v * 0.8 - out * 0.6, 0.1305 + v * 0.6 + out * 0.8];
  const disc = (rad: number, out: number, c: RGB) => {
    for (let i = 0; i < 16; i++) {
      const q = (k: number) => at(Math.cos((k / 16) * Math.PI * 2) * rad, Math.sin((k / 16) * Math.PI * 2) * rad, out);
      h.triangle(at(0, 0, out), q(i), q(i + 1), c);
    }
  };
  disc(0.0215, 0.005, GOLD);
  disc(0.017, 0.0062, rgb(0x7c1518));
  for (let i = 0; i < 5; i++) {
    const q = (k: number, rad: number) => at(Math.sin((k * Math.PI) / 5) * rad, Math.cos((k * Math.PI) / 5) * rad, 0.0074);
    h.triangle(at(0, 0, 0.0074), q(i * 2 + 1, 0.0058), q(i * 2, 0.014), GOLD);
    h.triangle(at(0, 0, 0.0074), q(i * 2, 0.014), q(i * 2 - 1, 0.0058), GOLD);
  }
}

/** Service shirt: button strip, open collar over the neck, two flapped pockets with a button each. */
function serviceShirt(t: MeshBatch, l: HumanLook, SHIRT: Hoop[]): void {
  const top = rgb(l.top), seam = shade(top, 0.72), button = shade(top, 0.74);
  const at = (x: number, y: number, out: number) => onBody(SHIRT, x, y, out);
  /** Four corners, counter-clockwise from the front, laid on the cloth in small steps. */
  const drape = (q: Array<[number, number]>, out: number, c: RGB) => {
    const n = 6;
    const pt = (i: number, j: number) => {
      const u = i / n, v = j / n;
      const f = (k: 0 | 1) => lerp(lerp(q[0][k], q[1][k], u), lerp(q[3][k], q[2][k], u), v);
      return at(f(0), f(1), out);
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), c);
  };
  const stud = (x: number, y: number, out: number) => t.ball(...at(x, y, out), 0.0062, 0.0062, 0.0028, button, 10, 5);
  panel(t, SHIRT, -0.0185, 0.0185, 0.985, 1.4, 0.0035, seam);
  panel(t, SHIRT, -0.017, 0.017, 0.985, 1.4, 0.0055, top);
  // Open neck: skin, or the black undershirt.
  drape([[-0.001, 1.374], [0.001, 1.374], [0.04, 1.456], [-0.04, 1.456]], 0.0075, l.uniform === 'satpum' ? rgb(0x17181b) : rgb(l.skin));
  for (const y of [1.03, 1.1, 1.17, 1.24, 1.31]) stud(0, y, 0.006);
  for (const s of [-1, 1]) {
    for (const [k, out, c] of [[1.07, 0.009, seam], [1, 0.0115, top]] as Array<[number, number, RGB]>) {
      const p = [[0.004, 1.392], [0.066, 1.362], [0.098, 1.42], [0.044, 1.46]].map(([x, y]): [number, number] => [s * (0.053 + (x - 0.053) * k), 1.41 + (y - 1.41) * k]);
      drape(s > 0 ? p : [p[1], p[0], p[3], p[2]], out, c);
    }
    if (l.uniform === 'satpum') t.ball(...at(s * 0.062, 1.392, 0.0125), 0.0085, 0.0085, 0.003, rgb(0x24449a), 10, 5);
    const px = s * 0.087;
    panel(t, SHIRT, px - 0.0475, px + 0.0475, 1.1485, 1.262, 0.0045, seam);
    panel(t, SHIRT, px - 0.046, px + 0.046, 1.15, 1.262, 0.0065, top);
    if (l.uniform === 'dushub') panel(t, SHIRT, px - 0.011, px + 0.011, 1.151, 1.25, 0.008, shade(top, 0.95));
    panel(t, SHIRT, px - 0.0505, px + 0.0505, 1.2435, 1.281, 0.0085, seam);
    panel(t, SHIRT, px - 0.049, px + 0.049, 1.245, 1.28, 0.0105, top);
    stud(px, 1.259, 0.011);
  }
}

/** A patch on the outer side of the upper sleeve, relative to the arm bone (`side` 1 = the wearer's left). */
export function sleevePatch(look: HumanLook, side: 1 | -1): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const nx = 10, ny = 6, half = 0.62, out = 0.004;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const y = lerp(1.258, 1.356, j / ny), k = (y - 1.24) / 0.14;
    const d = lerp(0.012, -0.012, k), rx = lerp(0.055, 0.049, k) + out, rz = lerp(0.059, 0.056, k) + out;
    const a = lerp(half, -half, i / nx);
    let p: [number, number, number] = [side * (SHOULDER[0] + d + Math.cos(a) * rx), y, side * Math.sin(a) * rz];
    if (look.dad) p = dadBod(side > 0 ? 'armL' : 'armR', ...p);
    pos.push(p[0] - side * SHOULDER[0], p[1] - SHOULDER[1], p[2]);
    uv.push(i / nx, j / ny);
    if (i < nx && j < ny) {
      const q = j * (nx + 1) + i, r = q + nx + 1;
      idx.push(q, q + 1, r + 1, q, r + 1, r);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Move every point through `f`, turning the normals along with the surface. */
function bend(pos: number[], nor: number[], f: (x: number, y: number, z: number) => [number, number, number]): void {
  const e = 1e-3;
  const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 3) {
    p.fromArray(pos, i);
    n.fromArray(nor, i);
    a.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
    b.crossVectors(n, a);
    o.set(...f(p.x, p.y, p.z));
    a.multiplyScalar(e).add(p);
    b.multiplyScalar(e).add(p);
    a.set(...f(a.x, a.y, a.z)).sub(o);
    b.set(...f(b.x, b.y, b.z)).sub(o);
    n.crossVectors(a, b).normalize();
    o.toArray(pos, i);
    if (n.lengthSq() > 0.5) n.toArray(nor, i);
  }
}

type On = (n: Region) => MeshBatch;
type As = (n: Region, kind: number, f: (b: MeshBatch) => void) => void;
const TURN = Math.PI * 2;

/** Everything the street cast wears over or instead of a plain top. */
function dress(l: HumanLook, on: On, as: As, SHIRT: Hoop[]): void {
  const t = on('torso'), top = rgb(l.top), skin = rgb(l.skin), topK = l.topFabric ?? 1;
  const dot = (b: MeshBatch, x: number, y: number, out: number, c: RGB, r = 0.0062) => b.ball(...onBody(SHIRT, x, y, out), r, r, 0.0028, c, 10, 5);
  if (l.tunic) {
    as('skirt', topK, (b) => body(b, [[0.716, 0.18, 0.13, 0], [0.718, 0.204, 0.152, 0], [0.8, 0.196, 0.145, 0], [0.9, 0.187, 0.137, 0], [0.98, 0.176, 0.129, 0], [1.04, 0.164, 0.118, 0.002], [1.07, 0.14, 0.1, 0.002]], top, 0, 28));
    panel(t, SHIRT, -0.009, 0.009, 1.2, 1.4, 0.003, shade(top, 0.88));
  }
  if (l.neck === 'collar') as('torso', topK, (b) => openCollar(b, SHIRT, rgb(l.collar ?? l.top), skin));
  if (l.neck === 'polo') {
    panel(t, SHIRT, -0.014, 0.014, 1.27, 1.4, 0.004, l.collar === undefined ? shade(top, 0.92) : rgb(l.collar));
    openCollar(t, SHIRT, l.collar === undefined ? shade(top, 1.12) : rgb(l.collar), skin);
    for (const y of [1.3, 1.345]) dot(t, 0, y, 0.005, shade(top, 0.6), 0.005);
  }
  if (l.neck === 'vest') {
    // Shirt and collar in the V of a buttoned sweater vest with ribbed edges.
    const shirt = rgb(l.sleeve!), rib = shade(top, 0.8);
    drape(t, SHIRT, [[-0.001, 1.19], [0.001, 1.19], [0.078, 1.445], [-0.078, 1.445]], 0.005, rib);
    drape(t, SHIRT, [[-0.001, 1.212], [0.001, 1.212], [0.066, 1.446], [-0.066, 1.446]], 0.0065, shirt);
    openCollar(t, SHIRT, shirt, skin, 0.013);
    panel(t, SHIRT, -0.013, 0.013, 0.985, 1.195, 0.004, rib);
    for (const y of [1.01, 1.06, 1.11, 1.16]) dot(t, 0, y, 0.005, rgb(0x4a3a2c));
    for (const s of [-1, 1]) panel(t, SHIRT, s * 0.09 - 0.04, s * 0.09 + 0.04, 1.075, 1.085, 0.003, rib);
  }
  if (l.over !== undefined) {
    const c = rgb(l.over), rib = shade(c, 0.84), k = l.overFabric ?? 1, hem = l.overHem ?? 0.98, gap = 0.4;
    as('torso', k, (b) => {
      wrap(b, SHIRT, gap, TURN - gap, Math.max(0.972, hem), 1.444, 0.012, c);
      for (const s of [-1, 1]) wrap(b, SHIRT, s > 0 ? gap - 0.03 : -gap - 0.07, s > 0 ? gap + 0.07 : -gap + 0.03, Math.max(0.972, hem), 1.43, 0.0145, rib);
      if (hem >= 0.97) wrap(b, SHIRT, gap - 0.03, TURN - gap + 0.03, hem - 0.012, hem + 0.024, 0.016, rib);
    });
    if (hem < 0.97) as('skirt', k, (b) => {
      wrap(b, SKIRT, gap, TURN - gap, hem, 1.0, 0.017, c);
      wrap(b, SKIRT, gap - 0.03, TURN - gap + 0.03, hem - 0.004, hem + 0.03, 0.02, rib);
      for (const s of [-1, 1]) {
        wrap(b, SKIRT, s > 0 ? gap - 0.03 : -gap - 0.07, s > 0 ? gap + 0.07 : -gap + 0.03, hem, 1.0, 0.0195, rib);
        const m = s * 0.9;
        wrap(b, SKIRT, m - 0.3, m + 0.3, hem + 0.045, Math.min(0.985, hem + 0.14), 0.0205, shade(c, 0.93));
      }
    });
    if (l.overButtons) for (const y of [1.0, 1.07, 1.14, 1.21, 1.28]) dot(t, 0.085, y, 0.016, shade(c, 0.6), 0.0075);
  }
  if (l.hood !== undefined) {
    const c = rgb(l.hood);
    wrap(t, [[1.395, 0.13, 0.1, -0.008], [1.42, 0.128, 0.098, -0.014], [1.45, 0.108, 0.09, -0.018], [1.485, 0.088, 0.078, -0.016]], 0.55, TURN - 0.55, 1.395, 1.485, 0.004, c);
    t.ball(0, 1.405, -0.105, 0.105, 0.062, 0.042, c, 16, 8);
    t.ball(0, 1.45, -0.088, 0.078, 0.032, 0.032, shade(c, 0.82), 14, 7);
    for (const s of [-1, 1]) {
      const line = [1.42, 1.36, 1.29, 1.22].map((y, i) => onBody(SHIRT, s * (0.066 - i * 0.003), y, 0.009));
      for (let i = 0; i < 3; i++) t.tube(line[i], line[i + 1], 0.003, 0.003, 5, shade(c, 1.15));
    }
  }
  if (l.jacket) {
    const dark = rgb(0x1d1e22), grey = rgb(0xa9adb1);
    if (l.jacket === 'touring') {
      wrap(t, SHIRT, 0, TURN, 1.302, 1.446, 0.005, dark);
      wrap(t, SHIRT, 0, TURN, 1.295, 1.303, 0.0065, grey);
      drape(t, SHIRT, [[-0.001, 1.35], [0.001, 1.35], [0.036, 1.456], [-0.036, 1.456]], 0.0085, rgb(0xe9e8e4));
      const pocket = [onBody(SHIRT, 0.06, 1.3, 0.004), onBody(SHIRT, 0.06, 1.22, 0.004)];
      t.tube(pocket[0], pocket[1], 0.003, 0.003, 5, dark);
    } else {
      // Black below the chest in front, green all the way down behind.
      wrap(t, SHIRT, -1.5, 1.5, 0.975, 1.13, 0.005, dark);
      wrap(t, SHIRT, -1.5, 1.5, 1.126, 1.143, 0.007, grey);
      for (const s of [-1, 1]) for (const front of [true, false]) {
        const line = [[0.075, 1.436], [0.115, 1.4], [0.15, 1.34], [0.163, 1.28]].map(([x, y]) => onBody(SHIRT, s * x, y, 0.004, front));
        for (let i = 0; i < 3; i++) t.tube(line[i], line[i + 1], 0.0055, 0.0055, 5, grey);
      }
      for (const [y0, y1, c] of [[1.3, 1.318, rgb(0xf2f1ec)], [1.318, 1.336, rgb(0xcf1b22)]] as Array<[number, number, RGB]>) panel(t, SHIRT, -0.115, -0.063, y0, y1, 0.004, c);
      for (const s of [-1, 1]) t.tube(onBody(SHIRT, s * 0.1, 1.1, 0.008), onBody(SHIRT, s * 0.115, 1.02, 0.008), 0.0035, 0.0035, 5, rgb(0x49d05e));
    }
    wrap(t, SHIRT, 0, TURN, 0.968, 1.006, 0.008, dark);
    wrap(t, [[1.42, 0.074, 0.068, 0.002], [1.482, 0.064, 0.064, 0]], 0.5, TURN - 0.5, 1.42, 1.482, 0.004, dark);
    panel(t, SHIRT, -0.005, 0.005, 0.985, l.jacket === 'touring' ? 1.35 : 1.43, 0.0085, shade(grey, 0.4));
  }
  if (l.sling !== undefined) {
    // From the left shoulder across to a small bag behind the right hip.
    const c = rgb(l.sling);
    overShoulder(t, SHIRT, (u, front) => lerp(front ? -0.155 : -0.105, 0.088, u), 0.0125, 1.02, 1.08, () => 0.0125, c);
    pack(t, SHIRT, 0.965, 1.11, 0.062, 0.06, () => 0.012, c, 10, -0.1);
    pack(t, SHIRT, 0.975, 1.055, 0.048, 0.012, () => 0.066, shade(c, 1.35), 6, -0.1);
  }
  if (l.pouch) wrap(on('skirt'), SKIRT, -1.95, -1.15, 0.83, 0.955, 0.045, rgb(0x23241f));
  if (l.scarf) as('torso', l.scarfFabric ?? 1, (b) => {
    const c = shade(rgb(l.headColor), 0.95);
    drape(b, SHIRT, [[0.001, 1.2], [-0.001, 1.2], [-0.15, 1.41], [0.15, 1.41]], l.over !== undefined ? 0.022 : 0.01, c, false);
    if (l.scarf === 'draped') {
      drape(b, SHIRT, [[0.012, 1.1], [0.082, 1.09], [0.06, 1.39], [-0.025, 1.39]], 0.02, c);
      drape(b, SHIRT, [[0.034, 1.095], [0.05, 1.093], [0.034, 1.39], [0.016, 1.39]], 0.0235, shade(c, 0.9));
    }
  });
  if (l.apron !== undefined) {
    const c = rgb(l.apron), dark = shade(c, 0.8), hem = l.apronHem ?? 0.6;
    as('skirt', topK, (b) => wrap(b, SKIRT, 0, TURN, 0.895, 1.0, 0.008, top)); // the shirt hangs out behind
    const s = on('skirt');
    wrap(s, SKIRT, -1.5, 1.5, hem, 0.99, 0.017, c);
    wrap(s, SKIRT, -0.75, 0.75, lerp(hem, 0.99, 0.28), lerp(hem, 0.99, 0.72), 0.0195, shade(c, 0.94));
    wrap(s, SKIRT, -0.75, 0.75, lerp(hem, 0.99, 0.7), lerp(hem, 0.99, 0.73), 0.021, dark);
    wrap(s, SKIRT, 0, TURN, 0.97, 0.994, 0.021, dark);
    // Bow behind, its ends hanging.
    for (const q of [-1, 1]) {
      s.ball(q * 0.03, 0.984, -0.146, 0.03, 0.015, 0.009, dark, 10, 6);
      s.tube([q * 0.006, 0.98, -0.148], [q * 0.024, 0.83, -0.16], 0.006, 0.0075, 5, dark);
    }
    if (l.waistTowel) as('skirt', 13, (b) => wrap(b, SKIRT, -1.0, -0.62, 0.72, 0.99, 0.027, rgb(l.towel ?? 0xe3dacb)));
  }
}

function hairdo(h: MeshBatch, style: NonNullable<HumanLook['hairdo']>, hair: RGB): void {
  const dark = shade(hair, 0.85);
  if (style === 'bob' || style === 'shoulder') {
    const low = style === 'shoulder' ? 0.075 : 0; // how much further down it falls
    h.ball(0, 1.6 - low * 0.6, -0.034, 0.096, 0.112 + low * 0.7, 0.085, hair, 16, 10);
    for (const s of [-1, 1]) {
      h.ball(s * 0.079, 1.597 - low * 0.7, 0.012, 0.022, 0.09 + low * 0.7, 0.046, hair, 10, 8);
      h.ball(s * 0.043, 1.688, 0.046, 0.044, 0.026, 0.044, hair, 12, 7); // parted in the middle
      h.ball(s * 0.071, 1.655, 0.052, 0.016, 0.042, 0.026, hair, 9, 7);
      for (let i = 0; i < 3; i++) h.ball(s * (0.03 + i * 0.027), 1.535 - low * 1.35, -0.075 + i * 0.03, 0.026, 0.045, 0.026, i % 2 ? dark : hair, 8, 6);
    }
  } else if (style === 'ponytail') {
    for (const s of [-1, 1]) h.ball(s * 0.08, 1.585, 0.05, 0.005, 0.045, 0.006, hair, 6, 6);
    h.ball(0, 1.662, -0.108, 0.026, 0.026, 0.018, dark, 10, 6);
    const line: Array<[number, number, number]> = [[0, 1.664, -0.115], [0, 1.635, -0.15], [0, 1.57, -0.165], [0, 1.49, -0.158], [0, 1.425, -0.148], [0.004, 1.385, -0.146]];
    const w = [0.02, 0.033, 0.036, 0.03, 0.02, 0.004];
    for (let i = 0; i < 5; i++) h.tube(line[i], line[i + 1], w[i], w[i + 1], 10, hair);
  } else {
    const r = seededRandom(style === 'curly' ? 7 : 3), n = style === 'curly' ? 34 : 15;
    for (let i = 0; i < n; i++) {
      const a = r() * TURN, up = 0.15 + r() * 0.85, e = Math.sqrt(1 - up * up);
      const z = Math.cos(a) * e;
      if (z > 0.5 && up < 0.6) continue; // keep the face clear
      const size = style === 'curly' ? 0.027 : 0.024;
      h.ball(Math.sin(a) * e * 0.088, 1.628 + up * 0.098, -0.012 + z * 0.096, size, size * 0.8, size, shade(hair, 0.85 + r() * 0.3), 8, 6);
    }
    if (style === 'curly') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) h.ball(s * 0.082, 1.665 - i * 0.026, 0.012 - i * 0.018, 0.02, 0.022, 0.024, shade(hair, 0.9 + r() * 0.2), 8, 6);
  }
}

function glasses(h: MeshBatch): void {
  const c = rgb(0x4a3b2e), z = 0.1125;
  for (const s of [-1, 1]) {
    const p = (i: number): [number, number, number] => [s * 0.031 + Math.cos((i / 12) * TURN) * 0.0205, 1.63 + Math.sin((i / 12) * TURN) * 0.0165, z - 0.004 * Math.abs(Math.cos((i / 12) * TURN))];
    for (let i = 0; i < 12; i++) h.tube(p(i), p(i + 1), 0.0016, 0.0016, 4, c);
    h.tube([s * 0.0515, 1.633, z - 0.004], [s * 0.082, 1.632, 0.005], 0.0016, 0.0016, 4, c);
  }
  h.tube([-0.0105, 1.633, z + 0.002], [0.0105, 1.633, z + 0.002], 0.0017, 0.0017, 4, c);
}

function buildGeometry(l: HumanLook): THREE.BufferGeometry {
  const round = l.dad || l.vest || l.camo || l.army || l.uniform || l.plain ? 28 : 14; // smoother under things laid on it
  const shirt = l.dad ? SHIRT_FINE : SHIRT, vestCut = l.dad ? VEST_FINE : VEST;
  const parts = new Map<Region, MeshBatch>();
  const on = (n: Region) => {
    let b = parts.get(n);
    if (!b) parts.set(n, (b = new MeshBatch()));
    return b;
  };
  /** Build part of a region as one kind of surface (fabric pattern, hair, ...). */
  const marks = new Map<MeshBatch, Array<[number, number, number]>>();
  const as = (n: Region, kind: number, f: (b: MeshBatch) => void) => {
    const b = on(n), from = b.vertexCount;
    f(b);
    if (!marks.has(b)) marks.set(b, []);
    marks.get(b)!.push([from, b.vertexCount, kind]);
  };
  const topK = l.topFabric ?? 1, botK = l.bottomFabric ?? 1, overK = l.overFabric ?? 1;
  const skin = rgb(l.skin);
  const top = rgb(l.top);
  const pants = rgb(l.bottom);
  const shoes = rgb(l.shoes);
  const vest = rgb(l.vest ?? 0xf26a16);
  const silver = rgb(l.reflective ? 0xf7ffbe : 0xdfe4e6);
  const ink = rgb(0x1b0f12);

  // Pelvis, torso.
  body(on('torso'), [[0.8, 0.02, 0.02, 0], [0.81, 0.13, 0.1, 0], [0.9, 0.165, 0.118, -0.005], [1.02, 0.15, 0.105, 0], [1.08, 0.12, 0.08, 0]], pants);
  if (l.plain) as('torso', topK, (b) => body(b, shirt, top, 0, round));
  else body(on('torso'), shirt, top, 0, round);
  if (l.vest) {
    const v = on('torso');
    body(v, [[0.982, 0.158, 0.114, 0, shade(vest, 0.6)], ...vestCut.map(([y, rx, rz, z]): Hoop => [y, rx, rz, z, y > 1.0755 && y < 1.1255 ? silver : vest])], vest, 0, round);
    // Reflective braces over front and back, the zip, and a whistle on its cord:
    // all laid on the curve of the vest.
    const sw = l.reflective ? 0.0275 : 0.0175;
    for (const front of [true, false]) for (const x of front ? [-0.1, 0.1] : [-0.134, 0.134]) panel( // clear of the lettering behind
      v, vestCut, x - sw, x + sw, 1.12, 1.425, 0.004, silver, front);
    panel(v, vestCut, -0.006, 0.006, 0.99, 1.43, 0.004, rgb(0x2b2b2b));
    const [wx, wy, wz] = onBody(vestCut, 0.03, 1.2, 0.008);
    v.box(wx, wy, wz, 0.026, 0.04, 0.016, rgb(0xd9b13a), 0.15);
    const cord = [1.44, 1.38, 1.3, 1.22].map((y, i) => onBody(vestCut, 0.05 - i * 0.006, y, 0.005));
    for (let i = 0; i < 3; i++) v.tube(cord[i], cord[i + 1], 0.0022, 0.0022, 4, rgb(0x2b2b2b));
  }
  // Under the vest, the T-shirt hangs out over the shorts.
  if (l.vest && l.shorts) as('skirt', 1, (b) => body(b, [[0.888, 0.17, 0.12, -0.002], [0.889, 0.208, 0.152, -0.002], [0.93, 0.205, 0.15, -0.002], [0.97, 0.2, 0.152, 0.004], [1.01, 0.19, 0.15, 0.022], [1.05, 0.16, 0.12, 0.02]], top, 0, 28));
  // Shirt details: collar, a hem over the trousers, a belt, buttons down the front.
  const shirtRnd = seededRandom((l.top * 31 + l.bottom) >>> 0);
  if (l.head !== 'hijab' && l.neck !== 'vest') body(on('torso'), [[1.418, 0.064, 0.06, 0.004], [1.432, 0.068, 0.064, 0.004], [1.458, 0.064, 0.06, 0.002], [1.46, 0.055, 0.052, 0.002]], shade(top, 1.06));
  if (!l.skirt && !l.tunic) {
    body(on('torso'), [[0.968, 0.163, 0.119, 0], [0.975, 0.169, 0.125, 0], [1.0, 0.166, 0.122, 0], [1.006, 0.16, 0.116, 0]], shade(top, 0.92));
    if (!l.vest && (l.army || l.belt || l.uniform === 'dushub' || (!l.uniform && !l.plain && shirtRnd() < 0.45))) {
      body(on('torso'), [[0.94, 0.167, 0.122, 0], [0.945, 0.171, 0.126, 0], [0.965, 0.171, 0.126, 0], [0.97, 0.166, 0.121, 0]], rgb(0x2a1d14));
      panel(on('torso'), [[0.94, 0.171, 0.126, 0], [0.97, 0.171, 0.126, 0]], -0.019, 0.019, 0.942, 0.968, 0.004, rgb(0xb9b2a0));
    }
  }
  if (!l.vest && !l.print && !l.army && !l.uniform && !l.plain && l.head !== 'hijab' && shirtRnd() < 0.4) {
    for (const y of [1.12, 1.2, 1.28, 1.36]) panel(on('torso'), shirt, -0.0055, 0.0055, y - 0.0055, y + 0.0055, 0.003, shade(top, 0.62));
  }
  if (l.camo) fatigues(on('torso'), top, ink, shirt);
  if (l.uniform) serviceShirt(on('torso'), l, shirt);
  if (l.army) fatigues(on('torso'), top, top, shirt, true);
  if (l.plain) dress(l, on, as, shirt);
  // Neck and head.
  const h = on('head');
  h.tube([0, 1.42, 0], [0, 1.53, 0.008], 0.05, 0.048, 10, skin);
  h.ball(0, 1.615, 0.012, 0.079, 0.108, 0.094, skin, 16, 12);
  const jaw = l.dad ? mix(skin, rgb(l.hair), 0.3) : skin; // stubble
  h.ball(0, 1.555, 0.045, 0.05, 0.05, 0.05, jaw, l.dad ? 16 : 10, l.dad ? 10 : 7);
  h.ball(0, 1.605, 0.108, 0.013, 0.022, 0.016, shade(skin, 0.94), 7, 5);
  const rnd = seededRandom((l.skin ^ (l.top << 3) ^ (l.hair << 7) ^ Math.round(l.scale * 1e4)) >>> 0);
  // Face: nose bridge and nostrils, chin, lips.
  h.ball(0, 1.622, 0.1, 0.008, 0.014, 0.009, skin, 6, 5);
  for (const s of [-1, 1]) h.ball(s * 0.0075, 1.594, 0.111, 0.0042, 0.003, 0.003, shade(skin, 0.45), 5, 3);
  h.ball(0, 1.537, 0.083, 0.023, 0.018, 0.017, jaw, 8, 6);
  const lips = mix(skin, rgb(l.slim ? 0xa8433f : 0x8f4440), l.slim ? 0.5 : 0.32);
  h.ball(0, 1.5735, 0.0985, 0.021, 0.0055, 0.008, lips, 9, 4);
  h.ball(0, 1.565, 0.097, 0.018, 0.0068, 0.009, shade(lips, 1.06), 9, 4);
  for (const s of [-1, 1]) {
    // Eye: white, brown iris, pupil, and an upper lid so nobody stares.
    h.ball(s * 0.03, 1.632, 0.092, 0.013, 0.009, 0.008, rgb(0xeeeae2), 7, 5);
    h.ball(s * 0.03, 1.631, 0.0985, 0.0068, 0.0068, 0.0035, rgb(l.eyes ?? 0x3b2414), 7, 4);
    h.ball(s * 0.03, 1.631, 0.1012, 0.0033, 0.0033, 0.0015, rgb(0x0b0806), 5, 3);
    h.ball(s * 0.03, 1.6375, 0.0935, 0.0145, 0.0065, 0.0098, shade(skin, 0.96), 8, 4);
    h.box(s * 0.031, 1.653, 0.098, 0.028, l.slim || l.child ? 0.0032 : 0.006, 0.008, rgb(l.hair));
    if (l.head !== 'hijab' && l.head !== 'helmet' && l.head !== 'open') h.ball(s * 0.08, 1.61, 0.0, 0.012, 0.024, 0.016, skin, 6, 5);
  }
  const hair = rgb(l.hair);
  const hc = rgb(l.headColor);
  if (l.head === 'hair' || l.head === 'cap' || l.head === 'long' || l.head === 'peci' || l.head === 'pet') {
    h.ball(0, 1.638, -0.008, 0.087, 0.105, 0.098, hair, 16, 7, 0, 1.35);
    h.ball(0, 1.615, -0.03, 0.083, 0.095, 0.078, hair, 12, 8);
    // Sideburns, and (bareheaded) a fringe at the hairline and uneven volume on top.
    for (const s of [-1, 1]) h.ball(s * 0.0745, 1.637, 0.03, 0.006, 0.026, 0.013, hair, 7, 6);
    if (l.head !== 'cap' && l.head !== 'peci' && l.head !== 'pet') {
      const side = l.plain || rnd() < 0.5 ? -1 : 1;
      if (!l.plain) h.ball(side * 0.02, 1.69, 0.066, 0.068, 0.024, 0.036, hair, 10, 6);
      // Tufts brushed to one side along the hairline.
      else if (!l.hairdo || l.hairdo === 'tousled') for (let i = 0; i < 7; i++) {
        const a = (i / 6 - 0.5) * 1.9;
        h.ball(Math.sin(a) * 0.068, 1.692 - 0.012 * Math.abs(a), 0.012 + Math.cos(a) * 0.062, 0.021, 0.019, 0.022, shade(hair, 0.9 + (i % 3) * 0.1), 8, 6);
      }
      for (let i = 0; i < 5; i++) {
        const a = rnd() * Math.PI * 2;
        h.ball(Math.cos(a) * 0.04, 1.688 + rnd() * 0.008, -0.012 + Math.sin(a) * 0.045, 0.036, 0.016, 0.036, shade(hair, 0.9 + rnd() * 0.2), 8, 5);
      }
    }
  }
  if (l.head === 'hair' && l.hairdo) as('head', 2, (b) => hairdo(b, l.hairdo!, hair));
  if (l.head === 'open') openHelmet(h, hc, (f) => as('head', 9, f));
  if (l.glasses) glasses(h);
  if (l.beard) as('head', 2, (b) => {
    const grey = shade(hair, l.beard === 'full' ? 1.12 : 0.95);
    for (const s of [-1, 1]) b.ball(s * 0.014, 1.5835, 0.1015, 0.0165, 0.0058, 0.0065, grey, 8, 5);
    b.ball(0, 1.54, 0.088, l.beard === 'full' ? 0.031 : 0.017, 0.019, 0.017, grey, 10, 6);
    if (l.beard === 'full') for (const s of [-1, 1]) {
      b.ball(s * 0.034, 1.55, 0.072, 0.022, 0.023, 0.02, grey, 9, 6);
      b.ball(s * 0.063, 1.58, 0.036, 0.0105, 0.04, 0.026, grey, 10, 7);
    }
  });
  if (l.head === 'long') {
    h.ball(0, 1.53, -0.05, 0.085, 0.15, 0.06, hair, 12, 8);
    for (const s of [-1, 1]) h.ball(s * 0.08, 1.56, -0.005, 0.022, 0.085, 0.04, hair, 8, 6); // strands beside the face
  }
  if (l.head === 'cap') {
    h.ball(0, 1.655, 0, 0.096, 0.09, 0.106, hc, 16, 6, 0, Math.PI / 2);
    body(h, [[1.652, 0.097, 0.107, 0], [1.668, 0.097, 0.107, 0]], shade(hc, 0.75));
    visor(h, 1.664, 0.0955, 0.1055, 0.074, 0.2, 1.05, shade(hc, 0.8));
  }
  if (l.head === 'pet') peakedCap(h, hc);
  if (l.head === 'peci') as('head', 1, () => {
    // Brimless prayer cap: a short soft cylinder with a stitched band, worn level.
    body(h, [[1.664, 0.09, 0.102, -0.006], [1.666, 0.0955, 0.1075, -0.006], [1.7, 0.0965, 0.108, -0.007], [1.738, 0.093, 0.104, -0.008], [1.752, 0.086, 0.097, -0.008], [1.759, 0.07, 0.08, -0.008], [1.763, 0.004, 0.004, -0.008]], hc, 0, 28);
    body(h, [[1.664, 0.0965, 0.1085, -0.006], [1.666, 0.0985, 0.1105, -0.006], [1.684, 0.0987, 0.1107, -0.0065], [1.686, 0.0965, 0.108, -0.0065]], shade(hc, 0.72), 0, 28);
  });
  if (l.head === 'helmet') {
    h.ball(0, 1.64, -0.005, 0.128, 0.135, 0.14, hc, 18, 9, 0, 1.75);
    h.ball(0, 1.6, -0.03, 0.124, 0.115, 0.115, hc, 14, 9);
    // Visor glass, curved round the shell.
    const glass = (y: number, k: number) => Array.from({ length: 13 }, (_, i): [number, number, number] => {
      const a = (i / 12 - 0.5) * 2.1, e = Math.sqrt(1 - ((y - 1.64) / 0.135) ** 2) * k;
      return [Math.sin(a) * 0.128 * e, y, -0.005 + Math.cos(a) * 0.14 * e];
    });
    h.loft([glass(1.6, 0.97), glass(1.601, 1.045), glass(1.62, 1.05), glass(1.64, 1.05), glass(1.66, 1.045), glass(1.679, 1.035), glass(1.68, 0.97)], rgb(0x22303a), false);
  }
  if (l.head === 'hijab' && l.plain) as('head', l.scarfFabric ?? 1, (b) => {
    b.ball(0, 1.625, -0.012, 0.098, 0.122, 0.104, hc, 20, 10, 0, 1.45);
    b.ball(0, 1.59, -0.03, 0.095, 0.12, 0.09, hc, 18, 9);
    // Wound round the neck in soft folds, its lower edge on the chest.
    const rows: Hoop[] = [[1.352, 0.13, 0.112, 0.004], [1.354, 0.145, 0.133, 0.006], [1.385, 0.15, 0.128, 0.004], [1.415, 0.142, 0.116, 0.002], [1.44, 0.122, 0.104, 0.002], [1.465, 0.1, 0.098, 0.004], [1.49, 0.085, 0.094, 0.006], [1.515, 0.074, 0.084, 0.008], [1.535, 0.06, 0.07, 0.01]];
    b.loft(rows.map(([y, rx, rz, z]) => Array.from({ length: 32 }, (_, i): [number, number, number] => {
      const t = (i / 32) * Math.PI * 2, f = 1 + 0.035 * Math.sin(t * 3 + y * 95);
      return [Math.cos(t) * rx * f, y, z - Math.sin(t) * rz * f];
    })), shade(hc, 0.95));
  });
  if (l.head === 'hijab' && !l.plain) {
    h.ball(0, 1.625, -0.012, 0.098, 0.122, 0.104, hc, 16, 9, 0, 1.45);
    h.ball(0, 1.59, -0.03, 0.095, 0.12, 0.09, hc, 14, 9);
    body(h, [[1.318, 0.18, 0.116, 0.004], [1.32, 0.2, 0.134, 0.005], [1.345, 0.2, 0.133, 0.004], [1.385, 0.197, 0.121, 0.001], [1.418, 0.18, 0.108, -0.002], [1.447, 0.128, 0.094, 0], [1.475, 0.09, 0.088, 0.004], [1.5, 0.075, 0.085, 0.006], [1.53, 0.06, 0.07, 0.01]], shade(hc, 0.96), 0, 24); // over the shoulders and chest
  }
  if (l.towel !== undefined) {
    // Soft folds along its length.
    const towel = rgb(l.towel);
    as('torso', 13, (b) => overShoulder(b, shirt, () => 0.108 * (l.towelSide ?? 1), 0.042, 1.2, 1.27, (u, t) => 0.011 + 0.0035 * Math.sin(u * 7 + t * 1.5), towel));
  }
  // Limbs: each a single sleeve or trouser leg running through its joints.
  for (const [s, L] of [[1, 'L'], [-1, 'R']] as const) {
    const x = s * SHOULDER[0];
    const arm = on(`arm${L}`);
    const long = l.sleeves !== 'short';
    const cloth = l.over !== undefined ? rgb(l.over) : l.sleeve !== undefined ? rgb(l.sleeve) : top;
    const armK = l.over !== undefined ? overK : l.sleeve !== undefined ? 1 : topK;
    const sleeve = long ? cloth : skin;
    const k = long ? 1.14 : 1;
    const hand = l.gloves !== undefined ? rgb(l.gloves) : skin;
    const rolled = l.sleeves === 'rolled';
    const lower: Ring[] = ([
      [0.888, 0.02, 0.026 * k, 0.029 * k], [0.94, 0.02, 0.029 * k, 0.032 * k], [1.02, 0.02, 0.036 * k, 0.038 * k], [1.08, 0.02, 0.0385 * k, 0.04 * k], [1.11, 0.02, 0.038 * k, 0.039 * k],
      [1.14, 0.019, 0.038 * k, 0.039 * k], [1.17, 0.017, 0.039 * k, 0.041 * k], [1.21, 0.014, 0.042 * k, 0.044 * k], [1.244, 0.012, 0.044 * k, 0.046 * k],
    ].map(([y, d, rx, rz]) => [y, x + s * d, 0, rx, rz, sleeve] as Ring));
    const upper: Ring[] = ([
      [1.238, 0.012, 0.045, 0.047], [1.24, 0.012, 0.055, 0.059], [1.29, 0.007, 0.052, 0.057], [1.34, -0.002, 0.051, 0.057], [1.38, -0.012, 0.049, 0.056], [1.41, -0.028, 0.044, 0.052], [1.434, -0.05, 0.034, 0.043], [1.45, -0.075, 0.018, 0.026], [1.455, -0.085, 0.003, 0.005],
    ].map(([y, d, rx, rz]) => [y, x + s * d, 0, rx, rz, l.jacket === 'ojek' ? rgb(0x1d1e22) : cloth] as Ring));
    if (!l.plain) {
      limb(arm, lower);
      limb(arm, upper);
    } else if (rolled) {
      // Pushed up over the forearm, a cuff at the end.
      limb(arm, lower.filter((q) => q[0] < 1.03).map(([y, cx, z, rx, rz]) => [y, cx, z, rx / k, rz / k, skin] as Ring));
      as(`arm${L}`, armK, (b) => {
        limb(b, [[0.998, x + s * 0.02, 0, 0.03, 0.032, cloth], [1, x + s * 0.02, 0, 0.044, 0.047, cloth], ...lower.filter((q) => q[0] > 1.03)]);
        limb(b, [[0.99, x + s * 0.02, 0, 0.034, 0.036, shade(cloth, 0.8)], [0.991, x + s * 0.02, 0, 0.0455, 0.0485, shade(cloth, 0.8)], [1.02, x + s * 0.02, 0, 0.0455, 0.0485, shade(cloth, 0.8)], [1.021, x + s * 0.02, 0, 0.04, 0.042, shade(cloth, 0.8)]]);
        limb(b, upper);
      });
    } else {
      as(`arm${L}`, long ? armK : 0, (b) => limb(b, lower));
      as(`arm${L}`, armK, (b) => limb(b, upper));
      if (long && !l.jacket) as(`arm${L}`, armK, (b) => limb(b, [[0.886, x + s * 0.0205, 0, 0.026, 0.029, shade(cloth, 0.86)], [0.888, x + s * 0.0205, 0, 0.0315, 0.0348, shade(cloth, 0.86)], [0.925, x + s * 0.0205, 0, 0.0342, 0.0378, shade(cloth, 0.86)], [0.926, x + s * 0.0205, 0, 0.03, 0.033, shade(cloth, 0.86)]]));
    }
    if (l.jacket) as(`arm${L}`, 1, (b) => {
      const dark = rgb(0x1d1e22), grey = rgb(0xa9adb1);
      const ring = (y0: number, y1: number, rx: number, rz: number, d: number, c: RGB) => limb(b, [[y0, x + s * d, 0, rx - 0.008, rz - 0.008, c], [y0 + 0.001, x + s * d, 0, rx, rz, c], [y1 - 0.001, x + s * d, 0, rx, rz, c], [y1, x + s * d, 0, rx - 0.008, rz - 0.008, c]]);
      ring(0.886, 0.92, 0.0335, 0.037, 0.0205, dark);
      if (l.jacket === 'touring') {
        limb(b, [[1.305, x, 0, 0.045, 0.05, dark], ...upper.filter((q) => q[0] > 1.3).map(([y, cx, z, rx, rz]) => [y, cx, z, rx + 0.003, rz + 0.003, dark] as Ring)]);
        ring(1.297, 1.307, 0.0565, 0.0615, 0.005, grey);
      } else {
        ring(1.232, 1.241, 0.0575, 0.0615, 0.0125, grey);
        ring(1.0, 1.018, 0.0425, 0.045, 0.02, grey);
      }
    });
    if (l.gloves !== undefined) limb(arm, [[0.872, x + s * 0.02, 0, 0.024, 0.027, hand], [0.874, x + s * 0.02, 0, 0.0325, 0.036, hand], [0.915, x + s * 0.02, 0, 0.0355, 0.039, hand], [0.917, x + s * 0.02, 0, 0.028, 0.031, hand]]);
    if (l.watch !== undefined && s > 0) {
      const y = l.gloves !== undefined ? 0.932 : 0.905, c = rgb(l.watch);
      limb(arm, [[y - 0.01, x + s * 0.02, 0, 0.026, 0.029, c], [y - 0.009, x + s * 0.02, 0, 0.0305, 0.0335, c], [y + 0.009, x + s * 0.02, 0, 0.0315, 0.0345, c], [y + 0.01, x + s * 0.02, 0, 0.026, 0.029, c]]);
      arm.ball(x + s * 0.052, y, 0, 0.005, 0.017, 0.017, shade(c, 0.6), 12, 6);
    }
    // Hand: palm, four fingers curling in toward the thigh, and a thumb.
    arm.ball(x + s * 0.019, 0.868, 0.006, 0.019, 0.036, 0.033, hand, 9, 7);
    for (const zf of [-0.02, -0.007, 0.006, 0.019]) {
      const len = zf === -0.02 ? 0.85 : zf === 0.006 ? 1.06 : 1;
      arm.tube([x + s * 0.02, 0.845, zf], [x + s * 0.014, 0.845 - 0.038 * len, zf + 0.003], 0.0085, 0.0075, 6, hand);
      arm.tube([x + s * 0.014, 0.845 - 0.038 * len, zf + 0.003], [x + s * 0.005, 0.845 - 0.058 * len, zf + 0.006], 0.0075, 0.006, 6, hand);
    }
    arm.tube([x + s * 0.012, 0.875, 0.028], [x + s * 0.005, 0.84, 0.042], 0.0095, 0.0075, 6, hand);
    if (l.flag && s < 0) {
      const at = (y: number): [number, number, number] => [y, 0.0525, 0.0575];
      limbPanel(arm, x + s * 0.004, s, 0.52, [at(1.3), at(1.3225)], 0.004, rgb(0xf4f3ee));
      limbPanel(arm, x + s * 0.004, s, 0.52, [at(1.3225), at(1.345)], 0.004, rgb(0xcf1b22));
    }
    if (l.uniform) {
      // Shoulder strap with its button, following the slope of the shoulder.
      const line: Array<[number, number]> = [[-0.1, 1.46], [-0.057, 1.4535], [-0.018, 1.4375], [0.008, 1.4175]];
      const strap = (w: number, lift: number, c: RGB) => {
        for (let i = 0; i < line.length - 1; i++) {
          const [a, b] = [line[i], line[i + 1]];
          const p = (q: [number, number], z: number, y = 0): [number, number, number] => [x + s * q[0], q[1] + lift + y, z];
          const quad = (m: [number, number, number][]) => (s > 0 ? arm.quad(m[0], m[1], m[2], m[3], c) : arm.quad(m[3], m[2], m[1], m[0], c));
          quad([p(a, -w), p(a, w), p(b, w), p(b, -w)]);
          quad([p(a, w), p(a, w, -0.012), p(b, w, -0.012), p(b, w)]);
          quad([p(b, -w), p(b, -w, -0.012), p(a, -w, -0.012), p(a, -w)]);
        }
      };
      strap(0.0215, 0, shade(top, 0.86));
      strap(0.0195, 0.002, top);
      arm.ball(x - s * 0.07, 1.4585, 0, 0.0055, 0.003, 0.0055, shade(top, 0.75), 8, 4);
      if (!long) limb(arm, [[1.238, 0.012, 0.05, 0.053], [1.239, 0.012, 0.0565, 0.0605], [1.254, 0.0105, 0.056, 0.0603], [1.255, 0.0105, 0.05, 0.055]].map(([y, d, rx, rz]) => [y, x + s * d, 0, rx, rz, shade(top, 0.95)] as Ring));
      else limb(arm, [[0.893, 0.0235, 0.0295, 0.0327], [0.895, 0.0235, 0.0335, 0.0372], [0.935, 0.0235, 0.0352, 0.039], [0.937, 0.0235, 0.031, 0.0345]].map(([y, d, rx, rz]) => [y, x + s * d, 0, rx, rz, shade(top, 0.95)] as Ring));
    }
    if (l.camo) {
      // Shoulder patch, and a button cuff.
      const cx = x - s * 0.001;
      const sleeveAt = (y0: number, y1: number): Array<[number, number, number]> => [[y0, 0.0515, 0.057], [y1, 0.0505, 0.0568]];
      limbPanel(arm, cx, s, 0.56, sleeveAt(1.3, 1.37), 0.003, GOLD);
      limbPanel(arm, cx, s, 0.49, sleeveAt(1.304, 1.366), 0.0045, ink);
      limbPanel(arm, cx, s, 0.1, sleeveAt(1.318, 1.352), 0.006, GOLD);
      limbPanel(arm, cx, s, 0.3, sleeveAt(1.33, 1.341), 0.006, GOLD);
      limb(arm, [[0.893, 0.0235, 0.0262, 0.0292], [0.895, 0.0235, 0.0305, 0.034], [0.93, 0.0235, 0.0325, 0.036], [0.932, 0.0235, 0.029, 0.032]].map(([y, d, rx, rz]) => [y, x + s * d, 0, rx * 1.12, rz * 1.12, ink] as Ring));
    }

    const hx = s * HIP_X;
    if (!l.skirt) {
      as(`leg${L}`, l.plain ? botK : -1, (b) => limb(b, [
        [0.088, 0.012, 0.012, 0], [0.09, 0.05, 0.054, -0.002], [0.18, 0.05, 0.053, -0.004], [0.28, 0.054, 0.058, -0.009], [0.36, 0.056, 0.06, -0.008], [0.42, 0.055, 0.057, -0.001], [0.455, 0.056, 0.057, 0.004],
        [0.49, 0.057, 0.059, 0.005], [0.525, 0.06, 0.062, 0.004], [0.6, 0.067, 0.071, 0.003], [0.7, 0.076, 0.082, 0.001], [0.8, 0.083, 0.092, 0], [0.88, 0.082, 0.097, -0.003], [0.95, 0.066, 0.088, -0.004],
      ].map(([y, rx, rz, z]) => (l.shorts && (l.cargo || y < 0.53) ? [y, hx, z, rx * 0.85, rz * 0.85, skin] : [y, hx * (y > 0.85 ? 0.94 : 1), z, rx, rz, pants]) as Ring).map(([y, cx, z, rx, rz, c]): Ring => (l.wide && y < 0.62 ? [y < 0.1 ? y - 0.03 : y, cx, z, y < 0.0885 ? rx : Math.max(rx, 0.069), y < 0.0885 ? rz : Math.max(rz, 0.074), c] : [y, cx, z, rx, rz, c]))));
    } else limb(on(`leg${L}`), [[0.088, 0.036, 0.04], [0.16, 0.036, 0.04], [0.3, 0.045, 0.05]].map(([y, rx, rz]) => [y, hx, 0, rx, rz, skin] as Ring));
    if (l.shorts && l.cargo) {
      // Loose shorts to the knee, open at the hem, with a big flapped pocket.
      as(`leg${L}`, 1, (b) => {
        const loose: Array<[number, number, number]> = [[0.53, 0.06, 0.064], [0.5, 0.079, 0.085], [0.501, 0.087, 0.093], [0.518, 0.087, 0.093], [0.6, 0.0885, 0.095], [0.7, 0.09, 0.098], [0.8, 0.09, 0.101], [0.88, 0.087, 0.101], [0.95, 0.068, 0.09]];
        limb(b, loose.map(([y, rx, rz]) => [y, hx, -0.002, rx, rz, pants] as Ring), 18);
        limbPanel(b, hx, s, 0.66, [[0.535, 0.0875, 0.0935], [0.6, 0.0885, 0.095], [0.675, 0.0897, 0.0973]], 0.009, shade(pants, 0.96));
        limbPanel(b, hx, s, 0.7, [[0.662, 0.0895, 0.097], [0.702, 0.09, 0.098]], 0.0135, shade(pants, 1.05));
        limbPanel(b, hx, s, 0.05, [[0.54, 0.0875, 0.0935], [0.6, 0.0885, 0.095], [0.66, 0.0895, 0.097]], 0.0115, shade(pants, 0.82));
      });
    } else if ((l.camo || l.army || l.cargo) && !l.skirt) {
      // Cargo pocket with its flap, on the outside of the thigh.
      const lg = on(`leg${L}`);
      limbPanel(lg, hx, s, 0.72, [[0.55, 0.0625, 0.066], [0.6, 0.067, 0.071], [0.68, 0.0745, 0.08]], 0.009, l.cargo ? shade(pants, 1.08) : top);
      limbPanel(lg, hx, s, 0.78, [[0.665, 0.073, 0.0785], [0.7, 0.076, 0.082]], 0.013, l.cargo ? shade(pants, 1.08) : top);
    }

    const foot = on(`foot${L}`);
    if (l.sandals !== undefined) {
      // Bare foot with toes on a flip-flop.
      foot.tube([hx, 0.05, -0.015], [hx, 0.13, 0], 0.04, 0.036, 9, skin);
      foot.ball(hx, 0.04, 0.04, 0.038, 0.034, 0.098, skin, 14, 8);
      for (let i = 0; i < 5; i++) foot.ball(hx - s * (0.026 - i * 0.0125), 0.03, 0.143 - i * 0.0065 - (i === 0 ? 0.004 : 0), i ? 0.0075 : 0.011, 0.0085, 0.014, skin, 7, 5);
      for (const [y0, y1, c] of [[0.003, 0.012, shoes], [0.012, 0.02, mix(shoes, rgb(0xf0efe9), 0.75)]] as Array<[number, number, RGB]>) body(foot, [[y0, 0.03, 0.09, 0.032], [y0 + 0.0005, 0.046, 0.128, 0.032], [y1 - 0.0005, 0.046, 0.128, 0.032], [y1, 0.02, 0.06, 0.032]], c, hx, 18);
      for (const q of [-1, 1]) {
        foot.tube([hx - s * 0.012, 0.045, 0.118], [hx + q * 0.028, 0.066, 0.075], 0.0055, 0.0065, 6, rgb(l.sandals));
        foot.tube([hx + q * 0.028, 0.066, 0.075], [hx + q * 0.041, 0.022, 0.03], 0.0065, 0.006, 6, rgb(l.sandals));
      }
    } else {
      foot.tube([hx, 0.05, -0.012], [hx, 0.12, -0.003], 0.047, l.shorts ? 0.054 : 0.042, l.shorts ? 16 : 9, shoes);
      foot.ball(hx, 0.042, 0.052, 0.045, 0.043, 0.115, shoes, 14, 8);
      if (l.plain || l.laces) {
        // Rounded sole; laces over the instep.
        const c = l.sole !== undefined ? rgb(l.sole) : shade(shoes, 0.45);
        body(foot, [[0.001, 0.03, 0.09, 0.05], [0.0015, 0.045, 0.117, 0.05], [0.024, 0.0475, 0.12, 0.05], [0.0265, 0.043, 0.112, 0.05]], c, hx, 20);
        if (l.laces) for (let i = 0; i < 4; i++) {
          const z = 0.058 + i * 0.017, y = 0.042 + 0.0435 * Math.sqrt(1 - ((z - 0.052) / 0.115) ** 2);
          for (const q of [-1, 1]) foot.tube([hx - q * 0.017, y - 0.003, z - 0.005], [hx + q * 0.017, y - 0.003, z + 0.005], 0.0024, 0.0024, 4, l.sole !== undefined ? rgb(0xe9e7e0) : shade(shoes, 1.7));
        }
      } else {
        foot.box(hx, 0.012, 0.004, 0.08, 0.024, 0.132, shade(shoes, 0.45));
        foot.box(hx, 0.013, 0.098, 0.066, 0.022, 0.056, shade(shoes, 0.45));
      }
    }
  }
  if (l.skirt) as('skirt', l.plain ? botK : -1, (b) => body(b, SKIRT, pants, 0, 28));

  if (l.dad) {
    // A soft second chin under the stubble.
    h.ball(0, 1.517, 0.048, 0.046, 0.026, 0.042, mix(skin, jaw, 0.5), 14, 8);
  }

  // Merge into one geometry, skinned across the joints.
  const pos: number[] = [], nor: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], kind: number[] = [];
  // What each vertex is, for the surface shader: 0 skin, 1 cloth, 2 hair, 3 shoes and small hard bits.
  const like = (c: RGB, ref: RGB) => {
    const k = (c[0] + c[1] + c[2]) / Math.max(1e-3, ref[0] + ref[1] + ref[2]);
    return k > 0.4 && k < 1.25 && Math.abs(c[0] - ref[0] * k) < 0.025 && Math.abs(c[1] - ref[1] * k) < 0.025 && Math.abs(c[2] - ref[2] * k) < 0.025;
  };
  const skinRef = rgb(l.skin), hairRef = rgb(l.hair), shoeRef = rgb(l.shoes);
  for (const [name, b] of parts) {
    const g = b.raw();
    const base = pos.length / 3;
    const marked = marks.get(b) ?? [];
    if (l.dad) bend(g.pos, g.nor, (x, y, z) => dadBod(name, x, y, z));
    for (const v of g.pos) pos.push(v);
    for (const v of g.nor) nor.push(v);
    for (const v of g.col) col.push(v);
    for (let i = 0; i * 3 < g.pos.length; i++) {
      const c: RGB = [g.col[i * 3], g.col[i * 3 + 1], g.col[i * 3 + 2]];
      const head = name === 'head';
      // Patterned cloth is every panel in the shirt colour; the shader paints the pattern (4 flames, 5 army blotches).
      const cloth = (l.camo || l.army) && Math.abs(c[0] - top[0]) < 0.3 * top[0] && Math.abs(c[1] / c[0] - top[1] / top[0]) < 0.01;
      const petCloth = head && l.head === 'pet' && g.pos[i * 3 + 1] > 1.654; // the visor below it keeps its shine
      const set = marked.find(([from, to]) => i >= from && i < to)?.[2] ?? -1;
      kind.push(set >= 0 ? set : petCloth ? 1 : cloth ? (l.army ? 5 : 4) : like(c, skinRef) && !(head && like(c, hairRef)) ? 0 : head && like(c, hairRef) ? 2 : name.startsWith('foot') && like(c, shoeRef) ? 3 : c[0] > 0.85 && c[1] > 0.85 ? 3 : 1);
      const w = weigh(name, g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
      for (let k = 0; k < 4; k++) {
        si.push(w[k] ? ORDER.indexOf(w[k][0]) : 0);
        sw.push(w[k]?.[1] ?? 0);
      }
    }
    for (const i of g.idx) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  g.setIndex(idx);
  return g;
}

/** Wooden stick with a crook handle and a rubber tip: 0.8 m, hanging from the origin. */
function caneGeometry(): THREE.BufferGeometry {
  const b = new MeshBatch(), wood = rgb(0x6b3d20);
  b.tube([0, -0.79, 0], [0, 0, 0], 0.0095, 0.0115, 8, wood);
  b.tube([0, 0, -0.045], [0, 0.006, 0.05], 0.013, 0.013, 8, shade(wood, 1.15));
  b.ball(0, 0.003, 0.052, 0.014, 0.016, 0.014, shade(wood, 1.15), 8, 6);
  b.ball(0, 0, -0.046, 0.013, 0.013, 0.013, shade(wood, 1.15), 8, 6);
  b.tube([0, -0.055, 0], [0, -0.04, 0], 0.0135, 0.0135, 8, rgb(0xb08d3f));
  b.tube([0, -0.8, 0], [0, -0.765, 0], 0.0145, 0.0135, 8, rgb(0x1b1b1c));
  const g = b.build();
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(new Array(b.vertexCount).fill(3), 1));
  return g;
}

const NONE = new THREE.Quaternion();
const FAR = 17; // metres from the camera where the light version takes over

interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number; // positive with the heel up
  toe: number; // bend at the ball, keeping the toes on the ground
  slack: number; // how far this leg is from limiting the hips; 0 while planted
  yaw?: number; // turned away from the body
}
const toChest = new THREE.Matrix4();
const tmp2 = new THREE.Vector3();
const tmp = new THREE.Vector3();
const inv = new THREE.Quaternion();
const aim = new THREE.Quaternion();
/** From the leather of a seat up to the joints of the hips of somebody on it. */
const SEAT_GAP = 0.085;

export class Human {
  readonly group = new THREE.Group();
  pose: HumanPose = 'stand';
  /** In the air after a jump. */
  air = false;
  /** Seat height (m above the feet) while sitting down, otherwise null. */
  sitAt: number | null = null;
  /** Held like this, joint by joint: in a barber's chair, sitting down in it or getting up (sim/BarberChair). */
  poise: Poise | null = null;
  private poised: Poise | null = null;
  private heldW = 0;
  /** Skip the easing: already held so when first seen. */
  settlePoise(): void {
    this.heldW = 1;
  }
  private lids: THREE.Mesh | null = null;
  private blinkIn = 1.5;
  private sitW = 0;
  private seatY = 0.45;
  /** Skip the easing: already sitting when first seen. */
  settleSit(): void {
    this.sitW = 1;
  }
  /** Leaning back against a tree or a wall (shoulders on it, one sole up behind). */
  leaning = false;
  private leanW = 0;

  /** Skip the easing: already leaning when first seen. */
  settleLean(): void {
    this.leanW = 1;
  }

  /** 1 while the left hand holds a flashlight out; `torchYaw` is how far aside it points. */
  torch = 0;
  torchYaw = 0;
  private torchW = 0;

  /** 1 while a hand is at the mouth with a cigarette: the left, or the right when a flashlight is in that. */
  smoking = 0;
  private smokeW = 0;

  private kickT = 0;
  private static readonly KICK = 0.55;

  /** A quick kick with the right foot (at a bin). */
  kick(): void {
    this.kickT = Human.KICK;
  }
  /** Off their feet (see GetUp): 0 standing, 1 flat on the back, 2 up again; null: not at all. */
  floor: number | null = null;
  private airW = 0;
  private crouch = 0; // knees giving on take-off and landing
  private bones = {} as Record<BoneName, THREE.Bone>;
  private mesh: THREE.SkinnedMesh;
  private model: CastModel | null;
  /** Metres per unit of the skeleton. */
  private size: number;
  /** Joints that turn half as far as the bone they follow, so skin and cloth keep their volume. */
  private halves: Array<[half: THREE.Bone, full: THREE.Bone]> = [];
  private badge: THREE.Mesh | null = null;
  private cane: THREE.Mesh | null = null;
  private phase = Math.random();
  private clock = Math.random() * 10;
  private gait = 0; // 0 standing .. 1 moving
  private shuffle = 0; // stepping on the spot while turning
  private pace = 0;
  private runs = false;
  private run = 0; // 0 walking .. 1 running; nobody stays in between
  private surge = 0; // leaning into a start, back against a stop
  private hipY = STAND;
  private gaze = 0;
  private lastYaw = 0;
  private yawRate = 0;
  private feet: [Foot, Foot] = [{ x: 0, y: 0, z: 0, pitch: 0, toe: 0, slack: 0 }, { x: 0, y: 0, z: 0, pitch: 0, toe: 0, slack: 0 }];
  private arms = { L: [0, 0, 0, 0], R: [0, 0, 0, 0] };
  /** Small lasting differences, so no two people walk in step. */
  private manner = {
    seed: Math.random() * 9, stride: 0.95 + Math.random() * 0.1, sway: 0.8 + Math.random() * 0.5,
    arms: 0.75 + Math.random() * 0.5, tempo: 0.8 + Math.random() * 0.4, posture: (Math.random() - 0.4) * 0.035,
  };
  private poseW: Record<HumanPose, number> = { stand: 1, direct: 0, stop: 0, interact: 0, pick: 0, ride: 0, push: 0, call: 0, surprise: 0, wave: 0 };

  constructor(readonly look: HumanLook, material: THREE.Material, lettering?: THREE.Material, fine = false) {
    const plain = castModel(look.model), model = (this.model = plain && fine ? rigged(plain) : plain);
    this.size = model ? model.unit * (look.vary ?? 1) : look.scale;
    if (model) this.mesh = this.fromModel(model);
    else {
      const list = ORDER.map((n) => {
        const b = new THREE.Bone();
        const r = REST[n];
        const p = r.parent ? REST[r.parent].at : [0, 0, 0];
        b.position.set(r.at[0] - p[0], r.at[1] - p[1], r.at[2] - p[2]);
        if (r.parent) this.bones[r.parent].add(b);
        this.bones[n] = b;
        return b;
      });
      this.mesh = new THREE.SkinnedMesh(buildGeometry(look), material);
      this.mesh.add(this.bones.hips);
      this.mesh.updateMatrixWorld(true);
      this.mesh.bind(new THREE.Skeleton(list));
      this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5);
    }
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    if (look.badge && lettering && !model) {
      // Printed on the curve of the back, cut from the shared sheet of lettering.
      const g = printOn(look, 0, 1.27, 0.29, 0.097, false, 0.006);
      const uv = g.attributes.uv as THREE.BufferAttribute, q = decalUV(look.badge);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(q[0], q[2], uv.getX(i)), lerp(q[1], q[5], uv.getY(i)));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(uv.count * 3).fill(1), 3));
      this.badge = new THREE.Mesh(g, lettering);
      this.bones.chest.add(this.badge);
    }
    if (model) this.group.scale.setScalar(this.size);
    else this.group.scale.set(look.scale * (look.slim ? 0.94 : 1), look.scale, look.scale * (look.slim ? 0.96 : 1));
    if (look.child && !model) this.bones.head.scale.setScalar(1.17);
    if (look.cane) {
      this.cane = new THREE.Mesh(caneGeometry(), material);
      this.cane.castShadow = true;
      this.group.add(this.cane);
      this.manner.posture += 0.05;
      this.manner.stride *= 0.86;
    }
    this.group.add(this.mesh);
  }

  private fromModel(model: CastModel): THREE.SkinnedMesh {
    const list = model.bones.map(({ name, at }) => {
      const bone = new THREE.Bone();
      bone.name = name;
      bone.position.copy(at);
      return bone;
    });
    const mesh = new THREE.SkinnedMesh(model.near, this.look.dye ? dyed(model, this.look.dye) : model.material);
    model.bones.forEach(({ name, parent }, i) => {
      (parent < 0 ? mesh : list[parent]).add(list[i]);
      if (name.endsWith('_h')) this.halves.push([list[i], list[model.bones.findIndex((b) => b.name === name.slice(0, -2))]]);
      this.bones[name as BoneName] = list[i];
    });
    mesh.bind(new THREE.Skeleton(list, model.inverses), new THREE.Matrix4());
    if (!model.sphere) {
      mesh.updateMatrixWorld(true);
      mesh.computeBoundingSphere();
      model.sphere = mesh.boundingSphere!.clone();
      model.sphere.radius *= 1.35;
    }
    mesh.boundingSphere = model.sphere;
    // Far away the same person is drawn with a fifth of the triangles.
    mesh.onBeforeRender = (_r, _s, camera) => {
      const e = mesh.matrixWorld.elements, c = camera.matrixWorld.elements;
      const d = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]);
      if (d > FAR + 1) mesh.geometry = model.far;
      else if (d < FAR) mesh.geometry = model.near;
    };
    return mesh;
  }

  /** Skeleton that carries the pieces laid on a finished model. */
  private laid: THREE.Skeleton | null = null;
  readonly pieces: THREE.Mesh[] = [];

  /** True when this figure is a finished model rather than the drawn one. */
  get modelled(): boolean {
    return !!this.model;
  }

  /** Lettering or a badge on the cloth of a finished model, `w` x `h` around (`u`, `y`) on that side. */
  lay(material: THREE.Material, u: number, y: number, w: number, h: number, side: DecalSide, out = 0.003): void {
    if (this.model) this.pieces.push(this.dressIn(layOn(this.model, u, y, w, h, side, out), material, this.model));
  }

  /** Put on the bag of this person's look; the drawn figure goes without. */
  wearBag(material: THREE.Material): void {
    if (!this.model || !this.look.bag) return;
    this.dressIn(bagFor(this.model, this.look.bag), material, this.model).castShadow = true;
  }

  private dressIn(shape: THREE.BufferGeometry, material: THREE.Material, model: CastModel): THREE.Mesh {
    const m = new THREE.SkinnedMesh(shape, material);
    this.laid ??= new THREE.Skeleton(this.mesh.skeleton.bones, restInverses(model));
    m.bind(this.laid, new THREE.Matrix4());
    m.receiveShadow = true;
    m.frustumCulled = false; // it goes wherever the bones go
    this.group.add(m);
    return m;
  }

  /** Bones draw nothing themselves: spare the renderer the walk through them. Not for who carries things in hand. */
  hideBones(): this {
    let bare = true;
    this.bones.hips.traverse((o) => { bare &&= (o as THREE.Bone).isBone; });
    this.bones.hips.visible = !bare;
    return this;
  }

  takeOff(): void {
    this.crouch = Math.max(this.crouch, 0.55);
  }

  land(impact: number): void {
    this.crouch = Math.max(this.crouch, 0.35 + impact * 0.65);
  }

  /** 0 standing .. 1 fully down on the seat. */
  get seated(): number {
    return this.sitW;
  }

  get chest(): THREE.Object3D {
    return this.bones.chest;
  }

  upperArm(side: 1 | -1): THREE.Object3D {
    return side > 0 ? this.bones.armL : this.bones.armR;
  }

  /** The bone of a thigh, from the hip down to the knee. */
  thigh(side: 1 | -1): THREE.Object3D {
    return side > 0 ? this.bones.legL : this.bones.legR;
  }

  get head(): THREE.Object3D {
    return this.bones.head;
  }

  /** Metres per unit of the skeleton. */
  get unit(): number {
    return this.model ? this.size : 1;
  }

  /** Between the lips, from the head's joint: a little below the tip of the nose, on the skin. */
  mouth(out: THREE.Vector3): THREE.Vector3 {
    const { model } = this, pos = (model?.near ?? this.mesh.geometry).attributes.position, m = 1 / this.unit;
    // The points of a finished model are packed; its skeleton says where they are, seen from the head.
    const rest = model ? model.inverses[model.bones.findIndex((b) => b.name === 'head')] : new THREE.Matrix4().makeTranslation(-REST.head.at[0], -REST.head.at[1], -REST.head.at[2]);
    const face: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(rest);
      if (Math.abs(p.x) < 0.02 * m && p.y > 0 && p.y < 0.2 * m && p.z > 0) face.push(p);
    }
    const nose = face.reduce((a, p) => (p.y > 0.04 * m && p.z > a.z ? p : a), new THREE.Vector3(0, 0.12 * m, 0));
    const y = nose.y - 0.038 * m;
    const skin = Math.max(...face.filter((p) => Math.abs(p.y - y) < 0.012 * m).map((p) => p.z), nose.z - 0.035 * m);
    return out.set(0, y, skin - 0.008 * m);
  }

  get rightHand(): THREE.Object3D {
    return this.bones.foreR;
  }

  get leftHand(): THREE.Object3D {
    return this.bones.foreL;
  }

  /** From the elbow down to the middle of the palm. */
  get palm(): number {
    return this.model?.palm ?? 0.28;
  }

  /** Where the fingers of a hand close, from its elbow: what is held goes through here. */
  grip(side: 1 | -1, out: THREE.Vector3): THREE.Vector3 {
    const m = this.model;
    // The finished models' hands reach lower and turn further in than the drawn ones.
    return m ? out.set(-side * 0.05, -m.palm - 0.068, 0) : out.set(-side * 0.005, -0.29, 0.005);
  }

  /** Carrying something upright in the right hand: the elbow stays bent. */
  carry = false;
  private carryW = 0;
  /** Afloat in deep water, the arms at the surface. */
  swims = false;
  private swimW = 0;
  private stroke = 0;

  private load: THREE.Mesh | null = null;
  private loadOf: number | null = null;
  /** In the left hand: something from the shelf in this colour, a carrier bag (BAG), or nothing. */
  hold(goods: number | null): void {
    if (goods === this.loadOf) return;
    this.loadOf = goods;
    this.load?.removeFromParent();
    this.load = goods === null ? null : shopping(goods);
    if (!this.load) return void this.hideBones();
    this.bones.hips.visible = true;
    this.grip(1, this.load.position);
    this.leftHand.add(this.load);
  }

  /** Moves joints on top of what the body does, every frame after it (Eater.ts). */
  layer: ((dt: number) => void) | null = null;
  /** Busy with something close to the face: the eyes blink. */
  attentive = false;
  joint(name: string): THREE.Bone | undefined {
    return (this.bones as Record<string, THREE.Bone>)[name];
  }
  /** Where a joint is when the figure stands at rest. */
  restOf(name: string): THREE.Vector3 {
    const at = new THREE.Vector3(), bones = this.model?.bones ?? [];
    for (let i = bones.findIndex((b) => b.name === name); i >= 0; i = bones[i].parent) at.add(bones[i].at);
    return at;
  }
  /** The skin of the palms at rest; only of who can move their fingers. */
  get palms(): Record<'L' | 'R', THREE.Vector3[]> | null {
    return this.model?.rigged ?? null;
  }
  /** Something hangs on a bone: they have to be drawn. */
  showBones(): void {
    this.bones.hips.visible = true;
  }

  dispose(): void {
    if (!this.model) this.mesh.geometry.dispose(); // models are shared
    this.badge?.geometry.dispose();
    this.cane?.geometry.dispose();
    this.mesh.skeleton.dispose();
    this.laid?.dispose();
  }

  /**
   * `speed` is ground speed in m/s. Phase advances with the distance actually
   * covered, and a planted foot moves back at exactly that speed, so it stays put.
   */
  update(dt: number, speed: number, turn = 0): void {
    this.move(dt, speed, turn);
    this.layer?.(dt);
    for (const [half, full] of this.halves) half.quaternion.slerpQuaternions(NONE, full.quaternion, 0.5);
  }

  private move(dt: number, speed: number, turn: number): void {
    const B = this.bones;
    const m = this.manner;
    this.clock += dt;
    for (const k of Object.keys(this.poseW) as HumanPose[]) this.poseW[k] = damp(this.poseW[k], k === this.pose ? 1 : 0, 8, dt);
    const w = this.poseW;
    if (this.pose === 'ride') return this.ride();

    // Turning is read off the body itself, so every kind of person leans and steps.
    const yaw = this.group.rotation.y;
    const dy = Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw));
    this.lastYaw = yaw;
    this.yawRate = damp(this.yawRate, dt > 0 ? clamp(dy / dt, -5, 5) : 0, 9, dt);

    const raw = speed / this.size;
    const last = this.pace;
    this.pace = damp(this.pace, raw, 9, dt);
    const v = this.pace;
    this.surge = damp(this.surge, dt > 0 ? clamp(((v - last) / dt) * 0.028, -0.09, 0.13) : 0, 7, dt);
    // Walking and running are different gaits: people switch, they do not blend.
    this.runs = v > (this.runs ? 2.3 : 2.55);
    this.run = clamp(this.run + (this.runs ? dt : -dt) / 0.32, 0, 1);
    const run = smoothstep(this.run);
    const fast = clamp((v - 2.5) / 2.5, 0, 1); // jog .. sprint
    if (this.gait < 0.04 && raw > 0.12) this.phase = Math.random() < 0.5 ? 0.6 : 0.1; // set off with one foot, not mid-stride
    this.gait = damp(this.gait, raw > 0.12 ? smoothstep(raw / 0.55) : 0, raw > 0.12 ? 9 : 5, dt);
    this.shuffle = damp(this.shuffle, raw < 0.3 ? smoothstep((Math.abs(this.yawRate) - 0.25) / 1.2) : 0, 7, dt);
    const g = this.gait;
    const step = Math.max(g, this.shuffle * 0.75); // feet lift for a turn on the spot, too
    // Two steps, in metres. About 120 steps a minute strolling, 170 to 185 running.
    const vr = Math.max(v, 2);
    const cycle = lerp(1.12 * Math.pow(Math.max(v, 0.35), 0.42), (120 * vr) / (150 + 7 * vr), run) * m.stride * (this.look.skirt ? 0.88 : 1);
    // Share of the cycle a foot is down: over half walking, well under half running.
    // Running, the foot is down only briefly and the rest is flight: a long
    // stance on these legs would drop the hips into a lunge.
    const duty = lerp(lerp(0.64, 0.56, clamp(v / 2.4, 0, 1)), Math.min(lerp(0.34, 0.27, fast), 0.6 / cycle), run);
    // Once stopped, the last step is completed instead of the feet sliding home.
    this.phase = (this.phase + Math.max((raw * dt) / cycle, raw < 0.3 ? step * dt * 0.95 : 0)) % 1;
    const stride0 = duty * cycle;
    const stride = stride0 * g;
    // Feet land close under the body and push off far behind it; running most of all.
    const trail = (lerp(0.03, 0.05, run) + stride0 * lerp(0, 0.12, run)) * g;

    // --- Feet: roll over the heel, lie flat, peel off the toes, swing ------
    const tau = Math.PI * 2;
    const toeOff = lerp(0.3 + 0.3 * clamp(v / 1.6, 0, 1), lerp(0.9, 1.1, fast), run) * step;
    const strike = lerp(0.3, 0.06, run) * g;
    const feet = this.feet;
    for (const [i, off, s] of [[0, 0, 1], [1, 0.5, -1]] as const) {
      const p = (this.phase + off) % 1;
      const f = feet[i];
      let z: number;
      let lift = 0;
      if (p < duty) {
        const t = p / duty;
        z = stride * (0.5 - t);
        f.pitch = t < 0.2 ? -strike * (1 - smoothstep(t / 0.2)) : toeOff * smoothstep((t - 0.5) / 0.5) ** 1.3;
        f.toe = Math.max(0, f.pitch);
        f.slack = 0;
      } else {
        // Leaves and meets the ground at ground speed: no jolt at either end.
        const t = (p - duty) / (1 - duty);
        const slope = (-stride * (1 - duty)) / duty;
        const t2 = t * t, t3 = t2 * t;
        z = stride * (-0.5 * (2 * t3 - 3 * t2 + 1) + 0.5 * (3 * t2 - 2 * t3)) + slope * (2 * t3 - 3 * t2 + t);
        // Walking, the heel comes up early and the leg reaches. Running, the heel kicks
        // up behind first, then the folded leg is carried through.
        const bump = Math.sin(Math.PI * Math.pow(t, lerp(0.72, 0.55, run))) ** 2;
        lift = bump * lerp(0.045 + 0.022 * v, lerp(0.22, 0.36, fast), run) * step;
        f.pitch = t < 0.75 ? lerp(toeOff, -strike * 0.7, smoothstep(t / 0.75)) : lerp(-strike * 0.7, -strike, smoothstep((t - 0.75) / 0.25));
        f.toe = Math.max(0, f.pitch) * (1 - smoothstep(t / 0.35));
        f.slack = 0.3 * t * (1 - t);
      }
      // Ankle carried around the ball of the foot (heel up) or the heel (toes up).
      const arm = lerp(0.05, -BALL, smoothstep(f.pitch / 0.16 + 0.5));
      const c = Math.cos(f.pitch), q = Math.sin(f.pitch);
      f.z = z - trail - arm + arm * c + ANKLE * q;
      f.y = ANKLE * c - arm * q + lift;
      f.x = s * lerp(HIP_X + 0.012, lerp(0.07, 0.035, run), g);
    }

    // In the air the legs fold up under the body, one a little ahead.
    this.airW = damp(this.airW, this.air ? 1 : 0, this.air ? 14 : 30, dt);
    this.crouch = Math.max(0, this.crouch - dt * 3.2);
    if (this.airW > 0.001) {
      const a = smoothstep(this.airW);
      for (const [i, s] of [[0, 1], [1, -1]] as const) {
        const f = feet[i];
        f.y = lerp(f.y, 0.3 + s * 0.04, a);
        f.z = lerp(f.z, s * 0.12 - 0.04, a);
        f.x = lerp(f.x, s * (HIP_X + 0.01), a);
        f.pitch = lerp(f.pitch, 0.35, a);
        f.toe = lerp(f.toe, 0, a);
        f.slack = 0;
      }
    }

    // Sitting: both feet planted a little ahead, flat on the ground.
    if (this.sitAt !== null) this.seatY = this.sitAt / this.size;
    this.sitW = damp(this.sitW, this.sitAt !== null ? 1 : 0, this.sitAt !== null ? 4.5 : 6, dt);
    const sit = smoothstep(this.sitW);
    if (sit > 0.001) {
      for (const [i, s] of [[0, 1], [1, -1]] as const) {
        const f = feet[i];
        f.x = lerp(f.x, s * (HIP_X + 0.03), sit);
        f.z = lerp(f.z, 0.3 + (i ? 0.03 : -0.02) * Math.min(1, this.seatY * 2), sit);
        f.y = lerp(f.y, ANKLE, sit);
        f.pitch = lerp(f.pitch, 0, sit);
        f.toe = lerp(f.toe, 0, sit);
        f.slack = lerp(f.slack, 0, sit);
      }
    }

    // Leaning: left foot a little out in front, right sole flat on the trunk or wall behind.
    this.leanW = damp(this.leanW, this.leaning ? 1 : 0, 6, dt);
    const leanBack = smoothstep(this.leanW);
    if (leanBack > 0.001) {
      const [l, r] = feet;
      l.x = lerp(l.x, HIP_X + 0.02, leanBack);
      l.z = lerp(l.z, 0.16, leanBack);
      l.y = lerp(l.y, ANKLE, leanBack);
      r.x = lerp(r.x, -HIP_X + 0.03, leanBack);
      r.z = lerp(r.z, -0.17, leanBack);
      r.y = lerp(r.y, 0.36, leanBack);
      for (const f of feet) {
        f.pitch = lerp(f.pitch, f === r ? -0.25 : 0, leanBack);
        f.toe = lerp(f.toe, 0, leanBack);
        f.slack = lerp(f.slack, 0, leanBack);
      }
    }
    // In a barber's chair: each foot where it is put, on the floor, on the footrest or on its way.
    if (this.poise) this.poised = this.poise;
    this.heldW = clamp(this.heldW + (this.poise ? dt : -dt) / 0.28, 0, 1);
    const held = smoothstep(this.heldW), P = this.poised, M = 1 / this.size;
    for (const [i, f] of feet.entries()) {
      const to = P?.feet[i];
      f.yaw = to ? to.yaw * held : 0;
      if (!to || !held) continue;
      f.x = lerp(f.x, to.x * M, held);
      f.z = lerp(f.z, to.z * M, held);
      f.y = lerp(f.y, ANKLE + to.up * M, held);
      f.pitch = lerp(f.pitch, to.pitch, held);
      f.toe = lerp(f.toe, Math.max(0, to.pitch), held);
      f.slack = lerp(f.slack, 0, held);
    }
    // Kick: the right leg cocks back, swings through forward and low, and comes home.
    this.kickT = Math.max(0, this.kickT - dt);
    const kt = this.kickT > 0 ? 1 - this.kickT / Human.KICK : 0;
    const kick = this.kickT > 0 ? Math.sin(Math.PI * kt) : 0;
    if (kick > 0) {
      const f = feet[1];
      const swing = kt < 0.3 ? -0.18 * (kt / 0.3) : lerp(-0.18, 0.5, smoothstep((kt - 0.3) / 0.35));
      f.z = lerp(f.z, swing, kick);
      f.y = lerp(f.y, ANKLE + 0.16, kick);
      f.x = lerp(f.x, -HIP_X + 0.02, kick);
      f.pitch = lerp(f.pitch, kt < 0.3 ? 0.5 : -0.35, kick);
      f.toe = 0;
    }

    // --- Pelvis -----------------------------------------------------------
    const ph = this.phase * tau;
    const mid = (duty / 2) * tau; // left foot at mid-stance
    const idle = 1 - g;
    const shift = Math.sin(this.clock * 0.42 * m.tempo + m.seed) * idle; // resting weight moves leg to leg
    const breath = Math.sin(this.clock * 1.6 + m.seed);
    const side = Math.cos(ph - mid); // +1 over the left foot
    const px = side * lerp(0.021, 0.008, run) * g * m.sway + smoothstep(Math.abs(shift)) * Math.sign(shift) * 0.026;
    // Walking, the body rises over each standing leg and sinks between steps, with
    // the knee giving a little as it takes the weight. Running is the reverse:
    // lowest with the foot down, highest in the air.
    const bob = Math.cos(2 * (ph - mid));
    const reach = (THIGH + SHIN) * 0.998;
    const lead = stride / 2 - trail;
    const low = Math.min(STAND - 0.006, ANKLE + 0.006 + Math.sqrt(reach * reach - Math.min(0.3, lead * lead)));
    const walkY = STAND - (STAND - low) * (0.5 - 0.5 * bob) * g;
    const runY = lerp(0.872, 0.862, fast) - bob * lerp(0.022, 0.027, fast);
    let top = lerp(walkY, runY, run);
    for (const f of feet) {
      // Never higher than a leg can reach.
      const h = f.y + f.slack + Math.sqrt(Math.max(0.2, reach * reach - f.z * f.z - (f.x - px * 0.5) ** 2));
      const k = 0.012; // smooth minimum: no corner where the weight changes feet
      const e = clamp(0.5 + (0.5 * (h - top)) / k, 0, 1);
      top = lerp(h, top, e) - k * e * (1 - e);
    }
    this.hipY = damp(this.hipY, top - smoothstep(this.crouch) * 0.13, 55, dt);
    const lean = lerp(0.015 + 0.022 * v * g, lerp(0.1, 0.17, fast), run) + m.posture + this.surge + w.push * 0.12 - w.call * 0.04 - w.surprise * 0.16;
    const twist = -Math.cos(ph) * lerp(0.085, 0.13, run) * g; // hip of the leading leg comes forward
    const list = side * lerp(0.045, 0.035, run) * g * m.sway + shift * 0.035; // the unsupported hip drops
    const bank = clamp(-this.yawRate * v * 0.035, -0.16, 0.16);
    B.hips.position.set(px, this.hipY, 0);
    B.hips.rotation.set(lean * 0.55, twist, list + bank * 0.6);
    if (leanBack > 0.001) {
      // Weight back on the support: hips a touch lower and set back, chest resting on it.
      B.hips.position.set(lerp(B.hips.position.x, 0.01, leanBack), lerp(this.hipY, STAND - 0.025, leanBack), lerp(0, -0.03, leanBack));
      B.hips.rotation.set(lerp(B.hips.rotation.x, -0.04, leanBack), lerp(twist, 0.05, leanBack), lerp(B.hips.rotation.z, 0.03, leanBack));
    }
    if (sit > 0.001) {
      // Pelvis down on the seat (the joint sits above the buttocks), set back a little.
      B.hips.position.set(lerp(px, 0, sit), lerp(this.hipY, this.seatY + 0.085, sit), lerp(0, -0.09, sit));
      B.hips.rotation.set(lerp(B.hips.rotation.x, -0.06, sit), lerp(twist, 0, sit), lerp(B.hips.rotation.z, 0, sit));
    }

    const bow = P ? P.lean * held : 0, bend = bow > 0 ? 0.68 : 1; // leaning back is all in the hips, the back stays straight
    if (P && held) {
      // Over the seat: from its edge to where the back meets the backrest, whatever the depth of the body.
      const back = this.model ? backOf(this.model) : 0.13, y = P.chair.y * M + SEAT_GAP;
      const deep = P.chair.z * M + SEAT.back * M - SEAT.tilt * SEAT_GAP + back * Math.hypot(1, SEAT.tilt) + 0.004, edge = deep + 0.1 * M;
      const z = lerp(0, lerp(edge, deep, P.slide), P.back);
      B.hips.position.set(lerp(B.hips.position.x, P.shift * M, held), lerp(B.hips.position.y, lerp(this.hipY, y, P.down), held), lerp(B.hips.position.z, z, held));
      B.hips.rotation.set(lerp(B.hips.rotation.x, bow * bend, held), lerp(B.hips.rotation.y, 0, held), lerp(B.hips.rotation.z, P.shift * -0.6, held));
    }
    this.leg('L', 1, feet[0]);
    this.leg('R', -1, feet[1]);

    // --- Upper body: shoulders answer the hips, the head stays level -------
    const amp = lerp((0.12 + 0.17 * Math.min(v, 2)) * m.arms, lerp(0.42, 0.62, fast), run) * g;
    const yawChest = -twist * 1.75;
    B.chest.rotation.set(lerp(lerp(lean * 0.45 - bob * 0.012 * g, -0.1, leanBack), 0.1, sit) + breath * 0.007 - kick * 0.12, yawChest * (1 - sit), (-list * 1.15 + bank * 0.4) * (1 - sit));
    const ahead = clamp(this.yawRate * 0.22 + turn * 0.6, -0.65, 0.65);
    this.gaze = damp(this.gaze, ahead + (Math.sin(this.clock * 0.37 + m.seed) * 0.16 + Math.sin(this.clock * 0.9 + m.seed * 2) * 0.05) * lerp(1, 0.35, g), 6, dt);
    B.head.rotation.set(-lean * 0.6 + 0.05 + lerp(0, 0.04, run) + bob * 0.008 * g, this.gaze - (twist + yawChest) * 0.8, list * 0.1 - bank * 0.6);
    if (P && held) {
      B.chest.rotation.set(lerp(B.chest.rotation.x, bow * (1 - bend) + breath * 0.011, held), lerp(B.chest.rotation.y, 0, held), lerp(B.chest.rotation.z, P.shift * 0.6, held));
      // The head stays level, and is never quite still.
      B.head.rotation.set(lerp(B.head.rotation.x, -bow * 0.62 + P.look[1] + Math.sin(this.clock * 0.53 + m.seed) * 0.025, held), lerp(B.head.rotation.y, this.gaze * 0.7 + P.look[0], held), lerp(B.head.rotation.z, Math.sin(this.clock * 0.31 + m.seed) * 0.02, held));
    }
    this.blink(dt, held > 0 || this.attentive);

    const arm = this.arms;
    for (const [s, key, k] of [[1, 'L', 0], [-1, 'R', Math.PI]] as const) {
      const a = Math.cos(ph + k - 0.12); // +1 with the same-side foot forward: arm back
      const late = Math.cos(ph + k - 0.55); // forearm trails the upper arm
      const o = arm[key];
      // Running, the elbow drives back further than the hand comes forward.
      o[0] = a * amp - lerp(0.05, -0.16, run) * g + 0.03;
      o[1] = -s * lerp(0.1 + 0.08 * g, 0.22, run); // hands turn in a little
      o[2] = s * (0.085 + 0.02 * m.arms - 0.02 * g) - list * 0.4;
      // Elbow near a right angle, closing as the arm comes forward so the hand
      // rises to the ribs, never out in front of the face.
      o[3] = -(0.17 + lerp(0.02 + 0.05 * v, 1.2 + 0.28 * Math.max(0, -a), run) * g) + (late - 1) * 0.5 * lerp(0.24, 0.12, run) * g;
    }
    const wave = Math.sin(this.clock * 6.2);
    const mixTo = (a: number[], b: number[], k: number) => a.forEach((_, i) => (a[i] = lerp(a[i], b[i], k)));
    // Carrying: forearm forward, thumb up, the arm still swinging a little.
    this.carryW = damp(this.carryW, this.carry ? 1 : 0, 10, dt);
    if (this.carryW > 0.001) mixTo(arm.R, [arm.R[0] * 0.45, -0.1, arm.R[2] - 0.05, -1.25 + (arm.R[3] + 0.17) * 0.15], this.carryW);
    // Beckoning: right arm raised and waving in, left arm pointing to the bay.
    mixTo(arm.R, [-2.1, 0, -0.32, -0.75 - wave * 0.5], w.direct);
    mixTo(arm.L, [-1.35, 0, 0.75, -0.08], w.direct);
    mixTo(arm.R, [-1.5, 0, 0.05, -0.12], w.stop);
    mixTo(arm.L, [-1.5, 0, -0.05, -0.12], w.stop);
    // Arms lift and spread for balance in the air.
    const air = smoothstep(this.airW);
    mixTo(arm.L, [-0.55, 0, 0.5, -0.7], air * 0.8);
    mixTo(arm.R, [-0.55, 0, -0.5, -0.7], air * 0.8);
    // Afloat: both arms reach out at the surface, sweep apart and come back in; slower when treading water.
    this.swimW = damp(this.swimW, this.swims ? 1 : 0, 7, dt);
    if (this.swimW > 0.001) {
      this.stroke = (this.stroke + dt * lerp(2.4, 4.6, clamp(v / 1.5, 0, 1))) % tau;
      const out = 0.5 - 0.5 * Math.cos(this.stroke), bent = Math.max(0, -Math.sin(this.stroke));
      for (const [s, key] of [[1, 'L'], [-1, 'R']] as const) mixTo(arm[key], [-1.5, 0, s * (0.12 + out * 1.05), -0.1 - bent * 1.3], this.swimW);
    }
    // Pushing a cart: both hands forward on the handles at hip height.
    mixTo(arm.R, [-0.58, -0.25, -0.1, -0.62], w.push);
    mixTo(arm.L, [-0.58, 0.25, 0.1, -0.62], w.push);
    // Calling out: a hand cupped beside the mouth.
    mixTo(arm.R, [-1.05, 0.3, 0.42, -2.25], w.call);
    mixTo(arm.R, [-0.85, 0, 0.05, -0.75], w.interact);
    mixTo(arm.L, [-0.45, 0, 0, -0.9], w.interact);
    // Choosing from a shelf: the right hand goes to one thing and another, the left holds what is taken.
    const seek = Math.sin(this.clock * 2.6);
    mixTo(arm.R, [-1.3 + seek * 0.16, 0.12 * Math.sin(this.clock * 1.7), 0.04, -0.42 - seek * 0.2], w.pick);
    mixTo(arm.L, [-0.3, 0, 0.02, -1.2], w.pick);
    // Startled: hands up in front of the chest, palms out, the body pulled back.
    mixTo(arm.L, [-1.15, -0.35, 0.55, -1.75], w.surprise);
    mixTo(arm.R, [-1.15, 0.35, -0.55, -1.75], w.surprise);
    // Waving thanks: right hand up beside the head, swinging side to side.
    const bye = Math.sin(this.clock * 7.5);
    mixTo(arm.R, [-2.25, 0.2, -0.38 + bye * 0.3, -0.5 + bye * 0.12], w.wave);
    // Leaning: arms folded across the chest.
    mixTo(arm.L, [-0.42, -1.0, 0.14, -1.72], leanBack);
    mixTo(arm.R, [-0.36, 1.0, -0.14, -1.86], leanBack);
    // Kicking: arms out a little for balance.
    mixTo(arm.L, [-0.35, 0, 0.45, -0.5], kick * 0.8);
    mixTo(arm.R, [0.3, 0, -0.4, -0.4], kick * 0.8);
    // Seated: hands resting on the thighs.
    mixTo(arm.L, [-0.38, 0.1, 0.16, -0.78], sit);
    mixTo(arm.R, [-0.38, -0.1, -0.16, -0.78], sit);
    if (this.look.dad) {
      // Arms hang clear of a wide waist; folded, they rest on top of the belly.
      const hang = 0.075 * (1 - leanBack) * (1 - w.direct) * (1 - w.wave);
      arm.L[2] += hang;
      arm.R[2] -= hang;
      arm.L[0] -= 0.1 * leanBack;
      arm.R[0] -= 0.1 * leanBack;
    }
    if (this.model?.hang) {
      const hang = this.model.hang * (1 - leanBack) * (1 - w.direct) * (1 - w.wave) * (1 - w.push);
      arm.L[2] += hang;
      arm.R[2] -= hang;
    }
    // Flashlight: elbow by the ribs, forearm level and turned the way it shines.
    this.torchW = damp(this.torchW, this.torch, 12, dt);
    if (this.torchW > 0.001) mixTo(arm.L, [-0.42 - lean, this.torchYaw - yawChest, 0.12, -1.05], this.torchW * (1 - w.direct));
    // A cigarette: the hand up to the lips.
    this.smokeW = damp(this.smokeW, this.smoking, 9, dt);
    if (this.smokeW > 0.001) {
      if (this.torch) mixTo(arm.R, [-0.86, 0.3, 0.42, -2.2], this.smokeW);
      else mixTo(arm.L, [-0.86, -0.3, -0.42, -2.2], this.smokeW);
    }
    // Hand on the walking stick, moving little.
    if (this.cane) mixTo(arm.R, [-0.34 + arm.R[0] * 0.35, 0, -0.1, -0.42], 0.92 * (1 - w.surprise) * (1 - sit * 0.5));
    if (this.floor !== null) this.onFloor(this.floor, feet);
    if (this.cane) this.cane.visible = this.floor === null;
    for (const s of ['L', 'R'] as const) {
      B[`arm${s}`].rotation.set(arm[s][0], arm[s][1], arm[s][2]);
      B[`fore${s}`].rotation.set(arm[s][3], 0, 0);
    }
    if (P && held * P.hands > 0.001) this.onArmrests(P, held * P.hands);
    if (this.cane) {
      // From the palm straight down to the ground, tip a little ahead.
      B.foreR.updateWorldMatrix(true, false);
      const hand = this.group.worldToLocal(B.foreR.localToWorld(tmp.set(-0.004, this.model ? -this.model.palm : 0.842 - 1.13, 0.012)));
      this.cane.position.copy(hand);
      this.cane.rotation.x = -0.07;
      this.cane.scale.y = Math.max(0.2, hand.y / 0.8);
    }
  }

  /** Going over, lying there and getting up, starting from and ending in the pose of this moment. */
  private onFloor(stage: number, feet: [Foot, Foot]): void {
    const { hips, chest, head } = this.bones, { L, R } = this.arms;
    if (stage <= 1) {
      // Over backwards as one piece, faster and faster; the feet stay where they are.
      const k = stage * stage, a = (-Math.PI / 2) * k, { y, z } = hips.position;
      hips.position.set(hips.position.x, y * Math.cos(a) - z * Math.sin(a) + FLAT * k, y * Math.sin(a) + z * Math.cos(a));
      hips.rotation.x += a;
      return;
    }
    const [l, r] = feet, up = [hips.position.y, hips.position.z, hips.rotation.x, chest.rotation.x, head.rotation.x, l.z, l.y, l.pitch, r.z, r.y, r.pitch, ...L, ...R];
    const down = [FLAT, -up[0], up[2] - Math.PI / 2, up[3], up[4], -l.y, FLAT, l.pitch - Math.PI / 2, -r.y, FLAT, r.pitch - Math.PI / 2, ...L, ...R];
    const q = getUp(Math.min(1, stage - 1), down, up);
    hips.position.set(hips.position.x, q[0], q[1]);
    [hips.rotation.x, chest.rotation.x, head.rotation.x] = [q[2], q[3], q[4]];
    [l.z, l.y, l.pitch, r.z, r.y, r.pitch] = q.slice(5, 11);
    for (const f of feet) [f.toe, f.slack] = [Math.max(0, f.pitch), 0];
    for (let i = 0; i < 4; i++) [L[i], R[i]] = [q[11 + i], q[15 + i]];
    this.leg('L', 1, l);
    this.leg('R', -1, r);
  }

  /** Both hands on the armrests of the chair they are at, as far as the arms reach; `k` of the way there. */
  private onArmrests(p: Poise, k: number): void {
    const B = this.bones, upper = B.foreL.position.length(), lower = this.palm, M = 1 / this.size;
    B.hips.updateMatrix();
    B.chest.updateMatrix();
    toChest.multiplyMatrices(B.hips.matrix, B.chest.matrix).invert();
    for (const [s, x] of [['L', 1], ['R', -1]] as const) {
      // The palm lies on the leather, so the middle of the hand is a little above it.
      const d = tmp.set(x * SEAT.side * M, (p.chair.y + SEAT.arm + 0.03) * M, (p.chair.z + SEAT.hand) * M).applyMatrix4(toChest).sub(B[`arm${s}`].position);
      const l = Math.min(d.length(), upper + lower - 0.004);
      const bend = Math.PI - Math.acos(clamp((upper * upper + lower * lower - l * l) / (2 * upper * lower), -1, 1));
      const hand = tmp2.set(0, -upper - lower * Math.cos(bend), lower * Math.sin(bend)).normalize();
      d.normalize();
      const at = aim.setFromUnitVectors(hand, d).premultiply(inv.setFromAxisAngle(d, x * -0.3)); // elbows a little out
      B[`arm${s}`].quaternion.slerp(at, k);
      B[`fore${s}`].rotation.x = lerp(B[`fore${s}`].rotation.x, -bend, k);
    }
  }

  /** Close the eyes for a moment every few seconds: for whoever is seen from close by. */
  private blink(dt: number, near: boolean): void {
    if (!near || !this.model) return void (this.lids && (this.lids.visible = false));
    if (!this.lids) {
      this.lids = lidsOf(this.model);
      if (!this.lids) return;
      this.lids.name = 'lids';
      this.bones.head.add(this.lids);
      this.bones.hips.visible = true;
    }
    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = 1.8 + Math.random() * 3.5;
    this.lids.visible = this.blinkIn < 0;
  }

  /** Two-bone IK from the tilted pelvis to an ankle target in body space. */
  private leg(s: 'L' | 'R', side: number, f: Foot): void {
    const B = this.bones;
    const hips = B.hips;
    const d = tmp.set(side * HIP_X, 0, 0).applyEuler(hips.rotation).add(hips.position);
    d.set(f.x - d.x, f.y - d.y, f.z - d.z).applyQuaternion(inv.setFromEuler(hips.rotation).invert());
    // Ease into full extension; a hard stop would make the knee snap straight.
    const max = THIGH + SHIN - 0.0025;
    const k = 0.018;
    const raw = Math.max(0.3, d.length());
    const e = clamp(0.5 + (0.5 * (max - raw)) / k, 0, 1);
    const l = Math.min(max, lerp(max, raw, e) - k * e * (1 - e));
    const a = Math.acos(clamp((THIGH * THIGH + l * l - SHIN * SHIN) / (2 * THIGH * l), -1, 1));
    const knee = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - l * l) / (2 * THIGH * SHIN), -1, 1));
    const splay = Math.asin(clamp(d.x / (l * Math.cos(a)), -0.6, 0.6));
    const hip = Math.atan2(-d.z, -d.y) - Math.atan2(Math.sin(a), Math.cos(splay) * Math.cos(a));
    B[`leg${s}`].rotation.set(hip, 0, splay);
    B[`shin${s}`].rotation.x = knee;
    B[`toe${s}`].rotation.x = -f.toe * 0.92;
    B[`foot${s}`].rotation.set(f.pitch - (hips.rotation.x + hip + knee), side * 0.11 - hips.rotation.y * 0.8 + (f.yaw ?? 0), -splay - hips.rotation.z);
  }

  /** How they sit on a bike: lean forward, feet drawn back (sport bikes). */
  mount: { lean: number; feet: number; grip?: [number, number, number] } = { lean: 0.1, feet: 0 };

  private ride(): void {
    const { lean, feet } = this.mount;
    const B = this.bones;
    // The seat is where it is: shorter legs do not lower the hips.
    B.hips.position.set(0, this.model ? 0.1 + 0.76 / this.size : 0.86, -0.12);
    B.hips.rotation.set(lean, 0, 0);
    B.chest.rotation.set(lean * 0.9 + 0.01, 0, 0);
    B.head.rotation.set(-0.06 - lean * 1.3, 0, 0);
    for (const [s, x] of [['L', 1], ['R', -1]] as const) {
      B[`leg${s}`].rotation.set(-1.42 + feet * 0.35 - lean + 0.1, x * 0.12, x * 0.1);
      B[`shin${s}`].rotation.x = 1.36 + feet * 0.6;
      B[`foot${s}`].rotation.x = -0.05;
      B[`arm${s}`].rotation.set(-0.82 - lean * 0.6, 0, x * 0.13);
      B[`fore${s}`].rotation.set(-0.3, 0, 0);
    }
    if (this.mount.grip) this.holdBars(this.mount.grip);
  }

  /** Both hands on the grips; whoever cannot reach leans a little further. */
  private holdBars(grip: [number, number, number]): void {
    const B = this.bones;
    const upper = B.foreL.position.length(), lower = this.model?.palm ?? 0.29;
    for (let i = 0; i < 9; i++) {
      B.chest.updateMatrix();
      B.hips.updateMatrix();
      toChest.multiplyMatrices(B.hips.matrix, B.chest.matrix).invert();
      let far = 0;
      for (const [s, x] of [['L', 1], ['R', -1]] as const) {
        const d = tmp.set(x * grip[0], grip[1], grip[2]).divideScalar(this.size).applyMatrix4(toChest).sub(B[`arm${s}`].position);
        far = Math.max(far, d.length());
        const l = Math.min(d.length(), upper + lower - 0.004);
        const bend = Math.PI - Math.acos(clamp((upper * upper + lower * lower - l * l) / (2 * upper * lower), -1, 1));
        const hand = tmp2.set(0, -upper - lower * Math.cos(bend), lower * Math.sin(bend)).normalize();
        d.normalize();
        B[`arm${s}`].quaternion.setFromUnitVectors(hand, d).premultiply(inv.setFromAxisAngle(d, x * -0.3)); // elbows a little out
        B[`fore${s}`].rotation.set(-bend, 0, 0);
      }
      if (far < (upper + lower) * 0.97) break;
      B.chest.rotation.x += 0.04;
      B.head.rotation.x -= 0.03;
    }
  }
}

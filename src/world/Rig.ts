// The finished models of the attendant have one bone for the whole head and one from the elbow to the
// fingertips. For eating that is not enough: this gives them a jaw, lips, cheeks and a throat, wrists and
// fingers. They are all the same person, so the joints are where they are in every outfit and haircut; the
// corners of the mesh are handed over to them by where they lie at rest. Nothing moves until a joint is turned.
//
// Places are in the units of the skeleton, standing at rest: x to the left, y up, z ahead.

import * as THREE from 'three';
import type { CastModel } from './Cast';
import { restPoints } from './Decal';

type At = readonly [number, number, number];
export type Side = 'L' | 'R';
export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
export type Finger = (typeof FINGERS)[number];

/** Of every finger the three joints and the tip; for the thumb from the wrist on. */
export const HANDS: Record<Side, { wrist: At; fingers: Record<Finger, readonly [At, At, At, At]> }> = {
  R: { wrist: [-0.205, 0.905, -0.012], fingers: {
    thumb: [[-0.172, 0.87, 0], [-0.145, 0.825, 0.009], [-0.131, 0.797, 0.012], [-0.122, 0.779, 0.014]],
    index: [[-0.197, 0.778, -0.004], [-0.148, 0.75, -0.006], [-0.141, 0.771, -0.006], [-0.127, 0.795, -0.006]],
    middle: [[-0.199, 0.772, -0.027], [-0.16, 0.749, -0.034], [-0.139, 0.74, -0.045], [-0.122, 0.751, -0.053]],
    ring: [[-0.199, 0.778, -0.047], [-0.164, 0.753, -0.055], [-0.145, 0.751, -0.067], [-0.127, 0.757, -0.078]],
    pinky: [[-0.198, 0.79, -0.062], [-0.17, 0.766, -0.07], [-0.153, 0.763, -0.081], [-0.13, 0.768, -0.092]],
  } },
  L: { wrist: [0.197, 0.905, -0.048], fingers: {
    thumb: [[0.165, 0.882, -0.035], [0.142, 0.842, -0.034], [0.132, 0.824, -0.033], [0.128, 0.811, -0.028]],
    index: [[0.188, 0.8, -0.058], [0.156, 0.784, -0.055], [0.14, 0.774, -0.06], [0.124, 0.776, -0.069]],
    middle: [[0.19, 0.797, -0.083], [0.155, 0.775, -0.084], [0.137, 0.773, -0.089], [0.124, 0.791, -0.098]],
    ring: [[0.19, 0.803, -0.098], [0.157, 0.785, -0.105], [0.142, 0.788, -0.113], [0.127, 0.798, -0.121]],
    pinky: [[0.192, 0.822, -0.11], [0.163, 0.795, -0.122], [0.146, 0.799, -0.13], [0.127, 0.807, -0.137]],
  } },
};
/** How thick a finger is, round its middle line. */
export const THICK = 0.0098;

/** The face. `line`: how high the lips meet, in the middle; they do from corner to corner, `half` to either side of `mid`. */
export const FACE = { jaw: [0, 1.742, 0.052] as At, mid: -0.005, half: 0.037, line: 1.7, lips: [-0.005, 1.699, 0.168] as At };
const lipLine = (x: number): number => FACE.line - 0.0045 * Math.min(1, ((x - FACE.mid) / 0.041) ** 2);

const ramp = (v: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bell = (d: number, r: number): number => Math.exp(-((d / r) ** 2));
const far = (p: THREE.Vector3, a: At, sx = 1, sy = 1, sz = 1): number => Math.hypot((p.x - a[0]) * sx, (p.y - a[1]) * sy, (p.z - a[2]) * sz);

/** How far a point of the face goes with the lower jaw: all of it on the chin and the lower lip, nothing above the lips, and softly in the cheeks and the throat. */
export function jawShare(p: THREE.Vector3): number {
  const out = Math.max(0, Math.abs(p.x - FACE.mid) - FACE.half), line = lipLine(p.x), soft = out * 1.5;
  const below = soft < 0.001 ? (p.y < line ? 1 : 0) : 1 - ramp(p.y, line - soft - 0.004, line + soft);
  return below * ramp(p.z, 0.022, 0.095) * (1 - (1 - ramp(p.y, 1.645, 1.668)) * (1 - ramp(p.z, 0.086, 0.126)));
}

/** The bones of the face besides the jaw: where, what of, and which points go with them. */
const SKIN: Array<[name: string, of: 'head' | 'jaw', at: At, share: (p: THREE.Vector3) => number]> = [
  ['lipU', 'head', [FACE.mid, 1.706, 0.168], (p) => (p.y >= lipLine(p.x) ? 0.95 * bell(far(p, [FACE.mid, 1.705, 0.165], 0.62, 1.15, 0.8), 0.017) : 0)],
  ['lipD', 'jaw', [FACE.mid, 1.692, 0.164], (p) => (p.y < lipLine(p.x) ? 0.95 * bell(far(p, [FACE.mid, 1.694, 0.162], 0.62, 1.15, 0.8), 0.017) : 0)],
  ['cornerL', 'head', [FACE.mid + 0.041, 1.696, 0.136], (p) => 0.9 * bell(far(p, [FACE.mid + 0.042, 1.696, 0.137]), 0.015)],
  ['cornerR', 'head', [FACE.mid - 0.041, 1.696, 0.138], (p) => 0.9 * bell(far(p, [FACE.mid - 0.042, 1.696, 0.139]), 0.015)],
  ['cheekL', 'head', [0.062, 1.692, 0.105], (p) => (p.x > 0.03 ? 0.9 * bell(far(p, [0.066, 1.692, 0.1]), 0.032) : 0)],
  ['cheekR', 'head', [-0.066, 1.692, 0.105], (p) => (p.x < -0.036 ? 0.9 * bell(far(p, [-0.07, 1.692, 0.1]), 0.032) : 0)],
  ['throat', 'head', [-0.004, 1.612, 0.082], (p) => (p.z > 0.05 ? 0.9 * bell(far(p, [-0.004, 1.612, 0.083], 1, 0.75, 1), 0.02) : 0)],
];

export const handBone = (s: Side): string => `hand${s}`;
/** Turns the hand over along the forearm, more and more of it towards the wrist. */
export const rollBone = (s: Side): string => `roll${s}`;
export const fingerBone = (s: Side, f: Finger, joint: 0 | 1 | 2): string => `${f}${joint}${s}`;

const made = new WeakMap<CastModel, CastModel>();

/** Nearest point on a finger: how far off, and how far along it in metres from its first joint; negative behind that. */
function onFinger(p: THREE.Vector3, line: readonly At[]): { d: number; joint: number; along: number } {
  let best = { d: Infinity, joint: 0, along: 0 };
  for (let i = 0; i < 3; i++) {
    const a = line[i], b = line[i + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...u);
    const t = ((p.x - a[0]) * u[0] + (p.y - a[1]) * u[1] + (p.z - a[2]) * u[2]) / n, k = Math.min(n, Math.max(0, t));
    const d = Math.hypot(p.x - a[0] - (u[0] / n) * k, p.y - a[1] - (u[1] / n) * k, p.z - a[2] - (u[2] / n) * k);
    if (d < best.d) best = { d, joint: i, along: i === 2 ? t : Math.min(t, n) };
  }
  return best;
}

/** Which finger every point of a hand belongs to: the one whose tip is nearest along the skin, as two may touch. */
function owners(at: THREE.Vector3[], index: ArrayLike<number>, hand: (i: number) => boolean, tips: readonly At[]): Int8Array {
  const own = new Int8Array(at.length).fill(-1), best = new Float32Array(at.length).fill(Infinity), same = new Map<string, number[]>(), next = new Map<number, Set<number>>();
  const spot = at.map((p, i) => {
    if (!hand(i)) return '';
    const key = p.toArray().map((x) => Math.round(x * 5000)).join();
    same.set(key, [...(same.get(key) ?? []), i]);
    return key;
  });
  const first = (i: number): number => same.get(spot[i])![0];
  for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const i = index[t + a], j = index[t + b];
    if (!spot[i] || !spot[j]) continue;
    const u = first(i), v = first(j);
    for (const [x, y] of [[u, v], [v, u]]) (next.get(x) ?? next.set(x, new Set()).get(x)!).add(y);
  }
  const all = [...next.keys()], todo: number[] = [];
  tips.forEach((t, f) => {
    const i = all.reduce((a, k) => (far(at[k], t) < far(at[a], t) ? k : a), all[0]);
    if (i === undefined) return;
    [own[i], best[i]] = [f, 0];
    todo.push(i);
  });
  // A few hundred points: no need for a heap.
  while (todo.length) {
    const i = todo.splice(todo.reduce((a, _, k) => (best[todo[k]] < best[todo[a]] ? k : a), 0), 1)[0];
    for (const j of next.get(i)!) {
      const d = best[i] + at[i].distanceTo(at[j]);
      if (d >= best[j]) continue;
      if (best[j] === Infinity || !todo.includes(j)) todo.push(j);
      [own[j], best[j]] = [own[i], d];
    }
  }
  for (const list of same.values()) for (const i of list) own[i] = own[list[0]];
  return own;
}

/** The same model with a face and hands that move; the picture of it and the triangles are shared. */
export function rigged(m: CastModel): CastModel {
  let r = made.get(m);
  if (r) return r;
  const index = (n: string): number => m.bones.findIndex((b) => b.name === n);
  const rest = m.bones.map((b) => b.at.clone());
  m.bones.forEach((b, i) => { if (b.parent >= 0) rest[i].add(rest[b.parent]); });
  const bones = [...m.bones], inverses = [...m.inverses], at = [...rest];
  const add = (name: string, parent: number, a: At): number => {
    const p = new THREE.Vector3(...a), off = p.clone().sub(at[parent]);
    bones.push({ name, parent, at: off });
    inverses.push(new THREE.Matrix4().makeTranslation(-off.x, -off.y, -off.z).multiply(inverses[parent]));
    at.push(p);
    return bones.length - 1;
  };
  const head = index('head'), jaw = add('jaw', head, FACE.jaw);
  const skin = SKIN.map(([name, of, a, share]) => ({ bone: add(name, of === 'jaw' ? jaw : head, a), share, jaw: of === 'jaw' }));
  const hands = (['L', 'R'] as const).map((s) => {
    const fore = index(`fore${s}`), { wrist, fingers } = HANDS[s], roll = add(rollBone(s), fore, at[fore].toArray() as unknown as At), hand = add(handBone(s), roll, wrist);
    const list = FINGERS.map((f) => {
      let of = hand;
      return { f, line: fingers[f], bones: ([0, 1, 2] as const).map((j) => (of = add(fingerBone(s, f, j), of, fingers[f][j]))) };
    });
    return { fore, roll, hand, top: at[fore].y, palm: [] as THREE.Vector3[], list };
  });

  const points = restPoints(m), n = points.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const places = points.map((p) => p.at);
  const whose = hands.map((h) => owners(places, m.near.index!.array, (i) => places[i].y < 0.94 && points[i].skin.some(([b, w]) => b === h.fore && w > 0.5), h.list.map((f) => f.line[3])));
  points.forEach(({ at: p, skin: was }, i) => {
    const on = new Map<number, number>(was);
    const give = (from: number, to: Array<[number, number]>): void => {
      const all = on.get(from);
      if (!all) return;
      on.delete(from);
      for (const [b, k] of to) if (k * all > 0.004) on.set(b, (on.get(b) ?? 0) + k * all);
    };
    if (on.has(head) && p.z > 0 && p.y < 1.76) {
      const down = jawShare(p), rest = skin.map((b) => b.share(p)), sum = rest.reduce((a, b) => a + b, 0), cut = Math.max(1, sum);
      const left = 1 - sum / cut;
      give(head, [[head, left * (1 - down)], [jaw, left * down], ...skin.map((b, k): [number, number] => [b.bone, rest[k] / cut])]);
    }
    for (const [side, h] of hands.entries()) {
      if (!on.has(h.fore)) continue;
      if (p.y > 0.935) {
        const turned = ramp(p.y, h.top - 0.05, 0.945);
        give(h.fore, [[h.fore, 1 - turned], [h.roll, turned]]);
        continue;
      }
      const arm = ramp(p.y, 0.878, 0.932);
      let near: (ReturnType<typeof onFinger> & { k: number }) | null = null;
      h.list.forEach(({ line, f }, k) => {
        if (whose[side][i] >= 0 && whose[side][i] !== k) return;
        const q = onFinger(p, line);
        // The thumb begins in the ball of the hand, thicker than the rest.
        if (f === 'thumb' && q.joint === 0) q.d *= 0.62;
        if (!near || q.d < near.d) near = { ...q, k };
      });
      const q = near! as ReturnType<typeof onFinger> & { k: number }, thumb = q.k === 0, b = h.list[q.k].bones;
      const long = (j: number): number => { const [u, v] = [h.list[q.k].line[j], h.list[q.k].line[j + 1]]; return Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]); };
      const held = (1 - ramp(q.d, thumb ? 0.016 : 0.0165, thumb ? 0.026 : 0.024)) * (q.joint ? 1 : thumb ? ramp(q.along, -0.004, 0.03) : ramp(q.along, 0.002, 0.02));
      // Shared with the next or the last joint close to it, so the skin bends rather than breaks.
      const S = 0.007, w = [0, 0, 0];
      w[q.joint] = 1;
      if (q.joint < 2 && long(q.joint) - q.along < S) w[q.joint + 1] = 0.5 * (1 - (long(q.joint) - q.along) / S);
      else if (q.joint > 0 && q.along < S) w[q.joint - 1] = 0.5 * (1 - Math.max(0, q.along) / S);
      w[q.joint] = 1 - w.reduce((a, x, j) => a + (j === q.joint ? 0 : x), 0);
      if (arm < 0.3 && held < 0.5) h.palm.push(p);
      give(h.fore, [[h.roll, arm], [h.hand, (1 - arm) * (1 - held)], ...b.map((bone, j): [number, number] => [bone, (1 - arm) * held * w[j]])]);
    }
    const top = [...on].sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((a, [, w]) => a + w, 0) || 1;
    top.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w / all; });
  });
  const skinned = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const c = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) c.setAttribute(k, a);
    c.setAttribute('skinIndex', six);
    c.setAttribute('skinWeight', swt);
    c.setIndex(g.index);
    for (const q of g.groups) c.addGroup(q.start, q.count, q.materialIndex);
    c.boundingSphere = g.boundingSphere;
    return c;
  };
  const six = new THREE.BufferAttribute(si, 4), swt = new THREE.BufferAttribute(sw, 4);
  r = { ...m, near: skinned(m.near), far: skinned(m.far), bones, inverses, rigged: { L: hands[0].palm, R: hands[1].palm } };
  made.set(m, r);
  return r;
}

/** With its model off the graphics card. */
export function restRig(m: CastModel): void {
  const r = made.get(m);
  r?.near.dispose();
  r?.far.dispose();
}

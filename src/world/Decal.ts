// Lettering, badges and patches laid on the cloth of a finished model: a small
// grid projected onto the figure as it stands at rest, moving with the same bones.

import * as THREE from 'three';
import type { CastModel } from './Cast';

export type DecalSide = 'front' | 'back' | 'left' | 'right'; // the wearer's left and right

interface Rest {
  pos: Float32Array; // every corner of the near mesh, standing at rest
  index: ArrayLike<number>;
  skin: THREE.BufferAttribute;
  weight: THREE.BufferAttribute;
  inverses: THREE.Matrix4[]; // from the rest pose to each bone
}
const rests = new WeakMap<CastModel, Rest>();

function restOf(model: CastModel): Rest {
  let r = rests.get(model);
  if (r) return r;
  const at: THREE.Vector3[] = [];
  model.bones.forEach((b, i) => { at[i] = b.at.clone(); });
  const done = new Set<number>();
  const settle = (i: number): THREE.Vector3 => {
    const parent = model.bones[i].parent;
    if (!done.has(i)) {
      done.add(i);
      if (parent >= 0) at[i].add(settle(parent));
    }
    return at[i];
  };
  const inverses = model.bones.map((_, i) => new THREE.Matrix4().makeTranslation(settle(i).clone().negate()));
  const carry = model.bones.map((_, i) => new THREE.Matrix4().makeTranslation(at[i]).multiply(model.inverses[i]));
  const p = model.near.attributes.position as THREE.BufferAttribute;
  const skin = model.near.attributes.skinIndex as THREE.BufferAttribute;
  const weight = model.near.attributes.skinWeight as THREE.BufferAttribute;
  const pos = new Float32Array(p.count * 3);
  const v = new THREE.Vector3(), q = new THREE.Vector3(), sum = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    sum.set(0, 0, 0);
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const w = weight.getComponent(i, k);
      if (!w) continue;
      total += w;
      sum.addScaledVector(q.copy(v).applyMatrix4(carry[skin.getComponent(i, k)]), w);
    }
    sum.divideScalar(total || 1).toArray(pos, i * 3);
  }
  r = { pos, index: model.near.index!.array, skin, weight, inverses };
  rests.set(model, r);
  return r;
}

export interface RestPoint {
  at: THREE.Vector3;
  skin: Array<[bone: number, weight: number]>;
}

/** Every corner of the figure as it stands at rest, with the bones that move it. */
export function restPoints(model: CastModel): RestPoint[] {
  const { pos, skin, weight } = restOf(model);
  return Array.from({ length: skin.count }, (_, i) => {
    const s: RestPoint['skin'] = [];
    for (let k = 0; k < 4; k++) if (weight.getComponent(i, k) > 0) s.push([skin.getComponent(i, k), weight.getComponent(i, k)]);
    return { at: new THREE.Vector3().fromArray(pos, i * 3), skin: s };
  });
}

/** The loose pieces of a model at rest: for every corner the extent of the piece it is on. */
export function looseParts(at: THREE.Vector3[], index: ArrayLike<number>): THREE.Box3[] {
  const up = at.map((_, i) => i), root = (i: number): number => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  // Corners in one place are one, though the texture has a seam there.
  const seen = new Map<string, number>();
  at.forEach((p, i) => {
    const key = p.toArray().map((x) => Math.round(x * 5000)).join(), first = seen.get(key);
    if (first === undefined) seen.set(key, i);
    else up[root(i)] = root(first);
  });
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) up[root(index[t + k])] = root(index[t]);
  const box = new Map<number, THREE.Box3>();
  at.forEach((p, i) => {
    const r = root(i);
    if (!box.has(r)) box.set(r, new THREE.Box3());
    box.get(r)!.expandByPoint(p);
  });
  return at.map((_, i) => box.get(root(i))!);
}

/** Inverse binds for a skeleton that carries these pieces. */
export const restInverses = (model: CastModel): THREE.Matrix4[] => restOf(model).inverses;

/**
 * A `w` x `h` piece centred on (`u`, `y`), where u runs along x (front, back) or z (left, right),
 * seen upright by someone facing that side.
 */
export function layOn(model: CastModel, u: number, y: number, w: number, h: number, side: DecalSide, out: number): THREE.BufferGeometry {
  const { pos, index, skin, weight } = restOf(model);
  const across = side === 'front' || side === 'back';
  const U = across ? 0 : 2, D = across ? 2 : 0;
  const toward = side === 'front' || side === 'left' ? 1 : -1; // which way the surface faces
  const run = side === 'front' || side === 'right' ? 1 : -1; // which way the picture's x runs
  const nx = Math.max(6, Math.ceil(w / 0.014)), ny = Math.max(4, Math.ceil(h / 0.014));
  // Only the triangles in front of the piece matter.
  const near: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    let u0 = Infinity, u1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const i = index[t + k] * 3;
      u0 = Math.min(u0, pos[i + U]); u1 = Math.max(u1, pos[i + U]);
      y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]);
    }
    if (u1 > u - w / 2 && u0 < u + w / 2 && y1 > y - h / 2 && y0 < y + h / 2) near.push(t);
  }
  const n = (nx + 1) * (ny + 1);
  const P = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), idx: number[] = [];
  let depth = -Infinity;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const a = j * (nx + 1) + i;
    const px = u + run * w * (i / nx - 0.5), py = y + h * (j / ny - 0.5);
    let best = -Infinity, hit = -1, ba = 0, bb = 0, bc = 0;
    for (const t of near) {
      const A = index[t] * 3, B = index[t + 1] * 3, C = index[t + 2] * 3;
      const ax = pos[A + U] - px, ay = pos[A + 1] - py, bx = pos[B + U] - px, by = pos[B + 1] - py, cx = pos[C + U] - px, cy = pos[C + 1] - py;
      const wa = bx * cy - by * cx, wb = cx * ay - cy * ax, wc = ax * by - ay * bx, s = wa + wb + wc;
      if (Math.abs(s) < 1e-12 || wa * s < 0 || wb * s < 0 || wc * s < 0) continue;
      const d = ((pos[A + D] * wa + pos[B + D] * wb + pos[C + D] * wc) / s) * toward;
      if (d > best) [best, hit, ba, bb, bc] = [d, t, wa / s, wb / s, wc / s];
    }
    if (hit >= 0) {
      depth = best;
      const bones = new Map<number, number>();
      [ba, bb, bc].forEach((f, k) => {
        for (let q = 0; q < 4; q++) {
          const g = f * weight.getComponent(index[hit + k], q);
          if (g > 0) { const b = skin.getComponent(index[hit + k], q); bones.set(b, (bones.get(b) ?? 0) + g); }
        }
      });
      const top = [...bones].sort((x, z) => z[1] - x[1]).slice(0, 4);
      const all = top.reduce((x, z) => x + z[1], 0) || 1;
      top.forEach(([b, g], q) => { si[a * 4 + q] = b; sw[a * 4 + q] = g / all; });
    } else if (a > 0) {
      si.copyWithin(a * 4, (a - 1) * 4, a * 4); // past the edge: carry on from the last point
      sw.copyWithin(a * 4, (a - 1) * 4, a * 4);
    }
    P[a * 3 + U] = px;
    P[a * 3 + 1] = py;
    P[a * 3 + D] = (Number.isFinite(depth) ? depth : 0) * toward;
    uv[a * 2] = i / nx;
    uv[a * 2 + 1] = j / ny;
    if (i < nx && j < ny) {
      const c = a + nx + 1;
      idx.push(a, a + 1, c + 1, a, c + 1, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Lift it off the cloth along the surface.
  const N = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] += N.getComponent(i, k) * out;
  return g;
}

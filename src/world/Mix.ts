// The attendant in clothes of several outfits: one figure put together from the finished models
// (public/cast/mc-*.glb). They are the same person on the same skeleton, and in each of them the shirt,
// the trousers and the shoes are loose pieces, so those of one fit those of another. The head and
// the arms come with the shirt, whose collar and sleeves they are cut to.

import * as THREE from 'three';
import type { CastModel } from './Cast';
import { restInverses, restPoints } from './Decal';

type Piece = 'top' | 'bottom' | 'shoe' | 'shin';

/** Long trousers end here (metres above the ground), just clear of a low shoe. */
const HEM = 0.24;
/** A shoe that comes higher than this is a high one; long trousers hide it from here up. */
const SHAFT = 0.18;
const ramp = (v: number, from: number, to: number): number => Math.min(1, Math.max(0, (v - from) / (to - from)));

interface Cut {
  piece: Piece[]; // of every corner
  at: THREE.Vector3[]; // every corner, standing at rest
  shorts: boolean;
}
const cuts = new WeakMap<CastModel, Cut>();

/** Which piece each corner of a model belongs to, by where the loose piece it is on begins and ends. */
function cut(m: CastModel): Cut {
  let c = cuts.get(m);
  if (c) return c;
  const at = restPoints(m).map((p) => p.at), index = m.near.index!.array;
  const up = at.map((_, i) => i);
  const root = (i: number): number => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  // Corners in one place are one, though the texture has a seam there.
  const seen = new Map<string, number>();
  at.forEach((p, i) => {
    const key = `${Math.round(p.x * 5000)},${Math.round(p.y * 5000)},${Math.round(p.z * 5000)}`, first = seen.get(key);
    if (first === undefined) seen.set(key, i);
    else up[root(i)] = root(first);
  });
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) up[root(index[t + k])] = root(index[t]);
  const span = new Map<number, [number, number]>();
  at.forEach((p, i) => {
    const s = span.get(root(i)) ?? [Infinity, -Infinity];
    span.set(root(i), [Math.min(s[0], p.y), Math.max(s[1], p.y)]);
  });
  const piece = at.map((_, i): Piece => {
    const [low, high] = span.get(root(i))!;
    return low > 0.6 ? 'top' : high > 0.8 ? 'bottom' : high < 0.25 ? 'shoe' : 'shin';
  });
  cuts.set(m, (c = { piece, at, shorts: piece.includes('shin') }));
  return c;
}

/** One figure in the shirt of `top`, the trousers of `bottom` and the shoes of `shoes`. */
export function mix(top: CastModel, bottom: CastModel, shoes: CastModel): CastModel {
  const legs = cut(bottom).shorts, shoe = cut(shoes);
  // The leg goes into a high shoe, and a high shoe into long trousers: what is hidden is drawn in toward the
  // middle of the shaft, or it would come through; and nothing is kept of what is far inside.
  const high = shoe.at.reduce((y, p, i) => (shoe.piece[i] === 'shoe' ? Math.max(y, p.y) : y), 0), tall = high > SHAFT, skin = tall ? high - 0.075 : 0;
  const shaft = [1, -1].map((side) => {
    const box = new THREE.Box3().setFromPoints(shoe.at.filter((p, i) => shoe.piece[i] === 'shoe' && p.x * side > 0 && p.y > high - 0.07));
    return box.getCenter(new THREE.Vector3());
  });
  const tuck = (p: THREE.Vector3, piece: Piece): THREE.Vector3 => {
    const k = !tall ? 0 : piece === 'shin' ? 0.4 * ramp(p.y, high - 0.03, high - 0.06) : piece === 'shoe' && !legs ? 0.3 * ramp(p.y, 0.105, 0.145) : 0;
    const mid = shaft[p.x > 0 ? 0 : 1];
    return k ? new THREE.Vector3(p.x + (mid.x - p.x) * k, p.y, p.z + (mid.z - p.z) * k) : p;
  };
  // Bare legs below shorts are their own; above a low shoe under long trousers, the ankles of the shoe's.
  const parts: Array<[CastModel, (p: Piece, y: number) => boolean]> = [
    [top, (p) => p === 'top'],
    [bottom, (p, y) => p === 'bottom' || (legs && p === 'shin' && y > skin)],
    [shoes, (p, y) => (p === 'shoe' && (legs || !tall || y < SHAFT)) || (!legs && p === 'shin' && y < HEM)],
  ];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], bone: number[] = [], weight: number[] = [];
  const lists = { near: [] as number[], far: [] as number[] };
  const near = new THREE.BufferGeometry(), far = new THREE.BufferGeometry();
  parts.forEach(([m, keep], part) => {
    const { piece, at } = cut(m), a = m.near.attributes as Record<string, THREE.BufferAttribute>, to = new Map<number, number>();
    const corner = (i: number): number => {
      let n = to.get(i);
      if (n !== undefined) return n;
      to.set(i, (n = pos.length / 3));
      const p = tuck(at[i], piece[i]);
      pos.push(p.x, p.y, p.z);
      nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      uv.push(a.uv.getX(i), a.uv.getY(i));
      for (let k = 0; k < 4; k++) {
        bone.push(a.skinIndex.getComponent(i, k));
        weight.push(a.skinWeight.getComponent(i, k));
      }
      return n;
    };
    for (const [g, name] of [[near, 'near'], [far, 'far']] as const) {
      const from = m[name].index!.array, list = lists[name], start = list.length;
      for (let t = 0; t < from.length; t += 3) {
        const [p, q, r] = [from[t], from[t + 1], from[t + 2]];
        if (keep(piece[p], Math.max(at[p].y, at[q].y, at[r].y))) list.push(corner(p), corner(q), corner(r));
      }
      g.addGroup(start, list.length - start, part);
    }
  });
  const shared = {
    position: new THREE.Float32BufferAttribute(pos, 3), normal: new THREE.Float32BufferAttribute(nor, 3), uv: new THREE.Float32BufferAttribute(uv, 2),
    skinIndex: new THREE.Uint16BufferAttribute(bone, 4), skinWeight: new THREE.Float32BufferAttribute(weight, 4),
  };
  for (const [g, name] of [[near, 'near'], [far, 'far']] as const) {
    for (const [k, v] of Object.entries(shared)) g.setAttribute(k, v);
    g.setIndex(lists[name]);
    g.boundingSphere = top.near.boundingSphere;
  }
  return { ...top, near, far, material: parts.map(([m]) => m.material as THREE.Material), inverses: restInverses(top), dyes: undefined, sphere: undefined };
}

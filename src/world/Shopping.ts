// What people carry in a minimarket: something off the shelf, then the carrier bag.
// One geometry for each and one material a colour, shared by everybody.

import * as THREE from 'three';
import { BAG } from '../sim/Mart';

let pack: THREE.BufferGeometry | null = null, bag: THREE.BufferGeometry | null = null;
const materials = new Map<number, THREE.MeshStandardMaterial>();

/** A thin carrier bag hanging from the fist: two handles, wider and fuller below. */
function carrier(): THREE.BufferGeometry {
  // Half width and half depth on the way down (m).
  const rows = [[0, 0.012, 0.01], [-0.09, 0.05, 0.022], [-0.13, 0.085, 0.045], [-0.24, 0.1, 0.06], [-0.31, 0.09, 0.055], [-0.33, 0.05, 0.03]];
  const N = 14, pos: number[] = [], index: number[] = [];
  rows.forEach(([y, a, b], r) => {
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2, crease = 1 + 0.07 * Math.sin(i * 2.4 + r * 1.3);
      pos.push(Math.sin(t) * b * crease, y, Math.cos(t) * a * crease);
      if (r === rows.length - 1) continue;
      const j = (i + 1) % N, p = r * N;
      index.push(p + i, p + N + i, p + j, p + j, p + N + i, p + N + j);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function shopping(goods: number): THREE.Mesh {
  let m = materials.get(goods);
  if (!m) materials.set(goods, (m = new THREE.MeshStandardMaterial({ color: goods === BAG ? 0xf2f1ec : goods, roughness: goods === BAG ? 0.45 : 0.6, side: THREE.DoubleSide })));
  const mesh = new THREE.Mesh(goods === BAG ? (bag ??= carrier()) : (pack ??= new THREE.BoxGeometry(0.05, 0.15, 0.1)), m);
  mesh.castShadow = true;
  return mesh;
}

// Draws every street prop of all loaded map with a fixed number of draw calls.
// Props close by are drawn in full and cast shadows; further out a simplified
// version stands in; small things past their range are not drawn at all.

import * as THREE from 'three';
import type { Materials } from './Materials';
import { propParts, type PropField, type PropKey } from './Props';

/** Metres: [full detail and shadows up to, drawn at all up to]. */
const BIG: [number, number] = [46, 400];
const MID: [number, number] = [32, 190];
const SMALL: [number, number] = [24, 105];
const RANGE: Record<PropKey, [number, number]> = {
  treeRound: BIG, treeTall: BIG, treeWide: BIG, palm: BIG, banana: MID, shrub: SMALL, weeds: [22, 60], pot: SMALL, pole: BIG, lamp: BIG,
  bin: SMALL, bench: SMALL, cart: MID, stool: SMALL, table: SMALL, cone: MID, bollard: SMALL, signNoPark: MID, signParking: MID,
  flag: MID, freezer: SMALL, galon: SMALL, signal: BIG, motor: [24, 120], scooter: [24, 120],
  spanduk: MID, spanduk2: MID, spanduk3: MID, spanduk4: MID, billboard: BIG, festive: [40, 260],
};
/** Too flat or too thin for their shadow to be worth a second drawing. */
const NO_SHADOW = new Set<PropKey>(['weeds']);

/** Body colours of parked motorbikes: mostly black, as on any Jakarta street. */
const BIKES = [0x101114, 0x101114, 0x15171c, 0xa3161c, 0xd9dadb, 0x1d3f86, 0x5d6166, 0x2a2c30].map((h) => new THREE.Color(h));

/** The place decides the colour, so a bike never changes it. */
export function bikeColor(x: number, z: number): THREE.Color {
  return BIKES[Math.abs(Math.round(x * 13 + z * 7)) % BIKES.length];
}

class Slot {
  readonly meshes: THREE.InstancedMesh[] = [];
  private cap = 0;
  private matrix = new Float32Array(0);
  private color = new Float32Array(0);
  /** Own paint colour per instance, for the `gloss` part. */
  private body = new Float32Array(0);
  count = 0;

  constructor(private key: PropKey, private far: boolean, private mats: Materials, private group: THREE.Group) {}

  reserve(n: number): void {
    this.count = 0;
    if (n <= this.cap) return;
    this.cap = Math.ceil(n * 1.4) + 8;
    this.matrix = new Float32Array(this.cap * 16);
    this.color = new Float32Array(this.cap * 3);
    this.body = new Float32Array(this.cap * 3);
    for (const m of this.meshes.splice(0)) {
      m.removeFromParent();
      m.dispose();
    }
    // All parts of a prop share one set of placements.
    const im = new THREE.InstancedBufferAttribute(this.matrix, 16).setUsage(THREE.DynamicDrawUsage);
    const ic = new THREE.InstancedBufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage);
    const ib = new THREE.InstancedBufferAttribute(this.body, 3).setUsage(THREE.DynamicDrawUsage);
    for (const part of propParts(this.far)[this.key]) {
      const mesh = new THREE.InstancedMesh(part.geo, this.mats[part.mat], 0);
      mesh.instanceMatrix = im;
      mesh.instanceColor = part.mat === 'gloss' ? ib : ic;
      const flat = part.mat === 'pool' || part.mat === 'decals';
      mesh.castShadow = !this.far && !flat && !NO_SHADOW.has(this.key);
      mesh.receiveShadow = !this.far && part.mat !== 'pool';
      mesh.frustumCulled = false; // always gathered round the viewer
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
  }
  push(m: Float32Array, at: number, tint: number): void {
    const i = this.count++;
    const o = i * 16;
    for (let k = 0; k < 16; k++) this.matrix[o + k] = m[at + k];
    this.color[i * 3] = this.color[i * 3 + 1] = this.color[i * 3 + 2] = tint;
    const c = bikeColor(m[at + 12], m[at + 14]);
    this.body.set([c.r, c.g, c.b], i * 3);
  }
  flush(): void {
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }
}

export class PropRenderer {
  readonly group = new THREE.Group();
  private slots = new Map<PropKey, [Slot, Slot]>();
  private at = { x: Infinity, z: Infinity };
  private dirty = true;

  constructor(private mats: Materials) {}

  /** Placements changed: sort them again at the next update. */
  touch(): void {
    this.dirty = true;
  }

  update(viewer: { x: number; z: number }, fields: PropField[]): void {
    if (!this.dirty && Math.hypot(viewer.x - this.at.x, viewer.z - this.at.z) < 2.5) return;
    this.dirty = false;
    this.at = { x: viewer.x, z: viewer.z };
    const keys = new Set<PropKey>(this.slots.keys());
    for (const f of fields) for (const k of f.keys()) keys.add(k);
    for (const key of keys) {
      const [near, end] = RANGE[key];
      let n = 0, m = 0;
      const lists = fields.map((f) => f.list(key)).flatMap((l) => (l ? [l] : []));
      const n2 = near * near, e2 = end * end;
      for (const l of lists) {
        const mm = l.packed();
        for (let i = 0; i < l.tint.length; i++) {
          const dx = mm[i * 16 + 12] - viewer.x, dz = mm[i * 16 + 14] - viewer.z;
          const d = dx * dx + dz * dz;
          if (d < n2) n++;
          else if (d < e2) m++;
        }
      }
      let s = this.slots.get(key);
      if (!s) this.slots.set(key, (s = [new Slot(key, false, this.mats, this.group), new Slot(key, true, this.mats, this.group)]));
      s[0].reserve(n);
      s[1].reserve(m);
      for (const l of lists) {
        const mm = l.packed();
        for (let i = 0; i < l.tint.length; i++) {
          const dx = mm[i * 16 + 12] - viewer.x, dz = mm[i * 16 + 14] - viewer.z;
          const d = dx * dx + dz * dz;
          if (d < n2) s[0].push(mm, i * 16, l.tint[i]);
          else if (d < e2) s[1].push(mm, i * 16, l.tint[i]);
        }
      }
      s[0].flush();
      s[1].flush();
    }
  }
}

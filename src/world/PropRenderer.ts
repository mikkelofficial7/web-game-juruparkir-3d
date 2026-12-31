// Draws every street prop of all loaded map with a fixed number of draw calls.
// Props close by are drawn in full and cast shadows; further out a simplified
// version stands in; small things past their range are not drawn at all.

import * as THREE from 'three';
import { GRAPHICS } from '../game/Graphics';
import type { Materials } from './Materials';
import { TOMBS, type TombKey } from './Tombs';
import { propParts, type PropField, type PropKey, type Tier } from './Props';

/** Metres: [full detail and shadows up to, drawn at all up to]. */
const BIG: [number, number] = [46, 400];
const MID: [number, number] = [32, 190];
const SMALL: [number, number] = [24, 105];
/** Trees further off than this (m, against the normal) are a few leaves on a stick. */
const HORIZON = 105;
const TREES = new Set<PropKey>(['treeRound', 'treeTall', 'treeWide', 'palm']);
/** Things with a body stay drawn wherever the player could walk or drive into them. */
const TOUCHABLE = 45;
const TOMB: [number, number] = [26, 180];
const RANGE: Record<PropKey, [number, number]> = {
  ...(Object.fromEntries(TOMBS.map((k) => [k, TOMB])) as Record<TombKey, [number, number]>),
  treeRound: BIG, treeTall: BIG, treeWide: BIG, palm: BIG, banana: MID, shrub: SMALL, rock: SMALL, weeds: [22, 60], pot: SMALL, pole: BIG, lamp: BIG,
  bin: SMALL, bench: SMALL, cart: MID, stool: SMALL, table: SMALL, cone: MID, bollard: SMALL, signNoPark: MID, signParking: MID,
  flag: MID, freezer: SMALL, galon: SMALL, signal: BIG, highLamp: BIG, mast: BIG, crossGate: MID, pylon: [70, 700], pylonPole: [70, 700], motor: [24, 120], scooter: [24, 120],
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

  constructor(private key: PropKey, private tier: Tier, private mats: Materials, private group: THREE.Group) {}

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
    for (const part of propParts(this.tier)[this.key]) {
      const mesh = new THREE.InstancedMesh(part.geo, this.mats[part.mat], 0);
      mesh.instanceMatrix = im;
      mesh.instanceColor = part.mat === 'gloss' ? ib : ic;
      const flat = part.mat === 'pool' || part.mat === 'decals' || part.mat === 'inscription';
      mesh.castShadow = !this.tier && !flat && !NO_SHADOW.has(this.key);
      mesh.receiveShadow = !this.tier && part.mat !== 'pool';
      mesh.frustumCulled = false; // always gathered round the viewer
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
  }
  /** `aside`: this far from its place (m), for a second one beside it. */
  push(m: Float32Array, at: number, tint: number, aside = 0): void {
    const i = this.count++;
    const o = i * 16;
    for (let k = 0; k < 16; k++) this.matrix[o + k] = m[at + k];
    if (aside) this.matrix[o + 12] += aside;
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
  private slots = new Map<PropKey, Slot[]>();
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
    const { props, weeds, far } = GRAPHICS.now;
    const keys = new Set<PropKey>(this.slots.keys());
    for (const f of fields) for (const k of f.keys()) keys.add(k);
    for (const key of keys) {
      const [full, most] = RANGE[key];
      const near = full * props, n2 = near * near;
      // Trees, poles and lamps are seen as far as the view goes, in every preset.
      const end = RANGE[key] === BIG ? Math.max(most * Math.min(1, props), Math.min(most, far)) : Math.max(TOUCHABLE, most * props);
      // Weeds are the only plants nobody can bump into, so only they are thinned out.
      const share = key === 'weeds' ? weeds : 1;
      const copies = Math.ceil(share);
      const kept = (x: number, z: number, copy: number) => share - copy >= 1 || Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 < share - copy;
      const e2 = end * end;
      const n3 = TREES.has(key) ? (HORIZON * props) ** 2 : Infinity;
      const tier = (d: number) => (d < n2 ? 0 : d < n3 ? 1 : 2);
      const need = [0, 0, 0];
      const lists = fields.map((f) => f.list(key)).flatMap((l) => (l ? [l] : []));
      for (const l of lists) {
        const mm = l.packed();
        for (let i = 0; i < l.tint.length; i++) {
          const dx = mm[i * 16 + 12] - viewer.x, dz = mm[i * 16 + 14] - viewer.z;
          const d = dx * dx + dz * dz;
          if (d >= e2) continue;
          need[tier(d)] += copies;
        }
      }
      let s = this.slots.get(key);
      if (!s) this.slots.set(key, (s = ([0, 1, 2] as const).map((t) => new Slot(key, t, this.mats, this.group))));
      const slots = s;
      slots.forEach((q, i) => q.reserve(need[i]));
      for (const l of lists) {
        const mm = l.packed();
        for (let i = 0; i < l.tint.length; i++) {
          const dx = mm[i * 16 + 12] - viewer.x, dz = mm[i * 16 + 14] - viewer.z;
          const d = dx * dx + dz * dz;
          if (d >= e2) continue;
          for (let c = 0; c < copies; c++) if (kept(mm[i * 16 + 12], mm[i * 16 + 14], c)) slots[tier(d)].push(mm, i * 16, l.tint[i], c * 0.22);
        }
      }
      for (const q of slots) q.flush();
    }
  }
}

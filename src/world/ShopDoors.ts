// The glass doors of the shops one can walk into: two leaves that swing in (sim/Door).

import * as THREE from 'three';
import type { ShopDoor } from '../sim/Door';
import type { Mart } from '../sim/Mart';
import { MeshBatch, rgb } from './MeshBatch';

const FRAME = rgb(0x4b5154), GRIP = rgb(0xd4d7d8);
/** Seen from this far (m). */
const SEEN = 60;

export class ShopDoors {
  private shown = new Map<Mart, { group: THREE.Group; leaves: THREE.Group[]; made: THREE.BufferGeometry[] }>();
  private frame = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
  private glass = new THREE.MeshStandardMaterial({ color: 0xbfd4d6, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });

  constructor(private scene: THREE.Object3D) {}

  sync(marts: readonly Mart[], viewer: { x: number; z: number }): void {
    for (const [m, v] of this.shown) if (!marts.includes(m) || Math.hypot(m.front.x - viewer.x, m.front.z - viewer.z) > SEEN + 8) this.take(m, v);
    for (const m of marts) {
      if (!m.door) continue;
      let v = this.shown.get(m);
      if (!v) {
        if (Math.hypot(m.front.x - viewer.x, m.front.z - viewer.z) > SEEN) continue;
        this.shown.set(m, (v = this.make(m.door)));
      }
      const swing = m.door.open * m.door.open * (3 - 2 * m.door.open) * 1.5;
      v.leaves[0].rotation.y = swing;
      v.leaves[1].rotation.y = -swing;
    }
  }

  /** Seen from outside x runs from the left jamb to the right one and z out of the shop. */
  private make(d: ShopDoor): { group: THREE.Group; leaves: THREE.Group[]; made: THREE.BufferGeometry[] } {
    const group = new THREE.Group(), w = Math.hypot(d.b.x - d.a.x, d.b.z - d.a.z), h = d.high - d.floor, leaf = w / 2 - 0.012, made: THREE.BufferGeometry[] = [];
    group.position.set((d.a.x + d.b.x) / 2 - d.nx * 0.08, d.floor, (d.a.z + d.b.z) / 2 - d.nz * 0.08);
    group.rotation.y = Math.atan2(d.nx, d.nz);
    const leaves = [1, -1].map((s) => {
      const g = new THREE.Group(), f = new MeshBatch(), p = new MeshBatch();
      g.position.x = (-s * w) / 2;
      const bar = (x0: number, x1: number, y0: number, y1: number, t: number, c = FRAME, z = 0) => f.box((s * (x0 + x1)) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, t, c);
      bar(0.006, 0.06, 0.01, h - 0.01, 0.04);
      bar(leaf - 0.054, leaf, 0.01, h - 0.01, 0.04);
      bar(0.06, leaf - 0.054, 0.01, 0.12, 0.04);
      bar(0.06, leaf - 0.054, h - 0.08, h - 0.01, 0.04);
      for (const z of [0.05, -0.05]) bar(leaf - 0.1, leaf - 0.075, 0.85, 1.25, 0.022, GRIP, z);
      p.quad([s * 0.06, 0.12, 0], [s * (leaf - 0.054), 0.12, 0], [s * (leaf - 0.054), h - 0.08, 0], [s * 0.06, h - 0.08, 0], [1, 1, 1]);
      for (const [b, m] of [[f, this.frame], [p, this.glass]] as const) {
        const geo = b.build();
        made.push(geo);
        g.add(new THREE.Mesh(geo, m));
      }
      group.add(g);
      return g;
    });
    this.scene.add(group);
    return { group, leaves, made };
  }

  private take(m: Mart, v: { group: THREE.Group; made: THREE.BufferGeometry[] }): void {
    v.group.removeFromParent();
    for (const g of v.made) g.dispose();
    this.shown.delete(m);
  }
  dispose(): void {
    for (const [m, v] of this.shown) this.take(m, v);
    this.frame.dispose();
    this.glass.dispose();
  }
}

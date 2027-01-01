// What moves in the shops one can walk into: the glass doors, two leaves that swing in (sim/Door), the curtains of the fitting rooms, and the chairs the barbers work at.

import * as THREE from 'three';
import type { ShopDoor } from '../sim/Door';
import type { Mart } from '../sim/Mart';
import { SEAT, seatHigh } from '../sim/BarberChair';
import { chairRest, chairSeat } from './BarberChair';
import { MeshBatch, rgb, shade } from './MeshBatch';
import { boothHigh, CURTAIN } from './Shop';

const FRAME = rgb(0x4b5154), GRIP = rgb(0xd4d7d8);
/** Seen from this far (m). */
const SEEN = 60;

interface Shown { group: THREE.Group; leaves: THREE.Group[]; curtains: THREE.Mesh[]; chairs: Array<{ seat: THREE.Mesh; rest: THREE.Mesh; floor: number }>; made: THREE.BufferGeometry[] }

export class ShopDoors {
  private shown = new Map<Mart, Shown>();
  private cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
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
        this.hang(m, v);
        this.seats(m, v);
      }
      // Drawn aside it is bunched up against the post.
      v.curtains.forEach((c, i) => c.scale.set(1 - 0.78 * m.booths![i].open, 1, 1 + 0.5 * m.booths![i].open));
      v.chairs.forEach(({ seat, rest, floor }, i) => {
        seat.position.y = floor + seatHigh(m.chairs![i].lift ?? 0);
        rest.position.z = (SEAT.in - SEAT.out) * (1 - (m.chairs![i].rest ?? 0));
      });
      const swing = m.door.open * m.door.open * (3 - 2 * m.door.open) * 1.5;
      v.leaves[0].rotation.y = swing;
      v.leaves[1].rotation.y = -swing;
    }
  }

  /** Seen from outside x runs from the left jamb to the right one and z out of the shop. */
  private make(d: ShopDoor): Shown {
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
    return { group, leaves, curtains: [], chairs: [], made };
  }

  /** The curtain of every fitting room: pleated, a hand's breadth off the floor; x runs from its post across the opening. */
  private hang(m: Mart, v: Shown): void {
    if (!m.booths) return;
    const b = new MeshBatch(), high = boothHigh(m.roof - m.floor) - 0.17, N = 40, red = rgb(0x8c2230);
    const P = (i: number, y: number): [number, number, number] => [(i / N) * CURTAIN.wide, y, Math.sin((i / N) * Math.PI * 14) * 0.028];
    for (let i = 0; i < N; i++) b.quad(P(i, 0.24), P(i + 1, 0.24), P(i + 1, high), P(i, high), shade(red, 0.82 + 0.18 * Math.sin((i / N) * Math.PI * 14)));
    const geo = b.build();
    v.made.push(geo);
    for (const o of m.booths) {
      const mesh = new THREE.Mesh(geo, this.cloth), [fx, fz] = [Math.sin(o.h), Math.cos(o.h)];
      // Facing out, its post is on the right hand of whoever stands in front of it, against the wall on the left.
      const side = -CURTAIN.wide / 2 + CURTAIN.aside;
      mesh.position.set(o.x + fx * CURTAIN.ahead + fz * side, m.floor + o.storey * (m.rise ?? 0), o.z + fz * CURTAIN.ahead - fx * side);
      mesh.rotation.y = o.h;
      this.scene.add(mesh);
      v.curtains.push(mesh);
    }
  }

  /** What goes up and down of every barber's chair, and on it the footrest that slides out. */
  private seats(m: Mart, v: Shown): void {
    if (!m.chairs) return;
    const [top, low] = [chairSeat, chairRest].map((draw) => {
      const b = new MeshBatch();
      draw(b, (x, y, z) => [x, y, z]);
      const geo = b.build();
      v.made.push(geo);
      return geo;
    });
    for (const c of m.chairs) {
      const seat = new THREE.Mesh(top, this.frame), rest = new THREE.Mesh(low, this.frame);
      for (const o of [seat, rest]) o.castShadow = o.receiveShadow = true;
      seat.position.set(c.x, 0, c.z);
      seat.rotation.y = c.h;
      seat.add(rest);
      this.scene.add(seat);
      v.chairs.push({ seat, rest, floor: m.floor + c.storey * (m.rise ?? 0) });
    }
  }

  private take(m: Mart, v: Shown): void {
    v.group.removeFromParent();
    for (const c of v.chairs) c.seat.removeFromParent();
    for (const c of v.curtains) c.removeFromParent();
    for (const g of v.made) g.dispose();
    this.shown.delete(m);
  }
  dispose(): void {
    for (const [m, v] of this.shown) this.take(m, v);
    this.frame.dispose();
    this.glass.dispose();
    this.cloth.dispose();
  }
}

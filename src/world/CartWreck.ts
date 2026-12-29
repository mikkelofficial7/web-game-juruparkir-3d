// What is left of a food cart after a vehicle ran into it: the cart goes over
// away from the blow, a wheel comes off, and planks, tins and food fly about.

import * as THREE from 'three';
import { GRAPHICS } from '../game/Graphics';
import type { VendorType } from '../game/VendorTypes';
import { VendorCartView } from './VendorCart';

const BITS = 46;
const COLOURS = [0x9a6b3f, 0x7c5230, 0xb58552, 0xc9c6bd, 0x9aa1a5, 0xd8432f, 0xf0b429, 0x6fae3e, 0xf3ead2, 0xe07a2c];
const box = new THREE.BoxGeometry(1, 1, 1);
const paint = new THREE.MeshStandardMaterial({ roughness: 0.8 });
const DOWN = 1.42; // radians: on its side

interface Bit { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; spin: THREE.Vector3; size: THREE.Vector3; still: boolean }

export class CartWreck {
  readonly group = new THREE.Group();
  /** Seconds since it happened. */
  age = 0;
  private cart: VendorCartView;
  private over = new THREE.Group();
  private axis: THREE.Vector3;
  private tip = 0;
  private turn = 0.6;
  private bits: Bit[] = [];
  private mesh = new THREE.InstancedMesh(box, paint, BITS);
  private m = new THREE.Matrix4();

  /** Hidden beyond the haze; the bits, too small to see, sooner. `d`: metres from whoever looks. */
  seenFrom(d: number): void {
    this.group.visible = d < GRAPHICS.view;
    this.mesh.visible = d < 60 * GRAPHICS.now.props;
    this.cart.seenFrom(d, GRAPHICS.view);
  }

  /** `h`: the way the cart points; `push`: the way it was hit; `force` in m/s. */
  constructor(type: VendorType, readonly x: number, readonly z: number, h: number, private y: number, push: { x: number; z: number }, force: number, at?: 'open' | 'closed') {
    this.cart = new VendorCartView(type, at);
    const l = Math.hypot(push.x, push.z) || 1, d = { x: push.x / l, z: push.z / l }, foot = 0.4, far = Math.min(1.1, 0.25 + force * 0.09);
    this.axis = new THREE.Vector3(d.z, 0, -d.x);
    this.over.position.set(x + d.x * (foot + far), y, z + d.z * (foot + far));
    this.cart.group.position.set(-d.x * foot, 0, -d.z * foot);
    this.cart.group.rotation.y = h;
    this.over.add(this.cart.group);
    this.group.add(this.over, this.mesh);
    this.cart.loseWheel();
    const r = () => Math.random() - 0.5, c = new THREE.Color(), kick = Math.min(6, 1.6 + force * 0.4);
    const n = (this.mesh.count = Math.round(BITS * Math.min(1, GRAPHICS.now.props + 0.1)));
    for (let i = 0; i < n; i++) {
      const plank = i < 15, size = plank ? new THREE.Vector3(0.05 + Math.random() * 0.06, 0.018, 0.25 + Math.random() * 0.45) : new THREE.Vector3(0.05, 0.05, 0.05).multiplyScalar(0.7 + Math.random() * 1.3);
      this.bits.push({
        p: new THREE.Vector3(x + r() * 0.8, y + 0.4 + Math.random() * 0.8, z + r() * 0.8), size, still: false,
        v: new THREE.Vector3(d.x * kick * Math.random() + r() * 3, 1.2 + Math.random() * 2.6, d.z * kick * Math.random() + r() * 3),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), spin: new THREE.Vector3(r() * 14, r() * 14, r() * 14),
      });
      this.mesh.setColorAt(i, c.set(COLOURS[plank ? i % 4 : i % COLOURS.length]));
    }
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.update(0, () => y);
  }

  update(dt: number, ground: (x: number, z: number) => number): void {
    this.age += dt;
    if (this.tip < DOWN) {
      // Slowly past the point of balance, then down.
      this.turn += (2 + this.tip * 9) * dt;
      this.tip = Math.min(DOWN, this.tip + this.turn * dt);
      this.over.quaternion.setFromAxisAngle(this.axis, this.tip);
      this.over.position.y = this.y + 0.1 * (this.tip / DOWN);
    }
    if (this.age > 6 && dt > 0) return; // everything lies still
    const spin = new THREE.Quaternion(), e = new THREE.Euler();
    this.bits.forEach((b, i) => {
      if (!b.still) {
        b.v.y -= 9.8 * dt;
        b.p.addScaledVector(b.v, dt);
        b.q.premultiply(spin.setFromEuler(e.set(b.spin.x * dt, b.spin.y * dt, b.spin.z * dt)));
        const floor = ground(b.p.x, b.p.z) + b.size.y / 2;
        if (b.p.y < floor && b.v.y < 0) {
          b.p.y = floor;
          b.v.set(b.v.x * 0.5, -b.v.y * 0.25, b.v.z * 0.5);
          b.spin.multiplyScalar(0.4);
          if (b.v.length() < 0.6) {
            b.still = true;
            b.q.setFromEuler(e.set(0, Math.random() * 6, 0)); // flat on the ground
          }
        }
      }
      this.mesh.setMatrixAt(i, this.m.compose(b.p, b.q, b.size));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.cart.dispose();
    this.mesh.dispose();
    this.group.removeFromParent();
  }
}

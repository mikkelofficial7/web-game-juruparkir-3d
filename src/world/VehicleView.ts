// Renders one simulated vehicle: body, spinning and steering wheels, brake
// lights, suspension, rider and the floating status badge.

import * as THREE from 'three';
import { damp } from '../game/utils';
import { bodyAt } from '../sim/LotLayout';
import type { Mover } from '../sim/Mover';
import { Human, ojekLook, randomLook } from './Human';
import type { VehicleFactory } from './VehicleFactory';

const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export class VehicleView {
  readonly group = new THREE.Group();
  private chassis = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private tail: THREE.Mesh;
  private rider: Human | null = null;
  private spin = 0;
  private pitch = 0;
  private lean = 0;
  private lastV = 0;
  private lastH = 0;

  constructor(readonly mover: Mover, private factory: VehicleFactory, passing = false) {
    const parts = factory.get(mover.def);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow;
      m.receiveShadow = shadow;
      this.chassis.add(m);
      return m;
    };
    add(parts.paint, factory.paint(mover.color));
    add(parts.trim, factory.trim);
    if (parts.glass) add(parts.glass, factory.glass);
    add(parts.decals, factory.mats.decals, false);
    add(parts.lamp, factory.lamp, false);
    this.tail = add(parts.tail, factory.tailOff, false);
    for (const p of parts.plates) {
      const m = add(factory.plate(mover.order), factory.mats.plates, false);
      m.scale.setScalar(p.w);
      m.position.set(0, p.y, p.z);
      if (!p.front) m.rotation.y = Math.PI;
    }
    for (const [x, y, z] of parts.wheels) {
      const w = new THREE.Mesh(parts.wheel, factory.trim);
      w.castShadow = true;
      w.position.set(x, y, z);
      w.rotation.order = 'YXZ';
      this.wheels.push(w);
      (mover.def.type === 'motorcycle' ? this.chassis : this.group).add(w);
    }
    if (parts.seat) {
      this.rider = new Human(passing && Math.random() < 0.5 ? ojekLook(Math.random) : randomLook(Math.random, true), factory.mats.skinned, factory.mats.decals);
      this.rider.pose = 'ride';
      this.rider.group.position.set(...parts.seat);
      this.rider.update(0, 0);
      this.chassis.add(this.rider.group);
    }
    // Contact shadow anchors the vehicle even where the sun is blocked.
    const blob = new THREE.Mesh(blobGeo, factory.mats.blob);
    blob.scale.set(mover.def.width * 1.35, 1, mover.def.length * 1.14);
    blob.position.y = 0.045;
    this.group.add(blob, this.chassis);
    this.lastH = mover.axle.h;
    this.update(0, true);
  }

  update(dt: number, occupied: boolean): void {
    const m = this.mover;
    const b = bodyAt(m.axle, m.def);
    this.group.position.set(b.x, 0, b.z);
    this.group.rotation.y = b.h;
    this.tail.material = m.braking && occupied ? this.factory.tailOn : this.factory.tailOff;
    if (this.rider) this.rider.group.visible = occupied;
    if (dt <= 0) return;
    const r = this.wheels[0].position.y;
    this.spin = (this.spin + (m.v * dt) / r) % (Math.PI * 2);
    const steered = m.def.type === 'motorcycle' ? 1 : 2;
    this.wheels.forEach((w, i) => w.rotation.set(this.spin, i < steered ? m.steer : 0, 0));

    const acc = (m.v - this.lastV) / dt;
    this.lastV = m.v;
    let dh = m.axle.h - this.lastH;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    this.lastH = m.axle.h;
    const yawRate = dh / dt;
    if (m.def.type === 'motorcycle') {
      const stand = !occupied ? -0.13 : 0; // resting on the side stand
      this.lean = damp(this.lean, stand || THREE.MathUtils.clamp(-Math.atan((m.v * yawRate) / 9.81), -0.5, 0.5), 7, dt);
      this.chassis.rotation.z = this.lean;
    } else {
      this.pitch = damp(this.pitch, THREE.MathUtils.clamp(-acc * 0.006, -0.022, 0.03), 6, dt);
      this.lean = damp(this.lean, THREE.MathUtils.clamp(m.v * yawRate * 0.006, -0.03, 0.03), 6, dt);
      this.chassis.rotation.set(this.pitch, 0, this.lean);
    }
  }

  dispose(): void {
    this.rider?.dispose();
    this.group.removeFromParent();
  }
}

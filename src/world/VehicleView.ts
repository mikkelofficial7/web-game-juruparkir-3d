// Renders one simulated vehicle: body, spinning and steering wheels, brake
// lights, suspension, rider and the floating status badge.

import * as THREE from 'three';
import { isWreck, wearKey } from '../game/Damage';
import { damp } from '../game/utils';
import { bodyAt } from '../sim/LotLayout';
import type { Mover } from '../sim/Mover';
import { Human, policeLook } from './Human';
import { driverLook } from './People';
import { NIGHT } from './SurfaceSkin';
import type { VehicleFactory, VehicleParts } from './VehicleFactory';

const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export class VehicleView {
  readonly group = new THREE.Group();
  private chassis = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private tail: THREE.Mesh;
  private lamp: THREE.Mesh;
  private beam: THREE.Mesh;
  /** Police light bar halves, flashing in turn. */
  private beacon: [THREE.Mesh, THREE.Mesh] | null = null;
  private flash = Math.random() * 2;
  private rider: Human | null = null;
  private steered: number;
  private spin = 0;
  private pitch = 0;
  private lean = 0;
  private lastV = 0;
  private lastH = 0;
  private readonly parts: VehicleParts;
  /** The damage it is drawn with; once it differs a new view is made. */
  readonly worn: string;
  private readonly wrecked: boolean;
  /** Its bonnet has just come off. */
  lost = false;
  /** Frames it has stood exactly as it is; a parked car needs no new matrices. */
  private still = 0;
  private pose = '';
  /** Ground under the front and back wheels, easing over kerbs and edges. */
  private front = 0;
  private back = 0;

  constructor(readonly mover: Mover, private factory: VehicleFactory, private ground: (x: number, z: number) => number = () => 0) {
    this.group.rotation.order = 'YXZ'; // tipped along its own length
    const parts = (this.parts = factory.damaged(mover.def, mover));
    const wreck = (this.wrecked = isWreck(mover));
    this.worn = wearKey(mover);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => {
      const m = new THREE.Mesh(geo, wreck ? (geo === parts.paint ? factory.scorched : factory.burnt) : mat);
      m.castShadow = shadow;
      m.receiveShadow = shadow;
      this.chassis.add(m);
      return m;
    };
    // How dirty this one is, fixed for its whole life.
    const grime = [...`veh-${mover.skin}`].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 3;
    add(parts.paint, factory.paint(mover.color, grime));
    add(parts.trim, factory.trim);
    if (parts.glass) add(parts.glass, factory.glass);
    if (!wreck) add(parts.decals, factory.mats.decals, false);
    this.lamp = add(parts.lamp, factory.lamp, false);
    this.tail = add(parts.tail, factory.tailOff, false);
    if (parts.beacon) this.beacon = [add(parts.beacon.red, factory.beaconOff, false), add(parts.beacon.blue, factory.beaconOff, false)];
    for (const p of wreck ? [] : parts.plates) {
      const m = add(factory.plate(mover.skin, mover.def.yellowPlate), factory.mats.plates, false);
      m.scale.setScalar(p.w);
      m.position.set(0, p.y, p.z);
      if (!p.front) m.rotation.y = Math.PI;
    }
    const steered = (this.steered = parts.steered ?? (mover.def.type === 'motorcycle' ? 1 : 2));
    parts.wheels.forEach(([x, y, z], i) => {
      const w = new THREE.Mesh((i >= steered && parts.wheelRear) || parts.wheel, wreck ? factory.burnt : factory.trim);
      w.castShadow = true;
      w.position.set(x, y, z);
      w.rotation.order = 'YXZ';
      this.wheels.push(w);
      (mover.def.type === 'motorcycle' ? this.chassis : this.group).add(w);
    });
    if (parts.seat && !wreck) {
      const look = mover.def.patrol === 'police' ? { ...policeLook(Math.random), model: 'policeBike', head: 'helmet' as const, headColor: 0xf3f4f3 } : driverLook(mover);
      this.rider = new Human(look, factory.mats.skinned, factory.mats.decals);
      this.rider.pose = 'ride';
      if (parts.ride) this.rider.mount = parts.ride;
      this.rider.group.position.set(...parts.seat);
      this.rider.update(0, 0);
      this.chassis.add(this.rider.group);
    }
    // Contact shadow anchors the vehicle even where the sun is blocked.
    const blob = new THREE.Mesh(blobGeo, factory.mats.blob);
    blob.scale.set(mover.def.width * 1.35, 1, mover.def.length * 1.14);
    blob.position.y = 0.045;
    const wide = mover.def.type === 'motorcycle' ? 2.6 : 4.6;
    this.beam = new THREE.Mesh(factory.beam, factory.mats.pool);
    this.beam.scale.set(wide, 1, wide * 2.3);
    this.beam.position.set(0, 0.06, mover.def.length / 2 - 0.5);
    this.group.add(blob, this.chassis, this.beam);
    this.lastH = mover.axle.h;
    this.update(0, true);
  }

  /** Drawn without its bonnet. */
  get open(): boolean {
    return !!this.parts.lid;
  }

  /** Where whoever rides it sits, leaning with it; null for anything without a saddle. */
  saddle(at: THREE.Object3D): { lean: number; feet: number; grip?: [number, number, number] } | null {
    const parts = this.parts;
    if (!parts.seat) return null;
    this.group.updateWorldMatrix(true, true);
    this.chassis.localToWorld(at.position.set(...parts.seat));
    this.chassis.getWorldQuaternion(at.quaternion);
    return parts.ride ?? { lean: 0.1, feet: 0 };
  }

  /** A point of the model, moved to where it is in the world. */
  place(p: THREE.Vector3): THREE.Vector3 {
    this.group.updateWorldMatrix(true, false);
    this.chassis.updateMatrixWorld(true);
    return this.chassis.localToWorld(p);
  }

  /** Where its smoke comes from. */
  engine(p: THREE.Vector3): THREE.Vector3 {
    return this.place(p.set(...(this.parts.engine ?? [0, 0.6, 0])));
  }

  update(dt: number, aboard: boolean): void {
    this.move(dt, aboard);
    const m = this.mover;
    // Someone breathing in the saddle, or anything at all changed: work it out again.
    const pose = this.rider?.group.visible ? '' : `${m.axle.x},${m.axle.z},${m.axle.h},${this.front.toFixed(4)},${this.back.toFixed(4)},${m.steer},${this.spin},${this.lean.toFixed(4)},${this.pitch.toFixed(4)}`;
    this.still = pose && pose === this.pose ? this.still + 1 : 0;
    this.pose = pose;
    this.group.matrixWorldAutoUpdate = this.still < 3;
  }

  /** On top of whatever is under its wheels, tipped where one end stands higher (half on a pavement). */
  private stand(dt: number, b: { x: number; z: number; h: number }): void {
    const { length, width } = this.mover.def, reach = length * 0.32, side = this.mover.def.type === 'motorcycle' ? 0 : width * 0.4;
    const s = Math.sin(b.h), c = Math.cos(b.h);
    const under = (d: number) => Math.max(...(side ? [-side, side] : [0]).map((w) => this.ground(b.x + s * d + c * w, b.z + c * d - s * w)));
    const [front, back] = [under(reach), under(-reach)], p = this.group.position;
    // Put somewhere else (or new): there at once.
    const k = dt <= 0 || Math.hypot(p.x - b.x, p.z - b.z) > 1.5 ? 1 : 1 - Math.exp(-(6 + Math.abs(this.mover.v) * 6) * dt);
    this.front += (front - this.front) * k;
    this.back += (back - this.back) * k;
    p.set(b.x, (this.front + this.back) / 2, b.z);
    this.group.rotation.set(-Math.atan2(this.front - this.back, reach * 2), b.h, 0);
  }

  private move(dt: number, aboard: boolean): void {
    const m = this.mover;
    const occupied = !this.wrecked && (aboard || m.ridden);
    const b = bodyAt(m.axle, m.def);
    this.stand(dt, b);
    const night = occupied && NIGHT.value > 0;
    if (!this.wrecked) this.tail.material = m.braking && occupied ? this.factory.tailOn : night ? this.factory.tailNight : this.factory.tailOff;
    if (!this.wrecked) this.lamp.material = night ? this.factory.lampOn : this.factory.lamp;
    this.beam.visible = night;
    if (this.rider) this.rider.group.visible = this.rider.group.matrixWorldAutoUpdate = occupied && !m.ridden;
    if (this.beacon && !this.wrecked && dt > 0) {
      // Red, red, blue, blue: two quick flashes each.
      this.flash = (this.flash + dt * 2.2) % 2;
      const half = this.flash < 1 ? 0 : 1;
      const on = occupied || m.ridden ? (this.flash % 1) < 0.18 || ((this.flash % 1) > 0.3 && (this.flash % 1) < 0.48) : false; // dark on an empty car
      this.beacon[0].material = on && half === 0 ? this.factory.beaconRed : this.factory.beaconOff;
      this.beacon[1].material = on && half === 1 ? this.factory.beaconBlue : this.factory.beaconOff;
    }
    if (this.wrecked) {
      // Down on its flat tyres; a motorbike lies on its side.
      if (m.def.type === 'motorcycle') {
        this.chassis.rotation.z = -1.3;
        this.chassis.position.set(-m.def.height * 0.35, 0.16, 0);
      } else {
        this.chassis.rotation.set(0.015, 0, 0.03);
        this.chassis.position.y = -0.07;
      }
      return;
    }
    if (dt <= 0) return;
    const r = this.wheels[0].position.y;
    this.spin = (this.spin + (m.v * dt) / r) % (Math.PI * 2);
    this.wheels.forEach((w, i) => w.rotation.set(this.spin, i < this.steered ? m.steer : 0, 0));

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

// Traffic cones that were kicked: they fly off tumbling, bounce, slide and stay
// lying where they end up, until nobody is looking and they are set back.

import * as THREE from 'three';
import { circleVsObb, wrapAngle, type OBB } from '../sim/obb';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { Materials } from './Materials';
import { propParts } from './Props';

const R = 0.2; // metres, round a lying cone
const MID = 0.24; // height of its balance point above the foot
const G = 9.8;
const DRAG = 5.5; // slowing down on the ground, m/s²
/** Lying on its side, from the edge of the foot to the tip. */
const FLAT = Math.PI / 2 + Math.atan((0.19 - 0.027) / 0.72);
/** Outline points relative to the balance point. */
const OUTLINE = [
  ...[-0.19, 0.19].flatMap((x) => [-0.19, 0.19].flatMap((z) => [0, 0.04].map((y) => new THREE.Vector3(x, y - MID, z)))),
  ...[-0.027, 0.027].flatMap((x) => [-0.027, 0.027].map((z) => new THREE.Vector3(x, 0.72 - MID, z))),
];
const AWAY = 25; // seconds before it may be set back

/** Something that shoves a lying cone aside. */
export interface Shover {
  box: OBB;
  vx: number;
  vz: number;
}

interface Cone {
  x: number;
  z: number;
  y: number; // balance point above the ground
  vx: number;
  vy: number;
  vz: number;
  dir: number; // heading it falls towards
  yaw: number; // its own turn about its axis, as it stood
  tilt: number;
  roll: number; // speed of the tilt
  twist: number; // speed of the heading
  age: number;
  meshes: THREE.InstancedMesh[];
  home: { x: number; z: number };
  restore: () => void;
}

export class LooseCones {
  readonly group = new THREE.Group();
  /** Hits the ground or a wall: where, and how hard (0..1). */
  onKnock: (x: number, z: number, force: number) => void = () => undefined;
  private all: Cone[] = [];
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private one = new THREE.Vector3(1, 1, 1);

  constructor(private mats: Materials, private col: CollisionWorld) {}

  /** The nearest lying cone within reach. */
  near(x: number, z: number, reach: number): Cone | null {
    let best: Cone | null = null;
    let bd = reach;
    for (const c of this.all) {
      const d = Math.hypot(c.x - x, c.z - z) - R;
      if (d < bd) [best, bd] = [c, d];
    }
    return best;
  }

  /** Take over a cone that was standing; `restore` puts it back in its place. */
  add(x: number, z: number, yaw: number, tint: number, restore: () => void): Cone {
    const meshes = propParts(false).cone.map((part) => {
      const mesh = new THREE.InstancedMesh(part.geo, this.mats[part.mat], 1);
      mesh.setColorAt(0, new THREE.Color(tint, tint, tint));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
    const c: Cone = { x, z, y: MID, vx: 0, vy: 0, vz: 0, dir: 0, yaw, tilt: 0, roll: 0, twist: 0, age: 0, meshes, home: { x, z }, restore };
    this.all.push(c);
    this.draw(c);
    return c;
  }

  /** Send it flying along a heading. */
  kick(c: Cone, heading: number, speed: number): void {
    const h = heading + (Math.random() - 0.5) * 0.35;
    // The same pose, seen from the new direction, when it is still upright.
    if (Math.abs(wrapAngle(c.tilt)) < 0.1) {
      c.yaw += c.dir - h;
      c.dir = h;
    }
    c.vx = Math.sin(h) * speed;
    c.vz = Math.cos(h) * speed;
    c.vy = 2.3 + Math.random() * 0.8;
    c.roll = (Math.cos(c.dir - h) < 0 ? -1 : 1) * (7 + Math.random() * 6);
    c.twist = (Math.random() - 0.5) * 6;
    c.age = 0;
  }

  update(dt: number, shovers: readonly Shover[], feet: ReadonlyArray<{ x: number; z: number; r: number }>, unseen: (x: number, z: number) => boolean): void {
    this.all = this.all.filter((c) => {
      c.age += dt;
      if (c.age < AWAY || !unseen(c.x, c.z) || !unseen(c.home.x, c.home.z)) return true;
      this.drop(c);
      c.restore();
      return false;
    });
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (const c of this.all) {
      const pushed = this.shove(c, shovers, feet);
      if (!pushed && !c.vx && !c.vy && !c.vz && !c.roll) continue;
      for (let i = 0; i < n; i++) this.step(c, dt / n);
      this.draw(c);
    }
  }

  /** Vehicles and feet push it out of the way; true when something did. */
  private shove(c: Cone, shovers: readonly Shover[], feet: ReadonlyArray<{ x: number; z: number; r: number }>): boolean {
    let hit = false;
    const out = (dx: number, dz: number, vx: number, vz: number, min: number) => {
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d, nz = dz / d;
      c.x += dx;
      c.z += dz;
      // At least as fast as whatever pushes it, away from its side.
      const lack = Math.max(0, vx * nx + vz * nz) + min - (c.vx * nx + c.vz * nz);
      if (lack > 0) {
        c.vx += nx * lack;
        c.vz += nz * lack;
      }
      hit = true;
    };
    for (const s of shovers) {
      const o = circleVsObb(c.x, c.z, R, s.box);
      if (o) out(o.x, o.z, s.vx, s.vz, Math.hypot(s.vx, s.vz) > 0.3 ? 0.8 : 0);
    }
    if (c.y < 0.5) for (const f of feet) {
      const dx = c.x - f.x, dz = c.z - f.z, d = Math.hypot(dx, dz), lap = R + f.r - d;
      if (lap > 0 && d > 1e-4) out((dx / d) * lap, (dz / d) * lap, 0, 0, 0.9);
    }
    return hit;
  }

  /** Height of the balance point when the lowest edge touches the ground. */
  private support(c: Cone): number {
    this.pose(c);
    let low = 0;
    for (const o of OUTLINE) low = Math.min(low, this.p.copy(o).applyQuaternion(this.q).y);
    return -low;
  }

  private step(c: Cone, dt: number): void {
    const p = { x: c.x + c.vx * dt, z: c.z + c.vz * dt };
    const want = { ...p };
    this.col.resolve(p, R);
    const dx = p.x - want.x, dz = p.z - want.z, d = Math.hypot(dx, dz);
    if (d > 1e-5) {
      const into = (c.vx * dx + c.vz * dz) / d;
      if (into < 0) {
        c.vx -= (dx / d) * into * 1.4;
        c.vz -= (dz / d) * into * 1.4;
        if (into < -1) this.onKnock(p.x, p.z, Math.min(1, -into / 5));
      }
    }
    c.x = p.x;
    c.z = p.z;
    c.vy -= G * dt;
    c.y += c.vy * dt;
    c.tilt += c.roll * dt;
    c.dir += c.twist * dt;
    const rest = this.support(c);
    if (c.y > rest) return;
    // On the ground: bounce, rub, and fall over onto the nearest side.
    if (c.vy < -1.2) {
      this.onKnock(c.x, c.z, Math.min(1, -c.vy / 5));
      c.vy *= -0.32;
      c.roll *= 0.6;
      c.twist = c.twist * 0.6 + (Math.random() - 0.5) * 3;
    } else c.vy = 0;
    c.y = rest;
    const v = Math.hypot(c.vx, c.vz);
    const k = Math.max(0, 1 - (DRAG * dt) / (v || 1));
    c.vx *= k;
    c.vz *= k;
    c.twist *= Math.exp(-4 * dt);
    const side = wrapAngle(c.tilt) >= 0 ? FLAT : -FLAT;
    const left = wrapAngle(side - c.tilt);
    c.roll += (left * 90 - c.roll * 13) * dt;
    if (v < 0.02 && c.vy === 0 && Math.abs(left) < 0.01 && Math.abs(c.roll) < 0.05) {
      c.tilt = side;
      c.vx = c.vz = c.roll = c.twist = 0;
      c.y = this.support(c);
    }
  }

  private pose(c: Cone): THREE.Quaternion {
    // Fall about the axis across `dir`; a flat side of the square foot ends up down.
    const lying = Math.min(1, Math.abs(wrapAngle(c.tilt)) / FLAT);
    const turn = wrapAngle(c.yaw * 4) / 4; // the foot looks the same every quarter turn
    this.q.setFromEuler(this.e.set(c.tilt, c.dir, 0, 'YXZ'));
    return this.q.multiply(this.spin.setFromAxisAngle(UP, turn * (1 - lying)));
  }
  private spin = new THREE.Quaternion();

  private draw(c: Cone): void {
    this.pose(c);
    // The model stands on its foot; turn it about the balance point instead.
    this.p.set(0, -MID, 0).applyQuaternion(this.q);
    this.p.x += c.x;
    this.p.y += c.y + this.col.paveAt(c.x, c.z);
    this.p.z += c.z;
    this.m.compose(this.p, this.q, this.one);
    for (const mesh of c.meshes) {
      mesh.setMatrixAt(0, this.m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private drop(c: Cone): void {
    for (const mesh of c.meshes) {
      mesh.removeFromParent();
      mesh.dispose(); // its placement only; the shape and material are shared
    }
  }

  dispose(): void {
    for (const c of this.all) this.drop(c);
    this.all = [];
    this.group.removeFromParent();
  }
}

const UP = new THREE.Vector3(0, 1, 0);

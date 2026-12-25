// The parking attendant: camera-relative movement with acceleration, collision
// against buildings, props and vehicles, and pose selection.

import * as THREE from 'three';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { Mover } from '../sim/Mover';
import { circleVsObb, type OBB } from '../sim/obb';
import { ATTENDANT, Human, type HumanPose } from '../world/Human';
import { labelTexture } from '../world/Textures';
import { CONFIG } from './GameConfig';

export interface MoveInput {
  x: number;
  y: number;
  sprint: boolean;
}

export class PlayerController {
  readonly human: Human;
  heading = 0;
  private vel = new THREE.Vector2();
  private facing: { x: number; z: number } | null = null;
  private poseHold = 0;
  private y = 0;
  private vy = 0;
  /** Landing, with how hard it was (0..1). */
  onLand: ((impact: number) => void) | null = null;

  constructor(scene: THREE.Scene, material: THREE.Material) {
    this.human = new Human(ATTENDANT, material);
    const tex = labelTexture(256, 96, (c) => {
      c.fillStyle = '#1c1d1f';
      c.font = '900 60px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('PARKIR', 128, 50);
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.1), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8 }));
    label.position.set(0, 1.27 - 1.04, -0.134);
    label.rotation.y = Math.PI;
    this.human.chest.add(label);
    scene.add(this.human.group);
  }

  get position(): THREE.Vector3 {
    return this.human.group.position;
  }
  get speed(): number {
    return this.vel.length();
  }

  get airborne(): boolean {
    return this.y > 0 || this.vy > 0;
  }

  /** Jump if standing on the ground; false when already in the air. */
  jump(): boolean {
    if (this.airborne) return false;
    this.vy = CONFIG.player.jumpSpeed;
    this.human.takeOff();
    return true;
  }

  place(x: number, z: number, heading: number): void {
    this.y = this.vy = 0;
    this.position.set(x, 0, z);
    this.heading = heading;
    this.vel.set(0, 0);
    this.human.group.rotation.y = heading;
  }

  /** Strike a pose for a moment, optionally turning toward a point. */
  gesture(pose: HumanPose, seconds: number, toward?: { x: number; z: number }): void {
    this.human.pose = pose;
    this.poseHold = seconds;
    this.facing = toward ?? null;
  }

  update(dt: number, move: MoveInput, forward: THREE.Vector3, right: THREE.Vector3, world: CollisionWorld, movers: readonly Mover[], carts: readonly OBB[] = []): void {
    const c = CONFIG.player;
    const max = move.sprint && this.poseHold <= 0 ? c.sprintSpeed : c.speed;
    const wx = (forward.x * move.y + right.x * move.x) * max;
    const wz = (forward.z * move.y + right.z * move.x) * max;
    // Little steering in the air: the run-up carries the jump.
    const rate = (Math.hypot(wx, wz) > 0.01 ? c.accel : c.decel) * dt * (this.airborne ? 0.2 : 1);
    const dx = wx - this.vel.x;
    const dz = wz - this.vel.y;
    const d = Math.hypot(dx, dz);
    if (d <= rate) this.vel.set(wx, wz);
    else this.vel.set(this.vel.x + (dx / d) * rate, this.vel.y + (dz / d) * rate);

    const before = { x: this.position.x, z: this.position.z };
    const p = { x: before.x + this.vel.x * dt, z: before.z + this.vel.y * dt };
    for (let i = 0; i < 2; i++) {
      for (const m of movers) {
        if (Math.abs(m.axle.x - p.x) > 6 || Math.abs(m.axle.z - p.z) > 6) continue;
        const push = circleVsObb(p.x, p.z, c.radius, m.body());
        if (push) {
          p.x += push.x;
          p.z += push.z;
        }
      }
      for (const b of carts) {
        const push = circleVsObb(p.x, p.z, c.radius, b);
        if (push) {
          p.x += push.x;
          p.z += push.z;
        }
      }
      world.resolve(p, c.radius);
    }
    const r = Math.hypot(p.x, p.z);
    if (r > c.roamRadius) {
      p.x *= c.roamRadius / r;
      p.z *= c.roamRadius / r;
    }
    if (this.airborne) {
      this.vy -= c.gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        const impact = Math.min(1, -this.vy / 6);
        this.y = this.vy = 0;
        this.human.land(impact);
        this.onLand?.(impact);
      }
    }
    this.human.air = this.airborne;
    this.position.set(p.x, this.y, p.z);
    // Animate from distance actually covered: no running on the spot at walls.
    const real = dt > 0 ? Math.min(this.vel.length() + 0.3, Math.hypot(p.x - before.x, p.z - before.z) / dt) : 0;

    this.poseHold -= dt;
    if (this.poseHold <= 0) {
      this.human.pose = 'stand';
      this.facing = null;
    }
    const want = this.vel.length() > 0.25 ? Math.atan2(this.vel.x, this.vel.y) : this.facing ? Math.atan2(this.facing.x - p.x, this.facing.z - p.z) : this.heading;
    const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += diff * (1 - Math.exp(-c.turnRate * dt));
    this.human.group.rotation.y = this.heading;
    this.human.update(dt, real, diff * 0.5);
  }
}

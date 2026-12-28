// Shared behaviour of everything on wheels: longitudinal control along a path
// and collision-aware sensing of what lies ahead.

import type { VehicleDef } from '../game/GameConfig';
import { CONFIG } from '../game/GameConfig';
import { bodyAt } from './LotLayout';
import { circleVsObb, obbOverlap, type OBB, type Pose } from './obb';

export interface Pedestrianish {
  x: number;
  z: number;
  r: number;
}

/** Everything that moves this frame; rebuilt by the owner each tick. */
export class DynamicWorld {
  movers: Mover[] = [];
  people: Pedestrianish[] = [];
  /**
   * Whether something at this spot may be removed without the player seeing
   * it go: out of view or far away. Always true without a viewer (tests).
   */
  canVanish: (x: number, z: number) => boolean = () => true;
}

let serial = 0;

export abstract class Mover {
  readonly id = `veh-${++serial}`;
  readonly order = serial;
  color: number;
  plate: string;
  /** Picks its number plate and how dirty it is; kept when a borrowed one is put back after a reload. */
  skin = serial;
  axle: Pose = { x: 0, z: 0, h: 0 };
  v = 0; // signed speed along the body's forward axis
  steer = 0; // front wheel angle, for rendering
  braking = false;
  blockedFor = 0;
  /** Bumped by the attendant: stands still until they move off. */
  held = false;
  /** Taken from its place by the attendant; whoever runs it leaves it alone until it is back. */
  borrowed = false;
  /** The attendant is on it now. */
  ridden = false;
  /** Height of the ground under it (a pavement), when ridden there. */
  lift = 0;
  private tie: { with: Mover; left: number } | null = null;
  /** True while this vehicle is something others should not expect to move. */
  abstract readonly parkedLike: boolean;
  /** On the open street, where stand-offs at junctions may be resolved by order. */
  abstract readonly canBreakTie: boolean;

  constructor(
    readonly key: string,
    readonly def: VehicleDef,
    rnd: () => number = Math.random,
  ) {
    this.color = def.colors[Math.floor(rnd() * def.colors.length)];
    const letters = 'ABDEFGHJKLNPRSTUVWXYZ';
    const l = () => letters[Math.floor(rnd() * letters.length)];
    this.plate = `${['B', 'D', 'F', 'B'][Math.floor(rnd() * 4)]} ${1000 + Math.floor(rnd() * 8999)} ${l()}${l()}${rnd() < 0.6 ? l() : ''}`;
  }

  get frontLen(): number {
    return this.def.length - this.def.rearOverhang;
  }

  body(pad = 0): OBB {
    return bodyAt(this.axle, this.def, pad);
  }

  get position(): { x: number; z: number } {
    const b = this.body();
    return { x: b.x, z: b.z };
  }

  /** Free travel distance along predicted poses, and the speed of the blocker. */
  protected look(predict: (d: number) => Pose, world: DynamicWorld, horizon: number, ignore?: (m: Mover) => boolean, pad = 0.1): { dist: number; speed: number; blocker: Mover | null } {
    const here = this.body(pad);
    const reach = horizon + this.frontLen + 1;
    const near = world.movers.filter((m) => {
      if (m === this || ignore?.(m) || this.breaksTie(m)) return false;
      const dx = m.axle.x - this.axle.x;
      const dz = m.axle.z - this.axle.z;
      const far = reach + m.def.length; // a bus reaches well past its rear axle
      if (dx * dx + dz * dz > far * far) return false;
      return !obbOverlap(here, m.body()); // already touching: let them separate
    });
    const people = world.people.filter((p) => Math.hypot(p.x - this.axle.x, p.z - this.axle.z) < reach && !circleVsObb(p.x, p.z, p.r, here));
    if (!near.length && !people.length) return { dist: horizon, speed: 0, blocker: null };
    const bodies = near.map((m) => m.body());
    for (let d = 0.5; d <= horizon; d += 0.6) {
      const b = bodyAt(predict(d), this.def, pad);
      for (let i = 0; i < near.length; i++) {
        if (obbOverlap(b, bodies[i])) {
          const along = Math.cos(near[i].axle.h - b.h);
          return { dist: d - 0.6, speed: Math.max(0, along * near[i].v), blocker: near[i] };
        }
      }
      for (const p of people) if (circleVsObb(p.x, p.z, p.r + 0.45 - pad, b)) return { dist: d - 0.6, speed: 0, blocker: null };
    }
    return { dist: horizon, speed: 0, blocker: null };
  }

  /** Two drivers waiting for each other at a junction: the earlier one goes. */
  private breaksTie(m: Mover): boolean {
    if (this.tie?.with === m && this.tie.left > 0) return true;
    if (!this.canBreakTie || !m.canBreakTie || this.blockedFor < 2.5 || m.blockedFor < 1.5 || this.order > m.order) return false;
    this.tie = { with: m, left: 12 }; // metres of priority, enough to clear a junction
    return true;
  }

  /** Speed that still allows stopping within `dist` behind something doing `lead`. */
  protected static stopSpeed(dist: number, lead = 0): number {
    return dist <= 0.03 ? 0 : Math.sqrt(lead * lead + 2 * CONFIG.driving.brake * 0.72 * dist);
  }

  /** Move |v| toward a target with realistic acceleration; returns metres driven. */
  protected drive(target: number, dt: number, dir: 1 | -1 = 1): number {
    const d = CONFIG.driving;
    const cur = Math.abs(this.v);
    let next: number;
    if (this.held) target = 0;
    if (this.held) next = Math.max(0, cur - d.maxBrake * 1.5 * dt);
    else if (target > cur) next = Math.min(target, cur + d.accel * dt);
    else {
      const need = cur - target > 1.2 ? d.maxBrake : d.brake;
      next = Math.max(target, cur - need * dt);
    }
    this.braking = target < cur - 0.05 || (next < 0.05 && !this.parkedLike);
    this.v = next * dir;
    if (target > 0.5 || next > 0.8) this.blockedFor = 0;
    else this.blockedFor += dt;
    const moved = ((cur + next) / 2) * dt;
    if (this.tie) this.tie.left -= moved;
    return moved;
  }

  protected steerFor(curvature: number, dt: number): void {
    const want = Math.max(-0.62, Math.min(0.62, Math.atan(curvature * this.def.wheelbase)));
    const k = 1 - Math.exp(-9 * dt);
    this.steer += (want - this.steer) * k;
  }
}

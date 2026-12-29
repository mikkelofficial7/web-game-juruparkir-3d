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
  /** What the attendant drives, if anything: let into the line at a pump. */
  guest: Mover | null = null;
  /** Something fixed within `r` of here that a driver leaving the lane must keep off; `kerb` also counts pavements. */
  solid: (x: number, z: number, r: number, kerb: boolean) => boolean = () => false;
}

let serial = 0;

/** A way round what blocks the lane: back up a little, swing out, go past, come back in. All in metres along the path. */
interface Detour {
  /** Still to back up. */
  back: number;
  /** Where the swing out starts, how long it takes, and how far to the right it was and will be. */
  from: number;
  ramp: number;
  was: number;
  lat: number;
  /** Where the swing back starts and how long it takes. */
  until: number;
  home: number;
}
/** How far to the side drivers try, right (the overtaking side) before left. */
const ASIDE = [1.3, 2.35, 3.4, -1.3, -2.35];
const BACK_UP = [0, 2, 4, 6, 8];
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Metres right of the path at `s`. */
const asideAt = (d: Detour, s: number) => (d.was + (d.lat - d.was) * smooth((s - d.from) / d.ramp)) * (1 - smooth((s - d.until) / d.home));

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
  /** Times the horn was sounded at whatever stands in the way now. */
  honks = 0;
  /** The vehicle right in front that it has to wait for, if that is what stops it. */
  waitsFor: Mover | null = null;
  private detour: Detour | null = null;
  private replan = 0;
  /** Bumped by the attendant: stands still until they move off. */
  held = false;
  /** Taken from its place by the attendant; whoever runs it leaves it alone until it is back. */
  borrowed = false;
  /** The attendant is on it now. */
  ridden = false;
  /** Crashes so far, and how many of them at each end (see game/Damage.ts). */
  hits = 0;
  hitEnds = { front: 0, rear: 0 };
  /** Petrol in the tank, 0..1, full to begin with; only what the attendant drives uses any. */
  fuel = 1;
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
    const seen = this.see(predict, world, horizon, ignore, pad);
    this.waitsFor = seen.blocker;
    return seen;
  }
  private see(predict: (d: number) => Pose, world: DynamicWorld, horizon: number, ignore: ((m: Mover) => boolean) | undefined, pad: number): { dist: number; speed: number; blocker: Mover | null } {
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

  /** On the way round something. */
  get swerving(): boolean {
    return !!this.detour;
  }

  /**
   * Fed up after `CONFIG.fedUpAfter` horns: goes round whatever stands in the way, once
   * there is room. `at` is the path, `s` where the vehicle is on it, `lat` how far right of
   * it, `limit` where it must be back on it. Returns the new `s` and `lat`, or null when
   * there is nothing to go round and the vehicle drives as always.
   */
  protected goRound(at: (s: number) => Pose, s: number, lat: number, limit: number, dt: number, world: DynamicWorld): { s: number; lat: number } | null {
    this.replan -= dt;
    if (this.replan <= 0 && !this.held && Math.abs(this.v) < 0.1 && (this.detour ? this.blockedFor > 3 : this.honks >= CONFIG.fedUpAfter)) {
      this.replan = 0.7;
      this.detour = this.wayRound(at, s, lat, limit, world) ?? this.detour;
    }
    const d = this.detour;
    if (!d) return null;
    const pose = (x: number) => this.asideOf(at, d, x);
    if (d.back > 0) {
      const seen = this.look((x) => pose(s - x), world, d.back + 0.6);
      const left = Math.min(d.back, Math.max(0, seen.dist - 0.4));
      const moved = Math.min(left, this.drive(left < 0.1 ? 0 : Math.min(1.6, Mover.stopSpeed(left)), dt, -1));
      s -= moved;
      d.back -= moved;
      if (left < 0.1 && Math.abs(this.v) < 0.1) d.back = 0; // as far as it goes
    } else {
      const horizon = Math.min(12, (this.v * this.v) / (2 * CONFIG.driving.brake) + 4);
      const seen = this.look((x) => pose(s + x), world, horizon);
      const target = seen.dist < horizon ? Math.min(3.6, Mover.stopSpeed(seen.dist - 0.4, seen.speed)) : 3.6;
      s += this.drive(target, dt);
    }
    this.axle = pose(s);
    const bend = (Math.sin(pose(s + 0.6).h - this.axle.h)) / 0.6;
    this.steerFor(d.back > 0 ? 0 : bend, dt);
    const now = asideAt(d, s);
    if (s >= d.until + d.home) this.detour = null;
    return { s, lat: this.detour ? now : 0 };
  }

  private asideOf(at: (s: number) => Pose, d: Detour, s: number): Pose {
    const p = at(s), l = asideAt(d, s), slope = (asideAt(d, s + 0.2) - asideAt(d, s - 0.2)) / 0.4;
    // "Right of travel" = forward x up.
    return { x: p.x - Math.cos(p.h) * l, z: p.z + Math.sin(p.h) * l, h: p.h - Math.atan(slope) };
  }

  /** The least trouble that leads past: little backing up first, then little out of the lane. */
  private wayRound(at: (s: number) => Pose, s: number, was: number, limit: number, world: DynamicWorld): Detour | null {
    const reach = 48 + this.def.length;
    const near = world.movers.filter((m) => m !== this && Math.hypot(m.axle.x - this.axle.x, m.axle.z - this.axle.z) < reach + m.def.length);
    // Somebody close by is on the move round something already: after them.
    if (near.some((m) => m.detour && Math.hypot(m.axle.x - this.axle.x, m.axle.z - this.axle.z) < 14)) return null;
    const here = this.body(0.25);
    const bodies = near.map((m) => m.body()).filter((b) => !obbOverlap(here, b));
    const people = world.people.filter((p) => Math.hypot(p.x - this.axle.x, p.z - this.axle.z) < reach);
    const kerb = this.def.type !== 'motorcycle';
    const free = (p: Pose, lat: number): boolean => {
      const b = bodyAt(p, this.def, 0.25);
      if (bodies.some((o) => obbOverlap(b, o)) || people.some((q) => circleVsObb(q.x, q.z, q.r + 0.55, bodyAt(p, this.def)))) return false;
      if (Math.abs(lat) < 0.3) return true;
      const fx = Math.sin(b.h), fz = Math.cos(b.h), n = Math.ceil(b.hl / b.hw);
      for (let i = -n; i <= n; i++) {
        const o = ((b.hl - b.hw) * i) / n;
        if (world.solid(b.x + fx * o, b.z + fz * o, b.hw, kerb)) return false;
      }
      return true;
    };
    const ramp = (across: number) => Math.max(2.5, Math.sqrt(8.4 * Math.abs(across) * this.def.wheelbase)); // what the front wheels can do
    for (const back of BACK_UP) {
      if (s - back < 0) break;
      const still: Detour = { back, from: s, ramp: 1, was, lat: was, until: 1e9, home: 1 };
      let clear = true;
      for (let x = 0.5; x <= back + 0.4 && clear; x += 0.5) clear = free(this.asideOf(at, still, s - x), was);
      if (!clear) break; // no use trying further back
      for (const lat of ASIDE) {
        const from = s - back, d: Detour = { back, from, ramp: ramp(lat - was), was, lat, until: 1e9, home: ramp(lat) };
        for (let x = from + 0.5; x < Math.min(limit, from + 44); x += 0.75) {
          if (!free(this.asideOf(at, d, x), asideAt(d, x))) break;
          if (x < d.from + d.ramp) continue;
          // Out there: back in as soon as there is a gap, which must lie past what stood in the way.
          const home: Detour = { ...d, until: x };
          if (x + d.home > limit) break;
          let gap = true;
          for (let y = x; y <= x + d.home + 2 && gap; y += 0.75) gap = free(this.asideOf(at, home, y), asideAt(home, y));
          if (gap && this.passes(at, s, x + d.home, near, people) && !this.oncoming(at, d, x, near)) return home;
        }
      }
    }
    return null;
  }

  /** Whether there was anything in the lane before `to` at all: otherwise it would only weave. */
  private passes(at: (s: number) => Pose, s: number, to: number, near: readonly Mover[], people: readonly Pedestrianish[]): boolean {
    for (let x = s + 0.5; x < to; x += 0.75) {
      const b = bodyAt(at(x), this.def, 0.1);
      if (near.some((m) => obbOverlap(b, m.body())) || people.some((q) => circleVsObb(q.x, q.z, q.r + 0.35, b))) return true;
    }
    return false;
  }

  /** Somebody comes the other way where it would be by then. */
  private oncoming(at: (s: number) => Pose, d: Detour, to: number, near: readonly Mover[]): boolean {
    const mid = this.asideOf(at, d, (d.from + d.ramp + to) / 2), half = (to - d.from) / 2;
    return near.some((m) => {
      if (Math.abs(m.v) < 0.3 || Math.cos(m.axle.h - mid.h) > -0.5) return false;
      const dx = m.axle.x - mid.x, dz = m.axle.z - mid.z;
      const run = dx * Math.sin(mid.h) + dz * Math.cos(mid.h), off = Math.abs(dx * Math.cos(mid.h) - dz * Math.sin(mid.h));
      return off < 2.2 && run > -half && run < half + 6 + Math.abs(m.v) * (3 + half / 1.8);
    });
  }

  /** Two drivers waiting for each other at a junction: the earlier one goes. */
  private breaksTie(m: Mover): boolean {
    if (this.tie?.with === m && this.tie.left > 0) return true;
    if (!this.canBreakTie || !m.canBreakTie || this.blockedFor < 2.5 || m.blockedFor < 1.5 || this.order > m.order) return false;
    if (Math.cos(m.axle.h - this.axle.h) > 0.9) return false; // in line behind it, not across its way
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

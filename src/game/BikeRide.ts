// The attendant on a borrowed bike or car: which one can be taken, how it
// drives, and how it gets back to its owner. Pure simulation; drawing is in
// world/VehicleView.ts and the rider's pose in PlayerController.

import type { CollisionWorld } from '../sim/CollisionWorld';
import type { Mover } from '../sim/Mover';
import { circleVsObb, wrapAngle, type OBB, type Pose } from '../sim/obb';
import { CONFIG } from './GameConfig';

type Round = { x: number; z: number; r: number };

interface Loan {
  /** Where the owner parked it; null after a page reload, when that place may be taken: the owner then fetches it. */
  home: Pose | null;
  /** For a bike taken from the scenery: puts it back there. */
  restore?: () => void;
  /** Seconds it has stood somewhere else with nobody on it. */
  idle: number;
  /** Rolling the last bit back into its own place, from here. */
  settle: { from: Pose; t: number } | null;
}

/** A borrowed vehicle as kept through a page reload. */
export interface SavedLoan {
  key: string;
  color: number;
  plate: string;
  skin: number;
  x: number;
  z: number;
  h: number;
  ridden: boolean;
}

const CORNER = 0.16; // radius of a car's corner circles

export class BikeRide {
  /** The bike being ridden now, if any. */
  bike: Mover | null = null;
  /** P was pressed at speed: braking to a stop first. */
  stopping = false;
  /** People ridden up against this frame (to startle). */
  readonly bumped: Round[] = [];
  /** Bikes away from their place, ridden or left standing. */
  readonly loans = new Map<Mover, Loan>();

  /** The nearest parked vehicle whose owner is away, within reach of a point. */
  static near(x: number, z: number, bikes: readonly Mover[]): Mover | null {
    let best: Mover | null = null;
    let bd = CONFIG.ride.reach;
    for (const m of bikes) {
      const push = circleVsObb(x, z, CONFIG.ride.reach, m.body());
      if (!push) continue;
      const d = CONFIG.ride.reach - Math.hypot(push.x, push.z);
      if (d < bd) [best, bd] = [m, d];
    }
    return best;
  }

  mount(m: Mover, restore?: () => void): void {
    const loan: Loan = this.loans.get(m) ?? { home: { ...m.axle }, restore, idle: 0, settle: null };
    loan.idle = 0;
    loan.settle = null;
    this.loans.set(m, loan);
    m.borrowed = m.ridden = true;
    m.v = m.steer = 0;
    this.bike = m;
    this.stopping = false;
  }

  /** Every vehicle away from its place, to find it again after a reload. */
  save(): SavedLoan[] {
    return [...this.loans.keys()].map((m) => ({ key: m.key, color: m.color, plate: m.plate, skin: m.skin, ...m.axle, ridden: m.ridden }));
  }

  /** A vehicle from before a reload: under the attendant again, or standing where it was left. */
  bringBack(m: Mover, s: SavedLoan, restore?: () => void): void {
    Object.assign(m, { color: s.color, plate: s.plate, skin: s.skin, axle: { x: s.x, z: s.z, h: s.h }, borrowed: true });
    this.loans.set(m, { home: null, restore, idle: 0, settle: null });
    if (s.ridden) this.mount(m);
  }

  /** Whether the bike under the attendant is back beside its own place. */
  get atHome(): boolean {
    const m = this.bike;
    const home = m && this.loans.get(m)?.home;
    return !!home && Math.hypot(home.x - m.axle.x, home.z - m.axle.z) < CONFIG.ride.homeReach;
  }

  /** Step off. Beside its own place, the bike rolls back into it. */
  dismount(): Mover | null {
    const m = this.bike;
    if (!m) return null;
    const loan = this.loans.get(m)!;
    if (this.atHome) loan.settle = { from: { ...m.axle }, t: 0 };
    loan.idle = 0;
    m.ridden = m.braking = false;
    m.v = 0;
    this.bike = null;
    this.stopping = false;
    return m;
  }

  /** A place to stand beside the bike: left first, as riders do, then right, then behind. */
  stepOff(m: Mover, world: CollisionWorld, others: readonly Mover[]): { x: number; z: number } {
    const b = m.body();
    const r = CONFIG.player.radius;
    const side = b.hw + r + 0.08, back = b.hl + r + 0.08;
    const at = (u: number, v: number) => ({ x: b.x + Math.cos(b.h) * u + Math.sin(b.h) * v, z: b.z - Math.sin(b.h) * u + Math.cos(b.h) * v });
    // A car's driver sits on the right in Indonesia; a rider gets off to the left.
    const first = m.def.type === 'motorcycle' ? side : -side;
    const spots = [at(first, -0.2), at(-first, -0.2), at(0, -back), at(0, back)];
    return spots.find((p) => !world.blocked(p.x, p.z, r) && !world.seaAt(p.x, p.z) && !others.some((o) => o !== m && circleVsObb(p.x, p.z, r, o.body()))) ?? spots[0];
  }

  reset(): void {
    this.bike = null;
    this.stopping = false;
    for (const l of this.loans.values()) l.restore?.();
    this.loans.clear();
  }

  /** Bikes left standing go back to their owners: beside their place at once, otherwise once nobody can see. */
  updateLoans(dt: number, canVanish: (x: number, z: number) => boolean): void {
    for (const [m, l] of this.loans) {
      if (m.ridden) continue;
      if (l.settle && l.home) {
        l.settle.t = Math.min(1, l.settle.t + dt / 0.7);
        const k = l.settle.t * l.settle.t * (3 - 2 * l.settle.t);
        const f = l.settle.from;
        m.axle = { x: f.x + (l.home.x - f.x) * k, z: f.z + (l.home.z - f.z) * k, h: f.h + wrapAngle(l.home.h - f.h) * k };
        if (l.settle.t < 1) continue;
      } else {
        l.idle += dt;
        if (l.idle < CONFIG.ride.returnAfter || !canVanish(m.axle.x, m.axle.z) || (l.home && !canVanish(l.home.x, l.home.z))) continue;
        if (l.home) m.axle = { ...l.home };
      }
      m.steer = 0;
      m.borrowed = false;
      l.restore?.();
      this.loans.delete(m);
    }
  }

  /**
   * Drive one step. `throttle` 1 forward, -1 brake and then back up; `turn` 1
   * right, -1 left. The bike is three circles along its length against walls,
   * vehicles, carts and people, so it never passes through any of them.
   */
  update(dt: number, throttle: number, turn: number, world: CollisionWorld, movers: readonly Mover[], carts: readonly OBB[], people: readonly Round[]): void {
    this.bumped.length = 0;
    const m = this.bike;
    if (!m || dt <= 0) return;
    const c = CONFIG.ride;
    const pedal = !!m.def.pedal;
    if (this.stopping) throttle = 0;
    const car = m.def.type !== 'motorcycle';
    const top = car ? c.car : c.speed * (pedal ? c.pedal : 1);
    let v = m.v;
    const toward = (goal: number, rate: number) => (v = v < goal ? Math.min(goal, v + rate * dt) : Math.max(goal, v - rate * dt));
    if (throttle > 0) toward(top, v < 0 ? c.brake : v > top ? c.coast : c.accel * (pedal ? 0.6 : 1));
    else if (throttle < 0) toward(v > 0 ? 0 : -c.reverse, v > 0 ? c.brake : c.accel);
    else toward(0, this.stopping ? c.brake : c.coast);
    m.braking = v > 0.1 && (throttle < 0 || this.stopping);

    // The faster, the less the bars turn: a bike leans through a wide curve.
    const L = m.def.wheelbase;
    const most = Math.min(c.maxSteer, Math.atan((c.grip * L) / Math.max(v * v, 0.01)));
    m.steer += (-turn * most - m.steer) * (1 - Math.exp(-7 * dt));

    const from = m.axle;
    const h = wrapAngle(from.h + (v / L) * Math.tan(m.steer) * dt);
    const p = { x: from.x + Math.sin(h) * v * dt, z: from.z + Math.cos(h) * v * dt, h };
    // Circles along its length, as wide as the vehicle: three for a bike, more for a car.
    const r = car ? m.def.width / 2 : c.radius;
    const first = r - m.def.rearOverhang, last = m.frontLen - r;
    const n = car ? Math.max(2, Math.ceil((last - first) / (r * 0.7)) + 1) : 3;
    const parts = Array.from({ length: n }, (_, i) => ({ u: 0, d: first + ((last - first) * i) / (n - 1), r }));
    // A car is square at the corners, where the round circles stop short.
    if (car) for (const u of [-r + CORNER, r - CORNER]) for (const d of [CORNER - m.def.rearOverhang, m.frontLen - CORNER]) parts.push({ u, d, r: CORNER });
    const near = movers.filter((o) => o !== m && Math.hypot(o.axle.x - p.x, o.axle.z - p.z) < o.def.length + m.def.length + 2).map((o) => o.body());
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const { u, d, r } of parts) {
        const at = { x: p.x + Math.sin(h) * d + Math.cos(h) * u, z: p.z + Math.cos(h) * d - Math.sin(h) * u };
        const q = { ...at };
        for (const b of [...near, ...carts]) {
          const push = circleVsObb(q.x, q.z, r, b);
          if (push) {
            q.x += push.x;
            q.z += push.z;
          }
        }
        // Someone walking into a standing bike does not shove it along.
        if (Math.abs(v) > 0.05) for (const o of people) {
          const dx = q.x - o.x, dz = q.z - o.z;
          const gap = Math.hypot(dx, dz), min = r + o.r;
          if (gap >= min || gap < 1e-4) continue;
          q.x += (dx / gap) * (min - gap);
          q.z += (dz / gap) * (min - gap);
          if (!this.bumped.includes(o)) this.bumped.push(o);
        }
        world.resolve(q, r);
        if (Math.hypot(q.x - at.x, q.z - at.z) < 1e-4) continue;
        p.x += q.x - at.x;
        p.z += q.z - at.z;
        hit = true;
      }
      if (!hit) break;
    }
    // No wheel leaves the shore; one already over the edge (a pier not loaded yet) may come back.
    const w = m.def.width / 2, edge = [-w, 0, w].flatMap((u) => [-m.def.rearOverhang, m.frontLen].map((d) => ({ u, d })));
    const over = (q: Pose) => edge.filter(({ u, d }) => world.seaAt(q.x + Math.sin(q.h) * d + Math.cos(q.h) * u, q.z + Math.cos(q.h) * d - Math.sin(q.h) * u)).length;
    const now = over(p);
    if (now) {
      const was = over(from), far = (q: Pose) => world.coast?.shore(q.x, q.z)?.d ?? 0;
      if (now > was || (now === was && far(p) >= far(from))) Object.assign(p, from);
    }
    // Whatever stopped it takes the speed too: no engine racing against a wall.
    const real = ((p.x - from.x) * Math.sin(h) + (p.z - from.z) * Math.cos(h)) / dt;
    if (Math.abs(real) < Math.abs(v)) v = Math.sign(real) === Math.sign(v) ? real : 0;
    m.v = Math.abs(v) < 0.02 && !throttle ? 0 : v;
    m.axle = p;
  }
}

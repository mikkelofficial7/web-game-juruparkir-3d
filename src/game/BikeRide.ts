// The attendant on a borrowed bike or car: which one can be taken, how it
// drives, and how it gets back to its owner. Pure simulation; drawing is in
// world/VehicleView.ts and the rider's pose in PlayerController.

import type { CollisionWorld } from '../sim/CollisionWorld';
import { bodyAt } from '../sim/LotLayout';
import type { Mover } from '../sim/Mover';
import { circleVsObb, wrapAngle, type OBB, type Pose } from '../sim/obb';
import { LEVEL } from '../sim/Decks';
import { isWreck, repair, takeHit } from './Damage';
import { mayUseHighway } from './Fleet';
import { CONFIG } from './GameConfig';

type Round = { x: number; z: number; r: number; y?: number };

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
  /** Which vehicle it is (a key of VEHICLE_DEFS): this alone brings it back. */
  key: string;
  /** Its type and maker, for reading the save; taken from `key` again when written. */
  type?: string;
  brand?: string;
  color: number;
  plate: string;
  skin: number;
  x: number;
  z: number;
  h: number;
  ridden: boolean;
  /** Crashes: all, at the front, at the rear. */
  hits?: [number, number, number];
  /** Petrol left, 0..1. */
  fuel?: number;
  /** Height of the deck it is on. */
  y?: number;
}

/** What one frame of driving ran into. */
export interface Crash {
  /** The vehicle that was hit, if it was one. */
  other: Mover | null;
  /** Speed lost (m/s). */
  force: number;
  /** Whichever of the two this finished off. */
  destroyed: Mover[];
  /** The other one drove into the attendant. */
  ran: boolean;
}

const CORNER = 0.16; // radius of a car's corner circles

export class BikeRide {
  /** The bike being ridden now, if any. */
  bike: Mover | null = null;
  /** P was pressed at speed: braking to a stop first. */
  stopping = false;
  /** People ridden up against this frame (to startle). */
  readonly bumped: Round[] = [];
  /** The crash of this frame, if there was one. */
  crash: Crash | null = null;
  /** How fast it went when it met whoever is in `bumped` (m/s). */
  pace = 0;
  /** It was kept off a highway this frame: not a vehicle that may go there. */
  refused = false;
  /** How fast it is falling, off the edge of a deck (m/s). */
  private falling = 0;
  private sinceHit = 9;
  /** How far the wheel is turned: -1 all the way left .. 1 right. */
  private wheel = 0;
  /** Bikes away from their place, ridden or left standing. */
  readonly loans = new Map<Mover, Loan>();

  /** The nearest parked vehicle whose owner is away, within reach of a point. */
  static near(x: number, z: number, bikes: readonly Mover[]): Mover | null {
    let best: Mover | null = null;
    let bd = CONFIG.ride.reach;
    for (const m of bikes) {
      if (isWreck(m)) continue;
      const push = circleVsObb(x, z, CONFIG.ride.reach, m.body());
      if (!push) continue;
      const d = CONFIG.ride.reach - Math.hypot(push.x, push.z);
      if (d < bd) [best, bd] = [m, d];
    }
    return best;
  }

  mount(m: Mover, restore?: () => void): void {
    const loan: Loan = this.loans.get(m) ?? { home: m.y > 0.5 ? null : { ...m.axle }, restore, idle: 0, settle: null };
    loan.idle = 0;
    loan.settle = null;
    this.loans.set(m, loan);
    m.borrowed = m.ridden = true;
    m.v = m.steer = this.wheel = 0;
    this.bike = m;
    this.stopping = false;
  }

  /** Standing still beside a pump, with something to drive that burns petrol. */
  atPump(pumps: ReadonlyArray<{ x: number; z: number }>): boolean {
    const m = this.bike;
    if (!m || m.def.pedal || isWreck(m) || Math.abs(m.v) > 0.15) return false;
    return pumps.some((p) => Math.hypot(p.x - m.axle.x, p.z - m.axle.z) < 20 && circleVsObb(p.x, p.z, CONFIG.fuel.reach, m.body()));
  }

  /** Petrol going in; false once the tank is full. */
  refuel(dt: number): boolean {
    const m = this.bike!;
    m.fuel = Math.min(1, m.fuel + CONFIG.fuel.fill * dt);
    return m.fuel < 1;
  }

  /** Every vehicle away from its place, to find it again after a reload. */
  save(): SavedLoan[] {
    return [...this.loans.keys()].map((m) => ({ key: m.key, type: m.def.type, brand: m.def.badge[0], color: m.color, plate: m.plate, skin: m.skin, ...m.axle, ...(m.y > 0.5 ? { y: Math.round(m.y * 100) / 100 } : {}), ridden: m.ridden, fuel: Math.round(m.fuel * 1000) / 1000, ...(m.hits ? { hits: [m.hits, m.hitEnds.front, m.hitEnds.rear] as [number, number, number] } : {}) }));
  }

  /** A vehicle from before a reload: under the attendant again, or standing where it was left. */
  bringBack(m: Mover, s: SavedLoan, restore?: () => void): void {
    Object.assign(m, { color: s.color, plate: s.plate, skin: s.skin, axle: { x: s.x, z: s.z, h: s.h }, y: Number.isFinite(s.y) ? s.y : 0, borrowed: true });
    if (Number.isFinite(s.fuel)) m.fuel = Math.max(0, Math.min(1, s.fuel!));
    if (s.hits?.length === 3 && s.hits.every((n) => Number.isInteger(n) && n >= 0)) [m.hits, m.hitEnds.front, m.hitEnds.rear] = s.hits;
    this.loans.set(m, { home: null, restore, idle: 0, settle: null });
    if (s.ridden && !isWreck(m)) this.mount(m);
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
    if (this.atHome && !isWreck(m)) loan.settle = { from: { ...m.axle }, t: 0 };
    loan.idle = 0;
    m.ridden = m.braking = false;
    m.v = 0;
    this.bike = null;
    this.stopping = false;
    return m;
  }

  /** Destroyed: it stays where it is, left alone, until it is towed off unseen; a whole one is then back in its place. */
  private leaveWreck(m: Mover): void {
    if (!this.loans.has(m)) this.loans.set(m, { home: { ...m.axle }, idle: 0, settle: null });
    m.borrowed = true;
    m.braking = false;
    m.v = 0;
  }

  /** A place to stand beside the bike: left first, as riders do, then right, then behind. */
  stepOff(m: Mover, world: CollisionWorld, others: readonly Mover[], passenger = false): { x: number; z: number } {
    const b = m.body();
    const r = CONFIG.player.radius;
    const side = b.hw + r + 0.08, back = b.hl + r + 0.08;
    const at = (u: number, v: number) => ({ x: b.x + Math.cos(b.h) * u + Math.sin(b.h) * v, z: b.z - Math.sin(b.h) * u + Math.cos(b.h) * v });
    // A car's driver sits on the right in Indonesia; a rider gets off to the left, a passenger at the kerb.
    const first = passenger || m.def.type === 'motorcycle' ? side : -side;
    // A passenger steps well clear, so that the cab can drive off.
    const spots = [...(passenger ? [at(side + 0.5, -0.2)] : []), at(first, -0.2), at(-first, -0.2), at(0, -back), at(0, back)];
    // Hemmed in: wherever there is room round it, but never on the other side of a wall.
    for (let d = 0.6; d < 7; d += 0.8) for (let k = 0; k < 12; k++) spots.push({ x: b.x + Math.sin(b.h + k * 0.5236) * (d + b.hw), z: b.z + Math.cos(b.h + k * 0.5236) * (d + b.hw) });
    return spots.find((p) => !world.blocked(p.x, p.z, r, m.y) && !world.entered(b, p, m.y) && !world.martAt(p.x, p.z) && (m.y > 1 ? world.decks.heightAt(p.x, p.z, m.y) !== null : !world.offLimits(p.x, p.z) && !world.depthAt(p.x, p.z)) && !others.some((o) => o !== m && Math.abs(o.y - m.y) < LEVEL && circleVsObb(p.x, p.z, r, o.body()))) ?? spots[0];
  }

  reset(): void {
    this.bike = null;
    this.stopping = false;
    this.crash = null;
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
        if (l.home) [m.axle, m.y] = [{ ...l.home }, 0];
        if (isWreck(m)) repair(m);
      }
      m.steer = 0;
      m.borrowed = false;
      l.restore?.();
      this.loans.delete(m);
    }
  }

  /**
   * Drive one step. `throttle` 1 forward, -1 brake and then back up; `turn` 1
   * right, -1 left, or anything between. The bike is three circles along its length against walls,
   * vehicles, carts and people, so it never passes through any of them.
   */
  update(dt: number, throttle: number, turn: number, world: CollisionWorld, movers: readonly Mover[], carts: readonly OBB[], people: readonly Round[]): void {
    this.bumped.length = 0;
    this.crash = null;
    this.refused = false;
    const m = this.bike;
    if (!m || dt <= 0) return;
    this.sinceHit += dt;
    this.pace = Math.abs(m.v);
    const c = CONFIG.ride;
    const pedal = !!m.def.pedal;
    if (this.stopping) throttle = 0;
    // Out of petrol: it rolls on and brakes, but nothing drives it any more.
    const dry = !pedal && m.fuel <= 0;
    if (dry && (throttle > 0 || m.v <= 0)) throttle = 0;
    const car = m.def.type !== 'motorcycle';
    const top = car ? c.car : c.speed * (pedal ? c.pedal : 1);
    let v = m.v;
    const toward = (goal: number, rate: number) => (v = v < goal ? Math.min(goal, v + rate * dt) : Math.max(goal, v - rate * dt));
    if (throttle > 0) toward(top, v < 0 ? c.brake : v > top ? c.coast : c.accel * (pedal ? 0.6 : 1));
    else if (throttle < 0) toward(v > 0 ? 0 : -c.reverse, v > 0 ? c.brake : c.accel);
    else toward(0, this.stopping ? c.brake : c.coast);
    // Bends are taken slower: with the wheel held over it eases off by itself.
    const bend = top * (1 - (1 - c.bend) * Math.abs(this.wheel) ** 1.5);
    if (v > bend) v = Math.max(bend, v - (c.scrub + (throttle > 0 ? c.accel : 0)) * dt);
    m.braking = v > 0.1 && (throttle < 0 || this.stopping);

    // The wheel goes over steadily, so a tap is a small correction and holding it a full turn, and
    // springs back faster. The other way: first back to straight.
    const L = m.def.wheelbase, k = c.wheel, fast = Math.min(1, Math.abs(v) / top);
    turn = Math.max(-1, Math.min(1, turn));
    for (let left = dt; left > 1e-6 && Math.abs(turn - this.wheel) > 1e-6; ) {
      const back = this.wheel !== 0 && (turn * this.wheel <= 0 || Math.abs(turn) < Math.abs(this.wheel));
      const goal = back && turn * this.wheel < 0 ? 0 : turn, rate = 1 / (back ? k.back : k.in + (k.fast - k.in) * fast);
      const step = Math.min(Math.abs(goal - this.wheel), rate * left);
      this.wheel = step >= Math.abs(goal - this.wheel) - 1e-9 ? goal : this.wheel + Math.sign(goal - this.wheel) * step;
      left -= step / rate;
    }
    // The faster, the less the front turns: as much as the tyres hold. A bike leans through a wide curve.
    const grip = !car ? c.grip.bike : m.def.heavy ? c.grip.heavy : c.grip.car;
    const lock = Math.max(c.lock.from, Math.min(c.lock.to, c.lock.from + (L - 2.7) * c.lock.per));
    m.steer = -this.wheel * Math.min(lock, Math.atan((grip * L) / Math.max(v * v, 0.01)));

    const from = m.axle;
    const h = wrapAngle(from.h + (v / L) * Math.tan(m.steer) * dt);
    const p = { x: from.x, z: from.z, h };
    // Circles along its length, as wide as the vehicle: three for a bike, more for a car.
    const r = car ? m.def.width / 2 : c.radius;
    const first = r - m.def.rearOverhang, last = m.frontLen - r;
    const n = car ? Math.max(2, Math.ceil((last - first) / (r * 0.7)) + 1) : 3;
    const parts = Array.from({ length: n }, (_, i) => ({ u: 0, d: first + ((last - first) * i) / (n - 1), r }));
    // A car is square at the corners, where the round circles stop short.
    if (car) for (const u of [-r + CORNER, r - CORNER]) for (const d of [CORNER - m.def.rearOverhang, m.frontLen - CORNER]) parts.push({ u, d, r: CORNER });
    const near = movers.filter((o) => o !== m && Math.abs(o.y - m.y) < LEVEL && Math.hypot(o.axle.x - p.x, o.axle.z - p.z) < o.def.length + m.def.length + 2 + Math.abs(v) * dt).map((o) => ({ o, box: o.body() }));
    let solid = false; // a wall, post, cart or vehicle in the way, not just people
    let struck: { o: Mover; box: OBB; x: number; z: number; by: number; nx: number; nz: number } | null = null;
    const spot = (q: Pose, u: number, d: number) => ({ x: q.x + Math.sin(q.h) * d + Math.cos(q.h) * u, z: q.z + Math.cos(q.h) * d - Math.sin(q.h) * u });
    /** How many parts of it are in something solid. */
    const stuck = (q: Pose) => parts.filter(({ u, d, r }) => { const a = spot(q, u, d); return world.blocked(a.x, a.z, r * 0.7, m.y); }).length;
    // In short steps: at full speed one frame covers more than a fence is thick.
    const steps = Math.max(1, Math.ceil((Math.abs(v) * dt) / 0.25 - 1e-6));
    for (let step = 0; step < steps; step++) {
      const last: Pose = { x: p.x, z: p.z, h: step ? h : from.h };
      p.x += (Math.sin(h) * v * dt) / steps;
      p.z += (Math.cos(h) * v * dt) / steps;
      for (let pass = 0; pass < 3; pass++) {
        let hit = false;
        for (const { u, d, r } of parts) {
          const at = spot(p, u, d);
          const q = { ...at };
          for (const { o, box } of [...near, ...(m.y > LEVEL ? [] : carts.map((box) => ({ o: null, box })))]) {
            const push = circleVsObb(q.x, q.z, r, box);
            if (push) {
              q.x += push.x;
              q.z += push.z;
              solid = true;
              if (o) {
                // How fast it comes at the attendant, less what they do to get away.
                const l = Math.hypot(push.x, push.z) || 1, nx = push.x / l, nz = push.z / l;
                const by = o.v * (Math.sin(o.axle.h) * nx + Math.cos(o.axle.h) * nz) - Math.max(0, m.v * (Math.sin(from.h) * nx + Math.cos(from.h) * nz));
                if (!struck || (by > CONFIG.damage.speed && by > struck.by)) struck = { o, box, x: at.x, z: at.z, by, nx, nz };
              }
            }
          }
          // Someone walking into a standing bike does not shove it along.
          if (Math.abs(v) > 0.05) for (const o of people) {
            if (Math.abs((o.y ?? 0) - m.y) > LEVEL) continue;
            const dx = q.x - o.x, dz = q.z - o.z;
            const gap = Math.hypot(dx, dz), min = r + o.r;
            if (gap >= min || gap < 1e-4) continue;
            q.x += (dx / gap) * (min - gap);
            q.z += (dz / gap) * (min - gap);
            if (!this.bumped.includes(o)) this.bumped.push(o);
          }
          const free = { ...q };
          world.resolve(q, r, m.y);
          if (m.y < 1) world.resolveDoors(q, r, spot(last, u, d), true);
          if (Math.hypot(q.x - free.x, q.z - free.z) > 1e-4) solid = true;
          if (Math.hypot(q.x - at.x, q.z - at.z) < 1e-4) continue;
          p.x += q.x - at.x;
          p.z += q.z - at.z;
          hit = true;
        }
        if (!hit) break;
      }
      // Pushed from all sides it stays where it was: never into a building, nor out on its other side.
      if (parts.some(({ u, d }) => world.entered(spot(last, u, d), spot(p, u, d), m.y)) || stuck(p) > stuck(last)) {
        Object.assign(p, last);
        solid = true;
        break;
      }
    }
    // No wheel leaves the shore or crosses a closed city border; one already over the edge (a pier not loaded yet) may come back.
    const w = m.def.width / 2, edge = [-w, 0, w].flatMap((u) => [-m.def.rearOverhang, m.frontLen].map((d) => ({ u, d })));
    const wheel = (q: Pose, { u, d }: { u: number; d: number }) => ({ x: q.x + Math.sin(q.h) * d + Math.cos(q.h) * u, z: q.z + Math.cos(q.h) * d - Math.sin(q.h) * u });
    const over = (q: Pose) => edge.filter((e) => { const w = wheel(q, e); return m.y > 1 ? !!world.barred?.(w.x, w.z) : world.offLimits(w.x, w.z) || world.drowns(w.x, w.z) > 0; }).length;
    const now = over(p);
    if (now) {
      const was = over(from), deep = (q: Pose) => edge.reduce((s, e) => { const w = wheel(q, e); return s + world.drowns(w.x, w.z); }, 0);
      const far = (q: Pose) => deep(q) || (world.coast?.shore(q.x, q.z)?.d ?? 0);
      const barred = world.barred && edge.map((e) => wheel(p, e)).filter((w) => world.barred!(w.x, w.z));
      if (barred?.length) {
        // Across a closed border only the way out is free: ahead of it lies open ground.
        const [dx, dz] = [p.x - from.x, p.z - from.z], l = Math.hypot(dx, dz) || 1;
        if (barred.some((w) => world.barred!(w.x + (dx / l) * 7, w.z + (dz / l) * 7))) Object.assign(p, from);
      } else if (now > was || (now === was && far(p) >= far(from))) Object.assign(p, from);
    }
    // Not every vehicle may go on a highway: held at the ramp, and only the way back is free to one that is there after all.
    if (!mayUseHighway(m.def)) {
      const on = (q: Pose) => edge.filter((e) => { const w = wheel(q, e); return world.highwayAt(w.x, w.z, m.y); }).length;
      if (on(p) > on(from)) {
        Object.assign(p, from);
        this.refused = true;
      }
    }
    // Up and down with the deck; off its edge it falls.
    const mid0 = bodyAt(p, m.def), deck = world.decks.heightAt(mid0.x, mid0.z, m.y);
    if (deck !== null && deck >= m.y - 0.6) [m.y, this.falling] = [deck, 0];
    else if (m.y > 0) {
      this.falling += CONFIG.player.gravity * dt;
      m.y = Math.max(deck ?? 0, m.y - this.falling * dt);
      if (m.y === (deck ?? 0)) this.falling = 0;
    }
    // Whatever stopped it takes the speed too: no engine racing against a wall.
    const real = ((p.x - from.x) * Math.sin(h) + (p.z - from.z) * Math.cos(h)) / dt;
    if (Math.abs(real) < Math.abs(v)) v = Math.sign(real) === Math.sign(v) ? real : 0;
    if (!pedal) m.fuel = Math.max(0, m.fuel - (Math.abs(real) * dt) / (car ? CONFIG.fuel.car : CONFIG.fuel.bike) - dt / CONFIG.fuel.idle);
    const lost = Math.abs(m.v) - (Math.sign(real) === Math.sign(m.v) ? Math.abs(real) : 0);
    const hit = struck as { o: Mover; box: OBB; x: number; z: number; by: number; nx: number; nz: number } | null;
    const ran = !!hit && hit.by > CONFIG.damage.speed && hit.by > lost; // they drove into the attendant, not the other way round
    const hard = solid && this.sinceHit > CONFIG.damage.pause && (ran || lost > (m.v < 0 ? CONFIG.damage.reverse : CONFIG.damage.speed));
    const mid = bodyAt(p, m.def), end = (ran ? (hit!.x - mid.x) * Math.sin(h) + (hit!.z - mid.z) * Math.cos(h) < 0 : m.v < 0) ? 'rear' : 'front';
    m.v = Math.abs(v) < 0.02 && !throttle ? 0 : v;
    m.axle = p;
    if (!hard) return;
    this.sinceHit = 0;
    const destroyed: Mover[] = [];
    if (ran) {
      m.v += hit!.by * 0.35 * (Math.sin(h) * hit!.nx + Math.cos(h) * hit!.nz); // a shove along
      hit!.o.shake();
    }
    if (takeHit(m, end)) destroyed.push(m);
    if (hit) {
      const ahead = (hit.x - hit.box.x) * Math.sin(hit.box.h) + (hit.z - hit.box.z) * Math.cos(hit.box.h);
      if (takeHit(hit.o, ahead >= 0 ? 'front' : 'rear')) destroyed.push(hit.o);
    }
    for (const w of destroyed) this.leaveWreck(w);
    this.crash = { other: hit?.o ?? null, force: Math.max(lost, ran ? hit!.by : 0), destroyed, ran };
  }
}

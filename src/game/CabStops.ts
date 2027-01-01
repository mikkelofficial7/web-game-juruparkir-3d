// Taxis, bajaj, angkot and Jeklungko on the street, for people on foot: somebody
// walking or jogging waves one down, it pulls up at the kerb, they get in and are let out
// further on. The attendant calls one the same way (see CabRide.ts).

import type { P2 } from '../geo/geometry2d';
import { bodyAt } from '../sim/LotLayout';
import type { DynamicWorld, Mover } from '../sim/Mover';
import { takesFares } from './Fleet';
import { CONFIG } from './GameConfig';
import type { PedestrianManager, Walker } from './PedestrianManager';
import type { TrafficVehicle } from './TrafficManager';

/** What it takes to stop gently (m). */
export const braking = (v: Mover): number => (v.v * v.v) / (2 * CONFIG.driving.brake * 0.6) + 2;

/** Beside the door on the kerb side. */
export function kerbDoor(v: Mover): P2 {
  const b = v.body(), side = b.hw + 0.4;
  return { x: b.x + Math.cos(b.h) * side, z: b.z - Math.sin(b.h) * side };
}

/** The bench of a bajaj, behind its driver; null in a taxi, where nobody is seen. */
export function bench(v: Mover): (P2 & { y: number }) | null {
  if (!v.def.trike) return null;
  const b = v.body(), { back, high } = CONFIG.cabs.bench;
  return { x: b.x - Math.sin(b.h) * back, z: b.z - Math.cos(b.h) * back, y: high };
}

/** How far left it can go `s` metres along, for whoever gets in or out there. */
export function kerbLat(v: TrafficVehicle, s: number, world: DynamicWorld): number {
  let lat = 0;
  for (let l = -0.2; l >= -1.8; l -= 0.2) {
    const b = bodyAt(v.pose(s, l), v.def), fx = Math.sin(b.h), fz = Math.cos(b.h);
    if ([-1, 0, 1].some((k) => world.solid(b.x + fx * k * (b.hl - b.hw), b.z + fz * k * (b.hl - b.hw), b.hw + 0.1, true))) break;
    lat = l;
  }
  return lat;
}

/**
 * The same for whoever called, at `p`: over to the kerb across a wide street too, so that they have its nose
 * right before them; straight up to somebody standing in the lane, not past them. `beside`: keeps this far (m) clear of them.
 */
export function latFor(v: TrafficVehicle, s: number, p: P2, world: DynamicWorld, beside = 0): number {
  const q = v.route.track.at(s + v.frontLen + SHORT), to = Math.min(0, (p.x - q.x) * -Math.cos(q.h) + (p.z - q.z) * Math.sin(q.h) + beside);
  let lat = kerbLat(v, s, world);
  if (lat > -1.7) return Math.max(lat, to);
  // As far over as it gets by then (see TrafficVehicle.update), its wheels off the pavement.
  const most = Math.max(-5.5, v.aside - (s - v.s) * 0.42 + 0.4);
  for (let l = lat - 0.2; l >= most; l -= 0.2) {
    const b = bodyAt(v.pose(s, l), v.def), fx = Math.sin(b.h), fz = Math.cos(b.h);
    if ([-1, 0, 1].some((k) => {
      const x = b.x + fx * k * (b.hl - b.hw), z = b.z + fz * k * (b.hl - b.hw);
      return world.solid(x, z, b.hw + 0.1, true) || world.solid(x + fz * b.hw, z - fx * b.hw, 0.1, true);
    })) break;
    lat = l;
  }
  return Math.max(lat, to);
}

/** On its way along the street with room for somebody. */
export const isFree = (v: TrafficVehicle): boolean => takesFares(v.def) && !v.midway && !v.fare && !v.hired && !v.stop && !v.borrowed && !v.held && !v.swerving && v.route.pump === undefined && !v.done;

/** From the bumper to whoever called (m): a little more than a driver keeps from people, so it does get there. */
export const SHORT = 1.6;
/**
 * Where along its route it has to stop with its nose just short of `p`, who then has it in front of them,
 * facing them: never past them. Only when that is ahead, near enough and it still can, and `p` stands on its
 * own side of the street, at most `side` m from its lane; `right`: how far right of the lane's middle is still that.
 */
export function stopBy(v: TrafficVehicle, p: P2, side: number, right: number): number | null {
  if (Math.hypot(p.x - v.axle.x, p.z - v.axle.z) > CONFIG.cabs.call + 6) return null;
  const t = v.route.track;
  let best = Infinity, at = 0;
  for (let d = 0; d <= CONFIG.cabs.call; d += 1) {
    const q = t.at(v.s + d), l = Math.hypot(q.x - p.x, q.z - p.z);
    if (l < best) [best, at] = [l, d];
  }
  const s = v.s + at - v.frontLen - SHORT, q = t.at(v.s + at);
  if (best > side || at >= CONFIG.cabs.call || s - v.s < Math.max(5, braking(v)) || s > t.length - 6) return null;
  // Keep-left traffic: the kerb is on the left.
  return (p.x - q.x) * -Math.cos(q.h) + (p.z - q.z) * Math.sin(q.h) < right ? s : null;
}

/** Whom it stops for: the attendant on the pavement on its side, or in its very lane; others only on the pavement. */
export const HAIL = { side: 8, right: 1.2 } as const;

interface Party {
  w: Walker;
  /** coming: the cab pulls up; go: they walk to its door; in: on the way; out: it stops to let them off. */
  phase: 'coming' | 'go' | 'in' | 'out';
  t: number;
  /** Seconds they still ride. */
  left: number;
}

export class CabStops {
  readonly parties = new Map<TrafficVehicle, Party>();
  /** Called by the attendant, and how long it still waits once it stands there. */
  private called = new Map<TrafficVehicle, number>();
  /** Where the attendant is now: one on its way to them stops there, not where they were when they called. */
  caller: P2 | null = null;
  /** Somebody got out: off again in so many seconds. */
  private off = new Map<TrafficVehicle, number>();
  private decided = new Set<string>();
  private planIn = 0;

  constructor(private world: DynamicWorld, private people: () => PedestrianManager, private rnd: () => number = Math.random) {}

  reset(): void {
    this.parties.clear();
    this.called.clear();
    this.off.clear();
    this.decided.clear();
  }

  /** The attendant waves it down; it stops at `s`. */
  call(v: TrafficVehicle, s: number): void {
    v.fare = this;
    v.stop = { s, lat: this.caller ? latFor(v, s, this.caller, this.world) : kerbLat(v, s, this.world), parked: false };
    this.called.set(v, CONFIG.cabs.wait);
  }
  /** Those the attendant called that stand there. */
  get waiting(): TrafficVehicle[] {
    return [...this.called.keys()].filter((v) => v.stop?.parked);
  }
  /** The attendant gets in. */
  taken(v: TrafficVehicle): void {
    this.called.delete(v);
  }
  /** Empty again: drives on after a moment, once the way is clear. */
  letGo(v: TrafficVehicle, seconds = 2): void {
    this.called.delete(v);
    v.leaving = true;
    this.off.set(v, seconds);
  }

  update(dt: number, traffic: readonly TrafficVehicle[]): void {
    const live = new Set(traffic);
    for (const [v, left] of this.called) {
      if (this.caller && v.stop && !v.stop.parked) {
        const s = stopBy(v, this.caller, HAIL.side, HAIL.right);
        if (s !== null && Math.abs(s - v.stop.s) > 0.3) Object.assign(v.stop, { s, lat: latFor(v, s, this.caller, this.world) });
      }
      if (!live.has(v)) this.called.delete(v);
      else if (v.stop?.parked || v.blockedFor > 8) this.called.set(v, left - dt);
      if (left <= 0) this.letGo(v, 0); // nobody got in
    }
    for (const [v, left] of this.off) {
      if (!live.has(v)) this.off.delete(v);
      // Something that stands beside it does not keep it for ever: out it goes, with care.
      else if (left > 0 || (left > -8 && v.stop && !v.canPullOut(this.world))) this.off.set(v, left - dt);
      else {
        v.pullOut();
        v.fare = null;
        this.off.delete(v);
      }
    }
    for (const [v, p] of this.parties) {
      if (live.has(v)) this.step(v, p, dt);
      else {
        // Out of sight, and so is whoever was in it: they turn up somewhere else.
        this.parties.delete(v);
        if (p.phase === 'in' || p.phase === 'out') this.people().recycle(p.w);
        else this.release(p.w);
      }
    }
    this.planIn -= dt;
    if (this.planIn > 0) return;
    this.planIn = 0.5;
    if (this.decided.size > 4000) this.decided.clear();
    if (this.parties.size < CONFIG.cabs.parties) for (const v of traffic) if (isFree(v) && this.consider(v)) break;
  }

  /** Does somebody a little way up the road want this one? */
  private consider(v: TrafficVehicle): boolean {
    for (const w of this.people().walkers) {
      if (w.vendor || w.uniform || w.cab || w.shop || w.rest || w.crossing || w.scare || w.dodge || w.startled > 0 || w.cabIn > 0 || w.y > 0.6) continue;
      const s = stopBy(v, w, HAIL.side, -1.1);
      if (s === null) continue;
      const key = `${v.id}|${w.serial}`;
      if (this.decided.has(key)) continue;
      this.decided.add(key);
      if (this.rnd() > CONFIG.cabs.chance) continue;
      const lat = latFor(v, s, w, this.world, v.def.width / 2 + 0.8);
      if (!this.people().open(w, this.doorAt(v, s, lat))) continue; // something in between
      const [a, b] = CONFIG.cabs.ride;
      this.parties.set(v, { w, phase: 'coming', t: 0, left: a + this.rnd() * (b - a) });
      v.fare = w;
      v.stop = { s, lat, parked: false };
      w.cab = 'wait';
      return true;
    }
    return false;
  }

  /** Where its kerb door will be once it stands there. */
  private doorAt(v: TrafficVehicle, s: number, lat: number): P2 {
    const b = bodyAt(v.pose(s, lat), v.def), side = b.hw + 0.4;
    return { x: b.x + Math.cos(b.h) * side, z: b.z - Math.sin(b.h) * side };
  }

  private release(w: Walker): void {
    w.cab = null;
    w.act = null;
    w.cabIn = 30 + this.rnd() * 60;
  }

  private step(v: TrafficVehicle, p: Party, dt: number): void {
    const { w } = p;
    p.t += dt;
    if (p.phase === 'coming' || p.phase === 'go') {
      if ((p.phase === 'coming' ? v.blockedFor > 8 || p.t > 30 : p.t > 16) || !v.stop) {
        // It could not get here, or they not to it.
        this.release(w);
        this.parties.delete(v);
        this.letGo(v, 0);
        return;
      }
      if (w.scare || w.dodge || w.startled > 0.35) return;
      if (p.phase === 'coming') {
        w.speed = Math.max(0, w.speed - 3 * dt);
        w.turnTo(Math.atan2(v.axle.x - w.x, v.axle.z - w.z), dt, 16);
        w.act = p.t > 0.4 && !v.stop.parked ? 'hail' : null;
        if (v.stop.parked) [p.phase, p.t, w.act, w.cab] = ['go', 0, null, 'go'];
        return;
      }
      if (this.people().head(w, kerbDoor(v), dt) > 0.45) return;
      [p.phase, p.t, w.cab] = ['in', 0, 'in'];
      this.seat(v, w);
      // Doors shut, and off once the way is clear.
      this.parties.set(v, p);
      return;
    }
    this.seat(v, w);
    if (p.phase === 'in') {
      if (v.stop) {
        if (p.t > 1.5 && v.canPullOut(this.world)) v.pullOut();
        return;
      }
      p.left -= dt;
      if (p.left > 0 && !v.done) return;
      if (p.t < 0.5) return;
      p.t = 0; // looks for a place to stop twice a second
      if (v.done) return void this.letOut(v, p);
      if (v.swerving) return;
      const t = v.route.track;
      for (let s = v.s + Math.max(6, braking(v) + 1); s < Math.min(v.s + 45, t.length - 6); s += 3) {
        const lat = kerbLat(v, s, this.world), door = this.doorAt(v, s, lat), n = this.people().wayNear(door, 5);
        if (!n || !this.people().open(door, n.way[n.leg])) continue;
        v.stop = { s, lat, parked: false };
        p.phase = 'out';
        return;
      }
      return;
    }
    if (v.stop?.parked || v.blockedFor > 8) {
      if (p.t < 1 || this.letOut(v, p)) return;
      // Nowhere to step out after all: on to the next place.
      v.pullOut();
      [p.phase, p.t] = ['in', 0];
    }
  }

  /** On the bench of a bajaj, or out of sight in a taxi. */
  private seat(v: TrafficVehicle, w: Walker): void {
    const b = w.jogger ? null : bench(v), at = b ?? v.position;
    Object.assign(w, { x: at.x, z: at.z, h: v.axle.h, speed: 0, visible: !!b, sitAt: b ? b.y : null });
  }

  private letOut(v: TrafficVehicle, p: Party): boolean {
    if (!this.people().land(p.w, kerbDoor(v))) return false;
    this.release(p.w);
    p.w.cabIn = 90 + this.rnd() * 120;
    this.parties.delete(v);
    this.letGo(v);
    return true;
  }
}

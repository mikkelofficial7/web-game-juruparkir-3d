// People: passers-by following real pavements, and customers walking between
// their vehicle and the shop.

import { closestOnSegment, dist, polylineLength, type P2 } from '../geo/geometry2d';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { alongPath, customerPath } from '../sim/CustomerPath';
import type { LotLayout } from '../sim/LotLayout';
import type { DynamicWorld, Mover } from '../sim/Mover';
import { circleVsObb } from '../sim/obb';
import { CONFIG } from './GameConfig';
import type { Vehicle } from './Vehicle';

export class Person {
  x = 0;
  z = 0;
  h = 0;
  speed = 0;
  readonly r = 0.27;
  visible = true;
  private spin = 0; // rad/s
  constructor(readonly rider = false) {}

  /** Turn toward a heading with some inertia; returns what is left to turn. */
  turnTo(h: number, dt: number, stiff = 34): number {
    const left = Math.atan2(Math.sin(h - this.h), Math.cos(h - this.h));
    // Substeps keep the spring stable through a slow frame.
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      const d = Math.atan2(Math.sin(h - this.h), Math.cos(h - this.h));
      this.spin += (d * stiff - this.spin * 2 * Math.sqrt(stiff)) * (dt / n);
      this.spin = Math.max(-3.2, Math.min(3.2, this.spin));
      this.h += this.spin * (dt / n);
    }
    return left;
  }
}

interface Walker extends Person {
  way: P2[];
  leg: number;
  dir: 1 | -1;
  pace: number;
  lateral: number;
  stuck: number;
  crossing: P2 | null;
  pause: number;
}

export interface Customer {
  person: Person;
  vehicle: Vehicle;
  path: P2[];
  phase: 'toShop' | 'inside' | 'return' | 'waiting';
  t: number;
  /** Fraction of the path actually shown; trails `t`, easing starts and stops. */
  shown: number;
}

export class PedestrianManager {
  walkers: Walker[] = [];
  customers = new Map<Vehicle, Customer>();
  private ways: P2[][];

  constructor(
    walkways: P2[][],
    private lot: LotLayout,
    private collision: CollisionWorld,
    private world: DynamicWorld,
    private rnd: () => number = Math.random,
  ) {
    const R = CONFIG.traffic.pedestrianRange;
    this.ways = walkways
      .map((w) => this.clearRun(w))
      .filter((w) => w.length > 1 && polylineLength(w) > 9 && w.some((p) => Math.hypot(p.x, p.z) < R));
  }

  /** Longest stretch of a walkway that stays clear of solids. */
  private clearRun(w: P2[]): P2[] {
    let best: P2[] = [];
    let cur: P2[] = [];
    for (const p of w) {
      if (this.collision.blocked(p.x, p.z, 0.24)) {
        if (cur.length > best.length) best = cur;
        cur = [];
      } else cur.push(p);
    }
    return cur.length > best.length ? cur : best;
  }

  populate(): void {
    this.walkers = [];
    if (!this.ways.length) return;
    // Favour pavements close to the lot, where they are actually seen.
    const weighted = this.ways.map((w) => ({ w, k: polylineLength(w) / (25 + Math.min(...w.map((p) => Math.hypot(p.x, p.z)))) }));
    const total = weighted.reduce((s, x) => s + x.k, 0);
    for (let i = 0; i < CONFIG.traffic.pedestrians; i++) {
      let r = this.rnd() * total;
      const way = (weighted.find((x) => (r -= x.k) <= 0) ?? weighted[0]).w;
      const leg = 1 + Math.floor(this.rnd() * (way.length - 1));
      const w: Walker = Object.assign(new Person(), { way, leg, dir: (this.rnd() < 0.5 ? 1 : -1) as 1 | -1, pace: 1 + this.rnd() * 0.55, lateral: (this.rnd() - 0.5) * 0.4, stuck: 0, crossing: null, pause: 0 });
      const a = way[leg - 1];
      const b = way[leg];
      const t = this.rnd();
      w.x = a.x + (b.x - a.x) * t;
      w.z = a.z + (b.z - a.z) * t;
      w.h = Math.atan2(b.x - a.x, b.z - a.z);
      this.walkers.push(w);
    }
  }

  resetCustomers(): void {
    this.customers.clear();
  }

  update(dt: number, player: P2): void {
    for (const w of this.walkers) this.walk(w, dt, player);
  }

  private walk(w: Walker, dt: number, player: P2, depth = 0): void {
    if (depth > 3) return;
    const resting = w.pause > 0;
    if (resting) w.pause -= dt;
    const goal = w.crossing ?? w.way[w.leg];
    let gx = goal.x - w.x;
    let gz = goal.z - w.z;
    const gd = Math.hypot(gx, gz);
    if (gd < 0.6 && !resting) {
      if (w.crossing) w.crossing = null;
      else this.nextLeg(w);
      return this.walk(w, dt, player, depth + 1);
    }
    gx /= gd || 1;
    gz /= gd || 1;
    const reach = Math.min(1, gd / 2);
    gx += -gz * w.lateral * reach;
    gz += gx * w.lateral * reach;

    // Give way to others; everyone keeps left, as traffic does.
    for (const o of [...this.walkers, player]) {
      if (o === w) continue;
      const dx = w.x - o.x;
      const dz = w.z - o.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.4 || d < 1e-3) continue;
      const k = ((1.4 - d) / 1.4) * 1.5;
      gx += (dx / d) * k + (dz / d) * k * 0.4;
      gz += (dz / d) * k - (dx / d) * k * 0.4;
    }
    const danger = this.vehicleNear(w, w.crossing ? 2.2 : 1.1, gx, gz);
    // Walk where the body faces, slowing into turns, so nobody drifts sideways.
    const left = Math.abs(w.turnTo(Math.atan2(gx, gz), dt, 16));
    const want = danger || resting ? 0 : w.pace * Math.max(0.32, Math.cos(Math.min(left, 1.5)));
    w.speed += Math.max(-2.8 * dt, Math.min(1.7 * dt, want - w.speed));
    const p = { x: w.x + Math.sin(w.h) * w.speed * dt, z: w.z + Math.cos(w.h) * w.speed * dt };
    for (const m of this.world.movers) {
      if (Math.abs(m.axle.x - p.x) > 5 || Math.abs(m.axle.z - p.z) > 5) continue;
      const push = circleVsObb(p.x, p.z, w.r, m.body());
      if (push) {
        p.x += push.x;
        p.z += push.z;
      }
    }
    this.collision.resolve(p, w.r - 0.05);
    const moved = Math.hypot(p.x - w.x, p.z - w.z);
    w.stuck = moved < 0.2 * dt && !danger && !resting ? w.stuck + dt : 0;
    w.speed = Math.min(w.speed, dt > 0 ? moved / dt + 0.15 : 0);
    w.x = p.x;
    w.z = p.z;
    if (w.stuck > 1.5) {
      w.stuck = 0;
      w.crossing = null;
      w.dir = -w.dir as 1 | -1;
      w.leg = Math.max(0, Math.min(w.way.length - 1, w.leg + w.dir));
    }
  }

  private nextLeg(w: Walker): void {
    const n = w.leg + w.dir;
    if (n >= 0 && n < w.way.length) {
      w.leg = n;
      return;
    }
    // At the end of a block: cross to a nearby pavement when the way is open.
    const options: Array<{ way: P2[]; leg: number; dir: 1 | -1 }> = [];
    for (const way of this.ways) {
      if (way === w.way) continue;
      for (const [i, dir] of [[0, 1], [way.length - 1, -1]] as const) {
        const d = dist(w, way[i]);
        if (d < 15 && this.open(w, way[i])) options.push({ way, leg: i, dir });
      }
    }
    if (options.length && this.rnd() < 0.8) {
      const o = options[Math.floor(this.rnd() * options.length)];
      w.way = o.way;
      w.dir = o.dir;
      w.leg = o.leg;
      w.crossing = o.way[o.leg];
      w.pause = 0.4 + this.rnd() * 1.2;
      return;
    }
    w.dir = -w.dir as 1 | -1;
    w.leg += w.dir;
    w.pause = this.rnd() * 2;
  }

  private open(a: P2, b: P2): boolean {
    const l = dist(a, b);
    for (let s = 0.5; s < l; s += 0.6) if (this.collision.blocked(a.x + ((b.x - a.x) * s) / l, a.z + ((b.z - a.z) * s) / l, 0.25)) return false;
    return true;
  }

  /** A vehicle is about to sweep the spot this person is stepping into. */
  private vehicleNear(p: P2, seconds: number, gx: number, gz: number): boolean {
    const nx = p.x + gx * 0.9;
    const nz = p.z + gz * 0.9;
    return this.world.movers.some((m) => this.sweeps(m, nx, nz, seconds) && !this.sweeps(m, p.x, p.z, seconds));
  }
  private sweeps(m: Mover, x: number, z: number, seconds: number): boolean {
    if (Math.abs(m.v) < 0.25) return false;
    const b = m.body();
    const s = Math.sign(m.v);
    const reach = b.hl + Math.abs(m.v) * seconds;
    const c = closestOnSegment(x, z, b.x, b.z, b.x + Math.sin(b.h) * reach * s, b.z + Math.cos(b.h) * reach * s);
    return c.d < b.hw + 0.4;
  }

  // --- Customers --------------------------------------------------------

  /** Reconcile customers with vehicle states; called every frame. */
  updateCustomers(vehicles: readonly Vehicle[], dt: number): void {
    for (const v of vehicles) {
      let c = this.customers.get(v);
      v.customerHeld = false;
      if (v.status === 'parked' || v.status === 'customer-returning' || v.status === 'awaiting-payment') {
        if (!c) this.customers.set(v, (c = { person: new Person(v.def.type === 'motorcycle'), vehicle: v, path: customerPath(this.lot, v.bay!.def), phase: 'toShop', t: 0, shown: 0 }));
        const p = c.person;
        const before = { x: p.x, z: p.z };
        const fresh = p.x === 0 && p.z === 0;
        const at = alongPath(c.path, c.shown);
        const [sx, sz] = [Math.sin(at.h), Math.cos(at.h)];
        let turn = 0;
        if (v.status === 'parked') {
          c.phase = c.t >= 1 && c.shown > 0.985 ? 'inside' : 'toShop';
          if (c.t < 1 && !this.vehicleNear(at, 1.6, sx, sz)) c.t = Math.min(1, c.t + dt / v.bay!.walkSeconds);
        } else if (v.status === 'customer-returning') {
          c.phase = 'return';
          c.t = 1 - v.returnProgress;
          v.customerHeld = this.vehicleNear(at, 1.6, -sx, -sz);
          turn = Math.PI;
        } else {
          c.t = 0;
          c.phase = c.shown > 0.012 ? 'return' : 'waiting';
          turn = c.phase === 'return' ? Math.PI : -Math.PI / 2;
        }
        c.shown += (c.t - c.shown) * (1 - Math.exp(-4.5 * dt));
        const to = alongPath(c.path, c.shown);
        p.x = to.x;
        p.z = to.z;
        if (fresh) p.h = to.h + turn;
        else p.turnTo(to.h + turn, dt);
        p.visible = c.phase !== 'inside';
        const moved = Math.hypot(p.x - before.x, p.z - before.z);
        p.speed = dt > 0 && moved < 1 ? moved / dt : 0;
      } else if (c) this.customers.delete(v);
    }
    for (const v of this.customers.keys()) if (!vehicles.includes(v)) this.customers.delete(v);
  }

  /** People that drivers must stop for. */
  obstacles(player: P2): Array<{ x: number; z: number; r: number }> {
    const out = [{ x: player.x, z: player.z, r: CONFIG.player.radius }];
    for (const w of this.walkers) out.push(w);
    // Customers standing at their own door are tucked between the bays.
    for (const c of this.customers.values()) if ((c.phase === 'toShop' || c.phase === 'return') && c.t > 0.1 && c.t < 0.97) out.push(c.person);
    return out;
  }
}

// Cars and motorbikes pulling up at street food stalls: the driver (and maybe
// a passenger) gets out, eats at the dine-in table if the stall has one, or
// buys at the cart, then drives on. Whoever is minding the street can collect
// the parking money while they are stopped, as at the lot.

import type { P2 } from '../geo/geometry2d';
import type { CollisionWorld, Seat } from '../sim/CollisionWorld';
import type { DynamicWorld } from '../sim/Mover';
import type { Stall } from '../world/World';
import { flee } from './Scare';
import { Person } from './PedestrianManager';
import type { TrafficVehicle } from './TrafficManager';

interface Site {
  stall: Stall;
  region: string;
  /** The kerb in front of the cart. */
  kerb: P2;
  /** Who is stopped at each of the two places along the kerb. */
  spots: Array<Visit | null>;
}

interface Diner {
  person: Person;
  seat: Seat | null;
  /** Where a customer without a seat stands at the cart. */
  stand: P2 | null;
  phase: 'in' | 'go' | 'eat' | 'back';
  t: number;
  from: P2;
}

export interface Visit {
  v: TrafficVehicle;
  site: Site;
  spot: number;
  phase: 'coming' | 'stopped' | 'leaving';
  /** Seconds the stop lasts once everyone is at the stall. */
  left: number;
  paid: boolean;
  diners: Diner[];
  /** Waiting at the car for the attendant, who is close by. */
  waitPay: number;
}

const WALK = 1.25;

export class StallStops {
  private sites: Site[] = [];
  readonly visits = new Map<TrafficVehicle, Visit>();
  /** Car and site pairs already decided, so each car makes up its mind once per stall. */
  private decided = new Set<string>();
  private planIn = 0;

  constructor(
    private collision: CollisionWorld,
    private world: DynamicWorld,
    private rnd: () => number = Math.random,
  ) {}

  addStalls(region: string, stalls: readonly Stall[]): void {
    for (const s of stalls) {
      if (!s.street) continue;
      // The cart faces the street; its kerb is 2.4 m in front of it.
      this.sites.push({ stall: s, region, kerb: { x: s.x + Math.sin(s.yaw) * 2.4, z: s.z + Math.cos(s.yaw) * 2.4 }, spots: [null, null] });
    }
  }

  /** A stall was run over: whoever is there breaks off, and nobody stops there any more. */
  close(stall: Stall): void {
    for (const [v, visit] of this.visits) {
      if (visit.site.stall !== stall) continue;
      if (visit.phase === 'coming') this.end(v, visit);
      else {
        visit.left = 0;
        visit.paid = true; // no meal, no parking money
        for (const d of visit.diners) if (d.phase === 'go') [d.phase, d.t] = ['back', 0];
      }
    }
    this.sites = this.sites.filter((s) => s.stall !== stall);
  }

  dropRegion(region: string): void {
    for (const [v, visit] of this.visits) if (visit.site.region === region) this.end(v, visit);
    this.sites = this.sites.filter((s) => s.region !== region);
  }

  reset(): void {
    for (const [v, visit] of this.visits) this.end(v, visit);
    this.decided.clear();
  }

  /** Everyone out of a stopped car, for drawing and for bumping into. */
  get people(): Person[] {
    const out: Person[] = [];
    for (const visit of this.visits.values()) for (const d of visit.diners) if (d.phase !== 'in') out.push(d.person);
    return out;
  }

  /** Whether the driver sits in the car (hidden while out at the stall). */
  aboard(v: TrafficVehicle): boolean {
    const visit = this.visits.get(v);
    return !visit || visit.diners.every((d) => d.phase === 'in');
  }

  /** Every stopped car that has not paid for its parking. */
  get unpaid(): Visit[] {
    return [...this.visits.values()].filter((v) => !v.paid && v.phase === 'stopped');
  }

  /** A stopped car the attendant can collect from, nearest within `range` of its body. */
  payable(x: number, z: number, range: number): Visit | null {
    let best: Visit | null = null;
    let bd = range;
    for (const visit of this.visits.values()) {
      if (visit.paid || visit.phase !== 'stopped') continue;
      const p = visit.v.position;
      const d = Math.hypot(p.x - x, p.z - z) - visit.v.def.length / 2;
      if (d < bd) {
        bd = d;
        best = visit;
      }
    }
    return best;
  }

  /** What a stop at a warung costs: the usual fee, or the street rate for trucks and the like. */
  fee(visit: Visit): number {
    return visit.v.def.fee || (visit.v.def.type === 'motorcycle' ? 2000 : 5000);
  }

  pay(visit: Visit): void {
    visit.paid = true;
    visit.waitPay = 0;
  }

  update(dt: number, traffic: readonly TrafficVehicle[], player: P2): void {
    this.planIn -= dt;
    if (this.planIn <= 0) {
      this.planIn = 0.5;
      for (const v of traffic) this.consider(v);
    }
    const live = new Set(traffic);
    for (const [v, visit] of this.visits) {
      if (!live.has(v)) {
        this.end(v, visit);
        continue;
      }
      this.step(v, visit, dt, player);
    }
  }

  /** Does this car stop at a stall a little way up its road, on the kerb side? */
  private consider(v: TrafficVehicle): void {
    if (v.stop || v.midway || v.fare || v.hired || this.visits.has(v) || v.def.patrol || v.def.heavy || v.def.noStop || v.held) return;
    const { x, z } = v.axle;
    for (const site of this.sites) {
      if (Math.abs(site.kerb.x - x) > 55 || Math.abs(site.kerb.z - z) > 55) continue;
      const key = `${v.id}|${site.stall.x}|${site.stall.z}`;
      if (this.decided.has(key)) continue;
      // Where the kerb comes closest along the road ahead.
      let best = Infinity;
      let bestD = 0;
      for (let d = 12; d <= 46; d += 1) {
        const p = v.route.track.at(v.s + d);
        const dd = Math.hypot(p.x - site.kerb.x, p.z - site.kerb.z);
        if (dd < best) {
          best = dd;
          bestD = d;
        }
      }
      if (best > 6.5 || bestD <= 12 || bestD >= 46) continue;
      const p = v.route.track.at(v.s + bestD);
      // Keep-left traffic: the stall must be on the left of the lane.
      const right = (site.kerb.x - p.x) * -Math.cos(p.h) + (site.kerb.z - p.z) * Math.sin(p.h);
      if (right > -1.1 || right < -6.5) continue;
      this.decided.add(key);
      if (this.rnd() > (v.def.type === 'motorcycle' ? 0.38 : 0.3)) continue;
      const spot = site.spots.findIndex((s) => !s);
      if (spot < 0) continue;
      const centre = (v.frontLen - v.def.rearOverhang) / 2; // axle to the middle of the body
      const at = v.s + bestD - centre + (spot === 0 ? 0.6 : -(v.def.length + 1.2));
      // Too close to stop gently from this speed.
      if (at - v.s < 9 || (v.v * v.v) / (2 * 3.4 * 0.6) > at - v.s) continue;
      const lat = Math.min(-0.2, right + v.def.width / 2 + 0.35);
      v.stop = { s: at, lat, parked: false };
      const visit: Visit = { v, site, spot, phase: 'coming', left: 0, paid: false, diners: [], waitPay: 0 };
      site.spots[spot] = visit;
      this.visits.set(v, visit);
      return;
    }
  }

  private step(v: TrafficVehicle, visit: Visit, dt: number, player: P2): void {
    if (visit.phase === 'coming') {
      if (!v.stop || v.blockedFor > 8) return this.end(v, visit); // could not get in
      if (!v.stop.parked) return;
      visit.phase = 'stopped';
      this.getOut(v, visit);
    }
    if (visit.phase === 'leaving') {
      if (v.canPullOut(this.world)) this.end(v, visit);
      return;
    }
    // Stopped: out, to the stall, a while there, back.
    const door = this.door(v);
    const there = visit.diners.every((d) => d.phase === 'eat');
    if (there) visit.left -= dt;
    let allIn = true;
    for (const d of visit.diners) {
      this.walk(d, visit, door, dt);
      if (d.phase !== 'in') allIn = false;
    }
    if (visit.left <= 0 && allIn) {
      // A driver sees the attendant coming over and waits a moment to pay.
      const near = Math.hypot(player.x - door.x, player.z - door.z) < 9;
      if (!visit.paid && near && visit.waitPay < 10) {
        visit.waitPay += dt;
        return;
      }
      visit.phase = 'leaving';
    }
  }

  private getOut(v: TrafficVehicle, visit: Visit): void {
    const st = visit.site.stall;
    const n = v.def.type === 'motorcycle' ? 1 : this.rnd() < 0.45 ? 2 : 1;
    const door = this.door(v);
    let dine = false;
    for (let i = 0; i < n; i++) {
      const person = new Person(v.def.type === 'motorcycle');
      if (i === 0) person.of = v;
      person.x = door.x;
      person.z = door.z;
      person.h = Math.atan2(st.x - door.x, st.z - door.z);
      person.visible = true;
      const seat = st.table ? this.collision.freeSeat(st.table.x, st.table.z, 2) : null;
      if (seat) {
        seat.by = person;
        dine = true;
      }
      // Without a seat: stand at the front of the cart to order and wait.
      const off = (i - (n - 1) / 2) * 0.6;
      const stand = seat ? null : { x: st.x + Math.sin(st.yaw) * 0.95 + Math.cos(st.yaw) * off, z: st.z + Math.cos(st.yaw) * 0.95 - Math.sin(st.yaw) * off };
      visit.diners.push({ person, seat, stand, phase: 'go', t: 0, from: { x: door.x, z: door.z } });
    }
    // A meal at the table takes a while; takeaway is quick.
    visit.left = dine ? 40 + this.rnd() * 45 : 12 + this.rnd() * 14;
  }

  /** Beside the car on the kerb side, where people get in and out. */
  private door(v: TrafficVehicle): P2 {
    const b = v.body();
    const side = b.hw + 0.4;
    return { x: b.x + Math.cos(b.h) * side, z: b.z - Math.sin(b.h) * side };
  }

  private walk(d: Diner, visit: Visit, door: P2, dt: number): void {
    const p = d.person;
    d.t += dt;
    p.startled = Math.max(0, p.startled - dt);
    p.dodge = null; // no stepping aside on the way to a meal: just a flinch
    if (p.scare && d.phase !== 'in') {
      flee(p, dt, this.collision, this.world);
      // Back to the cart after it, for who stood there.
      if (d.phase === 'eat') [d.phase, d.t] = ['go', 0];
      return;
    }
    if (d.phase === 'in') return;
    if (d.phase === 'eat') {
      if (d.seat) {
        // Slide onto the stool, turned to the table.
        const k = Math.min(1, d.t / 0.5);
        p.x = d.from.x + (d.seat.x - d.from.x) * k;
        p.z = d.from.z + (d.seat.z - d.from.z) * k;
        p.turnTo(d.seat.heading, dt, 20);
        p.sitAt = d.seat.y;
      } else {
        const st = visit.site.stall;
        p.turnTo(Math.atan2(st.x - p.x, st.z - p.z), dt, 16);
      }
      p.speed = 0;
      if (visit.left <= 0) {
        if (d.seat) {
          const f = front(d.seat);
          p.x = f.x;
          p.z = f.z;
          d.seat.by = null;
          d.seat = null;
        }
        p.sitAt = null;
        d.phase = 'back';
        d.t = 0;
      }
      return;
    }
    const goal = d.phase === 'go' ? (d.seat ? front(d.seat) : d.stand!) : door;
    const dx = goal.x - p.x;
    const dz = goal.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25 || d.t > 25) {
      if (d.phase === 'go') {
        d.phase = 'eat';
        d.from = { x: p.x, z: p.z };
      } else {
        d.phase = 'in';
        p.visible = false;
      }
      d.t = 0;
      return;
    }
    const left = Math.abs(p.turnTo(Math.atan2(dx, dz), dt, 16));
    const want = Math.min(WALK, dist * 1.6) * Math.max(0.3, Math.cos(Math.min(left, 1.5)));
    p.speed += Math.max(-2.8 * dt, Math.min(1.7 * dt, want - p.speed));
    const q = { x: p.x + Math.sin(p.h) * p.speed * dt, z: p.z + Math.cos(p.h) * p.speed * dt };
    this.collision.resolve(q, p.r - 0.05, 0, 0, p);
    p.x = q.x;
    p.z = q.z;
  }

  private end(v: TrafficVehicle, visit: Visit): void {
    for (const d of visit.diners) if (d.seat) d.seat.by = null;
    visit.diners = [];
    if (visit.site.spots[visit.spot] === visit) visit.site.spots[visit.spot] = null;
    if (v.stop) v.pullOut();
    this.visits.delete(v);
  }
}

function front(s: Seat): P2 {
  return { x: s.x + Math.sin(s.heading) * 0.55, z: s.z + Math.cos(s.heading) * 0.55 };
}

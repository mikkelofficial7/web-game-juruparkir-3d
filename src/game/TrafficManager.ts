// Background traffic following real OSM streets on the left, keeping distance,
// and overtaking vehicles queued at the kerb when the other lane is clear.

import { CONFIG, VEHICLE_DEFS, pickVehicleKey, type VehicleDef } from './GameConfig';
import { isPublic } from './Fleet';
import { Mover, type DynamicWorld } from '../sim/Mover';
import { bodyAt } from '../sim/LotLayout';
import { obbOverlap, type Pose } from '../sim/obb';
import type { PathTrack } from '../sim/PathTrack';

export interface TrafficRoute {
  track: PathTrack;
  weight: number;
  speed: number;
}

export class TrafficVehicle extends Mover {
  s = 0;
  private lat = 0; // shift to the right of the lane while overtaking
  private latTarget = 0;
  private overtakeLeft = 0;
  private readonly cruise: number;

  constructor(key: string, def: VehicleDef, readonly route: TrafficRoute, rnd: () => number) {
    super(key, def, rnd);
    this.cruise = Math.min(route.speed * (0.8 + rnd() * 0.35), def.pedal ? 3.6 + rnd() : def.trike ? 7.5 + rnd() * 1.5 : 99);
    this.v = this.cruise * 0.8;
    this.axle = this.pose(0);
  }

  /** Pulling up by the kerb (at a food stall), and whether it has stopped there. */
  stop: { s: number; lat: number; parked: boolean } | null = null;

  get parkedLike(): boolean {
    return !!this.stop?.parked;
  }

  /** Nothing coming up behind in the lane: safe to pull out from the kerb. */
  canPullOut(world: DynamicWorld): boolean {
    for (const x of [-16, -12, -8, -4, 0, 4]) {
      const b = bodyAt(this.pose(this.s + x, 0), this.def, 0.4);
      if (world.movers.some((m) => m !== this && obbOverlap(b, m.body()))) return false;
    }
    return true;
  }

  /** Back into the lane and on its way. */
  pullOut(): void {
    this.stop = null;
    this.latTarget = 0;
  }
  get canBreakTie(): boolean {
    return true;
  }
  get done(): boolean {
    return this.s >= this.route.track.length - 2;
  }

  pose(s: number, lat = this.lat): Pose {
    const p = this.route.track.at(s);
    // "Right of travel" = forward x up.
    return { x: p.x - Math.cos(p.h) * lat, z: p.z + Math.sin(p.h) * lat, h: p.h };
  }

  update(dt: number, world: DynamicWorld): void {
    if (this.stop?.parked) {
      // Engine off by the stall: stands until the driver is back.
      this.v = 0;
      this.braking = false;
      this.blockedFor = 0;
      return;
    }
    const t = this.route.track;
    const d = CONFIG.driving;
    const horizon = Math.min(26, (this.v * this.v) / (2 * d.brake) + 6);
    const seen = this.look((x) => this.pose(this.s + x, x < 7 ? this.lat + ((this.latTarget - this.lat) * x) / 7 : this.latTarget), world, horizon);
    let target = this.cruise;
    for (const a of [1.5, 5, 9]) {
      const k = Math.abs(t.curvature(this.s + a));
      if (k > 0.01) target = Math.min(target, Math.sqrt(d.lateralAccel / k) + a * 0.12);
    }
    if (seen.dist < horizon) target = Math.min(target, Mover.stopSpeed(seen.dist - d.gap, seen.speed));
    // Pull up at the end of the road, to wait there until out of sight.
    target = Math.min(target, Mover.stopSpeed(t.length - 1.5 - this.s, 0));

    // Go around something that is standing at the kerb.
    if (!this.stop && seen.blocker && Math.abs(seen.blocker.v) < 0.3 && seen.dist < 9 && this.latTarget === 0 && this.blockedFor > 0.6) {
      const need = 7 + this.def.length + seen.blocker.def.length;
      if (this.passable(world, need)) {
        this.latTarget = 2.35;
        this.overtakeLeft = need;
      }
    }

    if (this.stop) {
      // Ease over to the kerb over the last stretch and stop beside the stall.
      const to = this.stop.s - this.s;
      target = Math.min(target, Mover.stopSpeed(to, 0), 6);
      if (to < 16) this.latTarget = this.stop.lat;
      if (to < 0.6 && Math.abs(this.v) < 0.25) this.stop.parked = Math.abs(this.lat - this.stop.lat) < 0.5;
    }
    const moved = this.drive(target, dt);
    this.s += moved;
    const rate = moved * 0.42;
    this.lat += Math.max(-rate, Math.min(rate, this.latTarget - this.lat));
    if (this.latTarget > 0) {
      this.overtakeLeft -= moved;
      if ((this.overtakeLeft <= 0 || this.blockedFor > 3) && this.clearToReturn(world)) this.latTarget = 0;
    }
    const slope = moved > 1e-4 ? Math.max(-1, Math.min(1, (this.latTarget - this.lat) / 4)) * 0.3 : 0;
    this.axle = this.pose(this.s);
    this.axle.h -= Math.abs(this.latTarget - this.lat) > 0.05 ? slope : 0;
    this.steerFor(t.curvature(this.s + 1), dt);
  }

  /** Room to go round: the other lane free now and for the seconds it takes, and a gap to come back into. */
  private passable(world: DynamicWorld, need: number): boolean {
    const back = [need, need + 3].map((x) => bodyAt(this.pose(this.s + x, 0), this.def, 0.3));
    const ahead = this.pose(this.s + need / 2, 2.35);
    for (const m of world.movers) {
      if (m === this) continue;
      const body = m.body();
      if (back.some((b) => obbOverlap(b, body))) return false;
      const dx = m.axle.x - ahead.x, dz = m.axle.z - ahead.z;
      const run = dx * Math.sin(ahead.h) + dz * Math.cos(ahead.h);
      const off = Math.abs(dx * Math.cos(ahead.h) - dz * Math.sin(ahead.h));
      const oncoming = Math.cos(m.axle.h - ahead.h) < -0.5 && Math.abs(m.v) > 0.3;
      if (oncoming && off < 2.2 && run > -need / 2 && run < need / 2 + 14 + Math.abs(m.v) * 4) return false;
    }
    for (let x = 4; x < 30 + this.def.length; x += 3) {
      const b = bodyAt(this.pose(this.s + x, 2.35), this.def, 0.15);
      if (world.movers.some((m) => m !== this && obbOverlap(b, m.body()))) return false;
    }
    return true;
  }

  private clearToReturn(world: DynamicWorld): boolean {
    for (let x = -this.def.length / 4; x < 8; x += 2.5) {
      const b = bodyAt(this.pose(this.s + x, 0), this.def, 0.3);
      if (world.movers.some((m) => m !== this && obbOverlap(b, m.body()))) return false;
    }
    return true;
  }
}

export class TrafficManager {
  vehicles: TrafficVehicle[] = [];
  /** Where the player is; new cars only start on routes near it. */
  focus: { x: number; z: number } | null = null;
  /** The famous places on the map now: most public transport passes by them. */
  hubs: ReadonlyArray<{ x: number; z: number; reach: number }> = [];
  private timer = 0;
  private reach = new Map<TrafficRoute, { x: number; z: number }[]>();

  constructor(
    private routes: TrafficRoute[],
    private world: DynamicWorld,
    private rnd: () => number = Math.random,
  ) {}

  /** Fill the streets at once so the first frame is already alive. */
  populate(): void {
    this.vehicles = [];
    // Filling at the start of a shift, before anything is seen: anywhere goes.
    this.filling = true;
    for (let i = 0; i < CONFIG.traffic.vehicles * 3 && this.vehicles.length < CONFIG.traffic.vehicles; i++) this.spawn(this.rnd());
    this.filling = false;
  }

  /** Routes of a map tile that just loaded. */
  addRoutes(routes: TrafficRoute[]): void {
    this.routes.push(...routes);
  }

  /** A map tile went away: its routes and the cars on them. */
  removeRoutes(routes: TrafficRoute[]): void {
    const gone = new Set(routes);
    this.routes = this.routes.filter((r) => !gone.has(r));
    this.vehicles = this.vehicles.filter((v) => !gone.has(v.route));
    for (const r of routes) this.reach.delete(r);
  }

  /** A few points along a route, to tell how close it comes to the player. */
  private samples(r: TrafficRoute): { x: number; z: number }[] {
    let s = this.reach.get(r);
    if (!s) {
      s = [];
      for (let d = 0; d < r.track.length; d += 20) s.push(r.track.at(d));
      this.reach.set(r, s);
    }
    return s;
  }

  private filling = false;
  /** Seconds until police or army next come by: irregular, never on a beat. */
  private patrolIn = 30 + Math.random() * 90;

  /** Police (a patrol car, or motorbikes) or an army convoy, sent down a road out of sight. */
  private sendPatrol(): void {
    const police = this.rnd() < 0.6;
    const keys = police ? (this.rnd() < 0.65 ? ['police'] : this.rnd() < 0.5 ? ['policeBike'] : ['policeBike', 'policeBike']) : this.rnd() < 0.5 ? ['armyJeep', 'armyTruck'] : ['armyJeep', 'armyTruck', 'armyTruck'];
    const lead = this.spawn(0.15 + this.rnd() * 0.5, keys[0]);
    if (!lead) {
      this.patrolIn = 5 + this.rnd() * 10; // nowhere unseen just now: try again soon
      return;
    }
    // The rest follow in a column behind the leader on the same road.
    let s = lead.s;
    for (const key of keys.slice(1)) {
      s -= VEHICLE_DEFS[key].length + 4 + this.rnd() * 3;
      if (s < 0) break;
      const v = new TrafficVehicle(key, VEHICLE_DEFS[key], lead.route, this.rnd);
      v.s = s;
      v.axle = lead.route.track.at(s);
      const box = v.body(1.5);
      if ([...this.world.movers, ...this.vehicles].some((m) => obbOverlap(box, m.body()))) break;
      this.vehicles.push(v);
    }
  }

  private spawn(at: number, forced?: string): TrafficVehicle | null {
    const f = this.focus;
    const pool = f ? this.routes.filter((r) => this.samples(r).some((p) => Math.hypot(p.x - f.x, p.z - f.z) < 260)) : this.routes;
    if (!pool.length) return null;
    // Taxis, bajaj and angkot go where the passengers are.
    const { hubShare, elsewhere, hubReach } = CONFIG.traffic;
    const near = f ? this.hubs.filter((h) => Math.hypot(h.x - f.x, h.z - f.z) < h.reach + 400) : this.hubs;
    const past = forced || !near.length ? [] : pool.filter((x) => this.samples(x).some((p) => near.some((h) => Math.hypot(p.x - h.x, p.z - h.z) < h.reach + hubReach)));
    const service = !forced && this.rnd() < (past.length ? hubShare : elsewhere);
    const from = service && past.length ? past : pool;
    let r = this.rnd() * from.reduce((s, x) => s + x.weight, 0);
    const route = from.find((x) => (r -= x.weight) <= 0) ?? from[0];
    // Jakarta traffic: more motorbikes than anything else.
    const bike = this.rnd() < CONFIG.traffic.bikeShare;
    const key = forced ?? pickVehicleKey((d) => (service ? isPublic(d) : !isPublic(d) && (d.type === 'motorcycle') === bike) && route.speed >= (d.minRoad ?? 0), this.rnd());
    const v = new TrafficVehicle(key, VEHICLE_DEFS[key], route, this.rnd);
    // Never pop up in view: the asked-for spot, else a few others along the
    // route that the player cannot see (and not too far away).
    const len = route.track.length * 0.85;
    const tries = [at * len, ...Array.from({ length: 6 }, () => this.rnd() * len)];
    const s = tries.find((d) => {
      const p = route.track.at(d);
      return (this.filling || this.world.canVanish(p.x, p.z)) && (!f || Math.hypot(p.x - f.x, p.z - f.z) < 260);
    });
    if (s === undefined) return null;
    v.s = s;
    v.axle = route.track.at(v.s);
    const box = v.body(3);
    if ([...this.world.movers, ...this.vehicles].some((m) => obbOverlap(box, m.body()))) return null;
    this.vehicles.push(v);
    return v;
  }

  update(dt: number): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = CONFIG.traffic.spawnGap * (0.6 + this.rnd());
      if (this.vehicles.filter((v) => !v.def.patrol).length < CONFIG.traffic.vehicles) this.spawn(0);
    }
    this.patrolIn -= dt;
    if (this.patrolIn <= 0) {
      // Anywhere from under a minute to several minutes apart.
      this.patrolIn = 40 + this.rnd() * 240;
      this.sendPatrol();
    }
    for (const v of this.vehicles) v.update(dt, this.world);
    // Cars far from the player are let go, so new ones come where it is.
    const f = this.focus;
    const lost = (v: TrafficVehicle) => !!f && Math.hypot(v.axle.x - f.x, v.axle.z - f.z) > 340;
    // A car at the end of its road (or stuck) waits there until out of view.
    const gone = (v: TrafficVehicle) => (v.done || v.blockedFor > 40 || lost(v)) && this.world.canVanish(v.axle.x, v.axle.z);
    if (this.vehicles.some(gone)) this.vehicles = this.vehicles.filter((v) => !gone(v));
  }
}

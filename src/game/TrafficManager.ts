// Background traffic following real OSM streets on the left, keeping distance,
// and overtaking vehicles queued at the kerb when the other lane is clear.

import { CONFIG, VEHICLE_DEFS, pickVehicleKey, type VehicleDef } from './GameConfig';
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
    this.cruise = route.speed * (0.8 + rnd() * 0.35);
    this.v = this.cruise * 0.8;
    this.axle = this.pose(0);
  }

  get parkedLike(): boolean {
    return false;
  }
  get canBreakTie(): boolean {
    return true;
  }
  get done(): boolean {
    return this.s >= this.route.track.length - 2;
  }

  private pose(s: number, lat = this.lat): Pose {
    const p = this.route.track.at(s);
    // "Right of travel" = forward x up.
    return { x: p.x - Math.cos(p.h) * lat, z: p.z + Math.sin(p.h) * lat, h: p.h };
  }

  update(dt: number, world: DynamicWorld): void {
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
    if (seen.blocker && Math.abs(seen.blocker.v) < 0.3 && seen.dist < 9 && this.latTarget === 0 && this.blockedFor > 0.6) {
      if (this.passable(world)) {
        this.latTarget = 2.35;
        this.overtakeLeft = 16;
      }
    }

    const moved = this.drive(target, dt);
    this.s += moved;
    const rate = moved * 0.42;
    this.lat += Math.max(-rate, Math.min(rate, this.latTarget - this.lat));
    if (this.latTarget > 0) {
      this.overtakeLeft -= moved;
      if (this.overtakeLeft <= 0 && this.clearToReturn(world)) this.latTarget = 0;
    }
    const slope = moved > 1e-4 ? Math.max(-1, Math.min(1, (this.latTarget - this.lat) / 4)) * 0.3 : 0;
    this.axle = this.pose(this.s);
    this.axle.h -= Math.abs(this.latTarget - this.lat) > 0.05 ? slope : 0;
    this.steerFor(t.curvature(this.s + 1), dt);
  }

  private passable(world: DynamicWorld): boolean {
    for (let x = 4; x < 34; x += 3) {
      const b = bodyAt(this.pose(this.s + x, 2.35), this.def, 0.15);
      if (world.movers.some((m) => m !== this && obbOverlap(b, m.body()))) return false;
    }
    return true;
  }

  private clearToReturn(world: DynamicWorld): boolean {
    for (const x of [0, 2.5, 5, 7.5]) {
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
    for (let i = 0; i < CONFIG.traffic.vehicles * 3 && this.vehicles.length < CONFIG.traffic.vehicles; i++) this.spawn(this.rnd());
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

  private spawn(at: number): void {
    const f = this.focus;
    const pool = f ? this.routes.filter((r) => this.samples(r).some((p) => Math.hypot(p.x - f.x, p.z - f.z) < 260)) : this.routes;
    if (!pool.length) return;
    let r = this.rnd() * pool.reduce((s, x) => s + x.weight, 0);
    const route = pool.find((x) => (r -= x.weight) <= 0) ?? pool[0];
    const key = pickVehicleKey(() => true, this.rnd());
    const v = new TrafficVehicle(key, VEHICLE_DEFS[key], route, this.rnd);
    v.s = at * route.track.length * 0.85;
    v.axle = route.track.at(v.s);
    const box = v.body(3);
    if ([...this.world.movers, ...this.vehicles].some((m) => obbOverlap(box, m.body()))) return;
    this.vehicles.push(v);
  }

  update(dt: number): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = CONFIG.traffic.spawnGap * (0.6 + this.rnd());
      if (this.vehicles.length < CONFIG.traffic.vehicles) this.spawn(0);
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

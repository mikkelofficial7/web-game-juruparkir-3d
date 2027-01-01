// Background traffic following real OSM streets on the left, keeping distance,
// and overtaking vehicles queued at the kerb when the other lane is clear.

import { CONFIG, VEHICLE_DEFS, pickVehicleKey, type VehicleDef } from './GameConfig';
import { anyLine, linesIn } from './AngkotRoutes';
import { isLine, isPublic } from './Fleet';
import type { CityId } from '../geo/Cities';
import type { P2 } from '../geo/geometry2d';
import { Mover, type DynamicWorld } from '../sim/Mover';
import { bodyAt } from '../sim/LotLayout';
import { obbOverlap, type Pose } from '../sim/obb';
import { PathTrack } from '../sim/PathTrack';
import { bezierJoin } from '../geo/RoadGraph';

export interface TrafficRoute {
  track: PathTrack;
  weight: number;
  speed: number;
  /** By way of a filling station: where the middle of a vehicle stands at the pump, and where it leaves the street. */
  pump?: number;
  leave?: number;
  /** A roadside pump: mostly motorbikes. */
  mini?: true;
  /** A lane of a protocol road (1 = by the kerb), which has traffic of its own. */
  protocol?: number;
  /** What a hired cab drives at most, `s` metres along. */
  limit?: (s: number) => number;
}

export class TrafficVehicle extends Mover {
  s = 0;
  private lat = 0; // shift to the right of the lane while overtaking
  private latTarget = 0;
  /** How far right of its lane it is (m; - left). */
  get aside(): number {
    return this.lat;
  }
  private overtakeLeft = 0;
  private readonly cruise: number;

  constructor(key: string, def: VehicleDef, public route: TrafficRoute, rnd: () => number) {
    super(key, def, rnd);
    this.cruise = Math.min(route.speed * (0.8 + rnd() * 0.35), def.pedal ? 3.6 + rnd() : def.trike ? 7.5 + rnd() * 1.5 : 99);
    this.v = this.cruise * 0.8;
    this.axle = this.pose(0);
    if (route.pump !== undefined) {
      this.stop = { s: route.pump - (this.frontLen - def.rearOverhang) / 2, lat: 0, parked: false };
      this.fillFor = CONFIG.fuel.stay[0] + rnd() * (CONFIG.fuel.stay[1] - CONFIG.fuel.stay[0]);
    }
  }

  /** A taxi or bajaj with somebody in it, or called by somebody: not to be had by anyone else. */
  fare: object | null = null;
  /** One of the steady stream on a protocol road: drawn light from further off (HighwayCars). */
  get light(): boolean {
    return !!this.route.protocol && this.def.type !== 'motorcycle' && !this.hired && !this.kept && !this.fare && !this.stop;
  }
  /** In a middle lane of a protocol road: does not pull over for anybody. */
  get midway(): boolean {
    return (this.route.protocol ?? 1) > 1;
  }
  readonly rise = 0;
  readonly shown = true;
  /** Taking the attendant somewhere: keeps to its own route, and stays however far it gets. */
  hired = false;
  /** An angkot with the attendant in it, on its own line: not let go out of sight. */
  kept = false;

  /** Standing `s` metres along its track and `lat` beside it: one put back after a reload. */
  putAt(s: number, lat: number): void {
    this.s = s;
    this.lat = this.latTarget = lat;
    this.v = 0;
    this.axle = this.pose(s);
  }

  /** Along another track from its start on, from where it is now. */
  follow(route: TrafficRoute): void {
    this.route = route;
    this.s = this.lat = this.latTarget = this.overtakeLeft = 0;
    this.stop = null;
    this.asked = false;
  }

  /** Seconds still to stand at the pump. */
  private fillFor = 0;
  /** On its way to the pump or at it; those in front are being served. */
  get queueing(): boolean {
    return this.route.pump !== undefined && !!this.stop && this.s > this.route.leave! - 12;
  }

  /** Seconds it has waited to let the attendant in. */
  private letFor = 0;
  /** In the line at a pump, and the attendant steers in from the side just ahead: goes after them, without a word. */
  private lets(g: Mover | null, dt: number): boolean {
    if (!g || g === this || !this.queueing || this.stop!.parked) return false;
    const b = this.body(), o = g.body(), dx = o.x - b.x, dz = o.z - b.z, f = [Math.sin(b.h), Math.cos(b.h)];
    const ahead = dx * f[0] + dz * f[1], side = Math.abs(dx * f[1] - dz * f[0]), near = ahead > 0.3 && ahead < b.hl + o.hl + 5 && side > 0.5 && side < b.hw + o.hw + 2.2;
    if (!near) {
      if (ahead < 0 || side > 8) this.letFor = 0;
      return false;
    }
    this.letFor += dt;
    return this.letFor < (Math.abs(g.v) > 0.2 ? 15 : 5); // not for ever: they may be there for something else
  }

  protected get late(): boolean {
    return this.order % CONFIG.knock.late === 0 && !this.shaken && !this.stop && !this.def.pedal && !this.def.patrol;
  }

  /** Pulling up by the kerb (at a food stall), and whether it has stopped there. */
  stop: { s: number; lat: number; parked: boolean } | null = null;

  get parkedLike(): boolean {
    return !!this.stop?.parked;
  }
  get standing(): boolean {
    return this.parkedLike || this.queueing || this.done;
  }
  protected inLine(): boolean {
    return this.queueing;
  }

  /** Nothing coming up behind in the lane: safe to pull out from the kerb. */
  canPullOut(world: DynamicWorld): boolean {
    for (const x of [-16, -12, -8, -4, 0, 4]) {
      const b = bodyAt(this.pose(this.s + x, 0), this.def, 0.4);
      // Whoever stands behind is waiting for this very vehicle: only what is on the move counts there.
      if (world.movers.some((m) => m !== this && (x >= 0 || Math.abs(m.v) > 0.3) && obbOverlap(b, m.body()))) return false;
    }
    return true;
  }

  /** Back into the lane and on its way. */
  pullOut(): void {
    this.stop = null;
    this.latTarget = 0;
  }
  get canBreakTie(): boolean {
    return !this.queueing; // nobody pushes past in the line
  }
  get done(): boolean {
    return this.s >= this.route.track.length - 2;
  }

  /** Has looked for a way on from the end of its route. */
  private asked = false;
  /** Near the end of its route: on along another one that runs through here, if any does, so it does not stand in the way. */
  goOn(routes: readonly TrafficRoute[]): void {
    const t = this.route.track;
    if (this.hired || this.asked || t.length - this.s > 14 || this.stop) return;
    this.asked = true;
    const p = t.at(this.s);
    if (this.route.protocol) {
      if (!this.joinOn(routes, p)) this.asked = t.length - this.s < 6; // perhaps the map goes on in a moment
      return;
    }
    // An angkot runs its line back and forth: round at the end into the other lane, where there is one.
    if (this.code && this.turnBack(routes, p)) return;
    for (const r of routes) {
      if (r === this.route || r.pump !== undefined) continue;
      const s = r.track.project(p.x, p.z), q = r.track.at(s);
      if (r.track.length - s < 45 || Math.hypot(q.x - p.x, q.z - p.z) > 0.7 || Math.cos(q.h - p.h) < 0.98) continue;
      this.route = r;
      this.s = s;
      this.asked = false;
      return;
    }
    // In the middle of a protocol road: in with its traffic.
    const lanes = routes.filter((r) => r.protocol);
    if (lanes.length) this.joinOn(lanes, p);
  }

  /** From the end of a stretch of protocol road on into the nearest lane that leads on, of one if there is any. */
  private joinOn(routes: readonly TrafficRoute[], p: Pose): boolean {
    let best: { r: TrafficRoute; s: number } | null = null, bd = Infinity;
    for (const r of routes) {
      if (r === this.route || r.pump !== undefined) continue;
      const s = r.track.project(p.x, p.z), q = r.track.at(s), d = Math.hypot(q.x - p.x, q.z - p.z), k = d + (r.protocol ? 0 : 6);
      if (d > 7 || k >= bd || r.track.length - s < 40 || Math.cos(q.h - p.h) < 0.9) continue;
      [best, bd] = [{ r, s }, k];
    }
    if (!best) return false;
    const { r, s } = best, d = Math.hypot(r.track.at(s).x - p.x, r.track.at(s).z - p.z);
    this.asked = false;
    if (d < 0.7) { this.route = r; this.s = s; return true; }
    // Over to it by a gentle curve.
    const rest: P2[] = [], from = { x: p.x - Math.sin(p.h), z: p.z - Math.cos(p.h) };
    for (let k = s + 8 + d * 4; k < r.track.length; k += 2) rest.push(r.track.at(k));
    if (rest.length < 3) return false;
    const { stop, lat } = this;
    this.follow({ track: PathTrack.fromPolyline([p, ...bezierJoin([from, p], rest), ...rest], 0.5), weight: 0, speed: r.speed, protocol: r.protocol });
    [this.stop, this.lat] = [stop, lat];
    return true;
  }

  /** Round into the lane the other way, a few metres across, by a wide U-turn; false when there is none. */
  private turnBack(routes: readonly TrafficRoute[], p: Pose): boolean {
    for (const r of routes) {
      if (r === this.route || r.pump !== undefined) continue;
      const s = r.track.project(p.x, p.z), q = r.track.at(s), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < 1.5 || d > 9 || Math.cos(q.h - p.h) > -0.9 || r.track.length - s < 60) continue;
      const rest: P2[] = [];
      for (let k = s + 3; k < r.track.length; k += 2) rest.push(r.track.at(k));
      rest.push(r.track.at(r.track.length));
      // Out towards the near kerb first, away from the other lane, then round: as wide as the street allows.
      const a = rest[0], k = 7, n = 20, out: P2[] = [];
      const lx = Math.cos(p.h), lz = -Math.sin(p.h), side = Math.sign((a.x - p.x) * lx + (a.z - p.z) * lz) || 1;
      const c1 = { x: p.x + Math.sin(p.h) * k - side * lx * 2, z: p.z + Math.cos(p.h) * k - side * lz * 2 };
      const c2 = { x: a.x - Math.sin(q.h) * k + side * lx * 0.6, z: a.z - Math.cos(q.h) * k + side * lz * 0.6 };
      for (let i = 1; i < n; i++) {
        const u = i / n, w = 1 - u;
        out.push({ x: w * w * w * p.x + 3 * w * w * u * c1.x + 3 * w * u * u * c2.x + u * u * u * a.x, z: w * w * w * p.z + 3 * w * w * u * c1.z + 3 * w * u * u * c2.z + u * u * u * a.z });
      }
      this.follow({ track: PathTrack.fromPolyline([{ x: p.x, z: p.z }, ...out, ...rest], 0.5), weight: 0, speed: r.speed });
      return true;
    }
    return false;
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
      // Tank full: off again as soon as the way is clear.
      if (this.route.pump !== undefined && !this.held && (this.fillFor -= dt) <= 0) this.pullOut();
      return;
    }
    const t = this.route.track;
    if (!this.queueing) {
      const r = this.goRound((s) => t.at(s), this.s, this.lat, Math.min(t.length - 2, this.stop ? this.stop.s - 16 : Infinity), dt, world);
      if (r) {
        this.s = r.s;
        this.lat = r.lat;
        this.latTarget = this.overtakeLeft = 0;
        return;
      }
    }
    const d = CONFIG.driving;
    const horizon = Math.min(this.hired ? 48 : 26, (this.v * this.v) / (2 * d.brake) + 6);
    const seen = this.look((x) => this.pose(this.s + x, x < 7 ? this.lat + ((this.latTarget - this.lat) * x) / 7 : this.latTarget), world, horizon);
    let target = this.hired && this.route.limit ? this.route.limit(this.s) : this.cruise;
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

    if (this.lets(world.guest, dt)) target = 0;

    if (this.stop) {
      // Ease over to the kerb over the last stretch and stop beside the stall.
      const to = this.stop.s - this.s;
      target = Math.min(target, Mover.stopSpeed(to, 0), this.route.pump === undefined || to < 40 ? 6 : 99);
      if (to < 16) this.latTarget = this.stop.lat;
      // Whoever called may stand in its very way: as near as a driver goes to them is near enough.
      if (to < (this.fare ? 1.6 : 0.6) && Math.abs(this.v) < 0.25) this.stop.parked = Math.abs(this.lat - this.stop.lat) < 0.5;
    }
    // Someone keeps alongside, so there is no way back in: drop behind them.
    if (this.latTarget > 0 && this.overtakeLeft < -12) target = Math.min(target, 3);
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
  /** Which part of the city a spot is in: angkot there carry the codes of its lines. */
  areaAt: (p: P2) => CityId | null = () => null;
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
    this.stream(CONFIG.traffic.protocol.most * 4);
    this.filling = false;
    this.fillPumps(this.routes);
  }

  /** Vehicles already standing in line at these pumps, where nobody sees them come. */
  private fillPumps(routes: readonly TrafficRoute[]): void {
    for (const r of routes) {
      if (r.pump === undefined) continue;
      let end = r.pump + 2.4;
      for (let n = 1 + Math.floor(this.rnd() * 3); n > 0; n--) {
        const v = new TrafficVehicle(...this.customer(r), this.rnd);
        v.s = n && end === r.pump + 2.4 ? v.stop!.s : end - v.frontLen;
        v.v = 0;
        v.axle = r.track.at(v.s);
        const box = v.body(0.3);
        if (v.s < 2 || !this.world.canVanish(v.axle.x, v.axle.z) || [...this.world.movers, ...this.vehicles].some((m) => obbOverlap(box, m.body()))) break;
        this.vehicles.push(v);
        end = v.s - v.def.rearOverhang - 1.3;
      }
    }
  }

  /** Who comes to fill up: motorbikes and cars, nothing long. */
  private customer(r: TrafficRoute): [string, VehicleDef, TrafficRoute] {
    const bike = this.rnd() < (r.mini ? 0.85 : 0.5);
    const key = pickVehicleKey((d) => !d.pedal && !d.heavy && !d.long && !d.patrol && !d.noStop && d.length < 5.6 && (d.type === 'motorcycle') === bike, this.rnd());
    return [key, VEHICLE_DEFS[key], r];
  }

  private pumpIn = 4;
  /** Another customer sets out for a pump near the player, unless the line there is full. */
  private sendToPump(): void {
    const f = this.focus, c = CONFIG.fuel;
    const open = this.routes.filter((r) => r.pump !== undefined && (!f || Math.hypot(r.track.at(r.pump).x - f.x, r.track.at(r.pump).z - f.z) < 200) && this.vehicles.filter((v) => v.route === r && v.stop).length < c.line);
    if (!open.length) return;
    const r = open[Math.floor(this.rnd() * open.length)];
    const v = new TrafficVehicle(...this.customer(r), this.rnd);
    for (let i = 0; i < 6; i++) {
      v.s = this.rnd() * Math.max(0, r.leave! - 6);
      v.axle = r.track.at(v.s);
      const box = v.body(3);
      if (!this.world.canVanish(v.axle.x, v.axle.z) || [...this.world.movers, ...this.vehicles].some((m) => obbOverlap(box, m.body()))) continue;
      this.vehicles.push(v);
      return;
    }
  }

  /** Off a ramp or flyover, and on from there with the rest. */
  takeIn(v: TrafficVehicle): void {
    this.vehicles.push(v);
  }
  /** The route that leads on from the foot of a ramp, and where along it that is. */
  wayOn(at: Pose): { route: TrafficRoute; s: number } | null {
    let best: { route: TrafficRoute; s: number } | null = null, bd = 12;
    for (const route of this.routes) {
      if (route.pump !== undefined || !this.samples(route).some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 24)) continue;
      const s = route.track.project(at.x, at.z), q = route.track.at(s), d = Math.hypot(q.x - at.x, q.z - at.z);
      if (d >= bd || route.track.length - s < 50 || Math.cos(q.h - at.h) < 0.5) continue;
      [best, bd] = [{ route, s }, d];
    }
    return best;
  }

  /** Lanes of protocol roads near the player, and how many vehicles belong on them. */
  private lanes: TrafficRoute[] = [];
  private most = 0;
  /** Keep the protocol roads round the player in steady traffic: up to `tries` more, unseen. */
  private stream(tries: number): void {
    const f = this.focus, { perKm, most } = CONFIG.traffic.protocol;
    let reach = 0;
    this.lanes = this.routes.filter((r) => {
      if (!r.protocol) return false;
      const n = f ? this.samples(r).filter((p) => Math.hypot(p.x - f.x, p.z - f.z) < 260).length : this.samples(r).length;
      reach += n * 20;
      return n > 0;
    });
    this.most = Math.min(most, Math.round((reach * perKm) / 1000));
    let now = this.vehicles.reduce((n, v) => n + (v.route.protocol ? 1 : 0), 0);
    for (; tries > 0 && now < this.most; tries--) if (this.spawn(this.rnd(), undefined, true)) now++;
  }
  private streamIn = 0;

  /** Routes of a map tile that just loaded. */
  addRoutes(routes: TrafficRoute[]): void {
    this.routes.push(...routes);
    this.fillPumps(routes);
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

  private spawn(at: number, forced?: string, stream = false): TrafficVehicle | null {
    const f = this.focus;
    const pool = stream ? this.lanes : f ? this.routes.filter((r) => r.pump === undefined && !r.protocol && this.samples(r).some((p) => Math.hypot(p.x - f.x, p.z - f.z) < 260)) : this.routes.filter((r) => r.pump === undefined && !r.protocol);
    if (!pool.length) return null;
    // Taxis, bajaj and angkot go where the passengers are.
    const { hubShare, elsewhere, hubReach } = CONFIG.traffic;
    const near = f ? this.hubs.filter((h) => Math.hypot(h.x - f.x, h.z - f.z) < h.reach + 400) : this.hubs;
    const past = forced || !near.length ? [] : pool.filter((x) => this.samples(x).some((p) => near.some((h) => Math.hypot(p.x - h.x, p.z - h.z) < h.reach + hubReach)));
    const service = !forced && this.rnd() < (past.length ? hubShare : elsewhere);
    const from = service && past.length ? past : pool;
    // Jakarta traffic: more motorbikes than anything else.
    const bike = this.rnd() < (stream ? CONFIG.traffic.protocol.bikeShare : CONFIG.traffic.bikeShare);
    // On a protocol road, by the kerb: who stops for passengers, and most motorbikes.
    const kerb = stream && (service || (bike && this.rnd() < 0.6)) ? from.filter((x) => x.protocol === 1) : [], open = kerb.length ? kerb : from;
    let r = this.rnd() * open.reduce((s, x) => s + x.weight, 0);
    const route = open.find((x) => (r -= x.weight) <= 0) ?? open[0];
    // Angkot and Jeklungko of the lines of this part of the city, back and forth along its streets.
    const area = this.areaAt(route.track.at(route.track.length / 2));
    const line = !forced && (route.protocol ?? 1) === 1 && this.rnd() < CONFIG.angkot.share ? (this.rnd() < 0.5 ? 'jeklungko' : 'angkot') : null;
    const key = forced ?? line ?? pickVehicleKey((d) => !(stream && d.pedal) && (service ? isPublic(d) : !isPublic(d) && (d.type === 'motorcycle') === bike) && route.speed >= (d.minRoad ?? 0), this.rnd());
    const v = new TrafficVehicle(key, VEHICLE_DEFS[key], route, this.rnd);
    if (isLine(v.def)) {
      const jak = v.def.livery === 'jeklungko', here = linesIn(area, jak);
      v.code = (here.length ? here[Math.floor(this.rnd() * here.length)] : anyLine(jak, v.skin)).code;
    }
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
      if (this.vehicles.filter((v) => !v.def.patrol && v.route.pump === undefined && !v.route.protocol).length < CONFIG.traffic.vehicles) this.spawn(0);
    }
    if ((this.streamIn -= dt) <= 0) {
      this.streamIn = 0.4;
      this.stream(3);
    }
    this.pumpIn -= dt;
    if (this.pumpIn <= 0) {
      this.pumpIn = CONFIG.fuel.every * (0.6 + this.rnd() * 0.8);
      this.sendToPump();
    }
    this.patrolIn -= dt;
    if (this.patrolIn <= 0) {
      // Anywhere from under a minute to several minutes apart.
      this.patrolIn = 40 + this.rnd() * 240;
      this.sendPatrol();
    }
    for (const v of this.vehicles) {
      if (v.borrowed) continue; // a wreck stands still
      v.goOn(this.routes);
      v.update(dt, this.world);
    }
    // Cars far from the player are let go, so new ones come where it is.
    const f = this.focus;
    const lost = (v: TrafficVehicle) => !!f && Math.hypot(v.axle.x - f.x, v.axle.z - f.z) > 340;
    // A car at the end of its road (or stuck) waits there until out of view.
    const gone = (v: TrafficVehicle) => !v.hired && !v.kept && (v.done || v.blockedFor > 40 || lost(v)) && this.world.canVanish(v.axle.x, v.axle.z);
    if (this.vehicles.some(gone)) this.vehicles = this.vehicles.filter((v) => !gone(v));
  }
}

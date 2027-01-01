// The attendant in the back of a taxi or bajaj: the driver takes them to the
// spot chosen on the map, by the shortest way by car, and pulls up at the kerb.
// In an angkot or Jeklungko there is no map: it keeps to its line, pulls up at
// a stop every few hundred metres, and the driver says at which one to get off:
// beside the spot marked on the map, if the line passes it.

import { polylineLength, type P2 } from '../geo/geometry2d';
import { bezierJoin, lanePolyline } from '../geo/RoadGraph';
import type { MapData, RoadClass } from '../geo/types';
import type { DynamicWorld, Mover } from '../sim/Mover';
import { circleVsObb, type Pose } from '../sim/obb';
import { PathTrack } from '../sim/PathTrack';
import type { AreaParking } from './AreaParking';
import { ParkedVehicle } from './AreaParking';
import { bench, braking, type CabStops, HAIL, isFree, kerbDoor, kerbLat, stopBy } from './CabStops';
import { isCab, isLine, takesFares, VEHICLE_DEFS } from './Fleet';
import { CONFIG, tankRange } from './GameConfig';
import { WAY_STEP } from './PostPlan';
import type { StreetCars } from './StreetCars';
import { type TrafficManager, type TrafficRoute, TrafficVehicle } from './TrafficManager';
import type { CarWay, Leg } from './Way';

/** What a taxi drives along each kind of street (m/s). */
const PACE: Record<RoadClass, number> = { primary: 16, secondary: 14, tertiary: 11, residential: 8, living: 6, service: 5.5, path: 4 };

/** From where a vehicle stands into the lane, over the first stretch that is free; the lane begins beside it. */
export function mergeInto(from: Pose, lane: P2[], open: (x: number, z: number) => boolean): P2[] {
  const nose = { x: from.x + Math.sin(from.h) * 0.6, z: from.z + Math.cos(from.h) * 0.6 };
  let first: P2[] | null = null;
  for (const reach of [6, 9, 12, 16, 21]) {
    let left = reach, i = 1;
    for (; i < lane.length - 1; i++) {
      const l = Math.hypot(lane[i].x - lane[i - 1].x, lane[i].z - lane[i - 1].z);
      if (left <= l) break;
      left -= l;
    }
    const [a, b] = [lane[i - 1], lane[i]], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = Math.min(0.98, left / l);
    const rest = [{ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, ...lane.slice(i)];
    const join = bezierJoin([from, nose], rest), all = [{ x: from.x, z: from.z }, nose, ...join, ...rest];
    first ??= all;
    // Tighter than the front wheels can turn: join further on.
    let turn = 0;
    const bend = [nose, ...join, rest[0]];
    for (let j = 2; j < bend.length; j++) {
      const [p, q, r] = [bend[j - 2], bend[j - 1], bend[j]], h = Math.atan2(r.x - q.x, r.z - q.z) - Math.atan2(q.x - p.x, q.z - p.z);
      turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(h), Math.cos(h))) / (Math.hypot(r.x - q.x, r.z - q.z) || 1));
    }
    if (turn < 0.3 && join.every((p) => open(p.x, p.z))) return all;
  }
  return first!;
}

const lanes = (legs: readonly Leg[]): P2[] => lanePolyline(legs.map((l) => ({ edge: { road: l.road, from: 0, to: 0, pts: l.pts, len: polylineLength(l.pts) }, forward: true })));

/** The way as a track to drive from `from`, and where on it to stop, if it goes that far. */
export function cabRoute(from: Pose, way: CarWay, trike: boolean, open: (x: number, z: number) => boolean): { route: TrafficRoute; stop: number | null } | null {
  const legs = [...way.legs, ...way.beyond];
  if (!way.legs.length) return null;
  const track = PathTrack.fromPolyline(mergeInto(from, lanes(legs), open), 0.5);
  const ends: Array<[number, number]> = []; // metres of street so far, and the pace up to there
  let sum = 0;
  for (const l of legs) ends.push([(sum += polylineLength(l.pts)), trike ? Math.min(CONFIG.cabs.trike, PACE[l.road.cls]) : PACE[l.road.cls]]);
  const limit = (s: number) => { const at = (s / track.length) * sum; return (ends.find(([e]) => at < e) ?? ends[ends.length - 1])[1]; };
  let stop: number | null = null;
  if (way.there) {
    const last = way.legs[way.legs.length - 1].pts, spot = last[last.length - 1];
    const about = PathTrack.fromPolyline(mergeInto(from, lanes(way.legs), open), 0.5).length;
    stop = track.project(spot.x, spot.z, Math.max(0, Math.min(track.length, about) - 15), Math.min(track.length, about + 15));
  }
  return { route: { track, weight: 0, speed: 10, limit }, stop };
}

/** The ride the attendant is on, as kept through a page reload. */
export interface SavedRide {
  key: string;
  color: number;
  plate: string;
  skin: number;
  x: number;
  z: number;
  h: number;
  fuel: number;
  /** Metres on the meter so far. */
  metres: number;
  /** The attendant had asked to get out. */
  off?: boolean;
  /** The filling station it was on its way to first. */
  pump?: P2;
  /** An angkot: its line, and how far along it. */
  line?: {
    code: string;
    /** The rest of its way, x and z by turns, from `from` metres behind it; how far beside it is, and its pace. */
    way: number[];
    from: number;
    aside: number;
    speed: number;
    passed: number;
    goal: number;
    next: number;
    dwell: number;
    arrived: boolean;
    /** Metres from the marked spot at the last stop; null before the first. */
    short: number | null;
    /** Where it was pulling up or standing: metres ahead, metres aside. */
    stop: [number, number] | null;
  };
}

/** A saved ride with everything in it checked; null when it is none. */
export function cleanRide(raw: unknown): SavedRide | null {
  const r = raw as SavedRide | null | undefined, ok = (...n: unknown[]) => n.every(Number.isFinite), up = (n: unknown, most = 1e7) => (ok(n) ? Math.max(0, Math.min(most, n as number)) : 0);
  if (!r || typeof r !== 'object' || typeof r.key !== 'string' || !Object.prototype.hasOwnProperty.call(VEHICLE_DEFS, r.key) || !takesFares(VEHICLE_DEFS[r.key]) || typeof r.plate !== 'string' || !ok(r.x, r.z, r.h, r.color, r.skin)) return null;
  const out: SavedRide = { key: r.key, color: r.color, plate: r.plate.slice(0, 20), skin: r.skin, x: r.x, z: r.z, h: r.h, fuel: ok(r.fuel) ? up(r.fuel, 1) : 1, metres: up(r.metres) };
  if (r.off === true) out.off = true;
  if (r.pump && ok(r.pump.x, r.pump.z)) out.pump = { x: r.pump.x, z: r.pump.z };
  if (!isLine(VEHICLE_DEFS[r.key])) return out;
  const l = r.line;
  if (!l || typeof l !== 'object' || !Array.isArray(l.way) || l.way.length < 4 || l.way.length > 8000 || l.way.length % 2 || !ok(...l.way)) return null;
  const passed = Math.floor(up(l.passed, 1000));
  out.line = {
    code: typeof l.code === 'string' ? l.code.slice(0, 10) : '', way: l.way.slice(), from: up(l.from, 20), aside: ok(l.aside) ? Math.max(-6, Math.min(4, l.aside)) : 0, speed: ok(l.speed) ? Math.max(3, Math.min(30, l.speed)) : 8,
    passed, goal: Math.max(passed + 1, Math.floor(up(l.goal, 1000))), next: up(l.next, 1000), dwell: up(l.dwell, 60), arrived: l.arrived === true, short: ok(l.short) ? up(l.short) : null,
    stop: Array.isArray(l.stop) && l.stop.length === 2 && ok(...l.stop) ? [l.stop[0], Math.max(-6, Math.min(4, l.stop[1]))] : null,
  };
  return out;
}

const cm = (n: number): number => Math.round(n * 100) / 100;
/** A track from `s` on as few points, none of what is left out more than 2 cm off the line. */
function outline(track: PathTrack, s: number): number[] {
  const pts: P2[] = [];
  for (let d = s; d < track.length; d += 0.5) pts.push(track.at(d));
  pts.push(track.at(track.length));
  const out = [cm(pts[0].x), cm(pts[0].z)];
  for (let i = 0; i < pts.length - 1; ) {
    let j = i + 1;
    // As far as the straight line from here still lies on all of them.
    for (let k = j + 1; k < pts.length && k - i <= 60; k++) {
      const a = pts[i], b = pts[k], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      if (pts.slice(i + 1, k).some((p) => Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / l > 0.02)) break;
      j = k;
    }
    out.push(cm(pts[j].x), cm(pts[j].z));
    i = j;
  }
  return out;
}

export class CabRide {
  /** What the attendant sits in. */
  cab: TrafficVehicle | ParkedVehicle | null = null;
  /** Cabs of no list any more: one backing out of its bay, or left standing with nowhere to go. */
  private own: ParkedVehicle[] = [];
  private stopAt: number | null = null;
  private there = false;
  private aim: object | null = null;
  private maps: readonly MapData[] = [];
  private asked = 0;
  private still = 0;
  private leaving = false;
  /** Metres driven with the attendant in the back, for the fare: the way to the pump is not counted. */
  metres = 0;
  /** Too far for one tank: on the way to a pump first ('go'), or filling up there ('fill'). */
  refill: 'go' | 'fill' | null = null;
  private fillLeft = 0;
  /** The driver sets out for the pump, starts filling, or is done and drives on. */
  onRefill: (stage: 'go' | 'fill' | 'done') => void = () => {};
  /** In an angkot on its line: stops it has pulled up at, and the one the driver lets the attendant off at. */
  line = false;
  passed = 0;
  private goal = 1;
  /** Metres to the next stop, and seconds still standing at one. */
  private next = 0;
  /** Metres from the marked spot at the last stop, and whether the van is pulling up beside it. */
  private short = Infinity;
  arrived = false;
  private dwell = 0;
  /** An angkot has pulled up at a stop: the `n`th of the `of` the attendant rides. */
  onStop: (n: number, of: number) => void = () => {};

  constructor(private world: DynamicWorld, private traffic: TrafficManager, private ranks: StreetCars, private areas: AreaParking, private stops: CabStops) {}

  reset(): void {
    this.cab = this.held = null;
    this.line = false;
    this.refill = null;
    this.own = [];
  }

  /** Vehicles only this class knows about. */
  get vehicles(): readonly ParkedVehicle[] {
    return this.own;
  }

  /** Where the attendant sits: seen on the bench of a bajaj, not seen in a taxi. */
  get seat(): { x: number; z: number; h: number; y: number | null } | null {
    return this.cab && this.seatIn(this.cab);
  }
  seatIn(v: Mover): { x: number; z: number; h: number; y: number | null } {
    const b = bench(v), p = b ?? v.position;
    return { x: p.x, z: p.z, h: v.axle.h, y: b ? b.y : null };
  }

  /** A cab standing within reach that takes passengers: at a rank, by a place, in a bay, or called. */
  near(x: number, z: number): Mover | null {
    const all: Mover[] = [...this.stops.waiting, ...this.ranks.vehicles.filter((v) => this.ranks.forHire(v)), ...this.areas.unattended];
    let best: Mover | null = null, bd = Infinity;
    for (const v of all) {
      // An angkot only on the street: one standing in a bay is not on its line.
      if (!(isCab(v.def) || (isLine(v.def) && v instanceof TrafficVehicle)) || v.borrowed || v.hits || !circleVsObb(x, z, CONFIG.cabs.reach, v.body())) continue;
      const p = v.position, d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) [best, bd] = [v, d];
    }
    return best;
  }

  /** A free one coming along the street towards the attendant, and where it would stop. */
  passing(p: P2): { v: TrafficVehicle; s: number } | null {
    let best: { v: TrafficVehicle; s: number } | null = null;
    for (const v of this.traffic.vehicles) {
      const s = isFree(v) ? stopBy(v, p, HAIL.side, HAIL.right) : null;
      if (s !== null && (!best || s - v.s < best.s - best.v.s)) best = { v, s };
    }
    return best;
  }

  /** Where it sets out from: for one in a bay, out on the street. */
  start(v: Mover): Pose {
    return (v instanceof ParkedVehicle && this.areas.wayOf(v)?.path[0]) || v.axle;
  }

  /** In, with the spot already chosen; `refill`: by way of a pump first. The tank is always full to begin with. */
  board(v: Mover, refill = false): void {
    v.fuel = 1;
    this.held = null;
    this.line = isLine(v.def) && v instanceof TrafficVehicle;
    if (this.line) {
      const [a, b] = CONFIG.angkot.stops;
      this.goal = a + Math.floor(Math.random() * (b - a + 1));
      this.passed = 0;
      this.short = Infinity;
      this.arrived = false;
      this.next = this.gap();
      this.dwell = (v as TrafficVehicle).stop ? 1.5 : 0; // called to the kerb: off after a moment
      refill = false;
    }
    this.refill = refill ? 'go' : null;
    if (refill) this.onRefill('go');
    this.leaving = this.there = false;
    this.stopAt = this.aim = null;
    this.asked = this.still = this.metres = 0;
    if (v instanceof TrafficVehicle) {
      this.stops.taken(v);
      v.fare = this;
      v.kept = this.line;
      this.cab = v;
    } else if (v instanceof ParkedVehicle) {
      const way = this.areas.wayOf(v);
      this.areas.take(v);
      this.ranks.take(v);
      if (way) {
        const track = PathTrack.fromPoses(way.path, WAY_STEP);
        v.trip = { track, s: track.length, to: 0, dir: -1, slow: 0 };
      }
      this.own.push(v);
      this.cab = v;
    }
  }

  /** The ride as it is now, to go on with after a reload; `pump`: the filling station it goes by first. */
  save(pump: P2 | null = null): SavedRide | null {
    const v = this.cab;
    if (!v) return null;
    // Put back a moment ago, and its street still to come: as it was.
    if (this.held) return this.held.saved;
    const { x, z, h } = v.axle;
    const out: SavedRide = { key: v.key, color: v.color, plate: v.plate, skin: v.skin, x: cm(x), z: cm(z), h: Math.round(h * 1e4) / 1e4, fuel: this.refill === 'fill' ? 1 : Math.round(v.fuel * 1000) / 1000, metres: Math.round(this.metres) };
    if (this.leaving) out.off = true;
    if (this.refill === 'go' && pump) out.pump = { x: cm(pump.x), z: cm(pump.z) };
    if (this.line && v instanceof TrafficVehicle) {
      const from = Math.min(v.s, 6);
      out.line = {
        code: v.code ?? '', way: outline(v.route.track, v.s - from), from: cm(from), aside: cm(v.aside), speed: cm(v.route.speed), passed: this.passed, goal: this.goal, next: cm(Math.max(0, this.next)), dwell: cm(Math.max(0, this.dwell)),
        arrived: this.arrived, short: this.short < Infinity ? Math.round(this.short) : null, stop: v.stop ? [cm(v.stop.s - v.s), cm(v.stop.lat)] : null,
      };
    }
    return out;
  }

  /** Put back after a reload, and standing still until its street is there. */
  private held: { saved: SavedRide; built: (p: P2) => boolean; t: number } | null = null;
  /** The ride from before a reload: the same vehicle where it was, with the attendant in it. It goes on once `built` says the street is there. */
  bringBack(saved: SavedRide, built: (p: P2) => boolean): TrafficVehicle | ParkedVehicle {
    const def = VEHICLE_DEFS[saved.key], l = saved.line, look = { color: saved.color, plate: saved.plate, skin: saved.skin, fuel: saved.fuel };
    this.held = { saved, built, t: 0 };
    this.stopAt = this.aim = null;
    this.there = false;
    this.asked = this.still = this.dwell = 0;
    this.leaving = !!saved.off;
    this.metres = saved.metres;
    this.refill = saved.pump ? 'go' : null;
    this.line = !!l;
    if (!l) {
      // A taxi or bajaj asks the way from where it stands, like one that sets out.
      const v = new ParkedVehicle(saved.key, def);
      Object.assign(v, look, { axle: { x: saved.x, z: saved.z, h: saved.h } });
      this.own.push(v);
      return (this.cab = v);
    }
    const pts: P2[] = [];
    for (let i = 0; i < l.way.length; i += 2) pts.push({ x: l.way[i], z: l.way[i + 1] });
    const v = new TrafficVehicle(saved.key, def, { track: PathTrack.fromPolyline(pts, 0.5), weight: 0, speed: l.speed }, Math.random);
    Object.assign(v, look, { code: l.code || null, fuel: 1, fare: this, kept: true });
    v.putAt(Math.min(l.from, v.route.track.length), l.aside);
    v.stop = { s: v.s, lat: l.aside, parked: true };
    [this.passed, this.goal, this.next, this.arrived, this.short] = [l.passed, l.goal, l.next, l.arrived, l.short ?? Infinity];
    this.traffic.vehicles.push(v);
    return (this.cab = v);
  }
  /** Its street is there: on from where it was. */
  private goOn(v: TrafficVehicle | ParkedVehicle, { line }: SavedRide): void {
    this.held = null;
    if (!line || !(v instanceof TrafficVehicle)) return;
    this.dwell = line.dwell;
    if (!line.stop) v.pullOut();
    else v.stop = { s: v.s + line.stop[0], lat: line.stop[1], parked: line.dwell > 0 };
  }

  /** Out again without a ride: one that was called drives on, one at a rank or in a bay goes on waiting. */
  decline(v: Mover): void {
    if (v instanceof TrafficVehicle) this.stops.letGo(v, 1);
  }

  /** The attendant wants out here; not in an angkot, where the driver says. */
  leave(): void {
    if (!this.line) this.leaving = true;
  }

  /** Metres from one stop of an angkot to the next. */
  private gap(): number {
    const [a, b] = CONFIG.angkot.every;
    return a + Math.random() * (b - a);
  }

  /** Where on its track an angkot passes the marked spot, when that is just ahead (or right here); null otherwise. */
  private beside(v: TrafficVehicle, pin: P2): number | null {
    const { track } = v.route, from = v.s + braking(v) + 2, to = Math.min(track.length - 2.5, from + 40);
    // Not at once on boarding close by.
    if (this.metres < CONFIG.angkot.near || to <= from) return null;
    const s = track.project(pin.x, pin.z, from, to), p = track.at(s);
    // Still coming nearer at the end of what is ahead: later, unless the street ends there.
    if (Math.hypot(p.x - pin.x, p.z - pin.z) > CONFIG.angkot.near || (s > to - 1 && to < track.length - 3)) return null;
    return s;
  }

  /**
   * One step of an angkot on its line, with the attendant aboard: on to the next stop, and out at the driver's.
   * With a spot marked on the map (`pin`) the driver lets them out beside it, and does not put them out before
   * as long as every stop is nearer to it than the last.
   */
  private rideLine(v: TrafficVehicle, dt: number, pin: P2 | null): 'there' | 'nowhere' | null {
    v.fuel = 1; // never short of fuel
    const moved = Math.abs(v.v) * dt;
    this.metres += moved;
    this.still = Math.abs(v.v) < 0.25 ? this.still + dt : 0;
    if (this.dwell > 0) {
      if (!v.stop) this.dwell = 0;
      else if ((this.dwell -= dt) <= 0) {
        if (!v.canPullOut(this.world)) this.dwell = 0.3; // something coming: a moment more
        else {
          v.pullOut();
          this.next = this.gap();
        }
      }
      return null;
    }
    if (v.stop) {
      // Pulling up at a stop; something standing right there: near enough.
      if (v.stop.parked || (this.still > 3 && v.stop.s - v.s < 25)) {
        const far = pin ? Math.hypot(v.position.x - pin.x, v.position.z - pin.z) : Infinity;
        if (this.arrived) this.goal = this.passed + 1;
        else if (far < this.short - 5) this.goal = Math.max(this.goal, this.passed + 2);
        else if (pin) this.goal = Math.min(this.goal, Math.max(this.passed + 1, CONFIG.angkot.stops[1]));
        this.short = far;
        this.onStop(++this.passed, this.goal);
        if (this.passed >= this.goal) return this.over(v, 'there');
        this.dwell = CONFIG.angkot.dwell;
      } else if (v.blockedFor > 20) return this.over(v, 'nowhere');
      return null;
    }
    // At the end of a street that leads on nowhere: everybody out.
    if (v.done && this.still > 3) {
      this.onStop(++this.passed, this.passed);
      return this.over(v, 'there');
    }
    if (v.blockedFor > 25) return this.over(v, 'nowhere');
    this.next -= moved;
    const here = pin && !v.swerving ? this.beside(v, pin) : null;
    if (here !== null) {
      this.arrived = true;
      v.stop = { s: here, lat: kerbLat(v, here, this.world), parked: false };
    } else if (this.next <= 0 && !v.swerving && Math.abs(v.route.track.curvature(v.s)) < 0.03) {
      const s = Math.min(v.route.track.length - 2.5, v.s + braking(v) + 2);
      if (s > v.s + 1) v.stop = { s, lat: kerbLat(v, s, this.world), parked: false };
    }
    return null;
  }

  /**
   * One step of the ride to `aim`, by the way `path` finds. Tells when it is over:
   * at the spot, where the attendant asked to stop, or because no street leads there.
   * `pump`: the filling station to go by first, while `refill` says so.
   */
  update(dt: number, aim: object | null, maps: readonly MapData[], path: (p: Pose) => CarWay | null | undefined,
    pump?: { aim: object | null; path: (p: Pose) => CarWay | null | undefined }): 'there' | 'off' | 'nowhere' | null {
    const v = this.cab;
    if (!v) return null;
    if (this.held) {
      // The map may never come: then on as well as it goes.
      if (!this.held.built(v.axle) && (this.held.t += dt) < 45) return null;
      this.goOn(v, this.held.saved);
    }
    if (this.refill === 'go') {
      // No street to the pump: straight there after all.
      if (pump?.aim) [aim, path] = [pump.aim, (p) => { const w = pump.path(p); if (w === null) this.refill = null; return w ?? undefined; }];
      else this.refill = null; // no pump to go to: straight there
    }
    if (v instanceof ParkedVehicle) {
      if (!v.go(dt, this.world) && v.blockedFor < 12) return null;
      v.trip = null;
      if (this.leaving || !aim) return this.over(v, 'off');
      const way = path(v.axle);
      if (way === undefined) return null;
      const r = way && cabRoute(v.axle, way, !!v.def.trike, this.open(v));
      if (!r) return this.over(v, 'nowhere');
      // On the street it is traffic like any other.
      const t = new TrafficVehicle(v.key, v.def, r.route, Math.random);
      Object.assign(t, { color: v.color, plate: v.plate, skin: v.skin, fuel: v.fuel, v: 0, fare: this });
      this.onDriver(v, t);
      this.own = this.own.filter((o) => o !== v);
      this.traffic.vehicles.push(t);
      this.cab = t;
      this.take(t, r, way, aim, maps);
      return null;
    }
    if (this.line) return this.rideLine(v, dt, aim as P2 | null);
    if (!this.refill) this.metres += Math.abs(v.v) * dt;
    v.fuel = Math.max(0, v.fuel - (Math.abs(v.v) * dt) / tankRange(v.def));
    if (this.refill === 'fill' && !this.leaving) {
      v.fuel = Math.min(1, v.fuel + CONFIG.fuel.fill * dt);
      if ((this.fillLeft -= dt) > 0) return null;
      // Full: on to the spot itself.
      v.fuel = 1;
      v.stop = null;
      this.refill = null;
      this.there = false;
      this.stopAt = this.aim = null;
      this.asked = 0;
      this.onRefill('done');
      return null;
    }
    this.still = Math.abs(v.v) < 0.25 ? this.still + dt : 0;
    if (this.leaving || !aim) {
      if (this.still > 0.2 || v.stop?.parked) return this.over(v, 'off');
      if (!this.leaving || this.stopAt !== -1) {
        this.leaving = true;
        this.stopAt = -1;
        const s = Math.min(v.route.track.length - 2.5, v.s + braking(v) + 2);
        v.stop = { s, lat: kerbLat(v, s, this.world), parked: false };
      }
      return null;
    }
    const left = v.route.track.length - v.s;
    this.asked -= dt;
    const news = this.aim !== aim, more = !this.there && left < 170 && (maps.length !== this.maps.length || maps.some((m, i) => m !== this.maps[i]) || left < 25);
    // Never in the middle of a bend, unless the track ends there.
    if ((news || more) && this.asked <= 0 && !v.swerving && (left < 15 || Math.abs(v.route.track.curvature(v.s)) < 0.03)) {
      this.asked = 0.7;
      const way = path(v.axle);
      if (way === null) return this.halt(v);
      const r = way && cabRoute(v.axle, way, !!v.def.trike, this.open(v));
      if (way && !r) return this.halt(v);
      if (way && r) this.take(v, r, way, aim, maps);
    }
    if (this.there && this.stopAt !== null) {
      const to = this.stopAt - v.s;
      if (!v.stop && to < 60 && !v.swerving) {
        const s = Math.min(v.route.track.length - 2.5, Math.max(this.stopAt, v.s + (v.v > 1 ? braking(v) : 0)));
        v.stop = { s, lat: kerbLat(v, s, this.world), parked: false };
      }
      // Something stands right where it wants to stop: near enough.
      if (v.stop?.parked || (this.still > (Math.abs(to) < 1.5 ? 1 : 6) && to < 25)) {
        if (this.refill !== 'go') return this.over(v, 'there');
        this.refill = 'fill';
        this.fillLeft = Math.max(5, (1 - v.fuel) / CONFIG.fuel.fill);
        v.stop ??= { s: v.s, lat: 0, parked: false };
        this.onRefill('fill');
      }
    }
    return null;
  }

  /** The same person drives on. */
  onDriver: (from: Mover, to: Mover) => void = () => {};

  private open(v: Mover): (x: number, z: number) => boolean {
    return (x, z) => !this.world.solid(x, z, v.def.width / 2, false);
  }

  private take(v: TrafficVehicle, r: NonNullable<ReturnType<typeof cabRoute>>, way: CarWay, aim: object, maps: readonly MapData[]): void {
    v.hired = true;
    v.follow(r.route);
    this.there = way.there;
    this.stopAt = r.stop === null ? null : Math.max(0, r.stop - (v.frontLen - v.def.rearOverhang) / 2);
    this.aim = aim;
    this.maps = [...maps];
  }

  /** No street leads on: stop first when still rolling. */
  private halt(v: TrafficVehicle): 'nowhere' | null {
    if (Math.abs(v.v) < 0.3) return this.over(v, 'nowhere');
    this.leaving = true;
    return null;
  }

  private over<T>(v: TrafficVehicle | ParkedVehicle, how: T): T {
    this.cab = null;
    if (v instanceof TrafficVehicle) {
      v.hired = v.kept = false;
      v.stop ??= { s: v.s, lat: 0, parked: true };
      v.stop.parked = true;
      this.stops.letGo(v, 3);
    }
    return how;
  }

  /** Those left standing go once nobody sees them. */
  tidy(): void {
    this.own = this.own.filter((v) => v === this.cab || !this.world.canVanish(v.axle.x, v.axle.z));
  }

  /** Where the attendant gets out: on the kerb side if there is room. */
  door(v: Mover): P2 {
    return kerbDoor(v);
  }
}

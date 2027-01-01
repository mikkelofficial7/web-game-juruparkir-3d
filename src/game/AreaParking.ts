// Every blue P beyond the main lot: the parking areas mapped in OpenStreetMap
// (amenity=parking), and the forecourts of the minimarkets and lots mapped as a
// point only ("posts", laid out by PostPlan). The attendant can work at each of them as at
// the main lot: vehicles drive in from the street, wait for a sign, park; the
// driver goes in, comes back, pays and drives off. Where nobody looks they
// also just come and go.

import type { P2 } from '../geo/geometry2d';
import { pointInPolygon } from '../geo/geometry2d';
import { BAY, islands } from '../geo/ParkingSpots';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { type Mart, MartVisit } from '../sim/Mart';
import { Mover, type DynamicWorld } from '../sim/Mover';
import { circleVsObb, obbOverlap, type OBB, type Pose } from '../sim/obb';
import { PathTrack } from '../sim/PathTrack';
import { bodyAt } from '../sim/LotLayout';
import type { Building } from '../geo/types';
import { CONFIG, VEHICLE_DEFS, pickVehicleKey } from './GameConfig';
import { isCab, isPublic } from './Fleet';
import { flee } from './Scare';
import { Person } from './PedestrianManager';
import { bayBox, BIKE, CAR, doorFor, lanesBy, planBays, wayIn, WAY_STEP, type WayIn } from './PostPlan';
import type { StreetGround } from './StreetCars';

/** On the move to or from a bay. */
interface Trip {
  track: PathTrack;
  s: number;
  to: number;
  dir: 1 | -1;
  /** Beyond this point (m) it creeps. */
  slow: number;
}

/** A vehicle standing in a bay, or driving to or from one. */
export class ParkedVehicle extends Mover {
  trip: Trip | null = null;
  get parkedLike(): boolean {
    return !this.trip;
  }
  get canBreakTie(): boolean {
    return !!this.trip;
  }

  /** Metres right of the trip's path, going round something. */
  private lean = 0;

  /** One step along the trip; true once there. */
  go(dt: number, world: DynamicWorld): boolean {
    const t = this.trip;
    if (!t) return true;
    if (t.dir > 0) {
      const r = this.goRound((s) => t.track.at(s), t.s, this.lean, Math.min(t.slow, t.to) - 1, dt, world);
      if (r) {
        t.s = r.s;
        this.lean = r.lat;
        return false;
      }
    }
    const d = CONFIG.driving, creep = t.dir < 0 || t.s > t.slow - 2;
    const horizon = Math.min(22, (this.v * this.v) / (2 * d.brake) + 5);
    const seen = this.look((x) => t.track.at(t.s + x * t.dir), world, horizon, undefined, creep ? 0.05 : 0.1);
    let target = t.dir < 0 ? 1.5 : creep ? 2.6 : this.def.pedal ? 3.8 : 7;
    for (const a of [1, 4, 8]) {
      const k = Math.abs(t.track.curvature(t.s + a * t.dir));
      if (k > 0.01) target = Math.min(target, Math.sqrt(d.lateralAccel / k) + a * 0.12);
    }
    if (seen.dist < horizon) target = Math.min(target, Mover.stopSpeed(seen.dist - (creep ? 0.5 : d.gap), seen.speed));
    const left = Math.abs(t.to - t.s);
    target = Math.min(target, Mover.stopSpeed(left, 0));
    t.s += t.dir * Math.min(left, this.drive(target, dt, t.dir));
    this.axle = t.track.at(t.s);
    this.steerFor(t.track.curvature(t.s), dt);
    if (Math.abs(t.to - t.s) > 0.06) return false;
    this.v = 0;
    this.braking = false;
    this.blockedFor = 0;
    this.trip = null;
    return true;
  }
}

interface Bay {
  x: number;
  z: number;
  h: number;
  moto: boolean;
  car: AreaCar | null;
  /** The way in from the street; undefined until looked for, null where there is none. */
  way?: WayIn | null;
}

export interface AreaCar {
  v: ParkedVehicle;
  bay: Bay;
  /**
   * coming: along the street; asking: waits there for the attendant's sign; parking: into the bay;
   * out: the driver walks off; parked: driver away; back: driver walking to it; ready: driver at the
   * door; aboard: about to go; leaving: out of the bay; going: down the street.
   */
  phase: 'coming' | 'asking' | 'parking' | 'out' | 'parked' | 'back' | 'ready' | 'aboard' | 'leaving' | 'going';
  left: number;
  paid: boolean;
  driver: Person | null;
  t: number;
  area: Area;
  /** The way it came in, and where its driver went. */
  way: WayIn | null;
  door: P2 | null;
  /** The minimarket its driver goes into, and their round of it. */
  mart?: Mart | null;
  visit?: MartVisit | null;
  /** Times it looked for a gap to drive off. */
  tries?: number;
}

interface Area {
  id: number;
  region: string;
  /** Null for a post: the ground in front of a place with a P. */
  ring: P2[] | null;
  /** Not for the public: vehicles stand there, but there is no P and nothing to collect. */
  closed?: true;
  building?: Building;
  c: P2;
  bays: Bay[] | null;
  /** Greens and ponds mapped inside it. */
  islands?: P2[][];
  /** Every bay there is room for, used or not, as painted on the ground. */
  grid?: Bay[];
  /** While its bays are being chosen: room still to try, those with a way in, those without. */
  todo?: Bay[];
  found?: Bay[];
  rest?: Bay[];
  /** Places for a P on the map, worked out from the bays. */
  signs?: P2[];
  next: number;
  /** Seconds until another vehicle drives up. */
  visitIn: number;
}

/** The other Ps on the map, and the ground they stand on. */
export interface PostSource {
  spots: () => ReadonlyArray<P2 & { building?: Building }>;
  ground: (p: P2) => StreetGround | null;
  /** Whether a vehicle may stand there; `inArea`: in a mapped parking area. */
  room: (g: StreetGround, b: OBB, inArea: boolean) => boolean;
}

/** What the attendant looks after where they stand. */
export interface Post {
  id: number;
  car: { used: number; total: number };
  motorcycle: { used: number; total: number };
  incoming: number;
}

/** With its driver in it. */
const ABOARD = new Set<AreaCar['phase']>(['coming', 'asking', 'parking', 'aboard', 'leaving', 'going']);
const OWES = new Set<AreaCar['phase']>(['back', 'ready', 'aboard']);

const { width: BAY_W, length: BAY_L, aisle: AISLE } = BAY;
/** Bays of one area that vehicles use, and those painted at most. */
const MAX_BAYS = 28;
const MAX_PAINTED = 2000;

export class AreaParking {
  private areas: Area[] = [];
  readonly cars: AreaCar[] = [];
  private filling = true;

  constructor(
    private collision: CollisionWorld,
    private world: DynamicWorld,
    /** The main lot's own ground, which the lot already runs. */
    private inLot: (p: P2) => boolean,
    private rnd: () => number = Math.random,
    /** Whether a parking area is that of a famous place: taxis and bajaj wait there too. */
    private famous: (p: P2) => boolean = () => false,
    private posts: PostSource | null = null,
  ) {}

  addAreas(region: string, areas: ReadonlyArray<{ id: number; kind: string; ring: P2[]; closed?: true }>): void {
    for (const a of areas) {
      if (a.kind !== 'parking' || a.ring.length < 3 || this.areas.some((o) => o.id === a.id)) continue;
      const c = a.ring.reduce((s, p) => ({ x: s.x + p.x / a.ring.length, z: s.z + p.z / a.ring.length }), { x: 0, z: 0 });
      if (this.inLot(c)) continue;
      this.areas.push({ id: a.id, region, ring: a.ring, closed: a.closed, islands: islands(a.ring, areas).map((i) => i.ring), c, bays: null, next: 0, visitIn: 3 + this.rnd() * 5 });
    }
  }

  dropRegion(region: string): void {
    for (const a of this.areas) if (a.region === region && a.bays) for (const b of a.bays) if (b.car) this.remove(b.car);
    this.areas = this.areas.filter((a) => a.region !== region);
  }

  reset(): void {
    for (const c of [...this.cars]) this.remove(c);
    this.filling = true;
    this.lookIn = 0;
  }

  /** For the lines on the ground (ParkingPaint). */
  get painted(): ReadonlyArray<Pick<Area, 'id' | 'ring' | 'bays' | 'grid'>> {
    return this.areas;
  }

  get vehicles(): ParkedVehicle[] {
    return this.cars.map((c) => c.v);
  }

  get people(): Person[] {
    const out: Person[] = [];
    for (const c of this.cars) if (c.driver) out.push(c.driver);
    return out;
  }

  /** Vehicles whose drivers are away. */
  get unattended(): ParkedVehicle[] {
    return this.cars.filter((c) => c.phase === 'parked').map((c) => c.v);
  }

  aboard(v: Mover): boolean {
    return this.cars.some((c) => c.v === v && (ABOARD.has(c.phase) || (c.phase === 'parked' && isCab(v.def)))); // cab drivers wait in theirs
  }

  /** The way between its bay and the street, for one that still stands in it. */
  wayOf(v: ParkedVehicle): WayIn | null {
    const c = this.cars.find((o) => o.v === v);
    if (!c) return null;
    const way = c.way ?? this.wayTo(c.bay, c.area, v), end = way?.path[way.path.length - 1];
    return end && Math.hypot(end.x - v.axle.x, end.z - v.axle.z) < 0.3 ? (c.way = way) : null;
  }
  /** Off with a passenger: somebody else runs it from now on. */
  take(v: ParkedVehicle): void {
    const c = this.cars.find((o) => o.v === v);
    if (c) this.remove(c);
  }

  /** Cars stand in these; anything else should keep out. */
  owns(v: Mover): boolean {
    return v instanceof ParkedVehicle;
  }

  /**
   * Where the map shows a P: at the bays of every parking area near enough to be
   * laid out, or of all of them. A long area, or one cut in two by a road, gets one for each part.
   */
  places(all = false): P2[] {
    return this.areas.flatMap((a) => {
      if (a.closed) return [];
      if (!a.ring) return a.bays?.length ? [a.c] : [];
      if (!a.bays && !all) return a.signs ?? [];
      if (!a.signs) {
        a.signs = [];
        let left = a.bays ?? this.layout(a); // not laid out yet: about there
        while (left.length) {
          // The bay nearest the middle of those not yet near a sign.
          const m = { x: left.reduce((n, b) => n + b.x, 0) / left.length, z: left.reduce((n, b) => n + b.z, 0) / left.length };
          const at = left.reduce((p, b) => (Math.hypot(b.x - m.x, b.z - m.z) < Math.hypot(p.x - m.x, p.z - m.z) ? b : p));
          a.signs.push({ x: at.x, z: at.z });
          left = left.filter((b) => Math.hypot(b.x - at.x, b.z - at.z) > 40);
        }
      }
      return a.signs;
    });
  }

  /** Every driver back for their vehicle who has not paid. */
  get unpaid(): AreaCar[] {
    return this.cars.filter((c) => !c.paid && OWES.has(c.phase));
  }

  /** A driver back at (or walking to) their vehicle, who can be asked to pay. */
  payable(x: number, z: number, range: number): AreaCar | null {
    let best: AreaCar | null = null;
    let bd = range;
    for (const c of this.cars) {
      if (c.paid || !OWES.has(c.phase)) continue;
      const d = Math.hypot(c.v.position.x - x, c.v.position.z - z) - c.v.def.length / 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  fee(c: AreaCar): number {
    return c.v.def.fee || (c.v.def.type === 'motorcycle' ? 2000 : 5000);
  }

  pay(c: AreaCar): void {
    c.paid = true;
  }

  /** Vehicles in the street waiting to be shown in. */
  get asking(): AreaCar[] {
    return this.cars.filter((c) => c.phase === 'asking');
  }

  /** The one waiting nearest, within `range` of its body. */
  askingNear(x: number, z: number, range: number): AreaCar | null {
    let best: AreaCar | null = null, bd = range;
    for (const c of this.asking) {
      const d = Math.hypot(c.v.position.x - x, c.v.position.z - z) - c.v.def.length / 2;
      if (d < bd) [best, bd] = [c, d];
    }
    return best;
  }

  /** The attendant waves it in. */
  direct(c: AreaCar): void {
    if (c.phase === 'asking') this.intoBay(c);
  }

  /** The P whose bays lie within `range` of here, nearest first. */
  postAt(p: P2, range: number): Post | null {
    let best: Area | null = null, bd = range;
    for (const a of this.areas) if (!a.closed) for (const b of a.bays ?? []) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < bd) [best, bd] = [a, d];
    }
    if (!best) return null;
    const side = (moto: boolean) => {
      const all = best!.bays!.filter((b) => b.moto === moto);
      return { used: all.filter((b) => b.car).length, total: all.length };
    };
    return { id: best.id, car: side(false), motorcycle: side(true), incoming: this.cars.filter((c) => c.area === best && (c.phase === 'coming' || c.phase === 'asking')).length };
  }

  /** How many Ps turned out to have no room. */
  get empties(): number {
    return this.areas.filter((a) => a.bays?.length === 0).length;
  }

  /** A P with no room for a single vehicle: nothing to do there, so no sign. */
  isEmpty(p: P2): boolean {
    return this.areas.some((a) => a.bays?.length === 0 && Math.hypot(a.c.x - p.x, a.c.z - p.z) < 3);
  }

  /** Ground of a post: its bays and the ways into them. */
  reserved(b: OBB): boolean {
    for (const a of this.areas) {
      if (a.ring || !a.bays?.length || Math.hypot(a.c.x - b.x, a.c.z - b.z) > 70) continue;
      for (const bay of a.bays) {
        if (Math.hypot(bay.x - b.x, bay.z - b.z) > 40) continue;
        if (obbOverlap(b, bayBox(bay)) || bay.way?.path.some((q, i) => i % 4 === 0 && obbOverlap(b, bodyAt(q, bay.moto ? BIKE : CAR, 0.1)))) return true;
      }
    }
    return false;
  }

  private lookIn = 0;
  private serial = 0;
  /** Ps come into reach and are laid out one at a time; those far behind are given up. */
  private lookForPosts(dt: number, player: P2): void {
    if (!this.posts) return;
    this.lookIn -= dt;
    if (this.lookIn <= 0) {
      this.lookIn = 1;
      const far = (p: P2) => Math.hypot(p.x - player.x, p.z - player.z);
      for (const a of this.areas) if (!a.ring && far(a.c) > 260) {
        for (const b of a.bays ?? []) if (b.car && !b.car.v.borrowed) this.remove(b.car);
      }
      this.areas = this.areas.filter((a) => a.ring || far(a.c) <= 260 || a.bays?.some((b) => b.car));
      for (const p of this.posts.spots()) {
        if (far(p) > 150 || this.inLot(p) || this.areas.some((a) => (a.ring ? a.bays?.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 12) : Math.hypot(a.c.x - p.x, a.c.z - p.z) < 18))) continue;
        this.areas.push({ id: -++this.serial, region: '', ring: null, building: p.building, c: { x: p.x, z: p.z }, bays: null, next: 0, visitIn: 2 + this.rnd() * 6 });
      }
    }
    const wait = this.areas.filter((a) => !a.ring && !a.bays).sort((a, b) => Math.hypot(a.c.x - player.x, a.c.z - player.z) - Math.hypot(b.c.x - player.x, b.c.z - player.z));
    let n = this.filling ? 4 : 1;
    for (const a of wait) {
      const g = this.posts.ground(a.c);
      if (!g) continue; // its houses are still being built
      a.bays = planBays(a.c, g, this.collision, (b) => this.posts!.room(g, b, false) && !this.inLot(b)).map((b) => ({ ...b, car: null }));
      if (--n <= 0) break;
    }
  }

  update(dt: number, player: P2): void {
    this.lookForPosts(dt, player);
    let planned = false, chosen = false;
    for (const a of this.areas) {
      const far = Math.hypot(a.c.x - player.x, a.c.z - player.z);
      if (far > 230) continue;
      if (a.ring && !a.bays) {
        if (!this.posts) a.grid = a.bays = this.layout(a);
        else {
          const g = this.posts.ground(a.c);
          if (g && (this.filling || !chosen)) this.choose(a, g, this.filling ? Infinity : performance.now() + 3);
          chosen = true;
        }
      }
      if (!a.bays) continue;
      // Near the attendant they drive in, about as often as at the main lot.
      a.visitIn -= dt;
      if (a.visitIn <= 0 && !planned && a.bays.length && !a.closed) {
        const by = Math.min(...a.bays.map((b) => Math.hypot(b.x - player.x, b.z - player.z)));
        const busy = this.cars.filter((c) => c.area === a && (c.phase === 'coming' || c.phase === 'asking')).length;
        a.visitIn = by < 30 ? 6 + this.rnd() * 6 : 14 + this.rnd() * 20;
        if (by < 90 && busy < 2) {
          planned = true; // one plan a frame
          if (!this.visit(a, player)) a.visitIn = 1.5;
        }
      }
      a.next -= dt;
      if (a.next > 0) continue;
      a.next = 2 + this.rnd() * 2;
      // Arrivals into empty bays, never where the player is looking.
      for (const b of a.bays) {
        if (b.car || this.rnd() > (this.filling ? 0.55 : 0.06)) continue;
        if (!this.filling && !this.world.canVanish(b.x, b.z)) continue;
        this.park(b, a);
      }
    }
    this.filling = false;
    for (const c of [...this.cars]) this.step(c, dt, player);
  }

  /**
   * Every bay there is room for, up to `most`, each fully inside the outline and
   * clear of walls and streets. First along both sides of the mapped lanes that
   * run through the area, square to them; then, where no lane comes near, rows
   * with an aisle between every two. Always the same for the same map.
   */
  private layout(a: Area, most = MAX_BAYS, index?: StreetGround['index']): Bay[] {
    const ring = a.ring!, bays: Bay[] = [];
    const xs = ring.map((p) => p.x), zs = ring.map((p) => p.z);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    /** Points of a bay: its middle and outline. */
    const outline = (x: number, z: number, h: number) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => {
      const [u, v] = [i * BAY_W * 0.48, j * BAY_L * 0.48];
      return { x: x + Math.cos(h) * u + Math.sin(h) * v, z: z - Math.sin(h) * u + Math.cos(h) * v };
    }));
    const fits = (x: number, z: number, h: number) => {
      const o = outline(x, z, h);
      return o.every((p) => pointInPolygon(p, ring) && !a.islands?.some((i) => pointInPolygon(p, i)) && !index?.map.clear?.some((i) => pointInPolygon(p, i)) && (index?.nearestRoad(p.x, p.z, 0.2)?.edge ?? 1) > 0.15)
        && !this.collision.inDoorway({ x, z, h, hw: BAY_W / 2, hl: BAY_L / 2 })
        && !this.collision.blocked(x, z, 1.3) && !o.some((p) => this.collision.blocked(p.x, p.z, 0.3));
    };
    // The same three of every ten for motorbikes: they are painted.
    const add = (x: number, z: number, h: number, n: number) => bays.push({ x, z, h, moto: n % 10 > 2 && n % 10 < 6, car: null });
    const box = (b: P2 & { h: number }, more = 0): OBB => ({ x: b.x, z: b.z, h: b.h, hw: BAY_W / 2 - 0.03, hl: BAY_L / 2 - 0.03 + more });
    const hits = (b: OBB, more = 0) => bays.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 14 && obbOverlap(b, box(o, more)));

    let h = 0, longest = 0;
    const direct = (p: P2, q: P2, share = 1) => {
      const l = Math.hypot(q.x - p.x, q.z - p.z) * share;
      if (l > longest) [longest, h] = [l, Math.atan2(q.x - p.x, q.z - p.z)];
    };
    for (const r of index?.map.roads ?? []) {
      if (r.cls !== 'service' || !r.drivable) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const p = r.pts[i - 1], q = r.pts[i], l = Math.hypot(q.x - p.x, q.z - p.z);
        if (l < BAY_W || Math.max(p.x, q.x) < x0 - 9 || Math.min(p.x, q.x) > x1 + 9 || Math.max(p.z, q.z) < z0 - 9 || Math.min(p.z, q.z) > z1 + 9) continue;
        const u = { x: (q.x - p.x) / l, z: (q.z - p.z) / l };
        const was = bays.length;
        for (const s of [1, -1]) {
          const v = { x: -u.z * s, z: u.x * s }, off = r.width / 2 + 0.5 + BAY_L / 2, face = Math.atan2(v.x, v.z);
          const count = Math.floor(l / BAY_W), start = (l - count * BAY_W) / 2 + BAY_W / 2;
          for (let n = 0; n < count && bays.length < most; n++) {
            const d = start + n * BAY_W, x = p.x + u.x * d + v.x * off, z = p.z + u.z * d + v.z * off;
            if (x < x0 || x > x1 || z < z0 || z > z1) continue;
            if (fits(x, z, face) && !hits(box({ x, z, h: face }))) add(x, z, face, n);
          }
        }
        if (bays.length > was) direct(p, q);
      }
    }
    const byLane = bays.slice();
    if (!byLane.length) ring.forEach((p, i) => direct(p, ring[(i + 1) % ring.length]));

    // u along the rows, w across them.
    const ux = Math.sin(h), uz = Math.cos(h), wx = uz, wz = -ux;
    const us = ring.map((p) => (p.x - a.c.x) * ux + (p.z - a.c.z) * uz), ws = ring.map((p) => (p.x - a.c.x) * wx + (p.z - a.c.z) * wz);
    const [u0, u1, w0, w1] = [Math.min(...us), Math.max(...us), Math.min(...ws), Math.max(...ws)];
    // A row of bays, an aisle, a row facing the other way, and so on.
    let row = 0;
    for (let w = w0 + BAY_L / 2 + 0.3; w < w1 - BAY_L / 2 && bays.length < most; w += row % 2 ? BAY_L + AISLE : BAY_L) {
      const facing = row % 2 ? h - Math.PI / 2 : h + Math.PI / 2;
      for (let u = u0 + BAY_W / 2 + 0.3, n = 0; u < u1 - BAY_W / 2 && bays.length < most; u += BAY_W, n++) {
        const x = a.c.x + ux * u + wx * w, z = a.c.z + uz * u + wz * w;
        if (!fits(x, z, facing)) continue;
        // Not up against the bays by the lanes, nor in their way or they in its.
        if (byLane.some((o) => Math.hypot(o.x - x, o.z - z) < 20 && obbOverlap(box({ x, z, h: facing }, AISLE / 2), box(o, AISLE / 2)))) continue;
        add(x, z, facing, n);
      }
      row++;
    }
    return bays;
  }

  /**
   * Which of them to use: those a car can drive into from the street, nearest
   * the street and the middle first, never across the way into another. What is left of the
   * number goes to bays where vehicles only stand. Takes turns: `until` is when to stop for now.
   */
  private choose(a: Area, g: StreetGround, until: number): void {
    const road = (b: P2) => g.index.nearestRoad(b.x, b.z, 90, (r) => r.drivable)?.edge ?? 90;
    a.grid ??= this.layout(a, MAX_PAINTED, g.index);
    a.todo ??= a.grid.map((b) => ({ b, d: road(b) + Math.hypot(b.x - a.c.x, b.z - a.c.z) * 0.1 })).sort((x, y) => y.d - x.d).map(({ b }) => b); // the last is next
    const bays = (a.found ??= []), rest = (a.rest ??= []);
    const cuts = (b: Bay) => {
      const box = bayBox(b);
      return bays.some((o) => obbOverlap(box, bayBox(o)) || o.way?.path.some((q, i) => i % 3 === 0 && Math.hypot(q.x - b.x, q.z - b.z) < 7 && obbOverlap(box, bodyAt(q, o.moto ? BIKE : CAR, 0.1))));
    };
    while (a.todo.length && bays.length < MAX_BAYS && rest.length < 150) {
      if (performance.now() > until) return;
      const b = a.todo.pop()!;
      if (cuts(b)) continue;
      b.way = wayIn(lanesBy(g.map, b), b, b.moto ? BIKE : CAR, this.collision, bays.filter((o) => Math.hypot(o.x - b.x, o.z - b.z) < 50).map(bayBox));
      (b.way ? bays : rest).push(b);
    }
    // Too narrow for rows (a strip along the street): as at a forecourt.
    if (!bays.length && !rest.length && this.posts) bays.push(...planBays(a.c, g, this.collision, (b) => this.posts!.room(g, b, true) && !this.inLot(b)).map((b) => ({ ...b, car: null })));
    for (const b of rest) if (bays.length < MAX_BAYS && !cuts(b)) bays.push(b);
    a.bays = bays;
    a.signs = a.todo = a.found = a.rest = undefined;
  }

  private park(b: Bay, a: Area): void {
    const hub = this.famous(b), { hubBays, otherBays } = CONFIG.traffic;
    const cab = !b.moto && this.rnd() < (hub ? hubBays : otherBays);
    const key = pickVehicleKey((d) => cab ? (hub ? d.livery === 'taxi' || d.livery === 'bajaj' : isPublic(d)) : !d.trafficOnly && !isPublic(d) && (d.type === 'motorcycle') === b.moto, this.rnd());
    const def = VEHICLE_DEFS[key];
    const v = new ParkedVehicle(key, def, this.rnd);
    // Body centred in the bay, nose in.
    const centre = (def.length - 2 * def.rearOverhang) / 2;
    v.axle = { x: b.x - Math.sin(b.h) * centre, z: b.z - Math.cos(b.h) * centre, h: b.h };
    const box = v.body(0.3);
    if (this.world.movers.some((m) => obbOverlap(box, m.body()))) return;
    const car: AreaCar = { v, bay: b, phase: 'parked', left: a.ring ? 40 + this.rnd() * 160 : 15 + this.rnd() * 75, paid: !!a.closed, driver: null, t: 0, area: a, way: null, door: null };
    // Cars already there at the start of a shift have been parked a while.
    if (this.filling) car.left *= this.rnd();
    b.car = car;
    this.cars.push(car);
  }

  /** The way into this bay for this vehicle, or null. */
  private wayTo(b: Bay, a: Area, v: ParkedVehicle): WayIn | null {
    const g = this.posts?.ground(b);
    if (!g || b.way === null) return null;
    const others = a.bays!.filter((o) => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 30).map(bayBox);
    const way = wayIn(lanesBy(g.map, b), b, v.def, this.collision, others);
    if (!way && b.way === undefined) b.way = null; // nobody can: not asked again
    else if (way) b.way ??= way;
    return way;
  }

  /** Someone drives up to a free bay from out of sight. */
  private visit(a: Area, player: P2): boolean {
    const free = a.bays!.filter((b) => !b.car && b.way !== null && Math.hypot(b.x - player.x, b.z - player.z) < 90);
    if (!free.length) return false;
    const b = free[Math.floor(this.rnd() * free.length)];
    const key = pickVehicleKey((d) => !d.trafficOnly && !isPublic(d) && !d.long && (d.type === 'motorcycle') === b.moto, this.rnd());
    const v = new ParkedVehicle(key, VEHICLE_DEFS[key], this.rnd);
    const way = this.wayTo(b, a, v);
    if (!way) return false;
    for (let back = 18; back <= 66; back += 6) {
      const from = way.turn - back;
      if (from < 0) return false;
      const p = way.lane.at(from);
      v.axle = p;
      const box = v.body(2);
      if (!this.world.canVanish(p.x, p.z) || this.world.movers.some((m) => obbOverlap(box, m.body()))) continue;
      const poses: Pose[] = [];
      for (let s = from; s < way.turn - 0.01; s += WAY_STEP) poses.push(way.lane.at(s));
      const turn = (poses.length - 1) * WAY_STEP;
      poses.push(...way.path);
      const track = PathTrack.fromPoses(poses, WAY_STEP);
      v.trip = { track, s: 0, to: Math.max(0.5, turn - 1), dir: 1, slow: turn };
      v.v = 4;
      const car: AreaCar = { v, bay: b, phase: 'coming', left: CONFIG.spawn.dwellMin + this.rnd() * (CONFIG.spawn.dwellMax - CONFIG.spawn.dwellMin), paid: false, driver: null, t: 0, area: a, way, door: null };
      b.car = car;
      this.cars.push(car);
      this.trips.set(car, track);
      return true;
    }
    return false;
  }
  private trips = new WeakMap<AreaCar, PathTrack>();

  private intoBay(c: AreaCar): void {
    const track = this.trips.get(c)!;
    const at = track.length - (c.way!.path.length - 1) * WAY_STEP;
    c.v.trip = { track, s: Math.max(0.5, at - 1 - WAY_STEP), to: track.length, dir: 1, slow: at };
    c.phase = 'parking';
    c.t = 0;
  }

  /** Nothing coming down the lane where it backs out. */
  private laneClear(c: AreaCar, way: WayIn): boolean {
    const p = way.lane.at(way.turn);
    return !this.world.movers.some((m) => {
      if (m === c.v || Math.abs(m.v) < 0.3) return false;
      const dx = p.x - m.axle.x, dz = p.z - m.axle.z, d = Math.hypot(dx, dz);
      if (d > 26 || Math.cos(m.axle.h - p.h) < 0.5) return false;
      return d < 7 || (dx * Math.sin(m.axle.h) + dz * Math.cos(m.axle.h)) / d > 0.85;
    });
  }

  private sides = new WeakMap<Person, 1 | -1>();
  /** The heading nearest to the wanted one with a clear step ahead, keeping to the side once chosen. */
  private wayRound(p: Person, want: number, dist: number): number {
    const near = this.world.movers.filter((m) => m.v < 0.3 && Math.abs(m.axle.x - p.x) < 9 && Math.abs(m.axle.z - p.z) < 9).map((m) => m.body(0.02));
    const step = Math.min(1.1, dist);
    const open = (h: number) => [0.35, 0.7, 1].every((k) => {
      const x = p.x + Math.sin(h) * step * k, z = p.z + Math.cos(h) * step * k;
      return !this.collision.blocked(x, z, p.r - 0.08) && !near.some((b) => circleVsObb(x, z, p.r - 0.03, b));
    });
    if (open(want)) {
      if (this.rnd() < 0.02) this.sides.delete(p); // well past it: the other side may be shorter next time
      return want;
    }
    const first = this.sides.get(p);
    const tries: Array<ReadonlyArray<1 | -1>> = first ? [[first], [first === 1 ? -1 : 1]] : [[1, -1]];
    for (const sides of tries) for (let a = 0.35; a < 2.9; a += 0.35) {
      for (const s of sides) if (open(want + a * s)) {
        this.sides.set(p, s);
        return want + a * s;
      }
    }
    return want;
  }

  /** On foot toward a point; returns how far it still is. */
  private walk(p: Person, to: P2, dt: number): number {
    const dx = to.x - p.x, dz = to.z - p.z;
    const dist = Math.hypot(dx, dz);
    const left = Math.abs(p.turnTo(this.wayRound(p, Math.atan2(dx, dz), dist), dt, 16));
    const want = Math.min(1.3, dist * 1.6 + 0.1) * Math.max(0.3, Math.cos(Math.min(left, 1.5)));
    p.speed += Math.max(-2.8 * dt, Math.min(1.7 * dt, want - p.speed));
    const q = { x: p.x + Math.sin(p.h) * p.speed * dt, z: p.z + Math.cos(p.h) * p.speed * dt };
    // Round the other vehicles.
    for (const m of this.world.movers) {
      if (Math.abs(m.axle.x - q.x) > 8 || Math.abs(m.axle.z - q.z) > 8) continue;
      const push = circleVsObb(q.x, q.z, p.r, m.body());
      if (push) {
        const side = Math.sign(push.x * dz - push.z * dx) || 1; // and along it, toward where they are going
        q.x += push.x + side * push.z * 0.3;
        q.z += push.z - side * push.x * 0.3;
      }
    }
    this.collision.resolve(q, p.r - 0.05, 0, 0, p);
    p.x = q.x;
    p.z = q.z;
    return dist;
  }

  private getOut(c: AreaCar): void {
    const at = this.door(c.v), p = new Person(c.v.def.type === 'motorcycle');
    Object.assign(p, { of: c.v, x: at.x, z: at.z, h: c.v.axle.h });
    c.driver = p;
    const g = this.posts?.ground(c.bay);
    c.mart = this.martFor(c);
    c.visit = null;
    c.door = c.mart?.front ?? (g && doorFor(c.bay, g.map, c.area.building?.ring)) ?? null;
    c.phase = 'out';
    c.t = 0;
  }

  /** The minimarket the bay belongs to; from a mapped parking area some go to one close by. */
  private martFor(c: AreaCar): Mart | null {
    const of = c.area.building?.id, far = (m: Mart) => Math.hypot(m.front.x - c.bay.x, m.front.z - c.bay.z);
    const near = this.collision.marts.filter((m) => m.spots.length && far(m) < 40).sort((a, b) => far(a) - far(b));
    if (of !== undefined) return near.find((m) => m.id === of) ?? null;
    return near[0] && this.rnd() < 0.6 ? near[0] : null;
  }

  /** Beside the driver's door. */
  private door(v: Mover): P2 {
    const b = v.body();
    const side = b.hw + 0.45;
    return { x: b.x - Math.cos(b.h) * side, z: b.z + Math.sin(b.h) * side };
  }

  private step(c: AreaCar, dt: number, player: P2): void {
    if (c.v.borrowed) return; // the owner waits until it is back
    c.t += dt;
    const near = Math.hypot(player.x - c.v.position.x, player.z - c.v.position.z);
    if (c.phase === 'coming') {
      if (c.v.go(dt, this.world)) {
        // Someone minding the place: wait for their sign. Nobody: straight in.
        if (near < 25) [c.phase, c.t] = ['asking', 0];
        else this.intoBay(c);
      } else if (c.t > 60 && this.world.canVanish(c.v.position.x, c.v.position.z)) this.remove(c);
      return;
    }
    if (c.phase === 'asking') {
      if (c.t > 14 || near > 35) this.intoBay(c); // finds its own way after a while
      return;
    }
    if (c.phase === 'parking') {
      if (c.v.go(dt, this.world)) this.getOut(c);
      else if (c.t > 60 && this.world.canVanish(c.v.position.x, c.v.position.z)) this.remove(c);
      return;
    }
    if (c.phase === 'out') {
      const p = c.driver!;
      p.startled = Math.max(0, p.startled - dt);
      p.dodge = null;
      if (flee(p, dt, this.collision, this.world)) return;
      if (c.visit) {
        if (c.visit.step(p, dt, player) !== 'in') return;
        [c.phase, c.t] = ['parked', 0]; // and stays in view, at the shelves
        return;
      }
      const to = c.door ?? { x: p.x + Math.sin(p.h) * 4, z: p.z + Math.cos(p.h) * 4 };
      const left = this.walk(p, to, dt);
      const unseen = this.world.canVanish(p.x, p.z);
      if (c.mart && left < 0.6) {
        c.visit = new MartVisit(c.mart);
        return;
      }
      if (!(c.door && left < 0.6) && !(unseen && c.t > 8) && c.t < 30) return;
      c.door = { x: p.x, z: p.z }; // and comes back the same way
      c.driver = null;
      c.phase = 'parked';
      c.t = 0;
      return;
    }
    if (c.phase === 'leaving') {
      if (!c.v.go(dt, this.world)) return;
      const lane = c.way!.lane;
      c.v.trip = { track: lane, s: c.way!.turn, to: lane.length - 1.5, dir: 1, slow: Infinity };
      c.phase = 'going';
      c.t = 0;
      c.bay.car = null;
      return;
    }
    if (c.phase === 'going') {
      const there = c.v.go(dt, this.world);
      if ((there || c.t > 4) && this.world.canVanish(c.v.position.x, c.v.position.z)) this.remove(c);
      return;
    }
    if (c.phase === 'parked') {
      c.left -= dt;
      if (c.visit && c.driver) c.visit.step(c.driver, dt, player);
      if (c.left > 0) return;
      if (c.visit && c.driver) {
        c.visit.leave();
        [c.phase, c.t] = ['back', 0];
        return;
      }
      const door = this.door(c.v);
      if (isCab(c.v.def)) {
        // The driver was in it all the time: gets out to pay.
        c.driver = Object.assign(new Person(), { of: c.v, x: door.x, z: door.z, h: c.v.axle.h });
        [c.phase, c.t] = ['ready', 0];
        return;
      }
      if (c.door) {
        // Out of the building they went into.
        const person = new Person(c.v.def.type === 'motorcycle');
        Object.assign(person, { of: c.v, x: c.door.x, z: c.door.z, h: Math.atan2(door.x - c.door.x, door.z - c.door.z) });
        c.driver = person;
        c.phase = 'back';
        c.t = 0;
        return;
      }
      // The driver comes back from somewhere the player cannot see.
      for (let i = 0; i < 6; i++) {
        const a = this.rnd() * Math.PI * 2;
        const d = 14 + this.rnd() * 10;
        const p = { x: door.x + Math.sin(a) * d, z: door.z + Math.cos(a) * d };
        if (this.collision.blocked(p.x, p.z, 0.4) || !this.world.canVanish(p.x, p.z)) continue;
        const person = new Person(c.v.def.type === 'motorcycle');
        person.of = c.v;
        person.x = p.x;
        person.z = p.z;
        person.h = Math.atan2(door.x - p.x, door.z - p.z);
        c.driver = person;
        c.phase = 'back';
        c.t = 0;
        return;
      }
      c.left = 3; // nowhere out of sight just now: a bit later
      return;
    }
    if (c.phase === 'back') {
      const p = c.driver!;
      const door = this.door(c.v);
      p.startled = Math.max(0, p.startled - dt);
      p.dodge = null;
      if (flee(p, dt, this.collision, this.world)) return;
      if (c.visit) {
        if (c.visit.step(p, dt, player) === 'out') c.visit = null;
        c.t = 0;
        return;
      }
      if (Math.hypot(door.x - p.x, door.z - p.z) < 0.35 || c.t > 45) {
        c.phase = 'ready';
        c.t = 0;
        p.speed = 0;
        return;
      }
      this.walk(p, door, dt);
      return;
    }
    if (c.phase === 'ready') {
      c.driver!.startled = Math.max(0, c.driver!.startled - dt);
      if (flee(c.driver!, dt, this.collision, this.world)) return;
      // A driver who sees the attendant close by waits to pay; otherwise gets in.
      c.driver!.turnTo(Math.atan2(player.x - c.driver!.x, player.z - c.driver!.z), dt, 10);
      if (!c.paid && near < 10 && c.t < CONFIG.spawn.paymentPatience) return; // 10 s, then off without paying
      if (c.t < 1.5) return;
      c.driver = null;
      c.phase = 'aboard';
      c.t = 0;
      return;
    }
    // Aboard: gone at once where nobody is watching, otherwise backs out into the street.
    if (c.t < 1.5) return;
    if (this.world.canVanish(c.v.position.x, c.v.position.z)) return this.remove(c);
    if (c.t < 1.5 + (c.tries ?? 0) * 2) return;
    c.tries = (c.tries ?? 0) + 1;
    const way = c.way ?? (c.tries < 4 ? this.wayTo(c.bay, c.area, c.v) : null);
    if (!way || !this.laneClear(c, way)) return;
    const end = way.path[way.path.length - 1];
    if (Math.hypot(end.x - c.v.axle.x, end.z - c.v.axle.z) > 0.3) return; // moved by the attendant
    const track = PathTrack.fromPoses(way.path, WAY_STEP);
    c.way = way;
    c.v.trip = { track, s: track.length, to: 0, dir: -1, slow: 0 };
    c.phase = 'leaving';
    c.t = 0;
  }

  private remove(c: AreaCar): void {
    if (c.bay.car === c) c.bay.car = null;
    const i = this.cars.indexOf(c);
    if (i >= 0) this.cars.splice(i, 1);
  }
}

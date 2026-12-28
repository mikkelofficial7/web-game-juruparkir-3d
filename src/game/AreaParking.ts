// Parking areas mapped in OpenStreetMap (amenity=parking) beyond the main lot.
// Their bays fill with parked cars and motorbikes, which always come and go
// out of the player's view. Now and then a driver walks back to their vehicle;
// the attendant can collect the parking money from them, as at the main lot.

import type { P2 } from '../geo/geometry2d';
import { pointInPolygon } from '../geo/geometry2d';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { Mover, type DynamicWorld } from '../sim/Mover';
import { obbOverlap } from '../sim/obb';
import { CONFIG, VEHICLE_DEFS, pickVehicleKey } from './GameConfig';
import { isPublic } from './Fleet';
import { flee } from './Scare';
import { Person } from './PedestrianManager';

/** A vehicle standing in a bay; it never drives, it only appears and goes out of view. */
export class ParkedVehicle extends Mover {
  get parkedLike(): boolean {
    return true;
  }
  get canBreakTie(): boolean {
    return false;
  }
}

interface Bay {
  x: number;
  z: number;
  h: number;
  moto: boolean;
  car: AreaCar | null;
}

export interface AreaCar {
  v: ParkedVehicle;
  bay: Bay;
  /** parked: driver away; back: driver walking to it; ready: driver at the door; aboard: about to go. */
  phase: 'parked' | 'back' | 'ready' | 'aboard';
  left: number;
  paid: boolean;
  driver: Person | null;
  t: number;
}

interface Area {
  id: number;
  region: string;
  ring: P2[];
  c: P2;
  bays: Bay[] | null;
  /** Places for a P on the map, worked out from the bays. */
  signs?: P2[];
  next: number;
}

const BAY_W = 2.7;
const BAY_L = 5.0;
const AISLE = 6.0;
const MAX_BAYS = 28;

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
  ) {}

  addAreas(region: string, areas: ReadonlyArray<{ id: number; kind: string; ring: P2[] }>): void {
    for (const a of areas) {
      if (a.kind !== 'parking' || a.ring.length < 3 || this.areas.some((o) => o.id === a.id)) continue;
      const c = a.ring.reduce((s, p) => ({ x: s.x + p.x / a.ring.length, z: s.z + p.z / a.ring.length }), { x: 0, z: 0 });
      if (this.inLot(c)) continue;
      this.areas.push({ id: a.id, region, ring: a.ring, c, bays: null, next: 0 });
    }
  }

  dropRegion(region: string): void {
    for (const a of this.areas) if (a.region === region && a.bays) for (const b of a.bays) if (b.car) this.remove(b.car);
    this.areas = this.areas.filter((a) => a.region !== region);
  }

  reset(): void {
    for (const c of [...this.cars]) this.remove(c);
    this.filling = true;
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
    return this.cars.some((c) => c.v === v && c.phase === 'aboard');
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
      if (all) a.bays ??= this.layout(a);
      if (!a.bays) return [];
      if (!a.signs) {
        a.signs = [];
        let left = a.bays;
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
    return this.cars.filter((c) => !c.paid && c.phase !== 'parked');
  }

  /** A driver back at (or walking to) their vehicle, who can be asked to pay. */
  payable(x: number, z: number, range: number): AreaCar | null {
    let best: AreaCar | null = null;
    let bd = range;
    for (const c of this.cars) {
      if (c.paid || c.phase === 'parked') continue;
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

  update(dt: number, player: P2): void {
    for (const a of this.areas) {
      const far = Math.hypot(a.c.x - player.x, a.c.z - player.z);
      if (far > 230) continue;
      a.bays ??= this.layout(a);
      a.next -= dt;
      if (a.next > 0) continue;
      a.next = 2 + this.rnd() * 2;
      // Arrivals into empty bays, never where the player is looking.
      for (const b of a.bays) {
        if (b.car || this.rnd() > (this.filling ? 0.55 : 0.06)) continue;
        if (!this.filling && !this.world.canVanish(b.x, b.z)) continue;
        this.park(b);
      }
    }
    this.filling = false;
    for (const c of [...this.cars]) this.step(c, dt, player);
  }

  /** Rows of bays along the area's longest side, each fully inside it and clear of walls. */
  private layout(a: Area): Bay[] {
    let h = 0;
    let longest = 0;
    for (let i = 0; i < a.ring.length; i++) {
      const p = a.ring[i];
      const q = a.ring[(i + 1) % a.ring.length];
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      if (l > longest) {
        longest = l;
        h = Math.atan2(q.x - p.x, q.z - p.z);
      }
    }
    // u along the rows, w across them.
    const ux = Math.sin(h), uz = Math.cos(h);
    const wx = uz, wz = -ux;
    let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity;
    for (const p of a.ring) {
      const u = (p.x - a.c.x) * ux + (p.z - a.c.z) * uz;
      const w = (p.x - a.c.x) * wx + (p.z - a.c.z) * wz;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      w0 = Math.min(w0, w);
      w1 = Math.max(w1, w);
    }
    const bays: Bay[] = [];
    // A row of bays, an aisle, a row facing the other way, and so on.
    let row = 0;
    for (let w = w0 + BAY_L / 2 + 0.3; w < w1 - BAY_L / 2 && bays.length < MAX_BAYS; w += row % 2 ? BAY_L + AISLE : BAY_L) {
      const facing = row % 2 ? h - Math.PI / 2 : h + Math.PI / 2;
      for (let u = u0 + BAY_W / 2 + 0.3; u < u1 - BAY_W / 2 && bays.length < MAX_BAYS; u += BAY_W) {
        const x = a.c.x + ux * u + wx * w;
        const z = a.c.z + uz * u + wz * w;
        const corners = [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: x + ux * i * BAY_W * 0.45 + wx * j * BAY_L * 0.45, z: z + uz * i * BAY_W * 0.45 + wz * j * BAY_L * 0.45 })));
        if (!corners.every((p) => pointInPolygon(p, a.ring))) continue;
        if (this.collision.blocked(x, z, 1.3) || corners.some((p) => this.collision.blocked(p.x, p.z, 0.3))) continue;
        bays.push({ x, z, h: facing, moto: this.rnd() < 0.3, car: null });
      }
      row++;
    }
    return bays;
  }

  private park(b: Bay): void {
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
    const car: AreaCar = { v, bay: b, phase: 'parked', left: 40 + this.rnd() * 160, paid: false, driver: null, t: 0 };
    // Cars already there at the start of a shift have been parked a while.
    if (this.filling) car.left *= this.rnd();
    b.car = car;
    this.cars.push(car);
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
    if (c.phase === 'parked') {
      c.left -= dt;
      if (c.left > 0) return;
      // The driver comes back from somewhere the player cannot see.
      const door = this.door(c.v);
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
      const dx = door.x - p.x, dz = door.z - p.z;
      const dist = Math.hypot(dx, dz);
      p.startled = Math.max(0, p.startled - dt);
      p.dodge = null;
      if (flee(p, dt, this.collision, this.world)) return;
      if (dist < 0.3 || c.t > 30) {
        c.phase = 'ready';
        c.t = 0;
        p.speed = 0;
        return;
      }
      const left = Math.abs(p.turnTo(Math.atan2(dx, dz), dt, 16));
      const want = Math.min(1.3, dist * 1.6) * Math.max(0.3, Math.cos(Math.min(left, 1.5)));
      p.speed += Math.max(-2.8 * dt, Math.min(1.7 * dt, want - p.speed));
      const q = { x: p.x + Math.sin(p.h) * p.speed * dt, z: p.z + Math.cos(p.h) * p.speed * dt };
      this.collision.resolve(q, p.r - 0.05);
      p.x = q.x;
      p.z = q.z;
      return;
    }
    if (c.phase === 'ready') {
      // A driver who sees the attendant close by waits to pay; otherwise gets in.
      const near = Math.hypot(player.x - c.v.position.x, player.z - c.v.position.z) < 10;
      c.driver!.turnTo(Math.atan2(player.x - c.driver!.x, player.z - c.driver!.z), dt, 10);
      if (!c.paid && near && c.t < 10) return; // 10 s, then off without paying
      if (c.t < 1.5) return;
      c.driver = null;
      c.phase = 'aboard';
      c.t = 0;
      return;
    }
    // Aboard: drives off once nobody is watching.
    if (c.t > 2 && this.world.canVanish(c.v.position.x, c.v.position.z)) this.remove(c);
  }

  private remove(c: AreaCar): void {
    c.bay.car = null;
    const i = this.cars.indexOf(c);
    if (i >= 0) this.cars.splice(i, 1);
  }
}

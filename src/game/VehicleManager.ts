// Spawns customer vehicles, arbitrates the shared aisle, and keeps bay
// occupancy in sync with what the vehicles physically do.

import { CONFIG, VEHICLE_DEFS, pickVehicleKey } from './GameConfig';
import type { ParkingBay, ParkingManager } from './ParkingManager';
import { Vehicle, type VehicleContext, type VehicleEvent } from './Vehicle';
import { circleVsObb, obbOverlap } from '../sim/obb';
import type { DynamicWorld } from '../sim/Mover';
import type { LotLayout } from '../sim/LotLayout';
import { validateParking } from '../sim/ParkingValidator';

const ENTRY_RUNUP = 75; // metres of street driven before reaching the lot

export class VehicleManager implements VehicleContext {
  vehicles: Vehicle[] = [];
  onEvent: ((type: VehicleEvent, v: Vehicle) => void) | null = null;

  private spawnTimer = CONFIG.spawn.first;
  readonly claims = new Map<Vehicle, [number, number]>();

  constructor(
    readonly lot: LotLayout,
    private parking: ParkingManager,
    readonly world: DynamicWorld,
    private rnd: () => number = Math.random,
  ) {}

  /**
   * False while nobody minds the lot: it is free parking, and drivers find a
   * bay, sort out their own parking and drive off without paying.
   */
  attended = true;
  private clock = 0;

  reset(): void {
    this.vehicles = [];
    this.claims.clear();
    this.spawnTimer = CONFIG.spawn.first;
  }

  update(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.trySpawn();
      this.spawnTimer = CONFIG.spawn.minInterval + this.rnd() * (CONFIG.spawn.maxInterval - CONFIG.spawn.minInterval);
    }

    // Longest wait first for drivers who need the aisle to back out.
    for (const v of this.vehicles.filter((x) => x.outRange).sort((a, b) => b.outWait - a.outWait)) {
      if (!this.claims.has(v) && v.exitPathClear(this.world)) this.claim(v, v.outRange!);
    }

    this.clock += dt;
    if (!this.attended) for (const v of this.vehicles) this.selfService(v);

    for (const v of this.vehicles) {
      if (v.borrowed) continue; // the owner waits until it is back
      const wasDeparting = v.status === 'departing';
      const event = v.update(dt, this);
      if (event === 'parked' && v.bay) this.parking.occupy(v.bay, v.id);
      if (wasDeparting && v.status === 'leaving' && v.bay) {
        this.parking.release(v.bay, v.id); // only once it has physically left
        v.bay = null;
      }
      if (event) this.onEvent?.(event, v);
    }
    if (this.vehicles.some((v) => v.status === 'exited')) this.vehicles = this.vehicles.filter((v) => v.status !== 'exited');
  }

  /** Vehicles on their way in that have not been given a bay yet. */
  get incoming(): number {
    return this.vehicles.filter((v) => v.inQueue).length;
  }

  private trySpawn(): void {
    if (this.incoming >= CONFIG.spawn.maxQueue) return;
    // Come into being out of sight: 75 m up the street, or further back
    // along it if the player can see that far; otherwise try again later.
    let s = -1;
    for (let back = ENTRY_RUNUP; back <= ENTRY_RUNUP + 90; back += 15) {
      const at = this.lot.serviceS - back;
      if (at < 1) break;
      const p = this.lot.main.at(at);
      if (this.world.canVanish(p.x, p.z)) {
        s = at;
        break;
      }
    }
    if (s < 0) return;
    const key = pickVehicleKey((d) => !d.trafficOnly, this.rnd());
    const v = new Vehicle(key, VEHICLE_DEFS[key], s, this.lot, this.rnd);
    const body = v.body(2.5);
    if (this.world.movers.some((m) => obbOverlap(body, m.body()))) return;
    this.vehicles.push(v);
  }

  /** What a driver does alone at a free lot. */
  private selfService(v: Vehicle): void {
    switch (v.needsAction()) {
      case 'direct': {
        // The first free bay of the right kind; with none, try elsewhere.
        const bay = this.parking.available(v.def)[0];
        if (bay) this.direct(v, bay, this.clock);
        else v.sendAway();
        break;
      }
      case 'fix':
        if (v.misparkedFor > 3) v.fixParking();
        break;
      case 'pay':
        v.pay(this.clock); // free parking: nothing to pay
        break;
      default:
        break;
    }
  }

  direct(v: Vehicle, bay: ParkingBay, now: number): boolean {
    if (v.needsAction() !== 'direct' || bay.accepts !== v.def.type || !this.parking.reserve(bay, v.id)) return false;
    v.assign(bay, this.lot, now);
    return true;
  }

  // --- VehicleContext ----------------------------------------------------

  // Deadlock freedom: inside the aisle a vehicle only ever waits for something
  // physically downstream of it. Fairness toward drivers backing out is applied
  // at the entry gate alone, never to someone already in the aisle.

  claim(v: Vehicle, range: [number, number]): boolean {
    if (this.claims.has(v)) return true;
    const mine = v.onMain ? Math.min(range[0], v.s - v.def.rearOverhang) : range[0];
    for (const [o, [lo, hi]] of this.claims) {
      // Anyone still driving up needs the whole stretch between it and its bay.
      const from = o.onMain ? Math.min(lo, o.s - o.def.rearOverhang) : lo;
      if (from < range[1] && hi > mine) return false;
    }
    for (const o of this.vehicles) {
      if (o === v || !o.onMain) continue;
      const rear = o.s - o.def.rearOverhang;
      const front = o.s + o.frontLen + (o.v * o.v) / (2 * CONFIG.driving.brake) + 0.2;
      if (rear >= range[1]) continue;
      // Overlapping the space, or between us and it (it would wait for our claim).
      if (front > range[0] || (v.onMain && o.s > v.s)) return false;
    }
    this.claims.set(v, range);
    return true;
  }

  release(v: Vehicle): void {
    this.claims.delete(v);
  }

  nextClaim(v: Vehicle, s: number): number {
    let best = Infinity;
    for (const [o, [lo, hi]] of this.claims) if (o !== v && hi > s && lo > s) best = Math.min(best, lo);
    return best;
  }

  get gateOpen(): boolean {
    return !this.vehicles.some((v) => v.outWait > 4);
  }

  streetClear(v: Vehicle): boolean {
    const spots = [2, 5, 8, 11].map((d) => this.lot.main.at(this.lot.exitHoldS + d));
    const horizon = v.exitWait > 7 ? 1 : 3; // seconds of traffic to yield to
    for (const m of this.world.movers) {
      if (m === v || Math.abs(m.v) < 0.4 || m instanceof Vehicle && m.s < this.lot.exitHoldS) continue;
      for (let t = 0; t <= horizon; t += 0.5) {
        const x = m.axle.x + Math.sin(m.axle.h) * m.v * t;
        const z = m.axle.z + Math.cos(m.axle.h) * m.v * t;
        if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 2.4)) return false;
      }
    }
    return true;
  }

  validate(v: Vehicle) {
    return validateParking(v.body(), v.bay!.def, {
      vehicleType: v.def.type,
      vehicleId: v.id,
      bayOwnerId: v.bay!.assignedVehicleId,
      others: this.vehicles.filter((o) => o !== v).map((o) => o.body()),
    });
  }

  /** Nearest vehicle needing the player, measured to its bodywork. */
  nearestActionable(x: number, z: number, range: number): Vehicle | null {
    return this.nearest(x, z, range, (v) => v.needsAction() !== null);
  }

  nearest(x: number, z: number, range: number, want: (v: Vehicle) => boolean): Vehicle | null {
    let best: Vehicle | null = null;
    let bd = range;
    for (const v of this.vehicles) {
      if (!want(v)) continue;
      const push = circleVsObb(x, z, range, v.body());
      const d = push ? range - Math.hypot(push.x, push.z) : Infinity;
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    return best;
  }
}

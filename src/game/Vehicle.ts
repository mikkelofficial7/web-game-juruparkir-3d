// A customer vehicle: the full lifecycle from the street to a bay and back.
// Pure simulation — rendering lives in world/VehicleView.ts.

import { clamp, smoothstep } from './utils';
import { CONFIG, type VehicleDef } from './GameConfig';
import type { ParkingBay } from './ParkingManager';
import type { VehicleStatus } from './types';
import { Mover, type DynamicWorld } from '../sim/Mover';
import { bodyAt, planManoeuvre, type LotLayout, type Manoeuvre } from '../sim/LotLayout';
import type { ParkingCheck } from '../sim/ParkingValidator';
import { obbOverlap, type Pose } from '../sim/obb';

export type VehicleEvent = 'parked' | 'misparked' | 'angryLeave' | 'unpaid' | 'customerReturning' | 'exited';

/** Services the owner provides; keeps this class free of manager imports. */
export interface VehicleContext {
  lot: LotLayout;
  world: DynamicWorld;
  /** Ask to occupy a stretch of the aisle for a manoeuvre. */
  claim(v: Vehicle, range: [number, number]): boolean;
  release(v: Vehicle): void;
  /** Current holders. Vehicles backing out are granted theirs by the owner. */
  readonly claims: ReadonlyMap<Vehicle, [number, number]>;
  /** Lowest claim start ahead of `s` held by someone else. */
  nextClaim(v: Vehicle, s: number): number;
  /** False while someone has been waiting too long to back out. */
  readonly gateOpen: boolean;
  streetClear(v: Vehicle): boolean;
  validate(v: Vehicle): ParkingCheck;
}

const RETRY_LEN = 3.4; // how far a crooked car backs out before trying again
const SETTLE = 3.4; // parking error builds up over the last metres

export class Vehicle extends Mover {
  status: VehicleStatus = 'arriving';
  bay: ParkingBay | null = null;
  startedAt = 0;
  paidAt = 0;
  s: number;
  check: ParkingCheck | null = null;
  /** Set by the owner while the attendant is actively directing this vehicle. */
  guided = false;
  guidedTime = 0;
  waited = 0;
  /** Set while the returning customer has to wait for traffic in the aisle. */
  customerHeld = false;

  private patience: number;
  private dwell = 0;
  private timer = 0;
  private plan: Manoeuvre | null = null;
  private m = 0; // progress along the manoeuvre
  private retry: 'back' | 'forward' | null = null;
  private err = { lat: 0, ang: 0, lon: 0 };
  /** Seconds spent asking for room to back out. */
  outWait = 0;
  private gateWait = 0;
  private squeeze = 0; // time spent stuck against a neighbour this manoeuvre
  private offLot = false;
  private committed = false; // crossing the pavement back into the street

  constructor(key: string, def: VehicleDef, startS: number, lot: LotLayout, rnd: () => number = Math.random) {
    super(key, def, rnd);
    this.s = startS;
    this.patience = def.patience;
    this.v = CONFIG.driving.streetSpeed * 0.8;
    this.axle = lot.main.at(startS);
    this.dwell = CONFIG.spawn.dwellMin + rnd() * (CONFIG.spawn.dwellMax - CONFIG.spawn.dwellMin);

    // Unaided drivers end up off-centre and crooked; guidance removes this.
    const sloppy = rnd() < def.skill ? 0.25 : 1;
    const moto = def.type === 'motorcycle';
    this.err = {
      lat: sloppy * (moto ? 0.12 + rnd() * 0.08 : 0.4 + rnd() * 0.2),
      ang: sloppy * (0.11 + rnd() * 0.08) * (rnd() < 0.75 ? 1 : -1),
      lon: (rnd() - 0.6) * (moto ? 0.1 : 0.3),
    };
  }

  get parkedLike(): boolean {
    return this.status === 'parked' || this.status === 'customer-returning' || this.status === 'awaiting-payment' || this.status === 'misparked';
  }

  get standing(): boolean {
    return this.parkedLike || this.inQueue;
  }
  /** In the lot, and in the line for it, everybody waits their turn. */
  protected inLine(m: Mover): boolean {
    return m instanceof Vehicle && m.inQueue && this.status !== 'leaving';
  }

  get canBreakTie(): boolean {
    return this.status === 'leaving' && this.offLot;
  }

  /** On the main path (street or aisle), as opposed to in or entering a bay. */
  get onMain(): boolean {
    return ['arriving', 'queued', 'waiting', 'assigned', 'entering', 'leaving'].includes(this.status);
  }

  get inQueue(): boolean {
    return this.status === 'arriving' || this.status === 'queued' || this.status === 'waiting';
  }

  get canGuide(): boolean {
    return this.status === 'parking';
  }

  /** 0 at the shop door, 1 back at the vehicle. */
  get returnProgress(): number {
    return this.status === 'customer-returning' ? 1 - this.timer / (this.bay?.walkSeconds ?? 5) : 0;
  }

  needsAction(): 'direct' | 'pay' | 'fix' | null {
    if (this.status === 'waiting') return 'direct';
    if (this.status === 'awaiting-payment') return 'pay';
    if (this.status === 'misparked') return 'fix';
    return null;
  }

  get patienceRatio(): number {
    return clamp(this.patience / this.def.patience, 0, 1);
  }

  /** Remaining sideways error, signed so + means the driver should steer left. */
  get lateralError(): number {
    return this.err.lat * (this.plan ? this.settle() : 0);
  }
  get manoeuvreLeft(): number {
    return this.plan ? this.plan.track.length - this.m : Infinity;
  }
  get reversing(): boolean {
    return this.v < -0.05;
  }

  /** Aisle stretch this parked driver needs before it can back out. */
  get outRange(): [number, number] | null {
    return this.status === 'departing' || this.retry === 'back' ? this.plan!.claim : null;
  }

  /** Whether the way out is clear of (possibly crooked) neighbours. */
  exitPathClear(world: DynamicWorld): boolean {
    if (this.outWait > 25) return true; // squeeze out rather than wait forever
    const end = this.retry === 'back' ? this.plan!.track.length - RETRY_LEN : 0;
    const near = world.movers.filter((m) => m instanceof Vehicle && m !== this && !m.onMain && Math.hypot(m.axle.x - this.axle.x, m.axle.z - this.axle.z) < 12).map((m) => m.body());
    for (let m = this.m; m > end; m -= 0.3) {
      const b = bodyAt(this.manoeuvrePose(m), this.def, 0.01);
      if (near.some((n) => obbOverlap(b, n))) return false;
    }
    return true;
  }

  // --- Player-driven transitions ---------------------------------------

  assign(bay: ParkingBay, lot: LotLayout, now: number): void {
    this.bay = bay;
    this.plan = planManoeuvre(lot, bay.def, this.def);
    // Drivers misjudge the far side of the bay — the side they swing in from
    // is the one they can see. (Far is -lat in the back row, +lat elsewhere.)
    const back = bay.def.kind === 'perpendicular' || bay.def.kind === 'angled';
    this.err.lat = Math.abs(this.err.lat) * (back ? -1 : 1);
    this.status = 'assigned';
    this.startedAt = now;
  }

  /** Seconds spent parked crooked, waiting for someone to say so. */
  get misparkedFor(): number {
    return this.status === 'misparked' ? this.timer : 0;
  }

  sendAway(): void {
    this.status = 'leaving';
  }

  fixParking(): void {
    if (this.status !== 'misparked') return;
    this.status = 'parking';
    this.retry = 'back';
  }

  pay(now: number): void {
    this.paidAt = now;
    this.status = 'departing';
  }

  // --- Simulation -------------------------------------------------------

  update(dt: number, ctx: VehicleContext): VehicleEvent | null {
    switch (this.status) {
      case 'arriving':
      case 'queued':
      case 'waiting':
        return this.updateQueue(dt, ctx);
      case 'assigned':
      case 'entering':
        this.updateAssigned(dt, ctx);
        return null;
      case 'parking':
        return this.updateParking(dt, ctx);
      case 'misparked':
        this.hold(dt);
        this.timer += dt;
        if (this.timer > 32) this.fixParking(); // the driver eventually sorts it out alone
        return null;
      case 'parked':
        this.hold(dt);
        this.dwell -= dt;
        if (this.dwell > 0) return null;
        this.status = 'customer-returning';
        this.timer = this.bay?.walkSeconds ?? 5;
        return 'customerReturning';
      case 'customer-returning':
        if (!this.customerHeld) this.timer -= dt;
        if (this.timer <= 0) {
          this.status = 'awaiting-payment';
          this.timer = 0;
        }
        return null;
      case 'awaiting-payment':
        this.timer += dt;
        if (this.timer < CONFIG.spawn.paymentPatience) return null;
        this.status = 'departing';
        return 'unpaid';
      case 'departing':
        this.updateDeparting(dt, ctx);
        return null;
      case 'leaving':
        return this.updateLeaving(dt, ctx);
      default:
        return null;
    }
  }

  private hold(dt: number): void {
    this.drive(0, dt);
    this.steerFor(0, dt);
  }

  /** Metres right of the main path, going round something. */
  private lean = 0;

  /** Advance along the main path without passing `stopS` or hitting anything. */
  private follow(dt: number, ctx: VehicleContext, stopS: number, cruise: number): number {
    const main = ctx.lot.main;
    const r = this.goRound((s) => main.at(s), this.s, this.lean, stopS - 1, dt, ctx.world);
    if (r) {
      this.s = r.s;
      this.lean = r.lat;
      return stopS - this.s;
    }
    const horizon = Math.min(18, (this.v * this.v) / (2 * CONFIG.driving.brake) + 4);
    const seen = this.look((d) => main.at(this.s + d), ctx.world, horizon);
    let target = cruise;
    const k = Math.max(Math.abs(main.curvature(this.s + 1.5)), Math.abs(main.curvature(this.s + 4)));
    if (k > 0.01) target = Math.min(target, Math.sqrt(CONFIG.driving.lateralAccel / k));
    target = Math.min(target, Mover.stopSpeed(stopS - this.s));
    if (seen.dist < horizon) target = Math.min(target, Mover.stopSpeed(seen.dist - CONFIG.driving.gap, seen.speed));
    this.s = Math.min(this.s + this.drive(target, dt), Math.max(this.s, stopS));
    this.axle = main.at(this.s);
    this.steerFor(main.curvature(this.s + 0.8), dt);
    return stopS - this.s;
  }

  private updateQueue(dt: number, ctx: VehicleContext): VehicleEvent | null {
    const stopS = ctx.lot.serviceS - this.frontLen;
    const cruise = stopS - this.s > 14 ? CONFIG.driving.streetSpeed : 4;
    const left = this.follow(dt, ctx, stopS, cruise);
    if (this.status !== 'waiting') {
      if (left < 0.25 && this.v < 0.1) this.status = 'waiting';
      else this.status = this.v < 0.3 && left < 30 ? 'queued' : 'arriving';
      return null;
    }
    this.patience -= dt;
    this.waited += dt;
    if (this.patience > 0) return null;
    this.sendAway();
    return 'angryLeave';
  }

  private heldAtGate(dt: number, ctx: VehicleContext): boolean {
    if (ctx.gateOpen || this.gateWait > 24 || this.s > ctx.lot.serviceS - this.frontLen + 0.5) return false;
    this.gateWait += dt;
    this.hold(dt);
    return true;
  }

  private updateAssigned(dt: number, ctx: VehicleContext): void {
    const plan = this.plan!;
    let stopS = ctx.nextClaim(this, this.s) - this.frontLen - 0.3;
    if (this.heldAtGate(dt, ctx)) return;
    if (plan.mainS - this.s < 13 && ctx.claim(this, plan.claim)) {
      stopS = Math.min(stopS, plan.mainS);
      this.status = 'entering';
    } else stopS = Math.min(stopS, Math.max(this.s, plan.claim[0] - this.frontLen - 0.3));

    // Roll straight into nose-in manoeuvres; stop first to engage reverse.
    const rolling = plan.dir === 1 && this.status === 'entering';
    const left = this.follow(dt, ctx, rolling && plan.mainS - this.s < 6 ? stopS + 1 : stopS, rolling && plan.mainS - this.s < 4 ? CONFIG.driving.manoeuvreSpeed : CONFIG.driving.lotSpeed);
    if (this.status !== 'entering') return;
    const over = this.s - plan.mainS;
    if ((rolling && over >= 0) || (!rolling && left < 0.04 && this.v < 0.05)) {
      this.status = 'parking';
      this.m = rolling ? over : 0;
      if (!rolling) this.v = 0;
    }
  }

  private settle(): number {
    const p = this.plan!;
    return smoothstep(1 - (p.track.length - this.m) / Math.min(SETTLE, p.track.length));
  }

  private manoeuvrePose(m: number): Pose {
    const p = this.plan!;
    const base = p.track.at(m);
    const w = smoothstep(1 - (p.track.length - m) / Math.min(SETTLE, p.track.length));
    const s = Math.sin(base.h);
    const c = Math.cos(base.h);
    const lat = this.err.lat * w;
    const lon = this.err.lon * w;
    return { x: base.x + c * lat + s * lon, z: base.z - s * lat + c * lon, h: base.h + this.err.ang * w };
  }

  private moveManoeuvre(dt: number, ctx: VehicleContext, toward: 1 | -1, end: number): number {
    const p = this.plan!;
    const gear = (p.dir * toward) as 1 | -1;
    const left = Math.abs(end - this.m);
    const horizon = Math.min(left, 3);
    // Centimetre precision between bays; if a sloppy neighbour still blocks the
    // way after a while, the driver squeezes past with folded mirrors.
    const pad = 0.01 - Math.min(0.15, Math.max(0, this.squeeze - 5) * 0.03);
    const seen = this.look((d) => this.manoeuvrePose(this.m + toward * Math.min(d, left)), ctx.world, horizon, undefined, pad);
    let target = Math.min(CONFIG.driving.manoeuvreSpeed * (this.def.type === 'motorcycle' ? 1.25 : 1), Mover.stopSpeed(left) + 0.04);
    if (seen.dist < horizon) {
      const parkedBlock = seen.blocker instanceof Vehicle && !seen.blocker.onMain;
      target = Math.min(target, Mover.stopSpeed(seen.dist - (parkedBlock ? 0.05 : 0.35)));
      if (parkedBlock && target < 0.1) this.squeeze += dt;
      // A driver about to touch a parked car straightens up instead.
      if (parkedBlock && toward === 1) this.damp(dt * 3);
    }
    if (Math.sign(this.v) === -gear) this.v = 0;
    this.m += toward * Math.min(left, this.drive(target, dt, gear));
    this.axle = this.manoeuvrePose(this.m);
    const k = p.track.curvature(this.m) * p.dir;
    this.steerFor(k, dt);
    return Math.abs(end - this.m);
  }

  private damp(k: number): void {
    const f = Math.exp(-k);
    this.err.lat *= f;
    this.err.ang *= f;
  }

  private updateParking(dt: number, ctx: VehicleContext): VehicleEvent | null {
    const p = this.plan!;
    if (this.retry === 'back') {
      if (!ctx.claims.has(this)) {
        this.hold(dt);
        this.outWait += dt;
        return null;
      }
      this.outWait = 0;
      const back = Math.max(0, p.track.length - RETRY_LEN);
      if (this.moveManoeuvre(dt, ctx, -1, back) < 0.03) {
        this.retry = 'forward';
        this.v = 0;
        this.err.lat *= 0.12;
        this.err.ang *= 0.12;
        this.err.lon *= 0.12; // a long car has centimetres to spare lengthwise
      }
      return null;
    }
    if (this.guided) {
      this.guidedTime += dt;
      this.damp(dt * 1.5);
    }
    if (this.moveManoeuvre(dt, ctx, 1, p.track.length) > 0.02) return null;
    this.v = 0;
    this.squeeze = 0;
    this.retry = null;
    this.timer = 0;
    this.check = ctx.validate(this);
    this.status = this.check.ok ? 'parked' : 'misparked';
    // A nose left sticking out keeps the aisle: whoever pulled up beside it
    // could neither get past nor let this driver back out to correct it.
    if (this.check.ok || this.check.outside < 0.3) ctx.release(this);
    return this.status;
  }

  private updateDeparting(dt: number, ctx: VehicleContext): void {
    const p = this.plan!;
    if (!ctx.claims.has(this)) {
      this.hold(dt);
      this.outWait += dt;
      return;
    }
    this.outWait = 0;
    if (this.moveManoeuvre(dt, ctx, -1, 0) > 0.03) return;
    ctx.release(this);
    this.s = p.mainS;
    this.v = 0;
    this.status = 'leaving';
  }

  private updateLeaving(dt: number, ctx: VehicleContext): VehicleEvent | null {
    const lot = ctx.lot;
    this.offLot = this.s > lot.mergeS + 6;
    let stopS = lot.main.length;
    if (this.heldAtGate(dt, ctx)) return null;
    if (this.s < lot.exitHoldS) stopS = ctx.nextClaim(this, this.s) - this.frontLen - 0.3;
    const holdS = lot.exitHoldS - this.frontLen;
    if (!this.committed && this.s <= holdS + 0.3) {
      if (holdS - this.s < 5 && ctx.streetClear(this)) this.committed = true;
      else stopS = Math.min(stopS, holdS);
      this.timer = this.v < 0.1 ? this.timer + dt : 0;
    }
    this.follow(dt, ctx, Math.max(stopS, this.s), this.s > lot.mergeS - 4 ? CONFIG.driving.streetSpeed : CONFIG.driving.lotSpeed);
    // Gone down the street; it only drops out once nobody can see it go.
    if (this.s >= Math.min(lot.main.length - 1, lot.mergeS + 150) && ctx.world.canVanish(this.axle.x, this.axle.z)) {
      this.status = 'exited';
      return 'exited';
    }
    return null;
  }

  /** Seconds spent stationary at the exit, so patient drivers eventually nose out. */
  get exitWait(): number {
    return this.status === 'leaving' ? this.timer : 0;
  }
}

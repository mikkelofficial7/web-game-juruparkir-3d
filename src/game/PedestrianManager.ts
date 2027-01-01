// People: passers-by and joggers following real pavements, street vendors
// pushing their carts and calling out, and customers walking between their
// vehicle and the shop.

import { closestOnSegment, dist, polylineLength, yOf, type P2, type WalkLine } from '../geo/geometry2d';
import { advance, finish, type Steps } from '../app/steps';
import { cartPlan, clearFor, lengthOf, pointAt, REACH, resample, smooth, STEP, turnSide } from '../sim/CartRoute';
import { BarberVisit } from '../sim/BarberVisit';
import type { Poise } from '../sim/BarberChair';
import type { CollisionWorld, Seat } from '../sim/CollisionWorld';
import { alongPath, customerPath } from '../sim/CustomerPath';
import { LOT_MART, type Mart, MartVisit, type ShopAct } from '../sim/Mart';
import type { LotLayout } from '../sim/LotLayout';
import type { DynamicWorld, Mover, Pedestrianish } from '../sim/Mover';
import { circleVsObb, type OBB } from '../sim/obb';
import { LEVEL, sameLevel } from '../sim/Decks';
import { CONFIG } from './GameConfig';
import { flee, hears, inLane, runOff, scare, wayOut, type Flight, type Lane } from './Scare';
import { CART_BROKEN } from './Remarks';
import type { Vehicle } from './Vehicle';
import { VENDOR_TYPES, type VendorType } from './VendorTypes';

/** Where the cart sits ahead of the vendor holding its handles. */
export const CART = { centre: REACH, hw: 0.44, hl: 0.82 };

export interface VendorState {
  type: VendorType;
  cart: { x: number; z: number; h: number };
  rolled: number; // metres the wheels have turned
  shoutIn: number;
  shout: string;
  shoutLeft: number;
  away: number; // seconds spent far from the attendant
  serial: number; // changes when the vendor is replaced by another trade
  /** The line the vendor walks, cart ahead, and how far along they are (m). */
  route: P2[];
  s: number;
  /** Turning the cart round on the spot: 0..1, and which way. */
  turn: { t: number; side: 1 | -1; pivot: P2; from: number; by: number } | null;
  /** No pavement leads on from the end of the line. */
  end: boolean;
  /** Stand still at least this much longer (s): something is in front. */
  hold: number;
  waited: number;
  /** Metres it goes on past others that would not move. */
  past: number;
  /** Seconds left of pushing on faster, out of the way of a horn. */
  hurry: number;
  /** Let go of the cart to jump clear of a vehicle: where to come back to. */
  back?: P2 | null;
  /** The cart was run over: running away from there. */
  broken?: { from: P2; t: number };
  /** Metres to the next stop to wait for buyers (mangkal). */
  restAfter: number;
}

export class Person {
  x = 0;
  z = 0;
  /** Height of the footbridge, stairs or road they are on; 0 on the ground. */
  y = 0;
  h = 0;
  speed = 0;
  readonly r = 0.27;
  visible = true;
  jogger = false;
  vendor: VendorState | null = null;
  /** Seat height while sitting down, otherwise null. */
  sitAt: number | null = null;
  /** Held so in a barber's chair, or getting into or out of it. */
  poise: Poise | null = null;
  /** Seconds left of looking startled (bumped into). */
  startled = 0;
  /** Stepping out of the way: direction and seconds left. */
  dodge: { x: number; z: number; t: number } | null = null;
  /** Getting out of the way of a horn. */
  scare: Flight | null = null;
  /** Who they turn to look at when startled. */
  faceTo?: P2;
  /** Police or soldiers on a foot patrol. */
  uniform: 'police' | 'army' | null = null;
  /** Seconds left of a patrol, after which they head off (out of sight). */
  patrolLeft = 0;
  /** A vendor just paid: seconds left of standing still, waving thanks. */
  thanks = 0;
  /** In a minimarket: reaching for the shelf or paying; at the kerb: waving a cab down. And what they carry (a colour, or BAG once paid). */
  act: ShopAct | null = null;
  goods: number | null = null;
  /** Killed in the vehicle they drove: lies beside it. */
  dead = false;
  /** The vehicle this person drives. */
  of: Mover | null = null;
  private spin = 0; // rad/s
  constructor(readonly rider = false) {}

  /** Up and down with whatever is under their feet. */
  stand(collision: CollisionWorld): void {
    const h = collision.decks.heightAt(this.x, this.z, this.y);
    // Nothing there though they were high up: a seam, or that piece of map just went.
    this.y = h ?? (this.y > 0.6 ? this.y : 0);
  }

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

/** Tells walkers apart for as long as the page is open. */
let walkerSerial = 0;

export interface Walker extends Person {
  serial: number;
  /** Waiting for a taxi or bajaj, walking to its door, or riding in it (see CabStops.ts). */
  cab: 'wait' | 'go' | 'in' | null;
  /** Seconds until this person might want one again. */
  cabIn: number;
  way: P2[];
  leg: number;
  dir: 1 | -1;
  /** Their own pace, and the one they go at now. */
  pace: number;
  pace0: number;
  /** Seconds until they break into a jog or fall back to a walk. */
  gaitIn: number;
  /** Stairs and ramps they went past or came down lately. */
  lately: Mouth[];
  lateral: number;
  stuck: number;
  crossing: P2 | null;
  /** A short way round something in the path, before going on. */
  detour: P2 | null;
  /** Where they came along lately, a point every few metres: not to be walked again. */
  trail: P2[];
  /** The side they pass things on, until clear of them. */
  side: 1 | -1;
  /** Times in a row that nothing gave way. */
  jams: number;
  pause: number;
  /** Seconds spent far from the attendant. */
  away: number;
  /** On the way to a seat, or sitting on it. */
  rest: { seat: Seat; phase: 'go' | 'down'; t: number; left: number; from: P2 } | null;
  /** Seconds until this person might sit down somewhere again. */
  restIn: number;
  /** Going into a minimarket: on the way to its door, then in it for `left` seconds. */
  shop: { mart: Mart; visit: MartVisit | BarberVisit | null; t: number; left: number } | null;
  /** Seconds until this person might want something there. */
  shopIn: number;
}

/** The foot of a footbridge's stairs, or of a ramp. */
interface Mouth { way: WalkLine; leg: number; dir: 1 | -1 }

export interface Customer {
  person: Person;
  vehicle: Vehicle;
  path: P2[];
  phase: 'toShop' | 'inside' | 'return' | 'waiting';
  t: number;
  /** Fraction of the path actually shown; trails `t`, easing starts and stops. */
  shown: number;
  /** Jumped aside for a horn: which way (m), how far of it (0..1), seconds left there. */
  aside: { x: number; z: number; k: number; t: number; fast?: true } | null;
  /** In the minimarket. */
  visit?: MartVisit | null;
}

export class PedestrianManager {
  walkers: Walker[] = [];
  customers = new Map<Vehicle, Customer>();
  /** Called whenever a vendor calls out; the line is in `vendor.shout`. */
  onShout: ((p: Person) => void) | null = null;
  private ways: P2[][];
  /** Those over footbridges, up ramps and along big roads, and where one gets onto them. */
  private ups: WalkLine[] = [];
  private mouths: Mouth[] = [];
  private cartWays: P2[][];
  /** Which raw walkway each usable stretch came from. */
  private source = new Map<P2[], P2[]>();
  private serial = 0;

  constructor(
    walkways: P2[][],
    private lot: LotLayout,
    private collision: CollisionWorld,
    private world: DynamicWorld,
    private rnd: () => number = Math.random,
  ) {
    this.ways = [];
    this.cartWays = [];
    finish(this.lay(walkways));
    this.unplanned.push(...walkways);
  }

  /** Pavements of map that just loaded: laid out and planned for carts a little every frame, so nothing hitches. */
  addWays(walkways: P2[][]): void {
    this.unplanned.push(...walkways);
    for (const w of walkways) this.unlaid.add(w);
  }

  /** Pavements still to be worked out: for walking first, then for carts. */
  private unplanned: P2[][] = [];
  private unlaid = new Set<P2[]>();
  private planning: { raw: P2[]; steps: Steps } | null = null;

  /** Checked against what is solid there. */
  private *lay(walkways: P2[][]): Steps {
    for (const raw of walkways as WalkLine[]) {
      if (raw[0]?.y !== undefined) {
        for (const w of yield* this.above(raw)) {
          this.ups.push(w);
          this.source.set(w, raw);
          for (const [leg, dir] of [[0, 1], [w.length - 1, -1]] as const) if (yOf(w[leg]) < 0.6) this.mouths.push({ way: w, leg, dir });
        }
        continue;
      }
      const all = yield* this.around(raw);
      for (const w of all) {
        this.ways.push(w);
        this.source.set(w, raw);
      }
    }
  }

  private *plan(raw: P2[]): Steps {
    if (this.unlaid.delete(raw)) yield* this.lay([raw]);
    if ((raw as WalkLine)[0]?.y !== undefined) return; // no cart goes up there
    for (const c of yield* cartPlan(raw, this.collision, (p) => this.inLot(p))) {
      this.cartWays.push(c);
      this.source.set(c, raw);
    }
  }

  /** Map that went away: its pavements stop being used. */
  dropWays(walkways: P2[][]): void {
    const gone = new Set(walkways);
    this.unplanned = this.unplanned.filter((w) => !gone.has(w));
    for (const w of walkways) this.unlaid.delete(w);
    if (this.planning && gone.has(this.planning.raw)) this.planning = null;
    const keep = (w: P2[]) => !gone.has(this.source.get(w)!);
    this.ways = this.ways.filter(keep);
    this.ups = this.ups.filter(keep);
    this.mouths = this.mouths.filter((m) => keep(m.way));
    this.cartWays = this.cartWays.filter(keep);
    for (const w of this.walkers) {
      if (keep(w.way)) continue;
      if (w.vendor) w.vendor.away = 1e9;
      else w.away = 1e9;
    }
  }

  get vendors(): Walker[] {
    return this.walkers.filter((w) => w.vendor);
  }

  /** Points at most a metre apart, so a narrow spot is not stepped over. */
  private dense(w: P2[]): P2[] {
    const out: P2[] = [w[0]];
    for (let i = 1; i < w.length; i++) {
      const n = Math.ceil(dist(w[i - 1], w[i]) / 1);
      for (let k = 1; k <= n; k++) out.push({ x: w[i - 1].x + ((w[i].x - w[i - 1].x) * k) / n, z: w[i - 1].z + ((w[i].z - w[i - 1].z) * k) / n });
    }
    return out;
  }

  /** A line up over a bridge or along a big road, a point every metre, as far as there is room to walk. */
  private *above(raw: WalkLine): Steps<WalkLine[]> {
    const out: WalkLine[] = [];
    let cur: WalkLine = [];
    const cut = () => {
      if (cur.length > 2) out.push(raw.road ? Object.assign(cur, { road: true as const }) : cur);
      cur = [];
    };
    for (let i = 1; i < raw.length; i++) {
      if (i % 12 === 0) yield;
      const [a, b] = [raw[i - 1], raw[i]], n = Math.max(1, Math.ceil(dist(a, b)));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) {
        const q = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, y: yOf(a) + ((yOf(b) - yOf(a)) * k) / n };
        if (this.inLot(q) || this.collision.blocked(q.x, q.z, 0.25, q.y)) cut();
        else cur.push(q);
      }
    }
    cut();
    return out;
  }

  /**
   * A pavement as people walk it: a point every metre, shifted sideways where a
   * pole, sign or planter stands in the line, so they pass it in one flow.
   * Cut only where there is no way past.
   */
  private *around(raw: P2[]): Steps<P2[][]> {
    const line = this.dense(raw);
    const out: P2[][] = [];
    let cur: P2[] = [];
    let off = 0;
    const cut = () => {
      if (cur.length > 1 && polylineLength(cur) > 9) out.push(cur);
      cur = [];
    };
    for (let i = 0; i < line.length; i++) {
      if (i % 20 === 19) yield;
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      const l = dist(a, b) || 1;
      const nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
      const prev = cur[cur.length - 1];
      let best: P2 | null = null, cost = Infinity, at = 0;
      for (let k = -6; k <= 6; k++) {
        const o = k * 0.4;
        const c = Math.abs(o) + Math.abs(o - off) * 0.7;
        if (c >= cost) continue;
        const q = { x: line[i].x + nx * o, z: line[i].z + nz * o };
        if (this.inLot(q) || this.collision.blocked(q.x, q.z, 0.32) || (prev && !this.open(prev, q))) continue;
        best = q;
        cost = c;
        at = o;
      }
      if (!best) {
        // Look a little further on before giving this stretch up.
        if (!prev || dist(prev, line[i]) > 3) cut();
        off = 0;
        continue;
      }
      off = at;
      cur.push(best);
    }
    cut();
    return out;
  }

  /** Having their hair cut, from the door of the barber to the door again: nothing startles them or sends them aside. */
  private barbered(p: Person): BarberVisit | null {
    const v = (p as Partial<Walker>).shop?.visit;
    return v instanceof BarberVisit ? v : null;
  }

  populate(): void {
    for (const w of this.walkers) this.barbered(w)?.drop();
    this.walkers = [];
    if (!this.ways.length) return;
    // Favour pavements close to the lot, where they are actually seen.
    const weighted = this.ways.map((w) => ({ w, k: polylineLength(w) / (25 + Math.min(...w.map((p) => Math.hypot(p.x, p.z)))) }));
    const total = weighted.reduce((s, x) => s + x.k, 0);
    for (let i = 0; i < CONFIG.traffic.pedestrians; i++) {
      let r = this.rnd() * total;
      const way = (weighted.find((x) => (r -= x.k) <= 0) ?? weighted[0]).w;
      const w = this.place(way, 1 + Math.floor(this.rnd() * (way.length - 1)));
      w.jogger = this.rnd() < CONFIG.traffic.joggerShare;
      if (w.jogger) w.pace = w.pace0 = 2.7 + this.rnd() * 0.8;
      this.walkers.push(w);
    }
    // A few already sitting down: at the lot's stools and bench, and on benches near it.
    const seats = this.collision.freeSeats(0, -8, 60).sort(() => this.rnd() - 0.5);
    for (const w of this.walkers.filter((x) => !x.jogger).slice(0, Math.min(4, seats.length))) this.seatAt(w, seats.pop()!);
    // The lines near the lot are needed now, the others as the shift goes on.
    this.unplanned = this.unplanned.filter((raw) => {
      if (!raw.some((p) => Math.hypot(p.x, p.z) < 110)) return true;
      finish(this.plan(raw));
      return false;
    });
    const types = [...VENDOR_TYPES].sort(() => this.rnd() - 0.5);
    const near = this.cartWays.map((w) => ({ w, k: polylineLength(w) / (25 + Math.min(...w.map((p) => Math.hypot(p.x, p.z)))) ** 2 }));
    const sum = near.reduce((s, x) => s + x.k, 0);
    for (let i = 0; i < CONFIG.traffic.vendors && near.length; i++) {
      let r = this.rnd() * sum;
      const way = (near.find((x) => (r -= x.k) <= 0) ?? near[0]).w;
      const w = this.place(way, 1 + Math.floor(this.rnd() * (way.length - 1)));
      this.makeVendor(w, types[i % types.length]);
      this.walkers.push(w);
    }
  }

  private place(way: P2[], leg: number): Walker {
    const pace = 1 + this.rnd() * 0.55;
    const w: Walker = Object.assign(new Person(), { way, leg, dir: (this.rnd() < 0.5 ? 1 : -1) as 1 | -1, pace, pace0: pace, lateral: (this.rnd() - 0.5) * 0.4, stuck: 0, crossing: null, detour: null, gaitIn: 10 + this.rnd() * 60, lately: [], trail: [], side: 1 as 1 | -1, jams: 0, pause: 0, away: 0, rest: null, restIn: 5 + this.rnd() * 30, shop: null, shopIn: this.rnd() * 25, serial: ++walkerSerial, cab: null, cabIn: this.rnd() * 12 });
    const a = way[leg - 1];
    const b = way[leg];
    const t = this.rnd();
    w.x = a.x + (b.x - a.x) * t;
    w.z = a.z + (b.z - a.z) * t;
    w.y = yOf(a) + (yOf(b) - yOf(a)) * t;
    w.h = Math.atan2(b.x - a.x, b.z - a.z) + (w.dir < 0 ? Math.PI : 0);
    if (w.dir < 0) w.leg -= 1;
    return w;
  }

  private makeVendor(w: Walker, type: VendorType): void {
    w.pace = w.pace0 = 0.78 + this.rnd() * 0.25;
    w.lateral = 0;
    w.jogger = false;
    const route = w.dir > 0 ? w.way : [...w.way].reverse();
    const at = (w.dir > 0 ? w.leg : w.way.length - 1 - w.leg) * STEP;
    w.vendor = {
      type, cart: { x: 0, z: 0, h: w.h }, rolled: 0, shoutIn: 0.5 + this.rnd() * 4, shout: '', shoutLeft: 0, away: 0, serial: ++this.serial,
      route, s: Math.max(0, Math.min(at, lengthOf(route) - REACH * 2 - 1)), turn: null, end: false, hold: 0, waited: 0, past: 0, hurry: 0, restAfter: 20 + this.rnd() * 60,
    };
    w.h = this.onLine(w);
  }

  /** Put vendor and cart where they are on their line; returns the way the cart points. */
  private onLine(w: Walker): number {
    const v = w.vendor!;
    const a = pointAt(v.route, v.s), b = pointAt(v.route, v.s + REACH);
    const h = Math.atan2(b.x - a.x, b.z - a.z);
    w.x = a.x;
    w.z = a.z;
    v.cart = { x: a.x + Math.sin(h) * REACH, z: a.z + Math.cos(h) * REACH, h };
    return h;
  }

  /** Off to the side while the vehicle goes by, then back to the handles; the cart stands. */
  private returnToCart(w: Walker, back: P2, dt: number): void {
    w.pause = Math.max(w.pause, 0.6);
    if (flee(w, dt, this.collision, this.world)) return;
    const d = dist(w, back), step = Math.min(d, 1.5 * dt);
    if (d < 0.02) {
      w.vendor!.back = null;
      w.speed = 0;
      return;
    }
    w.turnTo(Math.atan2(back.x - w.x, back.z - w.z), dt, 30);
    w.speed = 1.5;
    w.x += ((back.x - w.x) / d) * step;
    w.z += ((back.z - w.z) / d) * step;
  }

  /** Pushing the cart along its line: only ever forward, or standing still. */
  private push(w: Walker, dt: number, player: P2): void {
    const v = w.vendor!;
    w.startled = Math.max(0, w.startled - dt);
    if (v.back) return this.returnToCart(w, v.back, dt);
    if (v.turn) return this.turnCart(w, dt, player);
    if (!v.end && lengthOf(v.route) - v.s < REACH * 2 + 4) v.end = !this.extend(w);

    // Body: to the buyer while thanking them, otherwise behind the cart.
    const thanking = w.thanks > 0;
    if (thanking) w.thanks -= dt;
    const off = Math.atan2(Math.sin(v.cart.h - w.h), Math.cos(v.cart.h - w.h));
    if (thanking && w.faceTo) w.turnTo(Math.atan2(w.faceTo.x - w.x, w.faceTo.z - w.z), dt, 12);
    else if (Math.abs(off) > 0.04) w.turnTo(v.cart.h, dt, 20);
    const ready = !thanking && Math.abs(off) <= 0.04;

    v.hold -= dt;
    v.hurry -= dt;
    const rush = v.hurry > 0;
    const limit = this.ahead(w, player);
    if (v.waited > 8) v.past = 5;
    if (limit === 0) v.hold = Math.max(v.hold, 0.8); // no starting and stopping while it moves off
    const held = v.hold > 0;
    v.waited = held ? v.waited + dt : 0;
    w.pause -= dt;
    const left = lengthOf(v.route) - REACH * 2 - v.s;
    const go = ready && !held && w.pause <= 0 && w.startled <= 0;
    const want = go ? Math.min(w.pace0 * (rush ? 2.2 : 1), limit, v.end ? Math.sqrt(Math.max(0, left)) * 0.9 + 0.05 : Infinity) : 0;
    w.speed += Math.max(-1.6 * dt, Math.min((rush ? 3 : 0.8) * dt, want - w.speed));
    const step = Math.max(0, Math.min(left, w.speed * dt));
    if (step > 0) {
      v.s += step;
      v.rolled += step;
      v.restAfter -= step;
      v.past -= step;
      const h = this.onLine(w);
      if (ready) w.h = h;
    }
    if (v.restAfter <= 0) {
      v.restAfter = 45 + this.rnd() * 70;
      w.pause = 5 + this.rnd() * 7;
    }
    const mark = w.trail[w.trail.length - 1];
    if (!mark || dist(mark, w) > 4) {
      w.trail.push({ x: w.x, z: w.z });
      if (w.trail.length > 24) w.trail.shift();
    }
    // The end of the line, or something that will not move: turn round. One
    // that only just started at a dead end waits for the cart in front to leave.
    if (ready && ((v.end && left < 0.02) || (v.waited > (v.s > 6 ? 5 : 25) && w.speed === 0 && dist(player, v.cart) > 3))) this.startTurn(w);
  }

  /** How fast the cart may go for what is right in front of it: 0 is stop. */
  private ahead(w: Walker, player: P2): number {
    const v = w.vendor!;
    const front = pointAt(v.route, v.s + REACH + CART.hl);
    const p = pointAt(v.route, v.s + REACH + CART.hl + 0.4);
    if (dist(player, p) < 0.8 || this.collision.blocked(p.x, p.z, 0.36)) return 0;
    if (v.past > 0) return Infinity;
    if (this.world.movers.some((m) => Math.abs(m.axle.x - p.x) < 7 && Math.abs(m.axle.z - p.z) < 7 && circleVsObb(p.x, p.z, 0.42, m.body()))) return 0;
    const l = dist(front, p) || 1;
    if (this.vehicleNear(front, 1.6, (p.x - front.x) / l, (p.z - front.z) / l)) return 0;
    let limit = Infinity;
    for (const o of this.walkers) {
      if (o === w || o.sitAt !== null || Math.abs(o.x - p.x) > 4 || Math.abs(o.z - p.z) > 4) continue;
      const near = o.vendor ? Math.min(dist(o, p), dist(o.vendor.cart, p)) < 1.35 : dist(o, p) < 0.55;
      if (!near) continue;
      // Going the same way: keep behind them at their pace.
      if (Math.cos(o.h - v.cart.h) > 0.5) limit = Math.min(limit, o.speed * 0.9);
      else if (o.vendor) return 0;
      // Passers-by step round the cart: ease off, and stop only right up against them.
      else if (dist(o, front) < 0.45 && v.waited < 2) return 0;
      else limit = Math.min(limit, 0.4);
    }
    return limit < 0.15 ? 0 : limit;
  }

  private startTurn(w: Walker): void {
    const v = w.vendor!;
    if (lengthOf(v.route) - v.s < REACH * 2 - 0.05) return;
    const pivot = pointAt(v.route, v.s + REACH);
    const side = turnSide(pivot, w, this.collision);
    if (!side) return;
    const to = pointAt(v.route, v.s + REACH * 2);
    // Round to face back along the same line, whichever way has room.
    let by = Math.atan2(pivot.x - to.x, pivot.z - to.z) - v.cart.h;
    by = Math.atan2(Math.sin(by), Math.cos(by));
    if (Math.sign(by) !== side) by += side * Math.PI * 2;
    if (Math.abs(by) > Math.PI * 1.5) by -= side * Math.PI * 2;
    v.turn = { t: 0, side, pivot, from: v.cart.h, by };
    w.speed = 0;
  }

  private turnCart(w: Walker, dt: number, player: P2): void {
    const v = w.vendor!, k = v.turn!;
    const inWay = dist(player, k.pivot) < 1.75 || w.thanks > 0;
    if (w.thanks > 0) w.thanks -= dt;
    const seconds = Math.abs(k.by) / 0.7;
    if (inWay) {
      w.speed = 0;
      return;
    }
    k.t = Math.min(1, k.t + dt / seconds);
    const e = k.t * k.t * (3 - 2 * k.t);
    const h = k.from + k.by * e;
    const x = k.pivot.x - Math.sin(h) * REACH, z = k.pivot.z - Math.cos(h) * REACH;
    w.speed = dt > 0 ? Math.hypot(x - w.x, z - w.z) / dt : 0;
    w.x = x;
    w.z = z;
    w.h = h;
    v.cart = { x: k.pivot.x, z: k.pivot.z, h };
    if (k.t < 1) return;
    const s = v.s + REACH * 2;
    v.route = [...v.route].reverse();
    v.s = lengthOf(v.route) - s;
    v.turn = null;
    v.end = false;
    v.waited = v.hold = 0;
    w.speed = 0;
    w.trail = [];
  }

  /** Lead the line on along the next pavement, corner rounded off; false at a dead end. */
  private extend(w: Walker): boolean {
    const v = w.vendor!;
    const e = v.route[v.route.length - 1], d0 = v.route[Math.max(0, v.route.length - 5)];
    const hl = dist(d0, e) || 1;
    const hx = (e.x - d0.x) / hl, hz = (e.z - d0.z) / hl;
    const found: Array<{ way: P2[]; leg: number; dir: 1 | -1; k: number }> = [];
    for (const way of this.cartWays) {
      if (way === w.way) continue;
      let top: (typeof found)[number] | null = null;
      for (let i = 0; i < way.length; i += 2) {
        const q = way[i], dx = q.x - e.x, dz = q.z - e.z;
        if (Math.abs(dx) > 22 || Math.abs(dz) > 22) continue;
        const d = Math.hypot(dx, dz);
        if (d < 1.5 || d > 22 || (dx * hx + dz * hz) / d < 0.25) continue;
        for (const dir of [1, -1] as const) {
          const m = way[i + dir * 16];
          if (!m) continue;
          const ml = dist(q, m) || 1;
          const mx = (m.x - q.x) / ml, mz = (m.z - q.z) / ml;
          if (mx * hx + mz * hz < -0.2 || (mx * dx + mz * dz) / d < 0.1) continue; // no hairpins
          if (w.trail.some((t) => dist(t, m) < 5)) continue;
          const k = (mx * hx + mz * hz) * 1.2 + (dx * hx + dz * hz) / d - d / 9;
          if (!top || k > top.k) top = { way, leg: i, dir, k };
        }
      }
      if (top) found.push(top);
    }
    found.sort((a, b) => b.k - a.k);
    for (const o of found.slice(0, 12)) {
      if (!clearFor(e, o.way[o.leg], this.collision, (p) => this.inLot(p))) continue;
      const rest = o.dir > 0 ? o.way.slice(o.leg) : o.way.slice(0, o.leg + 1).reverse();
      // What lies behind is kept, to go back along; only the part ahead may change shape.
      const now = Math.ceil((v.s + REACH * 2) / STEP);
      const line = [...v.route.slice(0, -1), ...resample([e, ...rest])];
      const a = v.route.length - 1, b = a + Math.round(dist(e, rest[0]) / STEP);
      smooth(line, this.collision, Math.max(now, a - 6), b + 10, 90);
      const drop = Math.max(0, now - 160);
      v.route = line.slice(drop);
      v.s -= drop * STEP;
      w.way = o.way;
      w.dir = o.dir;
      return true;
    }
    return false;
  }

  /** A vendor long out of sight comes back elsewhere as another trade. */
  private replaceVendor(w: Walker, player: P2): void {
    const used = new Set(this.vendors.map((v) => v.vendor!.type.id));
    const free = VENDOR_TYPES.filter((t) => !used.has(t.id));
    const type = free.length ? free[Math.floor(this.rnd() * free.length)] : w.vendor!.type;
    const s = this.spotNear(this.cartWays, player, 45, 85);
    if (!s) return;
    Object.assign(w, this.place(s.way, s.leg), { vendor: null });
    this.makeVendor(w, type);
  }

  resetCustomers(): void {
    this.customers.clear();
  }

  /**
   * The attendant walked into someone: they start, turn to face them and,
   * unless sitting or behind a cart, step back and aside out of the way.
   */
  bump(p: Person, from: P2): void {
    if (p.startled > 0.3 || p.scare || this.barbered(p)) return;
    p.startled = 1.1;
    const w = p as Walker;
    if (p.vendor || p.sitAt !== null || !('way' in p)) return;
    const dx = p.x - from.x, dz = p.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    // Away from them and to one side, whichever is the walker's own left or right.
    const side = this.rnd() < 0.5 ? 1 : -1;
    w.dodge = { x: (dx / d) * 0.8 + (-dz / d) * side * 0.6, z: (dz / d) * 0.8 + (dx / d) * side * 0.6, t: 0.6 };
    w.faceTo = { x: from.x, z: from.z };
    w.speed = 0;
  }

  /** A flashlight in the face: they stop, turn to whoever holds it and put their hands up; no stepping aside. */
  dazzle(p: Person, from: P2, line: string): void {
    if (this.barbered(p)) return;
    p.startled = Math.max(p.startled, 1.8);
    (p as Walker).faceTo = { x: from.x, z: from.z };
    if (!p.vendor) return;
    p.vendor.shout = line;
    p.vendor.shoutLeft = 2.8;
    p.vendor.shoutIn = Math.max(p.vendor.shoutIn, 4);
  }

  /** The attendant sounds the horn of what they drive: people start, and whoever is in the way gets out of it. */
  honked(l: Lane): void {
    for (const w of this.walkers) {
      if (w.cab === 'in' || this.barbered(w)) continue;
      if (w.vendor) {
        this.cartHears(w, l);
        continue;
      }
      // Sitting right in the way: up first.
      if (w.rest && hears(l, w, this.collision) && inLane(l, w).inWay) this.getUp(w);
      scare(w, l, this.collision, this.world, this.rnd);
    }
    for (const c of this.customers.values()) {
      const p = c.person;
      if (!p.visible || c.aside || !hears(l, p, this.collision)) continue;
      p.startled = 1.1;
      p.faceTo = { x: l.x, z: l.z };
      const to = (l.urgent || c.phase !== 'waiting') && inLane(l, p).inWay ? wayOut(l, p, this.collision, this.world) : null;
      if (to) c.aside = { x: to.x - p.x, z: to.z - p.z, k: 0, t: 3, fast: l.urgent };
    }
  }

  /** A cart cannot jump: it is steered off to the side, pushed on across, or held back where it is about to come into the way. */
  private cartHears(w: Walker, l: Lane): void {
    const v = w.vendor!;
    if (v.broken) return;
    if (l.urgent && inLane(l, w).inWay) {
      // No time for the cart: they let go and jump.
      const from = v.back ?? { x: w.x, z: w.z };
      scare(w, l, this.collision, this.world, this.rnd);
      if (w.scare) v.back = from;
      if (v.back) return;
    }
    if (v.back) return;
    if (![w, v.cart].some((p) => hears(l, p, this.collision))) return;
    w.startled = Math.max(w.startled, 0.7);
    w.faceTo = { x: l.x, z: l.z };
    if (v.turn || (l.urgent && v.hurry > 1)) return; // on its way out already
    if (!inLane(l, w).inWay && !inLane(l, v.cart).inWay) {
      if ([2, 3.5, 5].some((d) => inLane(l, pointAt(v.route, v.s + REACH + d)).inWay)) v.hold = Math.max(v.hold, 3);
      return;
    }
    v.hold = 0;
    v.hurry = 4;
    w.pause = 0;
    if (Math.abs(Math.sin(v.cart.h) * l.fx + Math.cos(v.cart.h) * l.fz) > 0.6) this.steerAside(w, l);
  }

  /** Bends the cart's line out of the lane and back again further on, on the side with room. */
  private steerAside(w: Walker, l: Lane): void {
    const v = w.vendor!, side = inLane(l, v.cart).side, first = side >= 0 ? 1 : -1;
    const from = Math.ceil((v.s + REACH * 1.5) / STEP);
    for (const s of [first, -first]) {
      const off = l.half + 0.4 - side * s, ramp = off * 2 + 1.5;
      if (off > 3) continue;
      const line = v.route.slice();
      let clear = true;
      for (let i = from; clear && i < line.length; i++) {
        const d = (i - from) * STEP;
        const k = d < ramp ? d / ramp : d < ramp + 7 ? 1 : 1 - (d - ramp - 7) / ramp;
        if (k <= 0 && d > ramp) break;
        const o = off * k * k * (3 - 2 * k);
        line[i] = { x: line[i].x + l.fz * s * o, z: line[i].z - l.fx * s * o };
        clear = !this.collision.blocked(line[i].x, line[i].z, 0.48) && !this.inLot(line[i]);
      }
      // Near the end of the line there is no room to come back onto it: better straight on.
      if (!clear || (line.length - from) * STEP < ramp * 2 + 7) continue;
      v.route = line;
      return;
    }
  }

  /** Seconds until the next foot patrol: irregular, sometimes soon, sometimes long. */
  private patrolIn = 45 + Math.random() * 120;

  /** Two police officers, or a few soldiers, walking a pavement together. */
  private footPatrol(player: P2): void {
    const s = this.spotNear(this.ways, player, 35, 80);
    if (!s) {
      this.patrolIn = 6 + this.rnd() * 10;
      return;
    }
    const uniform = this.rnd() < 0.6 ? 'police' : 'army';
    const n = uniform === 'police' ? 2 : 2 + Math.floor(this.rnd() * 2);
    const lead = this.place(s.way, s.leg);
    const pace = uniform === 'army' ? 1.35 : 1.05 + this.rnd() * 0.15;
    for (let i = 0; i < n; i++) {
      const w = i ? this.place(s.way, s.leg) : lead;
      // In step: same way and pace, one behind the other, a little apart side to side.
      Object.assign(w, { way: lead.way, leg: lead.leg, dir: lead.dir, h: lead.h, pace, pace0: pace, lateral: (i % 2 ? 0.25 : -0.15), restIn: 1e9 });
      w.x = lead.x - Math.sin(lead.h) * 1.3 * i;
      w.z = lead.z - Math.cos(lead.h) * 1.3 * i;
      w.uniform = uniform;
      w.patrolLeft = 70 + this.rnd() * 110;
      this.walkers.push(w);
    }
  }

  update(dt: number, player: P2): void {
    for (const until = performance.now() + 1.5; performance.now() < until; ) {
      if (!this.planning) {
        const raw = this.unplanned.shift();
        if (!raw) break;
        this.planning = { raw, steps: this.plan(raw) };
      }
      if (advance(this.planning.steps, until)) this.planning = null;
    }
    this.patrolIn -= dt;
    if (this.patrolIn <= 0) {
      this.patrolIn = 60 + this.rnd() * 260;
      this.footPatrol(player);
    }
    // A patrol done and out of sight is gone.
    if (this.walkers.some((w) => w.uniform && w.patrolLeft <= 0 && this.world.canVanish(w.x, w.z, w.y))) {
      this.walkers = this.walkers.filter((w) => !(w.uniform && w.patrolLeft <= 0 && this.world.canVanish(w.x, w.z, w.y)));
    }
    for (const w of this.walkers) {
      if (w.uniform) {
        w.patrolLeft -= dt;
        this.walk(w, dt, player);
        continue;
      }
      if (w.vendor) {
        if (w.vendor.broken) {
          this.runAway(w, dt, player);
          continue;
        }
        this.push(w, dt, player);
        this.vend(w, dt, player);
        continue;
      }
      if (w.cab === 'in') continue;
      this.gait(w, dt);
      this.walk(w, dt, player);
      if (!w.cab) this.roam(w, dt, player);
    }
  }

  /** Whoever was in a cab that has gone turns up again near the attendant, out of sight. */
  recycle(w: Walker): void {
    Object.assign(w, { cab: null, act: null, sitAt: null, visible: true, x: 1e6, z: 1e6, away: 10 });
  }

  /** The pavement people walk on nearest to a point, within `reach`. */
  wayNear(p: P2, reach: number): { way: P2[]; leg: number } | null {
    let best: { way: P2[]; leg: number } | null = null, bd = reach;
    for (const way of this.ways) {
      if (dist(way[0], p) > way.length * 1.5 + reach) continue; // points are a metre apart
      for (let i = 0; i < way.length; i++) {
        const d = Math.hypot(way[i].x - p.x, way[i].z - p.z);
        if (d < bd) [best, bd] = [{ way, leg: i }, d];
      }
    }
    return best;
  }

  /** Out of a cab at `p`, and on along the pavement there; false when there is none, or no room to stand. */
  land(w: Walker, p: P2): boolean {
    const n = this.wayNear(p, 8);
    if (!n || this.collision.blocked(p.x, p.z, w.r)) return false;
    const { way, leg } = n, dir = leg === 0 ? 1 : leg === way.length - 1 ? -1 : this.rnd() < 0.5 ? 1 : -1;
    Object.assign(w, { x: p.x, z: p.z, y: 0, way, leg, dir, crossing: { ...way[leg] }, detour: null, trail: [], stuck: 0, jams: 0, pause: 0.6, away: 0, speed: 0, act: null, sitAt: null, visible: true });
    return true;
  }

  /** Walkers long out of sight come back near the player, wherever it went. */
  private roam(w: Walker, dt: number, player: P2): void {
    const far = Math.hypot(w.x - player.x, w.z - player.z) > CONFIG.traffic.pedestrianRange + 20 && this.world.canVanish(w.x, w.z, w.y);
    w.away = far ? w.away + dt : 0;
    if (w.away < 6) return;
    // Some of them over a footbridge or up on a big road, more so when the attendant is up there too.
    const up = this.rnd() < (yOf(player) > LEVEL ? 0.35 : 0.15);
    const s = (up && this.spotNear(this.ups, player, 40, 85)) || this.spotNear(this.ways, player, 40, 85) || this.spotNear(this.ups, player, 40, 85);
    if (!s) return;
    const jogger = w.jogger;
    this.getUp(w);
    this.barbered(w)?.drop();
    Object.assign(w, this.place(s.way, s.leg), { away: 0 });
    w.jogger = jogger;
    if (jogger) w.pace = w.pace0 = 2.7 + this.rnd() * 0.8;
    // Some come back sitting on a bench somewhere out of sight.
    else if (this.rnd() < 0.3) {
      const seat = this.collision.freeSeats(player.x, player.z, 85).find((q) => Math.hypot(q.x - player.x, q.z - player.z) > 40 && this.world.canVanish(q.x, q.z));
      if (seat) this.seatAt(w, seat);
    }
  }

  /** Put someone straight down on a seat, for a while, then back to the pavement nearby. */
  private seatAt(w: Walker, seat: Seat): void {
    const s = this.spotNear(this.ways, seat, 0, 20, false);
    if (s) {
      w.way = s.way;
      w.leg = s.leg;
    }
    seat.by = w;
    w.x = seat.x;
    w.z = seat.z;
    w.h = seat.heading;
    w.speed = 0;
    w.sitAt = seat.y;
    w.crossing = null;
    w.rest = { seat, phase: 'down', t: 1, left: 25 + this.rnd() * 50, from: { x: seat.x, z: seat.z } };
  }

  /** A random leg of some way between `lo` and `hi` metres from a point. */
  /** Somewhere out of the player's sight, so nobody pops up in view. */
  private spotNear(ways: P2[][], p: P2, lo: number, hi: number, hidden = true): { way: P2[]; leg: number } | null {
    for (let k = 0; k < 400 && ways.length; k++) {
      const way = ways[Math.floor(this.rnd() * ways.length)];
      const leg = 1 + Math.floor(this.rnd() * (way.length - 1));
      const [a, b] = [way[leg - 1], way[leg]];
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d <= lo || d >= hi) continue;
      // Anywhere on that leg may be where they appear: both ends and the middle must be unseen.
      if (hidden && ![a, b, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }].every((q) => this.world.canVanish(q.x, q.z, yOf(a)))) continue;
      return { way, leg };
    }
    return null;
  }

  /** The attendant bought something: stop, turn to them, wave and thank them out loud. */
  thank(w: Person, from: P2): void {
    const v = w.vendor;
    if (!v) return;
    w.thanks = 3;
    (w as Walker).faceTo = { x: from.x, z: from.z };
    v.shout = 'Terima kasih sudah beli';
    v.shoutLeft = 2.6;
    v.shoutIn = Math.max(v.shoutIn, 5); // no hawking over the thanks
    this.onShout?.(w);
  }

  private vend(w: Walker, dt: number, player: P2): void {
    const v = w.vendor!;
    v.shoutLeft -= dt;
    v.shoutIn -= dt;
    if (v.shoutIn <= 0) {
      // Every two to six seconds, as they do on their rounds.
      v.shoutIn = 2 + this.rnd() * 4;
      const lines = v.type.shouts;
      v.shout = lines[Math.floor(this.rnd() * lines.length)];
      v.shoutLeft = 1.9;
      this.onShout?.(w);
    }
    const far = Math.hypot(w.x - player.x, w.z - player.z) > 90 && this.world.canVanish(w.x, w.z, w.y);
    v.away = far ? v.away + dt : 0;
    // Also when boxed in for good, once nobody sees it.
    if (v.away > 20 || (v.waited > 30 && this.world.canVanish(w.x, w.z, w.y))) this.replaceVendor(w, player);
  }

  /** A vehicle ran into the cart: it is done for, and its owner makes off, shouting. */
  breakCart(w: Walker, from: P2): void {
    const v = w.vendor!;
    v.broken = { from: { x: from.x, z: from.z }, t: 0 };
    v.back = v.turn = null;
    w.scare = w.dodge = null;
    w.thanks = 0;
    w.startled = 0.5;
    v.shout = CART_BROKEN[Math.floor(this.rnd() * CART_BROKEN.length)];
    v.shoutLeft = 3;
    this.onShout?.(w);
  }

  /** Away from the wreck until nobody sees them; then another vendor starts somewhere else. */
  private runAway(w: Walker, dt: number, player: P2): void {
    const v = w.vendor!, b = v.broken!;
    b.t += dt;
    v.shoutLeft -= dt;
    w.startled = Math.max(0, w.startled - dt);
    runOff(w, b.from, dt, this.collision, this.world, b.t < 14 ? 4.6 : 1.6);
    if ((b.t > 5 && this.world.canVanish(w.x, w.z, w.y)) || dist(w, player) > 120) this.replaceVendor(w, player);
  }

  /** Circles that stand for a vendor's cart, front and back. */
  private cartCircles(w: Walker): Array<{ x: number; z: number; r: number; by: object }> {
    if (w.vendor!.broken) return [];
    const c = w.vendor!.cart;
    const [sx, sz] = [Math.sin(c.h), Math.cos(c.h)];
    return [-0.42, 0.42].map((o) => ({ x: c.x + sx * o, z: c.z + sz * o, r: 0.48, by: w }));
  }

  /** Carts as boxes, for the attendant to bump into. */
  cartBodies(): OBB[] {
    return this.vendors.filter((w) => !w.vendor!.broken).map((w) => ({ ...w.vendor!.cart, hw: CART.hw, hl: CART.hl }));
  }

  /** The spot just in front of a seat, to sit down from and stand up to. */
  private seatFront(s: Seat): P2 {
    return { x: s.x + Math.sin(s.heading) * 0.55, z: s.z + Math.cos(s.heading) * 0.55 };
  }

  private getUp(w: Walker): void {
    const r = w.rest;
    if (!r) return;
    r.seat.by = null;
    w.rest = null;
    w.sitAt = null;
    w.restIn = 40 + this.rnd() * 80;
    if (r.phase === 'down') Object.assign(w, this.seatFront(r.seat));
    w.speed = 0;
  }

  /** Going to a seat and sitting on it; true while that is what this person does. */
  private rest(w: Walker, dt: number): boolean {
    w.restIn -= dt;
    if (!w.rest) {
      // Now and then a passer-by takes a free bench or stool within a few steps.
      if (w.jogger || w.crossing || w.restIn > 0 || w.y > 0.6) return false;
      w.restIn = 1.5;
      if (this.rnd() > 0.35) return false;
      const seat = this.collision.freeSeat(w.x, w.z, 10);
      if (!seat || !this.open(w, this.seatFront(seat))) return false;
      seat.by = w;
      w.rest = { seat, phase: 'go', t: 0, left: 10 + this.rnd() * 20, from: { x: 0, z: 0 } };
    }
    const r = w.rest;
    if (!this.collision.hasSeat(r.seat)) {
      this.getUp(w);
      return false;
    }
    if (r.phase === 'go') {
      const f = this.seatFront(r.seat);
      const d = Math.hypot(f.x - w.x, f.z - w.z);
      r.t += dt;
      if (r.t > 16) {
        this.getUp(w); // could not get there
        return false;
      }
      if (d < 0.25) {
        r.phase = 'down';
        r.t = 0;
        r.from = { x: w.x, z: w.z };
        w.sitAt = r.seat.y;
        return true;
      }
      const left = Math.abs(w.turnTo(Math.atan2(f.x - w.x, f.z - w.z), dt, 16));
      const want = Math.min(w.pace0, d * 1.6) * Math.max(0.3, Math.cos(Math.min(left, 1.5)));
      w.speed += Math.max(-2.8 * dt, Math.min(1.7 * dt, want - w.speed));
      const p = { x: w.x + Math.sin(w.h) * w.speed * dt, z: w.z + Math.cos(w.h) * w.speed * dt };
      this.collision.resolve(p, w.r - 0.05, w.y, w.y, w);
      w.x = p.x;
      w.z = p.z;
      return true;
    }
    // Down on the seat: slide back onto it, turned to face its way, and stay a while.
    r.t = Math.min(1, r.t + dt / 0.5);
    const k = r.t * r.t * (3 - 2 * r.t);
    w.x = r.from.x + (r.seat.x - r.from.x) * k;
    w.z = r.from.z + (r.seat.z - r.from.z) * k;
    w.turnTo(r.seat.heading, dt, 20);
    w.speed = r.t < 1 ? 0.5 * (1 - k) : 0;
    r.left -= dt;
    if (r.left <= 0) this.getUp(w);
    return true;
  }

  /** Whether somebody would sit down for a haircut, by how they look (WorldSession knows): no scarf, no bag on the back. */
  wantsCut: (p: Person) => boolean = () => false;

  /** Going into a minimarket on the way, looking round, and out again; true while that is what this person does. */
  private shopping(w: Walker, dt: number, player: P2): boolean {
    if (!w.shop) {
      if (w.vendor || w.crossing || w.y > 0.6 || (w.shopIn -= dt) > 0) return false;
      w.shopIn = 2;
      const mart = this.collision.marts.find((m) => (m.spots.length || BarberVisit.free(m, player)) && dist(m.front, w) < 16);
      if (!mart || this.rnd() > 0.3 || (mart.kind === 'barber' && (w.uniform || w.jogger || !this.wantsCut(w)))) return false;
      w.shopIn = 6;
      if (!this.open(w, mart.front)) return false;
      w.goods = null; // the last bag is long home
      w.shop = { mart, visit: null, t: 0, left: 8 + this.rnd() * 25 };
    }
    const s = w.shop;
    const done = () => {
      w.shop = null;
      w.act = w.poise = null;
      w.shopIn = 50 + this.rnd() * 90;
      w.detour = null;
      return false;
    };
    if (!this.collision.marts.includes(s.mart)) return done(); // its part of the map is gone
    // The attendant comes first: whoever is in the chair is done as they come near.
    if (s.visit instanceof BarberVisit && dist(s.mart.front, player) < BarberVisit.ROOM) s.left = 0;
    if (s.visit) {
      const at = s.visit.step(w, dt, player);
      if (at === 'in' && (s.left -= dt) <= 0) s.visit.leave();
      return at === 'out' ? done() : true;
    }
    s.t += dt;
    if (dist(s.mart.front, w) < 0.35) {
      if (s.mart.kind === 'barber' && !BarberVisit.free(s.mart, player)) return done(); // somebody was quicker
      s.visit = s.mart.kind === 'barber' ? new BarberVisit(s.mart) : new MartVisit(s.mart);
      if (s.mart.kind === 'barber') s.left += 15;
      return true;
    }
    if (s.t > 25) return done(); // could not get there
    this.head(w, s.mart.front, dt);
    return true;
  }

  /** Off the pavement straight to a door, round vehicles in between; returns how far it still is. */
  head(w: Walker, f: P2, dt: number): number {
    const d = dist(f, w) || 1e-6;
    const left = Math.abs(w.turnTo(Math.atan2(f.x - w.x, f.z - w.z), dt, 16));
    const want = this.vehicleNear(w, 1.1, (f.x - w.x) / d, (f.z - w.z) / d) ? 0 : Math.min(w.pace0, d * 1.6 + 0.1) * Math.max(0.3, Math.cos(Math.min(left, 1.5)));
    w.speed += Math.max(-2.8 * dt, Math.min(1.7 * dt, want - w.speed));
    const p = { x: w.x + Math.sin(w.h) * w.speed * dt, z: w.z + Math.cos(w.h) * w.speed * dt };
    for (const m of this.world.movers) {
      if (Math.abs(m.axle.x - p.x) > 8 || Math.abs(m.axle.z - p.z) > 8) continue;
      const push = circleVsObb(p.x, p.z, w.r, m.body());
      if (push) {
        // Round it, on the side that leads to the door.
        const side = Math.sign(push.x * (f.z - w.z) - push.z * (f.x - w.x)) || 1;
        p.x += push.x + side * push.z * 0.3;
        p.z += push.z - side * push.x * 0.3;
      }
    }
    this.collision.resolve(p, w.r - 0.05, w.y, w.y, w);
    w.x = p.x;
    w.z = p.z;
    return dist(f, w);
  }

  private walk(w: Walker, dt: number, player: P2, depth = 0): void {
    if (depth > 3) return;
    if (depth === 0) w.startled = Math.max(0, w.startled - dt);
    if (depth === 0 && w.scare) {
      flee(w, dt, this.collision, this.world);
      if (!w.scare) w.pause = 0.3 + this.rnd() * 0.6;
      return;
    }
    if (depth === 0 && w.dodge) {
      // A quick couple of steps back and aside, eyes on whoever bumped them.
      const d = w.dodge;
      d.t -= dt;
      const f = w.faceTo;
      if (f) w.turnTo(Math.atan2(f.x - w.x, f.z - w.z), dt, 30);
      const n = Math.hypot(d.x, d.z) || 1;
      const p = { x: w.x + (d.x / n) * 1.9 * dt, z: w.z + (d.z / n) * 1.9 * dt };
      this.collision.resolve(p, w.r - 0.05, w.y, w.y, w);
      w.speed = 1.9;
      w.x = p.x;
      w.z = p.z;
      w.stand(this.collision);
      if (d.t <= 0) w.dodge = null;
      return;
    }
    if (depth === 0 && w.startled > 0.35) {
      // Still taken aback: stand and look at them a moment.
      const f = w.faceTo;
      if (f) w.turnTo(Math.atan2(f.x - w.x, f.z - w.z), dt, 20);
      w.speed = Math.max(0, w.speed - 4 * dt);
      return;
    }
    if (w.cab) return; // CabStops has them now
    if (depth === 0 && w.cabIn > 0) w.cabIn -= dt;
    if (depth === 0 && !w.shop && this.rest(w, dt)) return;
    if (depth === 0 && this.shopping(w, dt, player)) return;
    const resting = w.pause > 0;
    if (resting) w.pause -= dt;
    const goal = w.detour ?? w.crossing ?? w.way[w.leg];
    let gx = goal.x - w.x;
    let gz = goal.z - w.z;
    const gd = Math.hypot(gx, gz);
    if (!resting && (gd < 0.6 || this.passed(w, gx, gz, gd))) {
      if (w.detour) w.detour = null;
      else if (w.crossing) w.crossing = null;
      else this.nextLeg(w);
      return this.walk(w, dt, player, depth + 1);
    }
    gx /= gd || 1;
    gz /= gd || 1;
    const reach = Math.min(1, gd / 2);
    const [ax, az] = [gx, gz]; // the way they mean to go
    gx += -az * w.lateral * reach;
    gz += ax * w.lateral * reach;

    // Give way to others; everyone keeps left, as traffic does.
    const others: Array<P2 & { r?: number }> = sameLevel({ y: yOf(player) }, w) ? [player] : [];
    for (const o of this.walkers) {
      if (o === w || o.cab === 'in' || !sameLevel(o, w)) continue;
      others.push(o);
      if (o.vendor) others.push(...this.cartCircles(o));
    }
    for (const o of others) {
      const dx = w.x - o.x;
      const dz = w.z - o.z;
      const d = Math.hypot(dx, dz);
      const reachO = 1.4 + (o.r ? o.r - 0.27 : 0);
      if (d > reachO || d < 1e-3) continue;
      const k = ((reachO - d) / reachO) * 1.5;
      gx += (dx / d) * k + (dz / d) * k * 0.4;
      gz += (dz / d) * k - (dx / d) * k * 0.4;
    }
    // Poles and trees: seen a few steps ahead, passed on the side already
    // nearer, so nobody walks into a lamp post and slides round it.
    {
      const n = Math.hypot(gx, gz) || 1;
      const fx = gx / n, fz = gz / n;
      const look = w.jogger || w.pace0 > 2 ? 3.2 : 2.2;
      for (const q of w.y > LEVEL ? [] : this.collision.postsNear(w.x, w.z, look, 0.5)) {
        const dx = q.x - w.x, dz = q.z - w.z;
        const ahead = dx * fx + dz * fz;
        if (ahead < -0.1 || ahead > look) continue;
        const side = dx * fz - dz * fx; // which side of the path the post is on
        const clear = q.r + w.r + 0.25;
        if (Math.abs(side) > clear) continue;
        // Steer to the far side, harder the closer and the more head-on it is.
        const k = ((clear - Math.abs(side)) / clear) * (1 - Math.max(0, ahead) / look) * 2.2;
        // Push along (-fz, fx) or its opposite: always away from the post's side.
        const s = side >= 0 ? 1 : -1;
        gx += -fz * s * k;
        gz += fx * s * k;
      }
    }
    // Round people and posts, but always onward: nobody is turned back.
    const on = gx * ax + gz * az;
    if (on < 0.35) {
      gx += ax * (0.35 - on);
      gz += az * (0.35 - on);
    }
    const danger = this.vehicleNear(w, w.crossing ? 2.2 : 1.1, gx, gz);
    // Across a street people walk briskly, and break into a run when a car comes.
    let pace = w.pace0;
    if (w.crossing) pace = this.vehicleNear(w, 4.5, gx, gz) ? Math.max(pace, 3.1) : Math.max(pace, w.pace0 * 1.3);
    // Walk where the body faces, slowing into turns, so nobody drifts sideways.
    const left = Math.abs(w.turnTo(Math.atan2(gx, gz), dt, w.jogger ? 22 : 16));
    const want = danger || resting ? 0 : pace * Math.max(0.32, Math.cos(Math.min(left, 1.5)));
    const fast = w.jogger || pace > 2;
    w.speed += Math.max(-(fast ? 4 : 2.8) * dt, Math.min((fast ? 3.2 : 1.7) * dt, want - w.speed));
    const p = { x: w.x + Math.sin(w.h) * w.speed * dt, z: w.z + Math.cos(w.h) * w.speed * dt };
    for (const m of this.world.near(w)) {
      if (Math.abs(m.axle.x - p.x) > 5 || Math.abs(m.axle.z - p.z) > 5) continue;
      const push = circleVsObb(p.x, p.z, w.r, m.body());
      if (push) {
        p.x += push.x;
        p.z += push.z;
      }
    }
    this.collision.resolve(p, w.r - 0.05, w.y, w.y, w);
    const moved = Math.hypot(p.x - w.x, p.z - w.z);
    w.stuck = moved < 0.2 * dt && !danger && !resting ? w.stuck + dt : 0;
    w.speed = Math.min(w.speed, dt > 0 ? moved / dt + 0.15 : 0);
    w.x = p.x;
    w.z = p.z;
    w.stand(this.collision);
    const mark = w.trail[w.trail.length - 1];
    if (!mark || dist(mark, w) > 4) {
      w.trail.push({ x: w.x, z: w.z });
      if (w.trail.length > 24) w.trail.shift();
    }
    if (moved > 0.6 * dt) w.jams = Math.max(0, w.jams - dt * 0.5);
    if (w.stuck > 0.8) {
      w.stuck = 0;
      if (this.goRound(w, ax, az)) return;
      w.crossing = w.detour = null;
      w.jams = 0;
      if (w.y > 0.6 || !this.onward(w)) this.turnBack(w);
    }
  }

  /** Close by the next point and already past it: no going back for it. */
  private passed(w: Walker, gx: number, gz: number, gd: number): boolean {
    if (w.crossing || w.detour || gd > 3.5) return false;
    const a = w.way[w.leg - w.dir], b = w.way[w.leg];
    if (!a) return false;
    return gx * (b.x - a.x) + gz * (b.z - a.z) <= 0;
  }

  /** Something solid in the way: a few steps to whichever side is free, still going forward. */
  private goRound(w: Walker, ax: number, az: number): boolean {
    if (w.jams < 0.5) w.side = this.rnd() < 0.5 ? 1 : -1;
    if (++w.jams > 4) return false;
    const first = w.side;
    for (const deg of [35, 60, 85]) {
      for (const s of [first, -first]) {
        const t = (deg * s * Math.PI) / 180;
        const x = ax * Math.cos(t) + az * Math.sin(t), z = az * Math.cos(t) - ax * Math.sin(t);
        const p = { x: w.x + x * (1.2 + w.jams * 0.5), z: w.z + z * (1.2 + w.jams * 0.5), y: w.y };
        if (!this.open(w, p) || this.collision.blocked(p.x, p.z, 0.27, w.y)) continue;
        w.detour = p;
        w.side = s as 1 | -1;
        return true;
      }
    }
    return false;
  }

  private nextLeg(w: Walker): void {
    const n = w.leg + w.dir;
    if (n >= 0 && n < w.way.length) {
      w.leg = n;
      this.goUp(w);
      return;
    }
    if (this.onHigh(w)) return;
    if (yOf(w.way[w.leg]) > 0.6 || !this.onward(w)) this.turnBack(w);
  }

  /** Past the foot of a footbridge or a ramp: some take it. */
  private goUp(w: Walker): void {
    if (w.uniform || w.vendor || w.y > 0.6 || yOf(w.way[w.leg]) > 0 || !this.mouths.length) return;
    for (const m of this.mouths) {
      const q = m.way[m.leg], d = Math.hypot(q.x - w.x, q.z - w.z);
      if (d > (m.way.road ? 14 : 7) || w.lately.includes(m)) continue;
      w.lately.push(m);
      if (w.lately.length > 6) w.lately.shift();
      if (this.rnd() > (m.way.road ? 0.12 : 0.4) || !this.free(w, q)) continue;
      Object.assign(w, { way: m.way, leg: m.leg, dir: m.dir, crossing: d > 0.6 ? q : null, detour: null });
      return;
    }
  }

  /** At the end of a line up there: on along the one that goes on from it. Down on the ground that is for `onward`. */
  private onHigh(w: Walker): boolean {
    const way = w.way as WalkLine, e = way[w.leg];
    if (e.y === undefined) return false;
    const a = way[Math.max(0, Math.min(way.length - 1, w.leg - w.dir * 3))], l = dist(a, e) || 1, hx = (e.x - a.x) / l, hz = (e.z - a.z) / l;
    const on: Array<{ way: WalkLine; leg: number; dir: 1 | -1; k: number }> = [];
    for (const o of this.ups) {
      if (o === way) continue;
      for (const [leg, dir] of [[0, 1], [o.length - 1, -1]] as const) {
        const q = o[leg], d = dist(e, q);
        if (d > (way.road && o.road ? 9 : 1.6) || Math.abs(yOf(q) - e.y) > 0.8) continue;
        const m = o[Math.max(0, Math.min(o.length - 1, leg + dir * 3))], t = dist(q, m) || 1, k = ((m.x - q.x) * hx + (m.z - q.z) * hz) / t;
        if ((o.road ? k > 0.3 : k > -0.95) && this.open({ ...e }, q)) on.push({ way: o, leg, dir, k: k - d / 9 });
      }
    }
    for (const m of this.mouths) if (m.way === way && m.way[m.leg] === e && !w.lately.includes(m)) w.lately.push(m);
    if (!on.length || (e.y < 0.6 && !way.road)) return false;
    const o = on.sort((p, q) => q.k - p.k)[on.length > 1 && this.rnd() < 0.3 ? 1 : 0], q = o.way[o.leg];
    Object.assign(w, { way: o.way, leg: o.leg, dir: o.dir, crossing: dist(w, q) > 0.6 ? q : null, detour: null });
    return true;
  }

  /** Walkers jog a stretch now and then, joggers get their breath back at a walk. */
  private gait(w: Walker, dt: number): void {
    if ((w.gaitIn -= dt) > 0 || w.crossing || w.rest || w.shop || w.cab) return;
    if (w.pace0 !== w.pace) {
      w.pace0 = w.pace;
      w.gaitIn = 30 + this.rnd() * 80;
    } else if (w.jogger) {
      w.pace0 = 1.35 + this.rnd() * 0.3;
      w.gaitIn = 8 + this.rnd() * 12;
    } else if (this.rnd() < 0.4) {
      w.pace0 = 2.4 + this.rnd() * 0.5;
      w.gaitIn = 6 + this.rnd() * 8;
    } else w.gaitIn = 20 + this.rnd() * 40;
  }

  /**
   * At the end of a block: on to the pavement that best continues the same
   * way, across the street if need be. Turning off to a side is fine, coming
   * back along the same pavement is not.
   */
  private onward(w: Walker): boolean {
    const a = w.way[Math.max(0, Math.min(w.way.length - 1, w.leg - w.dir))], b = w.way[w.leg];
    let hx = b.x - a.x, hz = b.z - a.z;
    const hl = Math.hypot(hx, hz);
    if (hl > 0.1) [hx, hz] = [hx / hl, hz / hl];
    else [hx, hz] = [Math.sin(w.h), Math.cos(w.h)];
    type Option = { way: P2[]; leg: number; dir: 1 | -1; k: number; via?: P2 };
    const options: Option[] = [];
    // First whatever leads on nearby, then further off, and last over the
    // street and along the other side, whichever way that goes.
    for (const [far, ahead, lead] of [[16, -0.25, -0.2], [34, -0.1, -0.2], [60, 0, -0.2], [40, -1, -0.6], [30, -1, -1]] as const) {
      // Unseen, better go on elsewhere than double back.
      if (lead < -0.2 && !w.uniform && this.world.canVanish(w.x, w.z, w.y)) return false;
      const found: Option[] = [];
      for (const way of this.ways) {
        if (way === w.way) continue;
        let top: Option | null = null;
        for (let i = 0; i < way.length; i++) {
          const q = way[i];
          const dx = q.x - w.x, dz = q.z - w.z;
          if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
          const d = Math.hypot(dx, dz);
          if (d > far || (lead < -0.5 && d < 7)) continue;
          const to = d < 1.5 ? 1 : (dx * hx + dz * hz) / d; // is it ahead?
          if (to < ahead) continue;
          for (const dir of [1, -1] as const) {
            const m = lead < -0.2 ? way[i + dir * 18] : way[i + dir * 8] ?? way[i + dir * 5];
            if (!m) continue; // nothing left of it that way
            const on = ((m.x - q.x) * hx + (m.z - q.z) * hz) / (dist(q, m) || 1); // and does it lead on?
            if (on < lead) continue;
            const been = w.trail.some((t, n) => n < w.trail.length - 1 && dist(t, m) < 6);
            if (been && lead > -0.5) continue;
            const k = on * 1.4 + to * 0.6 - d / 14 - (been ? 4 : 0);
            if (!top || k > top.k) top = { way, leg: i, dir, k };
          }
        }
        if (top) found.push(top);
      }
      found.sort((p, q) => q.k - p.k);
      for (const o of found) {
        const q = o.way[o.leg];
        if (this.inLot(q)) continue;
        if (!this.free(w, q)) {
          const via = this.bend(w, q);
          if (!via) continue;
          o.via = via;
        }
        options.push(o);
        if (options.length === 3) break;
      }
      if (options.length) break;
    }
    if (!options.length) return false;
    // Mostly the natural continuation, now and then the next best.
    const o = options[Math.min(options.length - 1, this.rnd() < 0.72 ? 0 : this.rnd() < 0.7 ? 1 : 2)];
    w.way = o.way;
    w.dir = o.dir;
    w.leg = o.leg;
    const d = dist(w, o.way[o.leg]);
    w.crossing = d > 0.6 ? o.way[o.leg] : null;
    w.detour = o.via ?? null;
    w.pause = d > 5 && !w.jogger ? 0.3 + this.rnd() * 0.9 : 0; // a look before stepping off the kerb
    return true;
  }

  /** The attendant's car park (and its shop) is no thoroughfare; the pavement in front is. */
  private inLot(p: P2): boolean {
    return Math.abs(p.x) < this.lot.width / 2 + 0.5 && p.z < -1 && p.z > -this.lot.depth - 0.5;
  }

  private free(a: P2, b: P2): boolean {
    for (let t = 0.1; t < 1; t += 0.1) if (this.inLot({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }) && !this.inLot(a)) return false;
    return this.open(a, b);
  }

  /** One corner to turn on the way from a to b when something stands between them. */
  private bend(a: P2, b: P2): P2 | null {
    const l = dist(a, b);
    if (l < 0.5) return null;
    const nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
    for (const o of [1, -1, 2, -2, 3.5, -3.5, 5, -5]) for (const t of [0.5, 0.25, 0.75]) {
      const q = { x: a.x + (b.x - a.x) * t + nx * o, z: a.z + (b.z - a.z) * t + nz * o };
      if (this.free(a, q) && this.free(q, b)) return q;
    }
    return null;
  }

  /** A true dead end. Out of sight they go on elsewhere; in view there is nothing for it but to turn. */
  private turnBack(w: Walker): void {
    if (!w.uniform && this.world.canVanish(w.x, w.z, w.y)) {
      const s = this.spotNear(this.ways, w, 0, 70);
      if (s) {
        const { jogger, pace0, restIn } = w;
        Object.assign(w, this.place(s.way, s.leg), { jogger, pace: pace0, pace0, restIn });
        return;
      }
    }
    w.dir = -w.dir as 1 | -1;
    w.leg = Math.max(0, Math.min(w.way.length - 1, w.leg + w.dir));
    w.pause = w.jogger ? 0 : this.rnd() * 2;
  }

  /** Nothing solid on the straight way between two spots. */
  open(a: P2, b: P2): boolean {
    const l = dist(a, b), [ya, yb] = [yOf(a), yOf(b)];
    for (let s = 0.5; s < l; s += 0.6) if (this.collision.blocked(a.x + ((b.x - a.x) * s) / l, a.z + ((b.z - a.z) * s) / l, 0.25, ya + ((yb - ya) * s) / l)) return false;
    return true;
  }

  /** A vehicle is about to sweep the spot this person is stepping into. */
  private vehicleNear(p: P2 & { y?: number }, seconds: number, gx: number, gz: number): boolean {
    const nx = p.x + gx * 0.9;
    const nz = p.z + gz * 0.9;
    return this.world.near(p).some((m) => this.sweeps(m, nx, nz, seconds) && !this.sweeps(m, p.x, p.z, seconds));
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
  updateCustomers(vehicles: readonly Vehicle[], dt: number, player?: P2): void {
    const mart = this.collision.marts.find((m) => m.id === LOT_MART);
    for (const v of vehicles) {
      let c = this.customers.get(v);
      v.customerHeld = false;
      if (v.status === 'parked' || v.status === 'customer-returning' || v.status === 'awaiting-payment') {
        if (!c) this.customers.set(v, (c = { person: Object.assign(new Person(v.def.type === 'motorcycle'), { of: v }), vehicle: v, path: customerPath(this.lot, v.bay!.def), phase: 'toShop', t: 0, shown: 0, aside: null }));
        const p = c.person;
        p.startled = Math.max(0, p.startled - dt);
        if (p.scare) {
          // Knocked over: the vehicle waits for them.
          v.customerHeld = true;
          if (flee(p, dt, this.collision, this.world)) continue;
        }
        const before = { x: p.x, z: p.z };
        const fresh = p.x === 0 && p.z === 0;
        const shaken = !!c.aside || p.startled > 0.35;
        if (c.visit && !p.scare) {
          // In the shop; when it is time they first come out again.
          if (v.status !== 'parked') c.visit.leave();
          v.customerHeld = true;
          p.visible = true;
          if (c.visit.step(p, dt, player) === 'out') c.visit = null;
          else continue;
        }
        const at = alongPath(c.path, c.shown);
        const [sx, sz] = [Math.sin(at.h), Math.cos(at.h)];
        let turn = 0;
        if (v.status === 'parked') {
          c.phase = c.t >= 1 && c.shown > 0.985 ? 'inside' : 'toShop';
          if (c.t < 1 && !shaken && !this.vehicleNear(at, 1.6, sx, sz)) c.t = Math.min(1, c.t + dt / v.bay!.walkSeconds);
        } else if (v.status === 'customer-returning') {
          c.phase = 'return';
          c.t = 1 - v.returnProgress;
          v.customerHeld = shaken || this.vehicleNear(at, 1.6, -sx, -sz);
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
        const o = c.aside;
        if (o) {
          // A quick jump there, a calmer walk back.
          const l = Math.hypot(o.x, o.z) || 1;
          o.t -= dt;
          o.k = o.t > 0 ? Math.min(1, o.k + ((o.fast ? 5 : 3) * dt) / l) : o.k - (1.2 * dt) / l;
          if (o.k <= 0) c.aside = null;
          const k = Math.max(0, o.k);
          p.x += o.x * k;
          p.z += o.z * k;
          const [dx, dz] = [p.x - before.x, p.z - before.z];
          if (Math.hypot(dx, dz) > 0.3 * dt) p.turnTo(Math.atan2(dx, dz), dt, 40);
          else if (p.faceTo) p.turnTo(Math.atan2(p.faceTo.x - p.x, p.faceTo.z - p.z), dt, 30);
        } else if (fresh) p.h = to.h + turn;
        else if (p.startled > 0.35 && p.faceTo) p.turnTo(Math.atan2(p.faceTo.x - p.x, p.faceTo.z - p.z), dt, 30);
        else p.turnTo(to.h + turn, dt);
        if (c.phase === 'inside' && mart && c.visit === undefined) c.visit = new MartVisit(mart);
        p.visible = c.phase !== 'inside' || !!c.visit;
        const moved = Math.hypot(p.x - before.x, p.z - before.z);
        p.speed = dt > 0 && moved < 1 ? moved / dt : 0;
      } else if (c) this.customers.delete(v);
    }
    for (const v of this.customers.keys()) if (!vehicles.includes(v)) this.customers.delete(v);
  }

  /** People that drivers must stop for. */
  obstacles(player: P2 & { y?: number }): Pedestrianish[] {
    const out: Pedestrianish[] = [{ x: player.x, z: player.z, r: CONFIG.player.radius, y: yOf(player) }];
    for (const w of this.walkers) {
      if (w.cab === 'in') continue;
      out.push(w);
      if (w.vendor) out.push(...this.cartCircles(w));
    }
    // Customers standing at their own door are tucked between the bays.
    for (const c of this.customers.values()) if ((c.phase === 'toShop' || c.phase === 'return') && c.t > 0.1 && c.t < 0.97) out.push(c.person);
    return out;
  }
}

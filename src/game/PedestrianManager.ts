// People: passers-by and joggers following real pavements, street vendors
// pushing their carts and calling out, and customers walking between their
// vehicle and the shop.

import { closestOnSegment, dist, polylineLength, type P2 } from '../geo/geometry2d';
import type { CollisionWorld, Seat } from '../sim/CollisionWorld';
import { alongPath, customerPath } from '../sim/CustomerPath';
import type { LotLayout } from '../sim/LotLayout';
import type { DynamicWorld, Mover } from '../sim/Mover';
import { circleVsObb, type OBB } from '../sim/obb';
import { CONFIG } from './GameConfig';
import type { Vehicle } from './Vehicle';
import { VENDOR_TYPES, type VendorType } from './VendorTypes';

/** Where the cart sits ahead of the vendor holding its handles. */
export const CART = { centre: 1.32, hw: 0.44, hl: 0.82 };

export interface VendorState {
  type: VendorType;
  cart: { x: number; z: number; h: number };
  rolled: number; // metres the wheels have turned
  shoutIn: number;
  shout: string;
  shoutLeft: number;
  away: number; // seconds spent far from the attendant
  serial: number; // changes when the vendor is replaced by another trade
}

export class Person {
  x = 0;
  z = 0;
  h = 0;
  speed = 0;
  readonly r = 0.27;
  visible = true;
  jogger = false;
  vendor: VendorState | null = null;
  /** Seat height while sitting down, otherwise null. */
  sitAt: number | null = null;
  /** Seconds left of looking startled (bumped into). */
  startled = 0;
  /** Stepping out of the way: direction and seconds left. */
  dodge: { x: number; z: number; t: number } | null = null;
  /** Police or soldiers on a foot patrol. */
  uniform: 'police' | 'army' | null = null;
  /** Seconds left of a patrol, after which they head off (out of sight). */
  patrolLeft = 0;
  /** A vendor just paid: seconds left of standing still, waving thanks. */
  thanks = 0;
  private spin = 0; // rad/s
  constructor(readonly rider = false) {}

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

interface Walker extends Person {
  way: P2[];
  leg: number;
  dir: 1 | -1;
  pace: number;
  pace0: number;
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
  /** Who they turn to look at after a bump. */
  faceTo?: P2;
}

export interface Customer {
  person: Person;
  vehicle: Vehicle;
  path: P2[];
  phase: 'toShop' | 'inside' | 'return' | 'waiting';
  t: number;
  /** Fraction of the path actually shown; trails `t`, easing starts and stops. */
  shown: number;
}

export class PedestrianManager {
  walkers: Walker[] = [];
  customers = new Map<Vehicle, Customer>();
  /** Called whenever a vendor calls out; the line is in `vendor.shout`. */
  onShout: ((p: Person) => void) | null = null;
  private ways: P2[][];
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
    this.addWays(walkways);
  }

  /** Pavements of map that just loaded; checked against what is solid there. */
  addWays(walkways: P2[][]): void {
    for (const raw of walkways) {
      for (const w of this.around(raw)) {
        this.ways.push(w);
        this.source.set(w, raw);
      }
      // A cart needs room on both sides.
      const c = this.clearRun(this.dense(raw), 0.5);
      if (c.length > 1 && polylineLength(c) > 18) this.cartWays.push(c);
      this.source.set(c, raw);
    }
  }

  /** Map that went away: its pavements stop being used. */
  dropWays(walkways: P2[][]): void {
    const gone = new Set(walkways);
    const keep = (w: P2[]) => !gone.has(this.source.get(w)!);
    this.ways = this.ways.filter(keep);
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

  /**
   * A pavement as people walk it: a point every metre, shifted sideways where a
   * pole, sign or planter stands in the line, so they pass it in one flow.
   * Cut only where there is no way past.
   */
  private around(raw: P2[]): P2[][] {
    const line = this.dense(raw);
    const out: P2[][] = [];
    let cur: P2[] = [];
    let off = 0;
    const cut = () => {
      if (cur.length > 1 && polylineLength(cur) > 9) out.push(cur);
      cur = [];
    };
    for (let i = 0; i < line.length; i++) {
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

  /** Longest stretch of a walkway that stays clear of solids. */
  private clearRun(w: P2[], r = 0.24): P2[] {
    let best: P2[] = [];
    let cur: P2[] = [];
    for (const p of w) {
      if (this.collision.blocked(p.x, p.z, r)) {
        if (cur.length > best.length) best = cur;
        cur = [];
      } else cur.push(p);
    }
    return cur.length > best.length ? cur : best;
  }

  populate(): void {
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
    const w: Walker = Object.assign(new Person(), { way, leg, dir: (this.rnd() < 0.5 ? 1 : -1) as 1 | -1, pace, pace0: pace, lateral: (this.rnd() - 0.5) * 0.4, stuck: 0, crossing: null, detour: null, trail: [], side: 1 as 1 | -1, jams: 0, pause: 0, away: 0, rest: null, restIn: 5 + this.rnd() * 30 });
    const a = way[leg - 1];
    const b = way[leg];
    const t = this.rnd();
    w.x = a.x + (b.x - a.x) * t;
    w.z = a.z + (b.z - a.z) * t;
    w.h = Math.atan2(b.x - a.x, b.z - a.z) + (w.dir < 0 ? Math.PI : 0);
    if (w.dir < 0) w.leg -= 1;
    return w;
  }

  private makeVendor(w: Walker, type: VendorType): void {
    w.pace = w.pace0 = 0.78 + this.rnd() * 0.25;
    w.lateral = 0;
    w.jogger = false;
    w.vendor = { type, cart: { x: 0, z: 0, h: w.h }, rolled: 0, shoutIn: 0.5 + this.rnd() * 4, shout: '', shoutLeft: 0, away: 0, serial: ++this.serial };
    this.placeCart(w);
  }

  private placeCart(w: Walker): void {
    const c = w.vendor!.cart;
    c.x = w.x + Math.sin(w.h) * CART.centre;
    c.z = w.z + Math.cos(w.h) * CART.centre;
    c.h = w.h;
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
    if (p.startled > 0.3) return;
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
    this.patrolIn -= dt;
    if (this.patrolIn <= 0) {
      this.patrolIn = 60 + this.rnd() * 260;
      this.footPatrol(player);
    }
    // A patrol done and out of sight is gone.
    if (this.walkers.some((w) => w.uniform && w.patrolLeft <= 0 && this.world.canVanish(w.x, w.z))) {
      this.walkers = this.walkers.filter((w) => !(w.uniform && w.patrolLeft <= 0 && this.world.canVanish(w.x, w.z)));
    }
    for (const w of this.walkers) {
      if (w.uniform) {
        w.patrolLeft -= dt;
        this.walk(w, dt, player);
        continue;
      }
      this.walk(w, dt, player);
      if (w.vendor) this.vend(w, dt, player);
      else this.roam(w, dt, player);
    }
  }

  /** Walkers long out of sight come back near the player, wherever it went. */
  private roam(w: Walker, dt: number, player: P2): void {
    const far = Math.hypot(w.x - player.x, w.z - player.z) > CONFIG.traffic.pedestrianRange + 20 && this.world.canVanish(w.x, w.z);
    w.away = far ? w.away + dt : 0;
    if (w.away < 6) return;
    const s = this.spotNear(this.ways, player, 40, 85);
    if (!s) return;
    const jogger = w.jogger;
    this.getUp(w);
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
      if (hidden && ![a, b, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }].every((q) => this.world.canVanish(q.x, q.z))) continue;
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
    const before = { x: v.cart.x, z: v.cart.z };
    this.placeCart(w);
    v.rolled += Math.hypot(v.cart.x - before.x, v.cart.z - before.z) * Math.sign(Math.cos(Math.atan2(v.cart.x - before.x, v.cart.z - before.z) - w.h) || 1);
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
    const far = Math.hypot(w.x - player.x, w.z - player.z) > 90 && this.world.canVanish(w.x, w.z);
    v.away = far ? v.away + dt : 0;
    if (v.away > 20) this.replaceVendor(w, player);
  }

  /** Circles that stand for a vendor's cart, front and back. */
  private cartCircles(w: Walker): Array<{ x: number; z: number; r: number }> {
    const c = w.vendor!.cart;
    const [sx, sz] = [Math.sin(c.h), Math.cos(c.h)];
    return [-0.42, 0.42].map((o) => ({ x: c.x + sx * o, z: c.z + sz * o, r: 0.48 }));
  }

  /** Carts as boxes, for the attendant to bump into. */
  cartBodies(): OBB[] {
    return this.vendors.map((w) => ({ ...w.vendor!.cart, hw: CART.hw, hl: CART.hl }));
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
      if (w.vendor || w.jogger || w.crossing || w.restIn > 0) return false;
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
      this.collision.resolve(p, w.r - 0.05);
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

  private walk(w: Walker, dt: number, player: P2, depth = 0): void {
    if (depth > 3) return;
    if (depth === 0) w.startled = Math.max(0, w.startled - dt);
    if (depth === 0 && w.dodge) {
      // A quick couple of steps back and aside, eyes on whoever bumped them.
      const d = w.dodge;
      d.t -= dt;
      const f = w.faceTo;
      if (f) w.turnTo(Math.atan2(f.x - w.x, f.z - w.z), dt, 30);
      const n = Math.hypot(d.x, d.z) || 1;
      const p = { x: w.x + (d.x / n) * 1.9 * dt, z: w.z + (d.z / n) * 1.9 * dt };
      this.collision.resolve(p, w.r - 0.05);
      w.speed = 1.9;
      w.x = p.x;
      w.z = p.z;
      if (d.t <= 0) w.dodge = null;
      return;
    }
    if (depth === 0 && w.thanks > 0) {
      // Paid: stop the cart, face the buyer and wave.
      w.thanks -= dt;
      const f = w.faceTo;
      if (f) w.turnTo(Math.atan2(f.x - w.x, f.z - w.z), dt, 6);
      w.speed = Math.max(0, w.speed - 3 * dt);
      return;
    }
    if (depth === 0 && w.startled > 0.35) {
      // Still taken aback: stand and look at them a moment.
      const f = w.faceTo;
      if (f) w.turnTo(Math.atan2(f.x - w.x, f.z - w.z), dt, 20);
      w.speed = Math.max(0, w.speed - 4 * dt);
      return;
    }
    if (depth === 0 && this.rest(w, dt)) return;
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

    // Give way to others; everyone keeps left, as traffic does. A vendor
    // with a heavy cart mostly holds the line and lets people step around.
    const others: Array<P2 & { r?: number }> = [player];
    for (const o of this.walkers) {
      if (o === w) continue;
      others.push(o);
      if (o.vendor) others.push(...this.cartCircles(o));
    }
    const yieldK = w.vendor ? 0.3 : 1;
    for (const o of others) {
      const dx = w.x - o.x;
      const dz = w.z - o.z;
      const d = Math.hypot(dx, dz);
      const reachO = 1.4 + (o.r ? o.r - 0.27 : 0);
      if (d > reachO || d < 1e-3) continue;
      const k = ((reachO - d) / reachO) * 1.5 * yieldK;
      gx += (dx / d) * k + (dz / d) * k * 0.4;
      gz += (dz / d) * k - (dx / d) * k * 0.4;
    }
    // Poles and trees: seen a few steps ahead, passed on the side already
    // nearer, so nobody walks into a lamp post and slides round it.
    // A vendor looks from the front of the cart, further ahead, and also
    // steers round low things (bins, hydrants, kerb stones) the cart would hit.
    {
      const n = Math.hypot(gx, gz) || 1;
      const fx = gx / n, fz = gz / n;
      const cart = !!w.vendor;
      const ox = cart ? w.x + Math.sin(w.h) * CART.centre : w.x, oz = cart ? w.z + Math.cos(w.h) * CART.centre : w.z;
      const look = cart ? 3.4 : w.jogger || w.pace0 > 2 ? 3.2 : 2.2;
      for (const q of this.collision.postsNear(ox, oz, look, cart ? 0.12 : 0.5)) {
        const dx = q.x - ox, dz = q.z - oz;
        const ahead = dx * fx + dz * fz;
        if (ahead < -0.1 || ahead > look) continue;
        const side = dx * fz - dz * fx; // which side of the path the post is on
        const clear = q.r + w.r + (w.vendor ? CART.hw : 0.25);
        if (Math.abs(side) > clear) continue;
        // Steer to the far side, harder the closer and the more head-on it is.
        const k = ((clear - Math.abs(side)) / clear) * (1 - Math.max(0, ahead) / look) * (cart ? 3 : 2.2);
        // Push along (-fz, fx) or its opposite: always away from the post's side.
        const s = side >= 0 ? 1 : -1;
        gx += -fz * s * k;
        gz += fx * s * k;
      }
      if (cart) {
        // Walls, fences, counters, benches and parked cars: feel ahead of the
        // cart and turn away from whatever would push it back.
        for (const [d, wgt] of [[0.9, 1.6], [1.9, 0.9]] as const) {
          const probe = { x: ox + fx * d, z: oz + fz * d };
          const p0 = { ...probe };
          for (const m of this.world.movers) {
            if (Math.abs(m.axle.x - probe.x) > 6 || Math.abs(m.axle.z - probe.z) > 6) continue;
            const push = circleVsObb(probe.x, probe.z, 0.55, m.body());
            if (push) {
              probe.x += push.x;
              probe.z += push.z;
            }
          }
          this.collision.resolve(probe, 0.55);
          const px = probe.x - p0.x, pz = probe.z - p0.z;
          const pl = Math.hypot(px, pz);
          if (pl < 1e-3) continue;
          // Turn along the obstacle (the side the push leans to) rather than straight back.
          const side = px * -fz + pz * fx >= 0 ? 1 : -1;
          gx += (px / pl) * wgt + -fz * side * wgt * 0.8;
          gz += (pz / pl) * wgt + fx * side * wgt * 0.8;
        }
      }
    }
    if (!w.vendor) {
      // Round people and posts, but always onward: nobody is turned back.
      const on = gx * ax + gz * az;
      if (on < 0.35) {
        gx += ax * (0.35 - on);
        gz += az * (0.35 - on);
      }
    }
    const danger = this.vehicleNear(w, w.crossing ? 2.2 : 1.1, gx, gz);
    // Across a street people walk briskly, and break into a run when a car comes.
    let pace = w.pace0;
    if (w.crossing && !w.vendor) pace = this.vehicleNear(w, 4.5, gx, gz) ? Math.max(pace, 3.1) : Math.max(pace, w.pace0 * 1.3);
    // Someone standing right in front of the cart: wait for them.
    const blockedCart = w.vendor && Math.hypot(player.x - (w.x + Math.sin(w.h) * 1.6), player.z - (w.z + Math.cos(w.h) * 1.6)) < 1.25;
    // Walk where the body faces, slowing into turns, so nobody drifts sideways.
    const left = Math.abs(w.turnTo(Math.atan2(gx, gz), dt, w.vendor ? 7 : w.jogger ? 22 : 16));
    const want = danger || resting || blockedCart ? 0 : pace * Math.max(w.vendor ? 0.45 : 0.32, Math.cos(Math.min(left, 1.5)));
    const fast = w.jogger || pace > 2;
    w.speed += Math.max(-(fast ? 4 : 2.8) * dt, Math.min((fast ? 3.2 : w.vendor ? 1 : 1.7) * dt, want - w.speed));
    const p = { x: w.x + Math.sin(w.h) * w.speed * dt, z: w.z + Math.cos(w.h) * w.speed * dt };
    for (const m of this.world.movers) {
      if (Math.abs(m.axle.x - p.x) > 5 || Math.abs(m.axle.z - p.z) > 5) continue;
      const push = circleVsObb(p.x, p.z, w.r, m.body());
      if (push) {
        p.x += push.x;
        p.z += push.z;
      }
    }
    this.collision.resolve(p, w.r - 0.05);
    if (w.vendor) {
      // The cart is solid too: whatever it runs into holds the vendor back.
      // Middle, front and back of the cart, so neither end pokes into a pole.
      for (const along of [0, -0.42, 0.42]) {
        const c = { x: p.x + Math.sin(w.h) * (CART.centre + along), z: p.z + Math.cos(w.h) * (CART.centre + along) };
        const c0 = { ...c };
        for (const m of this.world.movers) {
          if (Math.abs(m.axle.x - c.x) > 6 || Math.abs(m.axle.z - c.z) > 6) continue;
          const push = circleVsObb(c.x, c.z, along ? 0.48 : 0.5, m.body());
          if (push) {
            c.x += push.x;
            c.z += push.z;
          }
        }
        this.collision.resolve(c, 0.46);
        p.x += c.x - c0.x;
        p.z += c.z - c0.z;
      }
    }
    const moved = Math.hypot(p.x - w.x, p.z - w.z);
    w.stuck = moved < 0.2 * dt && !danger && !resting ? w.stuck + dt : 0;
    w.speed = Math.min(w.speed, dt > 0 ? moved / dt + 0.15 : 0);
    w.x = p.x;
    w.z = p.z;
    const mark = w.trail[w.trail.length - 1];
    if (!mark || dist(mark, w) > 4) {
      w.trail.push({ x: w.x, z: w.z });
      if (w.trail.length > 24) w.trail.shift();
    }
    if (moved > 0.6 * dt) w.jams = Math.max(0, w.jams - dt * 0.5);
    if (w.stuck > (w.vendor ? 1.5 : 0.8)) {
      w.stuck = 0;
      if (!w.vendor && this.goRound(w, ax, az)) return;
      w.crossing = w.detour = null;
      w.jams = 0;
      if (w.vendor || !this.onward(w)) this.turnBack(w);
    }
  }

  /** Close by the next point and already past it: no going back for it. */
  private passed(w: Walker, gx: number, gz: number, gd: number): boolean {
    if (w.vendor || w.crossing || w.detour || gd > 3.5) return false;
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
        const p = { x: w.x + x * (1.2 + w.jams * 0.5), z: w.z + z * (1.2 + w.jams * 0.5) };
        if (!this.open(w, p) || this.collision.blocked(p.x, p.z, 0.27)) continue;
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
      // Vendors stop now and then to wait for buyers (mangkal).
      if (w.vendor && this.rnd() < 0.06) w.pause = 5 + this.rnd() * 8;
      return;
    }
    if (!this.onward(w)) this.turnBack(w);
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
      if (lead < -0.2 && !w.vendor && !w.uniform && this.world.canVanish(w.x, w.z)) return false;
      const found: Option[] = [];
      for (const way of w.vendor ? this.cartWays : this.ways) {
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
          const via = w.vendor ? null : this.bend(w, q);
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
    if (!w.vendor && !w.uniform && this.world.canVanish(w.x, w.z)) {
      const s = this.spotNear(this.ways, w, 0, 70);
      if (s) {
        const { jogger, pace0, restIn } = w;
        Object.assign(w, this.place(s.way, s.leg), { jogger, pace: pace0, pace0, restIn });
        return;
      }
    }
    w.dir = -w.dir as 1 | -1;
    w.leg = Math.max(0, Math.min(w.way.length - 1, w.leg + w.dir));
    w.pause = w.vendor ? 3 + this.rnd() * 6 : w.jogger ? 0 : this.rnd() * 2;
  }

  private open(a: P2, b: P2): boolean {
    const l = dist(a, b);
    for (let s = 0.5; s < l; s += 0.6) if (this.collision.blocked(a.x + ((b.x - a.x) * s) / l, a.z + ((b.z - a.z) * s) / l, 0.25)) return false;
    return true;
  }

  /** A vehicle is about to sweep the spot this person is stepping into. */
  private vehicleNear(p: P2, seconds: number, gx: number, gz: number): boolean {
    const nx = p.x + gx * 0.9;
    const nz = p.z + gz * 0.9;
    return this.world.movers.some((m) => this.sweeps(m, nx, nz, seconds) && !this.sweeps(m, p.x, p.z, seconds));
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
  updateCustomers(vehicles: readonly Vehicle[], dt: number): void {
    for (const v of vehicles) {
      let c = this.customers.get(v);
      v.customerHeld = false;
      if (v.status === 'parked' || v.status === 'customer-returning' || v.status === 'awaiting-payment') {
        if (!c) this.customers.set(v, (c = { person: new Person(v.def.type === 'motorcycle'), vehicle: v, path: customerPath(this.lot, v.bay!.def), phase: 'toShop', t: 0, shown: 0 }));
        const p = c.person;
        p.startled = Math.max(0, p.startled - dt);
        const before = { x: p.x, z: p.z };
        const fresh = p.x === 0 && p.z === 0;
        const at = alongPath(c.path, c.shown);
        const [sx, sz] = [Math.sin(at.h), Math.cos(at.h)];
        let turn = 0;
        if (v.status === 'parked') {
          c.phase = c.t >= 1 && c.shown > 0.985 ? 'inside' : 'toShop';
          if (c.t < 1 && !this.vehicleNear(at, 1.6, sx, sz)) c.t = Math.min(1, c.t + dt / v.bay!.walkSeconds);
        } else if (v.status === 'customer-returning') {
          c.phase = 'return';
          c.t = 1 - v.returnProgress;
          v.customerHeld = this.vehicleNear(at, 1.6, -sx, -sz);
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
        if (fresh) p.h = to.h + turn;
        else p.turnTo(to.h + turn, dt);
        p.visible = c.phase !== 'inside';
        const moved = Math.hypot(p.x - before.x, p.z - before.z);
        p.speed = dt > 0 && moved < 1 ? moved / dt : 0;
      } else if (c) this.customers.delete(v);
    }
    for (const v of this.customers.keys()) if (!vehicles.includes(v)) this.customers.delete(v);
  }

  /** People that drivers must stop for. */
  obstacles(player: P2): Array<{ x: number; z: number; r: number }> {
    const out = [{ x: player.x, z: player.z, r: CONFIG.player.radius }];
    for (const w of this.walkers) {
      out.push(w);
      if (w.vendor) out.push(...this.cartCircles(w));
    }
    // Customers standing at their own door are tucked between the bays.
    for (const c of this.customers.values()) if ((c.phase === 'toShop' || c.phase === 'return') && c.t > 0.1 && c.t < 0.97) out.push(c.person);
    return out;
  }
}

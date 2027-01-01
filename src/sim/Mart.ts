// A minimarket people can walk into: its room, its door, and going shopping in it: choosing from the shelves and paying at the till.
// Where the room lies in a building and what it looks like is in world/Mart.ts.

import type { Boutique } from '../geo/types';
import type { P2 } from '../geo/geometry2d';
import type { ShopDoor } from './Door';
import type { OBB } from './obb';

/** Stands for the building of the minimarket at the main lot. */
export const LOT_MART = -1;

export interface MartSpot {
  /** From in front of the door to a place at the shelves. */
  path: P2[];
  /** The way somebody looks there. */
  h: number;
  /** How many have gone there: the next one takes another. */
  used: number;
}

/** Where one pays: who is there, seconds the cashier is still busy with them, and how many have paid. */
export interface Till { at: P2; h: number; by: object | null; serving: number; sold: number }

/** A flight of stairs in a shop with floors above, in plan: from its foot `a` to its head `b`, `hw` half wide. */
export interface Stair { a: P2; b: P2; hw: number }

/** A fitting room, in the middle of it and facing out: `out` is where one stands after coming out, `open` how far its curtain is drawn aside (0..1). */
export interface MartBooth extends P2 { h: number; out: P2; storey: number; open: number }
/** The chair the barber works at, `h` toward its mirror: `beside` is where one stands before and after, `out` the way from there to the door. */
export interface MartChair extends P2 {
  h: number; beside: P2; out: number; storey: number;
  /** Somebody is having their hair cut; and the barber is there for it, who may have to come from the door. */
  busy?: boolean; tended?: boolean;
  /** Who is in it or on the way to it. */
  by?: object | null;
  /** How far it is up, and its footrest out (0..1; see BarberChair). */
  lift?: number; rest?: number;
}

export interface Mart {
  /** Of its building. */
  id: number;
  layer: number;
  room: P2[];
  /** Height of the floor and of the ceiling (m). */
  floor: number;
  roof: number;
  /** In front of the door, outside. */
  front: P2;
  /** Shut until somebody opens it (sim/Door). */
  door?: ShopDoor;
  /** The way in, to be kept free. */
  doorway: OBB;
  keeper: P2 & { h: number };
  /** The two colours of the shop, which the cashier wears. */
  colours: readonly [number, number];
  spots: MartSpot[];
  /** Where one pays: who is there, seconds the cashier is still busy with them, and how many have paid. */
  till: Till;
  /** A clothes or shoe shop or a barber's (world/Shop) rather than a minimarket: nothing to eat in it. */
  kind?: Boutique;
  /** What is on the floor above it, when something else (a barber's over a clothes shop). */
  upper?: Boutique;
  /** All its tills, when there is more than one (the first is `till`). */
  tills?: Till[];
  /** Its cashiers, each at a till (`storey`: upstairs, whose till is not among `tills`), when not the one `keeper`.
   * A barber waits at `greet` by the door, and comes past `via` to where they work. */
  cashiers?: Array<P2 & { h: number; woman: boolean; till: Till; storey?: number; greet?: P2 & { h: number }; via?: P2 }>;
  /** Floors one above the other (1: the ground floor only), `rise` m apart, joined by flights of stairs all in one well. */
  storeys?: number;
  rise?: number;
  stair?: Stair;
  /** The fitting rooms of a clothes shop, one on every floor. */
  booths?: MartBooth[];
  /** At a barber's: from the door to where the floor is clear. */
  entry?: P2[];
  /** The barber's chairs, one for each barber. */
  chairs?: MartChair[];
}

/** What somebody in the shop is doing with their hands. */
export type ShopAct = 'pick' | 'pay' | 'hail';

interface Body extends P2 {
  h: number;
  speed: number;
  act?: ShopAct | null;
  goods?: number | null;
  turnTo(h: number, dt: number, stiff?: number): number;
}

/** Seconds: looking along the shelf, reaching for something, paying; and how long to wait for the till. */
const LOOK = 1.4, REACH = 1.7, PAYING = 3.2, QUEUE = 20;
/** In `Person.goods`: paid for and in a carrier bag. Any other number is the colour of what they hold. */
export const BAG = -1;
const GOODS = [0xe8b21d, 0xd8362a, 0x2f8f4a, 0x2a63b8, 0xe9e4d6];

/** One person going in, choosing from the shelves, paying at the till, and coming out again. */
export class MartVisit {
  private spot: MartSpot;
  private route: P2[];
  private phase: 'enter' | 'shelf' | 'move' | 'toTill' | 'till' | 'exit' = 'enter';
  private t = 0;
  private picked = 0;
  private leaving = false;
  private held = 0;
  /** Where they pay, of the shop's tills. */
  private till: Till;

  constructor(private mart: Mart) {
    this.till = mart.till;
    this.spot = this.another();
    this.route = [...this.spot.path];
  }

  private another(): MartSpot {
    const { spots } = this.mart, others = spots.length > 1 ? spots.filter((s) => s !== this.spot) : spots;
    const least = Math.min(...others.map((s) => s.used));
    const free = others.filter((s) => s.used === least), s = free[Math.floor(Math.random() * free.length)];
    s.used++;
    return s;
  }

  /** Time to go: with something in hand by way of the till, otherwise straight out. */
  leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    if (this.phase !== 'enter') return;
    const { path } = this.spot;
    this.route = path.slice(0, path.length - this.route.length).reverse();
    this.phase = 'exit';
  }

  private go(phase: 'move' | 'toTill' | 'exit', route: P2[]): void {
    this.phase = phase;
    this.route = route;
    this.t = 0;
  }

  /** Standing at the shelf: look, reach, take it; then the next shelf, or the till. */
  private browse(p: Body, dt: number): void {
    this.t += dt;
    const now = this.t % (LOOK + REACH), reaching = now > LOOK;
    if (p.act === 'pick' && !reaching) {
      p.goods = GOODS[Math.floor(Math.random() * GOODS.length)];
      this.picked++;
    }
    p.act = reaching ? 'pick' : null;
    if (reaching || !this.picked) return;
    const { spots } = this.mart, from = this.spot.path;
    if (this.leaving) {
      // One at a time at each till; whoever has waited long enough goes anyway.
      const tills = this.mart.tills ?? [this.mart.till], free = tills.find((t) => !t.by || t.by === this);
      if (!free && this.t < QUEUE) return;
      const till = (this.till = free ?? tills[Math.floor(Math.random() * tills.length)]);
      till.by = this;
      this.go('toTill', [from[3], till.at]);
    } else if (spots.length > 1 && this.t > 2 * (LOOK + REACH)) {
      this.spot = this.another();
      const to = this.spot.path, same = Math.hypot(to[3].x - from[3].x, to[3].z - from[3].z) < 0.1;
      this.go('move', same ? [to[4]] : [from[3], to[3], to[4]]);
    }
  }

  private pay(p: Body, dt: number): void {
    const { till } = this, { path } = this.spot;
    this.t += dt;
    p.act = 'pay';
    till.serving = 0.4;
    if (this.t < PAYING) return;
    p.act = null;
    p.goods = BAG;
    till.sold++;
    if (till.by === this) till.by = null;
    this.go('exit', [path[2], path[1], path[0]]);
  }

  /** 'in' while among the shelves, 'out' once back in front of the door. `player` is waited for, not walked through. */
  step(p: Body, dt: number, player?: P2): 'going' | 'in' | 'out' {
    const inside = this.phase === 'shelf' || this.phase === 'move' ? 'in' : 'going';
    if (this.phase === 'shelf' || this.phase === 'till') {
      p.speed = 0;
      p.turnTo(this.phase === 'till' ? this.till.h : this.spot.h, dt, 16);
      if (this.phase === 'till') this.pay(p, dt);
      else this.browse(p, dt);
      return inside;
    }
    const to = this.route[0];
    if (!to) {
      if (this.phase === 'exit') return 'out';
      this.phase = this.phase === 'toTill' ? 'till' : 'shelf';
      this.t = 0;
      return inside;
    }
    const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.2) {
      this.route.shift();
      return inside;
    }
    const left = Math.abs(p.turnTo(Math.atan2(dx, dz), dt, 20));
    // Slow through a corner, so nobody swings into the shelves.
    let want = Math.min(1.15, d * 1.6 + 0.2) * Math.max(0, Math.cos(Math.min(left, 1.57)));
    if (player && this.held < 3) {
      const px = player.x - p.x, pz = player.z - p.z, pd = Math.hypot(px, pz);
      if (pd < 0.75 && px * dx + pz * dz > 0.3 * pd * d) {
        want = 0;
        this.held += dt;
      } else this.held = Math.max(0, this.held - dt * 0.3);
    }
    p.speed += Math.max(-4 * dt, Math.min(2 * dt, want - p.speed));
    const s = Math.min(d, p.speed * dt);
    p.x += (dx / d) * s;
    p.z += (dz / d) * s;
    return inside;
  }
}

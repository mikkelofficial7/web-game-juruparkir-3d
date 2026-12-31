// Traffic on the toll roads, flyovers and elevated busways round the attendant: a steady
// stream of cars, vans, pickups, buses and trucks that keep their lane and their distance,
// overtake on the right, file in one by one where a ramp joins, slow down for bends and toll
// gates, and come from and go on to the streets below. Motorbikes, bicycles, bajaj, angkot
// and Jeklungko are never among them (Fleet: mayUseHighway). Drawn by world/HighwayCars.

import type { P2 } from '../geo/geometry2d';
import { bezierJoin } from '../geo/RoadGraph';
import type { HighMap } from '../geo/Highways';
import { sameLevel } from '../sim/Decks';
import { beside, buildNet, spotOn, wayAt, type Way } from '../sim/HighwayNet';
import { Mover, type DynamicWorld, type Pedestrianish } from '../sim/Mover';
import { PathTrack } from '../sim/PathTrack';
import { isWreck } from './Damage';
import { mayUseHighway } from './Fleet';
import { GRAPHICS } from './Graphics';
import { CONFIG, VEHICLE_DEFS, pickVehicleKey, type VehicleDef } from './GameConfig';
import { TrafficVehicle, type TrafficManager } from './TrafficManager';

type Next = Way['next'][number];
const cell = (x: number, z: number, i = 0, j = 0) => `${Math.floor(x / 16) + i},${Math.floor(z / 16) + j}`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class HighVehicle extends Mover {
  /** Rear axle along its way, and how far right of the middle; below 0 it is still on `lead`. */
  s = 0;
  lat = 0;
  lane = 0;
  goal: Next | null = null;
  /** The curve by which it comes up from a street. */
  lead: PathTrack | null = null;
  leadTo = 0;
  readonly cruise: number;
  /** Seconds until it thinks about another lane again. */
  think = 0;
  /** It has come to the end of its road. */
  over = false;
  /** How steeply it goes up (metres each metre). */
  rise = 0;
  /** Whether the ground under it is there to be seen. */
  shown = true;

  constructor(key: string, def: VehicleDef, public way: Way, rnd: () => number) {
    super(key, def, rnd);
    this.cruise = (def.heavy ? 0.66 : 0.84) + rnd() * (def.heavy ? 0.14 : 0.24);
    this.think = rnd() * 3;
  }
  get parkedLike(): boolean {
    return false;
  }
  get canBreakTie(): boolean {
    return false;
  }
  get done(): boolean {
    return this.over;
  }
  /** Among the street traffic: where a ramp or flyover comes down to it. */
  get low(): boolean {
    return this.y < 1.2 && (this.way.link || this.way.kind !== 'toll');
  }
  /** Wheels turned into a bend, for the drawing. */
  turnTo(k: number, dt: number): void {
    this.steerFor(k, dt);
  }
}

/** Something on the road that does not belong to the stream: how far along, how far right, how wide. */
interface Block { s: number; lat: number; hw: number; back: number; v: number; walker: boolean; who: object }

export class HighwayTraffic {
  vehicles: HighVehicle[] = [];
  net = new Map<string, Way>();
  /** 0..24, by which there is more or less on the road. */
  hour = 12;
  /** Out of sight, at this height (GameApp). */
  unseen: (x: number, z: number, y: number) => boolean = () => true;
  /** That piece of the map stands. */
  built: (p: P2) => boolean = () => true;
  private centre: P2 | null = null;
  private spots: Array<{ way: Way; s: number }> = [];
  private spotsAt: P2 | null = null;
  private want = 0;
  private lines = new Map<Way, HighVehicle[]>();
  private cells = new Map<string, HighVehicle[]>();
  private fresh = true;
  private asked = new WeakMap<Mover, Set<Way>>();
  private handIn = 0;

  constructor(
    private around: (p: P2, reach: number) => HighMap | undefined,
    private world: DynamicWorld,
    private streets: Pick<TrafficManager, 'vehicles' | 'takeIn' | 'wayOn'>,
    private rnd: () => number = Math.random,
  ) {}

  reset(): void {
    this.vehicles = [];
    this.centre = this.spotsAt = null;
    this.fresh = true;
  }

  /** How far out they drive: past where the haze closes. */
  private get reach(): number {
    return Math.min(520, GRAPHICS.view + 110);
  }

  /** Vehicles for each kilometre of lane. */
  private density(w: Way): number {
    if (w.kind === 'bus') return 1.6;
    const h = this.hour, busy = h < 5 ? 0.6 : h < 6.5 ? 0.9 : h < 10 ? 1.2 : h < 15.5 ? 1 : h < 20 ? 1.2 : h < 22.5 ? 0.95 : 0.75;
    return busy * (w.link ? 13 : w.kind === 'street' ? 17 : 24);
  }

  private look(focus: P2): void {
    if (!this.centre || Math.hypot(this.centre.x - focus.x, this.centre.z - focus.z) > 120) {
      this.centre = { x: focus.x, z: focus.z };
      this.net = buildNet(this.around(focus, this.reach + 140), this.net);
      this.spotsAt = null;
      this.vehicles = this.vehicles.filter((v) => this.net.get(v.way.key) === v.way);
      for (const v of this.vehicles) if (!v.goal || !v.way.next.some((n) => n.way === v.goal!.way)) v.goal = this.choose(v);
        else v.goal = v.way.next.find((n) => n.way === v.goal!.way)!;
    }
    if (this.spotsAt && Math.hypot(this.spotsAt.x - focus.x, this.spotsAt.z - focus.z) < 40) return;
    this.spotsAt = { x: focus.x, z: focus.z };
    this.spots = [];
    this.want = 0;
    for (const w of this.net.values()) {
      if (w.kind === 'bus' && !w.st.some((p) => p.h > 3)) continue;
      for (let s = 10; s < w.length - 5; s += 20) {
        const p = spotOn(w, s, 0);
        if (Math.hypot(p.x - focus.x, p.z - focus.z) > this.reach) continue;
        this.spots.push({ way: w, s });
        this.want += (this.density(w) * w.lanes * 20) / 1000;
      }
    }
  }

  /** Which way on at the end: mostly straight on, some down a ramp. */
  private choose(v: HighVehicle): Next | null {
    const list = v.way.next.filter((n) => v.way.kind !== 'bus' || n.way.kind === 'bus');
    if (!list.length) return null;
    const k = (n: Next) => (n.way.link && !v.way.link ? 0.35 : 1) * n.way.lanes;
    let r = this.rnd() * list.reduce((t, n) => t + k(n), 0);
    return list.find((n) => (r -= k(n)) <= 0) ?? list[0];
  }

  private pick(w: Way): string {
    if (w.kind === 'bus') return ['busHino', 'oh1526', 'oh1626'][Math.floor(this.rnd() * 3)];
    const heavy = this.rnd() < (w.kind === 'toll' ? 0.2 : 0.1);
    return pickVehicleKey((d) => mayUseHighway(d) && !!d.heavy === heavy, this.rnd());
  }

  /** Nobody within a safe distance of there in that lane. */
  private room(w: Way, s: number, lane: number, len: number, v: number, but?: HighVehicle): boolean {
    for (const o of this.lines.get(w) ?? []) {
      if (o === but || (o.lane !== lane && Math.abs(o.lat - w.offsets[lane]) > 2)) continue;
      const gap = o.s > s ? o.s - o.def.rearOverhang - s - len : s - o.s - o.frontLen - 1.2;
      const closing = o.s > s ? v - o.v : o.v - v;
      if (gap < 5 + 0.45 * (o.s > s ? v : o.v) + Math.max(0, closing) * 2.2) return false;
    }
    return !this.blocks(w).some((b) => Math.abs(b.lat - w.offsets[lane]) < b.hw + 1.1 && b.s > s - 25 && b.s < s + 60);
  }

  private spawn(focus: P2): void {
    if (!this.spots.length) return;
    const { way, s: at } = this.spots[Math.floor(this.rnd() * this.spots.length)], s = at + this.rnd() * 19;
    if (s > way.length - 8) return;
    const p = spotOn(way, s, 0);
    if (!this.fresh && !this.unseen(p.x, p.z, p.h)) return;
    if (this.fresh && Math.hypot(p.x - focus.x, p.z - focus.z) < 14 && Math.abs(p.h - ((focus as { y?: number }).y ?? 0)) < 3) return;
    // As many round there as belong there, no more.
    const near = (this.lines.get(way) ?? []).filter((v) => Math.abs(v.s - s) < 80).length, stretch = Math.min(way.length, s + 80) - Math.max(0, s - 80);
    if (near + 0.5 > (this.density(way) * way.lanes * Math.max(stretch, 40)) / 1000 * 1.15) return;
    const key = this.pick(way), def = VEHICLE_DEFS[key], lane = def.heavy && way.lanes > 2 ? Math.floor(this.rnd() * 2) : Math.floor(this.rnd() * way.lanes);
    const v = new HighVehicle(key, def, way, this.rnd);
    v.s = s;
    v.lane = lane;
    v.lat = this.within(v, way.offsets[lane]);
    v.v = Math.min(this.speed(v), this.pace(way, s));
    if (!this.room(way, s, lane, v.frontLen, v.v)) return;
    v.goal = this.choose(v);
    this.put(v);
    if ([...this.world.near(v)].some((m) => !(m instanceof HighVehicle) && Math.hypot(m.axle.x - v.axle.x, m.axle.z - v.axle.z) < 9)) return;
    this.vehicles.push(v);
    this.enlist(v);
  }

  private enlist(v: HighVehicle): void {
    const a = this.lines.get(v.way);
    if (a) a.push(v);
    else this.lines.set(v.way, [v]);
  }

  /** What this driver likes to do on such a road. */
  private speed(v: HighVehicle): number {
    const w = v.way;
    return v.cruise * (w.kind === 'bus' ? 15 : w.link ? 12.5 : w.kind === 'street' ? 15 : 24);
  }
  /** The most the road allows here, with the bends and gates to come. */
  private pace(w: Way, s: number): number {
    let top = wayAt(w, s, w.top);
    for (const d of [8, 18, 32, 50, 75]) {
      const at = s + d;
      if (at >= w.length) break;
      top = Math.min(top, Math.sqrt(wayAt(w, at, w.top) ** 2 + 2 * 1.8 * d));
    }
    for (const g of w.gates) { const d = g.s - 6 - s; if (d > -14) top = Math.min(top, Math.sqrt(49 + 2 * 1.6 * Math.max(0, d))); }
    return top;
  }
  private within(v: HighVehicle, lat: number): number {
    const w = v.way, wide = v.def.width / 2 - 0.85, a = wayAt(w, v.s, w.least) + wide, b = wayAt(w, v.s, w.most) - wide;
    return a > b ? (a + b) / 2 : clamp(lat, a, b);
  }

  private put(v: HighVehicle): void {
    if (v.lead) {
      const p = v.lead.at(v.lead.length + v.s - v.leadTo), t = clamp((v.lead.length + v.s - v.leadTo) / v.lead.length, 0, 1);
      v.axle = p;
      v.y = spotOn(v.way, v.leadTo, 0).h * t * t;
      v.rise = 0;
      return;
    }
    const p = spotOn(v.way, v.s, v.lat), f = spotOn(v.way, v.s + v.def.wheelbase, v.lat);
    v.axle = { x: p.x, z: p.z, h: Math.atan2(f.x - p.x, f.z - p.z) };
    v.y = Math.max(0, p.h);
    v.rise = (f.h - p.h) / v.def.wheelbase;
  }

  private blocked = new Map<Way, Block[]>();
  private strangers: Array<{ x: number; z: number; y: number; hw: number; hl: number; h: number; v: number; walker: boolean; who: object }> = [];
  /** Round each road: west, east, north, south, lowest, highest. */
  private boxes = new WeakMap<Way, number[]>();
  /** The attendant, people, wrecks and street traffic on this road. */
  private blocks(w: Way): Block[] {
    let b = this.blocked.get(w);
    if (b) return b;
    b = [];
    let box = this.boxes.get(w);
    if (!box) {
      const wide = w.line.width / 2 + 1, xs = w.st.map((p) => p.x), zs = w.st.map((p) => p.z), hs = w.st.map((p) => p.h);
      this.boxes.set(w, (box = [Math.min(...xs) - wide, Math.max(...xs) + wide, Math.min(...zs) - wide, Math.max(...zs) + wide, Math.min(...hs) - 1.6, Math.max(...hs) + 1.6]));
    }
    for (const o of this.strangers) {
      if (o.x < box[0] || o.x > box[1] || o.z < box[2] || o.z > box[3] || o.y < box[4] || o.y > box[5]) continue;
      const at = beside(w, o.x, o.z);
      if (at.d > w.line.width / 2 + 1 || Math.abs(at.h - o.y) > 1.6) continue;
      const p = spotOn(w, at.s, 0), c = Math.abs(Math.sin(o.h) * p.ux + Math.cos(o.h) * p.uz), n = Math.sqrt(Math.max(0, 1 - c * c));
      b.push({ s: at.s, lat: at.lat, hw: o.hw * c + o.hl * n, back: o.hl * c + o.hw * n, v: o.walker ? 0 : o.v * (Math.sin(o.h) * p.ux + Math.cos(o.h) * p.uz), walker: o.walker, who: o.who });
    }
    this.blocked.set(w, b);
    return b;
  }

  /** The gap to whatever is next in the way, and how fast that goes. */
  private ahead(v: HighVehicle, lane: number, lat: number): { gap: number; v: number; block: Block | null } {
    let best = { gap: Infinity, v: 0, block: null as Block | null };
    const nose = v.s + v.frontLen, wide = v.def.width / 2;
    const see = (gap: number, speed: number, block: Block | null = null) => { if (gap < best.gap) best = { gap, v: speed, block }; };
    const scan = (w: Way, from: number, at: number, ln: number) => {
      for (const o of this.lines.get(w) ?? []) {
        if (o === v || o.s <= at) continue;
        if (o.lane !== ln && Math.abs(o.lat - lat) > (o.def.width / 2 + wide) * 0.92) continue;
        see(from + o.s - o.def.rearOverhang, o.v);
      }
      for (const b of this.blocks(w)) {
        if (b.who === v || b.s + b.back < at || Math.abs(b.lat - lat) > b.hw + wide + (b.walker ? 0.12 : 0.25)) continue;
        see(from + b.s - b.back, Math.max(0, b.v), b);
      }
    };
    scan(v.way, -nose, v.s, lane);
    const behind = new Set<HighVehicle>();
    // Whoever is right in front on another road that runs into, out of or beside this one.
    if (lane === v.lane) {
      const b = v.axle, fx = Math.sin(b.h), fz = Math.cos(b.h), mid = v.def.length / 2 - v.def.rearOverhang;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this.cells.get(cell(b.x, b.z, i, j)) ?? []) {
        if (o.way === v.way || Math.abs(o.y - v.y) > 1.6) continue;
        const c = Math.cos(o.axle.h - b.h), half = o.def.length / 2 - o.def.rearOverhang;
        if (c < 0.3) continue;
        const dx = o.axle.x + Math.sin(o.axle.h) * half - b.x - fx * mid, dz = o.axle.z + Math.cos(o.axle.h) * half - b.z - fz * mid, gx = fx + Math.sin(o.axle.h), gz = fz + Math.cos(o.axle.h), on = (dx * gx + dz * gz) / Math.hypot(gx, gz), off = Math.abs(dx * fz - dz * fx);
        if (off <= o.def.width / 2 + wide + 1 && on < 0) behind.add(o);
        if (on < 0 || (on === 0 && o.order > v.order) || off > (o.def.width / 2 + wide) * 1.02 + (o.def.length / 2) * Math.sqrt(1 - c * c)) continue;
        see(Math.max(0.3, on - (o.def.length + v.def.length) / 2), o.v * c);
      }
      // The attendant's car or a stray one, whichever road it is on.
      for (const o of this.strangers) {
        if (o.walker || o.who === v || Math.abs(o.y - v.y) > 1.6) continue;
        const dx = o.x - b.x - fx * mid, dz = o.z - b.z - fz * mid, on = dx * fx + dz * fz;
        if (on < 0 || on > 40) continue;
        const c = Math.cos(o.h - b.h), n = Math.sqrt(Math.max(0, 1 - c * c));
        if (Math.abs(dx * fz - dz * fx) > o.hw * Math.abs(c) + o.hl * n + wide + 0.25) continue;
        see(Math.max(0.3, on - o.hl * Math.abs(c) - o.hw * n - v.def.length / 2), Math.max(0, o.v * c));
      }
    }
    const left = v.way.length - v.s, n = v.goal;
    if (n && left < 110) {
      const e = spotOn(v.way, v.way.length, lat), q = beside(n.way, e.x, e.z), ln = laneOf(n.way, q.lat), was = lat;
      lat = q.lat;
      scan(n.way, v.way.length - n.s - nose, n.s - 0.01, ln);
      // Two roads into one: whoever is nearer goes first.
      for (const [w, list] of this.lines) {
        if (w === v.way || !w.next.some((m) => m.way === n.way && Math.abs(m.s - n.s) < 3)) continue;
        for (const o of list) {
          const theirs = w.length - o.s;
          if (behind.has(o) || theirs > 110 || o.goal?.way !== n.way || theirs > left || (theirs === left && o.order > v.order)) continue;
          const f = spotOn(w, w.length, o.lat), r = beside(n.way, f.x, f.z);
          if (Math.abs(r.lat - q.lat) > (o.def.width / 2 + wide) * 0.92) continue;
          // From far off only a little room is made for them.
          const gap = left - theirs - o.def.rearOverhang - v.frontLen;
          see(gap < 2 && left > 45 ? Math.max(gap, 2 + (left - 45) * 0.25) : Math.max(gap, 0.3), gap < 0 ? Math.max(3, o.v - 2) : o.v);
        }
      }
      if (n.s > 0) for (const o of this.lines.get(n.way) ?? []) {
        const theirs = n.s - o.s;
        if (!behind.has(o) && theirs > 0 && theirs <= left && Math.abs(o.lat - q.lat) < 2.2) see(Math.max(0.3, left - theirs - o.def.rearOverhang - v.frontLen), Math.max(3, o.v - 1));
      }
      for (const o of this.blocks(n.way)) {
        const theirs = n.s - o.s;
        if (!o.walker && o.who !== v && o.v > 0.5 && theirs > 0 && theirs <= left + 4 && Math.abs(o.lat - q.lat) < o.hw + wide + 0.5) see(Math.max(0.3, left - theirs - o.back - v.frontLen), Math.max(0, o.v - 1));
      }
      lat = was;
    }
    // A ramp that joins along the way: its first one is let in.
    for (const j of v.way.joins) {
      const mine = j.s - v.s;
      if (mine < 0 || mine > 90) continue;
      for (const o of this.lines.get(j.way) ?? []) {
        const theirs = j.way.length - o.s;
        if (o.goal?.way !== v.way || behind.has(o) || theirs >= mine || theirs > 60) continue;
        const e = spotOn(j.way, j.way.length, o.lat);
        if (Math.abs(beside(v.way, e.x, e.z).lat - lat) < 2.2) see(Math.max(0.3, mine - theirs - o.def.rearOverhang - v.frontLen), Math.max(3, o.v));
      }
    }
    return best;
  }

  /** Another lane: the one it has to leave by, past something slow on the right, and back to the left afterwards. */
  private changeLane(v: HighVehicle, seen: { gap: number; v: number; block: Block | null }): void {
    const w = v.way, left = w.length - v.s, must = v.goal?.lane ?? null;
    if (w.lanes < 2 || w.gates.some((g) => Math.abs(g.s - v.s) < 45) || left < 12) return;
    const free = (l: number) => l >= 0 && l < w.lanes && this.room(w, v.s, l, v.frontLen, v.v, v);
    if (must !== null && left < 320) {
      const to = must === 0 ? 0 : w.lanes - 1;
      if (v.lane !== to) {
        const l = v.lane + Math.sign(to - v.lane);
        if (free(l)) v.lane = l;
        else if (left < 45) v.goal = v.way.next.find((n) => n.lane === null) ?? v.goal; // missed it
      }
      return;
    }
    const like = Math.min(this.speed(v), this.pace(w, v.s));
    if (seen.block || (seen.gap < 12 + v.v * 1.6 && seen.v < like - 1.2)) {
      for (const l of [v.lane + 1, v.lane - 1]) {
        if (!free(l) || (v.def.heavy && w.lanes > 2 && l > 1)) continue;
        const o = this.ahead(v, l, w.offsets[l]);
        if (o.gap > seen.gap + 12 || o.v > seen.v + 1.5) { v.lane = l; return; }
      }
    } else if (v.lane > 0 && this.rnd() < (v.def.heavy ? 0.5 : 0.16) && free(v.lane - 1) && this.ahead(v, v.lane - 1, w.offsets[v.lane - 1]).gap > 45 + v.v) v.lane--;
  }

  private drive(v: HighVehicle, dt: number): void {
    if (v.borrowed || isWreck(v)) { v.v = 0; return; }
    const w = v.way, seen = this.ahead(v, v.lane, v.lat);
    if (!v.lead && (v.think -= dt) <= 0) {
      v.think = 0.8 + this.rnd() * 1.6;
      this.changeLane(v, seen);
    }
    let want = Math.max(2, Math.min(this.speed(v), this.pace(w, v.s)));
    const left = w.length - v.s;
    if (v.goal && left < 60) want = Math.min(want, Math.sqrt(this.pace(v.goal.way, v.goal.s) ** 2 + 2 * 1.8 * Math.max(0, left)));
    if (v.lead) want = Math.min(want, 8);
    // Down to a street at a street's pace.
    if (!v.goal) want = Math.min(want, w.ends ? Math.sqrt(64 + 2 * 1.6 * Math.max(0, left)) : want);
    if (v.held) want = 0;
    // Free road, or as near to the one in front as is safe (intelligent driver model).
    const a = v.def.heavy ? 1.1 : 1.9, b = 2.4, cur = v.v;
    let acc = want < 0.1 ? -4 : a * (1 - Math.pow(cur / want, 4));
    if (seen.gap < 150) {
      const gap = Math.max(0.1, seen.gap), s0 = seen.block ? 3 : 2.2, star = s0 + Math.max(0, cur * 1.05 + (cur * (cur - seen.v)) / (2 * Math.sqrt(a * b)));
      acc -= a * (star / gap) ** 2;
    }
    acc = clamp(acc, -8.5, a);
    v.braking = acc < -0.7 || (cur < 0.1 && want < 0.1);
    v.v = Math.max(0, cur + acc * dt);
    if (seen.gap < 0.6 && seen.v < 0.3) v.v = 0;
    v.blockedFor = v.v < 0.3 ? v.blockedFor + dt : 0;
    const moved = ((cur + v.v) / 2) * dt;
    v.s += moved;
    if (v.lead && v.s >= v.leadTo) v.lead = null;
    // Over to the middle of its lane, or of the lane at the gate; a walker on the edge is given room.
    let to = w.offsets[v.lane] + Math.min(0, wayAt(w, v.s, w.most) + 0.2 - w.offsets[w.lanes - 1]);
    const gate = w.gates.find((g) => g.s - v.s > -10 && g.s - v.s < 50);
    if (gate) {
      const wide = w.line.width / gate.lanes, i = clamp(Math.floor((to + w.line.width / 2) / wide), 0, gate.lanes - 1);
      to = -w.line.width / 2 + (i + 0.5) * wide;
    }
    for (const o of this.blocks(w)) {
      if (!o.walker || o.s < v.s - 3 || o.s > v.s + 14 + v.v * 1.6) continue;
      const need = o.hw + v.def.width / 2 + 0.5, off = to - o.lat;
      if (Math.abs(off) < need) to = o.lat + need * (off >= 0 ? 1 : -1);
    }
    to = gate ? to : this.within(v, to);
    const rate = Math.min(1.5, v.v * 0.16) * dt;
    v.lat += clamp((to - v.lat) * Math.min(1, dt * 1.6), -rate, rate);
    if (!gate) { const safe = this.within(v, v.lat); v.lat += clamp(safe - v.lat, -rate * 1.6, rate * 1.6); }
    if (!v.lead && v.s >= w.length) this.goOn(v);
    if (v.over) v.v = 0;
    const was = v.axle.h;
    this.put(v);
    if (moved > 0.001) v.turnTo(Math.atan2(Math.sin(v.axle.h - was), Math.cos(v.axle.h - was)) / moved, dt);
  }

  /** Over the end of its road: on to the next, down into a street, or off the map. */
  private goOn(v: HighVehicle): void {
    const n = v.goal;
    if (!n) {
      const was = v.way;
      if (was.ends && this.leave(v)) return;
      v.s = was.length;
      v.over = true;
      return;
    }
    const p = spotOn(v.way, v.s, v.lat), q = beside(n.way, p.x, p.z);
    v.s = Math.max(q.s, n.s + Math.min(1, v.s - v.way.length));
    v.lat = q.lat;
    v.way = n.way;
    v.lane = laneOf(n.way, q.lat);
    v.goal = this.choose(v);
  }

  /** From the foot of a ramp on along a street. */
  private leave(v: HighVehicle): boolean {
    const r = this.streets.wayOn(v.axle);
    if (!r) return false;
    const { route, s } = r, t = route.track, from = spotOn(v.way, v.way.length - 4, v.lat), at = v.axle, rest: P2[] = [];
    for (let k = Math.min(t.length - 2, s + 14); k < t.length; k += 2) rest.push(t.at(k));
    if (rest.length < 2) return false;
    const out = new TrafficVehicle(v.key, v.def, { track: PathTrack.fromPolyline([at, ...bezierJoin([from, at], rest), ...rest], 0.5), weight: 0, speed: route.speed }, this.rnd);
    Object.assign(out, { color: v.color, plate: v.plate, skin: v.skin, v: v.v, hits: v.hits, hitEnds: v.hitEnds });
    out.axle = { ...at };
    this.streets.takeIn(out);
    v.over = true;
    this.gone.add(v);
    return true;
  }
  private gone = new Set<HighVehicle>();

  /** Street traffic that comes by the foot of a ramp: about half of what may go up does. */
  private enter(): void {
    const mouths = [...this.net.values()].filter((w) => w.begins && w.kind !== 'bus');
    if (!mouths.length) return;
    const taken: TrafficVehicle[] = [];
    for (const t of this.streets.vehicles) {
      if (!mayUseHighway(t.def) || t.hired || t.kept || t.fare || t.stop || t.borrowed || t.held || t.route.pump !== undefined || t.v < 1 || taken.includes(t)) continue;
      const fx = Math.sin(t.axle.h), fz = Math.cos(t.axle.h);
      for (const w of mouths) {
        const p = w.st[0], dx = p.x - t.axle.x, dz = p.z - t.axle.z, d = Math.hypot(dx, dz), on = dx * fx + dz * fz;
        if (d > 24 || on < 7 || Math.abs(dx * fz - dz * fx) > on * 0.8 || p.ux * fx + p.uz * fz < 0.6) continue;
        let seen = this.asked.get(t);
        if (!seen) this.asked.set(t, (seen = new Set()));
        if (seen.has(w)) continue;
        seen.add(w);
        if (this.rnd() > 0.55 || (this.lines.get(w) ?? []).some((o) => o.s < 22)) continue;
        const v = new HighVehicle(t.key, t.def, w, this.rnd), lane = 0, to = Math.min(10, w.length * 0.4);
        Object.assign(v, { color: t.color, plate: t.plate, skin: t.skin, v: t.v, hits: t.hits, hitEnds: t.hitEnds, lane, leadTo: to });
        v.s = to;
        v.lat = this.within(v, w.offsets[lane]);
        const a = { x: t.axle.x, z: t.axle.z }, line = [{ x: a.x - fx, z: a.z - fz }, a], end = [spotOn(w, to, v.lat), spotOn(w, to + 1, v.lat)];
        v.lead = PathTrack.fromPolyline([a, ...bezierJoin(line, end), end[0]], 0.5);
        v.s = to - v.lead.length;
        v.goal = this.choose(v);
        this.put(v);
        this.vehicles.push(v);
        this.enlist(v);
        taken.push(t);
        break;
      }
    }
    if (taken.length) this.streets.vehicles = this.streets.vehicles.filter((t) => !taken.includes(t));
  }

  update(dt: number, focus: P2 & { y?: number }): void {
    this.look(focus);
    this.lines.clear();
    this.blocked.clear();
    this.cells.clear();
    for (const v of this.vehicles) {
      this.enlist(v);
      const k = cell(v.axle.x, v.axle.z), a = this.cells.get(k);
      if (a) a.push(v);
      else this.cells.set(k, [v]);
    }
    // Whoever is not one of them, near enough to matter.
    this.strangers = [];
    if (this.net.size) {
      const near = (p: P2) => Math.hypot(p.x - focus.x, p.z - focus.z) < 260;
      const add = (q: Pedestrianish) => { if (near(q)) this.strangers.push({ x: q.x, z: q.z, y: q.y ?? 0, hw: q.r, hl: q.r, h: 0, v: 0, walker: q !== this.world.fallen, who: q }); };
      for (const q of this.world.crowd.length ? this.world.crowd : this.world.people) add(q);
      for (const m of [...this.world.movers, ...this.world.high]) {
        if (m instanceof HighVehicle || !near(m.axle)) continue;
        const b = m.body();
        this.strangers.push({ x: b.x, z: b.z, y: m.y, hw: b.hw, hl: b.hl, h: b.h, v: m.v, walker: false, who: m });
      }
    }
    if ((this.handIn -= dt) <= 0) {
      this.handIn = 0.25;
      this.enter();
    }
    for (const v of this.vehicles) this.drive(v, dt);
    const far = this.reach + 30;
    this.vehicles = this.vehicles.filter((v) => {
      if (this.gone.has(v)) return false;
      const d = Math.hypot(v.axle.x - focus.x, v.axle.z - focus.z);
      return v.borrowed && v.ridden || !(d > far || ((v.over || v.blockedFor > 45 || isWreck(v)) && this.unseen(v.axle.x, v.axle.z, v.y)));
    });
    this.gone.clear();
    const most = Math.min(CONFIG.highway.vehicles, this.want);
    for (let k = this.fresh ? 1500 : 5; k > 0 && this.vehicles.length < most; k--) this.spawn(focus);
    this.fresh = false;
    for (const v of this.vehicles) v.shown = this.built(v.axle);
  }

  /** Room for one more at the foot or side of the road (tests, and whoever wants to know what is on it). */
  on(p: P2 & { y?: number }): HighVehicle[] {
    return this.vehicles.filter((v) => sameLevel(v, p) && Math.hypot(v.axle.x - p.x, v.axle.z - p.z) < 40);
  }
}

function laneOf(w: Way, lat: number): number {
  let best = 0;
  w.offsets.forEach((o, i) => { if (Math.abs(o - lat) < Math.abs(w.offsets[best] - lat)) best = i; });
  return best;
}

// A few stray cats, in the alleys only: they sit, lie, wash and stroll along the side, step
// out of the way of whoever comes by, and dash off when somebody runs at them or a vehicle
// comes through. What they look like is in world/Cat.

import { polylineLength, type P2 } from '../geo/geometry2d';
import type { MapData } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { DynamicWorld } from '../sim/Mover';
import type { StreetIndex } from '../world/RoadBuilder';
import { CONFIG } from './GameConfig';

/** A stretch of alley with houses on both sides. */
export interface Alley { pts: P2[]; length: number; half: number }

/** No street for cars is an alley: this wide (m) at most. */
const NARROW = 3.6;
const STEP = 5;
/** Homes this far from the middle of the alley, on both sides (m). */
const HOMES = [2.5, 4, 5.5, 7];

/** The alleys of a stretch of map: narrow ways between houses, not paths through a park or a square. */
export function alleysOf(map: Pick<MapData, 'roads'>, index: Pick<StreetIndex, 'buildingAt' | 'lowAt'>): Alley[] {
  const out: Alley[] = [];
  for (const r of map.roads) {
    if (r.width > NARROW || r.cls === 'primary' || r.cls === 'secondary' || r.cls === 'tertiary') continue;
    let run: P2[] = [];
    const end = () => { if (run.length > 2) out.push({ pts: run, length: polylineLength(run), half: r.width / 2 }); run = []; };
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / STEP), nx = (b.z - a.z) / (l || 1), nz = -(b.x - a.x) / (l || 1);
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
        const home = (s: number) => HOMES.some((d) => { const h = index.buildingAt(p.x + nx * d * s, p.z + nz * d * s); return !!h && !h.landmark && (h.use === 'house' || h.use === 'shophouse'); });
        if (!index.lowAt(p.x, p.z, 0.5) && home(1) && home(-1)) run.push(p);
        else end();
      }
    }
    end();
  }
  return out;
}

export type CatMood = 'sit' | 'lie' | 'wash' | 'walk' | 'run';

/** Colours of a cat: coat, second colour, and how they lie (see world/Cat). */
export const COATS = ['orange', 'black', 'grey', 'calico', 'white', 'cow'] as const;

export class Cat {
  x = 0;
  z = 0;
  y = 0;
  h = 0;
  speed = 0;
  mood: CatMood = 'sit';
  /** Metres along the alley, which way, and how far beside its middle. */
  s: number;
  dir: 1 | -1;
  side: number;
  left: number;
  lost = 0;
  constructor(readonly alley: Alley, readonly region: string, readonly coat: (typeof COATS)[number], readonly size: number, rnd: () => number) {
    this.s = rnd() * alley.length;
    this.dir = rnd() < 0.5 ? 1 : -1;
    this.side = (rnd() < 0.5 ? 1 : -1) * Math.max(0.2, alley.half - 0.3);
    this.left = 2 + rnd() * 10;
    Object.assign(this, this.at(this.s, this.side));
    this.h = rnd() * Math.PI * 2;
  }
  /** The spot `s` along the alley, `side` to its right. */
  at(s: number, side: number): P2 {
    const { pts } = this.alley;
    let left = Math.max(0, Math.min(this.alley.length, s));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= l || i === pts.length - 1) {
        const k = l ? Math.min(1, left / l) : 0, ux = l ? (b.x - a.x) / l : 0, uz = l ? (b.z - a.z) / l : 0;
        return { x: a.x + (b.x - a.x) * k - uz * side, z: a.z + (b.z - a.z) * k + ux * side };
      }
      left -= l;
    }
    return pts[0];
  }
}

const WALK = 0.75, DASH = 5.2, R = 0.13;

export class StrayCats {
  cats: Cat[] = [];
  private alleys = new Map<string, Alley[]>();
  private timer = 0;
  private fresh = true;

  constructor(private collision: CollisionWorld, private world: DynamicWorld, private rnd: () => number = Math.random) {}

  addRegion(id: string, alleys: Alley[]): void {
    if (alleys.length) this.alleys.set(id, alleys);
  }
  dropRegion(id: string): void {
    this.alleys.delete(id);
    this.cats = this.cats.filter((c) => c.region !== id);
  }
  reset(): void {
    this.cats = [];
    this.fresh = true;
  }

  private free(p: P2): boolean {
    return !this.collision.blocked(p.x, p.z, R) && !this.collision.wetAt(p.x, p.z);
  }

  /** One more somewhere near, where nobody sees it come, and not two in one spot. */
  private spawn(player: P2): void {
    const { range, apart } = CONFIG.cats, all: Array<[string, Alley]> = [];
    for (const [id, l] of this.alleys) for (const a of l) if (a.pts.some((p) => Math.hypot(p.x - player.x, p.z - player.z) < range)) all.push([id, a]);
    let r = this.rnd() * all.reduce((s, [, a]) => s + a.length, 0);
    const pick = all.find(([, a]) => (r -= a.length) <= 0) ?? all[0];
    if (!pick) return;
    const c = new Cat(pick[1], pick[0], COATS[Math.floor(this.rnd() * COATS.length)], 0.88 + this.rnd() * 0.24, this.rnd), d = Math.hypot(c.x - player.x, c.z - player.z);
    if (d > range || d < 5 || (!this.fresh && !this.world.canVanish(c.x, c.z)) || !this.free(c) || this.cats.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < apart)) return;
    c.y = this.collision.surfaceAt(c.x, c.z);
    this.rest(c);
    this.cats.push(c);
  }

  private rest(c: Cat): void {
    const k = this.rnd();
    c.mood = k < 0.4 ? 'sit' : k < 0.7 ? 'lie' : 'wash';
    c.left = 5 + this.rnd() * (c.mood === 'lie' ? 30 : 14);
  }

  /** What comes too near: where from, and whether it is to be run from. */
  private threat(c: Cat): { x: number; z: number; run: boolean } | null {
    for (const m of this.world.movers) {
      if (Math.abs(m.v) < 0.5 || m.y > 1) continue;
      const b = m.body(), d = Math.hypot(b.x - c.x, b.z - c.z) - b.hl;
      if (d < 2.5 + Math.abs(m.v) * 0.9) return { x: b.x, z: b.z, run: true };
    }
    for (const p of this.world.people) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d > 4) continue;
      const was = this.seen.get(p), v = was && was.dt > 0 ? Math.hypot(p.x - was.x, p.z - was.z) / was.dt : 0;
      if (v > 3.2) return { x: p.x, z: p.z, run: true };
      if (d < 0.75) return { x: p.x, z: p.z, run: v > 2.6 };
    }
    return null;
  }
  /** Where people near a cat were the frame before. */
  private seen = new Map<object, { x: number; z: number; dt: number }>();

  update(dt: number, player: P2): void {
    const { most, range } = CONFIG.cats;
    if ((this.timer -= dt) <= 0 || this.fresh) {
      for (let k = this.fresh ? 40 : 3; k > 0 && this.cats.length < most; k--) this.spawn(player);
      this.timer = 1.5;
      if (this.alleys.size) this.fresh = false;
    }
    if (!this.cats.length) return;
    for (const c of this.cats) this.move(c, dt);
    this.cats = this.cats.filter((c) => Math.hypot(c.x - player.x, c.z - player.z) < range + 25 || !this.world.canVanish(c.x, c.z));
    this.seen.clear();
    for (const p of this.world.people) if (this.cats.some((c) => Math.abs(c.x - p.x) < 6 && Math.abs(c.z - p.z) < 6)) this.seen.set(p, { x: p.x, z: p.z, dt });
  }

  private move(c: Cat, dt: number): void {
    c.left -= dt;
    const t = c.mood === 'run' && c.left > 1 ? null : this.threat(c);
    if (t) {
      // Off along the alley, away from it; at a dead end past it, on the other side.
      const [a, b] = [1, -1].map((d) => { const p = c.at(c.s + d * 2, c.side); return Math.hypot(p.x - t.x, p.z - t.z); });
      c.dir = a >= b ? 1 : -1;
      if (c.dir > 0 ? c.alley.length - c.s < 1.5 : c.s < 1.5) { c.dir = -c.dir as 1 | -1; c.side = -c.side; }
      c.mood = t.run ? 'run' : 'walk';
      c.left = t.run ? 2 + this.rnd() * 1.5 : 1.5 + this.rnd() * 2;
    } else if (c.left <= 0) {
      if (c.mood === 'walk' || c.mood === 'run' || this.rnd() < 0.3) this.rest(c);
      else {
        c.mood = 'walk';
        c.left = 4 + this.rnd() * 10;
        if (this.rnd() < 0.5) c.dir = -c.dir as 1 | -1;
        if (this.rnd() < 0.25) c.side = -c.side;
      }
    }
    const want = c.mood === 'walk' ? WALK : c.mood === 'run' ? DASH : 0;
    c.speed += Math.max(-14 * dt, Math.min(14 * dt, want - c.speed));
    if (c.speed < 0.02) return void (c.speed = 0);
    if ((c.dir > 0 && c.s >= c.alley.length) || (c.dir < 0 && c.s <= 0)) {
      if (c.mood === 'walk') c.dir = -c.dir as 1 | -1;
      else { c.speed = 0; this.rest(c); }
      return;
    }
    const s = c.s + c.dir * c.speed * dt, to = c.at(s + c.dir * 0.35, c.side), dx = to.x - c.x, dz = to.z - c.z, l = Math.hypot(dx, dz) || 1;
    const p = { x: c.x + (dx / l) * c.speed * dt, z: c.z + (dz / l) * c.speed * dt };
    if (!this.free(p)) {
      // Something stands there: past it nearer the middle, else back.
      const mid = [0.5, 0, -0.5, -1].map((k) => k * c.side).find((q) => this.free(c.at(c.s + c.dir * 0.5, q)) && this.free(c.at(c.s, q)));
      if (mid !== undefined && Math.abs(mid) > 0.01) c.side = mid;
      else c.dir = -c.dir as 1 | -1;
      c.speed *= 0.5;
      return;
    }
    c.s = s;
    c.x = p.x;
    c.z = p.z;
    c.y = this.collision.surfaceAt(p.x, p.z);
    const turn = Math.atan2(dx, dz) - c.h;
    c.h += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
  }
}

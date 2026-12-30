// The borders between the five cities. The attendant simply goes across: the
// map of a neighbouring city is fetched as they come near, without asking. Only
// while it is still on its way does the border stop them, on foot and at the
// wheel. Everybody else walks and drives across at any time.
// A shift with a timer has a border of its own: a circle round where it started.

import type { P2 } from '../geo/geometry2d';
import type { CityId } from '../geo/Cities';

/** From this near the border the next city is fetched (m); at the wheel, this many seconds of driving more. */
const NEAR = 60;
const AHEAD = 6;

const ring = (p: P2, r: number): P2[] => Array.from({ length: 12 }, (_, k) => ({ x: p.x + Math.sin((k * Math.PI) / 6) * r, z: p.z + Math.cos((k * Math.PI) / 6) * r }));

export class CityBorder {
  /** Cities whose map is here. */
  private open = new Set<CityId>();
  /** The city to fetch now: close by, and not here yet. */
  near: CityId | null = null;

  /** What the last look round was for. */
  private seen: { x: number; z: number; vx: number; vz: number; key: string } | null = null;

  constructor(readonly at: (p: P2) => CityId | null, public current: CityId | null) {}

  /** Whether the attendant is kept out of this spot for now. */
  readonly bars = (x: number, z: number): boolean => (!!this.zone && this.out({ x, z }) > this.reach) || this.shut(this.at({ x, z }));

  /** The circle to stay in, if any. */
  zone: { x: number; z: number; r: number } | null = null;
  /** As `zone.r`, or more for one who is outside already (let out by a cab, an old save): they can only come nearer. */
  private reach = 0;

  /** Keep the attendant within `r` metres of `at`; null: free to go anywhere. */
  limit(at: P2 | null, r = 0): void {
    this.zone = at && { x: at.x, z: at.z, r };
    this.reach = r;
    this.seen = null;
  }

  private out(p: P2): number {
    return Math.hypot(p.x - this.zone!.x, p.z - this.zone!.z);
  }

  /** Metres left to the edge of the circle, below zero outside it. */
  room(p: P2): number {
    return this.zone ? this.zone.r - this.out(p) : Infinity;
  }

  private shut(c: CityId | null): boolean {
    return c !== null && c !== this.current && !this.open.has(c);
  }

  /** Follow the attendant, moving along v (m/s); true when they have just come into another city. */
  update(p: P2, v: P2 = { x: 0, z: 0 }): boolean {
    if (this.zone) this.reach = Math.max(this.zone.r, this.out(p));
    // Standing still, or hardly a step further: nothing new.
    const was = this.seen, key = `${this.current},${[...this.open]}`;
    if (was && was.key === key && Math.hypot(p.x - was.x, p.z - was.z) < 0.5 && Math.hypot(v.x - was.vx, v.z - was.vz) < 1) return false;
    this.seen = { x: p.x, z: p.z, vx: v.x, vz: v.z, key };
    const here = this.at(p);
    const moved = here !== null && here !== this.current;
    if (moved) {
      if (this.current) this.open.add(this.current);
      this.current = here;
    }
    const ahead = [1, 0.5].map((k) => ({ x: p.x + v.x * AHEAD * k, z: p.z + v.z * AHEAD * k }));
    this.near = [...ring(p, 10), ...ring(p, NEAR), ...ahead].filter((q) => this.room(q) > 0).map((q) => this.at(q)).find((c) => this.shut(c)) ?? null;
    return moved;
  }

  /** The map of that city is here. */
  enter(c: CityId): void {
    this.open.add(c);
  }
}

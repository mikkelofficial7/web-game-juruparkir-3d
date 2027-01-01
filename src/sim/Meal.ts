// The course of eating something, without any picture of it: what the hands are doing, and what the mouth does
// meanwhile. They overlap as they do in life: the hand goes down while the first chews are made, and comes up
// again only when the mouth is empty. world/Eater.ts turns this into joints.

/** How something is eaten. */
export interface Plan {
  /** bite: off something in both hands; spoon: out of a bowl in the left hand; drink: from a bottle or cup in the right. */
  kind: 'bite' | 'spoon' | 'drink';
  /** Mouthfuls, or times it is put to the lips. */
  bites: number;
  /** Chews for a mouthful; for a drink the gulps. */
  chews: number;
  /** How wide the mouth opens, 0..1. */
  wide: number;
}

export type Act = 'take' | 'rest' | 'dip' | 'scoop' | 'raise' | 'in' | 'close' | 'out' | 'sip' | 'lower' | 'finish' | 'over';
const LAST: Record<Act, number> = { take: 1.15, rest: 0.5, dip: 0.6, scoop: 0.45, raise: 0.8, in: 0.26, close: 0.2, out: 0.3, sip: 0, lower: 0.75, finish: 1.15, over: Infinity };
const CHEW = 0.58, SWALLOW = 0.75, GULP = 0.85;

/** What is to be seen at this moment; all but `side` between 0 and 1. */
export interface Bearing {
  /** The arms doing this at all, rather than what they did before. */
  hold: number;
  /** Out to where the food comes from or goes to. */
  reach: number;
  /** At the bowl or the bag in the left hand. */
  dip: number;
  /** Turning the spoon or fork through it. */
  scoop: number;
  /** Just in front of the lips. */
  near: number;
  /** Between them. */
  inside: number;
  /** The glass tipped. */
  tip: number;
  /** The mouth open, for food. */
  open: number;
  /** The teeth in it. */
  squash: number;
  /** The jaw let down in chewing. */
  chew: number;
  /** -1 or 1: the side it is chewed on, easing over. */
  side: number;
  /** Something in the cheek. */
  full: number;
  swallow: number;
  /** The eyes on the food. */
  look: number;
  /** The fingers round it. */
  grip: number;
}

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
/** From rest to rest, as a hand moves: no jolt at either end. */
export const ease = (v: number): number => { const t = clamp(v); return t * t * t * (t * (6 * t - 15) + 10); };
const bump = (v: number): number => Math.sin(Math.PI * clamp(v)) ** 2;

export class Meal {
  act: Act = 'take';
  /** Seconds into it. */
  t = 0;
  /** Mouthfuls taken. */
  eaten = 0;
  /** Seconds since the last one was bitten off; null with an empty mouth. */
  private mouth: number | null = null;
  private chews: number;
  private side = 1;
  private sideNow = 1;
  private pause = 0.5;
  /** The head follows what there is to look at, a little later. */
  private gaze = 0;
  onBite: ((n: number) => void) | null = null;
  onScoop: (() => void) | null = null;
  /** The food is in the hand, or out of it. */
  onTake: (() => void) | null = null;
  onGone: (() => void) | null = null;

  constructor(readonly plan: Plan, private rnd: () => number = Math.random) {
    this.chews = plan.chews;
  }

  get over(): boolean {
    return this.act === 'over';
  }

  private long(a: Act): number {
    if (a === 'sip') return 0.35 + GULP * this.chews + 0.25;
    return a === 'rest' ? this.pause : LAST[a];
  }

  private go(a: Act): void {
    this.act = a;
    this.t = 0;
  }

  /** What is left is put away, from wherever the hand is; a mouthful is still eaten. */
  stop(): void {
    if (this.act === 'finish' || this.act === 'over') return;
    this.stopFrom = this.arms();
    this.go('finish');
  }
  private stopFrom: Bearing | null = null;
  private gone = false;
  private had = false;
  private full = false;

  step(dt: number): void {
    if (this.act === 'over' || dt <= 0) return;
    const { plan } = this;
    this.sideNow += (this.side - this.sideNow) * (1 - Math.exp(-6 * dt));
    if (this.mouth !== null && (this.mouth += dt) >= this.chews * CHEW + SWALLOW) this.mouth = null;
    this.t += dt;
    this.gaze += (this.arms().look - this.gaze) * (1 - Math.exp(-8 * dt));
    if (this.act === 'take' && !this.had && this.t >= LAST.take * 0.5) {
      this.had = true;
      this.onTake?.();
    }
    if (this.act === 'finish' && !this.gone && this.t >= LAST.finish * 0.52) {
      this.gone = true;
      this.onGone?.();
    }
    // At the bottom of the bowl, where it is not seen to come.
    if (this.act === 'scoop' && !this.full && this.t >= LAST.scoop * 0.5) {
      this.full = true;
      this.onScoop?.();
    }
    if (this.act === 'rest' && this.mouth !== null) this.t = Math.min(this.t, 0.01); // not before it is swallowed
    while (this.t >= this.long(this.act) && !this.over) {
      const left = this.t - this.long(this.act);
      switch (this.act as Act) {
        case 'take': this.pause = 0.55; this.go('rest'); break;
        case 'rest':
          if (this.eaten >= plan.bites) { this.stopFrom = null; this.go('finish'); } else this.go(plan.kind === 'spoon' ? 'dip' : 'raise');
          break;
        case 'dip': this.go('scoop'); this.full = false; break;
        case 'scoop': this.go('raise'); break;
        case 'raise': this.go('in'); break;
        case 'in': this.go(plan.kind === 'drink' ? 'sip' : 'close'); break;
        case 'close': this.mouthful(); this.go('out'); break;
        case 'sip': this.eaten++; this.onBite?.(this.eaten); this.go('out'); break;
        case 'out': this.go('lower'); break;
        case 'lower': this.pause = 0.25 + this.rnd() * 0.7; this.go('rest'); break;
        case 'finish': if (!this.gone) this.onGone?.(); this.gone = true; this.go('over'); break;
      }
      this.t = this.over ? 0 : left;
    }
  }

  private mouthful(): void {
    this.eaten++;
    this.mouth = 0;
    this.side = -this.side;
    this.chews = Math.max(2, Math.round(this.plan.chews * (0.85 + this.rnd() * 0.35)));
    this.onBite?.(this.eaten);
  }

  /** Where the hands are, and with them the lips that wait for the food. */
  private arms(): Bearing {
    const b: Bearing = { hold: 1, reach: 0, dip: 0, scoop: 0, near: 0, inside: 0, tip: 0, open: 0, squash: 0, chew: 0, side: 0, full: 0, swallow: 0, look: 0, grip: 1 };
    const k = clamp(this.t / this.long(this.act)), drink = this.plan.kind === 'drink', e = ease(k), fetched = this.plan.kind === 'spoon';
    switch (this.act) {
      case 'take': {
        // Out with an open hand, the fingers close on it, and back with it.
        const go = ease(k / 0.46), back = ease((k - 0.54) / 0.46);
        Object.assign(b, { hold: go, reach: 1 - back, grip: ease((k - 0.34) / 0.18), look: go });
        break;
      }
      case 'rest': b.look = (this.eaten >= this.plan.bites || this.mouth !== null ? 0 : ease(this.t / 0.35)) * 0.9; break;
      case 'dip': Object.assign(b, { dip: e, look: 1 }); b.look = 0.9 + 0.1 * e; break;
      case 'scoop': Object.assign(b, { dip: 1, scoop: bump(k), look: 1 }); break;
      case 'raise': Object.assign(b, { dip: fetched ? 1 - e : 0, near: e, look: fetched ? 1 : 0.9 + 0.1 * e, open: ease((k - 0.5) / 0.5) * (drink ? 0.3 : 1) }); break;
      case 'in': Object.assign(b, { near: 1, inside: e, look: 1 - 0.3 * e, open: 1 }); if (drink) b.open = 0.3; break;
      case 'close': Object.assign(b, { near: 1, inside: 1, look: 0.7, open: 1 - 0.72 * e, squash: e }); break;
      case 'sip': {
        const s = this.t, all = this.long('sip'), g = (s - 0.35) / GULP, last = Math.floor(g) < this.chews && g > 0;
        Object.assign(b, { near: 1, inside: 1, look: 0.7, open: 0.3, tip: ease(s / 0.5) * (1 - ease((s - all + 0.45) / 0.45)), swallow: last ? bump((g % 1) / 0.9) : 0 });
        break;
      }
      case 'out': Object.assign(b, { near: 1, inside: 1 - e, look: 0.7 - 0.5 * e, open: drink ? 0.3 * (1 - e) : 0.28 * (1 - ease(k / 0.6)), squash: drink ? 0 : 1 - ease(k / 0.4) }); break;
      case 'lower': Object.assign(b, { near: 1 - e, look: 0.2 * (1 - e) }); break;
      case 'finish': {
        const from = this.stopFrom, go = ease(k / 0.5), off = ease((k - 0.56) / 0.44);
        if (from) for (const n of ['dip', 'scoop', 'near', 'inside', 'tip', 'open', 'squash', 'look'] as const) b[n] = from[n] * (1 - ease(k / 0.35));
        Object.assign(b, { reach: go, hold: 1 - off, grip: 1 - ease((k - 0.5) / 0.14) });
        b.look = Math.max(b.look, 0.35 * bump(k / 0.9));
        break;
      }
      case 'over': b.hold = b.grip = 0; break;
    }
    return b;
  }

  /** All of it, with the chewing. */
  bearing(): Bearing {
    const b = this.arms(), m = this.mouth;
    b.side = this.sideNow;
    b.look = this.gaze;
    if (m === null) return b;
    const all = this.chews * CHEW, done = m / CHEW, n = Math.floor(done);
    if (m < all) {
      // Down quickly, up slower and pressing; every chew a little different, and smaller as it gets soft.
      const p = done - n, down = p < 0.38 ? ease(p / 0.38) : 1 - ease((p - 0.38) / 0.5), odd = 0.82 + 0.18 * Math.sin(n * 2.4 + this.eaten * 1.7);
      b.chew = down * odd * (1 - 0.4 * (m / all)) * ease(m / 0.25);
      b.full = ease(m / 0.3) * (1 - 0.55 * (m / all));
    } else {
      const s = (m - all) / SWALLOW;
      b.swallow = bump(s);
      b.full = 0.45 * (1 - ease(s / 0.5));
    }
    return b;
  }
}

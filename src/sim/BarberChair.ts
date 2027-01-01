// The barber's chair: its measures, and how somebody gets into it, sits in it and gets out again, joint by
// joint. The attendant and passers-by do it alike; Human puts the figure in these poses, whatever its build.
// The chair stands low to be sat down in. Once the barber is there it goes up, and a footrest slides out
// under the feet; before getting out it is the other way round.
//
// Everything here is in the frame of the chair: z toward its mirror, x to the left of whoever sits in it (m).

import type { P2 } from '../geo/geometry2d';
import type { MartChair } from './Mart';

/** Heights from the floor or, where it says so, from the leather of the seat; `z` as above. */
export const SEAT = {
  low: 0.42, high: 0.57, front: 0.25,
  /** The front of the backrest: how far back at the seat, and how much further for every metre up. */
  back: -0.17, tilt: 0.145, backHigh: 0.55,
  /** Armrests above the seat: how high, how far to the side, and where a hand lies on them. */
  arm: 0.25, side: 0.275, hand: 0.07,
  /** The footrest: how far below the seat, and the middle of it when out and when in. */
  rest: 0.33, out: 0.52, in: 0.1,
};
/** The height of the leather with the chair this far up (0..1). */
export const seatHigh = (lift: number): number => SEAT.low + (SEAT.high - SEAT.low) * lift;

/** How a figure is held in a chair, in metres and radians, seen from where it stands (x to its left, z ahead). */
export interface Poise {
  /** Where each ankle is, how far its sole is above the floor, which way the foot points and its pitch (heel up): left, right. */
  feet: [PoiseFoot, PoiseFoot];
  /** The middle of the chair, and the height of its leather. */
  chair: { z: number; y: number };
  /** 0 standing, 1 with the weight on the seat; how far the hips have gone back over it; and from its edge (0) to the backrest (1). */
  down: number;
  back: number;
  slide: number;
  /** Leaning forward from the hips. */
  lean: number;
  /** Hands on the armrests. */
  hands: number;
  /** Looking: to the left, and down. */
  look: [number, number];
  /** Weight to the left (m). */
  shift: number;
}
export interface PoiseFoot { x: number; z: number; up: number; yaw: number; pitch: number }

/** Where the figure is in a frame: walking at `speed`, or held in `poise`. */
export interface Led extends P2 { h: number; speed: number; poise: Poise | null }

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** From 0 at `a` to 1 at `b`, without a jolt at either end. */
const ease = (t: number, a: number, b: number): number => { const k = clamp((t - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Where one stands before sitting down, in front of the seat; and a step further off, clear of it. */
const STAND = 0.345, CLEAR = 0.47;
const HALF = 0.1; // between the middle and each foot

/** From the frame of the chair to the room. */
const room = (c: MartChair, x: number, z: number): P2 => ({ x: c.x + Math.cos(c.h) * x + Math.sin(c.h) * z, z: c.z - Math.sin(c.h) * x + Math.cos(c.h) * z });
/** On which side of the chair one comes to it and leaves it: 1 on the left of whoever sits in it. */
const sideOf = (c: MartChair): 1 | -1 => ((c.beside.x - c.x) * Math.cos(c.h) - (c.beside.z - c.z) * Math.sin(c.h) > 0 ? 1 : -1);

/** From beside the chair round its armrest to in front of it. */
function round(c: MartChair): P2[] {
  const s = sideOf(c), a = (c.beside.x - c.x) * Math.cos(c.h) - (c.beside.z - c.z) * Math.sin(c.h), out: P2[] = [];
  for (let i = 1; i <= 12; i++) {
    const k = i / 12, l = 1 - k;
    out.push(room(c, l * l * a + 2 * l * k * s * 0.62, 2 * l * k * 0.52 + k * k * CLEAR));
  }
  return out;
}

/** Walking along a line of points, slowing down toward its end, turned the way it goes. */
export class Stroll {
  private i = 0;
  private v = 0;
  private w = 0;
  private x: number;
  private z: number;
  private h: number;
  constructor(from: P2 & { h: number }, private way: readonly P2[], private pace: number, private end?: number) {
    [this.x, this.z, this.h] = [from.x, from.z, from.h];
  }
  /** Seconds since the last point was reached. */
  private stood = 0;
  step(dt: number): { x: number; z: number; h: number; speed: number; over: boolean } {
    let left = 0;
    for (let i = this.i, p: P2 = { x: this.x, z: this.z }; i < this.way.length; p = this.way[i++]) left += Math.hypot(this.way[i].x - p.x, this.way[i].z - p.z);
    const next = this.way[this.i], want = next ? Math.atan2(next.x - this.x, next.z - this.z) : this.end ?? this.h, off = wrap(want - this.h);
    // Nobody whips round: the turn has to get going, and eases out.
    const spin = Math.max(-3.4, Math.min(3.4, off * 7));
    this.w += Math.max(-22 * dt, Math.min(22 * dt, spin - this.w));
    this.h += this.w * dt;
    const top = next ? Math.min(this.pace, Math.sqrt(2 * 1.3 * left) + 0.12) * Math.max(0, Math.cos(Math.min(Math.abs(off), 1.57))) : 0;
    this.v += Math.max(-3.5 * dt, Math.min(2 * dt, top - this.v));
    for (let go = this.v * dt; go > 0 && this.i < this.way.length;) {
      const p = this.way[this.i], d = Math.hypot(p.x - this.x, p.z - this.z), k = d > go ? go / d : 1;
      this.x += (p.x - this.x) * k;
      this.z += (p.z - this.z) * k;
      go -= d;
      if (k === 1) this.i++;
    }
    const there = this.i >= this.way.length;
    if (there) this.stood += dt;
    return { x: this.x, z: this.z, h: this.h, speed: there ? 0 : this.v, over: there && this.stood > 0.25 && Math.abs(off) < 0.06 };
  }
}

interface Stance { x: number; z: number; a: number; up: number }
/** A foot of somebody standing at `z` on the middle line, turned by `a`: 1 the left one. */
const stance = (side: 1 | -1, z: number, a: number): Stance => ({ x: side * HALF * Math.cos(a), z: z - side * HALF * Math.sin(a), a, up: 0 });
/** A foot on its way from one stance to another, off the floor in between. */
function stride(a: Stance, b: Stance, t: number, t0: number, t1: number): Stance {
  const k = ease(t, t0, t1);
  return { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), a: mix(a.a, b.a, k), up: Math.max(a.up, 0.05 * Math.sin(Math.PI * clamp((t - t0) / (t1 - t0)))) };
}

/** Seconds of each part (see `sitting` and `rising`). */
export const PARTS = { stepIn: 1.9, lower: 1.5, settle: 0.8, up: 1.35, show: 0.8, down: 1.3, forward: 0.55, rise: 1.5, stepOut: 1.3, patience: 9 };
const LOWER = PARTS.stepIn - 0.15, LOW = LOWER + PARTS.lower, SAT = LOW + PARTS.settle - 0.05;

/** A frame from where both feet are: the body stands between them, turned as they are. */
function frame(c: MartChair, feet: [Stance, Stance], p: Omit<Poise, 'feet' | 'chair'>): Led {
  const [l, r] = feet, x = (l.x + r.x) / 2, z = (l.z + r.z) / 2, a = (l.a + r.a) / 2, at = room(c, x, z), cos = Math.cos(a), sin = Math.sin(a);
  const seen = (f: Stance): PoiseFoot => ({ x: (f.x - x) * cos - (f.z - z) * sin, z: (f.x - x) * sin + (f.z - z) * cos, up: f.up, yaw: f.a - a, pitch: 0 });
  return { ...at, h: c.h + a, speed: 0, poise: { ...p, feet: [seen(l), seen(r)], chair: { z: -z, y: seatHigh(c.lift ?? 0) } } };
}

/** From standing in front of the chair, as one came to it, to sitting back in it while it is low: after `t` seconds. */
function sitting(c: MartChair, t: number): Led {
  const s = sideOf(c), from = (-s * Math.PI) / 2;
  /** The foot on the side of the turn goes first. */
  const foot = (side: 1 | -1): Stance => {
    const lead = side === s, [a, b] = lead ? [0.1, 0.62] : [0.5, 1.05], [d, e] = lead ? [1.05, 1.42] : [1.38, 1.75];
    const turned = stride(stance(side, CLEAR, from), stance(side, CLEAR, 0), t, a, b);
    return t < d ? turned : stride(stance(side, CLEAR, 0), stance(side, STAND, 0), t, d, e);
  };
  const k = (t - LOWER) / PARTS.lower, slide = ease(t, LOW - 0.05, SAT);
  const stepping = Math.sin(Math.PI * clamp((t - 0.1) / 0.95)) - 0.7 * Math.sin(Math.PI * clamp((t - 1.05) / 0.7));
  return frame(c, [foot(1), foot(-1)], {
    down: ease(k, 0.06, 1), back: ease(k, 0, 0.88), slide,
    lean: mix(0.72 * Math.sin(Math.PI * clamp(k * 0.86)) + 0.06 * ease(t, 1, 1.6) * (1 - clamp(k)), -SEAT.tilt, slide),
    hands: ease(t, LOWER + 0.1, LOWER + 0.75),
    // A glance at the chair, over the shoulder; then ahead.
    look: [s * 0.55 * ease(t, 0.5, 1) * (1 - ease(t, LOWER, LOWER + 0.6)), 0.3 * ease(t, 0, 0.5) * (1 - ease(t, LOWER + 0.5, LOW))],
    shift: -s * 0.025 * stepping,
  });
}

/** Sitting back with the chair `lift` of the way up, both feet following it from the floor to the footrest. */
function sat(c: MartChair, lift: number, feet: [number, number]): Led {
  const high = seatHigh(1) - SEAT.rest;
  const foot = (side: 1 | -1, k: number): Stance => {
    // Lifted a little clear of it first, while it slides in or out below them.
    const over = Math.sin(Math.PI * k) * 0.045;
    return { ...stance(side, mix(STAND, SEAT.out - 0.06, ease(k, 0.05, 0.75)), 0), up: mix(0, high, ease(k, 0, 0.8)) + over };
  };
  c.lift = lift;
  const at = frame(c, [foot(1, feet[0]), foot(-1, feet[1])], { down: 1, back: 1, slide: 1, lean: -SEAT.tilt, hands: 1, look: [0, 0], shift: 0 });
  return at;
}

/** From sitting back in the low chair, with the feet on the floor, to standing beside its corner, turned away: after `t` seconds. */
function rising(c: MartChair, t: number): Led {
  const s = sideOf(c), to = (s * Math.PI) / 2, up = PARTS.forward, stood = up + PARTS.rise, k = (t - up) / PARTS.rise;
  const foot = (side: 1 | -1): Stance => {
    const lead = side === s, [a, b] = lead ? [stood + 0.1, stood + 0.65] : [stood + 0.55, stood + 1.15];
    return stride(stance(side, STAND, 0), stance(side, CLEAR, to), t, a, b);
  };
  const forward = ease(t, 0, up), over = ease(t, up * 0.45, up + PARTS.rise * 0.28);
  return frame(c, [foot(1), foot(-1)], {
    // The nose goes over the toes before the seat lets go.
    down: 1 - ease(k, 0.16, 0.95), back: 1 - ease(k, 0.06, 0.9), slide: 1 - forward,
    lean: mix(-SEAT.tilt, 0.78, over) * (1 - ease(k, 0.3, 1)),
    hands: 1 - ease(k, 0.42, 0.72), look: [s * 0.4 * ease(t, stood - 0.3, stood + 0.3) * (1 - ease(t, stood + 0.6, stood + 1.1)), 0.2 * over * (1 - ease(k, 0.5, 1))],
    shift: -s * 0.025 * Math.sin(Math.PI * clamp((t - stood - 0.1) / 1)),
  });
}

/** One after another: there, down, up; quite still until told to leave; down, up, and away. */
export class ChairSit {
  private t = 0;
  private part: 'come' | 'sit' | 'wait' | 'up' | 'seated' | 'show' | 'down' | 'rise' | 'go' | 'over' = 'come';
  private walk: Stroll;
  private at: Led;

  /** `way`: from where they are to beside the chair. `ready`: the barber is there; waited for in the seat, but not for ever. */
  constructor(private c: MartChair, from: P2 & { h: number }, way: readonly P2[], private ready: () => boolean = () => true, pace = 1.35) {
    this.walk = new Stroll(from, [...way, ...round(c)], pace, c.h - (sideOf(c) * Math.PI) / 2);
    this.at = { ...from, speed: 0, poise: null };
    c.lift = c.rest = 0;
  }

  /** Beside the chair or in it. */
  get close(): boolean { return this.part !== 'come' || Math.hypot(this.at.x - this.c.x, this.at.z - this.c.z) < 1; }
  /** Sitting back in it, all quiet: the time for a haircut. */
  get seated(): boolean { return this.part === 'seated'; }
  /** Standing beside it again. */
  get over(): boolean { return this.part === 'over'; }

  /** To get up; `show` for a moment first what was done. Once they are seated, and once only. */
  leave(show = true): void {
    if (this.part === 'seated') this.to(show ? 'show' : 'down');
  }

  private to(part: ChairSit['part']): void {
    this.part = part;
    this.t = 0;
  }

  step(dt: number): Led {
    const { c } = this;
    this.t += dt;
    const { t } = this;
    switch (this.part) {
      case 'come': case 'go': {
        const w = this.walk.step(dt);
        if (w.over) this.to(this.part === 'come' ? 'sit' : 'over');
        return (this.at = { x: w.x, z: w.z, h: w.h, speed: w.speed, poise: null });
      }
      case 'sit':
        if (t >= SAT) this.to('wait');
        return (this.at = sitting(c, Math.min(t, SAT)));
      case 'wait':
        if (this.ready() || t > PARTS.patience) this.to('up');
        return (this.at = sitting(c, SAT));
      case 'up': {
        const k = t / PARTS.up;
        c.rest = ease(k, 0.5, 0.82);
        if (k >= 1) this.to('seated');
        return (this.at = sat(c, ease(k, 0, 0.85), [clamp(k / 0.92), clamp((k - 0.08) / 0.92)]));
      }
      case 'seated': case 'show':
        c.rest = 1;
        if (this.part === 'show' && t > PARTS.show) this.to('down');
        return (this.at = sat(c, 1, [1, 1]));
      case 'down': {
        const k = t / PARTS.down;
        c.rest = 1 - ease(k, 0.16, 0.46);
        if (k >= 1) this.to('rise');
        return (this.at = sat(c, 1 - ease(k, 0.15, 1), [1 - clamp(k / 0.95), 1 - clamp((k - 0.05) / 0.95)]));
      }
      case 'rise':
        if (t >= PARTS.forward + PARTS.rise + PARTS.stepOut) {
          this.to('go');
          this.walk = new Stroll(this.at, [...round(c).reverse().slice(1), c.beside], 0.9, c.out);
        }
        return (this.at = rising(c, t));
      case 'over':
        return this.at;
    }
  }
}

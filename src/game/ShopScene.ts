// The short scenes in a shop, in which the attendant is led instead of steered: out of the
// fitting room in new clothes, into the barber's chair, and out of it again with a new haircut.

import type { P2 } from '../geo/geometry2d';
import { ChairSit, type Led } from '../sim/BarberChair';
import type { MartBooth, MartChair } from '../sim/Mart';

export interface ShopScene {
  /** What the camera looks at, from which side (as `CameraController.azimuth`) and how far off. */
  readonly focus: P2;
  readonly azimuth: number;
  readonly distance: number;
  /** The camera stands still and looks on; until then it follows them. */
  readonly staged: boolean;
  /** Where the attendant is left standing: also where a saved game puts them meanwhile. */
  readonly end: P2 & { h: number };
  /** One frame further; null when it is over. */
  step(dt: number): Led | null;
  /** To its end at once, where that can be done. */
  skip(): void;
}

const ease = (k: number): number => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const turn = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const heading = (a: P2, b: P2): number => Math.atan2(b.x - a.x, b.z - a.z);

/** Seconds: behind the curtain, drawing it aside, walking out, and showing the clothes. */
export const FITTING = { behind: 0.8, curtain: 0.45, walk: 1, show: 1.5, patience: 4 };

/** Out of the fitting room. `ready`: the new clothes are on (their model may still be loading); the curtain waits for it, but not for ever. */
export function leaveBooth(b: MartBooth, ready: () => boolean): ShopScene {
  const T = FITTING;
  let t = 0, waited = 0, over = false;
  const way = heading(b, b.out), far = Math.hypot(b.out.x - b.x, b.out.z - b.z);
  return {
    focus: b.out, azimuth: b.h, distance: 2.7, staged: true, end: { ...b.out, h: b.h },
    skip: () => void (over = true),
    step(dt) {
      if (over || t >= T.behind + T.curtain + T.walk + T.show) {
        b.open = 0;
        return null;
      }
      waited += dt;
      if (t < T.behind || ready() || waited > T.patience) t += dt;
      if (t >= T.behind && !ready() && waited <= T.patience) t = T.behind;
      const s = t - T.behind - T.curtain, k = ease(s / T.walk), after = s - T.walk;
      b.open = ease((t - T.behind) / T.curtain) * (1 - ease(after / 0.6));
      // Half a turn to either side, to look at it all.
      const look = after > 0 ? Math.sin(ease(after / T.show) * Math.PI * 2) * 0.9 : 0;
      const walking = s > 0 && after < 0;
      return {
        x: b.x + (b.out.x - b.x) * k, z: b.z + (b.out.z - b.z) * k,
        h: turn(turn(b.h, way, Math.sin(Math.PI * k)), b.h + look, after > 0 ? 1 : 0),
        speed: walking ? (far / T.walk) * 1.5 * Math.sin(Math.PI * (s / T.walk)) : 0, poise: null,
      };
    },
  };
}

/** In a barber's chair: there and into it, and, once told to, out of it again (`sim/BarberChair`). Nothing cuts it short. */
export interface ChairScene { readonly down: ShopScene; readonly up: ShopScene; readonly sit: ChairSit }

/** `way`: from `from` to beside the chair. `ready`: the barber is there, who comes from the door. */
export function inChair(c: MartChair, from: P2 & { h: number }, way: readonly P2[], ready: () => boolean = () => true): ChairScene {
  const sit = new ChairSit(c, from, way, ready);
  let at: P2 = from;
  const scene = (over: () => boolean): ShopScene => ({
    // Followed on the way there; then seen from the side of the door, a little from the front.
    get focus() { return sit.close ? c : at; },
    get staged() { return sit.close; },
    azimuth: turn(c.out, c.h, 0.28), distance: 2.9, end: { ...c.beside, h: c.out },
    skip: () => undefined,
    step: (dt) => (over() ? null : (at = sit.step(dt)) as Led),
  });
  return { sit, down: scene(() => sit.seated), up: scene(() => sit.over) };
}

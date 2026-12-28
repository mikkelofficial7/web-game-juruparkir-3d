// Lines for street carts, planned once: a cart follows its line and is never
// steered on the way, so it cannot swing, slide or be pushed back.

import type { P2 } from '../geo/geometry2d';
import { dist, polylineLength } from '../geo/geometry2d';
import { finish as whole, type Steps } from '../app/steps';
import type { CollisionWorld } from './CollisionWorld';

/** Distance between the points of a line (m). */
export const STEP = 0.5;
/** From the vendor at the handles to the middle of the cart. */
export const REACH = 1.32;
/** Room the cart needs either side of its line. */
const ROOM = 0.54;
const SIDE = 0.25; // sideways steps tried round an obstacle
const SIDES = 7;

type Closed = (p: P2) => boolean;

/** The same line with a point every STEP metres. */
export function resample(w: P2[]): P2[] {
  const out: P2[] = [{ ...w[0] }];
  let need = STEP;
  for (let i = 1; i < w.length; i++) {
    const a = w[i - 1], b = w[i], l = dist(a, b);
    let at = need;
    for (; at <= l; at += STEP) out.push({ x: a.x + ((b.x - a.x) * at) / l, z: a.z + ((b.z - a.z) * at) / l });
    need = at - l;
  }
  return out;
}

/** Round the corners off between two points, as far as the room allows. */
export function smooth(w: P2[], collision: CollisionWorld, from = 1, to = w.length - 2, rounds = 60): void {
  whole(smoothing(w, collision, from, to, rounds));
}

function* smoothing(w: P2[], collision: CollisionWorld, from = 1, to = w.length - 2, rounds = 60): Steps {
  for (let k = 0; k < rounds; k++) {
    for (let i = Math.max(1, from); i <= Math.min(w.length - 2, to); i++) {
      const q = { x: (w[i - 1].x + w[i].x * 2 + w[i + 1].x) / 4, z: (w[i - 1].z + w[i].z * 2 + w[i + 1].z) / 4 };
      if (Math.abs(q.x - w[i].x) + Math.abs(q.z - w[i].z) > 1e-4 && !collision.blocked(q.x, q.z, 0.5)) w[i] = q;
    }
    yield;
  }
}

/** Where a line is `s` metres along. */
export function pointAt(w: P2[], s: number): P2 {
  const k = Math.max(0, Math.min(w.length - 1.0001, s / STEP));
  const i = Math.floor(k), t = k - i;
  return { x: w[i].x + (w[i + 1].x - w[i].x) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t };
}

export const lengthOf = (w: P2[]): number => (w.length - 1) * STEP;

/** Straight from a to b with room for the cart. */
export function clearFor(a: P2, b: P2, collision: CollisionWorld, closed: Closed): boolean {
  const n = Math.max(1, Math.ceil(dist(a, b) / STEP));
  for (let i = 0; i <= n; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n };
    if (closed(p) || collision.blocked(p.x, p.z, ROOM)) return false;
  }
  return true;
}

/**
 * Turning the cart on the spot while its vendor walks round it, from one side
 * of the cart to the other. Returns the way round with room (1 or -1), or 0.
 */
export function turnSide(cart: P2, from: P2, collision: CollisionWorld): 1 | -1 | 0 {
  if (collision.blocked(cart.x, cart.z, 0.9)) return 0;
  const a = Math.atan2(from.x - cart.x, from.z - cart.z);
  for (const s of [1, -1] as const) {
    let ok = true;
    for (let t = 0; t <= Math.PI + 0.01 && ok; t += Math.PI / 8) ok = !collision.blocked(cart.x + Math.sin(a + s * t) * REACH, cart.z + Math.cos(a + s * t) * REACH, 0.26);
    if (ok) return s;
  }
  return 0;
}

/** Cut a line back until its end has room to turn round. */
function trimEnd(w: P2[], collision: CollisionWorld): P2[] {
  for (let n = w.length; (n - 1) * STEP >= 18; n--) {
    const l = (n - 1) * STEP;
    if (turnSide(pointAt(w, l - REACH), pointAt(w, l - REACH * 2), collision)) return w.slice(0, n);
  }
  return [];
}

/**
 * The lines a cart can take along a pavement. Everything solid is passed with
 * room to spare, moving over well before it; where there is no room the line
 * ends. The cheapest set of sideways shifts over the whole length wins.
 */
export const cartLines = (raw: P2[], collision: CollisionWorld, closed: Closed): P2[][] => whole(cartPlan(raw, collision, closed));

/** The same a few metres at a time. */
export function* cartPlan(raw: P2[], collision: CollisionWorld, closed: Closed): Steps<P2[][]> {
  if (polylineLength(raw) < 18) return [];
  const line = resample(raw);
  const n = line.length;
  const shut = line.map((p) => closed(p) || collision.blocked(p.x, p.z, ROOM));
  const near = new Uint8Array(n);
  shut.forEach((s, i) => s && near.fill(1, Math.max(0, i - 12), Math.min(n, i + 13)));
  const shifted = (i: number, o: number): P2 => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = dist(a, b) || 1;
    return { x: line[i].x + ((b.z - a.z) / l) * o, z: line[i].z - ((b.x - a.x) / l) * o };
  };
  const W = SIDES * 2 + 1;
  const runs: P2[][] = [];
  let cost: number[] | null = null;
  let back: Int8Array[] = [];
  let start = 0;
  const finish = (end: number) => {
    if (cost) {
      let j = cost.indexOf(Math.min(...cost));
      const run: P2[] = [];
      for (let i = end; i >= start; i--) {
        run.push(shifted(i, (j - SIDES) * SIDE));
        j = back[i - start][j];
      }
      runs.push(run.reverse());
    }
    cost = null;
    back = [];
  };
  for (let i = 0; i < n; i++) {
    if (i % 40 === 39) yield;
    const next = new Array<number>(W).fill(Infinity);
    const from = new Int8Array(W);
    for (let j = 0; j < W; j++) {
      const o = (j - SIDES) * SIDE;
      if (!near[i] ? j !== SIDES : j === SIDES && shut[i]) continue;
      let best = cost ? Infinity : 0;
      if (cost) for (let k = Math.max(0, j - 1); k <= Math.min(W - 1, j + 1); k++) {
        const c = cost[k] + (k === j ? 0 : 0.35);
        if (c < best) [best, from[j]] = [c, k];
      }
      if (best === Infinity) continue;
      if (j !== SIDES) {
        const q = shifted(i, o);
        if (closed(q) || collision.blocked(q.x, q.z, ROOM)) continue;
      }
      next[j] = best + Math.abs(o) * 0.3;
    }
    if (next.every((c) => c === Infinity)) {
      finish(i - 1);
      continue;
    }
    if (!cost) start = i;
    cost = next;
    back.push(from);
  }
  finish(n - 1);
  const out: P2[][] = [];
  for (const run of runs) {
    if (run.length < 2 || polylineLength(run) < 18) continue;
    yield* smoothing(run, collision);
    let w = trimEnd(resample(run), collision);
    if (w.length) w = trimEnd(w.reverse(), collision);
    if (w.length) out.push(w);
  }
  return out;
}

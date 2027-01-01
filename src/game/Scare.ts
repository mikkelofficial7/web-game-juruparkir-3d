// A horn right behind you: people start, hands up, look round and get out of
// the way of whoever sounded it. Used by everyone on foot (PedestrianManager,
// StallStops, AreaParking); carts and stall sellers have their own way of it.

import { dist, yOf, type P2 } from '../geo/geometry2d';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { sameLevel } from '../sim/Decks';
import type { DynamicWorld, Mover } from '../sim/Mover';
import { circleVsObb } from '../sim/obb';
import { CONFIG } from './GameConfig';
import type { Person } from './PedestrianManager';

/** The stretch in front of a vehicle that sounds its horn. */
export interface Lane extends P2 {
  by: Mover;
  /** The way it points. */
  fx: number;
  fz: number;
  /** Half the width to be out of. */
  half: number;
  /** From its middle: how far back and ahead it is heard as meant for you. */
  back: number;
  reach: number;
  /** No horn but the vehicle itself, about to run them down: only those in its way, and faster. */
  urgent?: true;
}

/** On the way out: a moment of fright, then a run to the side. */
export interface Flight {
  lane: Lane;
  wait: number;
  left: number;
  to: P2;
  /** Clear of it: seconds left of letting the vehicle by. */
  stay: number | null;
  /** Run over instead: seconds since they were knocked off their feet. */
  down?: number;
}

/** Off their feet for `t` seconds, as Human.floor has it: 0 to 1 going over, 1 lying, 1 to 2 getting up. */
export function floorStage(t: number): number {
  const { fall, lie, rise } = CONFIG.knock;
  return t < fall ? t / fall : 1 + Math.min(1, Math.max(0, (t - fall - lie) / rise));
}

/** Hit by a vehicle at speed: over backwards, away from it; they lie there for a moment and get up by themselves (see flee). */
export function knockOver(p: Person, by: Mover): void {
  if (p.scare?.down !== undefined || p.vendor || p.sitAt !== null || p.dead) return;
  const b = by.body();
  p.scare = { lane: laneOf(by), wait: 0, left: 0, to: { x: p.x, z: p.z }, stay: null, down: 0 };
  p.dodge = null;
  p.startled = CONFIG.knock.fall;
  p.speed = 0;
  p.faceTo = { x: b.x, z: b.z };
}

export function laneOf(m: Mover): Lane {
  const b = m.body(), v = Math.abs(m.v), s = m.v < -0.3 ? -1 : 1; // reversing: what lies behind
  const reach = b.hl + (m.def.pedal ? Math.min(14, 6 + v * 1.5) : Math.min(30, 10 + v * 2.2));
  return { by: m, x: b.x, z: b.z, fx: Math.sin(b.h) * s, fz: Math.cos(b.h) * s, half: b.hw + 0.9, back: b.hl + 2, reach };
}

/**
 * About to run into whoever is there: the stretch a metre in front of a moving
 * vehicle, and at speed as far as it gets in under a second, or a jump would come too late.
 */
export function pathOf(m: Mover): Lane | null {
  const v = Math.abs(m.v);
  if (v < 0.6) return null;
  return { ...laneOf(m), reach: m.body().hl + Math.max(1, v * 0.85), urgent: true };
}

/** Metres ahead of the vehicle's middle, and to its left (+) or right (-). */
export function inLane(l: Lane, p: P2): { ahead: number; side: number; inWay: boolean; heard: boolean } {
  const dx = p.x - l.x, dz = p.z - l.z;
  const ahead = dx * l.fx + dz * l.fz, side = dx * l.fz - dz * l.fx, inWay = ahead > 0 && ahead < l.reach && Math.abs(side) < l.half;
  return {
    ahead, side, inWay,
    heard: l.urgent ? inWay : ahead > -l.back && ahead < l.reach && Math.abs(side) < l.half + 3,
  };
}

/** A step to the side out of the lane, the nearer side first; null where there is no room on either. */
export function wayOut(l: Lane, p: P2 & { y?: number }, collision: CollisionWorld, world: DynamicWorld): P2 | null {
  const { side } = inLane(l, p), first = side >= 0 ? 1 : -1;
  for (const s of [first, -first]) {
    const far = l.half + 0.7 - side * s;
    const at = (k: number) => ({ x: p.x + l.fz * s * k, z: p.z - l.fx * s * k });
    let clear = true;
    for (let k = 0.5; clear && k < far + 0.4; k += 0.5) {
      const q = at(Math.min(k, far));
      clear = !collision.blocked(q.x, q.z, 0.25, p.y) && !world.near(p).some((m) => m !== l.by && dist(m.axle, q) < 14 && circleVsObb(q.x, q.z, 0.4, m.body()));
    }
    if (clear) return at(far);
  }
  return null;
}

/** Whether someone there hears it as meant for them: no wall in between. */
export const hears = (l: Lane, p: P2 & { y?: number }, collision: CollisionWorld): boolean =>
  sameLevel(l.by, p) && inLane(l, p).heard && collision.raycast({ x: l.x, y: 1.4 + l.by.y, z: l.z }, { x: p.x, y: 1.4 + yOf(p), z: p.z }) >= 1;

/** Someone on foot hears the horn: a start for those beside it, and a run for those in the way. */
export function scare(p: Person, l: Lane, collision: CollisionWorld, world: DynamicWorld, rnd: () => number): void {
  // Already out of an earlier way, and it comes at them again: off once more.
  if (p.scare?.down !== undefined) return;
  if (l.urgent && p.scare && p.scare.stay !== null && inLane(l, p).inWay) p.scare = null;
  // Running from a horn: faster now.
  if (l.urgent && p.scare && !p.scare.lane.urgent) p.scare = null;
  if (!p.visible || p.scare || !hears(l, p, collision)) return;
  p.dodge = null;
  const to = p.sitAt === null && inLane(l, p).inWay ? wayOut(l, p, collision, world) : null;
  const wait = l.urgent ? 0.06 + rnd() * 0.06 : 0.25 + rnd() * 0.25;
  p.faceTo = { x: l.x, z: l.z };
  p.startled = to ? wait + 0.45 : 1.1;
  if (to) p.scare = { lane: l, wait, left: 2.6, to, stay: null };
}

/** Ways to turn when the straight one is blocked (radians). */
const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.25, -1.25, 1.75, -1.75, 2.4, -2.4];
/** One step of running for it, away from `from`, round whatever stands in the way. */
export function runOff(p: Person, from: P2, dt: number, collision: CollisionWorld, world: DynamicWorld, speed = 4.6): void {
  const away = Math.atan2(p.x - from.x, p.z - from.z);
  // On the way they are going as far as it leads off: no zigzag.
  const ahead = Math.cos(p.h - away) > 0.2 ? p.h * 0.7 + (p.h + Math.atan2(Math.sin(away - p.h), Math.cos(away - p.h))) * 0.3 : away;
  const open = (h: number) => [0.7, 1.5, 2.6].every((d) => {
    const x = p.x + Math.sin(h) * d, z = p.z + Math.cos(h) * d;
    return !collision.blocked(x, z, 0.32, p.y) && (p.y > 0.6 ? collision.decks.heightAt(x, z, p.y) !== null : !collision.seaAt(x, z) && !collision.depthAt(x, z)) && !world.near(p).some((m) => dist(m.axle, { x, z }) < 14 && !!circleVsObb(x, z, 0.45, m.body()));
  });
  const turn = TURNS.find((t) => open(ahead + t));
  p.turnTo(ahead + (turn ?? Math.PI), dt, 70);
  p.speed += Math.max(-14 * dt, Math.min(10 * dt, speed - p.speed));
  const q = { x: p.x + Math.sin(p.h) * p.speed * dt, z: p.z + Math.cos(p.h) * p.speed * dt };
  for (const m of world.near(p)) {
    if (dist(m.axle, q) > 14) continue;
    const push = circleVsObb(q.x, q.z, p.r, m.body());
    if (push) [q.x, q.z] = [q.x + push.x, q.z + push.z];
  }
  collision.resolve(q, p.r - 0.05, p.y, p.y, p);
  p.x = q.x;
  p.z = q.z;
  p.stand(collision);
}

/** One step of getting out of the way; false when there is none (any more). */
export function flee(p: Person, dt: number, collision: CollisionWorld, world: DynamicWorld): boolean {
  const s = p.scare;
  if (!s) return false;
  if (s.down !== undefined) {
    const { fall, lie, rise } = CONFIG.knock;
    s.down += dt;
    p.speed = 0;
    if (s.down < fall) p.h += Math.atan2(Math.sin(Math.atan2(s.lane.x - p.x, s.lane.z - p.z) - p.h), Math.cos(Math.atan2(s.lane.x - p.x, s.lane.z - p.z) - p.h)) * Math.min(1, dt * 14);
    if (s.down >= fall + lie + rise) p.scare = null;
    return true;
  }
  if (s.wait > 0) {
    s.wait -= dt;
    p.turnTo(Math.atan2(s.lane.x - p.x, s.lane.z - p.z), dt, 30);
    p.speed = Math.max(0, p.speed - 9 * dt);
    return true;
  }
  const by = s.lane.by;
  if (s.stay !== null) {
    // Stand there, eyes on it, until it is past.
    s.stay -= dt;
    p.speed = 0;
    p.turnTo(Math.atan2(by.axle.x - p.x, by.axle.z - p.z), dt, 20);
    if (s.stay <= 0 || inLane(laneOf(by), p).ahead < 0) p.scare = null;
    return true;
  }
  s.left -= dt;
  const dx = s.to.x - p.x, dz = s.to.z - p.z, d = Math.hypot(dx, dz);
  if (d < 0.2 || s.left <= 0) {
    s.stay = 4;
    p.startled = 0.7;
    p.faceTo = { x: by.axle.x, z: by.axle.z };
    p.speed = 0;
    return true;
  }
  p.turnTo(Math.atan2(dx, dz), dt, 60);
  p.speed += s.lane.urgent ? Math.min(26 * dt, 5.4 - p.speed) : Math.min(9 * dt, 3.2 - p.speed);
  const step = Math.min(d, p.speed * dt), q = { x: p.x + (dx / d) * step, z: p.z + (dz / d) * step };
  for (const m of world.near(p)) {
    if (dist(m.axle, q) > 14) continue;
    const push = circleVsObb(q.x, q.z, p.r, m.body());
    if (push) [q.x, q.z] = [q.x + push.x, q.z + push.z];
  }
  collision.resolve(q, p.r - 0.05, p.y, p.y, p);
  p.x = q.x;
  p.z = q.z;
  p.stand(collision);
  return true;
}

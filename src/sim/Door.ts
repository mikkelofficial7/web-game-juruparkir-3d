// The doors of the shops one can walk into (sim/Mart): shut until somebody opens them.
// For the people of the city they open by themselves, for the attendant with P from
// outside and by themselves from inside. No vehicle ever passes one.

import type { P2 } from '../geo/geometry2d';
import { obbOverlap, type OBB } from './obb';

export interface ShopDoor {
  /** From jamb to jamb, on the outer face of the front; (nx, nz) points out. */
  a: P2;
  b: P2;
  nx: number;
  nz: number;
  floor: number;
  high: number;
  /** 0 shut, 1 wide open; and how much longer it is held open (s). */
  open: number;
  hold: number;
  /** Nobody gets in. */
  locked?: boolean;
}

/** From this far in front of the door the attendant can open it (m). */
export const DOOR_REACH = 1.7;
/** Opened by the attendant it stays open this long (s), and as long as somebody is in it. */
const HOLD = 4;
/** One passes once it is this far open. */
const PASS = 0.55;

export const shopDoor = (a: P2, b: P2, n: { nx: number; nz: number }, floor: number, high: number): ShopDoor => ({ a, b, nx: n.nx, nz: n.nz, floor, high, open: 0, hold: 0 });
export const isShut = (d: ShopDoor): boolean => d.open < PASS;

/** How far along the front from the middle of the door (-), and how far out in front of it. */
export function toDoor(d: ShopDoor, p: P2): { side: number; out: number; half: number } {
  const mx = (d.a.x + d.b.x) / 2, mz = (d.a.z + d.b.z) / 2, half = Math.hypot(d.b.x - d.a.x, d.b.z - d.a.z) / 2;
  return { side: Math.abs((p.x - mx) * d.nz - (p.z - mz) * d.nx), out: (p.x - mx) * d.nx + (p.z - mz) * d.nz, half };
}

export type DoorState = 'open' | 'shut' | 'locked' | 'blocked';

/** What the attendant standing at `p` finds at this door; null when it is out of reach, or they are inside. */
export function doorFor(d: ShopDoor, p: P2, things: readonly OBB[]): DoorState | null {
  const { side, out, half } = toDoor(d, p);
  if (out < 0 || out > DOOR_REACH || side > half + 0.5) return null;
  if (d.locked) return 'locked';
  // Something on wheels stands right in front.
  const box: OBB = { x: (d.a.x + d.b.x) / 2 + d.nx * 0.45, z: (d.a.z + d.b.z) / 2 + d.nz * 0.45, h: Math.atan2(d.nx, d.nz), hw: half * 0.6, hl: 0.42 };
  if (things.some((b) => obbOverlap(box, b))) return 'blocked';
  return isShut(d) ? 'shut' : 'open';
}

export function openDoor(d: ShopDoor): boolean {
  if (d.locked) return false;
  d.hold = HOLD;
  return true;
}

/** `people`: everybody near, without the attendant; `self`: the attendant on foot, for whom it opens by itself from inside only. */
export function moveDoor(d: ShopDoor, dt: number, people: readonly P2[], self: P2 | null): void {
  const near = (p: P2, out: number) => { const q = toDoor(d, p); return q.side < q.half + 0.1 && q.out < out && q.out > -1.3; };
  // Whoever stands in the opening keeps it from closing, the attendant too.
  const wanted = people.some((p) => near(p, 0.95)) || (!!self && near(self, isShut(d) ? -0.1 : 0.5));
  if (wanted && (!d.locked || !isShut(d))) d.hold = Math.max(d.hold, 0.5);
  else if (wanted && self && near(self, -0.1)) d.hold = 0.5; // nobody is locked in
  d.hold = Math.max(0, d.hold - dt);
  const to = d.hold > 0 ? 1 : 0;
  d.open += Math.max(-dt / 0.6, Math.min(dt / 0.35, to - d.open));
}

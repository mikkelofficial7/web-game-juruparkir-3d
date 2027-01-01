// Shops with floors above (world/Shop): the ground under somebody depends on which floor they
// are on, as the floors lie one above the other. The flights of stairs all run in one well, each
// from its foot at the front to its head at the back, a floor higher every flight. One steps onto
// a flight at its foot to go up or at its head to go down; the rest of the well is no floor.

import { pointInPolygon, type P2 } from '../geo/geometry2d';
import type { Mart } from './Mart';

/** Which floor somebody is on, and the flight they are on, if any (`k`: from floor k to k + 1). */
export interface Floors {
  storey: number;
  flight: number | null;
}

export const groundFloor = (): Floors => ({ storey: 0, flight: null });
/** How far from either end of a flight one may step on or off it (of its length). */
const END = 0.1;

/** How far along the flight (0 at its foot, 1 at its head) and how far to the side. */
function along(m: Mart, p: P2): { t: number; side: number; hw: number } {
  const { a, b, hw } = m.stair!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (l * l), side = Math.abs((p.x - a.x) * dz - (p.z - a.z) * dx) / l;
  return { t, side, hw };
}

/** The floor under somebody at `p` in a shop with floors above, and false where they may not go: into the well from the side, or out of the room upstairs. */
export function stand(m: Mart, p: P2, f: Floors): { y: number; ok: boolean } {
  const top = (m.storeys ?? 1) - 1, rise = m.rise ?? 3;
  const inside = pointInPolygon(p, m.room);
  if (!inside) {
    // Upstairs the front is a wall.
    if (f.storey > 0 || f.flight !== null) return { y: m.floor + (f.flight ?? f.storey) * rise, ok: false };
    return { y: m.floor, ok: true };
  }
  const { t, side, hw } = along(m, p), on = side < hw && t > -0.02 && t < 1.02;
  const level = (k: number) => m.floor + k * rise;
  if (on) {
    if (f.flight === null) {
      if (t < END && f.storey < top) f.flight = f.storey; // at the foot: up
      else if (t > 1 - END && f.storey > 0) f.flight = f.storey - 1; // at the head: down
      else return { y: level(f.storey), ok: false }; // the well from the side, or under the flight
    }
    return { y: level(f.flight + Math.min(1, Math.max(0, t))), ok: true };
  }
  if (f.flight !== null) {
    // Off at either end; along the sides is the handrail.
    if (t >= 1 - END) f.storey = f.flight + 1;
    else if (t <= END) f.storey = f.flight;
    else return { y: level(f.flight + t), ok: false };
    f.flight = null;
  }
  return { y: level(f.storey), ok: true };
}

/** The floor a height is on, for the ceiling over it. */
export const storeyAt = (m: Mart, y: number): number => Math.max(0, Math.min((m.storeys ?? 1) - 1, Math.floor((y - m.floor + 0.3) / (m.rise ?? 3))));

/** What is sold where somebody at height `y` stands in a shop. */
export const kindAt = (m: Mart, y: number): Mart['kind'] => (m.upper && storeyAt(m, y) > 0 ? m.upper : m.kind);

/** The ceiling over somebody standing at height `y` in a shop: of their floor, or of the one above when they are already near it on the stairs. */
export function ceilingOver(m: Mart, y: number): number {
  const rise = m.rise ?? 3, clear = m.roof - m.floor, top = (m.storeys ?? 1) - 1;
  let s = storeyAt(m, y);
  if (s < top && y + 1.9 > m.floor + s * rise + clear) s++;
  return m.floor + s * rise + clear;
}

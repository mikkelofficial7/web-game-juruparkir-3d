// What crashes do to a vehicle, counted in hits (CONFIG.damage). Pure rules;
// the dents, the missing bonnet and the wreck are drawn by
// world/VehicleDamage.ts, the smoke and fire by world/CrashEffects.ts.

import type { Mover } from '../sim/Mover';
import { CONFIG } from './GameConfig';

export type End = 'front' | 'rear';

/** How a vehicle looks after its hits. */
export interface Wear {
  /** 0 whole, 1 dented, 2 crushed. */
  front: number;
  rear: number;
  /** Bonnet gone (or, without one, the panel over the engine or radiator). */
  open: boolean;
  /** 0 none .. 1 about to give up. */
  smoke: number;
  wrecked: boolean;
}

/** Hits it takes until nothing is left of it. */
export const lasts = (m: Mover): number => (m.def.type === 'motorcycle' ? CONFIG.damage.bike : CONFIG.damage.car).destroyed;
export const isWreck = (m: Mover): boolean => m.hits >= lasts(m);

/** One crash; `end` is the end that took it. True if that was the last one it could take. */
export function takeHit(m: Mover, end: End): boolean {
  if (isWreck(m)) return false;
  m.hits++;
  m.hitEnds[end]++;
  return isWreck(m);
}

/** As good as new. */
export function repair(m: Mover): void {
  m.hits = 0;
  m.hitEnds = { front: 0, rear: 0 };
}

export function wearOf(m: Mover): Wear {
  const wrecked = isWreck(m);
  if (m.def.type === 'motorcycle') {
    const { smoke, destroyed } = CONFIG.damage.bike;
    // A bicycle has no engine to smoke.
    return { front: 0, rear: 0, open: false, wrecked, smoke: m.def.pedal || m.hits < smoke ? 0 : (m.hits - smoke + 1) / (destroyed - smoke + 1) };
  }
  const { dent, crushed, bonnet, smoke, destroyed } = CONFIG.damage.car;
  const deep = (n: number) => (!n || m.hits < dent ? 0 : wrecked || (n >= dent && m.hits >= crushed) ? 2 : 1);
  return {
    front: deep(m.hitEnds.front), rear: deep(m.hitEnds.rear), open: m.hits >= bonnet, wrecked,
    smoke: m.hits < smoke ? 0 : (m.hits - smoke + 1) / (destroyed - smoke + 1),
  };
}

/** Changes whenever it has to be drawn differently. */
export function wearKey(m: Mover): string {
  if (!m.hits) return '';
  const w = wearOf(m);
  return `${w.front}${w.rear}${+w.open}${+w.wrecked}`;
}

// Decides whether a stationary vehicle is properly parked in its bay.

import type { Bay } from './LotLayout';
import { corners, obbOverlap, toBox, wrapAngle, type OBB } from './obb';

export type ParkingFault = 'out-of-bounds' | 'misaligned' | 'collision' | 'wrong-type' | 'occupied';

export interface ParkingCheck {
  ok: boolean;
  faults: ParkingFault[];
  /** 0..1, 1 = dead centre and perfectly straight. */
  quality: number;
  /** Metres the worst corner sticks out of the bay (negative when inside). */
  outside: number;
}

export const PARKING_TOLERANCE = {
  edge: 0.06, // metres a corner may cross the line
  angle: (7 * Math.PI) / 180,
};

export function validateParking(
  body: OBB,
  bay: Bay,
  opts: { vehicleType: Bay['accepts']; vehicleId: string; bayOwnerId: string | null; others: OBB[] },
): ParkingCheck {
  const faults: ParkingFault[] = [];
  const outside = Math.max(
    ...corners(body).map((c) => {
      const p = toBox(bay.box, c.x, c.z);
      return Math.max(Math.abs(p.u) - bay.box.hw, Math.abs(p.v) - bay.box.hl);
    }),
  );
  if (outside > PARKING_TOLERANCE.edge) faults.push('out-of-bounds');

  const angle = Math.abs(wrapAngle(body.h - bay.box.h));
  if (angle > PARKING_TOLERANCE.angle) faults.push('misaligned');
  if (opts.others.some((o) => obbOverlap(body, o))) faults.push('collision');
  if (opts.vehicleType !== bay.accepts) faults.push('wrong-type');
  if (opts.bayOwnerId !== null && opts.bayOwnerId !== opts.vehicleId) faults.push('occupied');

  const off = toBox(bay.box, body.x, body.z);
  const slack = Math.max(0.05, bay.box.hw - body.hw);
  const quality = Math.max(0, 1 - Math.abs(off.u) / slack / 2 - angle / PARKING_TOLERANCE.angle / 2);
  return { ok: faults.length === 0, faults, quality, outside };
}

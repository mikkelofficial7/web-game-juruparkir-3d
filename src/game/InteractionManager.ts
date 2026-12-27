// Works out what the attendant can do right now, including which bay to offer.

import { t } from '../i18n';
import { CONFIG } from './GameConfig';
import type { ParkingBay, ParkingManager } from './ParkingManager';
import type { Vehicle } from './Vehicle';
import type { VehicleManager } from './VehicleManager';
import { formatRupiah } from './utils';

export type ActionKind = 'direct' | 'refuse' | 'pay' | 'fix' | 'guide';

export interface InteractionTarget {
  kind: ActionKind;
  vehicle: Vehicle;
  label: string;
  bay: ParkingBay | null;
  /** Another bay can be chosen with Q. */
  canCycle: boolean;
}

export class InteractionManager {
  private offset = 0;
  private lastVehicle: Vehicle | null = null;

  constructor(
    private vehicles: VehicleManager,
    private parking: ParkingManager,
  ) {}

  cycle(): void {
    this.offset++;
  }

  find(x: number, z: number): InteractionTarget | null {
    const v = this.vehicles.nearestActionable(x, z, CONFIG.player.interactRange);
    if (v !== this.lastVehicle) {
      this.lastVehicle = v;
      this.offset = 0;
    }
    if (!v) {
      const g = this.vehicles.nearest(x, z, CONFIG.player.guideRange, (o) => o.canGuide);
      return g ? { kind: 'guide', vehicle: g, label: t('Tahan: pandu masuk'), bay: g.bay, canCycle: false } : null;
    }
    switch (v.needsAction()) {
      case 'direct': {
        const free = this.ranked(v);
        if (!free.length) return { kind: 'refuse', vehicle: v, label: t('Penuh: suruh cari parkir lain'), bay: null, canCycle: false };
        const bay = free[this.offset % free.length];
        return { kind: 'direct', vehicle: v, label: t('Suruh {x} ke {bay}', { x: t(v.def.label), bay: bay.id }), bay, canCycle: free.length > 1 };
      }
      case 'pay':
        return { kind: 'pay', vehicle: v, label: t('Tagih {x}', { x: formatRupiah(v.def.fee) }), bay: v.bay, canCycle: false };
      case 'fix':
        return { kind: 'fix', vehicle: v, label: t('Suruh rapikan parkir'), bay: v.bay, canCycle: false };
      default:
        return null;
    }
  }

  /** Free bays, those furthest down the aisle first so followers are not held up. */
  private ranked(v: Vehicle): ParkingBay[] {
    const order = { perpendicular: 0, angled: 0, motorcycle: 0, parallel: 1 };
    return this.parking.available(v.def).sort((a, b) => order[a.def.kind] - order[b.def.kind] || b.def.box.x - a.def.box.x);
  }
}

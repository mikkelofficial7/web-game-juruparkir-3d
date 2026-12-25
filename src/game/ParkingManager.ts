// Bay occupancy and assignment. Counts are always derived from bay state.

import { CUSTOMER_SPEED, customerPath, pathLength } from '../sim/CustomerPath';
import { roomFor, type Bay, type LotLayout } from '../sim/LotLayout';
import type { ParkingBayStatus, TypeCapacity, VehicleType } from './types';

export class ParkingBay {
  status: ParkingBayStatus = 'available';
  assignedVehicleId: string | null = null;
  /** Time a customer needs to walk between this bay and the shop door. */
  readonly walkSeconds: number;

  constructor(readonly def: Bay, lot: LotLayout) {
    this.walkSeconds = Math.min(22, pathLength(customerPath(lot, def)) / CUSTOMER_SPEED);
  }
  get id(): string {
    return this.def.id;
  }
  get accepts(): VehicleType {
    return this.def.accepts;
  }
}

export class ParkingManager {
  readonly bays: ParkingBay[];

  constructor(readonly lot: LotLayout) {
    this.bays = lot.bays.map((b) => new ParkingBay(b, lot));
  }

  reset(): void {
    for (const bay of this.bays) {
      bay.status = 'available';
      bay.assignedVehicleId = null;
    }
  }

  /** Free bays this vehicle can get into. */
  available(v: { type: VehicleType; long?: boolean }): ParkingBay[] {
    return this.bays.filter((b) => b.status === 'available' && roomFor(v, b.def));
  }

  reserve(bay: ParkingBay, vehicleId: string): boolean {
    if (bay.status !== 'available') return false;
    bay.status = 'reserved';
    bay.assignedVehicleId = vehicleId;
    return true;
  }

  occupy(bay: ParkingBay, vehicleId: string): void {
    if (bay.assignedVehicleId === vehicleId) bay.status = 'occupied';
  }

  release(bay: ParkingBay, vehicleId: string): void {
    if (bay.assignedVehicleId !== vehicleId) return;
    bay.status = 'available';
    bay.assignedVehicleId = null;
  }

  capacity(type: VehicleType): TypeCapacity {
    const all = this.bays.filter((b) => b.accepts === type && b.status !== 'disabled');
    return { used: all.filter((b) => b.status !== 'available').length, total: all.length };
  }
}

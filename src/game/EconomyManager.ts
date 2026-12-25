// Fees, tips, revenue and the transaction log.

import { CONFIG, VEHICLE_DEFS } from './GameConfig';
import type { ParkingTransaction, VehicleType } from './types';
import { nextId } from './utils';

export class EconomyManager {
  revenue = 0;
  transactions: ParkingTransaction[] = [];

  reset(): void {
    this.revenue = 0;
    this.transactions = [];
  }

  feeFor(vehicleKey: string): number {
    return VEHICLE_DEFS[vehicleKey]?.fee ?? 0;
  }

  /** `service` 0..1: how promptly and precisely the customer was served. */
  collect(p: { vehicleId: string; vehicleKey: string; vehicleType: VehicleType; bayId: string; startedAt: number; paidAt: number; service: number; fee?: number }): ParkingTransaction {
    const amount = p.fee ?? this.feeFor(p.vehicleKey);
    const scale = p.vehicleType === 'motorcycle' ? 0.5 : 1;
    const tip = Math.round((Math.max(0, p.service - 0.45) * CONFIG.economy.maxTip * scale) / 500) * 500;
    const txn: ParkingTransaction = {
      id: nextId('txn'), vehicleId: p.vehicleId, vehicleType: p.vehicleType, bayId: p.bayId,
      amount, tip, startedAt: p.startedAt, paidAt: p.paidAt, status: 'paid',
    };
    this.revenue += amount + tip;
    this.transactions.push(txn);
    return txn;
  }

  get completedTransactions(): number {
    return this.transactions.filter((t) => t.status === 'paid').length;
  }

  served(type: VehicleType): number {
    return this.transactions.filter((t) => t.vehicleType === type).length;
  }
}

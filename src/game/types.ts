// Shared gameplay data models.

export type VehicleType = 'car' | 'motorcycle';

export type ParkingBayStatus = 'available' | 'reserved' | 'occupied' | 'disabled';

export type VehicleStatus =
  | 'arriving' // driving up the street
  | 'queued' // behind another vehicle at the entrance
  | 'waiting' // at the service point, needs directing
  | 'assigned' // has a bay, driving down the aisle
  | 'entering' // waiting for / starting the manoeuvre
  | 'parking' // manoeuvring into the bay
  | 'misparked' // stopped, failed validation
  | 'parked'
  | 'customer-returning'
  | 'awaiting-payment'
  | 'departing' // paid, waiting for a clear aisle or backing out
  | 'leaving' // driving to the street
  | 'exited';

/** Physical dimensions used by steering, collision, validation and rendering. */
export interface VehicleBodySpec {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  rearOverhang: number; // rear axle to rear bumper
  minRadius: number; // rear-axle turning radius
}

export interface ParkingTransaction {
  id: string;
  vehicleId: string;
  vehicleType: VehicleType;
  bayId: string;
  amount: number;
  tip: number;
  startedAt: number;
  paidAt: number;
  status: 'paid' | 'cancelled' | 'refunded';
}

export interface TypeCapacity {
  used: number;
  total: number;
}

export interface SessionState {
  revenue: number;
  target: number;
  /** Targets reached so far, and how many there are (0 = none, no timer). */
  targetStage: number;
  targetCount: number;
  completedTransactions: number;
  cars: TypeCapacity;
  motorcycles: TypeCapacity;
  incoming: number;
  incidents: number;
  reputation: number; // 0..100
  risk: number; // 0..100
  /** Hits by vehicles still to be survived, of how many. */
  blood: number;
  bloodMost: number;
  /** Breath left for running, 0..1. */
  stamina: number;
  /** Cigarettes in the pocket. */
  smokes: number;
  /** Things to eat and drink in the pocket, and whether one is being eaten. */
  snacks: number;
  eating: boolean;
  timeRemaining: number;
  /** Shift length in seconds; 0 = no timer. */
  duration: number;
  clockMinutes: number;
  dayLabel: string;
  raided: boolean;
}

export type AppState = 'loading' | 'main-menu' | 'playing' | 'paused' | 'session-complete' | 'game-over' | 'error';

export type NotifyKind = 'info' | 'good' | 'warn' | 'bad';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export interface Settings {
  volume: number; // 0..100
  sensitivity: number; // 20..200 (%)
  invertY: boolean;
  reducedMotion: boolean;
  quality: Quality;
}

/** What the result screen shows at the end of a shift. */
export interface SummaryData {
  title: string;
  rating: number; // 0..3
  revenue: number;
  transactions: number;
  cars: number;
  motorcycles: number;
  incidents: number;
  reputation: number;
  target: number;
  targetStage: number;
  targetCount: number;
  bonus: number;
}

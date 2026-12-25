// Central tunable gameplay configuration. Geography lives in geo/GeoConfig.ts.

import type { VehicleBodySpec, VehicleType } from './types';

export type BodyStyle = 'mpv' | 'hatch' | 'suv' | 'pickup' | 'van' | 'truck' | 'scooter' | 'underbone';

export interface VehicleDef extends VehicleBodySpec {
  label: string;
  type: VehicleType;
  style: BodyStyle;
  fee: number;
  patience: number; // seconds willing to wait to be directed
  skill: number; // 0..1, how well the driver parks unaided
  colors: number[];
  weight: number; // spawn frequency weight
  livery?: 'taxi' | 'indomerat' | 'jnd' | 'police' | 'army';
  trafficOnly?: boolean; // too large for the bays
  /** Police and army: never in normal traffic, sent out now and then on patrol. */
  patrol?: 'police' | 'army';
}

// Factory colours, repeated in rough proportion to what is seen on the road.
const WHITE = 0xf3f4f3;
const SILVER = 0xb9bdc1;
const GREY = 0x5f646a;
const BLACK = 0x17181b;

export const VEHICLE_DEFS: Record<string, VehicleDef> = {
  mpv: {
    label: 'Toyoda Avanca', type: 'car', style: 'mpv', fee: 5000, patience: 34, skill: 0.55,
    length: 4.25, width: 1.7, height: 1.7, wheelbase: 2.65, rearOverhang: 0.78, minRadius: 4.3,
    colors: [WHITE, WHITE, SILVER, SILVER, BLACK, BLACK, GREY, 0x6b1a20, 0x6a5a49], weight: 4,
  },
  hatch: {
    label: 'Hondo Bria', type: 'car', style: 'hatch', fee: 4000, patience: 32, skill: 0.6,
    length: 3.7, width: 1.65, height: 1.5, wheelbase: 2.42, rearOverhang: 0.6, minRadius: 4.1,
    colors: [WHITE, WHITE, GREY, BLACK, 0xc4141c, 0xf2c200, 0xe4561c], weight: 3,
  },
  suv: {
    label: 'Toyoda Rusk', type: 'car', style: 'suv', fee: 6000, patience: 28, skill: 0.45,
    length: 4.45, width: 1.78, height: 1.82, wheelbase: 2.7, rearOverhang: 0.84, minRadius: 4.2,
    colors: [WHITE, WHITE, BLACK, BLACK, SILVER, 0x5a4532, 0x8a181e], weight: 2,
  },
  pickup: {
    label: 'Suzuka Carri', type: 'car', style: 'pickup', fee: 5000, patience: 40, skill: 0.7,
    length: 4.15, width: 1.64, height: 1.84, wheelbase: 2.45, rearOverhang: 0.9, minRadius: 4.2,
    colors: [WHITE, WHITE, BLACK, SILVER], weight: 1,
  },
  scooter: {
    label: 'Hondo Beit', type: 'motorcycle', style: 'scooter', fee: 2000, patience: 26, skill: 0.6,
    length: 1.88, width: 0.68, height: 1.1, wheelbase: 1.28, rearOverhang: 0.31, minRadius: 1.2,
    colors: [0xc5101f, 0x1d4da0, BLACK, BLACK, WHITE, 0x6e7378], weight: 5,
  },
  underbone: {
    label: 'Hondo Supri', type: 'motorcycle', style: 'underbone', fee: 2000, patience: 28, skill: 0.7,
    length: 1.92, width: 0.66, height: 1.05, wheelbase: 1.24, rearOverhang: 0.35, minRadius: 1.2,
    colors: [BLACK, BLACK, 0xb8141f, 0x1f3f7e], weight: 3,
  },
  van: {
    label: 'Angkot', type: 'car', style: 'van', fee: 0, patience: 0, skill: 1,
    length: 4.1, width: 1.62, height: 1.86, wheelbase: 2.35, rearOverhang: 0.85, minRadius: 4.3,
    colors: [0x55b0de, 0x55b0de, 0xb5242a], weight: 2, trafficOnly: true,
  },
  taxi: {
    label: 'Taksi BlueBurd', type: 'car', style: 'mpv', livery: 'taxi', fee: 0, patience: 0, skill: 1,
    length: 4.25, width: 1.7, height: 1.7, wheelbase: 2.65, rearOverhang: 0.78, minRadius: 4.3,
    colors: [0x3f9ddb], weight: 2, trafficOnly: true,
  },
  truck: {
    label: 'Mitsubisi Kanter', type: 'car', style: 'truck', livery: 'indomerat', fee: 0, patience: 0, skill: 1,
    length: 5.9, width: 2.0, height: 2.6, wheelbase: 3.3, rearOverhang: 1.45, minRadius: 5.6,
    colors: [0xf0b400, WHITE], weight: 0.6, trafficOnly: true,
  },
  courier: {
    label: 'Truk J&D', type: 'car', style: 'truck', livery: 'jnd', fee: 0, patience: 0, skill: 1,
    length: 5.9, width: 2.0, height: 2.6, wheelbase: 3.3, rearOverhang: 1.45, minRadius: 5.6,
    colors: [WHITE], weight: 0.6, trafficOnly: true,
  },
  // Patrols: only ever sent out by the patrol schedule, never picked at random.
  police: {
    label: 'Patroli Polisi', type: 'car', style: 'suv', livery: 'police', fee: 0, patience: 0, skill: 1,
    length: 4.45, width: 1.78, height: 1.82, wheelbase: 2.7, rearOverhang: 0.84, minRadius: 4.2,
    colors: [WHITE], weight: 0, trafficOnly: true, patrol: 'police',
  },
  policeBike: {
    label: 'Motor Polisi', type: 'motorcycle', style: 'underbone', livery: 'police', fee: 0, patience: 0, skill: 1,
    length: 1.92, width: 0.66, height: 1.05, wheelbase: 1.24, rearOverhang: 0.35, minRadius: 1.2,
    colors: [WHITE], weight: 0, trafficOnly: true, patrol: 'police',
  },
  armyTruck: {
    label: 'Truk TNI', type: 'car', style: 'truck', livery: 'army', fee: 0, patience: 0, skill: 1,
    length: 5.9, width: 2.0, height: 2.6, wheelbase: 3.3, rearOverhang: 1.45, minRadius: 5.6,
    colors: [0x4b5532], weight: 0, trafficOnly: true, patrol: 'army',
  },
  armyJeep: {
    label: 'Jip TNI', type: 'car', style: 'suv', livery: 'army', fee: 0, patience: 0, skill: 1,
    length: 4.45, width: 1.78, height: 1.82, wheelbase: 2.7, rearOverhang: 0.84, minRadius: 4.2,
    colors: [0x4b5532], weight: 0, trafficOnly: true, patrol: 'army',
  },
};

export const CONFIG = {
  /**
   * Money targets per shift length (minutes), in order: the next one is set
   * only once the one before is reached. The sixth is the fifth + Rp 30.000.
   * No timer: no targets.
   */
  targets: {
    5: [25000, 30000, 35000, 40000, 50000, 80000],
    10: [30000, 35000, 40000, 50000, 60000, 90000],
    15: [35000, 40000, 45000, 55000, 65000, 95000],
    30: [45000, 55000, 65000, 75000, 85000, 115000],
  } as Record<number, number[]>,
  session: {
    durationSeconds: 300,
    revenueTarget: 60000,
    objective: 'Tunjuk tempatnya, pastikan rapi, terus tagih uang parkir.',
  },

  clock: { startMinutes: 8 * 60, endMinutes: 17 * 60, dayLabel: 'Senin' },

  /** Lot sizes to try, largest first. */
  lot: { sizes: [{ width: 44, depth: 26 }, { width: 38, depth: 26 }, { width: 34, depth: 26 }] },

  player: {
    radius: 0.32,
    speed: 2.3,
    sprintSpeed: 5.4,
    accel: 9,
    decel: 12,
    turnRate: 11,
    jumpSpeed: 4.0, // m/s upward: about 0.6 m, enough to get onto a stool or bench
    gravity: 13, // a little above real, so the hop feels crisp
    interactRange: 3.4, // measured from the vehicle's body, not its centre
    guideRange: 10,
    startReputation: 50,
  },

  camera: {
    distance: 5.4,
    minDistance: 2.6,
    maxDistance: 9.5,
    shoulder: 0.55,
    targetHeight: 1.62,
    minPitch: -0.12,
    maxPitch: 0.95,
    defaultPitch: 0.24,
    baseSensitivity: 0.0026,
    followLambda: 14,
    autoAlignDelay: 1.6, // seconds without mouse input before the view drifts behind the player
    autoAlignRate: 0.9,
  },

  driving: {
    streetSpeed: 7.5,
    lotSpeed: 3.0,
    manoeuvreSpeed: 1.5,
    accel: 1.9,
    brake: 3.4,
    maxBrake: 8,
    lateralAccel: 2.4,
    gap: 1.1, // bumper gap kept when stopping
  },

  spawn: { first: 2, minInterval: 5.5, maxInterval: 10.5, maxQueue: 3, dwellMin: 14, dwellMax: 34, paymentPatience: 10 },

  traffic: { vehicles: 13, bikeShare: 0.55, pedestrians: 19, joggerShare: 0.15, vendors: 6, pedestrianRange: 95, spawnGap: 1.4 },

  economy: { targetBonusRatio: 0.2, maxTip: 2000 },

  reputation: { goodPark: 2, perfectPark: 3, misparked: -2, goodPayment: 2, refused: -1, unpaid: -4, angryLeave: -6, min: 0, max: 100 },

  risk: { max: 100, perAngryLeave: 26, perUnpaid: 10, perMisparked: 4, decayPerSecond: 0.25, raidThreshold: 100 },
};

export function pickVehicleKey(filter: (d: VehicleDef) => boolean, rnd = Math.random()): string {
  const entries = Object.entries(VEHICLE_DEFS).filter(([, d]) => !d.patrol && filter(d));
  let r = rnd * entries.reduce((s, [, v]) => s + v.weight, 0);
  for (const [key, v] of entries) {
    r -= v.weight;
    if (r <= 0) return key;
  }
  return entries[0][0];
}

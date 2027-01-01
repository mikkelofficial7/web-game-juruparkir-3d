// Central tunable gameplay configuration. Geography lives in geo/GeoConfig.ts.

import { VEHICLE_DEFS, wheelsOf, type VehicleDef } from './Fleet';

export { VEHICLE_DEFS, type VehicleDef };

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
    speedUp: 140 / 3.6, // m/s running, with the cheat code SPEEDUP
    accel: 9,
    decel: 12,
    turnRate: 11,
    jumpSpeed: 4.0, // m/s upward: about 0.6 m, enough to get onto a stool or bench
    highJump: 35, // m, with the cheat code HIGHJUMP
    gravity: 13, // a little above real, so the hop feels crisp
    interactRange: 3.4, // measured from the vehicle's body, not its centre
    guideRange: 10,
    startReputation: 50,
  },

  /** In a shift with a timer the attendant stays within this many metres of where it starts; casual play has no limit. */
  roam: 300,

  /** Cars left beside small streets, free to drive (metres from the player). */
  streetCars: { count: 9, reach: 150, near: 2, nearReach: 60, drop: 200, apart: 14 },

  /** Vehicles of every kind left by hospitals, filling stations, schools and other places, free to drive. */
  /** `cabs`: share of the car-sized spots by a place that get a taxi or bajaj, its driver standing beside it. */
  placeCars: { count: 14, reach: 150, each: 3, most: 6, clearRun: 22, cabs: 0.3 },

  /** Taxis and bajaj waiting at the parking of each famous place, within `spread` metres of it. */
  ranks: { each: 4, reach: 170, spread: 110 },
  /**
   * Taxis and bajaj taking people somewhere: seen `call` metres off at most when called, waiting `wait` s
   * for the attendant, who gets in from `reach` m. `chance`: that a passer-by wants one that comes along,
   * `parties` at a time, riding `ride` seconds. `trike`: top speed of a hired bajaj (m/s); `bench`: its seat behind the middle, and the floor under the feet.
   */
  /** `fare`: rupiah a kilometre, by taxi and by bajaj, paid on getting out; rounded up to Rp 100. */
  /**
   * Angkot and Jeklungko running their lines: `share` of the new traffic that is one of the part of the
   * city it is in; it pulls up every `every` metres (a stop), stands `dwell` s, and lets the attendant
   * off after as many stops as the driver likes (`stops`), or where the line passes within `near` m of the spot
   * marked on the map; `fare` rupiah each stop. Never short of fuel.
   */
  angkot: { share: 0.14, fare: 3500, every: [170, 280] as const, dwell: 3.5, stops: [1, 4] as const, near: 60 },
  cabs: { fare: { taxi: 3000, bajaj: 1000 }, call: 45, wait: 25, reach: 2.5, chance: 0.35, parties: 3, ride: [15, 50] as const, trike: 9, bench: { back: 0.55, high: 0.62, floor: 0.315 } },
  /** Working at a blue P other than the main lot: metres from its bays. */
  posts: { reach: 14 },

  /** A driver sounds the horn only after standing stuck this long (s), and again each time as long. */
  hornAfter: 8,
  /** After this many horns they shout at whoever is in the way and go round them. */
  fedUpAfter: 3,
  /**
   * Others in the way (never the attendant): seconds until a driver goes round them, and until,
   * with no way round, they slowly drive on through; `left` is the same for a vehicle the attendant left there.
   */
  stuck: { round: 2, through: 6, left: 40, speed: 2.5 },

  /** The attendant on a borrowed motorbike, bicycle or car (m, m/s, m/s²). */
  ride: {
    reach: 0.95, // from the attendant to the bike's body, to get on
    speed: 12.5,
    pedal: 0.5, // bicycles: this share of those speeds
    car: 18,
    accel: 4,
    brake: 8.5,
    coast: 2.2,
    reverse: 1.4,
    // How far the front wheels turn: more on a long wheelbase, or a bus would never get round a corner.
    lock: { from: 0.66, to: 0.92, per: 0.075 },
    grip: { bike: 9, car: 8.5, heavy: 6 }, // sideways acceleration the tyres hold
    /** Seconds for the wheel to go from straight to as far as it goes, standing and at speed, and back to straight. */
    wheel: { in: 0.18, fast: 0.27, back: 0.12 },
    /** Share of the top speed kept in the tightest bend, and how quickly the rest is lost (m/s²). */
    bend: 0.68,
    scrub: 5.5,
    radius: 0.3,
    homeReach: 2.2, // this near its own place it is put back exactly
    returnAfter: 20, // seconds left elsewhere before the owner fetches it, unseen
  },

  /** Petrol of what the attendant drives (bicycles need none). */
  fuel: {
    car: 6000, // metres on a full tank
    bike: 5000,
    idle: 1200, // seconds a full tank lasts with the engine running at a standstill
    low: 0.15, // share left when the warning comes
    reach: 4.5, // from the middle of a pump island to the vehicle's body (m)
    fill: 0.14, // share of a tank a second
    // Rupiah for filling up once, however much goes in, by the number of wheels.
    price: { two: 10_000, three: 11_000, four: 15_000, more: 25_000 },
    // Other people's vehicles at the pumps.
    stay: [9, 20], // seconds at the pump, from and to
    line: 3, // most of them at or on the way to one lane
    every: 9, // seconds from one customer to the next, about
  },

  /** Crashes: what happens at which hit. */
  damage: {
    /** Everything on three wheels or more. */
    car: { dent: 2, bonnet: 4, crushed: 6, smoke: 7, destroyed: 10 },
    bike: { smoke: 3, destroyed: 7 },
    speed: 2.2, // speed lost at once (m/s) that counts as a hit
    reverse: 1, // the same when backing up
    pause: 0.8, // seconds: one crash is one hit
  },

  /** Cigarettes: how many in a pack, presses to finish one, and seconds a puff takes. */
  smoke: { sticks: 16, puffs: 4, seconds: 1.7 },

  /** Seconds of running without a stop until out of breath, of rest or walking until it is all back, and the share that has to be back to run again. */
  stamina: { run: 300, rest: 300, again: 0.1 },

  /** The attendant on foot, run into by a vehicle. */
  knock: {
    speed: 2.5, // a vehicle going this fast (m/s) towards them knocks them over
    fall: 0.35, // seconds going down, lying there and getting up again
    lie: 1.6,
    rise: 2.7,
    lives: 10, // hit by a vehicle this many times in a shift: dead
    late: 4, // one in so many drivers in the street traffic sees the attendant too late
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

  traffic: { vehicles: 13, bikeShare: 0.55, pedestrians: 19, joggerShare: 0.15, vendors: 6, pedestrianRange: 95, spawnGap: 1.4,
    /** Share of taxis, bajaj and angkot in the traffic where a street passes a famous place (within `hubReach` m), and elsewhere. */
    hubShare: 0.45, elsewhere: 0.2, hubReach: 60,
    /** Share of the car bays in a mapped parking area taken by taxis and bajaj at a famous place, and by any public transport elsewhere. */
    hubBays: 0.5, otherBays: 0.15,
    /** The protocol roads (geo/Protocol), on top of that: vehicles for each kilometre of lane, the most at once, and how many of them are motorbikes. */
    protocol: { perKm: 34, most: 72, bikeShare: 0.35 } },

  /** Stray cats, in alleys only: at most so many at once, this near the attendant and this far from each other (m). */
  cats: { most: 4, range: 60, apart: 12 },

  /** Most vehicles at once on the toll roads and flyovers round the attendant. */
  highway: { vehicles: 150,
    /** Whether passers-by and joggers go up ramps and along toll roads and flyovers by themselves. Footbridges are always open to them. */
    walkers: false },

  economy: { targetBonusRatio: 0.2, maxTip: 2000 },

  reputation: { goodPark: 2, perfectPark: 3, misparked: -2, goodPayment: 2, refused: -1, unpaid: -4, angryLeave: -6, min: 0, max: 100 },

  risk: { max: 100, perAngryLeave: 26, perUnpaid: 10, perMisparked: 4, decayPerSecond: 0.25, raidThreshold: 100 },
};

/** Metres a full tank lasts. */
export function tankRange(d: VehicleDef): number {
  return d.type === 'motorcycle' ? CONFIG.fuel.bike : CONFIG.fuel.car;
}

/** What a ride of `metres` in this taxi or bajaj costs (rupiah). */
export function cabFare(d: VehicleDef, metres: number): number {
  const rate = d.livery === 'bajaj' ? CONFIG.cabs.fare.bajaj : CONFIG.cabs.fare.taxi;
  return metres > 0 ? Math.ceil((rate * metres) / 1000 / 100) * 100 : 0;
}

/** What a ride in an angkot or Jeklungko costs: the same for every stop it pulls up at. */
export const lineFare = (stops: number): number => Math.max(1, stops) * CONFIG.angkot.fare;

/** What filling up costs (rupiah). */
export function fuelPrice(d: VehicleDef): number {
  const n = wheelsOf(d), p = CONFIG.fuel.price;
  return n > 4 ? p.more : n === 4 ? p.four : n === 3 ? p.three : p.two;
}

export function pickVehicleKey(filter: (d: VehicleDef) => boolean, rnd = Math.random()): string {
  const entries = Object.entries(VEHICLE_DEFS).filter(([, d]) => !d.patrol && filter(d));
  let r = rnd * entries.reduce((s, [, v]) => s + v.weight, 0);
  for (const [key, v] of entries) {
    r -= v.weight;
    if (r <= 0) return key;
  }
  return entries[0][0];
}

// Every vehicle on the streets, with the real size of the model it is drawn
// after (millimetres in the tables, metres in the game). Names are tweaked the
// same way as all other brands. The body shapes are in src/world/FleetShapes.ts,
// under the same keys.

import type { VehicleBodySpec, VehicleType } from './types';

export interface VehicleDef extends VehicleBodySpec {
  label: string;
  type: VehicleType;
  /** Shape to draw, a key of FLEET_SHAPES. */
  model: string;
  /** Lettering on the back or the flanks: maker and model. */
  badge: [string, string];
  fee: number;
  patience: number; // seconds willing to wait to be directed
  skill: number; // 0..1, how well the driver parks unaided
  colors: number[];
  weight: number; // spawn frequency weight
  livery?: 'taxi' | 'indomerat' | 'jnd' | 'police' | 'army' | 'angkot' | 'jeklungko' | 'bajaj' | 'bus';
  trafficOnly?: boolean; // never in a parking bay
  /** Only ever seen driving: does not even pull up at a food stall. */
  noStop?: boolean;
  /** Public transport: black on yellow number plates. */
  yellowPlate?: boolean;
  /** Who is at the wheel, when "driver" or "rider" is not the word for it. */
  driver?: string;
  /** Three wheels and a scooter engine: sounds and tops out like one. */
  trike?: boolean;
  long?: boolean; // cannot swing into the perpendicular bays: angled and parallel ones only
  /** Trucks and buses keep to streets of at least this speed class (m/s). */
  minRoad?: number;
  heavy?: boolean; // deep diesel sound
  pedal?: boolean; // bicycle: slow and silent
  /** Police and army: never in normal traffic, sent out now and then on patrol. */
  patrol?: 'police' | 'army';
}

// Factory colours, repeated in rough proportion to what is seen on the road.
const WHITE = 0xf3f4f3;
const SILVER = 0xb9bdc1;
const GREY = 0x5f646a;
const BLACK = 0x17181b;
const RED = 0xb3141c;
const BLUE = 0x1c3f7c;
const BROWN = 0x5a4532;
const FAMILY = [WHITE, WHITE, SILVER, BLACK, BLACK, GREY];
const WORK = [WHITE, WHITE, BLACK, SILVER];

type Row = [label: string, maker: string, model: string, l: number, w: number, h: number, wheelbase: number, front: number, fee: number, weight: number, colors: number[]];

const spec = (l: number, w: number, h: number, wheelbase: number, front: number, minRadius: number): VehicleBodySpec => ({
  length: l / 1000, width: w / 1000, height: h / 1000, wheelbase: wheelbase / 1000, rearOverhang: (l - wheelbase - front) / 1000, minRadius,
});

// --- Motorbikes and bicycles ------------------------------------------------
const BIKES: Record<string, Row> = {
  scooter: ['Hondo Beit', 'HONDO', 'BeiT', 1877, 669, 1074, 1256, 310, 2000, 6, [0xc5101f, BLUE, BLACK, BLACK, WHITE, GREY]],
  scoopy: ['Hondo Skupi', 'HONDO', 'Skupi', 1869, 693, 1075, 1251, 305, 2000, 4, [0xe9e0cb, 0xb5282d, BLACK, 0x6b4a35, 0x8fa6a0]],
  vario125: ['Hondo Varia 125', 'HONDO', 'VARIA 125', 1919, 679, 1062, 1280, 315, 2000, 4, [BLACK, BLACK, 0xb3141c, WHITE, 0x23406f]],
  vario160: ['Hondo Varia 160', 'HONDO', 'VARIA 160', 1929, 679, 1088, 1277, 325, 2000, 3, [BLACK, 0x3c4045, WHITE, 0xa3141b]],
  pcx: ['Hondo PCK 160', 'HONDO', 'PCK 160', 1936, 742, 1108, 1313, 320, 2000, 3, [WHITE, BLACK, 0x5b1a20, 0x4b5057]],
  underbone: ['Hondo Supri X 125', 'HONDO', 'SUPRI X', 1918, 709, 1101, 1242, 310, 2000, 3, [BLACK, BLACK, 0xb8141f, 0x1f3f7e]],
  revo: ['Hondo Refo', 'HONDO', 'REFO', 1919, 709, 1080, 1227, 315, 2000, 2, [BLACK, 0xb8141f, 0x24518f]],
  cbr: ['Hondo CBB 150R', 'HONDO', 'CBB 150R', 1983, 700, 1090, 1310, 330, 2000, 1, [0xc4121b, BLACK, 0x2a2d31]],
  nmax: ['Yamaho EnMex', 'YAMAHO', 'EnMex', 1935, 740, 1160, 1340, 300, 2000, 4, [BLACK, 0x3f444a, WHITE, 0x1e3d6d, 0x7a1b20]],
  aerox: ['Yamaho Eroks', 'YAMAHO', 'EROKS', 1980, 700, 1150, 1350, 315, 2000, 3, [0x1a3f96, BLACK, 0x9fa4a8, 0xb31820]],
  mio: ['Yamaho Mia M3', 'YAMAHO', 'MIA M3', 1870, 685, 1060, 1260, 305, 2000, 3, [0xb5151e, BLACK, 0x1c4aa0, WHITE]],
  fazzio: ['Yamaho Fasio', 'YAMAHO', 'Fasio', 1820, 685, 1125, 1280, 270, 2000, 2, [0xe8e2d2, 0x9fc3c4, 0xc7463f, 0x33363a]],
  gear: ['Yamaho Gir 125', 'YAMAHO', 'GIR 125', 1870, 685, 1060, 1260, 305, 2000, 2, [BLACK, 0xa9182a, 0x3b5a86]],
  jupiter: ['Yamaho Yupiter Z1', 'YAMAHO', 'YUPITER', 1935, 680, 1065, 1240, 325, 2000, 2, [0x1c3f96, BLACK, 0xb5151e]],
  r15: ['Yamaho RR 15', 'YAMAHO', 'RR15', 1990, 725, 1135, 1325, 325, 2000, 1, [0x16379a, BLACK, 0xb9bdc1]],
  satria: ['Suzuka Satrio F150', 'SUZUKA', 'SATRIO', 1960, 675, 980, 1280, 325, 2000, 1.2, [0x1746a6, BLACK, 0xb3141c]],
  nex: ['Suzuka Neks II', 'SUZUKA', 'NEKS II', 1890, 675, 1045, 1260, 310, 2000, 1, [0xb3141c, BLACK, 0x2a5aa5]],
  ninja: ['Kawasuki Ninjo 250', 'KAWASUKI', 'NINJO', 1990, 710, 1125, 1370, 320, 2000, 1, [0x4caf1e, BLACK, 0x3d4146]],
  klx: ['Kawasuki KLK 150', 'KAWASUKI', 'KLK 150', 2070, 770, 1155, 1340, 360, 2000, 1, [0x57b318, BLACK, WHITE]],
  vespa: ['Vespo Sprin 150', 'Vespo', 'Sprin', 1852, 690, 1130, 1334, 255, 2000, 1.3, [0xf0c419, 0xe6e8e6, 0xa31621, 0x24606b, 0x2b2d31]],
  cascade: ['Sepeda Poligan Kaskad', 'POLIGAN', 'Kaskad', 1790, 640, 1050, 1095, 350, 1000, 0.8, [0x1f6fb0, 0xc0392b, 0x2f3338]],
  miami: ['Sepeda Unitid Miamo', 'UNITID', 'Miamo', 1760, 640, 1040, 1080, 340, 1000, 0.8, [0xd35a1c, 0x2b8a57, 0x35393e]],
};

// --- Cars, minibuses and pickups --------------------------------------------
const CARS: Record<string, Row> = {
  mpv: ['Toyoda Avanca', 'TOYODA', 'AVANCA', 4395, 1730, 1665, 2750, 840, 5000, 6, [...FAMILY, 0x6b1a20, 0x6a5a49]],
  innova: ['Toyoda Kijeng Inova', 'TOYODA', 'INOVA', 4735, 1830, 1795, 2750, 900, 6000, 3.5, [...FAMILY, BROWN]],
  zenix: ['Toyoda Inova Zeniks', 'TOYODA', 'ZENIKS', 4755, 1850, 1795, 2850, 905, 6000, 2, FAMILY],
  fortuner: ['Toyoda Fortuna', 'TOYODA', 'FORTUNA', 4795, 1855, 1835, 2745, 935, 7000, 2, [WHITE, WHITE, BLACK, BLACK, SILVER]],
  suv: ['Toyoda Rusk', 'TOYODA', 'RUSK', 4435, 1695, 1705, 2685, 855, 6000, 2, [WHITE, WHITE, BLACK, SILVER, BROWN, 0x8a181e]],
  agya: ['Toyoda Agia', 'TOYODA', 'AGIA', 3760, 1665, 1505, 2525, 720, 4000, 2, [WHITE, WHITE, 0xb3141c, BLACK, GREY, 0xe0a514]],
  calya: ['Toyoda Kalia', 'TOYODA', 'KALIA', 4110, 1655, 1600, 2525, 795, 5000, 2.5, [...FAMILY, 0xa3301e]],
  yaris: ['Toyoda Yarus', 'TOYODA', 'YARUS', 4145, 1730, 1500, 2550, 850, 5000, 1.2, [WHITE, BLACK, 0xb3141c, 0xe0b013, GREY]],
  raize: ['Toyoda Rais', 'TOYODA', 'RAIS', 4030, 1710, 1635, 2525, 790, 5000, 2, [WHITE, 0x2d7f8e, 0xb3141c, BLACK, 0xe0b013]],
  hilux: ['Toyoda Hiluks Dobel Kabin', 'TOYODA', 'HILUKS', 5325, 1855, 1815, 3085, 995, 7000, 0.8, [WHITE, BLACK, SILVER, 0x8a2b1c]],
  hatch: ['Hondo Bria', 'HONDO', 'BRIA', 3815, 1680, 1485, 2405, 790, 4000, 4, [WHITE, WHITE, GREY, BLACK, 0xc4141c, 0xf2c200, 0xe4561c]],
  hrv: ['Hondo HR-W', 'HONDO', 'HR-W', 4385, 1790, 1590, 2610, 900, 6000, 1.8, [WHITE, BLACK, GREY, 0x8a181e, 0xc9c4b4]],
  crv: ['Hondo CR-W', 'HONDO', 'CR-W', 4703, 1866, 1681, 2700, 920, 7000, 1.3, [WHITE, BLACK, SILVER, 0x26364d]],
  civic: ['Hondo Sivik', 'HONDO', 'SIVIK', 4678, 1802, 1415, 2735, 890, 6000, 1, [WHITE, BLACK, GREY, 0xa3141b]],
  mobilio: ['Hondo Mobilia', 'HONDO', 'MOBILIA', 4398, 1683, 1603, 2650, 830, 5000, 1.5, FAMILY],
  ertiga: ['Suzuka Ertigo', 'SUZUKA', 'ERTIGO', 4395, 1735, 1690, 2740, 830, 5000, 2, [...FAMILY, 0x7a1a22]],
  xl7: ['Suzuka XK7', 'SUZUKA', 'XK7', 4450, 1775, 1710, 2740, 860, 6000, 1.6, [WHITE, BLACK, 0x59603f, 0xd0611e, SILVER]],
  apv: ['Suzuka APW', 'SUZUKA', 'APW', 4230, 1655, 1865, 2625, 790, 5000, 1, [SILVER, WHITE, BLACK, 0x31507d]],
  xpander: ['Mitsubisi Ekspander', 'MITSUBISI', 'EKSPANDER', 4595, 1750, 1750, 2775, 860, 6000, 3, [WHITE, WHITE, BLACK, SILVER, 0x7a1a22, GREY]],
  pajero: ['Mitsubisi Pajera Sport', 'MITSUBISI', 'PAJERA', 4825, 1815, 1835, 2800, 905, 7000, 1.6, [WHITE, WHITE, BLACK, SILVER]],
  l300: ['Mitsubisi L30 Minibus', 'MITSUBISI', 'L30', 4195, 1695, 1880, 2200, 1080, 5000, 0.8, [WHITE, SILVER, 0x2f5a8f]],
  sigra: ['Daihatsi Sigri', 'DAIHATSI', 'SIGRI', 4110, 1655, 1600, 2525, 795, 5000, 2.5, [...FAMILY, 0x8a4a22]],
  terios: ['Daihatsi Terius', 'DAIHATSI', 'TERIUS', 4435, 1695, 1705, 2685, 855, 6000, 1.8, [WHITE, BLACK, SILVER, BROWN]],
  granmax: ['Daihatsi Gran Mex Minibus', 'DAIHATSI', 'GRAN MEX', 4045, 1655, 1900, 2650, 700, 5000, 1.2, [WHITE, SILVER, BLACK, 0x2b4a7a]],
  ayla: ['Daihatsi Ayli', 'DAIHATSI', 'AYLI', 3760, 1665, 1505, 2525, 720, 4000, 1.8, [WHITE, 0xb3141c, BLACK, 0xe0a514, SILVER]],
  stargazer: ['Hyundei Stargeser', 'HYUNDEI', 'STARGESER', 4460, 1780, 1690, 2780, 860, 6000, 1.2, [WHITE, BLACK, SILVER, 0x4c5a52]],
  creta: ['Hyundei Kreta', 'HYUNDEI', 'KRETA', 4315, 1790, 1630, 2610, 860, 6000, 1.4, [WHITE, BLACK, 0xb3141c, GREY]],
  livina: ['Nisson Livino', 'NISSON', 'LIVINO', 4510, 1750, 1700, 2775, 850, 5000, 1, [WHITE, BLACK, SILVER, 0xc06a1a]],
  airev: ['Wuleng Air EW', 'WULENG', 'AIR EW', 2974, 1505, 1631, 2010, 480, 4000, 1, [WHITE, 0xf0c7ce, 0x9fd0c5, 0xe8d15a, 0x9fb4c9]],
  pickup: ['Suzuka Carri', 'SUZUKA', 'CARRI', 4195, 1680, 1870, 2205, 870, 5000, 1.6, WORK],
  granmaxPu: ['Daihatsi Gran Mex Pick Up', 'DAIHATSI', 'GRAN MEX', 4195, 1665, 1850, 2650, 700, 5000, 1.4, WORK],
  l300Pu: ['Mitsubisi L30', 'MITSUBISI', 'L30', 4365, 1700, 1845, 2350, 1080, 5000, 1.4, [BLACK, BLACK, WHITE]],
  hiluxSc: ['Toyoda Hiluks Singel Kabin', 'TOYODA', 'HILUKS', 5325, 1800, 1695, 3085, 985, 7000, 0.6, [WHITE, SILVER, BLACK]],
  traga: ['Isuzo Trago', 'ISUZO', 'TRAGO', 4520, 1705, 1985, 2250, 1100, 5000, 1, WORK],
  pantherPu: ['Isuzo Panter Pick Up', 'ISUZO', 'PANTER', 4680, 1680, 1750, 2680, 800, 6000, 0.6, [WHITE, SILVER, 0x2c4a6b]],
  formo: ['Wuleng Forma Max', 'WULENG', 'FORMA MAX', 5135, 1725, 1740, 3160, 820, 6000, 0.6, [WHITE, SILVER, BLACK]],
  t120ss: ['Mitsubisi Kolt T12SS', 'MITSUBISI', 'T12SS', 3720, 1560, 1825, 1970, 830, 5000, 0.8, [BLACK, WHITE, 0x2b4a7a]],
  superAce: ['Tati Super Ais', 'TATI', 'SUPER AIS', 4340, 1565, 1858, 2380, 880, 5000, 0.4, [WHITE, 0x8f9aa3]],
};

// --- Trucks and buses: traffic only, on the wider streets ---------------------
const LIGHT = 7.5; // tertiary and up
const BIG = 8.5; // secondary and up
const HEAVY: Record<string, [...Row, minRoad: number]> = {
  dutro110: ['Hina Dutra 110 SD', 'HINA', 'DUTRA 110', 4810, 1760, 2110, 2525, 1065, 0, 0.7, [0x2f8f3e, 0x2f8f3e, WHITE], LIGHT],
  dutro130: ['Hina Dutra 130 HD', 'HINA', 'DUTRA 130', 6010, 1945, 2450, 3380, 1085, 0, 0.8, [0x2f8f3e, 0x2f8f3e, RED, WHITE], LIGHT],
  rangerFg: ['Hina Renger FG 260', 'HINA', 'RENGER', 8150, 2450, 2900, 5000, 1280, 0, 0.35, [0x2f8f3e, 0xe07a12, WHITE], BIG],
  rangerFl: ['Hina Renger FL 235', 'HINA', 'RENGER', 9800, 2450, 3450, 5900, 1280, 0, 0.3, [0x2f8f3e, WHITE], BIG],
  busHino: ['Bus Hina RK 280', 'HINA', 'RK 280', 11800, 2480, 3550, 6000, 2300, 0, 0.3, [0x1c5aa8, 0xc4281e, WHITE], BIG],
  elfNmr: ['Isuzo Elv NMR 71', 'ISUZO', 'ELV NMR', 6435, 1920, 2750, 3360, 1110, 0, 0.8, [WHITE, WHITE, 0x2a62a8], LIGHT],
  elfNlr: ['Isuzo Elv NLR 55 Mikrobus', 'ISUZO', 'ELV NLR', 6000, 1900, 2550, 3360, 1100, 0, 0.6, [WHITE, SILVER, 0x7aa7c9], LIGHT],
  gigaFvr: ['Isuzo Gigo FVR', 'ISUZO', 'GIGO FVR', 7595, 2465, 2930, 4300, 1300, 0, 0.35, [WHITE, 0x2a62a8], BIG],
  gigaFvm: ['Isuzo Gigo FVM', 'ISUZO', 'GIGO FVM', 8945, 2470, 3500, 5400, 1300, 0, 0.25, [WHITE], BIG],
  canter71: ['Mitsubisi Kanter FE 71', 'MITSUBISI', 'KANTER', 4735, 1750, 2500, 2500, 1060, 0, 0.6, [0xf0b400, WHITE], LIGHT],
  canter74: ['Mitsubisi Kanter FE 74', 'MITSUBISI', 'KANTER', 5960, 1970, 2450, 3350, 1090, 0, 1, [0xf0b400, 0xf0b400, WHITE], LIGHT],
  fighter62: ['Fuzo Faiter FN 62', 'FUZO', 'FAITER', 9800, 2490, 3500, 5700, 1290, 0, 0.25, [0xe57a10, WHITE], BIG],
  fighter61: ['Fuzo Faiter FN 61', 'FUZO', 'FAITER', 7900, 2490, 3050, 4600, 1290, 0, 0.25, [0xe57a10, 0xe57a10, 0x3d6a35], BIG],
  fj2523: ['Fuzo FJ 2523', 'FUZO', 'FJ 2523', 9600, 2490, 3550, 5600, 1400, 0, 0.2, [0xe57a10, WHITE], BIG],
  oh1526: ['Bus Mersedis OH 1526', 'MERSEDIS', 'OH 1526', 11500, 2490, 3500, 5950, 2250, 0, 0.3, [0xc4281e, 0x1d7a4c, WHITE], BIG],
  oh1626: ['Bus Mersedis OH 1626', 'MERSEDIS', 'OH 1626', 11610, 2490, 3650, 5950, 2310, 0, 0.25, [WHITE, 0x4a2a74, 0x20242a], BIG],
  axor: ['Mersedis Aksor 2528', 'MERSEDIS', 'AKSOR', 8800, 2490, 3100, 5100, 1440, 0, 0.2, [WHITE, 0xc4281e], BIG],
  scaniaBus: ['Bus Skania K36', 'SKANIA', 'K36', 12000, 2500, 3750, 6000, 2550, 0, 0.2, [0x20242a, WHITE, 0x7d1f2a], BIG],
  scaniaP: ['Skania P36', 'SKANIA', 'P36', 8900, 2490, 3200, 5000, 1450, 0, 0.2, [0xd8411a, WHITE], BIG],
  volvoFm: ['Volva FM 44', 'VOLVA', 'FM 44', 8900, 2490, 3300, 5000, 1400, 0, 0.2, [0xe8e9e8, 0xe0a514], BIG],
  quester: ['UE Truk Kuester', 'UE TRUK', 'KUESTER', 9200, 2490, 3500, 5300, 1420, 0, 0.2, [WHITE, 0xb3141c], BIG],
  tataUltra: ['Tati Ultro T.7', 'TATI', 'ULTRO T.7', 5900, 1950, 2700, 3310, 1100, 0, 0.35, [WHITE, 0x2a62a8], LIGHT],
};

export const VEHICLE_DEFS: Record<string, VehicleDef> = {};
/** How many wheels it stands on: trucks and buses have double ones at the back. */
export const wheelsOf = (d: VehicleDef): number => (d.type === 'motorcycle' ? 2 : d.trike ? 3 : d.heavy ? 6 : 4);
/** Taxis, angkot, Jeklungko and bajaj. */
export const isPublic = (d: VehicleDef): boolean => /^(taxi|angkot|jeklungko|bajaj)$/.test(d.livery ?? '');
/** Takes whoever is on foot where they want to go. */
export const isCab = (d: VehicleDef): boolean => d.livery === 'taxi' || d.livery === 'bajaj';
/** An angkot or Jeklungko: anybody may get in, and the driver keeps to the line and says where to get off. */
export const isLine = (d: VehicleDef): boolean => d.livery === 'angkot' || d.livery === 'jeklungko';
/**
 * May drive on toll roads and flyovers, the attendant's own no less than anybody's: cars, vans, pickups, buses and trucks.
 * Not motorbikes, bicycles, bajaj, angkot or Jeklungko.
 */
export const mayUseHighway = (d: VehicleDef): boolean => d.type === 'car' && !d.trike && !d.pedal && !isLine(d) && d.livery !== 'bajaj';
/** Takes the attendant or a passer-by along: a taxi, bajaj, angkot or Jeklungko. */
export const takesFares = (d: VehicleDef): boolean => isCab(d) || isLine(d);
const add = (key: string, r: Row, type: VehicleType, minRadius: number, more: Partial<VehicleDef> = {}) => {
  const [label, maker, model, l, w, h, wb, front, fee, weight, colors] = r;
  VEHICLE_DEFS[key] = { label, badge: [maker, model], model: key, type, fee, weight, colors, patience: 32, skill: 0.6, ...spec(l, w, h, wb, front, minRadius), ...more };
};
for (const [k, r] of Object.entries(BIKES)) add(k, r, 'motorcycle', 1.2, { patience: 27, skill: 0.66, ...(r[8] < 2000 ? { pedal: true } : {}) });
const LONG = new Set(['innova', 'zenix', 'fortuner', 'crv', 'pajero']);
const TOO_LONG = new Set(['hilux', 'hiluxSc', 'formo']); // over 5 m: longer than a bay
for (const [k, r] of Object.entries(CARS)) add(k, r, 'car', LONG.has(k) ? 3.65 : r[3] > 4450 ? 3.8 : 4.2, {
  ...(LONG.has(k) ? { long: true } : {}), ...(TOO_LONG.has(k) ? { trafficOnly: true } : {}),
  patience: r[8] > 6000 ? 26 : r[9] < 2 ? 36 : 32, skill: r[8] > 6000 ? 0.42 : r[8] < 5000 ? 0.62 : 0.55 });
for (const [k, r] of Object.entries(HEAVY)) add(k, r as unknown as Row, 'car', (r[6] / 1000) * 1.7, { patience: 0, skill: 1, trafficOnly: true, minRoad: r[11], heavy: true });

const service = (key: string, base: string, more: Partial<VehicleDef>) => {
  VEHICLE_DEFS[key] = { ...VEHICLE_DEFS[base], fee: 0, patience: 0, skill: 1, trafficOnly: true, ...more };
};
// Public transport. The taxis park like any saloon; with the bajaj they also wait at famous places. All of them now and then stand in a mapped parking area.
const taxi = (key: string, label: string, color: number, weight: number) => service(key, 'mpv', {
  label, model: 'taxi', livery: 'taxi', badge: ['VIUS', ''], colors: [color], weight, yellowPlate: true, driver: 'Sopir taksi',
  trafficOnly: false, fee: 5000, patience: 32, skill: 0.72, ...spec(4410, 1700, 1475, 2550, 895, 4.2) });
taxi('taxi', 'Taksi Bluberd', 0x2f8cf0, 1.4);
taxi('taxiWhite', 'Taksi Bluberd Putih', WHITE, 0.7);
taxi('taxiBlack', 'Taksi Bluberd Hitam', 0x101113, 0.6);
const VAN = { yellowPlate: true, noStop: true, driver: 'Sopir angkot', ...spec(3720, 1560, 1825, 1970, 870, 4.3) };
service('angkot', 'pickup', { ...VAN, label: 'Angkot Jakarta', model: 'angkot', livery: 'angkot', colors: [0xff6a08], weight: 1.8 });
service('jeklungko', 'pickup', { ...VAN, label: 'Angkot Jeklungko', model: 'jeklungko', livery: 'jeklungko', badge: ['', ''], colors: [WHITE], weight: 1.8 });
service('bajaj', 'pickup', { label: 'Bajaj', model: 'bajaj', livery: 'bajaj', badge: ['', ''], colors: [0x0f74ea], weight: 2.2, trike: true, yellowPlate: true, noStop: true, driver: 'Sopir bajaj', ...spec(2635, 1300, 1700, 2000, 230, 2.9) });
service('truck', 'canter74', { label: 'Truk Indomerat', model: 'canterBox', livery: 'indomerat', colors: [WHITE], weight: 0.8, height: 2.75 });
service('courier', 'dutro130', { label: 'Truk J&D', model: 'dutroBox', livery: 'jnd', colors: [WHITE], weight: 0.8, height: 2.75 });
// Patrols: only ever sent out by the patrol schedule, never picked at random.
service('police', 'suv', { label: 'Patroli Polisi', livery: 'police', colors: [WHITE], weight: 0, patrol: 'police' });
service('policeBike', 'underbone', { label: 'Motor Polisi', livery: 'police', colors: [WHITE], weight: 0, patrol: 'police' });
service('armyTruck', 'canter74', { label: 'Truk TNI', model: 'canterArmy', livery: 'army', colors: [0x4b5532], weight: 0, height: 2.6, patrol: 'army', minRoad: undefined });
service('armyJeep', 'suv', { label: 'Jip TNI', model: 'suv', livery: 'army', colors: [0x4b5532], weight: 0, patrol: 'army' });

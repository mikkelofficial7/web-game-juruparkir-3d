// Geographic settings. This is the only place in the code base with coordinates.

import type { GeoLocation, RoadClass } from './types';

export const GEO = {
  /** Radius of the OSM extract around a location, in metres. */
  radius: 500,
  // Public Overpass mirrors (all send CORS headers). The busy main servers
  // often refuse with 429, so a less loaded mirror goes first.
  endpoints: [
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
  ],
  requestTimeoutMs: 45000,
  cacheName: 'parkir-osm-v1',
  minBuildings: 25,
};

/**
 * The playable addresses. OSM has no house numbers for these, so each point is
 * the matching stretch of the street (same RW), and the lot is placed on it.
 * Adding one? Add its kelurahan to KELURAHAN below too: all steps are in RULE.md, section 3.
 */
export const LOCATIONS: GeoLocation[] = [
  {
    id: 'kemang', label: 'Kemang - Jaksel', street: 'Kemang Raya', lat: -6.2704045, lon: 106.8154431, snapshot: 'osm/kemang.json',
    address: 'Jl. Kemang Raya No.128, RT.3/RW.2, Bangka, Mampang Prapatan, Jakarta Selatan 12730',
  },
  {
    id: 'cengkareng', label: 'Cengkareng - Jakbar', street: 'Masjid Nurul Amal', lat: -6.148, lon: 106.7322, snapshot: 'osm/cengkareng.json',
    address: 'Jl. Nurul Amal Raya No.63, RT.15/RW.5, Cengkareng Timur, Jakarta Barat 11730',
  },
  {
    id: 'kelapagading', label: 'Kelapa Gading - Jakut', street: 'Boulevard Raya', lat: -6.1715618, lon: 106.8982915, snapshot: 'osm/kelapagading.json',
    address: 'Jl. Boulevard Raya No.10–11, RT.10/RW.15, Kelapa Gading Timur, Jakarta Utara 14240',
  },
];

/** Carriageway width (m) when OSM has no width/lanes tag. */
export const ROAD_WIDTH: Record<RoadClass, number> = {
  primary: 13,
  secondary: 10.5,
  tertiary: 8,
  residential: 6,
  living: 4.4,
  service: 4.2,
  path: 1.8,
};

/**
 * The kelurahan within about 4 km of the start places: code (Kemendagri), name and centre,
 * all as BMKG gives them. BMKG forecasts by kelurahan, not by coordinates.
 * Rows for a new place: npm run kelurahan -- <location id> <kecamatan codes>
 */
export const KELURAHAN: ReadonlyArray<readonly [code: string, name: string, lat: number, lon: number]> = [
  ['31.74.03.1002', 'Bangka', -6.2632, 106.8183],
  ['31.74.06.1005', 'Cipete Selatan', -6.2728, 106.8051],
  ['31.74.07.1010', 'Cipete Utara', -6.2617, 106.8044],
  ['31.74.04.1006', 'Pejaten Barat', -6.273, 106.8353],
  ['31.74.04.1003', 'Cilandak Timur', -6.2912, 106.8128],
  ['31.74.07.1007', 'Pulo', -6.2533, 106.802],
  ['31.74.03.1003', 'Pela Mampang', -6.2485, 106.8171],
  ['31.74.06.1004', 'Gandaria Selatan', -6.2709, 106.793],
  ['31.74.04.1002', 'Jati Padang', -6.2883, 106.8311],
  ['31.74.03.1004', 'Tegal Parang', -6.2488, 106.8292],
  ['31.74.06.1001', 'Cilandak Barat', -6.2905, 106.7972],
  ['31.74.07.1009', 'Gandaria Utara', -6.2578, 106.791],
  ['31.74.07.1008', 'Petogogan', -6.2432, 106.8112],
  ['31.74.07.1001', 'Melawai', -6.2456, 106.8022],
  ['31.74.04.1004', 'Ragunan', -6.2988, 106.8212],
  ['31.74.03.1001', 'Mampang Prapatan', -6.2428, 106.8286],
  ['31.74.04.1001', 'Pasar Minggu', -6.2899, 106.8394],
  ['31.74.07.1005', 'Rawa Barat', -6.2364, 106.8131],
  ['31.74.04.1005', 'Pejaten Timur', -6.2802, 106.8483],
  ['31.74.07.1003', 'Kramat Pela', -6.2447, 106.7924],
  ['31.74.03.1005', 'Kuningan Barat', -6.236, 106.8221],
  ['31.73.01.1006', 'Cengkareng Timur', -6.1413, 106.7356],
  ['31.73.01.1001', 'Cengkareng Barat', -6.1387, 106.7238],
  ['31.73.01.1003', 'Rawa Buaya', -6.1629, 106.7364],
  ['31.73.01.1005', 'Kapuk', -6.1422, 106.7541],
  ['31.73.01.1002', 'Duri Kosambi', -6.17, 106.7192],
  ['31.73.08.1001', 'Kembangan Utara', -6.1723, 106.7425],
  ['31.73.01.1004', 'Kedaung Kali Angke', -6.1526, 106.7586],
  ['31.73.06.1001', 'Kalideres', -6.1492, 106.6988],
  ['31.73.06.1005', 'Pegadungan', -6.1328, 106.7024],
  ['31.73.06.1002', 'Semanan', -6.1662, 106.7024],
  ['31.73.06.1003', 'Tegal Alur', -6.1165, 106.7159],
  ['31.72.06.1001', 'Kelapa Gading Timur', -6.1684, 106.9036],
  ['31.75.02.1001', 'Pulo Gadung', -6.183, 106.8989],
  ['31.72.06.1003', 'Kelapa Gading Barat', -6.1555, 106.8953],
  ['31.75.02.1006', 'Kayu Putih', -6.1794, 106.8837],
  ['31.72.06.1002', 'Pegangsaan Dua', -6.1641, 106.9147],
  ['31.75.02.1007', 'Jati', -6.1945, 106.897],
  ['31.75.06.1002', 'Rawa Terate', -6.1845, 106.9204],
  ['31.71.05.1001', 'Cempaka Putih Timur', -6.176, 106.8717],
  ['31.75.02.1005', 'Rawamangun', -6.1959, 106.8824],
  ['31.72.02.1002', 'Sunter Jaya', -6.1514, 106.8768],
  ['31.75.02.1004', 'Jatinegara Kaum', -6.2023, 106.9015],
  ['31.71.05.1002', 'Cempaka Putih Barat', -6.1799, 106.8638],
  ['31.75.06.1007', 'Cakung Barat', -6.1731, 106.9347],
  ['31.75.06.1001', 'Jatinegara', -6.2034, 106.9161],
];

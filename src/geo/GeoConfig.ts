// Geographic settings: the start places. Coordinates of real places are in LandmarkData and TransitData, written by scripts.

import type { GeoLocation, RoadClass } from './types';

export const GEO = {
  /** Radius of the start area, ready before play begins, in metres. */
  radius: 500,
  /** The map ships with the game this far around a start place, and is shown this far around the player where it is known. */
  reach: 1200,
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
 * The open ones are by the official parking of their landmark (`beside`).
 * Adding one? Add its kelurahan to KELURAHAN below too: all steps are in RULE.md, section 3.
 */
/** Room under a building that stands over a street, in metres. */
export const OVER_STREET = 5.4;

export const LOCATIONS: GeoLocation[] = [
  {
    id: 'langsat', label: 'Taman Langsat - Jaksel', street: 'Langsat I', lat: -6.245674, lon: 106.793175, snapshot: 'osm/langsat.json', around: 'osm/langsat-around.json', beside: true, fresh: true,
    address: 'Jl. Langsat I, Kramat Pela, Kebayoran Baru, Jakarta Selatan 12130',
  },
  {
    id: 'monas', label: 'Monas - Jakpus', street: 'Medan Merdeka Selatan', lat: -6.180199, lon: 106.826747, snapshot: 'osm/monas.json', around: 'osm/monas-around.json', beside: true, fresh: true,
    address: 'Jl. Medan Merdeka Selatan, Gambir, Jakarta Pusat 10110',
  },
  {
    // An unnamed street of the mall's grounds, by its car park.
    id: 'centralpark', label: 'Central Park - Jakbar', street: '', lat: -6.176843, lon: 106.792037, snapshot: 'osm/centralpark.json', around: 'osm/centralpark-around.json', beside: true, fresh: true,
    address: 'Jl. Letjen S. Parman Kav.28, Tanjung Duren Selatan, Grogol Petamburan, Jakarta Barat 11470',
  },
  {
    id: 'ancol', label: 'Ancol - Jakut', street: '', lat: -6.127415, lon: 106.840669, snapshot: 'osm/ancol.json', beside: true, closed: true,
    address: 'Jl. Lodan Timur No.7, Ancol, Pademangan, Jakarta Utara 14430',
  },
  {
    id: 'blokm', label: 'Blok M - Jaksel', street: 'Melawai Raya', lat: -6.2451131, lon: 106.79976, snapshot: 'osm/blokm.json', closed: true,
    address: 'Jl. Melawai Raya, Melawai, Kebayoran Baru, Jakarta Selatan 12160',
  },
  {
    id: 'glodok', label: 'Glodok - Jakbar', street: 'Hayam Wuruk', lat: -6.1459639, lon: 106.8155684, snapshot: 'osm/glodok.json', closed: true,
    address: 'Jl. Hayam Wuruk, Mangga Besar, Taman Sari, Jakarta Barat 11180',
  },
  {
    id: 'kemang', label: 'Kemang - Jaksel', street: 'Kemang Raya', lat: -6.2704045, lon: 106.8154431, snapshot: 'osm/kemang.json', closed: true,
    address: 'Jl. Kemang Raya No.128, RT.3/RW.2, Bangka, Mampang Prapatan, Jakarta Selatan 12730',
  },
  {
    id: 'cengkareng', label: 'Cengkareng - Jakbar', street: 'Masjid Nurul Amal', lat: -6.148, lon: 106.7322, snapshot: 'osm/cengkareng.json', closed: true,
    address: 'Jl. Nurul Amal Raya No.63, RT.15/RW.5, Cengkareng Timur, Jakarta Barat 11730',
  },
  {
    id: 'kelapagading', label: 'Kelapa Gading - Jakut', street: 'Boulevard Raya', lat: -6.1715618, lon: 106.8982915, snapshot: 'osm/kelapagading.json', closed: true,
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
  ['31.74.07.1002', 'Gunung', -6.2359, 106.7928],
  ['31.74.07.1004', 'Selong', -6.2342, 106.8046],
  ['31.74.07.1006', 'Senayan', -6.2268, 106.8104],
  ['31.74.05.1006', 'Kebayoran Lama Selatan', -6.2546, 106.7801],
  ['31.74.05.1001', 'Kebayoran Lama Utara', -6.2461, 106.7768],
  ['31.74.05.1005', 'Grogol Selatan', -6.2297, 106.7814],
  ['31.74.05.1003', 'Cipulir', -6.2379, 106.7732],
  ['31.71.07.1001', 'Gelora', -6.2163, 106.8015],
  ['31.74.05.1004', 'Grogol Utara', -6.2172, 106.7871],
  ['31.73.03.1007', 'Glodok', -6.145, 106.8132],
  ['31.73.03.1005', 'Mangga Besar', -6.1448, 106.8183],
  ['31.73.03.1006', 'Keagungan', -6.1512, 106.8143],
  ['31.73.04.1001', 'Tambora', -6.1446, 106.8088],
  ['31.73.03.1004', 'Tangki', -6.1462, 106.8231],
  ['31.73.03.1008', 'Pinangsia', -6.1371, 106.8158],
  ['31.73.04.1004', 'Tanah Sereal', -6.154, 106.8098],
  ['31.73.03.1002', 'Krukut', -6.157, 106.815],
  ['31.73.04.1010', 'Roa Malaka', -6.1364, 106.8095],
  ['31.73.03.1003', 'Maphar', -6.156, 106.8212],
  ['31.73.03.1001', 'Taman Sari', -6.1536, 106.8245],
  ['31.73.04.1008', 'Jembatan Lima', -6.1449, 106.8038],
  ['31.73.04.1005', 'Krendang', -6.1502, 106.804],
  ['31.71.02.1005', 'Mangga Dua Selatan', -6.1421, 106.8283],
  ['31.73.04.1003', 'Duri Utara', -6.1543, 106.8049],
  ['31.73.04.1009', 'Pekojan', -6.1373, 106.804],
  ['31.71.02.1002', 'Karang Anyar', -6.154, 106.8291],
  ['31.73.04.1011', 'Duri Selatan', -6.159, 106.805],
  ['31.73.04.1006', 'Jembatan Besi', -6.1519, 106.7978],
  ['31.71.02.1003', 'Kartini', -6.1532, 106.8331],
  ['31.71.01.1003', 'Petojo Utara', -6.1654, 106.8153],
  ['31.73.04.1007', 'Angke', -6.1455, 106.7958],
  ['31.73.04.1002', 'Kali Anyar', -6.1577, 106.799],
  ['31.71.01.1005', 'Kebon Kelapa', -6.1642, 106.8245],
  ['31.71.01.1006', 'Duri Pulo', -6.1634, 106.8046],
  ['31.71.02.1004', 'Gunung Sahari Utara', -6.1492, 106.8383],
  ['31.72.05.1002', 'Pademangan Barat', -6.1349, 106.8368],
  ['31.73.02.1001', 'Grogol', -6.1618, 106.7943],
  ['31.71.02.1001', 'Pasar Baru', -6.166, 106.8345],
  ['31.71.01.1002', 'Cideng', -6.173, 106.8083],
  ['31.73.02.1006', 'Jelambar Baru', -6.1491, 106.7872],
  ['31.71.01.1004', 'Petojo Selatan', -6.1748, 106.8164],
  ['31.72.05.1003', 'Ancol', -6.1239, 106.8343],
  ['31.72.02.1006', 'Sunter Agung', -6.1381, 106.8621],
  ['31.72.02.1003', 'Papanggo', -6.129, 106.8711],
  ['31.71.03.1002', 'Kebon Kosong', -6.1582, 106.8535],
  ['31.71.03.1005', 'Gunung Sahari Selatan', -6.1593, 106.844],
  ['31.73.02.1003', 'Tomang', -6.1717, 106.7965],
  ['31.71.01.1001', 'Gambir', -6.1764, 106.8267],
  ['31.72.05.1001', 'Pademangan Timur', -6.1423, 106.8478],
  ['31.73.02.1004', 'Jelambar', -6.1594, 106.7858],
  ['31.71.03.1001', 'Kemayoran', -6.1647, 106.8454],
  ['31.71.06.1005', 'Kebon Sirih', -6.1851, 106.8308],
  ['31.71.06.1004', 'Gondangdia', -6.1918, 106.8294],
  ['31.71.07.1007', 'Kampung Bali', -6.1852, 106.8161],
  ['31.71.07.1006', 'Kebon Kacang', -6.1903, 106.8172],
  ['31.71.04.1005', 'Kwitang', -6.1832, 106.8402],
  ['31.71.04.1001', 'Senen', -6.1761, 106.8396],
  ['31.71.06.1003', 'Cikini', -6.1914, 106.8394],
  ['31.71.07.1005', 'Kebon Melati', -6.1971, 106.816],
  ['31.71.04.1004', 'Kramat', -6.1835, 106.8463],
  ['31.71.06.1001', 'Menteng', -6.2009, 106.8339],
  ['31.71.08.1004', 'Tanah Tinggi', -6.1792, 106.8492],
  ['31.71.04.1006', 'Bungur', -6.1716, 106.848],
  ['31.71.04.1002', 'Kenari', -6.1936, 106.8467],
  ['31.71.07.1004', 'Petamburan', -6.1969, 106.806],
  ['31.71.07.1003', 'Karet Tengsin', -6.2071, 106.8166],
  ['31.71.04.1003', 'Paseban', -6.1934, 106.8526],
  ['31.71.08.1002', 'Kampung Rawa', -6.1795, 106.8555],
  ['31.71.08.1003', 'Galur', -6.1762, 106.8554],
  ['31.71.06.1002', 'Pegangsaan', -6.202, 106.8481],
  ['31.71.08.1001', 'Johar Baru', -6.1857, 106.857],
  ['31.71.07.1002', 'Bendungan Hilir', -6.2086, 106.809],
  ['31.73.02.1005', 'Tanjung Duren Selatan', -6.1794, 106.7886],
  ['31.73.02.1002', 'Tanjung Duren Utara', -6.1728, 106.7833],
  ['31.73.07.1004', 'Jatipulo', -6.1788, 106.8038],
  ['31.73.07.1005', 'Kemanggisan', -6.1899, 106.7914],
  ['31.73.07.1003', 'Kota Bambu Utara', -6.1836, 106.8034],
  ['31.73.07.1006', 'Kota Bambu Selatan', -6.1873, 106.8034],
  ['31.73.05.1005', 'Duri Kepa', -6.1761, 106.7739],
  ['31.73.07.1002', 'Slipi', -6.194, 106.8014],
  ['31.73.07.1001', 'Palmerah', -6.201, 106.7895],
  ['31.73.05.1001', 'Kebon Jeruk', -6.195, 106.7721],
  ['31.73.02.1007', 'Wijaya Kusuma', -6.1548, 106.7759],
  ['31.73.05.1007', 'Kedoya Selatan', -6.1825, 106.7604],
  ['31.73.05.1006', 'Kedoya Utara', -6.1686, 106.761],
  ['31.73.05.1002', 'Sukabumi Utara', -6.2088, 106.7776],
];

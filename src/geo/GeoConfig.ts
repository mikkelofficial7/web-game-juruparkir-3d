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

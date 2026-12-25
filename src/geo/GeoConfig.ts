// Geographic settings. This is the only place in the code base with coordinates.

import type { GeoLocation, RoadClass } from './types';

export const GEO = {
  /** Radius of the OSM extract around a location, in metres. */
  radius: 500,
  endpoints: [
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
    id: 'cipete', label: 'Cipete', street: 'Cipete Raya', lat: -6.2778078, lon: 106.8022109, snapshot: 'osm/cipete.json',
    address: 'Jl. Cipete Raya No.5, RT.5/RW.4, Cipete Sel., Kec. Cilandak, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12410',
  },
  {
    id: 'tebet', label: 'Tebet', street: 'Tebet Raya', lat: -6.2300698, lon: 106.8507066, snapshot: 'osm/tebet.json',
    address: 'Jl. Tebet Raya No.30 A, RT.2/RW.2, Tebet Bar., Kec. Tebet, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12810',
  },
  {
    id: 'fatmawati', label: 'Fatmawati', street: 'RS Fatmawati', lat: -6.294092, lon: 106.7950921, snapshot: 'osm/fatmawati.json',
    address: '5, Jl. RS. Fatmawati Raya No.35, RT.5/RW.4, Cilandak Bar., Kec. Cilandak, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12440',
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

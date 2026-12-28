// Data exchanged between the geographic pipeline and the rest of the game.

import type { P2 } from './geometry2d';

export interface GeoLocation {
  id: string;
  label: string;
  address: string;
  /** The lot must front onto a street whose name contains this. */
  street: string;
  lat: number;
  lon: number;
  /** Bundled extract under /public, used without any network API. */
  snapshot?: string;
}

// --- Raw Overpass JSON (only the fields we read) ---
export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  nodes?: number[];
  geometry?: Array<{ lat: number; lon: number } | null>;
  members?: Array<{ type: string; role: string; geometry?: Array<{ lat: number; lon: number } | null> }>;
}
export interface OsmExtract {
  elements: OsmElement[];
}

// --- Parsed, metric map ---
export type RoadClass = 'primary' | 'secondary' | 'tertiary' | 'residential' | 'living' | 'service' | 'path';

export interface Road {
  id: number;
  cls: RoadClass;
  name: string;
  pts: P2[];
  nodeIds: number[];
  width: number; // carriageway width in metres
  widthTagged: boolean;
  oneway: 0 | 1 | -1;
  sidewalk: boolean;
  drivable: boolean;
}

export type BuildingUse = 'house' | 'shophouse' | 'commercial' | 'office' | 'apartments' | 'civic' | 'mosque' | 'industrial';

/** Public places built in a style of their own (see world/Facilities). */
export type Facility = 'police' | 'fire' | 'church' | 'temple' | 'school' | 'mall' | 'restaurant' | 'market' | 'parking' | 'government';

/** Places with their own icon on the maps. */
export type MarkKind = 'school' | 'health' | 'workshop';

export interface Building {
  id: number;
  ring: P2[];
  use: BuildingUse;
  name: string;
  levels: number;
  height: number;
  heightTagged: boolean;
  mark?: MarkKind;
  /** Part of a hospital: a public one (RSUD) or any other. */
  hospital?: 'public' | 'private';
  facility?: Facility;
  /** The main building of a hospital or facility, with the entrance and the signs. */
  lead?: boolean;
  /** Colours mapped by hand (`building:colour`, `roof:colour`), as 0xrrggbb. */
  colour?: number;
  roofColour?: number;
  /** Names of shops mapped as points inside this building. */
  tenants?: string[];
}

export type AreaKind = 'park' | 'grass' | 'water' | 'parking' | 'pitch';
export interface Area {
  id: number;
  kind: AreaKind;
  ring: P2[];
}

export interface Waterway {
  id: number;
  pts: P2[];
  width: number;
}

export type PoiKind = 'shop' | 'convenience' | 'food' | 'crossing' | 'signals' | 'tree' | 'parking_entrance' | 'fuel' | 'mosque' | 'other';
export interface Poi {
  id: number;
  kind: PoiKind;
  name: string;
  at: P2;
  mark?: MarkKind;
  hospital?: 'public' | 'private';
  facility?: Facility;
}

export interface MapData {
  roads: Road[];
  buildings: Building[];
  areas: Area[];
  waterways: Waterway[];
  pois: Poi[];
  radius: number;
}

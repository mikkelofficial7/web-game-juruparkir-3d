// Data exchanged between the geographic pipeline and the rest of the game.

import type { P2 } from './geometry2d';
import type { Coast } from './Coast';
import type { Look } from './CityPlaces';
import type { LandmarkId, PlacedLandmark } from './Landmarks';

export interface GeoLocation {
  id: string;
  label: string;
  address: string;
  /** Shown with the "Baru" badge, for as long as the one on the cover (date in index.html). */
  fresh?: true;
  /** No longer offered in the list; a shift in progress there goes on. */
  closed?: true;
  /** The lot must front onto a street whose name contains this. */
  street: string;
  /** The lot goes to the frontage nearest to the point (by an official parking area), not the liveliest one around, and never in the place of a building. */
  beside?: true;
  lat: number;
  lon: number;
  /** Bundled extract under /public, used without any network API. */
  snapshot?: string;
  /** The map from there out to GEO.reach, loaded once play has begun. */
  around?: string;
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
  /** A food hall. */
  hall?: true;
  hotel?: true;
  /** The main building of a hospital or facility, with the entrance and the signs. */
  lead?: boolean;
  /** Colours mapped by hand (`building:colour`, `roof:colour`), as 0xrrggbb. */
  colour?: number;
  roofColour?: number;
  /** Names of shops mapped as points inside this building. */
  tenants?: string[];
  /** A well-known building, drawn after the real one (see CityPlaces). */
  look?: Look;
  /** Stands on columns: people and traffic pass below. */
  open?: true;
  /** Opening in the middle of a raised building. */
  hole?: P2[];
  /** Solid part of a real place with its own model (see Landmarks): not drawn as an ordinary building. */
  landmark?: LandmarkId;
}

export type AreaKind = 'park' | 'grass' | 'water' | 'parking' | 'pitch';
export interface Area {
  id: number;
  kind: AreaKind;
  ring: P2[];
  /** Not for the public (parking of staff or residents). */
  closed?: true;
}

export interface Waterway {
  id: number;
  pts: P2[];
  width: number;
}

export type PoiKind = 'shop' | 'convenience' | 'food' | 'crossing' | 'signals' | 'tree' | 'parking' | 'fuel' | 'mosque' | 'other';
export interface Poi {
  id: number;
  kind: PoiKind;
  /** A food hall. */
  hall?: true;
  /** Parking that is not for the public. */
  closed?: true;
  name: string;
  at: P2;
  mark?: MarkKind;
  hospital?: 'public' | 'private';
  facility?: Facility;
}

/** What empty land is made of. */
export type PlotKind = 'dark' | 'light' | 'cement' | 'weeds';
export interface PlotProp extends P2 {
  key: 'treeRound' | 'treeWide' | 'palm' | 'banana' | 'shrub' | 'bin' | 'pole';
  /** Room it takes (m). */
  r: number;
  yaw: number;
  scale: number;
}
/** One block of empty land: its ground, fading out between the two outlines, and what grows and lies there. */
export interface Plot {
  kind: PlotKind;
  inner: P2[];
  outer: P2[];
  props: PlotProp[];
  rocks: Array<P2 & { r: number; yaw: number }>;
  /** Cables from pole to pole along an alley, as numbers of `props`. */
  wires: Array<[number, number]>;
  /** Reaches over the water's edge: no ground of its own. */
  shore?: true;
}

export interface MapData {
  roads: Road[];
  buildings: Building[];
  areas: Area[];
  waterways: Waterway[];
  pois: Poi[];
  radius: number;
  /** Real places with a model of their own standing on this stretch. */
  landmarks?: PlacedLandmark[];
  /** Grounds laid out by such a model, here or next door: no street furniture. */
  clear?: P2[][];
  /** The landmark each of those grounds belongs to. */
  clearOf?: LandmarkId[];
  /** Blocks laid out on empty land (see Kampung). */
  plots?: Plot[];
  /** Where the land ends; known on the starting area, for the whole city. */
  coast?: Coast;
}

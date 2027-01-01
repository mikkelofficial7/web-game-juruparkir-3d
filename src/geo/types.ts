// Data exchanged between the geographic pipeline and the rest of the game.

import type { P2 } from './geometry2d';
import type { Coast } from './Coast';
import type { CityId } from './Cities';
import type { Look } from './CityPlaces';
import type { HighMap } from './Highways';
import type { LandmarkId, PlacedLandmark } from './Landmarks';

export interface GeoLocation {
  id: string;
  label: string;
  address: string;
  /** Shown with the "Baru" badge, for as long as the one on the cover (date in index.html). */
  fresh?: true;
  /** The city whose map is loaded and played in. */
  city: CityId;
  /** The lot must front onto a street whose name contains this. */
  street: string;
  /** The lot goes to the frontage nearest to the point (by an official parking area), not the liveliest one around, and never in the place of a building. */
  beside?: true;
  lat: number;
  lon: number;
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

/** Everyday services with a building style of their own, and nothing else that sets them apart (see geo/Services). */
export type Service = 'bank' | 'clinic' | 'pharmacy' | 'post' | 'library' | 'supermarket' | 'dealer' | 'warehouse' | 'substation' | 'pump' | 'tank' | 'sports';

/** Places with their own icon on the maps. */
/** Shops to walk into for clothes, shoes or a haircut (geo/Boutiques, world/Shop). */
export type Boutique = 'clothes' | 'shoes' | 'barber';
export type MarkKind = 'school' | 'health' | 'workshop' | 'store' | Boutique;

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
  service?: Service;
  /** A food hall. */
  hall?: true;
  hotel?: true;
  /** The main building of a hospital or facility, with the entrance and the signs. */
  lead?: boolean;
  /** Colours mapped by hand (`building:colour`, `roof:colour`), as 0xrrggbb. */
  colour?: number;
  roofColour?: number;
  /** A convenience store, or a building with one in it. */
  store?: true;
  /** A clothes or shoe shop or a barber's, or a building with one in it: people walk in (world/Shop). */
  boutique?: Boutique;
  /** A barber's mapped in the same building as its clothes or shoe shop: on the floor above it. */
  upstairs?: 'barber';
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
  /** Middle of the mapped outline, for a piece left of it where a street was cut out (ClearStreets): the map tile holding it owns them all. */
  origin?: P2;
}

export type AreaKind = 'park' | 'grass' | 'water' | 'parking' | 'pitch';
export interface Area {
  id: number;
  kind: AreaKind;
  ring: P2[];
  /** Not for the public (parking of staff or residents). */
  closed?: true;
  /** A children's playground. */
  play?: true;
  /** Open field or wet land: grass, hardly a tree. */
  field?: true;
  /** Long, slim water: a river. */
  river?: true;
  /** Sides of the outline that are only where a map tile ends. */
  cut?: boolean[];
}

export interface Waterway {
  id: number;
  pts: P2[];
  width: number;
}

/** A small bridge of the game, from bank to bank. */
export interface Bridge {
  a: P2;
  b: P2;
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
  /** The building a clothes or shoe shop is in. */
  home?: number;
  hospital?: 'public' | 'private';
  facility?: Facility;
  service?: Service;
  /** A bus stop, a charging point for cars or a cash machine out in the open. */
  stand?: 'bus' | 'charge' | 'atm';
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
  /** A roadside pump on this block, its front towards the street (see MiniFuel). */
  mini?: P2 & { yaw: number };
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
  /** Small bridges over the long waters (see Bridges). */
  bridges?: Bridge[];
  /** Real places with a model of their own standing on this stretch. */
  landmarks?: PlacedLandmark[];
  /** Grounds laid out by such a model, here or next door: no street furniture. */
  clear?: P2[][];
  /** The landmark each of those grounds belongs to. */
  clearOf?: LandmarkId[];
  /** Blocks laid out on empty land (see Kampung). */
  plots?: Plot[];
  /** The streets and buildings here and a little beyond the edges, whatever is loaded next door: tells city from open country. */
  town?: Pick<MapData, 'roads' | 'buildings'>;
  /** Toll roads, flyovers, busways, footbridges, railways and power lines here and round about, whole (see Highways). */
  highs?: HighMap;
  /** Where the land ends; known on the starting area, for the whole city. */
  coast?: Coast;
}

// What the round map and the full map are drawn with: the ground (streets,
// buildings, parks, water, parking) and the marks on it.

import { walkInMarts } from '../geo/ParkingSpots';
import { shopEntry } from '../world/Shop';
import { walkInShops } from '../world/ShopList';
import { LANDMARKS, type LandmarkId } from '../geo/Landmarks';
import { centroid, signedArea, type P2 } from '../geo/geometry2d';
import { isBoutique } from '../geo/Boutiques';
import type { MapData, MarkKind, RoadClass } from '../geo/types';
import type { LotLayout } from '../sim/LotLayout';

export type BlipKind = 'direct' | 'pay' | 'fix' | 'food';
export interface Blip extends P2 {
  kind: BlipKind;
  /** Kept on the rim when it is further than the round map reaches. */
  far?: boolean;
}

/** Everything a map shows. */
export interface MapState {
  at: P2;
  /** Player's heading: forward = (sin h, cos h). */
  heading: number;
  /** Unit vector pointing north. */
  north: P2;
  maps: readonly MapData[];
  lot: LotLayout;
  blips: readonly Blip[];
  /** Other parking areas: a P each. */
  parking: readonly P2[];
  /** The famous places with an official parking area: a P beside the star. */
  official: ReadonlySet<LandmarkId>;
  /** Filling stations: a jerrycan each. */
  fuel: readonly P2[];
  /** Where the player wants to go: picked on the big map. */
  pin: P2 | null;
  /** How far that is along the streets (m). */
  pinFar?: () => number;
  /** The big map also goes beyond what is loaded: map only, of the tiles around a spot, as far as they are here; `fresh` runs when another has come. */
  sheets?: (at: P2, reach: number, fresh: () => void) => readonly MapData[];
  /** The borders of the five cities. */
  borders: ReadonlyArray<readonly P2[]>;
}

/** The city borders: dashed, over the streets. */
export function paintBorders(g: CanvasRenderingContext2D, borders: MapState['borders'], u: number): void {
  g.save();
  g.lineJoin = 'round';
  for (const [w, colour, dash] of [[4.5, 'rgba(20, 16, 10, 0.55)', []], [2.4, '#ff9d2e', [9, 6]]] as const) {
    g.lineWidth = w * u;
    g.strokeStyle = colour;
    g.setLineDash(dash.map((d) => d * u));
    for (const b of borders) {
      g.beginPath();
      b.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)));
      g.stroke();
    }
  }
  g.restore();
}

export const LAND = '#6d7a5c';
const COLORS = { park: '#4f7a41', grass: '#5d8249', pitch: '#5b8c55', water: '#4f7f99', parking: '#7d8794' } as const;
const BUILDING = '#a39a88';
const KERB = '#3b3f42';
const ROAD: Record<RoadClass, string> = { primary: '#e8dcb0', secondary: '#e4e0d2', tertiary: '#dcdcd6', residential: '#cfd0cc', living: '#cfd0cc', service: '#bdbfbc', path: '#a8a48f' };
export const BLIP: Record<Exclude<BlipKind, 'food'>, string> = { direct: '#ffd21f', pay: '#37d67a', fix: '#ff4d3d' };

type Box = [number, number, number, number];
const boxes = new WeakMap<object, Box>();
export function boxOf(o: object, pts: readonly P2[]): Box {
  let b = boxes.get(o);
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of pts) b = [Math.min(b[0], p.x), Math.min(b[1], p.z), Math.max(b[2], p.x), Math.max(b[3], p.z)];
    boxes.set(o, b);
  }
  return b;
}

export function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, u: number, border = '#0b0d10'): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 1.8 * u;
  g.strokeStyle = border;
  g.stroke();
}

/** A square badge with one letter. */
export function sign(g: CanvasRenderingContext2D, x: number, y: number, letter: string, color: string, r: number): void {
  g.fillStyle = '#ffffff';
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.fillStyle = color;
  g.fillRect(x - r * 0.82, y - r * 0.82, r * 1.64, r * 1.64);
  g.fillStyle = '#ffffff';
  g.font = `900 ${r * 1.5}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(letter, x, y + r * 0.1);
}

/** Food for sale here. */
export function burger(g: CanvasRenderingContext2D, x: number, y: number, u: number): void {
  dot(g, x, y, 6 * u, '#ff8a1f', u, '#ffffff');
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(x, y - 0.6 * u, 3.4 * u, Math.PI, 0);
  g.fill();
  g.fillRect(x - 3.4 * u, y + 0.4 * u, 6.8 * u, 1 * u);
  g.fillRect(x - 3 * u, y + 2.2 * u, 6 * u, 1.2 * u);
}

/** The chosen spot: a round, shining red pin with a golden rim and ball, its tip on the spot. As #goal in index.html. */
export function goalPin(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const body = (k: number) => {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-r * 0.25, -r * 0.75, -r * k, -r * 1.05, -r * k, -r * 1.75);
    g.arc(0, -r * 1.75, r * k, Math.PI, 0);
    g.bezierCurveTo(r * k, -r * 1.05, r * 0.25, -r * 0.75, 0, 0);
    g.closePath();
  };
  /** Lit from the upper left, as a ball is. */
  const ball = (cy: number, size: number, stops: Array<[number, string]>) => {
    const c = g.createRadialGradient(-size * 0.4, cy - size * 0.45, size * 0.05, 0, cy, size * 1.25);
    for (const [at, colour] of stops) c.addColorStop(at, colour);
    return c;
  };
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.ellipse(r * 0.35, -r * 0.05, r * 0.85, r * 0.26, -0.15, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.fill();
  g.lineJoin = 'round';
  body(1);
  g.lineWidth = r * 0.46;
  g.strokeStyle = '#4a2503';
  g.stroke();
  const rim = g.createLinearGradient(-r, -r * 2.7, r, 0);
  rim.addColorStop(0, '#fff0a8');
  rim.addColorStop(0.45, '#f2b01e');
  rim.addColorStop(1, '#94590a');
  g.lineWidth = r * 0.28;
  g.strokeStyle = rim;
  g.stroke();
  g.fillStyle = ball(-r * 1.75, r * 1.3, [[0, '#ff9c86'], [0.3, '#ea2a1f'], [0.7, '#b01009'], [1, '#5c0503']]);
  g.fill();
  g.beginPath();
  g.arc(0, -r * 1.75, r * 0.46, 0, Math.PI * 2);
  g.fillStyle = ball(-r * 1.75, r * 0.46, [[0, '#fffbe0'], [0.35, '#ffd04a'], [0.8, '#c47d0c'], [1, '#7c4a05']]);
  g.fill();
  // The gleam on the upper edge.
  g.beginPath();
  g.ellipse(-r * 0.42, -r * 2.32, r * 0.34, r * 0.16, -0.7, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255, 255, 255, 0.75)';
  g.fill();
  g.restore();
}

/** A filling station: white jerrycan on a red disc of radius `r`. */
export function jerrycan(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  dot(g, x, y, r, '#e0242b', r / 9, '#ffffff');
  const k = r / 10;
  const path = (pts: Array<[number, number]>) => {
    g.beginPath();
    pts.forEach(([a, b], i) => (i ? g.lineTo(x + a * k, y + b * k) : g.moveTo(x + a * k, y + b * k)));
  };
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.fillStyle = g.strokeStyle = '#ffffff';
  // Body with its cut-off corner, rounded by the outline.
  path([[-4, -2.2], [1.6, -2.2], [4, 0.4], [4, 6], [-4, 6]]);
  g.closePath();
  g.fill();
  g.lineWidth = 1.2 * k;
  g.stroke();
  // Handle on top and the spout at the cut-off corner.
  g.lineWidth = 1.5 * k;
  path([[-3.4, -2.6], [-3.4, -5.4], [0.6, -5.4], [0.6, -2.6]]);
  g.stroke();
  g.lineWidth = 2.3 * k;
  path([[3.2, -1.7], [4.9, -3.6]]);
  g.stroke();
  // The pressed cross on its side.
  g.lineWidth = 1.3 * k;
  g.strokeStyle = '#e0242b';
  path([[-2.1, 0.7], [2.1, 4.5]]);
  g.stroke();
  path([[2.1, 0.7], [-2.1, 4.5]]);
  g.stroke();
  g.restore();
}

const mosques = new WeakMap<MapData, Array<P2 & { big: boolean }>>();
/** Every masjid and musholla on a map. */
export function mosquesOf(m: MapData): ReadonlyArray<P2 & { big: boolean }> {
  let l = mosques.get(m);
  if (!l) mosques.set(m, (l = m.buildings.filter((b) => b.use === 'mosque').map((b) => ({ ...centroid(b.ring), big: Math.abs(signedArea(b.ring)) > 200 }))));
  return l;
}

/** A mosque: white dome and minarets on a green badge reaching `r` to each side. */
export function mosque(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const box = (s: number, color: string) => {
    g.beginPath();
    g.roundRect(x - r * s, y - r * s, r * 2 * s, r * 2 * s, r * 0.4 * s);
    g.fillStyle = color;
    g.fill();
  };
  box(1, '#ffffff');
  box(0.84, '#0f8a47');
  const k = r / 10;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.fillStyle = '#ffffff';
  g.beginPath();
  // Hall with an arched door, and the onion dome with its tip.
  g.moveTo(-4, 6);
  g.lineTo(-4, 1.4);
  g.lineTo(4, 1.4);
  g.lineTo(4, 6);
  g.lineTo(1.3, 6);
  g.lineTo(1.3, 4.6);
  g.arc(0, 4.6, 1.3, 0, Math.PI, true);
  g.lineTo(-1.3, 6);
  g.closePath();
  g.moveTo(-3, 0.7);
  g.bezierCurveTo(-4.8, -2.4, -1, -3.6, 0, -6.4);
  g.bezierCurveTo(1, -3.6, 4.8, -2.4, 3, 0.7);
  g.closePath();
  for (const s of [-1, 1]) {
    g.moveTo(s * 5 - s * 0.1, 6);
    g.lineTo(s * 6.6, 6);
    g.lineTo(s * 6.6, -2.2);
    g.lineTo(s * 5.75, -4.4);
    g.lineTo(s * 4.9, -2.2);
    g.closePath();
  }
  g.fill();
  g.restore();
}

/** A well-known place: white star on a purple disc of radius `r`. */
export function star(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r * 0.93, 0, Math.PI * 2);
  g.fillStyle = '#7a3fd1';
  g.fill();
  g.lineWidth = r * 0.14;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, k = r * (i % 2 ? 0.26 : 0.62);
    g.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k);
  }
  g.closePath();
  g.fillStyle = '#ffffff';
  g.fill();
}

export interface LandmarkMark extends P2 { id: LandmarkId; name: string }
const known = new WeakMap<MapData, LandmarkMark[]>();
/** The well-known places on a map; a part of a bigger one has no star of its own. */
export function landmarksOf(m: MapData): readonly LandmarkMark[] {
  let l = known.get(m);
  if (!l) known.set(m, (l = (m.landmarks ?? []).filter((p) => !LANDMARKS[p.id].part).map((p) => ({ x: p.x, z: p.z, id: p.id, name: LANDMARKS[p.id].name }))));
  return l;
}

/** The star of a famous place, and beside it a P where it has an official parking area. */
export function famousMark(g: CanvasRenderingContext2D, x: number, y: number, r: number, parking: boolean): void {
  star(g, x, y, r);
  if (parking) sign(g, x + r * 1.85, y, 'P', '#1f6feb', r * 0.8);
}

export interface CityMark extends P2 { name: string; transit: 'S' | 'T' | 'H' | null }
const city = new WeakMap<MapData, CityMark[]>();
/** Well-known buildings, stations (S), terminals (T) and haltes (H); one of a name within 200 m. */
export function cityOf(m: MapData): readonly CityMark[] {
  let l = city.get(m);
  if (!l) {
    l = [];
    for (const { look, lead, ring } of m.buildings) {
      if (!look || !lead || look.style === 'entrance') continue;
      const at = centroid(ring), transit = look.kind === 'station' ? 'S' : look.kind === 'terminal' ? 'T' : look.kind === 'halte' ? 'H' : null;
      if (!l.some((o) => o.name === look.name && o.transit === transit && Math.hypot(o.x - at.x, o.z - at.z) < 200)) l.push({ ...at, name: look.name, transit });
    }
    city.set(m, l);
  }
  return l;
}
export const TRANSIT_COLOUR = { S: '#1d3f7c', T: '#0f5a3c', H: '#1d6fd1' } as const;

export interface Mark extends P2 {
  mark: MarkKind;
  /** A minimarket with an official parking lot, which people can walk into. */
  big?: true;
}
/** So much larger is such a minimarket. */
export const BIG_MARK = 1.5;
/** Clothes and shoe shops and barbers: drawn as big as a filling station. */
export const asFuel = (kind: MarkKind): boolean => isBoutique(kind);
const marks = new WeakMap<MapData, Mark[]>();
/** Every school, hospital or clinic, workshop, convenience store, clothes and shoe shop on a map; the same kind within 30 m counts once. */
export function marksOf(m: MapData): readonly Mark[] {
  let l = marks.get(m);
  if (!l) {
    l = [...walkInMarts(m)].map((b): Mark => ({ ...centroid(b.ring), mark: 'store', big: true }));
    // Clothes and shoe shops and barbers only where people can walk in.
    for (const b of walkInShops(m)) {
      if (!b.upstairs) l.push({ ...(shopEntry(b) ?? centroid(b.ring)), mark: b.boutique! }); // at its door
      // Two shops in one building: each where it is mapped.
      else for (const mark of [b.boutique!, b.upstairs]) l.push({ ...(m.pois.find((p) => p.home === b.id && p.mark === mark)?.at ?? centroid(b.ring)), mark });
    }
    const all = [...m.buildings.map((b) => ({ mark: b.mark, at: b.mark && centroid(b.ring) })), ...m.pois].filter((o) => !isBoutique(o.mark));
    for (const { mark, at } of all) {
      if (mark && at && !l.some((o) => o.mark === mark && Math.hypot(o.x - at.x, o.z - at.z) < 30)) l.push({ x: at.x, z: at.z, mark });
    }
    marks.set(m, l);
  }
  return l;
}

/** The minimarket at the main lot. */
export const storeOf = (lot: LotLayout): P2 => ({ x: (lot.store.x0 + lot.store.x1) / 2, z: (lot.store.z0 + lot.store.z1) / 2 });

// Drawn for a disc of radius 10; the same paths are in the legend (index.html).
const MARKS: Record<MarkKind, { disc: string; ink: string; /** the border, where it is not in the colour of the picture */ rim?: string; path: string; turn: number }> = {
  school: { disc: '#80540a', ink: '#ffffff', turn: 0, path: 'M-6.8 5.6V-.6H-3.2V-2.2L0-4.700 3.200-2.200V-.6H6.800V5.600H1.300V2.400H-1.300V5.600ZM-.5-4.900V-8.200H3.400L2.500-7.100 3.400-6H.5V-4.900ZM-5.300 1.200h1.700v1.900h-1.700ZM3.600 1.200h1.700v1.900h-1.700ZM-.9-1.700h1.800v1.800h-1.800Z' },
  health: { disc: '#11c0f2', ink: '#000000', turn: 0, path: 'M-5.400 6.200V-6H5.400V6.200H1.500V3.600H-1.500V6.200ZM-1.100-4.600V-2.500H-3.200V-.3H-1.100V1.800H1.100V-.3H3.200V-2.500H1.100V-4.600Z' },
  workshop: { disc: '#000000', ink: '#ffffff', turn: Math.PI / 4, path: 'M-1.500-.4V6.200a1.500 1.500 0 0 0 3 0V-.4A3.900 3.900 0 0 0 1.600-7.400V-4L0-2.900-1.600-4V-7.400A3.900 3.900 0 0 0-1.500-.4Z' },
  store: { disc: '#00d5e0', ink: '#000000', rim: '#ffffff', turn: 0, path: 'M-5.600-6H5.600L7-1.700a1.750 1.600 0 0 1-3.500 0 1.750 1.600 0 0 1-3.500 0 1.750 1.600 0 0 1-3.500 0 1.750 1.600 0 0 1-3.500 0ZM-5.500 1H5.500V6H-5.500ZM1 2.200H3.900V6H1ZM-4 2.200H-.6V4.500H-4Z' },
  clothes: { disc: '#590404', ink: '#ffffff', turn: 0, path: 'M-2.04-5.44L-5.78-3.74-6.97-.51-4.59.51-3.91-1.02V5.44H3.91V-1.02L4.59.51 6.97-.51 5.78-3.74 2.04-5.44A2.04 1.7 0 0 1-2.04-5.44Z' },
  // A safety razor on grey, lying aslant.
  barber: { disc: '#a3a8ad', ink: '#000000', turn: Math.PI / 4, path: 'M-5.1-7.4H5.1Q5.9-7.4 5.9-6.6V-4.7H-5.9V-6.6Q-5.9-7.4-5.1-7.4ZM-4.9-3.9H4.9V-2.9H1.1V-1.7H-1.1V-2.9H-4.9ZM-1.5-1.1H1.5V6.5Q1.5 7.6 0 7.6Q-1.5 7.6-1.5 6.5Z' },
  shoes: { disc: '#696407', ink: '#ffffff', turn: 0, path: 'M-6.4-4.2H-2.8L.4-1.5 4-.3C6.1.2 6.8.9 6.8 2.1H-6.5ZM-6.7 2.8H6.8V3.5Q6.8 4.3 6 4.3H-5.9Q-6.7 4.3-6.7 3.5ZM-3.1-2.1a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0ZM-1.7-1.1a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0Z' },
};
const markPaths = new Map<MarkKind, Path2D>();

/** A school, hospital, workshop, convenience store, clothes or shoe shop: its picture on a disc of radius `r`. */
export function markAt(g: CanvasRenderingContext2D, x: number, y: number, kind: MarkKind, r: number): void {
  const m = MARKS[kind];
  dot(g, x, y, r, m.disc, r / 9, m.rim ?? m.ink);
  let p = markPaths.get(kind);
  if (!p) markPaths.set(kind, (p = new Path2D(m.path)));
  g.save();
  g.translate(x, y);
  g.rotate(m.turn);
  g.scale(r / 10, r / 10);
  g.fillStyle = m.ink;
  g.fill(p, 'evenodd');
  g.restore();
}

/** Half the size of the mark of the main lot, where the attendant starts (CSS pixels). */
export const HOME_MARK = 10;
/** The picture of the main lot, asked for when a map first needs it (there is no Image outside a browser). */
let picture: HTMLImageElement | null = null;
const faceOf = (): HTMLImageElement => {
  if (!picture) {
    picture = new Image();
    picture.src = './favicon.png';
  }
  return picture;
};
/** Runs once the picture of the main lot has come, for maps that are not drawn every frame. */
export function onHomeMark(f: () => void): void {
  const face = faceOf();
  if (face.complete) return;
  face.addEventListener('load', f, { once: true });
}
/** The main lot, where the attendant starts: the favicon, rounded as the app icon, with a white edge. */
export function homeMark(g: CanvasRenderingContext2D, x: number, y: number, r = HOME_MARK): void {
  const face = faceOf(), corner = r * 0.42, rim = Math.max(1.2, r * 0.16);
  const tile = (s: number, k: number) => {
    g.beginPath();
    g.roundRect(x - s, y - s, s * 2, s * 2, k);
  };
  g.save();
  tile(r + rim, corner + rim);
  g.fillStyle = '#ffffff';
  g.fill();
  if (face.complete && face.naturalWidth) {
    tile(r, corner);
    g.clip();
    g.drawImage(face, x - r, y - r, r * 2, r * 2);
  } else {
    tile(r, corner);
    g.fillStyle = '#1f6feb';
    g.fill();
  }
  g.restore();
}

/** The attendant: a white arrow at the origin pointing up; turn the canvas first. */
export function arrow(g: CanvasRenderingContext2D, u: number): void {
  g.beginPath();
  g.moveTo(0, -9 * u);
  g.lineTo(6.5 * u, 7 * u);
  g.lineTo(0, 3.5 * u);
  g.lineTo(-6.5 * u, 7 * u);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 3 * u;
  g.strokeStyle = '#0b0d10';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.fill();
}

/** The ground within `r` metres of (mx, mz), in metres; the canvas is already set to map axes. */
export function paintGround(g: CanvasRenderingContext2D, mx: number, mz: number, r: number, maps: readonly MapData[], lot: LotLayout): void {
  g.lineJoin = g.lineCap = 'round';
  const near = (o: object, pts: readonly P2[]) => {
    const b = boxOf(o, pts);
    return b[0] < mx + r && b[2] > mx - r && b[1] < mz + r && b[3] > mz - r;
  };
  const trace = (pts: readonly P2[]) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)));
  };
  const line = (pts: readonly P2[], width: number, color: string) => {
    trace(pts);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };
  const fill = (pts: readonly P2[], color: string) => {
    trace(pts);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };

  for (const m of maps) {
    for (const a of m.areas) if (near(a, a.ring)) fill(a.ring, COLORS[a.kind]);
    for (const w of m.waterways) if (near(w, w.pts)) line(w.pts, Math.max(w.width, 2), COLORS.water);
  }
  // The sea over it all: a mapped park may run on past the shore.
  const land = maps.find((m) => m.coast)?.coast?.landIn(mx, mz, r);
  if (land) {
    g.beginPath();
    g.rect(mx - r, mz - r, 2 * r, 2 * r);
    for (const l of land) {
      l.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)));
      g.closePath();
    }
    g.fillStyle = COLORS.water;
    g.fill('evenodd');
  }
  g.lineWidth = 0.7;
  g.strokeStyle = '#6a6458';
  for (const m of maps) for (const b of m.buildings) if (near(b, b.ring)) {
    fill(b.ring, BUILDING);
    g.lineWidth = 0.7;
    g.strokeStyle = '#6a6458';
    g.stroke();
  }
  const half = lot.width / 2;
  g.fillStyle = COLORS.parking;
  g.fillRect(-half, -lot.depth, lot.width, lot.depth);
  g.fillStyle = BUILDING;
  g.fillRect(lot.store.x0, lot.store.z0, lot.store.x1 - lot.store.x0, lot.store.z1 - lot.store.z0);
  // All kerbs first, so crossings stay open; small streets under big ones.
  const roads = maps.flatMap((m) => m.roads).filter((o) => near(o, o.pts));
  const size = (r: (typeof roads)[number]) => (r.cls === 'path' ? 1.6 : Math.max(r.width, 3.2));
  for (const r of roads) if (r.cls !== 'path') line(r.pts, size(r) + 2, KERB);
  roads.sort((a, b) => size(a) - size(b));
  for (const r of roads) line(r.pts, size(r), ROAD[r.cls]);
  // Railways, busways and footbridges, then the big roads over everything, the highest last.
  const seen = new Set<number>(), highs = maps.flatMap((m) => m.highs?.lines ?? []).filter((l) => !seen.has(l.no) && !!seen.add(l.no) && near(l, l.pts));
  for (const l of highs) if (l.kind === 'rail') { line(l.pts, 2.6, HIGH.rail); g.setLineDash([5, 5]); line(l.pts, 1.4, '#ffffff'); g.setLineDash([]); }
  for (const l of highs) if (l.kind === 'bus' || l.kind === 'foot') line(l.pts, l.kind === 'bus' ? l.width : 1.8, HIGH[l.kind]);
  const big = highs.filter((l) => l.kind === 'toll' || l.kind === 'street').sort((a, b) => Math.max(...a.h) - Math.max(...b.h));
  for (const l of big) line(l.pts, l.width + 2, l.kind === 'toll' ? '#a8571c' : KERB);
  for (const l of big) line(l.pts, l.width, HIGH[l.kind]);
}
const HIGH = { toll: '#f0a04b', street: '#f3d48a', bus: '#c8736a', foot: '#b9a98f', rail: '#4b4d52' } as const;

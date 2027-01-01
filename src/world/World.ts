// Assembles the visible world from WorldData. The map is a set of regions:
// the starting area around the lot, plus square tiles of map streamed in as
// the player walks out and dropped again far behind. City blocks are built
// chunk by chunk, nearest first, within a per-frame time budget; fine facade
// detail is hidden for distant chunks.

import * as THREE from 'three';
import { TOUCH } from '../app/device';
import { stallTrades, type VendorType } from '../game/VendorTypes';
import { VendorCartView } from './VendorCart';
import { centroid, closestOnSegment, corners2d, dist, Grid, pointInPolygon, seededRandom, signedArea, yOf, type P2 } from '../geo/geometry2d';
import { toDoor } from '../sim/Door';
import { storeyAt } from '../sim/Storeys';
import { GRAPHICS, type Preset } from '../game/Graphics';
import { LIGHT } from '../game/Light';
import { startLimit, TILE, tileId, type TileKey } from '../geo/Tiles';
import type { Area, Building, MapData, Waterway } from '../geo/types';
import { islands } from '../geo/ParkingSpots';
import { rampRoutes, streetRoutes, type WorldData } from '../geo/WorldSource';
import type { TrafficRoute } from '../game/TrafficManager';
import { CollisionWorld } from '../sim/CollisionWorld';
import { advance, finish, type Steps } from '../app/steps';
import { placeLandmark, type PlacedLandmark } from '../geo/Landmarks';
import { buildBuilding } from './BuildingBuilder';
import { walkInMarts } from '../geo/ParkingSpots';
import { walkInShops } from './ShopList';
import { shell } from './Shell';
import { addSolid, hollow, martOf } from './Mart';
import { openShop, shopOf } from './Shop';
import { buildLandmark } from './landmarks';
import { CENTRE_RADIUS, FESTIVE, festoon } from './Festive';
import { footbridge } from './Footbridge';
import { fuelStation, STATION, stationSite } from './FuelStation';
import { MINI, miniStation } from './MiniStation';
import { pumpRoutes, type PumpLane } from '../geo/FuelLanes';
import { RoadGraph } from '../geo/RoadGraph';
import { Kit } from './Kit';
import { buildLot } from './LotBuilder';
import { LOW, type MaterialKey, type Materials } from './Materials';
import { MeshBatch, rgb, type RGB, type V3 } from './MeshBatch';
import { bikeColor, PropRenderer } from './PropRenderer';
import { addSeats, PropField, STAND_TOP, type PropKey } from './Props';
import { buildHighways } from './Highways';
import { buildOutdoors } from './Outdoors';
import { AROUND_MONAS, buildMerdeka } from './Merdeka';
import { Skyline } from './Skyline';
import { signalSpots } from './Signals';
import { parapets } from './Parapet';
import { buildRoads, LIFT, StreetIndex, type RoadMeshes } from './RoadBuilder';
import { cityAlong } from '../geo/CityEdge';
import { isRiver } from '../geo/Rivers';
import { protocolRoutes } from '../geo/Protocol';
import { TOMB_SOLID } from './Tombs';
import { BANK_MARK, plotGround } from './PlotGround';
import type { Batches } from './Walls';
import { NIGHT, WIND } from './SurfaceSkin';

// Phones and tablets: blocks and map-wide batches twice as wide, so a quarter as many pieces are drawn.
// Each one costs the processor a draw call, which on a phone counts far more than the extra triangles
// of a coarser cut (a Galaxy S22 spends about 30 µs a call); computers keep the finer cut.
const WIDE = TOUCH ? 2 : 1;

export const WORLD = {
  /** Side of a block of houses (m): built, shown and hidden as one. */
  chunk: 46 * WIDE,
  /** Past the longest view, a block is not even looked at. */
  solidDistance: 540,
  /** Map-wide batches are cut into squares this wide, so unseen ones are skipped. */
  cell: 110 * WIDE,
  /** A tile is built once its edge is this near (m), or the longest view of the preset and a bit; further off it is only on the map, or it would fill the memory. */
  buildDistance: LIGHT.net ? 420 : 330,
  buildAhead: 80,
  /** Blocks within this range are ready before the player sees the world. */
  initialRadius: 75,
  frameBudgetMs: 5,
  /** Share of food stalls with a seller; the others show a TUTUP board. */
  openStalls: 0.6,
  /** Greenery attempts per square metre of open land. */
  greenery: 0.0132,
};

export interface Stall {
  x: number;
  z: number;
  yaw: number;
  /** What is sold here: one of the walking vendors' trades. */
  trade: VendorType;
  /** At the side of a street (not inside a lot): cars may stop by it. */
  street?: boolean;
  /** Middle of its dine-in table, if it has one. */
  table?: P2;
}

interface Chunk {
  cx: number;
  cz: number;
  buildings: Building[];
  /** A real place with its own model: a block by itself, however large. */
  landmark?: PlacedLandmark;
  solid: THREE.Group | null;
  detail: THREE.Group | null;
  /** Near enough to show, by its distance; and with its facade detail. */
  near?: boolean;
  close?: boolean;
  /** The space all of it takes, once built. */
  ball?: THREE.Sphere;
  pieces?: number;
}

/** A food stall as drawn, and what it stands for. */
export interface StallCart {
  x: number;
  z: number;
  y: number;
  view: VendorCartView;
  stall: Stall;
  open: boolean;
}

/** One loaded stretch of map: the starting area or a streamed tile. */
export interface Region {
  id: string;
  layer: number;
  map: MapData;
  group: THREE.Group;
  index: StreetIndex;
  chunks: Chunk[];
  pending: Chunk[];
  /** Setup still to run, before the blocks. */
  jobs: Array<() => Steps>;
  walkways: P2[][];
  props: PropField;
  stalls: Stall[];
  /** Filling stations standing here. */
  fuel: P2[];
  /** Middle of each pump island. */
  pumps: P2[];
  closedStalls: Stall[];
  /** The stalls' carts as drawn. */
  carts: StallCart[];
  /** Food carts set out by a street (open or showing TUTUP), and the dine-in tables beside some open ones. */
  streetCarts: Array<P2 & { open: boolean }>;
  tables: P2[];
  routes: TrafficRoute[];
  /** Near enough to be built; until then it is only on the map. */
  awake: boolean;
  ready: boolean;
  contains: (p: P2) => boolean;
  /** A random spot for greenery, or null when it falls outside. */
  sample: (rnd: () => number) => P2 | null;
  area: number;
}

/** Ground layers, and things lying flat on a wall, never cast a shadow worth drawing. */
const FLAT = new Set<MaterialKey>(['ground', 'plot', 'bank', 'sea', 'grass', 'water', 'basin', 'path', 'asphalt', 'lot', 'lotLow', 'grime', 'paint', 'pool', 'decals', 'glass', 'signs', 'places', 'sale', 'patterns', 'patternsLit', 'shelves', 'fronts', 'door', 'shutter', 'warung', 'roads', 'track', 'services']);

/** Height of the sea against the land (m). */
const SEA_LEVEL = -0.35;
/** How high the wall round all water stands (m). */
const WALL = 0.34;
/** Deep water: darker than a pond. */
const RIVER = 0x2f4a4b;
/** The dam along rivers and canals, in section from the water over the top to the land: [metres towards land, height, shade]. */
const DAM_SIDE = [[-0.72, -0.02, 0.5], [-0.66, 0.16, 0.72], [-0.22, 1.04, 1], [-0.3, 1.04, 0.8], [-0.3, 1.2, 1.12], [0.26, 1.2, 1.12], [0.26, 1.04, 0.8], [0.18, 1.04, 0.95], [0.25, 0, 0.72]] as const;
/** Its height, half the thickness that holds people and vehicles up, and the distance between its piers (m). */
const DAM = { top: 1.2, hw: 0.26, pier: 4.5 };
/** Bare earth along water outside the city: this far up the bank and into the water (m). */
const BANK = { up: 2.6, down: 0.7 };
/** Famous places that show the ponds of the map as they are; the others have a pool with its own rim, or paving, there. */
const OWN_WATER_SHOWS = new Set<string>(['tanahkusir', 'karetbivak']);

/** What would reach into a low deck: height (m). */
const TALL: Partial<Record<PropKey, number>> = { pole: 8.6, lamp: 7, treeRound: 6.5, treeTall: 9, treeWide: 9, palm: 8, billboard: 8, banana: 3.5, flag: 5, signal: 5.4, festive: 5 };

type Put = (key: PropKey, x: number, z: number, r: number, o?: Parameters<PropField['add']>[3]) => void;

export class World {
  readonly group = new THREE.Group();
  readonly collision = new CollisionWorld();
  /** The starting area, built up front. */
  readonly start: Region;
  private tiles = new Map<string, Region>();
  private readyQueue: Region[] = [];
  private lodTimer = 0;
  private layers = 0;
  private floor: THREE.Mesh;
  private drawn: PropRenderer;
  /** After dark a few real lights follow the nearest street lamps, so people and cars are lit too. */
  private lamps = Array.from({ length: 6 }, () => new THREE.PointLight(0xffc27a, 0, 17, 1.6));

  constructor(
    private data: WorldData,
    private mats: Materials,
  ) {
    const { map, lot } = data;
    const wf = data.frame;
    const limit = startLimit();
    this.floor = this.makeFloor();
    this.drawn = new PropRenderer(mats);
    this.collision.coast = map.coast ?? null;
    this.horizon = new Skyline(wf);
    this.group.add(this.floor, this.bay, this.drawn.group, this.horizon.mesh, ...this.lamps);
    for (const l of this.lamps) l.visible = false;
    const start = this.region('start', map, (p) => Math.hypot(wf.fromLot(p).x, wf.fromLot(p).z) < limit, (rnd) => {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * limit;
      return wf.toLot({ x: Math.cos(a) * d, z: Math.sin(a) * d });
    }, Math.PI * limit * limit, this.index(map));
    this.start = start;
    start.group.add(buildLot(lot, start.index, mats, start.batches.get, start.props, this.collision));
    start.group.updateMatrixWorld(true);
    this.group.matrixAutoUpdate = this.drawn.group.matrixWorldAutoUpdate = false;
    for (const job of start.jobs.splice(0)) finish(job());
    start.ready = true; // the session reads it directly
  }

  get walkways(): P2[][] {
    return this.start.walkways;
  }
  get stalls(): Stall[] {
    return this.start.stalls;
  }
  get closedStalls(): Stall[] {
    return this.start.closedStalls;
  }

  get progress(): number {
    const r = this.start;
    return 1 - r.pending.length / Math.max(1, r.chunks.length);
  }

  /** Every stretch of map in the world now, the starting area first. */
  get maps(): MapData[] {
    return [this.start.map, ...[...this.tiles.values()].map((r) => r.map)];
  }
  /** Every stall that stands, open or closed, with the region it is in. */
  *standingCarts(): Generator<{ region: string; cart: StallCart }> {
    for (const r of [this.start, ...this.tiles.values()]) for (const cart of r.carts) if (!cart.view.gone) yield { region: r.id, cart };
  }
  /** A stall knocked over: gone from its place and out of the way. Returns how to set it up again. */
  breakStall(region: string, c: StallCart): () => void {
    const r = region === this.start.id ? this.start : this.tiles.get(region)!, list = c.open ? r.stalls : r.closedStalls;
    c.view.gone = true;
    c.view.group.visible = false;
    list.splice(list.indexOf(c.stall), 1);
    const back = this.collision.lift(c.x, c.z, 'cart');
    return () => {
      c.view.gone = false;
      list.push(c.stall);
      back();
    };
  }

  /** Food stalls open for business, everywhere loaded. */
  get openStalls(): Stall[] {
    return [this.start, ...this.tiles.values()].flatMap((r) => r.stalls);
  }

  /** Filling stations, everywhere loaded. */
  get fuel(): P2[] {
    return [this.start, ...this.tiles.values()].flatMap((r) => r.fuel);
  }

  /** Pump islands, everywhere loaded. */
  get pumps(): P2[] {
    return [this.start, ...this.tiles.values()].flatMap((r) => r.pumps);
  }

  /** The finished stretch of map at a point; null where houses are still going up. */
  builtAt(p: P2): Region | null {
    const r = [this.start, ...this.tiles.values()].find((q) => q.ready && q.contains(p));
    const near = WORLD.chunk / 2 + 25; // a house reaches past its block
    return r && r.chunks.every((c) => c.solid || Math.abs(c.cx - p.x) > near || Math.abs(c.cz - p.z) > near) ? r : null;
  }

  /** Tiles that are loaded or loading. */
  hasTile(t: TileKey): boolean {
    return this.tiles.has(tileId(t));
  }
  get tileIds(): string[] {
    return [...this.tiles.keys()];
  }

  /** Regions that finished building since the last call. */
  takeReady(): Region[] {
    return this.readyQueue.splice(0);
  }

  /** Build everything close to the lot, yielding to the browser between chunks. */
  async buildInitial(onProgress: (f: number) => void): Promise<void> {
    const p = this.start.pending;
    const total = p.filter((c) => Math.hypot(c.cx, c.cz) < WORLD.initialRadius).length || 1;
    for (let n = 0; ; n++) {
      const next = p[p.length - 1];
      if (!next || Math.hypot(next.cx, next.cz) >= WORLD.initialRadius) return;
      finish(this.buildChunk(this.start, p.pop()!));
      onProgress((n + 1) / total);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  /** Start building a streamed tile of map (already in the lot frame). */
  addTile(t: TileKey, map: MapData, viewer: P2): Region {
    const wf = this.data.frame;
    const h = TILE.size / 2;
    const limit = startLimit();
    const inTile = (p: P2) => {
      const q = wf.fromLot(p);
      return Math.abs(q.x - t.i * TILE.size) <= h && Math.abs(q.z - t.j * TILE.size) <= h && Math.hypot(q.x, q.z) >= limit;
    };
    // Streets and buildings from the neighbours too, so nothing is put on them.
    const near = [this.start, ...this.tiles.values()].filter((r) => Math.abs(this.tileOf(r).i - t.i) <= 1 && Math.abs(this.tileOf(r).j - t.j) <= 1);
    const index = this.index(map, near.map((r) => r.map));
    const r = this.region(tileId(t), map, inTile, (rnd) => {
      const p = wf.sampleTile(t, rnd);
      return inTile(p) ? p : null;
    }, TILE.size * TILE.size, index, viewer);
    this.tiles.set(r.id, r);
    return r;
  }

  removeTile(id: string): Region | null {
    const r = this.tiles.get(id);
    if (!r) return null;
    this.tiles.delete(id);
    if (this.work?.region === r) this.work = null;
    r.group.removeFromParent();
    for (const c of r.carts) c.view.dispose();
    r.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose(); // shared prop geometry stays
      else if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.collision.drop(r.layer);
    this.drawn.touch();
    this.readyQueue = this.readyQueue.filter((q) => q !== r);
    return r;
  }

  /** The tile a region stands for; the starting area counts as tile 0,0. */
  private tileOf(r: Region): TileKey {
    if (r === this.start) return { i: 0, j: 0 };
    const [i, j] = r.id.split(',').map(Number);
    return { i, j };
  }

  update(dt: number, viewer: { x: number; z: number }): void {
    const t0 = performance.now();
    // Ground under the player, snapped to its texture so it never slides.
    this.floor.position.set(Math.round(viewer.x / 10) * 10, 0, Math.round(viewer.z / 10) * 10);
    this.shoreline(viewer);
    const all = [this.start, ...this.tiles.values()];
    // One piece of work at a time, cut into steps that fit in a frame.
    for (const until = t0 + WORLD.frameBudgetMs; performance.now() < until; ) {
      const w = (this.work ??= this.nextWork(all, viewer));
      if (!w) break;
      if (advance(w.steps, until)) this.work = null;
    }
    for (const r of all) {
      if (!r.ready && !r.jobs.length && !r.pending.length && this.work?.region !== r) {
        r.ready = true;
        this.readyQueue.push(r);
      }
    }
    WIND.value += dt;
    if (this.preset !== GRAPHICS.now) {
      this.preset = GRAPHICS.now; // another one chosen: sort everything again
      this.drawn.touch();
      this.lodTimer = 0;
    }
    this.drawn.update(viewer, all.map((r) => r.props));
    this.lodTimer -= dt;
    if (this.lodTimer > 0) return;
    this.lodTimer = 0.4;
    for (const r of all) for (const c of r.chunks) {
      const d = Math.hypot(c.cx - viewer.x, c.cz - viewer.z) - (c.landmark?.reach ?? 0);
      c.near = d < Math.min(WORLD.solidDistance, GRAPHICS.view + 60 + WORLD.chunk); // nothing of it shows beyond the haze
      // Facade detail by the nearest houses, not the middle of the block: wider blocks reach closer than their middle.
      c.close = d - (WORLD.chunk - 46) * 0.71 < GRAPHICS.now.facades;
    }
    for (const r of all) for (const c of r.carts) c.view.seenFrom(Math.hypot(c.x - viewer.x, c.z - viewer.z), GRAPHICS.view);
    this.lightLamps(viewer, all);
  }

  private readonly horizon: Skyline;
  /** The tall real places over the haze, from wherever the camera stands. */
  skyline(camera: THREE.PerspectiveCamera, fog: { near: number; far: number }): void {
    this.horizon.update(camera, fog, GRAPHICS.view);
  }

  /** Leave out the blocks that are too far away or out of the picture. */
  cull(sees: (x: number, y: number, z: number, r: number) => boolean): void {
    for (const r of [this.start, ...this.tiles.values()]) for (const c of r.chunks) {
      if (!c.solid && !c.detail) continue;
      const b = c.near || c.close ? this.ballOf(c) : null;
      const seen = !!b && sees(b.center.x, b.center.y, b.center.z, b.radius);
      if (c.solid) c.solid.visible = seen && !!c.near;
      if (c.detail) c.detail.visible = seen && !!c.close;
    }
  }
  private ballOf(c: Chunk): THREE.Sphere {
    // Pieces are added one at a time while it is being built.
    const n = (c.solid?.children.length ?? 0) + (c.detail?.children.length ?? 0);
    if (c.ball && c.pieces === n) return c.ball;
    const parts = [...(c.solid?.children ?? []), ...(c.detail?.children ?? [])];
    const box = new THREE.Box3(), one = new THREE.Box3();
    for (const o of parts) o.traverse((m) => {
      const g = (m as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      box.union(g.boundingSphere!.getBoundingBox(one).applyMatrix4(m.matrixWorld));
    });
    c.pieces = n;
    return (c.ball = box.isEmpty() ? new THREE.Sphere(new THREE.Vector3(c.cx, 0, c.cz), 1) : box.getBoundingSphere(new THREE.Sphere()));
  }

  /** Still laying out a tile: another one can wait. */
  get busy(): boolean {
    return !!this.work || [...this.tiles.values()].some((r) => r.awake && r.jobs.length > 0);
  }

  /** Whether everything at a spot stands: piers and bridges too. */
  isBuiltAt(p: P2): boolean {
    return [this.start, ...this.tiles.values()].some((r) => r.ready && !r.pending.length && r.contains(p));
  }

  private near(r: Region, viewer: P2): boolean {
    const p = this.data.frame.fromLot(viewer);
    const t = this.tileOf(r);
    const gap = Math.hypot(Math.max(0, Math.abs(p.x - t.i * TILE.size) - TILE.size / 2), Math.max(0, Math.abs(p.z - t.j * TILE.size) - TILE.size / 2));
    const tall = Math.max(0, ...(r.map.landmarks ?? []).map((l) => l.reach));
    return gap - tall < Math.max(WORLD.buildDistance, GRAPHICS.now.far + WORLD.buildAhead);
  }

  private preset: Preset | null = null;
  private work: { region: Region; steps: Steps } | null = null;

  /** Setup of new tiles first, then the block nearest to the viewer. */
  private nextWork(all: Region[], viewer: P2): World['work'] {
    let best: Region | null = null, at = 0, bd = Infinity;
    for (const r of all) {
      if (!(r.awake ||= this.near(r, viewer))) continue;
      if (r.jobs.length) return { region: r, steps: r.jobs.shift()!() };
      r.pending.forEach((c, i) => {
        const d = Math.hypot(c.cx - viewer.x, c.cz - viewer.z) - (c.landmark?.reach ?? 0);
        if (d < bd) [best, at, bd] = [r, i, d];
      });
    }
    const region = best as Region | null;
    return region && { region, steps: this.buildChunk(region, region.pending.splice(at, 1)[0]) };
  }

  /** Take one prop out of the scenery, to be moved about; `restore` puts it back. */
  takeProp(kind: PropKey, x: number, z: number): { yaw: number; tint: number; color: number; restore: () => void } | null {
    for (const r of [this.start, ...this.tiles.values()]) {
      const i = r.props.placements(kind).findIndex((p) => Math.hypot(p.x - x, p.z - z) < 0.01);
      if (i < 0) continue;
      const l = r.props.list(kind)!;
      const m = l.packed();
      const y = m[i * 16 + 13];
      const post = this.collision.lift(x, z, kind);
      const show = (at: number) => {
        l.packed()[i * 16 + 13] = at;
        this.drawn.touch();
      };
      show(-100); // far under the ground
      return {
        yaw: r.props.placements(kind)[i].yaw,
        tint: l.tint[i],
        color: bikeColor(m[i * 16 + 12], m[i * 16 + 14]).getHex(),
        restore: () => {
          post();
          show(y);
        },
      };
    }
    return null;
  }

  /** Move the few real lights to the lamps closest to the viewer, fading in and out at the change-over. */
  private lightLamps(viewer: P2, all: Region[]): void {
    const on = NIGHT.value > 0;
    const lit = GRAPHICS.now.lamps;
    this.lamps.forEach((l, i) => (l.visible = on && i < lit));
    if (!on) return;
    const near: Array<{ x: number; z: number; y: number; d: number; room?: number }> = [];
    // Two of them go inside a minimarket close by: over the till and in the middle, white and weaker.
    for (const m of this.collision.marts) {
      const far = Math.hypot(m.front.x - viewer.x, m.front.z - viewer.z);
      if (far > 16) continue;
      const mid = { x: (m.room[0].x + m.room[2].x) / 2, z: (m.room[0].z + m.room[2].z) / 2 };
      const room = Math.min(1, (16 - far) / 5), y = m.roof - 0.3;
      // The second goes along with whoever walks in, a step nearer the front and on their floor: no corner of a big shop stays dark.
      const inside = m.door && pointInPolygon(viewer, m.room) ? Math.min(1, Math.max(0, -toDoor(m.door, viewer).out) / 2.5) : 0, { nx, nz } = m.door ?? { nx: 0, nz: 0 };
      const over = { x: viewer.x + nx - mid.x, z: viewer.z + nz - mid.z }, floor = inside && storeyAt(m, yOf(viewer)) * (m.rise ?? 0);
      near.push({ ...m.till.at, y, d: far - 40, room }, { x: mid.x + over.x * inside, z: mid.z + over.z * inside, y: y + floor, d: far - 39, room });
    }
    for (const r of all) {
      for (const [key, y, reach] of [['lamp', 6.6, 1.78], ['pole', 6.1, 1.32]] as const) {
        for (const p of r.props.placements(key)) {
          const x = p.x + Math.sin(p.yaw) * reach, z = p.z + Math.cos(p.yaw) * reach;
          const d = Math.hypot(x - viewer.x, z - viewer.z);
          if (d < 45) near.push({ x, y, z, d });
        }
      }
    }
    near.sort((a, b) => a.d - b.d);
    const edge = near[lit]?.d ?? 45;
    this.lamps.forEach((l, i) => {
      const p = i < lit ? near[i] : undefined;
      if (p) l.position.set(p.x, p.y, p.z);
      l.color.setHex(p?.room ? 0xfff3df : 0xffc27a);
      l.distance = p?.room ? 9 : 17;
      l.intensity = !p ? 0 : NIGHT.value * (p.room ? 11 * p.room : 85 * Math.min(1, Math.max(0, (edge - p.d) / 6)));
    });
  }

  private index(map: MapData, others: MapData[] = []): StreetIndex {
    if (!others.length) return new StreetIndex(map);
    return new StreetIndex({ ...map, roads: [map.roads, ...others.map((m) => m.roads)].flat(), buildings: [map.buildings, ...others.map((m) => m.buildings)].flat() });
  }

  /**
   * Lay out a region. Collision for every footprint goes in at once (so
   * pavements can be checked against it); the rest is queued as jobs.
   */
  private region(id: string, map: MapData, contains: (p: P2) => boolean, sample: (rnd: () => number) => P2 | null, area: number, index: StreetIndex, viewer: P2 = { x: 0, z: 0 }): Region & { batches: ReturnType<World['batches']> } {
    const layer = id === 'start' ? 0 : ++this.layers;
    const group = new THREE.Group();
    group.matrixWorldAutoUpdate = false; // nothing in it ever moves
    this.group.add(group);
    const batches = this.batches();
    const props = new PropField();
    const r: Region & { batches: ReturnType<World['batches']> } = {
      id, layer, map, group, index, chunks: [], pending: [], jobs: [], walkways: [], stalls: [], fuel: [], pumps: [], closedStalls: [], carts: [], streetCarts: [], tables: [], routes: [], awake: id === 'start', ready: false, contains, sample, area, batches, props,
    };
    this.within(layer, () => {
      const marts = walkInMarts(map), shops = walkInShops(map, index);
      for (const b of map.buildings) {
        if (b.open) continue;
        // A clothes or shoe shop is solid only round its room, like a minimarket.
        const shop = shops.has(b) ? shopOf(b, index) : null;
        if (!shop?.shop) addSolid(b, index, marts, this.collision);
        else {
          this.collision.addPolygon(hollow(b.ring, shop.edge, shop.room), b.height);
          openShop(b.id, shop.shop, this.collision);
        }
      }
    });
    // A bush or a bike of the stretch next door, laid out earlier, may stand right in front of a door here.
    for (const m of this.collision.marts) if (m.layer === layer) for (const p of this.collision.inWay(m)) if (p.kind !== 'pole' && p.kind !== 'cart') this.takeProp(p.kind as PropKey, p.x, p.z);
    let roads: RoadMeshes;
    r.jobs.push(function* (this: World): Steps {
      roads = yield* buildRoads(map, index, this.data.lot);
      r.walkways = roads.walkways;
      this.within(layer, () => {
        for (const p of roads.pavements) this.collision.addPavement(p.ring, p.top);
        for (const d of roads.drains) this.collision.addSurface(d.ring, d.top);
        // Up to the lines painted on it.
        for (const o of map.roads) for (let i = 1; i < o.pts.length; i++) this.collision.addSurfaceLine(o.pts[i - 1], o.pts[i], o.width / 2, LIFT[o.cls] + 0.005);
      });
      for (const key of ['asphalt', 'path', 'paint', 'paving', 'trim'] as const) {
        yield;
        yield* this.addMesh(group, key, roads[key]);
      }
    }.bind(this));
    r.jobs.push(function* (this: World): Steps {
      const { get, flush } = batches;
      plotGround(map.plots ?? [], get('plot'));
      this.within(layer, () => this.ground(r, get('grass'), get('water'), get('trim'), get('bank'), get('lot'), get('lotLow')));
      this.within(layer, () => parapets(map, index, this.collision, get('trim'), get('path')));
      this.within(layer, () => map.bridges?.forEach((b) => footbridge(b, get, this.collision)));
      // Each step runs under this region's layer; what comes between does not.
      const feet: P2[] = [];
      const steps = (s: Steps) => function* (this: World): Steps {
        for (let done = false; !done; ) {
          yield;
          this.within(layer, () => void (done = !!s.next().done));
        }
      }.call(this);
      if (map.highs) yield* steps(buildHighways({
        highs: map.highs, high: index.high, index, owns: contains, get, collision: this.collision, feet, ways: r.walkways,
        put: (key, x, z, radius, o) => {
          props.add(key, x, z, o);
          if (radius) { this.collision.addPost(x, z, radius); feet.push({ x, z }); }
        },
      }));
      yield* steps(this.streetFurniture(r, roads, props, get('trim'), get('decals'), get, feet));
      // Food stalls: some are open with their seller, the rest closed for now.
      // Each sells something else, and a place keeps its trade.
      const places = props.placements('cart');
      const deal = stallTrades(seededRandom(places.length ? Math.abs(Math.round(places[0].x * 31 + places[0].z * 17)) + places.length * 101 : 1));
      for (const c of places) {
        const kerb = r.streetCarts.find((p) => Math.hypot(p.x - c.x, p.z - c.z) < 0.05);
        const s: Stall = { ...c, trade: deal(), street: !!kerb, table: kerb?.open ? r.tables.find((t) => Math.hypot(t.x - c.x, t.z - c.z) < 3.6) : undefined };
        // Street stalls were opened or closed when laid out (tables go only by open ones); the lot's own stall is always open.
        const open = kerb ? kerb.open : true;
        (open ? r.stalls : r.closedStalls).push(s);
        const view = new VendorCartView(s.trade, open ? 'open' : 'closed');
        // Half on a pavement: level with it, so no wheel sinks in.
        const cx = Math.cos(s.yaw), sz = Math.sin(s.yaw);
        const y = Math.max(...[[0, 0], [-0.35, 0.5], [-0.35, -0.5], [0.7, 0.4]].map(([a, b]) => this.collision.surfaceAt(s.x + a * cx + b * sz, s.z - a * sz + b * cx)));
        view.place(s.x, s.z, s.yaw, y);
        this.group.add(view.group);
        r.carts.push({ x: s.x, z: s.z, y, view, stall: s, open });
        yield;
      }
      yield* flush(group, false, true);
      this.drawn.touch();
      yield;
      if (id !== 'start') r.routes.push(...streetRoutes(map, 4, seededRandom(layer * 7919 + 13)));
      r.routes.push(...rampRoutes(map, contains));
      // Not in front of the parking lot itself: who wants to get in there needs room.
      r.routes.push(...protocolRoutes(map, (q) => q.id === this.data.road.id || (id === 'start' && !!q.name && q.name === this.data.road.name)));
    }.bind(this));

    const cells = new Map<string, Chunk>();
    for (const b of map.buildings) {
      if (b.landmark) continue;
      const c = centroid(b.ring);
      const i = Math.floor(c.x / WORLD.chunk);
      const j = Math.floor(c.z / WORLD.chunk);
      const k = `${i},${j}`;
      let ch = cells.get(k);
      if (!ch) cells.set(k, (ch = { cx: (i + 0.5) * WORLD.chunk, cz: (j + 0.5) * WORLD.chunk, buildings: [], solid: null, detail: null }));
      ch.buildings.push(b);
    }
    r.chunks = [...cells.values(), ...(map.landmarks ?? []).map((p): Chunk => ({ cx: p.x, cz: p.z, buildings: [], landmark: p, solid: null, detail: null }))];
    r.pending = r.chunks.slice().sort((a, b) => Math.hypot(b.cx - viewer.x, b.cz - viewer.z) - Math.hypot(a.cx - viewer.x, a.cz - viewer.z)); // pop() takes the nearest
    return r;
  }

  /** Run `f` with collision tagged as one region's layer. */
  private within(layer: number, f: () => void): void {
    const was = this.collision.layer;
    this.collision.layer = layer;
    try {
      f();
    } finally {
      this.collision.layer = was;
    }
  }

  private coastAt: P2 | null = null;
  private readonly bay = new THREE.Group();
  /** Where the sea is near, the floor gives way to the real shape of the land with water beside it. */
  private shoreline(viewer: P2): void {
    const coast = this.collision.coast, half = 900;
    if (!coast || (this.coastAt && Math.hypot(viewer.x - this.coastAt.x, viewer.z - this.coastAt.z) < 250)) return;
    const { x, z } = (this.coastAt = { x: viewer.x, z: viewer.z });
    for (const m of this.bay.children.splice(0) as THREE.Mesh[]) m.geometry.dispose();
    const land = coast.landIn(x, z, half);
    this.floor.visible = !land;
    if (!land) return;
    const sea = new MeshBatch(), shore = new MeshBatch();
    sea.tag = 0.3; // clean water under open sky (SurfaceSkin)
    sea.quad([x - half, SEA_LEVEL, z + half], [x + half, SEA_LEVEL, z + half], [x + half, SEA_LEVEL, z - half], [x - half, SEA_LEVEL, z - half], rgb(0x35666b));
    for (const r of land) {
      shore.polygon(r, 0, [1, 1, 1], 1 / 5);
      // The bank down to the water.
      r.forEach((a, i) => {
        const b = r[(i + 1) % r.length];
        for (const [p, q] of [[a, b], [b, a]]) shore.quad([p.x, SEA_LEVEL, p.z], [q.x, SEA_LEVEL, q.z], [q.x, 0, q.z], [p.x, 0, p.z], [0.7, 0.7, 0.7]);
      });
    }
    for (const [b, mat] of [[sea, this.mats.sea], [shore, this.mats.ground]] as const) {
      if (b.empty) continue;
      const m = new THREE.Mesh(b.build(), mat);
      m.receiveShadow = true;
      this.bay.add(m);
    }
  }

  private makeFloor(): THREE.Mesh {
    const R = 900;
    const b = new MeshBatch();
    b.quad([-R, 0, R], [R, 0, R], [R, 0, -R], [-R, 0, -R], [1, 1, 1], [0, 0, R / 5, 0, R / 5, R / 5, 0, R / 5]);
    const m = new THREE.Mesh(b.build(), this.mats.ground);
    m.receiveShadow = true;
    return m;
  }

  private batches(site = false) {
    const main = new Map<MaterialKey, MeshBatch>();
    const fine = new Map<MaterialKey, MeshBatch>();
    const get = (key: MaterialKey, detail = false): MeshBatch => {
      const m = detail ? fine : main;
      let b = m.get(key);
      if (!b) m.set(key, (b = new MeshBatch()));
      return b;
    };
    /** `all` puts fine detail in the same group (for region-wide batches). */
    const addMesh = this.addMesh.bind(this);
    const flush = function* (to: THREE.Object3D, detail: boolean, all = false): Steps {
      for (const [k, b] of detail ? fine : main) yield* addMesh(to, k, b, !all, site);
      if (all) for (const [k, b] of fine) yield* addMesh(to, k, b);
      // On the graphics card now: let the working arrays go.
      if (all || !detail) main.clear();
      if (all || detail) fine.clear();
    };
    /** Everything drawn so far, near detail and all. */
    const drawn = () => [...main, ...fine];
    return { get, flush, drawn };
  }

  /**
   * `whole`: no wider than a block already, so not worth cutting up. What lies flat on the
   * ground goes in its ground material; `site`: a landmark's, with lawns and paths up to 0.2 m.
   */
  private *addMesh(to: THREE.Object3D, key: MaterialKey, b: MeshBatch, whole = false, site = false): Steps {
    if (b.empty) return;
    const under = LOW[key];
    if (under && (site || key !== 'trim')) {
      yield* this.addMesh(to, under, b.takeLow(site ? 0.2 : 0.08), whole);
      if (b.empty) return;
    }
    if (!whole && b.vertexCount > 4000) {
      const cells = b.cells(WORLD.cell);
      yield;
      for (const c of cells) yield* this.addMesh(to, key, c, true);
      return;
    }
    const m = new THREE.Mesh(b.build(), this.mats[key]);
    m.castShadow = !FLAT.has(key) && !key.startsWith('low');
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    to.add(m);
    yield; // it goes to the graphics card when first drawn: one at a time
  }

  private *buildChunk(r: Region, c: Chunk): Steps {
    const { get, flush, drawn } = this.batches(!!c.landmark);
    if (c.landmark) {
      const { clear = [], clearOf = [] } = r.map;
      const surface = (ring: P2[], top: number, as?: 'sea' | 'wall') => this.within(r.layer, () => {
        if (as === 'wall') return this.collision.addWall(ring[0], ring[1], top);
        if (!as) return this.collision.addSurface(ring, top);
        this.collision.addSea(ring);
        // Its wall, but not toward the open sea.
        ring.forEach((p, i) => {
          const q = ring[(i + 1) % ring.length], l = dist(p, q) || 1, [nx, nz] = [(q.z - p.z) / l, -(q.x - p.x) / l];
          this.embank(r, get('trim'), get('bank'), p, q, [p, q], undefined, (x, z) => [1.5, -1.5].every((d) => pointInPolygon({ x: x + nx * d, z: z + nz * d }, ring) || !this.collision.seaAt(x + nx * d, z + nz * d)));
        });
      });
      yield* buildLandmark(c.landmark, get, (key, x, z, radius, o) => {
        if (key.startsWith('tomb')) {
          // No grave on a street or path, nor in the water. They are walked round.
          if (!r.index.isOpen(x, z, 1.1) || this.collision.wetAt(x, z)) return;
          const { hw, hl, height } = TOMB_SOLID, yaw = o?.yaw ?? 0, [c, s] = [Math.cos(yaw), Math.sin(yaw)];
          this.within(r.layer, () => this.collision.addPolygon([[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([a, b]) => ({ x: x + a * c + b * s, z: z - a * s + b * c })), height));
        }
        // Its trees keep off the streets and off the next landmark's ground.
        if (/^tree|palm/.test(key) && (!r.index.isOpen(x, z, 0.2) || clear.some((g, i) => clearOf[i] !== c.landmark!.id && pointInPolygon({ x, z }, g)))) return;
        r.props.add(key, x, z, o);
        if (radius) this.within(r.layer, () => this.collision.addPost(x, z, radius, undefined, key));
      }, surface);
    }
    for (const b of c.buildings) {
      // The footprint is already solid (added with the region); fences and gates go in now.
      const extras = {
          addPolygon: (ring: P2[], h: number) => ring !== b.ring && this.within(r.layer, () => this.collision.addPolygon(ring, h)),
          blocked: (x: number, z: number, radius: number) => this.collision.blocked(x, z, radius),
          addShop: (x: number, z: number, store?: boolean) => this.within(r.layer, () => this.collision.addShop(x, z, store)),
        } as unknown as CollisionWorld;
      buildBuilding(b, r.index, get, extras, -1, (key, x, z, radius, o) => {
        // Bikes, weeds and the like that belong to a house front.
        if (radius && this.collision.inDoorway({ x, z, h: 0, hw: radius, hl: radius })) return;
        r.props.add(key, x, z, o);
        if (radius) this.within(r.layer, () => this.collision.addPost(x, z, radius, undefined, key));
      }, walkInMarts(r.map).has(b) ? martOf(b, r.index) : walkInShops(r.map).has(b) ? shopOf(b, r.index) : null);
      yield;
    }
    // What is drawn is solid, also where it stands outside the outlines; but never across a street, a path or a shop door.
    const walls = shell(drawn(), this.collision, (x, z) => (r.index.nearestRoad(x, z, 0.1)?.edge ?? 1) < 0 || r.index.lowAt(x, z, 0.1) || !!this.collision.martAt(x, z) || this.collision.inDoorway({ x, z, h: 0, hw: 0.05, hl: 0.05 }));
    for (let done = false; !done; ) {
      this.within(r.layer, () => void (done = !!walls.next().done));
      yield;
    }
    this.drawn.touch();
    c.solid = new THREE.Group();
    r.group.add(c.solid);
    yield* flush(c.solid, false);
    c.detail = new THREE.Group();
    c.detail.visible = false; // until its distance is known
    r.group.add(c.detail);
    yield* flush(c.detail, true);
    this.lodTimer = 0;
  }

  /** Middle of a region, and how far it reaches from there along the axes. */
  private extent(r: Region): [P2, number] {
    if (r.id === 'start') return [this.data.frame.toLot({ x: 0, z: 0 }), startLimit()];
    const t = this.tileOf(r);
    return [this.data.frame.toLot({ x: t.i * TILE.size, z: t.j * TILE.size }), TILE.size * 0.71];
  }

  /**
   * The edge of water along a to b: its `own` water, or else the sea (`shore`: where, for sea drawn in a famous place).
   * In the built-up city a concrete wall, elsewhere a bank of bare earth; open where a street crosses or other water runs in.
   * `out`: at a and at b the way to dry land (corners2d); `city`: whether it is in the city, part t of the way along.
   */
  private embank(r: Region, trim: MeshBatch, earth: MeshBatch, a: P2, b: P2, out: readonly [P2, P2], own?: Area | Waterway, shore?: (x: number, z: number) => boolean, city: (t: number) => boolean = () => true): void {
    const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(l / 1.5)), yaw = Math.atan2(b.z - a.z, -(b.x - a.x));
    if (l < 0.05) return;
    const { collision } = this, { coast } = collision, { clear = [], clearOf = [] } = r.map;
    /** In (or right at the edge of) a famous place that lays its own pool or paving over what is mapped there. */
    const laid = (x: number, z: number) => clear.some((g, i) => !OWN_WATER_SHOWS.has(clearOf[i]) && (pointInPolygon({ x, z }, g) || g.some((p, k) => { const q = g[(k + 1) % g.length]; return closestOnSegment(x, z, p.x, p.z, q.x, q.z).d < 1; })));
    const pond = !!own && 'kind' in own && !own.river, dam = !!own && isRiver(own);
    const [nx, nz] = [(b.z - a.z) / l, -(b.x - a.x) / l], way = nx * out[0].x + nz * out[0].z < 0 ? -1 : 1, back = shore ? undefined : { x: nx * way, z: nz * way };
    const edge = (x: number, z: number, t: number): 'dam' | 'wall' | 'earth' | null => {
      // A stream is cut in two right where two stretches of map meet: each has its own piece.
      // By the start area, whose water is always known first, that goes to the very end; elsewhere as far as its own stretch does.
      if (!(shore ? shore(x, z) : (own && !('kind' in own) && (r.id === 'start' || this.start.contains({ x, z }))) || r.contains({ x, z })) || !r.index.isOpen(x, z, 0.3) || collision.inOtherWater(x, z, own, back) || (dam && collision.surfaceAt(x, z) > 0.05) || (own && coast && !coast.isLand(x, z)) || (pond && laid(x, z))) return null;
      return dam ? 'dam' : city(t) ? 'wall' : 'earth';
    };
    const at = (t: number): P2 => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }), foot = own ? 0 : SEA_LEVEL, most = 8; // pieces of 1.5 m to one block at most
    /** A point `d` metres up the bank from t along the edge. */
    const up = (t: number, d: number, y: number): [number, number, number] => { const p = at(t); return [p.x + (out[0].x + (out[1].x - out[0].x) * t) * d, y, p.z + (out[0].z + (out[1].z - out[0].z) * t) * d]; };
    let was: 'dam' | 'wall' | 'earth' | null = null;
    for (let i = 0, from = 0, t0 = 0; i <= n; i++) {
      const p = at((i + 0.5) / n), is = i < n ? edge(p.x, p.z, (i + 0.5) / n) : null;
      if (is === was && i - from < most) continue;
      let t1 = i / n;
      // The dam goes right up to the street or path that crosses, where the parapet begins.
      if (is !== was && (is === 'dam' || was === 'dam') && i > 0 && i < n) {
        let [a0, a1] = [(i - 0.5) / n, (i + 0.5) / n];
        for (let k = 0; k < 5; k++) { const c = (a0 + a1) / 2, q = at(c); if (edge(q.x, q.z, c) === was) a0 = c; else a1 = c; }
        t1 = was === 'dam' ? a0 : a1;
      }
      const m = at((t0 + t1) / 2);
      if (was === 'dam') {
        collision.addWall(at(t0), at(t1), DAM.top, DAM.hw);
        this.dam(trim, up, t0, t1, l, back!);
      }
      else if (was === 'wall') {
        collision.addWall(at(t0), at(t1), WALL);
        trim.box(m.x, (foot + WALL) / 2, m.z, l * (t1 - t0) + 0.02, WALL - foot, 0.22, rgb(0xa8a498), yaw);
      }
      else if (was === 'earth') {
        // Flat up the bank; down to the sea, or just under the edge of water on land.
        const y = 0.009, strip = (d0: number, y0: number, m0: number, d1: number, y1: number, m1: number) => {
          const v = [[t0, d0, y0, m0], [t1, d0, y0, m0], [t1, d1, y1, m1], [t0, d1, y1, m1]].map(([t, d, h, k]) => { const q = up(t, d, h); return earth.vertex(q, [0, 1, 0], q[0] / 5, -q[2] / 5, rgb(0xffffff), k); });
          const [o, c, e] = [up(t0, d0, 0), up(t1, d0, 0), up(t0, d1, 0)], left = (c[0] - o[0]) * (e[2] - o[2]) - (c[2] - o[2]) * (e[0] - o[0]) > 0; // seen from above
          for (const [i0, i1, i2] of [[0, 1, 2], [0, 2, 3]]) left ? earth.tri(v[i0], v[i2], v[i1]) : earth.tri(v[i0], v[i1], v[i2]);
        };
        strip(0, y, BANK_MARK.up + 1.5, BANK.up, y, BANK_MARK.up);
        strip(0, y, BANK_MARK.down + 1.5, -BANK.down, own ? y : SEA_LEVEL - 0.05, own ? BANK_MARK.down : BANK_MARK.down + 1.5);
      }
      [was, from, t0] = [is, i, t1];
    }
  }

  /** A piece of the dam along a river, from t0 to t1 along its edge of `l` metres: sloping to the water, a coping on top, piers on the land side. */
  private dam(b: MeshBatch, up: (t: number, d: number, y: number) => V3, t0: number, t1: number, l: number, land: P2): void {
    const grey = (k: number) => rgb(0xa9a69c).map((c) => c * k) as RGB, a0 = up(t0, 0, 0), a1 = up(t1, 0, 0);
    // Seen from the land the piece runs to the right or to the left.
    const flip = (a1[0] - a0[0]) * land.z - (a1[2] - a0[2]) * land.x > 0;
    const face = (p: V3, q: V3, r: V3, s: V3, n: V3, u0: number, u1: number, k0: number, k1: number) => {
      const v = [[p, u0, k0], [q, u1, k0], [r, u1, k1], [s, u0, k1]].map(([c, u, k]) => b.vertex(c as V3, n, (u as number) / 3, (c as V3)[1] / 3, grey(k as number)));
      for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) flip ? b.tri(v[i], v[k], v[j]) : b.tri(v[i], v[j], v[k]);
    };
    for (let i = 1; i < DAM_SIDE.length; i++) {
      const [d0, y0, k0] = DAM_SIDE[i - 1], [d1, y1, k1] = DAM_SIDE[i], w = Math.hypot(d1 - d0, y1 - y0);
      const out = -(y1 - y0) / w, n: V3 = [land.x * out, (d1 - d0) / w, land.z * out];
      face(up(t0, d0, y0), up(t1, d0, y0), up(t1, d1, y1), up(t0, d1, y1), n, t0 * l, t1 * l, k0, k1);
    }
    // The ends, where a street or path goes through.
    for (const t of [t0, t1]) {
      const s = t === t0 ? -1 : 1, e = up(t, 0, 0), along: V3 = [((a1[0] - a0[0]) * s) / (l * (t1 - t0)), 0, ((a1[2] - a0[2]) * s) / (l * (t1 - t0))];
      const v = DAM_SIDE.map(([d, y, k]) => b.vertex(up(t, d, y), along, (e[0] + d) / 3, y / 3, grey(k)));
      const fan = (i: number, j: number, k: number) => ((s > 0) === flip ? b.tri(v[i], v[j], v[k]) : b.tri(v[i], v[k], v[j]));
      fan(0, 1, 8); fan(1, 7, 8); fan(1, 2, 7); fan(3, 5, 6); fan(3, 4, 5);
    }
    // Piers on the land side, every few metres.
    const yaw = Math.atan2(land.x, land.z);
    for (let d = Math.ceil((t0 * l) / DAM.pier) * DAM.pier; d < t1 * l - 0.3; d += DAM.pier) {
      if (d < 0.3) continue;
      const p = up(d / l, 0.2, 0.52);
      b.box(p[0], p[1], p[2], 0.34, 1.04, 0.16, grey(0.9), yaw);
    }
  }

  private ground(r: Region, grass: MeshBatch, water: MeshBatch, trim: MeshBatch, earth: MeshBatch, lots: MeshBatch, low: MeshBatch): void {
    lots.tag = low.tag = 0.88; // dusty all over (SurfaceSkin)
    // All water first: where one runs into another there is no bank.
    for (const a of r.map.areas) if (a.kind === 'water' && a.ring.length > 2) this.collision.addWater(a.ring, a, a.cut, isRiver(a));
    for (const w of r.map.waterways) for (let i = 1; i < w.pts.length; i++) this.collision.addWaterLine(w.pts[i - 1], w.pts[i], w.width / 2, w, isRiver(w));
    const { coast } = this.collision, embank = (a: P2, b: P2, out: [P2, P2], city: (t: number) => boolean, own?: Area | Waterway) => this.embank(r, trim, earth, a, b, out, own, undefined, city);
    let index: StreetIndex | null = null;
    const city = (line: readonly P2[], closed: boolean) => cityAlong(line, closed, (p) => (r.contains(p) ? (index ??= new StreetIndex({ ...r.map, ...r.map.town })).builtUp(p.x, p.z) : null));
    if (coast) {
      const [c, h] = this.extent(r);
      // Edge after edge as they follow each other along the shore.
      const edges = [...new Set(coast.edgesIn(c.x - h, c.z - h, c.x + h, c.z + h))], from = new Map(edges.map((e) => [e.a, e])), ends = new Set(edges.map((e) => e.b));
      for (const first of [...edges.filter((e) => !ends.has(e.a)), ...edges]) {
        const run: typeof edges = [];
        for (let e = from.get(first.a); e; e = from.get(e.b)) { from.delete(e.a); run.push(e); }
        if (!run.length) continue;
        const known = city([run[0].a, ...run.map((e) => e.b)], false);
        run.forEach((e, i) => embank(e.a, e.b, [e.inA, e.inB], (t) => known(i, t)));
      }
    }
    for (const a of r.map.areas) {
      if (a.ring.length < 3) continue;
      if (a.kind === 'water') {
        water.tag = a.river ? 0.3 : 1; // wide open water mirrors no houses (SurfaceSkin)
        water.polygon(a.ring, 0.007, rgb(a.river ? RIVER : 0x4d6b62));
        water.tag = 1;
        // Not where a tile cuts it.
        const way = signedArea(a.ring) > 0 ? 1 : -1, out = corners2d(a.ring, true).map((q) => ({ x: q.x * way, z: q.z * way })), known = city(a.ring, true);
        a.ring.forEach((p, i) => { const j = (i + 1) % a.ring.length; if (!a.cut?.[i]) embank(p, a.ring[j], [out[i], out[j]], (t) => known(i, t), a); });
      }
      else if (a.kind === 'parking') {
        this.collision.addSurface(a.ring, 0.02);
        (islands(a.ring, r.map.areas).length ? low : lots).polygon(a.ring, 0.005, rgb(0xaaa8a4), 1 / 6);
      }
      else {
        // Mapped parks may run on over the water: the lawn stops at the shore.
        const faces = THREE.ShapeUtils.triangulateShape(a.ring.map((p) => new THREE.Vector2(p.x, p.z)), []).map(([i, j, k]) => [a.ring[i], a.ring[j], a.ring[k]] as [P2, P2, P2]);
        for (const l of this.collision.coast?.dry(faces) ?? [a.ring]) grass.polygon(l, 0.006, a.kind === 'pitch' ? rgb(0xc9e0b4) : [1, 1, 1], 0.22);
      }
    }
    for (const w of r.map.waterways) {
      const hw = w.width / 2, side = corners2d(w.pts, false), known = city(w.pts, false);
      for (let i = 1; i < w.pts.length; i++) {
        const [a, b] = [w.pts[i - 1], w.pts[i]];
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
        water.tag = isRiver(w) ? 0.3 : 1;
        water.quad([a.x - nx * hw, 0.008, a.z - nz * hw], [b.x - nx * hw, 0.008, b.z - nz * hw], [b.x + nx * hw, 0.008, b.z + nz * hw], [a.x + nx * hw, 0.008, a.z + nz * hw], rgb(isRiver(w) ? RIVER : 0x46605a));
        for (const s of [1, -1]) embank({ x: a.x + nx * hw * s, z: a.z + nz * hw * s }, { x: b.x + nx * hw * s, z: b.z + nz * hw * s }, [i - 1, i].map((k) => ({ x: side[k].x * s, z: side[k].z * s })) as [P2, P2], (t) => known(i - 1, t), w);
      }
    }
  }

  /** Lamps, power poles with sagging cables, trees, bins, signs, greenery. */
  private *streetFurniture(reg: Region, roads: RoadMeshes, props: PropField, trim: MeshBatch, decals: MeshBatch, get: (key: MaterialKey) => MeshBatch, feet: readonly P2[]): Steps {
    const { lot, road: frontRoad } = this.data;
    const { map, index } = reg;
    const rnd = seededRandom(77 + reg.layer * 131);
    const half = lot.width / 2;
    /** Forecourts of filling stations: laid out first, everything else keeps off them. */
    const yards: Kit[] = [];
    /** The way traffic takes to the pumps and back. */
    const lanes = new Grid<P2>(8);
    const grounds = new Grid<P2[]>(60);
    for (const g of map.clear ?? []) grounds.insert(g, Math.min(...g.map((p) => p.x)), Math.min(...g.map((p) => p.z)), Math.max(...g.map((p) => p.x)), Math.max(...g.map((p) => p.z)));
    const laidOut = (x: number, z: number) => grounds.some(x, z, x, z, (g) => pointInPolygon({ x, z }, g));
    const nearLot = (x: number, z: number) => laidOut(x, z) || (reg.id === 'start' && Math.abs(x) < half + 3 && z > -lot.depth && z < lot.roadZ) || yards.some((k) => k.covers(x, z, STATION.canopy[0] + 1.2, STATION.canopy[1] + 1.2)) || lanes.some(x, z, x, z, (p) => Math.hypot(p.x - x, p.z - z) < 1.9);
    // Carts, pots and banners would stand in the bays.
    const carParks = map.areas.filter((a) => a.kind === 'parking' && a.ring.length > 2);
    const inCarPark = (x: number, z: number) => carParks.some((a) => pointInPolygon({ x, z }, a.ring));
    const taken = new Grid<P2>(8);
    const free = (x: number, z: number, r: number) => {
      for (const p of taken.query(x - r, z - r, x + r, z + r)) if (Math.hypot(p.x - x, p.z - z) < r) return false;
      return true;
    };
    const take = (x: number, z: number) => taken.insert({ x, z }, x, z, x, z);
    for (const p of feet) take(p.x, p.z);
    /** Too tall for the deck above it, or where a pier stands. */
    const barred = (key: PropKey, x: number, z: number, s = 1) => {
      const tall = TALL[key];
      return (tall !== undefined && index.roofed(x, z, 1, tall * s)) || (feet.length > 0 && feet.some((p) => Math.hypot(p.x - x, p.z - z) < 1.7));
    };
    const put = (key: Parameters<PropField['add']>[0], x: number, z: number, r: number, o: Parameters<PropField['add']>[3] = {}) => {
      if (barred(key, x, z, o.scale)) return;
      if (key !== 'pole' && this.collision.depthAt(x, z) > 0) return; // nothing grows or stands in a river; cables go over it
      const s = o.scale ?? 1;
      if (key === 'shrub') r = 0.3 * s; // a bush to push through or hop onto
      if (r && key !== 'pole' && key !== 'cart' && this.collision.inDoorway({ x, z, h: 0, hw: r, hl: r })) return;
      props.add(key, x, z, o);
      take(x, z);
      const top = STAND_TOP[key];
      if (r) this.collision.addPost(x, z, r, top ? top * s : undefined, key);
      addSeats(this.collision, key, x, z, o.yaw ?? 0, s, o.y ?? 0);
    };

    // Empty land has its fixed trees, bushes, bins and rocks; what is strewn about later keeps off it.
    const plots = map.plots ?? [];
    for (const l of plots) {
      yield;
      for (const p of l.props) put(p.key, p.x, p.z, p.key === 'bin' ? 0.4 : p.key === 'pole' ? 0.18 : p.key === 'treeWide' ? 0.3 : 0.2, { yaw: p.yaw, scale: p.scale, tint: 0.85 + ((p.yaw * 7) % 1) * 0.25 });
      for (const [a, b] of l.wires) this.cables(trim, l.props[a], l.props[b]);
      for (const p of l.props) if (p.key === 'pole') for (const s of [1, -1]) this.houseDrop(trim, p, { nx: -Math.sin(p.yaw) * s, nz: -Math.cos(p.yaw) * s }, index);
      for (const p of l.rocks) put('rock', p.x, p.z, p.r, { yaw: p.yaw, scale: p.r * 2 });
    }
    if (map.roads.some((r) => AROUND_MONAS.test(r.name ?? ''))) yield* buildMerdeka({ tower: placeLandmark('monas', this.data.frame), map, index, get, collision: this.collision, owns: reg.contains, barred: nearLot, put, take });
    yield* buildOutdoors({ map, index, get, collision: this.collision, owns: reg.contains, barred: nearLot, take });
    let graph: RoadGraph | null = null;
    /** Other people's way to the pumps, at most `most` of these lanes. */
    const serve = (at: PumpLane[], most: number, mini = false) => {
      const open = (p: P2) => reg.contains(p) && !laidOut(p.x, p.z) && !this.collision.blocked(p.x, p.z, 1) && !this.collision.wetAt(p.x, p.z);
      for (const r of pumpRoutes((graph ??= new RoadGraph(map.roads)), at, open).slice(0, most)) {
        if (mini) r.mini = true;
        reg.routes.push(r);
        for (let s = r.leave!; s < r.pump! * 2 - r.leave!; s += 1) { const p = r.track.at(s); lanes.insert(p, p.x - 2, p.z - 2, p.x + 2, p.z + 2); }
      }
    };
    const settled = (p: P2) => plots.some((l) => pointInPolygon(p, l.outer));
    for (const p of map.pois) {
      if (p.kind !== 'fuel' || !reg.contains(p.at) || nearLot(p.at.x, p.at.z) || map.buildings.some((b) => pointInPolygon(p.at, b.ring) || (b.tenants?.includes(p.name) && Math.hypot(b.ring[0].x - p.at.x, b.ring[0].z - p.at.z) < 60))) continue;
      const sites = this.fuelStation(reg, p.at, get, (x, z) => !nearLot(x, z) && !this.collision.blocked(x, z, 0.4));
      reg.pumps.push(...sites.map((c) => ({ x: c.x, z: c.z })));
      reg.fuel.push({ x: sites.reduce((s, c) => s + c.x, 0) / sites.length, z: sites.reduce((s, c) => s + c.z, 0) / sites.length });
      yards.push(...sites);
      // The outer side of each island; the lane between two is left to whoever comes.
      const z = STATION.island[1] + 1.4;
      serve((sites.length > 1 ? [[sites[0], -z], [sites[1], z]] as const : [[sites[0], z], [sites[0], -z]] as const).map(([k, d]) => ({ ...k.spot(0, d), yaw: k.yaw + Math.PI / 2 })), sites.length > 1 ? 2 : 1);
    }
    for (const l of plots) {
      if (!l.mini) continue;
      const k = new Kit(l.mini.x, l.mini.z, l.mini.yaw);
      miniStation(k, get, this.collision);
      yards.push(k);
      const p = k.spot(-0.75, MINI.front);
      reg.pumps.push(p);
      reg.fuel.push(p);
      serve([{ ...k.spot(-0.75, MINI.front + 1.35), yaw: k.yaw + Math.PI / 2 }], 1, true);
    }

    // Nobody hangs advertisements across the front of a public building.
    const hospitals = map.buildings.filter((b) => b.lead && b.facility !== 'restaurant').map((b) => ({ c: centroid(b.ring), r: Math.max(...b.ring.map((p) => dist(p, centroid(b.ring)))) + (b.hospital ? 24 : 9) }));
    const byHospital = (x: number, z: number) => hospitals.some((h) => Math.hypot(h.c.x - x, h.c.z - z) < h.r);

    const spans: Array<[P2, P2]> = [];
    const posts: Array<{ at: P2; k: (typeof roads.kerbs)[number]; wide: boolean }> = [];
    const runs = new Map<number, typeof roads.kerbs>();
    for (const k of roads.kerbs) {
      const l = runs.get(k.run);
      if (l) l.push(k);
      else runs.set(k.run, [k]);
    }
    for (const [run, ks] of runs) {
      const r = ks[0].road;
      const wide = r.cls === 'primary' || r.cls === 'secondary' || r.cls === 'tertiary';
      const grand = AROUND_MONAS.test(r.name ?? ''); // old shade trees and no advertisements round Merdeka Square
      const poles = run % 2 === 0 && r.cls !== 'service';
      let nextPole = 6;
      let nextLamp = 14;
      let nextTree = 4;
      let nextMisc = 9;
      let nextBoard = grand ? Infinity : 30 + rnd() * 60;
      let nextWeed = rnd() * 4;
      let last: { x: number; z: number; yaw: number; s: number } | null = null;
      yield;
      for (const k of ks) {
        const o = wide ? 0.42 : 0.2;
        const x = k.x + k.nx * o;
        const z = k.z + k.nz * o;
        if (nearLot(x, z)) {
          last = null;
          continue;
        }
        const yaw = Math.atan2(-k.nx, -k.nz); // facing the street
        if (k.s >= nextWeed) {
          // Weeds at the back edge of the pavement or gutter.
          const wo = wide ? 1.95 : 0.5;
          if (index.isOpen(k.x + k.nx * wo, k.z + k.nz * wo, 0.05)) props.add('weeds', k.x + k.nx * wo, k.z + k.nz * wo, { yaw: rnd() * 6, scale: 0.8 + rnd() * 0.9, tint: 0.75 + rnd() * 0.4 });
          nextWeed = k.s + 1.6 + rnd() * 5;
        }
        if ((r.cls === 'primary' || r.cls === 'secondary') && k.s >= nextBoard) {
          const bx = k.x + k.nx * 3.2, bz = k.z + k.nz * 3.2;
          if (index.isOpen(bx, bz, 1.2) && free(bx, bz, 4)) {
            put('billboard', bx, bz, 0.4, { yaw: yaw + Math.PI / 2 });
            nextBoard = k.s + 130 + rnd() * 90;
          }
        }
        if (poles && k.s >= nextPole && !index.buildingAt(x, z) && !barred('pole', x, z)) {
          put('pole', x, z, 0.18, { yaw });
          const from = last;
          // Cables never run through a deck.
          if (from && k.s - from.s < 45 && ![0.2, 0.35, 0.5, 0.65, 0.8].some((t) => index.roofed(from.x + (x - from.x) * t, from.z + (z - from.z) * t, 0.5, 8.4))) {
            this.cables(trim, from, { x, z, yaw });
            spans.push([from, { x, z }]);
          }
          posts.push({ at: { x, z }, k, wide });
          this.houseDrop(trim, { x, z, yaw }, k, index);
          last = { x, z, yaw, s: k.s };
          nextPole = k.s + 26 + rnd() * 7;
        } else if (!poles && wide && k.s >= nextLamp && free(x, z, 3)) {
          put('lamp', x, z, 0.12, { yaw });
          nextLamp = k.s + 28;
        } else if (wide && k.s >= nextTree && free(x, z, 3.2)) {
          const tx = k.x + k.nx * 0.8;
          const tz = k.z + k.nz * 0.8;
          const kind = rnd();
          const roomy = r.cls !== 'tertiary' && index.isOpen(k.x + k.nx * 4.2, k.z + k.nz * 4.2, 1.5) && free(tx, tz, 6);
          if (index.isOpen(tx, tz, 0.45)) put(roomy && (grand || kind < 0.5) ? 'treeWide' : kind < 0.7 ? 'treeTall' : 'treeRound', tx, tz, 0.2, { yaw: rnd() * 6, scale: (grand ? 1.1 : 0.8) + rnd() * 0.35, tint: 0.85 + rnd() * 0.3 });
          nextTree = k.s + 9 + rnd() * 9;
        } else if (k.s >= nextMisc && free(x, z, 2) && !inCarPark(k.x + k.nx, k.z + k.nz)) {
          const c = rnd();
          const mx = k.x + k.nx * (wide ? 1.35 : 0.5);
          const mz = k.z + k.nz * (wide ? 1.35 : 0.5);
          if (index.isOpen(mx, mz, 0.3)) {
            if (c < 0.3) put('pot', mx, mz, 0.26, { scale: 0.9 + rnd() * 0.3 });
            else if (c < 0.42 && wide) put('bin', mx, mz, 0.4, { yaw });
            else if (c < 0.52 && r === frontRoad) put('signNoPark', x, z, 0.06, { yaw: yaw + (k.nx > 0 ? 0.6 : -0.6) });
            else if (c < 0.62) put('flag', x, z, 0, { yaw: rnd() * 6 });
            else if (c < 0.72 && index.isOpen(k.x + k.nx * 2.4, k.z + k.nz * 2.4, 1)) {
              const cx = k.x + k.nx * 2.4;
              const cz = k.z + k.nz * 2.4;
              put('cart', cx, cz, 0.9, { yaw });
              const open = rnd() < WORLD.openStalls;
              reg.streetCarts.push({ x: cx, z: cz, open });
              // Many open warung tenda set a table and plastic stools out beside the cart;
              // a closed one (TUTUP) has them packed away.
              if (open && rnd() < 0.6) {
                const side = rnd() < 0.5 ? 1 : -1;
                const tx = cx - k.nz * 2.3 * side + k.nx * 0.2;
                const tz = cz + k.nx * 2.3 * side + k.nz * 0.2;
                if (index.isOpen(tx, tz, 1.25) && !index.buildingAt(tx, tz) && free(tx, tz, 1.5)) {
                  put('table', tx, tz, 0.5, { yaw: yaw + 0.1 });
                  reg.tables.push({ x: tx, z: tz });
                  for (const [dx, dz] of [[-0.62, 0.5], [0.55, 0.62], [0.68, -0.3], [-0.3, -0.72]].slice(0, 2 + Math.floor(rnd() * 3))) {
                    const ox = dx * Math.cos(yaw) + dz * Math.sin(yaw);
                    const oz = -dx * Math.sin(yaw) + dz * Math.cos(yaw);
                    put('stool', tx + ox, tz + oz, 0.19, { yaw: Math.atan2(-ox, -oz) });
                  }
                }
              }
            }
            else if (c < 0.8 && wide) put('bench', mx, mz, 0.5, { yaw });
            else if (c < 0.93 && !grand) {
              const bo = wide ? 2.3 : 1.1;
              const bx = k.x + k.nx * bo, bz = k.z + k.nz * bo;
              if (index.isOpen(bx, bz, 0.4) && index.isOpen(bx - k.nz * 1.45, bz + k.nx * 1.45, 0.2) && index.isOpen(bx + k.nz * 1.45, bz - k.nx * 1.45, 0.2) && free(bx, bz, 2) && !byHospital(bx, bz)) {
                props.add((['spanduk', 'spanduk2', 'spanduk3', 'spanduk4'] as PropKey[])[Math.floor(rnd() * 4)], bx, bz, { yaw });
                take(bx, bz);
                for (const e of [-1.45, 1.45]) this.collision.addPost(bx - k.nz * e, bz + k.nx * e, 0.05);
              }
            }
          }
          nextMisc = k.s + 7 + rnd() * 12;
        }
      }
    }

    this.areaCones(reg, put, (x, z) => !nearLot(x, z) && index.isOpen(x, z, 0.22) && free(x, z, 0.8) && !this.collision.blocked(x, z, 0.25));

    // Mapped trees and signals, then greenery on open land and in parks.
    for (const p of map.pois) {
      if (p.kind === 'tree' && !nearLot(p.at.x, p.at.z) && index.isOpen(p.at.x, p.at.z, 0.2)) put('treeRound', p.at.x, p.at.z, 0.22, { yaw: rnd() * 6, scale: 0.9 + rnd() * 0.5 });
      if (p.kind === 'signals') {
        for (const s of signalSpots(p.at, index)) if (!nearLot(s.x, s.z) && !index.buildingAt(s.x, s.z) && !index.lowAt(s.x, s.z, 0.1) && free(s.x, s.z, 1.2)) put('signal', s.x, s.z, 0.12, { yaw: s.yaw });
      }
    }
    const parks = map.areas.filter((a) => (a.kind === 'park' || a.kind === 'grass') && !a.field);
    const pitches = map.areas.filter((a) => a.kind === 'pitch' || a.kind === 'water' || a.kind === 'parking');
    const tries = Math.round(reg.area * WORLD.greenery);
    for (let i = 0; i < tries; i++) {
      if (i % 60 === 0) yield;
      const p = reg.sample(rnd);
      const c = rnd();
      if (!p || nearLot(p.x, p.z) || settled(p) || this.collision.seaAt(p.x, p.z)) continue;
      const park = parks.some((q) => pointInPolygon(p, q.ring));
      if (!park && c > 0.5) continue;
      if (pitches.some((q) => pointInPolygon(p, q.ring))) continue;
      if (!index.isOpen(p.x, p.z, 1.3) || !free(p.x, p.z, park ? 4 : 3.2)) continue;
      const o = { yaw: rnd() * 6, scale: 0.8 + rnd() * 0.5, tint: 0.8 + rnd() * 0.35 };
      if (park ? c < 0.6 : c < 0.16) put('treeRound', p.x, p.z, 0.24, { ...o, scale: o.scale * 1.15 });
      else if (c < (park ? 0.75 : 0.2)) put('palm', p.x, p.z, 0.2, o);
      else if (!park && c < 0.27) put('banana', p.x, p.z, 0.2, o);
      else put('shrub', p.x, p.z, 0, { ...o, scale: o.scale * 1.3 });
    }

    // On a celebration, last of all: the rest of the street stands where it always does.
    const day = FESTIVE.now;
    if (!day) return;
    const luck = seededRandom(1708 + reg.layer * 37);
    const clear = (x: number, z: number, r: number) => !nearLot(x, z) && index.isOpen(x, z, r) && !this.collision.blocked(x, z, r);
    for (const [a, b] of spans) festoon(get, [a.x, 5.05, a.z], [b.x, 5.05, b.z]);
    // Across the narrow streets, from every other pole to a bamboo on the far side.
    posts.forEach(({ at, k, wide }, i) => {
      if (wide || i % 2) return;
      const w = k.road.width + 0.5;
      const [x, z] = [at.x - k.nx * w, at.z - k.nz * w];
      if (!clear(x, z, 0.12) || !free(x, z, 0.8)) return;
      trim.tube([x, 0, z], [x, 5.3, z], 0.045, 0.03, 6, rgb(0xb59a62));
      this.collision.addPost(x, z, 0.06);
      take(x, z);
      festoon(get, [at.x, 5.1, at.z], [x, 5.2, z], 0.3);
    });
    const r = CENTRE_RADIUS[day];
    const centre = (x: number, z: number, yaw: number): boolean => {
      if (!reg.contains({ x, z }) || !clear(x, z, r + 0.2) || !free(x, z, r + 1.2)) return false;
      put('festive', x, z, r * 0.8, { yaw });
      return true;
    };
    const banners = (['spanduk', 'spanduk2', 'spanduk3', 'spanduk4'] as PropKey[]).flatMap((k) => [...props.placements(k)]);
    for (const ks of runs.values()) {
      const c = ks[0].road.cls;
      if (c !== 'primary' && c !== 'secondary' && c !== 'tertiary') continue;
      yield;
      let nextFlag = 3, nextCentre = 12 + luck() * 30;
      for (const k of ks) {
        const yaw = Math.atan2(-k.nx, -k.nz);
        if (k.s >= nextCentre && centre(k.x + k.nx * 3.1, k.z + k.nz * 3.1, yaw)) nextCentre = k.s + 60 + luck() * 40;
        const [x, z] = [k.x + k.nx * 0.3, k.z + k.nz * 0.3];
        if (k.s < nextFlag || nearLot(x, z) || !free(x, z, 1.2)) continue;
        // Never right in front of something worth looking at.
        if ([...banners, ...props.placements('festive')].some((p) => Math.hypot(p.x - x, p.z - z) < 3.7)) continue;
        props.add('flag', x, z, { yaw: yaw + 0.4 });
        take(x, z);
        nextFlag = k.s + 9;
      }
    }
    for (const a of parks) {
      const [xs, zs] = [a.ring.map((p) => p.x), a.ring.map((p) => p.z)];
      const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
      const [w, d] = [Math.max(...xs) - x0, Math.max(...zs) - z0];
      for (let i = 0, n = 0; i < 24 && n < 2; i++) {
        const p = { x: x0 + luck() * w, z: z0 + luck() * d };
        if (pointInPolygon(p, a.ring) && centre(p.x, p.z, luck() * 6)) n++;
      }
    }
  }

  /** Mapped parking areas: a pair of cones at the way in and a few more along the edge, just outside the bays. */
  private areaCones(reg: Region, put: Put, open: (x: number, z: number) => boolean): void {
    for (const a of reg.map.areas) {
      if (a.kind !== 'parking' || a.ring.length < 3) continue;
      const rnd = seededRandom(Math.abs(Math.round(a.ring[0].x * 13 + a.ring[0].z * 7)) + a.ring.length);
      const edge: Array<P2 & { road: number }> = [];
      a.ring.forEach((p, i) => {
        const q = a.ring[(i + 1) % a.ring.length], l = Math.hypot(q.x - p.x, q.z - p.z);
        if (l < 0.5) return;
        const nx = (q.z - p.z) / l, nz = -(q.x - p.x) / l;
        const s = pointInPolygon({ x: (p.x + q.x) / 2 + nx * 0.1, z: (p.z + q.z) / 2 + nz * 0.1 }, a.ring) ? -1 : 1;
        for (let d = 0.6; d < l - 0.3; d += 1.1) {
          const c = { x: p.x + ((q.x - p.x) * d) / l + nx * 0.3 * s, z: p.z + ((q.z - p.z) * d) / l + nz * 0.3 * s };
          if (open(c.x, c.z)) edge.push({ ...c, road: reg.index.nearestRoad(c.x, c.z, 30)?.edge ?? 99 });
        }
      });
      if (!edge.length) continue;
      const set = (c: P2) => open(c.x, c.z) && put('cone', c.x, c.z, 0.18, { y: this.collision.surfaceAt(c.x, c.z), yaw: rnd() * 6, tint: 0.82 + rnd() * 0.18 });
      const gate = edge.reduce((m, c) => (c.road < m.road ? c : m));
      set(gate);
      const other = edge.filter((c) => { const d = Math.hypot(c.x - gate.x, c.z - gate.z); return d > 3.2 && d < 5.5; })[0];
      if (other) set(other);
      for (let i = 2 + Math.floor(rnd() * 4); i > 0; i--) set(edge[Math.floor(rnd() * edge.length)]);
    }
  }

  /** A mapped filling station, set along its street where the pumps have room; returns its islands. */
  private fuelStation(reg: Region, mapped: P2, get: Batches, clear: (x: number, z: number) => boolean): Kit[] {
    const near = reg.index.nearestRoad(mapped.x, mapped.z, 60, (r) => r.cls === 'primary' || r.cls === 'secondary' || r.cls === 'tertiary');
    // Facing its street: the front looks from the forecourt to the nearest point of the road.
    const yaw = near ? Math.atan2(near.x - mapped.x, near.z - mapped.z) : 0;
    const sites = stationSite(mapped, yaw, (x, z) => reg.index.isOpen(x, z, 0.6) && clear(x, z), (x, z) => !reg.index.buildingAt(x, z) && !this.collision.blocked(x, z, 0.3));
    for (const k of sites) fuelStation(k, get, this.collision);
    return sites;
  }

  /** Two slack wires from a pole to the house behind it. */
  private houseDrop(b: MeshBatch, pole: { x: number; z: number; yaw: number }, k: { nx: number; nz: number }, index: StreetIndex): void {
    for (const lean of [-0.45, 0.4]) {
      const ux = k.nx * Math.cos(lean) - k.nz * Math.sin(lean), uz = k.nz * Math.cos(lean) + k.nx * Math.sin(lean);
      for (let d = 1.5; d < 13; d += 0.5) {
        const x = pole.x + ux * d, z = pole.z + uz * d;
        const home = index.buildingAt(x, z);
        if (!home) continue;
        const y1 = Math.min(home.height - 0.3, 5.6);
        let prev: [number, number, number] = [pole.x, 7.05, pole.z];
        for (let i = 1; i <= 5; i++) {
          const t = i / 5;
          const cur: [number, number, number] = [pole.x + ux * d * t, 7.05 + (y1 - 7.05) * t - 1.5 * t * (1 - t), pole.z + uz * d * t];
          b.tube(prev, cur, 0.011, 0.011, 3, rgb(0x1b1c1e));
          prev = cur;
        }
        break;
      }
    }
  }

  private cables(b: MeshBatch, a: { x: number; z: number; yaw: number }, c: { x: number; z: number; yaw: number }): void {
    const black = rgb(0x17181a);
    const end = (p: { x: number; z: number; yaw: number }, o: number, y: number) => ({ x: p.x + Math.cos(p.yaw) * o, y, z: p.z - Math.sin(p.yaw) * o });
    for (const [o, y, sag] of [[-0.75, 8.1, 0.5], [-0.3, 8.1, 0.55], [0.3, 8.1, 0.48], [0.75, 8.1, 0.6], [-0.4, 7.25, 0.85], [0.1, 7.1, 1.0], [0.35, 6.7, 0.7], [0.15, 6.35, 1.15], [-0.2, 5.9, 1.3], [0.25, 5.65, 0.95]]) {
      const p = end(a, o, y);
      const q = end(c, o, y);
      const n = 7;
      let prev: [number, number, number] = [p.x, p.y, p.z];
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const cur: [number, number, number] = [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t - sag * 4 * t * (1 - t), p.z + (q.z - p.z) * t];
        b.tube(prev, cur, 0.014, 0.014, 3, black);
        prev = cur;
      }
    }
  }
}


// Everything that belongs to one loaded location: static world, vehicles,
// people, and their views. Rebuilt when the player picks another place.

import { t as tr } from '../i18n';
import { shopGood } from '../game/ShopGoods';
import * as THREE from 'three';
import { GEO } from '../geo/GeoConfig';
import { merge, readTile } from '../geo/MapStore';
import { famousSpots, isOfficial, officialParking, parkingSigns, parkingSpots, type ParkingSpot } from '../geo/ParkingSpots';
import type { LandmarkId } from '../geo/Landmarks';
import { BORDERS, cityAt, type CityId } from '../geo/Cities';
import { loadCity, type CityPack } from '../geo/CityPack';
import { CityBorder } from '../game/CityBorder';
import { fetchTileExtract } from '../geo/OsmClient';
import { buildTileMap, loadedFrom, startLimit, TILE, tileId, type Loaded, type TileKey } from '../geo/Tiles';
import type { P2 } from '../geo/geometry2d';
import type { MapData, OsmExtract } from '../geo/types';
import type { WorldData } from '../geo/WorldSource';
import { InteractionManager } from '../game/InteractionManager';
import { ParkingManager } from '../game/ParkingManager';
import type { Dazzled } from '../game/Dazzle';
import { hears, inLane, laneOf, pathOf, scare, wayOut, type Lane } from '../game/Scare';
import { THANKS } from '../game/SmallTalk';
import { chatFor, voiceOfModel, younger, type Voice } from '../audio/Voices';
import { PedestrianManager, Person } from '../game/PedestrianManager';
import { TrafficManager, TrafficVehicle } from '../game/TrafficManager';
import { StallStops } from '../game/StallStops';
import { AreaParking, ParkedVehicle } from '../game/AreaParking';
import { StreetCars, type StreetGround } from '../game/StreetCars';
import { Vehicle } from '../game/Vehicle';
import { BikeRide, type SavedLoan } from '../game/BikeRide';
import { CONFIG, VEHICLE_DEFS } from '../game/GameConfig';
import { isWreck, wearKey, wearOf } from '../game/Damage';
import { VehicleManager } from '../game/VehicleManager';
import { DynamicWorld, type Mover } from '../sim/Mover';
import { Human, policeLook, soldierLook } from '../world/Human';
import { driverLook, forgetDriver, joggerLook, riderLook, sellerLook, walkerLook } from '../world/People';
import type { Spot } from '../sim/CollisionWorld';
import { boothAt } from '../world/LotBuilder';
import { LotMarkers } from '../world/LotMarkers';
import type { Materials } from '../world/Materials';
import type { VehicleFactory } from '../world/VehicleFactory';
import { VehicleView } from '../world/VehicleView';
import { CrashEffects } from '../world/CrashEffects';
import type { VendorType } from '../game/VendorTypes';
import { VendorCartView } from '../world/VendorCart';
import { ParkingPaint } from '../world/ParkingPaint';
import { World, type Region, type Stall } from '../world/World';
import { obbOverlap } from '../sim/obb';
import type { ParkingBay } from '../game/ParkingManager';
import { LooseCones } from '../world/LooseCones';
import { Footprints } from '../world/Footprints';
import { LIGHT } from '../game/Light';


const STREAM = {
  /** The map is shown this far around the player (m); outside the cities it is asked from the servers then. */
  reach: GEO.reach,
  /** People, traffic, sellers and parked cars live in tiles nearer than this (m). */
  liveAt: LIGHT.net ? 420 : 330,
  /** Forget a tile once the player is this far from its edge (m). */
  dropAt: GEO.reach + 200,
  /** Wait before asking again for a tile that failed (ms). */
  retryMs: 8000,
};

/** People and carts are drawn this far away (m); nothing is removed nearer while in view. */
export const SEE = 150;

/** What someone is saying, shown over their head. */
export interface Bubble {
  shout: string;
  shoutLeft: number;
  type: { label: string };
}

const CHAT_REACH = 3.6; // metres
const CHAT_REST = 90; // seconds before the same person talks again

const CUSTOMER_ABOARD = new Set(['arriving', 'queued', 'waiting', 'assigned', 'entering', 'parking', 'misparked', 'departing', 'leaving']);

export class WorldSession {
  readonly world: World;
  readonly dynamic = new DynamicWorld();
  readonly parking: ParkingManager;
  readonly vehicles: VehicleManager;
  readonly traffic: TrafficManager;
  /** Cars and motorbikes stopped at street food stalls. */
  readonly stops: StallStops;
  /** Parked cars in the map's other parking areas. */
  readonly areas: AreaParking;
  private readonly bayPaint: ParkingPaint;
  /** Height of the ground at a point: whatever moves stands on it. */
  private readonly under = (x: number, z: number): number => this.world.collision.surfaceAt(x, z);
  /** Cars standing beside the smaller streets, free to drive. */
  readonly streetCars: StreetCars;
  /** The attendant on a borrowed bike. */
  readonly ride = new BikeRide();
  readonly interaction: InteractionManager;
  /** Somebody opens their mouth: `at` moves along with them. */
  onSpeak: ((at: { x: number; z: number }, voice: Voice, bubble: Bubble) => void) | null = null;
  people!: PedestrianManager;
  /** Wet prints left by anyone who came through water. */
  readonly footprints = new Footprints();
  /** Traffic cones kicked over. */
  readonly cones: LooseCones;
  private effects: CrashEffects;
  private outOf = new Map<Mover, Person>();
  private markers: LotMarkers;
  private views = new Map<Mover, VehicleView>();
  private humans = new Map<Person, Human>();
  private pool: Human[] = [];
  private riders = new WeakSet<Human>();
  /** Sellers standing behind open food stalls, made when the player comes near. */
  private sellers: Array<{ region: string; trade: VendorType; x: number; z: number; yaw: number; human: Human | null; busy: number; next: number; thanks: number; startled: number; aside: { x: number; z: number; k: number } | null; bubble: { shout: string; shoutLeft: number; type: { label: string } } }> = [];
  /** Vendors and joggers keep their own look; the key changes with the trade. */
  private special = new Map<Person, { key: string; human: Human; cart: VendorCartView | null }>();

  constructor(
    readonly data: WorldData,
    private scene: THREE.Scene,
    private mats: Materials,
    private factory: VehicleFactory,
  ) {
    this.world = new World(data, mats);
    const fixed = this.world.collision;
    this.dynamic.solid = (x, z, r, kerb) => fixed.blocked(x, z, r) || fixed.seaAt(x, z) || (kerb && fixed.paveAt(x, z) > 0);
    this.packs.set(data.location.city, data.pack);
    this.border = new CityBorder((p) => { const g = data.frame.geo(p); return cityAt(g.lat, g.lon); }, data.location.city);
    this.world.collision.barred = this.border.bars;
    this.borders = BORDERS.map((l) => l.map((g) => data.frame.toLot(data.frame.proj.toLocal(g.lat, g.lon))));
    this.cones = new LooseCones(mats, this.world.collision);
    this.parking = new ParkingManager(data.lot);
    this.vehicles = new VehicleManager(data.lot, this.parking, this.dynamic);
    this.traffic = new TrafficManager([...data.routes, ...this.world.start.routes], this.dynamic);
    this.traffic.hubs = data.map.landmarks ?? [];
    this.stops = new StallStops(this.world.collision, this.dynamic);
    const lot = data.lot;
    const grounds = new WeakMap<Region, StreetGround>();
    const groundAt = (p: P2): StreetGround | null => {
      const r = this.world.builtAt(p);
      if (!r) return null;
      let g = grounds.get(r);
      if (!g) grounds.set(r, (g = { ...r, routes: [...data.routes, ...r.routes], flags: r.props.placements('flag') }));
      return g;
    };
    this.areas = new AreaParking(this.world.collision, this.dynamic, (p) => Math.abs(p.x) < lot.width / 2 + 6 && p.z > -lot.depth - 6 && p.z < lot.roadZ + 2, Math.random,
      (p) => this.traffic.hubs.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < h.reach + 60),
      { spots: () => this.lots(), ground: groundAt, room: (g, b, inArea) => this.streetCars.room(g, b, inArea) });
    this.areas.addAreas('start', data.map.areas);
    this.streetCars = new StreetCars(this.world.collision, this.dynamic, groundAt, (p) => Math.abs(p.x) < lot.width / 2 + 10 && p.z > -lot.depth - 6 && p.z < lot.roadZ + 12, Math.random, () => this.famousSpots(), (b) => this.areas.reserved(b));
    this.interaction = new InteractionManager(this.vehicles, this.parking);
    this.markers = new LotMarkers(this.parking);
    this.effects = new CrashEffects(factory, this.under);
    this.footprints.ground = this.under;
    this.bayPaint = new ParkingPaint(mats, (x, z) => this.world.collision.paveAt(x, z));
  }

  async prepare(onProgress: (f: number) => void): Promise<void> {
    await this.world.buildInitial(onProgress);
    // Walkways are validated against the solids created above.
    this.people = new PedestrianManager(this.world.walkways, this.data.lot, this.world.collision, this.dynamic);
    this.scene.add(this.world.group, this.markers.group, this.footprints.mesh, this.footprints.splash, this.cones.group, this.bayPaint.group, this.effects.mesh, this.effects.lids);
    this.addSellers('start', this.world.stalls);
    this.stops.addStalls('start', this.world.stalls);
    this.loaded = loadedFrom(this.data.map);
    this.reset();
  }

  private addSellers(region: string, stalls: Stall[]): void {
    for (const s of stalls) {
      // Behind the open end of the counter (the glass case fills the other),
      // facing the customers and the street.
      const [lx, lz] = [0.5, -0.8];
      const x = s.x + lx * Math.cos(s.yaw) + lz * Math.sin(s.yaw);
      const z = s.z - lx * Math.sin(s.yaw) + lz * Math.cos(s.yaw);
      this.sellers.push({ region, trade: s.trade, x, z, yaw: s.yaw + (Math.random() - 0.5) * 0.5, human: null, busy: 0, next: 2 + Math.random() * 8, thanks: 0, startled: 0, aside: null, bubble: { shout: '', shoutLeft: 0, type: s.trade } });
    }
  }

  /**
   * Food the attendant can buy within reach: from a vendor's cart, or at an
   * open stall with its seller, each with a trade of its own.
   */
  foodNear(x: number, z: number, reach = 2.4): { name: string; price: number; thank: () => void } | null {
    // After a sale the seller stops and waves: thanks, said once and shown in a bubble.
    for (const w of this.people.vendors) {
      const menu = w.vendor!.type.menu;
      if (!menu) continue;
      const c = w.vendor!.cart;
      if (Math.hypot(w.x - x, w.z - z) < reach || Math.hypot(c.x - x, c.z - z) < reach + 0.4) {
        return { ...menu, thank: () => this.people.thank(w, { x, z }) };
      }
    }
    for (const s of this.sellers) {
      if (!s.human || Math.hypot(s.x - x, s.z - z) > reach + 1.2) continue;
      return {
        ...s.trade.menu!, thank: () => {
          s.thanks = 3;
          s.bubble.shout = THANKS;
          s.bubble.shoutLeft = 2.6;
          this.onSpeak?.(s, voiceOfModel(s.human?.look.model), s.bubble);
        },
      };
    }
    // Warung counters along the shop-houses: snacks and drinks.
    const sh = this.world.collision.shopNear(x, z, 1.8);
    if (sh) {
      const key = `${sh.x.toFixed(1)},${sh.z.toFixed(1)}`;
      const good = shopGood(sh.seed, this.sold.get(key) ?? 0);
      return {
        ...good, thank: () => {
          this.sold.set(key, (this.sold.get(key) ?? 0) + 1);
          const talk = { x: sh.x, z: sh.z, vendor: { shout: THANKS, shoutLeft: 2.6, type: { label: 'Warung' } } };
          this.shopTalk.push(talk);
          this.onSpeak?.(talk, Math.floor(Math.abs(sh.x + sh.z)) % 2 ? 'man' : 'woman', talk.vendor); // always the same keeper
        },
      };
    }
    return null;
  }

  /** Sales at each warung counter, so the next offer changes. */
  private sold = new Map<string, number>();
  /** Warung keepers saying thanks, for speech bubbles. */
  private shopTalk: Array<{ x: number; z: number; vendor: { shout: string; shoutLeft: number; type: { label: string } } }> = [];

  /** Stall sellers saying thanks just now, for speech bubbles. */
  get sellerBubbles(): Array<{ x: number; z: number; vendor: { shout: string; shoutLeft: number; type: { label: string } } }> {
    return [...this.sellers.filter((s) => s.human && s.bubble.shoutLeft > 0).map((s) => ({ x: s.x, z: s.z, vendor: s.bubble })), ...this.shopTalk, ...this.complaints];
  }

  private dropSeller(s: { human: Human | null }): void {
    s.human?.group.removeFromParent();
    s.human?.dispose();
    s.human = null;
  }

  // --- Streaming map tiles past the starting area ---------------------------

  private loaded!: Loaded;
  /** Tiles shown with only what ships with the game, until their streets arrive. */
  private bare = new Set<string>();
  /** Tiles without any such place. */
  private plain = new Set<string>();
  private fetchedAt = 0;
  private fetching: string | null = null;
  /** Looking a tile up among the saved ones. */
  private looking = false;
  /** Tiles that are not saved: only the map servers have them. */
  private unsaved = new Set<string>();
  private failed = new Map<string, number>();
  /** After a refusal the servers get a rest, longer each time in a row. */
  private pauseUntil = 0;
  private strikes = 0;
  private streamTimer = 0;
  private disposed = false;
  private tileIdsOf = new Map<string, { buildings: number[]; areas: number[]; pois: number[] }>();
  /** Shown to the player while new map is on its way. */
  streamNote = '';

  /** Fetch tiles the player is getting near, drop those far behind. */
  private stream(dt: number, player: { x: number; z: number }): void {
    for (const r of this.world.takeReady()) this.quiet.set(r.id, r);
    this.streamTimer -= dt;
    if (this.streamTimer > 0) return;
    this.streamTimer = 0.5;
    const wf = this.data.frame;
    const p = wf.fromLot(player);
    const h = TILE.size / 2;
    const gap = (t: TileKey) => Math.hypot(Math.max(0, Math.abs(p.x - t.i * TILE.size) - h), Math.max(0, Math.abs(p.z - t.j * TILE.size) - h));

    for (const id of this.world.tileIds) {
      const [i, j] = id.split(',').map(Number);
      const d = gap({ i, j });
      const quiet = this.quiet.get(id);
      if (d > STREAM.dropAt) this.dropTile(id);
      else if (quiet && d < STREAM.liveAt) {
        this.quiet.delete(id);
        this.regionReady(quiet);
      }
    }

    // Nearest missing tile within reach; the start circle covers its middle.
    const c = wf.tileAt(player);
    let want: TileKey | null = null;
    let wd = Infinity;
    let look: TileKey | null = null;
    let ld = Infinity;
    let edge = false;
    const span = Math.ceil(STREAM.reach / TILE.size) + 1;
    for (let i = c.i - span; i <= c.i + span; i++) {
      for (let j = c.j - span; j <= c.j + span; j++) {
        const t = { i, j };
        const far = Math.hypot(Math.abs(i * TILE.size) + h, Math.abs(j * TILE.size) + h);
        if (far <= startLimit() || (this.world.hasTile(t) && !this.bare.has(tileId(t)))) continue;
        const d = gap(t);
        // About to walk into it (inside the start circle, it is already covered).
        if (d < 80 && Math.hypot(p.x, p.z) > startLimit() - 80) edge = true;
        if (!this.unsaved.has(tileId(t))) {
          if (d < STREAM.reach && d < ld) [look, ld] = [t, d];
          continue;
        }
        if (this.fetching === tileId(t) || (this.failed.get(tileId(t)) ?? 0) > performance.now()) continue;
        if (d < STREAM.reach && d < wd && !this.across(t)) [want, wd] = [t, d];
      }
    }
    // Saved places come first and wait for no server.
    if (look && !this.looking && (ld < STREAM.liveAt || !this.world.busy)) void this.lookUp(look, player);
    // The map servers are slow or refusing: what ships with the game need not wait for them.
    if (this.strikes || (this.fetching && performance.now() - this.fetchedAt > 4000)) {
      const near: TileKey[] = [];
      for (let i = c.i - 1; i <= c.i + 1; i++) for (let j = c.j - 1; j <= c.j + 1; j++) near.push({ i, j });
      const t = near.filter((q) => {
        const far = Math.hypot(Math.abs(q.i * TILE.size) + h, Math.abs(q.j * TILE.size) + h);
        return far > startLimit() && gap(q) < STREAM.reach && !this.world.hasTile(q) && this.unsaved.has(tileId(q)) && !this.plain.has(tileId(q));
      }).sort((a, b) => gap(a) - gap(b))[0];
      if (t) (this.addTile(t, { elements: [] }, player, true) ? this.bare : this.plain).add(tileId(t));
    }
    if (want && !this.fetching && performance.now() > this.pauseUntil) void this.fetchTile(want, player);
    this.streamNote = edge ? tr(this.fetching || (look && ld < 80) ? 'Memuat area baru…' : !navigator.onLine ? 'Lagi offline, area ini belum tersimpan.' : 'Server peta lagi sibuk, sedang dicoba lagi…') : '';
  }

  /** The cities whose map is at hand. */
  private packs = new Map<CityId, CityPack>();
  /** Where the attendant may go. */
  readonly border: CityBorder;
  /** The city borders in the lot frame, for the maps. */
  readonly borders: ReadonlyArray<readonly P2[]>;

  /** Have the map of a city ready, and show what was missing without it. */
  async openCity(c: CityId, onProgress?: (part: number) => void): Promise<void> {
    if (this.packs.has(c)) return;
    const pack = await loadCity(c, onProgress);
    this.packs.set(c, pack);
    this.sheets.clear();
    this.unsaved.clear(); // look again, also for tiles shown only in part
  }

  /** Whether some of a tile lies in a city that is not loaded: its map comes with that city, not from the servers. */
  private across(t: TileKey): boolean {
    const b = this.data.frame.box(t);
    return [b.s, (b.s + b.n) / 2, b.n].some((la) => [b.w, (b.w + b.e) / 2, b.e].some((lo) => { const c = cityAt(la, lo); return !!c && !this.packs.has(c); }));
  }

  /** Bring in a tile from the cities at hand or visited before, or note that it has to be fetched. */
  private async lookUp(t: TileKey, player: { x: number; z: number }): Promise<void> {
    const id = tileId(t), box = this.data.frame.box(t);
    this.looking = true;
    try {
      let part: OsmExtract | null = null;
      for (const p of this.packs.values()) {
        const got = await p.tile(box);
        if (got?.whole) {
          if (!this.disposed) this.fill(t, got.extract, player);
          return;
        }
        if (got) part = part ? merge([part, got.extract]) : got.extract;
      }
      const saved = await readTile(id, box);
      if (this.disposed) return;
      if (saved) return this.fill(t, saved, player);
      // The rest comes from the servers or with the next city; until then what is known will do.
      this.unsaved.add(id);
      if (part && !this.world.hasTile(t) && this.addTile(t, part, player, true)) this.bare.add(id);
    } catch (err) {
      console.warn('[osm] saved tile', id, 'unusable', err);
      this.unsaved.add(id);
    } finally {
      this.looking = false;
    }
  }

  /** Map-only tiles for the big map, newest last; null while there is nothing to show of one. */
  private sheets = new Map<string, MapData | null>();
  private wantSheets: { at: P2; reach: number; fresh: () => void } | null = null;
  private drawingSheets = false;

  /** The map around a spot where nothing is built, from the cities at hand; what is missing comes one by one. */
  sheetsBy(at: P2, reach: number, fresh: () => void): MapData[] {
    this.wantSheets = { at, reach, fresh };
    if (!this.drawingSheets) void this.drawSheets();
    return [...this.sheets].filter(([id, m]) => m && !this.world.tileIds.includes(id)).map(([, m]) => m!);
  }

  private async drawSheets(): Promise<void> {
    this.drawingSheets = true;
    try {
      while (this.wantSheets && !this.disposed) {
        const { at, reach, fresh } = this.wantSheets, wf = this.data.frame, c = wf.tileAt(at), n = Math.ceil(reach / TILE.size) + 1;
        const away = (t: TileKey) => Math.hypot(t.i * TILE.size - this.tileFrame(at).x, t.j * TILE.size - this.tileFrame(at).z);
        const here: TileKey[] = [];
        for (let i = c.i - n; i <= c.i + n; i++) for (let j = c.j - n; j <= c.j + n; j++) here.push({ i, j });
        const next = here.filter((t) => away(t) < reach + TILE.size * 0.71 && !this.sheets.has(tileId(t)) && !this.world.hasTile(t)).sort((a, b) => away(a) - away(b))[0];
        if (!next) return;
        let part: OsmExtract | null = null;
        for (const p of this.packs.values()) {
          const got = await p.tile(wf.box(next));
          if (!got) continue;
          part = part && !got.whole ? merge([part, got.extract]) : got.extract;
          if (got.whole) break;
        }
        if (this.disposed) return;
        this.sheets.set(tileId(next), part ? buildTileMap(part, next, wf, { buildings: new Set(), areas: new Set(), pois: new Set() }) : null);
        // The oldest go; enough stay for the widest view.
        for (const id of this.sheets.keys()) if (this.sheets.size > 90) this.sheets.delete(id);
        if (part) fresh();
        await new Promise((r) => setTimeout(r, 0)); // the map stays quick to drag
      }
    } catch (err) {
      console.warn('[peta]', err);
    } finally {
      this.drawingSheets = false;
    }
  }

  /** A spot in the frame of the tiles. */
  private tileFrame(p: P2): P2 {
    return this.data.frame.fromLot(p);
  }

  private async fetchTile(t: TileKey, player: { x: number; z: number }): Promise<void> {
    const id = tileId(t);
    this.fetching = id;
    this.fetchedAt = performance.now();
    try {
      const extract = await fetchTileExtract(id, this.data.frame.box(t));
      if (this.disposed) return;
      this.unsaved.delete(id);
      this.fill(t, extract, player);
      this.strikes = 0;
    } catch (err) {
      console.warn('[osm] tile', id, 'failed', err);
      this.failed.set(id, performance.now() + STREAM.retryMs);
      this.strikes++;
      this.pauseUntil = performance.now() + Math.min(30000, 3000 * 2 ** (this.strikes - 1));
    } finally {
      if (this.fetching === id) this.fetching = null;
    }
  }

  /** A tile's whole map, in place of what was shown of it so far. */
  private fill(t: TileKey, extract: OsmExtract, player: { x: number; z: number }): void {
    if (this.bare.has(tileId(t))) this.dropTile(tileId(t));
    if (!this.world.hasTile(t)) this.addTile(t, extract, player);
  }

  /** Put a tile in the world. A `bare` one, not all there yet, only if it has something to show. */
  private addTile(t: TileKey, extract: OsmExtract, player: { x: number; z: number }, bare = false): boolean {
    const id = tileId(t);
    const before = { b: new Set(this.loaded.buildings), a: new Set(this.loaded.areas), p: new Set(this.loaded.pois) };
    const map = buildTileMap(extract, t, this.data.frame, this.loaded, !bare);
    if (bare && !map.landmarks?.length && !map.buildings.length && !map.roads.length) return false;
    this.tileIdsOf.set(id, {
      buildings: map.buildings.map((b) => b.id).filter((x) => !before.b.has(x)),
      areas: map.areas.map((a) => a.id).filter((x) => !before.a.has(x)),
      pois: map.pois.map((q) => q.id).filter((x) => !before.p.has(x)),
    });
    this.world.addTile(t, map, player);
    this.traffic.hubs = this.world.maps.flatMap((m) => m.landmarks ?? []);
    return true;
  }

  private famous: { maps: readonly MapData[]; at: ParkingSpot[]; official: Set<LandmarkId> } | null = null;
  private famousSpots(): readonly ParkingSpot[] {
    const maps = this.world.maps, f = this.famous;
    if (!f || f.maps.length !== maps.length || f.maps.some((m, i) => m !== maps[i])) {
      const at = famousSpots(maps);
      this.famous = { maps, at, official: officialParking(maps) };
    }
    return this.famous!.at;
  }
  /** The famous places with a parking area on the map, open to the public. */
  get officialParking(): ReadonlySet<LandmarkId> {
    this.famousSpots();
    return this.famous!.official;
  }

  private posts: { maps: readonly MapData[]; at: ParkingSpot[] } | null = null;
  /** The real parking lots without a mapped outline: minimarkets' forecourts and lots mapped as a point. */
  private lots(): readonly ParkingSpot[] {
    const maps = this.world.maps, f = this.posts;
    if (!f || f.maps.length !== maps.length || f.maps.some((m, i) => m !== maps[i])) {
      this.posts = { maps, at: maps.flatMap((m) => parkingSpots(m).filter((s) => isOfficial(s) && !s.area)) };
    }
    return this.posts!.at;
  }

  private signs: { maps: readonly MapData[]; laid: number; empty: number; all: boolean; at: P2[] } | null = null;
  /** Where the maps show a blue P. */
  parkingSigns(all: boolean): P2[] {
    const maps = this.world.maps, laid = this.areas.places(all), empty = this.areas.empties, s = this.signs;
    if (!s || s.laid !== laid.length || s.empty !== empty || s.all !== all || s.maps.length !== maps.length || s.maps.some((m, i) => m !== maps[i])) {
      this.signs = { maps, laid: laid.length, empty, all, at: parkingSigns(maps, laid, (p) => this.areas.isEmpty(p)) };
    }
    return this.signs!.at;
  }

  private regionReady(r: Region): void {
    this.people.addWays(r.walkways);
    this.traffic.addRoutes(r.routes);
    this.addSellers(r.id, r.stalls);
    this.stops.addStalls(r.id, r.stalls);
    this.areas.addAreas(r.id, r.map.areas);
  }

  /** Built tiles still too far off for people and traffic. */
  private quiet = new Map<string, Region>();

  private dropTile(id: string): void {
    this.bare.delete(id);
    this.unsaved.delete(id); // by now it may be saved
    this.quiet.delete(id);
    const r = this.world.removeTile(id);
    if (!r) return;
    this.people.dropWays(r.walkways);
    this.traffic.removeRoutes(r.routes);
    this.stops.dropRegion(id);
    this.areas.dropRegion(id);
    for (const s of this.sellers) if (s.region === id) this.dropSeller(s);
    this.sellers = this.sellers.filter((s) => s.region !== id);
    const ids = this.tileIdsOf.get(id);
    if (ids) {
      for (const x of ids.buildings) this.loaded.buildings.delete(x);
      for (const x of ids.areas) this.loaded.areas.delete(x);
      for (const x of ids.pois) this.loaded.pois.delete(x);
      this.tileIdsOf.delete(id);
    }
  }

  /**
   * Where the attendant starts: leaning on the parking post, on the side that
   * is free, with the camera in front and to the side so that both show and
   * walking ahead leads into the lot.
   */
  get start(): { lean: Spot; azimuth: number } {
    const { x, z, half } = boothAt(this.data.lot);
    const col = this.world.collision;
    const sides = [
      { nx: 0, nz: 1, turn: -0.85 }, // the street side
      { nx: 1, nz: 0, turn: -1.15 }, // the driving aisle
      { nx: 0, nz: -1, turn: 0.85 },
    ];
    const free = sides.find(({ nx, nz, turn }) => {
      const px = x + nx * (half + 0.5), pz = z + nz * (half + 0.5);
      const az = Math.atan2(nx, nz) + turn;
      return !col.blocked(px, pz, 0.3) && [1, 2, 3, 4].every((k) => !col.blocked(px + Math.sin(az) * k, pz + Math.cos(az) * k, 0.4));
    }) ?? sides[0];
    const { nx, nz, turn } = free;
    return { lean: { x: x + nx * half, z: z + nz * half, r: 0, nx, nz, kind: 'wall' }, azimuth: Math.atan2(nx, nz) + turn };
  }

  reset(): void {
    this.vehicles.reset();
    this.parking.reset();
    this.people.resetCustomers();
    this.footprints.clear();
    this.dynamic.movers = [];
    this.ride.reset();
    this.effects.clear();
    this.outOf.clear();
    this.stops.reset();
    this.areas.reset();
    this.streetCars.reset();
    this.traffic.populate();
    this.people.populate();
    this.syncMovers();
  }

  private syncMovers(): void {
    this.dynamic.movers = [...this.vehicles.vehicles, ...this.traffic.vehicles, ...this.areas.vehicles, ...this.streetCars.vehicles];
    // A borrowed bike outlives the map tile it was parked on, while it can be seen.
    for (const [m, loan] of this.ride.loans) {
      if (this.dynamic.movers.includes(m)) continue;
      if (m.ridden || loan.restore || !loan.home || !this.dynamic.canVanish(m.axle.x, m.axle.z)) this.dynamic.movers.push(m);
      else this.ride.loans.delete(m);
    }
  }

  /** The parked bike or car the attendant could take here: its owner away, or left standing by the attendant. */
  bikeNear(x: number, z: number): { label: string; car: boolean; ride: () => void } | null {
    const free = [...this.vehicles.vehicles.filter((v) => v.status === 'parked'), ...this.areas.unattended, ...this.streetCars.vehicles]
      .filter((v) => !/^(taxi|angkot|jeklungko)$/.test(v.def.livery ?? '')); // its driver is never far
    const m = BikeRide.near(x, z, [...new Set<Mover>([...free, ...this.ride.loans.keys()])]);
    if (m) return { label: m.def.label, car: m.def.type !== 'motorcycle', ride: () => this.ride.mount(m) };
    // The motorbikes standing in front of shops and houses are scenery until someone gets on.
    const spot = this.world.collision.postNear(x, z, 0.8, ['motor', 'scooter']);
    if (!spot) return null;
    const key = spot.kind === 'motor' ? 'underbone' : 'scooter';
    const def = VEHICLE_DEFS[key];
    return { label: def.label, car: false, ride: () => {
      const taken = this.world.takeProp(spot.kind as 'motor' | 'scooter', spot.x, spot.z);
      if (!taken) return;
      const bike = new ParkedVehicle(key, def);
      bike.color = taken.color;
      const centre = def.length / 2 - def.rearOverhang;
      bike.axle = { x: spot.x - Math.sin(taken.yaw) * centre, z: spot.z - Math.cos(taken.yaw) * centre, h: taken.yaw };
      this.ride.mount(bike, taken.restore);
      this.syncMovers();
      const view = new VehicleView(bike, this.factory, this.under);
      this.views.set(bike, view);
      this.scene.add(view.group);
    } };
  }

  /** After a page reload: the vehicles the attendant had taken, still driving the one being driven. */
  bringBack(saved: SavedLoan[] = []): void {
    for (const s of saved) {
      if (!VEHICLE_DEFS[s.key] || ![s.x, s.z, s.h].every(Number.isFinite)) continue;
      const m = new ParkedVehicle(s.key, VEHICLE_DEFS[s.key]);
      m.axle = { x: s.x, z: s.z, h: s.h };
      // Got on but not gone yet: the same motorbike stands here as scenery again.
      const at = m.position;
      const post = this.world.collision.postNear(at.x, at.z, 0.3, ['motor', 'scooter']);
      const twin = post && this.world.takeProp(post.kind as 'motor' | 'scooter', post.x, post.z);
      this.ride.bringBack(m, s, twin?.restore);
      // Traffic is set out anew after a reload: nothing may stand in the same spot.
      const box = m.body(0.6);
      this.traffic.vehicles = this.traffic.vehicles.filter((v) => !obbOverlap(box, v.body()));
      const view = new VehicleView(m, this.factory, this.under);
      this.views.set(m, view);
      this.scene.add(view.group);
    }
    this.syncMovers();
  }

  /** The cone within reach, standing or already lying, and how to send it off along a heading. */
  coneNear(x: number, z: number): { spot: Spot; kick: (heading: number, speed: number) => void } | null {
    const lying = this.cones.near(x, z, 0.7);
    if (lying) return { spot: { x: lying.x, z: lying.z, nx: 0, nz: 1, r: 0.2, kind: 'cone' }, kick: (h, v) => this.cones.kick(lying, h, v) };
    const spot = this.world.collision.postNear(x, z, 0.8, ['cone']);
    if (!spot) return null;
    return { spot, kick: (h, v) => {
      const t = this.world.takeProp('cone', spot.x, spot.z);
      if (t) this.cones.kick(this.cones.add(spot.x, spot.z, t.yaw, t.tint, t.restore), h, v);
    } };
  }

  /** The drawn bike, to sit the attendant on it. */
  viewOf(m: Mover): VehicleView | undefined {
    return this.views.get(m);
  }

  /** `customers` is off behind the menu, where only street life continues. */
  update(dt: number, player: { x: number; z: number }, viewer: { x: number; z: number }, customers: boolean, offer: ParkingBay | null): void {
    for (const t of this.shopTalk) t.vendor.shoutLeft -= dt;
    this.shopTalk = this.shopTalk.filter((t) => t.vendor.shoutLeft > 0);
    this.followComplaints(dt);
    this.syncMovers();
    this.dynamic.people = [...this.people.obstacles(player), ...this.stops.people, ...this.areas.people, ...this.victims];
    if (customers) this.vehicles.update(dt);
    this.syncMovers();
    this.traffic.update(dt);
    this.stops.update(dt, this.traffic.vehicles, player);
    this.areas.update(dt, player);
    this.bayPaint.sync(this.areas.painted);
    this.streetCars.update(dt, player);
    this.ride.updateLoans(dt, this.dynamic.canVanish);
    this.mindWrecks();
    if (customers) this.warn();
    this.syncMovers();
    this.traffic.focus = player;
    this.people.update(dt, player);
    this.people.updateCustomers(this.vehicles.vehicles, dt);
    this.world.update(dt, viewer);
    this.cones.update(
      dt,
      this.dynamic.movers.map((m) => ({ box: m.body(), vx: Math.sin(m.axle.h) * m.v, vz: Math.cos(m.axle.h) * m.v })),
      [...this.dynamic.people, ...(this.ride.bike ? [] : [{ ...player, r: CONFIG.player.radius }])],
      this.dynamic.canVanish,
    );
    this.stream(dt, player);
    this.markers.update(dt, offer, this.vehicles.vehicles);
    this.syncViews(dt, viewer);
  }

  parkingResult(bay: ParkingBay, good: boolean): void {
    this.markers.result(bay, good);
  }

  /** Whether its driver sits in (or on) it. */
  private aboard(m: Mover): boolean {
    if (isWreck(m)) return false;
    return m instanceof Vehicle ? CUSTOMER_ABOARD.has(m.status) : m instanceof ParkedVehicle ? this.areas.aboard(m) : !(m instanceof TrafficVehicle) || this.stops.aboard(m);
  }

  /** Everyone out on foot and in sight, with what to call them. */
  private onFoot(): Array<[Person, string]> {
    const all: Array<[Person, string]> = this.people.walkers.map((w) => [w, w.uniform === 'police' ? 'Polisi' : w.uniform ? 'Tentara' : w.jogger ? 'Pelari' : 'Pejalan kaki']);
    for (const c of this.people.customers.values()) all.push([c.person, 'Pelanggan']);
    for (const p of [...this.stops.people, ...this.areas.people]) all.push([p, 'Pelanggan']);
    return all.filter(([p]) => p.visible && (p.x || p.z));
  }

  /**
   * The voice that goes with whoever is seen. A driver nobody has seen on foot
   * yet is 35; a customer at the lot is going to get out, so theirs is known.
   */
  voiceOf(who: Person | Mover): Voice {
    if (who instanceof Person) {
      return voiceOfModel((this.special.get(who)?.human ?? this.humans.get(who))?.look.model ?? (who.vendor?.type.female ? 'woman' : 'man'));
    }
    if (who.def.patrol) return 'man';
    const v = voiceOfModel(driverLook(who).model);
    return who instanceof Vehicle || this.gotOut.has(who) ? v : younger(v);
  }
  private gotOut = new WeakSet<Mover>();

  private chatIn = 6;
  private chatted = new WeakMap<Person, number>();
  private clock = 0;

  /** Now and then someone walking past the attendant says a word. */
  chat(dt: number, player: { x: number; z: number }): void {
    this.clock += dt;
    this.chatIn -= dt;
    if (this.chatIn > 0) return;
    this.chatIn = 0.5;
    let best: [Person, string] | null = null;
    let bd = CHAT_REACH;
    for (const f of this.onFoot()) {
      const p = f[0];
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d >= bd || p.vendor || p.jogger || p.startled > 0 || this.clock < (this.chatted.get(p) ?? 0)) continue;
      if (this.complaints.some((c) => c.who === p)) continue;
      [best, bd] = [f, d];
    }
    if (!best) return;
    const lines = chatFor(this.voiceOf(best[0]), !!best[0].uniform);
    this.say(best[0], lines[Math.floor(Math.random() * lines.length)], best[1]);
    this.chatted.set(best[0], this.clock + CHAT_REST);
    this.chatIn = 9 + Math.random() * 14;
  }

  /** Everyone a flashlight can annoy, with how they complain. */
  dazzled(): Array<Dazzled & { complain: (line: string, from: { x: number; z: number }) => void }> {
    const out: ReturnType<WorldSession['dazzled']> = [];
    for (const [p, label] of this.onFoot()) {
      out.push({
        who: p, at: p, kind: p.uniform ? 'officer' : p.vendor ? 'seller' : 'foot',
        complain: (line, from) => {
          this.people.dazzle(p, from, line);
          if (p.vendor) this.onSpeak?.(p, this.voiceOf(p), p.vendor);
          else this.say(p, line, label);
        },
      });
    }
    for (const s of this.sellers) if (s.human) {
      out.push({ who: s, at: s, kind: 'seller', complain: (line) => {
        s.bubble.shout = line;
        s.bubble.shoutLeft = 2.8;
        this.onSpeak?.(s, voiceOfModel(s.human?.look.model), s.bubble);
      } });
    }
    for (const m of this.dynamic.movers) if (!m.ridden && !m.borrowed && this.aboard(m)) {
      out.push({ who: m, at: m.position, kind: m.def.patrol ? 'officer' : 'driver', complain: (line) => this.say(m, line, m.def.driver ?? (m.def.type === 'motorcycle' ? 'Pengendara motor' : 'Pengemudi')) });
    }
    return out;
  }

  /** Drivers who died in a vehicle the attendant destroyed; they lie by it until it is towed away. */
  get victims(): Person[] {
    return [...this.outOf.values()];
  }

  /** Just destroyed: whoever drove it lies dead beside it. */
  destroyed(m: Mover): void {
    if (m.ridden || !this.driven.has(m)) return;
    const p = new Person(m.def.type === 'motorcycle'), at = this.ride.stepOff(m, this.world.collision, this.dynamic.movers), { h } = m.axle;
    // On their back along the vehicle: the feet are where the figure stands.
    Object.assign(p, { x: at.x + Math.sin(h) * 0.8, z: at.z + Math.cos(h) * 0.8, h, of: m, dead: true });
    this.outOf.set(m, p);
  }

  /** Vehicles that had their driver in them a moment ago. */
  private driven = new Set<Mover>();
  private mindWrecks(): void {
    this.driven.clear();
    for (const m of this.dynamic.movers) if (!m.borrowed && this.aboard(m)) this.driven.add(m);
    for (const m of this.outOf.keys()) {
      if (m.borrowed && this.dynamic.movers.includes(m)) continue;
      // Towed away: what stands there now is another vehicle, with another driver.
      this.outOf.delete(m);
      forgetDriver(m);
      m.color = m.def.colors[Math.floor(Math.random() * m.def.colors.length)];
      m.skin += 7;
      this.views.get(m)?.dispose();
      this.views.delete(m);
    }
  }

  /** What the attendant drives is about to run someone down: they start and jump out of the way. */
  private warn(): void {
    const l = this.ride.bike && pathOf(this.ride.bike);
    if (l) this.flinch(l);
  }

  /** The attendant sounds the horn: everyone on foot in front starts and gets out of the way. */
  honked(m: Mover): void {
    this.flinch(laneOf(m));
  }

  private flinch(l: Lane): void {
    const col = this.world.collision;
    this.people.honked(l);
    for (const p of [...this.stops.people, ...this.areas.people]) scare(p, l, col, this.dynamic, Math.random);
    for (const s of this.sellers) {
      if (!s.human || !hears(l, s, col)) continue;
      if (s.aside) {
        if (l.urgent) s.startled = 1.2; // stays out of it
        continue;
      }
      s.startled = 1.2;
      const to = inLane(l, s).inWay ? wayOut(l, s, col, this.dynamic) : null;
      if (to) s.aside = { x: to.x - s.x, z: to.z - s.z, k: 0 };
    }
  }

  private complaints: Array<{ who: Person | Mover; x: number; z: number; vendor: { shout: string; shoutLeft: number; type: { label: string } } }> = [];

  /** A speech bubble that stays over whoever said it. */
  say(who: Person | Mover, shout: string, label: string): void {
    this.complaints = this.complaints.filter((c) => c.who !== who);
    const vendor = { shout, shoutLeft: 2.8, type: { label } };
    this.complaints.push({ who, x: 0, z: 0, vendor });
    this.onSpeak?.(who instanceof Person ? who : who.axle, this.voiceOf(who), vendor);
    this.followComplaints(0);
  }

  private followComplaints(dt: number): void {
    for (const c of this.complaints) {
      c.vendor.shoutLeft -= dt;
      const p = c.who instanceof Person ? c.who : c.who.position;
      [c.x, c.z] = [p.x, p.z];
    }
    this.complaints = this.complaints.filter((c) => c.vendor.shoutLeft > 0 && (c.who instanceof Person ? c.who.visible : this.dynamic.movers.includes(c.who)));
  }

  private syncViews(dt: number, viewer: { x: number; z: number }): void {
    const movers = this.dynamic.movers;
    for (const m of movers) {
      let v = this.views.get(m);
      if (!v || v.worn !== wearKey(m)) {
        const had = v;
        this.views.set(m, (v = new VehicleView(m, this.factory, this.under)));
        this.scene.add(v.group);
        v.lost = !!had && !had.open && wearOf(m).open;
        had?.dispose();
      }
      v.update(dt, this.aboard(m));
    }
    for (const [m, v] of this.views) {
      if (movers.includes(m)) continue;
      v.dispose();
      this.views.delete(m);
    }
    this.effects.update(dt, movers, (m) => this.views.get(m), viewer, this.dynamic.canVanish);

    for (const s of this.sellers) {
      const d = Math.hypot(s.x - viewer.x, s.z - viewer.z);
      if (d > SEE + 20) {
        if (s.human) this.dropSeller(s);
        continue;
      }
      if (d > SEE) continue;
      if (!s.human) {
        s.human = new Human(sellerLook(Math.random, s.trade.female || Math.random() < 0.45), this.mats.skinned);
                s.human.group.rotation.y = s.yaw;
        this.scene.add(s.human.group);
        s.human.update(0.016, 0);
        s.human.group.updateMatrixWorld(true);
      }
      s.human.group.position.set(s.x, this.under(s.x, s.z), s.z);
      s.human.group.matrixWorldAutoUpdate = d <= 70; // thirty bones each, worth skipping
      if (d > 70) continue; // too far to see them move
      // Now and then busy at the counter: serving, wrapping, counting change.
      s.next -= dt;
      if (s.next <= 0) {
        s.busy = 1.5 + Math.random() * 3;
        s.next = s.busy + 3 + Math.random() * 9;
      }
      s.busy -= dt;
      s.thanks -= dt;
      s.bubble.shoutLeft -= dt;
      s.startled -= dt;
      const o = s.aside;
      let pace = 0;
      if (o) {
        // Away from the stall for a moment, and back.
        const k = Math.max(0, Math.min(1, o.k + (s.startled > 0 ? 4 : -1.2) * dt));
        pace = dt > 0 ? (Math.abs(k - o.k) * Math.hypot(o.x, o.z)) / dt : 0;
        o.k = k;
        s.human.group.position.x = s.x + o.x * k;
        s.human.group.position.z = s.z + o.z * k;
        if (k === 0 && s.startled <= 0) s.aside = null;
      }
      s.human.pose = s.startled > 0.2 ? 'surprise' : s.thanks > 0 ? 'wave' : s.busy > 0 ? 'interact' : 'stand';
      s.human.update(dt, pace);
    }

    const people = new Set<Person>(this.people.walkers);
    for (const c of this.people.customers.values()) {
      people.add(c.person);
    }
    for (const p of this.stops.people) people.add(p);
    for (const p of this.areas.people) people.add(p);
    for (const p of this.victims) people.add(p);
    // Wet feet: anyone near enough to see who walks through a ditch or pond.
    const col = this.world.collision;
    for (const p of people) {
      if (!p.visible || Math.hypot(p.x - viewer.x, p.z - viewer.z) > SEE) continue;
      this.footprints.track(p, p.x, p.z, p.h, p.speed, col.wetAt(p.x, p.z), dt);
    }
    this.footprints.update(dt);
    for (const p of people) {
      if (p.vendor || p.jogger) {
        this.syncSpecial(p, dt, viewer);
        continue;
      }
      let h = this.humans.get(p);
      if (!h) {
        if (p.uniform) h = new Human(p.uniform === 'police' ? policeLook(Math.random) : soldierLook(Math.random), this.mats.skinned, this.mats.decals);
        else {
          // A driver looks the same every time they are seen; anyone else will do.
          const mine = p.of && driverLook(p.of);
          if (p.of) this.gotOut.add(p.of);
          const i = this.pool.findIndex((x) => (mine ? x.look.model === mine.model && x.look.bag === mine.bag : this.riders.has(x) === p.rider));
          h = i >= 0 ? this.pool.splice(i, 1)[0] : new Human(mine ?? (p.rider ? riderLook(Math.random) : walkerLook(Math.random)), this.mats.skinned, this.mats.decals);
          if (i < 0) h.wearBag(this.mats.bag);
          if (p.rider) this.riders.add(h);
        }
        this.humans.set(p, h);
        this.scene.add(h.group);
      }
      const d = Math.hypot(p.x - viewer.x, p.z - viewer.z);
      h.group.visible = h.group.matrixWorldAutoUpdate = p.visible && d < SEE;
      if (!h.group.visible) continue;
      h.group.position.set(p.x, this.under(p.x, p.z), p.z);
      h.group.rotation.set(0, p.h, 0);
      if (p.dead) {
        // Flat on the back, and quite still.
        h.group.rotation.set(-Math.PI / 2, p.h, 0, 'YXZ');
        h.group.position.y += 0.13;
        h.pose = 'stand';
        h.update(0, 0);
        continue;
      }
      h.sitAt = p.sitAt === null ? null : p.sitAt - h.group.position.y;
      h.pose = p.startled > 0.2 ? 'surprise' : 'stand';
      h.update(dt, p.speed);
    }
    for (const [p, v] of this.special) {
      if (people.has(p) && (p.vendor || p.jogger)) continue;
      this.dropSpecial(p, v);
    }
    for (const [p, h] of this.humans) {
      if (people.has(p) && !p.vendor && !p.jogger) continue;
      h.group.removeFromParent();
      h.sitAt = null;
      this.humans.delete(p);
      if (this.pool.length < 14 && !p.uniform) this.pool.push(h);
      else h.dispose();
    }
  }

  private syncSpecial(p: Person, dt: number, viewer: { x: number; z: number }): void {
    const key = p.vendor ? `v${p.vendor.serial}` : 'jog';
    let s = this.special.get(p);
    if (s && s.key !== key) {
      this.dropSpecial(p, s);
      s = undefined;
    }
    if (!s) {
      const look = p.vendor ? sellerLook(Math.random, p.vendor.type.female) : joggerLook(Math.random);
      s = { key, human: new Human(look, this.mats.skinned), cart: p.vendor ? new VendorCartView(p.vendor.type) : null };
      this.scene.add(s.human.group);
      if (s.cart) this.scene.add(s.cart.group);
      this.special.set(p, s);
    }
    const near = Math.hypot(p.x - viewer.x, p.z - viewer.z) < SEE;
    s.human.group.visible = s.human.group.matrixWorldAutoUpdate = near;
    if (s.cart) s.cart.group.visible = s.cart.group.matrixWorldAutoUpdate = near;
    if (!near) return;
    const h = s.human;
    h.group.position.set(p.x, this.under(p.x, p.z), p.z);
    h.group.rotation.y = p.h;
    if (p.vendor) {
      // Hands on the handles, except to call out while standing still.
      h.pose = p.vendor.back ? (p.startled > 0.2 ? 'surprise' : 'stand') : p.thanks > 0 ? 'wave' : p.startled > 0.2 && p.speed < 0.6 ? 'surprise' : p.vendor.shoutLeft > 0 && p.speed < 0.15 ? 'call' : 'push';
      const c = p.vendor.cart;
      s.cart!.update(c.x, c.z, c.h, p.vendor.rolled, this.under(c.x, c.z));
    } else h.pose = p.startled > 0.2 ? 'surprise' : 'stand';
    h.update(dt, p.speed);
  }

  private dropSpecial(p: Person, s: { human: Human; cart: VendorCartView | null }): void {
    s.human.group.removeFromParent();
    s.human.dispose();
    s.cart?.dispose();
    this.special.delete(p);
  }

  dispose(): void {
    this.disposed = true;
    this.footprints.mesh.removeFromParent();
    this.footprints.splash.removeFromParent();
    this.footprints.dispose();
    this.effects.dispose();
    this.cones.dispose();
    this.bayPaint.dispose();
    for (const s of this.sellers) this.dropSeller(s);
    for (const [p, s] of this.special) this.dropSpecial(p, s);
    for (const v of this.views.values()) v.dispose();
    for (const h of [...this.humans.values(), ...this.pool]) {
      h.group.removeFromParent();
      h.dispose();
    }
    const shared = new Set<unknown>(Object.values(this.mats));
    for (const root of [this.world.group, this.markers.group]) {
      root.removeFromParent();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          if (shared.has(mat)) continue;
          (mat as THREE.MeshStandardMaterial).map?.dispose();
          mat.dispose();
        }
      });
    }
  }
}

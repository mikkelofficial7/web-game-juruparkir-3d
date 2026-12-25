// Everything that belongs to one loaded location: static world, vehicles,
// people, and their views. Rebuilt when the player picks another place.

import { shopGood } from '../game/ShopGoods';
import * as THREE from 'three';
import { loadTileExtract, pruneMapCache, tileCacheKey } from '../geo/OsmClient';
import { buildTileMap, loadedFrom, startLimit, TILE, tileId, type Loaded, type TileKey } from '../geo/Tiles';
import type { WorldData } from '../geo/WorldSource';
import { InteractionManager } from '../game/InteractionManager';
import { ParkingManager } from '../game/ParkingManager';
import { PedestrianManager, type Person } from '../game/PedestrianManager';
import { TrafficManager, TrafficVehicle } from '../game/TrafficManager';
import { StallStops } from '../game/StallStops';
import { AreaParking, ParkedVehicle } from '../game/AreaParking';
import { Vehicle } from '../game/Vehicle';
import { VehicleManager } from '../game/VehicleManager';
import { DynamicWorld, type Mover } from '../sim/Mover';
import { Human, joggerLook, policeLook, randomLook, soldierLook, vendorLook } from '../world/Human';
import { LotMarkers } from '../world/LotMarkers';
import type { Materials } from '../world/Materials';
import type { VehicleFactory } from '../world/VehicleFactory';
import { VehicleView } from '../world/VehicleView';
import { VendorCartView } from '../world/VendorCart';
import { World, type Region, type Stall } from '../world/World';
import type { ParkingBay } from '../game/ParkingManager';
import { Footprints } from '../world/Footprints';
import { LIGHT } from '../game/Light';

/** How far from the edge of the lot the attendant first appears (m). */
const START_GAP = 10;

const STREAM = {
  /** Fetch a tile once the player is this close to its edge (m); sooner on a slow link. */
  loadAt: LIGHT.net ? 420 : 330,
  /** Drop a tile once the player is this far from its edge (m). */
  dropAt: 900,
  /** Wait before asking again for a tile that failed (ms). */
  retryMs: 8000,
};

/** People and carts are drawn this far away (m); nothing is removed nearer while in view. */
export const SEE = 150;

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
  readonly interaction: InteractionManager;
  people!: PedestrianManager;
  /** Wet prints left by anyone who came through water. */
  readonly footprints = new Footprints();
  private markers: LotMarkers;
  private views = new Map<Mover, VehicleView>();
  private humans = new Map<Person, Human>();
  private pool: Human[] = [];
  /** Sellers standing behind open food stalls, made when the player comes near. */
  private sellers: Array<{ region: string; x: number; z: number; yaw: number; human: Human | null; busy: number; next: number; thanks: number; bubble: { shout: string; shoutLeft: number; type: { label: string } } }> = [];
  /** Vendors and joggers keep their own look; the key changes with the trade. */
  private special = new Map<Person, { key: string; human: Human; cart: VendorCartView | null }>();

  constructor(
    readonly data: WorldData,
    private scene: THREE.Scene,
    private mats: Materials,
    private factory: VehicleFactory,
  ) {
    this.world = new World(data, mats);
    this.parking = new ParkingManager(data.lot);
    this.vehicles = new VehicleManager(data.lot, this.parking, this.dynamic);
    this.traffic = new TrafficManager(data.routes, this.dynamic);
    this.stops = new StallStops(this.world.collision, this.dynamic);
    const lot = data.lot;
    this.areas = new AreaParking(this.world.collision, this.dynamic, (p) => Math.abs(p.x) < lot.width / 2 + 6 && p.z > -lot.depth - 6 && p.z < lot.roadZ + 2);
    this.areas.addAreas('start', data.map.areas);
    this.interaction = new InteractionManager(this.vehicles, this.parking);
    this.markers = new LotMarkers(this.parking);
  }

  async prepare(onProgress: (f: number) => void): Promise<void> {
    await this.world.buildInitial(onProgress);
    // Walkways are validated against the solids created above.
    this.people = new PedestrianManager(this.world.walkways, this.data.lot, this.world.collision, this.dynamic);
    this.scene.add(this.world.group, this.markers.group, this.footprints.mesh, this.footprints.splash);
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
      this.sellers.push({ region, x, z, yaw: s.yaw + (Math.random() - 0.5) * 0.5, human: null, busy: 0, next: 2 + Math.random() * 8, thanks: 0, bubble: { shout: '', shoutLeft: 0, type: { label: 'Penjual Bakso' } } });
    }
  }

  /**
   * Food the attendant can buy within reach: from a vendor's cart, or at an
   * open stall with its seller (the street stalls all sell bakso).
   */
  foodNear(x: number, z: number, reach = 2.4): { name: string; price: number; thank: () => { x: number; z: number; voiced: boolean } } | null {
    // After a sale the seller stops and waves: thanks, said once and shown in a bubble.
    for (const w of this.people.vendors) {
      const menu = w.vendor!.type.menu;
      if (!menu) continue;
      const c = w.vendor!.cart;
      if (Math.hypot(w.x - x, w.z - z) < reach || Math.hypot(c.x - x, c.z - z) < reach + 0.4) {
        return { ...menu, thank: () => (this.people.thank(w, { x, z }), { x: w.x, z: w.z, voiced: true }) };
      }
    }
    for (const s of this.sellers) {
      if (!s.human || Math.hypot(s.x - x, s.z - z) > reach + 1.2) continue;
      return {
        name: 'Bakso', price: 15000, thank: () => {
          s.thanks = 3;
          s.bubble.shout = 'Terima kasih sudah beli';
          s.bubble.shoutLeft = 2.6;
          return { x: s.x, z: s.z, voiced: false };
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
          this.shopTalk.push({ x: sh.x, z: sh.z, vendor: { shout: 'Terima kasih sudah beli', shoutLeft: 2.6, type: { label: 'Warung' } } });
          return { x: sh.x, z: sh.z, voiced: false };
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
    return [...this.sellers.filter((s) => s.human && s.bubble.shoutLeft > 0).map((s) => ({ x: s.x, z: s.z, vendor: s.bubble })), ...this.shopTalk];
  }

  private dropSeller(s: { human: Human | null }): void {
    s.human?.group.removeFromParent();
    s.human?.dispose();
    s.human = null;
  }

  // --- Streaming map tiles past the starting area ---------------------------

  private loaded!: Loaded;
  private fetching: string | null = null;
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
    for (const r of this.world.takeReady()) this.regionReady(r);
    this.streamTimer -= dt;
    if (this.streamTimer > 0) return;
    this.streamTimer = 0.5;
    const wf = this.data.frame;
    const p = wf.fromLot(player);
    const h = TILE.size / 2;
    const gap = (t: TileKey) => Math.hypot(Math.max(0, Math.abs(p.x - t.i * TILE.size) - h), Math.max(0, Math.abs(p.z - t.j * TILE.size) - h));

    for (const id of this.world.tileIds) {
      const [i, j] = id.split(',').map(Number);
      if (gap({ i, j }) > STREAM.dropAt) this.dropTile(id);
    }

    // Nearest missing tile within reach; the start circle covers its middle.
    const c = wf.tileAt(player);
    let want: TileKey | null = null;
    let wd = Infinity;
    let edge = false;
    for (let i = c.i - 3; i <= c.i + 3; i++) {
      for (let j = c.j - 3; j <= c.j + 3; j++) {
        const t = { i, j };
        const far = Math.hypot(Math.abs(i * TILE.size) + h, Math.abs(j * TILE.size) + h);
        if (far <= startLimit() || this.world.hasTile(t)) continue;
        const d = gap(t);
        // About to walk into it (inside the start circle, it is already covered).
        if (d < 80 && Math.hypot(p.x, p.z) > startLimit() - 80) edge = true;
        if (this.fetching === tileId(t) || (this.failed.get(tileId(t)) ?? 0) > performance.now()) continue;
        if (d < STREAM.loadAt && d < wd) [want, wd] = [t, d];
      }
    }
    if (want && !this.fetching && performance.now() > this.pauseUntil) void this.fetchTile(want, player);
    this.streamNote = edge ? (this.fetching ? 'Memuat area baru…' : 'Server peta lagi sibuk, sedang dicoba lagi…') : '';
  }

  private async fetchTile(t: TileKey, player: { x: number; z: number }): Promise<void> {
    const id = tileId(t);
    this.fetching = id;
    try {
      const extract = await loadTileExtract(id, this.data.frame.box(t));
      if (this.disposed || this.world.hasTile(t)) return;
      const before = { b: new Set(this.loaded.buildings), a: new Set(this.loaded.areas), p: new Set(this.loaded.pois) };
      const map = buildTileMap(extract, t, this.data.frame, this.loaded);
      this.tileIdsOf.set(id, {
        buildings: map.buildings.map((b) => b.id).filter((x) => !before.b.has(x)),
        areas: map.areas.map((a) => a.id).filter((x) => !before.a.has(x)),
        pois: map.pois.map((q) => q.id).filter((x) => !before.p.has(x)),
      });
      this.world.addTile(t, map, player);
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

  /** Drop saved map tiles beyond a few tiles of the player; returns how many went. */
  pruneCache(player: { x: number; z: number }, reach = 3): Promise<number> {
    const wf = this.data.frame;
    const c = wf.tileAt(player);
    const keep = new Set<string>();
    for (let i = c.i - reach; i <= c.i + reach; i++) {
      for (let j = c.j - reach; j <= c.j + reach; j++) keep.add(tileCacheKey(tileId({ i, j }), wf.box({ i, j })));
    }
    return pruneMapCache(keep);
  }

  private regionReady(r: Region): void {
    this.people.addWays(r.walkways);
    this.traffic.addRoutes(r.routes);
    this.addSellers(r.id, r.stalls);
    this.stops.addStalls(r.id, r.stalls);
    this.areas.addAreas(r.id, r.map.areas);
  }

  private dropTile(id: string): void {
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
   * Where the attendant starts: on open ground 10 m out from the edge of the
   * lot, as close to its entrance as the street allows, facing the lot.
   */
  get start(): { x: number; z: number; heading: number; azimuth: number } {
    const { lot } = this.data;
    const entry = lot.main.at(lot.serviceS);
    const half = lot.width / 2;
    const out = START_GAP;
    let best: { x: number; z: number; d: number; heading: number } | null = null;
    // Walk round the lot at 10 m from its edge: sides, back and the street front.
    const ring: Array<[number, number]> = [];
    for (let t = -lot.depth; t <= 0; t += 1) ring.push([half + out, t], [-half - out, t]);
    for (let t = -half; t <= half; t += 1) ring.push([t, -lot.depth - out], [t, out]);
    const col = this.world.collision;
    for (const [x, z] of ring) {
      if (!this.world.start.index.isOpen(x, z, 0.7) || col.blocked(x, z, 0.6)) continue;
      // Face the nearest point of the lot, with room behind for the camera (no pole in the shot).
      const tx = Math.max(-half, Math.min(half, x));
      const tz = Math.max(-lot.depth, Math.min(0, z));
      const heading = Math.atan2(tx - x, tz - z);
      const [bx, bz] = [-Math.sin(heading), -Math.cos(heading)];
      if ([0.8, 1.8, 2.8, 3.8].some((k) => col.blocked(x + bx * k, z + bz * k, 0.45))) continue;
      // The lot in plain view: nothing solid between, and not wedged in a gap between walls.
      // (judged toward the entrance: the back of the lot is the shop's blank wall).
      const gap = Math.hypot(entry.x - x, entry.z - z);
      let seen = true;
      for (let k = 1; k < gap - 1 && seen; k += 1) if (col.blocked(x + ((entry.x - x) * k) / gap, z + ((entry.z - z) * k) / gap, 0.25)) seen = false;
      if (!seen || [-1, 1].some((side) => col.blocked(x - bz * side * 1.8, z + bx * side * 1.8, 0.5))) continue;
      const d = Math.hypot(x - entry.x, z - entry.z);
      if (!best || d < best.d) best = { x, z, d, heading };
    }
    if (!best) return { x: entry.x + 2.6, z: entry.z - 5.6, heading: -0.36, azimuth: Math.PI - 0.36 };
    return { x: best.x, z: best.z, heading: best.heading, azimuth: best.heading + Math.PI };
  }

  reset(): void {
    this.vehicles.reset();
    this.parking.reset();
    this.people.resetCustomers();
    this.footprints.clear();
    this.dynamic.movers = [];
    this.stops.reset();
    this.areas.reset();
    this.traffic.populate();
    this.people.populate();
    this.syncMovers();
  }

  private syncMovers(): void {
    this.dynamic.movers = [...this.vehicles.vehicles, ...this.traffic.vehicles, ...this.areas.vehicles];
  }

  /** `customers` is off behind the menu, where only street life continues. */
  update(dt: number, player: { x: number; z: number }, viewer: { x: number; z: number }, customers: boolean, offer: ParkingBay | null): void {
    for (const t of this.shopTalk) t.vendor.shoutLeft -= dt;
    this.shopTalk = this.shopTalk.filter((t) => t.vendor.shoutLeft > 0);
    this.syncMovers();
    this.dynamic.people = [...this.people.obstacles(player), ...this.stops.people, ...this.areas.people];
    if (customers) this.vehicles.update(dt);
    this.syncMovers();
    this.traffic.update(dt);
    this.stops.update(dt, this.traffic.vehicles, player);
    this.areas.update(dt, player);
    this.syncMovers();
    this.traffic.focus = player;
    this.people.update(dt, player);
    this.people.updateCustomers(this.vehicles.vehicles, dt);
    this.world.update(dt, viewer);
    this.stream(dt, player);
    this.markers.update(dt, offer, this.vehicles.vehicles);
    this.syncViews(dt, viewer);
  }

  parkingResult(bay: ParkingBay, good: boolean): void {
    this.markers.result(bay, good);
  }

  private syncViews(dt: number, viewer: { x: number; z: number }): void {
    const movers = this.dynamic.movers;
    for (const m of movers) {
      let v = this.views.get(m);
      if (!v) {
        this.views.set(m, (v = new VehicleView(m, this.factory, !(m instanceof Vehicle))));
        this.scene.add(v.group);
      }
      v.update(dt, m instanceof Vehicle ? CUSTOMER_ABOARD.has(m.status) : m instanceof ParkedVehicle ? this.areas.aboard(m) : !(m instanceof TrafficVehicle) || this.stops.aboard(m));
    }
    for (const [m, v] of this.views) {
      if (movers.includes(m)) continue;
      v.dispose();
      this.views.delete(m);
    }

    for (const s of this.sellers) {
      const d = Math.hypot(s.x - viewer.x, s.z - viewer.z);
      if (d > SEE + 20) {
        if (s.human) this.dropSeller(s);
        continue;
      }
      if (d > SEE) continue;
      if (!s.human) {
        s.human = new Human(Math.random() < 0.5 ? vendorLook(Math.random, Math.random() < 0.3) : randomLook(Math.random), this.mats.skinned);
        s.human.group.position.set(s.x, this.world.collision.paveAt(s.x, s.z), s.z);
        s.human.group.rotation.y = s.yaw;
        this.scene.add(s.human.group);
        s.human.update(0.016, 0);
      }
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
      s.human.pose = s.thanks > 0 ? 'wave' : s.busy > 0 ? 'interact' : 'stand';
      s.human.update(dt, 0);
    }

    const people = new Set<Person>(this.people.walkers);
    for (const c of this.people.customers.values()) people.add(c.person);
    for (const p of this.stops.people) people.add(p);
    for (const p of this.areas.people) people.add(p);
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
          const i = this.pool.findIndex((x) => (x.look.head === 'helmet') === p.rider && !x.look.badge);
          h = i >= 0 ? this.pool.splice(i, 1)[0] : new Human(randomLook(Math.random, p.rider), this.mats.skinned);
        }
        this.humans.set(p, h);
        this.scene.add(h.group);
      }
      const d = Math.hypot(p.x - viewer.x, p.z - viewer.z);
      h.group.visible = p.visible && d < SEE;
      if (!h.group.visible) continue;
      h.group.position.set(p.x, p.sitAt ? 0 : this.world.collision.paveAt(p.x, p.z), p.z);
      h.group.rotation.y = p.h;
      h.sitAt = p.sitAt;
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
      const look = p.vendor ? vendorLook(Math.random, p.vendor.type.female) : joggerLook(Math.random);
      s = { key, human: new Human(look, this.mats.skinned), cart: p.vendor ? new VendorCartView(p.vendor.type) : null };
      this.scene.add(s.human.group);
      if (s.cart) this.scene.add(s.cart.group);
      this.special.set(p, s);
    }
    const near = Math.hypot(p.x - viewer.x, p.z - viewer.z) < SEE;
    s.human.group.visible = near;
    if (s.cart) s.cart.group.visible = near;
    if (!near) return;
    const h = s.human;
    h.group.position.set(p.x, p.sitAt ? 0 : this.world.collision.paveAt(p.x, p.z), p.z);
    h.group.rotation.y = p.h;
    if (p.vendor) {
      // Hands on the handles, except to call out while standing still.
      h.pose = p.thanks > 0 ? 'wave' : p.vendor.shoutLeft > 0 && p.speed < 0.15 ? 'call' : 'push';
      const c = p.vendor.cart;
      s.cart!.update(c.x, c.z, c.h, p.vendor.rolled);
    }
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

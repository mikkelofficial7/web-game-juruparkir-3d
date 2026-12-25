// Everything that belongs to one loaded location: static world, vehicles,
// people, and their views. Rebuilt when the player picks another place.

import * as THREE from 'three';
import type { WorldData } from '../geo/WorldSource';
import { InteractionManager } from '../game/InteractionManager';
import { ParkingManager } from '../game/ParkingManager';
import { PedestrianManager, type Person } from '../game/PedestrianManager';
import { TrafficManager } from '../game/TrafficManager';
import { Vehicle } from '../game/Vehicle';
import { VehicleManager } from '../game/VehicleManager';
import { DynamicWorld, type Mover } from '../sim/Mover';
import { Human, joggerLook, randomLook, vendorLook } from '../world/Human';
import { LotMarkers } from '../world/LotMarkers';
import type { Materials } from '../world/Materials';
import type { VehicleFactory } from '../world/VehicleFactory';
import { VehicleView } from '../world/VehicleView';
import { VendorCartView } from '../world/VendorCart';
import { World } from '../world/World';
import type { ParkingBay } from '../game/ParkingManager';

const CUSTOMER_ABOARD = new Set(['arriving', 'queued', 'waiting', 'assigned', 'entering', 'parking', 'misparked', 'departing', 'leaving']);

export class WorldSession {
  readonly world: World;
  readonly dynamic = new DynamicWorld();
  readonly parking: ParkingManager;
  readonly vehicles: VehicleManager;
  readonly traffic: TrafficManager;
  readonly interaction: InteractionManager;
  people!: PedestrianManager;
  private markers: LotMarkers;
  private views = new Map<Mover, VehicleView>();
  private humans = new Map<Person, Human>();
  private pool: Human[] = [];
  /** Vendors and joggers keep their own look; the key changes with the trade. */
  /** Sellers standing behind open food stalls. */
  private sellers: Array<{ human: Human; x: number; z: number; busy: number; next: number }> = [];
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
    this.interaction = new InteractionManager(this.vehicles, this.parking);
    this.markers = new LotMarkers(this.parking);
  }

  async prepare(onProgress: (f: number) => void): Promise<void> {
    await this.world.buildInitial(onProgress);
    // Walkways are validated against the solids created above.
    this.people = new PedestrianManager(this.world.walkways, this.data.lot, this.world.collision, this.dynamic);
    this.scene.add(this.world.group, this.markers.group);
    for (const s of this.world.stalls) {
      // Behind the open end of the counter (the glass case fills the other),
      // facing the customers and the street.
      const human = new Human(Math.random() < 0.5 ? vendorLook(Math.random, Math.random() < 0.3) : randomLook(Math.random), this.mats.skinned);
      const [lx, lz] = [0.5, -0.8];
      const x = s.x + lx * Math.cos(s.yaw) + lz * Math.sin(s.yaw);
      const z = s.z - lx * Math.sin(s.yaw) + lz * Math.cos(s.yaw);
      human.group.position.set(x, 0, z);
      human.group.rotation.y = s.yaw + (Math.random() - 0.5) * 0.5;
      this.scene.add(human.group);
      this.sellers.push({ human, x, z, busy: 0, next: 2 + Math.random() * 8 });
    }
    this.reset();
  }

  /** Where the attendant starts: beside the entry, facing arrivals. */
  get start(): { x: number; z: number; heading: number; azimuth: number } {
    const { lot } = this.data;
    const s = lot.main.at(lot.serviceS);
    return { x: s.x + 2.6, z: s.z - 5.6, heading: -0.36, azimuth: Math.PI - 0.36 };
  }

  reset(): void {
    this.vehicles.reset();
    this.parking.reset();
    this.people.resetCustomers();
    this.dynamic.movers = [];
    this.traffic.populate();
    this.people.populate();
    this.syncMovers();
  }

  private syncMovers(): void {
    this.dynamic.movers = [...this.vehicles.vehicles, ...this.traffic.vehicles];
  }

  /** `customers` is off behind the menu, where only street life continues. */
  update(dt: number, player: { x: number; z: number }, viewer: { x: number; z: number }, customers: boolean, offer: ParkingBay | null): void {
    this.syncMovers();
    this.dynamic.people = this.people.obstacles(player);
    if (customers) this.vehicles.update(dt);
    this.syncMovers();
    this.traffic.update(dt);
    this.syncMovers();
    this.people.update(dt, player);
    this.people.updateCustomers(this.vehicles.vehicles, dt);
    this.world.update(dt, viewer);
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
      v.update(dt, !(m instanceof Vehicle) || CUSTOMER_ABOARD.has(m.status));
    }
    for (const [m, v] of this.views) {
      if (movers.includes(m)) continue;
      v.dispose();
      this.views.delete(m);
    }

    for (const s of this.sellers) {
      const d = Math.hypot(s.x - viewer.x, s.z - viewer.z);
      s.human.group.visible = d < 110;
      if (d > 70) continue; // too far to see them move
      // Now and then busy at the counter: serving, wrapping, counting change.
      s.next -= dt;
      if (s.next <= 0) {
        s.busy = 1.5 + Math.random() * 3;
        s.next = s.busy + 3 + Math.random() * 9;
      }
      s.busy -= dt;
      s.human.pose = s.busy > 0 ? 'interact' : 'stand';
      s.human.update(dt, 0);
    }

    const people = new Set<Person>(this.people.walkers);
    for (const c of this.people.customers.values()) people.add(c.person);
    for (const p of people) {
      if (p.vendor || p.jogger) {
        this.syncSpecial(p, dt, viewer);
        continue;
      }
      let h = this.humans.get(p);
      if (!h) {
        const i = this.pool.findIndex((x) => (x.look.head === 'helmet') === p.rider);
        h = i >= 0 ? this.pool.splice(i, 1)[0] : new Human(randomLook(Math.random, p.rider), this.mats.skinned);
        this.humans.set(p, h);
        this.scene.add(h.group);
      }
      const d = Math.hypot(p.x - viewer.x, p.z - viewer.z);
      h.group.visible = p.visible && d < 110;
      if (!h.group.visible) continue;
      h.group.position.set(p.x, 0, p.z);
      h.group.rotation.y = p.h;
      h.update(dt, p.speed);
    }
    for (const [p, v] of this.special) {
      if (people.has(p) && (p.vendor || p.jogger)) continue;
      this.dropSpecial(p, v);
    }
    for (const [p, h] of this.humans) {
      if (people.has(p) && !p.vendor && !p.jogger) continue;
      h.group.removeFromParent();
      this.humans.delete(p);
      if (this.pool.length < 14) this.pool.push(h);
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
    const near = Math.hypot(p.x - viewer.x, p.z - viewer.z) < 110;
    s.human.group.visible = near;
    if (s.cart) s.cart.group.visible = near;
    if (!near) return;
    const h = s.human;
    h.group.position.set(p.x, 0, p.z);
    h.group.rotation.y = p.h;
    if (p.vendor) {
      // Hands on the handles, except to call out while standing still.
      h.pose = p.vendor.shoutLeft > 0 && p.speed < 0.15 ? 'call' : 'push';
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
    for (const s of this.sellers) {
      s.human.group.removeFromParent();
      s.human.dispose();
    }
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

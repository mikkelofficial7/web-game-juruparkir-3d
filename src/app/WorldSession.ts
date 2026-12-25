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
import { Human, randomLook } from '../world/Human';
import { LotMarkers } from '../world/LotMarkers';
import type { Materials } from '../world/Materials';
import type { VehicleFactory } from '../world/VehicleFactory';
import { VehicleView } from '../world/VehicleView';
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

    const people = new Set<Person>(this.people.walkers);
    for (const c of this.people.customers.values()) people.add(c.person);
    for (const p of people) {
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
    for (const [p, h] of this.humans) {
      if (people.has(p)) continue;
      h.group.removeFromParent();
      this.humans.delete(p);
      if (this.pool.length < 14) this.pool.push(h);
      else h.dispose();
    }
  }

  dispose(): void {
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

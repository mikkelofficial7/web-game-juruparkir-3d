// Private cars left standing beside the smaller streets, owner away, for the
// attendant to drive. They stand off the carriageway on open ground, never in a
// parking area. A few are kept around the player; new ones come out of sight.

import { Grid, pointInPolygon, type P2 } from '../geo/geometry2d';
import type { MapData } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { DynamicWorld } from '../sim/Mover';
import { circleVsObb, corners, obbOverlap, type OBB } from '../sim/obb';
import type { StreetIndex } from '../world/RoadBuilder';
import { ParkedVehicle } from './AreaParking';
import { CONFIG, pickVehicleKey, VEHICLE_DEFS } from './GameConfig';
import type { TrafficRoute } from './TrafficManager';

/** The stretch of map a car could stand on. */
export interface StreetGround {
  map: Pick<MapData, 'areas'>;
  index: StreetIndex;
  walkways: P2[][];
  routes: TrafficRoute[];
  stalls: ReadonlyArray<P2>;
  closedStalls: ReadonlyArray<P2>;
  fuel: ReadonlyArray<P2>;
  /** Other things to leave free that nothing collides with. */
  flags?: ReadonlyArray<P2>;
}

type Keep = P2 & { r: number };
const SMALL = new Set(['residential', 'living', 'tertiary']);

export class StreetCars {
  vehicles: ParkedVehicle[] = [];
  private filling = true;
  private next = 0;
  private keeps = new WeakMap<StreetGround, Grid<Keep>>();

  constructor(
    private collision: CollisionWorld,
    private world: DynamicWorld,
    /** The finished map around a point; null while its houses are still being built. */
    private groundAt: (p: P2) => StreetGround | null,
    /** The main lot and its frontage. */
    private inLot: (p: P2) => boolean,
    private rnd: () => number = Math.random,
  ) {}

  reset(): void {
    this.vehicles = [];
    this.filling = true;
    this.next = 0;
  }

  update(dt: number, player: P2): void {
    const c = CONFIG.streetCars;
    const far = (v: ParkedVehicle) => Math.hypot(v.axle.x - player.x, v.axle.z - player.z) > c.drop;
    const gone = (v: ParkedVehicle) => !v.borrowed && far(v) && this.world.canVanish(v.axle.x, v.axle.z);
    if (this.vehicles.some(gone)) this.vehicles = this.vehicles.filter((v) => !gone(v));
    this.next -= dt;
    if (this.next > 0) return;
    this.next = 0.5;
    if (this.filling) {
      // A shift starts with some within a short walk.
      this.fill(player, c.near, c.nearReach, 1500);
      this.fill(player, c.count, c.reach, 1500);
      this.filling = false;
    } else this.fill(player, c.count, c.reach, 8);
  }

  /** Try random spots within `reach` until `count` cars stand there. */
  private fill(player: P2, count: number, reach: number, tries: number): void {
    let n = this.vehicles.filter((v) => Math.hypot(v.axle.x - player.x, v.axle.z - player.z) < reach).length;
    for (; n < count && tries > 0; tries--) {
      const a = this.rnd() * Math.PI * 2;
      const d = 8 + Math.sqrt(this.rnd()) * (reach - 8);
      const v = this.place({ x: player.x + Math.sin(a) * d, z: player.z + Math.cos(a) * d });
      if (!v) continue;
      this.vehicles.push(v);
      this.world.movers.push(v);
      n++;
    }
  }

  /** A car beside the street nearest to this point, if there is room for one. */
  private place(p: P2): ParkedVehicle | null {
    if (!this.filling && !this.world.canVanish(p.x, p.z)) return null;
    const g = this.groundAt(p);
    const road = g?.index.nearestRoad(p.x, p.z, 9);
    if (!g || !road || !road.road.drivable || !SMALL.has(road.road.cls)) return null;
    const l = Math.hypot(p.x - road.x, p.z - road.z);
    if (l < 0.3) return null;
    const n = { x: (p.x - road.x) / l, z: (p.z - road.z) / l }; // away from the street
    const key = pickVehicleKey((d) => d.type !== 'motorcycle' && !d.trafficOnly && !d.trike && !d.heavy && !d.driver && !d.long, this.rnd());
    const def = VEHICLE_DEFS[key];
    // Along the kerb, facing the way traffic goes on that side, or backed in with its nose to the street.
    const along = this.rnd() < 0.65;
    const out = road.road.width / 2 + (along ? 0.3 + this.rnd() * 0.6 + def.width / 2 : 0.5 + this.rnd() * 0.9 + def.length / 2);
    const h = along ? Math.atan2(-n.z, n.x) : Math.atan2(-n.x, -n.z);
    const centre = def.length / 2 - def.rearOverhang;
    const x = road.x + n.x * out, z = road.z + n.z * out;
    const v = new ParkedVehicle(key, def, this.rnd);
    v.axle = { x: x - Math.sin(h) * centre, z: z - Math.cos(h) * centre, h };
    return this.free(g, v.body()) && (this.filling || this.world.canVanish(x, z)) ? v : null;
  }

  private free(g: StreetGround, b: OBB): boolean {
    const c = CONFIG.streetCars;
    if (this.vehicles.some((v) => Math.hypot(v.position.x - b.x, v.position.z - b.z) < c.apart)) return false;
    // Points all over the body, its edge included.
    const spots: P2[] = [];
    const rows = Math.ceil(b.hl / 0.45);
    for (let i = -rows; i <= rows; i++) for (const u of [-b.hw, 0, b.hw]) {
      const w = (i / rows) * b.hl;
      spots.push({ x: b.x + Math.cos(b.h) * u + Math.sin(b.h) * w, z: b.z - Math.sin(b.h) * u + Math.cos(b.h) * w });
    }
    for (const p of spots) {
      if (this.inLot(p) || this.collision.blocked(p.x, p.z, 0.4) || this.collision.paveAt(p.x, p.z) > 0 || this.collision.wetAt(p.x, p.z)) return false;
      const road = g.index.nearestRoad(p.x, p.z, 0.25);
      if (road && road.edge < 0.2) return false;
    }
    const parking = g.map.areas.filter((a) => a.kind === 'parking');
    if ([...corners(b), b].some((p) => parking.some((a) => pointInPolygon(p, a.ring)))) return false;
    const reach = b.hl + 7;
    for (const k of this.keep(g).query(b.x - reach, b.z - reach, b.x + reach, b.z + reach)) if (circleVsObb(k.x, k.z, k.r, b)) return false;
    // Motorbikes in front of a house are longer than the post that stands for them.
    const bike = this.collision.postNear(b.x, b.z, reach, ['motor', 'scooter']);
    if (bike && circleVsObb(bike.x, bike.z, 1.1, b)) return false;
    if (this.collision.shopNear(b.x, b.z, b.hl + 1)) return false; // not in front of a counter
    const wide = { ...b, hw: b.hw + 0.4, hl: b.hl + 0.4 };
    return !this.world.movers.some((m) => obbOverlap(wide, m.body()));
  }

  /** What has to stay clear: people's ways, traffic's turns, food stalls, filling stations. */
  private keep(g: StreetGround): Grid<Keep> {
    let grid = this.keeps.get(g);
    if (!grid) {
      const made = (grid = new Grid<Keep>(8));
      this.keeps.set(g, made);
      const add = (p: P2, r: number) => made.insert({ x: p.x, z: p.z, r }, p.x, p.z, p.x, p.z);
      for (const way of g.walkways) for (let i = 1; i < way.length; i++) {
        const [a, b] = [way[i - 1], way[i]];
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)));
        for (let k = 0; k <= n; k++) add({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }, 0.6);
      }
      for (const r of g.routes) for (let s = 0; s < r.track.length; s += 1.5) add(r.track.at(s), 1.25);
      for (const s of g.stalls) add(s, 6);
      for (const s of g.closedStalls) add(s, 2.5);
      for (const s of g.fuel) add(s, 7);
      for (const s of g.flags ?? []) add(s, 0.4);
    }
    return grid;
  }
}

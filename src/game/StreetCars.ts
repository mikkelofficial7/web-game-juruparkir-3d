// Private cars left standing beside the smaller streets, owner away, for the
// attendant to drive. They stand off the carriageway on open ground, never in a
// parking area. A few are kept around the player; new ones come out of sight.
// Others, of every kind but angkot, stand by hospitals, filling stations,
// schools, malls and the like, with a clear way out to a street; a taxi or
// bajaj there waits for passengers, its driver standing beside it. At the
// famous places they wait too, driver inside. The attendant cannot drive those.

import { centroid, Grid, pointInPolygon, type P2 } from '../geo/geometry2d';
import { parkingSpots, type ParkingSpot } from '../geo/ParkingSpots';
import type { MapData } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { DynamicWorld } from '../sim/Mover';
import { circleVsObb, corners, obbOverlap, type OBB } from '../sim/obb';
import type { StreetIndex } from '../world/RoadBuilder';
import { ParkedVehicle } from './AreaParking';
import { CONFIG, pickVehicleKey, VEHICLE_DEFS } from './GameConfig';
import { isCab } from './Fleet';
import type { TrafficRoute } from './TrafficManager';

/** The stretch of map a car could stand on. */
export interface StreetGround {
  map: MapData;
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
/** Somewhere people drive to: a building of note, or a filling station (no ring). */
interface Place {
  c: P2;
  ring: P2[] | null;
}
const VISITED = new Set(['commercial', 'office', 'apartments', 'civic', 'mosque', 'industrial']);

type Size = 'big' | 'car' | 'bike';
/** Every vehicle that may stand by a place: all but angkot. */
export const PLACE_KEYS: Record<Size, string[]> = { big: [], car: [], bike: [] };
for (const [key, d] of Object.entries(VEHICLE_DEFS)) {
  if (d.livery === 'angkot' || d.livery === 'jeklungko') continue;
  PLACE_KEYS[d.type === 'motorcycle' ? 'bike' : d.length > 5.5 ? 'big' : 'car'].push(key);
}

/** What waits by a place with its driver beside it, as often as it is listed. */
const STANDBY = ['bajaj', 'taxi', 'bajaj', 'taxiWhite', 'taxi', 'taxiBlack'];

/** What waits at a famous place, as often as it is listed. */
const RANK = ['bajaj', 'taxi', 'bajaj', 'taxiWhite', 'taxi', 'taxiBlack'];

const SMALL = new Set(['residential', 'living', 'tertiary']);

export class StreetCars {
  vehicles: ParkedVehicle[] = [];
  private filling = true;
  private next = 0;
  private places = new WeakMap<StreetGround, Place[]>();
  private placeOf = new WeakMap<ParkedVehicle, Place>();
  private rankOf = new WeakMap<ParkedVehicle, string>();
  /** Kinds still to come, shuffled: every one turns up before any comes again. */
  private decks: Record<Size, string[]> = { big: [], car: [], bike: [] };
  private keeps = new WeakMap<StreetGround, Grid<Keep>>();

  constructor(
    private collision: CollisionWorld,
    private world: DynamicWorld,
    /** The finished map around a point; null while its houses are still being built. */
    private groundAt: (p: P2) => StreetGround | null,
    /** The main lot and its frontage. */
    private inLot: (p: P2) => boolean,
    private rnd: () => number = Math.random,
    /** The parking of the famous places on the whole map. */
    private famous: () => readonly ParkingSpot[] = () => [],
    /** Bays of the Ps and the ways into them: left free. */
    private reserved: (b: OBB) => boolean = () => false,
  ) {}

  /** Open ground for a bay: nothing solid, no pavement or street, no way people or traffic take. */
  room(g: StreetGround, b: OBB, inArea = false): boolean {
    return this.free(g, b, 0, inArea);
  }

  reset(): void {
    this.vehicles = [];
    this.filling = true;
    this.next = 0;
  }

  /** Whether it stands by a place (hospital, school…) rather than along a street. */
  byPlace(v: ParkedVehicle): boolean {
    return this.placeOf.has(v);
  }

  /** Somebody else runs it from now on. */
  take(v: ParkedVehicle): void {
    this.vehicles = this.vehicles.filter((o) => o !== v);
  }

  /** Whether it waits for passengers at a famous place. */
  onRank(v: ParkedVehicle): boolean {
    return this.rankOf.has(v);
  }

  /** A taxi or bajaj whose driver is there, in it or beside it: it takes passengers. */
  forHire(v: ParkedVehicle): boolean {
    return this.onRank(v) || (this.byPlace(v) && isCab(v.def));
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
      this.fillRanks(player, 400);
      this.fill(player, c.near, c.nearReach, 1500);
      this.fill(player, c.count, c.reach, 1500);
      this.fillPlaces(player, 1500);
      this.filling = false;
    } else {
      this.fillRanks(player, 10);
      this.fill(player, c.count, c.reach, 8);
      this.fillPlaces(player, 12);
    }
  }

  /** Try random spots within `reach` until `count` cars stand there. */
  private fill(player: P2, count: number, reach: number, tries: number): void {
    let n = this.vehicles.filter((v) => !this.byPlace(v) && !this.onRank(v) && Math.hypot(v.axle.x - player.x, v.axle.z - player.z) < reach).length;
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

  /** Taxis and bajaj by the parking of every famous place near the player, `tries` spots for each. */
  private fillRanks(player: P2, tries: number): void {
    const c = CONFIG.ranks;
    for (const spot of this.famous()) {
      if (Math.hypot(spot.x - player.x, spot.z - player.z) > c.reach) continue;
      let n = this.vehicles.filter((v) => this.rankOf.get(v) === spot.landmark).length;
      for (let i = 0; i < tries && n < c.each; i++) {
        // From the spot outward: the nearest open ground is taken first.
        const a = this.rnd() * Math.PI * 2, d = this.rnd() * (this.filling ? 6 + (c.spread * i) / tries : c.spread);
        const x = spot.x + Math.sin(a) * d, z = spot.z + Math.cos(a) * d;
        if (!this.filling && !this.world.canVanish(x, z)) continue;
        const g = this.groundAt({ x, z }), road = g?.index.nearestRoad(x, z, 30, (r) => r.drivable);
        if (!g || !road) continue;
        const key = RANK[Math.floor(this.rnd() * RANK.length)], def = VEHICLE_DEFS[key];
        const h = Math.atan2(road.x - x, road.z - z) + (this.rnd() < 0.6 ? Math.PI / 2 : 0); // along the street, or its nose to it
        const centre = def.length / 2 - def.rearOverhang;
        const v = new ParkedVehicle(key, def, this.rnd);
        v.axle = { x: x - Math.sin(h) * centre, z: z - Math.cos(h) * centre, h };
        if (!this.wayOut({ x, z }, road, def.width / 2) || !this.free(g, v.body(), 0)) continue;
        this.rankOf.set(v, spot.landmark!);
        this.vehicles.push(v);
        this.world.movers.push(v);
        n++;
      }
    }
  }

  /** The ground here and around: the next map tile may start across the street. */
  private groundsBy(p: P2): Set<StreetGround> {
    const out = new Set<StreetGround>();
    for (const x of [-100, 0, 100]) for (const z of [-100, 0, 100]) {
      const g = this.groundAt({ x: p.x + x, z: p.z + z });
      if (g) out.add(g);
    }
    return out;
  }

  private fillPlaces(player: P2, tries: number): void {
    const c = CONFIG.placeCars;
    const near = (p: P2) => Math.hypot(p.x - player.x, p.z - player.z) < c.reach;
    let n = this.vehicles.filter((v) => this.byPlace(v) && near(v.axle)).length;
    if (n >= c.count) return;
    const all = [...this.groundsBy(player)].flatMap((g) => this.placesOf(g).filter((p) => near(p.c)).map((place) => ({ g, place })));
    if (!all.length) return;
    const each = Math.max(c.each, Math.min(c.most, Math.ceil(c.count / all.length))); // few places: more at each
    for (; n < c.count && tries > 0; tries--) {
      const { g, place } = all[Math.floor(this.rnd() * all.length)];
      if (this.vehicles.filter((v) => this.placeOf.get(v) === place).length >= each) continue;
      const v = this.placeBy(g, place);
      if (!v) continue;
      this.placeOf.set(v, place);
      this.vehicles.push(v);
      this.world.movers.push(v);
      n++;
    }
  }

  private placesOf(g: StreetGround): Place[] {
    let list = this.places.get(g);
    if (!list) {
      const own = new Set(parkingSpots(g.map).map((s) => s.building)); // minimarkets and food halls too
      list = g.map.buildings.filter((b) => !b.open && (own.has(b) || b.hospital || b.facility || (b.mark && b.mark !== 'store') || b.look || b.landmark || VISITED.has(b.use)))
        .map((b) => ({ c: centroid(b.ring), ring: b.ring }));
      list.push(...g.fuel.map((c) => ({ c, ring: null })));
      this.places.set(g, list);
    }
    return list;
  }

  /** The next kind of this size, left on its pile until a spot has room for it. */
  private nextKey(size: Size): string {
    const deck = this.decks[size];
    if (!deck.length) {
      deck.push(...PLACE_KEYS[size]);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
    }
    return deck[deck.length - 1];
  }

  /** A vehicle on open ground beside this place, if one of some size fits a random spot there. */
  private placeBy(g: StreetGround, place: Place): ParkedVehicle | null {
    let at: P2, out: number; // a point on the wall, and the way away from it
    if (place.ring) {
      const i = Math.floor(this.rnd() * place.ring.length);
      const a = place.ring[i], b = place.ring[(i + 1) % place.ring.length];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 2) return null;
      // The middle of a long front is where the doors are.
      let t = this.rnd();
      if (l > 12) t = t < 0.5 ? t * 0.7 : 1 - (1 - t) * 0.7;
      at = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      out = Math.atan2(b.z - a.z, -(b.x - a.x));
      if (pointInPolygon({ x: at.x + Math.sin(out) * 0.2, z: at.z + Math.cos(out) * 0.2 }, place.ring)) out += Math.PI;
    } else {
      at = place.c;
      out = this.rnd() * Math.PI * 2;
    }
    const pick = this.rnd();
    const sizes: Size[] = pick < 0.4 ? ['big', 'car', 'bike'] : pick < 0.75 ? ['car', 'bike'] : ['bike'];
    const along = this.rnd() < 0.5, extra = this.rnd() * 4, flip = this.rnd() < 0.5;
    const cab = this.rnd() < CONFIG.placeCars.cabs; // a taxi or bajaj, whatever is next on the pile
    for (const size of sizes) {
      const standby = cab && size === 'car', key = standby ? STANDBY[Math.floor(this.rnd() * STANDBY.length)] : this.nextKey(size), def = VEHICLE_DEFS[key];
      const d = (place.ring ? 0.7 : 7.4) + extra + (along ? def.width : def.length) / 2;
      const x = at.x + Math.sin(out) * d, z = at.z + Math.cos(out) * d;
      let h = along ? out + (flip ? Math.PI / 2 : -Math.PI / 2) : out;
      const road = g.index.nearestRoad(x, z, CONFIG.placeCars.clearRun, (r) => r.drivable);
      if (!road) continue;
      if (!place.ring) h = Math.atan2(road.x - x, road.z - z) + (along ? Math.PI / 2 : 0); // squared up to the street
      const centre = def.length / 2 - def.rearOverhang;
      const v = new ParkedVehicle(key, def, this.rnd);
      v.axle = { x: x - Math.sin(h) * centre, z: z - Math.cos(h) * centre, h };
      if (!this.filling && !this.world.canVanish(x, z)) continue;
      if (!this.wayOut({ x, z }, road, def.width / 2) || !this.free(g, v.body(), 0)) continue;
      if (!standby) this.decks[size].pop();
      return v;
    }
    return null;
  }

  /** Nothing solid between here and the street, as wide as the vehicle. */
  private wayOut(from: P2, to: P2, half: number): boolean {
    const l = Math.hypot(to.x - from.x, to.z - from.z);
    for (let s = 0; s < l; s += 0.8) {
      if (this.collision.blocked(from.x + ((to.x - from.x) * s) / l, from.z + ((to.z - from.z) * s) / l, half)) return false;
    }
    return true;
  }

  /** Room for this body, its middle at least `apart` from the others standing here. */
  private free(g: StreetGround, b: OBB, apart = CONFIG.streetCars.apart, inArea = false): boolean {
    if (this.vehicles.some((v) => Math.hypot(v.position.x - b.x, v.position.z - b.z) < apart) || this.reserved(b)) return false;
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
    if (!inArea && [...corners(b), b].some((p) => parking.some((a) => pointInPolygon(p, a.ring)))) return false;
    if (g.map.clear?.some((r) => pointInPolygon(b, r))) return false; // squares and gardens of the famous places
    const reach = b.hl + 7;
    for (const k of this.keep(g).query(b.x - reach, b.z - reach, b.x + reach, b.z + reach)) if (circleVsObb(k.x, k.z, k.r, b)) return false;
    // Motorbikes in front of a house are longer than the post that stands for them.
    const bike = this.collision.postNear(b.x, b.z, reach, ['motor', 'scooter']);
    if (bike && circleVsObb(bike.x, bike.z, 1.1, b)) return false;
    if (this.collision.shopNear(b.x, b.z, b.hl + 1, true) || this.collision.inDoorway(b)) return false; // not in front of a counter or a shop door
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

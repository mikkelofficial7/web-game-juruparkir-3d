// Headless checks of the geographic pipeline and the parking simulation.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { DataUtils, Vector3 } from 'three';
import { deviceOf, type DeviceSigns } from '../src/app/device';
import { fitOf } from '../src/app/viewport';
import { isLine, isPublic } from '../src/game/Fleet';
import { CONFIG, fuelPrice, lineFare, VEHICLE_DEFS } from '../src/game/GameConfig';
import { LINES, linesIn } from '../src/game/AngkotRoutes';
import { EconomyManager } from '../src/game/EconomyManager';
import { ParkingManager } from '../src/game/ParkingManager';
import { TrafficManager, type TrafficRoute, TrafficVehicle } from '../src/game/TrafficManager';
import { isWreck, wearOf } from '../src/game/Damage';
import { bajajModel } from '../src/world/BajajModel';
import { carModel } from '../src/world/CarModel';
import { FLEET_SHAPES } from '../src/world/FleetShapes';
import { dentedParts } from '../src/world/VehicleDamage';
import { BikeRide } from '../src/game/BikeRide';
import { CabRide, cleanRide, cabRoute } from '../src/game/CabRide';
import { CabStops, HAIL, stopBy } from '../src/game/CabStops';
import { getUp } from '../src/world/GetUp';
import { AreaParking, ParkedVehicle } from '../src/game/AreaParking';
import { bayBox, BIKE, CAR, clearOf, planBays } from '../src/game/PostPlan';
import { flee, floorStage, knockOver, laneOf, pathOf, scare } from '../src/game/Scare';
import { VehicleManager } from '../src/game/VehicleManager';
import type { Vehicle } from '../src/game/Vehicle';
import { EN } from '../src/i18n/en';
import { StreetIndex } from '../src/world/RoadBuilder';
import { PLACE_KEYS, StreetCars } from '../src/game/StreetCars';
import { ABOUT, fitted, QUALITIES, recommend, type Hardware } from '../src/game/Graphics';
import { FramePace, Relief } from '../src/game/Smooth';
import { readNet, Way } from '../src/game/Way';
import { addBridges } from '../src/geo/Bridges';
import { BRIDGE_LIST } from '../src/geo/BridgeList';
import { isRiver, middleLine } from '../src/geo/Rivers';
import { isProtocol, protocolRoutes } from '../src/geo/Protocol';
import { alleysOf, StrayCats } from '../src/game/StrayCats';
import { AGAIN, FIRST } from '../src/game/Dazzle';
import { CART_BROKEN, FED_UP, FREE_LEAVING, FREE_PARKED } from '../src/game/Remarks';
import { BY_MODEL, VOICES, voiceLines, voiceOfModel } from '../src/audio/Voices';
import { CAST } from '../src/world/People';
import { dyeable, HAIR_COLOURS, hairPicture, shopHaircuts, HAIRCUTS, cleanCharacter, cleanClothes, dressed, hasPiece, type Mix, OUTFITS, outfitById, outfitPrice, PARTS, pictureOf, PIECES, setOf, shopOutfits, shopShoes, VESTS, wearing, worn } from '../src/game/Character';
import { openSave, sealSave } from '../src/game/SaveFile';
import { cleanPage, cleanSummary, readExport, shiftCategory, type LiveShift } from '../src/game/SaveManager';
import { basketCount, basketPacks, basketTotal, SHOP_GOODS } from '../src/game/ShopGoods';
import { Smokes } from '../src/game/Smoking';
import { Stamina } from '../src/game/Stamina';
import { holidayOn, parseHolidays } from '../src/geo/HolidayClient';
import { GEO, KELURAHAN, LOCATIONS } from '../src/geo/GeoConfig';
import { closestOnSegment, Grid, polygonsOverlap, polylineLength, seededRandom, type P2, pointInPolygon, signedArea } from '../src/geo/geometry2d';
import { Projection, RigidFrame } from '../src/geo/Projection';
import { facilityOf, hospitalOf, parseOsm } from '../src/geo/OsmParser';
import { findSite, moveToSite } from '../src/geo/SiteFinder';
import { buildTileMap, TILE, waterPiece, WorldFrame } from '../src/geo/Tiles';
import { cityAlong } from '../src/geo/CityEdge';
import { advance, finish } from '../src/app/steps';
import { designOf } from '../src/world/Facilities';
import { serviceHeight, serviceOf } from '../src/geo/Services';
import { SERVICE } from '../src/world/Services';
import { SERVICE_BOARDS, SERVICE_SHEET } from '../src/world/ServiceArt';
import { buildOutdoors, sportOf } from '../src/world/Outdoors';
import { Site } from '../src/world/Site';
import { PLACE_SHEET, SIGNS } from '../src/world/PlaceArt';
import { buildWorldData, startExtract, streetRoutes } from '../src/geo/WorldSource';
import { bodyAt, layoutProblems, planManoeuvre, roomFor } from '../src/sim/LotLayout';
import { cartLines, cartPlan, pointAt, STEP } from '../src/sim/CartRoute';
import { STALL_TYPES, stallTrades, VENDOR_TYPES } from '../src/game/VendorTypes';
import { PathTrack } from '../src/sim/PathTrack';
import { AFLOAT, CollisionWorld, RIVER_DEEP } from '../src/sim/CollisionWorld';
import { PedestrianManager, Person } from '../src/game/PedestrianManager';
import { DynamicWorld, type Mover } from '../src/sim/Mover';
import { circleVsObb, corners, obbOverlap, type OBB } from '../src/sim/obb';
import { kelurahanAt, parseWeather } from '../src/geo/WeatherClient';
import { WEATHER_EVERY, WEATHER_RETRY, WeatherWatch } from '../src/game/WeatherWatch';
import { houseMark } from '../src/world/CrackTexture';
import { CITY, type CityKind } from '../src/geo/CityPlaces';
import { centroid } from '../src/geo/geometry2d';
import { addLandmarks, LANDMARKS, measured, outline, PLACES, placeLandmark, type LandmarkId } from '../src/geo/Landmarks';
import { covering, merge, savedTiles, tileKey } from '../src/geo/MapStore';
import { CITIES, cityAt, type CityId } from '../src/geo/Cities';
import { CITY_DATA } from '../src/geo/CityData';
import { FUEL_STATIONS } from '../src/geo/FuelStations';
import { CityPack, loadCity } from '../src/geo/CityPack';
import { CityBorder } from '../src/game/CityBorder';
import { BAY, famousSpots, islands, isOfficial, parkingSigns, parkingSpots, walkInMarts } from '../src/geo/ParkingSpots';
import { walkInShops } from '../src/world/ShopList';
import { BLOCK, buildable, kindOf, miniRing, settle } from '../src/geo/Kampung';
import { MINI_FUEL } from '../src/geo/MiniFuel';
import { pumpRoutes } from '../src/geo/FuelLanes';
import { TRANSIT } from '../src/geo/TransitData';
import { BLOCK, buildable, coastOf, kindOf } from '../src/geo/Kampung';
import { Coast } from '../src/geo/Coast';
import type { Building, GeoLocation, MapData, Road } from '../src/geo/types';
import { RoadGraph } from '../src/geo/RoadGraph';
import { buildBuilding } from '../src/world/BuildingBuilder';
import { addSolid, drawMart, hollow, martOf, planRoom } from '../src/world/Mart';
import { openShop, planShop, poleStripes, shopOf } from '../src/world/Shop';
import { inChair, leaveBooth, type ShopScene } from '../src/game/ShopScene';
import { ChairSit, type Led, SEAT, seatHigh } from '../src/sim/BarberChair';
import { BarberVisit } from '../src/sim/BarberVisit';
import { wayThrough } from '../src/sim/IndoorPath';
import { groundFloor, stand, kindAt } from '../src/sim/Storeys';
import { BAG, type Mart, type MartChair, MartVisit } from '../src/sim/Mart';
import { BIG_MARK, marksOf } from '../src/ui/MapArt';
import { buildLandmarkNow, MODELS } from '../src/world/landmarks';
import { WallPen } from '../src/world/Walls';
import { hairShape, scalp, detail } from '../src/world/Hair';
import { paintStrands, shrink, STRIP } from '../src/world/HairArt';
import { parapets } from '../src/world/Parapet';
import { HairSwing, MOST } from '../src/sim/HairSwing';
import { shell } from '../src/world/Shell';
import { isBarber, isBoutique } from '../src/geo/Boutiques';
import { doorFor, moveDoor, openDoor, shopDoor } from '../src/sim/Door';
import { MeshBatch } from '../src/world/MeshBatch';
import { paintArea } from '../src/world/ParkingPaint';
import { pickFront, type FrontKind } from '../src/world/ShopArt';
import { frontOf, SIGNS as SHOP_SIGNS } from '../src/world/Textures';
import { givesWay } from '../src/geo/ClearStreets';
import { LAWNS, PLAZA } from '../src/geo/Merdeka';
import { Skyline, TALL_PLACES, towerHaze } from '../src/world/Skyline';
import { fenceBays } from '../src/world/Merdeka';
import { bridgeFeet, HighIndex, highsNear, liftedOf, onGround, setHighways, type HighFile } from '../src/geo/Highways';
import { greensNear, setGreens, type GreenRow } from '../src/geo/Greens';
import { mayUseHighway } from '../src/game/Fleet';
import { HighwayTraffic, type HighVehicle } from '../src/game/HighwayTraffic';
import { buildNet, spotOn, wayAt } from '../src/sim/HighwayNet';
import type { WalkLine } from '../src/geo/geometry2d';
import { buildHighways, stops } from '../src/world/Highways';
import { signalSpots } from '../src/world/Signals';
import { BRANDS } from '../src/world/Brands';
import { validateParking } from '../src/sim/ParkingValidator';
import * as THREE from 'three';
import { Meal } from '../src/sim/Meal';
import { eatable, FOOD_NAMES, foodOf } from '../src/world/Foods';
import { fingerLine, gripOf } from '../src/world/Eater';
import { FINGERS, THICK } from '../src/world/Rig';

/** Other streets, to have more kinds of town in the tests than the five start places. */
const SPOTS: GeoLocation[] = [
  ...LOCATIONS,
  { id: 'ancol', city: 'jakut', label: '', address: '', street: '', lat: -6.127415, lon: 106.840669, beside: true },
  { id: 'blokm', city: 'jaksel', label: '', address: '', street: 'Melawai Raya', lat: -6.2451131, lon: 106.79976 },
  { id: 'glodok', city: 'jakbar', label: '', address: '', street: 'Hayam Wuruk', lat: -6.1459639, lon: 106.8155684 },
  { id: 'kemang', city: 'jaksel', label: '', address: '', street: 'Kemang Raya', lat: -6.2704045, lon: 106.8154431 },
  { id: 'cengkareng', city: 'jakbar', label: '', address: '', street: 'Masjid Nurul Amal', lat: -6.148, lon: 106.7322 },
  { id: 'kelapagading', city: 'jakut', label: '', address: '', street: 'Boulevard Raya', lat: -6.1715618, lon: 106.8982915 },
];
setHighways(JSON.parse(readFileSync('public/highways.json', 'utf8')) as HighFile);
const cityFile = (id: CityId) => new Blob(Array.from({ length: CITY_DATA[id].files }, (_, k) => readFileSync(`public/city/${id}.${k}.bin`)));
const packs = Object.fromEntries(await Promise.all((Object.keys(CITIES) as CityId[]).map(async (id) => [id, await CityPack.read(cityFile(id))]))) as Record<CityId, CityPack>;
const starts = new Map(await Promise.all(SPOTS.map(async (l) => [l.id, await startExtract(packs[l.city], l)] as const)));
const worlds = SPOTS.map((l) => buildWorldData(l, starts.get(l.id)!, CONFIG.lot.sizes, packs[l.city]));
/** The map this far around the start places. */
const WIDE = 1200;
const wideMaps = new Map(await Promise.all(LOCATIONS.map(async (l) => [l.id, await packs[l.city].around(l, WIDE)] as const)));

test('projection matches great-circle distances', () => {
  const p = new Projection(-6.2263, 106.856);
  for (const [dLat, dLon] of [[0.002, 0], [0, 0.002], [-0.002, 0.0015]]) {
    const a = p.toLocal(-6.2263 + dLat, 106.856 + dLon);
    const R = 6371008.8;
    const r = Math.PI / 180;
    const h = Math.sin((dLat * r) / 2) ** 2 + Math.cos(-6.2263 * r) * Math.cos((-6.2263 + dLat) * r) * Math.sin((dLon * r) / 2) ** 2;
    const gc = 2 * R * Math.asin(Math.sqrt(h));
    assert.ok(Math.abs(Math.hypot(a.x, a.z) / gc - 1) < 0.007, 'within the sphere/ellipsoid difference');
    const g = p.toGeo(a);
    assert.ok(Math.abs(g.lat - (-6.2263 + dLat)) < 1e-9 && Math.abs(g.lon - (106.856 + dLon)) < 1e-9);
  }
});

for (const w of worlds) {
  const { lot, map } = w;
  const name = w.location.id;

  test(`${name}: layout is valid and clear of streets and buildings`, () => {
    assert.deepEqual(layoutProblems(lot), []);
    const half = lot.width / 2;
    const rect: P2[] = [{ x: -half, z: -lot.depth }, { x: half, z: -lot.depth }, { x: half, z: 0 }, { x: -half, z: 0 }];
    assert.equal(map.buildings.filter((b) => polygonsOverlap(b.ring, rect)).length, 0);
    for (const kind of ['perpendicular', 'angled', 'parallel', 'motorcycle']) assert.ok(lot.bays.some((b) => b.kind === kind), kind);
  });

  test(`${name}: every vehicle can enter every compatible bay with all others full`, () => {
    for (const bay of lot.bays) {
      for (const def of Object.values(VEHICLE_DEFS)) {
        if (def.trafficOnly || !roomFor(def, bay)) continue;
        // Every other bay holds the largest vehicle that may stand there.
        const others: Array<[string, OBB]> = lot.bays.filter((b) => b !== bay).map((b) => {
          const d = Object.values(VEHICLE_DEFS).filter((o) => !o.trafficOnly && roomFor(o, b)).sort((p, q) => q.width * q.length - p.width * p.length)[0];
          return [b.id, { ...b.box, hw: d.width / 2, hl: d.length / 2 }];
        });
        const plan = planManoeuvre(lot, bay, def);
        const start = lot.main.at(plan.mainS);
        const t0 = plan.track.at(0);
        assert.ok(Math.hypot(start.x - t0.x, start.z - t0.z) < 0.25, `${bay.id}/${def.label} starts on the aisle`);
        for (let s = 0; s <= plan.track.length; s += 0.1) {
          const body = bodyAt(plan.track.at(s), def);
          for (const [id, o] of others) assert.ok(!obbOverlap(body, o), `${def.label} into ${bay.id} hits ${id} at ${s.toFixed(1)}`);
        }
        const end = bodyAt(plan.track.at(plan.track.length), def);
        const r = validateParking(end, bay, { vehicleType: def.type, vehicleId: 'x', bayOwnerId: 'x', others: others.map((o) => o[1]) });
        assert.ok(r.ok, `${def.label} fits ${bay.id}: ${r.faults}`);
      }
    }
  });

  test(`${name}: full sessions run without collisions or gridlock`, () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const rnd = seededRandom(seed);
      Math.random = seededRandom(seed + 100); // patrols and plates draw from it: same run every time
      const world = new DynamicWorld();
      const parking = new ParkingManager(lot);
      const mgr = new VehicleManager(lot, parking, world, rnd);
      const traffic = new TrafficManager(w.routes, world, rnd);
      const eco = new EconomyManager();
      traffic.populate();
      const seen: Record<string, number> = {};
      mgr.onEvent = (t) => (seen[t] = (seen[t] ?? 0) + 1);
      const dt = 1 / 30;
      let overlaps = 0; // deeper than mirror-to-mirror contact
      const stuck = new Map<Vehicle, number>();
      let worst = 0;
      const last = new Map<string, { x: number; z: number }>();
      for (let t = 0; t < 600; t += dt) {
        world.movers = [...mgr.vehicles, ...traffic.vehicles];
        traffic.update(dt);
        mgr.update(dt);
        for (const v of mgr.vehicles) {
          // Bot attendant: direct quickly, guide most cars, collect payment.
          const act = v.needsAction();
          if (act === 'direct' && v.waited > 2) {
            const free = parking.available(v.def);
            if (free.length) mgr.direct(v, free[Math.floor(rnd() * free.length)], t);
          } else if (act === 'pay') {
            eco.collect({ vehicleId: v.id, vehicleKey: v.key, vehicleType: v.def.type, bayId: v.bay!.id, startedAt: v.startedAt, paidAt: t, service: 0.5 });
            v.pay(t);
          } else if (act === 'fix') v.fixParking();
          v.guided = v.canGuide && v.order % 3 !== 0;
          const p = last.get(v.id);
          if (p) assert.ok(Math.hypot(v.axle.x - p.x, v.axle.z - p.z) < 0.6, `no teleporting (${v.status})`);
          last.set(v.id, { x: v.axle.x, z: v.axle.z });
          if (['assigned', 'entering', 'departing', 'leaving', 'parking'].includes(v.status) && Math.abs(v.v) < 0.02) {
            stuck.set(v, (stuck.get(v) ?? 0) + dt);
            worst = Math.max(worst, stuck.get(v)!);
          } else stuck.delete(v);
          for (const o of mgr.vehicles) if (o.order > v.order && obbOverlap(v.body(-0.08), o.body(-0.08))) {
            if (!overlaps++) console.log('  overlap', t.toFixed(1), v.key, v.status, v.bay?.id, v.axle.x.toFixed(1), v.axle.z.toFixed(1), '|', o.key, o.status, o.bay?.id, o.axle.x.toFixed(1), o.axle.z.toFixed(1));
          }
        }
        const occ = parking.bays.filter((b) => b.status !== 'available').length;
        const holding = mgr.vehicles.filter((v) => v.bay).length;
        assert.equal(occ, holding, 'occupancy matches vehicles');
      }
      console.log(name, seed, JSON.stringify(seen), 'revenue', eco.revenue, 'txn', eco.completedTransactions, 'longest stall', worst.toFixed(1), 'overlap frames', overlaps);
      assert.equal(overlaps, 0);
      assert.ok(worst < 100, `stalled ${worst}`);
      assert.ok((seen.exited ?? 0) > 20);
    }
  });
}

test('validator rejects crooked, out-of-line, colliding and mistyped parking', () => {
  const bay = worlds[0].lot.bays[0];
  const d = VEHICLE_DEFS.mpv;
  const box = { ...bay.box, hw: d.width / 2, hl: d.length / 2 };
  const opts = { vehicleType: 'car' as const, vehicleId: 'a', bayOwnerId: 'a', others: [] as OBB[] };
  assert.ok(validateParking(box, bay, opts).ok);
  assert.deepEqual(validateParking({ ...box, x: box.x + 0.8 }, bay, opts).faults, ['out-of-bounds']);
  assert.ok(validateParking({ ...box, h: box.h + 0.15 }, bay, opts).faults.includes('misaligned'));
  assert.ok(validateParking(box, bay, { ...opts, others: [{ ...box, x: box.x + 1 }] }).faults.includes('collision'));
  assert.ok(validateParking(box, bay, { ...opts, vehicleType: 'motorcycle' }).faults.includes('wrong-type'));
  assert.ok(validateParking(box, bay, { ...opts, bayOwnerId: 'b' }).faults.includes('occupied'));
  assert.equal(corners(box).length, 4);
});

test('phones are recognised in desktop-site mode too, computers are let in', () => {
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
  const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
  const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
  const pc: DeviceSigns = { userAgent: WIN, uaMobile: false, platform: 'Win32', touchPoints: 0, hasOrientation: false, coarse: false, anyFine: true, screenSide: 768 };
  const cases: Array<[string, Partial<DeviceSigns>, string]> = [
    ['laptop', {}, 'computer'],
    ['laptop with touch screen', { touchPoints: 10 }, 'computer'],
    ['Mac', { userAgent: MAC, platform: 'MacIntel', screenSide: 900 }, 'computer'],
    ['small netbook', { screenSide: 600 }, 'computer'],
    ['iPhone, desktop site', { userAgent: MAC, platform: 'MacIntel', touchPoints: 5, hasOrientation: true, coarse: true, anyFine: false, screenSide: 390 }, 'phone'],
    ['Android, desktop site', { userAgent: LINUX, platform: 'Linux armv81', touchPoints: 5, hasOrientation: true, coarse: true, anyFine: false, screenSide: 412 }, 'phone'],
    ['Android with a pen, desktop site', { userAgent: LINUX, platform: 'Linux armv81', touchPoints: 5, hasOrientation: true, anyFine: true, screenSide: 412 }, 'phone'],
    ['iPad with trackpad', { userAgent: MAC, platform: 'MacIntel', touchPoints: 5, anyFine: true, screenSide: 820 }, 'tablet'],
  ];
  for (const [name, signs, want] of cases) assert.equal(deviceOf({ ...pc, ...signs }), want, name);
});

test('the window must be at least as wide as it is high', () => {
  assert.equal(fitOf(1280, 720), 'ok');
  assert.equal(fitOf(800, 800), 'ok');
  assert.equal(fitOf(799, 800), 'tall');
  assert.equal(fitOf(639, 480), 'small');
  assert.equal(fitOf(667, 331, true), 'ok', 'a phone held sideways');
  assert.equal(fitOf(390, 844, true), 'tall', 'a phone held upright');
});

test('street carts pass obstacles on a smooth line and never roll back', () => {
  const c = new CollisionWorld();
  for (const x of [12, 25, 38, 51]) c.addPost(x, 20 + (x % 2 ? 0.2 : -0.2), 0.15);
  const raw: P2[] = [{ x: 0, z: 20 }, { x: 64, z: 20 }];
  const [line, ...more] = cartLines(raw, c, () => false);
  assert.ok(line.length * STEP > 55 && !more.length, 'one line past all four poles');
  for (const p of line) assert.ok(!c.blocked(p.x, p.z, 0.48), 'room for the cart');

  const people = new PedestrianManager([raw], worlds[0].lot, c, new DynamicWorld(), seededRandom(7));
  people.populate();
  const v = people.vendors[0];
  people.walkers = [v];
  let turns = 0, far = 0;
  for (let i = 0; i < 60 * 240; i++) {
    const was = { ...v.vendor!.cart }, turning = !!v.vendor!.turn;
    people.update(1 / 60, { x: 0, z: 90 });
    const now = v.vendor!.cart;
    if (turning || v.vendor!.turn) {
      if (!turning) turns++;
      continue;
    }
    const on = (now.x - was.x) * Math.sin(now.h) + (now.z - was.z) * Math.cos(now.h);
    assert.ok(on > -1e-4, 'only forward');
    far += on;
    assert.ok(Math.abs(Math.atan2(Math.sin(now.h - was.h), Math.cos(now.h - was.h))) < 1 / 60, 'no swinging');
  }
  assert.ok(far > 80 && turns >= 1, `went ${far.toFixed(0)} m, turned ${turns}x`);
});

test('a borrowed bike steers, never enters walls or cars, and goes back to its place', () => {
  const world = new CollisionWorld();
  world.addRect(-20, 30, 20, 31, 4);
  const bike = new ParkedVehicle('scooter', VEHICLE_DEFS.scooter);
  const car = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv);
  car.axle = { x: 12, z: 0, h: 0 };
  const movers = [bike, car];
  assert.equal(BikeRide.near(0.8, 0.5, movers), bike);
  assert.equal(BikeRide.near(12, -1.2, movers), car, 'a parked car can be driven');
  const ride = new BikeRide();
  const go = (seconds: number, throttle: number, turn: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      ride.update(1 / 60, throttle, turn, world, movers, [], []);
      assert.ok(!obbOverlap(bike.body(-0.08), car.body()), 'inside the car');
      for (const c of corners(bike.body(-0.08))) assert.ok(c.z < 30 || Math.abs(c.x) > 20, 'inside the wall');
    }
  };
  ride.mount(bike);
  go(6, 1, 0);
  assert.ok(bike.axle.z > 27 && Math.abs(bike.v) < 1, 'stopped by the wall');
  go(2, -1, 0);
  assert.ok(bike.v < 0, 'backs up');
  const h = bike.axle.h;
  bike.v = 3;
  go(0.5, 0, 1);
  assert.ok(Math.sin(bike.axle.h - h) < 0, 'D turns right');
  bike.axle = { x: 5, z: 1, h: Math.PI / 2 };
  bike.v = 0;
  go(3, 1, 0);
  // Left elsewhere: home once it is out of sight, not before.
  ride.dismount();
  for (let t = 0; t < 30; t += 0.1) ride.updateLoans(0.1, () => false);
  assert.ok(bike.borrowed);
  ride.updateLoans(0.1, () => true);
  assert.ok(!bike.borrowed && Math.hypot(bike.axle.x, bike.axle.z) < 1e-6);
  // Beside its place: rolls back in.
  ride.mount(bike);
  bike.axle = { x: 1, z: 1, h: 0.4 };
  assert.ok(ride.atHome);
  ride.dismount();
  for (let t = 0; t < 1; t += 0.1) ride.updateLoans(0.1, () => false);
  assert.ok(!bike.borrowed && Math.hypot(bike.axle.x, bike.axle.z) < 1e-6);
});

test('steering: round a corner at any speed, a tap is a small correction, and straight again at once', () => {
  const world = new CollisionWorld();
  const drive = (key: string, v: number, seconds: number, turn: (t: number) => number, until = Infinity) => {
    const m = new ParkedVehicle(key, VEHICLE_DEFS[key]), ride = new BikeRide();
    ride.mount(m);
    m.v = v;
    let t = 0;
    for (; t < seconds && Math.abs(m.axle.h) < until; t += 1 / 60) ride.update(1 / 60, 1, turn(t), world, [m], [], []);
    return { m, t, far: Math.hypot(m.axle.x, m.axle.z) };
  };
  for (const [key, v, most] of [['scooter', 12.5, 2], ['mpv', 18, 3], ['busHino', 18, 4]] as const) {
    const right = drive(key, v, 9, () => 1, Math.PI / 2), left = drive(key, v, 9, () => -1, Math.PI / 2);
    assert.ok(right.t < most, `${key}: ${right.t.toFixed(2)} s for a corner`);
    assert.ok(right.m.axle.h < 0 && Math.abs(right.t - left.t) < 1e-6 && Math.abs(right.m.axle.x + left.m.axle.x) < 1e-6, 'left and right alike');
    assert.ok(right.m.v < v * 0.85, 'slower in the bend');
    const tap = drive(key, v * 0.8, 1, (t) => (t < 0.1 ? 1 : 0)).m;
    assert.ok(Math.abs(tap.axle.h) > 0.005 && Math.abs(tap.axle.h) < 0.06 && tap.steer === 0, `${key}: a tap turns ${(tap.axle.h * 57.3).toFixed(1)} degrees`);
    assert.ok(Math.abs(drive(key, v, 1, () => 0.4).m.axle.h) < Math.abs(drive(key, v, 1, () => 1).m.axle.h) * 0.7, 'half way over: a wider bend');
  }
});

test('crashes: a dent at 2 hits, no bonnet at 4, smoke at 7, destroyed at 10; motorbikes smoke at 3 and end at 7', () => {
  const world = new CollisionWorld();
  world.addRect(-20, 30, 20, 31, 4);
  /** Run into the wall from 12 m away until it is destroyed, noting how it looks after each hit. */
  const wreck = (key: string, back = false) => {
    const m = new ParkedVehicle(key, VEHICLE_DEFS[key]), ride = new BikeRide(), looks = [wearOf(m)];
    ride.mount(m);
    for (let n = 1; !isWreck(m); n++) {
      m.axle = { x: 0, z: back ? 34 : 12, h: 0 };
      m.v = 0;
      let crashes = 0;
      // Leaning on the wall with the engine running afterwards does not count again.
      for (let t = 0; t < 6 && !(crashes && isWreck(m)); t += 1 / 60) {
        ride.update(1 / 60, back ? -1 : 1, 0, world, [m], [], []);
        if (ride.crash) crashes++;
      }
      assert.equal(crashes, 1, `${key}: one crash is one hit`);
      assert.equal(m.hits, n);
      looks.push(wearOf(m));
      assert.ok(n < 20);
    }
    return { m, ride, looks };
  };
  for (const key of ['mpv', 'bajaj', 'angkot', 'busHino', 'dutro130']) {
    const { looks } = wreck(key);
    assert.equal(looks.length - 1, 10, key);
    assert.deepEqual([looks.findIndex((w) => w.front > 0), looks.findIndex((w) => w.open), looks.findIndex((w) => w.smoke > 0), looks.findIndex((w) => w.wrecked)], [2, 4, 7, 10], key);
    assert.ok(looks.every((w) => !w.rear), 'only the end that was hit');
  }
  assert.ok(wreck('mpv', true).looks[2].rear === 1 && !wreck('mpv', true).looks[10].front, 'backing into it dents the rear');
  for (const key of ['scooter', 'ninja']) {
    const { looks } = wreck(key);
    assert.deepEqual([looks.length - 1, looks.findIndex((w) => w.smoke > 0)], [7, 3], key);
  }
  const bicycle = wreck('miami').looks;
  assert.ok(bicycle.length === 8 && bicycle.every((w) => !w.smoke), 'a bicycle breaks without smoke');

  // Nobody gets into a wreck; once out of sight a whole one is back in its place.
  const { m, ride } = wreck('mpv');
  ride.dismount();
  assert.equal(BikeRide.near(m.position.x, m.position.z, [m]), null);
  for (let t = 0; t < 30; t += 0.1) ride.updateLoans(0.1, () => false);
  assert.ok(m.borrowed && isWreck(m), 'stays while in view');
  ride.updateLoans(0.1, () => true);
  assert.ok(!m.borrowed && m.hits === 0);
});

test('a crash hurts both vehicles, never through people, and damage survives a page reload', () => {
  const world = new CollisionWorld(), ride = new BikeRide();
  const car = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv), other = new ParkedVehicle('hatch', VEHICLE_DEFS.hatch);
  other.axle = { x: 0, z: 15, h: 0 };
  ride.mount(car);
  const run = (people: Array<{ x: number; z: number; r: number }> = []) => {
    car.axle = { x: 0, z: 0, h: 0 };
    car.v = 0;
    for (let t = 0; t < 4; t += 1 / 60) ride.update(1 / 60, 1, 0, world, people.length ? [car] : [car, other], [], people);
  };
  run([{ x: 0, z: 12, r: 0.3 }]);
  assert.equal(car.hits, 0, 'people do not dent it');
  run();
  assert.deepEqual([car.hitEnds, other.hitEnds], [{ front: 1, rear: 0 }, { front: 0, rear: 1 }]);
  const saved = JSON.parse(JSON.stringify(ride.save()))[0];
  const again = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv), later = new BikeRide();
  later.bringBack(again, saved);
  assert.ok(again.hits === 1 && again.hitEnds.front === 1 && later.bike === again);
  // The other one goes first: it had more behind it. It is left standing, for nobody to use.
  other.hits = 9;
  run();
  assert.ok(isWreck(other) && other.borrowed && !other.ridden && ride.loans.has(other) && !isWreck(car));
  const z = other.axle.z;
  run();
  assert.ok(other.axle.z === z && other.hits === 10);
});

test('other people fill up too: off the street, in line at the pump, and on again', () => {
  const road = (oneway: 0 | 1): Road => ({ id: 1, cls: 'tertiary', name: '', pts: [{ x: -150, z: 0 }, { x: -20, z: 0 }, { x: 150, z: 0 }], nodeIds: [1, 2, 3], width: 8, widthTagged: true, oneway, sidewalk: false, drivable: true });
  for (const [side, oneway] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) {
    const lane = { x: 10, z: side * 14, yaw: Math.PI / 2 }, wall = (p: P2) => Math.abs(p.x - 10) > 4 || Math.abs(p.z - side * 11.5) > 1.9; // the island
    const routes = pumpRoutes(new RoadGraph([road(oneway)]), [lane], wall);
    assert.equal(routes.length, 1, `side ${side}, oneway ${oneway}`);
    const r = routes[0], at = r.track.at(r.pump!);
    assert.ok(Math.hypot(at.x - lane.x, at.z - lane.z) < 0.4);
    const world = new DynamicWorld(), t = new TrafficManager(routes, world, seededRandom(5 + side));
    t.focus = { x: 0, z: 0 };
    t.populate();
    const served = new Set<string>(), seen = new Set<string>();
    let line = 0;
    for (let k = 0; k < 30 * 240; k++) {
      world.movers = [...t.vehicles];
      t.update(1 / 30);
      const vs = t.vehicles;
      for (const v of vs) {
        seen.add(v.id);
        if (v.stop?.parked) served.add(v.id);
      }
      line = Math.max(line, vs.filter((v) => v.queueing).length);
      assert.ok(vs.filter((v) => v.stop).length <= CONFIG.fuel.line);
      if (k % 10 === 0) for (const a of vs) for (const b of vs) if (a.order < b.order) assert.ok(!obbOverlap(a.body(-0.1), b.body(-0.1)), `no bumping in the line: ${k} ${[a, b].map((v) => `${v.key} s${v.s.toFixed(1)} v${v.v.toFixed(1)} ${v.stop?.parked}`)} pump ${r.pump!.toFixed(0)} leave ${r.leave!.toFixed(0)} of ${r.track.length}`);
    }
    assert.ok(served.size >= 6 && line >= 2, `${served.size} served, ${line} in line, ${seen.size} seen`);
  }
});

test('after three horns drivers go round what is in the way, off the pavement and past oncoming traffic', () => {
  const track = PathTrack.fromPolyline([{ x: 0, z: -40 }, { x: 0, z: 160 }]);
  const route = { track, weight: 1, speed: 9 };
  const run = (key: string, setup: (w: DynamicWorld, car: TrafficVehicle) => void, honks: number, seconds = 60, each?: (car: TrafficVehicle, w: DynamicWorld) => void) => {
    const w = new DynamicWorld(), car = new TrafficVehicle(key, VEHICLE_DEFS[key], route, seededRandom(3));
    w.movers = [car];
    car.shake(); // one who looks out
    setup(w, car);
    let widest = 0, back = 0, best = 0;
    for (let k = 0; k < 30 * seconds; k++) {
      if (car.blockedFor > 1) car.honks = honks;
      else if (car.blockedFor === 0) car.honks = 0;
      const was = car.s;
      car.update(1 / 30, w);
      each?.(car, w);
      best = Math.max(best, car.s);
      back = Math.max(back, best - car.s);
      if (Math.abs(car.axle.x) > Math.abs(widest)) widest = car.axle.x;
      assert.ok(Math.abs(car.s - was) < 0.6, 'no jumps');
      for (const m of w.movers) if (m !== car) assert.ok(!obbOverlap(car.body(), m.body()), `${key} touches at ${k}`);
      for (const q of w.people) assert.ok(!circleVsObb(q.x, q.z, q.r, car.body()), `${key} runs over somebody at ${k}`);
    }
    return { s: car.s, x: car.axle.x, widest, back };
  };
  const someone = (w: DynamicWorld) => { w.people = [(w.self = { x: 0, z: 0, r: 0.35 })]; }; // the attendant
  for (const key of ['mpv', 'scooter', 'bajaj', 'truck', 'busHino']) {
    assert.ok(run(key, someone, 2).s < 40, `${key}: two horns, still waiting`);
    const r = run(key, someone, 3);
    assert.ok(r.s > 80 && Math.abs(r.x) < 0.05, `${key}: past and back in its lane (${JSON.stringify(r)})`);
  }
  // A car left across the lane, and nobody to be hit on the way round.
  const left = (w: DynamicWorld) => {
    const wreck = new TrafficVehicle('scooter', VEHICLE_DEFS.scooter, route, seededRandom(4));
    wreck.axle = { x: 0.4, z: 0, h: 1.2 };
    w.movers.push(wreck);
  };
  assert.ok(run('scooter', left, 3).s > 80);
  // Walls on both sides: no way past, so it waits.
  assert.ok(run('mpv', (w) => { someone(w); w.solid = (x, _z, r) => Math.abs(x) + r > 1.2; }, 3).s < 40);
  // Somebody steps in front halfway round: it stops for them too.
  let stepped = false;
  run('mpv', someone, 3, 40, (car, w) => {
    if (!stepped && Math.abs(car.axle.x) > 0.8) { stepped = true; w.people.push({ x: car.axle.x, z: car.axle.z + 5, r: 0.35 }); }
  });
  assert.ok(stepped);
  // Oncoming traffic goes first.
  const other: Mover[] = [];
  run('mpv', (w) => {
    someone(w);
    const o = new TrafficVehicle('scooter', VEHICLE_DEFS.scooter, { track: PathTrack.fromPolyline([{ x: -2.6, z: 160 }, { x: -2.6, z: -40 }]), weight: 1, speed: 8 }, seededRandom(9));
    w.movers.push(o);
    other.push(o);
  }, 3, 60, (_c, w) => (other[0] as TrafficVehicle).update(1 / 30, w));
  assert.ok(EN[FED_UP[0]] && FED_UP.every((l) => l in EN));
});

test('roadside pumps: all over the five cities, by roads and in alleys, with nothing standing on them', () => {
  assert.ok(MINI_FUEL.length >= 200);
  const km = (a: readonly number[], b: readonly number[]) => Math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * 110.69), in_ = new Map<CityId, number>();
  MINI_FUEL.forEach((m, at) => {
    const d = Math.min(...MINI_FUEL.filter((o) => o !== m).map((o) => km(m, o)));
    assert.ok(d > 0.75 && d < 6, `${m}: the next one is ${d.toFixed(1)} km away`);
    assert.ok(FUEL_STATIONS.every((f) => km(f, m) > 0.29), `${m}: beside a real station`);
    const c = cityAt(m[0], m[1])!;
    in_.set(c, (in_.get(c) ?? 0) + 1);
    const [i, j] = [Math.floor(m[1] / BLOCK.deg), Math.floor(m[0] / BLOCK.deg)];
    assert.ok(buildable(m[0], m[1]));
    if (at % 5) return;
    for (const turn of [0, 1.1]) {
      const wf = new WorldFrame(new Projection((j + 0.5) * BLOCK.deg, (i + 0.5) * BLOCK.deg), new RigidFrame(3, -7, Math.cos(turn), Math.sin(turn)));
      const bare: MapData = { roads: [], buildings: [], areas: [], waterways: [], pois: [], radius: 200 };
      const map = settle(bare, bare, wf, () => true, wf.toLot({ x: 0, z: 0 }), 90), l = map.plots!.filter((p) => p.mini && km([wf.geo(p.mini).lat, wf.geo(p.mini).lon], m) < 0.002);
      assert.equal(l.length, 1);
      const ring = miniRing(l[0].mini!);
      for (const b of map.buildings) assert.ok(!polygonsOverlap(ring, b.ring));
      for (const p of map.plots!) for (const q of [...p.props, ...p.rocks]) assert.ok(!pointInPolygon(q, ring));
      for (const r of map.roads) for (const q of r.pts) assert.ok(!pointInPolygon(q, ring) && Number.isFinite(q.x));
    }
  });
  for (const c of Object.keys(CITIES) as CityId[]) assert.ok(in_.get(c)! >= 15, c);
});

test('roadside pumps stand clear of what the map has: houses, water, streets', async () => {
  for (const m of MINI_FUEL.filter((_, i) => i % 23 === 0)) {
    const wf = new WorldFrame(new Projection(m[0], m[1]), new RigidFrame(0, 0, 1, 0)), at = { lat: m[0], lon: m[1] };
    const real = addBridges(addLandmarks(parseOsm(await packs[cityAt(m[0], m[1])!].around(at, 250), wf.proj, 250), wf, () => true), wf, () => true);
    const map = settle(real, real, wf, () => true, { x: 0, z: 0 }, 130), mini = map.plots!.find((p) => p.mini && Math.hypot(p.mini.x, p.mini.z) < 3)?.mini;
    assert.ok(mini, `${m} is built`);
    const ring = miniRing(mini);
    for (const b of map.buildings) assert.ok(!polygonsOverlap(ring, b.ring) && !pointInPolygon(ring[0], b.ring), `${m}: house`);
    for (const a of map.areas) if (a.kind === 'water' || a.kind === 'parking') assert.ok(!polygonsOverlap(ring, a.ring) && !pointInPolygon(ring[0], a.ring), `${m}: ${a.kind}`);
    for (const r of map.roads) for (let i = 1; i < r.pts.length; i++) for (const q of ring) assert.ok(closestOnSegment(q.x, q.z, r.pts[i - 1].x, r.pts[i - 1].z, r.pts[i].x, r.pts[i].z).d > r.width / 2, `${m}: street`);
    assert.ok(Math.min(...real.roads.filter((r) => r.drivable).flatMap((r) => r.pts.slice(1).map((q, i) => closestOnSegment(mini.x, mini.z, r.pts[i].x, r.pts[i].z, q.x, q.z).d - r.width / 2))) < 8, `${m}: by a street`);
  }
});

test('distance to the chosen spot: along the streets, by car only the way they run', async () => {
  // A block of 100 x 60 m, one side of it one-way (from node 2 to node 1).
  const road = (id: number, ids: number[], pts: P2[], oneway: 0 | 1 | -1 = 0, cls: Road['cls'] = 'residential'): Road => ({ id, cls, name: '', pts, nodeIds: ids, width: 5, widthTagged: true, oneway, sidewalk: false, drivable: cls !== 'path' });
  const [a, b, c, d] = [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 60 }, { x: 0, z: 60 }];
  const roads = [road(1, [2, 1], [b, a], 1), road(2, [2, 3], [b, c]), road(3, [3, 4], [c, d]), road(4, [4, 1], [d, a])];
  const way = new Way(async () => roads, () => {}, async () => readNet({ ids: [1, 1, 1, 1], steps: [] })), map = { roads } as unknown as MapData;
  await way.to({ x: 90, z: 0 });
  const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 0.5, `${x} for ${y}`);
  near(way.far({ x: 10, z: 0 }, [map]), 80);
  near(way.far({ x: 10, z: 0 }, [map], true), 10 + 60 + 100 + 60 + 10);
  await way.to({ x: 10, z: 0 });
  near(way.far({ x: 90, z: 0 }, [map], true), 80);
  // Over the main streets of the city, where neither end is on the map of the other.
  const net = readNet(JSON.parse(readFileSync('public/streets.json', 'utf8')) as { ids: number[]; steps: number[] });
  const from = { lat: -6.1764, lon: 106.8229 }, to = { lat: -6.2444, lon: 106.7981 }, proj = new Projection(from.lat, from.lon);
  const by = async (g: { lat: number; lon: number }, r: number) => parseOsm(await packs[cityAt(g.lat, g.lon)!].around(g, r), proj, 20000);
  const long = new Way(async () => (await by(to, 900)).roads, () => {}, async () => net);
  await long.to(proj.toLocal(to.lat, to.lon));
  const maps = [await by(from, 400)], foot = long.far({ x: 0, z: 0 }, maps), car = long.far({ x: 0, z: 0 }, maps, true);
  // 8.0 km as the crow flies; a route planner says 8.9 km by car.
  assert.ok(foot > 8300 && foot < 9200 && car >= foot && car > 8500 && car < 9800, `${foot} ${car}`);
});

test('a cab takes the shortest way by car, keeps left and pulls up at the spot', async () => {
  const net = readNet(JSON.parse(readFileSync('public/streets.json', 'utf8')) as { ids: number[]; steps: number[] });
  let far = 0;
  for (const [k, w] of worlds.entries()) {
    if (k % 2) continue;
    const l = SPOTS[k], proj = new Projection(l.lat, l.lon), map = parseOsm(await packs[l.city].around(l, 1500), proj, 1500);
    for (const pin of [{ x: 420, z: 300 }, { x: -500, z: -250 }, { x: 60, z: -700 }]) {
      const way = new Way(async () => map.roads, () => {}, async () => net);
      await way.to(pin);
      const street = map.roads.filter((r) => r.drivable && r.pts.length > 2).sort((a, b) => Math.hypot(a.pts[1].x, a.pts[1].z) - Math.hypot(b.pts[1].x, b.pts[1].z))[0];
      const [a, b] = street.oneway < 0 ? [street.pts[1], street.pts[0]] : [street.pts[0], street.pts[1]], from = { ...a, h: Math.atan2(b.x - a.x, b.z - a.z) };
      const got = way.path(from, from.h, [map]);
      if (!got) continue; // no street for cars leads there
      far++;
      if (!got.there) { // round by streets beyond this map
        const legs = got.legs[got.legs.length - 1].pts, last = legs[legs.length - 1];
        assert.ok(Math.hypot(last.x, last.z) > 1300, `${w.location.id}: breaks off`);
        continue;
      }
      const long = got.legs.reduce((s, g) => s + polylineLength(g.pts), 0), least = way.far(from, [map], true);
      assert.ok(long < least + 700 && long > least * 0.8 - 60, `${w.location.id}: ${long} for ${least}`);
      // Every leg along its street, the way it runs.
      for (const g of got.legs) for (let i = 1; i < g.pts.length; i++) {
        const mid = { x: (g.pts[i].x + g.pts[i - 1].x) / 2, z: (g.pts[i].z + g.pts[i - 1].z) / 2 };
        const bits = g.road.pts.slice(1).map((q, j) => ({ q: g.road.pts[j], r: q, d: closestOnSegment(mid.x, mid.z, g.road.pts[j].x, g.road.pts[j].z, q.x, q.z).d })).sort((x, y) => x.d - y.d);
        if (bits[0].d > 0.5) continue; // the bit between an alley's end and the street
        const run = (g.pts[i].x - g.pts[i - 1].x) * (bits[0].r.x - bits[0].q.x) + (g.pts[i].z - g.pts[i - 1].z) * (bits[0].r.z - bits[0].q.z);
        if (g.road.oneway) assert.ok(run * g.road.oneway > 0, 'against a one-way street');
      }
      const r = cabRoute(from, got, true, () => true)!, end = got.legs[got.legs.length - 1].pts, spot = end[end.length - 1], at = r.route.track.at(r.stop!);
      assert.ok(Math.hypot(at.x - spot.x, at.z - spot.z) < 6, `stops ${Math.hypot(at.x - spot.x, at.z - spot.z)} m off`);
      // The driver brings somebody all the way there.
      const world = new DynamicWorld(), traffic = new TrafficManager([], world), stops = new CabStops(world, () => null!), cabs = new CabRide(world, traffic, { vehicles: [], take() {}, onRank: () => false } as unknown as StreetCars, { unattended: [], wayOf: () => null, take() {} } as unknown as AreaParking, stops);
      const cab = new ParkedVehicle('bajaj', VEHICLE_DEFS.bajaj);
      cab.axle = { ...from };
      cabs.board(cab);
      let how: string | null = null, t = 0;
      for (; t < 900 && !how; t += 1 / 20) {
        how = cabs.update(1 / 20, pin, [map], (p) => way.path(p, p.h, [map]));
        traffic.update(1 / 20);
      }
      const stood = traffic.vehicles[0].position;
      assert.ok(how === 'there' && Math.hypot(stood.x - spot.x, stood.z - spot.z) < 9, `${w.location.id}: ${how} after ${t.toFixed(0)} s, ${Math.hypot(stood.x - spot.x, stood.z - spot.z).toFixed(1)} m off`);
    }
  }
  assert.ok(far >= worlds.length, `${far} ways`);
});

test('people on foot wave a cab down, ride in it and go on on foot elsewhere', () => {
  const world = new DynamicWorld(), rnd = seededRandom(5);
  const track = PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 900 }], 0.5), route = { track, weight: 1, speed: 9 };
  const lot = worlds[0].lot, side = [{ x: 4.5, z: 0 }, { x: 4.5, z: 900 }];
  const people = new PedestrianManager([side.map((p) => ({ x: p.x, z: p.z + 200 }))], lot, new CollisionWorld(), world, rnd);
  people.populate();
  people.walkers = people.walkers.filter((w) => !w.vendor && !w.rest).slice(0, 6);
  people.walkers.forEach((w, i) => { w.jogger = i % 2 === 0; w.cabIn = 0; });
  const traffic = new TrafficManager([], world, rnd), stops = new CabStops(world, () => people, rnd);
  const rode = new Set<object>(), out = new Map<object, number>();
  for (let t = 0; t < 900 && out.size < 3; t += 1 / 20) {
    if (traffic.vehicles.length < 2 && t % 20 < 0.05) traffic.vehicles.push(new TrafficVehicle(rnd() < 0.5 ? 'bajaj' : 'taxi', VEHICLE_DEFS[rnd() < 0.5 ? 'bajaj' : 'taxi'], route, rnd));
    world.movers = [...traffic.vehicles];
    world.people = people.obstacles({ x: 500, z: 0 });
    traffic.update(1 / 20);
    stops.update(1 / 20, traffic.vehicles);
    people.update(1 / 20, { x: 0, z: 400 });
    for (const w of people.walkers) {
      if (w.cab === 'in') rode.add(w);
      else if (rode.has(w) && !out.has(w) && Math.abs(w.x) < 100) out.set(w, w.z);
      if (w.cab === 'in') assert.ok(!world.people.includes(w) || w.speed === 0);
    }
  }
  assert.ok(rode.size >= 2 && out.size >= 2, `${rode.size} rode, ${out.size} got out`);
  for (const w of people.walkers) if (out.has(w) && w.cab === null) assert.ok(w.visible && w.sitAt === null);
});

test('water: waist-deep on foot, never for wheels', () => {
  const world = new CollisionWorld();
  world.addWater([{ x: -30, z: 10 }, { x: 30, z: 10 }, { x: 30, z: 20 }, { x: -30, z: 20 }]);
  assert.equal(world.depthAt(0, 0), 0);
  assert.ok(Math.abs(world.depthAt(0, 15) - 1.3) < 0.01 && Math.abs(world.footAt(0, 15) + 1.3) < 0.02, 'three quarters of the attendant');
  assert.ok(world.drowns(0, 15) > 0 && !(world.drowns(0, 5) > 0));
  for (const key of ['mpv', 'scooter']) {
    const m = new ParkedVehicle(key, VEHICLE_DEFS[key]), ride = new BikeRide();
    ride.mount(m);
    for (let k = 0; k < 300; k++) ride.update(1 / 30, 1, 0, world, [m], [], []);
    const front = m.axle.z + m.frontLen;
    assert.ok(front > 3 && m.axle.z < 10.5, `${key} stops at the bank: ${front.toFixed(1)}`);
  }
});

test('small bridges: over long waters, about every 500 m, from dry bank to dry bank', () => {
  assert.ok(BRIDGE_LIST.length > 500);
  const slim: P2[] = [{ x: 0, z: 0 }, { x: 600, z: 0 }, { x: 600, z: 14 }, { x: 0, z: 14 }];
  assert.ok(middleLine(slim) && !middleLine([{ x: 0, z: 0 }, { x: 200, z: 0 }, { x: 200, z: 150 }, { x: 0, z: 150 }]), 'a river, and a pond');
  for (const g of BRIDGE_LIST) {
    assert.equal(g.length, 8);
    // A river may be the border of the city: then one bank is in it.
    assert.ok([[0, 0], [0.002, 0], [-0.002, 0], [0, 0.002], [0, -0.002]].some(([y, x]) => cityAt(g[2] + y, g[3] + x)), `${g}`);
    const span = Math.hypot((g[2] - g[4]) * 110574, (g[3] - g[5]) * 110660);
    assert.ok(span > 1 && span < 80, `${span}`);
  }
  // On the map of the tile it is in, and walked over.
  const g = BRIDGE_LIST[10], wf = new WorldFrame(new Projection(g[2], g[3]), new RigidFrame(0, 0, 1, 0));
  const map = addBridges({ roads: [], buildings: [], areas: [], waterways: [], pois: [], radius: 200 }, wf, (p) => Math.hypot(p.x, p.z) < 60);
  assert.ok(map.bridges!.length >= 1 && map.roads.length === map.bridges!.length && map.roads.every((r) => r.cls === 'path'));
});

test('a cart that is run into: broken at once, its seller runs away and nobody can hit it again', () => {
  const people = new PedestrianManager([[{ x: 100, z: 0 }, { x: 100, z: 160 }]], worlds[0].lot, new CollisionWorld(), new DynamicWorld(), seededRandom(4));
  people.populate();
  const w = people.vendors[0];
  assert.ok(w, 'a vendor walks there');
  const bodies = people.cartBodies().length, at = { x: w.x, z: w.z };
  let said = '';
  people.onShout = (p) => { said = p.vendor!.shout; };
  people.breakCart(w, { x: w.x - 3, z: w.z });
  assert.ok(w.vendor!.broken && CART_BROKEN.includes(said) && said in EN);
  assert.equal(people.cartBodies().length, bodies - 1);
  for (let k = 0; k < 60; k++) people.update(1 / 30, { x: 0, z: 500 });
  if (w.vendor?.broken) assert.ok(Math.hypot(w.x - at.x, w.z - at.z) > 5, 'well away after two seconds');
});

test('traffic runs into the attendant when it sees them too late, and does not push on', () => {
  const track = PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 200 }]);
  /** A car whose driver is, or is not, one of those who look out too late. */
  const car = (late: boolean) => {
    for (;;) {
      const v = new TrafficVehicle('mpv', VEHICLE_DEFS.mpv, { track, weight: 1, speed: 8 }, seededRandom(3));
      if ((v.order % CONFIG.knock.late === 0) === late) return v;
    }
  };
  for (const late of [false, true]) {
    // On foot, standing in the lane.
    const v = car(late), w = new DynamicWorld(), me = { x: 0, z: 60, r: CONFIG.player.radius };
    w.movers = [v];
    w.people = [me];
    w.self = me;
    let speed = 0;
    for (let k = 0; k < 600; k++) {
      v.update(1 / 60, w);
      if (circleVsObb(me.x, me.z, me.r, v.body())) { speed = v.v; break; }
    }
    assert.equal(speed > CONFIG.knock.speed, late, `on foot, late ${late}: ${speed.toFixed(1)} m/s`);

    // In a car standing across the lane.
    const o = car(late), mine = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv), ride = new BikeRide(), road = new DynamicWorld();
    mine.axle = { x: -1.3, z: 60, h: Math.PI / 2 };
    ride.mount(mine);
    road.movers = [o, mine];
    road.guest = mine;
    let crashes = 0;
    for (let k = 0; k < 1200; k++) {
      o.update(1 / 60, road);
      ride.update(1 / 60, 0, 0, new CollisionWorld(), road.movers, [], []);
      if (ride.crash) { crashes++; assert.ok(ride.crash.ran && ride.crash.other === o); }
    }
    assert.equal(crashes, late ? 1 : 0, `driving, late ${late}`);
    assert.deepEqual([mine.hits, o.hits], late ? [1, 1] : [0, 0]);
    assert.ok(Math.hypot(mine.axle.x + 1.3, mine.axle.z - 60) < 3, 'not shoved down the road');
  }
});

test('others never keep each other standing for long: round them, or on through', () => {
  const track = PathTrack.fromPolyline([{ x: 0, z: -40 }, { x: 0, z: 160 }]), route = { track, weight: 1, speed: 8 };
  const run = (setup: (w: DynamicWorld) => void, seconds = 40) => {
    const w = new DynamicWorld(), car = new TrafficVehicle('mpv', VEHICLE_DEFS.mpv, route, seededRandom(3));
    w.movers = [car];
    car.shake(); // one who looks out
    setup(w);
    let through = false;
    for (let k = 0; k < 30 * seconds; k++) {
      for (const m of w.movers) if (m instanceof TrafficVehicle) m.update(1 / 30, w);
      through ||= car.ghostly;
    }
    return { s: car.s, through };
  };
  const parked = (w: DynamicWorld) => { const m = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv); m.axle = { x: 0, z: 0, h: 0 }; w.movers.push(m); };
  const walls = (w: DynamicWorld) => { w.solid = (x, _z, r) => Math.abs(x) + r > 1.2; };
  const round = run(parked);
  assert.ok(round.s > 100 && !round.through, 'room beside it: round, no horn needed');
  const on = run((w) => { parked(w); walls(w); });
  assert.ok(on.s > 100 && on.through, 'no room: through');
  assert.ok(run((w) => { w.people = [{ x: 0, z: 0, r: 0.35 }]; walls(w); }).s > 100, 'somebody standing there');
  const cart = {};
  assert.ok(run((w) => { w.people = [-0.42, 0.42].map((z) => ({ x: 0, z, r: 0.48, by: cart })); walls(w); }).s > 100, 'a cart');
  // A ring of vehicles, each waiting for the next.
  const w = new DynamicWorld(), ways = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, z]) => PathTrack.fromPolyline([{ x: -x * 40 + z * 1.4, z: -z * 40 - x * 1.4 }, { x: x * 60 + z * 1.4, z: z * 60 - x * 1.4 }]));
  w.movers = ways.map((t, i) => new TrafficVehicle('mpv', VEHICLE_DEFS.mpv, { track: t, weight: 1, speed: 6 }, seededRandom(i)));
  w.solid = () => true;
  for (const m of w.movers as TrafficVehicle[]) { m.s = 34; m.axle = m.pose(34); m.v = 0; }
  for (let k = 0; k < 30 * 60; k++) for (const m of w.movers as TrafficVehicle[]) m.update(1 / 30, w);
  for (const m of w.movers as TrafficVehicle[]) assert.ok(m.s > 80, `out of the crossing: ${m.s.toFixed(1)}`);
  // The attendant is never driven through.
  assert.ok(run((w) => { w.people = [(w.self = { x: 0, z: 0, r: 0.35 })]; walls(w); }).s < 40);
  // Parked at the kerb with somebody waiting right behind: it may go.
  const out = new TrafficVehicle('mpv', VEHICLE_DEFS.mpv, route, seededRandom(1)), back = new TrafficVehicle('mpv', VEHICLE_DEFS.mpv, route, seededRandom(2)), r = new DynamicWorld();
  out.s = 60; out.axle = out.pose(60); back.s = 54; back.axle = back.pose(54); back.v = 0;
  r.movers = [out, back];
  assert.ok(out.canPullOut(r));
  back.v = 5;
  assert.ok(!out.canPullOut(r));
});

test('cigarettes: sixteen in a pack, four presses each, one press at a time', () => {
  const s = new Smokes();
  assert.equal(s.puff(), null);
  assert.equal(SHOP_GOODS.filter((g) => g.smokes).length, 4);
  s.sticks += basketPacks(SHOP_GOODS.map((g) => (g.smokes ? 1 : 2))) * CONFIG.smoke.sticks;
  assert.equal(s.sticks, 64);
  s.reset(16);
  let presses = 0;
  while (s.sticks) {
    const p = s.puff()!;
    presses++;
    assert.equal(p.lit, presses % 4 === 1);
    assert.equal(p.done, presses % 4 === 0);
    assert.equal(s.puff(), null, 'still busy with this one');
    s.update(CONFIG.smoke.seconds + 0.01);
  }
  assert.equal(presses, 64);
  s.reset(NaN, 9);
  assert.deepEqual([s.sticks, s.puffs], [0, 0]);
});

test('the line at a pump lets the attendant in, for a while', () => {
  const track = PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 200 }]);
  const drive = (guest: boolean) => {
    const v = new TrafficVehicle('mpv', VEHICLE_DEFS.mpv, { track, weight: 1, speed: 6, pump: 120, leave: 40 }, seededRandom(3)), w = new DynamicWorld();
    const me = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv);
    v.s = 60;
    me.axle = { x: 3.1, z: 74, h: -0.5 };
    w.movers = [v, me];
    w.guest = guest ? me : null;
    me.v = 0.5;
    for (let k = 0; k < 120; k++) v.update(1 / 30, w);
    return v.s;
  };
  assert.ok(drive(true) < 72, 'stands back');
  const v = new TrafficVehicle('mpv', VEHICLE_DEFS.mpv, { track, weight: 1, speed: 6, pump: 120, leave: 40 }, seededRandom(3));
  v.s = 60;
  assert.ok(v.queueing && !v.canBreakTie);
});

test('frames keep an even beat, and a device that falls behind gets less to do', () => {
  const beat = (hz: number, limit: number, half = false) => {
    const p = new FramePace(), at: number[] = [];
    p.limit = limit;
    p.half = half;
    for (let k = 0; k < hz * 4; k++) if (p.due((k * 1000) / hz)) at.push((k * 1000) / hz);
    const late = at.filter((t) => t > 2000), gaps = late.slice(1).map((t, i) => t - late[i]);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.01, `${hz} Hz: even`);
    return Math.round(1000 / gaps[0]);
  };
  assert.deepEqual([60, 90, 120, 144].map((hz) => beat(hz, 60)), [60, 45, 60, 48]);
  assert.deepEqual([60, 90, 120].map((hz) => beat(hz, 60, true)), [30, 30, 30]);
  assert.equal(beat(120, Infinity), 120);
  // Every single frame late: still known as late.
  const late = new FramePace();
  late.limit = 60;
  for (let k = 0; k < 200; k++) late.due(k * 33.4);
  assert.ok(Math.abs(late.goal - 1000 / 60) < 0.1);
  const run = (r: Relief, sec: number, dt: number, busy: number, goal: () => number) => { for (let t = 0; t < sec; t += dt) r.step(dt, busy, goal()); };
  // The processor is behind: 30 frames, all pixels stay. The graphics chip is: fewer pixels first.
  const slow = new Relief(true), goal = (r: Relief) => () => (r.half ? 1000 / 30 : 1000 / 60);
  run(slow, 4, 0.03, 25, goal(slow));
  assert.ok(slow.half && slow.scale === 1);
  const weak = new Relief(true);
  run(weak, 4, 0.03, 6, goal(weak));
  assert.ok(!weak.half && weak.scale < 1);
  run(weak, 60, 0.06, 6, goal(weak));
  assert.ok(weak.half && weak.scale === 0.5 && weak.reach === 0.6, 'everything it can give');
  run(weak, 400, 1 / 60, 6, () => 1000 / 60);
  assert.ok(!weak.half && weak.scale === 1 && weak.reach === 1, 'and back');
  // Measured at 30, where a phone's processor runs slower: 60 is tried again, and less often each time it fails.
  const hitch = new Relief(true);
  run(hitch, 4, 0.03, 25, goal(hitch));
  assert.ok(hitch.half);
  for (let t = 0; t < 20; t += goal(hitch)() / 1000) hitch.step(goal(hitch)() / 1000, hitch.half ? 18 : 12, goal(hitch)());
  assert.ok(!hitch.half, 'one bad start does not keep it at 30');
  const never = new Relief(true);
  let tries = 0;
  for (let t = 0, was = false; t < 600; t += 1 / 30) {
    never.step(1 / 30, 18, goal(never)());
    if (was && !never.half) tries++;
    was = never.half;
  }
  assert.ok(never.half && tries >= 2 && tries <= 6, `${tries} tries in ten minutes`);
  const computer = new Relief(false);
  run(computer, 60, 0.06, 40, goal(computer));
  assert.ok(!computer.half, 'only phones and tablets');
});

test('petrol: used by the metre, the engine dies when it is gone, a pump fills it, a reload keeps it', () => {
  const world = new CollisionWorld(), pumps = [{ x: 3.4, z: 0 }];
  for (const [key, range] of [['mpv', 6000], ['scooter', 5000]] as const) {
    const m = new ParkedVehicle(key, VEHICLE_DEFS[key]), ride = new BikeRide();
    assert.equal(m.fuel, 1, 'a full tank to begin with');
    ride.mount(m);
    let far = 0, t = 0;
    for (; m.fuel > 0 && t < 2000; t += 1 / 30) {
      const z = m.axle.z;
      ride.update(1 / 30, 1, 0, world, [m], [], []);
      far += m.axle.z - z;
    }
    assert.ok(far > range * 0.6 && far <= range, `${key}: ${far.toFixed(0)} m`);
    assert.ok(m.v > 5);
    for (t = 0; t < 30; t += 1 / 30) ride.update(1 / 30, 1, 0, world, [m], [], []);
    assert.equal(m.v, 0, 'rolls to a stop with the pedal down');
    for (t = 0; t < 3; t += 1 / 30) ride.update(1 / 30, -1, 0, world, [m], [], []);
    assert.equal(m.v, 0, 'no reverse either');
    assert.ok(!ride.atPump(pumps), 'no pump near');
    m.axle = { x: 0, z: 0, h: 0 };
    m.v = 2;
    assert.ok(!ride.atPump(pumps), 'not while rolling');
    m.v = 0;
    assert.ok(ride.atPump(pumps));
    for (t = 0; ride.refuel(0.1); t += 0.1) assert.ok(t < 9);
    assert.ok(m.fuel === 1 && t > 6);
    m.fuel = 0.42;
    const again = new ParkedVehicle(key, VEHICLE_DEFS[key]);
    new BikeRide().bringBack(again, JSON.parse(JSON.stringify(ride.save()))[0]);
    assert.equal(again.fuel, 0.42);
  }
  const bicycle = new ParkedVehicle('miami', VEHICLE_DEFS.miami), ride = new BikeRide();
  bicycle.fuel = 0;
  ride.mount(bicycle);
  for (let t = 0; t < 5; t += 1 / 30) ride.update(1 / 30, 1, 0, world, [bicycle], [], []);
  assert.ok(bicycle.v > 3, 'a bicycle needs none');
});

test('people in the way of a vehicle bearing down on them are out of it before it gets there', () => {
  const collision = new CollisionWorld(), world = new DynamicWorld();
  for (const [v, side] of [[2, 0], [2, 0.7], [8, 0.3], [12, -0.9], [18, 0], [18, 0.6]]) {
    const car = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv), p = new Person();
    world.movers = [car];
    car.v = v;
    Object.assign(p, { x: side, z: 45 });
    let warned = 0, dt = 1 / 60;
    for (let t = 0; car.position.z < 60 && t < 40; t += dt) {
      car.axle.z += v * dt;
      const gap = p.z - p.r - (car.position.z + car.def.length / 2);
      scare(p, pathOf(car)!, collision, world, () => 0.5);
      if (p.scare && !warned) warned = gap;
      p.startled = Math.max(0, p.startled - dt);
      flee(p, dt, collision, world);
      assert.ok(!circleVsObb(p.x, p.z, p.r * 0.9, car.body()), `${v} m/s: hit`);
    }
    assert.ok(warned > 0.3 && warned < 1 + v * 0.85, `${v} m/s: jumped at ${warned.toFixed(1)} m`);
    if (v === 2) assert.ok(warned < 1.8, 'not from far off at walking pace');
  }
  // Standing beside its path, or it standing still: nothing to jump from.
  const car = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv), p = new Person();
  assert.equal(pathOf(car), null);
  car.v = 8;
  Object.assign(p, { x: 3, z: 6 });
  scare(p, pathOf(car)!, collision, world, () => 0.5);
  assert.ok(!p.scare && !p.startled);
});

test('every damaged model keeps its shape: nothing torn, nothing longer than before', () => {
  for (const [key, d] of Object.entries(VEHICLE_DEFS)) {
    if (d.type === 'motorcycle') continue;
    const whole = d.trike ? bajajModel(d) : carModel(d, FLEET_SHAPES[d.model]);
    const open = d.trike ? bajajModel(d, true) : carModel(d, FLEET_SHAPES[d.model], true);
    assert.ok(open.lid && !whole.lid && open.engine, key);
    for (const [f, r] of [[1, 0], [0, 1], [2, 2]]) {
      const bent = dentedParts(open, d, f, r);
      let moved = 0; // on a flatbed the rear is all trim
      for (const part of ['paint', 'trim', 'lamp', 'tail'] as const) {
        const p = bent[part].getAttribute('position'), was = open[part].getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          assert.ok([p.getX(i), p.getY(i), p.getZ(i)].every(Number.isFinite), key);
          if (i >= was.count) continue; // added where faces were cut smaller
          const o = Math.hypot(p.getX(i) - was.getX(i), p.getY(i) - was.getY(i), p.getZ(i) - was.getZ(i));
          assert.ok(o < 0.62, `${key} ${part}: ${o.toFixed(2)} m`);
          moved = Math.max(moved, o);
          if (Math.abs(was.getZ(i)) < 0.1) assert.ok(o < 1e-6, 'the cabin stays');
        }
      }
      assert.ok(moved > 0.08, `${key}: a dent to be seen (${moved.toFixed(2)})`);
    }
  }
});

test('standing stalls mix the walking vendors\' trades, all with something to eat', () => {
  assert.ok(STALL_TYPES.length >= 20 && STALL_TYPES.every((t) => VENDOR_TYPES.includes(t) && t.menu));
  for (const seed of [1, 7, 99]) {
    const deal = stallTrades(seededRandom(seed));
    const got = Array.from({ length: STALL_TYPES.length }, () => deal().id);
    assert.equal(new Set(got).size, got.length);
  }
});

test('weather: asked at the start and after every 30 minutes of play, sooner after a failure', async () => {
  const at = Date.parse('2026-12-27T10:00:00Z');
  const step = (datetime: string, weather_desc: string, tcc = 40) => ({ datetime, weather_desc, tcc, t: 27.4 });
  const now = (words: string) => parseWeather({ lokasi: { desa: 'Bangka' }, data: [{ cuaca: [[step('2026-12-27T06:00:00Z', 'Cerah'), step('2026-12-27T09:00:00Z', words)], [step('2026-12-27T12:00:00Z', 'Kabut')]] }] }, at);
  assert.deepEqual(['Cerah', 'Cerah Berawan', 'Berawan', 'Hujan Petir', 'Udara Kabur'].map((w) => now(w).icon), ['sun', 'part', 'cloud', 'storm', 'fog']);
  assert.ok(now('Cerah').rain === 0 && now('Hujan Ringan').rain < now('Hujan Sedang').rain && now('Hujan Sedang').rain < now('Hujan Lebat').rain);
  assert.ok(now('Hujan Lebat').cover >= 0.85 && now('Cerah').temp === 27 && now('Cerah').place === 'Bangka');
  assert.throws(() => parseWeather({ error: true }, at));
  assert.throws(() => parseWeather({ data: [{ cuaca: [[step('2026-12-26T09:00:00Z', 'Cerah')]] }] }, at), 'an old forecast is not the weather now');
  let asked = 0, shown = 0, fail = false;
  const settle = () => new Promise((r) => setTimeout(r));
  const w = new WeatherWatch(async () => { asked++; if (fail) throw new Error('offline (test)'); return now('Berawan'); }, () => shown++);
  await w.check();
  for (let t = 0; t < WEATHER_EVERY - 1; t++) w.update(1);
  assert.equal(asked, 1);
  fail = true;
  w.update(1);
  await settle();
  assert.deepEqual([asked, shown], [2, 1]);
  fail = false;
  for (let t = 0; t < WEATHER_RETRY; t++) w.update(1);
  await settle();
  assert.deepEqual([asked, shown], [3, 2]);
  // An answer for a place already left is dropped.
  const late = w.check();
  w.forget();
  await late;
  assert.equal(shown, 2);
});

test('every location has its kelurahan in GeoConfig, for the weather', () => {
  assert.equal(new Set(KELURAHAN.map((k) => k[0])).size, KELURAHAN.length, 'a kelurahan is listed twice');
  for (const l of LOCATIONS) {
    const help = `${l.id}: add its kelurahan to KELURAHAN in src/geo/GeoConfig.ts (RULE.md, section 3)`;
    const near = KELURAHAN.filter((k) => Math.hypot(k[2] - l.lat, k[3] - l.lon) * 110.6 < 4.1);
    const parts = l.address.split(',').map((part) => part.trim());
    assert.ok(near.some((k) => parts.includes(k[1])), `${help}; the one in its address is missing`);
    assert.ok(near.some((k) => k[0] === kelurahanAt(l)), help);
    assert.ok(near.length >= 5, `${help}; only ${near.length} within 4 km`);
  }
});

test('holidays: Natal and Imlek last 5 days, Kemerdekaan 2, Idul Fitri 14, from the first day off', () => {
  const list = parseHolidays({ data: [
    ['2026-01-01', 'Tahun Baru 2026 Masehi'],
    ['2026-02-16', 'Tahun Baru Imlek 2577 Kongzili'], ['2026-02-17', 'Tahun Baru Imlek 2577 Kongzili'],
    ...[20, 21, 22, 23, 24].map((d) => [`2026-03-${d}`, 'Hari Raya Idul Fitri 1447 Hijriyah']),
    ['2026-05-27', 'Hari Raya Idul Adha 1447 Hijriyah'], ['2026-06-16', 'Tahun Baru Islam 1448 Hijriyah'],
    ['2026-08-17', 'Hari Kemerdekaan Republik Indonesia'],
    ['2026-12-24', 'Hari Raya Natal'], ['2026-12-25', 'Hari Raya Natal'], ['besok', 'Hari Raya Natal'],
  ].map(([date, name]) => ({ date, name })) });
  const days = (kind: string) => Array.from({ length: 365 }, (_, i) => new Date(2026, 0, 1 + i, 23, 59)).filter((d) => holidayOn(list, d) === kind).map((d) => `${d.getMonth() + 1}/${d.getDate()}`);
  assert.deepEqual(days('imlek'), ['2/16', '2/17', '2/18', '2/19', '2/20']);
  assert.deepEqual(days('merdeka'), ['8/17', '8/18']);
  assert.deepEqual(days('tahunbaru'), ['1/1'], 'not the Islamic or the Chinese one');
  assert.deepEqual(days('natal'), ['12/24', '12/25', '12/26', '12/27', '12/28']);
  const fitri = days('lebaran');
  assert.deepEqual([fitri.length, fitri[0], fitri[13]], [14, '3/20', '4/2']);
  assert.equal(holidayOn(list, new Date(2026, 11, 24, 0, 0)), 'natal', 'from midnight by the clock of the device');
  // Imlek and Idul Fitri a day apart, as in 2029: the later one takes over.
  const close = [{ date: '2029-02-13', name: 'Tahun Baru Imlek' }, { date: '2029-02-14', name: 'Idul Fitri' }];
  assert.deepEqual([13, 14, 27, 28].map((d) => holidayOn(close, new Date(2029, 1, d))), ['imlek', 'lebaran', 'lebaran', null]);
  assert.throws(() => parseHolidays({ success: false }));
});

test('convenience stores have a mark on the maps, supermarkets only when one of the chains; clothes and shoe shops and barbers too, beauty salons not', () => {
  const shop = (id: number, tags: Record<string, string>) => ({ type: 'node' as const, id, lat: -6.2 + id * 0.0005, lon: 106.8, tags });
  const map = parseOsm({ elements: [
    shop(1, { shop: 'convenience', name: 'Indomaret' }), shop(2, { shop: 'supermarket', name: 'Alfamidi' }),
    shop(3, { shop: 'supermarket', name: 'Super Indo' }), shop(4, { shop: 'clothes', name: 'Toko Baju' }),
    shop(5, { shop: 'shoes', name: 'Toko Sepatu' }), shop(6, { shop: 'bakery', name: 'Toko Roti' }),
    shop(7, { shop: 'hairdresser', name: 'Kodam Barbershop' }), shop(8, { shop: 'hairdresser' }), shop(9, { shop: 'hairdresser', name: 'Iwan Salon' }), shop(10, { shop: 'beauty', name: 'Blink' }),
  ] }, new Projection(-6.2, 106.8));
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((id) => map.pois.find((p) => p.id === id)?.mark), ['store', 'store', undefined, 'clothes', 'shoes', undefined, 'barber', 'barber', undefined, undefined]);
});

test('a basket holds several goods, and the total is the sum of them', () => {
  const basket = SHOP_GOODS.map(() => 0), at = (name: string) => SHOP_GOODS.findIndex((g) => g.name === name);
  assert.equal(basketTotal(basket), 0);
  basket[at('Bengbang')] = 2;
  basket[at('Kopi Kapal Epi seduh')] = 1;
  assert.deepEqual([basketCount(basket), basketTotal(basket)], [3, 10000]);
});

test('minimarkets sell at their front, and street cars mind only the counters', () => {
  const near = (tags: Record<string, string>) => {
    const d = 0.00005, box = [[-6.2, 106.8], [-6.2, 106.8 + 2 * d], [-6.2 + 2 * d, 106.8 + 2 * d], [-6.2 + 2 * d, 106.8], [-6.2, 106.8]].map(([lat, lon]) => ({ lat, lon }));
    const road = [{ lat: -6.2 - d, lon: 106.799 }, { lat: -6.2 - d, lon: 106.801 }];
    const map = parseOsm({ elements: [
      { type: 'way', id: 1, geometry: box, nodes: [1, 2, 3, 4, 1], tags: { building: 'yes', ...tags } },
      { type: 'way', id: 2, geometry: road, nodes: [5, 6], tags: { highway: 'residential' } },
    ] }, new Projection(-6.2, 106.8));
    const world = new CollisionWorld(), b = map.buildings[0], c = b.ring[0];
    drawn('store', (out) => buildBuilding(b, new StreetIndex(map), out as never, world, -1, () => {}));
    return [world.shopNear(c.x, c.z, 30)?.store, world.shopNear(c.x, c.z, 30, true)?.store];
  };
  for (const name of ['Indomaret', 'Alfamart', 'Lawson']) assert.deepEqual(near({ shop: 'convenience', name }), [true, undefined], name);
  assert.notEqual(near({ shop: 'bakery', name: 'Holland Bakery' })[0], true);
});

test('filling up is priced by the number of wheels', () => {
  const price = (k: string) => fuelPrice(VEHICLE_DEFS[k]);
  assert.deepEqual(['scooter', 'bajaj', 'mpv', 'taxi', 'angkot', 'canter74', 'truck', 'busHino'].map(price), [10000, 11000, 15000, 15000, 15000, 25000, 25000, 25000]);
});

test('every text a player reads has an English version', () => {
  const missing = new Set<string>();
  const need = (s: string) => s in EN || missing.add(s);
  for (const v of VENDOR_TYPES) [v.label, ...v.shouts, ...(v.menu ? [v.menu.name] : [])].forEach(need);
  [...FREE_PARKED, ...FREE_LEAVING, ...Object.values(FIRST).flat(), ...Object.values(AGAIN).flat()].forEach(need);
  SHOP_GOODS.forEach((g) => need(g.name));
  LOCATIONS.forEach((l) => need(l.label));
  Object.values(CITIES).forEach((c) => need(c.name));

  // Texts handed to t() in the code, also where it picks one of several.
  for (const f of readdirSync('src', { recursive: true }) as string[]) {
    if (!f.endsWith('.ts') || f.startsWith('i18n')) continue;
    for (const [, inside] of readFileSync(`src/${f}`, 'utf8').matchAll(/(?<![\w.])(?:t|tr)\(((?:[^()']|'[^']*'|\([^()]*\))*)\)/g)) {
      for (const [, s] of inside.replace(/=== '[^']*'/g, '').matchAll(/'([^']*[A-Za-z]{2}[^']*)'/g)) need(s);
    }
  }

  // The page itself: everything between two tags, and what screen readers say.
  const same = new Set(['Volume', 'Target', 'Total', 'Shift', 'Mouse', 'Scroll', 'Esc', 'Enter', 'ID', 'EN', 'BMKG', 'Tanggal Merah API', '(ODbL).', 'Dua Ribu Bang:', 'Open World Parking Master', 'Bahasa / Language', 'Bahasa Indonesia', 'English']);
  const html = readFileSync('index.html', 'utf8').split('<body>')[1].replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>/g, '');
  const texts = [...html.replace(/<[^>]*>/g, '\n\n').split('\n\n'), ...[...html.matchAll(/(?:aria-label|placeholder)="([^"]*)"/g)].map((m) => m[1])];
  for (const raw of texts) {
    const s = raw.replace(/&amp;/g, '&').replace(/&minus;/g, '−').replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]{2}/.test(s) && !/OpenStreetMap|^Rp /.test(s) && !same.has(s)) need(s);
  }
  assert.deepEqual([...missing], []);

  // Whatever the code fills in must be there in both languages.
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [id, en] of Object.entries(EN)) assert.equal(holes(en), holes(id), id);
});

test('of the public transport only taxis ever park', () => {
  const free = (k: string) => !VEHICLE_DEFS[k].trafficOnly;
  for (const k of ['taxi', 'taxiWhite', 'taxiBlack']) {
    assert.ok(free(k) && !VEHICLE_DEFS[k].noStop && VEHICLE_DEFS[k].fee > 0 && VEHICLE_DEFS[k].patience > 0, k);
    for (const w of worlds) assert.ok(w.lot.bays.some((b) => roomFor(VEHICLE_DEFS[k], b)), `${k} has a bay at ${w.location.id}`);
  }
  for (const k of ['angkot', 'jeklungko', 'bajaj']) assert.ok(!free(k) && VEHICLE_DEFS[k].noStop && VEHICLE_DEFS[k].weight > 0, k);
});

test('house wall marks stay apart from other walls and survive half floats', () => {
  for (let id = 0; id < 7; id++) {
    for (const below of [0, 0.01, 1.1, 3.4, 14.99, 40]) {
      const m = DataUtils.fromHalfFloat(DataUtils.toHalfFloat(houseMark(id, below)));
      assert.ok(m > 1.5, 'read as a house');
      assert.equal(Math.floor(m / 16), id + 1, 'keeps its shift');
      assert.ok(Math.abs((m % 16) - 0.5 - Math.min(15, below)) < 0.07, 'keeps its distance from the roof');
    }
  }
});

test('hospitals: RSUD or government is public, others private, clinics neither; the largest building leads', () => {
  assert.equal(hospitalOf({ amenity: 'hospital', name: 'RSUD Contoh' }), 'public');
  assert.equal(hospitalOf({ building: 'hospital', name: 'Rumah Sakit Umum Daerah Contoh' }), 'public');
  assert.equal(hospitalOf({ amenity: 'hospital', name: 'RS Contoh', 'operator:type': 'government' }), 'public');
  assert.equal(hospitalOf({ amenity: 'hospital', name: 'RS Contoh' }), 'private');
  assert.equal(hospitalOf({ amenity: 'clinic', name: 'Puskesmas Contoh', 'operator:type': 'government' }), undefined);

  const box = (id: number, lat: number, lon: number, size: number, tags: Record<string, string>) => ({
    type: 'way', id, tags,
    geometry: [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]].map(([a, b]) => ({ lat: lat + a * size, lon: lon + b * size })),
  });
  const map = parseOsm({ elements: [
    box(1, -6.2, 106.8, 0.002, { amenity: 'hospital', name: 'RSUD Contoh' }),
    box(2, -6.1998, 106.8002, 0.0003, { building: 'yes' }),
    box(3, -6.1993, 106.8007, 0.0006, { building: 'yes' }),
    box(4, -6.205, 106.8, 0.0003, { building: 'yes', amenity: 'clinic' }),
  ] } as never, new Projection(-6.2, 106.8), 1000);
  const by = (id: number) => map.buildings.find((b) => b.id === id)!;
  assert.equal(by(2).hospital, 'public');
  assert.equal(by(3).hospital, 'public');
  assert.deepEqual([!!by(2).lead, !!by(3).lead], [false, true]);
  assert.equal(by(4).hospital, undefined);
});

test('public buildings: kinds from the map tags, grounds and points pass theirs on, in streamed tiles too', () => {
  assert.equal(facilityOf({ amenity: 'police' }), 'police');
  assert.equal(facilityOf({ building: 'fire_station' }), 'fire');
  assert.equal(facilityOf({ amenity: 'place_of_worship', religion: 'christian' }), 'church');
  assert.equal(facilityOf({ amenity: 'place_of_worship', religion: 'buddhist' }), 'temple');
  assert.equal(facilityOf({ building: 'school' }), 'school');
  assert.equal(facilityOf({ shop: 'mall' }), 'mall');
  assert.equal(facilityOf({ building: 'yes', amenity: 'restaurant' }), 'restaurant');
  assert.equal(facilityOf({ amenity: 'marketplace' }), 'market');
  assert.equal(facilityOf({ building: 'parking' }), 'parking');
  assert.equal(facilityOf({ building: 'house' }), undefined);

  // A tile two over from the start, more than 500 m out.
  const frame = new WorldFrame(new Projection(-6.2, 106.8), { ox: 0, oz: 0, ux: 1, uz: 0, apply: (p: P2) => p } as never);
  const t = { i: 2, j: 0 }, c = frame.centre(t);
  assert.ok(2 * TILE.size - TILE.size / 2 > 500);
  const box = (id: number, dLat: number, dLon: number, size: number, tags: Record<string, string>) => ({
    type: 'way', id, tags,
    geometry: [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]].map(([a, b]) => ({ lat: c.lat + dLat + a * size, lon: c.lon + dLon + b * size })),
  });
  const map = buildTileMap({ elements: [
    box(1, 0, 0, 0.0008, { amenity: 'school', name: 'SMP Negeri 1' }),
    box(2, 0.0001, 0.0001, 0.0002, { building: 'yes' }),
    box(3, 0.00035, 0.0001, 0.0003, { building: 'yes' }),
    box(4, -0.0008, 0, 0.0003, { building: 'yes' }),
    { type: 'node', id: 5, lat: c.lat - 0.00065, lon: c.lon + 0.00015, tags: { amenity: 'police', name: 'Polsek' } },
    box(6, -0.0008, -0.0008, 0.0003, { building: 'mosque' }),
  ] } as never, t, frame, { buildings: new Set(), areas: new Set(), pois: new Set() });
  const by = (id: number) => map.buildings.find((b) => b.id === id)!;
  assert.deepEqual([by(2).facility, by(3).facility, by(4).facility], ['school', 'school', 'police']);
  assert.deepEqual([!!by(2).lead, !!by(3).lead, !!by(4).lead], [false, true, true]);
  for (const id of [2, 3, 4, 6]) assert.ok(designOf(by(id), false), `building ${id} has its own design`);
  assert.equal(designOf({ ...by(3), facility: 'restaurant' }, true), null); // a chain keeps its shop front
});

test('every sign fits on its sheet and none overlap', () => {
  const all = Object.entries(SIGNS);
  for (const [k, [x, y, w, h]] of all) {
    assert.ok(x >= 0 && x + w <= PLACE_SHEET[0] && y + h <= PLACE_SHEET[1], k);
    for (const [q, [a, b, c, d]] of all) assert.ok(k === q || x + w <= a || a + c <= x || y + h <= b || b + d <= y, `${k} over ${q}`);
  }
});

test('work in steps gives the same cart lines, and stops when its time is up', () => {
  const col = new CollisionWorld();
  col.addPost(0, 20, 0.2);
  const raw = [{ x: 0, z: 0 }, { x: 0, z: 60 }];
  const steps = cartPlan(raw, col, () => false);
  let n = 0, r = steps.next();
  for (; !r.done; r = steps.next()) n++;
  assert.ok(n > 3);
  assert.deepEqual(r.value, cartLines(raw, col, () => false));
  assert.equal(advance(cartPlan(raw, col, () => false), 0), false);
});

test('a borrowed car never enters walls or other vehicles, and its driver door is on the right', () => {
  const world = new CollisionWorld();
  world.addRect(-20, 30, 20, 31, 4);
  const car = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv);
  const other = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv);
  other.axle = { x: 1.2, z: 15, h: 0 };
  const ride = new BikeRide();
  ride.mount(car);
  for (let t = 0; t < 10; t += 1 / 60) {
    ride.update(1 / 60, 1, 0, world, [car, other], [], []);
    assert.ok(!obbOverlap(car.body(-0.12), other.body(-0.12)), 'inside the other car');
    for (const c of corners(car.body(-0.2))) assert.ok(c.z < 30, 'inside the wall');
  }
  assert.ok(car.axle.z > 8, 'drove up to the car in the way');
  car.axle = { x: 0, z: 0, h: 0 };
  // Heading +z, the right-hand side is -x.
  assert.ok(ride.stepOff(car, world, [car]).x < 0);
  // At full speed and with long frames not through a fence either, nor into a shop by its open door.
  world.addRect(-20, -40.1, 20, -40, 1.5);
  world.addMart({ door: { ...shopDoor({ x: 41, z: 0 }, { x: 39, z: 0 }, { nx: 0, nz: -1 }, 0, 3), open: 1 }, front: { x: 40, z: -1 }, room: [{ x: 36, z: 0 }, { x: 44, z: 0 }, { x: 44, z: 8 }, { x: 36, z: 8 }] } as Mart);
  for (const dt of [1 / 60, 0.1, 0.25]) for (const [x, z, h, end] of [[0, -20, Math.PI, -40], [40, -14, 0, 0]]) {
    car.axle = { x, z, h };
    car.v = 18;
    ride.update(dt, 1, 0, world, [car], [], []);
    for (let t = 0; t < 4; t += dt) { ride.update(dt, 1, 0, world, [car], [], []); for (const c of corners(car.body(-0.2))) assert.ok(h ? c.z > end : c.z < end, `${c.z} past ${end} with frames of ${dt} s`); }
  }
  // Hemmed in on both sides it is got out of where there is room, never through the wall.
  world.addRect(69, -5, 69.1, 5, 3);
  world.addRect(71, -5, 71.1, 5, 3);
  car.axle = { x: 70, z: 0, h: 0 };
  const out = ride.stepOff(car, world, [car]);
  assert.ok(!world.blocked(out.x, out.z, 0.3) && !world.entered(car.body(), out));
});

test('every line on the street is recorded in the voices that say it', () => {
  const index = JSON.parse(readFileSync('public/voice/index.json', 'utf8'));
  const lines = voiceLines();
  for (const lang of ['id', 'en']) for (const v of VOICES) {
    const size = readFileSync(`public/voice/${lang}-${v}.mp3`).length;
    for (const l of lines[v]) {
      assert.ok(l in EN, `no English: ${l}`);
      const clip = index[lang][v][l];
      assert.ok(clip, `not recorded (run scripts/make-voices.py): ${lang} ${v}: ${l}`);
      assert.ok(clip[1] > 1000 && clip[2] > 0.3 && clip[2] < 8 && clip[0] + clip[1] <= size, `${lang} ${v}: ${l}`);
    }
  }
  assert.deepEqual(['boy', 'girl', 'grandpa', 'grandma', 'grandmaHijab', 'sweater', 'ojek', 'woman'].map(voiceOfModel), ['boy', 'girl', 'grandpa', 'grandma', 'grandma', 'woman', 'man', 'woman']);
  assert.deepEqual(CAST.filter((m) => !BY_MODEL[m]), [], 'models without a voice (src/audio/Voices.ts)');
});

test('cars left beside the streets stand clear of roads, walls, parking areas and each other', () => {
  for (const w of worlds) {
    const col = new CollisionWorld();
    for (const b of w.map.buildings) col.addPolygon(b.ring, b.height);
    const index = new StreetIndex(w.map);
    const ground = { map: w.map, index, walkways: [], routes: w.routes, stalls: [], closedStalls: [], fuel: [] };
    const inLot = (p: { x: number; z: number }) => Math.abs(p.x) < w.lot.width / 2 && p.z > -w.lot.depth && p.z < w.lot.roadZ;
    const dyn = new DynamicWorld();
    const cars = new StreetCars(col, dyn, () => ground, inLot);
    cars.update(0.1, { x: 0, z: 0 });
    const along = cars.vehicles.filter((v) => !cars.byPlace(v) && !cars.onRank(v));
    // Around Monas there are only avenues: everything stands by the buildings.
    const small = w.map.roads.some((r) => ['residential', 'living', 'tertiary'].includes(r.cls) && r.pts.some((p) => Math.hypot(p.x, p.z) < 100));
    assert.ok(along.length >= (small ? 5 : 0), `${w.location.id}: ${along.length} cars`);
    // Around the start in Kemayoran there are only homes and offices, no place people drive to.
    const built = w.map.buildings.filter((b) => b.ring.some((p) => Math.hypot(p.x, p.z) < 110)).length;
    assert.ok(cars.vehicles.length - along.length >= (built > 5 && w.location.id !== 'jiexpo' ? 3 : 0), `${w.location.id}: ${cars.vehicles.length - along.length} by the places`);
    assert.ok(cars.vehicles.length >= (w.location.id === 'jiexpo' ? 1 : 8), `${w.location.id}: ${cars.vehicles.length} in all`);
    for (const v of cars.vehicles) {
      assert.ok(cars.byPlace(v) || cars.onRank(v) || (v.def.type !== 'motorcycle' && !v.def.driver && !v.def.heavy), v.def.label);
      assert.ok(cars.onRank(v) ? ['taxi', 'bajaj'].includes(v.def.livery!) : !['angkot', 'jeklungko'].includes(v.def.livery ?? '') && (v.def.livery !== 'taxi' || cars.byPlace(v)), v.def.label);
      for (const p of corners(v.body())) {
        assert.ok(!col.blocked(p.x, p.z, 0.3) && !inLot(p), 'in a wall or the lot');
        assert.ok(!index.nearestRoad(p.x, p.z, 0.1), 'on the road');
        assert.ok(!w.map.areas.some((a) => a.kind === 'parking' && pointInPolygon(p, a.ring)), 'in a parking area');
      }
      assert.ok(!cars.vehicles.some((o) => o !== v && obbOverlap(o.body(), v.body())));
    }
    // Left far behind they are let go, but never one the attendant has taken.
    const [kept] = cars.vehicles;
    kept.borrowed = true;
    cars.update(1, { x: 5000, z: 5000 });
    assert.ok(cars.vehicles.includes(kept) && cars.vehicles.every((v) => v === kept || Math.hypot(v.axle.x - 5000, v.axle.z - 5000) < 200));
  }
});

test('every kind but angkot can stand by a place, taxis, buses and patrols included', () => {
  const all = Object.values(PLACE_KEYS).flat();
  const left = Object.keys(VEHICLE_DEFS).filter((k) => !all.includes(k)).sort();
  assert.deepEqual(left, ['angkot', 'jeklungko']);
  // Open ground around a school: over time each one turns up.
  const col = new CollisionWorld(), dyn = new DynamicWorld();
  const ring = [{ x: -20, z: 20 }, { x: 20, z: 20 }, { x: 20, z: 40 }, { x: -20, z: 40 }];
  col.addPolygon(ring, 8);
  const school = { ...worlds[0].map.buildings[0], ring, facility: 'school' as const, open: undefined };
  const road = { ...worlds[0].map.roads[0], cls: 'residential' as const, drivable: true, width: 6, pts: [{ x: -300, z: 0 }, { x: 300, z: 0 }] };
  const map = { ...worlds[0].map, buildings: [school], roads: [road], areas: [], clear: [] };
  const ground = { map, index: new StreetIndex(map), walkways: [], routes: [], stalls: [], closedStalls: [], fuel: [] };
  const cars = new StreetCars(col, dyn, () => ground, () => false, seededRandom(5));
  const seen = new Set<string>();
  for (let i = 0; i < 600 && seen.size < all.length; i++) {
    cars.reset();
    dyn.movers = [];
    cars.update(0.1, { x: 0, z: 0 });
    for (const v of cars.vehicles) if (cars.byPlace(v)) seen.add(v.key);
  }
  assert.deepEqual(all.filter((k) => !seen.has(k)), []);
});

test('a reload keeps the vehicle being driven, and one left standing', () => {
  const before = new BikeRide();
  const left = new ParkedVehicle('busHino', VEHICLE_DEFS.busHino), mine = new ParkedVehicle('nmax', VEHICLE_DEFS.nmax);
  before.mount(left);
  left.axle = { x: 40, z: 5, h: 1 };
  before.dismount();
  before.mount(mine);
  mine.axle = { x: 90, z: -7, h: 2 };
  const saved = JSON.parse(JSON.stringify(before.save()));
  const after = new BikeRide();
  for (const s of saved) after.bringBack(new ParkedVehicle(s.key, VEHICLE_DEFS[s.key]), s);
  const got = after.bike!;
  assert.deepEqual([got.key, got.color, got.plate, got.skin, got.axle, got.ridden], ['nmax', mine.color, mine.plate, mine.skin, mine.axle, true]);
  assert.equal(after.loans.size, 2);
  assert.ok(!after.atHome);
  for (let t = 0; t < 60; t++) after.updateLoans(1, () => true);
  assert.deepEqual([...after.loans.keys()], [got], 'never the one being driven');
  after.dismount();
  for (let t = 0; t < 60; t++) after.updateLoans(1, () => false);
  assert.equal(after.loans.size, 1, 'not in plain sight');
});

/** The map around every open start place, whole. */
const wide = LOCATIONS.map((l) => ({ l, map: parseOsm(wideMaps.get(l.id)!, new Projection(l.lat, l.lon), WIDE), wf: new WorldFrame(new Projection(l.lat, l.lon), new RigidFrame(0, 0, 1, 0)) }))
  .map((w) => ({ ...w, map: addLandmarks(w.map, w.wf, (p) => Math.hypot(p.x, p.z) < 1100) }));

test('open start places: the lot is by an official parking area and takes no building away', () => {
  for (const l of LOCATIONS) {
    const proj = new Projection(l.lat, l.lon);
    const raw = parseOsm(starts.get(l.id)!, proj);
    const site = findSite(raw, CONFIG.lot.sizes, l.street, l.beside)!;
    assert.equal(moveToSite(raw, site).buildings.length, raw.buildings.length, `${l.id}: a building was taken away`);
    const at = { x: site.frame.ox + site.frame.uz * 13, z: site.frame.oz - site.frame.ux * 13 };
    const gap = Math.min(...raw.areas.filter((a) => a.kind === 'parking' && !a.closed).map((a) => (pointInPolygon(at, a.ring) ? 0 : Math.min(...a.ring.map((p, i) => {
      const q = a.ring[(i + 1) % a.ring.length];
      return closestOnSegment(at.x, at.z, p.x, p.z, q.x, q.z).d;
    })))));
    assert.ok(gap < 45, `${l.id}: ${gap.toFixed(0)} m from the nearest public parking area`);
  }
});

test('a famous place has an official P only where public parking is mapped by it', () => {
  const square = (x: number, z: number, r: number) => [{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }];
  const road = { id: 1, name: '', cls: 'residential' as const, width: 6, oneway: 0 as const, drivable: true, pts: [{ x: -200, z: 60 }, { x: 200, z: 60 }], nodes: [1, 2] };
  const make = (closed?: true) => ({
    ...wide[0].map, roads: [road] as never, buildings: [], pois: [], waterways: [], clear: [square(0, 0, 30)], clearOf: ['monas'], landmarks: [{ id: 'monas', x: 0, z: 0, reach: 45 }],
    areas: [{ id: 5, kind: 'parking' as const, ring: square(80, 0, 15), ...(closed ? { closed } : {}) }],
  }) as unknown as typeof wide[0]['map'];
  assert.deepEqual(famousSpots([make()]).map((s) => [s.landmark, s.mapped]), [['monas', true]]);
  assert.deepEqual(famousSpots([make(true)]).map((s) => [s.landmark, s.mapped]), [['monas', false]]);
});

test('the horn: people start and clear the way, carts too, and those behind a wall do not hear it', () => {
  const way = Array.from({ length: 81 }, (_, i) => ({ x: 0, z: i - 40 }));
  const lot = worlds[0].lot;
  const setup = (walls = false) => {
    const col = new CollisionWorld(), dyn = new DynamicWorld();
    if (walls) col.addPolygon([{ x: 96, z: 3 }, { x: 104, z: 3 }, { x: 104, z: 4 }, { x: 96, z: 4 }], 5);
    const car = new ParkedVehicle('suv', VEHICLE_DEFS.suv, seededRandom(1));
    car.axle = { x: 100, z: 0, h: 0 };
    dyn.movers = [car];
    const people = new PedestrianManager([way.map((p) => ({ x: p.x + 100, z: p.z }))], lot, col, dyn, seededRandom(4));
    people.populate();
    return { people, car, half: car.def.width / 2 };
  };
  const run = (s: ReturnType<typeof setup>, seconds: number, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) { s.people.update(1 / 60, { x: 130, z: 0 }); each(); }
  };

  // Walkers straight ahead: startled at once, clear of the car's width within two seconds.
  const a = setup();
  const w = a.people.walkers.filter((p) => !p.vendor).slice(0, 3);
  a.people.walkers = w;
  w.forEach((p, i) => Object.assign(p, { x: 100 + (i - 1) * 0.3, z: 7 + i * 2, rest: null, sitAt: null, restIn: 1e9 }));
  a.people.honked(laneOf(a.car));
  assert.ok(w.every((p) => p.startled > 0.2 && p.scare), 'all start');
  let fastest = 0;
  run(a, 2, () => { fastest = Math.max(fastest, ...w.map((p) => p.speed)); });
  for (const p of w) assert.ok(Math.abs(p.x - 100) > a.half + 0.4, `still in the way: ${(p.x - 100).toFixed(2)}`);
  assert.ok(fastest > 2.4, 'they run');
  run(a, 6);
  assert.ok(w.every((p) => !p.scare && p.startled === 0), 'and go on with their day');

  // Behind a wall nobody minds.
  const b = setup(true);
  const q = b.people.walkers.find((p) => !p.vendor)!;
  Object.assign(q, { x: 100, z: 8, rest: null, sitAt: null });
  b.people.honked(laneOf(b.car));
  assert.ok(!q.scare && q.startled === 0);

  // A cart being pushed along in front: off to the side, without jumping.
  const c = setup();
  const v = c.people.vendors[0];
  assert.ok(v, 'a vendor');
  c.people.walkers = [v];
  const s = v.vendor!;
  s.route = way.map((p) => ({ x: 100, z: p.z })).flatMap((p, i, all) => (i ? [{ x: 100, z: (all[i - 1].z + p.z) / 2 }, p] : [p]));
  Object.assign(s, { s: 0, turn: null, end: false, hold: 0 });
  while (pointAt(s.route, s.s).z < 6) s.s += STEP;
  v.pause = 0;
  run(c, 0.5);
  c.people.honked(laneOf(c.car));
  assert.ok(v.startled > 0.2);
  let was = { ...s.cart }, far = 0;
  run(c, 6, () => {
    assert.ok(Math.hypot(s.cart.x - was.x, s.cart.z - was.z) < 0.12, 'the cart does not jump');
    was = { ...s.cart };
    far = Math.max(far, Math.abs(s.cart.x - 100));
  });
  assert.ok(far > c.half + 0.5, `the cart moved ${far.toFixed(2)} m aside`);
});

test('public transport also stands in ordinary parking areas, now and then', () => {
  const ring = [{ x: 200, z: 0 }, { x: 260, z: 0 }, { x: 260, z: 40 }, { x: 200, z: 40 }];
  const count = (famous: boolean) => {
    let all = 0, open = 0;
    for (let n = 1; n < 25; n++) {
      const areas = new AreaParking(new CollisionWorld(), new DynamicWorld(), () => false, seededRandom(n), () => famous);
      areas.addAreas('0', [{ id: 1, kind: 'parking', ring }]);
      areas.update(0.1, { x: 230, z: 20 });
      for (const v of areas.vehicles) if (v.def.type !== 'motorcycle') { all++; if (isPublic(v.def)) open++; }
    }
    return open / all;
  };
  const [hub, other] = [count(true), count(false)];
  assert.ok(other > 0.05 && other < 0.3, `${other.toFixed(2)} in an ordinary area`);
  assert.ok(hub > 0.35, `${hub.toFixed(2)} at a famous place`);
});

test('a blue P is a real parking lot only, and the attendant can work at it', () => {
  let all = 0, used = 0;
  const NONE = new Set(['school', 'church', 'temple', 'government', 'police', 'fire']);
  for (const { l, map } of wide) {
    const spots = parkingSpots(map), signs = parkingSigns([map], []);
    const near = (p: { x: number; z: number }, d: number) => signs.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < d);
    for (const s of spots.filter(isOfficial)) assert.ok(near(s, 41), `${l.id}: a lot without its P`);
    // Every P is a mapped public car park or the lot of a place with customers.
    for (const s of signs) {
      const of = spots.find((o) => o.x === s.x && o.z === s.z)!;
      assert.ok(of.mapped ? !of.closed : of.own, `${l.id}: a P without a lot`);
      assert.ok(of.mapped || !NONE.has(of.building?.facility ?? '') && of.building?.use !== 'mosque', `${l.id}: ${of.building?.name}`);
    }
    for (const a of signs) assert.ok(!signs.some((b) => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 24), `${l.id}: signs on top of each other`);
    const own = (test: (b: Building) => boolean) => map.buildings.filter((b) => !b.landmark && !b.open && test(b));
    assert.ok(own((b) => !!b.hotel).length > 0, `${l.id}: no hotel`);
    for (const b of own((x) => !!x.hotel || (!!x.lead && x.facility === 'mall'))) {
      // Unless no street comes near it.
      const at = spots.find((s) => s.building === b);
      if (at) assert.ok(near(at, 41), `${l.id}: ${b.name}`);
    }

    // Room for vehicles at nearly all of them, each bay with a way in that touches nothing.
    const col = new CollisionWorld();
    for (const b of map.buildings) if (!b.open) col.addPolygon(b.ring, b.height);
    const g = { map, index: new StreetIndex(map), walkways: [], routes: [], stalls: [], closedStalls: [], fuel: [] };
    const cars = new StreetCars(col, new DynamicWorld(), () => g, () => false);
    const lots = spots.filter((s) => isOfficial(s) && !s.area);
    let work = 0;
    for (const s of lots) {
      const bays = planBays(s, g, col, (b) => cars.room(g, b));
      if (bays.length) work++;
      for (const b of bays) {
        const def = b.moto ? BIKE : CAR;
        for (const q of b.way.path) {
          assert.ok(clearOf(col, bodyAt(q, def)), `${l.id}: the way in goes through a wall`);
          assert.ok(!bays.some((o) => o !== b && o.moto === b.moto && obbOverlap(bodyAt(q, def), { ...bayBox(o), hw: 0.3, hl: 0.8 })), `${l.id}: the way in crosses a bay`);
        }
        const end = b.way.path[b.way.path.length - 1], mid = bodyAt(end, def);
        assert.ok(Math.hypot(mid.x - b.x, mid.z - b.z) < 0.1 && Math.cos(mid.h - b.h) > 0.99, 'ends in the bay');
      }
    }
    // The others have no room between their walls: their P is taken off the map in play.
    assert.ok(work >= lots.length * 0.5, `${l.id}: ${work} of ${lots.length} lots can be used`);
    all += lots.length;
    used += work;
  }
  assert.ok(used >= all * 0.75, `${used} of ${all} lots can be used`);
});

test('bays are painted along the real lanes of a car park, and vehicles stand between the lines', () => {
  let lots = 0, bays = 0, byLane = 0;
  for (const { l, map } of wide) {
    const col = new CollisionWorld();
    for (const b of map.buildings) if (!b.open) col.addPolygon(b.ring, b.height);
    const g = { map, index: new StreetIndex(map), walkways: [], routes: [], stalls: [], closedStalls: [], fuel: [] };
    const cars = new StreetCars(col, new DynamicWorld(), () => g, () => false);
    for (const a of map.areas.filter((q) => q.kind === 'parking')) {
      const areas = new AreaParking(col, new DynamicWorld(), () => false, seededRandom(3), () => false, { spots: () => [], ground: () => g, room: (q, b, inArea) => cars.room(q, b, inArea) });
      areas.addAreas('0', [a, ...map.areas.filter((q) => q.kind !== 'parking')]);
      areas.update(0.1, centroid(a.ring));
      const d = areas.painted[0];
      if (!d?.grid?.length) continue;
      lots++;
      const green = islands(a.ring, map.areas);
      for (const b of d.grid) {
        bays++;
        const box = { x: b.x, z: b.z, h: b.h, hw: BAY.width / 2 - 0.1, hl: BAY.length / 2 - 0.1 };
        for (const c of corners(box)) {
          assert.ok(pointInPolygon(c, a.ring), `${l.id} ${a.id}: a bay sticks out of the mapped outline`);
          assert.ok((g.index.nearestRoad(c.x, c.z, 0.2)?.edge ?? 1) > 0, `${l.id} ${a.id}: a bay on a lane`);
          assert.ok(!green.some((i) => pointInPolygon(c, i.ring)), `${l.id} ${a.id}: a bay on the grass`);
          assert.ok(!map.clear?.some((r) => pointInPolygon(c, r)), `${l.id} ${a.id}: a bay on a landmark's ground`);
        }
        assert.ok(!d.grid.some((o) => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 6 && obbOverlap(box, { x: o.x, z: o.z, h: o.h, hw: box.hw, hl: box.hl })), `${l.id} ${a.id}: two bays on top of each other`);
        // Open to a lane in front: turned the way it is driven into.
        const front = g.index.nearestRoad(b.x - Math.sin(b.h) * 3.2, b.z - Math.cos(b.h) * 3.2, 1.2, (r) => r.cls === 'service');
        if (front) byLane++;
      }
      // Vehicles use those very bays.
      if (d.bays!.some((b) => d.grid!.includes(b))) assert.ok(d.bays!.every((b) => d.grid!.includes(b)), `${l.id} ${a.id}: a bay in use without lines`);
      else assert.fail(`${l.id} ${a.id}: painted but never used`);
      // And what is drawn stays within the lot.
      const out = { lot: new MeshBatch(), lowPaint: new MeshBatch(), trim: new MeshBatch(), grime: new MeshBatch() };
      paintArea(d, out, () => 0);
      assert.ok(!out.lowPaint.empty && out.lot.empty);
    }
  }
  assert.ok(lots > 20 && bays > 1500, `${bays} bays in ${lots} lots`);
  assert.ok(byLane > bays * 0.3, `${byLane} of ${bays} by a lane`);
});

test('whatever moves stands on top of the ground: streets, lots, lawns, paths and sand', () => {
  const col = new CollisionWorld();
  assert.ok(col.surfaceAt(0, 0) > 0 && col.surfaceAt(0, 0) < 0.02, 'open land');
  col.layer = 3;
  col.addSurfaceLine({ x: 0, z: 0 }, { x: 20, z: 0 }, 3, 0.04);
  col.addSurface([{ x: 30, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 10 }, { x: 30, z: 10 }], 0.12);
  col.addPavement([{ x: 0, z: 2 }, { x: 20, z: 2 }, { x: 20, z: 5 }, { x: 0, z: 5 }], 0.15);
  assert.equal(col.surfaceAt(10, 0), 0.04);
  assert.equal(col.surfaceAt(10, 2.5), 0.15, 'the pavement, not the street under it');
  assert.equal(col.surfaceAt(35, 5), 0.12);
  assert.equal(col.paveAt(35, 5), 0, 'a lawn is no pavement');
  col.drop(3);
  assert.ok(col.surfaceAt(35, 5) < 0.02 && col.surfaceAt(10, 0) < 0.02, 'gone with its part of the map');

  // Every landmark reports the ground it lays: nothing level under 0.2 m is left out.
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    const p = { id, x: 0, z: 0, yaw: 0.4, reach: 100 }, made = new Map<string, MeshBatch>(), told: number[] = [];
    buildLandmarkNow(p, ((key: string) => made.get(key) ?? made.set(key, new MeshBatch()).get(key)!) as never, () => {}, (_r, top) => told.push(top));
    for (const key of ['grass', 'path']) {
      const low = made.get(key)?.takeLow(0.2).raw().pos ?? [];
      for (let i = 1; i < low.length; i += 3) if (low[i] > 0.02) assert.ok(told.some((t) => Math.abs(t - low[i]) < 1e-6), `${id}: ${key} at ${low[i].toFixed(3)} m nobody stands on`);
    }
  }

  // Taking the ground out of a mesh loses and changes nothing.
  const b = new MeshBatch();
  b.box(0, 1, 0, 2, 2, 2, [1, 1, 1]);
  b.polygon([{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 4 }, { x: 0, z: 4 }], 0.05, [1, 1, 1]);
  const all = b.raw().idx.length, low = b.takeLow(0.2);
  assert.equal(low.raw().idx.length, 6);
  assert.equal(b.raw().idx.length + 6, all);
  assert.ok(low.raw().pos.every((v, i) => i % 3 !== 1 || v === 0.05) && Math.max(...b.raw().idx) < b.vertexCount);
});

test('a visit at another P: drives in, waits for the sign, parks, comes back, pays and leaves', () => {
  const { map } = wide[0];
  const col = new CollisionWorld(), dyn = new DynamicWorld();
  for (const b of map.buildings) if (!b.open) col.addPolygon(b.ring, b.height);
  const g = { map, index: new StreetIndex(map), walkways: [], routes: [], stalls: [], closedStalls: [], fuel: [] };
  const cars = new StreetCars(col, dyn, () => g, () => false);
  const spot = parkingSpots(map).filter((s) => s.own).find((s) => planBays(s, g, col, (b) => cars.room(g, b)).length > 4)!;
  const areas = new AreaParking(col, dyn, () => false, seededRandom(4), () => false, { spots: () => [spot], ground: () => g, room: (q, b, inArea) => cars.room(q, b, inArea) });
  // Watching the whole street in front: whatever moves there has to drive.
  dyn.canVanish = (x, z) => Math.hypot(x - spot.x, z - spot.z) > 26;
  const run = (seconds: number, sign: boolean, until = () => false) => {
    for (let t = 0; t < seconds && !until(); t += 1 / 30) {
      dyn.movers = areas.vehicles;
      dyn.people = areas.people;
      areas.update(1 / 30, spot);
      if (sign) for (const c of areas.asking) areas.direct(c);
      for (const c of areas.cars) {
        const n = c.phase;
        const was = seen.get(c) ?? seen.set(c, [n]).get(c)!;
        if (was[was.length - 1] !== n) was.push(n);
      }
    }
  };
  const seen = new Map<(typeof areas.cars)[number], string[]>();
  run(90, false, () => areas.asking.length > 0);
  assert.ok(areas.asking.length > 0, 'somebody waits to be waved in');
  const c = areas.asking[0], post = areas.postAt(spot, 40)!;
  assert.ok(post.incoming > 0 && post.car.total + post.motorcycle.total > 4);
  const p = c.v.position;
  assert.equal(areas.askingNear(p.x, p.z, 3.4), c);
  run(160, true, () => c.phase === 'ready');
  assert.deepEqual(seen.get(c), ['coming', 'asking', 'parking', 'out', 'parked', 'back', 'ready']);
  assert.ok(Math.hypot(c.v.position.x - c.bay.x, c.v.position.z - c.bay.z) < 0.4, 'stands in its bay');
  assert.ok(areas.unpaid.includes(c) && areas.payable(c.v.position.x, c.v.position.z, 3.4) === c && areas.fee(c) >= 1000);
  areas.pay(c);
  assert.ok(!areas.unpaid.includes(c));
  run(90, true, () => !areas.cars.includes(c));
  assert.ok(!areas.cars.includes(c), `drives off (${seen.get(c)!.join(' > ')})`);
  assert.deepEqual(seen.get(c)!.slice(-3), ['aboard', 'leaving', 'going']);
  // No two vehicles in one another at the bays.
  for (const a of areas.vehicles) for (const b of areas.vehicles) if (a !== b && a.parkedLike && b.parkedLike) assert.ok(!obbOverlap(a.body(-0.05), b.body(-0.05)));
});

test('taxis and bajaj wait at famous places, and most public transport passes by them', () => {
  let places = 0, served = 0;
  for (const { map } of wide) {
    const col = new CollisionWorld();
    for (const b of map.buildings) if (!b.open) col.addPolygon(b.ring, b.height);
    const index = new StreetIndex(map);
    const ground = { map, index, walkways: [], routes: [], stalls: [], closedStalls: [], fuel: [] };
    const all = famousSpots([map]);
    assert.deepEqual((map.landmarks ?? []).map((p) => p.id).filter((id) => !all.some((s) => s.landmark === id)), []);
    for (const s of all) {
      const cars = new StreetCars(col, new DynamicWorld(), () => ground, () => false, seededRandom(3), () => all);
      cars.update(0.1, s);
      const rank = cars.vehicles.filter((v) => cars.onRank(v));
      for (const v of cars.vehicles) assert.equal(cars.forHire(v), ['taxi', 'bajaj'].includes(v.def.livery ?? ''), 'every taxi and bajaj takes passengers, nothing else');
      places++;
      if (rank.length) served++;
      else console.log('no room for a rank:', s.landmark);
      for (const v of rank) assert.ok(['taxi', 'bajaj'].includes(v.def.livery!) && !index.nearestRoad(v.position.x, v.position.z, 0.5), s.landmark);
    }
  }
  assert.ok(places >= 6 && served >= places * 0.85, `${served} of ${places}`);

  const w = worlds[0], hub = { x: 0, z: w.lot.roadZ, reach: 30 };
  const share = (hubs: typeof hub[]) => {
    let all = 0, open = 0, lines = 0;
    for (let k = 0; k < 40; k++) {
      const t = new TrafficManager(w.routes, new DynamicWorld(), seededRandom(k + 1));
      t.hubs = hubs;
      t.focus = { x: 0, z: 0 };
      t.populate();
      all += t.vehicles.length;
      // Angkot run their lines everywhere alike: counted apart.
      open += t.vehicles.filter((v) => isPublic(v.def) && !isLine(v.def)).length;
      lines += t.vehicles.filter((v) => isLine(v.def)).length;
    }
    return [open / all, lines / all];
  };
  const [[by, linesBy], [away, linesAway]] = [share([hub]), share([])];
  assert.ok(by > 0.18 && by > away * 1.6 && away > 0.05, `${by.toFixed(2)} by a famous place, ${away.toFixed(2)} elsewhere`);
  assert.ok(linesBy > 0.1 && linesAway > 0.1, `angkot: ${linesBy.toFixed(2)} by a famous place, ${linesAway.toFixed(2)} elsewhere`);
});

test('buildings mapped as a bridge stand over the street, with the street free below', () => {
  const glodok = worlds.find((w) => w.location.id === 'glodok')!;
  const bridge = glodok.map.buildings.find((b) => b.id === 1492705645)!;
  assert.ok(bridge.open && bridge.look?.kind === 'bridge' && bridge.height > 8);
  for (const w of worlds) for (const b of w.map.buildings) assert.ok(b.open || !b.hole, `${w.location.id} ${b.id}`);
});

test('each of the five cities is one file with all its map, a margin past the border included', async () => {
  assert.deepEqual(LOCATIONS.map((l) => l.city).sort(), Object.keys(CITIES).sort(), 'one start place in every city');
  for (const l of LOCATIONS) {
    assert.equal(cityAt(l.lat, l.lon), l.city, l.id);
    const pack = packs[l.city], w = worlds.find((x) => x.location === l)!;
    for (const [i, j] of [[1, 1], [3, 0], [0, -2]]) {
      const t = await pack.tile(w.frame.box({ i, j }));
      assert.ok(t?.whole && t.extract.elements.length > 50, `${l.id}: tile ${i},${j}`);
    }
    assert.equal(await pack.tile({ s: -6.9, n: -6.89, w: 107.6, e: 107.61 }), null, 'Bandung is not in it');
    assert.ok(CITY_DATA[l.city].bytes < 40e6 && readFileSync(`public/city/${l.city}.0.bin`).length <= 25 * 2 ** 20, 'fits the web host');
  }
  // From every stretch of border, what is in view on the other side is in the file as well.
  const wf = worlds[0].frame;
  for (const [id, { border }] of Object.entries(CITY_DATA)) for (const steps of border) {
    let a = 0, b = 0;
    for (let i = 0; i < steps.length; i += 2) {
      [a, b] = [a + steps[i], b + steps[i + 1]];
      if (i % 40) continue;
      const p = wf.proj.toLocal(a / 1e6, b / 1e6), n = GEO.reach + 60;
      const sw = wf.proj.toGeo({ x: p.x - n, z: p.z + n }), ne = wf.proj.toGeo({ x: p.x + n, z: p.z - n });
      assert.ok((await packs[id as CityId].tile({ s: sw.lat, w: sw.lon, n: ne.lat, e: ne.lon }))?.whole, `${id} at ${a},${b}`);
    }
  }
});

test('a tile from the city file holds whole buildings and streets that meet', async () => {
  const w = worlds[0], { extract } = (await packs[w.location.city].tile(w.frame.box({ i: 2, j: 1 })))!;
  assert.equal(new Set(extract.elements.map((e) => e.type + e.id)).size, extract.elements.length, 'nothing twice');
  const streets = extract.elements.filter((e) => e.tags?.highway && e.type === 'way');
  assert.ok(streets.length > 10 && streets.every((e) => e.nodes!.length === e.geometry!.length));
  const seen = new Map<number, string>();
  for (const e of streets) e.nodes!.forEach((n, i) => {
    const at = `${e.geometry![i]!.lat},${e.geometry![i]!.lon}`;
    assert.equal(seen.get(n) ?? at, at, 'a junction is in one place');
    seen.set(n, at);
  });
  assert.ok(extract.elements.filter((e) => e.tags?.building && e.type === 'way').every((e) => e.geometry!.length > 3));
});

test('a closed city border stops a car, also one already standing across it, which may back out', () => {
  for (const nose of [0, 1.5]) {
    const world = new CollisionWorld(), m = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv), ride = new BikeRide();
    const line = nose ? m.frontLen - nose : 30;
    world.barred = (_, z) => z > line;
    ride.mount(m);
    for (let t = 0; t < 8; t += 1 / 30) ride.update(1 / 30, 1, 0, world, [m], [], []);
    assert.ok(m.axle.z + m.frontLen <= line + nose + 0.05, `nose ${nose}: ${m.axle.z}`);
    if (!nose) assert.ok(m.axle.z > 20, 'up to the line');
    const z = m.axle.z;
    for (let t = 0; t < 4; t += 1 / 30) ride.update(1 / 30, -1, 0, world, [m], [], []);
    assert.ok(m.axle.z < z - 2, 'backs away');
  }
});

test('a neighbouring city is fetched on the way, and its border only stops the attendant until then', () => {
  // West of x = 0 one city, east of it another.
  const b = new CityBorder((p) => (p.x < 0 ? 'jakpus' : p.x < 500 ? 'jaktim' : null), 'jakpus');
  const c = new CollisionWorld();
  c.barred = b.bars;
  const step = (x: number, to: number) => { const p = { x: to, z: 0 }; c.ashore({ x, z: 0 }, p, 0.35); return p.x; };
  assert.equal(b.update({ x: -90, z: 0 }), false);
  assert.equal(b.near, null, 'far from it nothing is fetched');
  b.update({ x: -90, z: 0 }, { x: 18, z: 0 });
  assert.equal(b.near, 'jaktim', 'at the wheel in time');
  b.update({ x: -50, z: 0 });
  assert.equal(b.near, 'jaktim');
  assert.ok(step(-0.5, 0.2) < 0, 'not here yet: at most along it');
  b.enter('jaktim');
  b.update({ x: -5, z: 0 });
  assert.equal(b.near, null);
  assert.equal(step(-0.5, 0.2), 0.2, 'straight across');
  assert.equal(b.update({ x: 0.2, z: 0 }), true);
  assert.equal(b.current, 'jaktim');
  b.update({ x: 80, z: 0 });
  assert.ok(!b.bars(-3, 0), 'and back again at any time');
  assert.equal(b.update({ x: -2, z: 0 }), true);
  assert.ok(!b.bars(600, 0), 'out of Jakarta there is no border');
});

test('a shift with a timer keeps the attendant within its circle, on foot and at the wheel; casual play does not', () => {
  const b = new CityBorder((p) => (p.x < 320 ? 'jakpus' : 'jaktim'), 'jakpus'), c = new CollisionWorld();
  c.barred = b.bars;
  const step = (x: number, to: number) => { const p = { x: to, z: 0 }; c.ashore({ x, z: 0 }, p, 0.35); return p.x; };
  b.limit({ x: 0, z: 0 }, 300);
  let x = 290;
  for (let k = 0; k < 200; k++) { x = step(x, x + 0.1); b.update({ x, z: 0 }, { x: 5, z: 0 }); }
  assert.ok(x > 298 && x <= 300, `stopped at ${x}`);
  assert.equal(b.near, null, 'no map for beyond the edge');
  assert.ok(step(x, x - 0.1) < x, 'back again');
  // Outside already: only nearer, and never out again.
  x = 310;
  b.update({ x, z: 0 });
  assert.ok(step(x, x + 0.2) <= x);
  for (let k = 0; k < 100; k++) { x = step(x, x - 0.2); b.update({ x, z: 0 }); }
  assert.ok(x < 291, `came back to ${x}`);
  assert.ok(b.bars(301, 0));
  // A car.
  const m = new ParkedVehicle('mpv', VEHICLE_DEFS.mpv), ride = new BikeRide();
  b.limit({ x: 0, z: -270 }, 300);
  ride.mount(m);
  for (let t = 0; t < 8; t += 1 / 30) { ride.update(1 / 30, 1, 0, c, [m], [], []); b.update(m.axle); }
  assert.ok(m.axle.z + m.frontLen <= 30.05 && m.axle.z > 20, `car at ${m.axle.z}`);
  const z = m.axle.z;
  for (let t = 0; t < 4; t += 1 / 30) ride.update(1 / 30, -1, 0, c, [m], [], []);
  assert.ok(m.axle.z < z - 2, 'backs away');
  b.limit(null);
  assert.ok(!b.bars(310, 0) && b.room({ x: 9999, z: 0 }) === Infinity);
});

test('the maps know every filling station: one within a short drive of each start', () => {
  assert.ok(FUEL_STATIONS.length > 300);
  for (const l of LOCATIONS) {
    const d = Math.min(...FUEL_STATIONS.map((f) => Math.hypot((f[0] - l.lat) * 110574, (f[1] - l.lon) * 110690)));
    assert.ok(d < 1600, `${l.id}: ${Math.round(d)} m`);
  }
});

test('a place visited once is put together from the saved map, from any start', () => {
  const at = (i: number, j: number) => ({ s: j * 0.004, n: j * 0.004 + 0.0044, w: 106 + i * 0.004, e: 106 + i * 0.004 + 0.0044 }); // with a margin, like the tiles
  const saved = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => tileKey(`${i},${j}`, at(i, j))));
  const want = { s: 0.0021, n: 0.0065, w: 106.0017, e: 106.0061 }; // the same streets on another grid
  const use = covering(savedTiles(saved, want), want);
  assert.ok(use && use.length <= 4, 'covered by the tiles around it');
  assert.equal(covering(savedTiles(saved.filter((k) => !k.includes('/1,1/')), want), want), null, 'part of it was never downloaded');
  assert.equal(covering([], want), null);
  assert.deepEqual(savedTiles(['https://cache.invalid/osm-tile/1/0,0/0.00000,106.00000', 'https://cache.invalid/osm/x'], want), [], 'not in the present form');
  const way = { type: 'way' as const, id: 7 }, node = { type: 'node' as const, id: 7 };
  assert.deepEqual(merge([{ elements: [way] }, { elements: [way, node] }]).elements.length, 2, 'what crosses a border comes once');
  // Real grids of two start places: the tile over a spot reached from both.
  const [a, b] = [worlds[0].frame, worlds[1].frame];
  const spot = a.geo({ x: 900, z: 900 });
  const mine = b.tileAt(b.toLot(b.proj.toLocal(spot.lat, spot.lon)));
  const home = a.tileAt({ x: 900, z: 900 });
  const all = [-2, -1, 0, 1, 2].flatMap((i) => [-2, -1, 0, 1, 2].map((j) => ({ i: home.i + i, j: home.j + j })));
  const box = b.box(mine);
  assert.ok(covering(savedTiles(all.map((t) => tileKey(`${t.i},${t.j}`, a.box(t))), box), box), 'saved from one start, used from another');
});

test('graphics presets are locked', () => {
  // Agreed with the owner (RULE.md 10a). A failure here means that a change touched a preset: undo that,
  // unless the owner asked for it; then RULE.md and this table change along.
  const strong: Hardware = { touch: false, gpu: '', memory: 8, cores: 8, maxTexture: 16384, maxAnisotropy: 16, floatBuffers: true };
  const locked = {
    computer: {
      low: { dpr: 1, least: 0, pixels: Infinity, shadow: 1024, shadowRange: 26, far: 230, textures: 0.5, anisotropy: 2, mirrorBlur: 0.25, mirrorClouds: false, lamps: 2, weeds: 0.35, props: 0.6, facades: 55, ao: 0, bloom: false, fine: false, fps: Infinity, shadowEvery: 2, lively: 20 },
      medium: { dpr: 1.5, least: 0, pixels: Infinity, shadow: 2048, shadowRange: 38, far: 330, textures: 0.75, anisotropy: 4, mirrorBlur: 0.08, mirrorClouds: false, lamps: 3, weeds: 0.7, props: 0.85, facades: 75, ao: 0, bloom: false, fine: false, fps: Infinity, shadowEvery: 1, lively: 35 },
      high: { dpr: 2, least: 0, pixels: Infinity, shadow: 4096, shadowRange: 48, far: 370, textures: 1, anisotropy: 8, mirrorBlur: 0.03, mirrorClouds: false, lamps: 4, weeds: 1, props: 1, facades: 100, ao: 12, bloom: false, fine: false, fps: Infinity, shadowEvery: 1, lively: 60 },
      ultra: { dpr: 3, least: 1.5, pixels: Infinity, shadow: 8192, shadowRange: 70, far: 400, textures: 1, anisotropy: 16, mirrorBlur: 0, mirrorClouds: true, lamps: 6, weeds: 2, props: 1.5, facades: 150, ao: 20, bloom: true, fine: true, fps: Infinity, shadowEvery: 1, lively: 150 },
    },
    phone: {
      low: { dpr: 0.71, least: 0, pixels: 0.16e6, shadow: 0, shadowRange: 8, far: 70, textures: 0.25, anisotropy: 1, mirrorBlur: 0.25, mirrorClouds: false, lamps: 0, weeds: 0.1, props: 0.2, facades: 18, ao: 0, bloom: false, fine: false, fps: 60, shadowEvery: 2, lively: 5 },
      medium: { dpr: 1, least: 0, pixels: 0.32e6, shadow: 0, shadowRange: 16, far: 140, textures: 0.5, anisotropy: 1, mirrorBlur: 0.25, mirrorClouds: false, lamps: 0, weeds: 0.2, props: 0.4, facades: 35, ao: 0, bloom: false, fine: false, fps: 60, shadowEvery: 2, lively: 10 },
      high: { dpr: 1.75, least: 0, pixels: 0.95e6, shadow: 1536, shadowRange: 30, far: 250, textures: 0.75, anisotropy: 4, mirrorBlur: 0.03, mirrorClouds: false, lamps: 2, weeds: 0.7, props: 0.75, facades: 65, ao: 0, bloom: false, fine: false, fps: Infinity, shadowEvery: 2, lively: 28 },
      ultra: { dpr: 2.25, least: 0, pixels: 1.6e6, shadow: 2048, shadowRange: 40, far: 330, textures: 1, anisotropy: 8, mirrorBlur: 0, mirrorClouds: true, lamps: 3, weeds: 1.2, props: 1, facades: 90, ao: 0, bloom: false, fine: false, fps: Infinity, shadowEvery: 1, lively: 60 },
    },
  };
  for (const q of QUALITIES) {
    assert.deepEqual(fitted(q, strong), locked.computer[q], `${q} on a computer`);
    assert.deepEqual(fitted(q, { ...strong, touch: true }), locked.phone[q], `${q} on a phone`);
  }
  // Low is half of Medium on phones.
  const { low, medium } = locked.phone;
  for (const k of ['pixels', 'far', 'textures', 'weeds', 'props', 'lively'] as const) assert.equal(low[k] * 2, medium[k], k);
});

test('graphics presets rise step by step, fit the device, and one is recommended', () => {
  const pc: Hardware = { touch: false, gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4080)', memory: 8, cores: 16, maxTexture: 16384, maxAnisotropy: 16, floatBuffers: true };
  const phone: Hardware = { ...pc, touch: true, gpu: 'Adreno (TM) 740', cores: 8 };
  for (const h of [pc, phone]) {
    const all = QUALITIES.map((q) => fitted(q, h));
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1], all[i]];
      for (const k of ['dpr', 'pixels', 'shadow', 'textures', 'ao'] as const) assert.ok(b[k] >= a[k], k);
      for (const k of ['shadowRange', 'far', 'weeds', 'props', 'facades', 'lively'] as const) assert.ok(b[k] > a[k], `${k} of ${QUALITIES[i]}`);
      // Low and Medium on a phone both go without lamps, sharpening and a clear mirror.
      const bare = h.touch && i === 1;
      for (const k of ['anisotropy', 'lamps'] as const) assert.ok(bare ? b[k] === a[k] : b[k] > a[k], `${k} of ${QUALITIES[i]}`);
      assert.ok((bare ? b.mirrorBlur === a.mirrorBlur : b.mirrorBlur < a.mirrorBlur) && b.fps >= a.fps && b.shadowEvery <= a.shadowEvery);
    }
  }
  for (const q of ['low', 'medium'] as const) assert.equal(fitted(q, phone).fps, 60, 'a phone with a fast screen keeps cool');
  assert.ok(fitted('low', { ...phone, memory: 2 }).textures < 0.5);
  // What a device cannot do is left out, whatever is chosen.
  const weak = fitted('ultra', { ...pc, memory: 4, maxTexture: 4096, maxAnisotropy: 2 });
  assert.ok(weak.shadow <= 2048 && weak.anisotropy === 2 && weak.textures <= 0.5 && !weak.ao && !weak.bloom);
  assert.ok(!fitted('ultra', { ...pc, floatBuffers: false }).ao);
  const says = (gpu: string, touch = false, more: Partial<Hardware> = {}) => recommend({ ...pc, gpu, touch, ...more });
  assert.deepEqual(['NVIDIA GeForce RTX 4080', 'NVIDIA GeForce RTX 3050', 'Apple M2 Pro', 'Apple M3 Max', 'Intel(R) UHD Graphics 620', 'Google SwiftShader', ''].map((g) => says(g)), ['ultra', 'high', 'high', 'ultra', 'medium', 'low', 'medium']);
  assert.deepEqual(['Adreno (TM) 830', 'Adreno (TM) 740', 'Adreno (TM) 650', 'Adreno (TM) 610', 'Mali-G715', 'Mali-G78', 'Mali-G52', 'Apple GPU'].map((g) => says(g, true)), ['ultra', 'high', 'medium', 'low', 'high', 'medium', 'low', 'medium']);
  assert.equal(says('NVIDIA GeForce RTX 4080', false, { memory: 4 }), 'low');
  for (const q of QUALITIES) for (const s of [ABOUT[q].name, ABOUT[q].aim, ABOUT[q].device]) assert.ok(s in EN, s);
});

// --- Real places --------------------------------------------------------------

const PLAIN_FRAME = new WorldFrame(new Projection(-6.2, 106.83), { ox: 0, oz: 0, ux: 1, uz: 0, apply: (p: P2) => p } as never);
/** Builds something and checks its geometry; returns the number of triangles. */
function drawn(name: string, build: (out: (key: string) => MeshBatch) => void): number {
  const batches = new Map<string, MeshBatch>();
  build((key) => batches.get(key) ?? (batches.set(key, new MeshBatch()), batches.get(key)!));
  let n = 0;
  for (const b of batches.values()) {
    if (b.empty) continue;
    const g = b.build();
    n += g.index!.count / 3;
    assert.ok(g.attributes.position.array.every(Number.isFinite), `${name}: finite geometry`);
  }
  assert.ok(n > 0, `${name}: something to see`);
  return n;
}
const JAKARTA = (lat: number, lon: number) => lat > -6.39 && lat < -6.05 && lon > 106.68 && lon < 106.98;

test('famous places: every one asked for has a model of its own at their real coordinates', () => {
  assert.equal(Object.keys(PLACES).length, 80);
  for (const [name, id] of Object.entries(PLACES)) assert.ok(id in LANDMARKS && id in MODELS, name);
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    const m = measured(id), p = placeLandmark(id, PLAIN_FRAME), at = PLAIN_FRAME.geo(p);
    assert.ok(JAKARTA(m.lat, m.lon), id);
    assert.ok(Math.abs(at.lat - m.lat) < 1e-6 && Math.abs(at.lon - m.lon) < 1e-6, `${id} stands where it really is`);
    const n = drawn(id, (out) => buildLandmarkNow(p, out as never, () => {}));
    assert.ok(n < 130000, `${id}: ${n} triangles`);
  }
});

test('famous places: none stands inside another, and every solid has a number of its own', () => {
  const ids = Object.keys(LANDMARKS) as LandmarkId[];
  assert.ok(ids.length >= 220, `${ids.length} models`);
  for (const id of ids) assert.ok(LANDMARKS[id].solid.length < 64, `${id}: ${LANDMARKS[id].solid.length} solids`);
  const all = addLandmarks({ roads: [], buildings: [], areas: [], waterways: [], pois: [], radius: 9e4 } as MapData, PLAIN_FRAME, () => true).buildings;
  const placed = ids.map((id) => ({ id, solids: all.filter((b) => b.landmark === id) }));
  const seen = new Set<number>(), hits: string[] = [];
  for (const { solids } of placed) for (const b of solids) { assert.ok(!seen.has(b.id)); seen.add(b.id); }
  const inside = (q: P2, r: readonly P2[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].z > q.z !== r[j].z > q.z && q.x < ((r[j].x - r[i].x) * (q.z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; };
  // Neighbours share a wall, so the corners are taken half a metre inwards.
  const corners = (r: readonly P2[]): P2[] => { const c = { x: r.reduce((n, q) => n + q.x, 0) / r.length, z: r.reduce((n, q) => n + q.z, 0) / r.length }; return r.map((q) => { const d = Math.hypot(q.x - c.x, q.z - c.z) || 1, k = Math.min(0.5, d) / d; return { x: q.x + (c.x - q.x) * k, z: q.z + (c.z - q.z) * k }; }); };
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
    if (placed[i].solids.some((a) => placed[j].solids.some((b) => corners(a.ring).some((q) => inside(q, b.ring)) || corners(b.ring).some((q) => inside(q, a.ring))))) hits.push(`${placed[i].id}/${placed[j].id}`);
  }
  assert.deepEqual(hits, ['gbk/moja'], 'only the museum inside the stadium');
});

test('a famous place takes over the buildings mapped on its site', () => {
  const p = placeLandmark('monas', PLAIN_FRAME), id = measured('monas').osm[0] ?? 1;
  const ring = [[-5, -5], [5, -5], [5, 5], [-5, 5]].map(([x, z]) => ({ x: p.x + x, z: p.z + z }));
  const map = { roads: [], buildings: [{ id, ring, use: 'civic', name: '', levels: 1, height: 5, heightTagged: false }], areas: [], waterways: [], pois: [], radius: 9e4 } as MapData;
  const got = addLandmarks(map, PLAIN_FRAME, (q) => Math.hypot(q.x - p.x, q.z - p.z) < 50);
  assert.ok(got.landmarks?.some((l) => l.id === 'monas'));
  assert.ok(!got.buildings.some((b) => !b.landmark), 'only the solid parts of the model are left');
});

test('well-known buildings of the city: every look draws, on plain and on odd outlines', () => {
  const least: Record<CityKind, number> = { tower: 90, mall: 60, church: 40, mosque: 25, temple: 25, university: 35, school: 60, hospital: 60, police: 10, club: 10, station: 0, halte: 0, terminal: 0 };
  for (const [kind, n] of Object.entries(least)) assert.ok([...CITY.values()].filter((l) => l.kind === kind).length >= n, kind);
  const shapes = [[[0, 0], [44, 0], [44, 30], [0, 30]], [[0, 0], [60, 0], [60, 22], [30, 22], [30, 48], [0, 40]], [[0, 0], [9, 2], [8, 11], [1, 10]]];
  const seen = new Set<string>();
  for (const [id, look] of CITY) {
    assert.ok(look.wall !== undefined && [look.wall, look.trim, look.glass].every((c) => c === undefined || (c >= 0 && c <= 0xffffff)), look.name);
    const key = `${look.kind}/${look.style}/${look.top ?? ''}/${look.n ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const s of shapes) {
      const height = look.h ?? 14, ring = s.map(([x, z]) => ({ x, z }));
      const b: Building = { id, ring, use: 'civic', name: look.name, levels: Math.ceil(height / 4), height, heightTagged: true, lead: true, look, ...(look.kind === 'hospital' ? { hospital: 'public' as const } : {}) };
      const map: MapData = { roads: [], buildings: [b], areas: [], waterways: [], pois: [], radius: 100 };
      assert.ok(drawn(key, (out) => buildBuilding(b, new StreetIndex(map), out as never, new CollisionWorld(), -1, () => {})) < 70000, key);
    }
  }
});

test('stations, terminals and haltes: real outlines on the map, people pass below the elevated ones', () => {
  assert.ok(TRANSIT.filter((s) => s[0] === 'halte').length > 230 && TRANSIT.filter((s) => s[0] === 'station').length > 140 && TRANSIT.filter((s) => s[0] === 'terminal').length > 15);
  assert.equal(new Set(TRANSIT.map((s) => s[3])).size, TRANSIT.length);
  const proj = new Projection(-6.2, 106.83), map = parseOsm({ elements: [] }, proj, 60000), index = new StreetIndex(map);
  assert.equal(map.buildings.length, TRANSIT.length);
  for (const [, style, name, id, lat, lon] of TRANSIT) {
    const b = map.buildings.find((o) => o.id === id)!, at = proj.toLocal(lat, lon), c = centroid(b.ring);
    assert.ok(Math.hypot(at.x - c.x, at.z - c.z) < 90, `${name} at its real place`);
    assert.equal(!!b.open, /^(mrt|lrt|lrtj|viaduct)$/.test(style) || b.look!.kind === 'terminal', name);
    const col = new CollisionWorld();
    drawn(`${style} ${name}`, (out) => buildBuilding(b, index, out as never, col, -1, () => {}));
  }
});

test('a campus dresses its own buildings and leaves the mosque and the neighbours alone', () => {
  const id = [...CITY].find(([, l]) => l.kind === 'university')![0], lat = -6.2, lon = 106.83;
  const box = (n: number, y: number, x: number, size: number, tags: Record<string, string>) => ({ type: 'way', id: n, tags, geometry: [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]].map(([a, b]) => ({ lat: lat + y + a * size, lon: lon + x + b * size })) });
  const map = parseOsm({ elements: [box(id, 0, 0, 0.002, { amenity: 'university' }), box(1, 0.0002, 0.0002, 0.0004, { building: 'yes' }), box(2, 0.001, 0.0002, 0.0003, { building: 'yes' }), box(3, 0.001, 0.001, 0.0003, { building: 'mosque' }), box(4, -0.001, 0, 0.0004, { building: 'yes' })] } as never, new Projection(lat, lon));
  const by = (n: number) => map.buildings.find((b) => b.id === n)!;
  assert.deepEqual([1, 2, 3, 4].map((n) => by(n).look?.kind), ['university', 'university', undefined, undefined]);
  assert.deepEqual([!!by(1).lead, !!by(2).lead], [true, false]);
});

// --- Empty land filled in (geo/Kampung), and the sea -------------------------

const EMPTY = { lat: -6.1214, lon: 106.8545 }; // Ancol's empty east side, on dry land
/** The tile there as laid out from a start place some way off, back in latitude and longitude. */
function emptyTile(startLat: number, startLon: number, turn: number, elements: unknown[] = []) {
  const proj = new Projection(startLat, startLon), at = proj.toLocal(EMPTY.lat, EMPTY.lon);
  const wf = new WorldFrame(proj, new RigidFrame(30, -20, Math.cos(turn), Math.sin(turn)));
  const maps = [];
  const mid = { i: Math.round(at.x / TILE.size), j: Math.round(at.z / TILE.size) };
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) maps.push(buildTileMap({ elements } as never, { i: mid.i + i, j: mid.j + j }, wf, { buildings: new Set(), areas: new Set(), pois: new Set() }));
  return { wf, maps };
}
const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 110570, (a.lon - b.lon) * 110690);

test('empty land holds the same houses, plants and ponds from every start and after every reload', () => {
  const lists = [emptyTile(-6.1754, 106.8272, 0.3), emptyTile(-6.1754, 106.8272, 0.3), emptyTile(-6.2443, 106.7991, -1.1)].map(({ wf, maps }) => {
    const near = (p: P2) => metres(wf.geo(p), EMPTY) < 260;
    return {
      houses: new Map(maps.flatMap((m) => m.buildings).filter((b) => near(centroid(b.ring))).map((b) => [b.id, { at: wf.geo(centroid(b.ring)), h: b.height }])),
      props: maps.flatMap((m) => m.plots ?? []).flatMap((l) => l.props).filter(near).map((p) => ({ key: p.key, at: wf.geo(p) })),
    };
  });
  assert.ok(lists[0].houses.size > 60, `${lists[0].houses.size} houses`);
  assert.deepEqual([...lists[0].houses], [...lists[1].houses]);
  for (const [id, h] of lists[0].houses) {
    const o = lists[2].houses.get(id);
    if (metres(h.at, EMPTY) > 255) continue; // may fall just outside the other way round
    assert.ok(o && o.h === h.h && metres(o.at, h.at) < 0.5, `house ${id}`);
  }
  for (const p of lists[0].props) if (metres(p.at, EMPTY) < 255) assert.ok(lists[2].props.some((o) => o.key === p.key && metres(o.at, p.at) < 0.5), p.key);
});

test('each kind of empty land has what belongs there', () => {
  const { maps } = emptyTile(-6.1754, 106.8272, 0.3);
  const seen = new Set<string>();
  let lush = 0;
  for (const m of maps) for (const l of m.plots ?? []) {
    seen.add(l.kind);
    const homes = m.buildings.filter((b) => b.id >= 4e12 && pointInPolygon(centroid(b.ring), l.outer));
    const count = (k: string) => l.props.filter((p) => p.key === k).length;
    if (l.kind === 'weeds') {
      assert.equal(homes.length, 0);
      assert.ok(l.rocks.length + l.props.length >= 6, `${l.rocks.length} rocks, ${l.props.length} plants`);
      if (l.rocks.length > 20 && count('shrub') > 15 && count('treeRound') > 8) lush++;
      continue;
    }
    assert.ok(homes.length >= 3 && homes.every((b) => b.use === 'house'), homes.map((b) => `${b.id} ${b.use}`).join());
    assert.ok(homes.length < 12 || count('pole') >= 2, `${count('pole')} poles by ${homes.length} houses`);
    for (const [a, b] of l.wires) assert.ok(l.props[a].key === 'pole' && l.props[b].key === 'pole' && Math.hypot(l.props[a].x - l.props[b].x, l.props[a].z - l.props[b].z) < 45);
    if (l.kind === 'cement') assert.equal(l.props.filter((p) => p.key !== 'pole').length, 0);
    else assert.ok(count('bin') >= homes.length * 0.85 && l.props.filter((p) => p.key !== 'bin' && p.key !== 'pole').length >= homes.length * 2, `${count('bin')} bins, ${homes.length} houses`);
  }
  assert.equal(seen.size, 4, [...seen].join());
  assert.ok(lush >= 2, `${lush} full green blocks`);
  assert.ok(maps.some((m) => m.areas.some((a) => a.kind === 'water')), 'a pond');
});

test('nothing invented stands on a real street, building, park or landmark, or in the way of an alley', () => {
  let houses = 0;
  for (const { map } of worlds) {
    const real = map.buildings.filter((b) => b.id < 4e12), made = map.buildings.filter((b) => b.id >= 4e12);
    houses += made.length;
    for (const b of made) {
      const c = centroid(b.ring), near = (r: P2[]) => Math.hypot(r[0].x - c.x, r[0].z - c.z) < 400;
      for (const o of [...real, ...made]) if (o !== b && Math.hypot(o.ring[0].x - c.x, o.ring[0].z - c.z) < 150) assert.ok(!polygonsOverlap(b.ring, o.ring) && !pointInPolygon(c, o.ring), `house ${b.id} in ${o.id}`);
      for (const r of [...map.areas.map((a) => a.ring), ...(map.clear ?? [])]) if (near(r)) assert.ok(!pointInPolygon(c, r));
      for (const r of map.roads) for (let i = 1; i < r.pts.length; i++) for (const p of b.ring) assert.ok(closestOnSegment(p.x, p.z, r.pts[i - 1].x, r.pts[i - 1].z, r.pts[i].x, r.pts[i].z).d >= r.width / 2 - 0.01, `house ${b.id} on ${r.cls}`);
      assert.ok(Math.abs(c.x) > 14 || c.z > 3 || c.z < -30, 'on the parking lot');
    }
    for (const l of map.plots ?? []) for (const p of l.props) for (const r of map.roads) for (let i = 1; i < r.pts.length; i++) {
      assert.ok(closestOnSegment(p.x, p.z, r.pts[i - 1].x, r.pts[i - 1].z, r.pts[i].x, r.pts[i].z).d >= r.width / 2, `${p.key} on ${r.cls}`);
    }
  }
  assert.ok(houses > 300, `${houses}`);
});

test('nobody builds in the sea, on the rails or on the golf course, and part of a map is left alone', () => {
  assert.ok(buildable(EMPTY.lat, EMPTY.lon));
  for (const [lat, lon, what] of [[-6.08, 106.84, 'bay'], [-6.112, 106.84, 'off Ancol'], [-6.1767, 106.8306, 'Gambir station'], [-6.1754, 106.8272, 'Monas']] as const) assert.ok(!buildable(lat, lon), what);
  const wf = new WorldFrame(new Projection(EMPTY.lat, EMPTY.lon - 0.05), new RigidFrame(0, 0, 1, 0)), at = wf.proj.toLocal(EMPTY.lat, EMPTY.lon);
  const part = buildTileMap({ elements: [] }, { i: Math.round(at.x / TILE.size), j: Math.round(at.z / TILE.size) }, wf, { buildings: new Set(), areas: new Set(), pois: new Set() }, false);
  assert.equal(part.buildings.length, 0);
  const kinds = new Set(Array.from({ length: 400 }, (_, i) => kindOf(118700 + (i % 20), -6800 + Math.floor(i / 20))));
  assert.equal(kinds.size, 4);
  assert.ok(BLOCK.yard > 2.2, 'room for a porch, fence and gate');
});

test('the attendant cannot walk or drive into the sea, only over it on a pier', () => {
  const world = new CollisionWorld();
  // Land south of z = 0, with a bay; a pier runs out at x = 50.
  world.coast = new Coast([[{ x: -400, z: 0 }, { x: -20, z: 0 }, { x: -10, z: 15 }, { x: 10, z: 15 }, { x: 20, z: 0 }, { x: 400, z: 0 }, { x: 400, z: 400 }, { x: -400, z: 400 }]]);
  world.addSurfaceLine({ x: 50, z: 5 }, { x: 50, z: -60 }, 1.5, 0.02);
  assert.ok(world.seaAt(0, 5) && !world.seaAt(0, 20) && !world.seaAt(50, -30) && world.seaAt(54, -30));
  for (let k = 0; k < 64; k++) {
    const t = (k / 64) * Math.PI * 2, p = { x: (k % 8) * 5 - 17, z: 24 };
    for (let i = 0; i < 900; i++) {
      const q = { x: p.x + Math.sin(t) * 0.2, z: p.z + Math.cos(t) * 0.2 };
      world.ashore(p, q, 0.3);
      Object.assign(p, q);
      assert.ok(!world.seaAt(p.x, p.z), `walked in at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  }
  const on = { x: 50, z: 4 };
  for (let i = 0; i < 200; i++) { const q = { x: on.x, z: on.z - 0.2 }; world.ashore(on, q, 0.3); Object.assign(on, q); }
  assert.ok(on.z < -30, 'out on the pier');
  const slide = { x: 100, z: 1 };
  for (let i = 0; i < 100; i++) { const q = { x: slide.x + 0.15, z: slide.z - 0.15 }; world.ashore(slide, q, 0.3); Object.assign(slide, q); }
  assert.ok(slide.x > 105, 'along the shore, not stuck to it');
  for (const key of ['motorcycle', Object.values(VEHICLE_DEFS).find((d) => d.type !== 'motorcycle')!.type]) for (const turn of [-1, 0, 0.4, 1]) {
    const def = Object.values(VEHICLE_DEFS).find((d) => d.type === key)!;
    const m = new ParkedVehicle('t', def), ride = new BikeRide();
    m.axle = { x: -60, z: 25, h: Math.PI };
    ride.mount(m);
    for (let i = 0; i < 900; i++) {
      ride.update(1 / 30, i % 300 < 240 ? 1 : -1, turn, world, [], [], []);
      const b = m.body();
      for (const c of corners(b)) assert.ok(!world.seaAt(c.x + (b.x - c.x) * 0.12, c.z + (b.z - c.z) * 0.12), `${key} in the sea`);
    }
  }
});

test('the drawn land covers exactly the land', () => {
  const wf = new WorldFrame(new Projection(-6.1754, 106.8272), new RigidFrame(0, 0, 0.8, 0.6)), coast = coastOf(wf);
  for (const [lat, lon] of [[-6.1185, 106.8495], [-6.0717, 106.715], [-6.1255, 106.8335], [-6.106, 106.80]]) {
    const c = wf.toLot(wf.proj.toLocal(lat, lon)), land = coast.landIn(c.x, c.z, 900)!, b = new MeshBatch();
    assert.ok(land.length, 'shore here');
    let area = 0, sampled = 0;
    for (const r of land) b.polygon(r, 0, [1, 1, 1]);
    const g = b.build(), p = g.attributes.position, ix = g.index!;
    for (let i = 0; i < ix.count; i += 3) { const [q, r, s] = [0, 1, 2].map((k) => ix.getX(i + k)); area += Math.abs((p.getX(r) - p.getX(q)) * (p.getZ(s) - p.getZ(q)) - (p.getX(s) - p.getX(q)) * (p.getZ(r) - p.getZ(q))) / 2; }
    for (let x = -890; x < 900; x += 20) for (let z = -890; z < 900; z += 20) if (coast.isLand(c.x + x, c.z + z)) sampled += 400;
    assert.ok(Math.abs(area - sampled) < 0.02 * 1800 * 1800, `${Math.round(area)} drawn, ${sampled} real`);
  }
  assert.equal(coast.landIn(0, 0, 900), null, 'Monas is far from the sea');
  // A park over the shore keeps its lawn on the dry side only.
  const c = wf.toLot(wf.proj.toLocal(-6.1192, 106.85)), q = [[-90, -90], [90, -90], [90, 90], [-90, 90]].map(([x, z]) => ({ x: c.x + x, z: c.z + z }));
  const lawn = coast.dry([[q[0], q[1], q[2]], [q[0], q[2], q[3]]])!;
  let dry = 0, wrong = 0;
  for (let x = -88; x < 90; x += 4) for (let z = -88; z < 90; z += 4) {
    const p = { x: c.x + x + 0.13, z: c.z + z + 0.07 }, l = coast.isLand(p.x, p.z);
    if (l) dry++;
    if (l !== lawn.some((r) => pointInPolygon(p, r))) wrong++;
  }
  assert.ok(dry > 200 && dry < 1900 && wrong < 8, `${dry} dry, ${wrong} wrong`);
});

test('a shop shows the room its sign promises, unsqueezed and with its doors in view', () => {
  const of = (name: string) => { const i = SHOP_SIGNS.findIndex(([n]) => n === name); assert.ok(i >= 0, name); return frontOf(BRANDS.length + i); };
  const brand = (id: string) => frontOf(BRANDS.findIndex((b) => b.id === id));
  assert.equal(brand('indomerat'), 'mart');
  assert.equal(brand('tuko'), 'coffee');
  assert.equal(brand('kfg'), 'resto');
  assert.equal(brand('guardiun'), 'store');
  assert.equal(brand('bce'), undefined);
  assert.equal(of('TOKO SEMBAKO BERKAH'), 'mart');
  assert.equal(of('BAKSO PAK MIN'), 'resto');
  assert.equal(of('TOKO KUE MANIS'), 'coffee');
  assert.equal(of('TOKO BANGUNAN MAJU'), 'store');
  const cells = new Set<string>();
  for (const kind of ['mart', 'coffee', 'resto', 'store'] as FrontKind[]) for (let w = 2.6; w < 6.5; w += 0.3) for (const vary of [0, 0.4, 0.8]) for (const clear of [undefined, 'left', 'right'] as const) {
    const { uv, door } = pickFront(kind, w, 2.6, vary, clear);
    assert.ok(uv.every((v) => v >= 0 && v <= 1), 'on the sheet');
    assert.ok(door[0] >= 0 && door[1] <= 1 && door[1] > door[0], 'doors in view');
    if (clear === 'left') assert.ok(door[0] > 0.2, 'room beside the doors for crates');
    if (clear === 'right') assert.ok(door[1] < 0.7, 'room beside the doors for a counter');
    const drawn = (uv[2] - uv[0]) * 2 * (5.8 / 2.69) * 2.6; // width it was drawn for (m)
    if (!clear) assert.ok(w / drawn > 0.75 && w / drawn < 1.35, `${kind} ${w.toFixed(1)} m drawn for ${drawn.toFixed(1)}`);
    cells.add(`${uv[0] >= 0.5} ${uv[1] >= 0.5}`);
  }
  assert.equal(cells.size, 4, 'four rooms');
});

test('minimarkets with an official parking lot are large on the map, and people can walk in', () => {
  let all = 0, open = 0;
  for (const { l, map } of wide) {
    const marts = walkInMarts(map), index = new StreetIndex(map), col = new CollisionWorld();
    for (const b of map.buildings) if (!b.open) addSolid(b, index, marts, col);
    const marks = marksOf(map).filter((m) => m.mark === 'store');
    assert.equal(marks.filter((m) => m.big).length, marts.size, `${l.id}: one large mark each`);
    assert.ok(BIG_MARK > 1.3);
    for (const b of marts) {
      all++;
      const m = martOf(b, index);
      if (!m) continue;
      open++;
      drawn(b.name || 'minimarket', (out) => buildBuilding(b, index, out as never, new CollisionWorld(), -1, () => {}, m));
      const mart = col.marts.find((o) => o.id === b.id)!;
      assert.ok(mart.spots.length > 0 && !col.blocked(mart.keeper.x, mart.keeper.z, 0) === false, 'the cashier stands behind the till');
      // Every way in is clear, from the door to the shelves, for the attendant's width too.
      for (const s of mart.spots) for (let i = 1; i < s.path.length; i++) {
        const [p, q] = [s.path[i - 1], s.path[i]], n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.2);
        for (let k = i === 1 ? Math.ceil(n * 0.6) : 0; k <= n; k++) {
          const [x, z] = [p.x + ((q.x - p.x) * k) / n, p.z + ((q.z - p.z) * k) / n];
          assert.ok(!col.blocked(x, z, 0.32), `${l.id} ${b.id}: the way to the shelves`);
        }
      }
      const at = mart.spots[0].path.at(-1)!;
      assert.equal(col.martAt(at.x, at.z), mart);
      assert.equal(col.martAt(mart.front.x, mart.front.z), null);
      assert.ok(col.raycast({ ...at, y: 1.6 }, { x: at.x + 40, y: 1.6, z: at.z }) < 1, 'walls all round');
    }
  }
  console.log(`  minimarkets with a P: ${all}, with a room: ${open}`);
  assert.ok(all > 20 && open / all > 0.95, `${open} of ${all}`);
});

test('somebody goes into a minimarket, stands at the shelves and comes out again', () => {
  for (const [W, D] of [[3.2, 3.4], [4.1, 5], [8.7, 8], [17.5, 8.4]]) {
    const plan = planRoom(W, D);
    assert.ok(plan.spots.length > 0 && plan.door[0] >= 0 && plan.door[1] <= plan.till.u0, `${W} x ${D}`);
  }
  const { map } = wide[0], index = new StreetIndex(map), marts = walkInMarts(map), col = new CollisionWorld();
  for (const b of marts) addSolid(b, index, marts, col);
  const mart = col.marts[0], p = Object.assign(new Person(), mart.front), visit = new MartVisit(mart);
  let at = 'going', t = 0;
  for (; t < 30 && at !== 'in'; t += 1 / 30) {
    at = visit.step(p, 1 / 30);
    assert.ok(!col.blocked(p.x, p.z, 0.15), 'not through the shelves');
  }
  assert.ok(at === 'in' && col.martAt(p.x, p.z) === mart);
  // Along the shelves for a while, reaching for things.
  const acts = new Set<string>();
  for (t = 0; t < 14; t += 1 / 30) {
    assert.equal(visit.step(p, 1 / 30), 'in');
    if (p.act) acts.add(p.act);
    assert.ok(!col.blocked(p.x, p.z, 0.15), 'not through the shelves');
  }
  assert.ok(acts.has('pick') && !acts.has('pay') && p.goods !== null && p.goods !== BAG);
  // Then to the till, across from the cashier, and out with a bag.
  visit.leave();
  for (t = 0; t < 60 && at !== 'out'; t += 1 / 30) {
    at = visit.step(p, 1 / 30);
    if (p.act === 'pay') assert.ok(Math.hypot(p.x - mart.keeper.x, p.z - mart.keeper.z) < 1.7 && mart.till.serving > 0);
    if (p.act) acts.add(p.act);
    assert.ok(!col.blocked(p.x, p.z, 0.15), 'not through the shelves');
  }
  assert.ok(at === 'out' && Math.hypot(p.x - mart.front.x, p.z - mart.front.z) < 0.3);
  assert.ok(acts.has('pay') && p.goods === BAG && mart.till.sold === 1 && !mart.till.by);
  // Called away before reaching the shelves: straight out again, with nothing.
  const q = Object.assign(new Person(), mart.front), short = new MartVisit(mart);
  for (t = 0; t < 2; t += 1 / 30) short.step(q, 1 / 30);
  short.leave();
  for (at = 'going', t = 0; t < 20 && at !== 'out'; t += 1 / 30) at = short.step(q, 1 / 30);
  assert.ok(at === 'out' && q.goods === null && mart.till.sold === 1);
});

test('people walk into clothes and shoe shops: two tills, a man and a woman at them, stairs up to every floor; one in a shop of one ruko', () => {
  // Two tills and the door between them; stairs only where the building has floors above and the room is deep enough.
  assert.equal(planShop(2.6, 8, 'clothes', 3.2, 2), null, 'a till and a door do not fit');
  const ruko = planShop(3.4, 8, 'clothes', 3.2, 2)!;
  assert.ok(ruko.tills.length === 1 && ruko.tills[0].u1 < ruko.door[0] && ruko.door[1] < 3.4 && ruko.door[1] - ruko.door[0] >= 1.1 && !ruko.stair && ruko.spots.length > 0);
  const one = planShop(6, 8, 'clothes', 3.2, 1)!, two = planShop(6, 8.6, 'shoes', 3.2, 3)!, shallow = planShop(6, 5, 'shoes', 3.2, 3)!;
  assert.ok(one.tills.length === 2 && one.tills[0].u1 < one.door[0] && one.tills[1].u0 > one.door[1] && !one.stair && one.spots.length > 0);
  assert.ok(two.stair && two.stair.v1 - two.stair.v0 >= 3.2 * 1.15 && two.stair.v0 > 2.3, 'a flight clear of the tills, not too steep');
  assert.ok(!shallow.stair, 'no room for a flight');
  let all = 0, open = 0, up = 0;
  for (const { l, map } of wide) {
    const shops = [...walkInShops(map)].filter((b) => b.boutique !== 'barber'), marts = walkInMarts(map), index = new StreetIndex(map), col = new CollisionWorld();
    for (const b of shops) assert.ok(!marts.has(b) && (b.boutique === 'clothes' || b.boutique === 'shoes'));
    for (const b of shops) {
      all++;
      const s = shopOf(b, index);
      if (!s?.shop) continue;
      open++;
      col.addPolygon(hollow(b.ring, s.edge, s.room), b.height);
      const mart = openShop(b.id, s.shop, col);
      drawn(b.name || 'shop', (out) => buildBuilding(b, index, out as never, new CollisionWorld(), -1, () => {}, s));
      const small = s.shop.plan.W < 4.2;
      assert.ok(mart.kind === b.boutique && mart.tills!.length === (small ? 1 : 2) && mart.cashiers!.length === mart.tills!.length);
      if (!small) assert.deepEqual(mart.cashiers!.map((c) => c.woman).sort(), [false, true], 'a man and a woman');
      assert.equal(mart.booths?.length ?? 0, b.boutique === 'clothes' ? mart.storeys : 0, 'a fitting room on every floor');
      for (const o of mart.booths ?? []) assert.ok(pointInPolygon(o, mart.room) && col.blocked(o.x, o.z, 0.1) && !col.blocked(o.out.x, o.out.z, 0.32), `${b.id}: out of the fitting room`);
      for (const c of mart.cashiers!) assert.ok(Math.hypot(c.x - c.till.at.x, c.z - c.till.at.z) < 1.7, 'across the counter from where one pays');
      for (const sp of mart.spots) for (let i = 1; i < sp.path.length; i++) {
        const [p, q] = [sp.path[i - 1], sp.path[i]], n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.2);
        for (let k = i === 1 ? Math.ceil(n * 0.6) : 0; k <= n; k++) {
          const [x, z] = [p.x + ((q.x - p.x) * k) / n, p.z + ((q.z - p.z) * k) / n];
          assert.ok(!col.blocked(x, z, 0.32), `${l.id} ${b.id}: the way to the racks`);
        }
      }
      for (const t of mart.tills!) assert.ok(!col.blocked(t.at.x, t.at.z, 0.32), 'room to pay');
      if (b.levels > 1) assert.equal(mart.storeys, mart.stair ? b.levels : 1);
      if (!mart.stair) continue;
      up++;
      // Up the flight from its foot: a floor higher at its head, and on to the floor beyond it.
      const { a, b: head } = mart.stair, ux = head.x - a.x, uz = head.z - a.z, L = Math.hypot(ux, uz), f = groundFloor();
      let y = 0;
      for (let d = -0.5; d <= L + 0.6; d += 0.1) {
        const p = { x: a.x + (ux / L) * d, z: a.z + (uz / L) * d };
        assert.ok(!col.blocked(p.x, p.z, 0.3), `${b.id}: the flight is clear`);
        const st = stand(mart, p, f);
        assert.ok(st.ok && st.y >= y - 1e-9, 'always up');
        y = st.y;
      }
      assert.ok(f.storey === 1 && f.flight === null && Math.abs(y - (mart.floor + mart.rise!)) < 1e-9, `${b.id}: on the first floor`);
      // Upstairs there is no stepping out of the front, nor down the well from its side.
      const out = { x: mart.front.x, z: mart.front.z };
      assert.equal(stand(mart, out, { ...f }).ok, false);
      const mid = { x: a.x + ux / 2, z: a.z + uz / 2 }, side = { x: mid.x - (uz / L) * 0.9, z: mid.z + (ux / L) * 0.9 };
      const g = groundFloor();
      assert.ok(stand(mart, side, g).ok && !stand(mart, mid, g).ok, 'under the flight is no way up');
    }
  }
  console.log(`  clothes and shoe shops: ${all}, with a room: ${open}, with stairs: ${up}`);
  assert.ok(open >= 4 && open === all && up > 0, `${open} of ${all}, ${up} with stairs`);
});

test('every clothes and shoe shop and barber on the map can be walked into, one in a mall or without a building in a building near by', async () => {
  let all = 0, moved = 0, barbers = 0;
  for (const id of Object.keys(CITIES) as CityId[]) {
    const tagged = await packs[id].pick((e) => /^(clothes|shoes)$/.test(e.tags?.shop ?? '') || isBarber(e.tags ?? {}));
    for (const e of tagged) {
      const g = (e.type === 'node' ? e : e.geometry?.[0]) as { lat: number; lon: number } | undefined;
      if (!g) continue;
      const proj = new Projection(g.lat, g.lon), wf = new WorldFrame(proj, new RigidFrame(0, 0, 1, 0));
      const map = addLandmarks(parseOsm(await packs[id].around(g, 350), proj, 350), wf, (p) => Math.hypot(p.x, p.z) < 330);
      const index = new StreetIndex(map), shops = [...walkInShops(map, index)];
      for (const b of shops) assert.ok(shopOf(b, index)?.shop, `${b.id}: a mark without a door`);
      const marks = marksOf(map).filter((m) => isBoutique(m.mark));
      assert.equal(marks.length, shops.length + shops.filter((b) => b.upstairs).length, 'a mark for each, and none for a shop without a door');
      const d = Math.min(...shops.filter((b) => [b.boutique, b.upstairs].includes(isBarber(e.tags!) ? 'barber' : e.tags!.shop as 'clothes')).map((b) => Math.hypot(centroid(b.ring).x, centroid(b.ring).z)));
      assert.ok(d < 200, `${id} ${e.tags!.name}: nearest ${d.toFixed(0)} m`);
      all++;
      if (isBarber(e.tags!)) barbers++;
      if (d > 60) moved++;
    }
  }
  console.log(`  ${all} clothes and shoe shops and barbers (${barbers}) mapped, all with a door; ${moved} of them in a building near by`);
  assert.ok(all > 60 && barbers > 40);
});

test('no shop without a door bears the name of a kind people walk into, and the mark of one that has is at its door', () => {
  for (const [name, sub] of SHOP_SIGNS) assert.ok(!/barber|pangkas|cukur|baju|butik|fashion|pakaian|distro|sepatu|sandal/i.test(`${name} ${sub}`), `${name}: nobody gets in there`);
  let n = 0;
  for (const { map } of wide) for (const b of walkInShops(map)) {
    if (b.upstairs) continue;
    const s = shopOf(b, new StreetIndex(map))!.shop!, mart = openShop(b.id, s, new CollisionWorld());
    assert.ok(marksOf(map).some((m) => m.mark === b.boutique && Math.hypot(m.x - mart.front.x, m.z - mart.front.z) < 0.01), `${b.id}: the mark is at the door`);
    n++;
  }
  assert.ok(n > 4);
});

test('in a long row the door of a shop is where it is mapped, and nothing stays in front of it', () => {
  const ring = [{ x: -60, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 12 }, { x: -60, z: 12 }];
  const road = { id: 1, name: 'Jl. Panjang', cls: 'residential', width: 6, pts: [{ x: -90, z: -5 }, { x: 90, z: -5 }], nodeIds: [1, 2], drivable: true, oneway: 0 };
  for (const x of [-50, 0, 45]) {
    const b = { id: 78, ring, use: 'shophouse', name: '', levels: 2, height: 7.7, boutique: 'barber' } as unknown as Building;
    const map = { roads: [road], buildings: [b], areas: [], waterways: [], pois: [{ id: 5, kind: 'shop', name: '', at: { x, z: 6 }, mark: 'barber', home: 78 }], radius: 200 } as unknown as MapData;
    assert.equal(walkInShops(map).size, 1);
    const col = new CollisionWorld(), mart = openShop(b.id, shopOf(b, new StreetIndex(map))!.shop!, col);
    assert.ok(Math.abs(mart.front.x - x) < 12, `${x}: the door is at ${mart.front.x.toFixed(0)}`);
    // The barber greets beside the door, inside and out of the way in, and walks freely from there to the chair.
    const [c] = mart.cashiers!, way = [c.greet!, c.via!, c];
    assert.ok(mart.cashiers!.length === 1 && Math.hypot(c.greet!.x - mart.front.x, c.greet!.z - mart.front.z) < 3 && !obbOverlap({ ...c.greet!, h: 0, hw: 0.25, hl: 0.25 }, mart.doorway));
    for (const i of [0, 1]) for (let k = 0; k <= 1; k += 0.05) {
      const q = { x: way[i].x + (way[i + 1].x - way[i].x) * k, z: way[i].z + (way[i + 1].z - way[i].z) * k };
      assert.ok(pointInPolygon(q, mart.room) && !col.blocked(q.x, q.z, 0.2), `free at ${q.x}, ${q.z}`);
    }
    col.addPost(mart.front.x, mart.front.z, 0.4, 0.8, 'shrub');
    col.addPost(mart.front.x + 6, mart.front.z, 0.4, 0.8, 'shrub');
    assert.deepEqual(col.inWay(mart).map((p) => p.x), [mart.front.x]);
  }
});

test('a shop whose street lies over the edge of its map has its door all the same', () => {
  const ring = [{ x: -3, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 10 }, { x: -3, z: 10 }];
  const road = { id: 1, name: 'Jl. Sebelah', cls: 'residential', width: 6, pts: [{ x: -50, z: -5 }, { x: 50, z: -5 }], nodeIds: [1, 2], drivable: true, oneway: 0 };
  const make = (town: boolean) => {
    const b = { id: 77, ring, use: 'shophouse', name: '', levels: 2, height: 7.7, boutique: 'barber' } as unknown as Building;
    return { roads: [], buildings: [b], areas: [], waterways: [], pois: [], radius: 200, ...(town ? { town: { roads: [road], buildings: [{ ...b }] } } : {}) } as unknown as MapData;
  };
  assert.deepEqual([make(false), make(true)].map((m) => walkInShops(m).size), [0, 1]);
});

test('the scene in a clothes shop: out of the fitting room once the clothes are on', () => {
  const play = (s: ShopScene, before: (t: number) => void = () => {}) => { const l: Led[] = []; for (let t = 0; t < 20; t += 1 / 30) { before(t); const at = s.step(1 / 30); if (!at) return l; l.push(at); } throw new Error('never over'); };
  const smooth = (l: Led[]) => { for (let i = 1; i < l.length; i++) assert.ok(Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z) < 0.12, 'no jump'); };
  const booth = { x: 0, z: 0, h: 0, out: { x: 0.3, z: 1.1 }, storey: 0, open: 0 };
  let on = false, most = 0;
  const out = play(leaveBooth(booth, () => on), (t) => { if (t < 2) assert.ok(booth.open === 0, 'the curtain waits for the clothes'); else on = true; most = Math.max(most, booth.open); });
  smooth(out);
  assert.ok(most > 0.99 && booth.open === 0, 'drawn aside and shut again');
  assert.ok(Math.hypot(out[0].x, out[0].z) < 1e-6 && Math.hypot(out.at(-1)!.x - 0.3, out.at(-1)!.z - 1.1) < 1e-3 && Math.abs(out.at(-1)!.h) < 0.05);
  assert.ok(play(leaveBooth(booth, () => false)).length < 30 * 9, 'not for ever');
  const gone = leaveBooth(booth, () => true);
  for (let i = 0; i < 40; i++) gone.step(1 / 30);
  gone.skip();
  assert.ok(gone.step(1 / 30) === null && booth.open === 0);
});

test('a barber and a clothes shop mapped in one building: clothes on the ground floor, the barber above, both marks where they are mapped', async () => {
  for (const [id, lat, lon, home] of [['jaksel', -6.226943, 106.854763, 482377710], ['jaksel', -6.20138, 106.782544, 505708822]] as const) {
    const proj = new Projection(lat, lon), wf = new WorldFrame(proj, new RigidFrame(0, 0, 1, 0));
    const map = addLandmarks(parseOsm(await packs[id].around({ lat, lon }, 350), proj, 350), wf, (p) => Math.hypot(p.x, p.z) < 330);
    const index = new StreetIndex(map), b = [...walkInShops(map, index)].find((o) => o.id === home)!, s = shopOf(b, index)!;
    assert.deepEqual([b.boutique, b.upstairs, s.shop!.storeys, !!s.shop!.upper], ['clothes', 'barber', 2, true]);
    const own = map.pois.filter((p) => p.home === home && isBoutique(p.mark)), marks = marksOf(map);
    for (const p of own) assert.ok(marks.some((m) => m.mark === p.mark && Math.hypot(m.x - p.at.x, m.z - p.at.z) < 0.01), `${p.mark}: where it is mapped`);
    const col = new CollisionWorld();
    col.addPolygon(hollow(b.ring, s.edge, s.room), b.height);
    const mart = openShop(b.id, s.shop!, col);
    drawn('two shops', (out) => buildBuilding(b, index, out as never, new CollisionWorld(), -1, () => {}, s));
    const y = mart.floor + mart.rise!;
    assert.deepEqual([kindAt(mart, mart.floor), kindAt(mart, y)], ['clothes', 'barber']);
    assert.deepEqual([mart.tills!.length, mart.cashiers!.map((c) => c.storey ?? 0)], [2, [0, 0, 1]], 'shoppers pay downstairs only');
    // Up the stairs, off them at the back, and round to the barber.
    const { a, b: head } = mart.stair!, L = Math.hypot(head.x - a.x, head.z - a.z), f = groundFloor(), barber = mart.cashiers![2].till.at;
    const ux = (head.x - a.x) / L, uz = (head.z - a.z) / L, off = { x: head.x + ux * 0.6, z: head.z + uz * 0.6 }, side = (barber.x - head.x) * uz - (barber.z - head.z) * ux;
    const turn = { x: off.x + uz * side, z: off.z - ux * side };
    let at = { x: a.x - ux * 0.5, z: a.z - uz * 0.5 }, high = mart.floor;
    for (const to of [a, head, off, turn, barber]) {
      const n = Math.ceil(Math.hypot(to.x - at.x, to.z - at.z) / 0.1), from = at;
      for (let k = 1; k <= n; k++) {
        at = { x: from.x + ((to.x - from.x) * k) / n, z: from.z + ((to.z - from.z) * k) / n };
        const st = stand(mart, at, f);
        assert.ok(st.ok && !col.blocked(at.x, at.z, 0.3, st.y), `${home}: free at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}, ${st.y.toFixed(1)} m up`);
        high = st.y;
      }
    }
    assert.ok(f.storey === 1 && Math.abs(high - y) < 1e-9);
    // The chairs are solid upstairs and not below, the tables of clothes below and not upstairs.
    const P = s.shop!, pen = new WallPen(P.wall), mid = (r: { u0: number; u1: number; v0: number; v1: number }) => pen.at(P.u0 + (r.u0 + r.u1) / 2, 0, -(r.v0 + r.v1) / 2);
    for (const c of P.upper!.islands) { const q = mid(c); assert.ok(col.blocked(q[0], q[2], 0.32, y)); }
    for (const c of P.plan.islands) { const q = mid(c); assert.ok(col.blocked(q[0], q[2], 0.32, mart.floor)); }
  }
});

test('two shoppers pay at the two tills of a clothes shop at once', (ctx) => {
  ctx.mock.method(Math, 'random', () => 0); // always the same shelves, so they are done at about the same time
  const { map } = wide.find(({ map }) => [...walkInShops(map)].some((o) => o.boutique === 'clothes'))!, index = new StreetIndex(map), col = new CollisionWorld();
  const b = [...walkInShops(map)].find((o) => o.boutique === 'clothes' && shopOf(o, index)?.shop)!, s = shopOf(b, index)!;
  col.addPolygon(hollow(b.ring, s.edge, s.room), b.height);
  const mart = openShop(b.id, s.shop!, col);
  const people = [0, 1].map(() => ({ p: Object.assign(new Person(), mart.front), v: new MartVisit(mart), at: 'going' }));
  for (let t = 0; t < 20; t += 1 / 30) for (const o of people) o.at = o.v.step(o.p, 1 / 30);
  for (const o of people) o.v.leave();
  const paying = new Set<object>();
  for (let t = 0; t < 60 && people.some((o) => o.at !== 'out'); t += 1 / 30) {
    for (const o of people) {
      o.at = o.v.step(o.p, 1 / 30);
      if (o.p.act === 'pay') for (const till of mart.tills!) if (till.by === o.v) paying.add(till);
    }
  }
  assert.ok(people.every((o) => o.at === 'out' && o.p.goods === BAG));
  assert.equal(paying.size, 2, 'one at each till');
  assert.equal(mart.tills!.reduce((n, t) => n + t.sold, 0), 2);
});

/** The first point of a street, alley or path that a building which is not raised over it stands on; null when there is none. */
function onStreet(map: { roads: import('../src/geo/types').Road[]; buildings: import('../src/geo/types').Building[] }): string | null {
  const solid = new Grid<import('../src/geo/types').Building>(16);
  for (const b of map.buildings) if (!b.open) solid.insert(b, Math.min(...b.ring.map((p) => p.x)), Math.min(...b.ring.map((p) => p.z)), Math.max(...b.ring.map((p) => p.x)), Math.max(...b.ring.map((p) => p.z)));
  for (const r of map.roads) {
    const hw = r.width / 2 - 0.05; // the street itself, a hair inside its sides
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      for (let d = 0; d <= l; d += 0.4) for (const o of [-hw, -hw / 2, 0, hw / 2, hw]) {
        const p = { x: a.x + ((b.x - a.x) * d) / l + nx * o, z: a.z + ((b.z - a.z) * d) / l + nz * o };
        const in_ = [...solid.query(p.x, p.z, p.x, p.z)].find((q) => pointInPolygon(p, q.ring));
        if (in_) return `${r.cls} ${r.id} under building ${in_.id} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`;
      }
    }
  }
  return null;
}

test('a street, alley or path passing through a building is cut out of it; the pieces stay', () => {
  const at = (x: number, z: number) => ({ lat: -6.2 - z / 110574, lon: 106.8 + x / (111320 * Math.cos((6.2 * Math.PI) / 180)) });
  const node = (id: number, x: number, z: number) => ({ id, ...at(x, z) });
  const way = (id: number, tags: Record<string, string>, pts: Array<[number, number, number]>) => ({ type: 'way' as const, id, tags, nodes: pts.map((p) => p[0]), geometry: pts.map(([n, x, z]) => node(n, x, z)) });
  const house = (id: number, x0: number, z0: number, x1: number, z1: number, tags = { building: 'house' }) =>
    way(id, tags, [[id * 10 + 1, x0, z0], [id * 10 + 2, x1, z0], [id * 10 + 3, x1, z1], [id * 10 + 4, x0, z1], [id * 10 + 1, x0, z0]]);
  const map = parseOsm({ elements: [
    house(1, -10, -6, 10, 6), // a narrow residential street runs through the middle (too narrow to raise the house over it)
    house(2, 30, -5, 40, 5), // an alley runs through it, off the middle
    house(3, 60, -6, 80, 6), // a gang goes in from the street and ends inside
    way(101, { highway: 'residential', width: '4' }, [[1001, -40, 0], [1002, 20, 0.5]]),
    way(102, { highway: 'footway', width: '1.5' }, [[1003, 33, -20], [1004, 33.5, 20]]),
    way(103, { highway: 'service', width: '3' }, [[1005, 70, 30], [1006, 70, 1]]),
    way(104, { highway: 'residential', width: '6' }, [[1007, 50, 30], [1005, 70, 30], [1008, 90, 30]]),
  ] }, new Projection(-6.2, 106.8), 500);
  assert.equal(onStreet(map), null);
  const of = (id: number) => map.buildings.filter((b) => b.id === id);
  // Two pieces each, one on either side, with the name and shop on the bigger one only.
  assert.equal(of(1).length, 2);
  assert.equal(of(2).length, 2);
  for (const id of [1, 2]) assert.ok(of(id).every((b) => b.origin) && of(id).filter((b) => b.tenants || b.name).length <= 1);
  const area = (id: number) => of(id).reduce((s, b) => s + signedArea(b.ring), 0);
  assert.ok(Math.abs(area(1) - (240 - 20 * (4 + 0.7))) < 4, `house 1: ${area(1)}`);
  assert.ok(Math.abs(area(2) - (100 - 10 * (1.5 + 0.4))) < 3, `house 2: ${area(2)}`);
  // The gang stops short of the wall; the house stays whole.
  assert.equal(of(3).length, 1);
  assert.ok(Math.abs(signedArea(of(3)[0].ring) - 240) < 1);
  const gang = map.roads.find((r) => r.id === 103)!;
  assert.ok(gang.pts.every((p) => p.z > 6 + 1.5), `gang ends at ${gang.pts.map((p) => p.z.toFixed(2))}`);
  assert.equal(gang.nodeIds[0], 1005, 'still joined to the street');
});

test('on the real maps no building stands on a street, an alley or a path, unless it is raised over it', () => {
  for (const l of SPOTS) {
    const raw = parseOsm(starts.get(l.id)!, new Projection(l.lat, l.lon));
    assert.equal(onStreet(raw), null, l.id);
  }
});

test('angkot and Jeklungko carry the code of a line of the part of the city they run in', () => {
  assert.equal(new Set(LINES.map((l) => l.code)).size, LINES.length);
  for (const id of Object.keys(CITIES) as CityId[]) for (const jak of [false, true]) assert.ok(linesIn(id, jak).length > 2, `${id} ${jak ? 'Jeklungko' : 'angkot'}`);
  assert.ok(LINES.every((l) => l.jak === l.code.startsWith('JAK') && l.from && l.to && l.areas.length));
  let seen = 0;
  for (let k = 0; k < 30; k++) {
    const t = new TrafficManager(worlds[0].routes, new DynamicWorld(), seededRandom(k + 7));
    t.areaAt = () => 'jaksel';
    t.focus = { x: 0, z: 0 };
    t.populate();
    for (const v of t.vehicles.filter((x) => isLine(x.def))) {
      seen++;
      assert.ok(linesIn('jaksel', v.def.livery === 'jeklungko').some((l) => l.code === v.code), `${v.def.livery} ${v.code}`);
    }
  }
  assert.ok(seen > 10, `${seen} angkot`);
  assert.equal(lineFare(1), 3500);
  assert.equal(lineFare(3), 10500);
});

test('an angkot at the end of its street turns round into the other lane: back and forth', () => {
  const a = { track: PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 300 }], 0.5), weight: 1, speed: 8 };
  const b = { track: PathTrack.fromPolyline([{ x: 3.2, z: 300 }, { x: 3.2, z: 0 }], 0.5), weight: 1, speed: 8 };
  const van = new TrafficVehicle('angkot', VEHICLE_DEFS.angkot, a, seededRandom(1));
  van.code = 'S01';
  van.s = a.track.length - 10;
  van.goOn([a, b]);
  const end = van.route.track.at(van.route.track.length);
  assert.ok(van.route !== a && Math.hypot(end.x - 3.2, end.z) < 2, `ends at ${end.x.toFixed(1)}, ${end.z.toFixed(1)}`);
  // Lanes 3 m apart leave no room for a wide turn (a real one would back up once): at least not on the spot.
  for (let s = 0; s < 30; s += 0.5) assert.ok(Math.abs(van.route.track.curvature(s)) < 1 / 1, `bend at ${s}`);
  // A taxi goes on its way instead.
  const taxi = new TrafficVehicle('taxi', VEHICLE_DEFS.taxi, a, seededRandom(1));
  taxi.s = a.track.length - 10;
  taxi.goOn([a, b]);
  assert.equal(taxi.route, a);
});

test('in an angkot there is no map: it keeps to its line, the driver lets the attendant off at a stop, Rp 3.500 each', () => {
  const world = new DynamicWorld(), traffic = new TrafficManager([], world), stops = new CabStops(world, () => null!);
  const cabs = new CabRide(world, traffic, { vehicles: [], take() {}, onRank: () => false } as unknown as StreetCars, { unattended: [], wayOf: () => null, take() {} } as unknown as AreaParking, stops);
  const route = { track: PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 3000 }], 0.5), weight: 1, speed: 9 };
  for (let k = 0; k < 6; k++) {
    const van = new TrafficVehicle(k % 2 ? 'jeklungko' : 'angkot', VEHICLE_DEFS[k % 2 ? 'jeklungko' : 'angkot'], route, seededRandom(k));
    van.code = k % 2 ? 'JAK31' : 'S01';
    van.fuel = 0.2;
    traffic.vehicles = [van];
    world.movers = [van];
    cabs.board(van);
    assert.ok(cabs.line && van.fuel === 1 && van.kept);
    cabs.leave(); // the attendant cannot say where
    let how: string | null = null, t = 0, stood = 0, wasStill = false;
    const from = van.s;
    for (; t < 600 && !how; t += 1 / 20) {
      how = cabs.update(1 / 20, null, [], () => null);
      traffic.update(1 / 20);
      const still = !!van.stop?.parked;
      if (still && !wasStill) stood++;
      wasStill = still;
      assert.equal(van.fuel, 1);
    }
    const [a, b] = CONFIG.angkot.stops;
    assert.ok(how === 'there' && cabs.passed >= a && cabs.passed <= b && stood === cabs.passed, `${how}: ${cabs.passed} stops, stood ${stood} times`);
    assert.ok(van.s - from > CONFIG.angkot.every[0] * cabs.passed * 0.8, `rode ${(van.s - from).toFixed(0)} m`);
    assert.ok(!van.kept && !van.hired);
  }
});

test('after a reload the attendant is still in the angkot or taxi, which goes on where it was', () => {
  const pts: P2[] = [{ x: 0, z: 0 }, ...Array.from({ length: 40 }, (_, i) => ({ x: 40 - 40 * Math.cos((i * Math.PI) / 78), z: 300 + 40 * Math.sin((i * Math.PI) / 78) })), { x: 1200, z: 340 }];
  const setUp = () => {
    const world = new DynamicWorld(), traffic = new TrafficManager([], world), stops = new CabStops(world, () => null!);
    return { world, traffic, cabs: new CabRide(world, traffic, { vehicles: [], take() {}, onRank: () => false } as unknown as StreetCars, { unattended: [], wayOf: () => null, take() {} } as unknown as AreaParking, stops) };
  };
  for (const secs of [3, 20, 33, 41, 47, 60]) {
    const a = setUp(), van = new TrafficVehicle('jeklungko', VEHICLE_DEFS.jeklungko, { track: PathTrack.fromPolyline(pts, 0.5), weight: 1, speed: 9 }, seededRandom(4));
    van.code = 'JAK31';
    a.traffic.vehicles = a.world.movers = [van];
    a.cabs.board(van);
    (a.cabs as unknown as { goal: number }).goal = 4;
    for (let t = 0; t < secs; t += 1 / 20) { assert.equal(a.cabs.update(1 / 20, null, [], () => null), null); a.traffic.update(1 / 20); }
    const saved = cleanRide(JSON.parse(JSON.stringify(a.cabs.save())))!;
    assert.ok(saved.line && saved.line.way.length < 200, `${saved.line?.way.length} numbers`);
    const b = setUp(), back = b.cabs.bringBack(saved, () => built) as TrafficVehicle;
    let built = false;
    b.world.movers = [back];
    const near = () => Math.hypot(back.axle.x - van.axle.x, back.axle.z - van.axle.z);
    assert.ok(b.cabs.cab === back && b.cabs.line && b.cabs.seat && near() < 0.1, `${near()} m from where it was`);
    assert.deepEqual([back.code, back.plate, back.color, b.cabs.passed, back.kept], ['JAK31', van.plate, van.color, a.cabs.passed, true]);
    // It waits for its street; a second reload meanwhile changes nothing.
    for (let t = 0; t < 5; t += 1 / 20) { assert.equal(b.cabs.update(1 / 20, null, [], () => null), null); b.traffic.update(1 / 20); }
    assert.ok(near() < 0.1);
    assert.deepEqual(b.cabs.save(), saved);
    built = true;
    let how: string | null = null, t = 0;
    for (; t < 400 && !how; t += 1 / 20) { how = b.cabs.update(1 / 20, null, [], () => null); b.traffic.update(1 / 20); }
    assert.ok(how === 'there' && b.cabs.passed === 4 && b.cabs.metres > a.cabs.metres + 50, `${how} after ${b.cabs.passed} stops`);
    const on = van.route.track.at(van.route.track.project(back.axle.x, back.axle.z));
    assert.ok(Math.hypot(on.x - back.axle.x, on.z - back.axle.z) < 2.2, 'along the same line');
  }
  // A taxi asks the way again, its meter running on.
  const road: Road = { id: 1, cls: 'tertiary', name: '', pts: [{ x: 0, z: 0 }, { x: 0, z: 900 }], nodeIds: [1, 2], width: 8, widthTagged: true, oneway: 0, sidewalk: false, drivable: true }, aim = { x: 0, z: 500 };
  const c = setUp(), taxi = c.cabs.bringBack(cleanRide({ key: 'taxi', color: 5, plate: 'B 1 A', skin: 3, x: -2, z: 100, h: 0, fuel: 0.5, metres: 1234 })!, () => true);
  const way = (p: P2) => ({ legs: [{ road, pts: [{ x: -2, z: p.z }, aim] }], beyond: [{ road, pts: [aim, { x: 0, z: 560 }] }], there: true });
  let how: string | null = null;
  assert.ok(c.cabs.cab === taxi && !c.cabs.line);
  for (let t = 0; t < 200 && !how; t += 1 / 20) { c.world.movers = [...c.cabs.vehicles, ...c.traffic.vehicles]; how = c.cabs.update(1 / 20, aim, [], way); c.traffic.update(1 / 20); }
  assert.ok(how === 'there' && c.cabs.metres > 1234 + 380 && c.cabs.metres < 1234 + 420, `${how} at ${c.cabs.metres}`);
  // Anything else than a ride is none.
  for (const bad of [null, 3, {}, { key: 'toString' }, { ...taxi, key: 'truck' }, { key: 'angkot', color: 1, plate: 'B', skin: 1, x: 0, z: 0, h: 0 }, { key: 'taxi', color: 1, plate: 'B', skin: 1, x: NaN, z: 0, h: 0 }]) assert.equal(cleanRide(bad), null);
});

test('one that is called stops with its nose just short of whoever called, on their side of the street', () => {
  const track = PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 400 }], 0.5), route = { track, weight: 1, speed: 9 };
  for (const key of ['taxi', 'bajaj', 'angkot', 'jeklungko']) for (const side of [2.6, 4, 0.2]) {
    const world = new DynamicWorld(), rnd = seededRandom(7), traffic = new TrafficManager([], world, rnd), stops = new CabStops(world, () => null as never, rnd);
    const v = new TrafficVehicle(key, VEHICLE_DEFS[key], route, rnd), me = { x: side, z: 60, r: 0.3 };
    traffic.vehicles.push(v);
    Object.assign(v, { s: 25 });
    v.axle = v.pose(25);
    const s = stopBy(v, me, HAIL.side, HAIL.right);
    assert.ok(s !== null, `${key} ${side}`);
    assert.equal(stopBy(v, { x: -4, z: 60 }, HAIL.side, HAIL.right), null, 'not from the other side of the street');
    stops.caller = me;
    stops.call(v, s!);
    for (let t = 0; t < 14; t += 1 / 30) {
      if (t > 1 && t < 1.03) me.z += 3; // walks on a little meanwhile
      world.movers = [v];
      world.people = [me];
      world.self = me;
      v.update(1 / 30, world);
      stops.update(1 / 30, [v]);
    }
    assert.ok(v.stop?.parked, `${key} ${side}: stands there`);
    const b = v.body(), ahead = (me.x - b.x) * Math.sin(b.h) + (me.z - b.z) * Math.cos(b.h) - b.hl;
    assert.ok(ahead > 0.6 && ahead < 2.6, `${key} ${side}: ${ahead.toFixed(1)} m ahead of its bumper`);
  }
});

test('knocked over by a vehicle: down, a moment on the ground, sitting up and to the feet, then on they go', () => {
  const p = Object.assign(new Person(), { x: 0, z: 5 }), v = new TrafficVehicle('taxi', VEHICLE_DEFS.taxi, { track: PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 90 }], 0.5), weight: 1, speed: 9 }, seededRandom(3));
  knockOver(p, v);
  const col = new CollisionWorld(), world = new DynamicWorld(), stages: number[] = [];
  let t = 0;
  for (; t < 10 && p.scare; t += 1 / 30) {
    stages.push(floorStage(p.scare.down!));
    flee(p, 1 / 30, col, world);
    assert.equal(p.speed, 0);
  }
  const k = CONFIG.knock;
  assert.ok(Math.abs(t - k.fall - k.lie - k.rise) < 0.1 && k.rise > 2, `${t.toFixed(1)} s`);
  assert.ok(stages.every((s, i) => !i || s >= stages[i - 1]) && stages.filter((s) => s === 1).length > 30, 'over, lying, up');
  // On the way up: sitting first (hips on the ground, body upright), then a squat, then standing.
  const down = [0.13, -0.9, -Math.PI / 2, 0, 0, 0, 0.13, -1.5, 0, 0.13, -1.5, 0, 0, 0, 0, 0, 0, 0, 0], up = [0.9, 0, 0, 0, 0, 0, 0.08, 0, 0, 0.08, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const at = (u: number) => getUp(u, down, up);
  assert.deepEqual([at(0), at(1)], [down, up]);
  assert.ok(at(0.45)[0] < 0.15 && at(0.45)[2] > -0.4, 'sits');
  assert.ok(at(0.72)[0] > 0.25 && at(0.72)[0] < 0.55 && at(0.72)[2] > 0.4, 'squats, leaning forward');
  for (let u = 0; u <= 1; u += 0.01) for (const i of [6, 9]) assert.ok(at(u)[i] > 0.06, 'no foot through the ground');
});

test('people on foot wave an angkot or Jeklungko down too, and ride along', () => {
  const world = new DynamicWorld(), rnd = seededRandom(9);
  const track = PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 900 }], 0.5), route = { track, weight: 1, speed: 9 };
  const lot = worlds[0].lot, side = [{ x: 4.5, z: 0 }, { x: 4.5, z: 900 }];
  const people = new PedestrianManager([side.map((p) => ({ x: p.x, z: p.z + 200 }))], lot, new CollisionWorld(), world, rnd);
  people.populate();
  people.walkers = people.walkers.filter((w) => !w.vendor && !w.rest).slice(0, 6);
  people.walkers.forEach((w, i) => { w.jogger = i % 2 === 0; w.cabIn = 0; });
  const traffic = new TrafficManager([], world, rnd), stops = new CabStops(world, () => people, rnd);
  const rode = new Set<object>();
  let joggers = 0;
  for (let t = 0; t < 900 && rode.size < 3; t += 1 / 20) {
    if (traffic.vehicles.length < 2 && t % 20 < 0.05) {
      const key = rnd() < 0.5 ? 'angkot' : 'jeklungko', v = new TrafficVehicle(key, VEHICLE_DEFS[key], route, rnd);
      v.code = key === 'angkot' ? 'M08' : 'JAK10';
      traffic.vehicles.push(v);
    }
    world.movers = [...traffic.vehicles];
    world.people = people.obstacles({ x: 500, z: 0 });
    traffic.update(1 / 20);
    stops.update(1 / 20, traffic.vehicles);
    people.update(1 / 20, { x: 0, z: 400 });
    for (const w of people.walkers) if (w.cab === 'in' && !rode.has(w)) {
      rode.add(w);
      if (w.jogger) joggers++;
      assert.ok(!w.visible, 'out of sight in the van');
    }
  }
  assert.ok(rode.size >= 2, `${rode.size} rode`);
  console.log(`  ${rode.size} rode an angkot, ${joggers} of them joggers`);
});

test('vests are chosen on the start screen, a clothes shop sells every outfit but the one worn, and what was put on stays on', () => {
  assert.deepEqual(VESTS.map((o) => o.price), [100_000, 100_000, 100_000]);
  assert.ok(VESTS.every((o) => o.look.vest !== undefined));
  const priced = (p: number) => OUTFITS.filter((o) => o.price === p && o.look.vest === undefined).length;
  assert.ok(priced(250_000) === 4 && priced(300_000) === 3);
  for (const o of OUTFITS) assert.deepEqual(shopOutfits(o.id), OUTFITS.filter((x) => x !== o));
  assert.equal(cleanCharacter({}).outfit, 'rompi-oranye');
  // The clothes of a saved game: an older save has none, a broken one something unknown.
  assert.deepEqual(cleanClothes(undefined, { outfit: 'fdr' }), ['fdr']);
  assert.deepEqual(cleanClothes(['fdr', 'nope', 7, 'fdr', 'rompi-biru'], { outfit: 'satpol-pp' }), ['satpol-pp', 'fdr', 'rompi-biru']);
  assert.equal(new Set(OUTFITS.map((o) => o.id)).size, 10);
  const [models, pictures, gear] = [readdirSync('public/cast'), readdirSync('public/avatars'), readdirSync('public/gear')];
  for (const o of OUTFITS) {
    assert.ok(models.includes(`${o.look.model}.glb`), `model of ${o.id}`);
    for (const g of [o.look.hat, ...o.look.tools!]) assert.ok(gear.includes(`${g}.glb`), `${g} of ${o.id}`);
    assert.ok(pictures.includes(`${o.id}.webp`), `picture of ${o.id}`);
    assert.equal(cleanCharacter({ name: 'Budi', outfit: o.id, minutes: 5 }).outfit, o.id);
  }
  // A vest goes with its hat or without one; the other outfits keep theirs.
  for (const o of OUTFITS) for (const hat of [true, false]) {
    const c = cleanCharacter({ name: 'Budi', outfit: o.id, hat, minutes: 5 }), on = hat || !VESTS.includes(o);
    assert.deepEqual([c.hat, worn(c).look.hat, worn(c).look.model], [on, on ? `hat-${o.id}` : undefined, `mc-${o.id}`]);
    assert.ok(pictures.includes(`${pictureOf(o.id, hat)}.webp`), `picture of ${o.id}, hat ${hat}`);
  }
  assert.ok(cleanCharacter({ outfit: 'rompi-biru' }).hat, 'an older save has none of this');
});

test('clothes can be put together from pieces of every outfit, bought one by one', () => {
  const gear = readdirSync('public/gear'), pictures = readdirSync('public/avatars');
  for (const p of PARTS) for (const x of PIECES[p]) {
    assert.ok(EN[x.label] || x.label === 'Lightstick' || OUTFITS.some((o) => o.label === x.label), `English for ${x.label}`);
    if (x.id) assert.ok(pictures.includes(`part-${p}-${x.id}.webp`), `picture of ${p} ${x.id}`);
    if (p !== 'bottom' && p !== 'shoes') continue;
    // Its model is there, also of trousers and shoes that belong to no outfit.
    const model = worn({ outfit: 'fdr', mix: { ...setOf('fdr'), [p]: x.id } }).look.model!;
    for (const file of model.split('+')) assert.ok(existsSync(`public/cast/${file}.glb`), file);
    if (!OUTFITS.some((o) => o.id === x.id)) assert.ok(model.includes(`mc-${x.id}`), `${x.id} is worn as itself`);
  }
  const prices = (p: 'bottom' | 'shoes', of: RegExp) => PIECES[p].filter((x) => of.test(x.label)).map((x) => x.price);
  assert.deepEqual([prices('bottom', /pendek/), prices('shoes', /bot/), prices('shoes', /Convirse/)], [[50_000, 50_000, 50_000, 50_000], [50_000, 50_000], [45_000, 45_000]]);
  for (const o of OUTFITS) {
    const set = setOf(o.id), sum = PARTS.reduce((n, p) => n + PIECES[p].find((x) => x.id === set[p])!.price, 0);
    assert.ok(sum > o.price, `${o.id} in pieces costs more than the set`);
    // A whole uniform has a baton at the thigh besides the detector; in pieces it is one or the other.
    const both = o.attribute === 'baton';
    assert.deepEqual(dressed(set), { outfit: o.id, hat: true, mix: both ? set : null }, 'all of one outfit is that outfit');
    assert.deepEqual([hasPiece([o.id], 'tool', 'detector'), hasPiece([o.id], 'tool', 'baton')], [both, both]);
    assert.ok(PARTS.every((p) => hasPiece([o.id], p, set[p])));
  }
  assert.deepEqual(dressed(setOf('rompi-biru', false)), { outfit: 'rompi-biru', hat: false, mix: null });
  const mix: Mix = { hat: 'fdr', top: 'rompi-biru', bottom: 'dishub-formal', shoes: 'satpol-pp', tool: 'baton' };
  const c = cleanCharacter(JSON.parse(JSON.stringify({ name: 'Budi', outfit: 'fdr', mix, minutes: 5 })));
  assert.deepEqual([c.outfit, c.mix, wearing(c)], ['rompi-biru', mix, mix]);
  const { look, tag } = worn(c);
  assert.deepEqual([look.model, look.hat, tag, look.tools], ['mc-rompi-biru+mc-dishub-formal+mc-satpol-pp', 'hat-fdr', 'PARKIR', ['baton']]);
  for (const g of [look.hat, ...look.tools!]) assert.ok(gear.includes(`${g}.glb`));
  assert.equal(worn({ ...c, mix: { ...mix, hat: '' } }).look.hat, undefined);
  for (const bad of [7, {}, { ...mix, top: 'x' }, { ...mix, shoes: 'dishub-formal' }]) assert.equal(cleanCharacter({ outfit: 'fdr', mix: bad as Mix }).mix, null);
  // Begun without the hat: the vest is theirs, its hat is not, until it is bought.
  const bare = cleanClothes(null, { outfit: 'rompi-biru', hat: false });
  assert.deepEqual(PARTS.map((p) => hasPiece(bare, p, setOf('rompi-biru')[p])), [false, true, true, true, true]);
  assert.deepEqual(cleanClothes([...bare, 'hat:rompi-biru'], { outfit: 'rompi-biru' }), ['rompi-biru']);
  assert.deepEqual(cleanClothes(['rompi-biru'], { outfit: 'rompi-biru', hat: false }), ['rompi-biru'], 'taken off, still theirs');
  // What is worn is theirs; the last missing piece makes a set whole.
  const has = cleanClothes(['rompi-oranye', 'hat:nope', 'top:fdr'], c);
  assert.deepEqual(has, ['rompi-oranye', 'hat:fdr', 'top:rompi-biru', 'top:fdr', 'bottom:dishub-formal', 'shoes:satpol-pp', 'tool:baton']);
  // Detector and baton were sold as one at first.
  assert.equal(cleanCharacter({ outfit: 'fdr', mix: { ...mix, tool: 'satpol-pp' } }).mix!.tool, 'detector');
  assert.deepEqual(cleanClothes(['tool:satpol-pp'], { outfit: 'fdr' }), ['fdr', 'tool:detector', 'tool:baton']);
  assert.deepEqual(cleanClothes(has, c), has);
  assert.deepEqual(cleanClothes([...has, 'hat:rompi-biru'], c).slice(0, 2), ['rompi-oranye', 'rompi-biru']);
});

test('a whole outfit costs less with pieces of it bought before', () => {
  const price = (id: string, ...has: string[]) => outfitPrice(cleanClothes(has, { outfit: 'rompi-oranye' }), outfitById(id));
  for (const o of OUTFITS) {
    assert.equal(price(o.id), o.id === 'rompi-oranye' ? 0 : o.price, 'what came with another outfit takes nothing off');
    const set = setOf(o.id);
    for (const p of PARTS) {
      const x = PIECES[p].find((y) => y.id === set[p])!;
      assert.equal(outfitPrice([`${p}:${x.id}`], o), o.price - x.price + 15_000);
      assert.ok(outfitPrice([`${p}:${x.id}`], o) < o.price);
    }
  }
  assert.equal(price('dishub-putih', 'hat:dishub-putih'), 255_000);
  assert.equal(price('dishub-putih', 'hat:dishub-putih', 'shoes:satpol-pp'), 210_000, 'also a piece listed under another outfit');
  assert.equal(price('dishub-putih', 'hat:fdr', 'shoes:boot-black'), 300_000, 'not of this outfit');
  assert.equal(price('satpol-pp', 'tool:detector', 'tool:baton'), 195_000);
  assert.equal(price('dishub-putih', 'hat:dishub-putih', 'top:dishub-putih', 'bottom:dishub-putih', 'shoes:satpol-pp'), 15_000, 'never below that');
  assert.equal(price('dishub-putih', 'dishub-putih'), 0);
  // Begun in a vest without its hat: as with the hat, for the other vests.
  const bare = cleanClothes(null, { outfit: 'rompi-biru', hat: false });
  assert.deepEqual(VESTS.map((o) => outfitPrice(bare, o)), [100_000, 15_000, 100_000]);
  assert.equal(outfitPrice([...bare, 'hat:rompi-oranye'], VESTS[0]), 90_000);
});

test('stamina is gone after five minutes of running and back after five of rest', () => {
  const s = new Stamina(), go = (seconds: number, running: boolean) => { let out = 0; for (let i = 0; i < seconds * 60; i++) if (s.update(1 / 60, running)) out++; return out; };
  assert.equal(go(150, true), 0);
  assert.ok(Math.abs(s.left - 0.5) < 1e-3 && !s.spent, 'evenly');
  assert.equal(go(151, true), 1, 'said once');
  assert.ok(s.left === 0 && s.spent);
  go(29, false);
  assert.ok(s.spent, 'not enough back yet');
  go(2, false);
  assert.ok(!s.spent);
  go(270, false);
  assert.equal(s.left, 1);
  for (const bad of [undefined, NaN, 'x']) { s.reset(bad); assert.deepEqual([s.left, s.spent], [1, false]); }
  s.reset(0.05, true);
  assert.ok(s.spent);
});

test('a shoe shop sells every pair but the one worn, put on with the clothes they wear', () => {
  const pictures = readdirSync('public/avatars');
  for (const x of PIECES.shoes) assert.ok(pictures.includes(`shoes-${x.id}.webp`), `picture of ${x.id}`);
  for (const o of OUTFITS) for (const hat of [true, false]) {
    const me = cleanCharacter({ name: 'Budi', outfit: o.id, hat }), on = wearing(me), offer = shopShoes(me);
    assert.deepEqual(offer, PIECES.shoes.filter((x) => x.id !== on.shoes));
    for (const x of offer) {
      const c = cleanCharacter({ ...me, ...dressed({ ...on, shoes: x.id }) });
      assert.deepEqual(wearing(c), { ...on, shoes: x.id }, 'nothing else changes');
      const has = cleanClothes(cleanClothes(null, me), c);
      assert.ok(hasPiece(has, 'shoes', x.id) && hasPiece(has, 'shoes', on.shoes), 'the old pair is still theirs');
      assert.ok(!shopShoes(c).includes(x) && shopShoes(c).some((y) => y.id === on.shoes));
    }
  }
});

test('a barber has eleven haircuts, all but the one they have on offer, each for its price', () => {
  assert.deepEqual(HAIRCUTS.map((x) => x.label), ['Buzz Cut', 'Low Taper Fade', 'Two Block', 'Comma Hair', 'Mohawk', 'Modern Mullet', 'Pompadour', 'Dreadlocks', 'Man Bun', 'Afro Cut', 'Bald']);
  for (const x of HAIRCUTS) assert.equal(x.price, /Afro|Dread|Pompa|Bun|Mullet/.test(x.label) ? 40_000 : 35_000, x.label);
  const pictures = readdirSync('public/avatars'), me = cleanCharacter({ name: 'Budi', outfit: 'satpol-pp' });
  assert.ok(me.hairStyle === 'none' && shopHaircuts(me).length === 11 && !worn(me).look.haircut);
  for (const x of HAIRCUTS) {
    assert.ok(pictures.includes(`hair-${x.id}.webp`), `picture of ${x.id}`);
    const c = cleanCharacter({ ...me, hairStyle: x.id });
    assert.ok(!shopHaircuts(c).includes(x) && shopHaircuts(c).length === 10);
    assert.deepEqual([worn(c).look.haircut, worn(c).look.model], [x.id, `mc-satpol-pp@${x.id}`]);
    // Other clothes later do not change it, and it is on in clothes of several outfits too.
    const mixed = cleanCharacter({ ...c, ...dressed({ ...wearing(c), top: 'fdr', hat: '' }) });
    assert.ok(mixed.hairStyle === x.id && worn(mixed).look.model!.endsWith(`@${x.id}`));
  }
  assert.equal(cleanCharacter({ name: 'Budi', hairStyle: 'nope' }).hairStyle, 'none');
  // Nine colours, natural black unless dyed; the cut they have is on offer again in another one.
  assert.deepEqual(HAIR_COLOURS.map((x) => EN[x.label]), ['Natural Black', 'Dark Brown', 'Medium Brown', 'Light Brown', 'Ash Brown', 'Blonde', 'Platinum Blonde', 'Grey', 'Silver']);
  assert.ok(me.hairColor === 'black' && cleanCharacter({ ...me, hairColor: 'green' }).hairColor === 'black');
  for (const c of HAIR_COLOURS) {
    for (const x of HAIRCUTS) assert.ok(pictures.includes(`${hairPicture(x.id, c.id)}.webp`), `picture of ${x.id} in ${c.id}`);
    const on = cleanCharacter({ ...me, hairStyle: 'mohawk', hairColor: c.id });
    assert.deepEqual([on.hairColor, worn(on).look.hair, cleanCharacter({ ...on, ...dressed(wearing(on)) }).hairColor], [c.id, c.tone, c.id]);
    assert.equal(shopHaircuts(on).length, 10);
    assert.equal(shopHaircuts(on, c.id === 'grey' ? 'black' : 'grey').length, 11);
  }
  assert.ok(!dyeable('bald') && shopHaircuts({ ...me, hairStyle: 'bald' }, 'grey').length === 10);
});

test('the head under every haircut is round: one smooth skull from the forehead to the nape', () => {
  const g = scalp('bald'), p = g.attributes.position, n = g.attributes.normal, mid = { x: -0.007, y: 0.235, z: 0.075 };
  let low = Infinity, high = -Infinity, back = Infinity;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i) - mid.x, p.getY(i), p.getZ(i) - mid.z], out = n.getX(i) * x + n.getY(i) * (y - mid.y) + n.getZ(i) * z;
    assert.ok(out > 0.06, `dented at ${x}, ${y}, ${z}`);
    [low, high, back] = [Math.min(low, y), Math.max(high, y), Math.min(back, z)];
  }
  assert.ok(low < 0.11 && high > 0.35 && back < -0.115, `${low} ${high} ${back}`);
  // Every face lies as the skull does there: nothing sticks out. Only the edge turns in under the skin.
  const t = g.index!, edge = (k: number): boolean => [0, 1, 2].some((j) => g.attributes.aCut.getX(t.getX(k * 3 + j)) < 1), face = (k: number) => {
    const [a, b, c] = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, t.getX(k * 3 + j)));
    return b.sub(a).cross(c.sub(a));
  };
  for (let k = 0; k < t.count / 3; k++) {
    const f = face(k);
    if (f.length() < 1e-9) continue;
    const a = new Vector3().fromBufferAttribute(n, t.getX(k * 3));
    assert.ok(f.normalize().dot(a) > (edge(k) ? 0.6 : 0.97), `bent at face ${k}`);
  }
});

test('a haircut sits on the skull, leaves the eyes free, and fits under a hat', () => {
  const size = (id: string, hat = false) => {
    const g = hairShape(id, hat);
    if (!g) return null;
    const p = g.attributes.position, out = { tris: g.index!.count / 3, high: -Infinity, low: Infinity, eyes: 0 };
    for (const i of new Set(g.index!.array)) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      assert.ok([x, y, z].every(Number.isFinite) && Math.hypot(x, y - 0.235, z - 0.075) < 0.34, `${id}: ${x}, ${y}, ${z}`);
      out.high = Math.max(out.high, y);
      out.low = Math.min(out.low, y);
      if (Math.abs(x) < 0.05 && y > 0.17 && y < 0.225 && z > 0.12) out.eyes++;
    }
    return out;
  };
  const all = Object.fromEntries(HAIRCUTS.map((x) => [x.id, size(x.id)]));
  assert.ok(all.bald === null && all['buzz-cut'] === null, 'only stubble, or not even that');
  for (const { id } of HAIRCUTS) {
    const s = all[id], hat = size(id, true);
    if (!s || !hat) continue;
    assert.ok(s.tris > 3000 && s.tris < 30_000, `${id}: ${s.tris} triangles`);
    assert.ok(s.eyes === 0, `${id}: ${s.eyes} points over the eyes`);
    assert.ok(hat.high < 0.358, `${id}: ${hat.high} under a hat`);
  }
  assert.ok(all.mohawk!.high > 0.4 && all.pompadour!.high > 0.39 && all['afro-cut']!.high > 0.41);
  assert.ok(all['modern-mullet']!.low < 0.07 && all.dreadlocks!.low < 0.08 && all['two-block']!.low > 0.15);
});

test('every lock of a haircut is lit, lies along its strands and swings only if it is loose; the first half of them is the same hair', () => {
  for (const { id } of HAIRCUTS) {
    const g = hairShape(id);
    if (!g) continue;
    const { position: p, normal: n, aAlong: l, aHair: h } = g.attributes;
    let most = 0;
    for (let i = 0; i < p.count; i++) {
      const light = h.getY(i), t = h.getZ(i), loose = h.getW(i);
      assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3 && Math.abs(Math.hypot(l.getX(i), l.getY(i), l.getZ(i)) - 1) < 1e-3, `${id}: ${i}`);
      assert.ok(light > 0.05 && light <= 1.001 && t >= 0 && t <= 1 && loose >= 0 && loose < 1.4, `${id}: ${light} ${t} ${loose}`);
      if (t === 0) assert.ok(loose === 0, 'held at the root');
      most = Math.max(most, loose);
    }
    assert.ok(/mullet|dread|comma/.test(id) ? most > 0.7 : /low-taper|mohawk|afro/.test(id) ? most < 0.4 : true, `${id} swings ${most}`);
    // Fewer are drawn from afar: as wide and as high as all of them.
    const reach = (to: number) => { let hi = -Infinity, lo = Infinity; for (let i = 0; i < to; i++) { const y = p.getY(g.index!.getX(i)); hi = Math.max(hi, y); lo = Math.min(lo, y); } return [hi, lo]; };
    const [a, b] = [reach(g.index!.count), reach(Math.floor(g.index!.count / 2))];
    assert.ok(Math.abs(a[0] - b[0]) < 0.02 && Math.abs(a[1] - b[1]) < 0.04, `${id}: ${a} ${b}`);
  }
  assert.ok(detail(1, 400) === 1 && detail(0.25, 60) < 0.2 && detail(0.25, 60) > 0.1);
});

test('strands stay as dense on every smaller size of their sheet, and a rope has no holes', () => {
  const all = shrink(paintStrands(256)), full = (s: (typeof all)[number], strip: number) => {
    const col = s.w / STRIP.count; let n = 0;
    for (let y = 0; y < s.h; y++) for (let x = strip * col; x < (strip + 1) * col; x++) if (s.data[(y * s.w + x) * 4 + 3] > 127) n++;
    return n / (col * s.h);
  };
  assert.ok(all.length >= 4);
  for (let strip = 0; strip < STRIP.count; strip++) for (const s of all.slice(0, 3)) assert.ok(Math.abs(full(s, strip) - full(all[0], strip)) < 0.12, `strip ${strip} at ${s.w}: ${full(s, strip)} of ${full(all[0], strip)}`);
  assert.ok(all.every((s) => full(s, STRIP.rope) === 1));
});

test('loose hair lags behind a start, a stop and a jump, comes to rest, and never flies off', () => {
  const s = new HairSwing(), dt = 1 / 60;
  let z = 0, y = 1.5, far = 0, back = 0, ahead = 0;
  const go = (v: number, secs: number, up = 0) => { for (let t = 0; t < secs; t += dt) { z += v * dt; y = 1.5 + (up ? Math.max(0, up * t - 4.9 * t * t) : 0); s.step([0, y, z], dt); far = Math.max(far, Math.hypot(...s.at)); back = Math.min(back, s.at[2]); ahead = Math.max(ahead, s.at[2]); } };
  go(0, 1);
  assert.ok(Math.hypot(...s.at) < 1e-9, 'still while they stand');
  go(6, 1);
  assert.ok(back < -0.01, `back ${back}`);
  ahead = 0;
  go(0, 1.5);
  assert.ok(ahead > 0.005 && Math.hypot(...s.at) < 0.002, `on ahead ${ahead}, then at rest ${s.at}`);
  go(0, 1, 4);
  assert.ok(far <= MOST + 1e-9);
  go(0, 1.5);
  s.step([500, 1.5, 0], dt);
  assert.ok(Math.hypot(...s.at) === 0, 'put down elsewhere: no swing');
  for (const slow of [0.1, 0.2]) { let x = 500; for (let i = 0; i < 40; i++) { x += slow * 5; s.step([x, 1.5, 0], slow); assert.ok(Math.hypot(...s.at) <= MOST + 1e-9); } }
});

test('into a barber\'s chair and out of it: no jumps, feet that stay where they stand, and nothing cuts it short', () => {
  for (const side of [1, -1]) for (const h of [0, 2.1]) {
    const at = (x: number, z: number) => ({ x: 5 + Math.cos(h) * x + Math.sin(h) * z, z: 7 - Math.sin(h) * x + Math.cos(h) * z });
    const chair = { ...at(0, 0), h, beside: at(side * 0.775, 0), out: h + side * 1.57, storey: 0 } as MartChair, from = { ...at(side * 2, -1), h: 1 };
    let here = false, t = 0, popup = 0;
    const { down, up, sit } = inChair(chair, from, [chair.beside], () => here), dt = 1 / 60, all: Led[] = [], lifts: number[] = [];
    const run = (s: ShopScene) => { for (;; t += dt) { if (t > 9) here = true; s.skip(); const l = s.step(dt); if (!l) return; all.push(l); lifts.push(chair.lift!); assert.ok(t < 60); } };
    run(down);
    assert.ok(t > 9 && sit.seated && chair.lift === 1 && chair.rest === 1, 'the popup waits for the barber, and for the chair to be up');
    for (; popup < 3; popup += dt) { const l = sit.step(dt); assert.ok(l.poise!.down === 1 && l.poise!.hands === 1 && sit.seated, 'stays seated'); all.push(l); lifts.push(1); }
    for (const f of all.at(-1)!.poise!.feet) assert.ok(Math.abs(f.up - (seatHigh(1) - SEAT.rest)) < 1e-6, 'both soles on the footrest');
    sit.leave(); sit.leave();
    run(up);
    assert.ok(sit.over && chair.lift! < 1e-6 && chair.rest! < 1e-6 && Math.hypot(all.at(-1)!.x - chair.beside.x, all.at(-1)!.z - chair.beside.z) < 0.02, 'the chair is as it was, and they stand beside it');
    const foot = (l: Led, i: 0 | 1) => { const f = l.poise!.feet[i]; return [l.x + Math.cos(l.h) * f.x + Math.sin(l.h) * f.z, f.up, l.z - Math.sin(l.h) * f.x + Math.cos(l.h) * f.z]; };
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1], b = all[i];
      assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < 1.6 * dt && Math.abs(Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h))) < 0.15, `no jump at ${i}`);
      assert.ok(Math.abs(lifts[i] - lifts[i - 1]) < 0.05);
      if (!a.poise || !b.poise) { if (a.poise || b.poise) assert.ok((a.poise ?? b.poise)!.down < 0.001 && (a.poise ?? b.poise)!.hands < 0.001, 'standing where it begins and ends'); continue; }
      for (const k of ['down', 'back', 'slide', 'lean', 'hands', 'shift'] as const) assert.ok(Math.abs(b.poise[k] - a.poise[k]) < 0.08, `${k} jumps at ${i}`);
      for (const f of [0, 1] as const) {
        const p = foot(a, f), q = foot(b, f), d = Math.hypot(q[0] - p[0], q[2] - p[2]);
        assert.ok(d < 0.05 && Math.abs(q[1] - p[1]) < 0.03 && q[1] >= 0, 'no foot jumps or goes through the floor');
        if (p[1] < 1e-4 && q[1] < 1e-4) assert.ok(d < 0.002, `a foot on the floor slides ${d}`);
      }
    }
  }
});

test('a passer-by has their hair cut when the chair is free, gets up for the attendant, and leaves it as it was', () => {
  const ring = [{ x: -5, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 12 }, { x: -5, z: 12 }];
  const road = { id: 1, name: 'Jl. Cukur', cls: 'residential', width: 6, pts: [{ x: -90, z: -5 }, { x: 90, z: -5 }], nodeIds: [1, 2], drivable: true, oneway: 0 };
  const b = { id: 79, ring, use: 'shophouse', name: '', levels: 2, height: 7.7, boutique: 'barber' } as unknown as Building;
  const map = { roads: [road], buildings: [b], areas: [], waterways: [], pois: [], radius: 200 } as unknown as MapData;
  walkInShops(map);
  const col = new CollisionWorld(), mart = openShop(b.id, shopOf(b, new StreetIndex(map))!.shop!, col), c = mart.chairs![0];
  // From anywhere in the room there is a way to the chair round the others.
  const far = mart.room[2], near = { x: far.x + (c.x - far.x) * 0.1, z: far.z + (c.z - far.z) * 0.1 }, shut = (x: number, z: number) => col.blocked(x, z, 0.24, mart.floor);
  const way = wayThrough(mart.room, shut, near, c.beside);
  for (let i = 0, a = near; i < way.length; a = way[i++]) for (let k = 0; k <= 1; k += 0.05) {
    const q = { x: a.x + (way[i].x - a.x) * k, z: a.z + (way[i].z - a.z) * k };
    assert.ok(Math.hypot(q.x - near.x, q.z - near.z) < 0.3 || Math.hypot(q.x - c.beside.x, q.z - c.beside.z) < 0.3 || !shut(q.x, q.z), 'round what stands there');
  }
  assert.ok(BarberVisit.free(mart) && !BarberVisit.free(mart, mart.front) && BarberVisit.free(mart, { x: 0, z: -60 }));
  const p = Object.assign(new Person(), mart.front), v = new BarberVisit(mart);
  assert.ok(!BarberVisit.free(mart) && c.by === v);
  let sat = 0, at = 'going', last = { x: p.x, z: p.z };
  for (let t = 0; at !== 'out'; t += 1 / 30) {
    assert.ok(t < 90, 'comes out again');
    if (c.busy) c.tended = true;
    at = v.step(p, 1 / 30);
    if (at === 'in' && (sat += 1 / 30) > 5) v.leave();
    assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.08, 'no jump');
    last = { x: p.x, z: p.z };
  }
  const q = Object.assign(new Person(), mart.front), w = new BarberVisit(mart);
  for (let t = 0; t < 30; t += 1 / 30) w.step(q, 1 / 30);
  assert.ok(c.by === w && c.lift === 1);
  w.drop();
  assert.ok(BarberVisit.free(mart) && !c.busy && c.lift === 0 && c.rest === 0, 'taken away from it, the chair is free');
  assert.ok(sat > 5 && !p.poise && !c.by && !c.busy && c.lift! < 1e-6 && Math.hypot(p.x - mart.front.x, p.z - mart.front.z) < 0.2);
});

test('a barber has chairs at mirrors, no till and only the barber, no shoppers, and room to walk round', () => {
  for (const [W, D] of [[2.8, 3.4], [3.5, 5], [4.3, 4], [6, 8], [12, 11], [18, 9]]) {
    const p = planShop(W, D, 'barber', 3.2, 3)!, col = new CollisionWorld();
    assert.ok(p.islands.length >= (W < 4.2 ? 1 : 2) && !p.tills.length && !!p.bench === W >= 4.2 && !p.stair && !p.spots.length);
    for (const b of [...p.racks, ...p.islands]) assert.ok(b.u0 >= 0 && b.u1 <= W && b.v1 <= D, 'inside the room');
    for (const b of [...p.racks, ...p.islands, ...(p.bench ? [p.bench] : [])]) col.addRect(b.u0, b.v0, b.u1, b.v1, b.high);
    // From the door one gets beside every chair.
    const G = 0.1, seen = new Set<string>(), todo: Array<[number, number]> = [[Math.round((p.door[0] + p.door[1]) / 2 / G), 3]];
    while (todo.length) {
      const [i, k] = todo.pop()!, key = `${i},${k}`;
      if (seen.has(key) || i * G < 0.3 || i * G > W - 0.3 || k * G < 0.2 || k * G > D - 0.3 || col.blocked(i * G, k * G, 0.3)) continue;
      seen.add(key);
      todo.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]);
    }
    const free = [...seen].map((x) => x.split(',').map((y) => +y * G));
    for (const c of p.islands) assert.ok(free.some(([u, v]) => Math.hypot(u - (c.u0 + c.u1) / 2, v - (c.v0 + c.v1) / 2) < 0.85), `${W} x ${D}: to the chair at ${c.u0}, ${c.v0}`);
  }
});

test('an exported saved game is read back whole, and any other file is refused', () => {
  const shift: Omit<Required<LiveShift>, 'clothes' | 'y'> = {
    location: LOCATIONS[1].id, lat: -6.2, lon: 106.8, city: 'jakpus', lot: '-6.2,106.8', x: 12.5, z: -40, heading: 1.2, timeRemaining: -1, elapsed: 900, revenue: 432_000,
    transactions: [{ id: 't1', vehicleId: 'v1', vehicleType: 'motorcycle', bayId: 'B2', amount: 2000, tip: 500, startedAt: 3, paidAt: 9, status: 'paid' }],
    reputation: 71, risk: 12, incidents: 2, flashlight: true, blood: 7, stamina: 0.35, spent: false, smokes: { sticks: 11, puffs: 2 }, snacks: ['Chitoto'], fullAttire: ['fdr', 'rompi-biru'], separateOutfit: ['shoes:boot-black'], spot: '', pin: { x: 5, z: -6 },
    loans: [{ key: 'scooter', color: 0xff0000, plate: 'B 1234 XYZ', skin: 1, x: 3, z: 4, h: 0.5, ridden: true, hits: [1, 1, 0], fuel: 0.4 }],
    ride: { key: 'angkot', color: 1, plate: 'B 1 A', skin: 2, x: 3, z: 4, h: 1, fuel: 1, metres: 300, line: { code: 'S01', way: [3, 4, 3, 90], from: 0, aside: -0.5, speed: 8, passed: 1, goal: 3, next: 20, dwell: 0, arrived: false, short: null, stop: null } },
  };
  const player = { name: 'Budi', outfit: 'fdr', hat: true, mix: null, hairStyle: 'two-block', hairColor: 'ash-brown', minutes: 0, summary: { bestRevenue: 1_250_000, category: '5 min', lastRevenue: 90_000, lastRating: 3, totalSessions: 4, reputation: 62 }, location: shift.location, savedAt: 5, shift };
  const file = (p: unknown, more = {}) => JSON.stringify({ game: 'dua-ribu-bang', version: 1, player: p, ...more });
  assert.deepEqual(readExport(file(player)), player);
  for (const bad of ['', 'nope', 'null', '[]', '{}', file(null), file(player, { game: 'other' }), file(player, { version: 2 }), file({ ...player, shift: null }),
    file({ ...player, shift: { ...shift, timeRemaining: 60 } }), file({ ...player, shift: { ...shift, location: 'nowhere' } }), file({ ...player, shift: { ...shift, x: 'a' } })]) assert.equal(readExport(bad), null);
  // The results: 0 until there are any, and only the four shift lengths as a category.
  const none = { bestRevenue: 0, category: '', lastRevenue: 0, lastRating: 0, totalSessions: 0, reputation: 50 };
  for (const r of [undefined, null, {}, { bestRevenue: NaN, category: '7 min' }, { bestRevenue: -4, category: '0 min' }]) assert.deepEqual(cleanSummary(r), none);
  assert.deepEqual([5, 10, 15, 30, 0, 7].map(shiftCategory), ['5 min', '10 min', '15 min', '30 min', '', '']);
  for (const m of [5, 10, 15, 30]) assert.equal(cleanSummary({ category: shiftCategory(m) }).category, `${m} min`);
  assert.deepEqual(readExport(file({ ...player, summary: undefined }))!.summary, none, 'a file without results');
  // Damaged in places: those fall back, the rest stays.
  const odd = readExport(file({ ...player, outfit: 'x', hairStyle: 'x', shift: { ...shift, revenue: '<b>', transactions: [null, { amount: 'a' }], loans: [7, {}], smokes: null, pin: 3, fullAttire: 'fdr', separateOutfit: undefined, risk: -4 } }))!;
  assert.deepEqual([odd.outfit, odd.shift!.revenue, odd.shift!.transactions.length, odd.shift!.transactions[0].amount, odd.shift!.loans, odd.shift!.pin, odd.shift!.risk], ['rompi-oranye', 0, 1, 0, [], null, 0]);
  assert.deepEqual([odd.shift!.smokes, odd.shift!.fullAttire, odd.shift!.separateOutfit, odd.shift!.elapsed, odd.hairStyle], [{ sticks: 0, puffs: 0 }, ['rompi-oranye'], [], 900, 'none']);
  // Saved before haircuts, and with the clothes in one list: nothing bought is lost.
  const { fullAttire, separateOutfit, ...rest } = shift, before = readExport(file({ ...player, hairStyle: undefined, shift: { ...rest, clothes: [...separateOutfit, ...fullAttire] } }))!;
  assert.deepEqual([before.hairStyle, before.shift!.fullAttire, before.shift!.separateOutfit], ['none', fullAttire, separateOutfit]);
});

test('an exported file is encrypted, different every time, and refused when a single byte was changed', async () => {
  const text = JSON.stringify({ game: 'dua-ribu-bang', name: 'Budi é 🚗', revenue: 432_000 });
  const a = await sealSave(text), b = await sealSave(text);
  assert.ok((await openSave(a)) === text && (await openSave(b)) === text);
  assert.ok(!new TextDecoder('latin1').decode(a).includes('dua-ribu-bang'));
  assert.notDeepEqual(a.slice(4, 32), b.slice(4, 32), 'salt and nonce of its own');
  assert.notDeepEqual(a.slice(32), b.slice(32));
  for (let i = 0; i < a.length; i++) {
    const c = a.slice();
    c[i] ^= 1;
    assert.equal(await openSave(c), null, `byte ${i}`);
  }
  for (const bad of [new Uint8Array(0), a.slice(0, 40), a.slice(0, -1), new TextEncoder().encode(text)]) assert.equal(await openSave(bad), null);
});

test('the questions on the about page are the ones given to search engines, as many in each language', () => {
  const page = readFileSync('about-game.html', 'utf8'), plain = (x: string) => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const shown = [...page.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
  const told = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(page)![1]).mainEntity.map((q: { name: string; acceptedAnswer: { text: string } }) => [q.name, q.acceptedAnswer.text]);
  assert.deepEqual(shown, told);
  const [id, en] = page.split('<article class="t" lang="en">').map((x) => x.match(/<h3>/g)!.length);
  assert.ok(id === en && id >= 15);
});

test('a refresh shows again what was there; anything else opens the menu', () => {
  const now = 1_800_000_000_000, location = LOCATIONS[0].id;
  assert.deepEqual(cleanPage({ at: 'shift', paused: null }, now), { at: 'shift', paused: null });
  assert.deepEqual(cleanPage({ at: 'shift', paused: now - 60_000 }, now), { at: 'shift', paused: now - 60_000 }, 'Jeda stays Jeda');
  // Paused by clicking the refresh button, or by the page going away.
  for (const paused of [now - 200, now + 300, 'x']) assert.deepEqual(cleanPage({ at: 'shift', paused }, now), { at: 'shift', paused: null });
  assert.deepEqual(cleanPage({ at: 'over', location, why: 'x' }, now), { at: 'over', location, why: 'x' });
  const summary = { title: 'x', rating: 2, revenue: 5000, transactions: 2, cars: 1, motorcycles: 1, incidents: 0, reputation: 60, target: 0, targetStage: 0, targetCount: 0, bonus: 0 };
  assert.deepEqual(cleanPage({ at: 'summary', location, summary }, now), { at: 'summary', location, summary });
  for (const bad of [null, undefined, 7, {}, { at: 'menu' }, { at: 'over', location: 'nowhere', why: 'x' }, { at: 'over', location }, { at: 'summary', location },
    { at: 'summary', location, summary: { ...summary, cars: '<b>' } }, { at: 'summary', location, summary: { ...summary, rating: 9 } }]) assert.equal(cleanPage(bad, now), null);
});

test('a lake over several tiles is cut into pieces that make up the whole, without a shallow ridge between them', () => {
  const frame = new WorldFrame(new Projection(-6.2, 106.8), { ox: 0, oz: 0, ux: 1, uz: 0, apply: (p: P2) => p } as never);
  const lake = { id: 1, kind: 'water', ring: [{ x: -60, z: -30 }, { x: 70, z: -30 }, { x: 70, z: 30 }, { x: -60, z: 30 }] } as never;
  const [west, east] = [waterPiece(lake, { x0: -400, z0: -200, x1: 0, z1: 200 }, frame), waterPiece(lake, { x0: 0, z0: -200, x1: 400, z1: 200 }, frame)].map((l) => l[0]);
  assert.ok(Math.abs(Math.abs(signedArea(west.ring)) + Math.abs(signedArea(east.ring)) - 130 * 60) < 1);
  for (const a of [west, east]) {
    assert.equal(a.cut!.filter(Boolean).length, 1);
    a.ring.forEach((p, i) => assert.equal(a.cut![i], p.x === 0 && a.ring[(i + 1) % a.ring.length].x === 0));
  }
  assert.equal(waterPiece(lake, { x0: 200, z0: -200, x1: 600, z1: 200 }, frame).length, 0);
  const world = new CollisionWorld();
  for (const a of [west, east]) world.addWater(a.ring, a, a.cut);
  const deep = world.depthAt(-30, 0);
  assert.ok(deep > 1);
  for (let x = -5; x <= 5; x += 0.25) assert.ok(Math.abs(world.depthAt(x, 0) - deep) < 1e-6, `at ${x}`);
  assert.equal(world.depthAt(0, 35), 0);
});

test('a waterside is walled in the city and earth in the country, without short bits of either', () => {
  const line = [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 400, z: 0 }];
  const along = (isCity: (x: number) => boolean | null) => { const f = cityAlong(line, false, (p) => isCity(p.x)); return (x: number) => (x < 100 ? f(0, x / 100) : f(1, (x - 100) / 300)); };
  let is = along((x) => x < 200);
  assert.deepEqual([50, 150, 250, 390].map(is), [true, true, false, false]);
  is = along((x) => !(x > 90 && x < 115)); // a short gap in the city
  assert.ok([80, 95, 105, 120].every(is));
  is = along((x) => x > 90 && x < 115); // one house in the country
  assert.ok([80, 95, 105, 120].every((x) => !is(x)));
  is = along((x) => (x > 380 ? null : x > 360)); // goes on in the next tile
  assert.deepEqual([350, 370].map(is), [false, true]);
  // Round a pond the first and last bit belong together.
  const ring = [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 100 }, { x: 0, z: 100 }];
  const round = cityAlong(ring, true, (p) => !(p.x + p.z < 15));
  assert.ok(round(0, 0.01) && round(3, 0.99));
  const corner = cityAlong(ring, true, (p) => p.x + p.z < 30);
  assert.ok(corner(0, 0.01) && corner(3, 0.99) && !corner(1, 0.5));
});

test('a river is 100 m deep: the attendant floats, and the dam along it holds up people and vehicles', () => {
  const world = new CollisionWorld(), ring = [{ x: -200, z: 0 }, { x: 200, z: 0 }, { x: 200, z: 20 }, { x: -200, z: 20 }];
  assert.ok(isRiver({ id: 1, kind: 'water', ring, river: true }) && !isRiver({ id: 2, kind: 'water', ring }));
  assert.ok(isRiver({ id: 3, pts: [], width: 6 }) && !isRiver({ id: 4, pts: [], width: 1.6 }), 'a canal, not a ditch');
  world.addWater(ring, undefined, undefined, true);
  world.addWall(ring[0], ring[1], 1.2, 0.26);
  assert.equal(world.depthAt(0, 10), RIVER_DEEP);
  assert.equal(RIVER_DEEP, 100);
  assert.ok(Math.abs(world.footAt(0, 10) + AFLOAT) < 0.02, 'head above water');
  assert.ok(world.depthAt(0, 0.3) < 1, 'shallow at the very edge');
  assert.ok(world.drowns(0, -0.1) > 0 && world.drowns(0, 5) > 0 && !world.drowns(0, -0.4), 'no wheel through the dam');
  // On foot: not through it from the ground, but with the hands on top in a jump, and out again from the water.
  const at = (z: number, feet: number) => { const p = { x: 0, z }; world.resolveWalls(p, 0.32, feet); return p.z; };
  assert.ok(Math.abs(at(-0.2, 0) + 0.58) < 1e-6 && at(-0.2, 1.2) === -0.2);
  assert.equal(world.wallTop(0, 0.1, 0.32, 0.55 + 0.7), 1.2);
  assert.equal(world.wallTop(0, 0.1, 0.32), 1.2);
});

test('a street over a river has a parapet on both sides from dam to dam, and one round its end at the water; open where a path joins', () => {
  const street = (id: number, pts: P2[], more: Partial<Road> = {}): Road => ({ id, cls: 'residential', name: '', pts, nodeIds: pts.map((_, i) => id * 10 + i + 1), width: 6, widthTagged: true, oneway: 0, sidewalk: false, drivable: true, ...more });
  const roads = [street(1, [{ x: 0, z: -40 }, { x: 0, z: 60 }]), street(2, [{ x: 50, z: -40 }, { x: 50, z: 6 }]), street(3, [{ x: 0, z: 10 }, { x: 30, z: 10 }], { cls: 'path', width: 2, drivable: false })];
  const map: MapData = { roads, buildings: [], areas: [], waterways: [], pois: [], radius: 200 }, world = new CollisionWorld(), index = new StreetIndex(map);
  world.addWater([{ x: -200, z: 0 }, { x: 200, z: 0 }, { x: 200, z: 20 }, { x: -200, z: 20 }], undefined, undefined, true);
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) world.addSurfaceLine(r.pts[i - 1], r.pts[i], r.width / 2, 0.03);
  const trim = new MeshBatch(), paving = new MeshBatch();
  parapets(map, index, world, trim, paving);
  /** Where somebody ends up who walks from a spot straight on for 6 m. */
  const walk = (x: number, z: number, ux: number, uz: number) => { const p = { x, z }; for (let k = 0; k < 120; k++) { p.x += ux * 0.05; p.z += uz * 0.05; world.resolveWalls(p, 0.32, 0); } return p; };
  for (let z = 0.5; z < 20; z += 0.5) {
    assert.ok(world.depthAt(walk(0, z, -1, 0).x, z) === 0, `left at ${z}`);
    const p = walk(0, z, 1, 0);
    assert.ok(Math.abs(z - 10) < 0.6 ? p.x > 5.5 : Math.abs(z - 10) < 2 || world.depthAt(p.x, p.z) === 0, `right at ${z}: ${p.x}`);
  }
  for (const a of [-1.2, -0.6, 0, 0.6, 1.2]) { const p = walk(50, 6, Math.sin(a), Math.cos(a)); assert.ok(world.depthAt(p.x, p.z) === 0 && p.z < 10, `round the end: ${p.x}, ${p.z}`); }
  const dry = walk(0, -10, 1, 0);
  assert.ok(dry.x > 5.5, 'none on land');
  // Nothing of it on the street itself, and every face looks the way its normal says.
  const g = trim.build(), at = g.attributes.position, nor = g.attributes.normal, v = (b: typeof at, i: number) => new THREE.Vector3().fromBufferAttribute(b as THREE.BufferAttribute, g.index!.getX(i));
  for (let i = 0; i < g.index!.count; i += 3) {
    const [a, b, c] = [v(at, i), v(at, i + 1), v(at, i + 2)], n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.length() > 1e-6) assert.ok(n.dot(v(nor, i)) > 0, `face ${i / 3}`);
    assert.ok(Math.abs(a.x) > 2.95 && !(a.x > 4 && a.x < 29 && Math.abs(a.z - 10) < 0.95), `${a.x}, ${a.z}`);
  }
});

test('protocol roads have a steady stream in every lane, and nobody is left standing at the end of a stretch', async () => {
  assert.ok(isProtocol({ name: 'Jalan Jenderal Sudirman', cls: 'primary', drivable: true }) && !isProtocol({ name: 'Jalan Kemang Raya', cls: 'secondary', drivable: true }));
  const wf = new WorldFrame(new Projection(-6.226, 106.806 - 2000 / 110690), new RigidFrame(0, 0, 1, 0)), routes: TrafficRoute[] = [], rnd = seededRandom(5), world = new DynamicWorld();
  for (let i = 4; i <= 6; i++) for (let j = -1; j <= 1; j++) {
    const got = (await packs.jaksel.tile(wf.box({ i, j })))!, map = buildTileMap(got.extract, { i, j }, wf, { buildings: new Set(), areas: new Set(), pois: new Set() });
    const lanes = protocolRoutes(map), solid = map.buildings.filter((b) => !b.open);
    for (const r of lanes) for (let s = 0; s < r.track.length; s += 1.5) { const q = r.track.at(s); assert.ok(!solid.some((b) => pointInPolygon(q, b.ring)), `lane ${r.protocol} through a building at ${q.x}, ${q.z}`); }
    routes.push(...lanes, ...streetRoutes(map, 4, seededRandom(i * 7 + j)));
  }
  assert.ok(new Set(routes.map((r) => r.protocol)).size > 3, 'three lanes or more');
  const traffic = new TrafficManager(routes, world, rnd), f = wf.toLot({ x: 2000, z: 0 });
  traffic.focus = f;
  world.canVanish = (x, z) => Math.hypot(x - f.x, z - f.z) > 110;
  traffic.populate();
  let n = 0, slow = 0, few = Infinity, overlaps = 0;
  for (let t = 0, k = 0; t < 90; t += 1 / 30, k++) {
    world.movers = [...traffic.vehicles];
    traffic.update(1 / 30);
    if (k % 15) continue;
    const on = traffic.vehicles.filter((v) => v.route.protocol);
    few = Math.min(few, on.length);
    for (const v of on) { n++; if (v.v < 0.5) slow++; overlaps += +on.some((o) => o.order > v.order && obbOverlap(v.body(-0.1), o.body(-0.1))); }
    assert.ok(on.length < CONFIG.traffic.protocol.most + 14);
  }
  assert.ok(few > CONFIG.traffic.protocol.most * 0.7, `never fewer than ${few}`);
  assert.ok(slow < n * 0.03 && overlaps < n * 0.01, `${slow} standing, ${overlaps} overlapping, of ${n}`);
});

test('stray cats keep to alleys between houses, a few at a time, and dash off when somebody runs at them', () => {
  const road = (id: number, cls: string, x: number, width: number) => ({ id, cls, name: '', pts: [{ x, z: -60 }, { x, z: 60 }], nodeIds: [id * 2, id * 2 + 1], width, widthTagged: true, oneway: 0, sidewalk: false, drivable: cls !== 'path' });
  const house = (id: number, x: number) => ({ id, ring: [{ x: x - 4, z: -60 }, { x: x + 4, z: -60 }, { x: x + 4, z: 60 }, { x: x - 4, z: 60 }], use: 'house', name: '', levels: 1, height: 4, heightTagged: false });
  // An alley at 0 with houses on both sides, a path through a park at 40, a street at -16.
  const map = { roads: [road(1, 'path', 0, 2.4), road(2, 'path', 40, 2.4), road(3, 'tertiary', -16, 7)], buildings: [house(1, -6), house(2, 6)], areas: [], waterways: [], pois: [], radius: 200 } as unknown as MapData;
  const alleys = alleysOf(map, new StreetIndex(map));
  assert.ok(alleys.length === 1 && alleys[0].pts.every((p) => Math.abs(p.x) < 0.01));
  const world = new DynamicWorld(), cats = new StrayCats(new CollisionWorld(), world, seededRandom(3)), me = { x: 0, z: 0, r: 0.3 };
  cats.addRegion('a', alleys);
  world.people = [me] as never;
  for (let t = 0; t < 120; t += 1 / 30) {
    cats.update(1 / 30, me);
    assert.ok(cats.cats.length <= CONFIG.cats.most);
    for (const c of cats.cats) assert.ok(Math.abs(c.x) < 1.3 && Math.abs(c.z) <= 60.5, `at ${c.x}, ${c.z}`);
  }
  assert.ok(cats.cats.length >= 2);
  const c = cats.cats[0];
  [me.x, me.z] = [c.x, c.z - 8];
  let fast = 0;
  for (let t = 0; t < 1.6; t += 1 / 30) { me.z += 5 / 30; cats.update(1 / 30, me); fast = Math.max(fast, c.speed); }
  assert.ok(fast > 4, `${fast} m/s`);
  cats.dropRegion('a');
  assert.equal(cats.cats.length, 0);
});

test('the wall along water stops the attendant, but can be jumped, stood on and climbed from the water', () => {
  const world = new CollisionWorld();
  world.layer = 3;
  world.addWall({ x: -10, z: 0 }, { x: 10, z: 0 }, 0.34);
  const at = (z: number, feet: number, x = 0) => { const p = { x, z }; world.resolveWalls(p, 0.32, feet); return p.z; };
  assert.ok(Math.abs(at(0.2, 0) - 0.43) < 1e-6 && Math.abs(at(-0.2, 0) + 0.43) < 1e-6, 'pushed out on either side');
  assert.equal(at(0.6, 0), 0.6);
  assert.equal(at(0.1, 0.34), 0.1, 'above it');
  assert.equal(world.wallTop(0, 0.1, 0.32, 0), 0, 'not from the ground');
  assert.equal(world.wallTop(0, 0.1, 0.32, 0.35), 0.34, 'landed on it');
  assert.equal(world.wallTop(0, -0.2, 0.32), 0.34, 'climbed from the water');
  assert.equal(world.wallTop(0, 0.5, 0.32), 0);
  // A street laid over it is open, and nobody but the attendant is held up.
  world.addSurfaceLine({ x: 5, z: -5 }, { x: 5, z: 5 }, 1.5, 0.02);
  assert.equal(at(0.2, 0, 5), 0.2);
  assert.ok(!world.blocked(0, 0, 0.3));
  world.drop(3);
  assert.equal(at(0.2, 0), 0.2);
});

test('after a very high jump a roof is stood on, also over the room of a shop, and nothing is entered through it', () => {
  const world = new CollisionWorld();
  world.addRect(-5, -5, 5, 5, 8);
  assert.equal(world.roofAt(0, 0, 0), 0, 'from the ground');
  assert.equal(world.roofAt(0, 0, 20), 8);
  assert.equal(world.roofAt(0, 0, 8), 8, 'standing on it');
  assert.equal(world.roofAt(6, 0, 20), 0, 'beside it');
  // Solid only round its room: open from the front to the back wall.
  const room = [{ x: 22, z: 0 }, { x: 28, z: 0 }, { x: 28, z: 8 }, { x: 22, z: 8 }];
  world.addPolygon([{ x: 20, z: 0 }, room[0], room[3], room[2], room[1], { x: 30, z: 0 }, { x: 30, z: 10 }, { x: 20, z: 10 }], 4.4);
  world.addMart({ room, floor: 0.12, roof: 3, front: { x: 25, z: -1 } } as Mart);
  assert.equal(world.roofAt(25, 4, 20), 4.4);
  assert.ok(world.indoors(25, 4, 0.12) && !world.indoors(25, 4, 4.4) && !world.indoors(25, -2, 0));
});

test('no grave, tree or lane of a cemetery is in its pond; all its graves lie one way', () => {
  for (const id of ['tanahkusir', 'karetbivak', 'jerukpurut'] as const) {
    const ring = (measured(id).rings as Record<string, number[]>).water ?? [], pond = Array.from({ length: ring.length / 2 }, (_, i) => ({ x: ring[i * 2], z: ring[i * 2 + 1] }));
    assert.equal(pond.length > 0, id === 'tanahkusir');
    const wet = (p: P2) => pond.length > 0 && pointInPolygon(p, pond);
    let graves = 0;
    const kinds = new Set<string>();
    buildLandmarkNow({ id, x: 0, z: 0, yaw: 0, reach: 100 }, () => new MeshBatch(), (key, x, z, _r, o) => {
      assert.ok(!wet({ x, z }), `${id}: ${key} in the water`);
      if (!key.startsWith('tomb')) return;
      graves++;
      kinds.add(key);
      assert.ok(Math.abs(o?.yaw ?? 0) < 0.05);
    }, (lane, top) => { if (top > 0.09) assert.ok(!wet(centroid(lane)), `${id}: a lane in the water`); });
    assert.ok(graves > 700 && graves <= 2000 && kinds.size === 6, `${id}: ${graves} graves of ${kinds.size} kinds`);
  }
});

test('an angkot that passes the marked destination lets the attendant out beside it, not before; one leading away as usual', () => {
  const world = new DynamicWorld(), traffic = new TrafficManager([], world), stops = new CabStops(world, () => null!);
  const cabs = new CabRide(world, traffic, { vehicles: [], take() {}, onRank: () => false } as unknown as StreetCars, { unattended: [], wayOf: () => null, take() {} } as unknown as AreaParking, stops);
  const route = { track: PathTrack.fromPolyline([{ x: 0, z: 0 }, { x: 0, z: 4000 }], 0.5), weight: 1, speed: 9 };
  const ride = (pin: P2 | null, seed: number) => {
    const van = new TrafficVehicle('angkot', VEHICLE_DEFS.angkot, route, seededRandom(seed));
    van.code = 'S01';
    traffic.vehicles = [van];
    world.movers = [van];
    cabs.board(van);
    const from = van.position.z;
    let how: string | null = null;
    for (let t = 0; t < 900 && !how; t += 1 / 20) {
      how = cabs.update(1 / 20, pin, [], () => null);
      traffic.update(1 / 20);
    }
    assert.equal(how, 'there');
    return { from, z: van.position.z };
  };
  for (let k = 0; k < 5; k++) for (const far of [150, 700, 1900]) {
    // The van starts somewhere on its line: mark a spot ahead of it, 30 m off the street.
    const probe = new TrafficVehicle('angkot', VEHICLE_DEFS.angkot, route, seededRandom(k)).position.z;
    if (probe + far > 3900) continue;
    const { z } = ride({ x: 30, z: probe + far }, k);
    assert.ok(cabs.arrived && Math.abs(z - probe - far) < 12, `${far} m: let out ${(z - probe - far).toFixed(1)} m from it`);
    assert.ok(cabs.passed >= 1 && cabs.passed <= Math.ceil(far / CONFIG.angkot.every[0]) + 1, `${cabs.passed} stops`);
  }
  // Behind it, or on another street altogether.
  for (let k = 0; k < 5; k++) {
    ride({ x: 0, z: -3000 }, k);
    assert.ok(!cabs.arrived && cabs.passed <= CONFIG.angkot.stops[1]);
  }
  ride({ x: 500, z: 2000 }, 2);
  assert.ok(!cabs.arrived);
});

/** Tiles of the real map with a toll road, a flyover, a viaduct, a busway, a level crossing and a power line. */
const HIGH_SPOTS = [[-6.2035, 106.8009], [-6.2010, 106.8156], [-6.2061, 106.8289], [-6.1998, 106.8232], [-6.2160, 106.8102], [-6.1988, 106.8111], [-6.2012, 106.8185]] as const;
const highTiles = await Promise.all(HIGH_SPOTS.map(async ([lat, lon]) => {
  const t = { i: 3, j: 0 };
  // Tile 0,0 lies in the starting circle: look from three tiles further west.
  const away = new WorldFrame(new Projection(lat, lon - (3 * TILE.size) / 110690), new RigidFrame(0, 0, 1, 0)), box = away.box(t);
  const parts = (await Promise.all(Object.values(packs).map((p) => p.tile(box)))).filter((x) => x), ids = new Set<string>();
  const elements = parts.flatMap((p) => p!.extract.elements).filter((e) => { const k = `${e.type}${e.id}`; return !ids.has(k) && !!ids.add(k); });
  return { at: away.toLot({ x: t.i * TILE.size, z: 0 }), map: buildTileMap({ elements } as never, t, away, { buildings: new Set(), areas: new Set(), pois: new Set() }) };
}));

test('toll roads, flyovers and railways: the file is sound, its decks no higher than any in Jakarta', () => {
  const file = JSON.parse(readFileSync('public/highways.json', 'utf8')) as HighFile;
  assert.ok(readFileSync('public/highways.json').length < 800e3, 'light enough for a slow connection');
  const kinds = [0, 0, 0, 0, 0];
  for (const [kind, id, , lanes, name, dest, pts, h] of file.lines) {
    kinds[kind]++;
    assert.ok(pts.length >= 4 && pts.length % 2 === 0 && (!h || h.length === pts.length / 2), `way ${id}`);
    assert.ok(lanes >= 1 && lanes <= 12 && file.names[name] !== undefined && file.names[dest] !== undefined, `way ${id}`);
    let y = 0, x = 0;
    for (let i = 0; i < pts.length; i += 2) {
      y += pts[i]; x += pts[i + 1];
      assert.ok(y > -6.45e6 && y < -6.0e6 && x > 106.6e6 && x < 107.05e6, `way ${id} is in Jakarta`);
      const top = (h?.[i / 2] ?? 0) / 10;
      assert.ok(top >= 0 && top <= 31, `way ${id}: ${top} m`);
    }
  }
  for (const [i, least] of [1000, 200, 80, 700, 700].entries()) assert.ok(kinds[i] >= least, `kind ${i}: ${kinds[i]}`);
  assert.ok(file.gates.length > 150 && file.crossings.length > 300 && file.towers.length > 900);
});

test('a flyover is taken off the ground, the rest of its street stays', () => {
  assert.deepEqual(onGround(1, 5), [[0, 4]], 'any other street stays whole');
  const { map } = highTiles[highTiles.length - 1], deck = map.highs!.lines.filter((l) => l.kind === 'street' && liftedOf(l.id) && l.h.some((h) => h > 5));
  assert.ok(deck.length, 'and stands there as a deck');
  // None of its high part is left as a street on the ground: no street of that number runs below it.
  for (const l of deck) l.pts.forEach((p, i) => { if (l.h[i] > 3) assert.ok(!map.roads.some((r) => r.id === l.id && r.pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.5)), `way ${l.id}`); });
});

test('no building stands on a toll road or railway or reaches into a deck, and no street furniture may either', () => {
  for (const [n, { map }] of highTiles.entries()) {
    const high = new HighIndex(map.highs), index = new StreetIndex(map);
    assert.ok(map.highs!.lines.length > 0, `tile ${n}`);
    for (const b of map.buildings) {
      if (b.open || b.landmark || b.look) continue;
      const c = centroid(b.ring);
      if (!pointInPolygon(c, b.ring)) continue;
      const hit = high.at(c.x, c.z, 0, (l, h) => l.kind !== 'foot' && (h < 4.4 || h - 2.2 < b.height));
      assert.ok(!hit, `tile ${n}: building ${b.id} under or on ${hit?.line.name || hit?.line.kind} at ${hit?.h.toFixed(1)} m`);
    }
    for (const l of map.highs!.lines) l.pts.forEach((p, i) => { if (l.h[i] < 1 && l.kind !== 'foot') assert.ok(!index.isOpen(p.x, p.z, 0.2), 'nothing is put on it'); });
  }
});

test('decks, piers, rails and towers are built whole, and no pier or barrier stands on a street', () => {
  const seen = new Set<string>();
  for (const [n, { map, at }] of highTiles.entries()) {
    const index = new StreetIndex(map), collision = new CollisionWorld(), mats = new Map<string, MeshBatch>(), feet: P2[] = [];
    const get = (k: string) => { let b = mats.get(k); if (!b) mats.set(k, (b = new MeshBatch())); return b; };
    const owns = (p: P2) => Math.abs(p.x - at.x) < 200 && Math.abs(p.z - at.z) < 200;
    for (const _ of buildHighways({ highs: map.highs!, high: index.high, index, owns, get, collision, feet, ways: [], put: (key, x, z) => { seen.add(key); assert.ok(Number.isFinite(x + z)); } })) void _;
    let tris = 0;
    for (const [k, b] of mats) if (!b.empty) {
      const g = b.build(), pos = g.getAttribute('position').array;
      seen.add(k);
      tris += g.index!.count / 3;
      assert.ok(pos.every(Number.isFinite), `tile ${n}: ${k}`);
    }
    assert.ok(tris > 500 && tris < 260e3, `tile ${n}: ${tris} triangles`);
    // The middle of every street stays free.
    let shut = 0, all = 0;
    for (const r of map.roads) if (r.drivable) for (let i = 1; i < r.pts.length; i++) {
      const m = { x: (r.pts[i].x + r.pts[i - 1].x) / 2, z: (r.pts[i].z + r.pts[i - 1].z) / 2 };
      if (!owns(m)) continue;
      all++;
      if (collision.blocked(m.x, m.z, 0.9)) shut++;
    }
    assert.ok(shut <= all * 0.02, `tile ${n}: ${shut} of ${all} pieces of street are blocked`);
  }
  for (const k of ['asphalt', 'paint', 'cast', 'track', 'highLamp', 'mast', 'roads']) assert.ok(seen.has(k), k);
});

test('a big road is one smooth line: its steps follow the map and never double back', () => {
  for (const { map } of highTiles) for (const l of map.highs!.lines) {
    const st = stops(l);
    if (l.pts.length < 2 || !st.length) continue;
    for (let i = 1; i < st.length; i++) assert.ok(st[i].s > st[i - 1].s && st[i].hw > 0.5 && Math.abs(Math.hypot(st[i].ux, st[i].uz) - 1) < 1e-6, `way ${l.id}`);
    for (const p of l.pts) assert.ok(st.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.1), `way ${l.id} passes every point of the map`);
  }
});

test('traffic lights stand beside the street, before the junction, facing who comes', () => {
  const road = (id: number, pts: P2[], oneway: 0 | 1 | -1 = 0) => ({ id, name: `J${id}`, cls: 'primary', width: 10, oneway, drivable: true, sidewalk: true, pts, nodeIds: pts.map((_, i) => id * 10 + i) });
  const map = { radius: 100, buildings: [], areas: [], waterways: [], pois: [], roads: [road(1, [{ x: -80, z: 0 }, { x: 0, z: 0 }, { x: 80, z: 0 }]), road(2, [{ x: 0, z: -80 }, { x: 0, z: 0 }, { x: 0, z: 80 }], 1)] } as never as MapData;
  const index = new StreetIndex(map), at = signalSpots({ x: 0, z: 0 }, index);
  assert.equal(at.length, 3, 'one for every way in');
  for (const s of at) {
    assert.ok(!index.nearestRoad(s.x, s.z, 0.3), 'off the carriageway');
    // Someone 20 m before it, on the street, sees its face.
    const p = { x: s.x + Math.sin(s.yaw) * 20, z: s.z + Math.cos(s.yaw) * 20 };
    assert.ok(Math.hypot(p.x, p.z) > Math.hypot(s.x, s.z), 'looks away from the junction');
  }
  // On the left of whoever comes from the west (going +x, left is -z).
  assert.ok(at.some((s) => s.x < 0 && s.z < 0 && Math.abs(Math.sin(s.yaw) + 1) < 1e-6));
});

test('every everyday service on the map has a building of its own: complete, inside its height, with a board that fits the sheet', () => {
  const tags: Array<[Record<string, string>, string]> = [
    [{ amenity: 'bank' }, 'bank'], [{ amenity: 'clinic' }, 'clinic'], [{ amenity: 'pharmacy' }, 'pharmacy'], [{ amenity: 'post_office' }, 'post'],
    [{ amenity: 'library' }, 'library'], [{ shop: 'supermarket' }, 'supermarket'], [{ shop: 'car' }, 'dealer'], [{ building: 'warehouse' }, 'warehouse'],
    [{ building: 'yes', power: 'substation' }, 'substation'], [{ building: 'pumping_station' }, 'pump'], [{ building: 'storage_tank' }, 'tank'], [{ building: 'sports_centre' }, 'sports'],
  ];
  for (const [t, want] of tags) assert.equal(serviceOf(t), want);
  assert.deepEqual(new Set(tags.map(([, k]) => k)), new Set(Object.keys(SERVICE)));
  assert.equal(serviceOf({ building: 'house' }), undefined);
  const street = { id: 1, name: 'Uji', cls: 'residential', width: 6, oneway: 0, drivable: true, sidewalk: false, pts: [{ x: -80, z: 0 }, { x: 80, z: 0 }], nodeIds: [1, 2] };
  for (const [k, design] of Object.entries(SERVICE)) for (const [w, d, levels] of [[7, 9, 1], [18, 14, 2], [46, 30, 1]]) {
    const ring = [{ x: -w / 2, z: 8 }, { x: w / 2, z: 8 }, { x: w / 2, z: 8 + d }, { x: -w / 2, z: 8 + d }];
    const b = { id: 7, ring, use: 'commercial', levels, height: serviceHeight(k as keyof typeof SERVICE, w * d) ?? levels * 3.4, service: k } as never as MapData['buildings'][0];
    const mats = new Map<string, MeshBatch>(), get = (m: string) => { let x = mats.get(m); if (!x) mats.set(m, (x = new MeshBatch())); return x; };
    const index = new StreetIndex({ roads: [street], buildings: [b] } as never as MapData);
    design(new Site(b, index, get as never, new CollisionWorld()));
    let tris = 0, top = 0;
    for (const m of mats.values()) if (!m.empty) {
      const g = m.build(), pos = g.getAttribute('position').array;
      tris += g.index!.count / 3;
      assert.ok(pos.every(Number.isFinite), k);
      for (let i = 1; i < pos.length; i += 3) top = Math.max(top, pos[i]);
    }
    assert.ok(tris > 40 && tris < 9000, `${k} ${w}x${d}: ${tris} triangles`);
    assert.ok(top > b.height * 0.8 && top < b.height + 12, `${k} ${w}x${d}: ${top} m high for ${b.height}`);
  }
  const at = Object.entries(SERVICE_BOARDS);
  for (const [k, [x, y, w, h]] of at) {
    assert.ok(x >= 0 && x + w <= SERVICE_SHEET[0] && y + h <= SERVICE_SHEET[1], k);
    for (const [o, [x2, y2, w2, h2]] of at) assert.ok(o === k || x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y, `${k} and ${o}`);
  }
});

test('pitches get the game their size is for, playgrounds their toys; none of it on a street', () => {
  assert.deepEqual([[100, 64], [44, 25], [24, 11], [32, 16], [38, 20], [14, 6.5], [8, 5]].map(([l, w]) => sportOf(l, w, 1)), ['football', 'futsal', 'basketball', 'tennis', 'futsal', 'badminton', null]);
  let built = 0;
  for (const { map, at } of highTiles) {
    const index = new StreetIndex(map), mats = new Map<string, MeshBatch>(), get = (m: string) => { let x = mats.get(m); if (!x) mats.set(m, (x = new MeshBatch())); return x; };
    const taken: P2[] = [];
    for (const _ of buildOutdoors({ map, index, get: get as never, collision: new CollisionWorld(), owns: (p) => Math.hypot(p.x - at.x, p.z - at.z) < 300, barred: () => false, take: (x, z) => taken.push({ x, z }) })) void _;
    for (const [k, m] of mats) if (!m.empty) { built++; assert.ok(m.build().getAttribute('position').array.every(Number.isFinite), k); }
    for (const p of taken) assert.ok(!index.nearestRoad(p.x, p.z, 0), 'not on a carriageway');
  }
  assert.ok(built > 0);
});

test('nothing invented is built on green land, and no building of the map is lost there', async () => {
  const rows = JSON.parse(readFileSync('public/greens.json', 'utf8')) as GreenRow[];
  assert.ok(rows.length > 2000 && readFileSync('public/greens.json').length < 500e3);
  setGreens(rows);
  let looked = 0, freed = 0;
  try {
    // A tile in the middle of each of a number of large greens.
    for (let n = 0; n < rows.length && looked < 24; n += 61) {
      const p = rows[n][2], ring: P2[] = [];
      for (let k = 0, y = 0, x = 0; k < p.length; k += 2) ring.push({ z: (y += p[k]), x: (x += p[k + 1]) });
      const c = centroid(ring), lat = c.z / 1e5, lon = c.x / 1e5, city = cityAt(lat, lon);
      if (!city) continue;
      const t = { i: 3, j: 0 }, wf = new WorldFrame(new Projection(lat, lon - (3 * TILE.size) / 110690), new RigidFrame(0, 0, 1, 0)), got = await packs[city].tile(wf.box(t));
      if (!got) continue;
      const make = () => buildTileMap(got.extract, t, wf, { buildings: new Set(), areas: new Set(), pois: new Set() }), at = wf.toLot({ x: t.i * TILE.size, z: 0 });
      setGreens(null);
      const before = make();
      setGreens(rows);
      const map = make(), greens = greensNear(wf, at, 260).map((g) => g.ring.map((q) => wf.toLot(q)));
      const made = (m: MapData) => m.buildings.filter((b) => b.id >= 4e12), real = (m: MapData) => m.buildings.filter((b) => b.id < 4e12).map((b) => b.id).sort();
      assert.deepEqual(real(map), real(before));
      for (const b of made(map)) for (const g of greens) assert.ok(!pointInPolygon(centroid(b.ring), g) && !b.ring.some((q) => pointInPolygon(q, g)), `house ${b.id} on a green at ${lat.toFixed(5)}, ${lon.toFixed(5)}`);
      freed += made(before).filter((b) => greens.some((g) => pointInPolygon(centroid(b.ring), g))).length;
      looked++;
    }
  } finally { setGreens(null); }
  assert.ok(looked >= 10, `${looked}`);
  assert.ok(freed > 0, 'houses stood there before');
});

test('cars, vans, pickups, buses and trucks may use a highway; motorbikes, bicycles, bajaj, angkot and Jeklungko may not', () => {
  let may = 0;
  for (const [key, d] of Object.entries(VEHICLE_DEFS)) {
    const banned = d.type === 'motorcycle' || !!d.pedal || !!d.trike || /^(angkot|jeklungko|bajaj)$/.test(d.livery ?? '');
    assert.equal(mayUseHighway(d), !banned, key);
    if (!banned) may++;
  }
  for (const key of ['mpv', 'busHino', 'truck', 'granmax']) assert.ok(mayUseHighway(VEHICLE_DEFS[key]), key);
  for (const key of ['vario125', 'angkot', 'bajaj', 'jeklungko', 'cascade']) assert.ok(!mayUseHighway(VEHICLE_DEFS[key]), key);
  assert.ok(may > 20);
});

test('traffic on the toll roads is steady and dense, keeps apart, and holds nothing that is banned there', () => {
  const rnd = seededRandom(5);
  for (const [lat, lon] of [[-6.2197, 106.8147], [-6.239, 106.83]] as const) {
    const wf = new WorldFrame(new Projection(lat, lon), new RigidFrame(0, 0, 1, 0)), world = new DynamicWorld();
    const t = new HighwayTraffic((p, r) => highsNear(wf, p, r), world, { vehicles: [], takeIn() {}, wayOn: () => null } as never, rnd);
    t.hour = 17;
    let speed = 0, n = 0, slow = 0, overlaps = 0;
    const changed = new Set<HighVehicle>(), lanes = new Map<HighVehicle, number>(), styles = new Set<string>();
    for (let i = 0; i < 30 * 60; i++) {
      t.update(1 / 30, { x: 0, z: 0, y: 0 });
      if (i < 300 || i % 30) continue;
      const seen = t.vehicles;
      for (const [k, v] of seen.entries()) {
        assert.ok(mayUseHighway(v.def), v.key);
        styles.add(v.key);
        speed += v.v; n++;
        if (v.v < 0.5) slow++;
        if (lanes.has(v) && lanes.get(v) !== v.lane) changed.add(v);
        lanes.set(v, v.lane);
        for (const o of seen.slice(k + 1)) if (Math.abs(o.y - v.y) < 1.5 && Math.hypot(o.axle.x - v.axle.x, o.axle.z - v.axle.z) < 16 && obbOverlap(o.body(), v.body())) overlaps++;
      }
    }
    assert.ok(t.vehicles.length > 90, `${t.vehicles.length} vehicles`);
    assert.ok((speed / n) * 3.6 > 35, `${((speed / n) * 3.6).toFixed(0)} km/h`);
    assert.ok(slow / n < 0.08, `${slow} of ${n} stand still`);
    assert.ok(overlaps < n * 0.004, `${overlaps} overlaps in ${n}`);
    assert.ok(changed.size > 5 && styles.size > 12, `${changed.size} changed lanes, ${styles.size} kinds`);
  }
});

/** The toll ramp at Rawamangun (up to 6.6 m), built with its street. */
const rampTile = await (async () => {
  const t = { i: 0, j: 3 }, wf = new WorldFrame(new Projection(-6.2111 + 0.0108, 106.8738), new RigidFrame(0, 0, 1, 0)), got = (await packs.jaktim.tile(wf.box(t)))!;
  const map = buildTileMap(got.extract, t, wf, { buildings: new Set(), areas: new Set(), pois: new Set() }), index = new StreetIndex(map), collision = new CollisionWorld(), mats = new Map<string, MeshBatch>(), ways: WalkLine[] = [];
  const get = (k: string) => { let b = mats.get(k); if (!b) mats.set(k, (b = new MeshBatch())); return b; };
  for (const _ of buildHighways({ highs: map.highs!, high: index.high, index, owns: () => true, get, collision, feet: [], ways, put: () => undefined })) void _;
  const at = wf.toLot(wf.proj.toLocal(-6.2111, 106.8738));
  const way = [...buildNet(map.highs!).values()].filter((w) => w.begins && w.link && w.kind === 'toll').sort((a, b) => Math.hypot(a.st[0].x - at.x, a.st[0].z - at.z) - Math.hypot(b.st[0].x - at.x, b.st[0].z - at.z))[0];
  return { collision, ways, way };
})();

test('the attendant walks up a ramp to the elevated toll road; passers-by stay off it', () => {
  const { collision, ways, way } = rampTile, hw = way.st.map((p) => p.hw);
  let y = 0, top = 0;
  for (let s = 1; s < Math.min(way.length, 170); s += 0.5) {
    const q = spotOn(way, s, -(wayAt(way, s, hw) - 0.85)), h = collision.levelAt(q.x, q.z, y + 0.3);
    assert.ok(Math.abs(h - q.h) < 0.35 && Math.abs(h - y) < 0.5, `${s} m: at ${h.toFixed(2)}, deck ${q.h.toFixed(2)}, was ${y.toFixed(2)}`);
    assert.ok(!collision.blocked(q.x, q.z, 0.27, h), `blocked after ${s} m`);
    y = h;
    top = Math.max(top, y);
  }
  assert.ok(top > 5, `${top.toFixed(1)} m`);
  assert.equal(CONFIG.highway.walkers, false);
  assert.ok(!ways.some((w) => w.road), 'no line for passers-by');
});

test('a car drives up the ramp; a motorbike, angkot, bajaj, Jeklungko and bicycle are held at its foot', () => {
  const { collision, way } = rampTile;
  for (const key of ['mpv', 'busHino', 'vario125', 'angkot', 'bajaj', 'jeklungko', 'cascade']) {
    const def = VEHICLE_DEFS[key], m = new ParkedVehicle(key, def), ride = new BikeRide(), st = way.st[0];
    m.axle = { x: st.x - st.ux * 9, z: st.z - st.uz * 9, h: Math.atan2(st.ux, st.uz) };
    ride.mount(m);
    let refused = false, top = 0;
    for (let i = 0; i < 30 * 40 && top < 5; i++) {
      const on = Math.max(2, (m.axle.x - st.x) * st.ux + (m.axle.z - st.z) * st.uz + 9), q = spotOn(way, Math.min(on, way.length - 1), way.offsets[0]);
      const d = Math.atan2(q.x - m.axle.x, q.z - m.axle.z) - m.axle.h;
      ride.update(1 / 30, Math.abs(m.v) > 9 ? 0 : 1, Math.max(-1, Math.min(1, -Math.atan2(Math.sin(d), Math.cos(d)) * 4)), collision, [], [], []);
      refused ||= ride.refused;
      top = Math.max(top, m.y);
    }
    if (mayUseHighway(def)) assert.ok(!refused && top >= 5, `${key} came to ${top.toFixed(1)} m`);
    else assert.ok(refused && top < 1.2, `${key} came to ${top.toFixed(1)} m`);
  }
});

test('footbridges can be climbed: their lines run from the street up and over, free all the way', () => {
  let bridges = 0, free = 0;
  for (const { map } of highTiles) {
    const index = new StreetIndex(map), collision = new CollisionWorld(), mats = new Map<string, MeshBatch>(), ways: WalkLine[] = [];
    const get = (k: string) => { let b = mats.get(k); if (!b) mats.set(k, (b = new MeshBatch())); return b; };
    for (const _ of buildHighways({ highs: map.highs!, high: index.high, index, owns: () => true, get, collision, feet: [], ways, put: () => undefined })) void _;
    for (const w of ways) {
      if (w.road || Math.min(w[0].y ?? 0, w[w.length - 1].y ?? 0) > 0.6 || !w.some((p) => (p.y ?? 0) > 4)) continue;
      bridges++;
      let ok = true;
      for (let i = 1; i < w.length; i++) for (let k = 0; k <= 1; k += 0.1) {
        const a = w[i - 1], b = w[i], x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k, h = collision.levelAt(x, z, y + 0.3);
        if (Math.abs(h - y) > 0.6 || collision.blocked(x, z, 0.27, h)) ok = false;
      }
      if (ok) free++;
    }
  }
  assert.ok(bridges >= 3, `${bridges} footbridges`);
  assert.ok(free >= bridges * 0.7, `${free} of ${bridges} free`);
});

test('no row of shops or house stands at the end of a footbridge, and its stairs reach the pavement', () => {
  let ends = 0;
  for (const { map } of highTiles) for (const f of bridgeFeet(map.highs)) {
    ends++;
    const l = Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z);
    for (let t = 0.5; t < l; t++) for (let o = 0.3 - f.hw; o < f.hw; o += 0.8) {
      const p = { x: f.a.x + ((f.b.x - f.a.x) * t) / l + f.ux * o, z: f.a.z + ((f.b.z - f.a.z) * t) / l + f.uz * o };
      assert.ok(!map.buildings.some((b) => givesWay(b) && pointInPolygon(p, b.ring)), `shop at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    }
    const line = map.highs!.lines.find((q) => q.kind === 'foot' && q.pts.includes(f.at))!, h = line.h[line.pts.indexOf(f.at)];
    // On the ground, high enough for stairs of its own, or against another bridge.
    assert.ok(h < 0.3 || h > 2 || map.highs!.lines.some((q) => q !== line && q.kind === 'foot' && q.pts.some((p) => Math.hypot(p.x - f.at.x, p.z - f.at.z) < 1.5)), `ends ${h} m up`);
  }
  assert.ok(ends >= 6, `${ends}`);
});

test('Monas shows over the haze from afar, and gives way to the real tower up close', () => {
  const clear = (d: number) => towerHaze(d, 89, 370, 370);
  assert.equal(clear(120), null, 'the real one is clearer');
  for (const d of [300, 500, 900]) assert.ok(clear(d)! >= 0.5 && clear(d)! < 0.75, `${d} m: ${clear(d)}`);
  assert.equal(clear(3000), null);
  assert.ok(towerHaze(500, 30, 240, 370)! > clear(500)!, 'paler in rain');
  assert.equal(towerHaze(500, 2, 104, 370), null, 'gone in fog');
  // Where one takes over from the other both are as hazy.
  let d = 100;
  while (clear(d) === null) d++;
  const t = (d - 89) / (370 - 89);
  assert.ok(Math.abs(t * t * (3 - 2 * t) - clear(d)!) < 0.02, `at ${d} m`);
});

test('a city map opens also when nobody follows its download', async () => {
  const was = globalThis.fetch;
  globalThis.fetch = (async () => new Response(cityFile('jakpus'))) as typeof fetch;
  try {
    assert.ok(await loadCity('jakpus') instanceof CityPack);
  } finally {
    globalThis.fetch = was;
  }
});

test('what is drawn of a building is solid, also where it stands outside its outline: porch, fence and tent, not a bush or a low step', () => {
  const world = new CollisionWorld(), b = new MeshBatch(), green = new MeshBatch();
  world.addRect(-5, -5, 5, 5, 6);
  b.box(0, 2, -9, 0.3, 4, 0.3, [1, 1, 1]); // a column of the porch
  b.box(0, 4.1, -7, 8, 0.2, 4.4, [1, 1, 1]); // its roof
  b.box(12, 0.9, 0, 0.08, 1.8, 10, [1, 1, 1]); // a thin wall
  b.box(-8, 0.2, 0, 2, 0.4, 2, [1, 1, 1]); // a step
  green.box(0, 1, 9, 2, 2, 2, [0, 1, 0]);
  finish(shell([['trim', b], ['leaves', green]], world, (x, z) => x > 11 && Math.abs(z) < 1));
  assert.ok(world.blocked(0, -9.3, 0.3) && !world.blocked(0, -7, 0.3) && !world.blocked(0, 9, 0.3) && !world.blocked(-8, 0, 0.3));
  assert.ok(world.blocked(12.2, 3, 0.3) && !world.blocked(12, 0, 0.3), 'open where people go through');
  assert.ok(world.shells.size < 40, `${world.shells.size} lines for what is drawn`);
  // Nothing gets through the thin wall, however far one step is and however hard it is pushed.
  for (const x of [12.05, 12.3, 13, 20]) { const p = { x, z: 3 }; world.resolve(p, 0.32, 0, 0, { x: 11.6, z: 3 }); assert.ok(p.x < 11.96, `${x} -> ${p.x}`); }
  const p = { x: 0, z: 0 };
  world.resolve(p, 0.32, 0, 0, { x: 0, z: -5.4 });
  assert.ok(p.z < -5);
  assert.ok(world.shells.roofAt(0, -7) > 4.1 && world.shells.roofAt(0, -12) === 0);
  world.drop(0);
  assert.ok(!world.blocked(0, -9.3, 0.3) && world.shells.roofAt(0, -7) === 0);
});

test('nothing one can walk through is drawn at a famous place or on the buildings of a real quarter', async () => {
  /** Metres of upright wall at chest height that somebody's middle could reach. */
  const reach = (made: Map<string, MeshBatch>, world: CollisionWorld, open: (x: number, z: number) => boolean) => {
    let bare = 0;
    for (const [key, b] of made) {
      if (/leaves|frond|water|grass|pool|lamp|decor|plates/.test(key)) continue;
      const { pos, idx } = b.faces;
      for (let i = 0; i < idx.length; i += 3) {
        const t = [0, 1, 2].map((k) => pos.slice(idx[i + k] * 3, idx[i + k] * 3 + 3)), cut: number[][] = [];
        for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3], f = (0.95 - a[1]) / (c[1] - a[1]); if ((a[1] > 0.95) !== (c[1] > 0.95)) cut.push([a[0] + (c[0] - a[0]) * f, a[2] + (c[2] - a[2]) * f]); }
        if (cut.length < 2 || Math.max(...t.map((q) => q[1])) - Math.min(...t.map((q) => q[1])) < 0.35) continue;
        const [x, z] = [(cut[0][0] + cut[1][0]) / 2, (cut[0][1] + cut[1][1]) / 2];
        if (!world.blocked(x, z, 0.27) && !open(x, z)) bare += Math.hypot(cut[1][0] - cut[0][0], cut[1][1] - cut[0][1]);
      }
    }
    return bare;
  };
  const maker = () => { const made = new Map<string, MeshBatch>(); return { made, out: ((k: string) => made.get(k) ?? made.set(k, new MeshBatch()).get(k)!) as never }; };
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    const world = new CollisionWorld(), { made, out } = maker();
    for (const [s, h, open] of LANDMARKS[id].solid ?? []) if (!open) world.addPolygon(outline(id, s).map(([x, z]) => ({ x, z })), h);
    buildLandmarkNow({ id, x: 0, z: 0, yaw: 0, reach: 100 }, out, (key, x, z, r) => { if (r) world.addPost(x, z, r, undefined, key); });
    finish(shell(made, world, () => false));
    const bare = reach(made, world, () => false);
    assert.ok(bare < 1, `${id}: ${bare.toFixed(1)} m`);
  }
  const wf = new WorldFrame(new Projection(-6.17, 106.813), new RigidFrame(0, 0, 1, 0)), got = (await packs.jakpus.tile(wf.box({ i: 1, j: 0 })))!;
  const map = buildTileMap(got.extract, { i: 1, j: 0 }, wf, { buildings: new Set(), areas: new Set(), pois: new Set() }), index = new StreetIndex(map), world = new CollisionWorld(), { made, out } = maker();
  for (const b of map.buildings) if (!b.open) world.addPolygon(b.ring, b.height);
  for (const b of map.buildings) if (!b.landmark) buildBuilding(b, index, out, { addPolygon: (r: P2[], h: number) => r !== b.ring && world.addPolygon(r, h), blocked: () => false, addShop() {} } as unknown as CollisionWorld, -1, (key, x, z, r) => { if (r) world.addPost(x, z, r, undefined, key); });
  const street = (x: number, z: number) => (index.nearestRoad(x, z, 0.1)?.edge ?? 1) < 0;
  finish(shell(made, world, street));
  const bare = reach(made, world, street);
  assert.ok(map.buildings.length > 50, `${map.buildings.length} buildings`);
  assert.ok(bare < 2, `${bare} m`);
});

test('a shop door is shut until the attendant opens it from in front; locked or blocked it stays shut, and no vehicle passes it', () => {
  const world = new CollisionWorld(), d = shopDoor({ x: 0.8, z: 0 }, { x: -0.8, z: 0 }, { nx: 0, nz: -1 }, 0.12, 2.5);
  world.addMart({ door: d, front: { x: 0, z: -1 }, room: [{ x: -4, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 8 }, { x: -4, z: 8 }], floor: 0.12, roof: 3 } as Mart);
  const walk = (from: number, to: number, never = false) => { const p = { x: 0, z: to }; world.resolveDoors(p, 0.32, { x: 0, z: from }, never); return p.z; };
  assert.ok(Math.abs(walk(-0.5, 0.2) + 0.32) < 1e-9 && walk(-0.5, 3) < 0, 'held, however long the step');
  // Only right in front of it, from outside.
  assert.equal(doorFor(d, { x: 0, z: -1.2 }, []), 'shut');
  for (const p of [{ x: 0, z: -2 }, { x: 2, z: -1 }, { x: 0, z: 1 }]) assert.equal(doorFor(d, p, []), null);
  assert.equal(doorFor(d, { x: 0.6, z: -1.2 }, [{ x: 0, z: -0.5, h: 0, hw: 0.4, hl: 1 }]), 'blocked');
  const run = (s: number, people: P2[], self: P2 | null) => { for (let t = 0; t < s; t += 1 / 30) moveDoor(d, 1 / 30, people, self); };
  run(2, [], { x: 0, z: -1 });
  assert.equal(d.open, 0, 'not by itself for the attendant outside');
  d.locked = true;
  assert.equal(doorFor(d, { x: 0, z: -1 }, []), 'locked');
  assert.ok(!openDoor(d));
  run(1, [{ x: 0, z: -0.5 }], { x: 0, z: -1 });
  assert.equal(d.open, 0);
  d.locked = false;
  assert.ok(openDoor(d));
  run(1, [], { x: 0, z: -1 });
  assert.equal(d.open, 1);
  assert.equal(walk(-0.5, 0.2), 0.2);
  assert.ok(walk(-0.5, 0.2, true) < 0, 'no vehicle');
  run(8, [], { x: 0, z: 0.1 });
  assert.equal(d.open, 1, 'not on whoever stands in it');
  run(8, [], { x: 0, z: 4 });
  assert.equal(d.open, 0);
  run(1, [], { x: 0, z: 0.8 });
  assert.equal(d.open, 1, 'from inside by itself');
  run(5, [], null);
  run(1, [{ x: 0, z: -0.6 }], null);
  assert.equal(d.open, 1, 'and for the people of the city');
});

test('solids of the famous places stand on the place itself', () => {
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    for (const [o, h] of LANDMARKS[id].solid ?? []) {
      const r = outline(id, o);
      assert.ok(h > 0 && h < 400 && r.length >= 3, id);
      for (const [x, z] of r) assert.ok(Math.hypot(x, z) < 700, `${id}: ${x}, ${z}`);
    }
  }
});

test('every tall place is in the skyline, as high as it is, in one light mesh', () => {
  const sky = new Skyline(PLAIN_FRAME).finish(), pos = sky.mesh.geometry.getAttribute('position'), col = sky.mesh.geometry.getAttribute('color');
  for (const id of TALL_PLACES) assert.ok(sky.at.some((t) => t.id === id && t.high >= 68), id);
  assert.ok(sky.at.length <= 64, `${sky.at.length} towers`);
  assert.ok(sky.mesh.geometry.index!.count / 3 < 40000, 'light');
  const top = sky.at.map(() => 0);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i)));
    const n = Math.round(col.getW(i));
    top[n] = Math.max(top[n], pos.getY(i));
  }
  sky.at.forEach((t, n) => assert.ok(top[n] >= t.high - 1 && top[n] < t.high + 100, `${t.id}: ${top[n]} of ${t.high} m`));
  sky.dispose();
});

test('the square of Monas is laid out as mapped: lawns on the paving, a fence with open gates round the park', () => {
  const ring = (l: Array<[number, number]>) => l.map(([x, z]) => ({ x, z }));
  for (const l of LAWNS) for (const p of ring(l)) assert.ok(pointInPolygon(p, ring(PLAZA)), `lawn at ${p.x}, ${p.z}`);
  const tower = { id: 'monas' as const, x: 0, z: 0, yaw: 0, reach: 65 }, pts = [{ x: 300, z: 0 }, { x: 600, z: 0 }];
  const road = { id: 1, cls: 'service', pts, width: 6, drivable: true } as unknown as Road;
  const open = { wetAt: () => false } as unknown as CollisionWorld;
  const bays = fenceBays({ tower, index: new StreetIndex({ roads: [road], buildings: [] }), owns: () => true, barred: () => false, collision: open });
  const long = bays.reduce((s, [a, b]) => s + Math.hypot(b.x - a.x, b.z - a.z), 0);
  assert.ok(long > 2500, `${long} m`);
  for (const [a, b] of bays) for (const p of [a, b]) assert.ok(p.x < 300 || p.x > 600 || Math.abs(p.z) > 3.4, 'a street runs through the fence');
});

test("a barber's pole is covered by its stripes once, all facing out, with edges that are straight all the way round", () => {
  for (const hi of [2.5, 2.31]) {
    const b = new MeshBatch(), lo = 1.78;
    poleStripes(b, [3, 0, -2], lo, hi);
    const { pos, nor, idx } = b.raw(), at = (i: number, a = pos) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
    let area = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const [p, q, s] = [at(idx[t]), at(idx[t + 1]), at(idx[t + 2])], u = q.map((x, k) => x - p[k]), v = s.map((x, k) => x - p[k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = at(idx[t], nor);
      assert.ok(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > -1e-9);
      area += Math.hypot(...n) / 2;
    }
    assert.ok(Math.abs(area - 24 * 2 * 0.07 * Math.sin(Math.PI / 24) * (hi - lo)) < 1e-6, `${area} m2`);
    assert.ok(idx.length / 3 < 420);
  }
});

test('a meal: the mouth opens before the food is there, it is chewed and swallowed before the next, and nothing jumps', () => {
  for (const plan of [{ kind: 'bite', bites: 4, chews: 5, wide: 1 }, { kind: 'spoon', bites: 3, chews: 4, wide: 0.7 }, { kind: 'drink', bites: 3, chews: 2, wide: 0.3 }] as const) {
    const m = new Meal(plan, () => 0.5), said: string[] = [], dt = 1 / 120;
    m.onTake = () => said.push('take');
    m.onGone = () => said.push('gone');
    m.onScoop = () => said.push('scoop');
    m.onBite = (n) => said.push(`bite${n}`);
    let b = m.bearing(), t = 0, chewed = 0, swallowed = 0, last = { ...b };
    for (; !m.over && t < 200; t += dt) {
      m.step(dt);
      b = m.bearing();
      if (b.hold > 0.01) for (const k of Object.keys(b) as Array<keyof typeof b>) assert.ok(Math.abs(b[k] - last[k]) < 0.16, `${plan.kind} ${m.act} ${k} jumps ${last[k]} -> ${b[k]}`);
      if (b.inside > 0.1 && m.act === 'in') assert.ok(b.open > (plan.kind === 'drink' ? 0.25 : 0.95), 'open in time');
      if (b.near > 0.9 && m.act === 'raise') assert.ok(b.full === 0 && b.chew === 0, 'the last mouthful is down');
      if (b.chew > 0.5 && last.chew <= 0.5) chewed++;
      if (b.swallow > 0.5 && last.swallow <= 0.5) swallowed++;
      last = { ...b };
    }
    assert.ok(m.over && t < 60, `${plan.kind} ends, after ${t.toFixed(0)} s`);
    assert.equal(b.hold, 0);
    assert.equal(swallowed, plan.kind === 'drink' ? plan.bites * plan.chews : plan.bites);
    if (plan.kind !== 'drink') assert.ok(chewed >= plan.bites * 3);
    const turns = Array.from({ length: plan.bites }, (_, i) => (plan.kind === 'spoon' ? ['scoop', `bite${i + 1}`] : [`bite${i + 1}`])).flat();
    assert.deepEqual(said, ['take', ...turns, 'gone']);
  }
  // Put away halfway to the mouth: the hand turns back from where it is.
  const m = new Meal({ kind: 'bite', bites: 4, chews: 5, wide: 1 }, () => 0.5);
  while (m.act !== 'raise') m.step(0.01);
  for (let i = 0; i < 45; i++) m.step(0.01);
  const near = m.bearing().near;
  m.stop();
  assert.ok(near > 0.2 && Math.abs(m.bearing().near - near) < 1e-6);
  for (let i = 0; i < 200; i++) m.step(0.01);
  assert.ok(m.over);
});

test('whatever is sold to eat can be eaten, and no finger goes through it', () => {
  const raw = ['Seikat Bayam', 'Gas LPG 3 kg', 'Air Galon Isi Ulang', 'Tahu Tempe', 'Balon Mainan', 'Ikan Nila 1 kg', 'Indomia goreng', 'Mi Sedep soto'];
  const sold = [...VENDOR_TYPES.flatMap((v) => (v.menu ? [v.menu.name] : [])), ...SHOP_GOODS.filter((g) => !g.smokes).map((g) => g.name)];
  for (const n of sold) assert.equal(eatable(n), !raw.includes(n), n);
  for (const n of FOOD_NAMES) assert.ok(sold.includes(n), `${n} is sold somewhere`);
  for (const n of ['Roti Manis', 'Jagung Rebus', 'Silverquin', 'Kerupuk Sebungkus', 'Sate Ayam 10 tusuk', 'Bakso Malang', 'Nasi Goreng']) {
    const food = foodOf(n)!, m = 1 / 0.8738;
    for (const s of ['L', 'R'] as const) {
      const item = s === 'L' ? food.left ?? food.right : food.right, palm = [0.79, 0.82, 0.85].flatMap((y) => [-0.07, -0.02].map((z) => new THREE.Vector3(s === 'L' ? 0.141 : -0.141, y, z))), g = gripOf(item, s, m, palm), back = g.turn.clone().invert();
      let touching = 0;
      for (const f of FINGERS) for (const q of fingerLine(s, f, g.bend[f])) {
        const p = q.sub(g.at).applyQuaternion(back).divideScalar(m), off = item.sd(p.x, p.y, p.z) * m - THICK;
        assert.ok(off > -0.0045, `${n} ${s} ${f} is ${(-off * 1000).toFixed(1)} mm inside`);
        if (off < 0.003) touching++;
      }
      assert.ok(touching >= 2, `${n} ${s} is held`);
    }
    for (let i = 1; i <= food.plan.bites; i++) {
      food.scoop();
      food.squash(1);
      const { z } = food.lips;
      food.bite(i);
      if (food.plan.kind === 'bite') assert.ok(Number.isFinite(food.lips.z) && Math.abs(food.lips.z - z) < 0.06);
    }
    food.dispose();
  }
});

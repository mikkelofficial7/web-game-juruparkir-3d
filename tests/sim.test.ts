// Headless checks of the geographic pipeline and the parking simulation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CONFIG, VEHICLE_DEFS } from '../src/game/GameConfig';
import { EconomyManager } from '../src/game/EconomyManager';
import { ParkingManager } from '../src/game/ParkingManager';
import { TrafficManager } from '../src/game/TrafficManager';
import { VehicleManager } from '../src/game/VehicleManager';
import type { Vehicle } from '../src/game/Vehicle';
import { LOCATIONS } from '../src/geo/GeoConfig';
import { polygonsOverlap, seededRandom, type P2 } from '../src/geo/geometry2d';
import { Projection } from '../src/geo/Projection';
import { buildWorldData } from '../src/geo/WorldSource';
import { bodyAt, layoutProblems, planManoeuvre, roomFor } from '../src/sim/LotLayout';
import { DynamicWorld } from '../src/sim/Mover';
import { corners, obbOverlap, type OBB } from '../src/sim/obb';
import { validateParking } from '../src/sim/ParkingValidator';

const worlds = LOCATIONS.map((l) => buildWorldData(l, JSON.parse(readFileSync(`public/${l.snapshot}`, 'utf8')), CONFIG.lot.sizes));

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

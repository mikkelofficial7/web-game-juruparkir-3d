// Assembles the visible world from WorldData. City blocks are generated chunk
// by chunk, nearest first, within a per-frame time budget; fine facade detail
// is hidden for distant chunks.

import * as THREE from 'three';
import { centroid, pointInPolygon, seededRandom, type P2 } from '../geo/geometry2d';
import type { Building } from '../geo/types';
import type { WorldData } from '../geo/WorldSource';
import { CollisionWorld } from '../sim/CollisionWorld';
import { decal } from './Brands';
import { buildBuilding } from './BuildingBuilder';
import { buildLot } from './LotBuilder';
import type { MaterialKey, Materials } from './Materials';
import { MeshBatch, rgb } from './MeshBatch';
import { PropField } from './Props';
import { buildRoads, StreetIndex, type RoadMeshes } from './RoadBuilder';

export const WORLD = {
  chunk: 46,
  detailDistance: 105,
  /** Blocks within this range are ready before the player sees the world. */
  initialRadius: 75,
  frameBudgetMs: 5,
  /** Share of food stalls with a seller; the others show a TUTUP board. */
  openStalls: 0.6,
};

interface Chunk {
  cx: number;
  cz: number;
  buildings: Building[];
  detail: THREE.Group | null;
}

/** Flat ground layers never cast shadows. */
const FLAT = new Set<MaterialKey>(['ground', 'grass', 'water', 'path', 'asphalt', 'paint']);

export class World {
  readonly group = new THREE.Group();
  readonly collision = new CollisionWorld();
  readonly walkways: P2[][];
  /** Food stalls that are open; each gets a seller standing behind it. */
  readonly stalls: Array<{ x: number; z: number; yaw: number }> = [];
  readonly closedStalls: Array<{ x: number; z: number; yaw: number }> = [];
  private chunks: Chunk[] = [];
  private pending: Chunk[] = [];
  private readonly index: StreetIndex;
  private lodTimer = 0;

  constructor(
    private data: WorldData,
    private mats: Materials,
  ) {
    const { map, lot } = data;
    this.index = new StreetIndex(map);
    const roads = buildRoads(map, this.index, lot);
    this.walkways = roads.walkways;

    const { get, flush } = this.batches();
    this.ground(get('ground'), get('grass'), get('water'), get('trim'));
    const props = new PropField();
    this.group.add(buildLot(lot, this.index, mats, get, props, this.collision));
    this.streetFurniture(roads, props, get('trim'), get('decals'));
    // Food stalls: some are open with their seller, the rest closed for now.
    for (const s of props.placements('cart')) {
      if (Math.random() < WORLD.openStalls) this.stalls.push(s);
      else {
        props.add('tutup', s.x, s.z, { yaw: s.yaw });
        this.closedStalls.push(s);
      }
    }
    flush(this.group, false);
    this.group.add(props.build(mats));
    for (const key of ['asphalt', 'path', 'paint', 'paving', 'trim'] as const) this.addMesh(this.group, key, roads[key]);

    const cells = new Map<string, Chunk>();
    for (const b of map.buildings) {
      const c = centroid(b.ring);
      const i = Math.floor(c.x / WORLD.chunk);
      const j = Math.floor(c.z / WORLD.chunk);
      const k = `${i},${j}`;
      let ch = cells.get(k);
      if (!ch) cells.set(k, (ch = { cx: (i + 0.5) * WORLD.chunk, cz: (j + 0.5) * WORLD.chunk, buildings: [], detail: null }));
      ch.buildings.push(b);
    }
    this.chunks = [...cells.values()];
    this.pending = this.chunks.slice().sort((a, b) => Math.hypot(b.cx, b.cz) - Math.hypot(a.cx, a.cz)); // pop() takes the nearest
  }

  get progress(): number {
    return 1 - this.pending.length / Math.max(1, this.chunks.length);
  }

  /** Build everything close to the lot, yielding to the browser between chunks. */
  async buildInitial(onProgress: (f: number) => void): Promise<void> {
    const total = this.pending.filter((c) => Math.hypot(c.cx, c.cz) < WORLD.initialRadius).length || 1;
    for (let n = 0; ; n++) {
      const next = this.pending[this.pending.length - 1];
      if (!next || Math.hypot(next.cx, next.cz) >= WORLD.initialRadius) return;
      this.buildChunk(this.pending.pop()!);
      onProgress((n + 1) / total);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  update(dt: number, viewer: { x: number; z: number }): void {
    const t0 = performance.now();
    while (this.pending.length && performance.now() - t0 < WORLD.frameBudgetMs) this.buildChunk(this.pending.pop()!);
    this.lodTimer -= dt;
    if (this.lodTimer > 0) return;
    this.lodTimer = 0.4;
    for (const c of this.chunks) if (c.detail) c.detail.visible = Math.hypot(c.cx - viewer.x, c.cz - viewer.z) < WORLD.detailDistance;
  }

  private batches() {
    const main = new Map<MaterialKey, MeshBatch>();
    const fine = new Map<MaterialKey, MeshBatch>();
    const get = (key: MaterialKey, detail = false): MeshBatch => {
      const m = detail ? fine : main;
      let b = m.get(key);
      if (!b) m.set(key, (b = new MeshBatch()));
      return b;
    };
    const flush = (to: THREE.Object3D, detail: boolean) => {
      for (const [k, b] of detail ? fine : main) this.addMesh(to, k, b);
      if (!detail && to === this.group) for (const [k, b] of fine) this.addMesh(to, k, b);
    };
    return { get, flush };
  }

  private addMesh(to: THREE.Object3D, key: MaterialKey, b: MeshBatch): void {
    if (b.empty) return;
    const m = new THREE.Mesh(b.build(), this.mats[key]);
    m.castShadow = !FLAT.has(key);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    to.add(m);
  }

  private buildChunk(c: Chunk): void {
    const { get, flush } = this.batches();
    for (const b of c.buildings) buildBuilding(b, this.index, get, this.collision);
    flush(this.group.add(new THREE.Group()).children[this.group.children.length - 1], false);
    c.detail = new THREE.Group();
    flush(c.detail, true);
    this.group.add(c.detail);
  }

  private ground(ground: MeshBatch, grass: MeshBatch, water: MeshBatch, trim: MeshBatch): void {
    const R = 520;
    ground.quad([-R, 0, R], [R, 0, R], [R, 0, -R], [-R, 0, -R], [1, 1, 1], [0, 0, R / 5, 0, R / 5, R / 5, 0, R / 5]);
    for (const a of this.data.map.areas) {
      if (a.ring.length < 3) continue;
      if (a.kind === 'water') water.polygon(a.ring, 0.006, rgb(0x4d6b62));
      else if (a.kind === 'parking') ground.polygon(a.ring, 0.004, rgb(0xb9b7b2), 0.2);
      else grass.polygon(a.ring, 0.006, a.kind === 'pitch' ? rgb(0xc9e0b4) : [1, 1, 1], 0.22);
    }
    for (const w of this.data.map.waterways) {
      const hw = w.width / 2;
      for (let i = 1; i < w.pts.length; i++) {
        const [a, b] = [w.pts[i - 1], w.pts[i]];
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
        water.quad([a.x - nx * hw, 0.008, a.z - nz * hw], [b.x - nx * hw, 0.008, b.z - nz * hw], [b.x + nx * hw, 0.008, b.z + nz * hw], [a.x + nx * hw, 0.008, a.z + nz * hw], rgb(0x46605a));
        // Concrete embankments, open where a street crosses.
        const yaw = Math.atan2(nx, nz);
        for (let s = 0.75; s < l; s += 1.5) {
          for (const side of [1, -1]) {
            const x = a.x + ((b.x - a.x) * s) / l + nx * hw * side;
            const z = a.z + ((b.z - a.z) * s) / l + nz * hw * side;
            if (this.index.isOpen(x, z, 0.3)) trim.box(x, 0.17, z, 1.52, 0.34, 0.22, rgb(0xa8a498), yaw);
          }
        }
      }
    }
  }

  /** Lamps, power poles with sagging cables, trees, bins, signs, greenery. */
  private streetFurniture(roads: RoadMeshes, props: PropField, trim: MeshBatch, decals: MeshBatch): void {
    const { lot, map, road: frontRoad } = this.data;
    const rnd = seededRandom(77);
    const half = lot.width / 2;
    const nearLot = (x: number, z: number) => Math.abs(x) < half + 3 && z > -lot.depth && z < lot.roadZ;
    const taken: P2[] = [];
    const free = (x: number, z: number, r: number) => !taken.some((p) => Math.hypot(p.x - x, p.z - z) < r);
    const put = (key: Parameters<PropField['add']>[0], x: number, z: number, r: number, o: Parameters<PropField['add']>[3] = {}) => {
      props.add(key, x, z, o);
      taken.push({ x, z });
      if (r) this.collision.addPost(x, z, r);
    };

    const runs = new Map<number, typeof roads.kerbs>();
    for (const k of roads.kerbs) {
      const l = runs.get(k.run);
      if (l) l.push(k);
      else runs.set(k.run, [k]);
    }
    for (const [run, ks] of runs) {
      const r = ks[0].road;
      const wide = r.cls === 'primary' || r.cls === 'secondary' || r.cls === 'tertiary';
      const poles = run % 2 === 0 && r.cls !== 'service';
      let nextPole = 6;
      let nextLamp = 14;
      let nextTree = 4;
      let nextMisc = 9;
      let last: { x: number; z: number; yaw: number; s: number } | null = null;
      for (const k of ks) {
        const o = wide ? 0.42 : 0.2;
        const x = k.x + k.nx * o;
        const z = k.z + k.nz * o;
        if (nearLot(x, z)) {
          last = null;
          continue;
        }
        const yaw = Math.atan2(-k.nx, -k.nz); // facing the street
        if (poles && k.s >= nextPole && !this.index.buildingAt(x, z)) {
          put('pole', x, z, 0.18, { yaw });
          if (last && k.s - last.s < 45) this.cables(trim, last, { x, z, yaw });
          last = { x, z, yaw, s: k.s };
          nextPole = k.s + 26 + rnd() * 7;
        } else if (!poles && wide && k.s >= nextLamp && free(x, z, 3)) {
          put('lamp', x, z, 0.12, { yaw });
          nextLamp = k.s + 28;
        } else if (wide && k.s >= nextTree && free(x, z, 3.2)) {
          const tx = k.x + k.nx * 0.8;
          const tz = k.z + k.nz * 0.8;
          if (this.index.isOpen(tx, tz, 0.45)) put(rnd() < 0.55 ? 'treeTall' : 'treeRound', tx, tz, 0.2, { yaw: rnd() * 6, scale: 0.8 + rnd() * 0.35, tint: 0.85 + rnd() * 0.3 });
          nextTree = k.s + 9 + rnd() * 9;
        } else if (k.s >= nextMisc && free(x, z, 2)) {
          const c = rnd();
          const mx = k.x + k.nx * (wide ? 1.35 : 0.5);
          const mz = k.z + k.nz * (wide ? 1.35 : 0.5);
          if (this.index.isOpen(mx, mz, 0.3)) {
            if (c < 0.3) put('pot', mx, mz, 0.26, { scale: 0.9 + rnd() * 0.3 });
            else if (c < 0.42 && wide) put('bin', mx, mz, 0.4, { yaw });
            else if (c < 0.52 && r === frontRoad) put('signNoPark', x, z, 0.06, { yaw: yaw + (k.nx > 0 ? 0.6 : -0.6) });
            else if (c < 0.62) put('flag', x, z, 0, { yaw: rnd() * 6 });
            else if (c < 0.72 && this.index.isOpen(k.x + k.nx * 2.4, k.z + k.nz * 2.4, 1)) put('cart', k.x + k.nx * 2.4, k.z + k.nz * 2.4, 0.9, { yaw });
            else if (c < 0.8 && wide) put('bench', mx, mz, 0.5, { yaw });
          }
          nextMisc = k.s + 7 + rnd() * 12;
        }
      }
    }

    // Mapped trees and signals, then greenery on open land and in parks.
    for (const p of map.pois) {
      if (p.kind === 'tree' && !nearLot(p.at.x, p.at.z) && this.index.isOpen(p.at.x, p.at.z, 0.2)) put('treeRound', p.at.x, p.at.z, 0.22, { yaw: rnd() * 6, scale: 0.9 + rnd() * 0.5 });
      if (/pertamina/i.test(p.name) && Math.hypot(p.at.x, p.at.z) < map.radius && !nearLot(p.at.x, p.at.z) && !map.buildings.some((b) => b.tenants?.includes(p.name))) {
        this.fuelStation(p.at, trim, decals);
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) taken.push({ x: p.at.x + i * 3.2, z: p.at.z + j * 3.2 });
      }
      if (p.kind === 'signals') {
        const r = this.index.nearestRoad(p.at.x, p.at.z, 2);
        if (r) put('signal', p.at.x + r.road.width / 2 + 0.6, p.at.z, 0.12);
      }
    }
    const R = map.radius * 0.72;
    const parks = map.areas.filter((a) => a.kind === 'park' || a.kind === 'grass');
    const pitches = map.areas.filter((a) => a.kind === 'pitch' || a.kind === 'water' || a.kind === 'parking');
    for (let i = 0; i < 2200; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * R;
      const p = { x: Math.cos(a) * d, z: Math.sin(a) * d };
      if (nearLot(p.x, p.z) || pitches.some((q) => pointInPolygon(p, q.ring))) continue;
      const park = parks.some((q) => pointInPolygon(p, q.ring));
      const c = rnd();
      if (!park && c > 0.5) continue;
      if (!this.index.isOpen(p.x, p.z, 1.3) || !free(p.x, p.z, park ? 4 : 3.2)) continue;
      const o = { yaw: rnd() * 6, scale: 0.8 + rnd() * 0.5, tint: 0.8 + rnd() * 0.35 };
      if (park ? c < 0.6 : c < 0.16) put('treeRound', p.x, p.z, 0.24, { ...o, scale: o.scale * 1.15 });
      else if (c < (park ? 0.75 : 0.2)) put('palm', p.x, p.z, 0.2, o);
      else if (!park && c < 0.27) put('banana', p.x, p.z, 0.2, o);
      else put('shrub', p.x, p.z, 0, { ...o, scale: o.scale * 1.3 });
    }
  }

  /** Canopy, pumps and price pole over a mapped filling station forecourt. */
  private fuelStation(at: P2, t: MeshBatch, decals: MeshBatch): void {
    const near = this.index.nearestRoad(at.x, at.z, 60, (r) => r.cls === 'primary' || r.cls === 'secondary' || r.cls === 'tertiary');
    const pts = near?.road.pts ?? [at, { x: at.x + 1, z: at.z }];
    let [ux, uz, best] = [1, 0, 1e9];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot((pts[i].x + pts[i - 1].x) / 2 - at.x, (pts[i].z + pts[i - 1].z) / 2 - at.z);
      const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      if (d < best && l > 0.5) [best, ux, uz] = [d, (pts[i].x - pts[i - 1].x) / l, (pts[i].z - pts[i - 1].z) / l];
    }
    const yaw = Math.atan2(-uz, ux);
    const W = 12, D = 7;
    const P = (u: number, v: number, y: number): [number, number, number] => [at.x + ux * u - uz * v, y, at.z + uz * u + ux * v];
    const box = (u: number, v: number, y: number, w: number, h: number, d: number, c: number) => t.box(...P(u, v, y), w, h, d, rgb(c), yaw, { bottom: true });
    t.quad(P(-W / 2 - 1.5, D / 2 + 1.5, 0.012), P(W / 2 + 1.5, D / 2 + 1.5, 0.012), P(W / 2 + 1.5, -D / 2 - 1.5, 0.012), P(-W / 2 - 1.5, -D / 2 - 1.5, 0.012), rgb(0xa9a7a1));
    box(0, 0, 5.1, W, 0.7, D, 0xf4f5f6);
    box(0, 0, 4.8, W + 0.06, 0.14, D + 0.06, 0xed1b2f);
    for (const u of [-3.6, 3.6]) {
      const [x, , z] = P(u, 0, 0);
      if (!this.index.isOpen(x, z, 0.4)) continue;
      box(u, 0, 2.4, 0.4, 4.8, 0.4, 0xe9ebec);
      this.collision.addPost(x, z, 0.35);
      for (const s of [-1, 1]) {
        const [px, , pz] = P(u + s * 1.1, 0, 0);
        if (!this.index.isOpen(px, pz, 0.4)) continue;
        box(u + s * 1.1, 0, 0.85, 0.65, 1.7, 0.45, 0xed1b2f);
        box(u + s * 1.1, 0, 1.25, 0.5, 0.4, 0.47, 0xf4f5f6);
        this.collision.addPost(px, pz, 0.4);
      }
    }
    for (const s of [1, -1]) decal(decals, 'pertamana', P(0, s * (D / 2 + 0.02), 5.12), [ux * s, 0, uz * s], 4.4, 0.6);
  }

  private cables(b: MeshBatch, a: { x: number; z: number; yaw: number }, c: { x: number; z: number; yaw: number }): void {
    const black = rgb(0x17181a);
    const end = (p: { x: number; z: number; yaw: number }, o: number, y: number) => ({ x: p.x + Math.cos(p.yaw) * o, y, z: p.z - Math.sin(p.yaw) * o });
    for (const [o, y, sag] of [[-0.75, 8.1, 0.5], [-0.3, 8.1, 0.55], [0.3, 8.1, 0.48], [0.75, 8.1, 0.6], [-0.4, 7.25, 0.85], [0.1, 7.1, 1.0], [0.35, 6.7, 0.7]]) {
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

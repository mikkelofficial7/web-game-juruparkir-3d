// The painted ground of every parking area but the main lot: a strip of lines
// round each bay, yellow slots for motorbikes, arrows in the aisles, wheel stops,
// and what cars leave behind: oil, rubber, blown dust, dry leaves. Drawn from the
// very bays vehicles park in (src/game/AreaParking.ts), so the lines always fit.

import * as THREE from 'three';
import { pointInPolygon, seededRandom, type P2 } from '../geo/geometry2d';
import { BAY } from '../geo/ParkingSpots';
import type { Materials } from './Materials';
import { MeshBatch, rgb } from './MeshBatch';
import { stripe } from './RoadBuilder';

/** A bay as painted: heading `h` points the way its vehicles stand, nose in. */
export interface PaintedBay extends P2 {
  h: number;
  moto: boolean;
}
export interface PaintedArea {
  id: number;
  /** Outline on the map; null for the ground in front of a place. */
  ring: P2[] | null;
  /** Where vehicles park; null until worked out. */
  bays: PaintedBay[] | null;
  /** Every bay there is room for: painted too, though not all are used. */
  grid?: PaintedBay[];
}

const WHITE = rgb(0xdedbd0), YELLOW = rgb(0xd9a62e), STOP = rgb(0xb9b5aa), PAD = rgb(0xaaa8a4);
const LINE = 0.11, PAINT_Y = 0.02, GRIME_Y = 0.022;
/** Pictures on the grime sheet (Textures.ts), a quarter each: u, v of the lower left corner. */
const GRIME = { oil: [0, 0.5], tyre: [0.5, 0.5], dust: [0, 0], leaves: [0.5, 0] } as const;

export interface PaintBatches {
  lot: MeshBatch;
  lowPaint: MeshBatch;
  trim: MeshBatch;
  grime: MeshBatch;
}

/** Draws one area. `top`: height of the ground at a point. */
export function paintArea(a: PaintedArea, out: PaintBatches, top: (x: number, z: number) => number): void {
  const used = a.bays ?? [], near = (p: P2, q: P2, d: number) => Math.hypot(p.x - q.x, p.z - q.z) < d;
  const all = [...used, ...(a.grid ?? []).filter((g) => !used.some((b) => near(b, g, 0.05)))];
  const arrows: P2[] = [];
  for (const b of all) {
    const rnd = seededRandom(Math.abs(Math.round(b.x * 31 + b.z * 57)) + 5);
    // Forward and to the side of a vehicle standing in it.
    const f = { x: Math.sin(b.h), z: Math.cos(b.h) }, r = { x: f.z, z: -f.x }, y = top(b.x, b.z);
    const at = (u: number, v: number) => ({ x: b.x + r.x * u + f.x * v, z: b.z + r.z * u + f.z * v });
    const line = (u0: number, v0: number, u1: number, v1: number, c = WHITE) => {
      const p = at(u0, v0), q = at(u1, v1), l = Math.hypot(q.x - p.x, q.z - p.z);
      stripe(out.lowPaint, (p.x + q.x) / 2, (p.z + q.z) / 2, (q.x - p.x) / l, (q.z - p.z) / l, l + LINE, LINE, y + PAINT_Y, c);
    };
    const post = !a.ring, hw = b.moto && post ? 0.55 : BAY.width / 2, hl = b.moto ? (post ? 1.05 : 1.3) : post ? 2.4 : BAY.length / 2;
    if (post) {
      // Laid specially in front of the shop: a strip of asphalt under its bays.
      const p = [at(-hw - 0.12, -hl - 0.12), at(hw + 0.12, -hl - 0.12), at(hw + 0.12, hl + 0.12), at(-hw - 0.12, hl + 0.12)];
      out.lot.tag = 0.88;
      out.lot.polygon(p, y + 0.008, PAD, 1 / 6);
    }
    const col = b.moto ? YELLOW : WHITE;
    line(-hw, -hl, -hw, hl, col);
    line(hw, -hl, hw, hl, col);
    line(-hw, hl, hw, hl, col);
    if (b.moto && !post) for (const u of [-0.45, 0.45]) line(u, -hl, u, hl, col);
    // Wheel stop, only where vehicles drive in: elsewhere they may cross.
    if (!b.moto && !post && used.includes(b)) {
      const s = at(0, hl - 0.32);
      out.trim.box(s.x, y + 0.055, s.z, 1.65, 0.11, 0.16, STOP, b.h);
      for (const u of [-0.6, 0, 0.6]) { const q = at(u, hl - 0.32); out.trim.box(q.x, y + 0.056, q.z, 0.22, 0.112, 0.162, YELLOW, b.h); }
    }

    const grime = (kind: keyof typeof GRIME, u: number, v: number, w: number, l: number, turn: number, shade: number) => {
      const c = at(u, v), h = b.h + turn, [fx, fz] = [Math.sin(h) * l / 2, Math.cos(h) * l / 2], [rx, rz] = [Math.cos(h) * w / 2, -Math.sin(h) * w / 2], [s, t] = GRIME[kind], m = 0.004, e = 0.5 - m, g = y + GRIME_Y;
      out.grime.quad([c.x - rx - fx, g, c.z - rz - fz], [c.x - rx + fx, g, c.z - rz + fz], [c.x + rx + fx, g, c.z + rz + fz], [c.x + rx - fx, g, c.z + rz - fz], [shade, shade, shade], [s + m, t + m, s + m, t + e, s + e, t + e, s + e, t + m]);
    };
    const size = b.moto ? 0.5 : 1;
    if (rnd() < 0.5) grime('oil', (rnd() - 0.5) * 0.5, hl * 0.35 + (rnd() - 0.5) * 0.8, (0.9 + rnd() * 0.9) * size, (0.9 + rnd() * 1.1) * size, rnd() * 6, 1);
    if (!b.moto && rnd() < 0.5) grime('tyre', (rnd() - 0.5) * 0.3, -hl * 0.45, 1.75, 2.6 + rnd() * 1.4, (rnd() - 0.5) * 0.16, 1);
    // Wind leaves dust against the far end of a bay, over the line too.
    if (rnd() < 0.85) grime('dust', (rnd() - 0.5) * 0.7, hl - 0.3 - rnd() * 0.7, 2 * hw * (0.9 + rnd() * 0.5), (1.6 + rnd() * 1.9) * Math.max(0.6, size), rnd() < 0.5 ? 0 : Math.PI, 0.85 + rnd() * 0.15);
    if (rnd() < 0.3) grime('leaves', (rnd() - 0.5) * hw, (rnd() - 0.3) * hl, 1.1 + rnd(), 1.1 + rnd(), rnd() * 6, 0.9);

    // One way or the other, keeping left: an arrow on this side of the aisle.
    if (a.ring && rnd() < 0.35) {
      const c = at(0, -BAY.length / 2 - 1.55), d = { x: -f.z, z: f.x }, wide = (k: number) => ({ x: c.x + d.x * k, z: c.z + d.z * k });
      const far = at(0, -BAY.length / 2 - BAY.aisle + 0.4);
      if (![c, wide(1.4), wide(-1.4), far].every((p) => pointInPolygon(p, a.ring!)) || arrows.some((o) => near(o, c, 17)) || all.some((o) => near(o, c, 2.7))) continue;
      arrows.push(c);
      const q = wide(-0.35), t = wide(1.25), y1 = y + PAINT_Y;
      stripe(out.lowPaint, q.x, q.z, d.x, d.z, 1.5, 0.15, y1, WHITE);
      const [p0, p1] = [-1, 1].map((k) => ({ x: wide(0.35).x + f.x * 0.38 * k, z: wide(0.35).z + f.z * 0.38 * k }));
      const up = (p1.z - p0.z) * (t.x - p0.x) - (p1.x - p0.x) * (t.z - p0.z) > 0;
      const [i, j] = up ? [p0, p1] : [p1, p0];
      out.lowPaint.triangle([i.x, y1, i.z], [j.x, y1, j.z], [t.x, y1, t.z], WHITE);
    }
  }
}

/** Keeps the drawn strips in step with the parking areas laid out around the player. */
export class ParkingPaint {
  readonly group = new THREE.Group();
  private drawn = new Map<PaintedArea, { bays: PaintedBay[]; group: THREE.Group }>();

  constructor(private mats: Materials, private top: (x: number, z: number) => number) {}

  /** Call every frame: draws at most one new area, drops those that are gone. */
  sync(areas: readonly PaintedArea[]): void {
    for (const [a, d] of this.drawn) if (a.bays !== d.bays || !areas.includes(a)) this.drop(a);
    const next = areas.find((a) => a.bays && !this.drawn.has(a));
    if (!next) return;
    const out: PaintBatches = { lot: new MeshBatch(), lowPaint: new MeshBatch(), trim: new MeshBatch(), grime: new MeshBatch() };
    paintArea(next, out, this.top);
    const group = new THREE.Group();
    for (const key of ['lot', 'lowPaint', 'trim', 'grime'] as const) {
      if (out[key].empty) continue;
      const mesh = new THREE.Mesh(out[key].build(), this.mats[key]);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      if (key === 'grime') mesh.renderOrder = 1;
      group.add(mesh);
    }
    this.drawn.set(next, { bays: next.bays!, group });
    this.group.add(group);
  }

  private drop(a: PaintedArea): void {
    const d = this.drawn.get(a);
    d?.group.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    d?.group.removeFromParent();
    this.drawn.delete(a);
  }

  dispose(): void {
    for (const a of [...this.drawn.keys()]) this.drop(a);
    this.group.removeFromParent();
  }
}

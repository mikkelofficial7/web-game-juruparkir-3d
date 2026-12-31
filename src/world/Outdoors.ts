// Things of the map that stand in the open: sports pitches with their lines, goals, hoops
// and nets; playgrounds; bus shelters; charging points for cars; cash machines.

import type { Steps } from '../app/steps';
import { centroid, closestOnSegment, minAreaBox, pointInPolygon, signedArea, type P2 } from '../geo/geometry2d';
import { bridgeFeet } from '../geo/Highways';
import type { MapData } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { Kit } from './Kit';
import { rgb, type MeshBatch, type RGB } from './MeshBatch';
import type { StreetIndex } from './RoadBuilder';
import { serviceRatio, serviceUV } from './ServiceArt';
import { cashCabin } from './Services';
import type { Batches } from './Walls';

const LINE = rgb(0xeef0ec), STEEL = 0x9aa1a4;
/** Over the lawn, under the streets. */
const COURT = 0.011, MARK = 0.016;

export interface OutdoorSite {
  map: MapData;
  index: StreetIndex;
  get: Batches;
  collision: CollisionWorld;
  owns: (p: P2) => boolean;
  /** Ground of a famous place, a filling station or the attendant's own lot. */
  barred: (x: number, z: number) => boolean;
  /** Told of the ground each thing takes. */
  take: (x: number, z: number) => void;
}

/** Lines on a pitch, in its own axes: x along, z across. */
class Court {
  constructor(readonly k: Kit, private paint: MeshBatch, private wide = 0.09) {}
  line(x0: number, z0: number, x1: number, z1: number): void {
    const l = Math.hypot(x1 - x0, z1 - z0) || 1, [ux, uz] = [(x1 - x0) / l, (z1 - z0) / l], h = this.wide / 2, [nx, nz] = [-uz * h, ux * h];
    const [a, b, c, d] = [[x0 - ux * h, z0 - uz * h, 1], [x1 + ux * h, z1 + uz * h, 1], [x1 + ux * h, z1 + uz * h, -1], [x0 - ux * h, z0 - uz * h, -1]].map(([x, z, s]) => this.k.at(x + nx * s, MARK, z + nz * s));
    this.paint.quad(a, b, c, d, LINE);
  }
  rect(x0: number, z0: number, x1: number, z1: number): void {
    this.line(x0, z0, x1, z0); this.line(x1, z0, x1, z1); this.line(x1, z1, x0, z1); this.line(x0, z1, x0, z0);
  }
  arc(x: number, z: number, r: number, a0 = 0, a1 = Math.PI * 2): void {
    const n = Math.max(6, Math.round(Math.abs(a1 - a0) * 4));
    for (let i = 0; i < n; i++) { const [a, b] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n]; this.line(x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r); }
  }
}

/** A goal at x, opening towards -side. */
function goal(k: Kit, t: MeshBatch, col: CollisionWorld, x: number, side: 1 | -1, w: number, h: number): void {
  const back = x + side * Math.min(1.6, h * 0.7);
  for (const z of [-w / 2, w / 2]) {
    k.tube(t, [x, 0, z], [x, h, z], 0.06, 0xf4f5f3, 8);
    k.tube(t, [x, h, z], [back, h * 0.75, z], 0.025, 0xd9dcdb, 5);
    k.tube(t, [back, h * 0.75, z], [back, 0, z], 0.025, 0xd9dcdb, 5);
    const p = k.spot(x, z);
    col.addPost(p.x, p.z, 0.08, h);
  }
  k.tube(t, [x, h, -w / 2], [x, h, w / 2], 0.06, 0xf4f5f3, 8);
  // The net.
  const n = Math.round(w / 0.45);
  for (let i = 0; i <= n; i++) { const z = -w / 2 + (w * i) / n; k.tube(t, [back, 0, z], [back, h * 0.75, z], 0.006, 0xe6e8e6, 3); k.tube(t, [x, h, z], [back, h * 0.75, z], 0.006, 0xe6e8e6, 3); }
  for (let y = 0.3; y < h * 0.75; y += 0.4) k.tube(t, [back, y, -w / 2], [back, y, w / 2], 0.006, 0xe6e8e6, 3);
}
function hoop(k: Kit, t: MeshBatch, col: CollisionWorld, x: number, side: 1 | -1): void {
  const foot = x + side * 0.9;
  k.tube(t, [foot, 0, 0], [foot, 3.1, 0], 0.09, 0x2f5f9f, 10);
  k.tube(t, [foot, 3.05, 0], [x, 3.35, 0], 0.06, 0x2f5f9f, 8);
  k.box(t, x - 0.03, x + 0.03, 2.95, 4, -0.9, 0.9, 0xf4f5f3);
  const r = 0.23, c = x - side * 0.4;
  for (let i = 0; i < 12; i++) { const [a, b] = [(i * Math.PI) / 6, ((i + 1) * Math.PI) / 6]; k.tube(t, [c + Math.cos(a) * r, 3.05, Math.sin(a) * r], [c + Math.cos(b) * r, 3.05, Math.sin(b) * r], 0.014, 0xe0562a, 4); k.tube(t, [c + Math.cos(a) * r, 3.05, Math.sin(a) * r], [c + Math.cos(a) * r * 0.6, 2.62, Math.sin(a) * r * 0.6], 0.006, 0xf2f2f0, 3); }
  const p = k.spot(foot, 0);
  col.addPost(p.x, p.z, 0.14, 4);
}

/** The map says only that it is a pitch; its size tells the sport. */
export type Sport = 'football' | 'futsal' | 'basketball' | 'tennis' | 'badminton' | null;
export function sportOf(long: number, wide: number, id: number): Sport {
  if (long >= 45 && wide >= 25) return 'football';
  if (long >= 30 && wide >= 15) return wide < 19.5 && long < 40 ? 'tennis' : 'futsal';
  if (long >= 21 && wide >= 11) return id % 2 ? 'basketball' : 'futsal';
  if (long >= 12 && wide >= 6) return 'badminton';
  return null;
}

function pitch(s: OutdoorSite, ring: P2[], id: number): void {
  const box = minAreaBox(ring), area = Math.abs(signedArea(ring)), [L, W] = [box.hl * 2, box.hw * 2];
  if (area / (L * W) < 0.82) return;
  const sport = sportOf(L, W, id);
  if (!sport) return;
  // Kit's x along the long side.
  const k = new Kit(box.cx, box.cz, Math.atan2(-box.uz, box.ux)), t = s.get('trim'), c = new Court(k, s.get('paint'), sport === 'football' ? 0.12 : 0.07);
  if (sport !== 'football') {
    const floor: RGB = rgb([0x4d8f63, 0x4f86b5, 0xb5694a, 0x5a9a8a][id % 4]);
    const m = 0.4, v = [[-L / 2 + m, W / 2 - m], [L / 2 - m, W / 2 - m], [L / 2 - m, -W / 2 + m], [-L / 2 + m, -W / 2 + m]].map(([x, z]) => k.at(x, COURT, z));
    s.get('asphalt').quad(v[0], v[1], v[2], v[3], floor, v.flatMap((p) => [p[0] / 6, -p[2] / 6]), undefined, 0.3);
  }
  if (sport === 'football') {
    const [x, z] = [Math.min(L / 2 - 1.5, 52.5), Math.min(W / 2 - 1.5, 34)], q = Math.min(1, z / 34);
    c.rect(-x, -z, x, z); c.line(0, -z, 0, z); c.arc(0, 0, 9.15 * q);
    for (const e of [-1, 1] as const) {
      c.rect(e * x, -20.15 * q, e * (x - 16.5 * q), 20.15 * q); c.rect(e * x, -9.16 * q, e * (x - 5.5 * q), 9.16 * q);
      goal(k, t, s.collision, e * x, e, 7.32 * Math.max(0.68, q), 2.44);
    }
  } else if (sport === 'futsal') {
    const [x, z] = [L / 2 - 1.3, W / 2 - 1.1], r = Math.min(6, z * 0.62);
    c.rect(-x, -z, x, z); c.line(0, -z, 0, z); c.arc(0, 0, Math.min(3, z * 0.4));
    for (const e of [-1, 1] as const) { c.arc(e * x, 0, r, e > 0 ? Math.PI / 2 : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : Math.PI / 2); goal(k, t, s.collision, e * x, e, 3, 2); }
  } else if (sport === 'basketball') {
    const [x, z] = [Math.min(14, L / 2 - 1.2), Math.min(7.5, W / 2 - 0.8)];
    c.rect(-x, -z, x, z); c.line(0, -z, 0, z); c.arc(0, 0, 1.8);
    for (const e of [-1, 1] as const) {
      c.rect(e * x, -2.45, e * (x - 5.8), 2.45); c.arc(e * (x - 5.8), 0, 1.8);
      const r = Math.min(6.75, z - 0.3);
      c.arc(e * (x - 1.575), 0, r, e > 0 ? Math.PI / 2 : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : Math.PI / 2);
      hoop(k, t, s.collision, e * (x - 1.2), e);
    }
  } else {
    const tennis = sport === 'tennis', [x, z, high, n] = tennis ? [11.885, 5.485, 0.95, 1] : [6.7, 3.05, 1.55, Math.max(1, Math.min(3, Math.floor(W / 8)))];
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * (W / n), at = k.put(0, o), q = new Court(at, s.get('paint'), 0.05);
      q.rect(-x, -z, x, z);
      if (tennis) { for (const e of [-1, 1]) { q.line(-x, e * 4.115, x, e * 4.115); q.line(e * 6.4, -4.115, e * 6.4, 4.115); } q.line(-6.4, 0, 6.4, 0); }
      else for (const e of [-1, 1]) { q.line(e * 1.98, -z, e * 1.98, z); q.line(e * 1.98, 0, e * x, 0); q.line(-x, e * 2.59, x, e * 2.59); q.line(e * 5.94, -z, e * 5.94, z); }
      for (const e of [-1, 1]) { at.tube(t, [0, 0, e * (z + 0.4)], [0, high, e * (z + 0.4)], 0.04, STEEL, 7); const p = at.spot(0, e * (z + 0.4)); s.collision.addPost(p.x, p.z, 0.06, high); }
      at.tube(t, [0, high, -z - 0.4], [0, high, z + 0.4], 0.02, 0xf4f5f3, 5);
      for (let y = tennis ? 0.1 : 0.8; y < high; y += 0.12) at.tube(t, [0, y, -z - 0.4], [0, y, z + 0.4], 0.005, 0x2b2f31, 3);
      const m = Math.round(z * 5);
      for (let j = 0; j <= m; j++) { const u = -z - 0.4 + ((2 * z + 0.8) * j) / m; at.tube(t, [0, tennis ? 0.05 : 0.78, u], [0, high, u], 0.005, 0x2b2f31, 3); }
    }
  }
}

/** Slide with its ladder, swings, seesaw and a climbing arch on rubber tiles. */
function playground(k: Kit, s: OutdoorSite): void {
  const t = s.get('trim'), v = [[-5, 4], [5, 4], [5, -4], [-5, -4]].map(([x, z]) => k.at(x, COURT, z));
  s.get('asphalt').quad(v[0], v[1], v[2], v[3], rgb(0xb5694a), v.flatMap((p) => [p[0] / 6, -p[2] / 6]), undefined, 0.3);
  // Slide.
  for (const z of [-0.3, 0.3]) { k.tube(t, [-4.2, 0, z - 2], [-3.6, 1.9, z - 2], 0.035, 0x1766bd, 7); k.tube(t, [-3.6, 1.9, z - 2], [-3.6, 2.6, z - 2], 0.03, 0x1766bd, 7); }
  for (let i = 1; i < 7; i++) k.tube(t, [-4.2 + i * 0.086, i * 0.27, -2.3], [-4.2 + i * 0.086, i * 0.27, -1.7], 0.022, 0xe0b02c, 6);
  k.box(t, -3.62, -3, 1.84, 1.9, -2.32, -1.68, 0xe0b02c);
  for (const z of [-2.3, -1.7]) k.tube(t, [-3, 0, z], [-3, 1.85, z], 0.035, 0x1766bd, 7);
  t.quad(k.at(-3, 1.9, -1.68), k.at(-0.7, 0.28, -1.68), k.at(-0.7, 0.28, -2.32), k.at(-3, 1.9, -2.32), rgb(0xd8302a));
  t.quad(k.at(-3, 1.88, -2.32), k.at(-0.7, 0.26, -2.32), k.at(-0.7, 0.26, -1.68), k.at(-3, 1.88, -1.68), rgb(0xa8241f));
  for (const z of [-2.32, -1.68]) k.tube(t, [-3, 2, z], [-0.7, 0.4, z], 0.05, 0xd8302a, 7);
  // Swings.
  for (const x of [1, 4.2]) for (const z of [-1, 1]) k.tube(t, [x, 0, z - 2], [x, 2.3, -2], 0.04, 0x2f8f5a, 7);
  k.tube(t, [1, 2.3, -2], [4.2, 2.3, -2], 0.045, 0x2f8f5a, 7);
  for (const x of [1.9, 3.3]) { for (const o of [-0.22, 0.22]) k.tube(t, [x + o, 2.3, -2], [x + o, 0.5, -2], 0.01, 0x55595c, 4); k.box(t, x - 0.26, x + 0.26, 0.46, 0.5, -2.12, -1.88, 0xe0b02c); }
  // Seesaw.
  k.tube(t, [-2.4, 0, 1.8], [-2.4, 0.55, 1.8], 0.08, 0x55595c, 8);
  k.tube(t, [-4, 0.3, 1.8], [-0.8, 0.85, 1.8], 0.06, 0xe0b02c, 8);
  for (const [x, y] of [[-3.75, 0.36], [-1.05, 0.83]]) { k.box(t, x - 0.18, x + 0.18, y + 0.02, y + 0.07, 1.65, 1.95, 0x1766bd); k.tube(t, [x + (x < -2.4 ? 0.3 : -0.3), y + 0.05, 1.8], [x + (x < -2.4 ? 0.3 : -0.3), y + 0.4, 1.8], 0.02, 0x1766bd, 5); }
  // Climbing arch.
  const arch = (i: number, z: number): [number, number, number] => { const a = (i * Math.PI) / 10; return [2.6 - Math.cos(a) * 1.5, Math.sin(a) * 1.6, z]; };
  for (let i = 0; i < 10; i++) { for (const z of [1.2, 2.4]) k.tube(t, arch(i, z), arch(i + 1, z), 0.035, [0xd8302a, 0xe0b02c, 0x1766bd][i % 3], 6); k.tube(t, arch(i, 1.2), arch(i, 2.4), 0.028, 0x2f8f5a, 6); }
  const solid = (x0: number, x1: number, z0: number, z1: number, h: number) => s.collision.addPolygon([k.spot(x0, z0), k.spot(x1, z0), k.spot(x1, z1), k.spot(x0, z1)], h);
  solid(-4.1, -0.7, -2.35, -1.65, 2); solid(0.9, 4.3, -2.3, -1.7, 2.2); solid(-3.9, -0.9, 1.65, 1.95, 0.8); solid(1.1, 4.1, 1.2, 2.4, 1.6);
  const b = k.put(0, 4.4), h = 0.55, w = (h * serviceRatio('main')) / 2;
  for (const e of [-1, 1]) b.tube(t, [e * w * 0.85, 0, 0], [e * w * 0.85, 1.9, 0], 0.045, 0xe98a1c, 7);
  b.box(t, -w - 0.05, w + 0.05, 1.8, 1.9 + h, -0.05, 0.05, 0x3a3f43);
  b.panel(s.get('services'), -w, w, 1.85, 1.85 + h, 0.055, 0xffffff, serviceUV('main'));
}

/** A shelter with a bench, a map in a frame and the stop's own sign; it looks onto the street (+z). */
function busShelter(k: Kit, s: OutdoorSite): void {
  const t = s.get('trim'), glass = s.get('glass');
  k.box(t, -2, 2, 0, 0.13, -0.8, 0.75, 0xc4c0b6);
  for (const x of [-1.8, 1.8]) { k.box(t, x - 0.05, x + 0.05, 0.13, 2.45, -0.7, -0.6, 0x4a5257); k.box(t, x - 0.04, x + 0.04, 2.35, 2.45, -0.7, 0.6, 0x4a5257); }
  k.box(glass, -1.75, 0.6, 0.45, 2.2, -0.67, -0.64, 0x9fb8c2);
  k.box(t, 0.7, 1.75, 0.55, 2.15, -0.7, -0.6, 0x3a3f43);
  k.box(s.get('lamp'), 0.76, 1.69, 0.61, 2.09, -0.6, -0.59, 0xe9f1f4);
  k.box(t, -2.05, 2.05, 2.45, 2.55, -0.85, 0.8, 0x1c57a5);
  k.box(t, -1.7, 0.5, 0.52, 0.58, -0.5, -0.1, 0x8a6a48);
  for (const x of [-1.5, 0.3]) k.box(t, x - 0.03, x + 0.03, 0.13, 0.52, -0.45, -0.15, STEEL);
  const h = 0.34, w = (h * serviceRatio('bus')) / 2;
  k.panel(s.get('services'), -w, w, 2.56, 2.56 + h, 0.7, 0xffffff, serviceUV('bus'));
  k.box(t, -w - 0.03, w + 0.03, 2.53, 2.59 + h, 0.62, 0.69, 0x1c57a5);
  // The sign by the kerb.
  k.tube(t, [2.4, 0, 0.6], [2.4, 2.7, 0.6], 0.035, 0xb9bec1, 7);
  k.box(t, 2.38, 2.42, 2.2, 2.75, 0.32, 0.88, 0x1c57a5);
  s.collision.addPolygon([[-1.9, -0.75], [1.9, -0.75], [1.9, -0.55], [-1.9, -0.55]].map(([x, z]) => k.spot(x, z)), 2.5);
  const p = k.spot(2.4, 0.6);
  s.collision.addPost(p.x, p.z, 0.05);
  for (const x of [-1.2, -0.5, 0.2]) { const q = k.spot(x, -0.28); s.collision.addSeat(q.x, q.z, 0.58, k.yaw); }
}

/** Two charging posts for electric cars under a small canopy. */
function chargers(k: Kit, s: OutdoorSite): void {
  const t = s.get('trim');
  k.box(t, -1.9, 1.9, 0, 0.14, -0.5, 0.4, 0xc4c0b6);
  for (const x of [-1, 1]) {
    k.box(t, x - 0.3, x + 0.3, 0.14, 1.75, -0.2, 0.15, 0xf2f4f3);
    k.box(t, x - 0.31, x + 0.31, 1.35, 1.8, -0.21, 0.16, 0x0c8f6a);
    k.box(s.get('lamp'), x - 0.18, x + 0.18, 1.02, 1.28, 0.15, 0.16, 0x7fe0b8);
    k.box(t, x + 0.3, x + 0.42, 0.75, 1.05, -0.08, 0.06, 0x24282c);
    k.hose(t, [[x + 0.36, 0.78, 0.02], [x + 0.55, 0.32, 0.2], [x + 0.36, 0.2, 0.18], [x + 0.2, 0.6, 0.16]], 0.022, 0x17191c);
  }
  for (const x of [-1.8, 1.8]) k.tube(t, [x, 0.14, -0.4], [x, 2.75, -0.4], 0.05, 0x4a5257, 8);
  k.box(t, -2.1, 2.1, 2.75, 2.87, -0.7, 1.6, 0xf2f4f3);
  const h = 0.38, w = (h * serviceRatio('spklu')) / 2;
  k.box(t, -w - 0.04, w + 0.04, 2.85, 2.95 + h, 1.5, 1.58, 0x0c8f6a);
  k.panel(s.get('services'), -w, w, 2.9, 2.9 + h, 1.59, 0xffffff, serviceUV('spklu'));
  s.collision.addPolygon([[-1.9, -0.5], [1.9, -0.5], [1.9, 0.3], [-1.9, 0.3]].map(([x, z]) => k.spot(x, z)), 1.8);
}

export function* buildOutdoors(s: OutdoorSite): Steps {
  const { map, index, collision, owns, barred } = s;
  /** Whether a rectangle in front of and behind a spot is free. */
  const room = (k: Kit, hx: number, z0: number, z1: number) => {
    for (let i = -1; i <= 1; i += 0.25) for (let j = 0; j <= 1; j += 0.25) { const p = k.spot(hx * i, z0 + (z1 - z0) * j); if (!index.isOpen(p.x, p.z, 0.15) || collision.blocked(p.x, p.z, 0.15) || collision.wetAt(p.x, p.z) || barred(p.x, p.z)) return false; }
    return true;
  };
  const claim = (k: Kit, hx: number, z0: number, z1: number) => { for (let x = -hx; x <= hx + 0.1; x += 1.5) for (let z = z0; z <= z1 + 0.1; z += 1.5) { const p = k.spot(x, z); s.take(p.x, p.z); } };
  for (const a of map.areas) {
    if (a.ring.length < 4 || (a.kind !== 'pitch' && !a.play)) continue;
    const c = centroid(a.ring);
    if (!owns(c) || barred(c.x, c.z) || index.buildingAt(c.x, c.z) || index.lowAt(c.x, c.z, 1)) continue;
    yield;
    if (a.kind === 'pitch') pitch(s, a.ring, a.id);
    else {
      const b = minAreaBox(a.ring);
      for (const turn of [0, Math.PI / 2]) { const k = new Kit(c.x, c.z, Math.atan2(-b.uz, b.ux) + turn); if (room(k, 5, -4, 4.6)) { playground(k, s); claim(k, 5, -4, 4.6); break; } }
    }
  }
  for (const p of map.pois) {
    if (!p.stand || !owns(p.at)) continue;
    yield;
    if (index.buildingAt(p.at.x, p.at.z)) continue; // a machine in a shop, a stop that is a halte
    const near = index.nearestRoad(p.at.x, p.at.z, 25, (r) => r.drivable);
    if (!near) continue;
    // Beside the street, facing it, on the side it is mapped on.
    let [dx, dz] = [p.at.x - near.x, p.at.z - near.z];
    const l = Math.hypot(dx, dz);
    if (l < 0.3) {
      let u = { x: 1, z: 0 }, best = Infinity;
      near.road.pts.forEach((q, i) => { const o = near.road.pts[i - 1]; if (!o) return; const d = closestOnSegment(near.x, near.z, o.x, o.z, q.x, q.z).d, m = Math.hypot(q.x - o.x, q.z - o.z) || 1; if (d < best) [best, u] = [d, { x: (q.x - o.x) / m, z: (q.z - o.z) / m }]; });
      [dx, dz] = [u.z, -u.x];
    } else { dx /= l; dz /= l; }
    const yaw = Math.atan2(-dx, -dz), [hx, z0, z1] = p.stand === 'bus' ? [2.1, -0.85, 0.8] : p.stand === 'charge' ? [2, -0.7, 1.6] : [0.9, -0.8, 1.2];
    for (const back of p.stand === 'bus' ? [1.05, 1.8, 2.6, 3.6] : [Math.max(1.4, near.edge), near.edge + 1.5, 2, 3]) {
      const o = near.road.width / 2 + back, k = new Kit(near.x + dx * o, near.z + dz * o, yaw);
      if (!room(k, hx, z0, z1)) continue;
      if (p.stand === 'bus') busShelter(k, s);
      else if (p.stand === 'charge') chargers(k, s);
      else { cashCabin(k, s.get); collision.addPolygon([[-0.85, -0.75], [0.85, -0.75], [0.85, 0.75], [-0.85, 0.75]].map(([x, z]) => k.spot(x, z)), 2.85); }
      claim(k, hx, z0, z1);
      break;
    }
  }
  yield* underBridges(s, room, claim);
}

/** How far a new shelter keeps from another stop (m), and how far from the bridge it may stand. */
const STOP = { apart: 45, from: 7, to: 34 };
/** The ground at each end of a footbridge: open and paved, with a small bus shelter by the street unless there is a stop already. */
function* underBridges(s: OutdoorSite, room: (k: Kit, hx: number, z0: number, z1: number) => boolean, claim: (k: Kit, hx: number, z0: number, z1: number) => void): Steps {
  const { map, index, collision, owns, barred } = s, y = 0.012, stops: P2[] = map.pois.filter((p) => p.stand === 'bus').map((p) => p.at);
  for (const b of map.buildings) if (b.look?.kind === 'halte' || b.look?.kind === 'terminal') stops.push(centroid(b.ring));
  const feet = bridgeFeet(map.highs);
  for (const f of feet) {
    if (!owns(f.at)) continue;
    yield;
    const l = Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z), vx = (f.b.x - f.a.x) / l, vz = (f.b.z - f.a.z) / l, pave = s.get('path');
    const spot = (t: number, o: number) => ({ x: f.a.x + vx * t + f.ux * o, z: f.a.z + vz * t + f.uz * o });
    // In rows of a metre, as far as nothing else lies there.
    for (let o = -f.hw; o < f.hw; o++) for (let t = 0, from = -1; t <= l; t++) {
      const c = spot(t + 0.5, o + 0.5), on = t < l && index.isOpen(c.x, c.z, 0.3) && !collision.wetAt(c.x, c.z) && !barred(c.x, c.z);
      if (on && from < 0) from = t;
      if (on && t % 2 === 0 && (o + 40) % 2 === 0) s.take(c.x, c.z);
      if (on || from < 0) continue;
      const [a, b, c1, d] = [spot(from, o), spot(t, o), spot(t, o + 1), spot(from, o + 1)], up = vx * f.uz - vz * f.ux < 0;
      const uv = (p: P2): [number, number] => [p.x / 2, p.z / 2], q = up ? [a, b, c1, d] : [d, c1, b, a];
      pave.quad([q[0].x, y, q[0].z], [q[1].x, y, q[1].z], [q[2].x, y, q[2].z], [q[3].x, y, q[3].z], rgb(0xc9c5bb), q.flatMap(uv) as [number, number, number, number, number, number, number, number]);
      from = -1;
    }
    if (stops.some((p) => Math.hypot(p.x - f.at.x, p.z - f.at.z) < STOP.apart)) continue;
    const near = index.nearestRoad(f.at.x, f.at.z, 16, (r) => r.drivable && r.cls !== 'service' && r.cls !== 'living');
    if (!near) continue;
    // Along that street, on the side where the bridge comes down, as near to it as there is room.
    const pts = near.road.pts, places: Array<{ x: number; z: number; ux: number; uz: number; d: number }> = [];
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], m = Math.hypot(b.x - a.x, b.z - a.z) || 1, [ux, uz] = [(b.x - a.x) / m, (b.z - a.z) / m];
      for (let t = 1; t < m; t += 2) { const x = a.x + ux * t, z = a.z + uz * t, d = Math.hypot(x - near.x, z - near.z); if (d >= STOP.from && d <= STOP.to) places.push({ x, z, ux, uz, d }); }
    }
    places.sort((a, b) => a.d - b.d);
    let done = false;
    for (const p of places) {
      const side = Math.sign((f.at.x - near.x) * -p.uz + (f.at.z - near.z) * p.ux) || 1, nx = -p.uz * side, nz = p.ux * side;
      for (const back of [1.05, 1.8, 2.6, 3.6]) {
        const o = near.road.width / 2 + back, k = new Kit(p.x + nx * o, p.z + nz * o, Math.atan2(-nx, -nz));
        // Its roof under no bridge, and off the way down from one.
        const under = [-2, 0, 2].some((x) => [-0.8, 0.8].some((z) => { const c = k.spot(x, z); return index.roofed(c.x, c.z, 0.6, 3.2) || (collision.decks.heightAt(c.x, c.z, 9) ?? 0) > 0.3; }));
        if (under || !room(k, 2.1, -0.85, 0.8)) continue;
        busShelter(k, s);
        claim(k, 2.1, -0.85, 0.8);
        stops.push({ x: p.x, z: p.z });
        done = true;
        break;
      }
      if (done) break;
    }
  }
}

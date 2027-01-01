// Builds what runs above, beside and between the streets (geo/Highways): toll roads
// with barriers, lamps, direction boards and toll gates; decks on piers and ramps between
// walls; busways; footbridges with stairs; railways on ballast or viaducts with their
// masts and wires; high-voltage lines. Every stretch of map builds the steps whose
// middle lies in it, from the same line, so neighbours meet without a gap.

import type { Steps } from '../app/steps';
import { CONFIG } from '../game/GameConfig';
import { DECK_AT, type HighIndex, type HighLine, type HighMap, type TollGate } from '../geo/Highways';
import { closestOnSegment, dist, type P2, type WalkLine } from '../geo/geometry2d';
import { along, stops, type Stop } from '../geo/HighPath';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { DeckKind } from '../sim/Decks';
import { Kit } from './Kit';
import { rgb, shade, type MeshBatch, type RGB } from './MeshBatch';
import type { PropKey } from './Props';
import { knowsPlace, PLACE_RATIO, placeBoardUV, roadSignUV, wideUV } from './RoadArt';
import type { StreetIndex } from './RoadBuilder';
import type { Batches } from './Walls';

type V3 = [number, number, number];
export interface HighSite {
  highs: HighMap;
  high: HighIndex;
  index: StreetIndex;
  owns: (p: P2) => boolean;
  get: Batches;
  collision: CollisionWorld;
  /** Filled with where things stand on the ground, so nothing else is put there. */
  feet: P2[];
  /** Filled with the lines people walk over the footbridges, up the ramps and along the big roads: points with their height. */
  ways: WalkLine[];
  put: (key: PropKey, x: number, z: number, r: number, o?: { y?: number; yaw?: number; scale?: number; tint?: number }) => void;
}

const CONCRETE = rgb(0xc4c0b6), PALE = rgb(0xd8d5cc), DARK = rgb(0x2a2c2e), ZINC = rgb(0xaab0b3), STEEL = rgb(0x8d9296);
const ASPHALT = rgb(0xb2b2b3), WHITE = rgb(0xe4e2da), YELLOW = rgb(0xe0b02c), RAIL = rgb(0x8a6f5c), RED = rgb(0xc2262c);
/** Parapet of a deck: height, thickness at the top and at the foot (m). */
const WALL = { h: 0.95, top: 0.2, foot: 0.42 };
/** Under a footbridge or its stairs lower than this nobody can stand. */
const LOW = 1.9;
/** Of the ground version: just over the widest street, so nothing flickers. */
const FLOOR = 0.041;

const at = (p: Stop, o: number, y: number): V3 => [p.x + p.nx * o, y, p.z + p.nz * o];
const side = (p: Stop, o: number): P2 => ({ x: p.x + p.nx * o, z: p.z + p.nz * o });
const yawOf = (p: Stop) => Math.atan2(p.ux, p.uz);

export { along, stops };

export function* buildHighways(w: HighSite): Steps {
  const { highs, high, index, owns, get, collision, put, feet, ways } = w;
  /** A band between two steps, from offset o0 at height y0 to o1 at y1, seen from its left going up. */
  const band = (b: MeshBatch, p: Stop, q: Stop, o0: [number, number], y0: number, o1: [number, number], y1: number, col: RGB, per = 3) => {
    const wide = Math.hypot(o1[0] - o0[0], y1 - y0) / per, a = p.s / per, c = q.s / per;
    b.quad(at(p, o0[0], p.h + y0), at(p, o1[0], p.h + y1), at(q, o1[1], q.h + y1), at(q, o0[1], q.h + y0), col, [0, a, wide, a, wide, c, 0, c]);
  };
  const deckMat = get('cast');
  const street = (x: number, z: number, r: number) => { const e = index.nearestRoad(x, z, r + 0.01, (o) => o.drivable); return !!e && e.edge < r; };
  /** Another deck or road of this kind lies here at about this height: they join, so nothing stands between them. */
  const joined = (l: HighLine, x: number, z: number, h: number, r = -0.25, p?: Stop) => !!high.at(x, z, 0, (o, y, d) => o.no !== l.no && o.kind !== 'foot' && (o.kind === 'rail') === (l.kind === 'rail') && Math.abs(y - h) < 1.3 && d < r
    // Those who come the other way are always kept apart.
    && !(p && l.oneway && o.oneway && crossing(o, p) < -0.7));
  const box = (p: P2, ux: number, uz: number, hl: number, hw: number): P2[] => [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([a, b]) => ({ x: p.x + ux * a - uz * b, z: p.z + uz * a + ux * b }));

  /** Room for a pier of this radius from the ground up to a deck at h. */
  const footing = (l: HighLine, x: number, z: number, r: number, h: number): boolean => {
    if (index.nearestRoad(x, z, r + 0.6, (o) => o.cls !== 'path' || o.width > 2)) return false;
    if (index.buildingAt(x, z)) return false;
    return !high.at(x, z, r + 0.3, (o, y) => o.no !== l.no && y < h - 2.2);
  };
  const pier = (x: number, z: number, yaw: number, wx: number, wz: number, top: number, ground = 0) => {
    const k = new Kit(x, z, yaw, ground), c = deckMat;
    k.box(c, -wx / 2 - 0.25, wx / 2 + 0.25, 0, 0.5, -wz / 2 - 0.25, wz / 2 + 0.25, 0xaeaaa0);
    k.box(c, -wx / 2, wx / 2, 0.5, top, -wz / 2, wz / 2, 0xc4c0b6);
    // Black and yellow where wheels could reach it.
    if (index.nearestRoad(x, z, 5, (o) => o.drivable)) for (let i = 0; i < 4; i++) k.box(get('trim'), -wx / 2 - 0.02, wx / 2 + 0.02, 0.5 + i * 0.32, 0.82 + i * 0.32, -wz / 2 - 0.02, wz / 2 + 0.02, i % 2 ? 0x26282b : 0xe0b02c);
    collision.addPolygon([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => k.spot((a * wx) / 2, (b * wz) / 2)), top);
    feet.push({ x, z });
  };

  /** Piers under a deck: one in the middle with a hammer head, else a frame across what lies below. */
  const piers = (l: HighLine, st: Stop[], every: number, thick: number, slim: boolean) => {
    const total = st[st.length - 1].s;
    for (let s0 = Math.min(every / 2, total / 2); s0 < total; s0 += every) {
      for (const d of [0, 2, -2, 4, -4, 7, -7, 10, -10, 13, -13]) {
        if (s0 + d < 1 || s0 + d > total - 1) continue;
        const p = along(st, s0 + d), mine = owns(p);
        if (p.h < DECK_AT.wall + 0.2) break;
        const yaw = yawOf(p), top = p.h - thick, cap = slim ? 0.8 : 1.3;
        // Two tracks or lanes side by side stand on the piers of the first of them.
        if (slim && high.at(p.x, p.z, 3.4, (o, y, e) => o.no < l.no && o.kind === l.kind && Math.abs(y - p.h) < 0.8 && e < 3.4 && Math.abs(crossing(o, p)) > 0.96)) { if (d === 0) break; continue; }
        let twin = 0;
        if (slim) for (const o of [4.2, -4.2]) if (high.at(p.x + p.nx * o, p.z + p.nz * o, 0, (q, y) => q.no !== l.no && q.kind === l.kind && Math.abs(y - p.h) < 0.8 && Math.abs(crossing(q, p)) > 0.96)) twin = o / 2;
        const r = slim ? 0.9 : Math.min(1.3, p.hw * 0.22), mid = { x: p.x + p.nx * twin, z: p.z + p.nz * twin };
        if (footing(l, mid.x, mid.z, r, p.h)) {
          if (mine) {
            pier(mid.x, mid.z, yaw, r * 2, slim ? 1.5 : 1.7, top - cap);
            const k = new Kit(mid.x, mid.z, yaw), arm = slim ? (twin ? 3.9 : 1.9) : p.hw * 0.78, b = deckMat;
            // The head widens upwards.
            for (const [z, f] of [[0.95, 1], [-0.95, -1]] as const) {
              const v: V3[] = [k.at(-r, top - cap - 0.5, z), k.at(r, top - cap - 0.5, z), k.at(arm, top - 0.35, z), k.at(arm, top, z), k.at(-arm, top, z), k.at(-arm, top - 0.35, z)];
              const t = f > 0 ? [[0, 1, 2, 5], [5, 2, 3, 4]] : [[1, 0, 5, 2], [2, 5, 4, 3]];
              for (const [q0, q1, q2, q3] of t) b.quad(v[q0], v[q1], v[q2], v[q3], CONCRETE);
            }
            for (const s of [-1, 1]) {
              const [a, c, e, g] = [k.at(s * r, top - cap - 0.5, -0.95), k.at(s * r, top - cap - 0.5, 0.95), k.at(s * arm, top - 0.35, 0.95), k.at(s * arm, top - 0.35, -0.95)], [i, j] = [k.at(s * arm, top, 0.95), k.at(s * arm, top, -0.95)];
              if (s > 0) { b.quad(c, a, g, e, shade(CONCRETE, 0.8)); b.quad(e, g, j, i, CONCRETE); } else { b.quad(a, c, e, g, shade(CONCRETE, 0.8)); b.quad(g, e, i, j, CONCRETE); }
            }
          }
          break;
        }
        // Astride: the nearest free spots to the left and right of what is below.
        const spot = (sg: number) => { for (let o = p.hw * 0.5; o < p.hw + 9; o += 0.8) { const q = { x: p.x + p.nx * o * sg, z: p.z + p.nz * o * sg }; if (footing(l, q.x, q.z, 0.8, p.h)) return o * sg; } return null; };
        const [a, b] = [spot(-1), spot(1)];
        if (a === null || b === null) continue;
        if (mine) {
          for (const o of [a, b]) pier(p.x + p.nx * o, p.z + p.nz * o, yaw, 1.5, 1.5, top - 1.5);
          const k = new Kit(p.x, p.z, yaw);
          // Kit's x points to the left of the way on.
          k.box(deckMat, Math.min(-a, -b) - 1, Math.max(-a, -b) + 1, top - 1.5, top, -0.95, 0.95, 0xbdb9af);
        }
        break;
      }
    }
  };
  /** How much a line runs the same way as p there: 1 along, 0 across. */
  const crossing = (o: HighLine, p: Stop): number => {
    let best = Infinity, c = 0;
    for (let i = 1; i < o.pts.length; i++) {
      const [a, b] = [o.pts[i - 1], o.pts[i]], d = closestOnSegment(p.x, p.z, a.x, a.z, b.x, b.z).d;
      if (d < best) [best, c] = [d, ((b.x - a.x) * p.ux + (b.z - a.z) * p.uz) / (dist(a, b) || 1)];
    }
    return c;
  };

  /**
   * One edge of a step, for its wall: near another road in pieces short enough for the wall to end where they join.
   * Where the other carriageway is mapped closer than both are wide, one wall for the two stands in the middle.
   */
  const pieces = (l: HighLine, p: Stop, q: Stop, s: 1 | -1): Array<[Stop, Stop]> => {
    const h = (p.h + q.h) / 2, o = s * p.hw, half = (q.s - p.s) / 2;
    if (!high.at((p.x + q.x) / 2 + p.nx * o, (p.z + q.z) / 2 + p.nz * o, half + 1, (r, y) => r.no !== l.no && r.kind !== 'foot' && r.kind !== 'rail' && Math.abs(y - h) < 2.5)) return [[p, q]];
    const n = Math.max(1, Math.ceil(half / 1.5)), out: Array<[Stop, Stop]> = [], mine: boolean[] = [];
    const at = Array.from({ length: n + 1 }, (_, i) => {
      const k = { ...(i === 0 ? p : i === n ? q : along([p, q], p.s + ((q.s - p.s) * i) / n)) };
      mine.push(true);
      if (s < 0 || !l.oneway) return k;
      let wide = k.hw;
      high.at(k.x, k.z, 0.01 + k.hw, (r, y, d) => {
        const other = r.width / 2, gap = d + other;
        if (r.no === l.no || !r.oneway || r.kind === 'foot' || r.kind === 'rail' || Math.abs(y - k.h) > 1.3 || gap >= k.hw + other || crossing(r, k) > -0.7) return false;
        let right = false;
        high.at(k.x + k.nx * 0.4, k.z + k.nz * 0.4, 0.01 + k.hw, (t, _y, e) => { if (t.no === r.no && e < d) right = true; return right; });
        if (right) { wide = Math.min(wide, (gap * k.hw) / (k.hw + other) + 0.2); if (r.no < l.no) mine[i] = false; }
        return false;
      });
      k.hw = wide;
      return k;
    });
    for (let i = 1; i <= n; i++) if (mine[i - 1] || mine[i]) out.push([at[i - 1], at[i]]);
    return out;
  };

  // --- Roads --------------------------------------------------------------------
  const road = function* (l: HighLine): Steps {
    const st = stops(l), total = st[st.length - 1].s, asphalt = get('asphalt'), paint = get('paint'), trim = get('trim');
    const thick = l.width > 9 ? 2 : 1.5, bus = l.kind === 'bus';
    // On foot along the edge, the hard shoulder where there is one: left of the traffic, on both sides of a road with traffic both ways.
    const edges = (bus || !CONFIG.highway.walkers ? [] : l.oneway ? [-1] : [-1, 1]).map((s) => ({ s, line: [] as WalkLine }));
    const cut = () => { for (const e of edges) { if (e.line.length > 1) ways.push(Object.assign(e.line, { road: true as const })); e.line = []; } };
    for (let i = 1; i < st.length; i++) {
      const [p, q] = [st[i - 1], st[i]], m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, h = (p.h + q.h) / 2;
      if (!owns(m)) { cut(); continue; }
      if (i % 24 === 0) yield;
      const hall = index.buildingAt(m.x, m.z);
      if (hall && (hall.landmark || (h > 2 && hall.look?.kind === 'station'))) { cut(); continue; }
      const low = h < DECK_AT.ground, y = low ? Math.max(0, FLOOR - (bus ? 0.008 : 0) - Math.min(p.h, q.h)) : 0;
      asphalt.quad(at(p, -p.hw, p.h + y), at(p, p.hw, p.h + y), at(q, q.hw, q.h + y), at(q, -q.hw, q.h + y), bus && low ? rgb(0xc9c2b8) : ASPHALT,
        [[p, -p.hw], [p, p.hw], [q, q.hw], [q, -q.hw]].flatMap(([a, o]) => { const v = at(a as Stop, o as number, 0); return [v[0] / 6, -v[2] / 6]; }), undefined, 0.6);
      collision.addDeck([side(p, -p.hw), side(p, p.hw), side(q, q.hw), side(q, -q.hw)], p, q, p.h + y, q.h + y, h < DECK_AT.wall ? 0.4 : thick, l.kind as DeckKind);
      for (const { s, line } of edges) {
        const k = (v: Stop) => ({ ...side(v, s * (v.hw - 0.85)), y: v.h + y });
        if (!line.length) line.push(k(p));
        line.push(k(q));
      }
      // Where the walls of a ramp end and the piers begin: nobody walks in under it.
      const next = st[i + 1];
      if (next && !low && (h < DECK_AT.wall) !== ((q.h + next.h) / 2 < DECK_AT.wall)) collision.addRail(side(q, -q.hw), side(q, q.hw), [0, 0], [q.h - 0.8, q.h - 0.8]);
      const step: readonly [Stop, Stop] = [p, q];
      for (const s of [-1, 1] as const) for (const [p, q] of pieces(l, ...step, s)) {
        const m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, h = (p.h + q.h) / 2;
        const e = { x: m.x + p.nx * s * (p.hw - 0.2), z: m.z + p.nz * s * (p.hw - 0.2) }, open = joined(l, e.x, e.z, h, -0.25, p) || (low && street(e.x, e.z, 0.35));
        if (open) continue;
        const o = (d: number): [number, number] => [s * (p.hw - d), s * (q.hw - d)], b = deckMat;
        const face = (a: [number, number], ya: number, c: [number, number], yc: number, col = CONCRETE) => (s > 0 ? band(b, p, q, a, ya, c, yc, col) : band(b, p, q, c, yc, a, ya, col));
        if (low) {
          if (bus) {
            // Concrete kerb blocks between the busway and the other lanes.
            if (Math.floor(p.s / 3) % 6 !== 5) { face(o(0.16), 0.2, o(0), 0.2, PALE); face(o(0), 0.2, o(-0.04), 0, PALE); face(o(0.2), 0, o(0.16), 0.2, Math.floor(p.s / 1.5) % 2 ? YELLOW : DARK); }
            continue;
          }
          if (l.kind === 'street') continue;
          if (s > 0 && l.oneway && !l.link) {
            // Concrete barrier along the middle of the toll road.
            face(o(0.62), 0, o(0.42), 0.32); face(o(0.42), 0.32, o(0.36), 0.85); face(o(0.36), 0.85, o(0.2), 0.85, PALE); face(o(0.2), 0.85, o(-0.06), 0);
          } else {
            // Crash barrier: a ribbed steel beam on posts.
            for (const [y0, y1, d] of [[0.5, 0.6, 0.1], [0.6, 0.66, 0.16], [0.66, 0.76, 0.1]] as const) { const f = (a: [number, number], ya: number, c: [number, number], yc: number) => (s > 0 ? band(trim, p, q, a, ya, c, yc, ZINC) : band(trim, p, q, c, yc, a, ya, ZINC)); f(o(d + 0.12), y0, o(d + 0.12), y1); f(o(0.14), y1, o(0.14), y0); }
            for (let t = Math.ceil(p.s / 4) * 4; t < q.s; t += 4) { const k = along([p, q], t), v = at(k, s * (k.hw - 0.12), k.h + 0.38); trim.box(v[0], v[1], v[2], 0.1, 0.76, 0.14, STEEL, yawOf(k)); }
          }
          collision.addRail(side(p, s * (p.hw - 0.25)), side(q, s * (q.hw - 0.25)), [0, 0], [p.h + 0.85, q.h + 0.85]);
          continue;
        }
        // Parapet, wider at its foot.
        collision.addRail(side(p, s * (p.hw - 0.2)), side(q, s * (q.hw - 0.2)), h < DECK_AT.wall ? [0, 0] : [p.h - thick, q.h - thick], [p.h + WALL.h, q.h + WALL.h]);
        face(o(WALL.foot), 0, o(WALL.foot - 0.12), 0.32); face(o(WALL.foot - 0.12), 0.32, o(WALL.top + 0.02), WALL.h); face(o(WALL.top + 0.02), WALL.h, o(0), WALL.h, PALE);
        if (h < DECK_AT.wall) {
          // A ramp between two walls, in panels.
          const [a, c, d, e2] = [at(p, s * p.hw, p.h + WALL.h), at(p, s * p.hw, 0), at(q, s * q.hw, 0), at(q, s * q.hw, q.h + WALL.h)], uv = [p.s / 3, (p.h + 1) / 3, p.s / 3, 0, q.s / 3, 0, q.s / 3, (q.h + 1) / 3];
          if (s > 0) b.quad(a, c, d, e2, CONCRETE, uv); else b.quad(c, a, e2, d, CONCRETE, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]);
          for (let t = Math.ceil(p.s / 3) * 3; t < q.s; t += 3) { const k = along([p, q], t), v = at(k, s * (k.hw + 0.02), (k.h + 0.1) / 2); trim.box(v[0], v[1], v[2], 0.05, Math.max(0.05, k.h - 0.1), 0.05, rgb(0x8f8b82), yawOf(k)); }
        } else {
          face(o(0), WALL.h, o(0), -0.5); face(o(0), -0.5, o(p.hw * 0.5), -thick + 0.35, shade(CONCRETE, 0.82));
          face(o(p.hw * 0.5), -thick + 0.35, o(p.hw * 0.58), -thick, shade(CONCRETE, 0.78));
        }
      }
      if (h >= DECK_AT.wall) {
        band(deckMat, p, q, [p.hw * 0.42, q.hw * 0.42], -thick, [-p.hw * 0.42, -q.hw * 0.42], -thick, shade(CONCRETE, 0.7));
      }

      // Lines on it: lanes in dashes, edges in full.
      const mark = (o0: number, o1: number, wide: number, col: RGB, a = p, c = q) => { const [r0, r1] = [at(a, o0 - wide / 2, a.h + y + 0.005), at(a, o0 + wide / 2, a.h + y + 0.005)], [r2, r3] = [at(c, o1 + wide / 2, c.h + y + 0.005), at(c, o1 - wide / 2, c.h + y + 0.005)]; paint.quad(r0, r1, r2, r3, col); };
      const n = l.lanes, lane = l.kind === 'toll' ? 3.5 : l.kind === 'street' ? 3.3 : 3.4;
      // The hard shoulder of a toll road is on the left.
      const left = (k: Stop) => (l.kind === 'toll' ? k.hw * 2 - n * lane - 0.9 : (k.hw * 2 - n * lane) / 2) - k.hw;
      for (const s of [-1, 1]) { const o = (k: Stop) => (s < 0 ? left(k) : left(k) + n * lane); const e = { x: m.x + p.nx * o(p), z: m.z + p.nz * o(p) }; if (!joined(l, e.x, e.z, h) && !(low && street(e.x, e.z, 0.2)) && !(bus && low)) mark(o(p), o(q), 0.15, s > 0 && l.oneway ? YELLOW : WHITE); }
      for (let k = 1; k < n; k++) for (let t = Math.ceil(p.s / 12) * 12; t < q.s; t += 12) {
        const [a, c] = [along(st, t), along(st, Math.min(total, t + 4.5))], o = left(a) + k * lane, e = at(a, o, 0), solid = !l.oneway && k * 2 === n;
        if (!joined(l, e[0], e[2], a.h) && !solid) mark(o, left(c) + k * lane, 0.14, WHITE, a, c);
      }
      if (!l.oneway && n % 2 === 0) mark(left(p) + (n / 2) * lane, left(q) + (n / 2) * lane, 0.15, YELLOW);
    }
    cut();
    piers(l, st, l.width > 9 ? 32 : 27, thick, bus);

    // Lamps along the middle of a one-way road (they reach over both sides), else on the left.
    for (let s = 20; s < total; s += 38) {
      const p = along(st, s), sg = l.oneway && l.kind === 'toll' && !l.link ? 1 : -1, o = sg * (p.hw - 0.14), x = p.x + p.nx * o, z = p.z + p.nz * o;
      if (bus || !owns({ x, z }) || joined(l, x, z, p.h) || (p.h < DECK_AT.ground && street(x, z, 0.5))) continue;
      put('highLamp', x, z, p.h < DECK_AT.ground ? 0.16 : 0, { y: Math.max(p.h, 0) + WALL.h, yaw: Math.atan2(-p.nx * sg, -p.nz * sg) });
    }
    boards(l, st, total);
  };

  /** Direction boards over the lanes, speed limits, and signs where a ramp begins. */
  const boards = (l: HighLine, st: Stop[], total: number) => {
    const gantry = (s: number, name: string) => {
      const p = along(st, s);
      if (!owns(p) || high.at(p.x, p.z, 3, (o, y) => o.no !== l.no && y > p.h + 2 && y < p.h + 9)) return;
      const k = new Kit(p.x, p.z, yawOf(p) + Math.PI, p.h), hw = p.hw + (p.h > DECK_AT.ground ? -0.1 : 0.35), g = get('trim');
      const joint = [-1, 1].map((a) => { const q = k.spot(a * hw, 0); return street(q.x, q.z, 0.3) || joined(l, q.x, q.z, p.h) ? 0 : a; });
      if (!joint[0] && !joint[1]) return;
      const x0 = joint[0] ? -hw : hw - Math.min(hw * 2, 7), x1 = joint[1] ? hw : -hw + Math.min(hw * 2, 7), hold = p.h > DECK_AT.ground ? WALL.h : 0;
      for (const [a, on] of [[-hw, joint[0]], [hw, joint[1]]] as const) if (on) { k.tube(g, [a, hold - 0.1, 0], [a, 7.6, 0], 0.17, 0x9aa1a4, 10); if (!hold) collision.addPost(k.spot(a, 0).x, k.spot(a, 0).z, 0.2); }
      for (const y of [6.3, 7.5]) k.box(g, x0, x1, y - 0.07, y + 0.07, -0.08, 0.08, 0x9aa1a4);
      for (let x = x0 + 0.6; x < x1; x += 1.2) k.tube(g, [x, 6.3, 0], [Math.min(x1, x + 0.6), 7.5, 0], 0.03, 0x9aa1a4, 5);
      const bw = Math.min(5.6, x1 - x0 - 0.4), bh = bw / PLACE_RATIO, mid = (x0 + x1) / 2;
      k.box(g, mid - bw / 2, mid + bw / 2, 6.9 - bh / 2, 6.9 + bh / 2, 0.1, 0.16, 0x55595c);
      k.panel(get('roads'), mid - bw / 2, mid + bw / 2, 6.9 - bh / 2, 6.9 + bh / 2, 0.17, 0xffffff, placeBoardUV(name));
    };
    if (l.kind === 'toll' && knowsPlace(l.dest) && total > 60) gantry(Math.min(total * 0.3, 60), l.dest);
    const sign = (s: number, kind: 'max80' | 'max60' | 'noWalk' | 'high' | 'max40', side: 1 | -1, tall = 0) => {
      const p = along(st, s), ground = p.h < DECK_AT.ground, o = side * (p.hw + (ground ? 0.45 : -0.12)), x = p.x + p.nx * o, z = p.z + p.nz * o;
      if (!owns({ x, z }) || (ground && (street(x, z, 0.25) || index.buildingAt(x, z))) || joined(l, x, z, p.h)) return;
      const k = new Kit(x, z, yawOf(p) + Math.PI, ground ? 0 : p.h + WALL.h - 0.05), r = 0.38, y = (ground ? 2.7 : 1.7) + tall;
      k.tube(get('trim'), [0, 0, 0], [0, y + r, 0], 0.035, 0xb9bec1, 7);
      k.panel(get('roads'), -r, r, y - r, y + r, 0.05, 0xffffff, roadSignUV(kind));
      const back = new Kit(x, z, yawOf(p), k.y);
      back.box(get('trim'), -r * 0.8, r * 0.8, y - r * 0.8, y + r * 0.8, -0.04, -0.03, 0x8d9296);
      if (ground) collision.addPost(x, z, 0.06);
    };
    if (l.kind === 'toll' && !l.link && total > 250) for (let s = 140; s < total - 60; s += 620) sign(s, 'max80', -1);
    if (l.kind !== 'bus' && !l.before && st[0].h < 1) for (const side of [-1, 1] as const) sign(Math.min(4, total / 3), 'noWalk', side);
    if (l.kind === 'street' && !l.before && total > 30) sign(Math.min(14, total / 2), l.link ? 'max40' : 'max60', -1);
  };

  // --- Railways --------------------------------------------------------------------
  const rail = function* (l: HighLine): Steps {
    const st = stops(l, 10), total = st[st.length - 1].s, trim = get('trim'), track = get('track');
    const inHall = (x: number, z: number) => { const b = index.buildingAt(x, z); return !!b && (b.look?.kind === 'station' || !!b.landmark); };
    for (let i = 1; i < st.length; i++) {
      const [p, q] = [st[i - 1], st[i]], m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, h = (p.h + q.h) / 2;
      if (!owns(m) || inHall(m.x, m.z)) continue;
      if (i % 30 === 0) yield;
      const low = h < DECK_AT.ground, flush = low && street(m.x, m.z, 1.2), up = low ? (flush ? 0.03 : 0.2) : 0.24, len = q.s - p.s;
      const lay = (o: number, y: number, a = p, c = q) => [at(a, o, a.h + y), at(c, o, c.h + y)] as const;
      if (!flush) {
        const [[a, d], [b, c]] = [lay(-1.3, up), lay(1.3, up)];
        track.quad(a, b, c, d, low ? [1, 1, 1] : [1.18, 1.18, 1.18], [0, p.s / 1.2, 1, p.s / 1.2, 1, q.s / 1.2, 0, q.s / 1.2]);
        if (low) {
          for (const s of [-1, 1]) { const [[e, f], [g, k]] = [lay(s * 1.3, up), lay(s * 2.1, 0.01)]; const uv = [0.02, p.s / 1.2, 0.09, p.s / 1.2, 0.09, q.s / 1.2, 0.02, q.s / 1.2]; if (s > 0) track.quad(e, g, k, f, [0.9, 0.9, 0.9], uv); else track.quad(g, e, f, k, [0.9, 0.9, 0.9], uv); }
          collision.addSurfaceLine(p, q, 1.3, up);
        }
      }
      // The two rails.
      for (const o of [-0.55, 0.55]) {
        const top = up + (flush ? 0.03 : 0.15), [[a, d], [b, c]] = [lay(o - 0.035, top), lay(o + 0.035, top)], [[e, f], [g, k]] = [lay(o - 0.035, up - 0.02), lay(o + 0.035, up - 0.02)];
        trim.quad(a, b, c, d, STEEL); trim.quad(b, g, k, c, RAIL); trim.quad(e, a, d, f, RAIL);
      }
      if (low) continue;
      if (h < DECK_AT.wall) {
        // An embankment of earth beside its bed.
        const grass = get('grass');
        for (const s of [-1, 1]) {
          if (joined(l, m.x + p.nx * s * 2, m.z + p.nz * s * 2, h, 0)) continue;
          const [a, d] = lay(s * 2.1, 0.02), spread = (k: Stop) => 2.1 + k.h * 0.9, [b, c] = [at(p, s * spread(p), 0), at(q, s * spread(q), 0)], uv = [a, b, c, d].flatMap((v) => [v[0] / 5, -v[2] / 5]);
          if (s > 0) grass.quad(a, b, c, d, rgb(0xc9c4a6), uv); else grass.quad(b, a, d, c, rgb(0xc9c4a6), [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]);
        }
        band(get('grass'), p, q, [-2.1, -2.1], 0.02, [2.1, 2.1], 0.02, rgb(0xb8b09a));
        collision.addPolygon(box(m, p.ux, p.uz, len / 2 + 0.05, 2.1 + h * 0.45), h);
        continue;
      }
      // Viaduct: a trough on a box girder; no wall between two tracks side by side.
      band(deckMat, p, q, [-2.1, -2.1], 0.04, [2.1, 2.1], 0.04, CONCRETE);
      band(deckMat, p, q, [0.95, 0.95], -1.9, [-0.95, -0.95], -1.9, shade(CONCRETE, 0.7));
      for (const s of [-1, 1]) {
        const inner = joined(l, m.x + p.nx * s * 2.05, m.z + p.nz * s * 2.05, h, 0.35), f = (a: number, ya: number, c: number, yc: number, col = CONCRETE) => (s > 0 ? band(deckMat, p, q, [a, a], ya, [c, c], yc, col) : band(deckMat, p, q, [-c, -c], yc, [-a, -a], ya, col));
        if (!inner) { f(1.9, 0.04, 1.9, 1.1); f(1.9, 1.1, 2.1, 1.1, PALE); f(2.1, 1.1, 2.1, -0.35); }
        f(2.1, -0.35, 1.2, -0.7, shade(CONCRETE, 0.82)); f(1.2, -0.7, 0.95, -1.9, shade(CONCRETE, 0.76));
      }
    }
    piers(l, st, 28, 1.9, true);
    // Masts with an arm over the track, and the wire above it. A light railway or the high-speed line takes its power elsewhere or higher up.
    if (l.light && l.h.some((h) => h > 3) && !/MRT/i.test(l.name)) return;
    let last: Stop | null = null;
    for (let s = Math.min(20, total / 2); s <= total; s += 46) {
      yield;
      const p = along(st, s), sg = joined(l, p.x + p.nx * 3.4, p.z + p.nz * 3.4, p.h, 1) ? -1 : 1, o = sg * (p.h > DECK_AT.wall ? 2 : 2.7), x = p.x + p.nx * o, z = p.z + p.nz * o, hall = inHall(p.x, p.z);
      const from = last;
      last = hall ? null : p;
      if (from && !hall && owns({ x: (from.x + p.x) / 2, z: (from.z + p.z) / 2 })) {
        const n = 4;
        let a: V3 = [from.x, from.h + 6.3, from.z], b: V3 = [from.x, from.h + 5.2, from.z];
        for (let i = 1; i <= n; i++) {
          const k = along(st, from.s + ((p.s - from.s) * i) / n), t = i / n, c: V3 = [k.x, k.h + 6.3 - 3.6 * t * (1 - t), k.z], d: V3 = [k.x, k.h + 5.2, k.z];
          trim.tube(a, c, 0.012, 0.012, 3, DARK); trim.tube(b, d, 0.012, 0.012, 3, DARK); trim.tube(c, d, 0.006, 0.006, 3, DARK);
          [a, b] = [c, d];
        }
      }
      if (hall || !owns({ x, z }) || (p.h < 1 && (street(x, z, 0.4) || index.buildingAt(x, z) || joined(l, x, z, p.h, 0.3)))) continue;
      put('mast', x, z, p.h < 1 ? 0.16 : 0, { y: p.h > 1 ? p.h : 0, yaw: Math.atan2(-p.nx * sg, -p.nz * sg) });
    }
  };

  // --- Footbridges -------------------------------------------------------------------
  interface Up { x: number; z: number; h: number }
  /** A flat piece between flights: its middle, the way it lies, half its length and width, and which sides are open (back, ahead, left, right). */
  interface Flat { x: number; z: number; h: number; ux: number; uz: number; hl: number; hw: number; open: [boolean, boolean, boolean, boolean] }
  interface StairPlan { w: number; /** Beside the bridge: how far before its end. */ gap?: number; nodes: Up[]; flats: Flat[]; flights: Array<{ a: Up; b: Up }>; out: P2 }
  /** Stairs from the end of a footbridge to the ground, where there is room for them: straight on, to a side, or folded back beside themselves. */
  const stairs = (l: HighLine, p: Up, ux: number, uz: number, inside: (x: number, z: number) => boolean, hall: boolean, long: number): StairPlan | null => {
    const clear = (x: number, z: number, h: number, w: number, nx: number, nz: number) => !street(x, z, w * 0.75) && ![0, w, -w].some((o) => inside(x + nx * o, z + nz * o))
      && !high.at(x, z, w * 0.8, (o, y) => o.no !== l.no && y < h + 2 && y > h - 2.3);
    const run = (a: Up, b: Up, w: number) => { const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d; for (let t = 0; t <= 1.001; t += 0.12) if (!clear(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.h + (b.h - a.h) * t, w, nx, nz)) return false; return true; };
    const dirs: Array<[number, number]> = [[-uz, ux], [uz, -ux], [ux, uz]];
    for (const [w, steep] of [[1.4, 1.65], [1.1, 1.5], [0.8, 1.3]] as const) for (const fold of [false, true]) for (const ahead of hall ? [-0.2 - w, -3, -5, -7, -10, -14, -19, -25] : [0, 1.5, 3, 5, 7, 9, -2, -4, -7, -10, -14, -19, -25]) {
      if (-ahead > long - 1.5) continue;
      // The landing at the end of the bridge, or beside it a little before that end.
      const back = ahead < 0, o = back ? W + w : 0;
      for (const [dx, dz] of dirs) {
        const on = dx * ux + dz * uz > 0.5;
        if (on && (back || hall)) continue;
        const c = { x: p.x + ux * (ahead + (back ? 0 : w)) + (back ? dx * o : 0), z: p.z + uz * (ahead + (back ? 0 : w)) + (back ? dz * o : 0), h: p.h };
        if (!back && ahead > 0 && !clear(c.x, c.z, c.h, w, -uz, ux) && inside(c.x, c.z)) continue;
        // Beside the bridge the flight runs along it, either way; at its end the way the landing looks.
        for (const [fx, fz] of back ? [[ux, uz], [-ux, -uz]] : [[dx, dz]]) {
          const len = p.h * steep, a = { x: c.x + fx * w, z: c.z + fz * w, h: p.h };
          const flat: Flat = { x: c.x, z: c.z, h: p.h, ux: fx, uz: fz, hl: w, hw: w, open: [false, true, false, false] };
          const face = (x: number, z: number) => { const f = x * fx + z * fz, n = x * -fz + z * fx; if (f < -0.5) flat.open[0] = true; else if (n < -0.5) flat.open[2] = true; else if (n > 0.5) flat.open[3] = true; };
          face(back ? -dx : -ux, back ? -dz : -uz);
          const bridge: Flat[] = !back && ahead > 0 ? [{ x: p.x + ux * ahead / 2, z: p.z + uz * ahead / 2, h: p.h, ux, uz, hl: ahead / 2, hw: w, open: [true, true, false, false] }] : [];
          const start: Up[] = back ? [{ x: p.x + ux * ahead, z: p.z + uz * ahead, h: p.h }, c] : [c];
          if (!fold) {
            const b = { x: a.x + fx * len, z: a.z + fz * len, h: 0 };
            if (run(a, b, w) && clear(b.x + fx * 0.6, b.z + fz * 0.6, 0, w, -fz, fx)) return { w, ...(back ? { gap: ahead } : {}), nodes: [...start, a, b], flats: [flat, ...bridge], flights: [{ a, b }], out: { x: fx, z: fz } };
            continue;
          }
          for (const sg of [1, -1]) {
            const off = 2 * w + 0.3, nx = -fz * sg, nz = fx * sg, m = { x: a.x + (fx * len) / 2, z: a.z + (fz * len) / 2, h: p.h / 2 };
            // Not back into the bridge itself.
            if (back ? nx * -dx + nz * -dz > 0.5 : nx * -ux + nz * -uz > 0.5) continue;
            const turn = { x: m.x + fx * w, z: m.z + fz * w, h: m.h }, a2 = { x: m.x + nx * off, z: m.z + nz * off, h: m.h }, b2 = { x: a2.x - (fx * len) / 2, z: a2.z - (fz * len) / 2, h: 0 };
            if (!run(a, m, w) || !run(a2, b2, w) || !clear(turn.x, turn.z, m.h, w, nx, nz) || !clear(turn.x + nx * off, turn.z + nz * off, m.h, w, nx, nz) || !clear(b2.x - fx * 0.6, b2.z - fz * 0.6, 0, w, nx, nz)) continue;
            const half: Flat = { x: turn.x + (nx * off) / 2, z: turn.z + (nz * off) / 2, h: m.h, ux: fx, uz: fz, hl: w, hw: w + off / 2, open: [true, false, false, false] };
            return { w, ...(back ? { gap: ahead } : {}), nodes: [...start, a, m, turn, { x: turn.x + nx * off, z: turn.z + nz * off, h: m.h }, a2, b2], flats: [flat, ...bridge, half], flights: [{ a, b: m }, { a: a2, b: b2 }], out: { x: -fx, z: -fz } };
          }
        }
      }
    }
    return null;
  };
  const W = 1.4;
  const landing = (f: Flat, tint: number) => {
    const k = new Kit(f.x, f.z, Math.atan2(f.ux, f.uz)), g = get('trim'), { hl, hw, h } = f;
    k.box(deckMat, -hw, hw, h - 0.3, h, -hl, hl, 0xb9b5ab);
    collision.addDeck([[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([x, z]) => k.spot(x, z)), k.spot(0, -hl), k.spot(0, hl), h, h, 0.35, 'foot');
    // Kit's x is to the left of the way it faces.
    const sides: Array<[boolean, [number, number], [number, number]]> = [[f.open[0], [-hw, -hl], [hw, -hl]], [f.open[1], [-hw, hl], [hw, hl]], [f.open[2], [hw, -hl], [hw, hl]], [f.open[3], [-hw, -hl], [-hw, hl]]];
    for (const [open, a, b] of sides) {
      if (open) continue;
      collision.addRail(k.spot(...a), k.spot(...b), [h - 0.4, h - 0.4], [h + 1.1, h + 1.1]);
      for (const y of [0.45, 0.75, 1.1]) k.tube(g, [a[0], h + y, a[1]], [b[0], h + y, b[1]], 0.03, 0x9aa1a4, 6);
      for (const t of [0, 0.5, 1]) k.tube(g, [a[0] + (b[0] - a[0]) * t, h - 0.3, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * t, h + 1.1, a[1] + (b[1] - a[1]) * t], 0.028, tint, 5);
    }
    if (h > 1.2 && !street(f.x, f.z, 0.4)) k.box(deckMat, -0.25, 0.25, 0, h - 0.3, -0.25, 0.25, 0xc4c0b6);
  };
  /** A flight of steps from a down to b. */
  const flight = (a: Up, b: Up, w: number, tint: number) => {
    const run = Math.hypot(b.x - a.x, b.z - a.z), up = a.h - b.h, n = Math.max(2, Math.round(up / 0.18)), k = new Kit(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z)), g = get('trim');
    for (let i = 0; i < n; i++) k.box(deckMat, -w + 0.05, w - 0.05, a.h - ((i + 1) * up) / n - 0.02, a.h - ((i + 1) * up) / n + 0.18, (i * run) / n, 0.02 + ((i + 1) * run) / n, i % 2 ? 0xc4c0b6 : 0xd8d5cc);
    for (const s of [-w, w]) {
      k.tube(g, [s, a.h - 0.1, 0], [s, b.h + 0.05, run], 0.09, tint, 6);
      for (const y of [0.6, 1.05]) k.tube(g, [s, a.h + y, 0], [s, b.h + y, run], 0.03, 0x9aa1a4, 6);
      const posts = Math.max(2, Math.round(run / 1.5));
      for (let i = 0; i <= posts; i++) { const y = a.h - (up * i) / posts; k.tube(g, [s, y, (run * i) / posts], [s, y + 1.05, (run * i) / posts], 0.025, 0x9aa1a4, 5); }
      collision.addRail(k.spot(s, 0), k.spot(s, run), [a.h - 0.3, b.h - 0.3], [a.h + 1.1, b.h + 1.1]);
    }
    collision.addDeck([[-w, 0], [w, 0], [w, run], [-w, run]].map(([x, z]) => k.spot(x, z)), a, b, a.h + 0.09, b.h + 0.09, 0.3, 'foot');
    if (a.h > LOW && b.h < LOW) { const z = run * ((a.h - LOW) / up); collision.addRail(k.spot(-w, z), k.spot(w, z), [0, 0], [LOW - 0.8, LOW - 0.8]); }
  };
  /** Where steps or a slope branch off another footbridge they begin level with it, past its edge: else its deck would be in the way of whoever comes up. */
  const levelled = (l: HighLine): HighLine => {
    const pts = [...l.pts], h = [...l.h], flat = W + 0.35;
    for (const last of [false, true]) {
      const e = last ? pts.length - 1 : 0, n = last ? e - 1 : 1, p = pts[e], d = Math.hypot(pts[n].x - p.x, pts[n].z - p.z);
      if (h[e] < 2 || d < flat + 1) continue;
      let y = NaN;
      high.at(p.x, p.z, 0.3, (o, v) => { if (o.no !== l.no && o.kind === 'foot' && Math.abs(v - h[e]) < 1.6 && (o.no < l.no || Math.abs(v - h[e]) < 0.05)) y = v; return false; });
      if (Number.isNaN(y) || (Math.abs(y - h[e]) < 0.05 && Math.abs(h[n] - h[e]) / d < 0.15)) continue;
      h[e] = y;
      const m = { x: p.x + ((pts[n].x - p.x) * flat) / d, z: p.z + ((pts[n].z - p.z) * flat) / d };
      pts.splice(last ? e : 1, 0, m);
      h.splice(last ? e : 1, 0, y);
    }
    return pts.length === l.pts.length ? l : { ...l, pts, h };
  };
  const foot = function* (l: HighLine): Steps {
    const st = stops(l, 4), total = st[st.length - 1].s, trim = get('trim'), tint = [0x2f6f9f, 0x3f8f6a, 0xb8bcc0, 0xc7892f][l.id % 4];
    if (Math.max(...l.h) < 1) return;
    const inside = (x: number, z: number) => !!index.buildingAt(x, z);
    /** In the way of the bridge itself: it goes on over a low shelter. */
    const within = (x: number, z: number, h: number) => { const b = index.buildingAt(x, z); return !!b && (!!b.open || b.height > h - 1); };
    // The line people walk over it, with its height; in pieces where it runs through a building or into other map.
    const mine: Array<Array<P2 & { y: number }>> = [], ends: Array<[number, number]> = [], gaps: Array<{ s: number; from: number; to: number }> = [];
    const spare: WalkLine[] = [];
    const caps: Array<{ x: number; z: number; h: number; nx: number; nz: number }> = [];
    // Another footbridge or a flight of stairs joins from the side: no railing there.
    for (const s of [-1, 1]) for (let t = 0, from = -1; t <= total + 0.3; t += 0.3) {
      const c = along(st, Math.min(t, total)), e = side(c, s * W), on = t <= total && c.h > 0.4 && !!high.at(e.x, e.z, 0, (o, y, d) => o.no !== l.no && o.kind === 'foot' && Math.abs(y - c.h) < 1.7 && d < -0.1);
      if (on && from < 0) from = t;
      else if (!on && from >= 0) { gaps.push({ s, from: from - 0.3, to: t }); from = -1; }
    }
    let last = -1;
    for (let i = 1; i < st.length; i++) {
      const [p, q] = [st[i - 1], st[i]], m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
      if (!owns(m) || within(m.x, m.z, (p.h + q.h) / 2)) continue;
      if (last !== i - 1 || !mine.length) { mine.push([{ x: p.x, z: p.z, y: p.h }]); ends.push([p.s, q.s]); }
      mine[mine.length - 1].push({ x: q.x, z: q.z, y: q.h });
      ends[ends.length - 1][1] = q.s;
      last = i;
    }
    // An end in mid-air, or at the wall of a building, gets stairs of its own.
    for (const m of mine) for (const end of [0, 1]) {
      const p = end ? m[m.length - 1] : m[0], q = end ? m[m.length - 2] : m[1];
      if (!q || p.y < 2) continue;
      // Goes on in the next piece of map, or into another footbridge.
      const first = Math.hypot(p.x - st[0].x, p.z - st[0].z) < 0.05, final = Math.hypot(p.x - st[st.length - 1].x, p.z - st[st.length - 1].z) < 0.05, ll = Math.hypot(p.x - q.x, p.z - q.z) || 1;
      const shut = () => caps.push({ x: p.x, z: p.z, h: p.y, nx: -(p.z - q.z) / ll, nz: (p.x - q.x) / ll });
      const ux = (p.x - q.x) / ll, uz = (p.z - q.z) / ll, hall = within(p.x + ux * 1.5, p.z + uz * 1.5, p.y) || within(p.x, p.z, p.y);
      const goes = !hall && !!(final ? l.after : first && l.before), joins = !!high.at(p.x, p.z, 0.6, (o, y) => o.no !== l.no && (o.kind === 'foot' || o.kind === 'rail') && Math.abs(y - p.y) < 3);
      if (!first && !final && !hall) continue;
      // Where pieces meet there is no need of stairs, unless there are hardly any: then the first of them has some.
      const extra = goes || joins;
      if (extra && (!l.shut || !!high.at(p.x, p.z, 0.6, (o, y) => o.no < l.no && o.kind === 'foot' && Math.abs(y - p.y) < 1))) continue;
      const plan = stairs(l, { x: p.x, z: p.z, h: p.y }, ux, uz, inside, hall || extra, ends[mine.indexOf(m)][1] - ends[mine.indexOf(m)][0]);
      if (!hall && !extra && (!plan || plan.gap !== undefined)) shut();
      if (!plan) continue;
      if (plan.gap !== undefined) { const at = (end ? ends[mine.indexOf(m)][1] : ends[mine.indexOf(m)][0]) + (end ? plan.gap : -plan.gap), n0 = along(st, at), d = plan.nodes[1]; gaps.push({ s: Math.sign((d.x - n0.x) * n0.nx + (d.z - n0.z) * n0.nz), from: at - plan.w, to: at + plan.w }); }
      const n = plan.nodes, line = [...n.map((v) => ({ x: v.x, z: v.z, y: v.h })), { x: n[n.length - 1].x + plan.out.x * 0.9, z: n[n.length - 1].z + plan.out.z * 0.9, y: 0 }];
      for (const f of plan.flats) landing(f, tint);
      for (const f of plan.flights) flight(f.a, f.b, plan.w, tint);
      if (extra) spare.push([{ x: p.x, z: p.z, y: p.y }, ...line]);
      else if (end) m.push(...line); else m.unshift(...line.reverse());
    }
    yield;
    for (let i = 1; i < st.length; i++) {
      const [p, q] = [st[i - 1], st[i]], m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, h = (p.h + q.h) / 2;
      if (!owns(m) || within(m.x, m.z, h)) continue;
      if (i % 20 === 0) yield;
      const steep = Math.abs(q.h - p.h) / (q.s - p.s || 1) > 0.16, up2 = steep ? 0.09 : 0;
      collision.addDeck([side(p, -W), side(p, W), side(q, W), side(q, -W)], p, q, p.h + up2, q.h + up2, 0.35, 'foot');
            // No headroom any more under its low end.
      if ((p.h - LOW) * (q.h - LOW) < 0) { const c = along([p, q], p.s + ((LOW - p.h) / (q.h - p.h)) * (q.s - p.s)); collision.addRail(side(c, -W), side(c, W), [0, 0], [LOW - 0.8, LOW - 0.8]); }
      const flat = (a: number, ya: number, c: number, yc: number, col: RGB, b = trim) => band(b, p, q, [a, a], ya, [c, c], yc, col);
      if (steep) {
        // Stairs between two stringers.
        const up = Math.abs(q.h - p.h), n = Math.max(1, Math.round(up / 0.18));
        for (let k = 0; k < n; k++) {
          const c = along([p, q], p.s + ((k + 0.5) * (q.s - p.s)) / n), y = Math.min(p.h, q.h) + ((q.h > p.h ? k + 1 : n - k) * up) / n;
          deckMat.box(c.x, y - 0.11, c.z, W * 2 - 0.2, 0.2, (q.s - p.s) / n + 0.03, k % 2 ? CONCRETE : PALE, yawOf(c));
        }
      } else {
        flat(-W, 0, W, 0, rgb(0xb9b5ab), deckMat);
        flat(W, -0.35, -W, -0.35, shade(CONCRETE, 0.7), deckMat);
      }
      for (const s of [-1, 1]) {
        const f = (a: number, ya: number, c: number, yc: number, col: RGB) => (s > 0 ? flat(a, ya, c, yc, col) : flat(-c, yc, -a, ya, col));
        f(W, 0.12, W, -0.4, rgb(tint)); f(W - 0.05, -0.4, W - 0.05, 0.12, rgb(tint));
        // Rail and bars; people see through them. Open where stairs lead down beside it.
        let parts: Array<[number, number]> = [[p.s, q.s]];
        for (const g of gaps) if (g.s === s) parts = parts.flatMap(([a, b]): Array<[number, number]> => (g.to <= a || g.from >= b ? [[a, b]] : [[a, g.from] as [number, number], [g.to, b] as [number, number]].filter(([c, d]) => d - c > 0.05)));
        for (const [s0, s1] of parts) {
          const [a, b] = [along([p, q], s0), along([p, q], s1)], bar = (o: number, y0: number, y1: number) => (s > 0 ? band(trim, a, b, [o, o], y0, [o, o], y1, STEEL) : band(trim, a, b, [-o, -o], y1, [-o, -o], y0, STEEL));
          for (const y of [0.45, 0.75, 1.1]) { bar(W - 0.03, y - 0.03, y + 0.03); bar(W + 0.03, y + 0.03, y - 0.03); }
          const v = at(a, s * W, a.h + 0.55);
          trim.box(v[0], v[1], v[2], 0.06, 1.15, 0.06, STEEL, yawOf(a));
          collision.addRail(side(a, s * W), side(b, s * W), [a.h - 0.4, b.h - 0.4], [a.h + 1.1, b.h + 1.1]);
        }
      }
      if (h > 2 && !steep) {
        // A light roof on posts at every other step.
        const roof = rgb(l.id % 3 ? 0xdfe5e7 : 0x9fc4d4);
        flat(-W - 0.25, 2.45, 0, 2.85, roof); flat(0, 2.85, W + 0.25, 2.45, roof); flat(0, 2.8, -W - 0.25, 2.4, shade(roof, 0.75)); flat(W + 0.25, 2.4, 0, 2.8, shade(roof, 0.75));
        if (i % 2) for (const s of [-1, 1]) { const v = at(p, s * W, p.h + 1.8); trim.box(v[0], v[1], v[2], 0.07, 1.4, 0.07, rgb(tint), yawOf(p)); }
      }
    }
    // An end that leads nowhere is closed.
    for (const c of caps) {
      const [a, b] = [-W, W].map((o) => ({ x: c.x + c.nx * o, z: c.z + c.nz * o }));
      collision.addRail(a, b, [c.h - 0.4, c.h - 0.4], [c.h + 1.1, c.h + 1.1]);
      for (const y of [0.45, 0.75, 1.1]) trim.box(c.x, c.h + y, c.z, 0.06, 0.06, W * 2, STEEL, Math.atan2(c.nx, c.nz));
    }
    // Slim columns.
    for (let s = Math.min(3, total / 2); s < total; s += 13) for (const d of [0, 1.5, -1.5, 3, -3, 5, -5]) {
      if (s + d < 0.5 || s + d > total - 0.5) continue;
      const p = along(st, s + d);
      if (p.h < 2.2 || inside(p.x, p.z)) break;
      if (!footing(l, p.x, p.z, 0.35, p.h)) continue;
      if (owns(p)) { pier(p.x, p.z, yawOf(p), 0.6, 0.6, p.h - 0.4); new Kit(p.x, p.z, yawOf(p)).box(deckMat, -W, W, p.h - 0.7, p.h - 0.35, -0.25, 0.25, 0xbdb9af); }
      break;
    }
    ways.push(...mine.filter((m) => m.length > 1), ...spare);
  };

  for (const l of highs.lines) {
    if (l.pts.length < 2) continue;
    yield;
    if (l.kind === 'rail') yield* rail(l);
    else if (l.kind === 'foot') yield* foot(levelled(l));
    else yield* road(l);
  }

  // --- Toll gates ----------------------------------------------------------------------
  const done: TollGate[] = [];
  for (const g of highs.gates) {
    if (!owns(g.at) || done.some((d) => dist(d.at, g.at) < 14 && d.ux * g.ux + d.uz * g.uz > 0.7)) continue;
    done.push(g);
    yield;
    const hit = high.at(g.at.x, g.at.z, 1, (o, y) => o.kind === 'toll' && Math.abs(y - g.h) < 1.5);
    if (hit) tollGate(w, g, hit.line);
  }
  // --- Level crossings -------------------------------------------------------------------
  for (const c of highs.crossings) {
    if (!owns(c)) continue;
    const r = index.nearestRoad(c.x, c.z, 4, (o) => o.drivable), t = high.at(c.x, c.z, 2, (o, y) => o.kind === 'rail' && y < 1);
    if (!r || !t) continue;
    let u = { x: 1, z: 0 }, bd = Infinity;
    r.road.pts.forEach((p, i) => { if (!i) return; const a = r.road.pts[i - 1], d = closestOnSegment(c.x, c.z, a.x, a.z, p.x, p.z).d, l = dist(a, p) || 1; if (d < bd) [bd, u] = [d, { x: (p.x - a.x) / l, z: (p.z - a.z) / l }]; });
    for (const s of [-1, 1]) {
      // Clear of every track of the line, on the left of whoever comes.
      let d = 3.4;
      while (d < 16 && high.at(c.x + u.x * s * d, c.z + u.z * s * d, 1.6, (o, y) => o.kind === 'rail' && y < 1)) d += 0.7;
      const x = c.x + u.x * s * d - u.z * s * -(r.road.width / 2 + 0.55), z = c.z + u.z * s * d + u.x * s * -(r.road.width / 2 + 0.55);
      if (index.buildingAt(x, z) || street(x, z, 0.2)) continue;
      put('crossGate', x, z, 0.25, { yaw: Math.atan2(u.x * s, u.z * s) });
    }
  }
  // --- High-voltage lines ------------------------------------------------------------------
  for (const t of highs.towers) if (owns(t)) {
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), legs = [[-3.4, -3.4], [3.4, -3.4], [3.4, 3.4], [-3.4, 3.4]].map(([a, b]) => ({ x: t.x + a * c + b * s, z: t.z - a * s + b * c }));
    // No room for four legs beside a street: the slim kind, one steel pole.
    if (legs.some((p) => index.nearestRoad(p.x, p.z, 0.4) || index.buildingAt(p.x, p.z) || index.lowAt(p.x, p.z, 0.3))) {
      put('pylonPole', t.x, t.z, 0.75, { yaw: t.yaw });
      continue;
    }
    put('pylon', t.x, t.z, 0, { yaw: t.yaw });
    for (const p of legs) { collision.addPost(p.x, p.z, 0.4); feet.push(p); }
  }
  for (const [a, b] of highs.spans) {
    if (!owns({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })) continue;
    yield;
    const l = dist(a, b), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, trim = get('trim'), sag = Math.min(9, l * l * 0.00009);
    if (l < 5 || l > 900) continue;
    for (const [o, y] of [[6.2, 24.4], [-6.2, 24.4], [5.4, 29.4], [-5.4, 29.4], [4.6, 34.4], [-4.6, 34.4], [0, 40.6]]) {
      const n = 10;
      let p: V3 = [a.x + nx * o, y, a.z + nz * o];
      for (let i = 1; i <= n; i++) { const t = i / n, q: V3 = [a.x + (b.x - a.x) * t + nx * o, y - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t + nz * o]; trim.tube(p, q, 0.03, 0.03, 3, rgb(0x3a3d40)); p = q; }
    }
  }
}

/** A toll plaza across one carriageway: islands with booths and raised bars, under a wide roof. */
function tollGate({ get, collision }: HighSite, g: TollGate, l: HighLine): void {
  const k = new Kit(g.at.x, g.at.z, Math.atan2(-g.ux, -g.uz), Math.max(g.h, FLOOR)), t = get('trim'), n = Math.max(1, Math.min(l.lanes, Math.floor((l.width - 0.8) / 3.1))), W = l.width + 1.6, lane = l.width / n, high = 5.7;
  const post = g.h < DECK_AT.ground;
  for (let i = 0; i <= n; i++) {
    const x = -l.width / 2 + i * lane, edge = i === 0 || i === n;
    // The island: rounded nose in black and yellow, a booth, a bollard.
    k.box(get('cast'), x - 0.45, x + 0.45, 0, 0.2, -6, 6, 0xc4c0b6);
    for (let j = 0; j < 8; j++) k.box(t, x - 0.47, x + 0.47, 0, 0.21, 5 - j * 0.5 + 0.5, 5.5 - j * 0.5 + 0.5, j % 2 ? 0x26282b : 0xe0b02c);
    k.tube(t, [x, 0.2, 5.3], [x, 1.1, 5.3], 0.16, 0xe0b02c, 10, 0.16, true);
    k.tube(t, [x, 0.2, -3.6], [x, high, -3.6], 0.2, 0xdfe2e3, 12);
    k.tube(t, [x, 0.2, 3.6], [x, high, 3.6], 0.2, 0xdfe2e3, 12);
    const isle = [[-0.4, -5.9], [0.4, -5.9], [0.4, 5.9], [-0.4, 5.9]].map(([a, b]) => k.spot(x + a, b));
    if (post) collision.addPolygon(isle, 2.4);
    else isle.forEach((a, j) => collision.addRail(a, isle[(j + 1) % 4], [g.h, g.h], [g.h + 2.4, g.h + 2.4]));
    if (edge && i === n) continue;
    // Seen by the drivers on its right: booth with a window all round, the reader, the raised bar and the signal over the lane.
    k.box(t, x - 0.42, x + 0.42, 0.2, 1.15, -1.1, 1.1, 0x1c57a5);
    k.box(get('glass'), x - 0.4, x + 0.4, 1.15, 2.25, -1.05, 1.05, 0x54707c);
    k.box(t, x - 0.55, x + 0.55, 2.25, 2.4, -1.25, 1.25, 0xf0f2f2);
    k.box(t, x + 0.2, x + 0.45, 0.2, 1.35, 2, 2.35, 0xe0b02c);
    k.box(t, x - 0.15, x + 0.15, 0.2, 1.05, -2.4, -2.1, 0xc8242a);
    for (let j = 0; j < 6; j++) k.tube(t, [x + 0.05 + j * 0.05, 1 + j * 0.45, -2.25], [x + 0.1 + j * 0.05, 1.45 + j * 0.45, -2.25], 0.045, j % 2 ? 0xffffff : 0xc8242a, 6);
    const mid = x + lane / 2;
    k.box(t, mid - 0.5, mid + 0.5, high - 0.95, high - 0.25, 4.9, 5.1, 0x17181a);
    k.box(get('lamp'), mid - 0.22, mid + 0.22, high - 0.8, high - 0.4, 5.1, 5.14, i % 3 === 2 ? 0xd8302a : 0x2fd06a);
    k.panel(get('roads'), mid - 0.95, mid + 0.95, high - 1.5, high - 1.05, 5.12, 0xffffff, wideUV('etoll'));
  }
  k.box(t, -W / 2, W / 2, high, high + 0.25, -5.4, 5.4, 0xe9ecec);
  for (const z of [-5.4, 5.4]) k.box(t, -W / 2 - 0.1, W / 2 + 0.1, high - 0.1, high + 1.1, z - 0.12, z + 0.12, 0x123f86);
  for (const x of [-W / 2, W / 2]) k.box(t, x - 0.12, x + 0.12, high - 0.1, high + 1.1, -5.5, 5.5, 0x123f86);
  const s = Math.min(W - 0.6, 9);
  k.panel(get('roads'), -s / 2, s / 2, high + 0.5 - s / 20, high + 0.5 + s / 20, 5.54, 0xffffff, wideUV('gate'));
  for (let x = -W / 2 + 1.5; x < W / 2 - 1; x += 3) k.box(get('lamp'), x - 0.5, x + 0.5, high - 0.04, high, -0.2, 0.2, 0xfff4dc);
}

// The toll roads, flyovers and busways round the player as something to drive on: every
// carriageway with its lanes, how fast its bends may be taken, where it leads on to, and
// how ramps lie beside the road they join or leave.

import { closestOnSegment, dist, type P2 } from '../geo/geometry2d';
import { along, stops, type Stop } from '../geo/HighPath';
import type { HighLine, HighMap } from '../geo/Highways';

const LANE = { toll: 3.5, street: 3.3, bus: 3.4 } as const;
/** How far along a ramp it still runs beside the other road (m). */
const BESIDE = 90;

export interface Way {
  key: string;
  line: HighLine;
  kind: 'toll' | 'street' | 'bus';
  link: boolean;
  st: Stop[];
  length: number;
  lanes: number;
  /** Middle of each lane, right of the middle of the road. */
  offsets: number[];
  /** Fastest at each step, and how far to the left and right a vehicle may keep there. */
  top: number[];
  least: number[];
  most: number[];
  next: Array<{ way: Way; s: number; /** The lane to leave from: 0 on the left, -1 the last; null: any. */ lane: 0 | -1 | null }>;
  /** Ramps that join it somewhere along its length. */
  joins: Array<{ way: Way; s: number }>;
  /** Other roads run into it at its start; it begins or ends at a street, on the ground. */
  fed: boolean;
  begins: boolean;
  ends: boolean;
  gates: Array<{ s: number; lanes: number }>;
}

const turned = (st: Stop[]): Stop[] => {
  const l = st[st.length - 1].s;
  return st.map((p) => ({ ...p, ux: -p.ux, uz: -p.uz, nx: -p.nx, nz: -p.nz, s: l - p.s })).reverse();
};

/** Where a spot lies beside a way: how far along, how far to its right, how far off. */
export function beside(w: Way, x: number, z: number): { s: number; lat: number; d: number; h: number } {
  let best = { s: 0, lat: 0, d: Infinity, h: 0 };
  for (let i = 1; i < w.st.length; i++) {
    const [a, b] = [w.st[i - 1], w.st[i]];
    const c = closestOnSegment(x, z, a.x, a.z, b.x, b.z);
    if (c.d >= best.d) continue;
    const l = dist(a, b) || 1, t = Math.hypot(c.x - a.x, c.z - a.z) / l;
    best = { s: a.s + (b.s - a.s) * t, lat: (x - c.x) * a.nx + (z - c.z) * a.nz, d: c.d, h: a.h + (b.h - a.h) * t };
  }
  return best;
}

export function wayAt(w: Way, s: number, list: number[]): number {
  let lo = 1, hi = w.st.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (w.st[m].s < s) lo = m + 1; else hi = m; }
  const [a, b] = [w.st[lo - 1], w.st[lo]], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
  const p = list[lo - 1], q = list[lo];
  return p === q ? p : p + (q - p) * t;
}

/** A point of a way, `lat` metres right of its middle; past its ends it runs straight on. */
export function spotOn(w: Way, s: number, lat: number): { x: number; z: number; h: number; ux: number; uz: number } {
  const p = along(w.st, s), over = s < 0 ? s : s > w.length ? s - w.length : 0, l = Math.hypot(p.ux, p.uz) || 1;
  return { x: p.x + p.nx * lat + (p.ux / l) * over, z: p.z + p.nz * lat + (p.uz / l) * over, h: p.h, ux: p.ux / l, uz: p.uz / l };
}

export function buildNet(map: HighMap | undefined, known: ReadonlyMap<string, Way> = new Map()): Map<string, Way> {
  const ways = new Map<string, Way>(), fresh: Way[] = [];
  if (!map) return ways;
  for (const l of map.lines) {
    if (l.kind === 'foot' || l.kind === 'rail' || l.pts.length < 2) continue;
    const lane = LANE[l.kind], both = !l.oneway, half = both ? Math.max(1, Math.floor(l.lanes / 2)) : l.lanes;
    let st: Stop[] | null = null;
    for (const back of both ? [false, true] : [false]) {
      const key = `${l.no}${back ? '-' : '+'}`, had = known.get(key);
      if (had) { ways.set(key, Object.assign(had, { next: [], joins: [], fed: false, begins: false, ends: false })); continue; }
      st ??= stops(l);
      if (st.length < 2) break;
      const run = back ? turned(st) : st, hw = l.width / 2, left = l.kind === 'toll' ? hw - l.lanes * lane - 0.9 : -(l.lanes * lane) / 2;
      const offsets = Array.from({ length: half }, (_, i) => (both && l.lanes < 2 ? -hw / 2 : back ? -(left + (l.lanes - 1 - i + 0.5) * lane) : left + (i + 0.5) * lane));
      const top = run.map((p, i) => {
        const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], turn = Math.acos(Math.max(-1, Math.min(1, a.ux * b.ux + a.uz * b.uz))), d = b.s - a.s || 1;
        return Math.max(4, Math.min(27, turn > 1e-3 ? Math.sqrt((2.6 * d) / turn) : 27));
      });
      ways.set(key, { key, line: l, kind: l.kind, link: l.link, st: run, length: run[run.length - 1].s, lanes: half, offsets, top, least: run.map((p) => 1.1 - p.hw), most: run.map((p) => (both ? Math.min(p.hw - 1.1, offsets[half - 1] + 0.4) : p.hw - 1.1)), next: [], joins: [], fed: false, begins: false, ends: false, gates: [] });
      fresh.push(ways.get(key)!);
    }
  }
  // Two carriageways mapped closer together than they are wide: each keeps to its own side of the middle between them.
  const box = new Map<Way, [number, number, number, number]>(), all = [...ways.values()];
  for (const w of all) { const xs = w.st.map((p) => p.x), zs = w.st.map((p) => p.z); box.set(w, [Math.min(...xs) - 9, Math.min(...zs) - 9, Math.max(...xs) + 9, Math.max(...zs) + 9]); }
  for (const w of fresh) if (w.line.oneway) for (const o of all) {
    const b = box.get(o)!;
    if (o.line === w.line || !o.line.oneway) continue;
    w.st.forEach((p, i) => {
      if (p.x < b[0] || p.x > b[2] || p.z < b[1] || p.z > b[3]) return;
      const q = beside(o, p.x, p.z), e = along(o.st, q.s);
      if (q.d > p.hw + e.hw || q.s < 1 || q.s > o.length - 1 || Math.abs(q.h - p.h) > 1.5 || e.ux * p.ux + e.uz * p.uz > -0.7) return;
      // It lies to the right: traffic keeps left.
      if ((e.x - p.x) * p.nx + (e.z - p.z) * p.nz > 0) w.most[i] = Math.max(w.least[i], Math.min(w.most[i], (q.d * p.hw) / (p.hw + e.hw) - 1.15));
    });
  }
  // Toll gates, on the way that runs through them.
  for (const g of map.gates) for (const w of ways.values()) {
    if (w.kind !== 'toll') continue;
    const b = beside(w, g.at.x, g.at.z);
    if (b.d > w.line.width / 2 || Math.abs(b.h - g.h) > 1.5 || w.gates.some((o) => Math.abs(o.s - b.s) < 14)) continue;
    const p = along(w.st, b.s);
    if (p.ux * g.ux + p.uz * g.uz > 0.7) w.gates.push({ s: b.s, lanes: Math.max(1, Math.min(w.line.lanes, Math.floor((w.line.width - 0.8) / 3.1))) });
  }
  // What leads on to what: end to start, or into the middle of a longer line.
  const key = (p: P2) => `${Math.round(p.x * 5)},${Math.round(p.z * 5)}`, starts = new Map<string, Way[]>();
  const near = (p: P2) => [-0.1, 0.1].flatMap((a) => [-0.1, 0.1].map((b) => key({ x: p.x + a, z: p.z + b })));
  for (const w of ways.values()) for (const k of new Set(near(w.st[0]))) { const a = starts.get(k); if (a) a.push(w); else starts.set(k, [w]); }
  for (const w of all) {
    const e = w.st[w.st.length - 1], found = new Set(near(e).flatMap((k) => starts.get(k) ?? []));
    for (const o of found) {
      const f = o.st[0];
      if (o.line === w.line || dist(e, f) > 0.3 || e.ux * f.ux + e.uz * f.uz < 0.35 || Math.abs(e.h - f.h) > 1 || (w.kind === 'bus') !== (o.kind === 'bus')) continue;
      w.next.push({ way: o, s: 0, lane: null });
      o.fed = true;
    }
    if (!w.next.length && w.link) for (const o of all) {
      if (o.line === w.line || o.kind === 'bus' || Math.abs(o.st[0].x - e.x) > 3000) continue;
      const b = beside(o, e.x, e.z), p = along(o.st, b.s);
      if (b.d < 0.6 && b.s > 5 && o.length - b.s > 20 && Math.abs(b.h - e.h) < 1 && e.ux * p.ux + e.uz * p.uz > 0.35) { w.next.push({ way: o, s: b.s, lane: null }); o.joins.push({ way: w, s: b.s }); break; }
    }
    w.ends = !w.next.length && e.h < 0.3;
  }
  for (const w of all) w.begins = !w.fed && w.st[0].h < 0.3;
  // A ramp keeps to the outer lane of the road it runs into or out of, for as long as they lie side by side.
  const lead = (list: Way[]) => list.reduce((a, b) => (Number(b.link) - Number(a.link) || a.lanes - b.lanes || a.line.no - b.line.no) < 0 ? b : a);
  const into = new Map<Way, Way[]>();
  for (const w of all) for (const n of w.next) if (n.s === 0) into.set(n.way, [...(into.get(n.way) ?? []), w]);
  const hold = (w: Way, main: Way, atEnd: boolean): 0 | -1 => {
    let side = 0;
    const lat = w.st.map((p) => { const from = atEnd ? w.length - p.s : p.s; if (from > BESIDE) return null; const b = beside(main, p.x, p.z); return b.d < 40 ? b.lat : null; });
    lat.forEach((v) => { if (v !== null && Math.abs(v) > Math.abs(side)) side = v; });
    const right = side > 0, c = main.offsets[right ? main.lanes - 1 : 0];
    lat.forEach((v, i) => {
      if (v === null || w === main) return;
      if (right) w.least[i] = Math.max(1.1 - w.st[i].hw, Math.min(c - v, w.st[i].hw + 4));
      else w.most[i] = Math.min(w.st[i].hw - 1.1, Math.max(c - v, -w.st[i].hw - 4));
      if (w.least[i] > w.most[i]) { if (right) w.most[i] = w.least[i]; else w.least[i] = w.most[i]; }
    });
    return right ? -1 : 0;
  };
  for (const w of all) {
    if (w.next.length > 1) {
      const main = lead(w.next.map((n) => n.way));
      for (const n of w.next) if (n.way !== main) n.lane = hold(n.way, main, false);
    }
    const from = into.get(w);
    if (from && from.length > 1) { const main = lead(from); for (const o of from) if (o !== main) hold(o, main, true); }
  }
  return ways;
}

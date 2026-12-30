// How far it really is to the chosen spot: the length of the shortest way
// along the streets, not as the crow flies. Three pieces are put together: the
// small streets round the spot, the main streets of all five cities
// (public/streets.json, from scripts/list-streets.ts) and the streets built
// round the attendant. They meet at the nodes they share on OpenStreetMap.
// As in any map app there are two lengths: on foot, whichever way a street
// runs, and by car, which keeps to one-way streets and off footpaths.
// `path` gives the way by car itself, for a taxi or bajaj to drive.

import { closestOnSegment, Grid, type P2 } from '../geo/geometry2d';
import type { MapData, Road } from '../geo/types';

/** Lengths from the spot to each node, by its number on OpenStreetMap. */
type Reached = Map<number, number>;
type Links = Array<Array<[to: number, len: number]>>;
/** Links run from the spot outwards: by car, from where one arrives to where one came from. */
interface Net { ids: number[]; at: Map<number, number>; foot: Links; car: Links }

let net: Promise<Net> | null = null;
export function readNet(j: { ids: number[]; steps: number[] }): Net {
  let id = 0, from = 0;
  const ids = j.ids.map((s) => (id += s)), foot: Links = ids.map(() => []), car: Links = ids.map(() => []);
  for (let i = 0; i < j.steps.length; i += 3) {
    from += j.steps[i];
    const to = from + j.steps[i + 1], one = j.steps[i + 2] < 0, len = Math.abs(j.steps[i + 2]);
    foot[from].push([to, len]);
    foot[to].push([from, len]);
    car[to].push([from, len]);
    if (!one) car[from].push([to, len]);
  }
  return { ids, at: new Map(ids.map((n, i) => [n, i])), foot, car };
}
function mainStreets(): Promise<Net> {
  net ??= fetch('streets.json').then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then(readNet);
  net.catch(() => (net = null)); // so that it can be tried again
  return net;
}

/** Shortest lengths over a network from where `dist` starts out finite. */
function spread(dist: Float64Array, next: ReadonlyArray<ReadonlyArray<readonly [number, number]>>): void {
  const heap: Array<[number, number]> = [];
  const push = (e: [number, number]) => {
    let i = heap.push(e) - 1;
    for (let up = (i - 1) >> 1; i > 0 && heap[up][0] > e[0]; i = up, up = (i - 1) >> 1) [heap[i], heap[up]] = [heap[up], heap[i]];
  };
  const pop = (): [number, number] => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1, r = l + 1;
        const c = r < heap.length && heap[r][0] < heap[l]?.[0] ? r : l;
        if (c >= heap.length || heap[c][0] >= heap[i][0]) break;
        [heap[i], heap[c]] = [heap[c], heap[i]];
        i = c;
      }
    }
    return top;
  };
  dist.forEach((d, i) => d < Infinity && push([d, i]));
  while (heap.length) {
    const [d, i] = pop();
    if (d > dist[i]) continue;
    for (const [to, len] of next[i]) if (d + len < dist[to]) push([(dist[to] = d + len), to]);
  }
}

/** A spot on the nearest street: how far off, its two ends, the lengths to them, and whether one only drives from a to b. */
interface Near { d: number; a: number; b: number; one: boolean; la: number; lb: number; road: Road }

/** Part of a way by car: along one street, in the order it is driven. */
export interface Leg { road: Road; pts: P2[] }
/** A way by car as far as the map here goes. */
export interface CarWay {
  legs: Leg[];
  /** On past the spot, where the way leads there: not to stop at a dead end. */
  beyond: Leg[];
  /** Whether the legs end at the spot; otherwise the map does, and there is more to come. */
  there: boolean;
}
interface Step { a: P2; b: P2; road: Road }

/** The streets of a stretch of map, node by node, on foot or by car. */
class Streets {
  private index = new Map<number, number>();
  at: P2[] = [];
  private cuts = new Grid<number>(4);
  private next: Links = [];
  /** Stretches of street; `one`: traffic only goes from the first to the second. */
  private lines = new Grid<[from: number, to: number, one: boolean, road: Road]>(40);
  /** The same links as they are driven. */
  out: Array<Array<{ to: number; len: number; road: Road }>> = [];
  dist = new Float64Array(0);
  /** Where the spot itself is, if it is on this stretch of map. */
  private goal: Near | null = null;

  constructor(roads: readonly Road[], car: boolean) {
    const loose: Array<{ n: number; reach: number; road: Road }> = [];
    for (const r of roads) {
      if (car && !r.drivable) continue;
      const one = car && r.oneway !== 0;
      let last = -1;
      r.pts.forEach((p, i) => {
        const n = this.node(r.nodeIds[i], p);
        if (last >= 0 && last !== n) {
          const a = this.at[last], len = Math.hypot(a.x - p.x, a.z - p.z);
          const [f, t] = r.oneway < 0 ? [n, last] : [last, n];
          this.link(f, t, len, r);
          if (!one) this.link(t, f, len, r);
          this.lines.insert([f, t, one, r], Math.min(a.x, p.x), Math.min(a.z, p.z), Math.max(a.x, p.x), Math.max(a.z, p.z));
        }
        last = n;
        if (r.nodeIds[i] < 0 && (i === 0 || i === r.pts.length - 1)) loose.push({ n, reach: r.width / 2 + 9, road: r });
      });
    }
    // Alleys and small bridges of the game's own end beside a street without a node in common.
    for (const { n, reach, road } of loose) {
      if (this.next[n].length > 1) continue;
      const h = this.nearest(this.at[n], reach, n);
      if (h) for (const [m, l] of [[h.a, h.la], [h.b, h.lb]] as const) {
        this.link(n, m, h.d + l, road);
        this.link(m, n, h.d + l, road);
      }
    }
    this.dist = new Float64Array(this.at.length).fill(Infinity);
  }

  /** Nodes shared between streets by number; where a tile cuts a street, by place. */
  private node(id: number, p: P2): number {
    if (id > 0) {
      let n = this.index.get(id);
      if (n === undefined) this.index.set(id, (n = this.put(p)));
      return n;
    }
    for (const n of this.cuts.query(p.x - 0.5, p.z - 0.5, p.x + 0.5, p.z + 0.5)) if (Math.hypot(this.at[n].x - p.x, this.at[n].z - p.z) < 0.5) return n;
    const n = this.put(p);
    this.cuts.insert(n, p.x, p.z, p.x, p.z);
    return n;
  }
  /** One can go from `from` to `to`. */
  private link(from: number, to: number, len: number, road: Road): void {
    this.next[to].push([from, len]);
    this.out[from].push({ to, len, road });
  }
  private put(p: P2): number {
    this.next.push([]);
    this.out.push([]);
    return this.at.push(p) - 1;
  }

  /** The nearest street: how far off it is, its two ends and the lengths to them. With `h`, rather one that runs that way. */
  nearest(p: P2, reach: number, not = -1, h?: number): Near | null {
    let best: Near | null = null, least = reach;
    for (const [a, b, one, road] of this.lines.query(p.x - reach, p.z - reach, p.x + reach, p.z + reach)) {
      if (a === not || b === not) continue;
      const [q, r] = [this.at[a], this.at[b]], c = closestOnSegment(p.x, p.z, q.x, q.z, r.x, r.z);
      if (c.d >= reach) continue;
      const askew = h === undefined ? 0 : 6 * (1 - Math.abs(Math.sin(h) * (r.x - q.x) + Math.cos(h) * (r.z - q.z)) / (Math.hypot(r.x - q.x, r.z - q.z) || 1));
      if (c.d + askew >= least + (best || h === undefined ? 0 : 6)) continue;
      least = c.d + askew;
      best = { d: c.d, a, b, one, la: Math.hypot(c.x - q.x, c.z - q.z), lb: Math.hypot(c.x - r.x, c.z - r.z), road };
    }
    return best;
  }

  /** The point on the street nearest to a spot. */
  on(n: Near): P2 {
    const [a, b] = [this.at[n.a], this.at[n.b]], k = n.la / (n.la + n.lb || 1);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }

  /** Start from a spot on or off the street; where on the street that is, or null. */
  from(p: P2): P2 | null {
    const h = this.nearest(p, 60) ?? this.nearest(p, 400);
    if (!h) return null;
    this.dist[h.a] = h.d + h.la;
    if (!h.one) this.dist[h.b] = h.d + h.lb;
    spread(this.dist, this.next);
    return this.on(h);
  }
  /** Start from what is known of its nodes. */
  fromNodes(pin: P2, ...known: Reached[]): void {
    this.goal = this.nearest(pin, 60);
    for (const [id, n] of this.index) for (const k of known) this.dist[n] = Math.min(this.dist[n], k.get(id) ?? Infinity);
    spread(this.dist, this.next);
  }
  reached(): Reached {
    return new Map([...this.index].filter(([, n]) => this.dist[n] < Infinity).map(([id, n]) => [id, this.dist[n]]));
  }
  far(p: P2): number {
    const h = this.nearest(p, 40) ?? this.nearest(p, 200);
    if (!h) return Infinity;
    // On the same bit of street, with no corner in between.
    const g = this.goal, same = g && g.a === h.a && g.b === h.b && (!h.one || h.la <= g.la) ? g.d + Math.abs(g.la - h.la) : Infinity;
    return h.d + Math.min(same, h.one ? Infinity : this.dist[h.a] + h.la, this.dist[h.b] + h.lb);
  }
}

/** Whether the spot lies further on, going from node `from` along its street; and how far. */
const ahead = (g: Near | null, from: number): number => (g?.a === from ? g.la : g?.b === from && !g.one ? g.lb : Infinity);

/** The shortest way by car from `p`, facing `h`, to `end` on the street, or as far as these streets go. No turning round on the spot unless there is no other way. */
function drive(s: Streets, p: P2, h: number, end: P2): CarWay | null {
  const n = s.nearest(p, 40, -1, h) ?? s.nearest(p, 200, -1, h);
  if (!n) return null;
  const g = s.nearest(end, 6), here = s.on(n), [A, B] = [s.at[n.a], s.at[n.b]], l = n.la + n.lb || 1;
  const run = ((B.x - A.x) * Math.sin(h) + (B.z - A.z) * Math.cos(h)) / l;
  interface State { node: number; prev: number; len: number; from: State | null; road: Road }
  const toB: State = { node: n.b, prev: n.a, len: n.lb, from: null, road: n.road }, toA: State = { node: n.a, prev: n.b, len: n.la, from: null, road: n.road };
  const ways = n.one ? [toB] : run > 0.5 ? [toB] : run < -0.5 ? [toA] : [toB, toA];
  const spot = g && s.on(g), same = g && ((g.a === n.a && g.b === n.b) || (g.a === n.b && g.b === n.a));
  const between = (a: number, b: number) => Math.hypot(s.at[a].x - s.at[b].x, s.at[a].z - s.at[b].z);
  // Already on that bit of street, with the spot in front.
  if (same) for (const w of ways) {
    const left = w.len - (g.a === w.node ? g.la : g.lb);
    if (left >= 0) return finish([{ a: here, b: spot!, road: n.road }], w.prev, w.node);
  }

  /** On from a node by what is known of the lengths: the next one, or null at the spot or the edge of the map. */
  const down = (node: number) => {
    let best: { to: number; len: number; road: Road } | null = null;
    for (const o of s.out[node]) if (s.dist[o.to] < s.dist[node] - 1e-6 && (!best || o.len + s.dist[o.to] < best.len + s.dist[best.to])) best = o;
    return best && best.len + s.dist[best.to] <= s.dist[node] * 1.01 + 8 ? best : null;
  };
  const ends = (node: number, prev: number): boolean => ahead(g, node) < Infinity && (g!.a === node ? g!.b : g!.a) !== prev;

  function search(open: State[]): State | null {
    const seen = new Set<string>();
    for (let k = 0; k < 1500 && open.length; k++) {
      let i = 0;
      open.forEach((o, j) => { if (o.len + s.dist[o.node] < open[i].len + s.dist[open[i].node]) i = j; });
      const [o] = open.splice(i, 1);
      if (s.dist[o.node] === Infinity) return null;
      const key = `${o.prev}|${o.node}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (ends(o.node, o.prev) || down(o.node)?.to !== o.prev) return o;
      for (const q of s.out[o.node]) if (q.to !== o.prev) open.push({ node: q.to, prev: o.node, len: o.len + q.len, from: o, road: q.road });
    }
    return null;
  }
  const last = search([...ways]) ?? (n.one ? null : search([toB, toA]));
  if (!last) return null;

  const chain: State[] = [];
  for (let o: State | null = last; o; o = o.from) chain.unshift(o);
  const steps: Step[] = chain.map((o, i) => ({ a: i ? s.at[o.prev] : here, b: s.at[o.node], road: o.road }));
  let { node, prev } = last;
  for (let k = 0; k < 20000; k++) {
    if (ends(node, prev)) {
      const other = g!.a === node ? g!.b : g!.a;
      return finish([...steps, { a: s.at[node], b: spot!, road: g!.road }], node, other);
    }
    const o = down(node);
    if (!o) break;
    steps.push({ a: s.at[node], b: s.at[o.to], road: o.road });
    [prev, node] = [node, o.to];
  }
  return { legs: legsOf(steps), beyond: [], there: false };

  /** At the spot, going from node `a` to `b`: and some way on, as straight as can be. */
  function finish(done: Step[], a: number, b: number): CarWay {
    const on: Step[] = [{ a: spot!, b: s.at[b], road: g!.road }];
    for (let left = 70 - Math.hypot(spot!.x - s.at[b].x, spot!.z - s.at[b].z); left > 0; ) {
      const was = Math.atan2(s.at[b].x - s.at[a].x, s.at[b].z - s.at[a].z);
      let next: { to: number; road: Road } | null = null, best = 0.2;
      for (const o of s.out[b]) {
        const c = o.to === a ? -1 : Math.cos(Math.atan2(s.at[o.to].x - s.at[b].x, s.at[o.to].z - s.at[b].z) - was);
        if (c > best) [next, best] = [o, c];
      }
      if (!next) break;
      on.push({ a: s.at[b], b: s.at[next.to], road: next.road });
      left -= Math.max(1, between(b, next.to));
      [a, b] = [b, next.to];
    }
    return { legs: legsOf(done), beyond: legsOf(on), there: true };
  }
}

/** Put together along each street, a new leg where it turns sharply. */
function legsOf(steps: readonly Step[]): Leg[] {
  const out: Leg[] = [];
  for (const { a, b, road } of steps) {
    if (Math.hypot(b.x - a.x, b.z - a.z) < 0.05) continue;
    const l = out[out.length - 1], p = l?.pts[l.pts.length - 2], q = l?.pts[l.pts.length - 1];
    const turn = l ? Math.cos(Math.atan2(b.x - a.x, b.z - a.z) - Math.atan2(q.x - p.x, q.z - p.z)) : 0;
    if (l && l.road === road && turn > 0.85) l.pts.push(b);
    else out.push({ road, pts: [a, b] });
  }
  return out;
}

/** The way to one spot, on foot or by car. */
class Trip {
  private here: { maps: readonly MapData[]; streets: Streets } | null = null;
  private last: { x: number; z: number; far: number } | null = null;
  private constructor(private pin: P2, private car: boolean, private round: Reached, private main: Reached, private end: P2) {}

  static to(pin: P2, roads: readonly Road[], n: Net, car: boolean): Trip | null {
    const streets = new Streets(roads, car);
    const end = streets.from(pin);
    if (!end) return null;
    const round = streets.reached(), main: Reached = new Map(), dist = new Float64Array(n.ids.length).fill(Infinity);
    for (const [id, d] of round) { const i = n.at.get(id); if (i !== undefined) dist[i] = d; }
    spread(dist, car ? n.car : n.foot);
    n.ids.forEach((id, i) => dist[i] < Infinity && main.set(id, dist[i]));
    return new Trip(pin, car, round, main, end);
  }

  far(p: P2, maps: readonly MapData[]): number {
    if (this.last && Math.hypot(this.last.x - p.x, this.last.z - p.z) < 2) return this.last.far;
    const far = this.on(maps).far(p);
    this.last = { x: p.x, z: p.z, far };
    return far;
  }
  path(p: P2, h: number, maps: readonly MapData[]): CarWay | null {
    return drive(this.on(maps), p, h, this.end);
  }
  private on(maps: readonly MapData[]): Streets {
    if (!this.here || maps.length !== this.here.maps.length || maps.some((m, i) => m !== this.here!.maps[i])) {
      const streets = new Streets(maps.flatMap((m) => m.roads), this.car);
      streets.fromNodes(this.pin, this.round, this.main);
      this.here = { maps: [...maps], streets };
    }
    return this.here.streets;
  }
}

export class Way {
  private pin: P2 | null = null;
  private known: { roads: readonly Road[]; net: Net } | null = null;
  private trips = new Map<boolean, Trip | null>();
  /** Looked for in vain: no internet, say. */
  private lost = false;

  /** `roadsBy`: the streets round a spot, wherever it is; `ready` is called once more is known. */
  constructor(private roadsBy: (at: P2) => Promise<readonly Road[]>, private ready: () => void, private load: () => Promise<Net> = mainStreets) {}

  /** To another spot, or to none. */
  async to(pin: P2 | null): Promise<void> {
    this.pin = pin;
    this.known = null;
    this.trips.clear();
    this.lost = false;
    if (!pin) return;
    try {
      const roads = await this.roadsBy(pin), net = await this.load();
      if (this.pin !== pin) return;
      this.known = { roads, net };
      this.ready();
    } catch (err) {
      console.warn('[jalan] way not known', err);
      if (this.pin !== pin) return;
      this.lost = true;
      this.ready();
    }
  }

  private trip(car: boolean): Trip | null {
    if (!this.trips.has(car)) this.trips.set(car, Trip.to(this.pin!, this.known!.roads, this.known!.net, car));
    return this.trips.get(car)!;
  }

  /** The way there by car from `p`, facing `h`; null when there is none, undefined while it is looked for. */
  path(p: P2, h: number, maps: readonly MapData[]): CarWay | null | undefined {
    if (!this.pin || this.lost) return null;
    return this.known ? this.trip(true)?.path(p, h, maps) ?? null : undefined;
  }

  /**
   * Metres to go from here along the streets, on foot or by `car`; as the crow
   * flies when nearly there, and as long as no way is known.
   */
  far(p: P2, maps: readonly MapData[], car = false): number {
    const pin = this.pin;
    if (!pin) return 0;
    const straight = Math.hypot(pin.x - p.x, pin.z - p.z);
    if (!this.known || straight < 40) return straight;
    const way = this.trip(car)?.far(p, maps) ?? Infinity;
    if (way < Infinity) return Math.max(straight, way);
    return car ? this.far(p, maps) : straight; // nowhere to drive to: the rest on foot
  }
}

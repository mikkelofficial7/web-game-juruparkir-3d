// How far it really is to the chosen spot: the length of the shortest way
// along the streets, not as the crow flies. Three pieces are put together: the
// small streets round the spot, the main streets of all five cities
// (public/streets.json, from scripts/list-streets.ts) and the streets built
// round the attendant. They meet at the nodes they share on OpenStreetMap.
// As in any map app there are two lengths: on foot, whichever way a street
// runs, and by car, which keeps to one-way streets and off footpaths.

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
interface Near { d: number; a: number; b: number; one: boolean; la: number; lb: number }

/** The streets of a stretch of map, node by node, on foot or by car. */
class Streets {
  private index = new Map<number, number>();
  private at: P2[] = [];
  private cuts = new Grid<number>(4);
  private next: Links = [];
  /** Stretches of street; `one`: traffic only goes from the first to the second. */
  private lines = new Grid<[from: number, to: number, one: boolean]>(40);
  dist = new Float64Array(0);
  /** Where the spot itself is, if it is on this stretch of map. */
  private goal: Near | null = null;

  constructor(roads: readonly Road[], car: boolean) {
    const loose: Array<{ n: number; reach: number }> = [];
    for (const r of roads) {
      if (car && !r.drivable) continue;
      const one = car && r.oneway !== 0;
      let last = -1;
      r.pts.forEach((p, i) => {
        const n = this.node(r.nodeIds[i], p);
        if (last >= 0 && last !== n) {
          const a = this.at[last], len = Math.hypot(a.x - p.x, a.z - p.z);
          const [f, t] = r.oneway < 0 ? [n, last] : [last, n];
          this.next[t].push([f, len]);
          if (!one) this.next[f].push([t, len]);
          this.lines.insert([f, t, one], Math.min(a.x, p.x), Math.min(a.z, p.z), Math.max(a.x, p.x), Math.max(a.z, p.z));
        }
        last = n;
        if (r.nodeIds[i] < 0 && (i === 0 || i === r.pts.length - 1)) loose.push({ n, reach: r.width / 2 + 9 });
      });
    }
    // Alleys and small bridges of the game's own end beside a street without a node in common.
    for (const { n, reach } of loose) {
      if (this.next[n].length > 1) continue;
      const h = this.nearest(this.at[n], reach, n);
      if (h) for (const [m, l] of [[h.a, h.la], [h.b, h.lb]] as const) {
        this.next[n].push([m, h.d + l]);
        this.next[m].push([n, h.d + l]);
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
  private put(p: P2): number {
    this.next.push([]);
    return this.at.push(p) - 1;
  }

  /** The nearest street: how far off it is, its two ends and the lengths to them. */
  private nearest(p: P2, reach: number, not = -1): Near | null {
    let best: Near | null = null;
    for (const [a, b, one] of this.lines.query(p.x - reach, p.z - reach, p.x + reach, p.z + reach)) {
      if (a === not || b === not) continue;
      const [q, r] = [this.at[a], this.at[b]], h = closestOnSegment(p.x, p.z, q.x, q.z, r.x, r.z);
      if (h.d < (best?.d ?? reach)) best = { d: h.d, a, b, one, la: Math.hypot(h.x - q.x, h.z - q.z), lb: Math.hypot(h.x - r.x, h.z - r.z) };
    }
    return best;
  }

  /** Start from a spot on or off the street. */
  from(p: P2): boolean {
    const h = this.nearest(p, 60) ?? this.nearest(p, 400);
    if (!h) return false;
    this.dist[h.a] = h.d + h.la;
    if (!h.one) this.dist[h.b] = h.d + h.lb;
    spread(this.dist, this.next);
    return true;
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

/** The way to one spot, on foot or by car. */
class Trip {
  private here: { maps: readonly MapData[]; streets: Streets } | null = null;
  private last: { x: number; z: number; far: number } | null = null;
  private constructor(private pin: P2, private car: boolean, private round: Reached, private main: Reached) {}

  static to(pin: P2, roads: readonly Road[], n: Net, car: boolean): Trip | null {
    const streets = new Streets(roads, car);
    if (!streets.from(pin)) return null;
    const round = streets.reached(), main: Reached = new Map(), dist = new Float64Array(n.ids.length).fill(Infinity);
    for (const [id, d] of round) { const i = n.at.get(id); if (i !== undefined) dist[i] = d; }
    spread(dist, car ? n.car : n.foot);
    n.ids.forEach((id, i) => dist[i] < Infinity && main.set(id, dist[i]));
    return new Trip(pin, car, round, main);
  }

  far(p: P2, maps: readonly MapData[]): number {
    if (this.last && Math.hypot(this.last.x - p.x, this.last.z - p.z) < 2) return this.last.far;
    if (!this.here || maps.length !== this.here.maps.length || maps.some((m, i) => m !== this.here!.maps[i])) {
      const streets = new Streets(maps.flatMap((m) => m.roads), this.car);
      streets.fromNodes(this.pin, this.round, this.main);
      this.here = { maps: [...maps], streets };
    }
    const far = this.here.streets.far(p);
    this.last = { x: p.x, z: p.z, far };
    return far;
  }
}

export class Way {
  private pin: P2 | null = null;
  private known: { roads: readonly Road[]; net: Net } | null = null;
  private trips = new Map<boolean, Trip | null>();

  /** `roadsBy`: the streets round a spot, wherever it is; `ready` is called once more is known. */
  constructor(private roadsBy: (at: P2) => Promise<readonly Road[]>, private ready: () => void, private load: () => Promise<Net> = mainStreets) {}

  /** To another spot, or to none. */
  async to(pin: P2 | null): Promise<void> {
    this.pin = pin;
    this.known = null;
    this.trips.clear();
    if (!pin) return;
    try {
      const roads = await this.roadsBy(pin), net = await this.load();
      if (this.pin !== pin) return;
      this.known = { roads, net };
      this.ready();
    } catch (err) {
      console.warn('[jalan] way not known', err);
    }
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
    if (!this.trips.has(car)) this.trips.set(car, Trip.to(pin, this.known.roads, this.known.net, car));
    const way = this.trips.get(car)?.far(p, maps) ?? Infinity;
    if (way < Infinity) return Math.max(straight, way);
    return car ? this.far(p, maps) : straight; // nowhere to drive to: the rest on foot
  }
}

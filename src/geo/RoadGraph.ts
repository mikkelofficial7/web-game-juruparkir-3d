// Routable street network built from shared OSM nodes, plus lane geometry.
// Traffic keeps left, as in Indonesia.

import { dist, polylineLength, type P2 } from './geometry2d';
import type { Road } from './types';

export interface Edge {
  road: Road;
  from: number;
  to: number;
  pts: P2[];
  len: number;
}

export interface DirectedEdge {
  edge: Edge;
  forward: boolean;
}

export class RoadGraph {
  readonly edges: Edge[] = [];
  private out = new Map<number, DirectedEdge[]>();

  /** `least`: the narrowest street with traffic both ways. */
  constructor(roads: Road[], least = 5) {
    const use = new Map<number, number>();
    const drivable = roads.filter((r) => r.drivable && r.width >= (r.oneway ? Math.min(3.2, least) : least));
    for (const r of drivable) {
      r.nodeIds.forEach((id, i) => use.set(id, (use.get(id) ?? 0) + (i === 0 || i === r.nodeIds.length - 1 ? 2 : 1)));
    }
    for (const r of drivable) {
      let start = 0;
      for (let i = 1; i < r.pts.length; i++) {
        if (i < r.pts.length - 1 && (use.get(r.nodeIds[i]) ?? 0) < 2) continue;
        const pts = r.pts.slice(start, i + 1);
        const e: Edge = { road: r, from: r.nodeIds[start], to: r.nodeIds[i], pts, len: polylineLength(pts) };
        this.edges.push(e);
        if (r.oneway !== -1) this.link(e.from, { edge: e, forward: true });
        if (r.oneway !== 1) this.link(e.to, { edge: e, forward: false });
        start = i;
      }
    }
  }

  private link(node: number, d: DirectedEdge): void {
    const l = this.out.get(node);
    if (l) l.push(d);
    else this.out.set(node, [d]);
  }

  static pts(d: DirectedEdge): P2[] {
    return d.forward ? d.edge.pts : d.edge.pts.slice().reverse();
  }
  static end(d: DirectedEdge): number {
    return d.forward ? d.edge.to : d.edge.from;
  }
  static start(d: DirectedEdge): number {
    return d.forward ? d.edge.from : d.edge.to;
  }

  /** Edges that can follow `d`, never an immediate U-turn. */
  next(d: DirectedEdge): DirectedEdge[] {
    return (this.out.get(RoadGraph.end(d)) ?? []).filter((n) => n.edge !== d.edge);
  }

  previous(d: DirectedEdge): DirectedEdge[] {
    const node = RoadGraph.start(d);
    const res: DirectedEdge[] = [];
    for (const e of this.edges) {
      if (e === d.edge) continue;
      if (e.to === node && e.road.oneway !== -1) res.push({ edge: e, forward: true });
      if (e.from === node && e.road.oneway !== 1) res.push({ edge: e, forward: false });
    }
    return res;
  }

  /** Turn angle in radians between the end of a and the start of b. */
  static turn(a: DirectedEdge, b: DirectedEdge): number {
    const p = RoadGraph.pts(a);
    const q = RoadGraph.pts(b);
    const h1 = Math.atan2(p[p.length - 1].z - p[p.length - 2].z, p[p.length - 1].x - p[p.length - 2].x);
    const h2 = Math.atan2(q[1].z - q[0].z, q[1].x - q[0].x);
    return Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1));
  }

  /** Straightest chain of streets through `d`, reaching `before`/`after` metres each way. */
  through(d: DirectedEdge, before: number, after: number): DirectedEdge[] {
    const chain = [d];
    const grow = (length: number, pick: (x: DirectedEdge) => DirectedEdge[], front: boolean) => {
      let left = length;
      while (left > 0) {
        const tip = front ? chain[0] : chain[chain.length - 1];
        const options = pick(tip)
          .filter((o) => !chain.some((c) => c.edge === o.edge))
          .map((o) => ({ o, a: Math.abs(front ? RoadGraph.turn(o, tip) : RoadGraph.turn(tip, o)) }))
          .filter((o) => o.a < 1.9)
          .sort((p, q) => p.a - q.a);
        if (!options.length) break;
        if (front) chain.unshift(options[0].o);
        else chain.push(options[0].o);
        left -= options[0].o.edge.len;
      }
    };
    grow(before, (x) => this.previous(x), true);
    grow(after, (x) => this.next(x), false);
    return chain;
  }
}

/** Left-lane offset from the centreline for a road. */
export function laneOffset(r: Road): number {
  return r.oneway ? 0 : Math.min(r.width / 4, 2.6);
}

/** Kerb-hugging offset for vehicles about to turn into the lot. */
export function kerbOffset(r: Road): number {
  return Math.max(0, r.width / 2 - 1.35);
}

/** Centreline of a chain of edges shifted into the left lane, corners rounded. */
export function lanePolyline(chain: DirectedEdge[], offset: (r: Road) => number = laneOffset): P2[] {
  let out: P2[] = [];
  chain.forEach((d, i) => {
    const raw = RoadGraph.pts(d);
    const o = offset(d.edge.road);
    let pts = offsetPolyline(raw, o);
    const len = polylineLength(pts);
    const turnIn = i > 0 ? Math.abs(RoadGraph.turn(chain[i - 1], d)) : 0;
    const turnOut = i < chain.length - 1 ? Math.abs(RoadGraph.turn(d, chain[i + 1])) : 0;
    const cut = (a: number) => (a > 0.25 ? Math.min(len * 0.45, 4 + a * 3) : Math.min(len * 0.3, 1.5));
    pts = trimPolyline(pts, i > 0 ? cut(turnIn) : 0, i < chain.length - 1 ? cut(turnOut) : 0);
    if (out.length && pts.length >= 2) out = out.concat(bezierJoin(out, pts));
    out = out.concat(pts);
  });
  return out;
}

/** Offset to the left of travel (x-forward, left = -z). */
export function offsetPolyline(pts: P2[], o: number): P2[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = 0;
    let nz = 0;
    for (const [q, r] of [[a, p], [p, b]] as const) {
      const l = dist(q, r);
      if (l > 1e-6) {
        nx += (r.z - q.z) / l;
        nz += -(r.x - q.x) / l;
      }
    }
    const l = Math.hypot(nx, nz) || 1;
    const count = i === 0 || i === pts.length - 1 ? 1 : 2;
    const mitre = Math.min(2, count / l); // widen at bends, bounded
    return { x: p.x + (nx / l) * o * mitre, z: p.z + (nz / l) * o * mitre };
  });
}

export function trimPolyline(pts: P2[], start: number, end: number): P2[] {
  const cut = (src: P2[], d: number): P2[] => {
    let left = d;
    for (let i = 1; i < src.length; i++) {
      const l = dist(src[i - 1], src[i]);
      if (left < l) {
        const t = left / l;
        return [{ x: src[i - 1].x + (src[i].x - src[i - 1].x) * t, z: src[i - 1].z + (src[i].z - src[i - 1].z) * t }, ...src.slice(i)];
      }
      left -= l;
    }
    return src.slice(-2);
  };
  return cut(cut(pts, start).reverse(), end).reverse();
}

export function bezierJoin(a: P2[], b: P2[]): P2[] {
  const p = a[a.length - 1];
  const p0 = a[a.length - 2] ?? p;
  const q = b[0];
  const q1 = b[1];
  const d = dist(p, q);
  if (d < 0.3) return [];
  const ul = dist(p0, p) || 1;
  const vl = dist(q, q1) || 1;
  const k = d * 0.42;
  const c1 = { x: p.x + ((p.x - p0.x) / ul) * k, z: p.z + ((p.z - p0.z) / ul) * k };
  const c2 = { x: q.x - ((q1.x - q.x) / vl) * k, z: q.z - ((q1.z - q.z) / vl) * k };
  const n = Math.max(3, Math.ceil(d / 0.8));
  const out: P2[] = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const m = 1 - t;
    out.push({
      x: m * m * m * p.x + 3 * m * m * t * c1.x + 3 * m * t * t * c2.x + t * t * t * q.x,
      z: m * m * m * p.z + 3 * m * m * t * c1.z + 3 * m * t * t * c2.z + t * t * t * q.z,
    });
  }
  return out;
}

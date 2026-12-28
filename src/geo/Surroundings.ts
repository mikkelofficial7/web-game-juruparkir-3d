// The map from the start area out to GEO.reach, shipped with the game as one
// file per start place and handed out tile by tile, so no map server is needed
// there. Loaded after play has begun.

import { GEO } from './GeoConfig';
import { asExtract, type GeoBox } from './MapStore';
import { Projection } from './Projection';
import type { GeoLocation, OsmElement, OsmExtract } from './types';

export class Surroundings {
  private boxes: Array<{ el: OsmElement; b: GeoBox }> = [];
  private proj: Projection;

  constructor(extract: OsmExtract, at: { lat: number; lon: number }, private reach = GEO.reach) {
    this.proj = new Projection(at.lat, at.lon);
    for (const el of extract.elements) {
      const b = { s: Infinity, w: Infinity, n: -Infinity, e: -Infinity };
      for (const p of pointsOf(el)) {
        b.s = Math.min(b.s, p.lat);
        b.n = Math.max(b.n, p.lat);
        b.w = Math.min(b.w, p.lon);
        b.e = Math.max(b.e, p.lon);
      }
      if (b.s <= b.n) this.boxes.push({ el, b });
    }
  }

  static async load(l: GeoLocation): Promise<Surroundings | null> {
    if (!l.around) return null;
    try {
      const res = await fetch(l.around);
      return res.ok ? new Surroundings(asExtract(await res.json()), l) : null;
    } catch (err) {
      console.warn('[osm] surroundings not loaded', err);
      return null;
    }
  }

  /** What lies in this box, and whether that is all of it; null when the box is out of reach. */
  tile(box: GeoBox): { extract: OsmExtract; whole: boolean } | null {
    const far = (lat: number, lon: number) => {
      const p = this.proj.toLocal(lat, lon);
      return Math.hypot(p.x, p.z);
    };
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const c = this.proj.toGeo({ x: 0, z: 0 });
    if (far(clamp(c.lat, box.s, box.n), clamp(c.lon, box.w, box.e)) >= this.reach) return null;
    const whole = [box.s, box.n].every((la) => [box.w, box.e].every((lo) => far(la, lo) <= this.reach));
    const elements = this.boxes.filter(({ b }) => b.s <= box.n && b.n >= box.s && b.w <= box.e && b.e >= box.w).map((q) => q.el);
    return { extract: { elements }, whole };
  }
}

function* pointsOf(el: OsmElement): Generator<{ lat: number; lon: number }> {
  if (el.lat !== undefined && el.lon !== undefined) yield { lat: el.lat, lon: el.lon };
  for (const g of [el.geometry, ...(el.members ?? []).map((m) => m.geometry)]) for (const p of g ?? []) if (p) yield p;
}

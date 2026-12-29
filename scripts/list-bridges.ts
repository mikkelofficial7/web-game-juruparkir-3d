// Small footbridges over the rivers and canals of the five cities, for the
// game: one about every 500 m along the water, where no street crosses it
// already. Each goes from bank to bank and on to the nearest street on either
// side where nothing is in the way.
// Reads public/city, so run it after `npm run cities`.  npm run bridges

import { readFileSync, writeFileSync } from 'node:fs';
import { CITY_DATA } from '../src/geo/CityData';
import { CITIES, cityAt, type CityId } from '../src/geo/Cities';
import { CityPack } from '../src/geo/CityPack';
import { closestOnSegment, pointInPolygon, polygonsOverlap, polylineLength, segmentsIntersect, type P2 } from '../src/geo/geometry2d';
import { buildable } from '../src/geo/Kampung';
import { parseOsm } from '../src/geo/OsmParser';
import { Projection } from '../src/geo/Projection';
import { LONG, middleLine } from '../src/geo/Rivers';
import { DECK } from '../src/geo/Bridges';
import type { MapData, OsmElement } from '../src/geo/types';

const { every: EVERY, most: MOST, half: HALF, landing: LANDING } = DECK;
/** A street this near along the water is the bridge. */
const SERVED = 60;

type Geo = { lat: number; lon: number };
const wet = (m: MapData, p: P2) => m.areas.some((a) => a.kind === 'water' && pointInPolygon(p, a.ring))
  || m.waterways.some((w) => w.pts.some((q, i) => i > 0 && closestOnSegment(p.x, p.z, w.pts[i - 1].x, w.pts[i - 1].z, q.x, q.z).d < w.width / 2));

/** Lines joined end to end where just two of them meet. */
function chains(ways: OsmElement[]): Geo[][] {
  const lines = ways.map((w) => w.geometry!.map((p) => p!)), key = (p: Geo) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
  const ends = new Map<string, number[]>();
  lines.forEach((l, i) => [l[0], l[l.length - 1]].forEach((p) => ends.set(key(p), [...(ends.get(key(p)) ?? []), i])));
  const done = new Set<number>(), out: Geo[][] = [];
  lines.forEach((l, i) => {
    if (done.has(i)) return;
    done.add(i);
    let run = [...l];
    for (let turn = 0; turn < 2; turn++) {
      for (;;) {
        const tip = key(run[run.length - 1]), next = (ends.get(tip) ?? []).filter((k) => !done.has(k));
        if (next.length !== 1 || ends.get(tip)!.length !== 2) break;
        done.add(next[0]);
        const n = lines[next[0]];
        run = run.concat((key(n[0]) === tip ? n : [...n].reverse()).slice(1));
      }
      run.reverse();
    }
    out.push(run);
  });
  return out;
}

const found: Array<{ city: CityId; pts: Geo[]; mid: Geo }> = [];
const far = (a: Geo, b: Geo) => Math.hypot((a.lat - b.lat) * 110574, (a.lon - b.lon) * 110660);
for (const id of Object.keys(CITIES) as CityId[]) {
  const pack = await CityPack.read(new Blob(Array.from({ length: CITY_DATA[id].files }, (_, k) => readFileSync(`public/city/${id}.${k}.bin`))));
  const under = (e: OsmElement) => e.tags?.tunnel === 'yes' || e.tags?.tunnel === 'culvert';
  const ways = await pack.pick((e) => e.type === 'way' && /^(river|canal)$/.test(e.tags?.waterway ?? '') && !under(e) && (e.geometry?.length ?? 0) > 1);
  const lines = chains(ways);
  // Long water known by its outline only is a river too.
  const outlines = (await pack.pick((e) => e.type === 'way' && e.tags?.natural === 'water')).map((e) => e.geometry);
  let longs = 0;
  for (const o of outlines) {
    const g = (o ?? []).filter((p): p is Geo => !!p);
    if (g.length < 4) continue;
    const proj = new Projection(g[0].lat, g[0].lon), ring = g.map((p) => proj.toLocal(p.lat, p.lon)), mid = middleLine(ring);
    if (!mid) continue;
    if (ways.some((w) => w.geometry!.some((p) => p && far(p, g[0]) < 5000 && pointInPolygon(proj.toLocal(p.lat, p.lon), ring)))) continue;
    lines.push(mid.map((p) => proj.toGeo(p)));
    longs++;
  }
  const n = { made: 0, street: 0, wide: 0, full: 0 };
  for (const l of lines) {
    const proj = new Projection(l[0].lat, l[0].lon), pts = l.map((p) => proj.toLocal(p.lat, p.lon)), len = polylineLength(pts);
    if (len < LONG) continue;
    const at = (s: number): { p: Geo; ux: number; uz: number } => {
      let left = Math.max(0, Math.min(len - 0.01, s));
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]], d = Math.hypot(b.x - a.x, b.z - a.z);
        if (left <= d && d > 0) return { p: proj.toGeo({ x: a.x + ((b.x - a.x) * left) / d, z: a.z + ((b.z - a.z) * left) / d }), ux: (b.x - a.x) / d, uz: (b.z - a.z) / d };
        left -= d;
      }
      return at(0);
    };
    const count = Math.max(1, Math.round(len / EVERY));
    for (let k = 0; k < count; k++) {
      const s0 = ((k + 0.5) * len) / count, o = at(s0).p;
      if (cityAt(o.lat, o.lon) !== id) continue;
      const here = new Projection(o.lat, o.lon), map = parseOsm(await pack.around(o, 260), here);
      const course: P2[] = [];
      for (let d = -SERVED; d <= SERVED; d += 10) { const q = at(s0 + d).p; course.push(here.toLocal(q.lat, q.lon)); }
      if (map.roads.some((r) => r.pts.some((q, i) => i > 0 && course.some((c, j) => j > 0 && segmentsIntersect(r.pts[i - 1], q, course[j - 1], c))))) { n.street++; continue; }
      let best: { cost: number; line: P2[] } | null = null, wide = false;
      for (let step = 0; step <= 12; step++) for (const side of step ? [1, -1] : [1]) for (const turn of [0, 0.25, -0.25]) {
        const q = at(s0 + step * 12 * side), m = here.toLocal(q.p.lat, q.p.lon), c = Math.cos(turn), sn = Math.sin(turn);
        const nx = -q.uz * c - q.ux * sn, nz = q.ux * c - q.uz * sn, on = (d: number): P2 => ({ x: m.x + nx * d, z: m.z + nz * d });
        // Dry on either side, and dry for a little further.
        const bank = (dir: number) => { for (let d = 0; d < MOST; d += 0.5) if (!wet(map, on(d * dir)) && !wet(map, on((d + 2.5) * dir))) return d + 0.6; return Infinity; };
        const [l, r] = [bank(-1), bank(1)];
        if (l + r > MOST) { wide = true; continue; }
        const a = on(-l), b = on(r);
        const box = (from: P2, to: P2, hw: number): P2[] => { const d = Math.hypot(to.x - from.x, to.z - from.z) || 1, x = (-(to.z - from.z) / d) * hw, z = ((to.x - from.x) / d) * hw; return [{ x: from.x + x, z: from.z + z }, { x: to.x + x, z: to.z + z }, { x: to.x - x, z: to.z - z }, { x: from.x - x, z: from.z - z }]; };
        const clear = (ring: P2[]) => !map.buildings.some((o) => polygonsOverlap(ring, o.ring) || pointInPolygon(ring[0], o.ring));
        const e0 = on(-l - LANDING), e1 = on(r + LANDING);
        const dry = [e0, e1, a, b].every((p) => { const g = here.toGeo(p); return buildable(g.lat, g.lon, 6); });
        if (!dry || !clear(box(e0, e1, HALF + 0.4))) continue;
        // On to the nearest street, straight.
        const link = (e: P2, dir: number): P2 | null => {
          let hit: P2 | null = null, hd = 70;
          for (const road of map.roads) for (let i = 1; i < road.pts.length; i++) {
            const h = closestOnSegment(e.x, e.z, road.pts[i - 1].x, road.pts[i - 1].z, road.pts[i].x, road.pts[i].z), g = { x: h.x, z: h.z };
            if (h.d >= hd || ((g.x - e.x) * nx + (g.z - e.z) * nz) * dir < -h.d * 0.35 || !clear(box(e, g, 1.1))) continue;
            if ([0.2, 0.4, 0.6, 0.8, 1].some((t) => wet(map, { x: e.x + (g.x - e.x) * t, z: e.z + (g.z - e.z) * t }))) continue;
            [hit, hd] = [g, h.d];
          }
          return hit;
        };
        const p = link(e0, -1), t = link(e1, 1);
        const cost = step * 12 + (l + r) * 0.8 + (p ? Math.hypot(p.x - e0.x, p.z - e0.z) : 140) + (t ? Math.hypot(t.x - e1.x, t.z - e1.z) : 140);
        if (!best || cost < best.cost) best = { cost, line: [p ?? e0, a, b, t ?? e1] };
      }
      if (!best) { n[wide ? 'wide' : 'full']++; continue; }
      const geo = best.line.map((p) => here.toGeo(p)), mid = { lat: (geo[1].lat + geo[2].lat) / 2, lon: (geo[1].lon + geo[2].lon) / 2 };
      if (found.some((f) => far(f.mid, mid) < 120)) continue; // two arms side by side, or one river in two packs
      found.push({ city: id, pts: geo, mid });
      n.made++;
    }
  }
  console.log(id, lines.length, 'waters,', longs, 'by outline;', n.made, 'bridges,', n.street, 'spots with a street over it,', n.wide, 'too wide,', n.full, 'without room');
}
const num = (v: number) => (Math.round(v * 1e6) / 1e6).toString();
found.sort((a, b) => a.mid.lat - b.mid.lat || a.mid.lon - b.mid.lon);
writeFileSync('src/geo/BridgeList.ts', `// Small bridges over the long waters of the five cities, about every 500 m, as latitude and longitude of
// four points: a street or landing, the two banks, a street or landing. Made by scripts/list-bridges.ts, never by hand.
// Map data © OpenStreetMap contributors, ODbL.
export const BRIDGE_LIST: ReadonlyArray<readonly number[]> = [
${found.map((f) => `  [${f.pts.flatMap((p) => [num(p.lat), num(p.lon)]).join(', ')}],`).join('\n')}
];
`);
console.log(found.length, 'bridges');

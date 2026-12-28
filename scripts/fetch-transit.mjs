// Every railway station, bus terminal and Transjakarta halte in the five cities
// of Jakarta: real outline, position and kind from OpenStreetMap, written to
// src/geo/TransitData.ts. The streamed map leaves many of these out.
// Run: npm run transit. Data © OpenStreetMap contributors, ODbL 1.0.
import { writeFile } from 'node:fs/promises';

const EP = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function overpass(query) {
  let last;
  for (let i = 0; i < 9; i++) {
    try {
      const res = await fetch(EP[i % EP.length], { method: 'POST', headers: { 'User-Agent': 'parking-sim-snapshot/1.0' }, signal: AbortSignal.timeout(180000), body: new URLSearchParams({ data: query }) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const { elements, remark } = await res.json();
      if (remark || !elements.length) throw new Error(remark ?? 'empty answer');
      return elements;
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  throw last;
}
const A = '(area.j)';
// The Kepulauan Seribu are left out by the box: no streets of the game reach them.
const all = await overpass(`[out:json][timeout:170][bbox:-6.38,106.68,-6.08,106.98];area(3606362934)->.j;(
nwr[railway~"^(station|halt)$"]${A};wr[building=train_station]${A};wr[railway=platform]${A};nwr[amenity=bus_station]${A};
wr[building=transportation]${A};node[railway=subway_entrance]${A};way[railway~"^(light_rail|subway)$"]${A};);out tags geom;`);

const M = 111195, cos = Math.cos((-6.2 * Math.PI) / 180);
const flat = (g) => [g.lon * M * cos, -g.lat * M];
const ringOf = (e) => {
  const g = e.geometry ?? (e.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry).sort((a, b) => b.length - a.length)[0];
  return g && g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon ? g.slice(0, -1) : null;
};
const mid = (g) => ({ lat: g.reduce((s, p) => s + p.lat, 0) / g.length, lon: g.reduce((s, p) => s + p.lon, 0) / g.length });
const at = (e) => (e.lat ? e : mid(ringOf(e) ?? e.geometry ?? [{ lat: 0, lon: 0 }]));
const far = (a, b) => { const [p, q] = [flat(a), flat(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
const area = (r) => Math.abs(r.map(flat).reduce((s, [x, z], i, a) => { const [p, q] = a[(i + 1) % a.length]; return s + x * q - p * z; }, 0)) / 2;

/** On the viaduct of the central line, high over the streets. */
const VIADUCT = /Cikini|Gondangdia|Juanda|Sawah Besar|Mangga Besar|Jayakarta/;
/** Station halls from before the war. */
const OLD = /Tanjung Priu?o?k|Jatinegara|Pasar Senen/;
const nodes = all.filter((e) => e.type === 'node' && /station|halt/.test(e.tags?.railway ?? ''));
const out = [], seen = new Set();
const add = (kind, style, name, id, ring) => {
  if (seen.has(id) || !ring || ring.length < 3 || area(ring) < 20) return;
  seen.add(id);
  const c = mid(ring), [x0, z0] = flat(c);
  const r = ring.map(flat).map(([x, z]) => [Math.round((x - x0) * 10), Math.round((z - z0) * 10)]).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 4);
  out.push([kind, style, name.replace(/^(Halte|Stasiun|Terminal( Bus)?) (MRT |LRT )?/, ''), id, +c.lat.toFixed(6), +c.lon.toFixed(6), r.flat()]);
};
const nearest = (e, list, most) => list.map((n) => [far(at(e), at(n)), n]).filter(([d]) => d < most).sort((a, b) => a[0] - b[0])[0]?.[1];
/** A rectangle along `dir` round a point, for a station known only as a point. */
const box = (c, dir, l, w) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([a, b]) => { const [x, z] = [(a * Math.cos(dir) - b * Math.sin(dir)) / 2, (a * Math.sin(dir) + b * Math.cos(dir)) / 2]; return { lat: c.lat - z / M, lon: c.lon + x / M / cos }; });

const railStyle = (n, e, name) => {
  const kind = n?.tags.station;
  if (n?.tags.network === 'Whoosh') return 'whoosh';
  if (kind === 'subway') return 'mrt';
  if (kind === 'light_rail' || /LRT|Velodrome|Pancoran/.test(name)) return /Jakarta$/.test(n?.tags.network ?? '') || /Velodrome/.test(name) ? 'lrtj' : 'lrt';
  if (VIADUCT.test(name)) return 'viaduct';
  if (OLD.test(name)) return 'old';
  return area(ringOf(e)) > 850 ? 'hall' : 'small';
};
for (const e of all) {
  const t = e.tags ?? {}, ring = e.type !== 'node' && ringOf(e);
  const lrt = t.building === 'transportation' && /Stasiun (LRT|Velodrome)/.test(t.name ?? '');
  if (!ring || !(t.building === 'train_station' || lrt)) continue;
  const n = nearest(e, nodes, 190), name = n?.tags.name ?? t.name ?? '';
  add('station', railStyle(n, e, `${t.name ?? ''} ${name}`), name, e.id, ring);
  if (n && far(at(e), n) < 130) n.done = true;
}
for (const n of nodes) {
  if (n.done) continue;
  if (n.tags.station === 'subway') continue; // under the street: only its entrances show
  const p = nearest(n, all.filter((e) => e.tags?.railway === 'platform' && ringOf(e)), 120);
  const line = p ? null : nearest(n, all.filter((e) => /light_rail/.test(e.tags?.railway ?? '') && e.geometry).map((e) => { const g = e.geometry.reduce((m, q) => (far(q, n) < far(m, n) ? q : m)); return { lat: g.lat, lon: g.lon, e, i: e.geometry.indexOf(g) }; }), 150);
  const fake = { geometry: null };
  if (p) { fake.geometry = [...ringOf(p), ringOf(p)[0]]; add('station', railStyle(n, fake, n.tags.name), n.tags.name, n.id, ringOf(p)); }
  else if (line) { const g = line.e.geometry, i = Math.max(1, line.i), [a, b] = [flat(g[i - 1]), flat(g[i])]; const r = box(line, Math.atan2(b[1] - a[1], b[0] - a[0]), 118, 21); fake.geometry = [...r, r[0]]; add('station', railStyle(n, fake, n.tags.name), n.tags.name, n.id, r); }
  else console.log('no outline:', n.tags.name);
}
for (const e of all) {
  if (e.tags?.railway !== 'subway_entrance') continue;
  const n = nearest(e, nodes.filter((q) => q.tags.station === 'subway'), 400);
  if (!n) continue;
  // Along the line of the entrance to the station, that is along the avenue.
  const [a, b] = [flat(e), flat(n)];
  add('station', 'entrance', n.tags.name, e.id, box(e, Math.atan2(b[1] - a[1], b[0] - a[0]), 9, 4));
}
for (const e of all) if (e.tags?.amenity === 'bus_station' && e.type !== 'node') add('terminal', area(ringOf(e) ?? [{ lat: 0, lon: 0 }]) > 9000 ? 'large' : 'small', e.tags.name ?? 'Terminal', e.id, ringOf(e));
for (const e of all) {
  const t = e.tags ?? {}, ring = e.type === 'way' && ringOf(e);
  if (!ring || t.building !== 'transportation' || !(/^Halte/.test(t.name ?? '') || t.network === 'Transjakarta')) continue;
  if (/Stasiun|Terminal|Depo|Port/.test(t.name ?? '') || area(ring) > 1500) continue;
  add('halte', area(ring) > 380 ? 'grand' : 'plain', t.name ?? 'Transjakarta', e.id, ring);
}
const count = {};
for (const [k, s] of out) count[`${k} ${s}`] = (count[`${k} ${s}`] ?? 0) + 1;
console.log(out.length, count);
await writeFile('src/geo/TransitData.ts', `// Written by scripts/fetch-transit.mjs (npm run transit): do not edit by hand.
// Data © OpenStreetMap contributors, ODbL 1.0.
//
// Kind, style, name, OSM id, middle, and the outline in decimetres east and south of it.

export type Stop = readonly [kind: 'station' | 'halte' | 'terminal', style: string, name: string, id: number, lat: number, lon: number, ring: readonly number[]];

export const TRANSIT: readonly Stop[] = [
${out.map((o) => '  ' + JSON.stringify(o) + ',').join('\n')}
];
`);

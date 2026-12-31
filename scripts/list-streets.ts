// The main streets of the five cities as a bare network, joined across their
// borders: which OpenStreetMap nodes follow each other, and how far apart they
// are. With the small streets round the player and round the destination this
// gives the real length of a way (src/game/Way.ts).
// Reads public/city, so run it after `npm run cities` and `npm run highways`.  npm run streets
//
// JSON { ids, steps }: ids are steps from the one before, ascending; steps are
// [from, to, metres] as numbers of ids, `from` as a step from the one before; the
// metres are below zero where traffic may only go from `from` to `to`.

import { readFileSync, writeFileSync } from 'node:fs';
import { CITY_DATA } from '../src/geo/CityData';
import { CITIES, type CityId } from '../src/geo/Cities';
import { CityPack } from '../src/geo/CityPack';
import { onGround } from '../src/geo/Highways';
import { Projection } from '../src/geo/Projection';
import type { OsmElement } from '../src/geo/types';

const MAIN = /^(trunk|primary|secondary|tertiary)(_link)?$/;
/** Where nothing joins, a node is still kept after this many metres. */
const EVERY = 200;

const ways = new Map<string, OsmElement>(), used = new Map<number, number>();
for (const id of Object.keys(CITIES) as CityId[]) {
  const pack = await CityPack.read(new Blob(Array.from({ length: CITY_DATA[id].files }, (_, k) => readFileSync(`public/city/${id}.${k}.bin`))));
  for (const e of await pack.pick((e) => e.type === 'way' && MAIN.test(e.tags?.highway ?? '') && e.nodes?.length === e.geometry?.length)) {
    // Flyovers are no way for anybody (src/geo/Highways.ts).
    onGround(e.id, e.nodes!.length).forEach(([a, b], k) => ways.set(`${e.id}.${k}`, { ...e, nodes: e.nodes!.slice(a, b + 1), geometry: e.geometry!.slice(a, b + 1) }));
  }
}
for (const w of ways.values()) w.nodes!.forEach((n, i) => used.set(n, (used.get(n) ?? 0) + (i === 0 || i === w.nodes!.length - 1 ? 2 : 1)));

const edges: Array<[number, number, number]> = [];
for (const w of ways.values()) {
  const g = w.geometry!, proj = new Projection(g[0]!.lat, g[0]!.lon), pts = g.map((p) => proj.toLocal(p!.lat, p!.lon));
  const t = w.tags!, one = t.oneway === '-1' ? -1 : t.oneway === 'yes' || t.junction === 'roundabout' ? 1 : 0;
  let from = 0, len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (used.get(w.nodes![i])! < 2 && len < EVERY) continue;
    const [a, b, l] = [w.nodes![from], w.nodes![i], Math.max(1, Math.round(len))];
    if (a !== b) edges.push(one < 0 ? [b, a, -l] : [a, b, one ? -l : l]);
    [from, len] = [i, 0];
  }
}
const ids = [...new Set(edges.flatMap(([a, b]) => [a, b]))].sort((a, b) => a - b), at = new Map(ids.map((n, i) => [n, i]));
const steps = edges.map(([a, b, l]) => [at.get(a)!, at.get(b)!, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const flat = steps.flatMap(([a, b, l], i) => [a - (i ? steps[i - 1][0] : 0), b - a, l]);
writeFileSync('public/streets.json', JSON.stringify({ ids: ids.map((n, i) => n - (i ? ids[i - 1] : 0)), steps: flat }));
console.log(ways.size, 'streets,', ids.length, 'nodes,', steps.length, 'steps,', Math.round(steps.reduce((s, e) => s + Math.abs(e[2]), 0) / 1000), 'km');

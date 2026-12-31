// Green land the city maps leave out: parks and woods mapped as relations, golf courses,
// orchards, fields, nurseries, wetlands (public/greens.json, scripts/build-greens.py).
// It is laid with grass and planted, and nothing invented is built on it (Kampung).

import type { P2 } from './geometry2d';
import type { WorldFrame } from './Tiles';
import type { Area } from './types';

/** 0: a park, 1: grass and trees, 2: open field, 3: wet; its number in OpenStreetMap (below 0: ten times a relation's); steps north and east in 1e-5 degrees. */
export type GreenRow = [kind: 0 | 1 | 2 | 3, id: number, pts: number[]];
interface Green { row: GreenRow; geo: number[]; box: [number, number, number, number] }
let store: { all: Green[]; cells: Map<string, number[]> } | null = null;
const U = 1e5, CELL = 400;

export function setGreens(rows: GreenRow[] | null): void {
  store = null;
  if (!rows) return;
  const cells = new Map<string, number[]>();
  const all = rows.map((row, i): Green => {
    const geo: number[] = [], box: Green['box'] = [Infinity, Infinity, -Infinity, -Infinity], p = row[2];
    for (let k = 0, y = 0, x = 0; k < p.length; k += 2) {
      geo.push((y += p[k]), (x += p[k + 1]));
      box[0] = Math.min(box[0], y); box[1] = Math.min(box[1], x); box[2] = Math.max(box[2], y); box[3] = Math.max(box[3], x);
    }
    for (let y = Math.floor(box[0] / CELL); y <= Math.floor(box[2] / CELL); y++) for (let x = Math.floor(box[1] / CELL); x <= Math.floor(box[3] / CELL); x++) {
      const c = `${y},${x}`, a = cells.get(c);
      if (a) a.push(i);
      else cells.set(c, [i]);
    }
    return { row, geo, box };
  });
  store = { all, cells };
}

let coming: Promise<void> | null = null;
/** Fetch it once. Without it the game goes on; only the large grounds are then kept clear. */
export function loadGreens(): Promise<void> {
  if (store) return Promise.resolve();
  return (coming ??= fetch('greens.json')
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<GreenRow[]>; })
    .then(setGreens)
    .catch((err) => { coming = null; console.warn('[lahan hijau]', err); }));
}

/** All of it within `reach` metres of a spot of the lot frame, whole, in the projection frame. */
export function greensNear(wf: WorldFrame, middle: P2, reach: number): Area[] {
  if (!store) return [];
  const g = wf.geo(middle), dy = (reach / 110570) * U, dx = (reach / 110690) * U, y0 = g.lat * U - dy, x0 = g.lon * U - dx, y1 = g.lat * U + dy, x1 = g.lon * U + dx, found = new Set<number>();
  for (let y = Math.floor(y0 / CELL); y <= Math.floor(y1 / CELL); y++) for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (const i of store.cells.get(`${y},${x}`) ?? []) found.add(i);
  const out: Area[] = [];
  for (const i of [...found].sort((a, b) => a - b)) {
    const { row: [kind, id], geo, box } = store.all[i];
    if (box[2] < y0 || box[0] > y1 || box[3] < x0 || box[1] > x1) continue;
    out.push({ id, kind: kind === 0 ? 'park' : 'grass', ...(kind > 1 ? { field: true as const } : {}), ring: Array.from({ length: geo.length / 2 }, (_, k) => wf.proj.toLocal(geo[k * 2] / U, geo[k * 2 + 1] / U)) });
  }
  return out;
}

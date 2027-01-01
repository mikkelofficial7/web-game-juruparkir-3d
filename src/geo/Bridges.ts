// The small bridges of the game on the map: each is a footpath over the water,
// so people use it, the maps show it and the banks stay open there.

import { BRIDGE_LIST } from './BridgeList';
import { pointInPolygon, type P2 } from './geometry2d';
import type { WorldFrame } from './Tiles';
import type { Bridge, MapData, Road } from './types';

/** Metres: apart along the water, longest span, half its width, and its landing on the bank. */
export const DECK = { every: 500, most: 75, half: 1.3, landing: 2.6 } as const;
const FIRST_ID = -4e12;
/** The path over one of the small bridges, which has a railing of its own. */
export const isFootbridge = (r: Road): boolean => r.id <= FIRST_ID && r.id > FIRST_ID - BRIDGE_LIST.length * 8;

/** Bridges whose middle lies on this stretch of map. */
export function addBridges(map: MapData, wf: WorldFrame, owns: (lot: P2) => boolean): MapData {
  const bridges: Bridge[] = [], roads: Road[] = [];
  BRIDGE_LIST.forEach((g, i) => {
    const p = [0, 2, 4, 6].map((k) => wf.toLot(wf.proj.toLocal(g[k], g[k + 1]))), mid = { x: (p[1].x + p[2].x) / 2, z: (p[1].z + p[2].z) / 2 };
    // A real place with its own model has its own bridges.
    if (!owns(mid) || map.clear?.some((r) => pointInPolygon(mid, r))) return;
    bridges.push({ a: p[1], b: p[2] });
    const id = FIRST_ID - i * 8;
    roads.push({ id, cls: 'path', name: '', pts: p, nodeIds: [0, 1, 2, 3].map((k) => id - k - 1), width: DECK.half * 2 - 0.4, widthTagged: true, oneway: 0, sidewalk: false, drivable: false });
  });
  return bridges.length ? { ...map, roads: [...map.roads, ...roads], bridges } : map;
}

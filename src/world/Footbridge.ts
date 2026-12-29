// A small neighbourhood bridge: a concrete deck on short piers, sloping down to
// either bank, with a painted pipe railing.

import type { P2 } from '../geo/geometry2d';
import { DECK } from '../geo/Bridges';
import type { Bridge } from '../geo/types';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { Kit } from './Kit';
import { rgb } from './MeshBatch';
import type { Batches } from './Walls';

const TOP = 0.42, LOW = 0.04, SLOPE = 2.4, RAIL = 0.95;
const PAINT = [0x2f8f6b, 0x2b6ea6, 0xd9a521, 0xb8443a];

export function footbridge(b: Bridge, get: Batches, world: CollisionWorld): void {
  const t = get('trim'), long = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z), k = new Kit((b.a.x + b.b.x) / 2, (b.a.z + b.b.z) / 2, Math.atan2(b.b.x - b.a.x, b.b.z - b.a.z));
  const end = long / 2 + DECK.landing, w = DECK.half, n = Math.ceil((end * 2) / 0.4), paint = PAINT[Math.abs(Math.round(b.a.x * 7 + b.a.z * 3)) % PAINT.length];
  const top = (z: number) => { const u = Math.min(1, Math.max(0, (end - Math.abs(z)) / SLOPE)); return LOW + (TOP - LOW) * u * u * (3 - 2 * u); };
  const ring = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => k.spot(x, z));
  for (let i = 0; i < n; i++) {
    const z0 = -end + (end * 2 * i) / n, z1 = -end + (end * 2 * (i + 1)) / n, [y0, y1] = [top(z0), top(z1)], flat = y0 === TOP && y1 === TOP;
    const tone = 0.92 + ((i * 7) % 5) * 0.03;
    t.quad(k.at(-w, y0, z0), k.at(-w, y1, z1), k.at(w, y1, z1), k.at(w, y0, z0), rgb(0x9d9a92).map((v) => v * tone) as [number, number, number]);
    for (const s of [1, -1]) {
      const [p, q] = s > 0 ? [z0, z1] : [z1, z0], low = (y: number) => (flat ? y - 0.26 : 0);
      t.quad(k.at(w * s, low(top(q)), q), k.at(w * s, low(top(p)), p), k.at(w * s, top(p), p), k.at(w * s, top(q), q), rgb(0x85827a));
    }
    world.addPavement(ring(-w, w, z0, z1), (y0 + y1) / 2);
  }
  // Kerbs, posts and two pipes on either side.
  const posts = Math.max(2, Math.round((end * 2 - 0.6) / 2));
  for (const s of [1, -1]) {
    const x = s * (w - 0.08);
    for (let i = 0; i <= posts; i++) {
      const z = -end + 0.3 + ((end * 2 - 0.6) * i) / posts, y = top(z);
      k.box(t, x - 0.045, x + 0.045, y - 0.05, y + RAIL + 0.05, z - 0.045, z + 0.045, i % 2 ? 0xe9e6dc : paint);
      if (!i) continue;
      const z0 = z - (end * 2 - 0.6) / posts, y0 = top(z0);
      for (const h of [0.5, RAIL]) k.tube(t, [x, y0 + h, z0], [x, y + h, z], 0.028, paint, 6);
      if (Math.abs(z0) < end - SLOPE && Math.abs(z) < end - SLOPE) k.box(t, x - 0.07, x + 0.07, TOP, TOP + 0.1, z0, z, 0xb3afa5);
    }
    world.addPolygon(ring(x - 0.06, x + 0.06, -end + 0.2, end - 0.2), RAIL + 0.1);
  }
  for (let z = -long / 2 + 4; z < long / 2 - 3; z += 7) for (const x of [-0.8, 0.8]) k.box(t, x - 0.17, x + 0.17, 0, TOP - 0.2, z - 0.17, z + 0.17, 0x7b786f);
}

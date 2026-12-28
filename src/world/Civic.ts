// Police and fire stations, schools and government offices. Colours and layout
// follow the real ones round the three start areas (Polsek Cengkareng, Mampang
// and Kelapa Gading; the Cengkareng, Kelapa Gading and Jakarta Barat fire
// stations; SMKN 42, SMPN 248, SDN Cengkareng Timur 03; Kelurahan Cengkareng Timur).

import type { Building } from '../geo/types';
import type { Kit } from './Kit';
import { rgb, shade, type RGB } from './MeshBatch';
import { patternUV } from './PatternArt';
import type { SignKey } from './SignArt';
import type { Site } from './Site';

const WHITE = rgb(0xf4f3ee);

export function police(s: Site): void {
  const cream = rgb(s.b.colour ?? 0xefe0b8), brown = rgb(0x4b2d20), t = s.out('trim'), art = s.out('places');
  for (const pen of s.pens()) s.facade(pen, { wall: cream, foot: rgb(0x6b5444), frame: brown, glass: rgb(0x29363c), kind: 3, bay: 3, pier: [0.16, 0.14, shade(cream, 0.94)], belt: [0.14, 0.1, 0.2, brown], hood: brown });
  s.tiled(rgb(s.b.roofColour ?? 0xa84e35), brown);
  if (!s.front) return;
  const { k, L } = s, half = Math.min(3, L * 0.36), top = Math.min(3.1, s.floor * 0.92);
  // Yellow middle with the shield over a dark entrance.
  if (s.b.levels > 1) {
    k.box(t, -half, half, top + 1, s.h + 0.35, 0, 0.35, rgb(0xe8b41c));
    const e = Math.min(1.9, s.h - top - 1.5);
    if (e > 0.7) { k.box(t, -e / 2 - 0.06, e / 2 + 0.06, top + 1.25, top + 1.37 + e, 0.35, 0.4, 0xffffff); k.sign(art, 'emblem', -e / 2, e / 2, top + 1.3, top + 1.3 + e, 0.41); }
  }
  k.box(t, -half, half, 0, top, 0, 0.06, 0x2e2622);
  s.picture('glassDoor', -1.5, 1.5, 0.05, Math.min(2.6, top), 0.07);
  const d = s.porch(-half - 0.5, half + 0.5, top, top + 0.95, brown, brown, 3.6);
  s.board(k, 'polisi', 0, top + 0.48, d, half * 2 + 0.6, 0.72);
  s.board(k, 'jaga', Math.min(L / 2 - 0.9, half + 1.4), 2.55, 0.03, 1.5, 0.32);
  // Letters by the street, flag, the row of duty motorbikes.
  s.monument('polisiBig', -half - 3, d + 5, 0xefe0b8, 0.95);
  s.flag(half + 1.5, d + 3);
  bikes(s, half + 1.2, 6);
}

function bikes(s: Site, from: number, n: number): void {
  for (let i = 0, u = from; s.place && i < n && u < s.L / 2 - 0.4; i++, u += 0.8) {
    if (!s.clear(u, 1.5, 0.95)) continue;
    const p = s.k.spot(u, 1.4);
    s.place(s.rnd() < 0.7 ? 'motor' : 'scooter', p.x, p.z, 0.42, { yaw: s.k.yaw + Math.PI, roll: -0.12 });
  }
}

export function fireStation(s: Site): void {
  const blue = rgb(s.b.colour ?? 0x2a4f94), red = rgb(0xc43a34), t = s.out('trim'), pat = s.out('patterns');
  const upper = { wall: blue, foot: shade(blue, 0.7), frame: WHITE, glass: rgb(0x27414f), kind: 2 as const, bay: 3.2, pier: [0.22, 0.24, red] as [number, number, RGB], belt: [0.35, 0.25, 0.3, red] as [number, number, number, RGB] };
  const front = s.walls.indexOf(s.front!);
  s.pens().forEach((pen, i) => s.facade(pen, i === front ? { ...upper, from: 1 } : upper));
  if (s.b.levels > 1 && !s.boxy) s.flat(red, shade(red, 0.8));
  else s.tiled(rgb(s.b.roofColour ?? 0x7d4a38), red);
  if (!s.front) return;
  const { k, L } = s, high = Math.min(3.7, s.floor * 0.95), n = Math.max(1, Math.min(5, Math.floor(L / 4.3))), w = Math.min(5, L / n), x0 = (-n * w) / 2;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w + 0.4, c = x0 + (i + 1) * w - 0.4, mid = (a + c) / 2;
    k.panel(t, a, c, 0.03, high, 0.03, 0x15171a, undefined);
    // Roller door pushed up out of the way, or shut on a bay without a truck.
    const truck = i < 3 && s.clear(mid, 1.6, 1.25) && s.clear(mid, 3, 1.25);
    k.panel(pat, a, c, truck ? high - 0.55 : 0.05, high, 0.05, 0xc9ccce, patternUV('rollDoor', 0, 1, truck ? 0.8 : 0, 1));
    if (truck) { fireTruck(k.put(mid, -0.6), s); s.solid(k, mid - 1.25, mid + 1.25, 0, 3.15, 3); }
    s.keep(mid, 4, w / 2, 4);
  }
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * w;
    k.box(t, x - 0.3, x + 0.3, 1, high + 0.1, 0, 0.5, red);
    for (let q = 0; q < 5; q++) k.box(t, x - 0.31, x + 0.31, q * 0.2, (q + 1) * 0.2, 0, 0.51, q % 2 ? 0x1b1c1e : 0xf0b90f);
  }
  k.box(t, x0 - 0.3, -x0 + 0.3, high, high + 0.95, 0, 0.6, red);
  s.board(k, 'damkar', 0, high + 0.48, 0.6, Math.min(L * 0.9, 7), 0.72);
  s.glow(x0, -x0, 3);
  s.flag(-x0 + 1.4, 7);
  // Mast for the radio and for drying hoses.
  const m = s.settle(x0 - 1.8, 4, 0.8, 0.8);
  if (m) {
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) m.tube(t, [x, 0, z], [x * 0.35, 13, z * 0.35], 0.05, 0xb9342c, 5);
    for (let y = 0.8; y < 12.8; y += 1.2) {
      const q = 0.6 - (0.39 * y) / 13, r = 0.6 - (0.39 * (y + 1.2)) / 13;
      const col = Math.floor(y / 2.4) % 2 ? 0xf0f0ec : 0xb9342c;
      for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) m.tube(t, [a[0] * q, y, a[1] * q], [b[0] * r, y + 1.2, b[1] * r], 0.025, col, 4);
    }
    s.solid(m, -0.7, 0.7, -0.7, 0.7, 13);
  }
}

/** The front of a fire engine standing in its bay; what is inside the building is left out. */
function fireTruck(k: Kit, s: Site): void {
  const t = s.out('trim'), glass = s.out('glass'), lamp = s.out('lamp'), RED = 0xc01820;
  k.box(t, -1.15, 1.15, 0.55, 2.9, 0.4, 1.7, RED); // body behind the cab, ladder above
  k.box(t, -1.17, 1.17, 1.35, 1.6, 0.4, 3.62, 0xf3f3ef);
  for (const x of [-0.45, 0.45]) k.box(t, x - 0.04, x + 0.04, 3.0, 3.1, 0.4, 3.2, 0xc9ccce);
  for (let z = 0.7; z < 3.2; z += 0.4) k.box(t, -0.45, 0.45, 3.02, 3.07, z - 0.03, z + 0.03, 0xc9ccce);
  // Cab: straight front, sloping windscreen.
  const ring = (z: number, top: number): Array<[number, number, number]> => [[-1.15, 0.5, z], [1.15, 0.5, z], [1.15, top, z], [-1.15, top, z]];
  t.loft([ring(1.7, 2.75), ring(3.35, 2.75)].map((r) => r.map((p) => k.at(...p))), rgb(RED));
  k.box(t, -1.15, 1.15, 0.5, 1.62, 3.3, 3.6, RED);
  t.quad(k.at(-1.15, 1.6, 3.6), k.at(1.15, 1.6, 3.6), k.at(1.15, 2.75, 3.35), k.at(-1.15, 2.75, 3.35), rgb(RED));
  glass.quad(k.at(-1.02, 1.7, 3.6), k.at(1.02, 1.7, 3.6), k.at(1.02, 2.55, 3.415), k.at(-1.02, 2.55, 3.415), rgb(0x1c262c));
  for (const x of [-1, 1]) {
    const f = k.put(0, 0, (x * Math.PI) / 2);
    f.panel(glass, Math.min(-x * 2.2, -x * 3.2), Math.max(-x * 2.2, -x * 3.2), 1.72, 2.5, 1.16, 0x1c262c);
    f.tube(t, [-x * 2.7, 0.5, 0.85], [-x * 2.7, 0.5, 1.2], 0.5, 0x17181a, 14, 0.5, true);
    f.tube(t, [-x * 2.7, 0.5, 1.1], [-x * 2.7, 0.5, 1.22], 0.24, 0xc9ccce, 10, 0.22, true);
    k.box(lamp, x * 0.85 - 0.18, x * 0.85 + 0.18, 0.95, 1.18, 3.6, 3.63, 0xfff6dc);
    k.box(lamp, x * 0.5 - 0.35, x * 0.5 + 0.35, 2.76, 2.95, 2.9, 3.15, x < 0 ? 0xd81820 : 0x2456d8);
    k.box(t, x * 1.32 - 0.1, x * 1.32 + 0.1, 1.75, 2.2, 3.45, 3.52, 0x17181a);
  }
  k.box(t, -1.18, 1.18, 0.42, 0.78, 3.58, 3.78, 0xe9e9e4);
  k.box(t, -0.6, 0.6, 1.0, 1.32, 3.6, 3.62, 0x202326);
}

/** Wall, railing, eaves and door colours as seen on three schools by the start areas, and the usual red and cream. */
const SCHOOLS: Array<{ wall: number; rail: number; roof: number; door: number; screen: 'roster' | 'batik' | 'brick' }> = [
  { wall: 0x3fae9f, rail: 0xa9c94a, roof: 0x7a3340, door: 0x2f6f8a, screen: 'roster' }, // SMKN 42
  { wall: 0xbcb6c9, rail: 0x9c96ae, roof: 0x7d4438, door: 0x5a4a62, screen: 'batik' }, // SDN Cengkareng Timur 03
  { wall: 0xf0c04c, rail: 0xf3ecd6, roof: 0x9a4a34, door: 0x3f6f9c, screen: 'roster' }, // SMPN 248
  { wall: 0xf1e7cd, rail: 0xb23a34, roof: 0xa04a35, door: 0x7a4a2e, screen: 'brick' },
];
const KNOWN_SCHOOL: Record<number, number> = { 363262311: 0, 156928811: 1, 334801960: 2 };

export function schoolBoard(b: Building): SignKey {
  const n = [b.name, ...(b.tenants ?? [])].join(' ').toUpperCase();
  if (/\b(TK|TKQ|PAUD|KB|KINDERGARTEN|MONTESSORI)\b/.test(n)) return 'tk';
  if (/MADRASAH|\bMI\b|\bMTS\b|\bMA\b/.test(n)) return 'madrasah';
  if (/UNIVERSITAS|INSTITUT|SEKOLAH TINGGI|AKADEMI|POLITEKNIK/.test(n)) return 'kampus';
  if (!/NEGERI|\b(SDN|SMPN|SMAN|SMKN)\b/.test(n)) return 'sekolah';
  return /SMK/.test(n) ? 'smk' : /SMA/.test(n) ? 'sma' : /SMP/.test(n) ? 'smp' : 'sd';
}

export function school(s: Site): void {
  const c = SCHOOLS[KNOWN_SCHOOL[s.b.id] ?? s.b.id % SCHOOLS.length], t = s.out('trim'), own = s.b.look;
  const wall = rgb(own?.wall ?? s.b.colour ?? c.wall), rail = rgb(own?.trim ?? c.rail), roof = rgb(own?.roof ?? s.b.roofColour ?? c.roof), { floor, b, k, L } = s;
  const front = s.walls.indexOf(s.front!);
  s.pens().forEach((pen, i) => {
    const len = pen.w.len;
    if (i !== front) {
      s.facade(pen, { wall, foot: shade(wall, 0.62), frame: WHITE, glass: rgb(0x37505a), kind: 2, bay: 3.6, sill: 1.1, head: 0.75, belt: [0.12, 0.12, 0.16, rail] });
      return;
    }
    // Classrooms behind open galleries: door, long window, door.
    s.plain(pen, wall, 0, s.h, shade(wall, 0.62));
    const n = Math.max(1, Math.round(len / 4)), bay = len / n, glass = s.out('glass');
    for (let l = 0; l < b.levels; l++) for (let q = 0; q < n; q++) {
      const u = q * bay, y = l * floor + 0.08;
      pen.panel(t, u + 0.35, u + 1.35, y, y + 2.15, 0.03, rgb(c.door));
      pen.panel(t, u + 1.6, u + bay - 0.35, y + 0.95, y + 2.25, 0.02, WHITE);
      for (let e = 0; e < 3; e++) { const w = (bay - 2.05) / 3; pen.panel(glass, u + 1.65 + e * w, u + 1.6 + (e + 1) * w, y + 1, y + 2.2, 0.035, rgb(0x37505a), undefined, undefined, 2.75 + s.rnd() * 0.2); }
    }
  });
  s.tiled(roof, rail, 0.4);
  if (!s.front) return;
  // The gallery stands out from the wall as far as the ground allows.
  const deep = s.reach(-L / 2 + 0.2, L / 2 - 0.2, 1.9, 1.4) || 0.45, posts = deep > 1, n = Math.max(1, Math.round(L / 4)), bay = L / n;
  for (let l = 1; l <= b.levels; l++) {
    const y = l * floor;
    k.box(t, -L / 2, L / 2, y - 0.2, y, 0, deep, 0xd8d5cb);
    if (l < b.levels) k.box(t, -L / 2, L / 2, y, y + 0.95, deep - 0.12, deep, rail);
    if (l < b.levels) k.box(t, -L / 2, L / 2, y + 0.95, y + 1.03, deep - 0.16, deep + 0.05, shade(rail, 0.8));
    // Sloping tiles over every gallery.
    const tl = s.out('cleanTiles');
    if (posts && l < b.levels) tl.quad(k.at(-L / 2, y - 0.55, deep + 0.6), k.at(L / 2, y - 0.55, deep + 0.6), k.at(L / 2, y - 0.12, deep - 0.02), k.at(-L / 2, y - 0.12, deep - 0.02), roof, [0, 0, L * 0.42, 0, L * 0.42, 0.35, 0, 0.35]);
  }
  if (posts) for (let i = 0; i <= n; i++) {
    const x = Math.max(-L / 2 + 0.15, Math.min(L / 2 - 0.15, -L / 2 + i * bay));
    k.box(t, x - 0.14, x + 0.14, 0, s.h - 0.2, deep - 0.3, deep - 0.02, shade(wall, 1.12));
    s.solid(k, x - 0.14, x + 0.14, deep - 0.3, deep, s.h);
  }
  // Stair tower with a screen of bricks or batik up its front, the board beside it.
  if (!b.lead) return;
  const w = Math.min(3.4, L * 0.24), x = L / 2 - w / 2 - 0.1, o = deep + 0.25;
  if (L > 11) {
    if (posts) s.solid(k, x - w / 2, x + w / 2, 0, o, s.h);
    k.box(t, x - w / 2, x + w / 2, 0, s.h + 0.9, 0, o, shade(wall, 0.94));
    const y1 = s.h + 0.4, size = w - 0.8, pb = s.out('patterns');
    for (let y = floor * 0.95; y < y1 - 0.2; y += size) k.panel(pb, x - size / 2, x + size / 2, y, Math.min(y1, y + size), o + 0.02, c.screen === 'roster' ? shade(rail, 1.1) : [1, 1, 1], patternUV(c.screen, 0, 1, 1 - Math.min(1, (y1 - y) / size), 1));
  }
  s.board(k, schoolBoard(b), Math.min(0, L / 2 - w - 3.2), Math.min(floor + 0.5, s.h - 0.3), deep, Math.min(L * 0.6, 5.4), 0.7);
  s.glow(-2, 2, deep);
  s.keep(0, 3.5, 1.4, 3);
  s.flag(-L * 0.2, 7);
  s.monument(schoolBoard(b), -L * 0.32, 9, 0xe9e4d6, 0.6);
  if (s.place) for (let i = 0; i < 4; i++) {
    const z = deep + 0.8, u = -L / 2 + 1 + i * (L / 4);
    if (Math.abs(u) > 1.6 && s.clear(u, z, 0.4)) { const p = k.spot(u, z); s.place('pot', p.x, p.z, 0.3, { yaw: i, scale: 1 }); }
  }
}

export function government(s: Site): void {
  const rw = /sekr?etariat|sekertariat/i.test(s.b.name), { floor, b, k, L } = s;
  const yellow = rgb(s.b.colour ?? (rw ? 0xe6e0c8 : 0xf0b51e)), brown = rgb(0x7a4a36), tile = rgb(s.b.roofColour ?? 0x8a5240), t = s.out('trim'), tl = s.out('cleanTiles');
  for (const pen of s.pens()) {
    s.facade(pen, { wall: yellow, foot: rgb(0x7b6a58), frame: brown, glass: rgb(0x2b3a3e), bay: 3.2, pier: [0.3, 0.3, shade(yellow, 1.04)], belt: [0.2, 0.55, 0.42, shade(yellow, 0.96)] });
    // A strip of tiles over the windows of every floor.
    if (pen.w.exposed) for (let l = 1; l < b.levels; l++) { const y = l * floor - 0.2, u = pen.w.len; tl.quad(pen.at(u, y - 0.4, 0.95), pen.at(0, y - 0.4, 0.95), pen.at(0, y, 0.1), pen.at(u, y, 0.1), tile, [0, 0, u * 0.42, 0, u * 0.42, 0.42, 0, 0.42]); }
  }
  s.tiled(tile, brown);
  if (!s.front || !b.lead) return;
  // Middle bay under a Betawi gable with its row of wooden teeth.
  const half = Math.min(3.4, L * 0.3), top = Math.min(3, floor * 0.9);
  if (b.levels > 1) k.box(t, -half, half, floor + 0.3, s.h + 0.3, 0, 0.7, yellow);
  s.picture('glassDoor', -1.6, 1.6, 0.05, Math.min(2.6, top), 0.05);
  const d = s.porch(-half, half, top - 0.15, top + 0.1, yellow, yellow, 4), g = half + 0.5, peak = top + 0.1 + half * 0.62;
  for (const e of [-1, 1]) {
    const A = k.at(e * g, top, d + 0.35), B = k.at(0, peak, d + 0.35), C = k.at(0, peak, 0), D = k.at(e * g, top, 0), l = Math.hypot(g, peak - top) * 0.42, w = d * 0.42;
    if (e > 0) tl.quad(A, D, C, B, tile, [0, 0, w, 0, w, l, 0, l]); else tl.quad(D, A, B, C, tile, [0, 0, w, 0, w, l, 0, l]);
    for (let i = 0; i < 9; i++) { const a = i / 9, q = (i + 1) / 9, x0 = e * g * (1 - a), x1 = e * g * (1 - q), ya = top + (peak - top) * a, yq = top + (peak - top) * q, m = (x0 + x1) / 2, ym = (ya + yq) / 2 - 0.32; const z = d + 0.37; e < 0 ? t.triangle(k.at(x0, ya, z), k.at(m, ym, z), k.at(x1, yq, z), WHITE) : t.triangle(k.at(x1, yq, z), k.at(m, ym, z), k.at(x0, ya, z), WHITE); }
  }
  t.triangle(k.at(-half, top + 0.1, d + 0.1), k.at(half, top + 0.1, d + 0.1), k.at(0, peak - 0.15, d + 0.1), yellow);
  const key: SignKey = rw ? 'rw' : /lurah/i.test(b.name) ? 'lurah' : 'dinas';
  if (b.levels > 1) s.board(k, key, 0, Math.min(s.h - 0.5, Math.max(peak + 0.7, floor + 1.2)), 0.7, half * 1.9, 0.62);
  else s.board(k, key, 0, top + 0.35, d + 0.1, half * 1.1, 0.4);
  s.flag(0, d + 4);
  s.monument(key, -half - 3, d + 4, 0xe9e4d6, 0.55);
  bikes(s, half + 1, 4);
}

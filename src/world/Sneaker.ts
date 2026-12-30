// A sneaker, modelled: a cream sole, and over it the upper, a rounded tube curving down from the
// collar to the toe; white leather with suede in a colour on the toe cap, round the heel and along
// the laces, and the dark opening of the collar. On the shelves of the shoe shops (Shop), and
// exported on its own as models/shoes/*.glb (scripts/build-shoes.ts).

import { type MeshBatch, rgb, type RGB } from './MeshBatch';

export type V3 = [number, number, number];

/** The five colours of the suede, by name: grey (white and grey, as the shoe it was drawn from), navy, red, green, brown. */
export const SNEAKERS: ReadonlyArray<{ name: string; suede: number }> = [
  { name: 'grey', suede: 0xc9c5c0 }, { name: 'navy', suede: 0x2a3d6e }, { name: 'red', suede: 0xb8312f },
  { name: 'green', suede: 0x2f7a4a }, { name: 'brown', suede: 0x8a5a33 },
];
/** Its other parts. */
export const SOLE_COLOUR = 0xeee8dc, LEATHER = 0xf6f6f4, LACES = 0xf2f2f0, COLLAR = 0x3a3a3c;
/** Half its length, and how thick the sole (m). */
export const SNEAKER_L = 0.13, SNEAKER_SOLE = 0.024;
/** Which way round its faces are wound to face outward, through `P` as Shop and the export use it. */
const FLIP = true;

/**
 * Sneaker number `c` of SNEAKERS into `g`, through `P`: from along the shoe (f, heel -L to toe +L),
 * across it (s, positive on its right) and up from the ground (up), to a point of the mesh.
 * For a model of its own (`whole`): finer; also its bottom and the ends of the upper, which nobody
 * sees on a shelf; and each part in a colour of its own with sharp borders, not blended between.
 */
export function sneaker(g: MeshBatch, P: (f: number, s: number, up: number) => V3, c: number, whole = false): void {
  const L = SNEAKER_L, SOLE = SNEAKER_SOLE, suede = rgb(SNEAKERS[c].suede);
  /** Half the width of the sole at f: widest across the ball of the foot, rounded at both ends. */
  const half = (f: number) => {
    const t = (f + L) / (2 * L), w = t < 0.7 ? 0.036 + (0.047 - 0.036) * (t / 0.7) : 0.047 - (0.047 - 0.041) * ((t - 0.7) / 0.3);
    return w * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(f / L), 6)), 0.35);
  };
  /** How high the upper rises above the sole at f: the collar, its opening, the tongue, down to the toe. */
  const high = (f: number) => {
    const k: Array<[number, number]> = [[-L, 0.074], [-0.1, 0.082], [-0.06, 0.07], [-0.02, 0.08], [0.02, 0.074], [0.07, 0.05], [0.11, 0.034], [L, 0.026]];
    for (let i = 1; i < k.length; i++) if (f <= k[i][0]) { const [a, b] = [k[i - 1], k[i]], t = (f - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; }
    return 0.024;
  };
  // The sole: its outline at the bottom and the top, joined all round.
  const M = whole ? 40 : 18, outline: Array<[number, number]> = [];
  for (let i = 0; i <= M; i++) { const f = -L + (2 * L * i) / M; outline.push([f, -half(f)]); }
  for (let i = M - 1; i > 0; i--) { const f = -L + (2 * L * i) / M; outline.push([f, half(f)]); }
  const bottom = outline.map(([f, s]) => P(f, s, 0.002));
  g.loft([bottom, outline.map(([f, s]) => P(f, s, SOLE))], rgb(SOLE_COLOUR), true, FLIP);
  // The upper: an arch across the shoe at each station, heel to toe.
  const K = whole ? 20 : 10, N = whole ? 40 : 16, rings: V3[][] = [], at: number[] = [];
  for (let j = 0; j <= N; j++) {
    const f = -L * 0.985 + (2 * L * 0.985 * j) / N, hw = half(f) * 0.97, h = high(f), ring: V3[] = [];
    for (let i = 0; i <= K; i++) {
      const a = Math.PI - (Math.PI * i) / K, up = Math.pow(Math.sin(a), 0.45);
      ring.push(P(f, hw * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.7), SOLE - 0.002 + h * up));
    }
    rings.push(ring);
    at.push(f);
  }
  /** The part at f along the shoe, i of K round the arch. */
  const part = (f: number, i: number): number => {
    const up = Math.sin(Math.PI - (Math.PI * i) / K);
    if (f > -0.105 && f < -0.035 && up > 0.86) return COLLAR; // the opening of the collar
    if (f > -0.035 && f < 0.065 && up > 0.94) return LACES; // laces over the tongue
    if (f > -0.035 && f < 0.065 && up > 0.72) return SNEAKERS[c].suede; // along the laces
    if (f > 0.075) return SNEAKERS[c].suede; // toe cap
    if (f < -0.09 && up < 0.9) return SNEAKERS[c].suede; // round the heel
    return LEATHER;
  };
  if (!whole) {
    g.loft(rings, (r, i) => rgb(part(at[r], i)), false, FLIP);
    return;
  }
  // Each part on its own: the faces whose middle is in it.
  const of = (r: number, i: number) => part((at[r] + at[r + 1]) / 2, i + 0.5);
  for (const hex of [LEATHER, SNEAKERS[c].suede, LACES, COLLAR]) g.loft(rings, rgb(hex), false, FLIP, (r, i) => of(r, i) !== hex);
  // The bottom of the sole, and the heel and toe ends of the upper: seen from both sides, so that their winding does not matter.
  fan(g, bottom, rgb(SOLE_COLOUR));
  fan(g, rings[0], suede);
  fan(g, rings[N], suede);
}

/** A flat fan over a ring of points from their middle, with faces both ways. */
function fan(g: MeshBatch, ring: V3[], c: RGB): void {
  const mid: V3 = [0, 1, 2].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length) as V3;
  const e1 = ring[0].map((v, k) => v - mid[k]), e2 = ring[Math.floor(ring.length / 3)].map((v, k) => v - mid[k]);
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1;
  for (const s of [1, -1]) {
    const nn: V3 = [(n[0] / l) * s, (n[1] / l) * s, (n[2] / l) * s];
    const m = g.vertex(mid, nn, 0.5, 0.5, c), ids = ring.map((p) => g.vertex(p, nn, 0, 0, c));
    for (let i = 0; i < ids.length; i++) { const j = (i + 1) % ids.length; (s > 0 ? g.tri(m, ids[i], ids[j]) : g.tri(m, ids[j], ids[i])); }
  }
}

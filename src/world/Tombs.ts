// Graves as seen in Jakarta's cemeteries: a turfed mound with a granite plaque, marble,
// polished granite and tiled tombs, old cement ones, crosses, the white graves of soldiers,
// and the ledger stones of the colonial town. Drawn with instancing (Props): the head is at
// -z, the inscription faces the foot. About 1 m wide and 2.1 m long.

import type { Measured } from '../geo/LandmarkData';
import { Kit } from './Kit';
import { disc, Land, range, rect, spread, type P } from './landmarks/Land';
import type { MaterialKey } from './Materials';
import { MeshBatch, rgb, type RGB } from './MeshBatch';
import { inscriptionUV, type Inscription } from './TombArt';

export const TOMBS = ['tombGrass', 'tombMarble', 'tombGranite', 'tombTile', 'tombOld', 'tombCross', 'tombHero', 'tombLedger'] as const;
export type TombKey = (typeof TOMBS)[number];
/** Footprint of any of them, to walk round: half width, half length, height. */
export const TOMB_SOLID = { hw: 0.48, hl: 1.05, height: 0.9 };

/** Kinds of stone, for the shader (SurfaceSkin, 'stone'). */
const GRANITE = 1, MARBLE = 2, CERAMIC = 3, CEMENT = 4;
const BLACK = 0x25272a, GREY = 0x8b8d8c, PALE = 0xe9e6de, GOLD: RGB = rgb(0xd9b45a), INK: RGB = rgb(0x24221f);

/** Shapes of headstone, as outlines in x and y. */
const round = (w: number, h: number, y0 = 0): P[] => [[-w, y0], [w, y0], ...range(9).map((i): P => { const a = (i / 8) * Math.PI; return [Math.cos(a) * w, h - w * 0.55 + Math.sin(a) * w * 0.55]; })];
const shouldered = (w: number, h: number, y0 = 0): P[] => [[-w, y0], [w, y0], [w, h - 0.17], [w - 0.06, h - 0.13], ...range(7).map((i): P => { const a = (i / 6) * Math.PI; return [Math.cos(a) * (w - 0.09), h - 0.12 + Math.sin(a) * 0.12]; }), [-w + 0.06, h - 0.13], [-w, h - 0.17]];
/** Pointed like the arch of a mosque. */
const pointed = (w: number, h: number, y0 = 0): P[] => [[-w, y0], [w, y0], [w, h - 0.3], [w * 0.92, h - 0.2], [w * 0.62, h - 0.1], [w * 0.2, h - 0.035], [0, h], [-w * 0.2, h - 0.035], [-w * 0.62, h - 0.1], [-w * 0.92, h - 0.2], [-w, h - 0.3]];

export function tombs(def: (key: TombKey, f: (get: (m: MaterialKey) => MeshBatch) => void) => void): void {
  const make = (key: TombKey, f: (l: Land, stone: (kind: number) => void, near: boolean, g: (m: MaterialKey) => MeshBatch) => void) => def(key, (g) => {
    const l = new Land(new Kit(0, 0, 0), (k) => g(k), () => undefined, {} as Measured, 5);
    f(l, (kind) => { g('stone').tag = kind; }, MeshBatch.lod === 1, g);
  });
  const text = (g: (m: MaterialKey) => MeshBatch, kind: Inscription, w: number, y0: number, y1: number, z0: number, z1: number, col: RGB) =>
    g('inscription').quad([-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1], col, inscriptionUV(kind));
  /** Four kerbs round an opening. */
  const frame = (l: Land, x: number, z: number, t: number, y0: number, y1: number, col: number) => {
    for (const s of [-1, 1]) { l.box(s > 0 ? x - t : -x, s > 0 ? x : t - x, y0, y1, -z, z, col, 'stone'); l.box(t - x, x - t, y0, y1, s > 0 ? z - t : -z, s > 0 ? z : t - z, col, 'stone'); }
  };
  const mound = (l: Land, g: (m: MaterialKey) => MeshBatch, rx: number, rz: number, y: number, h: number, z = 0.06) => {
    const key = 'grass', from = g(key).vertexCount;
    l.lathe(0, z, [[1, y], [0.96, y + h * 0.42], [0.8, y + h * 0.78], [0.45, y + h * 0.96], [0.02, y + h]], 0xffffff, { seg: MeshBatch.lod === 1 ? 18 : 8, sx: rx, sz: rz, soft: true, key });
    g(key).scaleUv(from, 1.6, 0.5);
  };
  /** Petals strewn at a visit, and a few blades of pandan. */
  const petals = (l: Land, n: number, y: number, z0: number, z1: number, w: number) => {
    for (const i of range(n)) { const x = (l.rnd() * 2 - 1) * w, z = z0 + l.rnd() * (z1 - z0), s = 0.018 + l.rnd() * 0.014; l.sub(x, z, l.rnd() * 6).tier(0, 0, s, s * 0.7, y, s * 0.6, s * 0.4, y + 0.012, [0xc22840, 0xd84a62, 0xf2ece2, 0xe7b93c, 0x4f7f3a][i % 5], 'trim'); }
  };
  const vase = (l: Land, x: number, y: number, z: number, colours: number[]) => {
    l.lathe(x, z, [[0.045, y], [0.06, y + 0.07], [0.035, y + 0.13], [0.05, y + 0.16]], 0xe4ded0, { seg: 8 });
    for (const [i, c] of colours.entries()) { const a = i * 2.4, r = 0.055; l.tube([x, y + 0.14, z], [x + Math.sin(a) * r, y + 0.25, z + Math.cos(a) * r], 0.006, 0x3f6b32, 0.006, 4); l.ball(x + Math.sin(a) * r, y + 0.27 + (i % 2) * 0.03, z + Math.cos(a) * r, 0.034, c, 0.026, 0.034, 6); }
  };

  // The city's own standard: turf over the grave and a slanting granite plaque at its head.
  make('tombGrass', (l, stone, near, g) => {
    stone(CEMENT);
    frame(l, 0.5, 1.05, 0.07, 0, 0.09, 0xa9a69d);
    mound(l, g, 0.43, 0.8, 0.02, 0.2, 0.2);
    stone(GRANITE);
    // A wedge: upright behind, its face leaning back.
    const [w, y0, y1] = [0.33, 0.12, 0.6];
    l.sweep([[[-w, y0, -0.72], [w, y0, -0.72], [w, y0, -1.02], [-w, y0, -1.02]], [[-w, y1, -0.94], [w, y1, -0.94], [w, y1, -1.02], [-w, y1, -1.02]]], BLACK, 'stone');
    if (!near) return;
    text(g, 'muslim', w * 0.9, y0 + 0.03, y1 - 0.02, -0.729, -0.926, GOLD);
    stone(CEMENT);
    l.box(-0.12, 0.12, 0.08, 0.3, 0.92, 0.98, 0xb5b1a6, 'stone');
    petals(l, 16, 0.222, -0.1, 0.45, 0.12);
  });

  // White marble: steps, an open bed of turf, and a headstone like the arch of a mosque.
  make('tombMarble', (l, stone, near, g) => {
    stone(MARBLE);
    l.box(-0.5, 0.5, 0, 0.12, -1.05, 1.05, PALE, 'stone');
    frame(l, 0.43, 0.97, 0.13, 0.12, 0.36, 0xf1eee7);
    if (near) frame(l, 0.455, 0.995, 0.17, 0.36, 0.4, PALE);
    mound(l, g, 0.3, 0.84, 0.24, 0.14);
    l.sub(0, -0.9).plate(pointed(0.29, 1.1, 0.36), -0.05, 0.05, 0xf1eee7, 'stone');
    l.sub(0, 0.9).plate(pointed(0.2, 0.78, 0.36), -0.04, 0.04, 0xf1eee7, 'stone');
    if (!near) return;
    l.sub(0, -0.9).plate(pointed(0.24, 1.03, 0.44), 0.05, 0.062, PALE, 'stone', [], false);
    text(g, 'muslim2', 0.2, 0.48, 0.9, -0.834, -0.834, INK);
    petals(l, 14, 0.375, -0.4, 0.4, 0.13);
  });

  // Polished black granite under a thick slab.
  make('tombGranite', (l, stone, near, g) => {
    stone(GRANITE);
    l.box(-0.5, 0.5, 0, 0.1, -1.05, 1.05, 0x6d6f70, 'stone');
    l.box(-0.42, 0.42, 0.1, 0.38, -0.97, 0.97, 0x34373a, 'stone');
    l.tier(0, 0, 0.47, 1.02, 0.38, 0.47, 1.02, 0.43, BLACK, 'stone', false);
    l.tier(0, 0, 0.47, 1.02, 0.43, 0.43, 0.98, 0.46, BLACK, 'stone');
    l.sub(0, -0.88).plate(shouldered(0.34, 1.12, 0.45), -0.06, 0.06, BLACK, 'stone');
    if (!near) return;
    l.box(-0.4, 0.4, 0.46, 0.53, -0.98, -0.76, 0x3b3e41, 'stone');
    text(g, 'muslim', 0.26, 0.55, 0.97, -0.815, -0.815, GOLD);
    vase(l, 0.27, 0.46, -0.62, [0xc22840, 0xf2ece2, 0xd84a62, 0xe7b93c, 0xc22840]);
    petals(l, 18, 0.46, -0.35, 0.6, 0.26);
  });

  // Bathroom tiles with a border, as families lay them themselves.
  make('tombTile', (l, stone, near, g) => {
    stone(CERAMIC);
    l.box(-0.5, 0.5, 0, 0.2, -1.05, 1.05, 0x9fc6c4, 'stone');
    frame(l, 0.42, 0.97, 0.14, 0.2, 0.42, 0xdfe8e4);
    mound(l, g, 0.29, 0.82, 0.3, 0.1);
    l.box(-0.32, 0.32, 0.42, 0.98, -0.99, -0.83, 0x9fc6c4, 'stone');
    stone(MARBLE);
    l.box(-0.36, 0.36, 0.98, 1.03, -1.03, -0.79, 0xf1eee7, 'stone');
    if (!near) return;
    l.box(-0.24, 0.24, 0.5, 0.94, -0.83, -0.812, 0xf1eee7, 'stone');
    text(g, 'muslim2', 0.21, 0.52, 0.92, -0.808, -0.808, INK);
    for (const [i, z] of [-0.45, 0.05, 0.5].entries()) { const n = 5 + i; for (const k of range(n)) { const a = (k / n) * 6.28 + i; l.tube([0, 0.38, z], [Math.sin(a) * 0.12, 0.56 + (k % 2) * 0.05, z + Math.cos(a) * 0.12], 0.009, [0x4f7f3a, 0x6f8f3a, 0x8a3f5a][i], 0.003, 4); } }
  });

  // Decades old: a sunken cement kerb and two turned stones, green with moss.
  make('tombOld', (l, stone, near, g) => {
    stone(CEMENT);
    frame(l, 0.46, 1.02, 0.12, 0, 0.2, 0x9a978c);
    mound(l, g, 0.36, 0.92, 0.0, 0.13);
    for (const [z, h] of [[-0.82, 0.72], [0.82, 0.56]] as const) {
      l.block(0, z, 0.2, 0.2, 0, 0.2, 0x8f8c81, 'stone');
      l.lathe(0, z, [[0.07, 0.2], [0.085, h * 0.55], [0.105, h * 0.72], [0.07, h * 0.8], [0.09, h * 0.88], [0.05, h * 0.97], [0.01, h]], 0x9a978c, { seg: near ? 12 : 6, key: 'stone' });
    }
    if (near) for (const [x, z, s] of [[-0.2, -0.3, 0.05], [0.14, 0.2, 0.04], [0.05, -0.55, 0.035]]) l.ball(x, 0.12, z, s, 0x7f7b70, s * 0.6, s, 6);
  });

  // Grey granite, white pebbles and a cross.
  make('tombCross', (l, stone, near, g) => {
    stone(GRANITE);
    l.box(-0.5, 0.5, 0, 0.1, -1.05, 1.05, 0x77797a, 'stone');
    frame(l, 0.44, 0.98, 0.12, 0.1, 0.32, GREY);
    stone(CEMENT);
    l.box(-0.32, 0.32, 0.1, 0.25, -0.86, 0.86, 0xd8d5cb, 'stone');
    stone(GRANITE);
    l.box(-0.36, 0.36, 0.32, 0.5, -1, -0.72, GREY, 'stone');
    l.tier(0, -0.86, 0.36, 0.14, 0.5, 0.12, 0.09, 0.58, GREY, 'stone');
    l.sub(0, -0.86).plate([[-0.07, 0.56], [0.07, 0.56], [0.07, 1.16], [0.27, 1.16], [0.27, 1.3], [0.07, 1.3], [0.07, 1.52], [-0.07, 1.52], [-0.07, 1.3], [-0.27, 1.3], [-0.27, 1.16], [-0.07, 1.16]], -0.045, 0.045, 0xe4e2dc, 'stone');
    // The plaque lies slanting on the bed.
    l.sweep([[[-0.29, 0.25, -0.18], [0.29, 0.25, -0.18], [0.29, 0.25, -0.7], [-0.29, 0.25, -0.7]], [[-0.29, 0.3, -0.18], [0.29, 0.3, -0.18], [0.29, 0.5, -0.7], [-0.29, 0.5, -0.7]]], BLACK, 'stone');
    if (!near) return;
    text(g, 'christian', 0.26, 0.312, 0.493, -0.2, -0.67, GOLD);
    for (const i of range(46)) { const s = 0.022 + l.rnd() * 0.02; l.sub((l.rnd() * 2 - 1) * 0.28, -0.12 + l.rnd() * 0.94, l.rnd() * 3).tier(0, 0, s, s * 0.8, 0.25, s * 0.5, s * 0.4, 0.25 + s * 0.8, [0xf0eee8, 0xdedbd2, 0xcfcabd][i % 3], 'trim'); }
    vase(l, 0, 0.25, 0.5, [0xf2ece2, 0xe7b93c, 0xf2ece2, 0xd84a62, 0xf2ece2]);
  });

  // A soldier's grave: white, all alike, the helmet on the stone and the flag's colours below it.
  make('tombHero', (l, stone, near, g) => {
    stone(MARBLE);
    l.box(-0.5, 0.5, 0, 0.14, -1.05, 1.05, 0xdcd9d0, 'stone');
    l.box(-0.42, 0.42, 0.14, 0.32, -0.97, 0.97, 0xf3f1ea, 'stone');
    l.tier(0, 0, 0.42, 0.97, 0.32, 0.36, 0.91, 0.36, 0xf3f1ea, 'stone');
    l.sub(0, -0.86).plate(round(0.29, 0.98, 0.34), -0.06, 0.06, 0xf3f1ea, 'stone');
    l.lathe(0, -0.86, [[0.19, 0.95], [0.165, 0.985], [0.16, 1.06], [0.12, 1.13], [0.05, 1.165], [0.01, 1.17]], 0x4c5a3a, { seg: near ? 16 : 7, sz: 1.2 });
    if (!near) return;
    l.box(-0.24, 0.24, 0.42, 0.455, -0.8, -0.79, 0xc8202c, 'trim'); l.box(-0.24, 0.24, 0.385, 0.42, -0.8, -0.79, 0xffffff, 'trim');
    text(g, 'hero', 0.21, 0.47, 0.87, -0.796, -0.796, INK);
  });

  // The old European churchyard: a worn slab on a brick bed and a tall stele.
  make('tombLedger', (l, stone, near, g) => {
    stone(CEMENT);
    l.box(-0.5, 0.5, 0, 0.3, -1.05, 1.05, 0xa58a74, 'stone');
    stone(MARBLE);
    l.tier(0, 0, 0.55, 1.1, 0.3, 0.55, 1.1, 0.36, 0xb9b4a6, 'stone', false);
    l.tier(0, 0, 0.55, 1.1, 0.36, 0.51, 1.06, 0.4, 0xb9b4a6, 'stone');
    l.box(-0.36, 0.36, 0.4, 0.56, -1.02, -0.74, 0xa9a496, 'stone');
    l.sub(0, -0.88).plate(round(0.3, 1.5, 0.56), -0.06, 0.06, 0xc4bfb1, 'stone');
    l.sub(0, -0.88).plate(disc(0.09, near ? 14 : 6, 0, 1.3), 0.06, 0.085, 0xb0ab9c, 'stone', [], false);
    if (!near) return;
    for (const x of spread(-0.27, 0.27, 2)) l.box(x - 0.015, x + 0.015, 0.62, 1.3, -0.82, -0.805, 0xb0ab9c, 'stone');
    text(g, 'colonial', 0.23, 0.68, 1.16, -0.812, -0.812, INK);
    for (const s of [0, 0.05]) for (const [a, b, c, d] of [[-0.42 + s, 0.42 - s, 0.94 - s, 0.95 - s], [-0.42 + s, 0.42 - s, -0.64 + s, -0.63 + s]]) l.flat(rect(a, b, c, d), 0.403, 0x8d8878, 'stone');
  });
}

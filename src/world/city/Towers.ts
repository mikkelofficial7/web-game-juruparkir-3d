// Office towers, hotels and residences: a face of glass, ribs, floors or stone
// up to the real height, and the crown each is known by.

import { spread, type GlassLook, type P } from '../landmarks/Land';
import { shade, rgb } from '../MeshBatch';
import type { Site } from '../Site';
import { DARK, doorway, inset, middle, plant, plot, shrink, size, skew, STEEL, within, type Plot } from './Plot';

const FACE: Record<string, GlassLook> = {
  glass: { floor: 4.4, bay: 4.6, high: 0.93, wide: 0.97 },
  fins: { floor: 4.4, bay: 3.8, high: 0.9, wide: 0.94, fin: 0.55 },
  bands: { floor: 4, bay: 5, high: 0.52, wide: 1 },
  grid: { floor: 4.2, bay: 4.4, high: 0.76, wide: 0.78, fin: 0.7 },
  stone: { floor: 3.9, bay: 3.9, high: 0.58, wide: 0.52 },
};
/** Share of the height that belongs to the crown. */
const CROWN: Record<string, number> = { flat: 0.025, slant: 0.09, step: 0.11, spire: 0.16, sail: 0.12, pen: 0.17, frame: 0.05, dome: 0.1, pyramid: 0.12, blade: 0.14, letter: 0.09, twist: 0.13 };
const tone = (c: number, k: number): number => { const [r, g, b] = shade(rgb(c), k).map((v) => Math.min(255, Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255))); return (r << 16) | (g << 8) | b; };

export function tower(s: Site): void {
  const p = plot(s), { l, look, h } = p, whole = p.ring;
  // Some outlines on the map are those of the podium: the tower itself is slimmer.
  const [x0, x1, z0, z1] = p.core, wide = s.area > 3600 && h > 90 && look.style !== 'step';
  if (wide) { const [cx, cz, a, b] = [(x0 + x1) / 2, (z0 + z1) / 2, Math.min(25, (x1 - x0) / 2), Math.min(20, (z1 - z0) / 2)], c = Math.min(a, b) * 0.22; p.ring = [[cx - a + c, cz + b], [cx + a - c, cz + b], [cx + a, cz + b - c], [cx + a, cz - b + c], [cx + a - c, cz - b], [cx - a + c, cz - b], [cx - a, cz - b + c], [cx - a, cz + b - c]]; }
  const ring = p.ring;
  const wall = look.wall ?? 0xa9b6bc, trim = look.trim ?? 0xe6eaeb, glass = look.glass ?? 0x40627a;
  if (look.style === 'step') steps(p, wall, trim, glass);
  else {
    const top = look.top ?? 'flat', y1 = h * (1 - (CROWN[top] ?? 0.04)), face = FACE[look.style] ?? FACE.glass;
    const foot = Math.min(9, h * 0.12);
    if (wide) { l.prism(whole, 0, 15, wall, 'trim', 0xa9aba8); l.walls(whole, (w, n) => { w.curtain(n, 0.3, 14, { floor: 4.6, bay: 5, glass, high: 0.8, fin: 0.35, finCol: trim }); w.box(-0.2, n + 0.2, 14.2, 15.8, -0.3, 0.5, trim); }, 1.4); }
    // A tall lobby, then the shaft.
    l.prism(ring, 0, foot, DARK, 'trim', null);
    l.walls(ring, (w, n) => { w.curtain(n, 0.2, foot - 0.8, { floor: foot, bay: 5.2, glass: 0x5b7680, high: 0.96, fin: 0.35, finCol: trim }); w.box(-0.3, n + 0.3, foot - 0.9, foot, -0.2, 0.9, trim); }, 1.4);
    l.tower(ring, foot, y1, { ...face, glass, wall, finCol: trim });
    l.walls(ring, (w, n) => {
      if (look.style === 'bands') for (let y = foot; y < y1 - 1; y += (y1 - foot) / Math.max(1, Math.round((y1 - foot) / 4))) w.box(-0.1, n + 0.1, y - 0.25, y + 1.05, 0, 0.42, wall);
      if (look.style === 'grid') for (let y = foot; y < y1; y += 8.4) w.box(-0.1, n + 0.1, y - 0.3, y + 0.5, 0, 0.85, trim);
      // Corners, and a belt where the machinery floors are.
      for (const x of [0, n]) w.box(x - 0.35, x + 0.35, foot, y1, -0.35, 0.3, trim);
      for (const y of h > 120 ? [foot + (y1 - foot) * 0.36, foot + (y1 - foot) * 0.7] : []) w.box(0, n, y, y + 2, 0, 0.3, tone(wall, 0.72));
      w.box(-0.2, n + 0.2, y1 - 0.6, y1 + 0.9, -0.4, 0.5, trim);
    }, 2.4);
    crown(p, top, y1, h, trim, glass, face);
  }
  doorway(p, 'wisma', { half: 6, high: 4.6, flag: true });
  p.done();
}

function crown(p: Plot, top: string, y0: number, h: number, trim: number, glass: number, face: GlassLook): void {
  const { l, ring } = p, [cx, cz] = middle(ring), [w, d] = size(ring), up = h - y0, long = w >= d;
  const t = (x: number, z: number) => (long ? (x - cx) / w : (z - cz) / d) + 0.5, sheen = tone(glass, 1.7), wall = p.look.wall ?? STEEL;
  const lit = (r: P[], a: number, b: number) => { l.prism(r, a, b, wall, 'trim', 0x8e9294); l.walls(r, (q, n) => { q.curtain(n, a + 0.3, b - 0.3, { ...face, glass }); q.box(-0.2, n + 0.2, b - 0.4, b + 0.5, -0.4, 0.4, trim); }, 1.4); };
  switch (top) {
    case 'slant': skew(l, inset(ring, 0.5), y0, (x, z) => y0 + up * (0.12 + 0.88 * t(x, z)), sheen); break;
    case 'sail': case 'twist': skew(l, inset(ring, 0.5), y0, (x, z) => y0 + up * (0.1 + 0.9 * Math.sin((top === 'sail' ? t(x, z) : (t(x, z) + (z - cz) / d + 0.5) / 2) * Math.PI * 0.5) ** 1.5), sheen); break;
    case 'blade': {
      lit(shrink(ring, 0.8), y0, y0 + up * 0.45);
      // Two tall fins rising past each other.
      for (const e of [-1, 1]) { const g = l.sub(cx, cz, long ? 0 : Math.PI / 2), a = Math.max(w, d) / 2 - 0.6, b = Math.min(w, d) / 2 - 0.6; g.sub(0, e * b).plate([[-a, y0], [a, y0], [a, y0 + up * (e > 0 ? 1 : 0.55)], [-a, y0 + up * (e > 0 ? 0.55 : 1)]], -0.35, 0.35, sheen); }
      break;
    }
    case 'step': { lit(shrink(ring, 0.8), y0, y0 + up * 0.45); lit(shrink(ring, 0.58), y0 + up * 0.45, y0 + up * 0.8); l.prism(shrink(ring, 0.3), y0 + up * 0.8, h, trim); break; }
    case 'spire': { lit(shrink(ring, 0.72), y0, y0 + up * 0.35); l.tube([cx, y0 + up * 0.35, cz], [cx, h, cz], Math.min(w, d) * 0.06, trim, 0.15, 10); break; }
    case 'pen': {
      // Wisma 46: a blue wedge clasped by a white nib, drawn out to a needle.
      const a = Math.min(w, d) / 2;
      skew(l, shrink(ring, 0.82), y0, (x) => y0 + up * (0.18 + 0.34 * Math.abs((x - cx) / w)), sheen);
      l.lathe(cx, cz, [[a * 0.72, y0], [a * 0.62, y0 + up * 0.3], [a * 0.3, y0 + up * 0.62], [a * 0.09, y0 + up * 0.82], [0.12, h]], trim, { seg: 24, soft: true, sz: 0.5 });
      break;
    }
    case 'frame': {
      l.walls(ring, (q, n) => { for (const x of spread(0.3, n - 0.3, Math.max(2, Math.round(n / 4)))) q.box(x - 0.25, x + 0.25, y0, h, -0.4, 0.1, trim); q.box(-0.1, n + 0.1, h - 0.9, h, -0.5, 0.2, trim); }, 1.4);
      l.prism(shrink(ring, 0.6), y0, y0 + up * 0.6, wall); break;
    }
    case 'dome': { l.prism(shrink(ring, 0.8), y0, y0 + up * 0.3, wall); l.dome(cx, cz, y0 + up * 0.3, Math.min(w, d) * 0.36, sheen, up * 0.7); break; }
    case 'pyramid': { const r = shrink(ring, 0.86); l.prism(r, y0, y0 + up * 0.25, wall); const [a, b, e, f] = within(r); l.tier((a + b) / 2, (e + f) / 2, (b - a) / 2, (f - e) / 2, y0 + up * 0.25, 0.8, 0.8, h, sheen, 'trim'); break; }
    case 'letter': { lit(shrink(ring, 0.84), y0, y0 + up * 0.3); const a = Math.min(w, d) * 0.3; for (const e of [0, 1]) l.sub(cx, cz, (e * Math.PI) / 2).box(-a, a, y0 + up * 0.36, h, -a, a, 0x2f8a5a); break; }
    default: l.prism(inset(ring, Math.min(w, d) * 0.12), y0, h, wall); plant(l, shrink(ring, 0.8), h, 3);
  }
}

/** Intiland: slabs of offices stepping back and forth with open terraces between them. */
function steps({ l, ring, h }: Plot, wall: number, trim: number, glass: number): void {
  const [cx, cz] = middle(ring), n = 7;
  for (let i = 0; i < n; i++) {
    const k = [0.92, 1, 0.84, 0.96, 0.78, 0.88, 0.66][i], r = shrink(ring, k, [cx + (i % 2 ? 1.6 : -1.6), cz]), [a, b] = [(h * i) / n, (h * (i + 1)) / n - 1.1];
    l.tower(r, a, b, { floor: 3.8, bay: 4, high: 0.6, wide: 0.86, glass, wall });
    l.prism(inset(r, -1.7), b, b + 1.1, trim);
    l.walls(inset(r, -1.7), (w, q) => w.box(0, q, b + 1.1, b + 1.9, -0.15, 0, wall), 2);
  }
}

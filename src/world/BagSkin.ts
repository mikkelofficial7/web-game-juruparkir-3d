// The cloth of the two bags (see Bags.ts), painted on one sheet: charcoal canvas
// with metal zips, cream canvas with black ones, mesh and webbing. A second
// sheet holds the relief (red), how rough (green) and how metallic (blue).

import * as THREE from 'three';
import { make } from './Textures';

const SIZE = 1024;
/** x, y, width, height on the sheet, in pixels from its top left corner. */
export type Patch = readonly [number, number, number, number];
export const BAG = {
  packFront: [0, 0, 352, 516], packPocket: [364, 0, 320, 256], crossFront: [696, 0, 328, 276],
  packSide: [364, 288, 660, 120], crossSide: [364, 420, 660, 92],
  packBack: [0, 528, 352, 496], canvas: [364, 524, 200, 200], cream: [576, 524, 240, 200],
  strap: [364, 736, 660, 84], webbing: [364, 832, 660, 48], crossWebbing: [364, 892, 660, 60],
  metal: [828, 524, 90, 90], plastic: [930, 524, 90, 90],
} satisfies Record<string, Patch>;

type Ctx = CanvasRenderingContext2D;
const box = (c: Ctx, [x, y, w, h]: Patch, fill: string) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
const css = (h: number, r: number, m: number) => `rgb(${h},${r},${m})`;

/** Outline of the backpack's front as x (-1..1) and y (0 bottom..1 top): straight sides under an arch. */
export function archOutline(n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    const up = s > 0, e = up ? 0.78 : 0.34;
    out.push([Math.sign(c) * Math.abs(c) ** (up ? 0.78 : 0.3), up ? 0.52 + 0.48 * Math.abs(s) ** e : 0.52 - 0.52 * Math.abs(s) ** e]);
  }
  return out;
}

/** Colour and relief are painted side by side by the same strokes. */
function paint(col: Ctx, rel: Ctx, rnd: () => number): void {
  const both = (f: (c: Ctx, relief: boolean) => void) => { f(col, false); f(rel, true); };
  const CHAR = '#504f56', CREAM = '#cfc3ae', DARK = '#2b2a2d', WEB = '#3a3738';
  const cloth: Array<[Patch, string, 'twill' | 'mesh' | 'web', number]> = [
    [BAG.packFront, CHAR, 'twill', 1], [BAG.packPocket, CHAR, 'twill', 0.8], [BAG.packSide, CHAR, 'twill', 0.7], [BAG.canvas, CHAR, 'twill', 0.6],
    [BAG.crossFront, CREAM, 'twill', 0.55], [BAG.crossSide, CREAM, 'twill', 0.35], [BAG.cream, CREAM, 'twill', 0.55],
    [BAG.packBack, '#29282c', 'mesh', 0.3], [BAG.strap, CHAR, 'twill', 0.3], [BAG.webbing, WEB, 'web', 0], [BAG.crossWebbing, WEB, 'web', 0],
  ];
  box(col, [0, 0, SIZE, SIZE], '#444'); box(rel, [0, 0, SIZE, SIZE], css(128, 225, 0));
  for (const [p, c] of cloth) box(col, p, c);
  box(col, BAG.metal, '#8f8a82'); box(rel, BAG.metal, css(128, 95, 215));
  box(col, BAG.plastic, '#242325'); box(rel, BAG.plastic, css(128, 120, 0));

  /** Along a path: a dark sunken seam. */
  const seam = (path: (c: Ctx) => void, wide = 3) => both((c, r) => {
    c.save();
    c.lineCap = 'butt'; c.lineJoin = 'round';
    c.beginPath(); path(c);
    c.lineWidth = wide; c.strokeStyle = r ? css(70, 235, 0) : 'rgba(0,0,0,0.42)'; c.stroke();
    c.restore();
  });
  const stitch = (path: (c: Ctx) => void, thread: string) => both((c, r) => {
    c.save();
    c.beginPath(); path(c);
    c.setLineDash([]); c.lineWidth = 4; c.strokeStyle = r ? css(105, 230, 0) : 'rgba(0,0,0,0.13)'; c.stroke();
    c.setLineDash([6, 3.5]); c.lineWidth = 1.9; c.strokeStyle = r ? css(185, 200, 0) : thread; c.stroke();
    c.restore();
  });
  /** Tape, then teeth set across it. */
  const zip = (path: (c: Ctx) => void, tape: string, teeth: string, metal: number, w = 12) => both((c, r) => {
    c.save();
    c.lineCap = 'butt'; c.lineJoin = 'round';
    c.beginPath(); path(c);
    c.lineWidth = w + 4; c.strokeStyle = r ? css(60, 235, 0) : 'rgba(0,0,0,0.5)'; c.stroke();
    c.lineWidth = w; c.strokeStyle = r ? css(100, 225, 0) : tape; c.stroke();
    c.setLineDash([2.6, 2.2]); c.lineWidth = w * 0.52; c.strokeStyle = r ? css(215, 100, metal) : teeth; c.stroke();
    c.setLineDash([]); c.lineWidth = 1.2; c.strokeStyle = r ? css(110, 160, 0) : 'rgba(0,0,0,0.55)'; c.stroke();
    c.restore();
  });
  const label = (x: number, y: number, w: number, h: number, fill: string, thread: string) => {
    both((c, r) => {
      c.beginPath(); c.roundRect(x - 2, y - 1, w + 4, h + 5, 6); c.fillStyle = r ? css(80, 230, 0) : 'rgba(0,0,0,0.45)'; c.fill();
      c.beginPath(); c.roundRect(x, y, w, h, 4); c.fillStyle = r ? css(190, 150, 0) : fill; c.fill();
      c.setLineDash([3, 2]); c.lineWidth = 1.2; c.strokeStyle = r ? css(140, 170, 0) : thread;
      c.strokeRect(x + 4, y + 4, w - 8, h - 8); c.setLineDash([]);
    });
    for (let i = 0; i < 260; i++) { col.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,240,220'},${rnd() * 0.1})`; col.fillRect(x + rnd() * w, y + rnd() * h, 2, 2); }
  };
  const THREAD = '#6d6a70', CTHREAD = '#ece3d2';
  const row = (x0: number, x1: number, y: number) => (c: Ctx) => { c.moveTo(x0, y); c.lineTo(x1, y); };
  const round = (x: number, y: number, w: number, h: number, r: number) => (c: Ctx) => { c.roundRect(x, y, w, h, r); };

  // Backpack front: the main zip follows the arch down both sides.
  {
    const [x, y, w, h] = BAG.packFront;
    const o = archOutline(96);
    const arch = (k: number) => (c: Ctx) => {
      const run = o.map(([a, b]) => [x + w / 2 + a * (w / 2 - k), y + h - (0.5 + (b - 0.5) * (1 - (2 * k) / h)) * h] as const);
      const at = [...run.slice(12), ...run.slice(0, 12)].filter(([, v]) => v < y + h * 0.72).sort((p, q) => Math.atan2(p[1] - (y + h * 0.72), p[0] - x - w / 2) - Math.atan2(q[1] - (y + h * 0.72), q[0] - x - w / 2));
      at.forEach(([u, v], i) => (i ? c.lineTo(u, v) : c.moveTo(u, v)));
    };
    zip(arch(19), '#201f22', '#77716a', 170, 11);
    stitch(arch(32), THREAD);
    seam(row(x, x + w, y + h - 34)); stitch(row(x, x + w, y + h - 42), THREAD);
  }
  // Its pocket: a zip under a flap of cloth, and a leather patch.
  {
    const [x, y, w, h] = BAG.packPocket;
    zip(row(x + 16, x + w - 16, y + 58), '#201f22', '#8a837a', 190, 12);
    stitch(row(x + 10, x + w - 10, y + 44), THREAD); stitch(row(x + 10, x + w - 10, y + 72), THREAD);
    stitch(round(x + 9, y + 9, w - 18, h - 18, 24), THREAD);
    label(x + w - 82, y + h - 66, 50, 38, '#8d7c68', '#c2b39c');
  }
  {
    const [x, y, w, h] = BAG.packSide;
    for (const v of [12, h - 12]) seam(row(x, x + w, y + v), 5);
    for (const v of [21, h - 21]) stitch(row(x, x + w, y + v), THREAD);
  }
  // Crossbody front: one zip across, a rubber label.
  {
    const [x, y, w, h] = BAG.crossFront;
    zip(row(x + 18, x + w - 26, y + 88), '#262527', '#4a484a', 40, 13);
    stitch(row(x + 6, x + w - 6, y + 73), CTHREAD); stitch(row(x + 6, x + w - 6, y + 103), CTHREAD);
    stitch(round(x + 8, y + 8, w - 16, h - 16, 34), CTHREAD);
    label(x + w - 88, y + h - 58, 60, 27, '#353235', '#59555a');
  }
  {
    const [x, y, w, h] = BAG.crossSide;
    zip(row(x, x + w, y + h / 2), '#262527', '#4a484a', 40, 14);
    for (const v of [h / 2 - 15, h / 2 + 15, 8, h - 8]) stitch(row(x, x + w, y + v), CTHREAD);
  }
  {
    const [x, y, w, h] = BAG.packBack;
    stitch(round(x + 16, y + 16, w - 32, h - 32, 50), THREAD);
    seam((c) => { c.moveTo(x + w / 2, y + 60); c.lineTo(x + w / 2, y + h - 40); }, 10);
  }
  {
    const [x, y, w, h] = BAG.strap;
    for (const v of [4, h - 4]) seam(row(x, x + w, y + v), 7);
    for (const v of [13, h - 13]) stitch(row(x, x + w, y + v), THREAD);
  }

  // Weave, creases and wear, worked out for every point of the cloth.
  const cells = 64, grid = Array.from({ length: cells * cells }, () => rnd());
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    const g = (p: number, q: number) => grid[(q & 63) * 64 + (p & 63)];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
  const ci = col.getImageData(0, 0, SIZE, SIZE), ri = rel.getImageData(0, 0, SIZE, SIZE), C = ci.data, R = ri.data;
  for (const [[x0, y0, w, h], base, kind, creased] of cloth) {
    const light = base === CREAM;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const i = (y * SIZE + x) * 4;
      const bare = R[i] === 128; // no seam, zip or label here
      let weave: number;
      if (kind === 'twill') weave = Math.sin((x + y * 0.62) * 1.35) * 0.55 + Math.sin(y * 1.9 + Math.sin(x * 1.3)) * 0.25;
      else if (kind === 'mesh') weave = Math.sin(x * 1.05) * Math.sin(y * 1.05 + (Math.floor((x * 1.05) / Math.PI) & 1) * 1.57) > 0.25 ? -1 : 0.5;
      else weave = Math.sin(y * 0.95) * 0.7 + Math.sin(x * 1.5 + (Math.floor(y / 3.3) & 1) * Math.PI) * 0.5;
      weave += (rnd() - 0.5) * 0.7;
      // Creases: thin ridges where two slow waves of noise meet, slanting across the cloth.
      const px = (x - y0 * 0.7) * 0.016, py = (y + x * 0.45) * 0.0085;
      const n = noise(px + noise(py * 2, px) * 1.3, py * 1.6 + 7);
      const crease = creased * (1 - Math.min(1, Math.abs(n - 0.5) * 3.2)) * noise(x * 0.011 + 20, y * 0.011);
      const swell = creased * (noise(x * 0.014 + 40, y * 0.012 + 9) - 0.5);
      const worn = noise(x * 0.03 + 11, y * 0.03 + 33) - 0.5 + (noise(x * 0.11, y * 0.11) - 0.5) * 0.5;
      const k = 1 + weave * (light ? 0.04 : 0.13) * (bare ? 1 : 0.35) + (crease - 0.2 * creased) * (light ? 0.05 : 0.1) + swell * (light ? 0.1 : 0.22) + worn * (light ? 0.07 : 0.17);
      C[i] *= k; C[i + 1] *= k; C[i + 2] *= k * (1 - Math.max(0, worn) * 0.05);
      R[i] += weave * (bare ? 13 : 5) + crease * 46 + swell * 50;
      if (bare) R[i + 1] += worn * 30 - 6;
    }
  }
  col.putImageData(ci, 0, 0);
  rel.putImageData(ri, 0, 0);
}

export function bagMaterial(): THREE.MeshStandardMaterial {
  let relief!: HTMLCanvasElement;
  const map = make(SIZE, SIZE, 611, (c, w, h, rnd) => {
    relief = document.createElement('canvas');
    relief.width = w;
    relief.height = h;
    paint(c, relief.getContext('2d', { willReadFrequently: true })!, rnd);
  }, { repeat: false });
  const maps = make(SIZE, SIZE, 1, (c) => c.drawImage(relief, 0, 0), { repeat: false, srgb: false });
  return new THREE.MeshStandardMaterial({ map, bumpMap: maps, bumpScale: 2.2, roughnessMap: maps, metalnessMap: maps, roughness: 1, metalness: 1 });
}

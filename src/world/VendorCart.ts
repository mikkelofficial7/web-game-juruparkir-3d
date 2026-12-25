// Street vendors' carts (gerobak), one design per trade, built from boxes, tubes
// and balls like everything else. Geometry is made once per trade and shared.
//
// Cart frame: origin at the centre on the ground, +z ahead (away from the
// vendor), handles at the back where the vendor holds them.

import * as THREE from 'three';
import { CART } from '../game/PedestrianManager';
import { VENDOR_TYPES, type CartLoad, type VendorType } from '../game/VendorTypes';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';
import { skin } from './VehicleSkin';

type V3 = [number, number, number];

const COLS = 2;
const ROWS = Math.ceil(VENDOR_TYPES.length / COLS);
const CELL_W = 512;
const CELL_H = 128;

interface Shared {
  signs: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  glow: THREE.MeshStandardMaterial;
  paint: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  alu: THREE.MeshStandardMaterial;
}
let shared: Shared | null = null;
const parts = new Map<string, CartParts>();

/** Lettering for every trade, painted once into one texture. */
function signAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = CELL_W * COLS;
  c.height = CELL_H * ROWS;
  const g = c.getContext('2d')!;
  // Painted by hand, as on real gerobak: shadowed lettering, a line with the
  // seller's name and a boast, little stars in the corners, a double border.
  const names = ['Mas Joko', 'Pak Darto', 'Cak Mat', 'Bang Udin', 'Mas Ipul', 'Pak Kumis', 'Kang Asep', 'Mas Bejo'];
  const boasts = ['Rasa Mantap', 'Asli Enak', 'Spesial', 'Langganan', 'Murah Meriah', 'Halal'];
  const star = (cx: number, cy: number, r: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.45 : r;
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.fill();
  };
  VENDOR_TYPES.forEach((t, i) => {
    const x = (i % COLS) * CELL_W;
    const y = Math.floor(i / COLS) * CELL_H;
    g.fillStyle = t.signColor;
    g.fillRect(x, y, CELL_W, CELL_H);
    g.strokeStyle = t.signInk;
    g.lineWidth = 5;
    g.strokeRect(x + 7, y + 7, CELL_W - 14, CELL_H - 14);
    g.lineWidth = 2;
    g.strokeRect(x + 15, y + 15, CELL_W - 30, CELL_H - 30);
    star(x + 34, y + 36, 11, t.signInk);
    star(x + CELL_W - 34, y + 36, 11, t.signInk);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 62;
    g.font = `italic 900 ${size}px "Arial Black", Arial, sans-serif`;
    while (g.measureText(t.sign).width > CELL_W - 110 && size > 20) g.font = `italic 900 ${(size -= 2)}px "Arial Black", Arial, sans-serif`;
    // Brush-painted look: a dark drop shadow, then the letters.
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillText(t.sign, x + CELL_W / 2 + 3, y + CELL_H * 0.42 + 3);
    g.fillStyle = t.signInk;
    g.fillText(t.sign, x + CELL_W / 2, y + CELL_H * 0.42);
    if (t.sign) {
      g.font = `bold 20px Arial, sans-serif`;
      g.fillText(`${boasts[i % boasts.length]} • ${names[(i * 3) % names.length]}`, x + CELL_W / 2, y + CELL_H * 0.8, CELL_W - 60);
    }
    // Sun and rain: a little faded and scuffed.
    for (let k = 0; k < 60; k++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
      g.fillRect(x + Math.random() * CELL_W, y + Math.random() * CELL_H, 2 + Math.random() * 8, 1 + Math.random() * 3);
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function materials(): Shared {
  if (!shared) {
    shared = {
      signs: new THREE.MeshStandardMaterial({ map: signAtlas(), roughness: 0.55 }),
      glass: new THREE.MeshStandardMaterial({ color: 0xe8f4f4, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }),
      glow: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xff5a1a, emissiveIntensity: 0.9, roughness: 0.9 }),
      paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      // Painted plank cabinets, and aluminium sheet with checker plate.
      wood: skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'wood', 0.8),
      alu: skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55 }), 'alu', 0.7),
    };
  }
  return shared;
}

function signUV(t: VendorType): number[] {
  const i = VENDOR_TYPES.indexOf(t);
  const u0 = (i % COLS) / COLS;
  const v1 = 1 - Math.floor(i / COLS) / ROWS;
  const du = 1 / COLS - 0.002;
  const dv = 1 / ROWS - 0.002;
  return [u0 + 0.001, v1 - dv, u0 + du, v1 - dv, u0 + du, v1 - 0.001, u0 + 0.001, v1 - 0.001];
}

interface CartParts {
  body: THREE.BufferGeometry;
  panel: THREE.BufferGeometry | null;
  alu: THREE.BufferGeometry | null;
  glass: THREE.BufferGeometry | null;
  signs: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  wheel: THREE.BufferGeometry;
  wheels: Array<{ x: number; y: number; z: number }>;
  radius: number;
}

const WHITE = rgb(0xf2f2ee);
const STEEL = rgb(0xb9bec4);
const DARK = rgb(0x1d1f22);
const WOOD = rgb(0x8a5a32);

/** Builds one trade's cart. */
function build(t: VendorType): CartParts {
  const b = new MeshBatch();
  const pn = new MeshBatch(); // painted wooden boards
  const al = new MeshBatch(); // aluminium sheet
  const g = new MeshBatch();
  const s = new MeshBatch();
  const fire = new MeshBatch();
  const body = rgb(t.body);
  const trim = rgb(t.trim);
  const L = CART.hl; // half length
  const W = CART.hw - 0.04; // half width of the cabinet
  let top = 0.95; // height of the working surface
  let radius = 0.3;
  let wheelZ = 0.32;
  let wheelX = W + 0.07;

  const handles = (y0: number) => {
    for (const x of [-W + 0.06, W - 0.06]) {
      b.tube([x, y0, -L + 0.1], [x, y0 + 0.08, -L - 0.12], 0.02, 0.02, 7, STEEL);
      b.tube([x, y0 + 0.08, -L - 0.12], [x, y0 + 0.09, -L - 0.2], 0.026, 0.026, 7, DARK); // rubber grips
      b.tube([x, y0 - 0.02, -L + 0.14], [x, 0.07, -L + 0.18], 0.018, 0.018, 6, STEEL); // rear legs, lifted while pushed
    }
  };
  const cabinet = (y0: number, y1: number, z0 = -L, z1 = L, col = body) => {
    const zc = (z0 + z1) / 2, zl = z1 - z0, h = y1 - y0;
    pn.box(0, (y0 + y1) / 2, zc, W * 2, h, zl, col, 0, { bottom: true });
    // Aluminium counter top, kick plate round the foot, angle strips on the corners.
    al.box(0, y1 + 0.012, zc, W * 2 + 0.03, 0.024, zl + 0.03, STEEL);
    al.box(0, y0 + 0.07, zc, W * 2 + 0.014, 0.14, zl + 0.014, STEEL);
    for (const x of [-W, W]) for (const z of [z0, z1]) al.box(x, (y0 + y1) / 2, z, 0.035, h, 0.035, STEEL);
    b.box(0, y1 - 0.03, zc, W * 2 + 0.012, 0.035, zl + 0.012, trim); // painted band under the counter
    // Doors on the vendor's side, with little hasps.
    for (const x of [-W / 2, W / 2]) {
      pn.box(x, (y0 + y1) / 2 + 0.03, z0 - 0.006, W * 0.86, h * 0.6, 0.012, shade(col, 0.86));
      b.box(x + (x > 0 ? -1 : 1) * W * 0.36, (y0 + y1) / 2 + 0.03, z0 - 0.015, 0.03, 0.05, 0.012, STEEL);
    }
  };
  /** Under the cabinet: the green 3 kg LPG "melon" tank and a bucket for washing up. */
  const underneath = (y0: number) => {
    const gz = -0.22;
    b.tube([0, 0.1, gz], [0, 0.36, gz], 0.13, 0.13, 12, rgb(0x3f9b3a), true);
    b.ball(0, 0.36, gz, 0.13, 0.07, 0.13, rgb(0x3f9b3a), 12, 4, 0, Math.PI / 2);
    b.tube([0, 0.42, gz], [0, 0.47, gz], 0.03, 0.03, 8, rgb(0xd9d9d0), true);
    b.tube([0, 0.47, gz], [0.1, Math.min(y0, 0.5) - 0.02, gz + 0.1], 0.008, 0.008, 4, rgb(0xe07a1f)); // hose up to the burner
    b.tube([0, 0.03, gz], [0, 0.1, gz], 0.12, 0.12, 12, rgb(0x2f7a2c), true); // foot ring
    b.tube([0, 0.02, 0.36], [0, 0.26, 0.36], 0.12, 0.15, 12, rgb(0x2a63b8), true);
    b.tube([-0.14, 0.26, 0.36], [0.14, 0.26, 0.36], 0.004, 0.004, 3, DARK);
  };
  const glassCase = (y0: number, h: number, z0: number, z1: number) => {
    const zc = (z0 + z1) / 2;
    g.box(0, y0 + h / 2, zc, W * 2 - 0.04, h, z1 - z0, WHITE);
    for (const x of [-W + 0.02, W - 0.02]) for (const z of [z0, z1]) b.box(x, y0 + h / 2, z, 0.03, h, 0.03, STEEL);
    b.box(0, y0 + h + 0.015, zc, W * 2, 0.03, z1 - z0 + 0.03, trim);
  };
  const roof = (y0: number, y1: number, col: RGB) => {
    for (const x of [-W + 0.02, W - 0.02]) for (const z of [-L + 0.04, L - 0.04]) b.tube([x, y0, z], [x, y1, z], 0.014, 0.014, 6, STEEL);
    b.box(0, y1 + 0.02, 0, W * 2 + 0.22, 0.035, L * 2 + 0.3, col, 0, { bottom: true });
    // Scalloped valance.
    for (let z = -L - 0.1; z < L + 0.15; z += 0.2) for (const x of [-W - 0.11, W + 0.11]) b.box(x, y1 - 0.03, z + 0.1, 0.012, 0.09, 0.17, shade(col, (Math.round(z * 5) & 1) ? 1 : 0.8));
  };
  const signs = (y: number, w: number) => {
    if (!t.sign) return;
    const h = w / 4;
    const uv = signUV(t);
    const x = W + 0.006;
    s.quad([x, y - h / 2, w / 2], [x, y - h / 2, -w / 2], [x, y + h / 2, -w / 2], [x, y + h / 2, w / 2], [1, 1, 1], uv);
    s.quad([-x, y - h / 2, -w / 2], [-x, y - h / 2, w / 2], [-x, y + h / 2, w / 2], [-x, y + h / 2, -w / 2], [1, 1, 1], uv);
    const fw = Math.min(W * 1.8, 0.72);
    s.quad([-fw / 2, y - fw / 8, L + 0.006], [fw / 2, y - fw / 8, L + 0.006], [fw / 2, y + fw / 8, L + 0.006], [-fw / 2, y + fw / 8, L + 0.006], [1, 1, 1], uv);
  };

  switch (t.cart) {
    case 'case':
    case 'stove': {
      cabinet(0.5, top);
      handles(0.9);
      signs(0.72, 1.3);
      if (t.cart === 'stove' || !['bread', 'fruit', 'ice'].includes(t.load)) underneath(0.5);
      const caseZ0 = t.cart === 'stove' ? 0.0 : -L + 0.08;
      const tall = t.load === 'bread' ? 0.75 : 0.42;
      glassCase(top + 0.024, tall, caseZ0, L - 0.06);
      load(b, g, fire, t.load, top + 0.03, caseZ0, L - 0.06, W, true);
      if (t.cart === 'stove') stove(b, fire, t.load, top, -L + 0.1, caseZ0 - 0.04, W);
      if (t.roof !== undefined) roof(top + tall + 0.05, 1.98, rgb(t.roof));
      break;
    }
    case 'tray': {
      top = 0.78;
      pn.box(0, top - 0.04, 0, W * 2 + 0.08, 0.06, L * 2, body, 0, { bottom: true });
      al.box(0, top - 0.005, 0, W * 2 + 0.04, 0.012, L * 2 - 0.04, STEEL); // tin-lined tray
      for (const x of [-W - 0.02, W + 0.02]) pn.box(x, top + 0.06, 0, 0.03, 0.14, L * 2, trim);
      for (const z of [-L + 0.02, L - 0.02]) pn.box(0, top + 0.06, z, W * 2 + 0.08, 0.14, 0.03, trim);
      b.box(0, 0.45, 0, 0.06, 0.06, L * 1.6, STEEL); // chassis
      handles(top - 0.05);
      signs(top - 0.17, 0.9);
      load(b, g, fire, t.load, top + 0.01, -L + 0.08, L - 0.08, W, false);
      if (t.roof !== undefined) roof(top + 0.15, 1.95, rgb(t.roof));
      break;
    }
    case 'rack': {
      top = 0.6;
      b.box(0, top, 0, W * 2 + 0.06, 0.04, L * 2, body, 0, { bottom: true });
      for (const x of [-W, W]) for (const z of [-L + 0.05, 0, L - 0.05]) b.tube([x, top, z], [x, top + 0.62, z], 0.015, 0.015, 6, rgb(t.trim));
      for (const x of [-W, W]) for (const y of [top + 0.3, top + 0.62]) b.tube([x, y, -L + 0.05], [x, y, L - 0.05], 0.014, 0.014, 6, rgb(t.trim));
      b.tube([0, top - 0.04, -L + 0.1], [0, top - 0.04, L - 0.1], 0.03, 0.03, 7, STEEL);
      handles(top + 0.25);
      signs(top + 0.48, 0.8);
      load(b, g, fire, t.load, top + 0.02, -L + 0.06, L - 0.06, W, false);
      break;
    }
    case 'freezer': {
      top = 0.98;
      b.box(0, 0.74, 0.05, W * 2, 0.48, L * 1.75, body, 0, { bottom: true });
      b.box(0, top + 0.02, 0.05, W * 2 + 0.02, 0.05, L * 1.75 + 0.02, trim);
      b.box(0, 0.6, 0.05, W * 2 + 0.01, 0.07, L * 1.75 + 0.01, trim);
      handles(0.92);
      signs(0.76, 1.05);
      // Parasol.
      b.tube([0, top, -L + 0.2], [0, 2.05, -L + 0.2], 0.016, 0.016, 6, STEEL);
      const segs = 8;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
        const c = i % 2 ? rgb(t.roof ?? 0xe8452c) : WHITE;
        const P = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, -L + 0.2 + Math.cos(a) * r];
        b.triangle(P(0, 0, 2.15), P(a0, 0.85, 1.9), P(a1, 0.85, 1.9), c);
        b.triangle(P(0, 0, 2.15), P(a1, 0.85, 1.9), P(a0, 0.85, 1.9), c);
      }
      load(b, g, fire, t.load, top + 0.05, -L + 0.1, L - 0.1, W, false);
      break;
    }
    case 'jars': {
      top = 0.88;
      cabinet(0.46, top);
      handles(0.86);
      signs(0.67, 1.2);
      load(b, g, fire, t.load, top + 0.03, -L + 0.08, L - 0.08, W, false);
      if (t.roof !== undefined) roof(top + 0.05, 1.95, rgb(t.roof));
      break;
    }
    case 'toys': {
      top = 0.72;
      pn.box(0, top, 0, W * 2, 0.06, L * 2, body, 0, { bottom: true });
      pn.box(0, top - 0.2, 0, W * 2 - 0.05, 0.34, L * 1.9, shade(body, 0.85), 0, { bottom: true });
      handles(top + 0.12);
      signs(top - 0.2, 0.8);
      for (const x of [-W + 0.05, W - 0.05]) for (const z of [-L + 0.1, L - 0.1]) b.tube([x, top, z], [x, 2.05, z], 0.016, 0.016, 6, rgb(t.trim));
      for (const y of [1.45, 2.05]) for (const x of [-W + 0.05, W - 0.05]) b.tube([x, y, -L + 0.1], [x, y, L - 0.1], 0.014, 0.014, 6, rgb(t.trim));
      load(b, g, fire, t.load, top + 0.04, -L + 0.1, L - 0.1, W, false);
      break;
    }
    case 'junk': {
      top = 0.62;
      pn.box(0, top, 0.05, W * 2 + 0.12, 0.06, L * 2.1, WOOD, 0, { bottom: true });
      for (const x of [-W - 0.04, W + 0.04]) for (const y of [0.15, 0.3, 0.45]) pn.box(x, top + y, 0.05, 0.03, 0.09, L * 2.1, shade(WOOD, 0.8 + y * 0.3));
      for (const x of [-W - 0.04, W + 0.04]) for (const z of [-L, 0, L + 0.1]) pn.box(x, top + 0.27, z, 0.06, 0.56, 0.05, shade(WOOD, 0.7));
      for (const x of [-W + 0.02, W - 0.02]) b.tube([x, top + 0.02, -L], [x, top + 0.3, -L - 0.32], 0.025, 0.025, 7, WOOD);
      for (const x of [-W + 0.02, W - 0.02]) b.tube([x, top, -L + 0.1], [x, 0.07, -L + 0.15], 0.022, 0.022, 6, WOOD);
      wheelX = W + 0.12;
      wheelZ = 0.25;
      radius = 0.33;
      load(b, g, fire, t.load, top + 0.04, -L + 0.05, L + 0.1, W, false);
      break;
    }
    case 'cobbler': {
      top = 0.68;
      pn.box(0, 0.5, 0.1, 0.56, 0.36, 0.7, WOOD, 0, { bottom: true });
      pn.box(0, top + 0.02, 0.1, 0.6, 0.04, 0.74, shade(WOOD, 0.7));
      for (const y of [0.42, 0.56]) b.box(0.282, y, 0.1, 0.01, 0.1, 0.6, shade(WOOD, 0.85)); // drawers
      b.tube([-0.2, 0.62, -0.25], [-0.2, 0.92, -L - 0.12], 0.02, 0.02, 7, WOOD);
      b.tube([0.2, 0.62, -0.25], [0.2, 0.92, -L - 0.12], 0.02, 0.02, 7, WOOD);
      b.tube([-0.2, 0.92, -L - 0.12], [0.2, 0.92, -L - 0.12], 0.024, 0.024, 7, DARK);
      if (t.sign) {
        const uv = signUV(t);
        s.quad([0.283, 0.58, 0.4], [0.283, 0.58, -0.2], [0.283, 0.73, -0.2], [0.283, 0.73, 0.4], [1, 1, 1], uv);
        s.quad([-0.283, 0.58, -0.2], [-0.283, 0.58, 0.4], [-0.283, 0.73, 0.4], [-0.283, 0.73, -0.2], [1, 1, 1], uv);
      }
      radius = 0.2;
      wheelX = 0.33;
      wheelZ = 0.25;
      load(b, g, fire, t.load, top + 0.04, -0.2, 0.42, 0.28, false);
      break;
    }
  }
  // Axle and fork.
  b.tube([-wheelX, radius, wheelZ], [wheelX, radius, wheelZ], 0.016, 0.016, 6, STEEL);
  for (const x of [-wheelX + 0.03, wheelX - 0.03]) b.tube([x, radius, wheelZ], [x * 0.9, Math.max(radius + 0.2, 0.5), wheelZ], 0.014, 0.014, 6, STEEL);

  // A bicycle-type wheel, as gerobak have: dusty grey tyre with a paler
  // sidewall, a bright chrome rim, crossed spokes, and a hub painted in the
  // cart's colour.
  const wheel = new MeshBatch();
  const n = 20;
  const TYRE = rgb(0x3a3835);
  const WALL = rgb(0x5a5752);
  const CHROME = rgb(0xe2e6ea);
  const ring = (r: number, w: number, x: number, col: RGB, sides: number) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      wheel.tube([x, Math.cos(a0) * r, Math.sin(a0) * r], [x, Math.cos(a1) * r, Math.sin(a1) * r], w, w, sides, col);
    }
  };
  ring(radius - 0.005, 0.028, 0, TYRE, 7); // tread
  for (const x of [-0.012, 0.012]) ring(radius - 0.03, 0.012, x, WALL, 5); // sidewalls
  ring(radius - 0.048, 0.013, 0, CHROME, 5); // rim
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 2 ? 0.12 : -0.12);
    const hx = i % 2 ? 0.03 : -0.03; // laced from both hub flanges
    wheel.tube([hx, Math.cos(a) * 0.04, Math.sin(a) * 0.04], [0, Math.cos(a + (i % 2 ? 0.3 : -0.3)) * (radius - 0.05), Math.sin(a + (i % 2 ? 0.3 : -0.3)) * (radius - 0.05)], 0.004, 0.004, 3, CHROME);
  }
  wheel.tube([-0.045, 0, 0], [0.045, 0, 0], 0.03, 0.03, 10, trim, true); // painted hub
  for (const x of [-0.036, 0.036]) wheel.tube([x - 0.004, 0, 0], [x + 0.004, 0, 0], 0.045, 0.045, 10, CHROME, true); // flanges
  wheel.tube([-0.06, 0, 0], [0.06, 0, 0], 0.012, 0.012, 6, STEEL, true); // axle nut

  return {
    body: b.build(),
    panel: pn.empty ? null : pn.build(),
    alu: al.empty ? null : al.build(),
    glass: g.empty ? null : g.build(),
    signs: s.empty ? null : s.build(),
    glow: fire.empty ? null : fire.build(),
    wheel: wheel.build(),
    wheels: [{ x: -wheelX, y: radius, z: wheelZ }, { x: wheelX, y: radius, z: wheelZ }],
    radius,
  };
}

/** Cooking end of a cart: burner and pan, or a charcoal grill. */
function stove(b: MeshBatch, fire: MeshBatch, load: CartLoad, top: number, z0: number, z1: number, W: number): void {
  const zc = (z0 + z1) / 2;
  if (load === 'satay') {
    b.box(0, top + 0.07, zc, W * 1.6, 0.14, z1 - z0, rgb(0x3a3b3d));
    fire.box(0, top + 0.145, zc, W * 1.45, 0.012, z1 - z0 - 0.06, rgb(0xff7a2a));
    for (let i = 0; i < 9; i++) {
      const z = z0 + 0.06 + ((z1 - z0 - 0.12) * i) / 8;
      b.tube([-W * 0.85, top + 0.17, z], [W * 0.85, top + 0.17, z], 0.004, 0.004, 3, rgb(0xd9c08a));
      for (const x of [-0.12, -0.05, 0.02, 0.09]) b.ball(x, top + 0.175, z, 0.022, 0.017, 0.017, rgb(0x7a3a17), 6, 4);
    }
    b.box(0, top + 0.5, z0 - 0.03, 0.02, 0.02, 0.02, rgb(0x3a3b3d)); // fan hook
    return;
  }
  if (load === 'corn') {
    b.tube([0, top, zc], [0, top + 0.32, zc], 0.2, 0.2, 14, STEEL, true);
    b.ball(0, top + 0.32, zc, 0.205, 0.05, 0.205, STEEL, 14, 4, 0, Math.PI / 2);
    fire.tube([0, top - 0.04, zc], [0, top - 0.005, zc], 0.17, 0.17, 12, rgb(0x2a6aff), true);
    return;
  }
  // Burner with a pan.
  b.tube([0, top, zc], [0, top + 0.1, zc], 0.17, 0.15, 12, rgb(0x2b2d31), true);
  fire.tube([0, top + 0.1, zc], [0, top + 0.105, zc], 0.11, 0.11, 10, rgb(0x2a6aff), true);
  const flat = load === 'pancake' || load === 'eggroll';
  if (flat) {
    b.tube([0, top + 0.12, zc], [0, top + 0.15, zc], 0.21, 0.21, 16, rgb(0x2a2a2a), true);
    if (load === 'pancake') b.tube([0, top + 0.15, zc], [0, top + 0.17, zc], 0.17, 0.17, 14, rgb(0xd99a3a), true);
    else for (const x of [-0.08, 0, 0.08]) b.tube([x, top + 0.16, zc - 0.1], [x, top + 0.16, zc + 0.1], 0.018, 0.018, 6, rgb(0xf2c84a), true);
  } else {
    b.ball(0, top + 0.27, zc, 0.24, 0.14, 0.24, rgb(0x1f2022), 16, 6, Math.PI / 2, Math.PI);
    b.tube([0.24, top + 0.25, zc], [0.4, top + 0.27, zc], 0.012, 0.012, 5, rgb(0x5a3a1f)); // handle
    const fill = load === 'rice' ? rgb(0xe8c27a) : load === 'tofu' ? rgb(0xd9a03a) : rgb(0xc98a2a);
    for (let i = 0; i < 7; i++) b.ball(Math.sin(i * 2.4) * 0.11, top + 0.2, zc + Math.cos(i * 2.4) * 0.11, 0.045, 0.035, 0.045, fill, 7, 5);
  }
}

/** What is on display. y is the surface, z0..z1 the usable length. */
function load(b: MeshBatch, g: MeshBatch, fire: MeshBatch, kind: CartLoad, y: number, z0: number, z1: number, W: number, cased: boolean): void {
  const zc = (z0 + z1) / 2;
  const len = z1 - z0;
  const pile = (n: number, col: RGB | RGB[], r: number, flat = 0.75, spread = 0.8) => {
    for (let i = 0; i < n; i++) {
      const c: RGB = Array.isArray(col[0]) ? (col as RGB[])[i % col.length] : (col as RGB);
      const a = i * 2.39996;
      const k = Math.sqrt((i + 0.5) / n);
      const x = Math.cos(a) * k * W * spread;
      const z = zc + Math.sin(a) * k * len * 0.45 * spread;
      b.ball(x, y + r * flat + (1 - k) * r * 1.6, z, r, r * flat, r, c, 8, 5);
    }
  };
  const bowls = (x: number, z: number, n: number, col = WHITE) => {
    for (let i = 0; i < n; i++) b.ball(x, y + 0.05 + i * 0.035, z, 0.075, 0.05, 0.075, col, 10, 4, Math.PI / 2, Math.PI);
  };
  const pot = (x: number, z: number, r: number, h: number) => {
    b.tube([x, y, z], [x, y + h, z], r, r, 14, STEEL, true);
    b.ball(x, y + h, z, r * 1.02, r * 0.25, r * 1.02, STEEL, 14, 4, 0, Math.PI / 2);
    b.ball(x, y + h + r * 0.27, z, 0.02, 0.02, 0.02, DARK, 6, 4);
  };
  const bottle = (x: number, z: number, col: RGB, h = 0.16) => {
    b.tube([x, y, z], [x, y + h, z], 0.03, 0.03, 8, col, true);
    b.tube([x, y + h, z], [x, y + h + 0.04, z], 0.012, 0.012, 6, DARK, true);
  };
  switch (kind) {
    case 'bowls':
      pot(W * 0.42, z1 - 0.2, 0.16, 0.3);
      bowls(-W * 0.45, zc, 6);
      bottle(-W * 0.1, z0 + 0.12, rgb(0xb0161c));
      bottle(0.04, z0 + 0.12, rgb(0x4a2a12));
      pile(9, rgb(0xb59a7a), 0.025, 1, 0.3);
      break;
    case 'pot':
      for (let i = 0; i < 3; i++) b.tube([W * 0.35, y + i * 0.11, z1 - 0.22], [W * 0.35, y + i * 0.11 + 0.1, z1 - 0.22], 0.16, 0.16, 14, STEEL, true); // steamer tiers
      bowls(-W * 0.45, zc, 5);
      bottle(-W * 0.05, z0 + 0.12, rgb(0x6a3a12));
      break;
    case 'noodles':
      pot(W * 0.42, z1 - 0.2, 0.15, 0.28);
      for (let i = 0; i < 6; i++) b.ball(-W * 0.4 + (i % 3) * 0.12, y + 0.03, zc - 0.15 + Math.floor(i / 3) * 0.16, 0.055, 0.03, 0.06, rgb(0xe8c84a), 8, 4);
      bowls(-W * 0.1, z0 + 0.12, 4, rgb(0xf0e6d0));
      break;
    case 'fried':
      b.box(0, y + 0.01, zc, W * 1.6, 0.02, len * 0.9, STEEL);
      pile(22, [rgb(0xc98a2a), rgb(0xb06a1f), rgb(0xd9a64a)], 0.05, 0.45, 0.85);
      break;
    case 'satay':
      for (let i = 0; i < 4; i++) bowls(-W * 0.5 + i * 0.2, zc, 2, rgb(0xe8e2d0));
      b.box(W * 0.3, y + 0.05, zc, 0.22, 0.1, 0.3, rgb(0x6a4a2a)); // peanut sauce tub
      break;
    case 'rice':
      b.box(0, y + 0.01, zc, W * 1.6, 0.02, len * 0.8, STEEL);
      pile(6, rgb(0xf2c230), 0.03, 1, 0.5); // eggs
      bowls(W * 0.45, zc, 3);
      break;
    case 'bread':
      for (const sy of [0, 0.25, 0.5]) for (let i = 0; i < 4; i++) {
        b.box(0, y + sy, zc, W * 1.8, 0.012, len * 0.95, STEEL);
        b.ball(-W * 0.5 + (i % 2) * W, y + sy + 0.055, zc - len * 0.25 + (i >> 1) * len * 0.5, 0.11, 0.05, 0.09, i % 2 ? rgb(0xc98a3a) : rgb(0xe0b060), 9, 5);
      }
      break;
    case 'tofu':
      if (cased) pile(16, rgb(0xd9a03a), 0.035, 1, 0.75);
      else {
        for (let i = 0; i < 8; i++) {
          const x = -W * 0.6 + (i % 4) * W * 0.4, z = zc - len * 0.25 + Math.floor(i / 4) * len * 0.5;
          b.box(x, y + 0.04, z, 0.14, 0.06, 0.2, rgb(0x2f6aa8)); // tray
          b.box(x, y + 0.09, z, 0.11, 0.04, 0.17, i % 2 ? rgb(0xf2e6b0) : rgb(0xb08a4a)); // tofu, tempe
        }
      }
      break;
    case 'cilok':
      pot(W * 0.3, zc, 0.17, 0.26);
      for (let i = 0; i < 5; i++) b.tube([-W * 0.5 + i * 0.07, y, z0 + 0.15], [-W * 0.5 + i * 0.07, y + 0.12, z0 + 0.15], 0.03, 0.035, 8, rgb(0xf2f2ee), false);
      break;
    case 'ice':
      b.box(0, y - 0.01, zc, W * 1.5, 0.03, len * 0.6, rgb(0x1fa3d9));
      for (const [x, c] of [[-0.12, 0xf7b6c8], [0, 0x8a5a3a], [0.12, 0xfff0c0]] as const) b.ball(x, y + 0.08, z1 - 0.15, 0.05, 0.06, 0.05, rgb(c), 8, 6);
      break;
    case 'fruit':
      for (let i = 0; i < 3; i++) b.ball(-W * 0.45 + i * W * 0.45, y + 0.12, z0 + 0.22, 0.13, 0.11, 0.17, rgb(0x2f7a2f), 12, 8);
      for (let i = 0; i < 8; i++) b.box(-W * 0.6 + (i % 4) * W * 0.4, y + 0.04, zc + 0.15 + Math.floor(i / 4) * 0.18, 0.1, 0.06, 0.12, [rgb(0xe8455a), rgb(0xf2c230), rgb(0xf2a03a), rgb(0x9ad04a)][i % 4]);
      break;
    case 'greens':
      pile(26, [rgb(0x3f8f2f), rgb(0x5aa83a), rgb(0x2f6f24), rgb(0xd9342b), rgb(0xf28c1b), rgb(0x8a5ad9)], 0.07, 0.7, 0.9);
      for (let i = 0; i < 6; i++) b.box(-W - 0.05, y + 0.3 + (i % 2) * 0.12, z0 + 0.1 + i * len / 6, 0.05, 0.14, 0.1, [rgb(0xf2f2ee), rgb(0xd9342b), rgb(0x3a8fd9)][i % 3]); // hanging bags
      break;
    case 'gas':
      for (const ly of [0, 0.3]) for (let i = 0; i < 6; i++) {
        const x = -W * 0.5 + (i % 2) * W;
        const z = z0 + 0.15 + Math.floor(i / 2) * (len - 0.3) / 2;
        b.tube([x, y + ly, z], [x, y + ly + 0.22, z], 0.11, 0.11, 12, rgb(0x3aa047), true);
        b.ball(x, y + ly + 0.22, z, 0.11, 0.05, 0.11, rgb(0x3aa047), 12, 4, 0, Math.PI / 2);
        b.tube([x, y + ly + 0.26, z], [x, y + ly + 0.29, z], 0.025, 0.025, 6, STEEL, true);
      }
      break;
    case 'galon':
      for (let i = 0; i < 4; i++) {
        const x = -W * 0.5 + (i % 2) * W;
        const z = zc - 0.25 + Math.floor(i / 2) * 0.5;
        b.tube([x, y, z], [x, y + 0.38, z], 0.135, 0.135, 12, rgb(0x5aa8e8), true);
        b.tube([x, y + 0.38, z], [x, y + 0.44, z], 0.04, 0.04, 8, rgb(0x2f6fd0), true);
      }
      break;
    case 'pancake':
      for (let i = 0; i < 3; i++) b.box(0, y + 0.03 + i * 0.05, zc + 0.1, 0.2, 0.04, 0.2, rgb(0xf2f2ee)); // boxes
      bottle(W * 0.5, z1 - 0.12, rgb(0x5a2a12));
      break;
    case 'eggroll':
      for (let i = 0; i < 10; i++) b.tube([-W * 0.6 + i * 0.07, y + 0.02, zc - 0.1], [-W * 0.6 + i * 0.07, y + 0.02, zc + 0.15], 0.016, 0.016, 6, rgb(0xf2c84a), true);
      break;
    case 'pempek':
      pile(14, [rgb(0xd9b88a), rgb(0xc9a070)], 0.045, 0.55, 0.7);
      bottle(W * 0.5, z0 + 0.12, rgb(0x3a1f0f), 0.24);
      break;
    case 'batagor':
    case 'ketoprak':
      pile(12, kind === 'batagor' ? [rgb(0xc98a3a), rgb(0xe0b070)] : [rgb(0xf2e6c0), rgb(0x9ad04a)], 0.04, 0.6, 0.6);
      b.ball(W * 0.45, y + 0.05, z1 - 0.15, 0.12, 0.05, 0.12, rgb(0x4a4a4a), 10, 4, Math.PI / 2, Math.PI); // stone mortar
      break;
    case 'bottles':
      b.tube([0, y, zc], [0, y + 0.18, zc], W * 0.85, W * 0.9, 14, rgb(0xb08a4a)); // basket
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.tube([Math.cos(a) * W * 0.5, y + 0.05, zc + Math.sin(a) * W * 0.5], [Math.cos(a) * W * 0.5, y + 0.32, zc + Math.sin(a) * W * 0.5], 0.035, 0.035, 8, [rgb(0xe8b020), rgb(0x8a4a1a), rgb(0xd9d0a0), rgb(0x4a7a2a)][i % 4], true);
      }
      break;
    case 'cendol':
      for (const z of [zc - 0.25, zc + 0.25]) {
        g.tube([0, y, z], [0, y + 0.42, z], 0.17, 0.17, 14, WHITE, true);
        b.tube([0, y + 0.01, z], [0, y + 0.3, z], 0.155, 0.155, 14, z < zc ? rgb(0x6aa83a) : rgb(0x6a3a1a), true);
      }
      bowls(W * 0.55, zc, 4);
      break;
    case 'coconut':
      pile(14, rgb(0x5a9a2f), 0.1, 0.9, 0.75);
      g.tube([W * 0.45, y + 0.3, z1 - 0.12], [W * 0.45, y + 0.6, z1 - 0.12], 0.12, 0.12, 12, WHITE, true);
      break;
    case 'toys':
      for (let i = 0; i < 14; i++) {
        const z = z0 + 0.05 + (i % 7) * (len - 0.1) / 6;
        const x = i < 7 ? -W : W;
        const c = [rgb(0xe8452c), rgb(0xf2c230), rgb(0x1fa3d9), rgb(0x2fbf5a), rgb(0xd94ad9)][i % 5];
        b.tube([x, 2.02, z], [x, 1.75, z], 0.003, 0.003, 3, DARK);
        if (i % 3 === 0) b.ball(x, 1.66, z, 0.06, 0.09, 0.06, c, 8, 6);
        else b.box(x, 1.68, z, 0.04, 0.12, 0.1, c);
      }
      for (let i = 0; i < 6; i++) {
        const x = Math.sin(i * 1.7) * 0.25, z = zc + Math.cos(i * 1.7) * 0.3, c = [rgb(0xff4f9a), rgb(0xf2c230), rgb(0x1fa3d9), rgb(0xe8452c), rgb(0x2fbf5a), rgb(0xffffff)][i];
        b.tube([0, 2.05, zc], [x, 2.45 + (i % 3) * 0.08, z], 0.002, 0.002, 3, DARK);
        b.ball(x, 2.55 + (i % 3) * 0.08, z, 0.11, 0.14, 0.11, c, 10, 7); // balloons
      }
      pile(10, [rgb(0xe8452c), rgb(0x1fa3d9), rgb(0xf2c230)], 0.06, 1, 0.7);
      break;
    case 'scrap':
      for (let i = 0; i < 9; i++) b.box(Math.sin(i * 2.1) * W * 0.5, y + 0.1 + (i % 3) * 0.18, zc + Math.cos(i * 1.3) * len * 0.3, 0.28 + (i % 3) * 0.08, 0.16, 0.34, shade(rgb(0xb08a5a), 0.8 + (i % 4) * 0.08), i * 0.4);
      b.ball(0, y + 0.62, zc, 0.28, 0.2, 0.32, rgb(0xd9d4c4), 10, 6); // sack of bottles
      for (let i = 0; i < 4; i++) b.tube([-W * 0.4 + i * 0.2, y + 0.7, z0 + 0.1], [-W * 0.4 + i * 0.25, y + 0.55, z1 - 0.2], 0.012, 0.012, 5, rgb(0x6a6a6a)); // scrap iron
      break;
    case 'fish':
      for (const z of [zc - 0.3, zc + 0.3]) {
        b.tube([0, y, z], [0, y + 0.14, z], 0.3, 0.33, 14, rgb(0x2f6fd0), false);
        b.tube([0, y, z], [0, y + 0.01, z], 0.3, 0.3, 14, rgb(0x2f6fd0), true);
        for (let i = 0; i < 6; i++) b.ball(Math.sin(i * 2.2) * 0.16, y + 0.1, z + Math.cos(i * 2.2) * 0.14, 0.08, 0.025, 0.03, rgb(0x9aa6ae), 8, 4);
      }
      break;
    case 'corn':
      for (let i = 0; i < 6; i++) b.ball(-W * 0.6 + i * 0.09, y + 0.03, z0 + 0.15, 0.03, 0.03, 0.09, rgb(0xf2c230), 8, 5);
      break;
    case 'crackers':
      for (let i = 0; i < 3; i++) {
        const z = z0 + 0.18 + i * (len - 0.36) / 2;
        g.tube([0, y, z], [0, y + 0.7, z], 0.22, 0.22, 14, WHITE, true);
        for (let k = 0; k < 7; k++) b.ball(Math.sin(k * 2.4) * 0.1, y + 0.1 + k * 0.08, z + Math.cos(k * 2.4) * 0.1, 0.09, 0.03, 0.09, k % 2 ? rgb(0xf6efe0) : rgb(0xe8c28a), 8, 4);
      }
      break;
    case 'shoes':
      for (const [x, c] of [[-0.12, 0x2a1d12], [0.12, 0x6b4a2b]] as const) {
        b.box(x, y + 0.03, zc, 0.09, 0.06, 0.24, rgb(c));
        b.box(x, y + 0.08, zc - 0.07, 0.09, 0.08, 0.1, rgb(c));
      }
      b.tube([0, y, z1 - 0.05], [0, y + 0.18, z1 - 0.05], 0.012, 0.012, 5, STEEL); // last
      break;
  }
  void fire;
}

/** One cart in the world; wheels turn with the distance it has rolled. */
export class VendorCartView {
  readonly group = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private radius: number;

  constructor(readonly type: VendorType) {
    const m = materials();
    let p = parts.get(type.id);
    if (!p) parts.set(type.id, (p = build(type)));
    this.radius = p.radius;
    const add = (geo: THREE.BufferGeometry | null, mat: THREE.Material, shadow = true) => {
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      this.group.add(mesh);
    };
    add(p.body, m.paint);
    add(p.panel, m.wood);
    add(p.alu, m.alu);
    add(p.signs, m.signs, false);
    add(p.glow, m.glow, false);
    add(p.glass, m.glass, false);
    for (const w of p.wheels) {
      const mesh = new THREE.Mesh(p.wheel, m.paint);
      mesh.position.set(w.x, w.y, w.z);
      mesh.castShadow = true;
      this.wheels.push(mesh);
      this.group.add(mesh);
    }
  }

  update(x: number, z: number, h: number, rolled: number): void {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = h;
    for (const w of this.wheels) w.rotation.x = rolled / this.radius;
  }

  dispose(): void {
    this.group.removeFromParent(); // geometry is shared between carts of a trade
  }
}

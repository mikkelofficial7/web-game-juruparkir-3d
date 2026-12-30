// Street vendors' carts (gerobak), one design per trade, built from boxes, tubes
// and balls like everything else. Geometry is made once per trade and shared.
// Surfaces come from CartSkin.ts, painted panels from CartArt.ts.
//
// Cart frame: origin at the centre on the ground, +z ahead (away from the
// vendor), handles at the back where the vendor holds them. The vendor cooks at
// the back end; at a standing stall the +x side faces the customers.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOUCH } from '../app/device';
import { CART } from '../game/PedestrianManager';
import type { VendorType } from '../game/VendorTypes';
import { glassAtlas, glassUV, panelAtlas, panelUV } from './CartArt';
import { cartMaterial, K } from './CartSkin';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';

type V3 = [number, number, number];

/** A stall that stays put is built a little bigger than a cart to push. */
const STALL_SCALE = 1.08;
/** Drawn in full up to here (m), simplified beyond. */
const NEAR = 38;

/**
 * A food stall seen from afar on a phone or tablet, all of it in one mesh per material (2 draw calls
 * instead of 6 to 8): shared by every stall of the same trade and state.
 */
const merged = new Map<string, Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> | null>();

interface Shared {
  cart: THREE.MeshStandardMaterial;
  signs: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  film: THREE.MeshStandardMaterial;
}
let shared: Shared | null = null;

function materials(): Shared {
  return (shared ??= {
    cart: cartMaterial(),
    signs: new THREE.MeshStandardMaterial({ map: panelAtlas(), roughness: 0.5 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), // faint: one pass
    film: new THREE.MeshStandardMaterial({ map: glassAtlas(), alphaTest: 0.45, roughness: 0.6 }),
  });
}

interface CartParts {
  body: THREE.BufferGeometry;
  glass: THREE.BufferGeometry | null;
  signs: THREE.BufferGeometry | null;
  film: THREE.BufferGeometry | null;
  wheel: THREE.BufferGeometry;
  wheels: V3[];
  radius: number;
}

const WHITE = rgb(0xf2f2ee);
const CREAM = rgb(0xefe4c8);
const STEEL = rgb(0xc3c8cc);
const PIPE = rgb(0x8f989e);
const DARK = rgb(0x1d1f22);
const SOOT = rgb(0x26262a);
const TEAK = rgb(0x9a6236);
const BAMBOO = rgb(0xd2ab66);
const RED = rgb(0xc4261d);
const L = CART.hl; // half length
const W = CART.hw - 0.04; // half width of the cabinet

/** Tools and stock parts for one cart. */
class Kit {
  readonly b = new MeshBatch();
  readonly g = new MeshBatch();
  readonly s = new MeshBatch();
  readonly f = new MeshBatch();
  readonly body: RGB;
  readonly trim: RGB;
  /** Working surface, and how far the goods on it reach up (for the sheet over a closed stall). */
  top = 0.95;
  tall = 0.3;
  /** Where that sheet starts above the surface: clear of the side boards and their sign. */
  foot = -0.015;
  wheel = { r: 0.3, x: W + 0.07, z: 0.32, moto: false };

  constructor(readonly t: VendorType) {
    this.body = rgb(t.body);
    this.trim = rgb(t.trim);
  }

  /** The batch, set to a surface. */
  on(kind: number): MeshBatch {
    this.b.tag = kind;
    return this.b;
  }

  // --- Frame and cabinet ----------------------------------------------------

  handles(y0: number, kind: number = K.iron, col = PIPE): void {
    for (const x of [-W + 0.06, W - 0.06]) {
      this.on(kind).tube([x, y0, -L + 0.16], [x, 0.97, -L - 0.1], 0.021, 0.021, 8, col);
      this.b.tube([x, 0.97, -L - 0.1], [x, 0.985, -L - 0.21], 0.021, 0.021, 8, col);
      this.on(K.rubber).tube([x, 0.973, -L - 0.12], [x, 0.985, -L - 0.215], 0.028, 0.028, 9, DARK, true);
      this.on(kind).tube([x, y0, -L + 0.16], [x, 0.07, -L + 0.18], 0.02, 0.02, 7, col); // rear legs, lifted while pushed
      this.on(K.rubber).tube([x, 0.07, -L + 0.18], [x, 0.11, -L + 0.179], 0.027, 0.027, 8, DARK, true);
    }
    this.on(kind).tube([-W + 0.06, 0.28, -L + 0.173], [W - 0.06, 0.28, -L + 0.173], 0.013, 0.013, 6, col);
  }

  /** Board box with counter, foot plate, corner strips, doors at the back, and the painted panels. */
  cabinet(o: { y0?: number; kind?: number; col?: RGB; plate?: boolean; counter?: number; art?: boolean } = {}): void {
    const y0 = o.y0 ?? 0.47, y1 = this.top, h = y1 - y0, kind = o.kind ?? K.plank, col = o.col ?? this.body;
    this.on(kind).box(0, (y0 + y1) / 2, 0, W * 2, h, L * 2, col, 0, { bottom: true });
    this.on(o.counter ?? K.sheet).box(0, y1 + 0.008, 0, W * 2 + 0.05, 0.03, L * 2 + 0.05, o.counter === K.timber ? TEAK : STEEL);
    if (o.plate !== false) this.on(K.plate).box(0, y0 + 0.045, 0, W * 2 + 0.03, 0.09, L * 2 + 0.03, STEEL);
    for (const x of [-W, W]) for (const z of [-L, L]) this.on(kind === K.timber ? K.timber : K.sheet).box(x, (y0 + y1) / 2, z, 0.045, h, 0.045, kind === K.timber ? shade(TEAK, 0.7) : STEEL);
    for (const x of [-W / 2, W / 2]) {
      this.on(kind).box(x, (y0 + y1) / 2 + 0.03, -L - 0.008, W * 0.88, h * 0.66, 0.016, shade(col, 0.82));
      this.on(K.iron).box(x + (x > 0 ? -1 : 1) * W * 0.34, (y0 + y1) / 2 + 0.05, -L - 0.022, 0.025, 0.06, 0.015, PIPE);
      for (const y of [-0.1, 0.12]) this.b.box(x + (x > 0 ? 1 : -1) * W * 0.4, (y0 + y1) / 2 + y, -L - 0.018, 0.05, 0.022, 0.01, PIPE);
    }
    // Bearers underneath.
    for (const x of [-W * 0.6, W * 0.6]) this.on(K.timber).box(x, y0 - 0.025, 0, 0.05, 0.05, L * 1.9, shade(TEAK, 0.55), 0, { bottom: true });
    if (o.art !== false) this.art(y0 + 0.1 + (h - 0.12) / 2, Math.min(1.5, (h - 0.12) * 4));
  }

  /** Painted panels: `w` long on the sides, and one on the front end. */
  art(y: number, w: number, x = W + 0.012, zf = L + 0.012, z = 0): void {
    if (!this.t.sign) return;
    const h = w / 4, uv = panelUV(this.t);
    for (const e of [1, -1]) {
      const a = e * x;
      this.s.quad([a, y - h / 2, z + (e * w) / 2], [a, y - h / 2, z - (e * w) / 2], [a, y + h / 2, z - (e * w) / 2], [a, y + h / 2, z + (e * w) / 2], WHITE, uv);
    }
    const fh = Math.min(h, 0.34), fw = fh * 2;
    this.s.quad([-fw / 2, y - fh / 2, zf], [fw / 2, y - fh / 2, zf], [fw / 2, y + fh / 2, zf], [-fw / 2, y + fh / 2, zf], WHITE, panelUV(this.t, true));
  }

  /** Glass display case, with lettering on it. */
  case(z0: number, z1: number, h: number, shelves: number[] = [], kind: number = K.sheet, col = STEEL): void {
    const y0 = this.top + 0.023, zc = (z0 + z1) / 2, x = W - 0.015;
    this.g.box(0, y0 + h / 2, zc, x * 2, h, z1 - z0, WHITE);
    for (const a of [-x, x]) {
      for (const z of [z0, z1]) this.on(kind).box(a, y0 + h / 2, z, 0.032, h, 0.032, col);
      for (const y of [0.012, h - 0.012]) this.b.box(a, y0 + y, zc, 0.03, 0.028, z1 - z0, col);
      if (z1 - z0 > 0.9) this.b.box(a, y0 + h / 2, zc, 0.022, h, 0.022, col);
    }
    for (const z of [z0, z1]) for (const y of [0.012, h - 0.012]) this.b.box(0, y0 + y, z, x * 2, 0.028, 0.03, col);
    this.on(K.plank).box(0, y0 + h + 0.012, zc, W * 2 + 0.05, 0.03, z1 - z0 + 0.07, this.trim);
    for (const y of shelves) {
      this.g.box(0, y0 + y, zc, x * 2 - 0.03, 0.01, z1 - z0 - 0.04, WHITE);
      for (const a of [-x + 0.02, x - 0.02]) this.on(K.sheet).box(a, y0 + y, zc, 0.012, 0.016, z1 - z0 - 0.04, STEEL);
    }
    const uv = glassUV(this.t.id);
    if (uv && z1 - z0 > 0.6) {
      const w = Math.min(z1 - z0 - 0.08, 0.95), fh = w / 8, y = y0 + h - 0.035 - fh / 2;
      for (const e of [1, -1]) {
        const a = e * (x + 0.02);
        this.f.quad([a, y - fh / 2, zc + (e * w) / 2], [a, y - fh / 2, zc - (e * w) / 2], [a, y + fh / 2, zc - (e * w) / 2], [a, y + fh / 2, zc + (e * w) / 2], WHITE, uv);
      }
    }
    this.tall = Math.max(this.tall, h + 0.06);
  }

  /** Roof on four posts: tarpaulin over hoops, corrugated sheet, or painted boards with a fascia. */
  roof(kind: 'terpal' | 'seng' | 'papan', col = rgb(this.t.roof ?? 0x2f6fa8), second = WHITE, y = 1.95): void {
    const X = W + 0.17, Z = L + 0.17, wood = kind === 'papan';
    for (const x of [-W + 0.0, W - 0.0]) for (const z of [-L + 0.05, L - 0.05]) {
      if (wood) this.on(K.timber).box(x, (this.top + y) / 2, z, 0.045, y - this.top + 0.04, 0.045, TEAK);
      else this.on(K.iron).tube([x, this.top - 0.12, z], [x, y + 0.03, z], 0.016, 0.016, 7, PIPE);
    }
    for (const x of [-W, W]) this.on(wood ? K.timber : K.iron).box(x, y, 0, 0.03, 0.03, Z * 2 - 0.1, wood ? TEAK : PIPE);
    if (wood) {
      this.on(K.plank).box(0, y + 0.1, 0, X * 2 - 0.06, 0.03, Z * 2 - 0.06, shade(col, 0.8), 0, { bottom: true });
      // Fascia boards with a scalloped lower edge (lisplang).
      for (const [cx, cz, sx, sz] of [[X, 0, 0.022, Z * 2], [-X, 0, 0.022, Z * 2], [0, Z, X * 2, 0.022], [0, -Z, X * 2, 0.022]]) {
        this.on(K.plank).box(cx, y + 0.09, cz, sx, 0.13, sz, col, 0, { bottom: true });
        this.b.box(cx * 1.004, y + 0.145, cz * 1.004, sx + 0.012, 0.022, sz + 0.012, second);
        const along = Math.max(sx, sz), n = Math.round(along / 0.115);
        for (let i = 0; i < n; i++) {
          const q = -along / 2 + ((i + 0.5) * along) / n, r = along / n / 2;
          const P = (a: number, d: number): V3 => (sx > sz ? [cx + q + a, y + 0.03 - d, cz] : [cx, y + 0.03 - d, cz + q + a]);
          this.b.quad(P(-r, 0), P(r, 0), P(r * 0.5, r * 0.9), P(-r * 0.5, r * 0.9), i % 2 ? second : col);
        }
      }
      return;
    }
    // Arched over the hoops, in stripes (terpal) or one painted sheet (seng).
    const rise = kind === 'seng' ? 0.09 : 0.15, seg = 6, n = kind === 'seng' ? 1 : 9;
    const at = (i: number): [number, number] => { const u = (i / seg) * 2 - 1; return [u * X, y + 0.03 + rise * (1 - u * u)]; };
    this.on(kind === 'seng' ? K.zinc : K.terpal);
    for (let k = 0; k < n; k++) {
      const z0 = -Z + (k * 2 * Z) / n, z1 = -Z + ((k + 1) * 2 * Z) / n, c = kind === 'terpal' && k % 2 ? second : col;
      for (let i = 0; i < seg; i++) {
        const [xa, ya] = at(i), [xb, yb] = at(i + 1);
        this.b.quad([xa, ya, z1], [xb, yb, z1], [xb, yb, z0], [xa, ya, z0], c);
      }
      if (kind === 'terpal') for (const x of [-X, X]) {
        // The hem hangs in tongues along the sides.
        const zc = (z0 + z1) / 2, d = (z1 - z0) / 2;
        this.b.quad([x, y - 0.045, zc + d], [x, y - 0.045, zc - d], [x, y + 0.03, zc - d], [x, y + 0.03, zc + d], c);
        this.b.quad([x, y - 0.1, zc + d * 0.45], [x, y - 0.1, zc - d * 0.45], [x, y - 0.045, zc - d], [x, y - 0.045, zc + d], shade(c, 0.92));
      }
    }
    for (const z of [-Z, Z]) for (let i = 0; i < seg; i++) {
      const [xa, ya] = at(i), [xb, yb] = at(i + 1);
      this.on(kind === 'seng' ? K.iron : K.terpal).quad([xa, y + (kind === 'seng' ? 0.005 : -0.07), z], [xb, y + (kind === 'seng' ? 0.005 : -0.07), z], [xb, yb, z], [xa, ya, z], kind === 'terpal' && i % 2 ? second : col);
    }
    for (const z of [-L + 0.05, 0, L - 0.05]) for (let i = 0; i < seg; i++) {
      const [xa, ya] = at(i), [xb, yb] = at(i + 1);
      this.on(K.iron).tube([xa * 0.93, ya - 0.022, z], [xb * 0.93, yb - 0.022, z], 0.01, 0.01, 5, PIPE);
    }
  }

  parasol(z: number, col: RGB, second = WHITE, R = 0.82): void {
    this.on(K.iron).tube([0, this.top - 0.3, z], [0, 2.17, z], 0.017, 0.017, 7, PIPE);
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, c = i % 2 ? second : col;
      const P = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, z + Math.cos(a) * r];
      this.on(K.terpal).triangle(P(a0, R * 0.5, 2.09), P(a1, R * 0.5, 2.09), P(0, 0, 2.18), c);
      this.b.quad(P(a0, R, 1.9), P(a1, R, 1.9), P(a1, R * 0.5, 2.09), P(a0, R * 0.5, 2.09), c);
      this.b.quad(P(a0, R * 1.01, 1.81), P(a1, R * 1.01, 1.81), P(a1, R, 1.9), P(a0, R, 1.9), shade(c, 0.9));
      this.on(K.iron).tube(P(a0, R, 1.895), P(0, 0.02, 2.15), 0.005, 0.005, 4, PIPE);
    }
  }

  /** Under the cabinet: the 3 kg gas tank with its hose, and the washing-up buckets. */
  below(gas = true): void {
    if (gas) {
      this.tank(0.02, 0.05, -0.24);
      this.on(K.rubber).tube([0.02, 0.36, -0.24], [0.15, 0.48, -0.34], 0.009, 0.009, 5, rgb(0xd9661f));
    }
    for (const [x, z, c] of [[-0.16, 0.04, 0x2a63b8], [0.16, 0.02, 0xc4322a]]) {
      this.on(K.plain).tube([x, 0.2, z], [x, 0.4, z], 0.1, 0.13, 14, rgb(c));
      this.b.tube([x, 0.395, z], [x, 0.41, z], 0.138, 0.138, 14, rgb(c));
      this.b.tube([x, 0.36, z], [x, 0.365, z], 0.12, 0.12, 14, rgb(0x9fc0c9), true); // water
      this.on(K.iron).tube([x, 0.4, z - 0.13], [x, 0.47, z], 0.004, 0.004, 4, PIPE);
      this.b.tube([x, 0.4, z + 0.13], [x, 0.47, z], 0.004, 0.004, 4, PIPE);
    }
    this.on(K.timber).box(0, 0.185, 0, W * 1.5, 0.025, 0.72, shade(TEAK, 0.6), 0, { bottom: true });
    for (const x of [-W * 0.72, W * 0.72]) for (const z of [-0.34, 0.34]) this.on(K.iron).box(x, 0.33, z, 0.02, 0.3, 0.02, PIPE);
  }

  // --- Things on the counter (y is the surface) -----------------------------

  get y(): number {
    return this.top + 0.024;
  }

  /** The 3 kg "melon" gas tank. */
  tank(x: number, y: number, z: number): void {
    const c = rgb(0x3fa24a);
    this.on(K.iron).tube([x, y, z], [x, y + 0.03, z], 0.085, 0.085, 14, shade(c, 0.7));
    this.b.ball(x, y + 0.14, z, 0.125, 0.12, 0.125, c, 16, 10);
    this.b.tube([x, y + 0.135, z], [x, y + 0.15, z], 0.127, 0.127, 16, shade(c, 0.8));
    // Collar with hand holes, and the valve in the middle.
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.5;
      this.b.box(x + Math.sin(a) * 0.066, y + 0.275, z + Math.cos(a) * 0.066, 0.07, 0.06, 0.008, c, a);
    }
    this.b.tube([x, y + 0.3, z], [x, y + 0.315, z], 0.074, 0.074, 12, c);
    this.on(K.sheet).tube([x, y + 0.25, z], [x, y + 0.3, z], 0.018, 0.018, 8, rgb(0xd9c890), true);
  }

  /** Aluminium pot (dandang) with rolled rim, side handles and a domed lid. */
  pot(x: number, z: number, r: number, h: number, lid = true, y = this.y): void {
    this.on(K.sheet).tube([x, y, z], [x, y + h, z], r * 0.96, r, 22, STEEL);
    this.b.tube([x, y + h - 0.012, z], [x, y + h + 0.006, z], r + 0.01, r + 0.01, 22, STEEL);
    for (const f of [0.33, 0.66]) this.b.tube([x, y + h * f, z], [x, y + h * f + 0.008, z], r + 0.002, r + 0.002, 22, shade(STEEL, 0.75));
    for (const e of [-1, 1]) {
      this.b.tube([x + e * r, y + h * 0.78, z - 0.045], [x + e * (r + 0.045), y + h * 0.8, z - 0.03], 0.007, 0.007, 5, STEEL);
      this.b.tube([x + e * (r + 0.045), y + h * 0.8, z - 0.03], [x + e * (r + 0.045), y + h * 0.8, z + 0.03], 0.007, 0.007, 5, STEEL);
      this.b.tube([x + e * (r + 0.045), y + h * 0.8, z + 0.03], [x + e * r, y + h * 0.78, z + 0.045], 0.007, 0.007, 5, STEEL);
    }
    if (lid) {
      this.b.ball(x, y + h, z, r * 1.03, r * 0.34, r * 1.03, STEEL, 22, 6, 0, Math.PI / 2);
      this.on(K.plain).ball(x, y + h + r * 0.37, z, 0.024, 0.02, 0.024, DARK, 9, 6);
    }
    this.tall = Math.max(this.tall, y - this.y + h + r * 0.4 + 0.03);
  }

  /** Gas ring with a flame, and what stands on it at the returned height. */
  burner(x: number, z: number, r = 0.15): number {
    const y = this.y;
    this.on(K.black).tube([x, y, z], [x, y + 0.02, z], r, r, 14, SOOT, true);
    this.on(K.glow).tube([x, y + 0.04, z], [x, y + 0.062, z], r * 0.55, r * 0.62, 12, rgb(0x3b7dff), true);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.78, q: V3 = [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
      this.on(K.black).tube(q, [q[0], y + 0.1, q[2]], 0.011, 0.011, 5, SOOT);
      this.b.tube([q[0], y + 0.1, q[2]], [x + Math.sin(a) * r * 0.5, y + 0.1, z + Math.cos(a) * r * 0.5], 0.011, 0.011, 5, SOOT);
    }
    return y + 0.1;
  }

  /** Round-bottomed pan on the fire with two ears; `fill` floats in oil. */
  wok(x: number, z: number, r: number, fill: RGB | null, oil = rgb(0x8a5a1c)): void {
    const y = this.burner(x, z) + 0.115;
    this.on(K.black).ball(x, y, z, r, 0.125, r, SOOT, 24, 8, Math.PI / 2, Math.PI);
    this.b.tube([x, y - 0.006, z], [x, y + 0.008, z], r + 0.006, r + 0.006, 24, SOOT);
    for (const e of [-1, 1]) this.b.tube([x + e * (r - 0.01), y, z - 0.04], [x + e * (r + 0.05), y + 0.03, z], 0.009, 0.009, 5, SOOT), this.b.tube([x + e * (r + 0.05), y + 0.03, z], [x + e * (r - 0.01), y, z + 0.04], 0.009, 0.009, 5, SOOT);
    if (fill) {
      this.on(K.plain).tube([x, y - 0.045, z], [x, y - 0.04, z], r * 0.9, r * 0.9, 20, oil, true);
      this.on(K.fried);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, q = Math.sqrt(i / 13) * r * 0.78;
        this.b.ball(x + Math.cos(a) * q, y - 0.03, z + Math.sin(a) * q, 0.042, 0.026, 0.036, shade(fill, 0.85 + (i % 4) * 0.1), 9, 6);
      }
    }
    // Spatula resting on the rim.
    this.on(K.sheet).tube([x - r * 0.3, y - 0.02, z - r * 0.4], [x + r * 0.55, y + 0.1, z - r * 1.15], 0.007, 0.007, 6, STEEL);
    this.b.box(x - r * 0.38, y - 0.03, z - r * 0.32, 0.09, 0.006, 0.08, STEEL, 0.6);
    this.tall = Math.max(this.tall, 0.36);
  }

  /** Stack of rooster bowls: white with a red band. */
  bowls(x: number, z: number, n: number, y = this.y): void {
    for (let i = 0; i < n; i++) {
      const q = y + 0.055 + i * 0.026;
      this.on(K.plain).ball(x, q, z, 0.078, 0.055, 0.078, WHITE, 16, 5, Math.PI / 2, Math.PI);
      this.b.tube([x, q - 0.004, z], [x, q + 0.003, z], 0.08, 0.08, 16, i % 2 ? rgb(0x2a5fae) : RED);
    }
  }
  plates(x: number, z: number, n: number, y = this.y, col = WHITE): void {
    for (let i = 0; i < n; i++) this.on(K.plain).tube([x, y + i * 0.013, z], [x, y + i * 0.013 + 0.011, z], 0.07, 0.1, 18, i % 3 ? col : shade(col, 0.85), true);
  }
  /** Sauce bottle: red sambal, dark kecap, clear vinegar. */
  bottle(x: number, z: number, col: RGB, h = 0.17, y = this.y): void {
    this.on(K.plain).tube([x, y, z], [x, y + h * 0.7, z], 0.032, 0.032, 12, col, true);
    this.b.tube([x, y + h * 0.2, z], [x, y + h * 0.52, z], 0.0335, 0.0335, 12, CREAM);
    this.b.tube([x, y + h * 0.7, z], [x, y + h * 0.9, z], 0.032, 0.012, 12, col);
    this.b.tube([x, y + h * 0.9, z], [x, y + h * 1.08, z], 0.013, 0.008, 8, rgb(0xd9342b), true);
  }
  /** Glass jar with a coloured screw lid, filled with `fill`. */
  jar(x: number, z: number, r: number, h: number, fill: RGB, lid: RGB, kind: number = K.fried, y = this.y): void {
    this.g.tube([x, y, z], [x, y + h, z], r, r, 16, WHITE, true);
    this.on(kind).tube([x, y + 0.006, z], [x, y + h * 0.74, z], r * 0.93, r * 0.93, 14, fill, true);
    for (let i = 0; i < 7; i++) this.b.ball(x + Math.cos(i * 2.4) * r * 0.5, y + h * 0.75, z + Math.sin(i * 2.4) * r * 0.5, r * 0.36, r * 0.22, r * 0.36, shade(fill, 0.85 + (i % 3) * 0.12), 7, 5);
    this.on(K.plain).tube([x, y + h, z], [x, y + h + 0.035, z], r * 1.03, r * 1.03, 16, lid, true);
    this.tall = Math.max(this.tall, y - this.y + h + 0.05);
  }
  /** Heap of pieces: `n` ellipsoids piled in a cone. */
  heap(kind: number, x: number, z: number, n: number, cols: RGB[], r: V3, spread: [number, number], y = this.y): void {
    this.on(kind);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, k = Math.sqrt((i + 0.5) / n);
      const px = x + Math.cos(a) * k * spread[0], pz = z + Math.sin(a) * k * spread[1];
      this.b.ball(px, y + r[1] * 0.8 + (1 - k) * r[1] * 3.2, pz, r[0] * (0.88 + (i % 3) * 0.1), r[1], r[2] * (0.88 + (i % 4) * 0.08), cols[i % cols.length], 11, 7);
    }
  }
  tray(x: number, z: number, sx: number, sz: number, y = this.y, kind: number = K.sheet, col = STEEL, rim = 0.03): void {
    this.on(kind).box(x, y + 0.006, z, sx, 0.012, sz, col);
    for (const e of [-1, 1]) {
      this.b.box(x + (e * sx) / 2, y + rim / 2, z, 0.012, rim, sz, col);
      this.b.box(x, y + rim / 2, z + (e * sz) / 2, sx, rim, 0.012, col);
    }
  }
  /** Woven bamboo tray or basket. */
  basket(x: number, z: number, r: number, h: number, y = this.y): void {
    this.on(K.weave).tube([x, y, z], [x, y + h, z], r * 0.82, r, 22, BAMBOO);
    this.b.tube([x, y + 0.004, z], [x, y + 0.012, z], r * 0.84, r * 0.84, 22, BAMBOO, true);
    this.on(K.timber).tube([x, y + h - 0.012, z], [x, y + h + 0.008, z], r + 0.008, r + 0.008, 22, shade(BAMBOO, 0.8));
  }
  /** Stone mortar with its pestle. */
  mortar(x: number, z: number): void {
    const y = this.y;
    this.on(K.clay).ball(x, y + 0.075, z, 0.15, 0.075, 0.15, rgb(0x55565a), 20, 6, Math.PI / 2, Math.PI);
    this.b.tube([x, y + 0.068, z], [x, y + 0.08, z], 0.152, 0.152, 20, rgb(0x55565a));
    this.b.tube([x, y + 0.055, z], [x, y + 0.058, z], 0.13, 0.13, 18, rgb(0xa5672f), true); // peanut sauce
    this.on(K.clay).tube([x + 0.02, y + 0.07, z], [x + 0.13, y + 0.16, z - 0.03], 0.027, 0.02, 10, rgb(0x4a4b50), true);
  }
  /** Clear bags hung from a rail under the roof. */
  bags(z0: number, z1: number, n: number, y: number, fill: RGB[], x = W): void {
    this.on(K.iron).tube([x, y + 0.02, z0 - 0.04], [x, y + 0.02, z1 + 0.04], 0.007, 0.007, 5, PIPE);
    for (let i = 0; i < n; i++) {
      const z = z0 + ((i + 0.5) * (z1 - z0)) / n, c = fill[i % fill.length];
      this.g.ball(x, y - 0.13, z, 0.055, 0.12, 0.062, WHITE, 9, 7);
      this.on(K.fried);
      for (let k = 0; k < 9; k++) this.b.ball(x + Math.sin(k * 2.1) * 0.018, y - 0.215 + k * 0.019, z + Math.cos(k * 2.1) * 0.022, 0.03, 0.013, 0.032, shade(c, 0.88 + (k % 3) * 0.1), 8, 5);
      this.on(K.plain).tube([x, y - 0.02, z], [x, y + 0.02, z], 0.012, 0.004, 5, WHITE);
    }
  }
  /** Bare bulb on a wire under the roof. */
  bulb(z: number, y = 1.82, x = 0): void {
    this.on(K.plain).tube([x, y + 0.05, z], [x, 2.02, z], 0.004, 0.004, 4, DARK);
    this.b.tube([x, y + 0.03, z], [x, y + 0.07, z], 0.018, 0.018, 8, DARK, true);
    this.on(K.glow).ball(x, y, z, 0.034, 0.042, 0.034, rgb(0xfff2c8), 10, 8);
  }
  /** Tin loudspeaker for the recorded call. */
  horn(x: number, y: number, z: number): void {
    this.on(K.plain).tube([x, y, z], [x, y, z + 0.15], 0.03, 0.09, 16, rgb(0xc9ccc6));
    this.b.tube([x, y, z - 0.06], [x, y, z], 0.04, 0.04, 12, rgb(0x6a6f72), true);
    this.on(K.iron).tube([x, y, z - 0.02], [x, y - 0.09, z - 0.02], 0.01, 0.01, 5, PIPE);
  }
  cups(x: number, z: number, n: number, col: RGB, y = this.y): void {
    this.on(K.plain);
    for (let i = 0; i < n; i++) this.b.tube([x, y + i * 0.022, z], [x, y + i * 0.022 + 0.09, z], 0.028, 0.038, 12, i % 2 ? col : shade(col, 0.9));
  }
  /** Bunch of leaf vegetables tied at the stalks, lying along z. */
  bunch(x: number, y: number, z: number, col: RGB, dir = 1): void {
    this.on(K.leaf);
    for (let i = 0; i < 5; i++) this.b.tube([x + (i - 2) * 0.012, y + 0.02, z - dir * 0.1], [x + (i - 2) * 0.03, y + 0.035, z + dir * 0.05], 0.006, 0.006, 4, rgb(0xb9cf86));
    for (let i = 0; i < 8; i++) this.b.ball(x + Math.sin(i * 2.4) * 0.055, y + 0.035 + (i % 3) * 0.017, z + dir * (0.05 + (i % 4) * 0.025), 0.036, 0.013, 0.052, shade(col, 0.78 + (i % 4) * 0.14), 8, 5);
    this.on(K.plain).tube([x, y + 0.022, z - dir * 0.05], [x, y + 0.022, z - dir * 0.035], 0.033, 0.033, 9, rgb(0xd9342b));
  }
  /** Shallow open bed with low boards, on a bare chassis. */
  bed(o: { rim?: number; kind?: number; lining?: number } = {}): void {
    const y = this.top, rim = o.rim ?? 0.15, kind = o.kind ?? K.plank;
    this.on(kind).box(0, y - 0.02, 0, W * 2 + 0.04, 0.05, L * 2, this.body, 0, { bottom: true });
    this.on(o.lining ?? K.sheet).box(0, y + 0.012, 0, W * 2 - 0.02, 0.012, L * 2 - 0.04, o.lining === K.timber ? TEAK : STEEL);
    for (const x of [-W - 0.01, W + 0.01]) {
      this.on(kind).box(x, y + rim / 2, 0, 0.03, rim + 0.07, L * 2 + 0.02, this.trim);
      this.b.box(x, y + rim + 0.035, 0, 0.045, 0.02, L * 2 + 0.04, shade(this.body, 0.9));
    }
    for (const z of [-L, L]) this.on(kind).box(0, y + rim / 2, z, W * 2 + 0.02, rim + 0.07, 0.03, this.trim);
    for (const x of [-W * 0.7, W * 0.7]) this.on(K.timber).box(x, y - 0.08, 0, 0.06, 0.08, L * 1.95, shade(TEAK, 0.65), 0, { bottom: true });
    for (const z of [-0.5, 0.5]) this.b.box(0, y - 0.1, z, W * 1.9, 0.05, 0.06, shade(TEAK, 0.6), 0, { bottom: true });
    this.foot = rim + 0.045;
    this.tall = Math.max(this.tall, rim + 0.08);
  }
}

const GREEN = rgb(0x3f8f2f), LEAF = rgb(0x6fa83a), TOFU = rgb(0xf1e2b4), GOLD = rgb(0xd1922f), BROWN = rgb(0x8a4a1f), PEANUT = rgb(0xa5672f);
const KECAP = rgb(0x24120b), SAMBAL = rgb(0xc9231c), VINEGAR = rgb(0xe9e6d2);

/** Every trade's own cart. */
const DESIGNS: Record<string, (k: Kit) => void> = {
  // Blue cabinet, big soup pot at the vendor's end, noodles and meatballs behind glass.
  bakso(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    k.case(-0.2, L - 0.05, 0.5, [0.25]);
    k.pot(0, -0.5, 0.21, 0.27);
    k.plates(-0.2, 0.05, 1); k.heap(K.fried, -0.17, 0.1, 22, [rgb(0xa98c74), rgb(0x99795f)], [0.032, 0.03, 0.032], [0.11, 0.15]);
    k.heap(K.fried, 0.18, 0.1, 9, [rgb(0xb0967e)], [0.05, 0.047, 0.05], [0.1, 0.13]);
    k.bowls(-0.2, 0.55, 5); k.bowls(0.02, 0.55, 5); k.bowls(0.22, 0.55, 4);
    for (const [x, z] of [[-0.2, 0.02], [0, 0.08], [0.2, 0.02], [-0.1, 0.24], [0.12, 0.26]]) k.heap(K.plain, x, z, 6, [rgb(0xe9cb5e), rgb(0xf1da84)], [0.05, 0.022, 0.05], [0.035, 0.035], k.y + 0.255);
    for (const x of [-0.18, 0.02, 0.2]) k.bunch(x, k.y + 0.255, 0.5, GREEN);
    k.bottle(0.32, -0.3, SAMBAL); k.bottle(0.32, -0.38, KECAP); k.bottle(0.32, -0.46, VINEGAR);
    k.roof('terpal', rgb(0xd9342b)); k.bulb(-0.45);
  },
  // Open wooden bed heaped with bunches; bags of spices hang from the rail.
  sayur(k) {
    k.top = 0.76; k.bed({ lining: K.timber }); k.handles(0.7); k.art(0.835, 0.92, W + 0.034, L + 0.024);
    const y = k.y;
    for (let i = 0; i < 6; i++) { k.bunch(-0.28, y + (i % 2) * 0.03, -0.62 + i * 0.13, i % 2 ? GREEN : rgb(0x2f6f24)); k.bunch(-0.13, y + 0.02, -0.6 + i * 0.13, i % 2 ? LEAF : GREEN, -1); }
    k.basket(0.2, -0.55, 0.16, 0.08, y); k.heap(K.leaf, 0.2, -0.55, 15, [rgb(0xd5301f), rgb(0xe0512a)], [0.04, 0.036, 0.04], [0.11, 0.11], y + 0.03);
    k.basket(0.2, -0.2, 0.16, 0.08, y); k.heap(K.leaf, 0.2, -0.2, 18, [rgb(0xb8231a), rgb(0x3f8f2f)], [0.012, 0.012, 0.06], [0.11, 0.09], y + 0.05);
    k.on(K.leaf); for (let i = 0; i < 9; i++) k.b.tube([0.06 + (i % 5) * 0.06, y + 0.03 + Math.floor(i / 5) * 0.04, 0.02], [0.06 + (i % 5) * 0.06, y + 0.03 + Math.floor(i / 5) * 0.04, 0.21], 0.024, 0.008, 9, rgb(0xec7a1c), true);
    for (let i = 0; i < 6; i++) k.b.tube([-0.3 + i * 0.05, y + 0.04 + (i % 2) * 0.04, 0.3], [-0.28 + i * 0.05, y + 0.04 + (i % 2) * 0.04, 0.62], 0.027, 0.022, 10, rgb(0x5a3a7a), true); // aubergine
    for (const [x, z] of [[0.14, 0.38], [0.28, 0.5], [0.13, 0.62]]) k.b.ball(x, y + 0.085, z, 0.1, 0.085, 0.1, rgb(0xa8cf7a), 14, 9), k.b.ball(x, y + 0.1, z, 0.09, 0.085, 0.085, rgb(0xc3dd98), 12, 8);
    k.roof('terpal', rgb(0x2f7fc1), rgb(0xe9e3d3));
    k.bags(-0.66, 0.66, 9, 1.72, [rgb(0xd9b070), rgb(0xb8231a), rgb(0xe9e3d3), rgb(0x8a5a32)]); k.bags(-0.66, 0.66, 7, 1.72, [rgb(0xe9e3d3), rgb(0xd9b070)], -W);
    k.tall = 0.34;
  },
  // Domed steamer the width of the cart.
  siomay(k) {
    k.cabinet({ kind: K.sheet, col: rgb(0xd8dcde) }); k.below(); k.handles(0.9);
    const y = k.y;
    k.pot(0, 0.42, 0.33, 0.2, false);
    k.on(K.weave).tube([0, y + 0.19, 0.42], [0, y + 0.2, 0.42], 0.31, 0.31, 22, BAMBOO, true);
    for (let i = 0; i < 20; i++) { const a = i * 2.4, q = Math.sqrt(i / 20) * 0.27, x = Math.cos(a) * q, z = 0.42 + Math.sin(a) * q; k.on(i % 4 === 3 ? K.leaf : K.fried).tube([x, y + 0.2, z], [x, y + 0.25, z], 0.034, 0.028, 10, [rgb(0xe7d3a6), rgb(0xf0e6cc), rgb(0xe0c48f), rgb(0xa9c777)][i % 4], true); }
    // Lid leaning open against the case.
    k.on(K.sheet).ball(0, y + 0.3, 0.13, 0.31, 0.3, 0.1, STEEL, 22, 10);
    k.on(K.plain).ball(0, y + 0.3, 0.25, 0.025, 0.025, 0.025, DARK, 8, 6);
    k.case(-0.42, 0.0, 0.42, [0.2]); k.plates(-0.2, -0.2, 7); k.plates(0.05, -0.2, 6); k.jar(0.24, -0.25, 0.06, 0.13, PEANUT, RED);
    k.heap(K.fried, 0, -0.2, 12, [TOFU, rgb(0xe0c48f)], [0.045, 0.035, 0.045], [0.22, 0.12], y + 0.205);
    k.pot(-0.17, -0.6, 0.12, 0.15); k.bottle(0.12, -0.55, KECAP); k.bottle(0.21, -0.55, SAMBAL); k.bottle(0.3, -0.55, SAMBAL);
    k.tall = 0.62; k.roof('terpal', rgb(0x2a7f4f), rgb(0xf4c430)); k.bulb(-0.55);
  },
  // Varnished teak with carved boards under the roof, the pride of the street.
  mieayam(k) {
    k.cabinet({ kind: K.timber, col: TEAK, counter: K.sheet }); k.below(); k.handles(0.9, K.timber, shade(TEAK, 0.8));
    k.case(-0.18, L - 0.05, 0.55, [0.27], K.timber, TEAK);
    for (let i = 0; i < 10; i++) { const x = -0.27 + (i % 5) * 0.135, z = 0.12 + Math.floor(i / 5) * 0.17; k.heap(K.plain, x, z, 7, [rgb(0xe8c43e), rgb(0xf3dc78), rgb(0xd9ad2c)], [0.055, 0.02, 0.05], [0.026, 0.03], k.y + 0.275); }
    k.bowls(-0.24, 0.5, 6); k.bowls(-0.03, 0.5, 6); k.jar(0.22, 0.5, 0.08, 0.17, rgb(0xd9a24a), RED); k.jar(0.22, 0.28, 0.08, 0.17, rgb(0xe8c88a), rgb(0x2a63b8));
    k.tray(-0.12, 0.13, 0.4, 0.24); k.heap(K.fried, -0.12, 0.13, 24, [BROWN, rgb(0xa5622a), GREEN], [0.025, 0.018, 0.025], [0.17, 0.09], k.y + 0.012);
    for (const x of [-0.16, 0.05, 0.24]) k.bunch(x, k.y + 0.28, 0.55, GREEN);
    k.pot(-0.09, -0.48, 0.2, 0.25); k.on(K.sheet).tube([0.19, k.y + 0.2, -0.55], [0.3, k.y + 0.4, -0.68], 0.008, 0.008, 5, STEEL); k.b.ball(0.18, k.y + 0.17, -0.54, 0.06, 0.07, 0.06, STEEL, 12, 6, Math.PI / 2, Math.PI);
    k.bottle(0.32, -0.28, KECAP); k.bottle(0.32, -0.36, SAMBAL);
    k.roof('papan', rgb(0x1f5fa8), rgb(0xf4c430)); k.bulb(-0.45);
  },
  // Wok of oil, draining rack, a glass box heaped with fritters.
  gorengan(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    k.wok(-0.05, -0.47, 0.29, GOLD); k.case(0.0, L - 0.05, 0.4, [0.19]);
    const y = k.y;
    k.tray(-0.17, 0.38, 0.33, 0.66); k.tray(0.18, 0.38, 0.33, 0.66);
    k.heap(K.fried, -0.17, 0.22, 20, [GOLD, rgb(0xc07a22), rgb(0xdaa045)], [0.055, 0.026, 0.05], [0.12, 0.14], y + 0.012);
    k.heap(K.fried, -0.17, 0.54, 16, [rgb(0xd9b065), rgb(0xc99548)], [0.035, 0.022, 0.07], [0.12, 0.12], y + 0.012);
    k.heap(K.fried, 0.18, 0.22, 16, [rgb(0xdba63c), rgb(0xe8c06a)], [0.04, 0.036, 0.04], [0.12, 0.14], y + 0.012);
    k.heap(K.fried, 0.18, 0.54, 18, [rgb(0xb5701f), rgb(0xcf8e34)], [0.026, 0.024, 0.085], [0.12, 0.1], y + 0.012);
    k.heap(K.fried, 0, 0.38, 34, [GOLD, rgb(0xc58528), rgb(0xe0b05a)], [0.05, 0.022, 0.05], [0.3, 0.32], y + 0.2);
    k.heap(K.leaf, 0.3, -0.2, 9, [rgb(0x3f8f2f), rgb(0x79b340)], [0.01, 0.01, 0.03], [0.04, 0.05]);
    k.roof('seng', rgb(0x2d7a94)); k.bulb(-0.4);
  },
  // Madurese boat-shaped cart, prow and stern curling up, a long charcoal grill.
  sate(k) {
    const y1 = k.top, N = 16, col = rgb(0x8c2a1c), gold = rgb(0xd9a52a);
    const at = (i: number) => { const u = (i / N) * 2 - 1, q = Math.abs(u) ** 4; return { z: u * (L + 0.05), w: W * (1 - q * 0.62), hi: y1 + 0.035 + q * 0.32, lo: 0.52 + q * 0.3 }; };
    const rings: V3[][] = [];
    for (let i = 0; i <= N; i++) { const { z, w, hi, lo } = at(i); rings.push([[-w, hi, z], [-w * 0.97, (hi + lo) / 2, z], [-w * 0.72, lo, z], [w * 0.72, lo, z], [w * 0.97, (hi + lo) / 2, z], [w, hi, z]]); }
    k.on(K.plank).loft(rings, (_, p) => (p === 0 || p === 5 ? shade(col, 1.15) : col), false);
    for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1); for (const e of [-1, 1]) { k.on(K.timber).tube([e * a.w, a.hi, a.z], [e * b.w, b.hi, b.z], 0.019, 0.019, 7, gold); k.on(K.plain).tube([e * a.w * 0.96, a.lo + 0.08, a.z], [e * b.w * 0.96, b.lo + 0.08, b.z], 0.009, 0.009, 5, gold); } }
    for (const e of [-1, 1]) {
      const z = e * (L + 0.05), w = at(0).w;
      k.on(K.plank).quad([-w * 0.72, at(0).lo, z], [w * 0.72, at(0).lo, z], [w, at(0).hi, z], [-w, at(0).hi, z], col);
      k.on(K.timber).tube([0, at(0).lo, z], [0, at(0).hi + 0.05, z + e * 0.03], 0.026, 0.022, 8, gold);
      k.b.tube([0, at(0).hi + 0.05, z + e * 0.03], [0, at(0).hi + 0.13, z - e * 0.02], 0.022, 0.015, 8, gold);
      k.b.ball(0, at(0).hi + 0.14, z - e * 0.03, 0.035, 0.035, 0.035, gold, 10, 8);
    }
    k.on(K.timber).box(0, y1 - 0.0, 0, W * 1.86, 0.03, L * 1.62, TEAK);
    for (const [z, x] of [[-0.3, W * 0.9], [0.3, W * 0.9]] as const) k.on(K.iron).box(0, 0.5, z, x * 1.5, 0.04, 0.05, PIPE);
    k.below(false); k.handles(0.86, K.timber, shade(TEAK, 0.8)); k.art(0.755, 1.1, W + 0.006, L + 0.075);
    // Grill: tin trough, glowing coals, skewers across it.
    const y = k.y;
    k.on(K.black).box(-0.02, y + 0.012, -0.32, 0.46, 0.02, 0.66, SOOT);
    for (const x of [-0.25, 0.21]) k.b.box(x, y + 0.075, -0.32, 0.014, 0.15, 0.66, SOOT);
    for (const z of [-0.65, 0.01]) k.b.box(-0.02, y + 0.075, z, 0.47, 0.15, 0.014, SOOT);
    for (let i = 0; i < 46; i++) { const hot = i % 3; k.on(hot ? K.glow : K.black).ball(-0.2 + ((i * 0.137) % 0.38), y + 0.075, -0.61 + ((i * 0.0713) % 0.58), 0.03, 0.022, 0.028, hot === 1 ? rgb(0xd9380c) : hot ? rgb(0xff7a1c) : SOOT, 6, 4); }
    for (let i = 0; i < 14; i++) {
      const z = -0.6 + i * 0.043;
      k.on(K.timber).tube([-0.24, y + 0.158, z], [0.33, y + 0.158, z], 0.0035, 0.0035, 4, BAMBOO);
      for (const x of [-0.17, -0.12, -0.07, -0.02]) k.on(K.fried).ball(x, y + 0.162, z, 0.026, 0.015, 0.018, [BROWN, rgb(0x6e3416), rgb(0xa45a26)][i % 3], 8, 5);
    }
    // Raw skewers, rice cakes, sauce, the bamboo fan.
    k.plates(-0.2, 0.18, 8); k.tray(0.15, 0.18, 0.28, 0.24);
    for (let i = 0; i < 9; i++) { k.on(K.timber).tube([0.04, y + 0.03 + (i % 3) * 0.02, 0.1 + i * 0.02], [0.33, y + 0.03 + (i % 3) * 0.02, 0.1 + i * 0.02], 0.003, 0.003, 4, BAMBOO); k.on(K.fried).ball(0.12, y + 0.034 + (i % 3) * 0.02, 0.1 + i * 0.02, 0.07, 0.014, 0.014, rgb(0xd98f78), 8, 5); }
    for (let i = 0; i < 5; i++) k.on(K.leaf).tube([-0.24 + (i % 3) * 0.075, y + 0.035 + Math.floor(i / 3) * 0.06, 0.36], [-0.24 + (i % 3) * 0.075, y + 0.035 + Math.floor(i / 3) * 0.06, 0.55], 0.033, 0.033, 10, rgb(0x77853c), true);
    k.pot(0.14, 0.46, 0.12, 0.13, false); k.on(K.fried).tube([0.14, y + 0.11, 0.46], [0.14, y + 0.115, 0.46], 0.115, 0.115, 16, PEANUT, true);
    k.bottle(0.3, 0.36, KECAP); k.bottle(0.3, 0.55, KECAP);
    k.on(K.weave).box(0.3, y + 0.17, 0.06, 0.012, 0.2, 0.2, BAMBOO); k.on(K.timber).tube([0.3, y + 0.0, 0.06], [0.3, y + 0.1, 0.06], 0.009, 0.009, 6, TEAK);
    k.tall = 0.36;
  },
  // Wok over a roaring burner, eggs and greens behind glass, crackers in a tin.
  nasgor(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    k.wok(-0.03, -0.46, 0.28, rgb(0xd9893a), rgb(0xb8692a)); k.heap(K.fried, -0.03, -0.46, 46, [rgb(0xd98a35), rgb(0xe8a552), rgb(0xc4702a), rgb(0x6aa83a)], [0.02, 0.012, 0.02], [0.17, 0.17], k.y + 0.185);
    k.case(0.02, L - 0.05, 0.46, [0.22]);
    const y = k.y;
    k.tray(-0.18, 0.3, 0.3, 0.4, y, K.card, rgb(0xb9ae98)); k.heap(K.clay, -0.18, 0.3, 26, [rgb(0xc98d63), rgb(0xd9a27a)], [0.024, 0.031, 0.024], [0.12, 0.16], y + 0.012);
    k.plates(0.16, 0.22, 9); k.plates(0.16, 0.47, 8); k.bowls(-0.18, 0.64, 4);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) k.bunch(x, y + 0.225, 0.22, x < 0 ? GREEN : LEAF);
    for (let i = 0; i < 6; i++) k.heap(K.plain, -0.25 + (i % 3) * 0.24, 0.47 + Math.floor(i / 3) * 0.17, 6, [rgb(0xe8c84a), rgb(0xf1dd90)], [0.05, 0.02, 0.05], [0.03, 0.03], y + 0.225);
    k.bottle(0.33, -0.12, KECAP); k.bottle(0.33, -0.2, SAMBAL); k.jar(-0.3, -0.1, 0.055, 0.12, rgb(0xb8231a), RED, K.leaf);
    k.roof('terpal', rgb(0xb8191f), rgb(0xf4c430)); k.bags(0.0, 0.66, 5, 1.8, [rgb(0xf2dfc0)]); k.bulb(-0.4);
  },
  // White cart, a deep porridge pot sunk in it, a row of topping jars.
  bubur(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    k.pot(0, -0.46, 0.27, 0.2, false); const y = k.y;
    k.on(K.foam).tube([0, y + 0.17, -0.46], [0, y + 0.175, -0.46], 0.26, 0.26, 22, rgb(0xf6eeda), true);
    k.on(K.sheet).tube([0.05, y + 0.17, -0.42], [0.26, y + 0.4, -0.58], 0.009, 0.009, 6, STEEL);
    k.case(-0.1, L - 0.05, 0.48, [0.23]);
    const fills = [rgb(0xc58a3a), rgb(0xd9b070), rgb(0x7a3f1a), rgb(0xe3c78c)], lids = [RED, rgb(0x2a63b8), rgb(0x2f9e44), rgb(0xf2c230)];
    for (let i = 0; i < 8; i++) k.jar(-0.25 + (i % 4) * 0.165, 0.08 + Math.floor(i / 4) * 0.17, 0.062, 0.14, fills[(i * 3) % 4], lids[i % 4], K.fried, y + 0.235);
    k.heap(K.fried, 0, 0.58, 14, [GOLD, rgb(0xc07a22)], [0.022, 0.02, 0.1], [0.24, 0.07], y + 0.235);
    k.bowls(-0.24, 0.1, 6); k.bowls(-0.04, 0.1, 6); k.bowls(0.18, 0.1, 5); k.tray(0, 0.5, 0.62, 0.36); k.heap(K.fried, -0.14, 0.5, 20, [rgb(0xd9a45a), rgb(0xe8c48a)], [0.03, 0.014, 0.02], [0.13, 0.13], y + 0.012); k.heap(K.leaf, 0.17, 0.5, 20, [GREEN, LEAF], [0.02, 0.009, 0.02], [0.11, 0.13], y + 0.012);
    k.bottle(0.33, -0.17, KECAP); k.bottle(-0.33, -0.17, SAMBAL);
    k.roof('papan', rgb(0x3a8fd9), WHITE); k.bags(-0.1, 0.66, 6, 1.76, [rgb(0xe8622a), rgb(0xf2dfc0)]); k.bulb(-0.4);
  },
  // Closed glass box of shelves, all bread, with a loudspeaker on top.
  roti(k) {
    k.cabinet(); k.handles(0.9);
    k.case(-L + 0.05, L - 0.05, 0.78, [0.26, 0.52], K.timber, shade(TEAK, 1.1));
    const y = k.y, cols = [rgb(0xc98336), rgb(0xe0ac58), rgb(0xb06a26), rgb(0xe9c17c)];
    for (let s = 0; s < 3; s++) for (let i = 0; i < 18; i++) {
      const x = -0.25 + (i % 3) * 0.25, z = -0.64 + Math.floor(i / 3) * 0.256, q = y + s * 0.26 + 0.008, c = cols[(i * 5 + s * 3) % 4];
      if ((i + s) % 4 === 3) { k.on(K.fried).box(x, q + 0.05, z, 0.11, 0.1, 0.19, c); k.on(K.plain).box(x, q + 0.045, z, 0.113, 0.045, 0.193, [RED, rgb(0x2a63b8), rgb(0xf2c230)][i % 3]); } // packed loaves
      else { k.on(K.fried).ball(x, q + 0.02, z, 0.085, 0.058, i % 2 ? 0.085 : 0.11, c, 14, 7, 0, Math.PI / 1.7); if (i % 5 === 0) for (const d of [-0.05, 0, 0.05]) k.b.box(x, q + 0.074, z + d, 0.09, 0.008, 0.012, KECAP); }
    }
    // Sloping lid with a rack on it.
    k.on(K.plank).box(0, y + 0.83, 0, W * 2 + 0.14, 0.035, L * 2 + 0.1, k.body); k.b.box(0, y + 0.855, 0, W * 2 + 0.16, 0.018, L * 2 + 0.12, k.trim);
    k.horn(0, y + 0.98, L - 0.3); k.on(K.card).box(0.05, y + 0.93, -0.3, 0.4, 0.13, 0.42, rgb(0xb98a58), 0.1);
    k.tall = 0.88;
  },
  // Bright yellow: tofu balls bobbing in oil, a glass drum full of them, the loudspeaker.
  tahubulat(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    k.wok(0, -0.45, 0.31, null); const y = k.y;
    k.on(K.plain).tube([0, y + 0.17, -0.45], [0, y + 0.175, -0.45], 0.28, 0.28, 20, rgb(0xb0701c), true);
    k.heap(K.fried, 0, -0.45, 30, [rgb(0xe3a63a), rgb(0xd4922a)], [0.036, 0.034, 0.036], [0.24, 0.24], y + 0.155);
    k.case(0.02, L - 0.05, 0.42); k.tray(0, 0.4, 0.66, 0.66);
    k.heap(K.fried, 0, 0.4, 90, [rgb(0xe6ad42), rgb(0xd9982e), rgb(0xefc164)], [0.04, 0.038, 0.04], [0.28, 0.28], y + 0.01);
    for (let i = 0; i < 3; i++) k.on(K.card).box(0.3, y + 0.06, -0.08 - i * 0.012, 0.11, 0.13, 0.008, rgb(0xcaa36a)); // paper bags
    k.jar(-0.3, -0.07, 0.05, 0.12, rgb(0xc9461c), rgb(0xf2c230));
    k.horn(0.0, 1.88, L - 0.1); k.roof('seng', rgb(0xc0161c)); k.bulb(-0.4);
  },
  // Small pink cart built round one steaming pot, sauces in squeeze bottles, parasol.
  cilok(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    const y = k.y;
    k.pot(0, 0.12, 0.3, 0.17, false); k.on(K.plain).tube([0, y + 0.14, 0.12], [0, y + 0.145, 0.12], 0.28, 0.28, 20, rgb(0xd9cdb0), true);
    k.heap(K.plain, 0, 0.12, 50, [rgb(0xe9dcc0), rgb(0xf2e9d3), rgb(0xd9c8a4)], [0.036, 0.034, 0.036], [0.24, 0.24], y + 0.12);
    k.case(0.47, L - 0.05, 0.3); k.heap(K.plain, 0, 0.62, 14, [rgb(0xe9dcc0)], [0.04, 0.036, 0.04], [0.26, 0.09]);
    for (const [i, c] of [SAMBAL, rgb(0xe8942a), KECAP, SAMBAL, PEANUT].entries()) k.bottle(-0.28 + i * 0.1, -0.42, c, 0.21);
    k.on(K.plain).tube([0.28, y, -0.4], [0.28, y + 0.1, -0.4], 0.04, 0.045, 12, rgb(0x2a63b8)); for (let i = 0; i < 9; i++) k.on(K.timber).tube([0.28, y + 0.02, -0.4], [0.28 + Math.sin(i) * 0.04, y + 0.22, -0.4 + Math.cos(i) * 0.04], 0.0028, 0.0028, 4, BAMBOO);
    k.pot(-0.05, -0.62, 0.12, 0.12); for (let i = 0; i < 3; i++) k.on(K.plain).box(0.27, y + 0.02 + i * 0.012, -0.62, 0.14, 0.01, 0.2, WHITE);
    k.tall = 0.36; k.parasol(-0.24, rgb(0x2e9b5f), rgb(0xf2c230));
  },
  // Insulated ice box with two hatches, cones, a brass bell and a parasol.
  eskrim(k) {
    k.top = 0.98; const y = k.y, c = k.body;
    k.on(K.plain).box(0, 0.73, 0.05, W * 2, 0.5, L * 1.78, c, 0, { bottom: true });
    for (const h of [0.5, 0.965]) k.b.box(0, h, 0.05, W * 2 + 0.025, 0.045, L * 1.78 + 0.025, k.trim);
    k.on(K.sheet).box(0, 0.992, 0.05, W * 2 + 0.01, 0.024, L * 1.78, STEEL);
    k.on(K.timber).box(0, 0.45, 0.05, W * 1.6, 0.05, L * 1.7, shade(TEAK, 0.6), 0, { bottom: true });
    for (const z of [-0.12, 0.4]) { k.on(K.plain).box(0, y + 0.012, z, W * 1.5, 0.035, 0.42, rgb(0x2fa6da)); k.on(K.sheet).tube([-0.06, y + 0.05, z], [0.06, y + 0.05, z], 0.009, 0.009, 6, STEEL); k.on(K.rubber).box(0, y - 0.002, z, W * 1.54, 0.012, 0.44, DARK); }
    k.handles(0.9); k.art(0.735, 1.4, W + 0.012, L * 0.89 + 0.062, 0.05);
    for (let j = 0; j < 3; j++) { k.on(K.weave); for (let i = 0; i < 6; i++) k.b.tube([-0.24 + j * 0.09, y + i * 0.03, 0.7], [-0.24 + j * 0.09, y + i * 0.03 + 0.13, 0.7], 0.008, 0.033, 12, rgb(0xd9a04e)); } // cones
    k.on(K.plain); for (const [x, a] of [[0.1, 0xf7a8c0], [0.19, 0x6a3c22], [0.28, 0xfff0c0]] as const) { k.on(K.weave).tube([x, y + 0.02, 0.7], [x, y + 0.13, 0.7], 0.008, 0.033, 12, rgb(0xd9a04e)); k.on(K.foam).ball(x, y + 0.155, 0.7, 0.042, 0.042, 0.042, rgb(a), 12, 8); }
    k.on(K.sheet).ball(0.3, y + 0.07, -0.46, 0.05, 0.07, 0.05, rgb(0xd9a52a), 14, 7, 0, Math.PI / 1.8); k.on(K.timber).tube([0.3, y + 0.13, -0.46], [0.3, y + 0.2, -0.46], 0.012, 0.012, 7, TEAK); // bell
    k.horn(-0.26, y + 0.1, -0.5); k.tall = 0.33; k.parasol(-L + 0.2, rgb(0xe8452c));
  },
  // Glass case on crushed ice: slices standing in rows, whole fruit on the counter.
  buah(k) {
    k.cabinet(); k.below(false); k.handles(0.9);
    k.case(-0.28, L - 0.05, 0.46); const y = k.y;
    k.on(K.foam).box(0, y + 0.03, 0.24, W * 1.86, 0.06, 0.98, rgb(0xe4f0f4)); k.heap(K.foam, 0, 0.24, 60, [rgb(0xeaf5f8), rgb(0xd5e8ee)], [0.03, 0.016, 0.03], [0.32, 0.46], y + 0.052);
    for (let i = 0; i < 7; i++) { // watermelon wedges
      const z = -0.2 + i * 0.05;
      k.on(K.leaf).tube([-0.2, y + 0.16, z], [-0.2, y + 0.16, z + 0.03], 0.115, 0.115, 18, rgb(0x2f7a30), true);
      k.on(K.foam).tube([-0.2, y + 0.16, z - 0.001], [-0.2, y + 0.16, z + 0.031], 0.106, 0.106, 18, rgb(0xe9efcf), true);
      k.on(K.plain).tube([-0.2, y + 0.16, z - 0.002], [-0.2, y + 0.16, z + 0.032], 0.097, 0.097, 18, rgb(0xd92c3a), true);
    }
    for (const [x, z, a, b] of [[0.12, -0.12, 0xf0c22a, 0xd99a1c], [0.12, 0.2, 0xf08a36, 0xd96a1c], [0.12, 0.5, 0xb8dc7a, 0x8fbf50], [-0.2, 0.42, 0xf6e27a, 0xe0b83a]] as const) for (let i = 0; i < 10; i++) k.on(K.leaf).box(x + (i % 2) * 0.14 - 0.02, y + 0.12 + (i % 3) * 0.012, z + Math.floor(i / 2) * 0.053 - 0.05, 0.12, 0.12, 0.036, i % 2 ? rgb(a) : rgb(b), 0.06 * (i % 3));
    for (const [x, z] of [[-0.24, -0.42], [0.02, -0.4]]) { k.on(K.leaf).ball(x, y + 0.115, z, 0.125, 0.115, 0.125, rgb(0x2f7a30), 18, 12); for (let i = 0; i < 6; i++) k.b.tube([x + Math.sin(i * 1.05) * 0.127, y + 0.115, z + Math.cos(i * 1.05) * 0.127], [x + Math.sin(i * 1.05) * 0.05, y + 0.225, z + Math.cos(i * 1.05) * 0.05], 0.009, 0.004, 4, rgb(0x9dbf6a)); }
    for (const x of [-0.1, 0.22]) { k.on(K.weave).tube([x, y, -0.66], [x, y + 0.19, -0.66], 0.062, 0.056, 14, rgb(0xc98a24), true); k.on(K.leaf); for (let i = 0; i < 9; i++) k.b.tube([x, y + 0.19, -0.66], [x + Math.sin(i * 2.4) * 0.07, y + 0.29 + (i % 3) * 0.03, -0.66 + Math.cos(i * 2.4) * 0.07], 0.013, 0.002, 4, rgb(0x4f8a34)); }
    k.on(K.timber).box(0.25, y + 0.012, -0.42, 0.22, 0.024, 0.28, rgb(0xc99a62)); k.on(K.sheet).box(0.24, y + 0.03, -0.42, 0.035, 0.004, 0.2, STEEL);
    k.tall = 0.52; k.roof('terpal', rgb(0xf28c1b), rgb(0xe9f2df)); k.bulb(-0.4);
  },
  batagor(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    k.wok(-0.04, -0.47, 0.28, rgb(0xd19a42)); k.case(-0.02, L - 0.05, 0.44, [0.21]); const y = k.y;
    k.tray(0, 0.24, 0.66, 0.42); k.heap(K.fried, 0, 0.24, 34, [rgb(0xc98a32), rgb(0xdfae5c), rgb(0xb8742a)], [0.05, 0.034, 0.042], [0.28, 0.17], y + 0.012);
    k.pot(-0.16, 0.6, 0.11, 0.11, false); k.on(K.fried).tube([-0.16, y + 0.095, 0.6], [-0.16, y + 0.1, 0.6], 0.105, 0.105, 16, PEANUT, true); k.plates(0.14, 0.6, 8);
    k.heap(K.fried, 0, 0.38, 26, [TOFU, rgb(0xd9a24a), rgb(0xe8c68a)], [0.045, 0.04, 0.045], [0.28, 0.28], y + 0.215);
    k.bottle(0.33, -0.14, KECAP); k.bottle(0.33, -0.23, SAMBAL); k.jar(-0.31, -0.12, 0.05, 0.11, PEANUT, rgb(0x2a63b8));
    k.roof('terpal', rgb(0x1f3e8a), rgb(0xf4c430)); k.bulb(-0.4);
  },
  // Welded angle-iron rack on motorbike wheels, two layers of green tanks.
  gas(k) {
    k.top = 0.56; k.wheel = { r: 0.27, x: W + 0.09, z: 0.12, moto: true };
    k.on(K.plate).box(0, k.top, 0, W * 2 + 0.04, 0.03, L * 2, STEEL, 0, { bottom: true });
    const blue = rgb(0x2f5f8f);
    for (const x of [-W, W]) { for (const z of [-L + 0.03, -0.27, 0.27, L - 0.03]) k.on(K.iron).box(x, k.top + 0.34, z, 0.032, 0.7, 0.032, blue); for (const y of [-0.03, 0.34, 0.69]) k.b.box(x, k.top + y, 0, 0.03, 0.03, L * 2, blue); }
    for (const z of [-L + 0.03, L - 0.03]) for (const y of [-0.03, 0.34, 0.69]) k.on(K.iron).box(0, k.top + y, z, W * 2, 0.03, 0.03, blue);
    k.handles(k.top + 0.1, K.iron, blue); k.art(k.top + 0.52, 0.9, W + 0.022, L + 0.0);
    for (const ly of [0, 1]) for (let i = 0; i < 10; i++) if (ly === 0 || i !== 7) k.tank(-0.18 + (i % 2) * 0.36, k.top + 0.015 + ly * 0.325, -0.62 + Math.floor(i / 2) * 0.31);
    k.on(K.plain).tube([0, k.top + 0.71, -0.62], [0, k.top + 0.71, -0.5], 0.05, 0.05, 12, rgb(0x2b2d31), true); k.tall = 0.72;
  },
  // Blue bottles lying in a wooden rack, caps out.
  galon(k) {
    k.top = 0.52; k.wheel = { r: 0.27, x: W + 0.09, z: 0.12, moto: true };
    k.on(K.plank).box(0, k.top, 0, W * 2 + 0.04, 0.04, L * 2, k.body, 0, { bottom: true });
    for (const x of [-W, W]) { for (const z of [-L + 0.03, 0, L - 0.03]) k.on(K.timber).box(x, k.top + 0.36, z, 0.045, 0.72, 0.045, TEAK); for (const y of [0.12, 0.74]) k.on(K.plank).box(x, k.top + y, 0, 0.03, 0.1, L * 2 + 0.02, k.body); }
    for (const z of [-L + 0.02, L - 0.02]) k.on(K.plank).box(0, k.top + 0.12, z, W * 2, 0.1, 0.03, k.body);
    k.handles(k.top + 0.12, K.timber, TEAK); k.art(k.top + 0.74, 0.72, W + 0.022, L + 0.012);
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? 0.185 : -0.185, z = -0.52 + Math.floor(i / 2) * 0.52, y = k.top + 0.02, c = rgb(0x4d9fe0);
      k.on(K.plain).tube([x, y, z], [x, y + 0.03, z], 0.13, 0.14, 18, c, true);
      for (let r = 0; r < 4; r++) { k.b.tube([x, y + 0.03 + r * 0.085, z], [x, y + 0.095 + r * 0.085, z], 0.14, 0.14, 18, shade(c, 1.1)); k.b.tube([x, y + 0.095 + r * 0.085, z], [x, y + 0.115 + r * 0.085, z], 0.132, 0.132, 18, shade(c, 0.75)); }
      k.b.ball(x, y + 0.37, z, 0.14, 0.09, 0.14, c, 18, 6, 0, Math.PI / 2); k.b.tube([x, y + 0.44, z], [x, y + 0.5, z], 0.034, 0.034, 12, c); k.b.tube([x, y + 0.485, z], [x, y + 0.53, z], 0.04, 0.038, 12, rgb(0x2255c0), true);
      k.b.tube([x, y + 0.15, z], [x, y + 0.24, z], 0.1425, 0.1425, 18, WHITE);
    }
    k.tall = 0.6;
  },
  // Stone mortar on the counter, rice cakes and tofu behind glass, crackers overhead.
  ketoprak(k) {
    k.cabinet(); k.below(); k.handles(0.9);
    k.mortar(-0.04, -0.46); k.case(-0.16, L - 0.05, 0.48, [0.23]); const y = k.y;
    k.heap(K.fried, -0.17, 0.08, 20, [rgb(0xd19c44), rgb(0xe2b763)], [0.045, 0.035, 0.045], [0.13, 0.16], y); k.plates(0.18, 0.08, 9); k.plates(0.18, 0.34, 8);
    for (let i = 0; i < 6; i++) k.on(K.leaf).tube([-0.29 + (i % 3) * 0.085, y + 0.04 + Math.floor(i / 3) * 0.07, 0.4], [-0.29 + (i % 3) * 0.085, y + 0.04 + Math.floor(i / 3) * 0.07, 0.66], 0.038, 0.038, 12, rgb(0x73803c), true);
    k.basket(-0.17, 0.15, 0.15, 0.06, y + 0.235); k.heap(K.plain, -0.17, 0.15, 22, [rgb(0xf6f3ea), rgb(0xe6e2d4)], [0.055, 0.012, 0.05], [0.09, 0.09], y + 0.25);
    k.basket(0.17, 0.15, 0.15, 0.06, y + 0.235); k.heap(K.leaf, 0.17, 0.15, 30, [rgb(0xe9ecc8), rgb(0xd5dfa0)], [0.007, 0.007, 0.04], [0.11, 0.09], y + 0.26);
    k.jar(-0.18, 0.5, 0.085, 0.15, PEANUT, RED, K.fried, y + 0.235); k.jar(0.05, 0.5, 0.075, 0.15, rgb(0xd9a45a), rgb(0x2a63b8), K.fried, y + 0.235); for (const x of [0.2, 0.28]) k.bunch(x, y + 0.235, 0.52, GREEN);
    k.bottle(0.28, -0.38, KECAP); k.bottle(0.28, -0.47, KECAP); k.plates(-0.28, -0.32, 3); k.heap(K.leaf, 0.22, -0.63, 10, [rgb(0xb8231a), LEAF], [0.012, 0.012, 0.03], [0.08, 0.06]);
    k.roof('papan', rgb(0xb8322a), rgb(0xf0ece2)); k.bags(-0.6, 0.66, 9, 1.77, [rgb(0xf2dfc0), rgb(0xe9b45a)]); k.bulb(-0.4);
  },
  // Black and orange, two heavy round pans, a tall sign board over the front.
  martabak(k) {
    k.cabinet(); k.below(); k.handles(0.9); const y = k.y;
    for (const [x, z, on] of [[0, -0.55, true], [0, -0.03, false]] as const) {
      const h = k.burner(x, z, 0.17);
      k.on(K.black).tube([x, h, z], [x, h + 0.055, z], 0.235, 0.245, 24, SOOT); k.b.tube([x, h + 0.004, z], [x, h + 0.012, z], 0.235, 0.235, 24, SOOT, true); k.b.box(x + 0.27, h + 0.035, z, 0.1, 0.025, 0.035, SOOT);
      if (on) { k.on(K.fried).tube([x, h + 0.012, z], [x, h + 0.04, z], 0.225, 0.225, 24, rgb(0xe0a640), true); k.on(K.foam); for (let i = 0; i < 26; i++) k.b.ball(x + Math.cos(i * 2.4) * Math.sqrt(i / 26) * 0.2, h + 0.041, z + Math.sin(i * 2.4) * Math.sqrt(i / 26) * 0.2, 0.012, 0.004, 0.012, rgb(0xb9782a), 6, 4); }
      else { k.on(K.sheet).ball(x, h + 0.055, z, 0.245, 0.08, 0.245, STEEL, 24, 6, 0, Math.PI / 2); k.on(K.plain).ball(x, h + 0.145, z, 0.022, 0.02, 0.022, DARK, 8, 6); }
    }
    k.case(0.29, L - 0.05, 0.42, [0.2]);
    for (const [i, c] of [rgb(0x4a2412), rgb(0xf2cf5a), PEANUT, rgb(0xe9dcc0)].entries()) k.jar(-0.26 + i * 0.17, 0.4, 0.062, 0.12, c, [RED, rgb(0xf2c230), rgb(0x2a63b8), WHITE][i], K.fried);
    k.heap(K.clay, 0, 0.62, 24, [rgb(0xc98d63), rgb(0xd9a27a)], [0.024, 0.031, 0.024], [0.28, 0.08], y);
    for (let i = 0; i < 6; i++) k.on(K.card).box(i % 2 ? 0.17 : -0.17, y + 0.235 + Math.floor(i / 2) * 0.05, 0.53, 0.24, 0.045, 0.24, i % 2 ? rgb(0xf0ead8) : rgb(0xf28c1b));
    k.roof('papan', rgb(0x141414), rgb(0xff9f1c)); k.bulb(-0.55); k.bulb(0.0);
    k.on(K.plank).box(0, 2.24, L + 0.14, 0.86, 0.3, 0.03, rgb(0x141414)); const uv = panelUV(k.t, true); k.s.quad([-0.29, 2.1, L + 0.158], [0.29, 2.1, L + 0.158], [0.29, 2.39, L + 0.158], [-0.29, 2.39, L + 0.158], WHITE, uv);
  },
  // Wooden bed with tofu in water tubs and tempe in leaf and plastic.
  tahutempe(k) {
    k.top = 0.74; k.bed({ kind: K.timber, lining: K.timber }); k.handles(0.7); k.art(0.815, 0.92, W + 0.034, L + 0.024); const y = k.y;
    for (const z of [-0.5, 0.0]) { k.tray(0, z, 0.7, 0.44, y, K.plain, rgb(0x2f6aa8), 0.2); k.on(K.plain).box(0, y + 0.15, z, 0.68, 0.006, 0.42, rgb(0xb9cdd0)); for (let i = 0; i < 20; i++) k.on(K.foam).box(-0.27 + (i % 5) * 0.135, y + 0.14 + ((i * 7) % 3) * 0.012, z - 0.15 + Math.floor(i / 5) * 0.1, 0.105, 0.06, 0.078, z < -0.2 ? (i % 6 ? rgb(0xf7f1dc) : rgb(0xefe3bb)) : rgb(0xe6b93a), ((i % 3) - 1) * 0.06); }
    for (let i = 0; i < 24; i++) { const row = Math.floor(i / 8), x = -0.28 + (i % 4) * 0.185, z = 0.4 + Math.floor((i % 8) / 4) * 0.2, q = y + 0.035 + row * 0.055; if (i % 5 === 2) { k.on(K.leaf).box(x, q, z, 0.15, 0.05, 0.17, rgb(0x5f8a35)); k.on(K.weave).box(x, q + 0.002, z, 0.012, 0.054, 0.174, BAMBOO); } else k.on(K.clay).box(x, q, z, 0.16, 0.048, 0.175, i % 2 ? rgb(0xd9c08e) : rgb(0xe6d5ab)); }
    k.tall = 0.3; k.roof('seng', rgb(0x7f8f86), WHITE, 1.93);
  },
  // Rack of corked bottles in all the colours of the roots, a woven basket, glasses.
  jamu(k) {
    k.top = 0.9; k.cabinet({ kind: K.timber, col: TEAK, counter: K.timber }); k.below(false); k.handles(0.86, K.timber, shade(TEAK, 0.8)); const y = k.y;
    const herbs = [rgb(0xe0a31a), rgb(0x7a3f16), rgb(0xd9cfa2), rgb(0x55782a), rgb(0xb8571c)];
    k.on(K.weave).box(0, y + 0.06, 0.32, 0.66, 0.12, 0.74, BAMBOO); k.on(K.timber).box(0, y + 0.122, 0.32, 0.68, 0.02, 0.76, shade(BAMBOO, 0.8));
    for (let i = 0; i < 20; i++) { const x = -0.245 + (i % 4) * 0.163, z = 0.05 + Math.floor(i / 4) * 0.135, c = herbs[(i * 3 + Math.floor(i / 4)) % 5]; k.on(K.plain).tube([x, y + 0.13, z], [x, y + 0.3, z], 0.046, 0.046, 14, c); k.b.tube([x, y + 0.3, z], [x, y + 0.36, z], 0.046, 0.017, 14, c); k.b.tube([x, y + 0.36, z], [x, y + 0.42, z], 0.017, 0.017, 9, shade(c, 0.9)); k.b.tube([x, y + 0.19, z], [x, y + 0.255, z], 0.0475, 0.0475, 14, CREAM); k.on(K.timber).tube([x, y + 0.41, z], [x, y + 0.445, z], 0.018, 0.02, 8, rgb(0xc99a62), true); }
    k.basket(-0.15, -0.36, 0.19, 0.12); k.heap(K.clay, -0.15, -0.36, 20, [rgb(0xc98a3a), rgb(0xb8742a), rgb(0xd9b080)], [0.045, 0.022, 0.026], [0.13, 0.13], y + 0.05);
    for (let i = 0; i < 6; i++) { const x = 0.14 + (i % 2) * 0.1, z = -0.5 + Math.floor(i / 2) * 0.1; k.g.tube([x, y, z], [x, y + 0.1, z], 0.032, 0.038, 12, WHITE); if (i < 3) k.on(K.plain).tube([x, y + 0.004, z], [x, y + 0.075, z], 0.029, 0.033, 12, herbs[i], true); }
    k.mortar(0.17, -0.67); k.tall = 0.5; k.roof('papan', rgb(0x2f6a2c), rgb(0xf4c430));
  },
  // Earthenware jars on a shoulder-high bamboo stand, green cendol behind glass.
  cendol(k) {
    k.top = 0.9; k.cabinet(); k.below(false); k.handles(0.86); const y = k.y;
    for (const [z, fill] of [[0.52, 0x3f9b3a], [0.05, 0xeadfc6]] as const) {
      const c = rgb(0xa8542e);
      k.on(K.clay).loft([[0.1, 0], [0.17, 0.06], [0.205, 0.16], [0.19, 0.26], [0.13, 0.33], [0.12, 0.36], [0.15, 0.39]].map(([r, h]) => Array.from({ length: 22 }, (_, i): V3 => [-0.13 + Math.cos((i / 22) * 6.2832) * r, y + h, z - Math.sin((i / 22) * 6.2832) * r])), c, true, true);
      k.on(K.plain).tube([-0.13, y + 0.34, z], [-0.13, y + 0.345, z], 0.12, 0.12, 18, rgb(fill), true); k.on(K.timber).tube([-0.13, y + 0.34, z], [-0.02, y + 0.52, z - 0.06], 0.009, 0.009, 6, BAMBOO);
    }
    for (const [z, c, kind] of [[0.62, 0x3f9b3a, K.leaf], [0.38, 0x5a2a12, K.plain], [0.14, 0xe9a53a, K.leaf]] as const) k.jar(0.23, z, 0.085, 0.2, rgb(c), [WHITE, RED, rgb(0x2a63b8)][z > 0.5 ? 0 : z > 0.3 ? 1 : 2], kind);
    k.on(K.foam).box(-0.1, y + 0.1, -0.45, 0.42, 0.2, 0.34, WHITE); k.b.box(-0.1, y + 0.215, -0.45, 0.44, 0.035, 0.36, rgb(0xe4e7e4));
    for (let i = 0; i < 6; i++) { const x = 0.2 + (i % 2) * 0.1, z = -0.62 + Math.floor(i / 2) * 0.11; k.g.tube([x, y, z], [x, y + 0.12, z], 0.032, 0.042, 12, WHITE); if (i % 3 !== 2) { k.on(K.plain).tube([x, y + 0.004, z], [x, y + 0.09, z], 0.03, 0.038, 12, rgb(0xd9b98a), true); k.on(K.leaf).tube([x, y + 0.02, z], [x, y + 0.045, z], 0.032, 0.034, 10, GREEN); } }
    k.tall = 0.5; k.roof('terpal', rgb(0x3aa04a), rgb(0xf4e27a));
  },
  // Bed of green coconuts, machete on the block, cooler and glasses.
  eskelapa(k) {
    k.top = 0.76; k.bed(); k.handles(0.7); k.art(0.835, 0.92, W + 0.034, L + 0.024); const y = k.y;
    let n = 0;
    for (const [rows, cols, h] of [[4, 3, 0.1], [3, 2, 0.25], [2, 1, 0.38]]) for (let i = 0; i < rows * cols; i++, n++) {
      const x = ((i % cols) - (cols - 1) / 2) * 0.235, z = 0.31 + (Math.floor(i / cols) - (rows - 1) / 2) * 0.235, c = [rgb(0x5f9a30), rgb(0x6fa83a), rgb(0x4c8528)][n % 3];
      k.on(K.leaf).ball(x, y + h, z, 0.115, 0.105, 0.115, c, 15, 10); k.on(K.timber).ball(x + 0.02, y + h + 0.1, z + 0.02, 0.03, 0.018, 0.03, rgb(0x8a6a3a), 7, 5);
    }
    k.on(K.timber).tube([-0.2, y, -0.4], [-0.2, y + 0.12, -0.4], 0.13, 0.125, 16, rgb(0xa97a4a), true); // chopping block with an opened coconut
    k.on(K.leaf).ball(-0.2, y + 0.21, -0.4, 0.105, 0.1, 0.105, rgb(0x6fa83a), 15, 8, 0.75, Math.PI); k.on(K.foam).tube([-0.2, y + 0.275, -0.4], [-0.2, y + 0.283, -0.4], 0.073, 0.073, 14, rgb(0xf7f4e8), true); k.on(K.plain).tube([-0.2, y + 0.24, -0.4], [-0.13, y + 0.42, -0.44], 0.006, 0.006, 6, RED);
    k.on(K.sheet).box(-0.02, y + 0.14, -0.37, 0.07, 0.006, 0.24, STEEL, 0.5); k.on(K.timber).box(0.05, y + 0.14, -0.51, 0.035, 0.03, 0.12, TEAK, 0.5);
    k.jar(0.2, -0.36, 0.115, 0.27, rgb(0xeef0e4), rgb(0x2a63b8), K.foam); k.cups(0.12, -0.63, 5, rgb(0xe9f2f4)); k.cups(0.24, -0.63, 6, rgb(0xe9f2f4)); k.bottle(-0.05, -0.64, rgb(0xd9344a), 0.24); k.bottle(-0.15, -0.64, rgb(0x5a2a12), 0.24);
    k.tall = 0.62; k.roof('terpal', rgb(0x1fa3d9), WHITE);
  },
  // Pan with egg wound on skewers, egg trays stacked up, sauces.
  telurgulung(k) {
    k.cabinet(); k.below(); k.handles(0.9); const y = k.y;
    k.wok(0, -0.47, 0.27, null); k.on(K.plain).tube([0, y + 0.165, -0.47], [0, y + 0.17, -0.47], 0.245, 0.245, 20, rgb(0xb5781f), true);
    const roll = (x: number, h: number, z: number, a = 0) => { k.on(K.timber).tube([x, h, z - 0.12], [x + a, h + 0.0, z + 0.14], 0.0035, 0.0035, 4, BAMBOO); for (let j = 0; j < 4; j++) k.on(K.fried).ball(x + (a * j) / 6, h, z - 0.08 + j * 0.034, 0.023, 0.021, 0.024, j % 2 ? rgb(0xf0c040) : rgb(0xdba22c), 9, 6); };
    for (let i = 0; i < 5; i++) roll(-0.14 + i * 0.07, y + 0.18, -0.47);
    k.case(-0.03, 0.42, 0.34); k.tray(0, 0.2, 0.66, 0.4); for (let i = 0; i < 20; i++) roll(-0.28 + (i % 10) * 0.062, y + 0.04 + Math.floor(i / 10) * 0.04, 0.2);
    for (let s = 0; s < 3; s++) { k.on(K.card).box(-0.14, y + 0.025 + s * 0.055, 0.62, 0.36, 0.035, 0.32, rgb(0x9a8f7c)); if (s === 2) for (let i = 0; i < 30; i++) k.on(K.clay).ball(-0.285 + (i % 6) * 0.058, y + 0.175, 0.505 + Math.floor(i / 6) * 0.058, 0.024, 0.031, 0.024, i % 4 ? rgb(0xcb9068) : rgb(0xdca983), 9, 7); }
    for (const [i, c] of [SAMBAL, KECAP, rgb(0xe8942a)].entries()) k.bottle(0.16 + i * 0.085, 0.53, c, 0.21); k.on(K.plain).tube([0.24, y, 0.7], [0.24, y + 0.1, 0.7], 0.04, 0.045, 12, rgb(0x2f9e44)); for (let i = 0; i < 9; i++) k.on(K.timber).tube([0.24, y + 0.02, 0.7], [0.24 + Math.sin(i) * 0.04, y + 0.23, 0.7 + Math.cos(i) * 0.04], 0.0028, 0.0028, 4, BAMBOO);
    k.tall = 0.42; k.parasol(-0.16, rgb(0xd9342b), rgb(0xf6d11b), 0.8);
  },
  // White and maroon, plates of fishcake stacked behind glass, jugs of dark cuko.
  pempek(k) {
    k.cabinet(); k.below(); k.handles(0.9); const y = k.y;
    k.wok(-0.08, -0.5, 0.25, rgb(0xd0a055)); k.case(-0.18, L - 0.05, 0.5, [0.25], K.timber, rgb(0xa86a3c));
    for (const [x, z, s] of [[-0.18, 0.04, 0], [0.18, 0.04, 1], [-0.18, 0.32, 1], [0.18, 0.32, 2], [-0.18, 0.6, 2], [0.18, 0.6, 0]]) { k.plates(x, z, 1); if (s === 0) k.heap(K.fried, x, z, 9, [rgb(0xe3cfa2), rgb(0xd6b880)], [0.055, 0.04, 0.085], [0.07, 0.06], y + 0.012); else if (s === 1) k.heap(K.fried, x, z, 16, [rgb(0xd9bc88), rgb(0xe9d6ae)], [0.022, 0.022, 0.1], [0.08, 0.03], y + 0.012); else k.heap(K.fried, x, z, 18, [rgb(0xcfa060), rgb(0xe0c088)], [0.034, 0.032, 0.034], [0.08, 0.08], y + 0.012); }
    for (let i = 0; i < 5; i++) k.bottle(-0.27 + i * 0.13, 0.08, rgb(0x2c130a), 0.19, y + 0.255); k.heap(K.leaf, -0.12, 0.45, 10, [rgb(0x6fa83a), rgb(0x8fbf58)], [0.026, 0.026, 0.09], [0.12, 0.06], y + 0.255); k.jar(0.18, 0.4, 0.075, 0.13, rgb(0xd9b48a), RED, K.fried, y + 0.255);
    k.bottle(0.31, -0.32, rgb(0x2c130a), 0.24); k.bottle(0.31, -0.41, rgb(0x2c130a), 0.24); k.bowls(0.27, -0.6, 4);
    k.roof('papan', rgb(0x8a1c1c), rgb(0xf2a516)); k.bulb(-0.45);
  },
  // Frame hung with toys, windmills on top, balloons.
  mainan(k) {
    k.top = 0.74; const c = [rgb(0xe8452c), rgb(0xf2c230), rgb(0x1fa3d9), rgb(0x2fbf5a), rgb(0xd94ad9), rgb(0xff8a1c)], y = k.y - 0.01;
    k.on(K.plank).box(0, 0.6, 0, W * 2, 0.27, L * 2, k.body, 0, { bottom: true }); k.b.box(0, k.top, 0, W * 2 + 0.05, 0.03, L * 2 + 0.05, k.trim); k.handles(0.7); k.art(0.6, 0.96, W + 0.012, L + 0.012, -0.32);
    for (const x of [-W + 0.04, W - 0.04]) { for (const z of [-L + 0.08, 0, L - 0.08]) k.on(K.timber).tube([x, k.top, z], [x, 2.0, z], 0.017, 0.015, 7, BAMBOO); for (const q of [1.05, 1.38, 1.7, 2.0]) k.b.tube([x, q, -L + 0.04], [x, q, L - 0.04], 0.012, 0.012, 6, BAMBOO); }
    for (const z of [-L + 0.08, L - 0.08]) k.on(K.timber).tube([-W, 2.0, z], [W, 2.0, z], 0.013, 0.013, 6, BAMBOO);
    for (const e of [-1, 1]) for (let i = 0; i < 27; i++) {
      const x = e * (W + 0.0), row = Math.floor(i / 9), z = -L + 0.17 + (i % 9) * 0.163, q = 1.98 - row * 0.32, k2 = c[(i * 5 + row) % 6], kind = (i + row) % 4;
      k.on(K.plain).tube([x, q, z], [x, q - 0.06, z], 0.002, 0.002, 3, DARK);
      if (kind === 0) { k.b.box(x, q - 0.14, z, 0.012, 0.16, 0.12, k2); k.b.box(x + e * 0.008, q - 0.15, z, 0.01, 0.08, 0.09, WHITE); k.b.box(x + e * 0.016, q - 0.15, z, 0.02, 0.035, 0.06, c[(i + 2) % 6]); } // toy car on a card
      else if (kind === 1) { k.b.ball(x, q - 0.12, z, 0.018, 0.062, 0.05, rgb(0xf4c9a0), 12, 8); for (const d of [-0.018, 0.018]) k.b.ball(x + e * 0.017, q - 0.11, z + d, 0.004, 0.008, 0.008, DARK, 6, 4); k.b.ball(x, q - 0.085, z, 0.022, 0.035, 0.054, k2, 12, 5, 0, Math.PI / 2); } // mask
      else if (kind === 2) { k.b.tube([x - 0.012, q - 0.13, z], [x + 0.012, q - 0.13, z], 0.055, 0.055, 14, k2, true); k.b.tube([x - 0.016, q - 0.13, z], [x + 0.016, q - 0.13, z], 0.022, 0.022, 10, WHITE, true); } // drum
      else { k.b.box(x, q - 0.13, z, 0.03, 0.03, 0.12, k2); k.b.box(x, q - 0.165, z - 0.035, 0.026, 0.06, 0.03, shade(k2, 0.8)); } // water pistol
    }
    for (const z of [-0.55, -0.2, 0.2, 0.55]) for (const x of [-W + 0.04, W - 0.04]) { k.on(K.timber).tube([x, 2.0, z], [x, 2.2, z], 0.005, 0.005, 4, BAMBOO); k.on(K.plain); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.b.triangle([x + 0.01, 2.2, z], [x + 0.01, 2.2 + Math.cos(a) * 0.09, z + Math.sin(a) * 0.09], [x + 0.03, 2.2 + Math.cos(a + 0.7) * 0.07, z + Math.sin(a + 0.7) * 0.07], c[i]); } }
    for (let i = 0; i < 9; i++) { const x = Math.sin(i * 2.4) * 0.2, z = Math.cos(i * 2.4) * 0.26 - 0.1, h = 2.5 + (i % 3) * 0.12; k.on(K.plain).tube([0, 2.0, -0.1], [x, h - 0.14, z], 0.002, 0.002, 3, WHITE); k.b.ball(x, h, z, 0.105, 0.135, 0.105, c[i % 6], 14, 10); k.b.tube([x, h - 0.155, z], [x, h - 0.13, z], 0.014, 0.004, 5, c[i % 6]); }
    k.heap(K.plain, 0, 0, 40, c, [0.06, 0.055, 0.06], [0.28, 0.62], y); k.tall = 0.9;
  },
  // Slatted wooden box on tyre wheels: cardboard, sacks, iron, an old fan.
  rongsok(k) {
    k.top = 0.56; k.wheel = { r: 0.3, x: W + 0.12, z: 0.12, moto: true }; const y = k.top + 0.02, X = W + 0.03, wood = rgb(0x8d6a48);
    k.on(K.timber).box(0, k.top, 0.04, X * 2, 0.045, L * 2.08, wood, 0, { bottom: true });
    for (const x of [-X, X]) { for (const [i, h] of [0.09, 0.23, 0.37, 0.51].entries()) k.on(i === 2 ? K.plank : K.timber).box(x, y + h, 0.04, 0.026, 0.1, L * 2.08, i === 2 ? rgb(0x4d7a8c) : shade(wood, 0.8 + (i % 3) * 0.14)); for (const z of [-L + 0.02, 0.04, L + 0.06]) k.on(K.timber).box(x, y + 0.3, z, 0.06, 0.66, 0.05, shade(wood, 0.7)); }
    for (const h of [0.1, 0.25, 0.4]) k.on(K.timber).box(0, y + h, L + 0.08, X * 2, 0.1, 0.026, shade(wood, 0.95));
    k.handles(k.top, K.timber, shade(wood, 0.8));
    k.on(K.card); for (let i = 0; i < 16; i++) k.b.box(-0.17 + (i % 2) * 0.05, y + 0.04 + i * 0.034, 0.42 + Math.sin(i * 2) * 0.03, 0.42, 0.028, 0.66, shade(rgb(0xb98f5e), 0.78 + (i % 5) * 0.09), Math.sin(i * 1.7) * 0.07); // flattened boxes
    k.b.box(0.2, y + 0.2, 0.5, 0.3, 0.36, 0.4, rgb(0xc49a66), 0.15); k.b.box(0.2, y + 0.385, 0.5, 0.05, 0.004, 0.4, rgb(0xd9c08a), 0.15);
    for (const [x, z, h, c] of [[-0.18, -0.42, 0.34, 0xd9d3c0], [0.17, -0.5, 0.3, 0xcdbf9a], [0.1, -0.12, 0.36, 0xdedac8]]) { k.on(K.card).ball(x, y + h * 0.8, z, 0.21, h, 0.21, rgb(c), 14, 10); k.b.tube([x, y + h * 1.72, z], [x, y + h * 1.72 + 0.08, z], 0.03, 0.07, 9, rgb(c)); }
    for (let i = 0; i < 14; i++) k.on(K.plain).tube([0.02 + Math.sin(i * 2.4) * 0.13, y + 0.66 + (i % 3) * 0.02, -0.14 + Math.cos(i * 2.4) * 0.13], [0.06 + Math.sin(i * 2.4) * 0.13, y + 0.76 + (i % 3) * 0.02, -0.1 + Math.cos(i * 2.4) * 0.13], 0.03, 0.014, 8, [rgb(0xa9d3e0), rgb(0x3f9b5a), rgb(0xd9e6ea)][i % 3], true); // bottles
    for (let i = 0; i < 5; i++) k.on(K.iron).tube([-0.32 + i * 0.045, y + 0.6 + i * 0.012, -L + 0.0], [-0.26 + i * 0.05, y + 0.63, L + 0.12], 0.012, 0.012, 6, rgb(0x5f5a55));
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, b = ((i + 1) / 18) * 6.283; k.on(K.iron).tube([X + 0.045, y + 0.42 + Math.cos(a) * 0.2, 0.45 + Math.sin(a) * 0.2], [X + 0.045, y + 0.42 + Math.cos(b) * 0.2, 0.45 + Math.sin(b) * 0.2], 0.011, 0.011, 5, rgb(0x8a8f94)); if (i % 3 === 0) k.b.tube([X + 0.045, y + 0.42, 0.45], [X + 0.045, y + 0.42 + Math.cos(a) * 0.2, 0.45 + Math.sin(a) * 0.2], 0.003, 0.003, 3, PIPE); } // bicycle rim hung outside
    k.on(K.plain).box(0.22, y + 0.6, 0.48, 0.2, 0.28, 0.12, rgb(0x2f62a8), 0.3); k.on(K.black).ball(-0.12, y + 0.66, 0.5, 0.16, 0.07, 0.16, SOOT, 16, 6, 0, Math.PI / 2);
    k.tall = 0.9;
  },
  // Foam boxes of ice with whole fish, a hanging scale, the cutting board.
  ikan(k) {
    k.top = 0.74; k.bed({ lining: K.sheet }); k.handles(0.7); k.art(0.815, 0.92, W + 0.034, L + 0.024); const y = k.y;
    const fish = (x: number, h: number, z: number, a: number, c: RGB, s = 1) => {
      const P = (d: number, u = 0, v = 0): V3 => [x + Math.sin(a) * d + Math.cos(a) * v, h + u, z + Math.cos(a) * d - Math.sin(a) * v];
      const ring = (d: number, r: number): V3[] => Array.from({ length: 10 }, (_, i) => P(d * s, Math.sin((i / 10) * 6.283) * r * 0.62 * s, Math.cos((i / 10) * 6.283) * r * s));
      k.on(K.sheet).loft([ring(-0.12, 0.004), ring(-0.09, 0.026), ring(-0.03, 0.042), ring(0.03, 0.036), ring(0.085, 0.013)], (_, p) => (p > 5 ? shade(c, 1.5) : c), true);
      k.b.triangle(P(0.08 * s), P(0.14 * s, 0.004, 0.04 * s), P(0.14 * s, 0.004, -0.04 * s), shade(c, 0.8)); k.on(K.plain).ball(...P(-0.095 * s, 0.013 * s, 0.013 * s), 0.006, 0.005, 0.006, DARK, 6, 4);
    };
    for (const z of [-0.12, 0.45]) {
      k.tray(0, z, 0.74, 0.52, y, K.foam, WHITE, 0.2); for (const e of [-1, 1]) { k.on(K.foam).box(e * 0.36, y + 0.1, z, 0.045, 0.2, 0.52, WHITE); k.b.box(0, y + 0.1, z + e * 0.25, 0.74, 0.2, 0.045, WHITE); }
      k.on(K.foam).box(0, y + 0.07, z, 0.68, 0.14, 0.46, rgb(0xdbeaf0)); k.heap(K.foam, 0, z, 46, [rgb(0xe9f4f8), rgb(0xcfe2ea)], [0.028, 0.02, 0.028], [0.29, 0.19], y + 0.125);
      for (let i = 0; i < 12; i++) fish(-0.24 + (i % 6) * 0.095, y + 0.2 + (i % 2) * 0.02, z - 0.1 + Math.floor(i / 6) * 0.2, 0.15 * ((i % 3) - 1), z < 0 ? [rgb(0x6d7f8c), rgb(0x8496a2)][i % 2] : [rgb(0xb8564a), rgb(0xc9806a), rgb(0x59656e)][i % 3], 1.05);
    }
    k.on(K.timber).box(-0.1, y + 0.03, -0.58, 0.46, 0.06, 0.32, rgb(0xb98a58)); fish(-0.14, y + 0.09, -0.58, 1.3, rgb(0x7f919c), 1.35); k.on(K.sheet).box(0.09, y + 0.066, -0.58, 0.075, 0.006, 0.2, STEEL, 0.3); k.on(K.timber).box(0.13, y + 0.07, -0.72, 0.03, 0.025, 0.11, TEAK, 0.3);
    // Dial scale hanging from a post.
    k.on(K.iron).tube([W - 0.03, k.top, -0.4], [W - 0.03, 1.72, -0.4], 0.018, 0.018, 7, PIPE); k.b.tube([W - 0.03, 1.72, -0.4], [W - 0.03, 1.72, -0.62], 0.014, 0.014, 7, PIPE);
    k.on(K.plain).tube([W - 0.06, 1.52, -0.6], [W + 0.0, 1.52, -0.6], 0.085, 0.085, 18, rgb(0xd9342b), true); k.b.tube([W - 0.062, 1.52, -0.6], [W + 0.004, 1.52, -0.6], 0.07, 0.07, 18, WHITE, true); k.b.box(W + 0.006, 1.545, -0.6, 0.004, 0.055, 0.008, RED);
    k.on(K.iron).tube([W - 0.03, 1.6, -0.6], [W - 0.03, 1.72, -0.6], 0.005, 0.005, 4, PIPE); for (const a of [0, 2.1, 4.2]) k.b.tube([W - 0.03, 1.44, -0.6], [W - 0.03 + Math.sin(a) * 0.12, 1.22, -0.6 + Math.cos(a) * 0.12], 0.003, 0.003, 3, PIPE); k.on(K.sheet).ball(W - 0.03, 1.225, -0.6, 0.13, 0.04, 0.13, STEEL, 18, 5, Math.PI / 2, Math.PI);
    k.tall = 0.36;
  },
  // Broad steaming pot with cobs standing in it, more in their husks beside it.
  jagung(k) {
    k.cabinet(); k.below(); k.handles(0.9); const y = k.y;
    const cob = (a: V3, b: V3, husk: boolean) => { const q = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; k.on(K.weave).tube(q(0), q(0.55), 0.03, 0.031, 11, rgb(0xf2c534), true); k.b.tube(q(0.55), q(1), 0.031, 0.011, 11, rgb(0xf6d862), true); if (husk) { k.on(K.leaf).tube(q(-0.12), q(0.45), 0.02, 0.041, 9, rgb(0x86b04a)); } };
    k.pot(0, -0.42, 0.31, 0.24, false); k.on(K.plain).tube([0, y + 0.19, -0.42], [0, y + 0.195, -0.42], 0.29, 0.29, 20, rgb(0xd9d4b0), true);
    for (let i = 0; i < 17; i++) { const q = Math.sqrt((i + 0.5) / 17) * 0.23, a = i * 2.4; cob([Math.cos(a) * q, y + 0.12, -0.42 + Math.sin(a) * q], [Math.cos(a) * (q + 0.04), y + 0.33, -0.42 + Math.sin(a) * (q + 0.04)], false); }
    k.case(0.02, L - 0.05, 0.38); k.tray(0, 0.4, 0.68, 0.68);
    for (let i = 0; i < 22; i++) { const row = i < 10 ? 0 : i < 18 ? 1 : 2, j = row === 0 ? i : row === 1 ? i - 10 : i - 18, n = [10, 8, 4][row]; cob([(j - (n - 1) / 2) * 0.066, y + 0.05 + row * 0.06, 0.2], [(j - (n - 1) / 2) * 0.066, y + 0.05 + row * 0.06, 0.46], j % 3 !== 1); }
    k.heap(K.clay, 0, 0.64, 40, [rgb(0xc9a064), rgb(0xb98a50)], [0.022, 0.012, 0.013], [0.28, 0.06], y + 0.012); // boiled peanuts
    k.jar(0.33, -0.06, 0.04, 0.09, rgb(0xf0d24a), RED, K.plain); k.tall = 0.42; k.roof('terpal', rgb(0x3f7f2f), rgb(0xf2c230)); k.bulb(-0.45);
  },
  // The classic: square painted tins with a round window, full of crackers.
  kerupuk(k) {
    k.top = 0.72; k.bed({ rim: 0.08, lining: K.timber }); k.handles(0.68); k.art(0.75, 0.88, W + 0.04, L + 0.03); const y = k.y;
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? 0.195 : -0.195, z = -0.53 + Math.floor(i / 2) * 0.53, e = i % 2 ? 1 : -1, c = [rgb(0x2f6fb8), rgb(0xc4322a), rgb(0x2f8f4f)][(i + (i >> 1)) % 3], S = 0.36, H = 0.5;
      k.on(K.iron).box(x, y + H / 2, z, S, H, S, c); for (const h of [0.012, H - 0.012]) k.on(K.sheet).box(x, y + h, z, S + 0.014, 0.026, S + 0.014, STEEL);
      k.on(K.sheet).tube([x, y + H, z], [x, y + H + 0.045, z], 0.13, 0.13, 18, STEEL); k.b.tube([x, y + H + 0.045, z], [x, y + H + 0.065, z], 0.14, 0.135, 18, c, true); k.on(K.plain).tube([x - 0.03, y + H + 0.08, z], [x + 0.03, y + H + 0.08, z], 0.008, 0.008, 5, DARK);
      // Window: crackers pressed against the glass.
      const f = x + e * (S / 2);
      k.on(K.plain).tube([f, y + 0.27, z], [f + e * 0.006, y + 0.27, z], 0.15, 0.15, 22, rgb(0x2a2018), true); k.on(K.sheet); for (let j = 0; j < 20; j++) { const a = (j / 20) * 6.283, b = ((j + 1) / 20) * 6.283; k.b.tube([f + e * 0.01, y + 0.27 + Math.cos(a) * 0.15, z + Math.sin(a) * 0.15], [f + e * 0.01, y + 0.27 + Math.cos(b) * 0.15, z + Math.sin(b) * 0.15], 0.011, 0.011, 5, STEEL); }
      k.on(K.fried); for (let j = 0; j < 12; j++) { const a = j * 2.4, q = Math.sqrt(j / 12) * 0.118; k.b.ball(f + e * 0.006, y + 0.27 + Math.cos(a) * q, z + Math.sin(a) * q, 0.011, 0.04, 0.043, [rgb(0xf6ead2), rgb(0xecd3a0), rgb(0xf2b8a0)][j % 3], 9, 6); }
      k.g.tube([f + e * 0.016, y + 0.27, z], [f + e * 0.018, y + 0.27, z], 0.145, 0.145, 18, WHITE, true);
    }
    k.tall = 0.64; for (const z of [-L + 0.04, L - 0.04]) for (const x of [-W, W]) k.on(K.timber).tube([x, k.top, z], [x, 1.8, z], 0.015, 0.013, 6, BAMBOO);
    for (const x of [-W, W]) k.bags(-0.7, 0.7, 8, 1.78, [rgb(0xf6ead2), rgb(0xf2a03a), rgb(0xe8c28a)], x);
  },
  // Cobbler's box: drawers, last, thread, glue, shoes waiting; umbrella strapped on.
  sol(k) {
    k.top = 0.7; k.wheel = { r: 0.2, x: 0.33, z: 0.25, moto: false }; const w = rgb(0x8a5a32);
    k.on(K.timber).box(0, 0.48, 0.1, 0.56, 0.42, 0.74, w, 0, { bottom: true }); k.b.box(0, k.top, 0.1, 0.62, 0.03, 0.8, shade(w, 0.75));
    k.art(0.6, 0.64, 0.286, 0.475, 0.1);
    for (const x of [-0.286, 0.286]) for (const z of [-0.08, 0.28]) { k.on(K.timber).box(x, 0.4, z, 0.016, 0.18, 0.32, shade(w, 1.2)); k.on(K.sheet).ball(x * 1.05, 0.4, z, 0.016, 0.016, 0.016, rgb(0xd9b25a), 8, 6); }
    for (const x of [-0.2, 0.2]) { k.on(K.timber).tube([x, 0.6, -0.24], [x, 0.97, -L - 0.1], 0.02, 0.02, 7, TEAK); k.b.tube([x, 0.5, -0.24], [x, 0.03, -0.3], 0.02, 0.018, 7, TEAK); }
    k.on(K.rubber).tube([-0.22, 0.97, -L - 0.1], [0.22, 0.97, -L - 0.1], 0.025, 0.025, 9, DARK, true);
    const y = k.top + 0.016, shoe = (x: number, z: number, c: RGB, h = y) => { k.on(K.rubber).box(x, h + 0.01, z, 0.085, 0.02, 0.25, DARK); k.on(K.plain).ball(x, h + 0.02, z + 0.06, 0.042, 0.05, 0.075, c, 12, 6, 0, Math.PI / 2); k.b.ball(x, h + 0.02, z - 0.055, 0.04, 0.095, 0.07, c, 12, 6, 0, Math.PI / 2); k.b.ball(x, h + 0.085, z - 0.055, 0.03, 0.03, 0.05, DARK, 10, 5); for (const d of [0, 0.025, 0.05]) k.b.box(x, h + 0.078 - d * 0.6, z + d, 0.05, 0.006, 0.007, CREAM); };
    shoe(-0.19, 0.28, rgb(0x5a3219)); shoe(-0.08, 0.28, rgb(0x5a3219)); shoe(0.06, 0.32, rgb(0x2a2a2e)); shoe(0.17, 0.3, rgb(0xb8322a)); shoe(-0.17, -0.03, rgb(0x8a5a2c));
    k.on(K.black).tube([0.02, y, -0.02], [0.02, y + 0.2, -0.02], 0.018, 0.014, 8, SOOT); k.b.ball(0.02, y + 0.215, 0.02, 0.036, 0.016, 0.1, SOOT, 10, 6); k.b.box(0.02, y + 0.01, -0.02, 0.12, 0.02, 0.12, SOOT); // iron last
    k.on(K.plain).tube([0.16, y, 0.02], [0.16, y + 0.09, 0.02], 0.042, 0.042, 14, rgb(0xf2b81c), true); k.b.tube([0.16, y + 0.03, 0.02], [0.16, y + 0.065, 0.02], 0.043, 0.043, 14, RED); // glue tin
    for (const [z, c] of [[-0.12, 0xefe4c8], [-0.2, 0x2a2a2e]]) { k.on(K.weave).tube([0.12, y, z], [0.12, y + 0.075, z], 0.026, 0.026, 11, rgb(c)); for (const h of [0, 0.075]) k.on(K.timber).tube([0.12, y + h, z], [0.12, y + h + 0.008, z], 0.034, 0.034, 11, TEAK, true); }
    k.on(K.timber).tube([-0.02, y + 0.02, -0.2], [-0.02, y + 0.02, -0.06], 0.013, 0.013, 7, TEAK); k.on(K.sheet).box(-0.02, y + 0.02, -0.05, 0.09, 0.03, 0.035, STEEL); // hammer
    k.on(K.terpal).tube([-0.31, 0.72, 0.5], [-0.31, 0.95, -0.7], 0.035, 0.012, 9, rgb(0x2a63b8)); k.on(K.timber).tube([-0.31, 0.68, 0.7], [-0.31, 0.72, 0.5], 0.008, 0.01, 6, TEAK);
    k.tall = 0.3;
  },
};

/** Builds one trade's cart. */
function build(t: VendorType): CartParts & { top: number; tall: number; foot: number } {
  const k = new Kit(t);
  DESIGNS[t.id](k);
  const { r, x: wx, z: wz, moto } = k.wheel, b = k.b;
  // Axle, and the fork or spring hanger on each side.
  k.on(K.iron).tube([-wx, r, wz], [wx, r, wz], 0.015, 0.015, 7, PIPE);
  for (const x of [-wx + 0.045, wx - 0.045]) for (const d of [-0.13, 0.13]) b.tube([x, r, wz], [x * 0.94, Math.max(r + 0.16, 0.5), wz + d], 0.013, 0.013, 6, PIPE);

  // Wheels: a spoked bicycle wheel, or a stout motorbike one under the heavy loads.
  const w = new MeshBatch(), n = 28, fat = moto ? 0.045 : 0.026;
  const ring = (rr: number, tr: number, x: number, col: RGB, sides: number, kind: number) => {
    w.tag = kind;
    const at = (i: number): V3[] => Array.from({ length: sides }, (_, j) => { const a = (i / n) * Math.PI * 2, q = (j / sides) * Math.PI * 2, d = rr + Math.cos(q) * tr; return [x + Math.sin(q) * tr, Math.cos(a) * d, Math.sin(a) * d]; });
    w.loft(Array.from({ length: n + 1 }, (_, i) => at(i)), col, true);
  };
  ring(r - fat, fat, 0, rgb(0x35322f), 9, K.rubber);
  w.tag = K.rubber;
  for (let i = 0; i < (moto ? 44 : 60); i++) { const a = (i / (moto ? 44 : 60)) * Math.PI * 2; w.tube([-fat * 0.6, Math.cos(a) * (r - 0.004), Math.sin(a) * (r - 0.004)], [fat * 0.6, Math.cos(a + 0.05) * (r - 0.004), Math.sin(a + 0.05) * (r - 0.004)], 0.004, 0.004, 3, rgb(0x2a2826)); } // tread
  ring(r - fat * 2 - 0.008, 0.012, 0, STEEL, 7, K.sheet);
  if (moto) for (const x of [-0.02, 0.02]) ring(r - fat * 2 - 0.004, 0.008, x, STEEL, 5, K.sheet);
  const spokes = moto ? 18 : 24;
  w.tag = K.sheet;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2, e = i % 2 ? 1 : -1, q = a + e * 0.45, d = r - fat * 2 - 0.012;
    w.tube([e * 0.026, Math.cos(q) * 0.038, Math.sin(q) * 0.038], [0, Math.cos(a) * d, Math.sin(a) * d], moto ? 0.004 : 0.0028, moto ? 0.004 : 0.0028, 3, STEEL);
  }
  w.tag = K.iron;
  w.tube([-0.045, 0, 0], [0.045, 0, 0], moto ? 0.045 : 0.026, moto ? 0.045 : 0.026, 12, k.trim, true); // painted hub
  for (const x of [-0.028, 0.028]) w.tube([x - 0.003, 0, 0], [x + 0.003, 0, 0], 0.043, 0.043, 12, STEEL, true);
  w.tube([-0.065, 0, 0], [0.065, 0, 0], 0.011, 0.011, 6, STEEL, true);

  const made = (m: MeshBatch) => (m.empty ? null : m.build());
  return { body: b.build(), glass: made(k.g), signs: made(k.s), film: made(k.f), wheel: w.build(), wheels: [[-wx, r, wz], [wx, r, wz]], radius: r, top: k.top, tall: k.tall, foot: k.foot };
}

type Built = ReturnType<typeof build>;
const near = new Map<string, Built>(), far = new Map<string, Built>();
function partsOf(t: VendorType, simple: boolean): Built {
  const m = simple ? far : near;
  let p = m.get(t.id);
  if (!p) {
    MeshBatch.lod = simple ? 0.4 : 1;
    p = build(t);
    MeshBatch.lod = 1;
    m.set(t.id, p);
  }
  return p;
}

interface StandParts {
  body: THREE.BufferGeometry;
  board: THREE.BufferGeometry | null;
}
const stands = new Map<string, StandParts>();

/** What a standing stall has besides the cart: bricks under the legs and, when closed, a sheet over the goods with a TUTUP board. */
function stand(top: number, h: number, foot: number, closed: boolean): StandParts {
  const b = new MeshBatch();
  const s = new MeshBatch();
  b.tag = K.clay;
  for (const x of [-W + 0.06, W - 0.06]) b.box(x, 0.035, -L + 0.18, 0.11, 0.07, 0.2, rgb(0xa4553a));
  if (closed) {
    const cloth = rgb(0x3f7096);
    const x = W + 0.06, z1 = L + 0.045, y0 = top + foot, y1 = top + h + 0.03;
    b.tag = K.terpal;
    // Gathered at the foot, sagging a little between the corners.
    const n = 12, ring = (y: number, out: number, wave: number): V3[] => {
      const pts: V3[] = [];
      const side = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => {
        for (let i = 0; i < n; i++) { const u = i / n, d = out + Math.sin(u * Math.PI * 9) * wave; pts.push([ax + (bx - ax) * u + nx * d, y, az + (bz - az) * u + nz * d]); }
      };
      side(x, z1, x, -z1, 1, 0); side(x, -z1, -x, -z1, 0, -1); side(-x, -z1, -x, z1, -1, 0); side(-x, z1, x, z1, 0, 1);
      return pts;
    };
    b.loft([ring(y0, 0.012, 0.01), ring(y0 + 0.075, 0, 0.004), ring((y0 + y1) / 2, 0.004, 0.006), ring(y1 - 0.03, 0, 0.002), ring(y1, -0.03, 0)], cloth, true);
    const rim = ring(y1, -0.03, 0);
    for (let i = 0; i < rim.length; i++) b.triangle(rim[i], rim[(i + 1) % rim.length], [0, y1 + 0.02, 0], shade(cloth, 1.05));
    b.tag = K.plain;
    for (const e of [-1, 1]) { b.box(e * (x + 0.006), y0 + 0.077, 0, 0.014, 0.014, z1 * 2, rgb(0xd9a92a)); b.box(0, y0 + 0.077, e * (z1 + 0.006), x * 2, 0.014, 0.014, rgb(0xd9a92a)); } // cord round it
    b.tag = K.plank;
    const y = (y0 + 0.095 + y1) / 2, f = x + 0.032, bh = Math.min(0.2, y1 - y0 - 0.105);
    b.box(x + 0.018, y, 0, 0.022, bh + 0.02, bh * 4 + 0.02, WHITE);
    s.quad([f, y - bh / 2, bh * 2], [f, y - bh / 2, -bh * 2], [f, y + bh / 2, -bh * 2], [f, y + bh / 2, bh * 2], WHITE, panelUV('tutup'));
  }
  return { body: b.build(), board: s.empty ? null : s.build() };
}

/** One cart in the world; wheels turn with the distance it has rolled. */
export class VendorCartView {
  readonly group = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private radius: number;
  /** Panes and film, not seen from far. */
  private clear: THREE.Mesh[] = [];
  private shadows = true;
  /** Meshes whose geometry changes with the distance. */
  private swaps: Array<{ mesh: THREE.Mesh; of: (p: Built) => THREE.BufferGeometry | null }> = [];

  /** `at` makes it a food stall that stays at one place, its long side to the customers. */
  constructor(readonly type: VendorType, private at?: 'open' | 'closed') {
    const m = materials();
    const p = partsOf(type, !!at);
    this.radius = p.radius;
    const add = (geo: THREE.BufferGeometry | null, mat: THREE.Material, of?: (p: Built) => THREE.BufferGeometry | null, shadow = false): THREE.Mesh | null => {
      if (!geo) return null;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = shadow;
      if (of) this.swaps.push({ mesh, of });
      this.group.add(mesh);
      return mesh;
    };
    add(p.body, m.cart, (q) => q.body, true);
    add(p.signs, m.signs)!;
    for (const o of [add(p.film, m.film), add(p.glass, m.glass, (q) => q.glass)]) if (o) this.clear.push(o);
    for (const [x, y, z] of p.wheels) {
      const mesh = add(p.wheel, m.cart, (q) => q.wheel, true)!;
      mesh.position.set(x, y, z);
      this.wheels.push(mesh);
    }
    if (at) {
      const key = `${type.id}:${at}`;
      let e = stands.get(key);
      if (!e) stands.set(key, (e = stand(p.top, p.tall, p.foot, at === 'closed')));
      add(e.body, m.cart, undefined, true);
      add(e.board, m.signs);
      this.group.scale.setScalar(STALL_SCALE);
      this.shadows = false;
      for (const o of this.clear) o.visible = false;
      for (const o of this.group.children) o.castShadow = false;
    }
  }

  /** Where it stands for good (a food stall), and as what: then it may be drawn merged from afar. */
  private stall: string | null = null;
  private whole: THREE.Mesh[] | null = null;

  /** Stand it at a stall's place: `yaw` faces the customers, the cooking end is on the seller's side. */
  place(x: number, z: number, yaw: number, y = 0): void {
    this.stall = `${this.type.id}:${this.at ?? 'cart'}:${this.group.children.length}`;
    this.update(x, z, yaw - Math.PI / 2, 0, y);
    // It never moves again.
    this.group.updateMatrixWorld(true);
    this.group.traverse((o) => { o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; });
  }

  /** Knocked over: a wreck lies in its place for now. */
  gone = false;
  /** One wheel comes off and lies beside it. */
  loseWheel(): void {
    const w = this.wheels.pop();
    if (!w) return;
    w.position.set(w.position.x * 2.6, w.position.y + 0.1, w.position.z * 1.5);
    w.rotation.set(0.5, 0, 0.9);
    this.unmerge(); // not like the others any more
    this.stall = null;
  }

  /** On a phone, from afar: the stall's pieces as one mesh per material, or false where they do not merge. */
  private merge(): boolean {
    if (!this.stall) return false;
    if (!this.whole) {
      let parts = merged.get(this.stall);
      if (parts === undefined) {
        const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
        for (const o of this.group.children) {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !m.visible) continue;
          m.updateMatrix();
          const list = byMat.get(m.material as THREE.Material) ?? [];
          list.push(m.geometry.clone().applyMatrix4(m.matrix));
          byMat.set(m.material as THREE.Material, list);
        }
        const out: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> = [];
        for (const [mat, geos] of byMat) {
          const geo = mergeGeometries(geos.every((g) => g.index) ? geos : geos.map((g) => (g.index ? g.toNonIndexed() : g)));
          if (!geo) break;
          // Merging copies half floats (MeshBatch's colours) as plain numbers: say what they are again.
          for (const [name, a] of Object.entries(geos[0].attributes)) {
            const was = a as THREE.BufferAttribute & { isFloat16BufferAttribute?: boolean };
            const now = geo.getAttribute(name) as THREE.BufferAttribute;
            if (was.isFloat16BufferAttribute && !(now as typeof was).isFloat16BufferAttribute) geo.setAttribute(name, new THREE.Float16BufferAttribute(now.array as Uint16Array, now.itemSize, now.normalized));
          }
          out.push({ geo, mat });
        }
        parts = out.length === byMat.size ? out : null;
        merged.set(this.stall, parts);
      }
      if (!parts) return false;
      this.whole = parts.map(({ geo, mat }) => {
        const m = new THREE.Mesh(geo, mat);
        m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
        m.receiveShadow = true;
        m.visible = false;
        this.group.add(m);
        m.updateMatrixWorld(true);
        return m;
      });
    }
    for (const o of this.group.children) o.visible = this.whole.includes(o as THREE.Mesh);
    return true;
  }

  /** Back to its own pieces. */
  private unmerge(): void {
    if (!this.whole) return;
    for (const o of this.group.children) o.visible = !this.whole.includes(o as THREE.Mesh);
    for (const o of this.clear) o.visible = this.shadows;
  }

  /** Draw a stall for this distance (m): in full with shadows close by, simplified further off, or not at all. */
  seenFrom(d: number, view = 190): void {
    this.group.visible = !this.gone && d < Math.min(190, view);
    const close = d < (this.shadows ? NEAR + 4 : NEAR); // no flicker at the border
    if (close === this.shadows) {
      if (!close && TOUCH && !this.whole) this.merge(); // a stall far off from the start
      return;
    }
    this.shadows = close;
    this.unmerge();
    for (const o of this.clear) o.visible = close;
    const p = partsOf(this.type, !close);
    for (const s of this.swaps) s.mesh.geometry = s.of(p) ?? s.mesh.geometry;
    for (const o of this.group.children) if (o.receiveShadow) o.castShadow = close;
    if (!close && TOUCH) this.merge();
  }

  /** `y` is the height of the pavement; the cart eases up and down a kerb. */
  update(x: number, z: number, h: number, rolled: number, y = 0): void {
    const was = this.group.position, near = Math.hypot(was.x - x, was.z - z) < 0.5;
    was.set(x, near ? was.y + (y - was.y) * 0.2 : y, z);
    this.group.rotation.y = h;
    for (const w of this.wheels) w.rotation.x = rolled / this.radius;
  }

  dispose(): void {
    this.group.removeFromParent(); // geometry is shared between carts of a trade
  }
}

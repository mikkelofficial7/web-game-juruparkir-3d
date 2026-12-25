// Reusable street furniture and vegetation, drawn with instancing.

import * as THREE from 'three';
import { seededRandom } from '../geo/geometry2d';
import { VEHICLE_DEFS } from '../game/GameConfig';
import { BANNERS, decal, FRONT, REAR } from './Brands';
import { MeshBatch, mix, rgb, shade, type RGB } from './MeshBatch';
import type { MaterialKey } from './Materials';
import type { CollisionWorld } from '../sim/CollisionWorld';
import { SIGN_COLS, SIGN_ROWS } from './Textures';
import { parkedBike } from './VehicleFactory';

export type PropKey =
  | 'treeRound' | 'treeTall' | 'palm' | 'banana' | 'shrub' | 'pot' | 'pole' | 'lamp' | 'bin' | 'bench' | 'cart'
  | 'stool' | 'table' | 'cone' | 'bollard' | 'signNoPark' | 'signParking' | 'flag' | 'freezer' | 'galon' | 'signal' | 'tutup'
  | 'treeWide' | 'weeds' | 'motor' | 'scooter' | 'spanduk' | 'spanduk2' | 'spanduk3' | 'spanduk4' | 'billboard';

type Part = { mat: MaterialKey; geo: THREE.BufferGeometry };
const DARK = rgb(0x26282b);
const STEEL = rgb(0x8d9296);
const BARK = rgb(0x6f5a45);
/** Bark under its texture, which darkens it a little: start lighter. */
const BARK_LIT = shade(BARK, 1.18);

function leafCards(b: MeshBatch, blobs: Array<[number, number, number, number]>, per: number, size: number, seed: number): void {
  const rnd = seededRandom(seed);
  const cy = blobs.reduce((s, q) => s + q[1], 0) / blobs.length;
  if (MeshBatch.lod < 1) {
    // Far version: fewer, larger cards cover the same crown.
    per = Math.max(3, Math.round(per * 0.5));
    size *= 1.35;
  }
  for (const [x, y, z, r] of blobs) {
    for (let i = 0; i < per; i++) {
      const a = rnd() * Math.PI * 2;
      const e = Math.acos(1 - 1.75 * rnd());
      const d = r * (0.72 + rnd() * 0.32);
      const n: [number, number, number] = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)];
      const p = [x + n[0] * d, y + n[1] * d * 0.78, z + n[2] * d];
      const s = size * (0.75 + rnd() * 0.5);
      const roll = rnd() * 7;
      const t = new THREE.Vector3(Math.cos(roll), (rnd() - 0.5) * 0.9, Math.sin(roll)).normalize();
      const nn = new THREE.Vector3(...n).lerp(new THREE.Vector3(0, 1, 0), 0.25).normalize();
      const u = new THREE.Vector3().crossVectors(t, nn).normalize();
      const v = new THREE.Vector3().crossVectors(nn, u).normalize().applyAxisAngle(u, (rnd() - 0.5) * 1.1);
      // Darker toward the underside and core of the crown.
      const k = 0.66 + 0.5 * Math.max(0, Math.min(1, (p[1] - cy) / (r * 1.4) + 0.5));
      const c: RGB = [k, k, k * 0.95];
      const base = b.vertexCount;
      for (const [du, dv, tu, tv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
        b.vertex([p[0] + (u.x * du + v.x * dv) * s, p[1] + (u.y * du + v.y * dv) * s, p[2] + (u.z * du + v.z * dv) * s], [nn.x, nn.y, nn.z], tu, tv, c);
      }
      b.tri(base, base + 1, base + 2);
      b.tri(base, base + 2, base + 3);
    }
  }
}

/**
 * A garden bush as planted in Jakarta front yards: a dark leafy core (so it is
 * never see-through), clusters of leaves round it, now and then bougainvillea
 * flowers through the leaves, sometimes in a terracotta pot.
 */
export function gardenBush(trim: MeshBatch, leaves: MeshBatch, x: number, z: number, size: number, seed: number): void {
  const rnd = seededRandom(seed);
  let y0 = 0;
  if (rnd() < 0.35) {
    // Big glazed or terracotta pot with a rim.
    const pot = [0xa65f3c, 0x8a4a2e, 0x5b6b73, 0xb88a5a][Math.floor(rnd() * 4)];
    trim.tube([x, 0, z], [x, 0.46, z], size * 0.42, size * 0.55, 14, rgb(pot), true);
    trim.tube([x, 0.44, z], [x, 0.52, z], size * 0.6, size * 0.6, 14, shade(rgb(pot), 0.85), true);
    y0 = 0.45;
  }
  const r = size * (0.85 + rnd() * 0.25);
  const cy = y0 + r * 0.95;
  trim.ball(x, cy, z, r * 0.78, r * 0.72, r * 0.78, rgb(0x3f5a24), 10, 7);
  // Uneven crown: a main mass and three smaller lobes, not one perfect sphere.
  const blobs: Array<[number, number, number, number]> = [[x, cy, z, r]];
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2;
    blobs.push([x + Math.cos(a) * r * 0.55, cy + (rnd() - 0.35) * r * 0.5, z + Math.sin(a) * r * 0.55, r * (0.5 + rnd() * 0.2)]);
  }
  leafCards(leaves, blobs, 16, r * 0.42, seed);
  if (rnd() < 0.55) {
    const flower = [0xd8327a, 0xe8559a, 0xf08a2e, 0xb02a8a, 0xf2f0f4][Math.floor(rnd() * 5)];
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const e = Math.acos(1 - 1.5 * rnd());
      const d = r * (0.92 + rnd() * 0.1);
      trim.ball(x + Math.sin(e) * Math.cos(a) * d, cy + Math.cos(e) * d * 0.8, z + Math.sin(e) * Math.sin(a) * d, 0.05, 0.035, 0.05, shade(rgb(flower), 0.85 + rnd() * 0.3), 5, 3);
    }
  }
}

function fronds(b: MeshBatch, y: number, n: number, len: number, wid: number, rise: number, droop: number, seed: number, col: RGB): void {
  const rnd = seededRandom(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
    const l = len * (0.82 + rnd() * 0.3);
    const up = rise * (0.5 + rnd() * 0.9);
    const seg = MeshBatch.lod < 1 ? 3 : 5;
    const base = b.vertexCount;
    for (let k = 0; k <= seg; k++) {
      const t = k / seg;
      const d = l * t;
      const h = y + up * Math.sin(t * 2.0) - droop * t * t * (0.7 + rnd() * 0.1);
      const w = wid * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t + 0.18)));
      for (const s of [-1, 1]) b.vertex([Math.cos(a) * d - Math.sin(a) * w * s, h - 0.12 * w, Math.sin(a) * d + Math.cos(a) * w * s], [Math.cos(a) * 0.25, 0.95, Math.sin(a) * 0.25], s < 0 ? 0 : 1, t, shade(col, 0.8 + t * 0.35));
      if (k) {
        const q = base + k * 2;
        b.tri(q - 2, q - 1, q + 1);
        b.tri(q - 2, q + 1, q);
      }
    }
  }
}

function buildParts(): Record<PropKey, Part[]> {
  const P = {} as Record<PropKey, Part[]>;
  const def = (key: PropKey, f: (get: (m: MaterialKey) => MeshBatch) => void) => {
    const m = new Map<MaterialKey, MeshBatch>();
    f((k) => {
      let b = m.get(k);
      if (!b) m.set(k, (b = new MeshBatch()));
      return b;
    });
    P[key] = [...m].map(([mat, b]) => ({ mat, geo: b.build() }));
  };

  /** After dark: the pool a lamp throws on the street, and the glare round the lamp itself. */
  const light = (b: MeshBatch, y: number, z: number, r: number, c: RGB) => {
    const k = shade(c, 0.5);
    b.quad([-r, 0.05, z + r], [r, 0.05, z + r], [r, 0.05, z - r], [-r, 0.05, z - r], k);
    const h = 0.62;
    b.quad([-h, y - h, z], [h, y - h, z], [h, y + h, z], [-h, y + h, z], shade(c, 0.7));
    b.quad([0, y - h, z + h], [0, y - h, z - h], [0, y + h, z - h], [0, y + h, z + h], shade(c, 0.7));
  };
  // A crown is many small overlapping lobes of different size, with gaps where
  // the sky shows, on limbs that fork: never one ball on a stick.
  const limbs = (b: MeshBatch, from: [number, number, number], r: number, tips: Array<[number, number, number, number]>, seed: number) => {
    const rnd = seededRandom(seed);
    for (const [x, y, z] of tips) {
      const m: [number, number, number] = [from[0] + (x - from[0]) * 0.5 + (rnd() - 0.5) * 0.35, from[1] + (y - from[1]) * 0.42, from[2] + (z - from[2]) * 0.5 + (rnd() - 0.5) * 0.35];
      b.tube(from, m, r, r * 0.62, 7, BARK_LIT);
      b.tube(m, [x, y, z], r * 0.62, r * 0.2, 5, BARK_LIT);
    }
  };
  const lobes = (n: number, spread: number, y: number, rise: number, size: number, seed: number): Array<[number, number, number, number]> => {
    const rnd = seededRandom(seed);
    return Array.from({ length: n }, (_, i) => {
      const a = i * 2.4 + rnd() * 0.7;
      const d = spread * Math.sqrt((i + 0.4) / n) * (0.85 + rnd() * 0.3);
      return [Math.cos(a) * d, y + rise * (1 - (d / spread) ** 2) + (rnd() - 0.5) * size * 0.7, Math.sin(a) * d, size * (0.7 + rnd() * 0.55)];
    });
  };
  def('treeRound', (g) => {
    const b = g('bark');
    const crown = lobes(9, 1.75, 3.3, 1.25, 0.85, 3);
    b.tube([0, -0.05, 0], [0.02, 0.35, 0], 0.27, 0.18, 10, BARK_LIT);
    b.tube([0.02, 0.35, 0], [0.1, 1.9, 0.05], 0.18, 0.13, 10, BARK_LIT);
    limbs(b, [0.1, 1.85, 0.05], 0.1, crown.filter((_, i) => i % 2 === 0), 5);
    leafCards(g('leaves'), crown, 28, 0.42, 3);
  });
  def('treeTall', (g) => {
    const b = g('bark');
    b.tube([0, -0.05, 0], [0.1, 5.0, 0], 0.17, 0.06, 10, shade(BARK_LIT, 1.15));
    // Ketapang kencana: airy tiers of small leaves on level branches.
    const tiers: Array<[number, number, number, number]> = [];
    for (const [y, r, n] of [[2.5, 1.75, 7], [3.4, 1.45, 6], [4.25, 1.1, 5], [5.05, 0.65, 4]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + y * 1.7;
        const d = r * (0.55 + ((i * 7) % 5) * 0.09);
        tiers.push([Math.cos(a) * d, y + ((i * 3) % 4) * 0.06, Math.sin(a) * d, r * 0.4]);
        b.tube([0.05, y - 0.28, 0], [Math.cos(a) * r * 0.85, y, Math.sin(a) * r * 0.85], 0.035, 0.012, 4, BARK_LIT);
      }
    }
    leafCards(g('leaves'), tiers, 9, 0.34, 5);
  });
  def('treeWide', (g) => {
    // Angsana or trembesi: the big shade tree of the main roads, wider than tall.
    const b = g('bark');
    const crown = lobes(17, 3.7, 5.3, 1.7, 1.15, 17);
    for (let i = 0; i < 5; i++) b.tube([Math.cos(i * 1.26) * 0.42, -0.05, Math.sin(i * 1.26) * 0.42], [Math.cos(i * 1.26) * 0.12, 0.75, Math.sin(i * 1.26) * 0.12], 0.13, 0.16, 6, BARK_LIT);
    b.tube([0, 0, 0], [0.12, 2.7, 0.06], 0.31, 0.23, 12, BARK_LIT);
    limbs(b, [0.12, 2.6, 0.06], 0.17, crown.filter((_, i) => i % 2 === 0), 9);
    leafCards(g('leaves'), crown, 24, 0.58, 21);
  });
  def('weeds', (g) => {
    // Grass and creepers pushing up where wall meets ground.
    const t = g('trim');
    const rnd = seededRandom(31);
    for (let i = 0; i < (MeshBatch.lod < 1 ? 9 : 26); i++) {
      const a = rnd() * 6.283, d = rnd() * rnd() * 0.34, h = 0.1 + rnd() * 0.22, w = 0.008 + rnd() * 0.012;
      const [c, q] = [Math.cos(a), Math.sin(a)];
      const [x, z] = [Math.cos(i * 2.4) * d, Math.sin(i * 2.4) * d];
      const tip: [number, number, number] = [x + q * h * 0.45, h, z - c * h * 0.45];
      const col = mix(rgb(0x5f7034), rgb(0x9a8b4a), rnd() * 0.7);
      const l: [number, number, number] = [x - c * w, 0, z - q * w], r: [number, number, number] = [x + c * w, 0, z + q * w];
      t.triangle(l, r, tip, col);
      t.triangle(r, l, tip, col);
    }
  });
  // Motorbikes parked in front of shops and houses, leaning on their stands.
  const bikes: Array<['motor' | 'scooter', string, number]> = [['motor', 'underbone', 0xffffff], ['scooter', 'scooter', 0xffffff]];
  for (const [key, style, color] of bikes) {
    def(key, (g) => {
      const d = Object.values(VEHICLE_DEFS).find((v) => v.style === style)!;
      parkedBike(d, color, g('gloss'), g('trim'), g('decals'));
    });
  }
  BANNERS.slice(0, 4).forEach((_, i) => {
    def(['spanduk', 'spanduk2', 'spanduk3', 'spanduk4'][i] as PropKey, (g) => {
      // Cloth banner tied between two bamboo poles, printed on both sides.
      const t = g('trim');
      for (const x of [-1.45, 1.45]) t.tube([x, 0, 0], [x * 1.01, 2.75, 0], 0.028, 0.02, 5, rgb(0xb59a62));
      for (const x of [-1.4, 1.4]) for (const y of [1.72, 2.5]) t.tube([x, y, 0], [x * 1.04, y, 0], 0.012, 0.012, 3, DARK);
      t.box(0, 2.11, 0, 2.78, 0.78, 0.008, rgb(0xe9e4d6));
      decal(g('decals'), BANNERS[i], [0, 2.11, 0.012], FRONT, 2.78, 0.78);
      decal(g('decals'), BANNERS[i + 4], [0, 2.11, -0.012], REAR, 2.78, 0.78);
    });
  });
  def('billboard', (g) => {
    // Two-sided advertising board on a steel mast, lit from above.
    const t = g('trim');
    g('galv').tube([0, 0, 0], [0, 7.2, 0], 0.17, 0.14, 12, shade(STEEL, 0.85));
    t.box(0, 0.2, 0, 0.7, 0.4, 0.7, rgb(0x8f8b82));
    t.box(0, 6.0, 0, 5.2, 2.5, 0.3, rgb(0x33363a), 0, { bottom: true });
    for (const s of [1, -1]) {
      [3, 7, 11].forEach((n, k) => {
        const i = s > 0 ? n : n + 8;
        const u = Math.floor(i / SIGN_ROWS) / SIGN_COLS, v = 1 - ((i % SIGN_ROWS) + 1) / SIGN_ROWS;
        const y = 6.79 - k * 0.79, z = s * 0.156;
        g('signs').quad([-2.52 * s, y - 0.385, z], [2.52 * s, y - 0.385, z], [2.52 * s, y + 0.385, z], [-2.52 * s, y + 0.385, z], [1, 1, 1], [u + 0.001, v + 0.001, u + 1 / SIGN_COLS - 0.001, v + 0.001, u + 1 / SIGN_COLS - 0.001, v + 1 / SIGN_ROWS - 0.001, u + 0.001, v + 1 / SIGN_ROWS - 0.001]);
      });
      for (const x of [-1.6, 0, 1.6]) {
        t.tube([x, 7.25, s * 0.15], [x, 7.5, s * 0.7], 0.018, 0.018, 4, DARK);
        g('lamp').box(x, 7.48, s * 0.74, 0.3, 0.05, 0.1, [1, 0.96, 0.86], 0, { bottom: true });
      }
    }
  });
  def('palm', (g) => {
    const t = g('trim');
    let p: [number, number, number] = [0, 0, 0];
    for (let i = 1; i <= 7; i++) {
      const q: [number, number, number] = [Math.sin(i * 0.23) * 0.5, i * 0.93, 0];
      g('palmBark').tube(p, q, 0.17 - i * 0.009, 0.165 - i * 0.01, 10, i % 2 ? rgb(0x9c8a72) : rgb(0x8d7b64));
      p = q;
    }
    const f = new MeshBatch();
    fronds(f, 0, 15, 2.7, 0.42, 1.25, 2.3, 7, [1, 1, 0.95]);
    const geo = f.build();
    geo.translate(p[0], p[1], p[2]);
    P.palm = [{ mat: 'frond', geo }];
    for (let i = 0; i < 5; i++) t.ball(p[0] + Math.cos(i * 1.3) * 0.22, p[1] - 0.18, p[2] + Math.sin(i * 1.3) * 0.22, 0.13, 0.15, 0.13, rgb(0x7f8c3c), 7, 5);
  });
  def('banana', (g) => {
    for (const [x, z, h] of [[0, 0, 1.7], [0.45, 0.3, 1.3]]) {
      g('stem').tube([x, 0, z], [x, h, z], 0.13, 0.08, 9, rgb(0x8a9b58));
      const f = g('frond');
      const n = f.vertexCount;
      fronds(f, h, 7, 1.5, 0.3, 1.3, 1.2, 11 + h * 10, [1.05, 1.15, 0.9]);
      void n;
    }
  });
  def('shrub', (g) => {
    // Dark core so light does not show straight through, leaves in uneven lobes, a few stems at the foot.
    const t = g('trim');
    t.ball(0, 0.3, 0, 0.28, 0.24, 0.28, rgb(0x3f5a24), 10, 7);
    t.ball(0.3, 0.26, 0.1, 0.19, 0.16, 0.19, rgb(0x3f5a24), 8, 6);
    for (const [x, z] of [[-0.08, 0.05], [0.1, -0.06], [0.3, 0.12]]) t.tube([x, 0, z], [x * 1.4, 0.22, z * 1.4], 0.018, 0.012, 4, rgb(0x5a4330));
    leafCards(g('leaves'), [[0, 0.36, 0, 0.42], [0.35, 0.3, 0.1, 0.32], [-0.2, 0.42, -0.15, 0.28]], 22, 0.25, 9);
  });
  def('pot', (g) => {
    const t = g('trim');
    t.tube([0, 0, 0], [0, 0.42, 0], 0.19, 0.27, 12, rgb(0xa65f3c), true);
    t.tube([0, 0.4, 0], [0, 0.47, 0], 0.29, 0.29, 12, rgb(0x8f4f31), true); // rim
    t.tube([0, 0.44, 0], [0, 0.46, 0], 0.26, 0.26, 12, rgb(0x3b2a1e), true); // soil
    t.ball(0, 0.72, 0, 0.22, 0.2, 0.22, rgb(0x3f5a24), 9, 6);
    leafCards(g('leaves'), [[0, 0.74, 0, 0.3], [0.1, 0.9, 0.05, 0.18]], 18, 0.2, 10);
    // Small clusters of pink blooms (as on the potted plants outside warung).
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const y = 0.76 + Math.sin(i * 1.7) * 0.12;
      for (let k = 0; k < 3; k++) {
        const b = a + (k - 1) * 0.12;
        t.ball(Math.cos(b) * 0.29, y + (k % 2) * 0.04, Math.sin(b) * 0.29, 0.024, 0.018, 0.024, rgb(k === 1 ? 0xf06aa8 : 0xd8327a), 5, 3);
      }
    }
  });
  def('pole', (g) => {
    const t = g('trim');
    const c = rgb(0xa9a49a);
    g('concrete').tube([0, 0, 0], [0, 8.6, 0], 0.17, 0.1, 12, shade(c, 1.12));
    t.box(0, 7.9, 0, 1.7, 0.1, 0.1, shade(DARK, 1.4));
    t.box(0, 7.25, 0, 1.2, 0.08, 0.08, shade(DARK, 1.4));
    for (const x of [-0.75, -0.3, 0.3, 0.75]) t.tube([x, 7.95, 0], [x, 8.15, 0], 0.045, 0.03, 6, rgb(0x7c3f2b), true);
    t.tube([0.32, 6.0, 0], [0.32, 6.75, 0], 0.21, 0.21, 10, rgb(0x70777a), true);
    t.box(0.02, 3.1, 0.17, 0.3, 0.45, 0.12, rgb(0x7f8487));
    // Tangle of telephone and internet lines: slack coils and splice boxes.
    for (let i = 0; i < 4; i++) {
      const y = 5.35 + i * 0.2;
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.283, b = ((k + 1) / 7) * 6.283, r = 0.2 + i * 0.035;
        t.tube([0.2 + Math.cos(a) * r, y + Math.sin(a) * r, 0.16 + i * 0.02], [0.2 + Math.cos(b) * r, y + Math.sin(b) * r, 0.16 + i * 0.02], 0.013, 0.013, 3, DARK);
      }
    }
    t.box(-0.24, 5.6, 0.12, 0.2, 0.34, 0.14, rgb(0x2b2d30));
    t.box(0.3, 4.9, 0.14, 0.16, 0.26, 0.12, rgb(0xc9c6bd));
    // Paper bills pasted round the foot.
    for (const [a, y, c] of [[0.3, 1.5, 0xe8e2cc], [1.9, 1.25, 0xd9a92a], [3.6, 1.6, 0xe9e9e9], [5.0, 1.15, 0xc96a5a]]) t.box(Math.sin(a) * 0.158, y, Math.cos(a) * 0.158, 0.17, 0.24, 0.012, rgb(c), a);
    // The kampung street light is bolted to the power pole.
    t.tube([0, 6.0, 0.1], [0, 6.35, 1.15], 0.024, 0.02, 5, shade(STEEL, 0.8));
    t.box(0, 6.36, 1.3, 0.17, 0.08, 0.42, shade(STEEL, 0.7));
    g('lamp').box(0, 6.31, 1.32, 0.12, 0.035, 0.32, [1, 0.8, 0.5], 0, { bottom: true });
    light(g('pool'), 6.3, 1.32, 4.6, [1, 0.62, 0.28]);
  });
  def('lamp', (g) => {
    const t = g('trim');
    g('galv').tube([0, 0, 0], [0, 6.6, 0], 0.09, 0.055, 10, shade(STEEL, 1.12));
    g('galv').tube([0, 6.55, 0], [0, 6.95, 1.5], 0.045, 0.035, 6, shade(STEEL, 1.12));
    t.box(0, 6.95, 1.75, 0.24, 0.09, 0.62, shade(STEEL, 0.8));
    g('lamp').box(0, 6.89, 1.78, 0.18, 0.04, 0.48, [1, 0.97, 0.88], 0, { bottom: true });
    t.box(0, 0.25, 0, 0.28, 0.5, 0.28, shade(STEEL, 0.75));
    light(g('pool'), 6.88, 1.78, 6.4, [1, 0.8, 0.52]);
  });
  def('bin', (g) => {
    const t = g('trim');
    [[-0.5, 0x3a7d44], [0, 0xd9a92a], [0.5, 0xb8322a]].forEach(([x, c]) => {
      t.tube([x, 0.12, 0], [x, 0.78, 0], 0.17, 0.21, 12, rgb(c));
      t.ball(x, 0.78, 0, 0.22, 0.12, 0.22, shade(rgb(c), 0.8), 12, 4, 0, Math.PI / 2);
    });
    t.box(0, 0.1, 0, 1.5, 0.05, 0.08, DARK);
    for (const x of [-0.72, 0.72]) t.box(x, 0.45, 0, 0.05, 0.9, 0.05, DARK);
  });
  def('bench', (g) => {
    const t = g('trim');
    for (let i = 0; i < 4; i++) t.box(0, 0.44, -0.18 + i * 0.12, 1.6, 0.04, 0.09, rgb(0x8f623c));
    for (let i = 0; i < 3; i++) t.box(0, 0.62 + i * 0.13, -0.26, 1.6, 0.09, 0.04, rgb(0x8f623c));
    for (const x of [-0.65, 0.65]) {
      t.box(x, 0.21, 0, 0.06, 0.42, 0.42, DARK);
      t.box(x, 0.62, -0.23, 0.06, 0.5, 0.05, DARK);
    }
  });
  def('cart', (g) => {
    // Gerobak: glazed food cart with a tarpaulin roof.
    const t = g('trim');
    const blue = rgb(0x2f6fa8);
    t.box(0, 0.75, 0, 1.7, 0.6, 0.75, blue);
    // Aluminium kick plate and corner strips, as on a real gerobak.
    const al = g('galv');
    al.box(0, 0.52, 0, 1.72, 0.14, 0.77, rgb(0xd5d9dc));
    for (const x of [-0.85, 0.85]) for (const z of [-0.375, 0.375]) al.box(x, 0.75, z, 0.04, 0.6, 0.04, rgb(0xd5d9dc));
    // Green 3 kg LPG tank and a bucket under the cart.
    t.tube([0.45, 0.04, -0.1], [0.45, 0.32, -0.1], 0.13, 0.13, 12, rgb(0x3f9b3a), true);
    t.tube([0.45, 0.32, -0.1], [0.45, 0.38, -0.1], 0.03, 0.03, 8, rgb(0xd9d9d0), true);
    t.tube([-0.4, 0.02, 0.05], [-0.4, 0.26, 0.05], 0.12, 0.15, 12, rgb(0x2a63b8), true);
    t.box(0, 0.76, 0.38, 1.5, 0.4, 0.02, rgb(0xf0e6c8));
    decal(g('decals'), 'bakso', [0, 0.76, 0.394], FRONT, 1.4, 0.32);
    t.box(0, 1.07, 0, 1.85, 0.05, 0.9, rgb(0xc6cbcd));
    g('glass').box(-0.35, 1.38, 0, 0.9, 0.55, 0.6, rgb(0x5a7078));
    for (let i = 0; i < 4; i++) t.ball(-0.62 + i * 0.18, 1.18, 0.1, 0.075, 0.075, 0.075, rgb(0xc98a4a), 7, 5);
    for (const [x, z] of [[-0.88, -0.4], [0.88, -0.4], [-0.88, 0.4], [0.88, 0.4]]) t.tube([x, 1.05, z], [x, 2.15, z], 0.018, 0.018, 4, STEEL);
    t.quad([-1.15, 2.05, 0.85], [1.15, 2.05, 0.85], [1.15, 2.35, 0], [-1.15, 2.35, 0], rgb(0xd9772b));
    t.quad([1.15, 2.05, -0.85], [-1.15, 2.05, -0.85], [-1.15, 2.35, 0], [1.15, 2.35, 0], shade(rgb(0xd9772b), 0.9));
    t.quad([1.15, 2.03, 0.85], [-1.15, 2.03, 0.85], [-1.15, 2.33, 0], [1.15, 2.33, 0], rgb(0x6b3a1c));
    t.quad([-1.15, 2.03, -0.85], [1.15, 2.03, -0.85], [1.15, 2.33, 0], [-1.15, 2.33, 0], rgb(0x6b3a1c));
    // Wheels: grey tyre, chrome rim, a red painted disc and hub (not a black slab).
    for (const x of [-0.86, 0.86]) {
      const o = Math.sign(x);
      t.tube([x - 0.04, 0.33, 0], [x + 0.04, 0.33, 0], 0.33, 0.33, 18, rgb(0x3a3835), true);
      t.tube([x + o * 0.04, 0.33, 0], [x + o * 0.046, 0.33, 0], 0.27, 0.27, 18, rgb(0xdfe3e6), true);
      t.tube([x + o * 0.046, 0.33, 0], [x + o * 0.05, 0.33, 0], 0.23, 0.23, 18, rgb(0xc23a34), true);
      t.tube([x + o * 0.05, 0.33, 0], [x + o * 0.075, 0.33, 0], 0.06, 0.06, 10, rgb(0xdfe3e6), true);
    }
    t.tube([0.5, 1.1, 0], [0.5, 1.38, 0], 0.17, 0.2, 12, rgb(0xb9bec0), true);
  });
  def('tutup', (g) => {
    // "Closed" board hung on a food cart's glass case, on a string from the roof bar.
    const t = g('trim');
    t.box(0, 1.36, 0.33, 0.86, 0.3, 0.025, rgb(0xb8191f));
    t.box(0, 1.36, 0.318, 0.9, 0.34, 0.012, rgb(0xf2efe6)); // white rim
    for (const x of [-0.34, 0.34]) t.tube([x, 1.5, 0.33], [x * 0.4, 2.0, 0.2], 0.004, 0.004, 3, DARK);
    decal(g('decals'), 'tutup', [0, 1.36, 0.345], FRONT, 0.76, 0.19);
    // A cloth thrown over the case.
    t.box(-0.35, 1.67, 0, 0.98, 0.03, 0.66, rgb(0x3f6b8f));
    t.box(-0.35, 1.45, -0.31, 0.98, 0.44, 0.02, rgb(0x3f6b8f));
  });
  def('stool', (g) => {
    const t = g('trim');
    t.tube([0, 0.4, 0], [0, 0.44, 0], 0.17, 0.16, 12, rgb(0xc23a34), true);
    for (let i = 0; i < 4; i++) t.tube([Math.cos(i * 1.571 + 0.78) * 0.17, 0, Math.sin(i * 1.571 + 0.78) * 0.17], [Math.cos(i * 1.571 + 0.78) * 0.13, 0.41, Math.sin(i * 1.571 + 0.78) * 0.13], 0.025, 0.03, 4, rgb(0xb0332e));
  });
  def('table', (g) => {
    const t = g('trim');
    t.box(0, 0.72, 0, 1.1, 0.04, 0.7, rgb(0xd8c7a4), 0, { bottom: true });
    for (const [x, z] of [[-0.48, -0.28], [0.48, -0.28], [-0.48, 0.28], [0.48, 0.28]]) t.box(x, 0.35, z, 0.05, 0.7, 0.05, rgb(0x6b4a30));
    t.tube([0.2, 0.74, 0.1], [0.2, 0.92, 0.1], 0.035, 0.025, 7, rgb(0xb8322a), true);
    t.box(-0.15, 0.78, 0, 0.16, 0.08, 0.1, [0.9, 0.9, 0.9]);
  });
  def('cone', (g) => {
    const t = g('trim');
    t.box(0, 0.02, 0, 0.36, 0.04, 0.36, DARK);
    t.tube([0, 0.03, 0], [0, 0.3, 0], 0.13, 0.085, 12, rgb(0xe4571e));
    t.tube([0, 0.3, 0], [0, 0.45, 0], 0.085, 0.056, 12, rgb(0xf0efe8));
    t.tube([0, 0.45, 0], [0, 0.66, 0], 0.056, 0.022, 12, rgb(0xe4571e), true);
  });
  def('bollard', (g) => {
    const t = g('trim');
    t.tube([0, 0, 0], [0, 0.3, 0], 0.075, 0.075, 10, rgb(0xd9a92a));
    t.tube([0, 0.3, 0], [0, 0.5, 0], 0.076, 0.076, 10, DARK);
    t.tube([0, 0.5, 0], [0, 0.78, 0], 0.075, 0.075, 10, rgb(0xd9a92a), true);
  });
  const roundSign = (g: (m: MaterialKey) => MeshBatch) => {
    const t = g('trim');
    t.tube([0, 0, 0], [0, 2.5, 0], 0.03, 0.03, 6, STEEL);
    return t;
  };
  def('signNoPark', (g) => {
    const t = roundSign(g);
    t.tube([0, 2.3, 0.03], [0, 2.3, 0.05], 0.3, 0.3, 24, rgb(0xc4261d), true);
    t.tube([0, 2.3, 0.05], [0, 2.3, 0.055], 0.235, 0.235, 24, rgb(0xf4f4f0), true);
    // Letter P with a red slash.
    t.box(-0.06, 2.3, 0.06, 0.05, 0.26, 0.01, DARK);
    t.box(0.02, 2.405, 0.06, 0.13, 0.045, 0.01, DARK);
    t.box(0.02, 2.3, 0.06, 0.13, 0.045, 0.01, DARK);
    t.box(0.075, 2.35, 0.06, 0.045, 0.13, 0.01, DARK);
    t.quad([-0.19, 2.14, 0.068], [-0.15, 2.1, 0.068], [0.19, 2.46, 0.068], [0.15, 2.5, 0.068], rgb(0xc4261d));
  });
  def('signParking', (g) => {
    const t = roundSign(g);
    t.box(0, 2.25, 0.04, 0.62, 0.62, 0.03, rgb(0x1758a8));
    t.box(-0.1, 2.25, 0.06, 0.08, 0.44, 0.012, [1, 1, 1]);
    t.box(0.03, 2.43, 0.06, 0.22, 0.08, 0.012, [1, 1, 1]);
    t.box(0.03, 2.24, 0.06, 0.22, 0.08, 0.012, [1, 1, 1]);
    t.box(0.13, 2.335, 0.06, 0.08, 0.2, 0.012, [1, 1, 1]);
  });
  def('flag', (g) => {
    const t = g('trim');
    t.tube([0, 0, 0], [0.12, 3.4, 0], 0.025, 0.012, 5, rgb(0xbfa777));
    const n = 7;
    for (let i = 0; i < n; i++) {
      const y0 = 3.3 - i * 0.34, y1 = y0 - 0.34;
      const w = (y: number) => 0.1 + 0.42 * Math.sin(Math.PI * Math.min(1, (3.4 - y) / 2.6));
      const c = i % 3 === 1 ? rgb(0xf2efe6) : [1, 1, 1].map((_, k) => rgb(0xc62b2b)[k]) as RGB;
      for (const s of [0, 1]) {
        const q: Array<[number, number, number]> = [[0.05, y1, 0.02], [0.05 + w(y1), y1, 0.05], [0.05 + w(y0), y0, 0.02], [0.05, y0, 0.02]];
        s ? t.quad(q[1], q[0], q[3], q[2], shade(c, 0.85)) : t.quad(q[0], q[1], q[2], q[3], c);
      }
    }
  });
  def('freezer', (g) => {
    const t = g('trim');
    t.box(0, 0.45, 0, 1.3, 0.9, 0.7, rgb(0xeef0f0));
    t.box(0, 0.5, 0.355, 1.2, 0.5, 0.01, rgb(0xd6001c));
    decal(g('decals'), 'wells', [0, 0.5, 0.364], FRONT, 1.15, 0.4);
    g('glass').box(0, 0.93, 0, 1.2, 0.05, 0.6, rgb(0x5f7f8c));
  });
  def('galon', (g) => {
    const t = g('trim');
    for (let i = 0; i < 6; i++) {
      const x = (i % 3) * 0.32, z = Math.floor(i / 3) * 0.32;
      t.tube([x, 0, z], [x, 0.38, z], 0.14, 0.14, 10, rgb(0x5d9fd0));
      t.ball(x, 0.38, z, 0.14, 0.09, 0.14, rgb(0x6fb0de), 10, 4, 0, Math.PI / 2);
      if (z) decal(g('decals'), 'aque', [x, 0.2, z + 0.145], FRONT, 0.24, 0.1);
    }
  });
  def('signal', (g) => {
    const t = g('trim');
    t.tube([0, 0, 0], [0, 4.3, 0], 0.08, 0.07, 8, rgb(0x55595c));
    t.box(0, 3.9, 0.16, 0.34, 0.95, 0.22, DARK);
    for (const [y, c] of [[4.2, 0x5a1512], [3.9, 0x5c4a10], [3.6, 0x35d06a]]) g('lamp').tube([0, y, 0.27], [0, y, 0.29], 0.11, 0.11, 12, rgb(c), true);
  });
  return P;
}

/** Geometry of every prop, in full or simplified for the distance. Built once. */
const built: { near?: Record<PropKey, Part[]>; far?: Record<PropKey, Part[]> } = {};
export function propParts(far: boolean): Record<PropKey, Part[]> {
  if (!far) return (built.near ??= buildParts());
  if (!built.far) {
    MeshBatch.lod = 0.4;
    built.far = buildParts();
    MeshBatch.lod = 1;
  }
  return built.far;
}

/**
 * Props low and sturdy enough to stand on after a jump: height of the top in
 * metres at scale 1. Anything not listed is a plain obstacle.
 */
export const STAND_TOP: Partial<Record<PropKey, number>> = {
  stool: 0.44,
  bench: 0.46,
  pot: 0.42,
  galon: 0.47,
  shrub: 0.5,
};

/** Placements of one kind of prop: a 4x4 matrix and a brightness each. */
class Placed {
  tint: number[] = [];
  private f = new Float32Array(16 * 8);
  push(m: ArrayLike<number>, tint: number): void {
    const at = this.tint.length * 16;
    if (at + 16 > this.f.length) {
      const bigger = new Float32Array(this.f.length * 2);
      bigger.set(this.f);
      this.f = bigger;
    }
    this.f.set(m, at);
    this.tint.push(tint);
  }
  packed(): Float32Array {
    return this.f;
  }
}

/** Where the props of one stretch of map stand; PropRenderer draws them. */
export class PropField {
  private items = new Map<PropKey, Placed>();
  private spots = new Map<PropKey, Array<{ x: number; z: number; yaw: number }>>();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private mat = new THREE.Matrix4();

  add(key: PropKey, x: number, z: number, opts: { y?: number; yaw?: number; scale?: number; tint?: number; stretch?: number; roll?: number } = {}): void {
    const s = opts.scale ?? 1;
    this.mat.compose(new THREE.Vector3(x, opts.y ?? 0, z), this.q.setFromEuler(this.e.set(0, opts.yaw ?? 0, opts.roll ?? 0, 'YXZ')), new THREE.Vector3(s * (opts.stretch ?? 1), s, s));
    let l = this.items.get(key);
    if (!l) this.items.set(key, (l = new Placed()));
    l.push(this.mat.elements, opts.tint ?? 1);
    const spots = this.spots.get(key) ?? [];
    spots.push({ x, z, yaw: opts.yaw ?? 0 });
    this.spots.set(key, spots);
  }

  /** Where every prop of one kind was put. */
  placements(key: PropKey): ReadonlyArray<{ x: number; z: number; yaw: number }> {
    return this.spots.get(key) ?? [];
  }
  keys(): Iterable<PropKey> {
    return this.items.keys();
  }
  list(key: PropKey): Placed | undefined {
    return this.items.get(key);
  }
}

/** Places to sit on a prop: two on a bench, one on a stool. */
export function addSeats(col: CollisionWorld, key: string, x: number, z: number, yaw: number, scale = 1, lift = 0): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // Local (lx, lz) to world: three.js turns +z towards (sin yaw, cos yaw).
  const at = (lx: number, lz: number) => [x + lx * c + lz * s, z - lx * s + lz * c] as const;
  if (key === 'bench') {
    // A 1.6 m bench seats three: someone can always sit down beside another.
    for (const lx of [-0.52, 0, 0.52]) {
      const [sx, sz] = at(lx * scale, 0.04 * scale);
      col.addSeat(sx, sz, 0.46 * scale + lift, yaw);
    }
  } else if (key === 'stool') {
    col.addSeat(x, z, 0.44 * scale + lift, yaw);
  }
}

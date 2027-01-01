// What the attendant eats and drinks, as it is held. Everything is eaten in one of two ways, in both hands or
// with a spoon from a bowl, and drunk in one; only shape and colour tell one dish from another.
//
// In metres. Something in both hands: x to the eater's right, y the top, z towards the mouth. A bowl: y up.
// A spoon: z from the handle to its tip, y up. A bottle or cup: z from its bottom to its opening.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Plan } from '../sim/Meal';
import { labelTexture } from './Textures';

/** How a hand goes round it: a slab or rod between fingers and thumb, a bottle in the fist, a spoon like a pen, a bowl on the palm. */
export type Hold = 'clamp' | 'fist' | 'pen' | 'palm';
export interface Item {
  prop: THREE.Object3D;
  hold: Hold;
  /** How far a point is outside it; negative inside. */
  sd: (x: number, y: number, z: number) => number;
  /** clamp: half its width; fist and pen: how far along it is held. */
  at: number;
  /** clamp: half its depth; its front edge lies under the thumb. */
  half?: number;
}
export interface Food {
  plan: Plan;
  right: Item;
  left?: Item;
  /** What is between the lips for the coming mouthful, in the right hand's thing. */
  lips: THREE.Vector3;
  /** The next mouthful is on the spoon. */
  scoop(): void;
  /** The teeth are in it, 0..1. */
  squash(k: number): void;
  /** The n-th mouthful is off it. */
  bite(n: number): void;
  /** How far the spoon goes down in the bowl. */
  deep: number;
  dispose(): void;
}

type RGB = readonly [number, number, number];
const rgb = (hex: number): RGB => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const noise = (x: number, y: number, z: number): number => { const s = Math.sin(x * 1271.3 + y * 3117.7 + z * 2741.9) * 43758.5; return s - Math.floor(s); };
const lump = (x: number, y: number, z: number): number => Math.sin(x * 190 + 1.3) * Math.sin(y * 230 + z * 90) * Math.sin(z * 170 + 0.7);

/** Coloured by where its points are. */
function paint(g: THREE.BufferGeometry, colour: (x: number, y: number, z: number) => RGB): THREE.BufferGeometry {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.set(colour(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
const solid = (g: THREE.BufferGeometry, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh => {
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: !!g.attributes.color, roughness, ...extra }));
  m.castShadow = true;
  return m;
};

/** What a slab or a rod looks like. */
interface Shape {
  size: readonly [number, number, number]; // half its width, height and depth
  square?: number; // 2 an egg .. 8 a box
  top: number;
  side?: number;
  inside: number; // where it has been bitten
  filling?: number; // a layer in the middle of that
  rows?: number; // kernels round a cob, or pieces along a stick
  rough?: number; // bumps (m)
  bites: number;
  chews?: number;
  shine?: number;
}

const BITE = 0.021;

function inHands(s: Shape): Food {
  const [hx, hy, hz] = s.size, n = s.square ?? 3, e = 2 / n, rod = s.rows !== undefined;
  const bare = new THREE.SphereGeometry(1, 72, 48);
  bare.deleteAttribute('uv');
  bare.deleteAttribute('normal');
  const g = mergeVertices(bare, 1e-4), p = g.attributes.position as THREE.BufferAttribute;
  const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (rod) {
      // Along x: the poles of the ball are its ends.
      const a = Math.atan2(z, x), u = pow(y), r = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 7)));
      const grain = 1 + (s.rough ?? 0) / hy * (0.5 + 0.5 * Math.cos(a * 12)) * Math.abs(Math.sin(u * s.rows! * 1.57));
      p.setXYZ(i, u * hx, Math.sin(a) * r * hy * grain, Math.cos(a) * r * hz * grain);
    } else {
      const q = Math.hypot(x, z) || 1, l = pow(q);
      const k = 1 + (s.rough ?? 0) / hy * lump(x * hx, y * hy, z * hz);
      const edge = 1 + (k - 1) * Math.min(1, (hy / hx) * 1.5);
      p.setXYZ(i, pow(x / q) * l * hx * edge, pow(y) * hy + lump(x * hx * 0.5, 0.01, z * hz * 0.5) * (s.rough ?? 0), pow(z / q) * l * hz * edge);
    }
  }
  const top = rgb(s.top), side = rgb(s.side ?? s.top), inside = rgb(s.inside), filling = s.filling === undefined ? inside : rgb(s.filling);
  const mix = (a: RGB, b: RGB, k: number, l: number): RGB => [0, 1, 2].map((i) => (a[i] + (b[i] - a[i]) * k) * l) as unknown as RGB;
  paint(g, (x, y, z) => mix(side, top, rod ? 0.5 + 0.5 * Math.sin(x * 420) : Math.min(1, Math.max(0, y / hy + 0.55)), 0.9 + 0.16 * noise(Math.round(x * 500), Math.round(y * 500), Math.round(z * 500))));
  const mesh = solid(g, s.shine ? 1 - s.shine : 0.82), prop = new THREE.Group().add(mesh), c = g.attributes.color as THREE.BufferAttribute;
  // From one side to the other, then deeper: each bite in front of what is left.
  const row = rod ? [-0.3, 0.05, 0.38, -0.12, 0.22] : [0.02, -0.34, 0.36], start = p.array.slice() as Float32Array;
  const at = (i: number): THREE.Vector3 => {
    const x = row[i % row.length] * hx;
    // The front there, as it is now.
    let z = -hz;
    for (let k = 0; k < p.count; k++) if (Math.abs(p.getX(k) - x) < 0.006 && Math.abs(p.getY(k)) < hy) z = Math.max(z, p.getZ(k));
    return new THREE.Vector3(x, 0, z);
  };
  const lips = at(0);
  let bitten = 0, pressed = 0;
  const shown = (): void => {
    p.needsUpdate = c.needsUpdate = true;
    g.computeVertexNormals();
  };
  return {
    plan: { kind: 'bite', bites: s.bites, chews: s.chews ?? 5, wide: Math.min(1, 0.5 + hy * 14) },
    right: { prop, hold: 'clamp', at: hx, half: hz, sd: rod
      ? (x, y, z) => Math.max(Math.hypot(y, z) - hy - (s.rough ?? 0), Math.abs(x) - hx)
      : (x, y, z) => {
        const q = [x / hx, y / hy, z / hz].map(Math.abs), k = Math.max(1e-3, (q[0] ** n + q[1] ** n + q[2] ** n) ** (1 / n)), g = (i: number, h: number): number => (q[i] / k) ** (n - 1) / h;
        return (k - 1) / Math.hypot(g(0, hx), g(1, hy), g(2, hz)); // how fast it grows outwards makes metres of it
      } },
    lips, deep: 0,
    scoop: () => {},
    squash: (k) => {
      if (k === pressed) return;
      pressed = k;
      // Pressed flat between the teeth, and only there.
      for (let i = 0; i < p.count; i++) {
        const d = Math.hypot(p.getX(i) - lips.x, (p.getZ(i) - lips.z) * 0.8) / 0.024;
        p.setY(i, start[i * 3 + 1] * (1 - (rod ? 0.05 : 0.3) * k * Math.exp(-d * d)));
      }
      shown();
    },
    bite: () => {
      const r = rod ? 0.02 : BITE, z0 = lips.z + r * (rod ? 0.62 : 0.08);
      for (let i = 0; i < p.count; i++) {
        const dx = p.getX(i) - lips.x, y = start[i * 3 + 1], z = p.getZ(i), flat = dx * dx + (rod ? 0 : y * y * 0.12), wave = 1 + 0.07 * Math.sin(dx * 900);
        if (flat >= r * r) continue;
        const back = z0 - Math.sqrt(r * r - flat) * wave;
        if (z <= back) continue;
        p.setZ(i, back);
        c.setXYZ(i, ...mix(inside, filling, Math.abs(y) < hy * 0.4 ? 1 : 0, 0.85 + 0.25 * noise(Math.round(dx * 700), Math.round(y * 700), i % 7)));
      }
      bitten++;
      pressed = -1; // the next pressing starts from this shape
      for (let i = 0; i < p.count; i++) p.setY(i, start[i * 3 + 1]);
      shown();
      lips.copy(at(bitten));
    },
    dispose: () => drop(prop),
  };
}

const BOWL = { r: 0.066, h: 0.052, foot: 0.03 };

/** What is in a bowl. */
interface Dish { fill: number; top?: number; bits?: number; shape?: 'ball' | 'chunk' | 'grain' | 'strand'; wet?: boolean; bites?: number; chews?: number }

function inBowl(d: Dish): Food {
  const { r, h, foot } = BOWL, prop = new THREE.Group(), outline = [[0, 0], [foot, 0], [foot, 0.004], [r * 0.72, h * 0.32], [r * 0.93, h * 0.7], [r, h], [r - 0.002, h], [r * 0.9, h * 0.7], [r * 0.69, h * 0.34], [foot, 0.007], [0, 0.007]];
  const shell = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 40);
  prop.add(solid(paint(shell, (x, y, z) => { const a = Math.atan2(z, x), band = Math.hypot(x, z) > r * 0.9 && y < h * 0.9 && y > h * 0.66; return band && Math.sin(a * 14) > 0 ? rgb(0xc02a24) : rgb(0xf3f1ea); }), 0.35, { side: THREE.DoubleSide }));
  // The food: a surface that sinks as it is eaten, and bits on it.
  const fill = new THREE.Group(), surface = new THREE.CircleGeometry(1, 36, 0, Math.PI * 2).rotateX(-Math.PI / 2), base = rgb(d.fill);
  const heap = new THREE.SphereGeometry(1, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const ground = solid(d.wet ? surface : paint(heap, (x, y, z) => { const k = 0.8 + 0.35 * noise(Math.round(x * 24), Math.round(y * 24), Math.round(z * 24)); return [base[0] * k, base[1] * k, base[2] * k]; }), d.wet ? 0.15 : 0.75, d.wet ? { color: d.fill, transparent: true, opacity: 0.92 } : {});
  if (!d.wet) heap.attributes.position.needsUpdate = true;
  fill.add(ground);
  prop.add(fill);
  const bit = (seed: number): THREE.BufferGeometry => {
    const c = rgb(d.bits ?? d.fill), q = (i: number): number => noise(seed, i, 1);
    const g = d.shape === 'ball' ? new THREE.SphereGeometry(0.0125, 16, 12)
      : d.shape === 'strand' ? new THREE.TorusGeometry(0.011 + 0.006 * q(1), 0.0017, 6, 26, 5)
      : d.shape === 'grain' ? new THREE.IcosahedronGeometry(0.005 + 0.003 * q(2), 0)
      : new THREE.BoxGeometry(0.02, 0.012, 0.016, 2, 2, 2);
    return paint(g, (x, y, z) => { const k = 0.85 + 0.25 * noise(Math.round(x * 400), Math.round(y * 400), Math.round(z * 400)); return d.top !== undefined && y > 0.003 ? rgb(d.top) : [c[0] * k, c[1] * k, c[2] * k]; });
  };
  const bites = d.bites ?? 6, count = d.shape === 'strand' ? 16 : d.shape === 'grain' ? 26 : bites + 2, bits = Array.from({ length: count }, (_, i) => {
    const m = solid(bit(i), 0.55), a = i * 2.4, k = Math.sqrt((i + 0.4) / count) * (d.shape === 'strand' ? 0.6 : 0.74);
    m.position.set(Math.cos(a) * k, 0, Math.sin(a) * k);
    m.rotation.set(d.shape === 'strand' ? Math.PI / 2 + noise(i, 2, 3) * 0.6 : noise(i, 1, 1) * 0.6, noise(i, 5, 2) * 6, 0);
    m.userData.at = [m.position.x, m.position.z];
    fill.add(m);
    return m;
  });
  const level = (k: number): void => {
    const y = 0.011 + (h * 0.72 - 0.011) * k, wide = (y > h * 0.33 ? r * (0.69 + 0.21 * Math.min(1, (y / h - 0.34) / 0.36)) : foot + (r * 0.69 - foot) * (y - 0.007) / (h * 0.34 - 0.007)) - 0.001;
    ground.position.y = y;
    ground.scale.set(wide, d.wet ? 1 : 0.013 * k + 0.001, wide);
    for (const [i, b] of bits.entries()) {
      const [x, z] = b.userData.at as [number, number];
      b.position.set(x * wide, y + (d.wet ? 0.002 : 0.013 * k * Math.sqrt(Math.max(0, 1 - x * x - z * z)) + 0.001), z * wide);
      b.visible = i < Math.ceil(count * k);
    }
  };
  level(1);
  // The spoon: a bowl of its own, and a long handle.
  const spoon = new THREE.Group(), steel = { metalness: 0.85, color: 0xd6d8da };
  const cup = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  cup.scale(0.0155, 0.0065, 0.023);
  spoon.add(solid(cup, 0.28, { ...steel, side: THREE.DoubleSide }));
  const line = new THREE.CatmullRomCurve3([[0, -0.001, -0.021], [0, 0.005, -0.04], [0, 0.009, -0.075], [0, 0.006, -0.155]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
  const handle = new THREE.TubeGeometry(line, 20, 0.0024, 8);
  spoon.add(solid(handle, 0.28, steel));
  const load = new THREE.Group(), morsel = solid(bit(99), 0.5), under = solid(paint(new THREE.SphereGeometry(1, 16, 10), () => base), d.wet ? 0.2 : 0.75);
  under.scale.set(0.0135, 0.0045, 0.0195);
  morsel.position.y = d.shape === 'ball' ? 0.008 : 0.006;
  if (d.shape === 'strand') morsel.rotation.x = Math.PI / 2 - 0.2;
  load.add(under, morsel);
  load.visible = false;
  spoon.add(load);
  return {
    plan: { kind: 'spoon', bites, chews: d.chews ?? 5, wide: d.shape === 'ball' ? 0.8 : 0.65 },
    right: { prop: spoon, hold: 'pen', at: -0.112, sd: (x, y, z) => Math.hypot(x, y - 0.0075, Math.max(0, -0.16 - z, z + 0.03)) - 0.0028 },
    left: { prop, hold: 'palm', at: 0, sd: (x, y, z) => { const q = Math.hypot(x, z), rim = foot + (r - foot) * Math.min(1, Math.max(0, y / h)) ** 0.55; return Math.max((q - rim) * 0.8, -y, y - h); } },
    lips: new THREE.Vector3(0, 0.001, 0.006), deep: 0.018,
    scoop: () => { load.visible = true; },
    squash: () => {},
    bite: (n) => { load.visible = false; level(1 - n / bites); },
    dispose: () => { drop(prop); drop(spoon); },
  };
}

/** A bottle, or a cup without a lid. */
interface Drink { kind: 'bottle' | 'cup'; text: string; colour: string; ink: string; liquid: number }

function inGlass(d: Drink): Food {
  const bottle = d.kind === 'bottle', prop = new THREE.Group(), R = bottle ? 0.029 : 0.034, H = bottle ? 0.19 : 0.098, neck = 0.0115, lip = bottle ? neck : R * 1.06;
  const outline = bottle ? [[0, 0], [R * 0.9, 0], [R, 0.006], [R, 0.118], [R * 0.9, 0.135], [neck * 1.15, 0.166], [neck, 0.172], [neck, H], [neck - 0.0015, H], [neck - 0.0015, 0.17]] : [[0, 0], [R * 0.74, 0], [lip, H], [lip - 0.0015, H], [R * 0.72, 0.003], [0, 0.003]];
  const up = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(Math.PI / 2);
  const wall = solid(up(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 36)), 0.12, { color: 0xe9f4f6, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
  wall.renderOrder = 2;
  const wet = solid(up(new THREE.CylinderGeometry(bottle ? R * 0.95 : R * 1.0, bottle ? R * 0.95 : R * 0.72, 1, 28).translate(0, 0.5, 0)), 0.15, { color: d.liquid, transparent: true, opacity: 0.82 });
  wet.renderOrder = 1;
  wet.position.z = 0.004;
  prop.add(wet, wall);
  const band = bottle ? [0.05, 0.1] : [0.022, 0.07], wide = (z: number): number => (bottle ? R : R * 0.74 + (lip - R * 0.74) * (z / H)) + 0.0006;
  const label = up(new THREE.CylinderGeometry(wide(band[1]), wide(band[0]), band[1] - band[0], 36, 1, true).translate(0, (band[0] + band[1]) / 2, 0));
  prop.add(solid(label, 0.5, { map: labelTexture(512, 128, (c, w, h) => {
    c.fillStyle = d.colour;
    c.fillRect(0, 0, w, h);
    c.fillStyle = d.ink;
    c.font = `900 ${Math.min(74, 420 / Math.max(4, d.text.length))}px Arial`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const x of [0.25, 0.75]) c.fillText(d.text, w * x, h / 2);
  }) }));
  const full = bottle ? 0.13 : H * 0.84, sips = 4, level = (k: number): void => { wet.scale.z = Math.max(0.001, full * k); wet.visible = k > 0.01; };
  level(1);
  return {
    plan: { kind: 'drink', bites: sips, chews: 2, wide: bottle ? 0.3 : 0.25 },
    right: { prop, hold: 'fist', at: bottle ? 0.062 : 0.05, sd: (x, y, z) => Math.max(Math.hypot(x, y) - (bottle ? R : wide(z)), -z, z - H) },
    lips: new THREE.Vector3(0, lip * (bottle ? 0.2 : 1), H), deep: 0,
    scoop: () => {}, squash: () => {},
    bite: (n) => level(1 - n / sips),
    dispose: () => drop(prop),
  };
}

function drop(o: THREE.Object3D): void {
  o.removeFromParent();
  o.traverse((m) => {
    if (!(m as THREE.Mesh).isMesh) return;
    (m as THREE.Mesh).geometry.dispose();
    const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    mat.dispose();
  });
}

const bread = (s: Partial<Shape>): (() => Food) => () => inHands({ size: [0.056, 0.021, 0.044], top: 0xb5651f, side: 0xe3b36a, inside: 0xf4e3bd, bites: 5, ...s });
const rod = (s: Partial<Shape>): (() => Food) => () => inHands({ size: [0.085, 0.0195, 0.0195], top: 0xf2c431, side: 0xd99d17, inside: 0xe6d3a0, rows: 30, rough: 0.0016, bites: 6, chews: 6, shine: 0.45, ...s });
const bar = (top: number, inside: number, filling?: number): (() => Food) => bread({ size: [0.056, 0.0085, 0.021], square: 7, top, side: top, inside, filling, bites: 4, shine: 0.45 });
const bowl = (d: Dish): (() => Food) => () => inBowl(d);
const drink = (d: Drink): (() => Food) => () => inGlass(d);
const cup = (text: string, liquid: number, colour = '#f3efe4', ink = '#2f5d2a'): (() => Food) => drink({ kind: 'cup', text, liquid, colour, ink });
const flask = (text: string, liquid: number, colour: string, ink: string): (() => Food) => drink({ kind: 'bottle', text, liquid, colour, ink });

/** By the name it is sold under; what is not in here is not for eating on the spot. */
const FOODS: Record<string, () => Food> = {
  'Roti Manis': bread({ filling: 0x4a2413 }),
  'Martabak Manis': bread({ size: [0.056, 0.019, 0.036], square: 6, top: 0xa9571c, side: 0xf0c55a, inside: 0xf3cf6e, filling: 0x3b1d10 }),
  'Gorengan 5 biji': bread({ size: [0.052, 0.014, 0.034], top: 0xc9822a, side: 0xb56f1f, inside: 0xf0dca6, filling: 0x8fa84a, rough: 0.0035, bites: 5 }),
  'Es Krim': bread({ size: [0.05, 0.019, 0.032], square: 7, top: 0xc98d45, side: 0xf3a9bd, inside: 0xf7bccb, bites: 5, chews: 3 }),
  'Kerupuk Sebungkus': bread({ size: [0.056, 0.0065, 0.05], square: 2.4, top: 0xf6efdc, side: 0xefe3c6, inside: 0xfbf6e8, rough: 0.0035, chews: 7 }),
  'Jagung Rebus': rod({}),
  'Sate Ayam 10 tusuk': rod({ size: [0.075, 0.0125, 0.0125], top: 0x7a3d17, side: 0x4e230d, inside: 0xd8b48a, rows: 8, rough: 0.003, bites: 5 }),
  'Telur Gulung 5 tusuk': rod({ size: [0.072, 0.0145, 0.0145], top: 0xf0be45, side: 0xd48d22, inside: 0xf7e09a, rows: 18, rough: 0.002, bites: 5, chews: 5 }),
  Bengbang: bar(0x4a2412, 0xd9a860, 0x7a4220),
  'Tango-o wafer': bar(0xdba85c, 0xe9c68a, 0x4a2412),
  Silverquin: bar(0x3b1c10, 0x5a2f1a, 0xd9b27c),
  Chitoto: bread({ size: [0.05, 0.005, 0.038], square: 2.4, top: 0xeebb3c, side: 0xe0a428, inside: 0xf7dc8a, rough: 0.0022, bites: 5, chews: 7 }),
  'Bakso Malang': bowl({ fill: 0xa8733a, bits: 0x8d7667, shape: 'ball', wet: true, chews: 6 }),
  'Mie Ayam': bowl({ fill: 0xd9ae55, bits: 0xe8c469, shape: 'strand' }),
  'Nasi Goreng': bowl({ fill: 0xb8682a, bits: 0xd08a3e, shape: 'grain' }),
  'Bubur Ayam': bowl({ fill: 0xefe7d2, bits: 0xc98d45, shape: 'grain', chews: 3 }),
  Siomay: bowl({ fill: 0x8a4a20, bits: 0xe9ddc0, shape: 'chunk', top: 0x9a5524 }),
  Batagor: bowl({ fill: 0x8a4a20, bits: 0xcf9440, shape: 'chunk', top: 0x9a5524 }),
  Ketoprak: bowl({ fill: 0x94582c, bits: 0xf2ead6, shape: 'chunk', top: 0x9a5a2c }),
  Pempek: bowl({ fill: 0x2a140b, bits: 0xe6cf9f, shape: 'chunk', wet: true }),
  Cilok: bowl({ fill: 0x8f3a1a, bits: 0xe6dcc6, shape: 'ball', wet: true }),
  'Tahu Bulat 10 biji': bowl({ fill: 0xa86a24, bits: 0xd59a3a, shape: 'ball' }),
  'Potongan Buah': bowl({ fill: 0xd8404a, bits: 0xf0c33c, shape: 'chunk', top: 0xf6d768 }),
  'Jamu Kunyit Asam': cup('JAMU', 0xd9951a),
  'Es Cendol': cup('CENDOL', 0xa9b878),
  'Es Kelapa Muda': cup('KELAPA', 0xeef0e4),
  'Kopi Kapal Epi seduh': cup('Kapal Epi', 0x2a150b, '#a8201a', '#ffd23c'),
  'Ultra Milik coklat': cup('Ultra Milik', 0x8a5a3c, '#1560bd', '#ffffff'),
  'Teh Botul dingin': flask('Teh Botul', 0x8a3c12, '#b3121d', '#ffffff'),
  'Aque 600 ml': flask('Aque', 0xd3e9f2, '#bfe3f7', '#0b4fa0'),
  'Pocori Swet': flask('Pocori', 0xe3eaea, '#0067b9', '#ffffff'),
};

export const eatable = (name: string): boolean => name in FOODS;
export const foodOf = (name: string): Food | null => FOODS[name]?.() ?? null;
/** All there is, for the tests and the pages that show them. */
export const FOOD_NAMES: readonly string[] = Object.keys(FOODS);

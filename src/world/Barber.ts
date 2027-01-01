// The barber: put together from two finished models, the head of the cashier of the minimarket on the
// attendant's plain black T-shirt, jeans and shoes, with tattoos down both arms to the backs of the hands
// and black sunglasses. All of it is one figure on one skeleton.

import * as THREE from 'three';
import type { CastModel } from './Cast';
import { looseParts, restInverses, restPoints } from './Decal';

/** The models it is made of: whose head, and whose body. */
export const BARBER_OF = ['cashierMan', 'mc-grid-jaya'] as const;

/** The stretch of arm the drawings cover, in heights of the figure at rest: from under the sleeve to the knuckles. */
const INK_TOP = 1.17, INK_LOW = 0.77;

/** The middle of an arm at a height, from its corners near there. */
function axis(points: THREE.Vector3[]): (y: number) => { x: number; z: number } {
  const STEP = 0.02, bins = new Map<number, THREE.Box3>();
  for (const p of points) {
    const k = Math.round(p.y / STEP);
    for (const q of [k - 1, k, k + 1]) {
      if (!bins.has(q)) bins.set(q, new THREE.Box3());
      bins.get(q)!.expandByPoint(p);
    }
  }
  const c = new THREE.Vector3();
  return (y) => {
    const b = bins.get(Math.round(y / STEP));
    return b ? b.getCenter(c) : { x: 0, z: 0 };
  };
}

/** The barber of these two models. */
export function barberOf(head: CastModel, body: CastModel): CastModel {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], ink: number[] = [], bone: number[] = [], weight: number[] = [];
  const near = new THREE.BufferGeometry(), far = new THREE.BufferGeometry(), lists = { near: [] as number[], far: [] as number[] };
  const neck = (m: CastModel): THREE.Vector3 => {
    const p = new THREE.Vector3();
    for (let i = m.bones.findIndex((b) => b.name === 'head'); i >= 0; i = m.bones[i].parent) p.add(m.bones[i].at);
    return p;
  };
  const from = neck(head), to = neck(body), grow = head.unit / body.unit, top = body.bones.findIndex((b) => b.name === 'head');
  /** Where a point of the other head comes on this body. */
  const move = (p: THREE.Vector3): THREE.Vector3 => p.clone().sub(from).multiplyScalar(grow).add(to);
  const face: THREE.Vector3[] = [];
  [head, body].forEach((m, part) => {
    const at = restPoints(m).map((p) => p.at), on = looseParts(at, m.near.index!.array), a = m.near.attributes as Record<string, THREE.BufferAttribute>;
    // Hair, face and eyes end above the chest; the shirt and the arms begin below it.
    const isHead = (i: number): boolean => on[i].min.y > 1.4, isArm = (i: number): boolean => on[i].min.y > 0.6 && on[i].max.y < 1.45;
    const mid = [1, -1].map((side) => axis(at.filter((p, i) => part === 1 && isArm(i) && p.x * side > 0)));
    /** Round the arm, 0.5 at its outer side; and from the knuckles (0) to the sleeve (1). Off the arms: none. */
    const inked = (i: number): [number, number, number] => {
      const p = at[i];
      if (part === 0 || !isArm(i)) return [0, -1, 0];
      const c = mid[p.x > 0 ? 0 : 1](p.y), side = p.x > 0 ? 1 : -1;
      return [Math.atan2(p.z - c.z, (p.x - c.x) * side) / (2 * Math.PI) + 0.5, (p.y - INK_LOW) / (INK_TOP - INK_LOW), side];
    };
    const had = new Map<string, number>();
    const corner = (i: number, turn: number): number => {
      const key = `${i},${turn}`;
      let n = had.get(key);
      if (n !== undefined) return n;
      had.set(key, (n = pos.length / 3));
      const p = part === 0 ? move(at[i]) : at[i], [u, v, side] = inked(i);
      if (part === 0) face.push(p);
      pos.push(p.x, p.y, p.z);
      nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      uv.push(a.uv.getX(i), a.uv.getY(i));
      ink.push(u + turn, v, side);
      for (let k = 0; k < 4; k++) {
        bone.push(a.skinIndex.getComponent(i, k));
        weight.push(a.skinWeight.getComponent(i, k));
      }
      return n;
    };
    for (const [g, name] of [[near, 'near'], [far, 'far']] as const) {
      const old = m[name].index!.array, list = lists[name], start = list.length;
      for (let t = 0; t < old.length; t += 3) {
        const tri = [old[t], old[t + 1], old[t + 2]];
        if (isHead(tri[0]) !== (part === 0)) continue;
        // Across the seam at the inner side the drawing runs on.
        const us = tri.map((i) => inked(i)[0]), most = Math.max(...us);
        tri.forEach((i, k) => list.push(corner(i, most - us[k] > 0.5 ? 1 : 0)));
      }
      g.addGroup(start, list.length - start, part);
    }
  });
  // The glasses, held by the head.
  const glasses = shades(face, move(new THREE.Vector3(0, 1.731, 0)).y), g = glasses.toNonIndexed(), first = pos.length / 3;
  for (let i = 0; i < g.attributes.position.count; i++) {
    pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i));
    nor.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
    uv.push(0, 0);
    ink.push(0, -1, 0);
    bone.push(top, 0, 0, 0);
    weight.push(1, 0, 0, 0);
  }
  for (const [to, name] of [[near, 'near'], [far, 'far']] as const) {
    const list = lists[name], start = list.length;
    for (let i = 0; i < g.attributes.position.count; i++) list.push(first + i);
    to.addGroup(start, list.length - start, 2);
  }
  const shared = {
    position: new THREE.Float32BufferAttribute(pos, 3), normal: new THREE.Float32BufferAttribute(nor, 3), uv: new THREE.Float32BufferAttribute(uv, 2), ink: new THREE.Float32BufferAttribute(ink, 3),
    skinIndex: new THREE.Uint16BufferAttribute(bone, 4), skinWeight: new THREE.Float32BufferAttribute(weight, 4),
  };
  for (const [to, name] of [[near, 'near'], [far, 'far']] as const) {
    for (const [k, v] of Object.entries(shared)) to.setAttribute(k, v);
    to.setIndex(lists[name]);
    to.boundingSphere = body.near.boundingSphere;
  }
  const dark = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.18, metalness: 0.1 });
  return { ...body, near, far, material: [head.material as THREE.Material, tattooed(body.material as THREE.Material), dark], inverses: restInverses(body), dyes: undefined, sphere: undefined };
}

/** Black sunglasses on this face, the middle of their lenses `y` high: two lenses in thick frames, a bridge, and a temple to each ear. */
function shades(face: THREE.Vector3[], y: number): THREE.BufferGeometry {
  const pos: number[] = [], LENS = 0.062, HIGH = 0.046, GAP = 0.014, N = 20;
  /** How far forward, and how far to the side, the face comes about here. */
  const front = (x: number, h: number, r: number): number => Math.max(...face.filter((p) => Math.abs(p.x - x) < r && Math.abs(p.y - h) < r).map((p) => p.z), 0);
  const wide = (z: number): number => Math.max(...face.filter((p) => Math.abs(p.y - y - 0.01) < 0.014 && Math.abs(p.z - z) < 0.014).map((p) => Math.abs(p.x)), 0.06);
  const quad = (a: number[], b: number[], c: number[], d: number[]): void => void pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const edge = GAP / 2 + LENS, z0 = Math.max(front(0, y, 0.012) + 0.002, front(0.035, y, 0.02) + 0.006, front(-0.035, y, 0.02) + 0.006);
  /** The glasses curve back a little toward the temples. */
  const bend = (x: number): number => z0 - 0.018 * (Math.abs(x) / edge) ** 2;
  for (const s of [1, -1]) {
    const cx = s * (GAP / 2 + LENS / 2);
    // A rounded square, a little wider above than below.
    const rim = (k: number, grow: number, dz: number): number[] => {
      const t = (k / N) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t), e = 0.55;
      const py = Math.sign(n) * Math.abs(n) ** e * (HIGH / 2 + grow), px = Math.sign(c) * Math.abs(c) ** e * (LENS / 2 + grow) * (1 + (0.1 * py) / HIGH);
      return [cx + px, y + py, bend(cx + px) + dz];
    };
    for (let k = 0; k < N; k++) {
      const r = (grow: number, dz: number, i: number) => rim(i, grow, dz);
      const mid = [cx, y, bend(cx)];
      pos.push(...mid, ...r(-0.005, 0, k), ...r(-0.005, 0, k + 1)); // the lens
      quad(r(-0.005, 0, k), r(-0.004, 0.003, k), r(-0.004, 0.003, k + 1), r(-0.005, 0, k + 1)); // the frame round it
      quad(r(-0.004, 0.003, k), r(0.001, 0.003, k), r(0.001, 0.003, k + 1), r(-0.004, 0.003, k + 1));
      quad(r(0.001, 0.003, k), r(0.001, -0.004, k), r(0.001, -0.004, k + 1), r(0.001, 0.003, k + 1));
      pos.push(...[cx, y, bend(cx) - 0.003], ...r(0.001, -0.004, k + 1), ...r(0.001, -0.004, k)); // and from behind
    }
    // The temple: from the corner of the frame along the side of the head to above the ear.
    // Measured on the cheek and the temple: further back the ear would push it out.
    const fore = bend(edge) + 0.001, EAR = 0.045, side = Math.max(wide(EAR + 0.01), wide(EAR + 0.03)) + 0.002;
    const ends = [{ x: edge - 0.002, z: fore }, { x: Math.max(edge - 0.002, wide(fore - 0.025) + 0.002), z: fore - 0.025 }, { x: side, z: EAR }, { x: side - 0.004, z: 0.012 }];
    const lo = y + 0.008, hi = y + 0.02, T = 0.004;
    for (let i = 0; i + 1 < ends.length; i++) {
      const P = (e: { x: number; z: number }, off: number, h: number): number[] => [s * (e.x + off), h, e.z], a = ends[i], b = ends[i + 1];
      const face4 = (p: number[], q: number[], r: number[], t: number[]): void => (s > 0 ? quad(p, q, r, t) : quad(t, r, q, p));
      face4(P(a, T, lo), P(b, T, lo), P(b, T, hi), P(a, T, hi));
      face4(P(b, 0, lo), P(a, 0, lo), P(a, 0, hi), P(b, 0, hi));
      face4(P(a, T, hi), P(b, T, hi), P(b, 0, hi), P(a, 0, hi));
      face4(P(a, 0, lo), P(b, 0, lo), P(b, T, lo), P(a, T, lo));
      if (i === 0) face4(P(a, 0, lo), P(a, T, lo), P(a, T, hi), P(a, 0, hi));
    }
  }
  // The bridge.
  const B = (x: number, h: number, dz: number): number[] => [x, h, bend(x) + dz], w = GAP / 2 + 0.003;
  quad(B(-w, y + 0.006, 0.003), B(w, y + 0.006, 0.003), B(w, y + 0.015, 0.003), B(-w, y + 0.015, 0.003));
  quad(B(-w, y + 0.015, 0.003), B(w, y + 0.015, 0.003), B(w, y + 0.015, -0.003), B(-w, y + 0.015, -0.003));
  quad(B(-w, y + 0.006, -0.003), B(w, y + 0.006, -0.003), B(w, y + 0.006, 0.003), B(-w, y + 0.006, 0.003));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The skin and clothes of the body with the drawings on its arms: the left arm in the upper half of the sheet, the right one in the lower. */
function tattooed(of: THREE.Material): THREE.Material {
  const m = of.clone(), sheet = { value: tattoos() };
  m.onBeforeCompile = (sh: { uniforms: object; vertexShader: string; fragmentShader: string }) => {
    Object.assign(sh.uniforms, { uInk: sheet });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 ink;\nvarying vec3 vInk;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvInk = ink;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uInk;\nvarying vec3 vInk;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float drawn = texture2D(uInk, vec2(vInk.x, clamp(vInk.y, 0.004, 0.996) * 0.5 + (vInk.z > 0.0 ? 0.5 : 0.0))).r;
        // Only on skin: the black of the sleeve stays as it is.
        if (vInk.y > 0.0 && vInk.y < 1.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.02, 0.028), (1.0 - drawn) * 0.9);`);
  };
  m.customProgramCacheKey = () => 'tattooed';
  return m;
}

/** What is on the arms, black on white: on the left one a rose, a swallow and a star, on the right one an anchor, open scissors and a bolt of lightning, with bands round both. */
function tattoos(): THREE.Texture {
  const W = 512, H = 1024, cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H * 2;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H * 2);
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = c.fillStyle = '#000';
  /** Draws round (x, y) with 100 to the half width of the thing; once more on the other side of the seam. */
  const put = (x: number, y: number, size: number, turn: number, draw: () => void): void => {
    for (const o of [-W, 0, W]) {
      c.save();
      c.translate(x + o, y);
      c.rotate(turn);
      c.scale(size / 100, size / 100);
      draw();
      c.restore();
    }
  };
  const line = (w: number, ...p: number[]): void => {
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.stroke();
  };
  const shape = (path: string, fill = true, w = 7): void => {
    const p = new Path2D(path);
    c.lineWidth = w;
    if (fill) c.fill(p);
    else {
      c.fillStyle = '#fff';
      c.fill(p);
      c.fillStyle = '#000';
    }
    c.stroke(p);
  };
  const leaf = (): void => {
    shape('M0 0C25-38 70-48 104-30C88 8 42 24 0 0Z', false);
    line(5, 0, 0, 88, -24);
    for (const k of [28, 48, 68]) line(4, k, -k * 0.27, k + 12, -k * 0.27 - 15);
  };
  const rose = (): void => {
    for (const a of [0.5, 2.2, 3.6, 5.3]) { c.save(); c.rotate(a); c.translate(62, 0); leaf(); c.restore(); }
    for (const [r, n, o] of [[78, 6, 0], [56, 5, 0.5], [34, 4, 0.2]] as const) for (let i = 0; i < n; i++) {
      c.save();
      c.rotate(((i + o) / n) * Math.PI * 2);
      const q = r * 0.95;
      shape(`M${-q * 0.62} ${-r * 0.15}C${-q * 0.75} ${-r * 0.9} ${-q * 0.25} ${-r * 1.15} 0 ${-r * 0.98}C${q * 0.3} ${-r * 1.15} ${q * 0.78} ${-r * 0.85} ${q * 0.62} ${-r * 0.15}Z`, false, 8);
      // Shading at the foot of each petal.
      for (const k of [-0.3, -0.1, 0.1, 0.3]) line(5, q * k, -r * 0.3, q * k * 1.25, -r * 0.62);
      c.restore();
    }
    shape('M-16 4C-20-16 14-22 17-2C18 12-4 16-6 2', true, 6);
  };
  const swallow = (): void => shape('M-100-52C-58-58-26-42-8-18C6-34 34-44 46-34C52-28 62-26 74-24C60-16 54-8 48 4C76 22 88 48 90 82C62 58 40 44 18 38C-2 46-28 62-74 92C-62 74-54 62-48 52C-64 56-82 56-100 52C-66 44-42 26-28 6C-44-16-66-36-100-52Z');
  const star = (): void => {
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * Math.PI) / 4);
      const L = i % 2 ? 62 : 100, w = i % 2 ? 14 : 20;
      shape(`M0 0L${w} ${-w * 1.2}L0 ${-L}Z`, true, 4);
      shape(`M0 0L${-w} ${-w * 1.2}L0 ${-L}Z`, false, 4);
      c.restore();
    }
  };
  const anchor = (): void => {
    c.lineWidth = 15;
    c.beginPath(); c.arc(0, -82, 16, 0, 7); c.stroke();
    line(19, 0, -64, 0, 84);
    line(17, -42, -40, 42, -40);
    c.lineWidth = 19;
    c.beginPath(); c.arc(0, 8, 78, 0.25, Math.PI - 0.25); c.stroke();
    shape('M-94 46L-88-8L-48 26Z');
    shape('M94 46L88-8L48 26Z');
    // A rope round it.
    c.lineWidth = 8;
    c.beginPath(); c.moveTo(-34, -66); c.bezierCurveTo(70, -30, -76, 10, 36, 40); c.stroke();
  };
  const scissors = (): void => {
    for (const s of [1, -1]) {
      c.save();
      c.scale(s, 1);
      shape('M-7 2L30-100C40-72 26-28 10 10Z', true, 4);
      line(13, 4, 4, -26, 50);
      c.lineWidth = 13;
      c.beginPath(); c.ellipse(-38, 74, 21, 27, 0.35, 0, 7); c.stroke();
      c.restore();
    }
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(0, 2, 6, 0, 7); c.fill();
    c.fillStyle = '#000';
  };
  const bolt = (): void => shape('M22-100L-46 12L-6 6L-24 100L50-22L8-14Z');
  /** Round the whole arm: two lines with points between them. */
  const band = (y: number, high: number, n: number): void => {
    c.fillRect(0, y - high / 2 - 12, W, 11);
    c.fillRect(0, y + high / 2 + 1, W, 11);
    for (let i = 0; i < n; i++) {
      const x = (i * W) / n, w = W / n;
      c.beginPath(); c.moveTo(x, y + high / 2); c.lineTo(x + w / 2, y - high / 2 + 5); c.lineTo(x + w, y + high / 2); c.fill();
    }
  };
  const dots = (y: number, n: number): void => {
    for (let i = 0; i < n; i++) { c.beginPath(); c.arc(((i + 0.5) * W) / n, y, 6, 0, 7); c.fill(); }
  };
  // From the sleeve (0) down to the knuckles (H); the outer side of the arm is in the middle, the front of it to the right.
  band(150, 46, 12);
  put(262, 345, 128, 0.1, rose);
  put(20, 330, 92, -0.3, swallow);
  put(470, 515, 66, 0.4, star);
  put(160, 545, 70, 2.6, leaf);
  put(330, 530, 70, 0.5, leaf);
  dots(618, 20);
  c.fillRect(0, 640, W, 24);
  put(256, 800, 74, 0, star);
  c.translate(0, H);
  c.fillRect(0, 95, W, 30);
  c.fillRect(0, 140, W, 9);
  put(250, 300, 122, 0, anchor);
  put(15, 310, 105, 0.25, scissors);
  dots(458, 20);
  put(256, 545, 82, -0.5, swallow);
  put(0, 545, 76, 0.2, rose);
  band(660, 36, 14);
  put(256, 805, 72, 0, bolt);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

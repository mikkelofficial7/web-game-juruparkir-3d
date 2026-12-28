// Bags worn by people on the street: a canvas backpack and a small crossbody
// bag. The bag itself rides on one bone; its straps are drawn tight over the
// person's own body like a rubber band and bend with the cloth underneath.
// One mesh and one shared material a bag, built once for each kind of person.

import * as THREE from 'three';
import type { CastModel } from './Cast';
import { restPoints, type RestPoint } from './Decal';
import { archOutline, BAG, type Patch } from './BagSkin';

export type BagKind = 'backpack' | 'crossbody';
type V3 = THREE.Vector3;
const v3 = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
type Skin = Array<[bone: number, weight: number]>;
type Face = [RestPoint, RestPoint, RestPoint];

/** The torso as seen from its middle: how far the cloth reaches in every direction. */
class Torso {
  readonly mid: V3;
  private far: Float32Array;
  private static W = 56;
  private static H = 36;

  constructor(readonly points: RestPoint[], private faces: Face[]) {
    let z0 = Infinity, z1 = -Infinity;
    for (const p of points) if (Math.abs(p.at.y - 1.25) < 0.05) { z0 = Math.min(z0, p.at.z); z1 = Math.max(z1, p.at.z); }
    this.mid = v3(0, 1.25, (z0 + z1) / 2);
    const { W, H } = Torso;
    this.far = new Float32Array(W * H);
    const d = v3(0, 0, 0);
    points.forEach((p) => {
      d.subVectors(p.at, this.mid);
      const r = d.length(), [a, b] = this.cell(d);
      const k = Math.min(H - 1, Math.round(b)) * W + (Math.round(a) % W);
      if (r > this.far[k]) this.far[k] = r;
    });
    // Cells no corner fell into take after their neighbours.
    for (let pass = 0; pass < 6; pass++) {
      const f = this.far.slice();
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        if (f[j * W + i]) continue;
        let sum = 0, n = 0;
        for (const [x, y] of [[1, 0], [W - 1, 0], [0, 1], [0, -1]]) {
          const q = (j + y) * W + ((i + x) % W);
          if (j + y >= 0 && j + y < H && f[q]) { sum += f[q]; n++; }
        }
        if (n) this.far[j * W + i] = sum / n;
      }
    }
  }

  private cell(d: V3): [number, number] {
    const { W, H } = Torso;
    return [((Math.atan2(d.x, d.z) / (Math.PI * 2) + 1) % 1) * W, (Math.acos(Math.max(-1, Math.min(1, d.y / (d.length() || 1)))) / Math.PI) * (H - 1)];
  }

  reach(d: V3): number {
    const { W, H } = Torso, [a, b] = this.cell(d);
    const i = Math.floor(a) % W, j = Math.min(H - 2, Math.floor(b)), u = a - Math.floor(a), v = b - j, n = (i + 1) % W;
    return (this.far[j * W + i] * (1 - u) + this.far[j * W + n] * u) * (1 - v) + (this.far[(j + 1) * W + i] * (1 - u) + this.far[(j + 1) * W + n] * u) * v;
  }

  /** The bones that move the cloth under a point: the very spot of the outermost layer. */
  skin(at: V3, up: V3): Skin {
    const { face, spot } = this.under(at, up);
    if (face) {
      const [a, b, c] = face, k = THREE.Triangle.getBarycoord(spot, a.at, b.at, c.at, v3(0, 0, 0));
      if (k) return ([[a, k.x], [b, k.y], [c, k.z]] as const).flatMap(([p, f]) => p.skin.map(([n, w]): [number, number] => [n, w * f]));
    }
    let best = Infinity, skin: Skin = [];
    for (const p of this.points) {
      const d = p.at.distanceToSquared(at);
      if (d < best) [best, skin] = [d, p.skin];
    }
    return skin;
  }

  /** The point of the cloth in a direction, lifted `out` off it. */
  on(x: number, y: number, z: number, out: number): V3 {
    const d = v3(x, y, z).normalize();
    return d.multiplyScalar(this.reach(d) + out).add(this.mid);
  }

  /** Which way the cloth faces there. */
  facing(at: V3): V3 {
    const d = v3(0, 0, 0).subVectors(at, this.mid).normalize();
    const s = v3(-d.z, 0, d.x).normalize(), t = v3(0, 0, 0).crossVectors(d, s), e = 0.16;
    const p = (q: V3, k: number) => this.on(d.x + q.x * k, d.y + q.y * k, d.z + q.z * k, 0);
    const n = p(s, e).sub(p(s, -e)).cross(p(t, e).sub(p(t, -e))).normalize();
    return n.dot(d) < 0 ? n.negate() : n;
  }

  /**
   * A strap over these points: pulled tight from one to the next, sliding over the
   * body, then eased where it was pinned and laid on top of the cloth (`out` off it, `wide` across).
   */
  strap(pins: V3[], steps: number[], out: number, wide: number): { path: V3[]; face: V3[] } {
    const path = [pins[0].clone()], soft: number[] = [];
    steps.forEach((n, k) => {
      path.push(...this.tight(pins[k], pins[k + 1], n, out).slice(1));
      soft.push(path.length - 1);
    });
    soft.pop();
    const last = path.length - 1;
    for (let k = 0; k < 10; k++) for (const s of soft) for (let i = Math.max(1, s - 4); i <= Math.min(last - 1, s + 4); i++) {
      path[i].lerp(path[i - 1].clone().add(path[i + 1]).multiplyScalar(0.5), 0.6);
    }
    const face = path.map((p) => this.facing(p));
    // How high the cloth stands under each edge: the band tilts to lie on both.
    const even = (a: number[]) => {
      const top = a.map((_, i) => Math.max(...a.slice(Math.max(0, i - 1), i + 2)));
      return top.map((_, i) => { const w = top.slice(Math.max(0, i - 3), i + 4); return w.reduce((x, y) => x + y, 0) / w.length; });
    };
    const across = path.map((_, i) => v3(0, 0, 0).crossVectors(face[i], v3(0, 0, 0).subVectors(path[Math.min(last, i + 1)], path[Math.max(0, i - 1)])).normalize());
    const [a, b] = [-1, 1].map((k) => even(path.map((p, i) => Math.max(-0.012, this.under(p.clone().addScaledVector(across[i], k * wide * 0.4), face[i]).high))));
    path.forEach((p, i) => {
      const k = Math.min(1, i / 3, (last - i) / 3);
      p.addScaledVector(face[i], ((a[i] + b[i]) / 2 + out) * k);
      face[i].addScaledVector(across[i], (Math.max(-0.7, Math.min(0.7, (a[i] - b[i]) / (wide * 0.8)))) * k).normalize();
    });
    return { path, face };
  }

  /** The outermost cloth above or just below `p`, looking along `up`, and how far above it is. */
  private under(p: V3, up: V3): { face: Face | null; spot: V3; high: number } {
    const ray = new THREE.Ray(p.clone().addScaledVector(up, 0.1), up.clone().negate()), hit = v3(0, 0, 0), spot = v3(0, 0, 0);
    let face: Face | null = null, high = -0.05;
    for (const f of this.faces) {
      if (f[0].at.distanceToSquared(p) > 0.04 || !ray.intersectTriangle(f[0].at, f[1].at, f[2].at, false, hit)) continue;
      const h = 0.1 - hit.distanceTo(ray.origin);
      if (h > high) { high = h; face = f; spot.copy(hit); }
    }
    return { face, spot, high };
  }

  private tight(a: V3, b: V3, n: number, out: number): V3[] {
    const p = Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n));
    const d = v3(0, 0, 0);
    for (let k = 0; k < 90; k++) for (let i = 1; i < n; i++) {
      p[i].copy(p[i - 1]).add(p[i + 1]).multiplyScalar(0.5);
      d.subVectors(p[i], this.mid);
      const r = d.length(), far = this.reach(d) + out;
      if (r < far) p[i].copy(this.mid).addScaledVector(d, far / (r || 1));
    }
    return p;
  }
}

class Builder {
  private P: number[] = [];
  private uv: number[] = [];
  private si: number[] = [];
  private sw: number[] = [];
  private idx: number[] = [];
  private frame = new THREE.Matrix4();
  private p = v3(0, 0, 0);

  constructor(private bone: number) {}

  /** What follows is given as (right, up, outward) from here, for someone facing the bag. */
  place(at: V3, out: V3, up: V3): void {
    const r = v3(0, 0, 0).crossVectors(up, out).normalize();
    this.frame.makeBasis(r, v3(0, 0, 0).crossVectors(out, r), out).setPosition(at);
  }
  world(x: number, y: number, z: number): V3 {
    return v3(x, y, z).applyMatrix4(this.frame);
  }

  private vert(at: V3, [x, y, w, h]: Patch, u: number, v: number, skin?: Skin): number {
    this.P.push(at.x, at.y, at.z);
    this.uv.push((x + 1 + u * (w - 2)) / 1024, 1 - (y + 1 + (1 - v) * (h - 2)) / 1024);
    const s = skin?.length ? skin : ([[this.bone, 1]] as Skin);
    for (let i = 0; i < 4; i++) { this.si.push(s[i]?.[0] ?? 0); this.sw.push(s[i]?.[1] ?? 0); }
    return this.P.length / 3 - 1;
  }

  /** A stuffed shape: `outline` runs anticlockwise; the front swells by `bulge`. */
  pillow(outline: Array<[number, number]>, depth: (y: number) => number, bulge: number, front: Patch, side: Patch, back: Patch | null, z = 0): void {
    const xs = outline.map((o) => o[0]), ys = outline.map((o) => o[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const n = outline.length;
    const long = [0];
    for (let i = 0; i < n; i++) long.push(long[i] + Math.hypot(outline[(i + 1) % n][0] - outline[i][0], outline[(i + 1) % n][1] - outline[i][1]));
    const ring = (s: number, d: number, b: number, patch: Patch, across: number | null): number[] => Array.from({ length: n + 1 }, (_, i) => {
      const [ox, oy] = outline[i % n], x = cx + (ox - cx) * s, y = cy + (oy - cy) * s;
      this.p.set(x, y, z + depth(y) * d + b).applyMatrix4(this.frame);
      return across === null ? this.vert(this.p, patch, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)) : this.vert(this.p, patch, long[i] / long[n], across);
    });
    const join = (a: number[], b: number[]) => { for (let i = 0; i < n; i++) this.idx.push(a[i], a[i + 1], b[i + 1], a[i], b[i + 1], b[i]); };
    const run = (rings: number[][]) => { for (let i = 1; i < rings.length; i++) join(rings[i - 1], rings[i]); };
    run([ring(0.95, 0, 0, side, 0), ring(1, 0.18, 0, side, 0.2), ring(1.012, 0.5, 0, side, 0.5), ring(0.995, 0.82, 0, side, 0.82), ring(0.955, 0.97, 0, side, 1)]);
    run([ring(0.955, 0.97, 0, front, null), ring(0.88, 1, bulge * 0.35, front, null), ring(0.62, 1, bulge * 0.8, front, null), ring(0.3, 1, bulge, front, null), ring(0.001, 1, bulge, front, null)]);
    if (back) run([ring(0.001, 0, 0, back, null), ring(0.95, 0, 0, back, null)]);
  }

  /** A band along `path`, `wide(t)` across and `thick` through, facing `up`. */
  band(path: V3[], up: V3[], wide: (t: number) => number, thick: number, patch: Patch, skins?: Skin[], from = 0, to = 1): void {
    const n = path.length, L: number[][] = [[], [], [], [], [], []];
    const along = v3(0, 0, 0), side = v3(0, 0, 0), top = v3(0, 0, 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), w = wide(t) / 2, u = from + (to - from) * t;
      along.subVectors(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
      side.crossVectors(up[i], along).normalize();
      top.crossVectors(along, side).normalize();
      const at = (s: number, h: number) => path[i].clone().addScaledVector(side, s * w).addScaledVector(top, h);
      // Two rounded edges and a flat middle, so the padding catches the light.
      ([[-1, 0, 0.02], [-0.94, thick * 0.75, 0.05], [-0.7, thick, 0.16], [0.7, thick, 0.84], [0.94, thick * 0.75, 0.95], [1, 0, 0.98]] as const)
        .forEach(([s, h, v], k) => L[k].push(this.vert(at(s, h), patch, u, v, skins?.[i])));
    }
    for (let k = 0; k < 5; k++) for (let i = 1; i < n; i++) {
      const a = L[k][i - 1], b = L[k][i], c = L[k + 1][i], d = L[k + 1][i - 1];
      this.idx.push(a, b, c, a, c, d);
    }
  }

  /** A small block between two corners, in the frame or in its own. */
  block(at: V3, x: V3, y: V3, z: V3, patch: Patch, skin?: Skin): void {
    const q = [[x, y, z], [y, z, x], [z, x, y]];
    for (const [a, b, c] of q) for (const s of [1, -1]) {
      const m = at.clone().addScaledVector(c, s);
      const i = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => this.vert(m.clone().addScaledVector(a, u * s).addScaledVector(b, v), patch, u * 0.5 + 0.5, v * 0.5 + 0.5, skin));
      this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    }
  }
  local(at: V3, x: number, y: number, z: number, patch: Patch): void {
    const e = this.frame.elements;
    this.block(at.clone().applyMatrix4(this.frame), v3(e[0], e[1], e[2]).multiplyScalar(x), v3(e[4], e[5], e[6]).multiplyScalar(y), v3(e[8], e[9], e[10]).multiplyScalar(z), patch);
  }

  /** A ladder-lock buckle around a strap: a frame with a bar across the middle. */
  buckle(at: V3, along: V3, up: V3, wide: number, patch: Patch, skin?: Skin): void {
    const s = v3(0, 0, 0).crossVectors(up, along).normalize(), a = along.clone().normalize(), u = v3(0, 0, 0).crossVectors(a, s).normalize();
    const w = wide / 2 + 0.005, h = 0.017, b = 0.0032, c = at.clone().addScaledVector(u, 0.005);
    for (const k of [-1, 0, 1]) this.block(c.clone().addScaledVector(a, k * h), s.clone().multiplyScalar(w), a.clone().multiplyScalar(b), u.clone().multiplyScalar(b), patch, skin);
    for (const k of [-1, 1]) this.block(c.clone().addScaledVector(s, k * w), s.clone().multiplyScalar(b), a.clone().multiplyScalar(h + b), u.clone().multiplyScalar(b), patch, skin);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

/** Weights along a strap: those of the cloth below, evened out, and the bag's own bone at its ends. */
function strapSkins(torso: Torso, path: V3[], face: V3[], bone: number, start: number, end: number): Skin[] {
  const raw = path.map((p, i) => torso.skin(p, face[i]));
  const n = path.length;
  return path.map((_, i) => {
    const sum = new Map<number, number>();
    const add = (s: Skin, k: number) => { for (const [b, w] of s) sum.set(b, (sum.get(b) ?? 0) + w * k); };
    for (let q = -1; q <= 1; q++) add(raw[Math.max(0, Math.min(n - 1, i + q))], 1);
    const own = Math.max(start ? 1 - i / start : 0, end ? 1 - (n - 1 - i) / end : 0, 0);
    let all = [...sum.values()].reduce((x, w) => x + w, 0) || 1;
    for (const [b, w] of sum) sum.set(b, (w / all) * (1 - own));
    if (own > 0) add([[bone, 1]], own);
    const top = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4);
    all = top.reduce((x, w) => x + w[1], 0) || 1;
    return top.map(([b, w]) => [b, w / all]);
  });
}

const UP = v3(0, 1, 0);
const rounded = (w: number, h: number, n: number, e: number): Array<[number, number]> => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  return [Math.sign(c) * Math.abs(c) ** e * (w / 2), h / 2 + Math.sign(s) * Math.abs(s) ** e * (h / 2)];
});

function backpack(torso: Torso, chest: number): THREE.BufferGeometry {
  const m = new Builder(chest);
  const W = 0.3, H = 0.44, LOW = 1.05;
  // It lies against the back, touching high and low.
  const back = (y0: number, y1: number) => Math.min(...torso.points.filter((p) => Math.abs(p.at.x) < 0.13 && p.at.y > y0 && p.at.y < y1).map((p) => p.at.z));
  const lo = back(LOW, 1.2), hi = back(1.32, 1.47);
  const lean = Math.max(-0.12, Math.min(0.12, (hi - lo) / 0.27));
  const out = v3(0, lean, -1).normalize(), up = v3(0, 1, lean).normalize();
  m.place(v3(0, LOW, Math.min(lo - lean * 0.07, hi - lean * 0.34) - 0.004), out, up);
  const deep = (y: number) => 0.142 - 0.05 * Math.max(0, y / H) ** 1.6;
  m.pillow(archOutline(34).map(([x, y]) => [x * (W / 2), y * H]), deep, 0.016, BAG.packFront, BAG.packSide, BAG.packBack);
  m.pillow(rounded(0.246, 0.195, 22, 0.42).map(([x, y]) => [x, y + 0.022]), () => 0.044, 0.01, BAG.packPocket, BAG.canvas, null, 0.128);
  // Open pockets for a bottle, one on each side.
  for (const s of [1, -1]) {
    const e = s > 0 ? m.world(1, 0, 0).sub(m.world(0, 0, 0)) : m.world(-1, 0, 0).sub(m.world(0, 0, 0));
    const side = new THREE.Vector3().copy(e);
    const at = m.world(s * (W / 2 - 0.012), 0.022, 0.068);
    m.place(at, side, up);
    m.pillow(rounded(0.1, 0.165, 14, 0.36), () => 0.026, 0.005, BAG.canvas, BAG.canvas, null);
    m.local(v3(0, 0.163, 0.02), 0.045, 0.005, 0.008, BAG.webbing);
    m.place(v3(0, LOW, Math.min(lo - lean * 0.07, hi - lean * 0.34) - 0.004), out, up);
  }
  // Zip pulls hanging from the top of the arch and from the pocket.
  for (const x of [-0.012, 0.012]) {
    m.local(v3(x, H - 0.022, deep(H) + 0.008), 0.0055, 0.005, 0.004, BAG.metal);
    m.local(v3(x * 1.25, H - 0.044, deep(H) + 0.01), 0.0052, 0.018, 0.0022, BAG.metal);
  }
  m.local(v3(-0.098, 0.15, 0.182), 0.0045, 0.018, 0.0022, BAG.metal);
  // Carrying loop.
  const loop = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return m.world(-Math.cos(a) * 0.04, H - 0.012 + Math.sin(a) * 0.062, 0.026); });
  const hub = m.world(0, H, 0.026);
  m.band(loop, loop.map((p) => p.clone().sub(hub).normalize()), () => 0.027, 0.004, BAG.webbing);

  for (const s of [1, -1]) {
    const { path, face } = torso.strap([
      m.world(-s * 0.062, H - 0.05, 0.004), torso.on(s * 0.112, 0.3, -0.03, 0.004), torso.on(s * 0.118, 0.1, 0.15, 0.004),
      torso.on(s * 0.135, -0.06, 0.13, 0.004), m.world(-s * (W / 2 - 0.02), 0.035, 0.018),
    ], [7, 9, 8, 16], 0.008, 0.058);
    const skins = strapSkins(torso, path, face, chest, 6, 9);
    const cut = 27; // padded down to here, webbing from there on
    m.band(path.slice(0, cut + 1), face.slice(0, cut + 1), (t) => 0.06 - 0.016 * t * t, 0.011, BAG.strap, skins.slice(0, cut + 1));
    m.band(path.slice(cut - 1), face.slice(cut - 1), () => 0.025, 0.004, BAG.webbing, skins.slice(cut - 1));
    m.buckle(path[cut + 1], path[cut + 2].clone().sub(path[cut]), face[cut + 1], 0.03, BAG.metal, skins[cut + 1]);
  }
  return m.build();
}

function crossbody(torso: Torso, hips: number): THREE.BufferGeometry {
  const m = new Builder(hips);
  const W = 0.235, H = 0.195, LOW = 0.965, turn = 0.42; // in front of the left hip
  const out = v3(Math.sin(turn), 0, Math.cos(turn)), right = v3(out.z, 0, -out.x);
  let far = 0;
  for (const p of torso.points) if (p.at.y > LOW && p.at.y < LOW + H && Math.abs(p.at.dot(right)) < W * 0.4) far = Math.max(far, p.at.dot(out));
  m.place(out.clone().multiplyScalar(far + 0.001).setY(LOW), out, UP);
  const deep = 0.062;
  m.pillow(rounded(W, H, 30, 0.4), () => deep, 0.009, BAG.crossFront, BAG.crossSide, BAG.cream);
  m.local(v3(-W * 0.4, H * 0.6, deep + 0.012), 0.005, 0.017, 0.0022, BAG.plastic);
  m.local(v3(-W * 0.4, H * 0.68, deep + 0.01), 0.007, 0.005, 0.004, BAG.plastic);
  const rings = [-1, 1].map((s) => {
    m.local(v3(s * (W / 2 + 0.002), H * 0.73, deep / 2), 0.006, 0.02, 0.014, BAG.plastic); // the tab it hangs from
    return m.world(s * (W / 2 + 0.008), H * 0.8, deep / 2);
  });
  // Up over the right shoulder, slanting down the back and round the left side.
  const { path, face } = torso.strap([
    rings[0], torso.on(-0.105, 0.3, -0.03, 0.003), torso.on(0.03, 0.02, -0.2, 0.003), torso.on(0.2, -0.13, -0.02, 0.003), rings[1],
  ], [20, 12, 12, 7], 0.005, 0.034);
  const skins = strapSkins(torso, path, face, hips, 8, 8);
  m.band(path, face, () => 0.034, 0.0045, BAG.crossWebbing, skins);
  for (const i of [1, 6, path.length - 2]) m.buckle(path[i], path[i + 1].clone().sub(path[i - 1]), face[i], 0.034, BAG.plastic, skins[i]);
  return m.build();
}

const made = new WeakMap<CastModel, Partial<Record<BagKind, THREE.BufferGeometry>>>();

/** The bag fitted to this person, standing at rest. */
export function bagFor(model: CastModel, kind: BagKind): THREE.BufferGeometry {
  let set = made.get(model);
  if (!set) made.set(model, (set = {}));
  if (!set[kind]) {
    const bone = (n: string) => model.bones.findIndex((b) => b.name === n);
    const share = (p: RestPoint, part: RegExp) => p.skin.reduce((s, [b, w]) => s + (part.test(model.bones[b].name) ? w : 0), 0);
    // The body with its shoulders, but no arms, head or hair: straps go under long hair.
    const all = restPoints(model);
    const body = new Set(all.filter((p) => p.at.y > 0.8 && p.at.y < 1.62 && share(p, /^head/) < 0.85
      && (share(p, /^(arm|fore)/) < 0.5 || (Math.abs(p.at.x) < 0.17 && p.at.y > 1.36))));
    const index = model.near.index!.array, faces: Face[] = [];
    for (let i = 0; i < index.length; i += 3) {
      const t: Face = [all[index[i]], all[index[i + 1]], all[index[i + 2]]];
      if (t.every((p) => body.has(p))) faces.push(t);
    }
    const torso = new Torso([...body], faces);
    set[kind] = kind === 'backpack' ? backpack(torso, bone('chest')) : crossbody(torso, bone('hips'));
  }
  return set[kind]!;
}

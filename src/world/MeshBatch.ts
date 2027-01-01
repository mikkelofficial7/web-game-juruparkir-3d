// Accumulates quads, boxes and lofts into one indexed geometry, so a whole city
// block costs a handful of draw calls instead of thousands.

import * as THREE from 'three';

export type V3 = [number, number, number];
export type RGB = [number, number, number];

const tmp = new THREE.Color();
const cache = new Map<number, RGB>();
/** sRGB hex -> linear RGB triple (memoised). */
export function rgb(hex: number): RGB {
  let c = cache.get(hex);
  if (!c) {
    tmp.setHex(hex);
    c = [tmp.r, tmp.g, tmp.b];
    cache.set(hex, c);
  }
  return c;
}
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const half = THREE.DataUtils.toHalfFloat;

const UV01 = [0, 0, 1, 0, 1, 1, 0, 1];

export class MeshBatch {
  /** Below 1 while building distant versions: rounder shapes get fewer sides, specks are left out. */
  static lod = 1;
  /** Mark given to everything added from here on, for a shader with several surfaces in one mesh. */
  tag = 1;
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  /** Fourth colour component: a number for the surface shader (see SurfaceSkin). */
  private mark: number[] = [];
  private idx: number[] = [];

  get empty(): boolean {
    return this.idx.length === 0;
  }
  /** Corners and triangles as they are so far, for whoever works out shapes from them. */
  get faces(): { readonly pos: readonly number[]; readonly idx: readonly number[] } {
    return { pos: this.pos, idx: this.idx };
  }
  get vertexCount(): number {
    return this.pos.length / 3;
  }

  vertex(p: V3, n: V3, u: number, v: number, c: RGB, mark = this.tag): number {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.col.push(c[0], c[1], c[2]);
    this.mark.push(mark);
    return this.pos.length / 3 - 1;
  }
  /** Repeat the picture `su` by `sv` times over everything added since vertex `from`. */
  scaleUv(from: number, su: number, sv: number): void {
    for (let i = from; i < this.vertexCount; i++) {
      this.uv[i * 2] *= su;
      this.uv[i * 2 + 1] *= sv;
    }
  }
  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  /** Counter-clockwise quad; colours may differ between the bottom (a,b) and top (c,d). */
  quad(a: V3, b: V3, c: V3, d: V3, col: RGB, uv: number[] = UV01, top: RGB = col, mark = this.tag, markTop = mark): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const n: V3 = [nx, ny, nz];
    const i = this.vertex(a, n, uv[0], uv[1], col, mark);
    this.vertex(b, n, uv[2], uv[3], col, mark);
    this.vertex(c, n, uv[4], uv[5], top, markTop);
    this.vertex(d, n, uv[6], uv[7], top, markTop);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  triangle(a: V3, b: V3, c: V3, col: RGB, uv: number[] = [0, 0, 1, 0, 0.5, 1]): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const n: V3 = [nx / l, ny / l, nz / l];
    const i = this.vertex(a, n, uv[0], uv[1], col);
    this.vertex(b, n, uv[2], uv[3], col);
    this.vertex(c, n, uv[4], uv[5], col);
    this.idx.push(i, i + 1, i + 2);
  }

  /** Box centred at (x, y, z) rotated by yaw. UVs are in metres. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, col: RGB, yaw = 0, opts: { bottom?: boolean; uvScale?: number } = {}): void {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const k = opts.uvScale ?? 1;
    const p = (a: number, b: number, d: number): V3 => [x + a * c + d * s, y + b, z - a * s + d * c];
    const face = (a: V3, b: V3, d: V3, e: V3, w: number, h: number) => this.quad(a, b, d, e, col, [0, 0, w * k, 0, w * k, h * k, 0, h * k]);
    face(p(-hx, -hy, hz), p(hx, -hy, hz), p(hx, hy, hz), p(-hx, hy, hz), sx, sy);
    face(p(hx, -hy, -hz), p(-hx, -hy, -hz), p(-hx, hy, -hz), p(hx, hy, -hz), sx, sy);
    face(p(hx, -hy, hz), p(hx, -hy, -hz), p(hx, hy, -hz), p(hx, hy, hz), sz, sy);
    face(p(-hx, -hy, -hz), p(-hx, -hy, hz), p(-hx, hy, hz), p(-hx, hy, -hz), sz, sy);
    face(p(-hx, hy, hz), p(hx, hy, hz), p(hx, hy, -hz), p(-hx, hy, -hz), sx, sz);
    if (opts.bottom) face(p(-hx, -hy, -hz), p(hx, -hy, -hz), p(hx, -hy, hz), p(-hx, -hy, hz), sx, sz);
  }

  /** Smooth tube/cone between two points. */
  tube(a: V3, b: V3, ra: number, rb: number, seg: number, col: RGB, caps = false): void {
    if (MeshBatch.lod < 1) {
      if (Math.max(ra, rb) < 0.012) return;
      seg = Math.max(3, Math.round(seg * MeshBatch.lod));
      caps &&= Math.max(ra, rb) > 0.12;
    }
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length() || 1;
    d.divideScalar(len);
    const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    u.cross(d).normalize();
    const w = new THREE.Vector3().crossVectors(d, u);
    const base = this.vertexCount;
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      const nx = u.x * Math.cos(t) + w.x * Math.sin(t);
      const ny = u.y * Math.cos(t) + w.y * Math.sin(t);
      const nz = u.z * Math.cos(t) + w.z * Math.sin(t);
      this.vertex([a[0] + nx * ra, a[1] + ny * ra, a[2] + nz * ra], [nx, ny, nz], i / seg, 0, col);
      this.vertex([b[0] + nx * rb, b[1] + ny * rb, b[2] + nz * rb], [nx, ny, nz], i / seg, len, col);
    }
    for (let i = 0; i < seg; i++) {
      const k = base + i * 2;
      this.idx.push(k, k + 2, k + 3, k, k + 3, k + 1);
    }
    if (caps) {
      for (const [p, r, n, flip] of [[a, ra, -1, true], [b, rb, 1, false]] as const) {
        if (r < 0.001) continue;
        const nn: V3 = [d.x * n, d.y * n, d.z * n];
        const c = this.vertex(p as V3, nn, 0.5, 0.5, col);
        for (let i = 0; i <= seg; i++) {
          const t = (i / seg) * Math.PI * 2;
          this.vertex([p[0] + (u.x * Math.cos(t) + w.x * Math.sin(t)) * r, p[1] + (u.y * Math.cos(t) + w.y * Math.sin(t)) * r, p[2] + (u.z * Math.cos(t) + w.z * Math.sin(t)) * r], nn, 0, 0, col);
          if (i) flip ? this.idx.push(c, c + i + 1, c + i) : this.idx.push(c, c + i, c + i + 1);
        }
      }
    }
  }

  /** Ellipsoid (used for heads, domes, shrubs, joints). */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, col: RGB, seg = 12, rings = 8, from = 0, to = Math.PI): void {
    if (MeshBatch.lod < 1) {
      if (Math.max(rx, ry, rz) < 0.05) return;
      seg = Math.max(5, Math.round(seg * MeshBatch.lod));
      rings = Math.max(3, Math.round(rings * MeshBatch.lod));
    }
    const base = this.vertexCount;
    for (let j = 0; j <= rings; j++) {
      const p = from + ((to - from) * j) / rings;
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * Math.PI * 2;
        const nx = Math.sin(p) * Math.cos(t), ny = Math.cos(p), nz = Math.sin(p) * Math.sin(t);
        const l = Math.hypot(nx / rx, ny / ry, nz / rz) || 1;
        this.vertex([x + nx * rx, y + ny * ry, z + nz * rz], [nx / rx / l, ny / ry / l, nz / rz / l], i / seg, j / rings, col);
      }
    }
    const w = seg + 1;
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const a = base + j * w + i;
        this.idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    }
  }

  /**
   * Skin a list of equal-length point rings with smooth normals. Consecutive
   * rings are joined; ring order and point order must give outward faces.
   * `skip` leaves out the face after a ring and point, for an opening.
   */
  loft(rings: V3[][], col: RGB | ((ring: number, pt: number) => RGB), closed = true, flip = false, skip?: (ring: number, pt: number) => boolean): void {
    const n = rings[0].length;
    const g: V3[] = rings.flat().map(() => [0, 0, 0]);
    const at = (r: number, i: number): V3 => rings[r][i % n];
    const seg = closed ? n : n - 1;
    const faces: number[][] = [];
    for (let r = 0; r + 1 < rings.length; r++) {
      for (let i = 0; i < seg; i++) {
        const a = at(r, i), b = at(r, i + 1), c = at(r + 1, i + 1), d = at(r + 1, i);
        const e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const e2 = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
        const s = flip ? -1 : 1;
        const nn: V3 = [s * (e1[1] * e2[2] - e1[2] * e2[1]), s * (e1[2] * e2[0] - e1[0] * e2[2]), s * (e1[0] * e2[1] - e1[1] * e2[0])];
        const ids = [r * n + i, r * n + ((i + 1) % n), (r + 1) * n + ((i + 1) % n), (r + 1) * n + i];
        for (const k of ids) for (let q = 0; q < 3; q++) g[k][q] += nn[q];
        if (!skip?.(r, i)) faces.push(ids);
      }
    }
    const base = this.vertexCount;
    rings.forEach((ring, r) =>
      ring.forEach((p, i) => {
        const v = g[r * n + i];
        const l = Math.hypot(v[0], v[1], v[2]) || 1;
        this.vertex(p, [v[0] / l, v[1] / l, v[2] / l], i / n, r / rings.length, typeof col === 'function' ? col(r, i) : col);
      }),
    );
    for (const [a, b, c, d] of faces) {
      if (flip) this.idx.push(base + a, base + c, base + b, base + a, base + d, base + c);
      else this.idx.push(base + a, base + b, base + c, base + a, base + c, base + d);
    }
  }

  /** Horizontal polygon at height y, facing up, UVs in world metres. */
  polygon(ring: Array<{ x: number; z: number }>, y: number, col: RGB, uvScale = 1): void {
    const contour = ring.map((p) => new THREE.Vector2(p.x, -p.z));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    const base = this.vertexCount;
    for (const p of ring) this.vertex([p.x, y, p.z], [0, 1, 0], p.x * uvScale, -p.z * uvScale, col);
    for (const [a, b, c] of faces) {
      const [pa, pb, pc] = [contour[a], contour[b], contour[c]];
      const cross = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x);
      if (cross >= 0) this.idx.push(base + a, base + b, base + c);
      else this.idx.push(base + a, base + c, base + b);
    }
  }

  /** Copy another batch in, moved by `at` and tinted. */
  append(o: MeshBatch, at: V3 = [0, 0, 0], tint: RGB = [1, 1, 1]): void {
    const base = this.vertexCount;
    for (let i = 0; i < o.pos.length; i++) {
      this.pos.push(o.pos[i] + at[i % 3]);
      this.nor.push(o.nor[i]);
      this.col.push(o.col[i] * tint[i % 3]);
    }
    for (const v of o.uv) this.uv.push(v);
    for (const v of o.mark) this.mark.push(v);
    for (const i of o.idx) this.idx.push(base + i);
  }

  /**
   * Split into square cells by where each triangle lies, so that map-wide
   * batches can be skipped piece by piece when out of view.
   */
  cells(size: number): MeshBatch[] {
    const out = new Map<number, { b: MeshBatch; map: Map<number, number> }>();
    const { pos, nor, uv, col, mark, idx } = this;
    for (let t = 0; t < idx.length; t += 3) {
      const i = idx[t] * 3, j = idx[t + 1] * 3, k = idx[t + 2] * 3;
      const key = (Math.floor((pos[i] + pos[j] + pos[k]) / 3 / size) + 4096) * 8192 + Math.floor((pos[i + 2] + pos[j + 2] + pos[k + 2]) / 3 / size) + 4096;
      let c = out.get(key);
      if (!c) out.set(key, (c = { b: new MeshBatch(), map: new Map() }));
      const b = c.b;
      for (let q = t; q < t + 3; q++) {
        const v = idx[q];
        let n = c.map.get(v);
        if (n === undefined) {
          c.map.set(v, (n = b.mark.length));
          b.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
          b.nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
          b.col.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
          b.uv.push(uv[v * 2], uv[v * 2 + 1]);
          b.mark.push(mark[v]);
        }
        b.idx.push(n);
      }
    }
    return [...out.values()].map((c) => c.b);
  }

  /** Plain arrays, for callers that merge the parts further themselves. */
  raw(): { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[] } {
    return { pos: this.pos, nor: this.nor, uv: this.uv, col: this.col, idx: this.idx };
  }

  /** Takes out the level pieces no higher than `top`: what lies on the ground. */
  takeLow(top: number): MeshBatch {
    const low = new MeshBatch(), keep: number[] = [], at = new Map<number, number>();
    const flat = (i: number) => this.pos[i * 3 + 1] <= top && this.pos[i * 3 + 1] > -0.05 && this.nor[i * 3 + 1] > 0.98;
    for (let t = 0; t < this.idx.length; t += 3) {
      const tri = this.idx.slice(t, t + 3);
      if (!tri.every(flat)) { keep.push(...tri); continue; }
      for (const i of tri) {
        let j = at.get(i);
        if (j === undefined) {
          j = low.vertex([this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], [this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]], this.uv[i * 2], this.uv[i * 2 + 1], [this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]], this.mark[i]);
          at.set(i, j);
        }
        low.idx.push(j);
      }
    }
    if (low.empty) return low;
    // What is left, without the corners nobody uses any more.
    const rest = new MeshBatch(), to = new Map<number, number>();
    for (const i of keep) {
      let j = to.get(i);
      if (j === undefined) {
        j = rest.vertex([this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], [this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]], this.uv[i * 2], this.uv[i * 2 + 1], [this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]], this.mark[i]);
        to.set(i, j);
      }
      rest.idx.push(j);
    }
    [this.pos, this.nor, this.uv, this.col, this.mark, this.idx] = [rest.pos, rest.nor, rest.uv, rest.col, rest.mark, rest.idx];
    return low;
  }

  /** Normals go in as bytes and colours as half floats: 32 bytes a vertex, not 44. */
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const n = this.pos.length / 3;
    const nor = new Int8Array(n * 4);
    const col = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        nor[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, this.nor[i * 3 + k])) * 127);
        col[i * 4 + k] = half(this.col[i * 3 + k]);
      }
      col[i * 4 + 3] = half(this.mark[i]);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float16BufferAttribute(col, 4));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

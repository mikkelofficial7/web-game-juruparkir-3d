// The tall real places from afar. The city ends in haze at the sight of the graphics preset, but Monas and
// the towers of Thamrin, Sudirman and the rest are seen over it from every side: one light mesh, drawn in
// place of the real ones where the haze has hidden those.

import * as THREE from 'three';
import { LANDMARKS, measured, outline, placeLandmark, type LandmarkId } from '../geo/Landmarks';
import type { WorldFrame } from '../geo/Tiles';
import { Kit } from './Kit';
import { MODELS } from './landmarks';
import { Land, outward, type GlassLook, type P } from './landmarks/Land';
import { tugu } from './landmarks/Monuments';
import { middle, size } from './landmarks/Shared';
import { MeshBatch, rgb } from './MeshBatch';
import { NIGHT } from './SurfaceSkin';

/** Seen whole up to `clear` metres, gone at `gone`; never paler than `most` haze on a clear day within that. */
const SIGHT = { clear: 700, gone: 2600, most: 0.5 };
/** Lower than this, a building is lost among its neighbours. */
const TALL = 80;
/** Room for this many in the shader. */
const MOST = 64;

/** Share of haze over the tower `d` metres away, or null where the real one is clearer. `view`: how far one sees on a clear day. */
export function towerHaze(d: number, near: number, far: number, view: number): number | null {
  // In rain and fog it pales as the street does.
  const thick = 1 - Math.min(1, Math.max(0, (far / view - 0.28) / 0.72)), least = SIGHT.most + (1 - SIGHT.most) * thick;
  const t = Math.min(1, Math.max(0, (d - SIGHT.clear) / (SIGHT.gone - SIGHT.clear))), haze = least + (1 - least) * t * t * (3 - 2 * t);
  const real = Math.min(1, Math.max(0, (d - near) / (far - near)));
  const r = real * real * (3 - 2 * real); // as three.js lays it
  return haze > 0.985 || r <= haze ? null : haze;
}

interface Body { ring: P[]; top: number; look: GlassLook }

/** Runs a model only to learn its towers: their outlines and looks, and whatever stands on top of them. */
class Sketch extends Land {
  constructor(k: Kit, readonly shape: MeshBatch, m: Land['m'], readonly bodies: Body[] = []) {
    super(k, () => shape, () => {}, m);
  }
  override sub(x: number, z: number, turn = 0, y = 0): Land {
    return new Sketch(this.k.put(x, z, turn, y), this.shape, this.m, this.bodies);
  }
  override tower(ring: P[], _y0: number, y1: number, o: GlassLook = {}): void {
    if (y1 >= TALL - 12) this.bodies.push({ ring: ring.map(([x, z]) => { const p = this.k.spot(x, z); return [p.x, p.z]; }), top: this.k.y + y1, look: o });
  }
  override curtain(): void {}
  override pane(): void {}
}

/** Real places with a tower to be seen from afar (those of Plaza Indonesia stand on its mall, one solid of 26 m). */
export const TALL_PLACES = (Object.keys(LANDMARKS) as LandmarkId[]).filter((id) => id === 'monas' || id === 'plazaindonesia' || (LANDMARKS[id].solid ?? []).some(([, h]) => h >= TALL));

export class Skyline {
  readonly mesh: THREE.Mesh;
  /** Where each stands. */
  readonly at: Array<{ id: LandmarkId; x: number; z: number; high: number }> = [];
  /** Middle x and z, haze (below 0: not drawn), 0. */
  private readonly spots = { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, -1, 0)) };
  /** Colour of the glass; wide.high: the shares of a bay and a storey that are glass. */
  private readonly looks = { value: Array.from({ length: MOST }, () => new THREE.Vector4()) };
  private readonly eye = { value: new THREE.Vector3() };
  private readonly view = { value: 100 };
  private batch: MeshBatch | null = new MeshBatch();
  private left = TALL_PLACES.slice();

  constructor(private readonly frame: WorldFrame) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uSpots: this.spots, uLooks: this.looks, uEye: this.eye, uView: this.view, uNight: NIGHT });
      // What lies beyond the camera's reach is drawn nearer on the same line of sight, in the same order.
      sh.vertexShader = sh.vertexShader
        .replace('void main() {', `uniform vec4 uSpots[${MOST}];\nuniform vec4 uLooks[${MOST}];\nuniform vec3 uEye;\nuniform float uView;\nvarying float vHaze;\nvarying vec2 vFace;\nflat varying vec4 vLook;\nvoid main() {`)
        .replace('#include <begin_vertex>', `int tower = int(color.a + 0.5);
  vec4 spot = uSpots[tower];
  vHaze = spot.z; vLook = uLooks[tower]; vFace = uv;
  vec3 ray = vec3(spot.x, 0.0, spot.y) + position * vec3(1.02, 1.0, 1.02) - uEye;
  float far = length(ray), u = max(0.0, far - 0.6 * uView) / (0.3 * uView);
  vec3 transformed = spot.z < 0.0 ? vec3(0.0, -1000.0, 0.0) : uEye + ray * (min(far, 0.6 * uView) + 0.3 * uView * u / (1.0 + u)) / far;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform float uNight;\nvarying float vHaze;\nvarying vec2 vFace;\nflat varying vec4 vLook;\nfloat lit = 0.0;\nvoid main() {')
        .replace('#include <color_fragment>', `#include <color_fragment>
  if (vFace.x >= 0.0) {
    vec2 cell = fract(vFace), edge = fwidth(vFace) + 1e-4, open = vec2(floor(vLook.w) * 0.01, fract(vLook.w)) * 0.5;
    // Windows, melting into one tone where they are too small to tell apart.
    vec2 in2 = smoothstep(-edge * 0.5, edge * 0.5, open - abs(cell - 0.5));
    float fine = smoothstep(0.3, 0.8, max(edge.x, edge.y)), pane = mix(in2.x * in2.y, open.x * open.y * 4.0, fine);
    float dice = mix(fract(sin(dot(floor(vFace), vec2(12.9898, 78.233))) * 43758.5453), 0.5, fine);
    diffuseColor.rgb = mix(diffuseColor.rgb, vLook.rgb * (0.85 + 0.3 * dice), pane);
    lit = pane * mix(step(0.62, dice) * (0.6 + dice), 0.5, fine);
  }`)
        .replace('#include <fog_fragment>', '#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb + vec3(0.85, 0.62, 0.34) * (lit * uNight * 0.5), fogColor, vHaze);\n#endif');
    };
    m.customProgramCacheKey = () => 'skyline';
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m);
    this.mesh.name = 'cakrawala';
    this.mesh.visible = this.mesh.frustumCulled = false;
  }

  /** Draws up the next place; the mesh is there once all are. */
  private draw(): void {
    const id = this.left.shift()!, p = placeLandmark(id, this.frame), shape = new MeshBatch(), out = this.batch!;
    const s = new Sketch(new Kit(0, 0, p.yaw), shape, measured(id)), add = (x: number, z: number, high: number) => this.at.push({ id, x: p.x + x, z: p.z + z, high }) - 1;
    shape.tag = 1;
    if (id === 'monas') {
      tugu(s);
      this.copy(shape, out, add(0, 0, 132), 0, 0, () => true);
    } else {
      for (const step of MODELS[id](s) ?? []) void step;
      // Towers built of walls and windows, not of glass.
      for (const [o, h] of LANDMARKS[id].solid ?? []) {
        const ring = outline(id, o).map(([u, v]): P => { const q = s.k.spot(u, v); return [q.x, q.z]; }), [x, z] = middle(ring);
        if (h >= TALL && !s.bodies.some((b) => { const [u, v] = middle(b.ring), [w, d] = size(b.ring); return Math.abs(x - u) < w / 2 && Math.abs(z - v) < d / 2; })) s.bodies.push({ ring, top: h - 1, look: { floor: 3.8, bay: 3.6, glass: 0x4a5f69, wall: 0xe6e4dc, high: 0.56, wide: 0.6 } });
      }
      for (const b of s.bodies.slice(0, MOST - this.at.length - this.left.length)) {
        const [x, z] = middle(b.ring), [w, d] = size(b.ring), n = add(x, z, b.top), { floor = 3.9, bay = 4.5, high = 0.8, wide = 0.96, glass = 0x3f5f70, wall = 0x8b979d } = b.look;
        const g = rgb(glass);
        this.looks.value[n].set(g[0], g[1], g[2], Math.round(wide * 100) + Math.min(0.99, high));
        const r = outward(b.ring), c = rgb(wall), tall = Math.round(b.top / floor);
        r.forEach((a, i) => {
          const e = r[(i + 1) % r.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]), across = Math.max(1, Math.round(l / bay));
          if (l > 0.3) out.quad([a[0] - x, 0, a[1] - z], [e[0] - x, 0, e[1] - z], [e[0] - x, b.top, e[1] - z], [a[0] - x, b.top, a[1] - z], c, [0, 0, across, 0, across, tall, 0, tall], c, n);
        });
        out.tag = n;
        const from = out.vertexCount;
        out.polygon(r.map(([u, v]) => ({ x: u - x, z: v - z })), b.top, rgb(0x8e9294));
        out.scaleUv(from, 0, 0);
        this.plain(out, from);
        // Its crown: what stands on it, not what hangs along its walls.
        this.copy(shape, out, n, x, z, (u, y, v) => y > b.top - 12 && Math.abs(u - x) < w / 2 + 3 && Math.abs(v - z) < d / 2 + 3);
      }
    }
    if (this.left.length) return;
    const old = this.mesh.geometry;
    this.mesh.geometry = out.build();
    old.dispose();
    this.batch = null;
  }
  /** No windows on these. */
  private plain(b: MeshBatch, from: number): void {
    const { uv } = b.raw();
    for (let i = from * 2; i < uv.length; i++) uv[i] = -1;
  }
  private copy(from: MeshBatch, to: MeshBatch, n: number, x: number, z: number, wanted: (x: number, y: number, z: number) => boolean): void {
    const { pos, nor, col, idx } = from.raw(), at = new Map<number, number>();
    for (let t = 0; t < idx.length; t += 3) {
      const tri = [idx[t], idx[t + 1], idx[t + 2]];
      if (!tri.every((i) => wanted(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]))) continue;
      const k = tri.map((i) => {
        let j = at.get(i);
        if (j === undefined) at.set(i, (j = to.vertex([pos[i * 3] - x, pos[i * 3 + 1], pos[i * 3 + 2] - z], [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], -1, -1, [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], n)));
        return j;
      });
      to.tri(k[0], k[1], k[2]);
    }
  }

  /** Draw up everything at once. */
  finish(): this {
    while (this.left.length) this.draw();
    return this;
  }

  /** `view`: see towerHaze. */
  update(camera: THREE.PerspectiveCamera, fog: { near: number; far: number }, view: number): void {
    // One place a frame, so that no frame waits for all of them.
    if (this.left.length) return this.draw();
    const c = camera.position;
    let any = false;
    this.at.forEach((t, i) => {
      const h = towerHaze(Math.hypot(t.x - c.x, t.z - c.z), fog.near, fog.far, view);
      this.spots.value[i].set(t.x, t.z, h ?? -1, 0);
      any ||= h !== null;
    });
    this.mesh.visible = any;
    this.eye.value.copy(c);
    this.view.value = view;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

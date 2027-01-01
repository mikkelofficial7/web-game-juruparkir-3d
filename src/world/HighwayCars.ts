// The many vehicles of the big roads. Those close by are drawn like any other (VehicleView);
// all the rest here: a simplified copy of each model, one draw for all of a kind, with their
// own paint, headlights after dark and brake lights.

import * as THREE from 'three';
import type { Mover } from '../sim/Mover';
import { isWreck } from '../game/Damage';
import { GRAPHICS } from '../game/Graphics';
import type { VehicleDef } from '../game/GameConfig';
import { bodyAt } from '../sim/LotLayout';
import { NIGHT } from './SurfaceSkin';
import type { VehicleFactory } from './VehicleFactory';

/** At most so many are drawn in full, and up to this distance (m). */
const FULL = { most: 6, near: 30 };
/** A kind of which none is nearer than this (m) casts no shadow: it would not be seen. */
const SHADE = 90;

/** The same shape from fewer corners: all within a cell of `size` become one. */
export function simpler(parts: ReadonlyArray<{ geo: THREE.BufferGeometry | null | undefined; coat: number; at?: readonly number[] }>, size: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], coat: number[] = [], idx: number[] = [];
  for (const { geo, coat: c, at = [0, 0, 0] } of parts) {
    if (!geo) continue;
    const p = geo.attributes.position, n = geo.attributes.normal, k = geo.attributes.color, count = p.count;
    const cells = new Map<string, { x: number; y: number; z: number; n: number }>(), cellOf: Array<{ x: number; y: number; z: number; n: number }> = [];
    const made = new Map<string, number>(), vert: number[] = [];
    // Lamps are small already.
    const s = c > 2 ? size / 3 : size;
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [p.getX(i) + at[0], p.getY(i) + at[1], p.getZ(i) + at[2]], key = `${Math.round(x / s)},${Math.round(y / s)},${Math.round(z / s)}`;
      let q = cells.get(key);
      if (!q) cells.set(key, (q = { x: 0, y: 0, z: 0, n: 0 }));
      q.x += x; q.y += y; q.z += z; q.n++;
      cellOf.push(q);
    }
    const first = pos.length / 3, sum: number[][] = [];
    for (let i = 0; i < count; i++) {
      const q = cellOf[i], [nx, ny, nz] = [n.getX(i), n.getY(i), n.getZ(i)], [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
      const face = ax > ay && ax > az ? Math.sign(nx) : ay > az ? 2 * Math.sign(ny) : 3 * Math.sign(nz);
      const [r, g, b] = k ? [k.getX(i), k.getY(i), k.getZ(i)] : [1, 1, 1], key = `${(q.x / q.n).toFixed(4)},${(q.y / q.n).toFixed(4)},${(q.z / q.n).toFixed(4)},${face},${Math.round(r * 8)},${Math.round(g * 8)},${Math.round(b * 8)}`;
      let v = made.get(key);
      if (v === undefined) {
        made.set(key, (v = first + sum.length));
        sum.push([0, 0, 0]);
        pos.push(q.x / q.n, q.y / q.n, q.z / q.n);
        col.push(r, g, b);
        coat.push(c);
      }
      const t = sum[v - first];
      t[0] += nx; t[1] += ny; t[2] += nz;
      vert.push(v);
    }
    for (const t of sum) { const l = Math.hypot(t[0], t[1], t[2]) || 1; nor.push(t[0] / l, t[1] / l, t[2] / l); }
    const list = geo.index ? geo.index.array : Array.from({ length: count }, (_, i) => i), had = new Set<string>();
    for (let i = 0; i < list.length; i += 3) {
      const [a, b, d] = [list[i], list[i + 1], list[i + 2]];
      if (cellOf[a] === cellOf[b] || cellOf[b] === cellOf[d] || cellOf[a] === cellOf[d]) continue;
      const tri = [vert[a], vert[b], vert[d]], key = [...tri].sort((q, w) => q - w).join();
      if (had.has(key)) continue;
      had.add(key);
      idx.push(...tri);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('coat', new THREE.Float32BufferAttribute(coat, 1));
  out.setIndex(idx);
  return out;
}

function material(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = NIGHT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float coat;\nattribute vec4 hue;\nvarying float vCoat;\nvarying float vBrake;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvCoat = coat;\nvBrake = hue.w;\nif (coat > 0.5 && coat < 1.5) vColor.rgb *= hue.rgb;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vCoat;\nvarying float vBrake;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vCoat > 1.5 && vCoat < 2.5) diffuseColor.rgb = vec3(0.022, 0.03, 0.034);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vCoat < 0.5 ? 0.7 : vCoat < 1.5 ? 0.32 : 0.08;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vCoat > 3.5) totalEmissiveRadiance += vec3(1.0, 0.06, 0.03) * (0.5 * uNight + 1.8 * vBrake);
        else if (vCoat > 2.5) totalEmissiveRadiance += vec3(1.0, 0.93, 0.78) * 2.4 * uNight;`);
  };
  m.customProgramCacheKey = () => 'highway-cars';
  return m;
}

/** What may be drawn here: how steeply it goes up, and whether the ground under it is there. */
export type LightMover = Mover & { readonly rise: number; readonly shown: boolean };

interface Kind { mesh: THREE.InstancedMesh; hue: THREE.InstancedBufferAttribute; n: number; shade: boolean }

export class HighwayCars {
  readonly group = new THREE.Group();
  private kinds = new Map<string, Kind>();
  private mat = material();
  private full = new Set<LightMover>();
  private list: readonly LightMover[] = [];

  constructor(private factory: VehicleFactory) {}

  /** Whether this one is drawn in full, by its own VehicleView. */
  own(v: LightMover): boolean {
    return this.full.has(v);
  }

  /** Who is near enough to be drawn in full. */
  sort(vehicles: readonly LightMover[], viewer: { x: number; z: number }): void {
    this.list = vehicles;
    const near = FULL.near * GRAPHICS.now.props, next = new Set<LightMover>();
    const by = vehicles.filter((v) => v.shown).map((v) => ({ v, d: Math.hypot(v.axle.x - viewer.x, v.axle.z - viewer.z) - (this.full.has(v) ? 5 : 0) })).filter((o) => o.d < near || o.v.hits > 0 || o.v.borrowed).sort((a, b) => a.d - b.d);
    for (const { v } of by) if (next.size < FULL.most || v.hits > 0 || v.borrowed || isWreck(v)) next.add(v);
    this.full = next;
  }

  private kind(def: VehicleDef, key: string): Kind {
    let k = this.kinds.get(key);
    if (k) return k;
    const p = this.factory.get(def), steered = p.steered ?? 2;
    const geo = simpler([
      { geo: p.paint, coat: 1 }, { geo: p.trim, coat: 0 }, { geo: p.glass, coat: 2 }, { geo: p.lamp, coat: 3 }, { geo: p.tail, coat: 4 },
      ...p.wheels.map((at, i) => ({ geo: (i >= steered && p.wheelRear) || p.wheel, coat: 0, at })),
    ], def.heavy ? 0.24 : 0.15);
    const most = 40, hue = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    hue.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('hue', hue);
    const mesh = new THREE.InstancedMesh(geo, this.mat, most);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    this.group.add(mesh);
    this.kinds.set(key, (k = { mesh, hue, n: 0, shade: false }));
    return k;
  }

  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private at = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  /** Put every one that is in the picture where it is now. */
  draw(sees: (x: number, y: number, z: number, r: number) => boolean, viewer: { x: number; z: number }): void {
    for (const k of this.kinds.values()) { k.n = 0; k.shade = false; }
    for (const v of this.list) {
      const far = Math.hypot(v.axle.x - viewer.x, v.axle.z - viewer.z);
      if (!v.shown || this.full.has(v) || far > GRAPHICS.view + 5) continue;
      const b = bodyAt(v.axle, v.def), y = v.y + v.rise * (v.def.length / 2 - v.def.rearOverhang);
      if (!sees(b.x, y + 1, b.z, v.def.length / 2 + 1.5)) continue;
      const k = this.kind(v.def, v.key);
      if (k.n >= 40) continue;
      if (far < SHADE) k.shade = true;
      this.e.set(-Math.atan(v.rise), b.h, 0);
      k.mesh.setMatrixAt(k.n, this.m.compose(this.at.set(b.x, y, b.z), this.q.setFromEuler(this.e), this.one));
      this.c.set(v.color);
      k.hue.setXYZW(k.n++, this.c.r, this.c.g, this.c.b, v.braking ? 1 : 0);
    }
    for (const k of this.kinds.values()) {
      k.mesh.count = k.n;
      k.mesh.visible = k.n > 0;
      k.mesh.castShadow = k.shade;
      if (!k.n) continue;
      k.mesh.instanceMatrix.needsUpdate = true;
      k.hue.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const k of this.kinds.values()) { k.mesh.geometry.dispose(); k.mesh.dispose(); }
    this.mat.dispose();
    this.group.removeFromParent();
  }
}

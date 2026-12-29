// Smoke from damaged vehicles, the burst and fire of one that is destroyed,
// and the bonnet that comes off. All smoke and fire is one draw call.

import * as THREE from 'three';
import { lasts, wearOf } from '../game/Damage';
import type { Mover } from '../sim/Mover';
import { NIGHT } from './SurfaceSkin';
import type { VehicleFactory } from './VehicleFactory';
import type { VehicleView } from './VehicleView';

const MOST = 220;
/** Smoke further away than this is left out (m). */
const REACH = 110;
/** Seconds of flames on a wreck; it smoulders on. */
const FLAMES = 25;

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; grow: number; shade: number; alpha: number; fire: number; turn: number }
interface Lid { mesh: THREE.Mesh; vx: number; vy: number; vz: number; spin: THREE.Vector3; down: boolean; t: number }

export class CrashEffects {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly lids = new THREE.Group();
  private puffs: Puff[] = [];
  private flying: Lid[] = [];
  private seen = new WeakMap<Mover, { hits: number; due: number; burning: number }>();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);

  constructor(private factory: VehicleFactory, private ground: (x: number, z: number) => number) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('at', this.at);
    g.setAttribute('look', this.look);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { night: NIGHT },
      vertexShader: /* glsl */ `
        attribute vec4 at;   // middle and size
        attribute vec4 look; // shade, opacity, fire, turn
        varying vec2 vP;
        varying vec4 vLook;
        void main() {
          vP = position.xy * 2.0;
          vLook = look;
          float c = cos(look.w), s = sin(look.w);
          vec4 v = viewMatrix * vec4(at.xyz, 1.0);
          v.xy += mat2(c, s, -s, c) * position.xy * at.w;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `
        uniform float night;
        varying vec2 vP;
        varying vec4 vLook;
        float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float r = length(vP), k = n(vP * 2.2 + vLook.w * 7.0) * 0.6 + n(vP * 5.0 + vLook.w * 3.0) * 0.4;
          float a = smoothstep(1.0, 0.25, r + (k - 0.5) * 0.7) * vLook.y;
          if (a < 0.01) discard;
          vec3 smoke = vec3(vLook.x) * (0.72 + 0.5 * k) * (1.0 - 0.82 * night);
          vec3 fire = mix(vec3(1.0, 0.16, 0.01), vec3(1.6, 0.95, 0.3), smoothstep(0.75, 0.0, r) * k * 1.6);
          gl_FragColor = vec4(mix(smoke, fire, vLook.z), a);
          #include <colorspace_fragment>
        }`,
    }), MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  private puff(p: THREE.Vector3, o: Partial<Puff>): void {
    if (this.puffs.length >= MOST) this.puffs.shift();
    const r = () => Math.random() - 0.5;
    this.puffs.push({ x: p.x + r() * 0.25, y: p.y, z: p.z + r() * 0.25, vx: r() * 0.4, vy: 1.1 + Math.random() * 0.5, vz: r() * 0.4, t: 0, life: 2, size: 0.35, grow: 0.7, shade: 0.6, alpha: 0.4, fire: 0, turn: Math.random() * 6.3, ...o });
  }

  /** Cigarette smoke; `much` is 1 for what is blown out, less for what curls off the tip. */
  tobacco(p: THREE.Vector3, vx: number, vy: number, vz: number, much: number): void {
    const r = () => (Math.random() - 0.5) * 0.12;
    this.puff(p, { x: p.x, y: p.y, z: p.z, vx: vx + r(), vy: vy + r(), vz: vz + r(), life: 1 + much * 0.9, size: 0.02 + 0.03 * much, grow: 0.07 + 0.24 * much, shade: 0.86, alpha: 0.16 + 0.2 * much });
  }

  /** Dust and flour going up where something is knocked to pieces. */
  dust(x: number, y: number, z: number): void {
    const p = new THREE.Vector3(x, y + 0.5, z), r = () => (Math.random() - 0.5) * 2;
    for (let i = 0; i < 14; i++) this.puff(p, { vx: r() * 1.5, vy: 0.4 + Math.random(), vz: r() * 1.5, life: 0.9 + Math.random() * 0.8, size: 0.45, grow: 0.9, shade: 0.75, alpha: 0.38 });
  }

  /** The end of a vehicle: a ball of fire, sparks of it flying off, black smoke after it. */
  private burst(p: THREE.Vector3, big: number): void {
    const r = () => (Math.random() - 0.5) * 2;
    for (let i = 0; i < 26; i++) this.puff(p, { vx: r() * 3.2 * big, vy: 0.6 + Math.random() * 3.4 * big, vz: r() * 3.2 * big, life: 0.45 + Math.random() * 0.5, size: 0.7 * big, grow: 2.4 * big, fire: 1, alpha: 0.95 });
    for (let i = 0; i < 26; i++) this.puff(p, { vx: r() * 1.7 * big, vy: 1.2 + Math.random() * 2.2, vz: r() * 1.7 * big, life: 2.2 + Math.random() * 1.8, size: 0.8 * big, grow: 1.3 * big, shade: 0.05, alpha: 0.7, t: -Math.random() * 0.35 });
  }

  /** The bonnet comes off and goes over the roof or off to a side. */
  private throwLid(m: Mover, view: VehicleView): void {
    const lid = this.factory.damaged(m.def, m).lid;
    if (!lid) return;
    const mesh = new THREE.Mesh(lid.geo, this.factory.paint(m.color, 1));
    mesh.castShadow = mesh.receiveShadow = true;
    view.place(mesh.position.set(...lid.at));
    mesh.rotation.set(0, m.axle.h, 0);
    const side = Math.random() < 0.5 ? 1 : -1, s = Math.sin(m.axle.h), c = Math.cos(m.axle.h), out = lid.at[2] < 0 ? -2.2 : 1.4;
    this.flying.push({ mesh, vx: c * side * 2.6 + s * out, vy: 4.6, vz: -s * side * 2.6 + c * out, spin: new THREE.Vector3(5 + Math.random() * 3, 1.5, side * 3), down: false, t: 0 });
    this.lids.add(mesh);
    if (this.flying.length > 6) this.drop(this.flying[0]);
  }

  private drop(l: Lid): void {
    l.mesh.removeFromParent();
    this.flying = this.flying.filter((x) => x !== l);
  }

  update(dt: number, movers: readonly Mover[], viewOf: (m: Mover) => VehicleView | undefined, viewer: { x: number; z: number }, canVanish: (x: number, z: number) => boolean): void {
    const p = new THREE.Vector3();
    for (const m of movers) {
      if (!m.hits && !this.seen.has(m)) continue;
      const view = viewOf(m), was = this.seen.get(m);
      if (!view) continue;
      if (!was) {
        // First sight: a first hit, or as it was before the page was reloaded.
        this.seen.set(m, { hits: m.hits, due: 0, burning: m.hits >= lasts(m) ? FLAMES : 0 });
        continue;
      }
      const w = wearOf(m), bike = m.def.type === 'motorcycle';
      view.engine(p);
      if (m.hits > was.hits) {
        if (w.open && view.lost) this.throwLid(m, view);
        if (w.wrecked) {
          was.burning = 0;
          if (!m.def.pedal) this.burst(p, bike ? 0.65 : 1.15);
        }
      }
      was.hits = m.hits;
      view.lost = false;
      if (w.wrecked) was.burning += dt;
      if (!w.smoke || dt <= 0 || Math.hypot(m.axle.x - viewer.x, m.axle.z - viewer.z) > REACH) continue;
      const size = bike ? 0.7 : 1, burning = w.wrecked && was.burning < FLAMES;
      was.due -= dt;
      if (was.due > 0) continue;
      was.due = w.wrecked ? 0.12 : 0.15 - 0.05 * w.smoke;
      // Steam-grey at first, darker and thicker with every hit.
      this.puff(p, { shade: w.wrecked ? 0.05 : 0.6 - 0.5 * w.smoke, alpha: w.wrecked ? 0.6 : 0.62, size: 0.45 * size, grow: (w.wrecked ? 0.75 : 0.6) * size, life: w.wrecked ? 3.4 : 2.3 });
      if (burning) for (let i = 0; i < 2; i++) this.puff(p, { fire: 1, alpha: 0.85, size: 0.42 * size, grow: 0.1, life: 0.45 + Math.random() * 0.25, vy: 1.5, x: p.x + (Math.random() - 0.5) * 0.8 * size, z: p.z + (Math.random() - 0.5) * 0.8 * size });
    }
    if (dt > 0) for (const l of [...this.flying]) this.fall(l, dt, canVanish);
    let n = 0;
    for (const q of this.puffs) {
      q.t += dt;
      if (q.t < 0 || q.t >= q.life) continue;
      const slow = Math.exp(-1.6 * dt);
      q.vx = q.vx * slow + 0.25 * (1 - slow); // a light breeze
      q.vz *= slow;
      q.vy += (0.9 - q.vy) * (1 - slow);
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      const k = q.t / q.life;
      this.at.setXYZW(n, q.x, q.y, q.z, q.size + q.grow * q.t);
      this.look.setXYZW(n++, q.shade, q.alpha * Math.min(1, k * 8) * (1 - k) ** 0.8, q.fire, q.turn + q.t * 0.4);
    }
    this.puffs = this.puffs.filter((q) => q.t < q.life);
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.at.needsUpdate = this.look.needsUpdate = n > 0;
  }

  private fall(l: Lid, dt: number, canVanish: (x: number, z: number) => boolean): void {
    const p = l.mesh.position;
    l.t += dt;
    if (l.down) {
      if (l.t > 30 && canVanish(p.x, p.z)) this.drop(l);
      return;
    }
    l.vy -= 9.8 * dt;
    p.x += l.vx * dt;
    p.y += l.vy * dt;
    p.z += l.vz * dt;
    l.mesh.rotation.x += l.spin.x * dt;
    l.mesh.rotation.z += l.spin.z * dt;
    const floor = this.ground(p.x, p.z) + 0.07;
    if (p.y > floor || l.vy > 0) return;
    // Lands flat, outside or inside up.
    p.y = floor;
    l.mesh.rotation.set(0, l.mesh.rotation.y + 0.7, Math.cos(l.mesh.rotation.x) * Math.cos(l.mesh.rotation.z) < 0 ? Math.PI : 0);
    l.down = true;
  }

  clear(): void {
    this.puffs = [];
    this.mesh.count = 0;
    for (const l of [...this.flying]) this.drop(l);
    this.seen = new WeakMap();
  }

  dispose(): void {
    this.clear();
    this.mesh.removeFromParent();
    this.lids.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

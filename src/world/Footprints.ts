// Water underfoot: a small splash and a ripple at every step through a ditch
// or a pond, then damp prints on the ground for a few seconds after, each
// fading as it dries.

import * as THREE from 'three';

/** How long feet stay wet after leaving the water, and how long a print lasts (s). */
export const WET = { feet: 3, print: 3 };
const MAX = 320;
const DROPS = 360;
const RINGS = 48;

interface Drop {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number;
}
interface Ring {
  x: number; z: number;
  age: number;
  size: number;
}

interface Print {
  y: number;
  x: number;
  z: number;
  h: number;
  left: boolean;
  age: number;
}

interface Walker {
  wet: number; // seconds of wet steps left
  travelled: number; // metres since the last print
  left: boolean;
  seen: number; // frame stamp, to forget those who are gone
}

export class Footprints {
  /** Height of the ground at a point. */
  ground: (x: number, z: number) => number = () => 0;
  readonly mesh: THREE.InstancedMesh;
  private prints: Print[] = [];
  private walkers = new Map<object, Walker>();
  private fade: THREE.InstancedBufferAttribute;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private frame = 0;
  /** Splash droplets and ripple rings, drawn alongside the prints. */
  readonly splash: THREE.Group = new THREE.Group();
  private drops: Drop[] = [];
  private rings: Ring[] = [];
  private dropPoints: THREE.Points;
  private ringMesh: THREE.InstancedMesh;
  private ringFade: THREE.InstancedBufferAttribute;

  constructor() {
    const geo = new THREE.PlaneGeometry(0.13, 0.31);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI); // toes towards +z, the way a heading of 0 walks
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
    geo.setAttribute('fade', this.fade);
    const mat = new THREE.MeshBasicMaterial({
      map: soleTexture(), transparent: true, depthWrite: false, color: 0x1e2428,
      polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6,
    });
    // Each print carries its own opacity, so it can dry out on its own.
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade;\nvarying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade;');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;

    // Droplets: soft round points thrown up and falling back.
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.dropPoints = new THREE.Points(dg, new THREE.PointsMaterial({ map: dotTexture(), color: 0xdfeef2, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true }));
    this.dropPoints.frustumCulled = false;
    // Ripples: a ring spreading on the surface and fading.
    const rg = new THREE.PlaneGeometry(1, 1);
    rg.rotateX(-Math.PI / 2);
    this.ringFade = new THREE.InstancedBufferAttribute(new Float32Array(RINGS), 1);
    rg.setAttribute('fade', this.ringFade);
    const rm = new THREE.MeshBasicMaterial({ map: ringTexture(), color: 0xe8f4f6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6 });
    rm.onBeforeCompile = mat.onBeforeCompile;
    this.ringMesh = new THREE.InstancedMesh(rg, rm, RINGS);
    this.ringMesh.count = 0;
    this.ringMesh.frustumCulled = false;
    this.splash.add(this.dropPoints, this.ringMesh);
  }

  /** A step into water: droplets kicked up and forward, and a ripple. Harder when running. */
  private splashAt(x: number, z: number, h: number, speed: number): void {
    const hard = Math.min(1, speed / 4);
    const n = 6 + Math.round(hard * 10);
    for (let i = 0; i < n; i++) {
      if (this.drops.length >= DROPS) this.drops.shift();
      const a = h + (Math.random() - 0.5) * 2.6;
      const out = 0.4 + Math.random() * (0.6 + hard * 1.2);
      this.drops.push({
        x: x + (Math.random() - 0.5) * 0.1, y: 0.04, z: z + (Math.random() - 0.5) * 0.1,
        // Mostly up, some thrown ahead with the foot.
        vx: Math.sin(a) * out + Math.sin(h) * speed * 0.25, vy: 1.1 + Math.random() * (0.9 + hard * 1.4), vz: Math.cos(a) * out + Math.cos(h) * speed * 0.25,
        life: 0,
      });
    }
    if (this.rings.length >= RINGS) this.rings.shift();
    this.rings.push({ x, z, age: 0, size: 0.6 + hard * 0.5 });
  }

  /**
   * Follow someone's feet: `inWater` wets them; while wet, a print is left at
   * every step (left and right in turn) until they have dried.
   */
  track(who: object, x: number, z: number, h: number, speed: number, inWater: boolean, dt: number): void {
    let w = this.walkers.get(who);
    if (!w) this.walkers.set(who, (w = { wet: 0, travelled: 0, left: Math.random() < 0.5, seen: 0 }));
    w.seen = this.frame;
    if (inWater) {
      // In the water: no prints, a splash at each step instead.
      w.wet = WET.feet;
      w.travelled += speed * dt;
      const stride = 0.55 + 0.13 * Math.min(speed, 4);
      if (speed > 0.3 && w.travelled >= stride) {
        w.travelled -= stride;
        w.left = !w.left;
        const side = w.left ? 1 : -1;
        this.splashAt(x + Math.cos(h) * 0.09 * side, z - Math.sin(h) * 0.09 * side, h, speed);
      }
      return;
    }
    if (w.wet <= 0) return;
    w.wet -= dt;
    w.travelled += speed * dt;
    const step = 0.55 + 0.13 * Math.min(speed, 4); // longer strides when running
    if (w.travelled < step) return;
    w.travelled -= step;
    w.left = !w.left;
    const side = w.left ? 1 : -1;
    // Under the foot that just came down, a hand's width either side of the line.
    const ox = Math.cos(h) * 0.09 * side, oz = -Math.sin(h) * 0.09 * side;
    if (this.prints.length >= MAX) this.prints.shift();
    this.prints.push({ x: x + ox, z: z + oz, h: h + (Math.random() - 0.5) * 0.12, left: w.left, age: 0, y: this.ground(x + ox, z + oz) + 0.004 });
  }

  update(dt: number): void {
    this.frame++;
    for (const [k, w] of this.walkers) if (this.frame - w.seen > 120) this.walkers.delete(k);
    let n = 0;
    for (const p of this.prints) {
      p.age += dt;
      if (p.age >= WET.print) continue;
      // Wettest first, the last stretch drying away.
      const t = p.age / WET.print;
      this.fade.setX(n, 0.8 * (t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45));
      this.q.setFromAxisAngle(this.up, p.h);
      this.s.set(p.left ? 1 : -1, 1, 1);
      this.mesh.setMatrixAt(n, this.m.compose(this.p.set(p.x, p.y, p.z), this.q, this.s));
      n++;
    }
    this.prints = this.prints.filter((p) => p.age < WET.print);
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.fade.needsUpdate = true;

    // Droplets fly, fall and are gone when they meet the surface again.
    const pos = this.dropPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    let d = 0;
    for (const q of this.drops) {
      q.life += dt;
      q.vy -= 9.8 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.y <= 0.01 && q.vy < 0) q.life = 9;
      if (q.life > 1.2) continue;
      pos.setXYZ(d++, q.x, q.y, q.z);
    }
    this.drops = this.drops.filter((q) => q.life <= 1.2);
    pos.needsUpdate = true;
    this.dropPoints.geometry.setDrawRange(0, d);
    // Ripples spread out and fade within a second.
    let r = 0;
    for (const g of this.rings) {
      g.age += dt;
      if (g.age >= 0.9) continue;
      const t = g.age / 0.9;
      const s = g.size * (0.25 + 0.75 * Math.sqrt(t));
      this.ringFade.setX(r, 0.7 * (1 - t));
      this.q.identity();
      this.s.set(s, 1, s);
      this.ringMesh.setMatrixAt(r++, this.m.compose(this.p.set(g.x, 0.02, g.z), this.q, this.s));
    }
    this.rings = this.rings.filter((g) => g.age < 0.9);
    this.ringMesh.count = r;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    this.ringFade.needsUpdate = true;
  }

  clear(): void {
    this.prints = [];
    this.drops = [];
    this.rings = [];
    this.ringMesh.count = 0;
    this.dropPoints.geometry.setDrawRange(0, 0);
    this.walkers.clear();
    this.mesh.count = 0;
  }

  dispose(): void {
    for (const o of [this.dropPoints, this.ringMesh]) {
      o.geometry.dispose();
      const m = o.material as THREE.PointsMaterial | THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.dispose();
    }
    this.mesh.geometry.dispose();
    const m = this.mesh.material as THREE.MeshBasicMaterial;
    m.map?.dispose();
    m.dispose();
  }
}

/** A soft round droplet. */
function dotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.8)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/** A thin ripple ring, brighter on its leading edge. */
function ringTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 34, 64, 64, 62);
  r.addColorStop(0, 'rgba(255,255,255,0)');
  r.addColorStop(0.7, 'rgba(255,255,255,0.25)');
  r.addColorStop(0.88, 'rgba(255,255,255,0.95)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** A shoe sole: ball and toes in front, a waist, a round heel. White with alpha. */
function soleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(34, 46, 23, 38, 0.08, 0, Math.PI * 2); // ball of the foot
  g.fill();
  g.beginPath();
  g.ellipse(31, 122, 17, 27, 0, 0, Math.PI * 2); // heel
  g.fill();
  g.beginPath();
  g.moveTo(14, 70);
  g.quadraticCurveTo(22, 96, 17, 112);
  g.lineTo(44, 112);
  g.quadraticCurveTo(46, 92, 54, 70);
  g.fill();
  // Tread: drier lines across the sole.
  g.globalCompositeOperation = 'destination-out';
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 3;
  for (let y = 14; y < 150; y += 9) {
    g.beginPath();
    g.moveTo(6, y);
    g.lineTo(58, y - 4);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

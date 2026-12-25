// A jointed character in one skinned draw call. Feet are placed by inverse
// kinematics from the distance actually walked, so they never slide.

import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../game/utils';
import { decal, REAR, type DecalKey } from './Brands';
import { MeshBatch, rgb, shade, type RGB } from './MeshBatch';

export interface HumanLook {
  skin: number;
  top: number;
  bottom: number;
  shoes: number;
  hair: number;
  head: 'hair' | 'long' | 'hijab' | 'cap' | 'helmet';
  headColor: number;
  sleeves: 'short' | 'long';
  skirt?: boolean;
  vest?: boolean;
  bag?: boolean;
  badge?: DecalKey; // lettering across the back
  scale: number;
}

export type HumanPose = 'stand' | 'direct' | 'stop' | 'interact' | 'ride';

const SKIN = [0xc68a5e, 0xb5794f, 0xd29a6e, 0x9c6541, 0xc08058];
const TOPS = [0xf0eee6, 0x2f4d73, 0x8a2f35, 0x3f6b4f, 0xd6a53a, 0x6a6f78, 0x2a2c30, 0x9c5d7c, 0x4f8fa8, 0x5e2430, 0x7d8f4e];
const BOTTOMS = [0x2c3442, 0x3b3f45, 0x5b5142, 0x23262b, 0x6d6a5c, 0x40506b];

// Clothing seen every weekday: white shirt, civil-service khaki, batik browns,
// school white-and-grey, minimarket blue. [top, bottom, long sleeves]
const OUTFITS: Array<[number, number, boolean]> = [
  [0xf2f1ec, 0x23262e, true], [0xa58c5f, 0x8b744c, true], [0x4a2618, 0x1f2024, true], [0x5b1f1c, 0x23262b, false],
  [0xf4f4f1, 0x8d9299, false], [0x0055a5, 0x1d2027, false], [0x9fc0dc, 0x2a3142, true],
];

/** App-based motorcycle taxi rider in the familiar green jacket. */
export function ojekLook(rnd: () => number): HumanLook {
  const grob = rnd() < 0.5;
  const green = grob ? 0x00a84a : 0x008a12;
  return { ...randomLook(rnd, true), top: green, bottom: 0x23262b, shoes: 0x17181a, sleeves: 'long', skirt: false, bag: false, headColor: green, badge: grob ? 'grob' : 'gojik' };
}

export function randomLook(rnd: () => number, rider = false): HumanLook {
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const f = rnd() < 0.48;
  const head = rider ? 'helmet' : f ? (rnd() < 0.62 ? 'hijab' : 'long') : rnd() < 0.2 ? 'cap' : 'hair';
  const fit = rnd() < 0.42 ? pick(OUTFITS) : null;
  return {
    skin: pick(SKIN), top: fit?.[0] ?? pick(TOPS), bottom: fit?.[1] ?? pick(BOTTOMS), shoes: pick([0x23262b, 0x6b4a30, 0xd8d6d0, 0x4a4f57]),
    hair: pick([0x17130f, 0x221a14, 0x2b221b]), head, headColor: pick(rider ? [0x23262b, 0xc23a34, 0xf0eee6, 0x2f6fa8] : TOPS),
    sleeves: head === 'hijab' || (fit ? fit[2] : rnd() < 0.3) ? 'long' : 'short', skirt: f && rnd() < 0.35, bag: rnd() < 0.3, scale: (f ? 0.93 : 1) * (0.96 + rnd() * 0.08),
  };
}

export const ATTENDANT: HumanLook = {
  skin: 0xb5794f, top: 0x2b3646, bottom: 0x23272e, shoes: 0x17181a, hair: 0x17130f, head: 'cap', headColor: 0xe8691c, sleeves: 'short', vest: true, scale: 1.02,
};

const HIP = 0.9;
const THIGH = 0.42;
const SHIN = 0.41;
const ANKLE = 0.08;
const HIP_X = 0.095;
const SHOULDER: [number, number] = [0.205, 1.4];

type BoneName = 'hips' | 'chest' | 'head' | 'armL' | 'foreL' | 'armR' | 'foreR' | 'legL' | 'shinL' | 'footL' | 'legR' | 'shinR' | 'footR';
const ORDER: BoneName[] = ['hips', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const REST: Record<BoneName, { parent: BoneName | null; at: [number, number, number] }> = {
  hips: { parent: null, at: [0, HIP, 0] },
  chest: { parent: 'hips', at: [0, 1.04, 0] },
  head: { parent: 'chest', at: [0, 1.47, 0] },
  armL: { parent: 'chest', at: [SHOULDER[0], SHOULDER[1], 0] },
  foreL: { parent: 'armL', at: [SHOULDER[0] + 0.02, 1.13, 0] },
  armR: { parent: 'chest', at: [-SHOULDER[0], SHOULDER[1], 0] },
  foreR: { parent: 'armR', at: [-SHOULDER[0] - 0.02, 1.13, 0] },
  legL: { parent: 'hips', at: [HIP_X, HIP, 0] },
  shinL: { parent: 'legL', at: [HIP_X, HIP - THIGH, 0] },
  footL: { parent: 'shinL', at: [HIP_X, ANKLE, 0] },
  legR: { parent: 'hips', at: [-HIP_X, HIP, 0] },
  shinR: { parent: 'legR', at: [-HIP_X, HIP - THIGH, 0] },
  footR: { parent: 'shinR', at: [-HIP_X, ANKLE, 0] },
};

/** Loft of elliptical rings stacked in y: [y, rx, rz, z offset, colour?]. */
function body(b: MeshBatch, rings: Array<[number, number, number, number, RGB?]>, col: RGB, x = 0, seg = 14): void {
  b.loft(
    rings.map(([y, rx, rz, z]) => Array.from({ length: seg }, (_, i) => {
      const t = (i / seg) * Math.PI * 2;
      return [x + Math.cos(t) * rx, y, z - Math.sin(t) * rz] as [number, number, number];
    })),
    (r) => rings[r][4] ?? col,
  );
}

function buildGeometry(l: HumanLook): THREE.BufferGeometry {
  const parts = new Map<BoneName, MeshBatch>();
  const on = (n: BoneName) => {
    let b = parts.get(n);
    if (!b) parts.set(n, (b = new MeshBatch()));
    return b;
  };
  const skin = rgb(l.skin);
  const top = rgb(l.top);
  const pants = rgb(l.bottom);
  const shoes = rgb(l.shoes);
  const orange = rgb(0xf26a16);
  const silver = rgb(0xdfe4e6);

  // Pelvis, torso.
  body(on('hips'), [[0.8, 0.02, 0.02, 0], [0.81, 0.13, 0.1, 0], [0.9, 0.165, 0.118, -0.005], [1.02, 0.15, 0.105, 0], [1.08, 0.12, 0.08, 0]], pants);
  body(on('hips'), [[1.0, 0.156, 0.112, 0], [1.035, 0.156, 0.112, 0]], rgb(0x1c1714)); // belt
  body(on('chest'), [
    [0.97, 0.162, 0.118, 0], [1.08, 0.158, 0.114, 0.004], [1.22, 0.178, 0.124, 0.008], [1.33, 0.19, 0.12, 0.004], [1.405, 0.172, 0.1, -0.004], [1.45, 0.09, 0.07, -0.006], [1.47, 0.052, 0.055, 0],
  ], top);
  if (l.vest) {
    const v = on('chest');
    body(v, [
      [0.985, 0.176, 0.131, 0, orange], [1.075, 0.171, 0.128, 0.004, orange], [1.076, 0.173, 0.13, 0.004, silver], [1.125, 0.176, 0.131, 0.005, silver], [1.126, 0.174, 0.129, 0.005, orange],
      [1.22, 0.189, 0.136, 0.008, orange], [1.33, 0.196, 0.131, 0.004, orange], [1.412, 0.178, 0.11, -0.004, orange], [1.44, 0.12, 0.09, -0.006, orange],
    ], orange);
    for (const x of [-0.1, 0.1]) v.box(x, 1.26, 0.137, 0.035, 0.27, 0.012, silver);
    v.box(0, 1.2, 0.137, 0.012, 0.4, 0.012, rgb(0x2b2b2b));
    // Whistle on a cord.
    v.box(0.03, 1.2, 0.152, 0.03, 0.045, 0.02, rgb(0xd9b13a));
  }
  // Neck and head.
  const h = on('head');
  h.tube([0, 1.42, 0], [0, 1.53, 0.008], 0.05, 0.048, 10, skin);
  h.ball(0, 1.615, 0.012, 0.079, 0.108, 0.094, skin, 16, 12);
  h.ball(0, 1.555, 0.045, 0.05, 0.05, 0.05, skin, 10, 7);
  h.ball(0, 1.605, 0.108, 0.013, 0.022, 0.016, shade(skin, 0.94), 7, 5);
  for (const s of [-1, 1]) {
    h.ball(s * 0.03, 1.632, 0.092, 0.013, 0.009, 0.008, rgb(0xeeeae2), 7, 5);
    h.ball(s * 0.03, 1.632, 0.0985, 0.006, 0.007, 0.004, rgb(0x17100c), 6, 4);
    h.box(s * 0.031, 1.652, 0.098, 0.03, 0.006, 0.008, rgb(l.hair));
    if (l.head !== 'hijab' && l.head !== 'helmet') h.ball(s * 0.08, 1.61, 0.0, 0.012, 0.024, 0.016, skin, 6, 5);
  }
  h.box(0, 1.568, 0.092, 0.034, 0.007, 0.008, shade(skin, 0.62));
  const hair = rgb(l.hair);
  const hc = rgb(l.headColor);
  if (l.head === 'hair' || l.head === 'cap' || l.head === 'long') {
    h.ball(0, 1.638, -0.008, 0.087, 0.105, 0.098, hair, 16, 7, 0, 1.35);
    h.ball(0, 1.615, -0.03, 0.083, 0.095, 0.078, hair, 12, 8);
  }
  if (l.head === 'long') h.ball(0, 1.53, -0.05, 0.085, 0.15, 0.06, hair, 12, 8);
  if (l.head === 'cap') {
    h.ball(0, 1.655, 0, 0.096, 0.09, 0.106, hc, 16, 6, 0, Math.PI / 2);
    body(h, [[1.652, 0.097, 0.107, 0], [1.668, 0.097, 0.107, 0]], shade(hc, 0.75));
    h.box(0, 1.662, 0.135, 0.13, 0.012, 0.09, shade(hc, 0.8), 0, { bottom: true });
  }
  if (l.head === 'helmet') {
    h.ball(0, 1.64, -0.005, 0.128, 0.135, 0.14, hc, 18, 9, 0, 1.75);
    h.ball(0, 1.6, -0.03, 0.124, 0.115, 0.115, hc, 14, 9);
    h.box(0, 1.64, 0.128, 0.17, 0.075, 0.012, rgb(0x22303a));
  }
  if (l.head === 'hijab') {
    h.ball(0, 1.625, -0.012, 0.098, 0.122, 0.104, hc, 16, 9, 0, 1.45);
    h.ball(0, 1.59, -0.03, 0.095, 0.12, 0.09, hc, 14, 9);
    body(h, [[1.33, 0.15, 0.142, 0.005], [1.42, 0.125, 0.125, 0.004], [1.5, 0.075, 0.085, 0.006], [1.53, 0.06, 0.07, 0.01]], shade(hc, 0.96));
  }
  if (l.bag) {
    const b = on('chest');
    b.box(-0.02, 1.2, -0.17, 0.25, 0.34, 0.12, shade(hc, 0.7), 0, { bottom: true });
    for (const x of [-0.1, 0.1]) b.box(x, 1.3, 0.122, 0.03, 0.26, 0.015, shade(hc, 0.55));
  }
  // Limbs.
  for (const [s, L] of [[1, 'L'], [-1, 'R']] as const) {
    const x = s * SHOULDER[0];
    const arm = on(`arm${L}` as BoneName);
    const sleeve = l.sleeves === 'long' ? top : skin;
    arm.ball(x, 1.395, 0, 0.06, 0.058, 0.058, top, 12, 8);
    arm.tube([x, 1.4, 0], [x + s * 0.012, 1.25, 0], 0.056, 0.053, 11, top);
    arm.tube([x + s * 0.012, 1.26, 0], [x + s * 0.02, 1.13, 0], l.sleeves === 'long' ? 0.049 : 0.041, 0.039, 10, sleeve);
    const fore = on(`fore${L}` as BoneName);
    fore.ball(x + s * 0.02, 1.13, 0, 0.0395, 0.0395, 0.0395, sleeve, 9, 7);
    fore.tube([x + s * 0.02, 1.13, 0], [x + s * 0.02, 0.9, 0.005], 0.0385, 0.028, 10, sleeve);
    fore.ball(x + s * 0.02, 0.855, 0.008, 0.021, 0.05, 0.034, skin, 9, 7);
    fore.ball(x + s * 0.012, 0.855, 0.042, 0.01, 0.03, 0.012, skin, 6, 5);

    const hx = s * HIP_X;
    const leg = on(`leg${L}` as BoneName);
    leg.ball(hx, HIP, 0, 0.086, 0.08, 0.092, pants, 12, 8);
    leg.tube([hx, HIP, 0], [hx, HIP - THIGH, 0.004], 0.086, 0.058, 12, pants);
    const shin = on(`shin${L}` as BoneName);
    shin.ball(hx, HIP - THIGH, 0.004, 0.0585, 0.0585, 0.0585, pants, 10, 7);
    shin.tube([hx, HIP - THIGH, 0.004], [hx, 0.1, 0], 0.057, 0.05, 12, pants, true);
    if (l.skirt) {
      body(leg, [[0.44, 0.115, 0.13, 0], [0.7, 0.108, 0.125, 0], [0.95, 0.1, 0.1, 0]], pants, hx * 0.7);
      body(shin, [[0.1, 0.12, 0.13, 0], [0.3, 0.115, 0.13, 0], [0.5, 0.108, 0.12, 0]], pants, hx * 0.75);
    }
    const foot = on(`foot${L}` as BoneName);
    foot.tube([hx, 0.05, -0.015], [hx, 0.12, 0], 0.045, 0.042, 9, shoes);
    foot.ball(hx, 0.042, 0.055, 0.045, 0.045, 0.115, shoes, 12, 7);
    foot.box(hx, 0.012, 0.045, 0.082, 0.024, 0.22, shade(shoes, 0.45));
  }

  // Merge into one geometry, each part rigidly bound to its bone.
  const pos: number[] = [], nor: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  for (const [name, b] of parts) {
    const g = b.build();
    const base = pos.length / 3;
    pos.push(...(g.attributes.position.array as Float32Array));
    nor.push(...(g.attributes.normal.array as Float32Array));
    col.push(...(g.attributes.color.array as Float32Array));
    const bone = ORDER.indexOf(name);
    for (let i = 0; i < g.attributes.position.count; i++) {
      si.push(bone, 0, 0, 0);
      sw.push(1, 0, 0, 0);
    }
    for (const i of Array.from(g.index!.array)) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}

interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number; // positive with the heel up
  slack: number; // how far this leg is from limiting the hips; 0 while planted
}
const tmp = new THREE.Vector3();
const inv = new THREE.Quaternion();

export class Human {
  readonly group = new THREE.Group();
  pose: HumanPose = 'stand';
  private bones = {} as Record<BoneName, THREE.Bone>;
  private mesh: THREE.SkinnedMesh;
  private badge: THREE.Mesh | null = null;
  private phase = Math.random();
  private clock = Math.random() * 10;
  private gait = 0; // 0 standing .. 1 moving
  private shuffle = 0; // stepping on the spot while turning
  private pace = 0;
  private hipY = HIP;
  private gaze = 0;
  private lastYaw = 0;
  private yawRate = 0;
  private feet: [Foot, Foot] = [{ x: 0, y: 0, z: 0, pitch: 0, slack: 0 }, { x: 0, y: 0, z: 0, pitch: 0, slack: 0 }];
  private arms = { L: [0, 0, 0, 0], R: [0, 0, 0, 0] };
  /** Small lasting differences, so no two people walk in step. */
  private manner = {
    seed: Math.random() * 9, stride: 0.95 + Math.random() * 0.1, sway: 0.8 + Math.random() * 0.5,
    arms: 0.75 + Math.random() * 0.5, tempo: 0.8 + Math.random() * 0.4, posture: (Math.random() - 0.4) * 0.035,
  };
  private poseW: Record<HumanPose, number> = { stand: 1, direct: 0, stop: 0, interact: 0, ride: 0 };

  constructor(readonly look: HumanLook, material: THREE.Material, lettering?: THREE.Material) {
    const list = ORDER.map((n) => {
      const b = new THREE.Bone();
      const r = REST[n];
      const p = r.parent ? REST[r.parent].at : [0, 0, 0];
      b.position.set(r.at[0] - p[0], r.at[1] - p[1], r.at[2] - p[2]);
      if (r.parent) this.bones[r.parent].add(b);
      this.bones[n] = b;
      return b;
    });
    this.mesh = new THREE.SkinnedMesh(buildGeometry(look), material);
    this.mesh.add(this.bones.hips);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(list));
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    if (look.badge && lettering) {
      const b = new MeshBatch();
      decal(b, look.badge, [0, 1.27 - REST.chest.at[1], -0.13], REAR, 0.3, 0.1);
      this.badge = new THREE.Mesh(b.build(), lettering);
      this.bones.chest.add(this.badge);
    }
    this.group.scale.setScalar(look.scale);
    this.group.add(this.mesh);
  }

  get chest(): THREE.Object3D {
    return this.bones.chest;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.badge?.geometry.dispose();
    this.mesh.skeleton.dispose();
  }

  /**
   * `speed` is ground speed in m/s. Phase advances with the distance actually
   * covered, and a planted foot moves back at exactly that speed, so it stays put.
   */
  update(dt: number, speed: number, turn = 0): void {
    const B = this.bones;
    const m = this.manner;
    this.clock += dt;
    for (const k of Object.keys(this.poseW) as HumanPose[]) this.poseW[k] = damp(this.poseW[k], k === this.pose ? 1 : 0, 8, dt);
    const w = this.poseW;
    if (this.pose === 'ride') return this.ride();

    // Turning is read off the body itself, so every kind of person leans and steps.
    const yaw = this.group.rotation.y;
    const dy = Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw));
    this.lastYaw = yaw;
    this.yawRate = damp(this.yawRate, dt > 0 ? clamp(dy / dt, -5, 5) : 0, 9, dt);

    const raw = speed / this.look.scale;
    this.pace = damp(this.pace, raw, 9, dt);
    const v = this.pace;
    const run = smoothstep((v - 2.5) / 1.9);
    if (this.gait < 0.04 && raw > 0.12) this.phase = Math.random() < 0.5 ? 0.6 : 0.1; // set off with one foot, not mid-stride
    this.gait = damp(this.gait, raw > 0.12 ? smoothstep(raw / 0.55) : 0, raw > 0.12 ? 9 : 5, dt);
    this.shuffle = damp(this.shuffle, raw < 0.3 ? smoothstep((Math.abs(this.yawRate) - 0.25) / 1.2) : 0, 7, dt);
    const g = this.gait;
    const step = Math.max(g, this.shuffle * 0.75); // feet lift for a turn on the spot, too
    const cycle = 1.08 * m.stride * Math.pow(Math.max(v, 0.35), 0.55);
    const duty = lerp(lerp(0.63, 0.57, clamp(v / 2.4, 0, 1)), 0.34, run);
    // Once stopped, the last step is completed instead of the feet sliding home.
    this.phase = (this.phase + Math.max((raw * dt) / cycle, raw < 0.3 ? step * dt * 0.95 : 0)) % 1;
    const stride = duty * cycle * g;

    // --- Feet: roll over the heel, lie flat, peel off the toes, swing ------
    const tau = Math.PI * 2;
    const toeOff = lerp(0.3 + 0.26 * clamp(v / 1.6, 0, 1), 1.0, run) * step;
    const strike = lerp(0.3, 0.06, run) * g;
    const feet = this.feet;
    for (const [i, off, s] of [[0, 0, 1], [1, 0.5, -1]] as const) {
      const p = (this.phase + off) % 1;
      const f = feet[i];
      let z: number;
      let lift = 0;
      if (p < duty) {
        const t = p / duty;
        z = stride * (0.5 - t);
        f.pitch = t < 0.2 ? -strike * (1 - smoothstep(t / 0.2)) : toeOff * smoothstep((t - 0.5) / 0.5) ** 1.3;
        f.slack = 0;
      } else {
        // Leaves and meets the ground at ground speed: no jolt at either end.
        const t = (p - duty) / (1 - duty);
        const slope = (-stride * (1 - duty)) / duty;
        const t2 = t * t, t3 = t2 * t;
        z = stride * (-0.5 * (2 * t3 - 3 * t2 + 1) + 0.5 * (3 * t2 - 2 * t3)) + slope * (2 * t3 - 3 * t2 + t);
        const bump = Math.sin(Math.PI * Math.pow(t, 0.8)) ** 2;
        lift = bump * lerp(0.035 + 0.012 * v, 0.24, run) * step;
        f.pitch = t < 0.75 ? lerp(toeOff, -strike * 0.7, smoothstep(t / 0.75)) : lerp(-strike * 0.7, -strike, smoothstep((t - 0.75) / 0.25));
        f.slack = 0.16 * t * (1 - t);
      }
      // Ankle carried around the ball of the foot (heel up) or the heel (toes up).
      const arm = lerp(0.05, -0.115, smoothstep(f.pitch / 0.16 + 0.5));
      const c = Math.cos(f.pitch), q = Math.sin(f.pitch);
      f.z = z - arm + arm * c + ANKLE * q;
      f.y = ANKLE * c - arm * q + lift;
      f.x = s * lerp(HIP_X + 0.012, lerp(0.07, 0.035, run), g);
    }

    // --- Pelvis -----------------------------------------------------------
    const ph = this.phase * tau;
    const mid = (duty / 2) * tau; // left foot at mid-stance
    const idle = 1 - g;
    const shift = Math.sin(this.clock * 0.42 * m.tempo + m.seed) * idle; // resting weight moves leg to leg
    const breath = Math.sin(this.clock * 1.6 + m.seed);
    const side = Math.cos(ph - mid); // +1 over the left foot
    const px = side * lerp(0.021, 0.008, run) * g * m.sway + smoothstep(Math.abs(shift)) * Math.sign(shift) * 0.026;
    // As high as the supporting legs allow: the body vaults over each foot.
    const reach = (THIGH + SHIN) * lerp(0.984, 0.97, run);
    let top = HIP - 0.012;
    for (const f of feet) {
      const need = f.y + Math.sqrt(Math.max(0.2, reach * reach - f.z * f.z - (f.x - px * 0.5) ** 2));
      const h = need + f.slack;
      const k = 0.025; // smooth minimum: no corner where the weight changes feet
      const e = clamp(0.5 + (0.5 * (h - top)) / k, 0, 1);
      top = lerp(h, top, e) - k * e * (1 - e);
    }
    const spring = 0.835 - Math.cos(2 * (ph - mid)) * 0.032; // running: deepest at mid-stance
    this.hipY = damp(this.hipY, lerp(top, Math.min(top + 0.05, spring), run), 26, dt);
    const lean = lerp(0.015 + 0.022 * v * g, 0.17, run) + m.posture;
    const twist = -Math.cos(ph) * lerp(0.085, 0.13, run) * g; // hip of the leading leg comes forward
    const list = -side * lerp(0.05, 0.03, run) * g * m.sway - shift * 0.035;
    const bank = clamp(-this.yawRate * v * 0.035, -0.16, 0.16);
    B.hips.position.set(px, this.hipY, 0);
    B.hips.rotation.set(lean * 0.55, twist, list + bank * 0.6);

    this.leg('L', 1, feet[0]);
    this.leg('R', -1, feet[1]);

    // --- Upper body: shoulders answer the hips, the head stays level -------
    const amp = lerp((0.13 + 0.17 * Math.min(v, 2)) * m.arms, 0.72, run) * g;
    const yawChest = -twist * 1.75;
    B.chest.rotation.set(lean * 0.45 + breath * 0.007 - Math.cos(2 * (ph - mid)) * 0.012 * g, yawChest, -list * 1.15 + bank * 0.4);
    const ahead = clamp(this.yawRate * 0.22 + turn * 0.6, -0.65, 0.65);
    this.gaze = damp(this.gaze, ahead + (Math.sin(this.clock * 0.37 + m.seed) * 0.16 + Math.sin(this.clock * 0.9 + m.seed * 2) * 0.05) * lerp(1, 0.35, g), 6, dt);
    B.head.rotation.set(-lean * 0.85 + Math.cos(2 * (ph - mid)) * 0.01 * g, this.gaze - (twist + yawChest) * 0.8, list * 0.1 - bank * 0.6);

    const arm = this.arms;
    for (const [s, key, k] of [[1, 'L', 0], [-1, 'R', Math.PI]] as const) {
      const a = Math.cos(ph + k - 0.12); // +1 with the same-side foot forward: arm back
      const late = Math.cos(ph + k - 0.55); // forearm trails the upper arm
      const o = arm[key];
      o[0] = a * amp - lerp(0.05, 0.1, run) * g + 0.03;
      o[1] = 0;
      o[2] = s * (0.085 + 0.02 * m.arms - 0.02 * g) - list * 0.4;
      o[3] = -(0.17 + lerp(0.13, 1.25, run) * g) + (late - 1) * 0.5 * lerp(0.26, 0.4, run) * g;
    }
    const wave = Math.sin(this.clock * 6.2);
    const mixTo = (a: number[], b: number[], k: number) => a.forEach((_, i) => (a[i] = lerp(a[i], b[i], k)));
    // Beckoning: right arm raised and waving in, left arm pointing to the bay.
    mixTo(arm.R, [-2.1, 0, -0.32, -0.75 - wave * 0.5], w.direct);
    mixTo(arm.L, [-1.35, 0, 0.75, -0.08], w.direct);
    mixTo(arm.R, [-1.5, 0, 0.05, -0.12], w.stop);
    mixTo(arm.L, [-1.5, 0, -0.05, -0.12], w.stop);
    mixTo(arm.R, [-0.85, 0, 0.05, -0.75], w.interact);
    mixTo(arm.L, [-0.45, 0, 0, -0.9], w.interact);
    for (const s of ['L', 'R'] as const) {
      B[`arm${s}`].rotation.set(arm[s][0], arm[s][1], arm[s][2]);
      B[`fore${s}`].rotation.set(arm[s][3], 0, 0);
    }
  }

  /** Two-bone IK from the tilted pelvis to an ankle target in body space. */
  private leg(s: 'L' | 'R', side: number, f: Foot): void {
    const B = this.bones;
    const hips = B.hips;
    const d = tmp.set(side * HIP_X, 0, 0).applyEuler(hips.rotation).add(hips.position);
    d.set(f.x - d.x, f.y - d.y, f.z - d.z).applyQuaternion(inv.setFromEuler(hips.rotation).invert());
    // Ease into full extension; a hard stop would make the knee snap straight.
    const max = THIGH + SHIN - 0.0025;
    const k = 0.018;
    const raw = Math.max(0.3, d.length());
    const e = clamp(0.5 + (0.5 * (max - raw)) / k, 0, 1);
    const l = Math.min(max, lerp(max, raw, e) - k * e * (1 - e));
    const a = Math.acos(clamp((THIGH * THIGH + l * l - SHIN * SHIN) / (2 * THIGH * l), -1, 1));
    const knee = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - l * l) / (2 * THIGH * SHIN), -1, 1));
    const splay = Math.asin(clamp(d.x / (l * Math.cos(a)), -0.6, 0.6));
    const hip = Math.atan2(-d.z, -d.y) - Math.atan2(Math.sin(a), Math.cos(splay) * Math.cos(a));
    B[`leg${s}`].rotation.set(hip, 0, splay);
    B[`shin${s}`].rotation.x = knee;
    B[`foot${s}`].rotation.set(f.pitch - (hips.rotation.x + hip + knee), side * 0.11 - hips.rotation.y * 0.8, -splay - hips.rotation.z);
  }

  private ride(): void {
    const B = this.bones;
    B.hips.position.set(0, 0.86, -0.12);
    B.hips.rotation.set(0.1, 0, 0);
    B.chest.rotation.set(0.1, 0, 0);
    B.head.rotation.set(-0.16, 0, 0);
    for (const [s, x] of [['L', 1], ['R', -1]] as const) {
      B[`leg${s}`].rotation.set(-1.42, x * 0.12, x * 0.1);
      B[`shin${s}`].rotation.x = 1.36;
      B[`foot${s}`].rotation.x = -0.05;
      B[`arm${s}`].rotation.set(-0.95, 0, x * 0.13);
      B[`fore${s}`].rotation.set(-0.3, 0, 0);
    }
  }
}

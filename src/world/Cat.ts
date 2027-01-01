// The stray cats of the alleys (game/StrayCats): one small skinned mesh each, with a handful
// of bones for sitting, lying down, washing, walking and running.

import * as THREE from 'three';
import type { Cat, CatMood, COATS } from '../game/StrayCats';
import { MeshBatch, mix, rgb, type RGB, type V3 } from './MeshBatch';

type Bone = 'hips' | 'chest' | 'head' | 'fl' | 'fr' | 'bl' | 'br' | 'tail' | 'tip';
const BONES: Bone[] = ['hips', 'chest', 'head', 'fl', 'fr', 'bl', 'br', 'tail', 'tip'];
/** Joints, standing, in metres: the cat faces +z. */
const AT: Record<Bone, V3> = {
  hips: [0, 0.2, -0.13], chest: [0, 0.205, 0.02], head: [0, 0.265, 0.17],
  fl: [0.036, 0.19, 0.105], fr: [-0.036, 0.19, 0.105], bl: [0.04, 0.19, -0.13], br: [-0.04, 0.19, -0.13],
  tail: [0, 0.225, -0.185], tip: [0, 0.255, -0.32],
};
const PARENT: Record<Bone, Bone | null> = { hips: null, chest: 'hips', head: 'chest', fl: 'chest', fr: 'chest', bl: 'hips', br: 'hips', tail: 'hips', tip: 'tail' };

const WHITE = rgb(0xe9e4da), DARK = rgb(0x1b1a1b), EYE = rgb(0xb7b347), NOSE = rgb(0xb06f66);
/** Fur at a spot: along the body (-1 rump .. 1 head), round it (-1 belly .. 1 back). */
const FUR: Record<(typeof COATS)[number], (along: number, up: number, side: number) => RGB> = {
  orange: (a, u) => (u < -0.45 ? mix(rgb(0xc9793a), WHITE, 0.6) : Math.sin(a * 21) > 0.25 && u > -0.2 ? rgb(0x9c4f1d) : rgb(0xc9793a)),
  black: (_a, u) => (u < -0.8 ? rgb(0x2b2829) : DARK),
  grey: (a, u) => (u < -0.5 ? rgb(0x9a958b) : Math.sin(a * 23) > 0.2 ? rgb(0x3c3935) : rgb(0x77726a)),
  calico: (a, u, s) => (u < -0.2 ? WHITE : Math.sin(a * 4.2 + s * 2.1) > 0.35 ? rgb(0xbf6f33) : Math.sin(a * 5.1 - s * 1.7 + 2) > 0.3 ? DARK : WHITE),
  white: (a) => (a < -0.9 ? rgb(0xc3b7a4) : WHITE),
  cow: (a, u, s) => (u > -0.1 && Math.sin(a * 3.4 + s * 1.3 + 0.7) > 0 ? DARK : WHITE),
};

const shapes = new Map<string, THREE.BufferGeometry>();
function shape(coat: (typeof COATS)[number]): THREE.BufferGeometry {
  const had = shapes.get(coat);
  if (had) return had;
  const b = new MeshBatch(), fur = FUR[coat], bone: number[] = [], with2: Array<[number, number]> = []; // the bone of each corner, another one, and its share
  const part = (k: Bone, build: () => void) => { const from = b.vertexCount; build(); for (let i = from; i < b.vertexCount; i++) { bone.push(BONES.indexOf(k)); with2.push([BONES.indexOf(k), 0]); } };
  const ring = (y: number, z: number, rx: number, ry: number, n = 12): V3[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * rx, y + Math.cos(a) * ry, z]; });
  const up = (i: number, n = 12) => Math.cos((i / n) * Math.PI * 2), side = (i: number, n = 12) => Math.sin((i / n) * Math.PI * 2);
  // Trunk and neck in one skin, rump to head: between hips and chest it bends softly.
  const trunk: Array<[number, number, number, number]> = [[0.215, -0.205, 0.008, 0.01], [0.212, -0.195, 0.035, 0.04], [0.205, -0.16, 0.053, 0.06], [0.2, -0.1, 0.056, 0.064], [0.195, -0.03, 0.054, 0.062], [0.196, 0.04, 0.05, 0.06], [0.205, 0.1, 0.045, 0.056], [0.225, 0.14, 0.036, 0.044], [0.25, 0.168, 0.031, 0.036]];
  const from = b.vertexCount;
  b.loft(trunk.map(([y, z, rx, ry]) => ring(y, z, rx, ry)), (r, i) => fur(-1 + (r / 8) * 1.8, up(i), side(i)), true, true);
  for (let i = from; i < b.vertexCount; i++) {
    const r = Math.floor((i - from) / 12), z = trunk[r][1], k = Math.max(0, Math.min(1, (z + 0.11) / 0.13));
    bone.push(r === 8 ? BONES.indexOf('head') : 0);
    with2.push([BONES.indexOf('chest'), r === 8 ? 0 : k]);
  }
  const face = fur(0.9, 0.5, 0), chin = fur(0.9, -0.9, 0);
  part('head', () => {
    b.ball(0, 0.285, 0.195, 0.044, 0.04, 0.044, face, 14, 10);
    b.ball(0, 0.272, 0.232, 0.021, 0.016, 0.018, mix(chin, WHITE, 0.35), 10, 7);
    b.ball(0, 0.279, 0.249, 0.0055, 0.0045, 0.004, NOSE, 7, 5);
    for (const s of [1, -1]) {
      b.ball(s * 0.019, 0.292, 0.233, 0.0085, 0.0088, 0.006, EYE, 9, 7);
      b.ball(s * 0.02, 0.292, 0.2382, 0.0028, 0.0068, 0.0025, DARK, 6, 5);
      b.tube([s * 0.026, 0.305, 0.19], [s * 0.034, 0.352, 0.186], 0.0185, 0.002, 8, fur(0.95, 1, s));
    }
  });
  for (const [k, s, z] of [['fl', 1, 0.105], ['fr', -1, 0.105], ['bl', 1, -0.13], ['br', -1, -0.13]] as const) part(k, () => {
    const x = s * 0.036, hind = z < 0, col = fur(hind ? -0.7 : 0.5, 0, s), sock = coat === 'black' || coat === 'grey' ? col : mix(col, WHITE, 0.8);
    b.ball(x, 0.175, z + (hind ? 0.012 : 0), hind ? 0.03 : 0.023, hind ? 0.055 : 0.044, hind ? 0.045 : 0.03, col, 10, 7);
    b.tube([x, 0.16, z], [x, 0.06, z + (hind ? -0.014 : 0)], hind ? 0.021 : 0.018, 0.012, 8, col);
    b.tube([x, 0.06, z + (hind ? -0.014 : 0)], [x, 0.014, z], 0.012, 0.012, 8, sock);
    b.ball(x, 0.012, z + 0.01, 0.0145, 0.012, 0.022, sock, 8, 5);
  });
  part('tail', () => b.tube([0, 0.222, -0.19], [0, 0.255, -0.32], 0.014, 0.012, 8, fur(-0.85, 1, 0)));
  part('tip', () => { b.tube([0, 0.255, -0.32], [0, 0.31, -0.42], 0.012, 0.008, 8, fur(-0.6, 1, 0)); b.ball(0, 0.31, -0.42, 0.008, 0.009, 0.008, fur(-1, 1, 0), 7, 5); });
  const g = b.build(), n = bone.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const [o, k] = with2[i]; [si[i * 4], si[i * 4 + 1], sw[i * 4], sw[i * 4 + 1]] = [bone[i], o, 1 - k, k]; }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  shapes.set(coat, g);
  return g;
}

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** How each mood holds the body: height of the hips, pitch of the trunk, front and hind legs, head, tail. */
const POSE: Record<CatMood, { y: number; z: number; trunk: number; front: number; hind: number; head: number; tail: number; tip: number }> = {
  sit: { y: 0.068, z: 0.02, trunk: -0.62, front: 0.62, hind: -0.92, head: 0.58, tail: 0.28, tip: -0.1 },
  wash: { y: 0.068, z: 0.02, trunk: -0.56, front: 0.56, hind: -0.96, head: 1.05, tail: 0.28, tip: -0.1 },
  lie: { y: 0.062, z: 0, trunk: -0.03, front: -1.5, hind: -1.5, head: -0.02, tail: 0.16, tip: 0.1 },
  walk: { y: 0.2, z: 0, trunk: 0, front: 0, hind: 0, head: 0, tail: -0.75, tip: -0.35 },
  run: { y: 0.185, z: 0, trunk: 0.05, front: 0, hind: 0, head: -0.1, tail: 0.1, tip: 0.1 },
};

export class CatView {
  readonly mesh: THREE.SkinnedMesh;
  private bones: Record<Bone, THREE.Bone>;
  private now = { ...POSE.sit };
  private phase = 0;
  private paw = 0;
  private clock = Math.random() * 50;

  constructor(readonly cat: Cat) {
    const b = Object.fromEntries(BONES.map((k) => [k, new THREE.Bone()])) as Record<Bone, THREE.Bone>;
    for (const k of BONES) {
      const p = PARENT[k], [x, y, z] = AT[k], [u, v, w] = p ? AT[p] : [0, 0, 0];
      b[k].position.set(x - u, y - v, z - w);
      if (p) b[p].add(b[k]);
    }
    this.bones = b;
    this.mesh = new THREE.SkinnedMesh(shape(cat.coat), material);
    this.mesh.add(b.hips);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(BONES.map((k) => b[k])));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false; // the few there are, close by only
    this.mesh.scale.setScalar(cat.size);
    this.now = { ...POSE[cat.mood] };
  }

  update(dt: number): void {
    const { cat: c, bones: b, now } = this, to = POSE[c.speed > 0.15 && c.mood !== 'run' ? 'walk' : c.mood], run = c.mood === 'run';
    this.clock += dt;
    for (const k of Object.keys(to) as Array<keyof typeof to>) now[k] = damp(now[k], to[k], run ? 14 : 5, dt);
    this.phase += (c.speed * dt) / (run ? 0.75 : 0.34) * Math.PI * 2;
    const go = Math.min(1, c.speed / 0.5), p = this.phase, swing = (run ? 0.95 : 0.42) * go;
    b.hips.position.set(0, now.y + (run ? Math.abs(Math.sin(p / 2)) * 0.05 : 0), AT.hips[2] + now.z);
    b.hips.rotation.x = now.trunk * 0.72 + (run ? Math.sin(p) * 0.16 * go : 0);
    b.chest.rotation.x = now.trunk * 0.28 - (run ? Math.sin(p) * 0.22 * go : 0);
    const still = 1 - go, look = Math.sin(this.clock * 0.31) * Math.sin(this.clock * 0.83) * 0.7 * still, lick = c.mood === 'wash' ? Math.sin(this.clock * 7) * 0.12 * still : 0;
    b.head.rotation.set(now.head + lick, c.mood === 'wash' ? 0.25 * still : look, 0);
    // Walking, the legs go crosswise; running, front and hind together.
    const legs: Array<[Bone, number, number]> = run ? [['fl', now.front, p], ['fr', now.front, p + 0.5], ['bl', now.hind, p + Math.PI], ['br', now.hind, p + Math.PI + 0.5]] : [['fl', now.front, p], ['br', now.hind, p], ['fr', now.front, p + Math.PI], ['bl', now.hind, p + Math.PI]];
    for (const [k, rest, at] of legs) b[k].rotation.x = rest + Math.sin(at) * swing;
    // Washing: one front paw up to the mouth.
    this.paw = damp(this.paw, c.mood === 'wash' ? still : 0, 6, dt);
    b.fl.rotation.x -= (2.2 + lick * 1.5) * this.paw;
    b.fl.scale.y = 1 - 0.36 * this.paw; // bent at the elbow
    b.tail.rotation.set(now.tail, Math.sin(this.clock * 1.3) * 0.28, 0);
    b.tip.rotation.set(now.tip, Math.sin(this.clock * 1.3 - 0.9) * 0.55, 0);
    this.mesh.position.set(c.x, c.y, c.z);
    this.mesh.rotation.y = c.h;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.skeleton.dispose();
  }
}

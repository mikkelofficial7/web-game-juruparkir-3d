// Eating, seen from outside: the course of a meal (sim/Meal.ts) turned into arms, wrists, fingers, head, jaw,
// lips, cheeks and throat, on top of whatever the body does. The food is part of the hand; the arm is worked
// out backwards from where the food has to be, so it meets the lips exactly, whatever the head does.
//
// In the units of the skeleton, seen from the body: x to the left, y up, z ahead.

import * as THREE from 'three';
import { Meal, type Bearing } from '../sim/Meal';
import { type Food, foodOf, type Item } from './Foods';
import type { Human } from './Human';
import { FACE, FINGERS, fingerBone, HANDS, handBone, rollBone, THICK, type Finger, type Side } from './Rig';

type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0): V => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
/** The middle of the elbow, from the joint the skeleton has: that is too high for an arm bent this far. */
const ELBOW = v3(0, -0.052, 0.022);
const DOWN = v3(0, -1, 0), X = v3(1, 0, 0), NONE = new THREE.Quaternion();
const sides = ['L', 'R'] as const;
const out = (s: Side): number => (s === 'L' ? 1 : -1);

/** Turned so that z and y point there, as near as can be. */
function facing(z: V, y: V): THREE.Quaternion {
  const c = z.clone().normalize(), a = y.clone().cross(c).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, c.clone().cross(a), c));
}

/** A finger bends about this; the thumb the other way about it. */
function hinge(s: Side, f: Finger): V {
  const [a, , , t] = HANDS[s].fingers[f];
  return DOWN.clone().cross(v3(t[0] - a[0], 0, t[2] - a[2]).normalize()).normalize().multiplyScalar(f === 'thumb' ? -1 : 1);
}
const HINGE = Object.fromEntries(sides.map((s) => [s, Object.fromEntries(FINGERS.map((f) => [f, hinge(s, f)]))])) as Record<Side, Record<Finger, V>>;
/** Every joint stretched, and closed as far as it goes. */
const OPEN = { thumb: [-1.0, -0.35, -0.2], finger: [-0.95, -0.55, -0.45] }, SHUT = { thumb: [0.55, 0.45, 0.4], finger: [0.45, 0.95, 0.7] };

/** How a thing lies in a hand, and the fingers round it. */
export interface Grip { turn: THREE.Quaternion; at: V; bend: Record<Finger, [number, number, number]> }

const WEB = { R: v3(-0.178, 0.848, 0.018), L: v3(0.172, 0.86, -0.02) }, PINCH = { R: v3(-0.1235, 0.787, 0.0035), L: v3(0.125, 0.795, -0.05) };

/** Points along the middle of a finger bent like this, from just past its knuckle to the tip. */
export function fingerLine(s: Side, f: Finger, bend: readonly number[]): V[] {
  const line = HANDS[s].fingers[f], turn = new THREE.Quaternion(), all: V[] = [];
  let q = v3(...line[0]), sum = 0;
  for (let j = 0; j < 3; j++) {
    const e = v3(...line[j + 1]).sub(v3(...line[j])).applyQuaternion(turn.setFromAxisAngle(HINGE[s][f], (sum += bend[j]))).add(q);
    for (let u = j ? 0.25 : 0.55; u <= 1.01; u += 0.25) all.push(q.clone().lerp(e, u));
    q = e;
  }
  return all;
}

/** How far a spoon is turned in the fingers: level, with the hand and the forearm coming up from below. */
const ROLL = 0.7;

/** Put it in the palm and close the fingers on it, each joint until it touches. `m`: units to a metre; `palm`: the skin there. */
export function gripOf(item: Item, s: Side, m: number, palm: readonly V[]): Grip {
  const o = out(s), n = v3(-o, 0, 0), turn = new THREE.Quaternion(), at = v3();
  if (item.hold === 'pen') {
    const d = PINCH[s].clone().sub(WEB[s]).normalize();
    turn.copy(facing(d, v3(0, 0, 1).applyAxisAngle(d, ROLL)));
    at.copy(PINCH[s]).sub(v3(0, 0.0075, item.at).multiplyScalar(m).applyQuaternion(turn));
  } else if (item.hold === 'palm') {
    turn.copy(facing(v3(0, -1, 0), n));
    at.set(0.16 * o, 0.815, s === 'L' ? -0.06 : -0.025);
  } else {
    // The hands come from outside: the thing lies a little askew in them.
    const b = item.hold === 'clamp' ? 0.42 : 0;
    turn.copy(facing(v3(0, 0, 1), v3(o * Math.sin(b), -Math.cos(b), 0)));
    const z = s === 'L' ? -0.088 : -0.04, thumb = HANDS[s].fingers.thumb[3][2];
    if (item.hold === 'fist') at.set(0.17 * o, 0.806, z + 0.01 - item.at * m);
    else at.set(0.156 * o, 0.806, thumb - 0.002 - (item.half ?? 0.04) * m).add(v3(o * item.at * m, 0, 0).applyQuaternion(turn));
  }
  const back = turn.clone().invert(), p = v3();
  const off = (q: V): number => { p.copy(q).sub(at).applyQuaternion(back).divideScalar(m); return item.sd(p.x, p.y, p.z) * m; };
  // Out of the flesh of the hand, and no further.
  if (item.hold !== 'pen') for (let i = 0; i < 90 && palm.some((q) => off(q) < -0.0015); i++) at.addScaledVector(n, 0.0015);
  const bend = {} as Grip['bend'];
  for (const f of FINGERS) {
    const line = HANDS[s].fingers[f].map((q) => v3(...q)), axis = HINGE[s][f], [from, to] = f === 'thumb' ? [OPEN.thumb, SHUT.thumb] : [OPEN.finger, SHUT.finger];
    const a = [...from] as [number, number, number], free = [true, true, true], turnBy = new THREE.Quaternion();
    for (let k = 0; k <= 1 && free.some(Boolean); k += 0.01) {
      for (let j = 0; j < 3; j++) if (free[j]) a[j] = lerp(from[j], to[j], k);
      let q = line[0].clone(), sum = 0;
      for (let j = 0; j < 3; j++) {
        const e = line[j + 1].clone().sub(line[j]).applyQuaternion(turnBy.setFromAxisAngle(axis, (sum += a[j]))).add(q);
        for (let u = j ? 0.25 : 0.55; u <= 1.01; u += 0.25) if (off(p.copy(q).lerp(e, u).clone()) < THICK) for (let i = 0; i <= j; i++) free[i] = false;
        q = e;
      }
    }
    // Nothing there to touch: as the hand hangs, a little closed.
    const loose = f === 'thumb' ? [0, 0, 0] : [0.2, 0.3, 0.2];
    bend[f] = a.map((v, j) => (free[j] ? (free[0] ? loose[j] : Math.min(v, loose[j] + 0.25)) : v)) as [number, number, number];
  }
  return { turn, at, bend };
}

/** Where a hand has to be: turned like this, and then where the wrist goes. */
interface Aim { q: THREE.Quaternion; wrist: V }
const between = (a: Aim, b: Aim, k: number): Aim => ({ q: a.q.clone().slerp(b.q, k), wrist: a.wrist.clone().lerp(b.wrist, k) });

const CARRY = {
  clamp: { at: v3(0, 1.35, 0.35), z: v3(0, 0.5, -0.86), y: v3(0, 0.86, 0.5) },
  fist: { at: v3(-0.1, 1.27, 0.31), z: v3(0.12, 0.96, -0.1), y: v3(0.85, 0, 0.5) },
  pen: { at: v3(-0.06, 1.36, 0.36), z: v3(0.8, -0.32, 0.2), y: v3(0.2, 0.9, 0) },
  palm: { at: v3(0.05, 1.24, 0.33), z: v3(-0.75, 0, 0.62), y: v3(0, 1, 0) },
};

/** The inside of the mouth: dark, with teeth and a tongue. */
function mouthOf(m: number): { upper: THREE.Group; lower: THREE.Group } {
  void m;
  const upper = new THREE.Group(), lower = new THREE.Group();
  const mat = (color: number, roughness: number, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, side });
  const cave = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat(0x2a0b0a, 0.95, THREE.BackSide));
  cave.scale.set(0.041, 0.036, 0.05);
  cave.position.set(FACE.mid, 1.683, 0.098);
  upper.add(cave);
  const teeth = (y0: number, y1: number, r: number): THREE.Mesh => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true, -1.15, 2.3), t = new THREE.Mesh(g, mat(0xe8e0cd, 0.35, THREE.DoubleSide));
    t.scale.set(r, y1 - y0, r * 1.15);
    t.position.set(FACE.mid, (y0 + y1) / 2, 0.152 - r * 1.15);
    return t;
  };
  upper.add(teeth(1.6975, 1.708, 0.03));
  lower.add(teeth(1.681, 1.6895, 0.028));
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mat(0xa8524c, 0.5));
  tongue.scale.set(0.021, 0.0075, 0.034);
  tongue.position.set(FACE.mid, 1.6785, 0.112);
  lower.add(tongue);
  return { upper, lower };
}

const NOTHING: Bearing = { hold: 0, reach: 0, dip: 0, scoop: 0, near: 0, inside: 0, tip: 0, open: 0, squash: 0, chew: 0, side: 0, full: 0, swallow: 0, look: 0, grip: 0 };

export class Eater {
  private human: Human | null = null;
  private food: Food | null = null;
  private meal: Meal | null = null;
  private grips: Partial<Record<Side, Grip>> = {};
  private mouth: ReturnType<typeof mouthOf> | null = null;
  private home = new Map<THREE.Object3D, V>();
  /** Out of a pocket, or from somebody's hands. */
  private pocket = false;
  /** The hands are needed for something else: the food is put by, and goes on afterwards. */
  busy = false;
  private on = 1;
  private clock = 0;
  name: string | null = null;
  onDone: (() => void) | null = null;
  onBite: ((kind: Food['plan']['kind']) => void) | null = null;

  get eating(): boolean {
    return !!this.meal;
  }

  /** Begin on it; false when it is not for eating, or the last one is not finished. */
  start(name: string, pocket: boolean): boolean {
    if (this.meal || !this.human?.palms) return false;
    const food = foodOf(name);
    if (!food) return false;
    const meal = new Meal(food.plan);
    [this.food, this.meal, this.pocket, this.name, this.on] = [food, meal, pocket, name, this.busy ? 0 : 1];
    for (const i of [food.right, food.left]) if (i) i.prop.visible = false;
    meal.onTake = () => this.show(true);
    meal.onGone = () => this.show(false);
    meal.onScoop = () => food.scoop();
    meal.onBite = (n) => { food.bite(n); this.onBite?.(food.plan.kind); };
    this.taken = false;
    this.fit();
    return true;
  }
  private taken = false;
  private show(there: boolean): void {
    this.taken = there;
  }

  /** What is left is put away. */
  stop(): void {
    this.meal?.stop();
  }

  /** Out of sight at once, to go on with later: on a bike, in a car. */
  hide(): void {
    this.busy = true;
    this.on = 0;
  }

  /** The left hand has something in it. */
  get bothHands(): boolean {
    return !!this.meal && this.food?.plan.kind !== 'drink';
  }

  /** At once, without a gesture: knocked over, in the water, another scene. */
  drop(): void {
    this.food?.dispose();
    const was = !!this.meal;
    this.food = this.meal = this.name = null;
    this.grips = {};
    if (this.human) this.pose(NOTHING, 0);
    if (was) this.onDone?.();
  }

  /** The body this is about; another one after a change of clothes. */
  wear(human: Human): void {
    if (this.human === human) return;
    if (this.human) this.human.layer = null;
    this.human = human;
    this.mouth = null;
    this.home.clear();
    human.layer = (dt) => this.update(dt);
    this.fit();
  }

  private fit(): void {
    const { human, food } = this, palms = human?.palms;
    if (!human || !food || !palms) return;
    const m = 1 / human.unit;
    this.grips = { R: gripOf(food.right, 'R', m, palms.R) };
    if (food.left) this.grips.L = gripOf(food.left, 'L', m, palms.L);
    else if (food.right.hold === 'clamp') this.grips.L = gripOf(food.right, 'L', m, palms.L);
    for (const s of sides) {
      const item = s === 'R' ? food.right : food.left, g = this.grips[s];
      if (!item || !g) continue;
      human.joint(handBone(s))!.add(item.prop);
      item.prop.position.copy(g.at).sub(v3(...HANDS[s].wrist));
      item.prop.quaternion.copy(g.turn);
      item.prop.scale.setScalar(m);
    }
    human.showBones();
  }

  private update(dt: number): void {
    const { human, meal, food } = this;
    if (!human?.palms || !meal || !food) return;
    this.clock += dt;
    // Quickly out of the way, and back in its own time.
    this.on = clamp(this.on + (this.busy ? -dt / 0.28 : dt / 0.5), 0, 1);
    if (!this.busy && this.on > 0.98) meal.step(dt);
    if (meal.over) {
      this.drop();
      return;
    }
    const on = this.on * this.on * (3 - 2 * this.on);
    for (const i of [food.right, food.left]) if (i) i.prop.visible = this.taken && this.on > 0.3;
    this.pose(meal.bearing(), on);
  }

  private pose(b: Bearing, on: number): void {
    const human = this.human!, food = this.food, h = human.joint('head')!, w = b.hold * on;
    human.attentive = w > 0.01;
    this.face(b, on);
    if (!w || !food) {
      for (const s of sides) this.hand(s, null, 0, 0);
      return;
    }
    const { kind } = food.plan, chest = human.joint('chest')!, hips = human.joint('hips')!, t = this.clock;
    // The head goes down to look, comes up with the food and a little forward to meet it.
    const meet = b.near * (kind === 'drink' ? 0.3 : 1), look = b.look * w;
    h.rotation.x = lerp(h.rotation.x, lerp(0.4, kind === 'drink' ? 0.02 : 0.13, b.near), look * 0.9) + w * (b.inside * 0.05 - b.tip * (0.2 + 0.28 * this.emptied()) + b.chew * 0.016 + b.swallow * 0.045 * (kind === 'drink' ? 0 : 1));
    h.rotation.y = lerp(h.rotation.y, (kind === 'bite' ? 0 : -0.07) * (1 - b.near) + 0.02 * Math.sin(t * 0.8), look) + w * b.side * b.full * 0.012 * Math.sin(t * 4);
    h.rotation.z += w * (b.full * b.side * 0.022 + b.inside * 0.03);
    chest.rotation.x += w * meet * (kind === 'bite' ? 0.05 : 0.035);
    food.squash(b.squash);
    hips.updateMatrix();
    chest.updateMatrix();
    h.updateMatrix();
    const toBody = new THREE.Matrix4().multiplyMatrices(hips.matrix, chest.matrix), headTo = toBody.clone().multiply(h.matrix), headQ = new THREE.Quaternion().setFromRotationMatrix(headTo);
    const restHead = human.restOf('head'), lips = v3(...FACE.lips).sub(restHead).applyMatrix4(headTo);
    const ahead = v3(0, 0, 1).applyQuaternion(headQ);

    // The left hand first: a bowl in it is what the spoon goes to.
    const m = 1 / human.unit, left = this.grips.L, right = this.grips.R!;
    const breath = Math.sin(t * 1.5) * 0.003, sway = Math.sin(t * 0.9) * 0.004;
    const aim = (g: Grip, s: Side, p: { at: V; z: V; y: V }, about: V = v3()): Aim => {
      const q = facing(p.z, p.y).multiply(g.turn.clone().invert());
      return { q, wrist: this.wristFor(g, s, q, p.at, about) };
    };
    const inBowl = food.left && left;
    let bowlAt: THREE.Matrix4 | null = null;
    if (inBowl) {
      const c = CARRY.palm, near = b.near, at = c.at.clone().add(v3(sway - near * 0.02, breath + near * 0.1, -near * 0.05));
      const way = this.toPocket(aim(left, 'L', { ...c, at }), 'L', b.reach, left);
      this.arm('L', way, w, toBody, v3(0.9, -1, -0.25));
      bowlAt = this.frameOf('L', left, toBody, m);
      this.hand('L', left, w, b.grip);
    }

    const c = CARRY[food.right.hold], carry = aim(right, 'R', { ...c, at: c.at.clone().add(v3(sway, breath, 0)) });
    let way = carry, contact: V | null = null;
    const lipsIn = food.lips.clone().multiplyScalar(m);
    if (b.dip > 0 && bowlAt && inBowl) {
      const turn = b.scoop * 0.5, level = 0.045 - food.deep * b.scoop - 0.012 * this.emptied();
      const at = v3(0.006, level + 0.012 * (1 - b.scoop), 0).add(v3(0, 0, 0)).applyMatrix4(bowlAt).add(v3(0.012 * b.scoop, 0, -0.012 * b.scoop));
      way = between(carry, aim(right, 'R', { at, z: v3(0.62, -0.66 + turn * 0.5, -0.06), y: v3(0.35, 0.7, -0.42) }, lipsIn), b.dip);
    }
    const q0 = food.right.hold;
    if (b.near > 0) {
      const into = kind === 'bite' ? 0.012 : kind === 'spoon' ? 0.016 : 0;
      contact = lips.clone().addScaledVector(ahead, lerp(kind === 'drink' ? 0.03 : 0.06, -into, b.inside)).add(v3(0, lerp(-0.012, kind === 'drink' ? -0.009 : 0.003 - b.open * 0.01, b.inside), 0));
      let z = v3(0, 0.2, -1), y = v3(0, 1, 0.2), about = lipsIn;
      if (q0 === 'pen') [z, y] = [v3(0.72, 0.06, -0.72), v3(-0.05, 1, 0.05)];
      else if (q0 === 'fist') {
        // The nearer the bottom, the further it has to be tipped.
        const a = 0.5 + b.tip * (0.62 + 0.62 * this.emptied());
        z = v3(0.06, Math.cos(a), -Math.sin(a));
        y = v3(0.9, 0.05, 0.5);
        // The edge of the opening that is nearest to the lips.
        const edge = v3(0, -Math.sin(a), -Math.cos(a)).applyQuaternion(facing(z, y).invert()).setZ(0).normalize();
        about = v3(edge.x * food.lips.y, edge.y * food.lips.y, food.lips.z).multiplyScalar(m);
      } else {
        z.applyQuaternion(headQ);
        y.applyQuaternion(headQ);
      }
      const at = aim(right, 'R', { at: contact, z, y }, about), k = b.near;
      way = between(way, at, k);
      // Not in a straight line: a little round, out in front of the chest.
      way.wrist.add(v3(-0.02, 0, 0.05).multiplyScalar(Math.sin(Math.PI * k)));
      this.meets = k > 0.999 ? { about, at: contact } : null;
    } else this.meets = null;
    way = this.toPocket(way, 'R', this.pocket && inBowl ? 0 : b.reach, right);
    this.arm('R', way, w, toBody, q0 === 'clamp' ? v3(-0.5, -1, -0.05) : v3(-0.8, -1, -0.15), right);
    this.hand('R', right, w, b.grip);

    if (!inBowl && left) {
      // The other hand where the thing really is, once it is out of the pocket.
      const f = this.frameOf('R', right, toBody, 1), q = new THREE.Quaternion().setFromRotationMatrix(f).multiply(left.turn.clone().invert());
      const hold = w * (this.pocket || this.meal?.act === 'finish' ? 1 - THREE.MathUtils.smoothstep(b.reach, 0, 0.6) : 1);
      const to = { q, wrist: this.wristFor(left, 'L', q, v3().setFromMatrixPosition(f), v3()) };
      this.arm('L', to, hold, toBody, v3(0.5, -1, -0.05));
      this.hand('L', left, hold, b.grip * (b.reach > 0.3 && this.pocket ? 0.6 : 1));
    } else if (!left) this.hand('L', null, 0, 0);
  }
  /** Held exactly there between the lips, even where the wrist cannot turn as far as it should. */
  private meets: { about: V; at: V } | null = null;

  private emptied(): number {
    return this.meal && this.food ? Math.min(1, this.meal.eaten / this.food.plan.bites) : 0;
  }

  /** The wrist, for a hand turned like `q`, so that the point `about` of what it holds is at `at`. */
  private wristFor(g: Grip, s: Side, q: THREE.Quaternion, at: V, about: V): V {
    return at.clone().sub(about.clone().applyQuaternion(g.turn).add(g.at).sub(v3(...HANDS[s].wrist)).applyQuaternion(q));
  }

  /** Behind the hip, where the pocket is; or out in front, to who sells it. */
  private toPocket(a: Aim, s: Side, k: number, g: Grip): Aim {
    if (k <= 0) return a;
    void g;
    const giving = !this.pocket && this.meal?.act === 'take', o = out(s);
    const to: Aim = giving
      ? { q: a.q.clone(), wrist: a.wrist.clone().add(v3(-o * 0.01, -0.02, 0.17)) }
      : { q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, o * 0.5, o * 0.12)), wrist: v3(o * 0.235, 1.0, -0.13) };
    const r = between(a, to, k);
    if (!giving) r.wrist.add(v3(o * 0.07, 0, 0.04).multiplyScalar(Math.sin(Math.PI * k))); // round the hip, not through it
    return r;
  }

  /** From the thing in a hand to the body; `m` is how large it is drawn. */
  private frameOf(s: Side, g: Grip, toBody: THREE.Matrix4, m: number): THREE.Matrix4 {
    const human = this.human!, r = toBody.clone();
    for (const n of [`arm${s}`, `fore${s}`, rollBone(s), handBone(s)]) {
      const b = human.joint(n)!;
      b.updateMatrix();
      r.multiply(b.matrix);
    }
    return r.multiply(new THREE.Matrix4().compose(g.at.clone().sub(v3(...HANDS[s].wrist)), g.turn, v3(m, m, m)));
  }

  /** Shoulder, elbow, forearm and wrist for a hand there, `k` of the way from what the arm does by itself. */
  private arm(s: Side, a: Aim, k: number, toBody: THREE.Matrix4, elbow: V, g?: Grip): void {
    if (k <= 0) return;
    const human = this.human!, arm = human.joint(`arm${s}`)!, fore = human.joint(`fore${s}`)!, roll = human.joint(rollBone(s))!, hand = human.joint(handBone(s))!;
    const inverse = toBody.clone().invert(), turn = new THREE.Quaternion().setFromRotationMatrix(inverse), u = this.rest(fore).clone().add(ELBOW), f = hand.position.clone().sub(ELBOW);
    const want = turn.clone().multiply(a.q), hint = elbow.clone().applyQuaternion(turn), wrist = a.wrist.clone();
    const armQ = new THREE.Quaternion(), rollQ = new THREE.Quaternion(), handQ = new THREE.Quaternion();
    let theta = 0;
    for (let i = 0; i < 24; i++) {
      const d = wrist.clone().applyMatrix4(inverse).sub(arm.position), P = u.y * f.y + u.z * f.z, Q = u.y * f.z - u.z * f.y, R = Math.hypot(P, Q);
      const full = Math.sqrt(u.lengthSq() + f.lengthSq() + 2 * (u.x * f.x + R)) * 0.996, l = Math.min(d.length(), full);
      theta = clamp(Math.atan2(Q, P) + Math.acos(clamp(((l * l - u.lengthSq() - f.lengthSq()) / 2 - u.x * f.x) / R, -1, 1)), 0.02, 2.62);
      const at = f.clone().applyAxisAngle(X, -theta).add(u).normalize(), way = d.normalize();
      const frame = (x: V, side: V): THREE.Matrix4 => { const y = side.clone().addScaledVector(x, -side.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)); };
      armQ.setFromRotationMatrix(frame(way, hint).multiply(frame(at, u).transpose()));
      const foreQ = armQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, -theta)), rel = foreQ.clone().invert().multiply(want);
      // First over along the forearm, the rest in the wrist; neither further than they go.
      const axis = hand.position.clone().normalize(), along = axis.x * rel.x + axis.y * rel.y + axis.z * rel.z;
      let t = 2 * Math.atan2(along, rel.w);
      t = Math.atan2(Math.sin(t), Math.cos(t));
      const held = clamp(t, -1.65, 1.65);
      rollQ.setFromAxisAngle(axis, held);
      handQ.setFromAxisAngle(axis, -t).multiply(rel);
      if (handQ.w < 0) handQ.set(-handQ.x, -handQ.y, -handQ.z, -handQ.w);
      const angle = 2 * Math.acos(clamp(handQ.w, -1, 1)), n = Math.sin(angle / 2) > 1e-5 ? angle / Math.sin(angle / 2) : 0;
      const r = v3(handQ.x * n, handQ.y * n, handQ.z * n);
      r.set(soft(r.x, 0.55), clamp(r.y, -0.15, 0.15), soft(r.z, 1.15));
      handQ.setFromAxisAngle(r.length() > 1e-6 ? r.clone().normalize() : X, r.length());
      if (!this.meets || !g) break;
      const got = new THREE.Quaternion().setFromRotationMatrix(toBody).multiply(foreQ).multiply(rollQ).multiply(handQ);
      const there = this.wristFor(g, s, got, this.meets.at, this.meets.about);
      if (there.distanceTo(wrist) < 1e-4) break;
      wrist.lerp(there, 0.55); // all the way it would swing to and fro about the place
    }
    arm.quaternion.slerp(armQ, k);
    const bend = lerp(fore.rotation.x, -theta, k);
    fore.rotation.set(bend, 0, 0);
    this.bendAt(s, bend, k);
    roll.quaternion.slerpQuaternions(NONE, rollQ, k);
    hand.quaternion.slerpQuaternions(NONE, handQ, k);
  }

  /** The same turn of the elbow, about its middle. */
  private bendAt(s: Side, bend: number, k: number): void {
    for (const [n, a] of [[`fore${s}`, bend], [`fore${s}_h`, bend / 2]] as const) {
      const b = this.human!.joint(n), at = b && this.rest(b);
      if (b && at) b.position.copy(ELBOW).sub(ELBOW.clone().applyAxisAngle(X, a)).multiplyScalar(k).add(at);
    }
  }

  private rest(b: THREE.Object3D): V {
    let at = this.home.get(b);
    if (!at) this.home.set(b, (at = b.position.clone()));
    return at;
  }

  private hand(s: Side, g: Grip | null, k: number, shut: number): void {
    const human = this.human!;
    if (!g || k <= 0) {
      human.joint(rollBone(s))?.quaternion.identity();
      human.joint(handBone(s))?.quaternion.identity();
      this.bendAt(s, 0, 0);
    }
    for (const f of FINGERS) for (const j of [0, 1, 2] as const) {
      const bone = human.joint(fingerBone(s, f, j));
      if (!bone) return;
      // Before it is held the hand is wider open than it needs to be.
      const to = g ? g.bend[f][j] - (1 - shut) * (j ? 0.15 : 0.3) : 0;
      bone.quaternion.setFromAxisAngle(HINGE[s][f], to * k);
    }
  }

  /** From where a joint of the face is at rest. */
  private shift(name: string, x: number, y: number, z: number): void {
    const b = this.human!.joint(name);
    if (!b) return;
    const at = this.rest(b);
    b.position.set(at.x + x, at.y + y, at.z + z);
  }

  private face(b: Bearing, on: number): void {
    const human = this.human!, jaw = human.joint('jaw');
    if (!jaw) return;
    const { kind, wide } = this.food?.plan ?? { kind: 'bite', wide: 0 }, open = b.open * wide * on, chew = b.chew * on, full = b.full * on, sip = kind === 'drink' ? b.inside * on : kind === 'spoon' ? b.squash * 0.6 * on : 0, gulp = b.swallow * on;
    const drop = open * 0.3 + chew * 0.06, grind = chew * b.side;
    jaw.rotation.set(drop, grind * 0.03, grind * 0.012);
    // Chewing with the mouth shut: the lower lip stays up while the jaw goes down.
    const close = chew * 0.06 * 0.112, press = Math.max(full * 0.35 * (1 - chew), gulp) * 0.0016;
    this.shift('lipD', -grind * 0.0012, close * 1.02 + press - sip * 0.001, sip * 0.005 + close * 0.1);
    this.shift('lipU', grind * 0.0006, -press * 0.4 - close * 0.05 + open * 0.0035, sip * 0.005);
    const narrow = open * 0.007 + sip * 0.009 + chew * 0.0015, low = open * 0.006 + chew * 0.0016;
    this.shift('cornerL', -narrow + grind * 0.0012, -low, sip * 0.004);
    this.shift('cornerR', narrow + grind * 0.0012, -low, sip * 0.004);
    for (const [n, o] of [['cheekL', 1], ['cheekR', -1]] as const) {
      // Round where the food is, hollow in drinking, and working along with the jaw.
      const there = 0.5 + 0.5 * b.side * o, puff = full * (0.0012 + 0.0062 * there) * (1 - 0.45 * b.chew) - sip * 0.003 - open * 0.0025;
      this.shift(n, o * puff, -chew * 0.0012, puff * 0.35);
    }
    this.shift('throat', 0, gulp * 0.014, gulp * 0.0015);
    const seen = drop > 0.025;
    if (seen && !this.mouth) {
      this.mouth = mouthOf(1 / human.unit);
      const head = human.restOf('head'), at = human.restOf('jaw');
      this.mouth.upper.position.copy(head).negate();
      this.mouth.lower.position.copy(at).negate();
      human.joint('head')!.add(this.mouth.upper);
      jaw.add(this.mouth.lower);
      human.showBones();
    }
    if (this.mouth) this.mouth.upper.visible = this.mouth.lower.visible = seen;
  }
}

/** Freely at first, ever less, and never past `max`. */
function soft(v: number, max: number): number {
  const free = max * 0.6, a = Math.abs(v);
  return a <= free ? v : Math.sign(v) * (free + (max - free) * (1 - Math.exp(-(a - free) / (max - free))));
}

// Cigarettes the attendant bought: a pack holds 16, and one is finished in four
// puffs, a puff for every press (I, or the button on a phone). It stays between
// the lips; the hand comes up for a puff and the smoke is blown out after it.

import * as THREE from 'three';
import type { Human } from '../world/Human';
import { CONFIG } from './GameConfig';
import { clamp } from './utils';

/** What is left of them, without any picture of it. */
export class Smokes {
  /** Cigarettes left, the lit one among them. */
  sticks = 0;
  /** Puffs taken from the lit one; 0 while none is lit. */
  puffs = 0;
  /** Seconds into the puff being taken, or null. */
  t: number | null = null;

  reset(sticks = 0, puffs = 0): void {
    this.sticks = Number.isFinite(sticks) ? Math.max(0, Math.floor(sticks)) : 0;
    this.puffs = this.sticks && Number.isFinite(puffs) ? clamp(Math.floor(puffs), 0, CONFIG.smoke.puffs - 1) : 0;
    this.t = null;
  }

  /** One press: a puff, if there is a cigarette and the last puff is over. */
  puff(): { lit: boolean; done: boolean } | null {
    if (!this.sticks || this.t !== null) return null;
    const lit = this.puffs === 0, done = ++this.puffs >= CONFIG.smoke.puffs;
    if (done) {
      this.puffs = 0;
      this.sticks--;
    }
    this.t = 0;
    return { lit, done };
  }

  update(dt: number): void {
    if (this.t !== null && (this.t += dt) >= CONFIG.smoke.seconds) this.t = null;
  }
}

const LONG = 0.08, THIN = 0.004, FILTER = 0.024;

/** The cigarette in the mouth, the hand that comes to it, and its smoke. */
export class Cigarette {
  private group = new THREE.Group();
  private paper: THREE.Mesh;
  private ember: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private of: Human | null = null;
  private wisp = 0;
  private out = 0;
  private tip = new THREE.Vector3();
  private lips = new THREE.Vector3();
  /** Length it burns down to with the puff being taken, and from where. */
  private burnt = 0;

  constructor() {
    const stick = (r: number, l: number, color: number) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8).rotateX(Math.PI / 2).translate(0, 0, l / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    const filter = stick(THIN * 1.02, FILTER, 0xd08a3e);
    this.paper = stick(THIN, 1, 0xf6f3ea);
    this.paper.position.z = FILTER;
    this.ember = new THREE.Mesh(new THREE.SphereGeometry(THIN * 1.05, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a24, emissive: 0xff4a12, emissiveIntensity: 1, roughness: 1 }));
    this.group.add(filter, this.paper, this.ember);
    this.group.rotation.x = 0.16; // hanging a little
  }

  /** `smoke` puts one bit of smoke into the air: where, which way (m/s), and how much. */
  update(dt: number, s: Smokes, human: Human, heading: number, smoke: (at: THREE.Vector3, vx: number, vy: number, vz: number, much: number) => void): void {
    const { t } = s, { puffs, seconds } = CONFIG.smoke;
    if (this.of !== human) {
      this.of = human;
      human.mouth(this.group.position);
      this.group.scale.setScalar(1 / human.unit);
      human.head.add(this.group);
    }
    // Up to the lips, there while drawing, and down again.
    human.smoking = t !== null && t < seconds * 0.6 ? 1 : 0;
    const last = t !== null && s.puffs === 0;
    this.group.visible = !human.attentive && (s.puffs > 0 || (last && t! < seconds * 0.6)); // then flicked away; kept for later while eating
    const draw = t === null ? 0 : clamp((t - 0.35) / 0.2, 0, 1) * clamp((seconds * 0.55 - t) / 0.15, 0, 1);
    if (!this.group.visible) this.burnt = 0;
    const to = last ? puffs : s.puffs;
    this.burnt += Math.max(0, Math.min(to - this.burnt, dt * (draw > 0 ? 1.8 : 0.02)));
    const long = Math.max(0.006, (LONG - FILTER) * (1 - (this.burnt / puffs) * 0.9));
    this.paper.scale.z = long;
    this.ember.position.z = FILTER + long;
    this.ember.material.emissiveIntensity = 0.9 + draw * 3.5;
    if (dt <= 0) return;
    if (this.group.visible) {
      this.wisp -= dt;
      if (this.wisp <= 0) {
        this.wisp = 0.28;
        this.ember.getWorldPosition(this.tip);
        smoke(this.tip, 0, 0.15, 0, 0.35);
      }
    }
    if (t !== null && t > seconds * 0.62 && t < seconds * 0.95) {
      this.out -= dt;
      if (this.out <= 0) {
        this.out = 0.05;
        this.group.getWorldPosition(this.lips);
        smoke(this.lips, Math.sin(heading) * 1.1, 0.1, Math.cos(heading) * 1.1, 1);
      }
    }
  }
}

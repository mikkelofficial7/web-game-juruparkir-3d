// The attendant's flashlight (O): held in the left hand, aimed where the player
// looks as far as the arm can turn. On a bike the hands are busy, so it shines
// straight ahead from the front instead.
//
// The spotlight stays in the scene at zero strength while off: adding or
// removing a light would make every material compile again, a visible hitch.

import * as THREE from 'three';
import { NIGHT } from '../world/SurfaceSkin';
import type { PlayerController } from './PlayerController';
import { clamp, damp } from './utils';

const REACH = 34; // metres
const SPREAD = 0.4; // half angle, radians
const STRENGTH = 170;
const BEAM = 6; // visible length of the beam in the air
const TURN = 0.95; // furthest the arm swings from straight ahead

const dir = new THREE.Vector3();
const from = new THREE.Vector3();
const q = new THREE.Quaternion();
const back = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);

export class Flashlight {
  on = false;
  /** Where the light comes from and its compass heading, while it shines. */
  shine: { from: THREE.Vector3; heading: number } | null = null;
  private light = new THREE.SpotLight(0xfff0d2, 0, REACH, SPREAD, 0.6, 1.5);
  private torch = new THREE.Group();
  private lens = new THREE.MeshStandardMaterial({ color: 0xf4f1e4, emissive: 0xfff0cc, emissiveIntensity: 0, roughness: 0.2 });
  private beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private yaw = 0;
  private power = 0;

  constructor(scene: THREE.Scene) {
    const body = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.45, metalness: 0.5 });
    const ring = new THREE.MeshStandardMaterial({ color: 0xf28c1b, roughness: 0.5 });
    // Along +z, the fist closing round the middle of the barrel.
    const tube = (r0: number, r1: number, z0: number, z1: number, m: THREE.Material) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, z1 - z0, 14).rotateX(Math.PI / 2), m);
      t.position.z = (z0 + z1) / 2;
      this.torch.add(t);
    };
    tube(0.0165, 0.0165, -0.07, 0.075, body);
    tube(0.0175, 0.0175, 0.052, 0.062, ring);
    tube(0.0165, 0.028, 0.075, 0.105, body);
    tube(0.028, 0.028, 0.105, 0.125, body);
    tube(0.0245, 0.0245, 0.122, 0.127, this.lens);
    this.torch.visible = false;

    // Dust lit in the air: a faint cone that fades towards its end.
    const wide = Math.tan(SPREAD * 0.45) * BEAM;
    const cone = new THREE.CylinderGeometry(wide, 0.025, BEAM, 28, 6, true).rotateX(Math.PI / 2).translate(0, 0, BEAM / 2);
    const pos = cone.attributes.position;
    const fade = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) fade.fill((1 - clamp(pos.getZ(i) / BEAM, 0, 1)) ** 2, i * 3, i * 3 + 3);
    cone.setAttribute('color', new THREE.BufferAttribute(fade, 3));
    this.beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xffecc4, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }));
    this.beam.visible = false;
    scene.add(this.light, this.light.target, this.beam);
  }

  /** After the attendant has moved this frame. */
  update(dt: number, player: PlayerController, camera: THREE.Camera): void {
    // It is put away while both hands are needed for eating.
    const riding = player.riding, away = player.eater.bothHands;
    const { human } = player;
    const lit = this.on && !player.inCab && !away;
    this.power = damp(this.power, lit ? 1 : 0, 22, dt);
    if (!lit && this.power < 0.01) this.power = 0;

    camera.getWorldDirection(dir);
    const rel = Math.atan2(dir.x, dir.z) - player.heading;
    const off = Math.atan2(Math.sin(rel), Math.cos(rel));
    // Seen from the front, the attendant just points it ahead.
    this.yaw = damp(this.yaw, riding || Math.abs(off) > 2.2 ? 0 : clamp(off, -TURN, TURN), 10, dt);
    human.torch = this.on && !riding && !away ? 1 : 0;
    human.torchYaw = this.yaw;

    this.torch.visible = this.on && !riding && !away;
    this.lens.emissiveIntensity = 3 * this.power;
    this.light.intensity = STRENGTH * this.power;
    this.beam.visible = this.power > 0 && NIGHT.value > 0;
    this.shine = null;
    if (!this.power) return;

    const h = player.heading + this.yaw;
    const up = clamp(dir.y * 0.7, -0.45, 0.3);
    dir.set(Math.sin(h), up, Math.cos(h)).normalize();
    q.setFromUnitVectors(Z, dir);
    if (riding) from.set(Math.sin(h) * 0.95, 0.95, Math.cos(h) * 0.95).add(player.position);
    else {
      const hand = human.leftHand;
      if (this.torch.parent !== hand) hand.add(this.torch);
      human.grip(1, this.torch.position);
      hand.updateWorldMatrix(true, false);
      hand.getWorldQuaternion(back).invert();
      this.torch.quaternion.copy(back).multiply(q);
      this.torch.updateWorldMatrix(false, false);
      this.torch.getWorldPosition(from).addScaledVector(dir, 0.13);
    }
    if (this.on) this.shine = { from: from.clone(), heading: h };
    this.light.position.copy(from);
    this.light.target.position.copy(from).addScaledVector(dir, 5);
    this.beam.position.copy(from);
    this.beam.quaternion.copy(q);
    this.beam.material.opacity = 0.04 * this.power * NIGHT.value;
  }
}

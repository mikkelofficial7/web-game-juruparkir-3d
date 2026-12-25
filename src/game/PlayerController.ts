// The parking attendant: camera-relative movement with acceleration, collision
// against buildings, props and vehicles, and pose selection.

import * as THREE from 'three';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { Mover } from '../sim/Mover';
import { circleVsObb, type OBB } from '../sim/obb';
import { Human, type HumanLook, type HumanPose } from '../world/Human';
import { labelTexture } from '../world/Textures';
import { outfitById, type OutfitAttribute } from './Character';
import { CONFIG } from './GameConfig';

export interface MoveInput {
  x: number;
  y: number;
  sprint: boolean;
}

export class PlayerController {
  human: Human;
  heading = 0;
  private vel = new THREE.Vector2();
  private facing: { x: number; z: number } | null = null;
  private poseHold = 0;
  private y = 0;
  private vy = 0;
  /** Top of what the attendant is standing on (0 = the ground). */
  private floor = 0;
  /** Landing, with how hard it was (0..1). */
  onLand: ((impact: number) => void) | null = null;
  private scene: THREE.Scene;
  private material: THREE.Material;

  constructor(scene: THREE.Scene, material: THREE.Material, outfitId?: string) {
    this.scene = scene;
    this.material = material;
    const outfit = outfitById(outfitId ?? '');
    this.human = this.buildHuman(outfit.look, outfit.tag, outfit.attribute);
    scene.add(this.human.group);
  }

  private buildHuman(look: HumanLook, tag: string, attribute: OutfitAttribute): Human {
    const human = new Human(look, this.material);
    // The tag sits on the vest (or the shirt without one): light ink on dark cloth.
    const ink = inkFor(look.vest ?? look.top);
    const tex = labelTexture(256, 96, (c) => {
      c.fillStyle = ink;
      c.font = `900 ${tag.length > 6 ? 48 : 60}px Arial`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(tag, 128, 50);
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.1), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8 }));
    label.position.set(0, 1.27 - 1.04, -0.134);
    label.rotation.y = Math.PI;
    human.chest.add(label);
    human.rightHand.add(this.buildProp(attribute));
    return human;
  }

  /** Held firmly in the right hand: a glowing parking lightstick or a security baton. */
  private buildProp(attribute: OutfitAttribute): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, -0.28, 0.02);
    g.rotation.x = 0.55;
    const tube = (r: number, h: number, y: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat);
      m.position.y = y;
      g.add(m);
    };
    if (attribute === 'lightstick') {
      const grip = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.7 });
      const glow = new THREE.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0xff3b14, emissiveIntensity: 1.5, roughness: 0.3 });
      const tip = new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffc978, emissiveIntensity: 1.1, roughness: 0.4 });
      tube(0.016, 0.09, 0.045, grip);
      tube(0.019, 0.26, 0.22, glow);
      tube(0.021, 0.02, 0.36, tip);
    } else {
      const grip = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.8 });
      const rings = new THREE.MeshStandardMaterial({ color: 0x32373f, roughness: 0.6 });
      const shaft = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.25 });
      const cap = new THREE.MeshStandardMaterial({ color: 0xc5ccd4, roughness: 0.3, metalness: 0.7 });
      tube(0.017, 0.12, 0.06, grip);
      for (const y of [0.03, 0.06, 0.09]) tube(0.019, 0.008, y, rings);
      tube(0.015, 0.28, 0.26, shaft);
      tube(0.017, 0.03, 0.405, cap);
    }
    return g;
  }

  private disposeExtras(human: Human): void {
    const disposeMesh = (o: THREE.Object3D) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
      o.geometry.dispose();
    };
    human.chest.traverse(disposeMesh);
    human.rightHand.traverse(disposeMesh);
  }

  /** Swaps the attendant's uniform without disturbing its placement in the world. */
  setLook(look: HumanLook, tag: string, attribute: OutfitAttribute): void {
    const prev = this.human;
    const next = this.buildHuman(look, tag, attribute);
    next.group.position.copy(prev.group.position);
    next.group.rotation.copy(prev.group.rotation);
    next.group.visible = prev.group.visible;
    next.pose = prev.pose;
    this.scene.add(next.group);
    prev.group.removeFromParent();
    this.disposeExtras(prev);
    prev.dispose();
    this.human = next;
  }

  get position(): THREE.Vector3 {
    return this.human.group.position;
  }
  get speed(): number {
    return this.vel.length();
  }

  get airborne(): boolean {
    return this.y > this.floor + 1e-3 || this.vy > 0;
  }

  /** Jump if standing on the ground; false when already in the air. */
  jump(): boolean {
    if (this.airborne) return false;
    this.vy = CONFIG.player.jumpSpeed;
    this.human.takeOff();
    return true;
  }

  place(x: number, z: number, heading: number): void {
    this.y = this.vy = this.floor = 0;
    this.position.set(x, 0, z);
    this.heading = heading;
    this.vel.set(0, 0);
    this.human.group.rotation.y = heading;
  }

  /** Strike a pose for a moment, optionally turning toward a point. */
  gesture(pose: HumanPose, seconds: number, toward?: { x: number; z: number }): void {
    this.human.pose = pose;
    this.poseHold = seconds;
    this.facing = toward ?? null;
  }

  update(dt: number, move: MoveInput, forward: THREE.Vector3, right: THREE.Vector3, world: CollisionWorld, movers: readonly Mover[], carts: readonly OBB[] = []): void {
    const c = CONFIG.player;
    const max = move.sprint && this.poseHold <= 0 ? c.sprintSpeed : c.speed;
    const wx = (forward.x * move.y + right.x * move.x) * max;
    const wz = (forward.z * move.y + right.z * move.x) * max;
    // Little steering in the air: the run-up carries the jump.
    const rate = (Math.hypot(wx, wz) > 0.01 ? c.accel : c.decel) * dt * (this.airborne ? 0.2 : 1);
    const dx = wx - this.vel.x;
    const dz = wz - this.vel.y;
    const d = Math.hypot(dx, dz);
    if (d <= rate) this.vel.set(wx, wz);
    else this.vel.set(this.vel.x + (dx / d) * rate, this.vel.y + (dz / d) * rate);

    const before = { x: this.position.x, z: this.position.z };
    const p = { x: before.x + this.vel.x * dt, z: before.z + this.vel.y * dt };
    for (let i = 0; i < 2; i++) {
      for (const m of movers) {
        if (Math.abs(m.axle.x - p.x) > 6 || Math.abs(m.axle.z - p.z) > 6) continue;
        const push = circleVsObb(p.x, p.z, c.radius, m.body());
        if (push) {
          p.x += push.x;
          p.z += push.z;
        }
      }
      for (const b of carts) {
        const push = circleVsObb(p.x, p.z, c.radius, b);
        if (push) {
          p.x += push.x;
          p.z += push.z;
        }
      }
      // What the feet are already above (a stool, a bench) is no obstacle.
      world.resolve(p, c.radius, this.y);
    }
    // Stand on low things: land on top after a jump, drop when walking off.
    this.floor = world.floorAt(p.x, p.z, c.radius, this.y);
    if (this.airborne) {
      this.vy -= c.gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= this.floor && this.vy <= 0) {
        const impact = Math.min(1, -this.vy / 6);
        this.y = this.floor;
        this.vy = 0;
        this.human.land(impact);
        this.onLand?.(impact);
      }
    }
    this.human.air = this.airborne;
    this.position.set(p.x, this.y, p.z);
    // Animate from distance actually covered: no running on the spot at walls.
    const real = dt > 0 ? Math.min(this.vel.length() + 0.3, Math.hypot(p.x - before.x, p.z - before.z) / dt) : 0;

    this.poseHold -= dt;
    if (this.poseHold <= 0) {
      this.human.pose = 'stand';
      this.facing = null;
    }
    const want = this.vel.length() > 0.25 ? Math.atan2(this.vel.x, this.vel.y) : this.facing ? Math.atan2(this.facing.x - p.x, this.facing.z - p.z) : this.heading;
    const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += diff * (1 - Math.exp(-c.turnRate * dt));
    this.human.group.rotation.y = this.heading;
    this.human.update(dt, real, diff * 0.5);
  }
}

/** Relative luminance (WCAG) of a 0xRRGGBB colour. */
function luminance(hex: number): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((hex >> 16) & 255) + 0.7152 * lin((hex >> 8) & 255) + 0.0722 * lin(hex & 255);
}

/** Text colour for a tag printed on cloth of this colour: whichever reads better, light preferred. */
export function inkFor(cloth: number): string {
  const l = luminance(cloth);
  const onLight = (l + 0.05) / (luminance(0x1c1d1f) + 0.05);
  const onDark = (luminance(0xf7f6f2) + 0.05) / (l + 0.05);
  return onDark >= onLight * 0.8 ? '#f7f6f2' : '#1c1d1f';
}

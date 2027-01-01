// Third-person over-the-shoulder camera: mouse orbit, zoom, boom collision
// against buildings, and a gentle drift back behind the player.

import * as THREE from 'three';
import type { CollisionWorld } from '../sim/CollisionWorld';
import type { Mover } from '../sim/Mover';
import { circleVsObb } from '../sim/obb';
import { ceilingOver } from '../sim/Storeys';
import { CONFIG } from './GameConfig';
import type { Settings } from './types';
import { clamp, damp } from './utils';

export class CameraController {
  azimuth = 0; // 0: camera on the +z (street) side, looking into the lot
  pitch = CONFIG.camera.defaultPitch;
  distance = CONFIG.camera.distance;
  readonly forward = new THREE.Vector3(0, 0, -1);
  readonly right = new THREE.Vector3(1, 0, 0);

  private focus = new THREE.Vector3();
  private boom = CONFIG.camera.distance; // current length after collision
  private idle = 0;
  private goal: number | null = null;
  private sensitivity = CONFIG.camera.baseSensitivity;
  private invertY = false;
  private wantDistance = CONFIG.camera.distance;

  constructor(private camera: THREE.PerspectiveCamera) {}

  applySettings(s: Settings): void {
    this.sensitivity = CONFIG.camera.baseSensitivity * (s.sensitivity / 100);
    this.invertY = s.invertY;
  }

  snapTo(p: THREE.Vector3, azimuth = this.azimuth): void {
    this.azimuth = azimuth;
    this.pitch = CONFIG.camera.defaultPitch;
    this.wantDistance = this.distance = this.boom = CONFIG.camera.distance;
    this.staged = null;
    this.goal = null;
    this.idle = 0;
    this.focus.set(p.x, CONFIG.camera.targetHeight + (p.y > 1 ? p.y : 0), p.z);
    this.vectors();
  }

  /** For a scene: at once to this side of a spot and this far from it, and back to the distance chosen before when it ends. */
  stage(p: THREE.Vector3, azimuth: number, distance: number): void {
    const before = this.staged ?? this.wantDistance;
    this.snapTo(p, azimuth);
    this.pitch = 0.08;
    this.wantDistance = this.distance = this.boom = distance;
    this.staged = before;
  }
  unstage(): void {
    if (this.staged !== null) this.wantDistance = this.staged;
    this.staged = null;
  }
  private staged: number | null = null;

  look(dx: number, dy: number): void {
    if (!dx && !dy) return;
    this.azimuth -= dx * this.sensitivity;
    this.pitch = clamp(this.pitch + dy * this.sensitivity * (this.invertY ? -1 : 1), CONFIG.camera.minPitch, CONFIG.camera.maxPitch);
    this.goal = null;
    this.idle = 0;
  }

  zoom(steps: number): void {
    if (steps) this.wantDistance = clamp(this.wantDistance * Math.pow(1.12, steps), CONFIG.camera.minDistance, CONFIG.camera.maxDistance);
  }

  /** Swing behind the player. */
  recenter(heading: number): void {
    this.goal = heading + Math.PI;
  }

  /** Pressed so close to a wall that the player would fill the view. */
  get tooClose(): boolean {
    return this.boom < 0.95;
  }

  private vectors(): void {
    this.forward.set(-Math.sin(this.azimuth), 0, -Math.cos(this.azimuth));
    this.right.set(-this.forward.z, 0, this.forward.x);
  }

  update(dt: number, p: THREE.Vector3, heading: number, speed: number, world: CollisionWorld, movers: readonly Mover[], riding = false, further = 0): void {
    const c = CONFIG.camera;
    this.idle += dt;
    if (this.goal !== null) {
      const d = Math.atan2(Math.sin(this.goal - this.azimuth), Math.cos(this.goal - this.azimuth));
      this.azimuth += d * (1 - Math.exp(-7 * dt));
      this.pitch = damp(this.pitch, c.defaultPitch, 7, dt);
      if (Math.abs(d) < 0.02) this.goal = null;
    } else if (this.idle > (riding ? 0.5 : c.autoAlignDelay) && speed > 0.6) {
      // Follow turns, but never fight a player walking toward the camera.
      const d = Math.atan2(Math.sin(heading + Math.PI - this.azimuth), Math.cos(heading + Math.PI - this.azimuth));
      if (Math.abs(d) < 2.2) this.azimuth += d * (1 - Math.exp(-(riding ? 4 : c.autoAlignRate) * dt));
    }
    this.distance = damp(this.distance, this.wantDistance, 9, dt);
    this.vectors();

    this.focus.x = damp(this.focus.x, p.x, c.followLambda, dt);
    this.focus.z = damp(this.focus.z, p.z, c.followLambda, dt);
    // Up the floors of a shop it follows all the way; a jump only half, but for what is over a metre.
    const shop = world.indoors(p.x, p.z, p.y), floors = shop?.storeys && shop.storeys > 1 && p.y > shop.floor + 0.5;
    // Up on a deck that is the ground.
    const base = p.y > 0.3 ? world.decks.heightAt(p.x, p.z, p.y) ?? 0 : 0;
    this.focus.y = damp(this.focus.y, c.targetHeight + (floors ? p.y : p.y - Math.min(p.y - base, 1) * 0.5), c.followLambda * (floors || p.y > 1 ? 2 : 0.6), dt);

    // The shoulder offset shrinks as the camera is pushed in close.
    const shoulder = c.shoulder * clamp(this.boom / 3, 0.2, 1);
    const from = { x: this.focus.x, y: this.focus.y, z: this.focus.z };
    let side = shoulder;
    if (world.blocked(from.x + this.right.x * side, from.z + this.right.z * side, 0.2, p.y > 1 ? p.y : 0)) side = 0;
    const tx = from.x + this.right.x * side;
    const tz = from.z + this.right.z * side;
    const cp = Math.cos(this.pitch);
    const dir = { x: -this.forward.x * cp, y: Math.sin(this.pitch), z: -this.forward.z * cp };
    const L = this.distance + further; // a car needs more room
    let free = world.raycast({ x: tx, y: from.y, z: tz }, { x: tx + dir.x * L, y: from.y + dir.y * L, z: tz + dir.z * L }) * L;
    // In a shop it stays under the ceiling.
    const roof = shop ? ceilingOver(shop, p.y) : undefined;
    if (roof !== undefined && dir.y > 0.01) free = Math.min(free, Math.max(0, (roof - 0.12 - from.y) / dir.y) + 0.35);
    // Tall vehicles also block the view; low ones are looked over.
    for (const m of movers) {
      if (m.ridden) continue;
      const b = m.body(0.15);
      if (Math.abs(b.x - tx) > L + 4 || Math.abs(b.z - tz) > L + 4) continue;
      for (let d = 0.6; d < free; d += 0.35) {
        const y = from.y + dir.y * d - m.y;
        if (y > 0 && y < m.def.height + 0.12 && circleVsObb(tx + dir.x * d, tz + dir.z * d, 0.12, b)) {
          free = d;
          break;
        }
      }
    }
    const want = clamp(free < L ? free - 0.35 : L, 0.7, L);
    this.boom = want < this.boom ? damp(this.boom, want, 26, dt) : damp(this.boom, want, 5, dt);

    const y = Math.max(0.3, from.y + dir.y * this.boom);
    this.camera.position.set(tx + dir.x * this.boom, y, tz + dir.z * this.boom);
    this.camera.lookAt(tx + this.forward.x * 4, from.y - Math.tan(this.pitch) * 4 * 0.92 + 0.05, tz + this.forward.z * 4);
  }

  /** Slow establishing orbit behind the menus. */
  showcase(t: number): void {
    this.camera.position.set(-6 + Math.sin(t * 0.07) * 9, 5.6 + Math.sin(t * 0.09) * 0.9, 5.5);
    this.camera.lookAt(-4 + Math.sin(t * 0.07) * 3, 1.9, -10);
  }
}

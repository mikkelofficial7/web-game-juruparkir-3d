// The parking attendant: camera-relative movement with acceleration, collision
// against buildings, props and vehicles, and pose selection.

import * as THREE from 'three';
import type { CollisionWorld, Seat, Spot } from '../sim/CollisionWorld';
import type { Mover } from '../sim/Mover';
import { circleVsObb, type OBB } from '../sim/obb';
import { Human, type HumanLook, type HumanPose, printOn, sleevePatch } from '../world/Human';
import { fdrPrint, gridPrint, patchArt, type PatchKind } from '../world/ShirtArt';
import { labelTexture } from '../world/Textures';
import { outfitById, type OutfitAttribute } from './Character';
import { CONFIG } from './GameConfig';

export interface MoveInput {
  x: number;
  y: number;
  sprint: boolean;
}

/** The flag of the special costumes, in metres; carried leaning a little forward and out. */
const FLAG_W = 0.66;
const FLAG_H = 0.44;
const FLAG_TILT = new THREE.Quaternion();
const FLAG_E = new THREE.Euler();
const FLAG_Q = new THREE.Quaternion();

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

  constructor(scene: THREE.Scene, material: THREE.Material, outfitId?: string, name = '') {
    this.scene = scene;
    this.material = material;
    const outfit = outfitById(outfitId ?? '');
    this.human = this.buildHuman(outfit.look, outfit.tag, outfit.attribute, name);
    scene.add(this.human.group);
  }

  private buildHuman(look: HumanLook, tag: string, attribute: OutfitAttribute, name: string): Human {
    const human = new Human(look, this.material);
    // The tag sits on the vest (or the shirt without one): light ink on dark cloth.
    const ink = inkFor(look.vest ?? look.top);
    // Laid on the curve of the cloth, so it never stands off the body.
    // Name tapes: edge, cloth, thread.
    const [edge, cloth, thread] = look.army ? ['#8d9a80', '#0a1d0d', '#dfe5d2']
      : look.uniform === 'dushub' ? ['#e3ac34', '#1c2c6b', '#efbd48']
      : look.uniform === 'satpum' ? ['#15161a', '#f6f4ee', '#15161a']
      : ['#d9a92c', '#1b0f12', '#eebf45'];
    const print = (x: number, y: number, w: number, h: number, front: boolean, tape: boolean, text = tag): THREE.Mesh => {
      const W = Math.round((96 * w) / h);
      const tex = labelTexture(W, 96, (c) => {
        if (tape) {
          c.fillStyle = edge;
          c.fillRect(0, 0, W, 96);
          c.fillStyle = cloth;
          c.fillRect(7, 8, W - 14, 80);
        }
        c.fillStyle = tape ? thread : look.print ? '#e02a22' : ink;
        c.font = `900 ${text.length > 6 && W < 300 ? 48 : 60}px Arial`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W / 2, 50, W - 24);
      });
      return new THREE.Mesh(printOn(look, x, y, w, h, front), new THREE.MeshStandardMaterial({ map: tex, transparent: !tape, roughness: 0.8 }));
    };
    const patch = (geometry: THREE.BufferGeometry, kind: PatchKind): THREE.Mesh =>
      new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: labelTexture(256, 324, (c) => patchArt(c, kind)), transparent: true, roughness: 0.85 }));
    if (look.print) {
      // Club T-shirts: the big print behind; in front small letters (FDR) or the logo again (GRID JAYA).
      const art = look.print === 'fdr' ? fdrPrint : gridPrint;
      const logo = (y: number, size: number, front: boolean): THREE.Mesh => {
        const map = labelTexture(512, 512, (c, w) => art(c, w));
        return new THREE.Mesh(printOn(look, 0, y, size, size, front, 0.004), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.85 }));
      };
      human.chest.add(logo(1.215, 0.31, false));
      human.chest.add(look.print === 'fdr' ? print(0.085, 1.31, 0.1, 0.037, true, false) : logo(1.275, 0.2, true));
    } else human.chest.add(print(0, 1.27, 0.25, 0.093, false, !!look.camo || !!look.army || !!look.uniform));
    if (look.camo || look.army) {
      human.chest.add(print(0.087, 1.29, 0.096, 0.022, true, true)); // under the emblem on the wearer's left
    }
    if (look.uniform) {
      human.chest.add(print(0.087, 1.306, 0.098, 0.024, true, true));
      if (look.uniform === 'dushub') {
        // The player's own first name on the other side.
        human.chest.add(print(-0.087, 1.306, 0.098, 0.024, true, true, name.trim().split(/\s+/)[0].toUpperCase().slice(0, 12) || 'JUKIR'));
        human.upperArm(-1).add(patch(sleevePatch(look, -1), 'dushubR'));
        human.upperArm(1).add(patch(sleevePatch(look, 1), 'dushubL'));
      } else {
        human.chest.add(patch(printOn(look, 0.087, 1.203, 0.043, 0.054, true, 0.0085), 'satpumBadge'));
        human.upperArm(-1).add(patch(sleevePatch(look, -1), 'satpum'));
      }
    }
    human.rightHand.add(this.buildProp(attribute));
    return human;
  }

  /** The flag in hand, if this outfit carries one, and how long it has been blowing. */
  private flag: { pole: THREE.Group; cloth: THREE.Mesh; t: number } | null = null;

  /** Move the body, then hold the flag upright whatever the arm does and let its cloth blow. */
  private animate(dt: number, speed: number, turn: number): void {
    this.human.update(dt, speed, turn);
    const f = this.flag;
    if (!f?.pole.parent) return;
    f.pole.parent.getWorldQuaternion(FLAG_Q).invert();
    // Leaning back with folded arms, it tips forward: clear of the belly and of the roof behind.
    FLAG_TILT.setFromEuler(FLAG_E.set(0.13 + 0.4 * (this.leanSpot?.t ?? 0), 0, 0.1));
    this.human.group.getWorldQuaternion(f.pole.quaternion).multiply(FLAG_TILT).premultiply(FLAG_Q);
    f.t += dt * (5 + Math.min(speed, 5) * 1.4);
    const pos = f.cloth.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = -pos.getX(i) / FLAG_W; // 0 at the pole, 1 at the free end
      const v = pos.getY(i);
      pos.setZ(i, u * (0.055 * Math.sin(u * 7.5 - f.t + v * 3) - 0.1 * u * Math.min(speed / 4, 1)));
    }
    pos.needsUpdate = true;
    f.cloth.geometry.computeVertexNormals();
  }

  /** A pole with a cloth split along the diagonal, red above and orange below. */
  private buildFlag(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, -0.3, 0.02);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.013, 1.55, 10), new THREE.MeshStandardMaterial({ color: 0xb98d55, roughness: 0.75 }));
    pole.position.y = 0.425;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshStandardMaterial({ color: 0xe3ac34, roughness: 0.35, metalness: 0.6 }));
    knob.position.y = 1.21;
    const map = labelTexture(192, 128, (c, w, h) => {
      c.fillStyle = '#cf1f1b';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#f57c14';
      c.beginPath();
      c.moveTo(0, h);
      c.lineTo(w, 0);
      c.lineTo(w, h);
      c.closePath();
      c.fill();
    });
    const geo = new THREE.PlaneGeometry(FLAG_W, FLAG_H, 14, 6).translate(-FLAG_W / 2, 0, 0);
    const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide }));
    cloth.position.set(-0.008, 1.19 - FLAG_H / 2, 0);
    cloth.frustumCulled = false; // its shape changes every frame
    for (const m of [pole, cloth]) m.castShadow = true;
    g.add(pole, knob, cloth);
    this.flag = { pole: g, cloth, t: 0 };
    return g;
  }

  /** Held firmly in the right hand: a glowing parking lightstick, a security baton or a flag. */
  private buildProp(attribute: OutfitAttribute): THREE.Group {
    this.flag = null;
    if (attribute === 'flag') return this.buildFlag();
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
  setLook(look: HumanLook, tag: string, attribute: OutfitAttribute, name: string): void {
    const prev = this.human;
    const next = this.buildHuman(look, tag, attribute, name);
    next.group.position.copy(prev.group.position);
    next.group.rotation.copy(prev.group.rotation);
    next.group.visible = prev.group.visible;
    next.pose = prev.pose;
    next.sitAt = prev.sitAt;
    next.leaning = prev.leaning;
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

  /** The seat the attendant is sitting on, if any. */
  seat: Seat | null = null;
  private sitFrom = { x: 0, z: 0, heading: 0, t: 0 };

  /** Sit down on a free seat: slide onto it, turning to face its way. */
  sit(seat: Seat): void {
    if (seat.by || this.airborne) return;
    this.stopLeaning();
    seat.by = this;
    this.seat = seat;
    this.sitFrom = { x: this.position.x, z: this.position.z, heading: this.heading, t: 0 };
    this.vel.set(0, 0);
    this.human.pose = 'stand';
    this.poseHold = 0;
    this.human.sitAt = seat.y;
  }

  /** Leaning against a tree or wall: where, and facing away from it. */
  leanSpot: { x: number; z: number; heading: number; fromX: number; fromZ: number; fromH: number; t: number } | null = null;

  /** Back up against a tree trunk or a wall and lean on it. */
  leanOn(s: Spot): void {
    if (this.airborne || this.seat) return;
    const gap = s.r + CONFIG.player.radius + 0.02;
    this.leanSpot = { x: s.x + s.nx * gap, z: s.z + s.nz * gap, heading: Math.atan2(s.nx, s.nz), fromX: this.position.x, fromZ: this.position.z, fromH: this.heading, t: 0 };
    this.vel.set(0, 0);
    this.human.pose = 'stand';
    this.poseHold = 0;
    this.human.leaning = true;
  }

  /** Already leaning there, settled, as a shift begins. */
  startLeaning(s: Spot): void {
    const gap = s.r + CONFIG.player.radius + 0.02;
    this.place(s.x + s.nx * gap, s.z + s.nz * gap, Math.atan2(s.nx, s.nz));
    this.leanOn(s);
    this.leanSpot!.t = 1;
    this.human.settleLean();
  }

  stopLeaning(): void {
    this.leanSpot = null;
    this.human.leaning = false;
  }

  /** Kick at something in front (a bin): turn to it and swing the right foot. */
  kick(toward: { x: number; z: number }): void {
    this.stopLeaning();
    this.vel.set(0, 0);
    this.facing = toward;
    this.poseHold = 0.6;
    this.human.pose = 'stand';
    this.human.kick();
  }

  /** Get up and step off the front of the seat. */
  standUp(): void {
    const s = this.seat;
    if (!s) return;
    s.by = null;
    this.seat = null;
    this.human.sitAt = null;
    this.position.set(s.x + Math.sin(s.heading) * 0.45, 0, s.z + Math.cos(s.heading) * 0.45);
  }

  /** Pavement height under the attendant (0 on the road). */
  private ground = 0;

  get airborne(): boolean {
    return this.y > this.floor + 1e-3 || this.vy > 0;
  }

  /** Jump if standing on the ground; false when already in the air. */
  jump(): boolean {
    this.stopLeaning();
    if (this.seat) {
      this.standUp();
      return false;
    }
    if (this.airborne) return false;
    this.vy = CONFIG.player.jumpSpeed;
    this.human.takeOff();
    return true;
  }

  place(x: number, z: number, heading: number): void {
    this.stopLeaning();
    if (this.seat) this.seat.by = null;
    this.seat = null;
    this.human.sitAt = null;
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

  /** People walked into this frame (to startle). */
  readonly bumped: Array<{ x: number; z: number; r: number }> = [];

  update(dt: number, move: MoveInput, forward: THREE.Vector3, right: THREE.Vector3, world: CollisionWorld, movers: readonly Mover[], carts: readonly OBB[] = [], people: ReadonlyArray<{ x: number; z: number; r: number }> = []): void {
    this.bumped.length = 0;
    const c = CONFIG.player;
    if (this.seat) {
      // Any move gets up again; so does the seat's map tile going away.
      if (Math.hypot(move.x, move.y) > 0.2 || !world.hasSeat(this.seat)) this.standUp();
      else return this.updateSeated(dt);
    }
    if (this.leanSpot) {
      if (Math.hypot(move.x, move.y) > 0.2) this.stopLeaning();
      else return this.updateLeaning(dt);
    }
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
      // Nobody is walked through: shoulders meet and the attendant stops.
      for (const o of people) {
        const dx = p.x - o.x, dz = p.z - o.z;
        const d = Math.hypot(dx, dz);
        const min = c.radius + o.r;
        if (d >= min || d < 1e-4) continue;
        p.x += (dx / d) * (min - d);
        p.z += (dz / d) * (min - d);
        if (!this.bumped.includes(o)) this.bumped.push(o);
      }
      // What the feet are already above (a stool, a bench) is no obstacle.
      world.resolve(p, c.radius, this.y);
    }
    // Stand on low things: land on top after a jump, drop when walking off.
    // Raised pavements: step up and down the kerb instead of wading through it.
    this.ground = world.paveAt(p.x, p.z);
    this.floor = Math.max(world.floorAt(p.x, p.z, c.radius, this.y), this.ground);
    if (this.vy === 0 && Math.abs(this.y - this.floor) <= 0.2) this.y = this.floor;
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
    this.animate(dt, real, diff * 0.5);
  }

  private updateLeaning(dt: number): void {
    const l = this.leanSpot!;
    l.t = Math.min(1, l.t + dt / 0.4);
    const k = l.t * l.t * (3 - 2 * l.t);
    this.y = this.floor = this.ground;
    this.vy = 0;
    this.position.set(l.fromX + (l.x - l.fromX) * k, this.ground, l.fromZ + (l.z - l.fromZ) * k);
    const turn = Math.atan2(Math.sin(l.heading - l.fromH), Math.cos(l.heading - l.fromH));
    this.heading = l.fromH + turn * Math.min(1, k * 1.3);
    this.human.group.rotation.y = this.heading;
    this.human.air = false;
    this.animate(dt, l.t < 1 ? 0.6 * (1 - k) : 0, 0);
  }

  private updateSeated(dt: number): void {
    const s = this.seat!;
    const f = this.sitFrom;
    f.t = Math.min(1, f.t + dt / 0.45);
    const k = f.t * f.t * (3 - 2 * f.t);
    this.y = this.vy = this.floor = 0;
    this.position.set(f.x + (s.x - f.x) * k, 0, f.z + (s.z - f.z) * k);
    const turn = Math.atan2(Math.sin(s.heading - f.heading), Math.cos(s.heading - f.heading));
    this.heading = f.heading + turn * Math.min(1, k * 1.3);
    this.human.group.rotation.y = this.heading;
    this.human.air = false;
    this.animate(dt, f.t < 1 ? 0.6 * (1 - k) : 0, 0);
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

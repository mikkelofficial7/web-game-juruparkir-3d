// The parking attendant: camera-relative movement with acceleration, collision
// against buildings, props and vehicles, and pose selection.

import * as THREE from 'three';
import { AFLOAT, DEEP, STEP_TOP, type CollisionWorld, type Seat, type Spot } from '../sim/CollisionWorld';
import type { Mart } from '../sim/Mart';
import { LEVEL } from '../sim/Decks';
import type { Mover } from '../sim/Mover';
import { type Floors, groundFloor, stand } from '../sim/Storeys';
import { circleVsObb, type OBB } from '../sim/obb';
import { restModel } from '../world/Cast';
import type { DecalSide } from '../world/Decal';
import type { Poise } from '../sim/BarberChair';
import { gear, loadOutfit, outfitReady } from '../world/Gear';
import { hairOn } from '../world/Hair';
import { Eater } from '../world/Eater';
import { Human, type HumanLook, type HumanPose, printOn, sleevePatch } from '../world/Human';
import { fdrPrint, gridPrint, patchArt, type PatchKind } from '../world/ShirtArt';
import { labelTexture } from '../world/Textures';
import { outfitById } from './Character';
import { CONFIG } from './GameConfig';
import { floorStage } from './Scare';

export interface MoveInput {
  x: number;
  y: number;
  sprint: boolean;
}

/** How far the cloth of the hand flag (public/gear/flag.glb) reaches from its pole. */
const FLAG_W = 0.2;
const HELD_TILT = new THREE.Quaternion();
const HELD_E = new THREE.Euler();
/** The line through a closed fist, in the forearm's frame: little finger to thumb. */
const FIST = new THREE.Vector3(0, 0.35, 0.94).normalize();
/** How far the wrist lets a held thing lean from that line (radians). */
const WRIST = 0.6;
const HELD_UP = new THREE.Vector3();
const HELD_Q = new THREE.Quaternion();

const firstName = (name: string): string => name.trim().split(/\s+/)[0].toUpperCase().slice(0, 12) || 'JUKIR';

/** A tag in print or as a sewn name tape, on a cloth of `w` x `h` metres. */
function lettering(look: HumanLook, text: string, w: number, h: number, tape: boolean): THREE.Texture {
  // The tag sits on the vest (or the shirt without one): light ink on dark cloth.
  const ink = inkFor(look.vest ?? look.top);
  // Name tapes: edge, cloth, thread.
  const [edge, cloth, thread] = look.army ? ['#8d9a80', '#0a1d0d', '#dfe5d2']
    : look.uniform === 'dushub' ? ['#e3ac34', '#1c2c6b', '#efbd48']
    : look.uniform === 'satpum' ? ['#15161a', '#f6f4ee', '#15161a']
    : ['#d9a92c', '#1b0f12', '#eebf45'];
  const W = Math.round((96 * w) / h);
  return labelTexture(W, 96, (c) => {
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
}

/** Pemudi Oranye's chest patch: a gold star on a crossed black cloth. */
function emblem(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = '#d9a92c';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#1b0f12';
  c.fillRect(8, 8, w - 16, h - 16);
  c.strokeStyle = c.fillStyle = '#d9a92c';
  c.lineWidth = 7;
  c.beginPath();
  for (const m of [-1, 1]) {
    c.moveTo(w / 2 - m * w * 0.31, h * 0.17);
    c.lineTo(w / 2 + m * w * 0.31, h * 0.83);
  }
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = h * (i % 2 ? 0.12 : 0.29), a = (i * Math.PI) / 5;
    c.lineTo(w / 2 + Math.sin(a) * r, h / 2 - Math.cos(a) * r);
  }
  c.fill();
}

/** The shield on its left pocket. */
function shield(c: CanvasRenderingContext2D, w: number, h: number): void {
  const shape = (inset: number): void => {
    c.beginPath();
    c.moveTo(inset, inset);
    c.lineTo(w - inset, inset);
    c.lineTo(w - inset, h * 0.6);
    c.lineTo(w / 2, h - inset * 1.3);
    c.lineTo(inset, h * 0.6);
    c.closePath();
  };
  shape(1);
  c.fillStyle = '#e9e6da';
  c.fill();
  shape(7);
  c.save();
  c.clip();
  c.fillStyle = '#b3171d';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#f0efe8';
  c.fillRect(w / 2, 0, w / 2, h * 0.45);
  c.fillStyle = '#d9a92c';
  c.fillRect(0, h * 0.45, w / 2, h * 0.12);
  c.restore();
}

/** Up on the roofs: a rise of this much (m) is walked up, more is a wall. */
const ROOF_STEP = 0.6;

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

  constructor(scene: THREE.Scene, material: THREE.Material, outfit = outfitById(''), name = '') {
    this.scene = scene;
    this.material = material;
    this.human = this.buildHuman(outfit.look, outfit.tag, name);
    this.eater.wear(this.human);
    scene.add(this.human.group);
    this.setLook(outfit.look, outfit.tag, name);
  }

  private buildHuman(look: HumanLook, tag: string, name: string): Human {
    const human = new Human(look, this.material, undefined, true);
    if (human.modelled) {
      this.dress(human, look, tag, name);
      this.equip(human);
      return human;
    }
    const print = (x: number, y: number, w: number, h: number, front: boolean, tape: boolean, text = tag): THREE.Mesh => {
      const tex = lettering(look, text, w, h, tape);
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
        human.chest.add(print(-0.087, 1.306, 0.098, 0.024, true, true, firstName(name)));
        human.upperArm(-1).add(patch(sleevePatch(look, -1), 'dushubR'));
        human.upperArm(1).add(patch(sleevePatch(look, 1), 'dushubL'));
      } else {
        human.chest.add(patch(printOn(look, 0.087, 1.203, 0.043, 0.054, true, 0.0085), 'satpumBadge'));
        human.upperArm(-1).add(patch(sleevePatch(look, -1), 'satpum'));
      }
    }
    this.equip(human);
    return human;
  }

  /** The same lettering, badges and patches on the finished model, laid on its own cloth. */
  private dress(human: Human, look: HumanLook, tag: string, name: string): void {
    const put = (map: THREE.Texture, x: number, y: number, w: number, h: number, side: DecalSide, out?: number, transparent = true): void => {
      human.lay(new THREE.MeshStandardMaterial({ map, transparent, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), x, y, w, h, side, out);
    };
    const words = (text: string, x: number, y: number, w: number, h: number, side: DecalSide, tape: boolean): void =>
      put(lettering(look, text, w, h, tape), x, y, w, h, side, tape ? 0.004 : 0.003, !tape);
    const patch = (kind: PatchKind, x: number, y: number, w: number, h: number, side: DecalSide): void =>
      put(labelTexture(256, 324, (c) => patchArt(c, kind)), x, y, w, h, side, 0.004);
    const sleeve = (kind: PatchKind, side: 'left' | 'right'): void => patch(kind, 0, 1.415, 0.092, 0.116, side);
    if (look.print) {
      const art = look.print === 'fdr' ? fdrPrint : gridPrint;
      const logo = (y: number, size: number, side: DecalSide): void => put(labelTexture(512, 512, (c, w) => art(c, w)), 0, y, size, size, side);
      logo(1.345, 0.37, 'back');
      if (look.print === 'fdr') words(tag, 0.1, 1.42, 0.12, 0.044, 'front', false);
      else logo(1.375, 0.25, 'front');
    } else if (look.vest) words(tag, 0, 1.4, 0.21, 0.078, 'back', false); // between the silver strips
    else words(tag, 0, 1.4, 0.3, 0.111, 'back', !!look.camo || !!look.army || !!look.uniform);
    if (look.camo || look.army || look.uniform) words(tag, 0.1, 1.408, 0.115, 0.028, 'front', true);
    if (look.uniform === 'dushub') {
      // The player's own first name on the other side.
      words(firstName(name), -0.1, 1.408, 0.115, 0.028, 'front', true);
      sleeve('dushubR', 'right');
      sleeve('dushubL', 'left');
    } else if (look.uniform) {
      patch('satpumBadge', 0.1, 1.335, 0.05, 0.063, 'front');
      sleeve('satpum', 'right');
    }
    if (look.camo) {
      for (const x of [-0.1, 0.1]) put(labelTexture(180, 132, emblem), x, 1.463, 0.096, 0.07, 'front', 0.004);
      put(labelTexture(96, 128, shield), 0.1, 1.335, 0.049, 0.065, 'front', 0.004);
    }
    if (look.camo) for (const side of ['left', 'right'] as const) put(labelTexture(96, 110, (c, w, h) => {
      // Black shoulder patch with a gold edge and cross.
      const bar = (color: string, x: number, y: number): void => {
        c.fillStyle = color;
        c.fillRect(w / 2 - x / 2, h * 0.5 - y / 2, x, y);
      };
      bar('#d9a92c', w, h);
      bar('#1b0f12', w - 14, h - 14);
      bar('#d9a92c', 14, 54);
      bar('#d9a92c', 48, 15);
    }), 0, 1.415, 0.068, 0.078, side);
    if (look.flag) put(labelTexture(96, 64, (c, w, h) => {
      c.fillStyle = '#cf1b22';
      c.fillRect(0, 0, w, h / 2);
      c.fillStyle = '#f4f3ee';
      c.fillRect(0, h / 2, w, h / 2);
    }), 0, 1.4, 0.07, 0.048, 'right');
  }

  /** What the right hand holds, how far it tips (radians), the flag's cloth and how long it has been blowing, and which way it is turned at the thigh. */
  private held: { prop: THREE.Object3D; forward: number; side: number; cloth: THREE.Mesh | null; t: number; hang: number } | null = null;
  /** Seconds the tool stays in the hand after a whistle; otherwise it hangs at the right thigh. */
  private drawn = 0;

  /** Into the right fist, or into its loop at the thigh, pointing down. */
  private stow(human: Human, away: boolean): void {
    const f = this.held;
    if (!f) return;
    human.carry = !away;
    const to = away ? human.thigh(-1) : human.rightHand;
    if (f.prop.parent === to) return;
    to.add(f.prop);
    if (!away) human.grip(-1, f.prop.position);
    else {
      f.prop.position.set(human.modelled ? -0.149 : -0.13, -0.02, -0.03);
      // Its flat side against the leg, the flag's cloth to the back, the side grip of the baton to the front.
      f.prop.rotation.set(Math.PI, f.hang, 0.085, 'ZYX');
    }
  }

  /** What they eat or drink (world/Eater.ts). */
  readonly eater = new Eater();
  /** The hands are at something else for a moment: the food waits. */
  private get occupied(): boolean {
    const { human } = this;
    return human.pose !== 'stand' || this.drawn > 0 || this.running || !!human.poise || human.smoking > 0;
  }

  /** Move the body, then keep the stick, baton or flag pointing up whatever the arm does. */
  private animate(dt: number, speed: number, turn: number): void {
    if (this.down || this.swimming) this.eater.drop();
    this.eater.busy = this.occupied;
    this.human.update(dt, speed, turn);
    const f = this.held;
    if (!f) return;
    this.drawn -= dt;
    this.stow(this.human, this.drawn <= 0);
    if (this.drawn <= 0) return;
    if (!f.prop.parent) return;
    f.prop.parent.getWorldQuaternion(HELD_Q).invert();
    // Leaning back with folded arms, it tips forward and out past the shoulder, clear of the face.
    const lean = this.leanSpot?.t ?? 0;
    HELD_TILT.setFromEuler(HELD_E.set(f.forward + 0.35 * lean, 0, f.side - 1.2 * lean));
    this.human.group.getWorldQuaternion(f.prop.quaternion).multiply(HELD_TILT).premultiply(HELD_Q);
    // It stands as upright as the wrist allows without leaving the line of the fist.
    HELD_UP.set(0, 1, 0).applyQuaternion(f.prop.quaternion);
    const bend = HELD_UP.angleTo(FIST) - WRIST - 0.4 * lean;
    if (bend > 0) {
      HELD_TILT.setFromUnitVectors(HELD_UP, FIST);
      f.prop.quaternion.premultiply(HELD_Q.identity().slerp(HELD_TILT, bend / (bend + WRIST + 0.4 * lean)));
    }
    if (!f.cloth) return;
    f.t += dt * (5 + Math.min(speed, 5) * 1.4);
    const pos = f.cloth.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = -pos.getX(i) / FLAG_W; // 0 at the pole, 1 at the free end
      const v = pos.getY(i);
      pos.setZ(i, u * (0.018 * Math.sin(u * 7.5 - f.t + v * 10) - 0.04 * u * Math.min(speed / 4, 1)));
    }
    pos.needsUpdate = true;
    f.cloth.geometry.computeVertexNormals();
  }

  /** The hat, and the tools (Gear.ts): one at the right thigh, in the right hand for a whistle; officers in full uniform have a baton at the left thigh too. */
  private equip(human: Human): void {
    const { hat, tools = [] } = human.look, [tool, baton] = tools.map((n, i) => (i === 0 && n === 'baton' ? this.batonInHand() : gear(n))), on = human.modelled ? gear(hat) : null;
    if (on) human.head.add(on); // the drawn figure has one of its own
    const hair = human.modelled ? hairOn(human.look.haircut, !!on, human.look.hair) : null;
    if (hair) human.head.add(hair);
    if (baton) human.thigh(1).add(this.buildThighBaton(baton, human.modelled));
    this.held = null;
    if (!tool) return;
    const grip = tools[0] === 'baton' ? Math.PI : null;
    const cloth = (tool.getObjectByName('cloth') as THREE.Mesh | undefined) ?? null;
    if (cloth) cloth.frustumCulled = false; // its shape changes every frame
    this.held = { prop: tool, forward: cloth ? 0.35 : 0.4, side: cloth ? 0.2 : 0.1, cloth, t: 0, hang: cloth ? -Math.PI / 2 : grip ?? Math.PI / 2 };
    human.thigh(-1).add(this.buildLoop(human.modelled));
    this.stow(human, this.drawn <= 0);
  }

  /** The baton held by its handle, the long shaft up and the side grip forward. Its file has the handle at the top. */
  private batonInHand(): THREE.Object3D | null {
    const baton = gear('baton');
    if (!baton) return null;
    baton.rotation.z = Math.PI;
    baton.position.y = -0.065; // the middle of the handle in the fist
    return new THREE.Group().add(baton);
  }

  /** The belt loop the tool hangs in. */
  private buildLoop(modelled: boolean): THREE.Group {
    const g = new THREE.Group(), leather = new THREE.MeshStandardMaterial({ color: 0x0f0f11, roughness: 0.9 });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.04), leather);
    strap.position.set(0.026, 0.02, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 18), leather.clone());
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.03;
    g.add(strap, ring);
    g.position.set(modelled ? -0.149 : -0.13, -0.02, -0.03);
    g.rotation.z = 0.085;
    return g;
  }

  /** The baton in its belt loop on the left thigh: handle end up, the side grip forward, the long shaft down the outside of the leg. */
  private buildThighBaton(baton: THREE.Object3D, modelled: boolean): THREE.Group {
    const g = new THREE.Group();
    const leather = new THREE.MeshStandardMaterial({ color: 0x0f0f11, roughness: 0.9 });
    // Loop from the belt that the collar rests in.
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.17, 0.045), leather);
    strap.position.set(-0.02, -0.07, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 18), leather.clone());
    ring.position.set(0, -0.15, 0);
    ring.rotation.x = Math.PI / 2;
    strap.castShadow = ring.castShadow = true;
    g.add(baton, strap, ring);
    // Against the outside of the thigh, narrowing toward the knee as the leg does.
    g.position.set(modelled ? 0.152 : 0.125, 0.03, 0);
    g.rotation.z = -0.085;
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
    human.pieces.forEach(disposeMesh);
    human.chest.traverse(disposeMesh);
    human.rightHand.traverse(disposeMesh);
    human.head.getObjectByName(human.look.hat ?? '')?.traverse(disposeMesh);
    for (const side of [1, -1] as const) human.thigh(side).traverse(disposeMesh);
  }

  private asked = 0;
  /** An outfit asked for has yet to arrive. */
  changing = false;

  /** Change into an outfit; until all of it has arrived, the attendant stays as they are. */
  setLook(look: HumanLook, tag: string, name: string): void {
    const ask = ++this.asked;
    const swap = (): void => {
      if (ask !== this.asked) return;
      this.changing = false;
      this.wear(look, tag, name);
    };
    this.changing = true;
    if (outfitReady(look)) swap();
    else void loadOutfit(look).then(swap);
  }

  /** Swaps the attendant's uniform without disturbing its placement in the world. */
  private wear(look: HumanLook, tag: string, name: string): void {
    const prev = this.human;
    const next = this.buildHuman(look, tag, name);
    next.group.position.copy(prev.group.position);
    next.group.rotation.copy(prev.group.rotation);
    next.group.visible = prev.group.visible;
    next.pose = prev.pose;
    next.sitAt = prev.sitAt;
    next.poise = prev.poise;
    if (prev.poise) next.settlePoise();
    if (prev.sitAt !== null) next.settleSit();
    next.leaning = prev.leaning;
    this.scene.add(next.group);
    this.eater.wear(next);
    prev.group.removeFromParent();
    this.disposeExtras(prev);
    prev.dispose();
    if (prev.look.model !== look.model) restModel(prev.look.model);
    this.human = next;
  }

  get position(): THREE.Vector3 {
    return this.human.group.position;
  }
  get speed(): number {
    return this.vel.length();
  }

  /** Running on their own feet in this frame, not only holding Shift. */
  running = false;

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

  /** Riding a borrowed bike, or driving a car. */
  riding = false;
  /** Inside a car: not seen, and no flashlight. */
  inCab = false;

  /** Sit where the bike's saddle is this frame; `saddle` places the body and tells how to sit. */
  rideOn(saddle: (at: THREE.Object3D) => Human['mount'] | null, heading: number): void {
    if (!this.riding) {
      this.stopLeaning();
      if (this.seat) this.standUp();
      this.riding = true;
      this.vel.set(0, 0);
      this.y = this.vy = this.floor = this.depth = 0;
      this.climbing = false;
      this.poseHold = 0;
      this.facing = null;
      this.human.air = false;
    }
    const mount = saddle(this.human.group);
    if (mount) this.human.mount = mount;
    this.human.pose = 'ride';
    this.heading = heading;
    // Both hands are on the bars: the stick, baton or flag is put away, and so is food.
    this.eater.hide();
    if (this.held) this.held.prop.visible = false;
    this.human.update(0, 0);
  }

  /** At the wheel of the car whose middle is at (x, z). */
  drive(x: number, z: number, heading: number, y = 0): void {
    if (!this.riding) {
      this.stopLeaning();
      if (this.seat) this.standUp();
      this.riding = this.inCab = true;
      this.vel.set(0, 0);
      this.y = this.vy = this.floor = this.depth = 0;
      this.climbing = false;
      this.human.air = false;
    }
    this.position.set(x, y, z);
    this.heading = heading;
    this.human.group.visible = false;
    this.eater.hide();
  }

  /** In the back of a cab: on the bench of a bajaj, `y` high, or out of sight in a taxi. */
  ridePassenger(at: { x: number; z: number; h: number; y: number | null }, dt: number): void {
    if (at.y === null) return this.drive(at.x, at.z, at.h);
    if (!this.riding) {
      this.stopLeaning();
      if (this.seat) this.standUp();
      this.riding = true;
      this.vel.set(0, 0);
      this.y = this.vy = this.floor = this.depth = 0;
      this.climbing = false;
      this.poseHold = 0;
      this.facing = null;
      this.human.air = false;
    }
    const { floor } = CONFIG.cabs.bench;
    this.position.set(at.x, floor, at.z);
    this.heading = at.h;
    this.human.group.rotation.set(0, at.h, 0);
    this.human.pose = 'stand';
    this.human.sitAt = at.y - floor;
    this.eater.hide();
    if (this.held) this.held.prop.visible = false;
    this.human.update(dt, 0);
  }

  /** Off the bike or out of the car, standing at (x, z). */
  getOff(x: number, z: number, y = 0): void {
    this.riding = this.inCab = false;
    this.human.group.visible = true;
    if (this.held) this.held.prop.visible = true;
    this.human.pose = 'stand';
    this.human.group.rotation.set(0, 0, 0);
    this.place(x, z, this.heading, y);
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

  /** Led by a scene (game/ShopScene), not by the keys: at (x, z) on the floor `y`, walking in place of it at `speed`, or held in a pose. */
  lead(dt: number, at: { x: number; z: number; h: number; speed: number; poise: Poise | null }, y: number): void {
    this.stopLeaning();
    if (this.seat) this.standUp();
    this.struck = null;
    this.bumped.length = 0;
    this.running = false;
    this.vel.set(0, 0);
    this.vy = 0;
    this.y = this.floor = this.ground = y;
    this.position.set(at.x, y, at.z);
    this.heading = at.h;
    this.human.group.rotation.y = at.h;
    this.human.air = false;
    this.human.pose = 'stand';
    this.poseHold = 0;
    this.human.sitAt = null;
    this.human.poise = at.poise;
    this.animate(dt, at.speed, 0);
  }

  /** Get up and step off the front of the seat. */
  standUp(): void {
    const s = this.seat;
    if (!s) return;
    s.by = null;
    this.seat = null;
    this.human.sitAt = this.human.poise = null;
    this.position.set(s.x + Math.sin(s.heading) * 0.45, this.ground, s.z + Math.cos(s.heading) * 0.45);
  }

  /** Pavement height under the attendant (0 on the road, below it in water). */
  private ground = 0;
  /** How deep they stand in water (m). */
  depth = 0;
  /** Getting out of the water over the wall beside it. */
  private climbing = false;
  /** The shop of more floors they are in, and which floor (see sim/Storeys). */
  private shop: Mart | null = null;
  readonly floors: Floors = groundFloor();
  /** Upstairs or on the stairs of a shop. */
  get upstairs(): boolean {
    return !!this.shop && (this.floors.storey > 0 || this.floors.flight !== null);
  }

  get airborne(): boolean {
    return this.y > this.floor + 1e-3 || this.vy > 0;
  }

  /** On a footbridge, ramp, flyover or toll road. */
  onDeck = false;

  /** The cheat code SPEEDUP is on. */
  speedUp = false;

  /** Out of their depth, in a river. */
  swimming = false;
  private afloat = 0;

  /** The cheat code HIGHJUMP is on. */
  highJump = false;
  /** In the air after such a jump, or up on a roof since: what is far below is not in the way. */
  private high = false;

  /** Jump if standing on the ground; false when already in the air. */
  jump(world?: CollisionWorld): boolean {
    this.stopLeaning();
    if (this.seat) {
      this.standUp();
      return false;
    }
    if (this.airborne || this.down || this.depth > 0.5) return false;
    const c = CONFIG.player;
    this.vy = c.jumpSpeed;
    // Not under the ceiling of a shop, nor under a roof or an overhang.
    if (this.highJump && !this.upstairs && !world?.indoors(this.position.x, this.position.z, this.y) && !((world?.shells.roofAt(this.position.x, this.position.z) ?? 0) > this.y + ROOF_STEP)) {
      this.vy = Math.sqrt(2 * c.gravity * c.highJump);
      this.high = true;
    }
    this.human.takeOff();
    return true;
  }

  place(x: number, z: number, heading: number, y = 0): void {
    if (this.riding) {
      this.heading = heading;
      return this.getOff(x, z, y);
    }
    this.stopLeaning();
    if (this.down) this.upright();
    if (this.seat) this.seat.by = null;
    this.seat = null;
    this.human.sitAt = this.human.poise = null;
    this.vy = this.depth = 0;
    this.swimming = this.human.swims = false;
    this.y = this.floor = this.ground = y;
    this.onDeck = y > 0.5;
    this.climbing = false;
    [this.shop, this.floors.storey, this.floors.flight] = [null, 0, null];
    this.position.set(x, y, z);
    this.heading = heading;
    this.vel.set(0, 0);
    this.human.group.rotation.y = heading;
  }

  /** Strike a pose for a moment, optionally turning toward a point. */
  gesture(pose: HumanPose, seconds: number, toward?: { x: number; z: number }): void {
    this.human.pose = pose;
    this.poseHold = seconds;
    // Whistling and waving traffic about is done with the tool in hand, and a moment longer.
    if (pose === 'direct' || pose === 'stop') this.drawn = Math.max(this.drawn, seconds + 1.5);
    this.facing = toward ?? null;
  }

  /** Knocked over by a vehicle: seconds since, and the way they face, towards it. */
  down: { t: number; heading: number } | null = null;
  /** Hit once too often: they do not get up again. */
  dead = false;
  /** A vehicle that ran into them this frame, how fast, and the way it throws them. */
  struck: { by: Mover; force: number; nx: number; nz: number } | null = null;

  /** Off their feet and onto their back, away from what hit them; they get up by themselves. */
  knockDown(nx: number, nz: number, force: number): void {
    this.down = { t: 0, heading: Math.atan2(-nx, -nz) };
    const v = Math.min(6, force * 0.8);
    this.vel.set(nx * v, nz * v);
    this.human.pose = 'surprise';
    this.poseHold = CONFIG.knock.fall;
    this.facing = null;
  }

  /** Where the body lies while they are down; the feet are at `position`. */
  get lying(): { x: number; z: number; r: number } | null {
    return this.down && { x: this.position.x - Math.sin(this.heading) * 0.95, z: this.position.z - Math.cos(this.heading) * 0.95, r: 0.45 };
  }

  /** People walked into this frame (to startle). */
  readonly bumped: Array<{ x: number; z: number; r: number }> = [];

  update(dt: number, move: MoveInput, forward: THREE.Vector3, right: THREE.Vector3, world: CollisionWorld, movers: readonly Mover[], carts: readonly OBB[] = [], people: ReadonlyArray<{ x: number; z: number; r: number; y?: number }> = []): void {
    this.bumped.length = 0;
    this.struck = null;
    // With SPEEDUP one frame can cover more than a thin wall: in short steps nothing is run through.
    const n = Math.max(1, Math.ceil((this.speed * dt) / 0.3 - 1e-6));
    for (let i = 0; i < n; i++) this.advance(dt / n, move, forward, right, world, movers, carts, people);
  }

  private advance(dt: number, move: MoveInput, forward: THREE.Vector3, right: THREE.Vector3, world: CollisionWorld, movers: readonly Mover[], carts: readonly OBB[], people: ReadonlyArray<{ x: number; z: number; r: number; y?: number }>): void {
    this.running = false;
    const c = CONFIG.player;
    if (this.down) move = { x: 0, y: 0, sprint: false };
    if (this.seat) {
      // Any move gets up again; so does the seat's map tile going away.
      if (Math.hypot(move.x, move.y) > 0.2 || !world.hasSeat(this.seat)) this.standUp();
      else return this.updateSeated(dt);
    }
    if (this.leanSpot) {
      if (Math.hypot(move.x, move.y) > 0.2) this.stopLeaning();
      else return this.updateLeaning(dt);
    }
    // Wading is slow going.
    const sprint = move.sprint && this.poseHold <= 0;
    this.running = sprint && Math.hypot(move.x, move.y) > 0.2;
    const max = (sprint ? (this.speedUp ? c.speedUp : c.sprintSpeed) : c.speed) * (1 - 0.55 * Math.min(1, this.depth / DEEP));
    const wx = (forward.x * move.y + right.x * move.x) * max;
    const wz = (forward.z * move.y + right.z * move.x) * max;
    // Little steering in the air: the run-up carries the jump.
    // Up to the speed of SPEEDUP, and back from it, takes no longer than for a normal run.
    const quick = Math.max(1, (this.speedUp && this.running ? c.speedUp : this.speed) / c.sprintSpeed);
    const rate = (Math.hypot(wx, wz) > 0.01 ? c.accel : c.decel) * quick * dt * (this.airborne ? 0.2 : 1);
    const dx = wx - this.vel.x;
    const dz = wz - this.vel.y;
    const d = Math.hypot(dx, dz);
    if (d <= rate) this.vel.set(wx, wz);
    else this.vel.set(this.vel.x + (dx / d) * rate, this.vel.y + (dz / d) * rate);

    if (!this.airborne && (this.floor <= STEP_TOP || this.onDeck)) this.high = false;
    const over = (height: number) => this.high && this.y > height;
    // A jump carries them over a crash barrier or the low wall of a flyover; the railing of a footbridge is too high.
    const vault = this.airborne || this.y < this.floor - 0.01 ? 0.38 : 0;
    const before = { x: this.position.x, z: this.position.z };
    const p = { x: before.x + this.vel.x * dt, z: before.z + this.vel.y * dt };
    // The wall along water is jumped onto or over from land, and climbed from the water.
    const wading = this.depth > 0.1 || this.climbing;
    // A dam is higher than they jump: with the hands on top they pull themselves up.
    const clamber = this.airborne || this.y < this.floor - 0.01 ? 0.7 : 0;
    for (let i = 0; i < 2; i++) {
      for (const m of movers) {
        if (Math.abs(m.axle.x - p.x) > 6 || Math.abs(m.axle.z - p.z) > 6 || Math.abs(m.y - this.y) > LEVEL || over(m.y + m.def.height)) continue;
        const push = circleVsObb(p.x, p.z, c.radius, m.body());
        if (push) {
          // Only what the vehicle does counts: running into a standing one hurts nobody.
          const l = Math.hypot(push.x, push.z) || 1, nx = push.x / l, nz = push.z / l;
          const force = m.v * (Math.sin(m.axle.h) * nx + Math.cos(m.axle.h) * nz);
          if (!this.down && force > CONFIG.knock.speed && force > (this.struck?.force ?? 0)) this.struck = { by: m, force, nx, nz };
          p.x += push.x;
          p.z += push.z;
        }
      }
      for (const b of carts) {
        if (over(2.5) || this.y > LEVEL) break;
        const push = circleVsObb(p.x, p.z, c.radius, b);
        if (push) {
          p.x += push.x;
          p.z += push.z;
        }
      }
      // Nobody is walked through: shoulders meet and the attendant stops.
      for (const o of people) {
        if (over((o.y ?? 0) + 2) || Math.abs((o.y ?? 0) - this.y) > LEVEL) continue;
        const dx = p.x - o.x, dz = p.z - o.z;
        const d = Math.hypot(dx, dz);
        const min = c.radius + o.r;
        if (d >= min || d < 1e-4) continue;
        p.x += (dx / d) * (min - d);
        p.z += (dz / d) * (min - d);
        if (!this.bumped.includes(o)) this.bumped.push(o);
      }
      // What the feet are already above (a stool, a bench) is no obstacle.
      world.resolve(p, c.radius, this.y, this.y + vault, before);
      if (!this.upstairs && this.y < 3) world.resolveDoors(p, c.radius, before);
      if (!wading) world.resolveWalls(p, c.radius, this.y + clamber);
    }
    // After a very high jump: not into the side of a roof, a tower or whatever else stands up there.
    if (this.high) {
      const roof = (x: number, z: number) => world.shells.roofAt(x, z) > this.y + ROOF_STEP;
      if (!roof(before.x, before.z) && roof(p.x, p.z)) {
        const free = [{ x: p.x, z: before.z }, { x: before.x, z: p.z }].find((q) => !roof(q.x, q.z) && !world.entered(before, q, this.y)) ?? before;
        [p.x, p.z] = [free.x, free.z];
      }
    }
    // Up on a deck the sea below is no matter; a closed city border is.
    if (!this.onDeck || this.y < 1) world.ashore(before, p, c.radius);
    else if (world.barred?.(p.x, p.z)) [p.x, p.z] = [before.x, before.z];
    // In a shop of more floors: up and down its stairs, and no stepping into the well or through the floor.
    const inShop = world.indoors(p.x, p.z, this.y);
    if (inShop?.storeys && inShop.storeys > 1) this.shop = inShop;
    else if (!this.upstairs) this.shop = null;
    let upY: number | null = null;
    if (this.shop) {
      for (const q of [p, { x: p.x, z: before.z }, { x: before.x, z: p.z }, before]) {
        const f = { ...this.floors }, s = stand(this.shop, q, f);
        if (!s.ok && q !== before) continue;
        [p.x, p.z, this.floors.storey, this.floors.flight] = [q.x, q.z, f.storey, f.flight];
        upY = s.y;
        break;
      }
      if (!this.upstairs) upY = null;
    }
    // Stand on low things: land on top after a jump, drop when walking off.
    // Raised pavements: step up and down the kerb instead of wading through it.
    const deck = this.upstairs ? null : world.decks.heightAt(p.x, p.z, this.y);
    this.onDeck = deck !== null;
    this.depth = over(1) || (deck ?? 0) > 0.5 ? 0 : world.depthAt(p.x, p.z);
    // No ground under the feet in a river: afloat, up and down a little.
    this.swimming = this.depth > AFLOAT;
    if (this.swimming) this.depth = AFLOAT + Math.sin((this.afloat += dt * 2.2)) * 0.03;
    const wall = this.upstairs ? 0 : world.wallTop(p.x, p.z, c.radius, wading ? Infinity : this.y + clamber);
    this.climbing = wading && wall > this.y + 0.06;
    if (wall && !this.climbing) this.depth = 0; // on top of it
    if (wall) this.swimming = false;
    this.human.swims = this.swimming && !this.airborne;
    this.ground = Math.max(world.surfaceAt(p.x, p.z) - this.depth, deck ?? -Infinity);
    this.floor = Math.max(wall || -Infinity, this.depth > 0 ? this.ground : Math.max(world.floorAt(p.x, p.z, c.radius, this.y), this.ground));
    if (this.high) {
      const roof = world.shells.roofAt(p.x, p.z);
      this.floor = Math.max(this.floor, world.roofAt(p.x, p.z, this.y) || -Infinity, roof > 0 && roof <= this.y + ROOF_STEP ? roof : -Infinity);
    }
    this.floor = Math.max(this.floor, world.decks.railTop(p.x, p.z, c.radius, this.y + vault) || -Infinity); // none: nothing to stand on, not the height 0
    if (upY !== null) this.ground = this.floor = upY;
    if (this.vy === 0 && Math.abs(this.y - this.floor) <= 0.2) this.y = this.floor;
    // Out of the water onto a street or deck over it: climbing up.
    else if (this.vy <= 0 && this.y < this.floor) this.y = Math.min(this.floor, this.y + 4.5 * dt);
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

    this.endGesture(dt);
    const want = this.down ? this.down.heading : this.vel.length() > 0.25 ? Math.atan2(this.vel.x, this.vel.y) : this.facing ? Math.atan2(this.facing.x - p.x, this.facing.z - p.z) : this.heading;
    const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += diff * (1 - Math.exp(-c.turnRate * dt));
    this.human.group.rotation.y = this.heading;
    if (this.down) this.lie(dt);
    this.animate(dt, this.down ? 0 : real, this.down ? 0 : diff * 0.5);
  }

  /** A gesture lasts its time, on foot, seated or leaning. */
  private endGesture(dt: number): void {
    this.poseHold -= dt;
    if (this.poseHold > 0) return;
    this.human.pose = 'stand';
    this.facing = null;
  }

  /** Going down, lying flat on the back, sitting up and getting to their feet (see world/GetUp). */
  private lie(dt: number): void {
    const d = this.down!, { fall, lie, rise } = CONFIG.knock;
    d.t = this.dead ? Math.min(d.t + dt, fall + lie * 0.9) : d.t + dt;
    if (d.t >= fall + lie + rise) return this.upright();
    this.human.floor = floorStage(d.t);
  }

  private upright(): void {
    this.down = null;
    this.dead = false;
    this.human.floor = null;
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
    this.endGesture(dt);
    this.animate(dt, l.t < 1 ? 0.6 * (1 - k) : 0, 0);
  }

  private updateSeated(dt: number): void {
    const s = this.seat!;
    const f = this.sitFrom;
    f.t = Math.min(1, f.t + dt / 0.45);
    const k = f.t * f.t * (3 - 2 * f.t);
    this.vy = 0;
    this.y = this.floor = this.ground;
    this.position.set(f.x + (s.x - f.x) * k, this.ground, f.z + (s.z - f.z) * k);
    this.human.sitAt = s.y - this.ground;
    const turn = Math.atan2(Math.sin(s.heading - f.heading), Math.cos(s.heading - f.heading));
    this.heading = f.heading + turn * Math.min(1, k * 1.3);
    this.human.group.rotation.y = this.heading;
    this.human.air = false;
    this.endGesture(dt);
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

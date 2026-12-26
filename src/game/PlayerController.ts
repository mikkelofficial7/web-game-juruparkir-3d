// The parking attendant: camera-relative movement with acceleration, collision
// against buildings, props and vehicles, and pose selection.

import * as THREE from 'three';
import type { CollisionWorld, Seat, Spot } from '../sim/CollisionWorld';
import type { Mover } from '../sim/Mover';
import { circleVsObb, type OBB } from '../sim/obb';
import { castModel, loadModel, restModel } from '../world/Cast';
import type { DecalSide } from '../world/Decal';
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

/** The hand flag of the special costumes, in metres: about as long as the lightstick. */
const FLAG_W = 0.2;
const FLAG_H = 0.135;
const HELD_TILT = new THREE.Quaternion();
const HELD_E = new THREE.Euler();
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
    this.setLook(outfit.look, outfit.tag, outfit.attribute, name);
  }

  private buildHuman(look: HumanLook, tag: string, attribute: OutfitAttribute, name: string): Human {
    const human = new Human(look, this.material);
    if (human.modelled) {
      this.dress(human, look, tag, name);
      human.rightHand.add(this.buildProp(attribute, human.palm));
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
    human.rightHand.add(this.buildProp(attribute, human.palm));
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

  /** What the right hand holds, how far it tips (radians), and the flag's cloth and how long it has been blowing. */
  private held: { prop: THREE.Group; forward: number; side: number; cloth: THREE.Mesh | null; t: number } | null = null;

  /** Move the body, then keep the stick, baton or flag pointing up whatever the arm does. */
  private animate(dt: number, speed: number, turn: number): void {
    this.human.update(dt, speed, turn);
    const f = this.held;
    if (!f?.prop.parent) return;
    f.prop.parent.getWorldQuaternion(HELD_Q).invert();
    // Leaning back with folded arms, it tips further forward, clear of the face.
    HELD_TILT.setFromEuler(HELD_E.set(f.forward + 0.35 * (this.leanSpot?.t ?? 0), 0, f.side));
    this.human.group.getWorldQuaternion(f.prop.quaternion).multiply(HELD_TILT).premultiply(HELD_Q);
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

  /** A pole with a cloth split along the diagonal, red above and orange below. */
  private buildFlag(palm: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, -palm, 0.02);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0085, 0.41, 10), new THREE.MeshStandardMaterial({ color: 0xb98d55, roughness: 0.75 }));
    pole.position.y = 0.165;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 8), new THREE.MeshStandardMaterial({ color: 0xe3ac34, roughness: 0.35, metalness: 0.6 }));
    knob.position.y = 0.375;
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
    cloth.position.set(-0.006, 0.362 - FLAG_H / 2, 0);
    cloth.frustumCulled = false; // its shape changes every frame
    for (const m of [pole, cloth]) m.castShadow = true;
    g.add(pole, knob, cloth);
    this.held = { prop: g, forward: 0.35, side: 0.2, cloth, t: 0 };
    return g;
  }

  /** Held firmly in the right hand: a glowing parking lightstick, a security baton or a flag. */
  private buildProp(attribute: OutfitAttribute, palm: number): THREE.Group {
    if (attribute === 'flag') return this.buildFlag(palm);
    const g = new THREE.Group();
    g.position.set(0, -palm, 0.02);
    this.held = { prop: g, forward: 0.4, side: 0.1, cloth: null, t: 0 };
    const tube = (r: number, h: number, y: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat);
      m.position.y = y - 0.045; // the fist closes round the middle of the grip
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
    human.pieces.forEach(disposeMesh);
    human.chest.traverse(disposeMesh);
    human.rightHand.traverse(disposeMesh);
  }

  private asked = 0;

  /** Change into an outfit; until its model has arrived, the attendant stays as they are. */
  setLook(look: HumanLook, tag: string, attribute: OutfitAttribute, name: string): void {
    const ask = ++this.asked;
    const swap = (): void => {
      if (ask === this.asked) this.wear(look, tag, attribute, name);
    };
    if (!look.model || castModel(look.model)) swap();
    else void loadModel(look.model).then(swap);
  }

  /** Swaps the attendant's uniform without disturbing its placement in the world. */
  private wear(look: HumanLook, tag: string, attribute: OutfitAttribute, name: string): void {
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
    if (prev.look.model !== look.model) restModel(prev.look.model);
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

  /** Riding a borrowed bike: seated on it, hands on the bars. */
  riding = false;

  /** Sit where the bike's saddle is this frame; `saddle` places the body and tells how to sit. */
  rideOn(saddle: (at: THREE.Object3D) => Human['mount'] | null, heading: number): void {
    if (!this.riding) {
      this.stopLeaning();
      if (this.seat) this.standUp();
      this.riding = true;
      this.vel.set(0, 0);
      this.y = this.vy = this.floor = 0;
      this.poseHold = 0;
      this.facing = null;
      this.human.air = false;
    }
    const mount = saddle(this.human.group);
    if (mount) this.human.mount = mount;
    this.human.pose = 'ride';
    this.heading = heading;
    // Both hands are on the bars: the stick, baton or flag is put away.
    if (this.held) this.held.prop.visible = false;
    this.human.update(0, 0);
  }

  /** Off the bike, standing at (x, z). */
  getOff(x: number, z: number): void {
    this.riding = false;
    if (this.held) this.held.prop.visible = true;
    this.human.pose = 'stand';
    this.human.group.rotation.set(0, 0, 0);
    this.place(x, z, this.heading);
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
    if (this.riding) {
      this.heading = heading;
      return this.getOff(x, z);
    }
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

// In-world feedback: the bay on offer, reserved bays, parking results, and
// badges above vehicles that want something.

import * as THREE from 'three';
import type { ParkingManager, ParkingBay } from '../game/ParkingManager';
import type { Vehicle } from '../game/Vehicle';

const RESERVED = new THREE.Color(0x4aa3ff);
const OFFER = new THREE.Color(0x3ddc84);
const BAD = new THREE.Color(0xff5a3c);

type BadgeKind = 'direct' | 'pay' | 'fix';

class Badge {
  readonly sprite: THREE.Sprite;
  private canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private key = '';

  constructor() {
    this.canvas.width = this.canvas.height = 128;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    this.sprite.renderOrder = 10;
  }

  draw(kind: BadgeKind, ratio: number): void {
    const step = Math.round(ratio * 40);
    const key = kind + step;
    if (key === this.key) return;
    this.key = key;
    const c = this.canvas.getContext('2d')!;
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(14,20,28,0.9)';
    c.beginPath();
    c.arc(64, 64, 52, 0, Math.PI * 2);
    c.fill();
    const col = kind === 'pay' ? '#ffd166' : kind === 'fix' ? '#ff8a5c' : ratio > 0.5 ? '#45e08a' : ratio > 0.25 ? '#ffc04d' : '#ff6a58';
    c.lineWidth = 11;
    c.strokeStyle = 'rgba(255,255,255,0.16)';
    c.beginPath();
    c.arc(64, 64, 52, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = col;
    c.beginPath();
    c.arc(64, 64, 52, -Math.PI / 2, -Math.PI / 2 + (step / 40) * Math.PI * 2);
    c.stroke();
    c.fillStyle = col;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 ${kind === 'pay' ? 44 : 60}px Arial`;
    c.fillText(kind === 'pay' ? 'Rp' : kind === 'fix' ? '!' : 'P', 64, 67);
    this.tex.needsUpdate = true;
  }

  dispose(): void {
    this.sprite.removeFromParent();
    this.sprite.material.dispose();
    this.tex.dispose();
  }
}

export class LotMarkers {
  readonly group = new THREE.Group();
  private fills = new Map<ParkingBay, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private flash = new Map<ParkingBay, { color: THREE.Color; left: number }>();
  private badges = new Map<Vehicle, Badge>();
  private t = 0;

  constructor(parking: ParkingManager) {
    for (const bay of parking.bays) {
      const { x, z, h, hw, hl } = bay.def.box;
      const g = new THREE.PlaneGeometry(hw * 2 - 0.1, hl * 2 - 0.1).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -50 }));
      m.position.set(x, 0.038, z);
      m.rotation.y = h;
      m.visible = false;
      this.fills.set(bay, m);
      this.group.add(m);
    }
  }

  result(bay: ParkingBay, good: boolean): void {
    this.flash.set(bay, { color: good ? OFFER : BAD, left: 1.6 });
  }

  update(dt: number, offer: ParkingBay | null, vehicles: readonly Vehicle[]): void {
    this.t += dt;
    for (const [bay, m] of this.fills) {
      const f = this.flash.get(bay);
      let opacity = 0;
      if (f) {
        m.material.color.copy(f.color);
        opacity = 0.6 * Math.min(1, f.left);
        f.left -= dt;
        if (f.left <= 0) this.flash.delete(bay);
      } else if (bay === offer) {
        m.material.color.copy(OFFER);
        opacity = 0.34 + Math.sin(this.t * 5) * 0.12;
      } else if (bay.status === 'reserved') {
        m.material.color.copy(RESERVED);
        opacity = 0.2;
      }
      m.material.opacity = opacity;
      m.visible = opacity > 0.01;
    }
    for (const v of vehicles) {
      const need = v.needsAction();
      let b = this.badges.get(v);
      if (!need) {
        if (b) {
          b.dispose();
          this.badges.delete(v);
        }
        continue;
      }
      if (!b) {
        this.badges.set(v, (b = new Badge()));
        this.group.add(b.sprite);
      }
      b.draw(need, need === 'direct' ? v.patienceRatio : 1);
      const p = v.position;
      const rider = v.def.type === 'motorcycle' ? 0.75 : 0;
      b.sprite.position.set(p.x, v.def.height + rider + 0.6 + Math.sin(this.t * 2.4) * 0.05, p.z);
      b.sprite.scale.setScalar(0.62);
    }
    for (const [v, b] of this.badges) {
      if (vehicles.includes(v)) continue;
      b.dispose();
      this.badges.delete(v);
    }
  }
}

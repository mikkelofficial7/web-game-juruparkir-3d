// Turns vehicle definitions into geometry, once per model, and holds the
// materials they share. The shapes are built in CarModel.ts and BikeModel.ts.

import * as THREE from 'three';
import type { VehicleDef } from '../game/Fleet';
import { wearOf } from '../game/Damage';
import type { Mover } from '../sim/Mover';
import { bajajModel } from './BajajModel';
import { bikeBatches } from './BikeModel';
import { carModel } from './CarModel';
import { FLEET_SHAPES } from './FleetShapes';
import { MeshBatch, rgb, type RGB } from './MeshBatch';
import type { Materials } from './Materials';
import { dentedParts } from './VehicleDamage';
import { glassMaterial, lampMaterial, paintMaterial, tailMaterial, trimMaterial } from './MotorSkin';

type V3 = [number, number, number];
export interface VehicleParts {
  paint: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  glass: THREE.BufferGeometry | null;
  decals: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  lamp: THREE.BufferGeometry;
  wheel: THREE.BufferGeometry;
  /** For every wheel after the steered ones, when it differs. */
  wheelRear?: THREE.BufferGeometry;
  wheels: V3[]; // x, y, z; front wheels first
  /** How many of them steer; by default two on cars, one on bikes. */
  steered?: number;
  plates: Array<{ y: number; z: number; w: number; front: boolean }>;
  /** An angkot: where the code of its line is shown, facing `h` (0: forward), `w` m wide. */
  codes?: Array<{ at: V3; h: number; w: number }>;
  seat?: V3;
  /** How the rider sits: lean forward, feet drawn back (0..1), and the left grip seen from the seat. */
  ride?: { lean: number; feet: number; grip?: V3 };
  /** Police light bar: the red and the blue half, flashed in turn. */
  /** Where smoke comes from. */
  engine?: V3;
  /** How far the front may be pushed in: bonnet or flat face (m). */
  nose?: number;
  /** Only on a model without it: the bonnet, or the panel over the engine or radiator, and where it was. */
  lid?: { geo: THREE.BufferGeometry; at: V3 };
  beacon?: { red: THREE.BufferGeometry; blue: THREE.BufferGeometry };
}

const W: RGB = [1, 1, 1];

/** A parked motorbike as one prop: painted body and everything else. */
export function parkedBike(def: VehicleDef, color: number, body: MeshBatch, rest: MeshBatch, lens: MeshBatch, decals: MeshBatch): void {
  const p = bikeBatches(def);
  body.append(p.paint, [0, 0, 0], rgb(color));
  rest.append(p.trim);
  rest.append(p.tail, [0, 0, 0], rgb(0x9a1a16));
  lens.append(p.lamp);
  decals.append(p.decals);
  p.wheels.forEach((w, i) => rest.append(i ? p.wheelRear : p.wheel, w));
}

function motorbike(d: VehicleDef): VehicleParts {
  const p = bikeBatches(d);
  return { ...p, engine: [0, 0.55, 0.05], paint: p.paint.build(), trim: p.trim.build(), glass: null, decals: p.decals.build(), tail: p.tail.build(), lamp: p.lamp.build(), wheel: p.wheel.build(), wheelRear: p.wheelRear.build() };
}

export class VehicleFactory {
  private parts = new Map<string, VehicleParts>();
  private paints = new Map<number, THREE.MeshStandardMaterial>();
  private plates: THREE.BufferGeometry[] = [];
  readonly tailOff = tailMaterial(0x9c1613, 0x300402, 1);
  readonly beaconOff = new THREE.MeshStandardMaterial({ color: 0x5a5e66, roughness: 0.2, transparent: true, opacity: 0.85 });
  readonly beaconRed = new THREE.MeshStandardMaterial({ color: 0xff2a20, emissive: 0xff1a10, emissiveIntensity: 3 });
  readonly beaconBlue = new THREE.MeshStandardMaterial({ color: 0x2a6bff, emissive: 0x1050ff, emissiveIntensity: 3 });
  readonly tailOn = tailMaterial(0xff3b2a, 0xff2414, 1.8);
  readonly trim = trimMaterial();
  /** All that is left of a wreck: scorched metal. */
  readonly burnt = new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.95, metalness: 0.1 });
  readonly scorched = paintMaterial(0x4a3b31, 1.5);
  readonly glass = glassMaterial();
  readonly lamp = lampMaterial(false);
  /** Headlights and tail lights switched on after dark, and the beam on the road ahead. */
  readonly lampOn = lampMaterial(true);
  readonly tailNight = tailMaterial(0xa01a15, 0xff1a10, 0.34);
  readonly beam = (() => {
    const b = new MeshBatch();
    b.quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, 0, 0], [-0.5, 0, 0], [0.62, 0.58, 0.48]);
    return b.build();
  })();

  constructor(readonly mats: Materials) {
    for (let i = 0; i < 32; i++) {
      const b = new MeshBatch();
      const u = (i % 4) / 4, v = 1 - (Math.floor(i / 4) + 1) / 8;
      b.quad([-0.5, -0.25, 0], [0.5, -0.25, 0], [0.5, 0.25, 0], [-0.5, 0.25, 0], W, [u, v, u + 0.25, v, u + 0.25, v + 0.125, u, v + 0.125]);
      this.plates.push(b.build());
    }
  }

  get(def: VehicleDef): VehicleParts {
    let p = this.parts.get(def.label);
    if (!p) this.parts.set(def.label, (p = this.build(def, false)));
    return p;
  }

  private build(def: VehicleDef, open: boolean): VehicleParts {
    return def.type === 'motorcycle' ? motorbike(def) : def.trike ? bajajModel(def, open) : carModel(def, FLEET_SHAPES[def.model], open);
  }

  /** The model as its crashes left it; each state is made once, the first time it is needed. */
  damaged(def: VehicleDef, m: Mover): VehicleParts {
    const w = wearOf(m);
    if (!w.front && !w.rear && !w.open) return this.get(def);
    const key = `${def.label}|${w.front}${w.rear}${+w.open}`;
    let p = this.parts.get(key);
    if (!p) {
      const whole = `${def.label}|00${+w.open}`;
      const base = w.open ? this.parts.get(whole) ?? this.build(def, true) : this.get(def);
      if (w.open) this.parts.set(whole, base);
      p = w.front || w.rear ? dentedParts(base, def, w.front, w.rear) : base;
      this.parts.set(key, p);
    }
    return p;
  }

  /** Body paint; `grime` 0..2 picks how long since the last wash (clean, dusty, filthy). */
  paint(color: number, grime = 1): THREE.MeshStandardMaterial {
    const key = color * 4 + grime;
    let m = this.paints.get(key);
    if (!m) this.paints.set(key, (m = paintMaterial(color, [0.45, 0.8, 1.15][grime])));
    return m;
  }

  /** The board with the code of an angkot's line, 1 m wide: one geometry for all. */
  readonly codeSign = (() => {
    const b = new MeshBatch();
    b.quad([-0.5, -0.19, 0], [0.5, -0.19, 0], [0.5, 0.19, 0], [-0.5, 0.19, 0], W, [0, 0, 1, 0, 1, 1, 0, 1]);
    return b.build();
  })();
  private codes = new Map<string, THREE.MeshStandardMaterial>();
  /** The code painted as on a real one: black on white for an angkot, white on blue for a Jeklungko. Made when first seen. */
  codeMat(code: string, jak: boolean): THREE.MeshStandardMaterial {
    const key = `${+jak}${code}`;
    let m = this.codes.get(key);
    if (m) return m;
    const c = document.createElement('canvas');
    [c.width, c.height] = [256, 98];
    const g = c.getContext('2d')!;
    g.fillStyle = jak ? '#1450b4' : '#f4f2ea';
    g.fillRect(0, 0, 256, 98);
    g.strokeStyle = jak ? '#ffffff' : '#1d1d1d';
    g.lineWidth = 6;
    g.strokeRect(5, 5, 246, 88);
    g.fillStyle = jak ? '#ffffff' : '#141414';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 74;
    do g.font = `800 ${size}px "Arial Black", Arial, sans-serif`; while (g.measureText(code).width > 226 && (size -= 4) > 30);
    g.fillText(code, 128, 52);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 2;
    this.codes.set(key, (m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    return m;
  }

  plate(n: number, yellow = false): THREE.BufferGeometry {
    return this.plates[(n % 16) + (yellow ? 16 : 0)];
  }
}

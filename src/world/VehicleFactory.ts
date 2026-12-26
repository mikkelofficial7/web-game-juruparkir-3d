// Turns vehicle definitions into geometry, once per model, and holds the
// materials they share. The shapes are built in CarModel.ts and BikeModel.ts.

import * as THREE from 'three';
import type { VehicleDef } from '../game/Fleet';
import { bikeBatches } from './BikeModel';
import { carModel } from './CarModel';
import { FLEET_SHAPES } from './FleetShapes';
import { MeshBatch, rgb, type RGB } from './MeshBatch';
import type { Materials } from './Materials';
import { tintGlow } from './SurfaceSkin';
import { skin } from './VehicleSkin';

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
  plates: Array<{ y: number; z: number; w: number; front: boolean }>;
  seat?: V3;
  /** How the rider sits: lean forward, feet drawn back (0..1), and the left grip seen from the seat. */
  ride?: { lean: number; feet: number; grip?: V3 };
  /** Police light bar: the red and the blue half, flashed in turn. */
  beacon?: { red: THREE.BufferGeometry; blue: THREE.BufferGeometry };
}

const W: RGB = [1, 1, 1];

/** A parked motorbike as one prop: painted body and everything else. */
export function parkedBike(def: VehicleDef, color: number, body: MeshBatch, rest: MeshBatch, decals: MeshBatch): void {
  const p = bikeBatches(def);
  body.append(p.paint, [0, 0, 0], rgb(color));
  rest.append(p.trim);
  rest.append(p.tail, [0, 0, 0], rgb(0x9a1a16));
  rest.append(p.lamp);
  decals.append(p.decals);
  p.wheels.forEach((w, i) => rest.append(i ? p.wheelRear : p.wheel, w));
}

function motorbike(d: VehicleDef): VehicleParts {
  const p = bikeBatches(d);
  return { ...p, paint: p.paint.build(), trim: p.trim.build(), glass: null, decals: p.decals.build(), tail: p.tail.build(), lamp: p.lamp.build(), wheel: p.wheel.build(), wheelRear: p.wheelRear.build() };
}

export class VehicleFactory {
  private parts = new Map<string, VehicleParts>();
  private paints = new Map<number, THREE.MeshStandardMaterial>();
  private plates: THREE.BufferGeometry[] = [];
  readonly tailOff = new THREE.MeshStandardMaterial({ color: 0x8c1512, roughness: 0.3, emissive: 0x300402 });
  readonly beaconOff = new THREE.MeshStandardMaterial({ color: 0x5a5e66, roughness: 0.2, transparent: true, opacity: 0.85 });
  readonly beaconRed = new THREE.MeshStandardMaterial({ color: 0xff2a20, emissive: 0xff1a10, emissiveIntensity: 3 });
  readonly beaconBlue = new THREE.MeshStandardMaterial({ color: 0x2a6bff, emissive: 0x1050ff, emissiveIntensity: 3 });
  readonly tailOn = new THREE.MeshStandardMaterial({ color: 0xff3b2a, roughness: 0.3, emissive: 0xff2414, emissiveIntensity: 1.8 });
  readonly trim = skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, envMapIntensity: 0.8 }), 'trim', 0.6);
  readonly glass = skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.55, envMapIntensity: 1.6 }), 'glass', 0.5);
  readonly lamp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2, envMapIntensity: 1.2 });
  /** Headlights and tail lights switched on after dark, and the beam on the road ahead. */
  readonly lampOn = tintGlow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, emissive: 0xffffff, emissiveIntensity: 2.6 }));
  readonly tailNight = new THREE.MeshStandardMaterial({ color: 0xa01a15, roughness: 0.3, emissive: 0xff1a10, emissiveIntensity: 0.32 });
  readonly beam = (() => {
    const b = new MeshBatch();
    b.quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, 0, 0], [-0.5, 0, 0], [0.62, 0.58, 0.48]);
    return b.build();
  })();

  constructor(readonly mats: Materials) {
    for (let i = 0; i < 16; i++) {
      const b = new MeshBatch();
      const u = (i % 4) / 4, v = 1 - (Math.floor(i / 4) + 1) / 4;
      b.quad([-0.5, -0.25, 0], [0.5, -0.25, 0], [0.5, 0.25, 0], [-0.5, 0.25, 0], W, [u, v, u + 0.25, v, u + 0.25, v + 0.25, u, v + 0.25]);
      this.plates.push(b.build());
    }
  }

  get(def: VehicleDef): VehicleParts {
    let p = this.parts.get(def.label);
    if (!p) this.parts.set(def.label, (p = def.type === 'motorcycle' ? motorbike(def) : carModel(def, FLEET_SHAPES[def.model])));
    return p;
  }

  /** Body paint; `grime` 0..2 picks how long since the last wash (clean, dusty, filthy). */
  paint(color: number, grime = 1): THREE.MeshStandardMaterial {
    const key = color * 4 + grime;
    let m = this.paints.get(key);
    if (!m) this.paints.set(key, (m = skin(new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.17, metalness: 0.3, envMapIntensity: 1.15 }), 'paint', [0.45, 0.8, 1.15][grime])));
    return m;
  }

  plate(n: number): THREE.BufferGeometry {
    return this.plates[n % 16];
  }
}

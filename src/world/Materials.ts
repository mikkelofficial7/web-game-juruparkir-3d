// The complete set of shared materials. Colour variety comes from vertex
// colours, so the whole world renders with about a dozen programs.

import * as THREE from 'three';
import { createTextures } from './Textures';
import { personSkin } from './VehicleSkin';

export function createMaterials() {
  const t = createTextures();
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...o });
  // Ground layers are nearly coplanar; polygon offset keeps their order stable.
  const layer = (o: THREE.MeshStandardMaterialParameters, k: number) => std({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 6, ...o });
  return {
    tex: t,
    ground: std({ map: t.ground, roughness: 1 }),
    grass: layer({ map: t.grass, roughness: 1 }, 1),
    water: layer({ roughness: 0.12, metalness: 0.1 }, 1),
    path: layer({ map: t.paving }, 2),
    asphalt: layer({ map: t.asphalt, roughness: 0.94, bumpMap: t.asphalt, bumpScale: 0.6 }, 3),
    paint: layer({ roughness: 0.75 }, 6),
    paving: std({ map: t.paving, bumpMap: t.paving, bumpScale: 0.8 }),
    plaster: std({ map: t.plaster, roughness: 0.93 }),
    tiles: std({ map: t.tiles, roughness: 0.85, bumpMap: t.tiles, bumpScale: 2 }),
    metal: std({ map: t.metal, roughness: 0.55, metalness: 0.35 }),
    trim: std({ roughness: 0.78 }),
    bark: std({ map: t.bark, bumpMap: t.bark, bumpScale: 2.5, roughness: 0.97 }),
    palmBark: std({ map: t.palmBark, bumpMap: t.palmBark, bumpScale: 2, roughness: 0.95 }),
    stem: std({ map: t.stem, roughness: 0.75 }),
    concrete: std({ map: t.concrete, bumpMap: t.concrete, bumpScale: 0.8, roughness: 0.92 }),
    galv: std({ map: t.galv, roughness: 0.45, metalness: 0.45 }),
    door: std({ map: t.door, roughness: 0.62 }),
    booth: std({ map: t.booth, roughness: 0.55, metalness: 0.3 }),
    warung: std({ map: t.warung, roughness: 0.6 }),
    gate: std({ map: t.gate, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.35 }),
    shutter: std({ map: t.shutter, roughness: 0.5, metalness: 0.4 }),
    glass: std({ roughness: 0.08, metalness: 0.25, envMapIntensity: 1.25 }),
    signs: std({ map: t.signs, roughness: 0.55 }),
    decals: std({ map: t.decals, roughness: 0.45, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }),
    shelves: std({ map: t.shelves, roughness: 0.8, emissiveMap: t.shelves, emissive: 0xffffff, emissiveIntensity: 0.35 }),
    leaves: std({ map: t.leaves, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82 }),
    frond: std({ map: t.frond, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }),
    plates: std({ map: t.plates, roughness: 0.5 }),
    // People: skin, cloth and hair worked out in the shader (see personSkin).
    skinned: personSkin(std({ roughness: 0.82 })),
    lamp: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.18 }),
    blob: new THREE.MeshBasicMaterial({ map: t.blob, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
export type MaterialKey = Exclude<keyof Materials, 'tex' | 'blob'>;

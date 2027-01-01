// The complete set of shared materials. Colour variety comes from vertex
// colours, so the whole world renders with about a dozen programs.

import * as THREE from 'three';
import { createTextures } from './Textures';
import { foliage, NIGHT, surface, tintGlow } from './SurfaceSkin';
import { lampMaterial, paintMaterial, trimMaterial } from './MotorSkin';
import { personSkin } from './PersonSkin';
import { decorMaterial } from './DecorSkin';
import { bagMaterial } from './BagSkin';
import { TOMB_SHEET } from './TombArt';

/** Ground layers, bottom to top: open land (lawn), kept grass, paths, streets, basins, (free), paint, dirt on it. */
const GROUND_LAYERS = 7;

export function createMaterials() {
  const t = createTextures();
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...o });
  // Layers lying on something raised (a roof garden, a deck): polygon offset draws them over it.
  const layer = (o: THREE.MeshStandardMaterialParameters, k: number) => std({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 6, ...o });
  // The ground itself is nearly coplanar too, but its layers are pushed back, the lowest
  // most: the order is the same, and none is ever drawn over the feet or wheels on it.
  const under = (o: THREE.MeshStandardMaterialParameters, k: number) => layer(o, k - GROUND_LAYERS);
  return {
    tex: t,
    // Open land: lawn, like the green of the map (SurfaceSkin 'ground').
    ground: surface(under({ map: t.grass, roughness: 1 }, 0), 'ground'),
    sea: surface(under({ roughness: 0.16, metalness: 0.1 }, 0), 'water'),
    // Blocks of empty land, each its own kind of ground (see Kampung).
    plot: surface(under({ map: t.grass, roughness: 1 }, 0.4), 'ground'),
    // Bare earth along water outside the built-up city: over grass and the water's edge, under paths and streets.
    bank: surface(under({ map: t.grass, roughness: 1 }, 1.2), 'ground'),
    lowTrim: surface(under({ roughness: 0.78 }, 0), 'trim'),
    lowGrass: surface(under({ map: t.grass, roughness: 1 }, 1), 'grass'),
    // A pond in a park shows through its lawn.
    lowWater: surface(under({ roughness: 0.12, metalness: 0.1 }, 1.1), 'water'),
    lowPath: surface(under({ map: t.paving }, 2), 'path'),
    setts: surface(under({ map: t.setts, bumpMap: t.setts, bumpScale: 0.6 }, 2.5), 'path'),
    lowAsphalt: surface(under({ map: t.asphalt, roughness: 0.94, bumpMap: t.asphalt, bumpScale: 0.6 }, 3), 'asphalt'),
    lowBasin: surface(under({ roughness: 0.12, metalness: 0.1 }, 4), 'water'),
    lowPaint: surface(under({ roughness: 0.75 }, 6), 'paint'),
    grass: surface(layer({ map: t.grass, roughness: 1 }, 1), 'grass'),
    water: surface(layer({ roughness: 0.12, metalness: 0.1 }, 1), 'water'),
    path: surface(layer({ map: t.paving }, 2), 'path'),
    // Water in a basin, which lies over the paving round it.
    basin: surface(layer({ roughness: 0.12, metalness: 0.1 }, 4), 'water'),
    asphalt: surface(layer({ map: t.asphalt, roughness: 0.94, bumpMap: t.asphalt, bumpScale: 0.6 }, 3), 'asphalt'),
    // Parking areas: the same asphalt, over grass but under paths and streets.
    lot: surface(under({ map: t.asphalt, roughness: 0.94, bumpMap: t.asphalt, bumpScale: 0.6 }, 1.5), 'asphalt'),
    // One with a mapped green inside it, which has to show.
    lotLow: surface(under({ map: t.asphalt, roughness: 0.94, bumpMap: t.asphalt, bumpScale: 0.6 }, 0.5), 'asphalt'),
    paint: surface(layer({ roughness: 0.75 }, 6), 'paint'),
    // Oil, tyre marks, dust and leaves lying over the paint of a parking bay.
    grime: under({ map: t.grime, roughness: 0.96, transparent: true, depthWrite: false }, 7),
    paving: surface(std({ map: t.paving, bumpMap: t.paving, bumpScale: 0.8 }), 'paving'),
    plaster: surface(std({ map: t.plaster, roughness: 0.93 }), 'plaster'),
    // Well-kept roofs: the same tiles without moss.
    cleanTiles: std({ map: t.tiles, roughness: 0.8, bumpMap: t.tiles, bumpScale: 2 }),
    tiles: surface(std({ map: t.tiles, roughness: 0.85, bumpMap: t.tiles, bumpScale: 2 }), 'tiles'),
    metal: surface(std({ map: t.metal, roughness: 0.55, metalness: 0.35 }), 'metal'),
    trim: surface(std({ roughness: 0.78 }), 'trim'),
    // Parked motorbikes: paint (coloured per bike), everything else, and their lamps.
    gloss: paintMaterial(0xffffff, 0.8),
    bike: trimMaterial(),
    lens: lampMaterial(false),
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
    glass: surface(std({ roughness: 0.08, metalness: 0.25, envMapIntensity: 1.25 }), 'glass'),
    signs: std({ map: t.signs, roughness: 0.55, emissiveMap: t.signs, emissive: 0xffffff, emissiveIntensity: 0 }),
    // Lettering of filling stations and hospitals (see PlaceArt).
    places: std({ map: t.places, roughness: 0.5, emissiveMap: t.places, emissive: 0xffffff, emissiveIntensity: 0 }),
    // Boards and signs of the big roads (see RoadArt): they throw headlights back after dark.
    roads: std({ map: t.roads, alphaTest: 0.5, roughness: 0.6, emissiveMap: t.roads, emissive: 0xffffff, emissiveIntensity: 0 }),
    // Name boards of the everyday services (see ServiceArt).
    services: std({ map: t.services, roughness: 0.6, emissiveMap: t.services, emissive: 0xffffff, emissiveIntensity: 0 }),
    // Concrete of decks, piers and ramps.
    cast: std({ map: t.cast, roughness: 0.92 }),
    // Ballast and sleepers of a railway.
    track: std({ map: t.track, bumpMap: t.track, bumpScale: 1.6, roughness: 0.96 }),
    // Wall and dome patterns of the public places (see PatternArt).
    patterns: std({ map: t.patterns, roughness: 0.72 }),
    // The same sheet with a light on behind it: shop doors, stained glass, market stalls, parking decks.
    patternsLit: std({ map: t.patterns, roughness: 0.6, emissiveMap: t.patterns, emissive: 0xffe2b0, emissiveIntensity: 0 }),
    // Graves (Tombs): their stone, and the lettering cut into it.
    stone: surface(std({ roughness: 0.4, envMapIntensity: 0.8 }), 'stone'),
    inscription: inscriptionMaterial(t.tombs),
    decals: std({ map: t.decals, roughness: 0.45, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }),
    shelves: surface(std({ map: t.shelves, roughness: 0.8, emissiveMap: t.shelves, emissive: 0xffffff, emissiveIntensity: 0.1 }), 'interior'),
    // T-shirts and trousers in the piles of the clothes shops (Shop): five views of each in five colours.
    goodsCloth: goodsMaterial('cloth'),
    goodsPants: goodsMaterial('pants'),
    // The sale boards hanging in them (see SaleArt).
    sale: std({ map: t.sale, roughness: 0.55, emissiveMap: t.sale, emissive: 0xffffff, emissiveIntensity: 0.2 }),
    // Floor, walls and ceiling of a shop to walk into, lit from its own lamps.
    room: tintGlow(std({ roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.16 })),
    // Whole shop fronts: the glazing and the lit room behind it (see ShopArt).
    fronts: surface(std({ map: t.fronts, roughness: 0.45, emissiveMap: t.fronts, emissive: 0xffffff, emissiveIntensity: 0.12 }), 'front'),
    leaves: foliage(std({ map: t.leaves, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.82 })),
    frond: foliage(std({ map: t.frond, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 })),
    plates: std({ map: t.plates, roughness: 0.5 }),
    // People: skin, cloth and hair worked out in the shader (see personSkin).
    skinned: personSkin(std({ roughness: 0.82 })),
    // Backpacks and crossbody bags (see Bags).
    bag: bagMaterial(),
    lamp: tintGlow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.18 })),
    // Decorations of a celebration, in all their stuffs (see DecorSkin).
    decor: decorMaterial(),
    // Light from lamps and shop fronts lying on the street; only seen after dark. Added light: one pass
    // is enough (three.js draws a transparent double-sided object twice otherwise, and rechecks its shader).
    pool: new THREE.MeshBasicMaterial({ map: t.glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, visible: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -50 }),
    blob: new THREE.MeshBasicMaterial({ map: t.blob, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6 }),
  };
}
/** Turn the city's lights up (1) or off (0): signs, shop interiors, lamps and what they throw on the street. */
export function lightCity(m: Materials, night: number): void {
  if (NIGHT.value === night) return;
  NIGHT.value = night;
  m.signs.emissiveIntensity = 0.62 * night;
  m.places.emissiveIntensity = 0.55 * night;
  m.roads.emissiveIntensity = 0.4 * night;
  m.services.emissiveIntensity = 0.55 * night;
  m.patternsLit.emissiveIntensity = 0.75 * night;
  m.shelves.emissiveIntensity = 0.1 + 0.8 * night;
  m.room.emissiveIntensity = 0.16 + 0.34 * night;
  for (const g of [m.goodsCloth, m.goodsPants]) g.emissiveIntensity = 0.16 + 0.34 * night;
  m.sale.emissiveIntensity = 0.2 + 0.36 * night;
  m.fronts.emissiveIntensity = 0.12 + 0.6 * night;
  m.lamp.emissiveIntensity = 0.18 + 3.2 * night;
  m.pool.opacity = night;
  m.pool.visible = night > 0;
}

/** Letters on headstones: each grave shows another person of the sheet, by where it stands. */
function inscriptionMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
  #ifdef USE_INSTANCING
    vMapUv.x += floor(fract(sin(dot(floor(instanceMatrix[3].xz * 4.0), vec2(12.9898, 78.233))) * 43758.5453) * ${TOMB_SHEET.cols}.0) / ${TOMB_SHEET.cols}.0;
  #endif`);
  };
  m.customProgramCacheKey = () => 'inscription';
  return m;
}

/** Goods of a shop: their pictures (public/goods/<name>.webp), cut out, lit a little by the shop's own lamps. */
function goodsMaterial(name: 'cloth' | 'pants'): THREE.MeshStandardMaterial {
  const t = new THREE.TextureLoader().load(`goods/${name}.webp`);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ vertexColors: true, map: t, emissiveMap: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0.16 });
}

export type Materials = ReturnType<typeof createMaterials>;
export type MaterialKey = Exclude<keyof Materials, 'tex' | 'blob'>;

/** The ground version of a material (see createMaterials): for flat pieces lying on the ground. */
export const LOW: Partial<Record<MaterialKey, MaterialKey>> = { trim: 'lowTrim', grass: 'lowGrass', water: 'lowWater', path: 'lowPath', asphalt: 'lowAsphalt', basin: 'lowBasin', paint: 'lowPaint' };

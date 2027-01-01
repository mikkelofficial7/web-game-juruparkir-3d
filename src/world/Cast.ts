// The people of the street as finished models (public/cast/*.glb): one skinned
// mesh and one texture each, on the skeleton that Human.ts moves. The attendant
// has one model per outfit (mc-*.glb), bareheaded and empty-handed, fetched when that
// outfit is chosen; hats and tools are in Gear.ts.

import * as THREE from 'three';
import { BARBER_OF, barberOf } from './Barber';
import { shave } from './Hair';
import { mix } from './Mix';
import { CAST } from './People';
import { restRig } from './Rig';

export interface CastModel {
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry; // the same vertices with far fewer triangles
  material: THREE.Material | THREE.Material[]; // of a mixed one: shirt, trousers, shoes
  bones: Array<{ name: string; parent: number; at: THREE.Vector3 }>;
  inverses: THREE.Matrix4[];
  unit: number; // metres per unit of the driver, whose legs are always 0.91 long
  palm: number; // elbow to palm
  hang: number; // how far the arms hang clear of the body
  dyes?: Map<string, THREE.Material>; // see `dyed`
  rigged?: Record<'L' | 'R', THREE.Vector3[]>; // with a face and hands that move (Rig.ts): the skin of its palms, at rest
  sphere?: THREE.Sphere; // round the figure in any pose, worked out once
}

const models = new Map<string, CastModel>();
const fetched = new Map<string, Promise<void>>();

export const castModel = (name: string | undefined): CastModel | null => (name && models.get(name)) || null;

/** Shared with Gear.ts. */
export const modelLoader = () => (parts ??= Promise.all([
  import('three/examples/jsm/loaders/GLTFLoader.js'),
  import('three/examples/jsm/libs/meshopt_decoder.module.js'),
]).then(([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)));
let parts: Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader> | null = null;

async function load(name: string): Promise<void> {
  try {
    const g = await (await modelLoader()).loadAsync(`./cast/${name}.glb`);
    const mesh = (n: string): THREE.SkinnedMesh => g.scene.getObjectByName(n) as THREE.SkinnedMesh;
    const near = mesh('near'), far = mesh('far');
    const list = near.skeleton.bones;
    const extras = g.scene.userData as { unit: number; palm: number; hang: number };
    const ball = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
    near.geometry.boundingSphere = far.geometry.boundingSphere = ball;
    const map = (near.material as THREE.MeshStandardMaterial).map;
    if (map) map.anisotropy = 4;
    models.set(name, {
      near: near.geometry, far: far.geometry, material: near.material as THREE.Material,
      bones: list.map((b) => ({ name: b.name, parent: list.indexOf(b.parent as THREE.Bone), at: b.position.clone() })),
      inverses: near.skeleton.boneInverses, unit: extras.unit, palm: extras.palm, hang: extras.hang ?? 0,
    });
  } catch (e) {
    fetched.delete(name); // worth another try later
    parts = null;
    console.warn(`Model ${name} did not load; the drawn figure is used instead.`, e);
  }
}

/**
 * The material of a cashier in the colours of a shop. The alpha of their texture is no
 * transparency but says what is dyed: 255 nothing, 170 the first colour, 85 the second.
 */
export function dyed(m: CastModel, [first, second]: readonly [number, number]): THREE.Material {
  const key = `${first},${second}`;
  let mat = (m.dyes ??= new Map()).get(key);
  if (mat) return mat;
  const a = { value: new THREE.Color(first) }, b = { value: new THREE.Color(second) };
  mat = (m.material as THREE.Material).clone();
  mat.onBeforeCompile = (sh: { uniforms: object; fragmentShader: string }) => {
    Object.assign(sh.uniforms, { uFirst: a, uSecond: b });
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFirst;\nuniform vec3 uSecond;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float dye = (1.0 - texture2D(map, vMapUv).a) * 3.0;
        diffuseColor.rgb *= mix(vec3(1.0), mix(uFirst, uSecond, clamp(dye - 1.0, 0.0, 1.0)) * 1.25, clamp(dye, 0.0, 1.0));
        diffuseColor.a = 1.0;`);
  };
  mat.customProgramCacheKey = () => 'dyed';
  m.dyes.set(key, mat);
  return mat;
}

/** The name of a figure in the shirt, trousers and shoes of these models; just the model's when they are all of one. */
export const mixName = (top: string, bottom: string, shoes: string): string => (top === bottom && top === shoes ? top : `${top}+${bottom}+${shoes}`);

/** The name of a figure with a haircut (HAIRCUTS in Character.ts): the model's hair is shaved for it. */
export const shavedName = (name: string, cut: string): string => `${name}@${cut}`;

async function loadShaved(name: string): Promise<void> {
  const [of, cut] = name.split('@');
  await loadModel(of);
  const m = castModel(of);
  if (m) models.set(name, shave(m, cut));
  else fetched.delete(name);
}

async function loadMix(name: string): Promise<void> {
  const parts = name.split('+');
  await Promise.all(parts.map(loadModel));
  const [top, bottom, shoes] = parts.map(castModel);
  if (top && bottom && shoes) models.set(name, mix(top, bottom, shoes));
  else fetched.delete(name);
}

/** The barber has no file of their own: put together when the first barbershop comes near. */
async function loadBarber(name: string): Promise<void> {
  await Promise.all(BARBER_OF.map(loadModel));
  const [head, body] = BARBER_OF.map(castModel);
  if (head && body) models.set(name, barberOf(head, body));
  else fetched.delete(name);
}

/** Fetch one model, once. Never fails: without it the drawn figure is used. */
export function loadModel(name: string): Promise<void> {
  let p = fetched.get(name);
  if (!p) fetched.set(name, (p = name === 'barber' ? loadBarber(name) : name.includes('@') ? loadShaved(name) : name.includes('+') ? loadMix(name) : load(name)));
  return p;
}

/** Everyone on the street, in the background. People made before it is done get the drawn figure. */
export const loadCast = (): Promise<unknown> => Promise.all(CAST.map(loadModel));

/** Take a model nobody wears any more off the graphics card; it goes back there when next drawn. */
export function restModel(name: string | undefined): void {
  const m = castModel(name);
  if (!m) return;
  m.near.dispose();
  m.far.dispose();
  restRig(m);
  for (const mat of [m.material].flat()) (mat as THREE.MeshStandardMaterial).map?.dispose();
  if (name!.includes('@')) restModel(name!.split('@')[0]);
  if (!/[+@]/.test(name!)) return;
  models.delete(name!); // put together again when it is next worn
  fetched.delete(name!);
}

// The people of the street as finished models (public/cast/*.glb): one skinned
// mesh and one texture each, on the skeleton that Human.ts moves. The attendant
// has one model per outfit (mc-*.glb), fetched when that outfit is chosen.

import * as THREE from 'three';
import { CAST } from './People';

export interface CastModel {
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry; // the same vertices with far fewer triangles
  material: THREE.Material;
  bones: Array<{ name: string; parent: number; at: THREE.Vector3 }>;
  inverses: THREE.Matrix4[];
  unit: number; // metres per unit of the driver, whose legs are always 0.91 long
  palm: number; // elbow to palm
  hang: number; // how far the arms hang clear of the body
  sphere?: THREE.Sphere; // round the figure in any pose, worked out once
}

const models = new Map<string, CastModel>();
const fetched = new Map<string, Promise<void>>();

export const castModel = (name: string | undefined): CastModel | null => (name && models.get(name)) || null;

const tools = () => (parts ??= Promise.all([
  import('three/examples/jsm/loaders/GLTFLoader.js'),
  import('three/examples/jsm/libs/meshopt_decoder.module.js'),
]).then(([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)));
let parts: Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader> | null = null;

async function load(name: string): Promise<void> {
  try {
    const g = await (await tools()).loadAsync(`./cast/${name}.glb`);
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

/** Fetch one model, once. Never fails: without it the drawn figure is used. */
export function loadModel(name: string): Promise<void> {
  let p = fetched.get(name);
  if (!p) fetched.set(name, (p = load(name)));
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
  (m.material as THREE.MeshStandardMaterial).map?.dispose();
}

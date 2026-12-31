// What the attendant wears on the head and carries, each a file of its own (public/gear/*.glb), so
// it can be changed or left off without touching the person. Same scale as the people (public/cast).
// A hat has its origin at the joint of the head, a tool in the middle of the closed fist, pointing up.

import * as THREE from 'three';
import { castModel, loadModel, modelLoader } from './Cast';
import type { HumanLook } from './Human';

const things = new Map<string, THREE.Object3D>();
const fetched = new Map<string, Promise<void>>();

/** One to put on, or null when its file is not here (yet). Copies share their shapes and materials. */
export function gear(name: string | undefined): THREE.Object3D | null {
  return (name && things.get(name)?.clone()) || null;
}

async function load(name: string): Promise<void> {
  try {
    const { scene } = await (await modelLoader()).loadAsync(`./gear/${name}.glb`);
    scene.name = name;
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      const { map } = o.material as THREE.MeshStandardMaterial;
      if (map) map.anisotropy = 4;
    });
    things.set(name, scene);
  } catch (e) {
    fetched.delete(name); // worth another try later
    console.warn(`${name} did not load; the attendant goes without.`, e);
  }
}

function loadGear(name: string): Promise<void> {
  let p = fetched.get(name);
  if (!p) fetched.set(name, (p = load(name)));
  return p;
}

const gearOf = (look: HumanLook): string[] => [...(look.hat ? [look.hat] : []), ...(look.tools ?? [])];

/** All that belongs to an outfit is here: the person in it, the hat and the tools. */
export const outfitReady = (look: HumanLook): boolean => (!look.model || !!castModel(look.model)) && gearOf(look).every((n) => things.has(n));

/** Fetch it. Never fails: what does not load is left off. */
export const loadOutfit = (look: HumanLook): Promise<unknown> => Promise.all([look.model && loadModel(look.model), ...gearOf(look).map(loadGear)]);

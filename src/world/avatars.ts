// Development only: the picture of each outfit for the popup "Pilih persona",
// taken of the real attendant with everything they wear and hold. `npm run avatars`
// opens this page and saves what it sends as public/avatars/<outfit id>.webp.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OUTFITS } from '../game/Character';
import { PlayerController } from '../game/PlayerController';
import { CollisionWorld } from '../sim/CollisionWorld';
import { castModel, loadModel } from './Cast';
import { createMaterials } from './Materials';

const [W, H] = [540, 800];
const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setSize(W, H, false);
gl.toneMapping = THREE.ACESFilmicToneMapping;
gl.shadowMap.enabled = true;
gl.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(gl.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight(0xfff0dc, 2.4);
key.position.set(-1.6, 2.8, 5);
key.castShadow = true;
key.shadow.mapSize.setScalar(2048);
key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 2, bottom: -2, near: 1, far: 12 });
const rim = new THREE.DirectionalLight(0xffa05a, 2.2); // the game's orange, from behind
rim.position.set(3, 3, -4);
scene.add(key, rim, new THREE.HemisphereLight(0xdfe8ff, 0x8a6a50, 0.7));
const cam = new THREE.PerspectiveCamera(14.6, W / H, 0.1, 30);
cam.position.set(0, 1.15, 7.4);
cam.lookAt(-0.03, 0.915, 0);

const skin = createMaterials().skinned;
const still = { x: 0, y: 0, sprint: false };
const [ahead, aside] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)];
for (const o of OUTFITS) {
  await loadModel(o.look.model!);
  if (!castModel(o.look.model)) throw new Error(`no model: ${o.look.model}`);
  const man = new PlayerController(scene, skin, o.id);
  const world = new CollisionWorld();
  for (let i = 0; i < 40; i++) man.update(1 / 60, still, ahead, aside, world, []);
  man.human.group.rotation.y = -0.3; // turned a little, so the figure has depth
  man.human.group.updateMatrixWorld(true);
  gl.render(scene, cam);
  const picture = await new Promise<Blob | null>((done) => gl.domElement.toBlob(done, 'image/webp', 0.86));
  await fetch(`/save-avatar/${o.id}`, { method: 'PUT', body: picture });
  man.human.group.removeFromParent();
}
await fetch('/save-avatar/done', { method: 'PUT' });

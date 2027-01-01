// Development only: the picture of each outfit for the popup "Pilih persona",
// taken of the real attendant with everything they wear and hold. `npm run avatars`
// opens this page and saves what it sends as public/avatars/<outfit id>.webp, and,
// of a vest without its hat, <vest id>--none.webp;
// and of each single piece for the clothes shop, part-<part>-<id>.webp;
// and of each pair of shoes from close by for the shoe shop, shoes-<id>.webp;
// and of the head with each haircut in each colour for the barber's, hair-<id>.webp in black and hair-<id>--<colour>.webp. `npm run avatars hair` draws only those.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { dyeable, HAIR_COLOURS, HAIRCUTS, hairPicture, type Mix, type Outfit, OUTFITS, type Part, PARTS, pictureOf, PIECES, setOf, VESTS, worn } from '../game/Character';
import { PlayerController } from '../game/PlayerController';
import { CollisionWorld } from '../sim/CollisionWorld';
import { loadOutfit, outfitReady } from './Gear';
import { forPictures } from './HairArt';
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
/** Close to the feet, for the shoe shop. */
const [CLOSE_W, CLOSE_H] = [540, 540];
const close = new THREE.PerspectiveCamera(14.6, CLOSE_W / CLOSE_H, 0.1, 30);
close.position.set(0.25, 0.75, 1.75);
close.lookAt(-0.045, 0.135, 0.03);

const skin = createMaterials().skinned;
const still = { x: 0, y: 0, sprint: false };
const [ahead, aside] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)];
/** The attendant in it, always in the very same pose: the small movements of somebody standing begin anywhere, and the pieces have to fit on each other. */
function stand(o: Outfit): PlayerController {
  const man = new PlayerController(scene, skin, o);
  Object.assign(man.human, { phase: 0.3, clock: 2 });
  Object.assign((man.human as unknown as { manner: object }).manner, { seed: 4, stride: 1, sway: 1, arms: 1, tempo: 1, posture: 0 });
  Object.assign(man, { drawn: 60 }); // the tool in the hand, not at the thigh
  const world = new CollisionWorld();
  for (let i = 0; i < 40; i++) man.update(1 / 60, still, ahead, aside, world, []);
  man.human.group.rotation.y = -0.3; // turned a little, so the figure has depth
  man.human.group.updateMatrixWorld(true);
  return man;
}
async function save(name: string, of = gl.domElement): Promise<void> {
  const picture = await new Promise<Blob | null>((done) => of.toBlob(done, 'image/webp', 0.86));
  await fetch(`/save-avatar/${name}`, { method: 'PUT', body: picture });
}

const sets = OUTFITS.flatMap((o) => (VESTS.includes(o) ? [true, false] : [true]).map((hat) => ({ outfit: o.id, hat })));
const only = new URLSearchParams(location.search).get('only'), all = (kind: string): boolean => !only || only === kind;
if (all('outfits')) for (const c of sets) {
  const o = worn(c), name = pictureOf(c.outfit, c.hat);
  await loadOutfit(o.look);
  if (!outfitReady(o.look)) throw new Error(`files missing: ${name}`);
  const man = stand(o);
  gl.render(scene, cam);
  await save(name);
  man.human.group.removeFromParent();
}

// The pieces for "Batangan", each by itself on the same spot, so that they can be piled up. What is in front of
// a piece in every outfit (the fingers round a tool, the head in a hat, the leg in a boot) is left out of it.
const [SHORTS, LONG] = [PIECES.bottom[0].id, 'satpol-pp'];
if (all('outfits')) for (const part of PARTS) for (const { id } of PIECES[part]) {
  if (!id) continue;
  const mix: Mix = { ...setOf(SHORTS), [part]: id };
  // A low shoe under long trousers brings its ankle along; a boot is cut out by the leg in it.
  const low = part === 'shoes' && id === PIECES.shoes[0].id;
  if (low) mix.bottom = LONG;
  const o = worn({ outfit: mix.top, mix }), all = [mix.top, mix.bottom, mix.shoes].map((x) => `mc-${x}`);
  o.look.model = all.join('+'); // in three materials, also when all of one outfit
  await loadOutfit(o.look);
  if (!outfitReady(o.look)) throw new Error(`files missing: ${part} ${id}`);
  const man = stand(o), shirt: THREE.Object3D[] = [...man.human.pieces];
  let mesh!: THREE.SkinnedMesh;
  man.human.group.traverse((x) => { if (x instanceof THREE.SkinnedMesh && Array.isArray(x.material)) mesh = x; });
  const mats = (mesh.material = (mesh.material as THREE.Material[]).map((m) => m.clone()));
  const things: Record<string, THREE.Object3D[]> = { hat: [], tool: [] };
  const hat = o.look.hat ? man.human.group.getObjectByName(o.look.hat) : undefined;
  hat?.traverse((x) => { if (x instanceof THREE.Mesh) things.hat.push(x); });
  // All else goes with the tool, the loops on the belt too.
  man.human.group.traverse((x) => { if (x instanceof THREE.Mesh && x !== mesh && !shirt.includes(x) && !things.hat.includes(x)) things.tool.push(x); });
  const only = (parts: Part[], colour: boolean): void => {
    mats.forEach((m, i) => { m.visible = parts.includes((['top', 'bottom', 'shoes'] as const)[i]); m.colorWrite = colour; });
    shirt.forEach((x) => (x.visible = parts.includes('top')));
    for (const p of ['hat', 'tool'] as const) things[p].forEach((x) => (x.visible = parts.includes(p)));
  };
  gl.autoClear = false;
  gl.clear();
  only({ hat: ['top'], tool: ['top', 'bottom'], shoes: low ? [] : ['bottom'], top: [], bottom: [] }[part] as Part[], false);
  gl.render(scene, cam);
  only([part], true);
  gl.render(scene, cam);
  await save(`part-${part}-${id}`);
  man.human.group.removeFromParent();
}

// The shoes for the shoe shop, on the feet: they have no inside. Those of the uniforms and costumes end under
// long trousers, navy ones to set them off; the others go with a bare leg.
gl.autoClear = true;
gl.setSize(CLOSE_W, CLOSE_H, false);
if (all('shoes')) for (const { id } of PIECES.shoes) {
  const long = id !== SHORTS && OUTFITS.some((o) => o.id === id);
  const mix: Mix = { ...setOf(SHORTS), bottom: long ? 'dinas-perhubungan' : SHORTS, shoes: id };
  const o = worn({ outfit: mix.top, mix });
  await loadOutfit(o.look);
  if (!outfitReady(o.look)) throw new Error(`files missing: shoes ${id}`);
  const man = stand(o);
  gl.render(scene, close);
  await save(`shoes-${id}`);
  man.human.group.removeFromParent();
}

// The haircuts: the head and the collar, drawn four times as large and made smaller, so that single hairs have soft edges.
if (all('hair')) {
  forPictures();
  gl.setSize(CLOSE_W * 4, CLOSE_H * 4, false);
  const small = document.createElement('canvas'), c = small.getContext('2d')!;
  [small.width, small.height] = [CLOSE_W, CLOSE_H];
  c.imageSmoothingQuality = 'high';
  for (const { id } of HAIRCUTS) for (const { id: colour } of dyeable(id) ? HAIR_COLOURS : HAIR_COLOURS.slice(0, 1)) {
    const o = worn({ outfit: VESTS[0].id, hat: false, hairStyle: id, hairColor: colour });
    await loadOutfit(o.look);
    if (!outfitReady(o.look)) throw new Error(`files missing: hair ${id}`);
    const man = stand(o), at = man.human.head.getWorldPosition(new THREE.Vector3());
    man.human.group.rotation.y = -0.5; // enough of the side to see a fade or a bun
    man.human.group.updateMatrixWorld(true);
    const face = new THREE.PerspectiveCamera(12.6, 1, 0.1, 30);
    face.position.set(at.x, at.y + 0.4, at.z + 2.1);
    face.lookAt(at.x, at.y + 0.235, at.z);
    gl.render(scene, face);
    c.clearRect(0, 0, CLOSE_W, CLOSE_H);
    // By halves: one step to a quarter would leave pixels out.
    c.drawImage(await createImageBitmap(gl.domElement, { resizeWidth: CLOSE_W * 2, resizeHeight: CLOSE_H * 2, resizeQuality: 'high' }), 0, 0, CLOSE_W, CLOSE_H);
    await save(hairPicture(id, colour), small);
    man.human.group.removeFromParent();
  }
}
await fetch('/save-avatar/done', { method: 'PUT' });

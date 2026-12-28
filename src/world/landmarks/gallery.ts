// Development only: landmark models on a contact sheet, to compare with photos.
// /landmarks.html?ids=monas,gbk&views=front,air,back&w=640&h=480  (no ids: all)
// ?known=<OpenStreetMap id>,...: well-known buildings of the city instead. Stations and
// haltes need nothing more; others need a map extract in window.EXTRACT.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LANDMARKS, measured, outline, type LandmarkId } from '../../geo/Landmarks';
import { createMaterials, type MaterialKey } from '../Materials';
import { MeshBatch } from '../MeshBatch';
import { PropField } from '../Props';
import { PropRenderer } from '../PropRenderer';
import { LOCATIONS } from '../../geo/GeoConfig';
import { parseOsm } from '../../geo/OsmParser';
import type { OsmExtract } from '../../geo/types';
import { centroid } from '../../geo/geometry2d';
import { Projection } from '../../geo/Projection';
import { CollisionWorld } from '../../sim/CollisionWorld';
import { buildBuilding } from '../BuildingBuilder';
import { StreetIndex } from '../RoadBuilder';
import type { Batches, Place } from '../Walls';
import { buildLandmarkNow, MODELS } from '.';

const q = new URLSearchParams(location.search);
const known = q.get('known')?.split(',');
const ids = (known ?? q.get('ids')?.split(',') ?? Object.keys(MODELS)) as LandmarkId[];
const city = known && parseOsm((window as unknown as { EXTRACT?: OsmExtract }).EXTRACT ?? { elements: [] }, new Projection(LOCATIONS[0].lat, LOCATIONS[0].lon), 40000);
/** One building of the city, moved to the middle of the sheet. */
function one(id: string, out: Batches, place: Place): void {
  const b = city!.buildings.find((o) => o.id === Number(id));
  if (!b) return console.error(`not on the map: ${id}`);
  const c = centroid(b.ring);
  b.ring = b.ring.map((p) => ({ x: p.x - c.x, z: p.z - c.z }));
  buildBuilding(b, new StreetIndex({ ...city!, roads: [], buildings: [b] }), out, new CollisionWorld(), -1, place);
}
const views = (q.get('views') ?? 'front,air').split(',');
const [w, h, cols] = [Number(q.get('w') ?? 640), Number(q.get('h') ?? 480), Number(q.get('cols') ?? 3)];
/** One view from given metres: from=x,y,z & to=x,y,z in the site's axes. */
const own = [q.get('from'), q.get('to')].map((v) => v?.split(',').map(Number) as [number, number, number] | undefined);
const zoom = Number(q.get('zoom') ?? 1);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const count = ids.length * views.length;
renderer.setSize(cols * w, Math.ceil(count / cols) * h);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.setScissorTest(true);
document.body.append(renderer.domElement);
const mats = createMaterials();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c7dd);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
const sun = new THREE.DirectionalLight(0xfff0d8, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.2;
scene.add(new THREE.HemisphereLight(0xfff6e8, 0xb09a78, 0.5), sun, sun.target);
const floor = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9aa383, roughness: 1 }));
floor.position.y = -0.03;
floor.receiveShadow = true;
scene.add(floor);

let n = 0;
const log: string[] = [];
for (const id of ids) {
  const t0 = performance.now(), batches = new Map<string, { key: MaterialKey; b: MeshBatch }>(), props = new PropField();
  const p = { id, x: 0, z: 0, yaw: 0, reach: 100 };
  const build = (out: Batches, place: Place) => (known ? one(id, out, place) : buildLandmarkNow(p, out, place));
  build((key, fine) => {
    const k = key + (fine ? '+' : '');
    if (!batches.has(k)) batches.set(k, { key, b: new MeshBatch() });
    return batches.get(k)!.b;
  }, (key, x, z, _r, o) => props.add(key, x, z, o));
  const ms = performance.now() - t0, group = new THREE.Group(), box = new THREE.Box3();
  let tris = 0, bad = 0;
  for (const { key, b } of batches.values()) {
    if (b.empty) continue;
    const m = new THREE.Mesh(b.build(), mats[key]);
    m.castShadow = m.receiveShadow = true;
    tris += m.geometry.index!.count / 3;
    for (const v of m.geometry.attributes.position.array) if (!Number.isFinite(v)) bad++;
    group.add(m);
    if (!['paving', 'grass', 'water', 'path', 'basin', 'paint'].includes(key)) box.expandByObject(m);
  }
  if (!known && q.has('solid')) for (const [shape, high] of LANDMARKS[id].solid ?? []) {
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(outline(id, shape).map(([x, z]) => new THREE.Vector3(x, Math.min(high, 3), z))), new THREE.LineBasicMaterial({ color: 0xff0000, depthTest: false }));
    group.add(line);
  }
  const drawn = new PropRenderer(mats);
  drawn.update({ x: 0, z: 0 }, [props]);
  group.add(drawn.group);
  scene.add(group);
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), r = Math.max(size.x, size.z, size.y * 1.4) / 2 / zoom;
  sun.position.set(c.x + r * 1.1, r * 1.9, c.z + r * 1.5);
  sun.target.position.copy(c);
  Object.assign(sun.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: 1, far: r * 6 });
  sun.shadow.camera.updateProjectionMatrix();
  for (const view of views) {
    const cam = new THREE.PerspectiveCamera(38, w / h, 0.5, 4000);
    const [a, up] = { front: [0.35, 0.16], air: [0.6, 0.62], back: [Math.PI + 0.5, 0.35], side: [-1.2, 0.22], face: [0, 0.06], top: [0, 1.5] }[view] ?? [0, 0.3];
    const d = r * 3.1;
    cam.position.set(c.x + Math.sin(a) * Math.cos(up) * d, Math.max(1.7, c.y * 0.7 + Math.sin(up) * d), c.z + Math.cos(a) * Math.cos(up) * d);
    cam.lookAt(c.x, c.y * 0.85, c.z);
    if (own[0] && own[1]) {
      cam.position.set(...own[0]);
      cam.lookAt(...own[1]);
    }
    const [x, y] = [(n % cols) * w, Math.floor(n / cols) * h];
    renderer.setViewport(x, renderer.domElement.height / renderer.getPixelRatio() - y - h, w, h);
    renderer.setScissor(x, renderer.domElement.height / renderer.getPixelRatio() - y - h, w, h);
    renderer.render(scene, cam);
    const tag = document.createElement('b');
    tag.textContent = `${id} ${view} ${size.toArray().map((v) => v.toFixed(0)).join('×')} m, ${Math.round(tris / 1000)}k tris`;
    tag.style.cssText = `left:${x}px;top:${y}px`;
    document.body.append(tag);
    n++;
  }
  log.push(`${id}: ${tris} triangles, ${ms.toFixed(0)} ms${bad ? `, ${bad} BAD NUMBERS` : ''}, ${known ? 'known' : `yaw ${measured(id).yaw.toFixed(2)}`}`);
  scene.remove(group);
}
console.log('[gallery]\n' + log.join('\n'));
document.title = 'ready';

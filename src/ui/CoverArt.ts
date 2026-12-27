// The animation on the main menu's cover on a celebration: 3D models with real
// light and shadows on the picture, or fireworks. It has a small canvas of its
// own, which is given back to the graphics card while the menu is not on screen.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TOUCH } from '../app/device';
import type { Celebration } from '../geo/HolidayClient';
import { hanging, hat, ketupat, lantern, pennants, tree, type Piece } from './CoverModels';
import { fireworks } from './Fireworks';

/** The screen is always this many units high at the distance of the models. */
const HIGH = 10;
const FOV = 20;

/** Where things hang: across (0 to 1), length of the string, height of the thing. Small ones above the title. */
const HANGING: ReadonlyArray<readonly [x: number, rope: number, size: number]> = [
  [0.045, 0.02, 0.85], [0.17, 0, 0.6], [0.3, 0.02, 0.75], [0.43, 0, 0.6], [0.555, 0, 0.8], [0.7, 0.35, 2.1], [0.785, 1.5, 1.6], [0.865, 0.2, 1.9], [0.955, 1.1, 2.3],
];

let running: { stop: () => void } | null = null;

/** Put the day's animation on the cover, or clear it. With less motion asked for, it is a still picture (no fireworks). */
export function dressCover(box: HTMLElement, day: Celebration | null, still: boolean): void {
  running?.stop();
  running = null;
  box.replaceChildren();
  box.hidden = !day;
  if (!day || (day === 'tahunbaru' && still)) return;
  running = day === 'tahunbaru' ? fireworks(box) : stage(box, day, still);
}

function stage(box: HTMLElement, day: Exclude<Celebration, 'tahunbaru'>, still: boolean): { stop: () => void } {
  let on = true;
  let show: ReturnType<typeof open> | null = null;
  let timer = 0;
  const tick = () => {
    if (!on) return;
    const seen = box.offsetWidth > 0 && !document.hidden;
    if (!seen) {
      if (show && !document.hidden) {
        show.close();
        show = null;
      }
      timer = window.setTimeout(tick, 400);
      return;
    }
    try {
      show ??= open(box, day);
      show.draw(still);
    } catch (err) {
      console.warn('[sampul]', err); // the cover is fine without
      on = false;
      return;
    }
    if (still) timer = window.setTimeout(tick, 500); // only to follow the window's size
    else requestAnimationFrame(tick);
  };
  tick();
  return { stop: () => {
    on = false;
    clearTimeout(timer);
    show?.close();
  } };
}

function open(box: HTMLElement, day: Exclude<Celebration, 'tahunbaru'>) {
  const canvas = document.createElement('canvas');
  box.replaceChildren(canvas);
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.75 : 2));
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(gl);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new THREE.PerspectiveCamera(FOV, 1, 1, 80);
  cam.position.z = HIGH / 2 / Math.tan((FOV * Math.PI) / 360);
  // Key light from the upper left in front; the sunset of the picture from the right behind.
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
  key.position.set(-7, 10, 17);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(TOUCH ? 1536 : 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  const dusk = new THREE.DirectionalLight(0xff7a3a, 2.2);
  dusk.position.set(9, 2, -6);
  scene.add(key, dusk, new THREE.HemisphereLight(0x9fb0d8, 0x4a3020, 0.5));
  let pieces: Piece[] = [];
  let shape = '';
  let last = 0;
  const born = performance.now();

  /** Lay everything out for the window as it is now. */
  const arrange = (w: number, h: number) => {
    clear(scene, pieces);
    pieces = [];
    const wide = (HIGH * w) / h;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const sc = key.shadow.camera;
    [sc.left, sc.right, sc.top, sc.bottom, sc.near, sc.far] = [-wide / 2 - 2, wide / 2 + 2, 7, -7, 1, 45];
    sc.updateProjectionMatrix();
    const put = (p: Piece, x: number, y: number, z = 0) => {
      p.group.position.set(x, y, z);
      scene.add(p.group);
      pieces.push(p);
    };
    /** The picture itself, or a floor in it, catching shadows. */
    const catcher = (sw: number, sh: number, x: number, y: number, z: number, opacity: number, floor = false) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.ShadowMaterial({ opacity }));
      if (floor) m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      const g = new THREE.Group();
      g.add(m);
      scene.add(g);
      pieces.push({ group: g, move: () => {} });
    };
    if (day === 'natal') {
      const s = Math.min(1, (wide * 0.2) / 2.9);
      put(tree(), wide / 2 - 1.55 * s, -4.75);
      pieces[0].group.scale.setScalar(s);
      catcher(9, 5, wide / 2 - 2, -4.75, 0, 0.55, true);
      // The hat sits on the first letter of the title, wherever that is.
      const t = document.getElementById('menu-title')!.getBoundingClientRect(), u = HIGH / h;
      const size = Math.max(0.5, t.width * u * 0.085);
      const hx = (t.left + t.width * 0.052) * u - wide / 2, hy = HIGH / 2 - (t.top + t.width * 0.037) * u;
      put(hat(), hx, hy, 0.2);
      pieces[pieces.length - 1].group.scale.setScalar(size);
      catcher(size * 4, size * 3, hx + size, hy, -0.3, 0.5);
    } else {
      if (day === 'merdeka') put(pennants(wide + 0.4), 0, 0);
      else HANGING.forEach(([x, rope, size], i) => put(hanging(day === 'imlek' ? lantern : ketupat, rope, size, i), (x - 0.5) * wide, HIGH / 2 + 0.04, i % 2 ? 0.25 : 0));
      catcher(wide * 1.3, HIGH * 1.3, 0, 0, -1.15, day === 'merdeka' ? 0.24 : 0.42);
    }
  };

  return {
    draw: (still: boolean) => {
      const now = performance.now();
      if (TOUCH && !still && now - last < 30) return; // 30 pictures a second are plenty on a phone
      const [w, h] = [box.offsetWidth, box.offsetHeight];
      if (shape !== `${w}x${h}`) {
        shape = `${w}x${h}`;
        gl.setSize(w, h, false);
        arrange(w, h);
      } else if (still) return;
      last = now;
      const t = still ? 1 : (now - born) / 1000;
      for (const p of pieces) p.move(t);
      gl.render(scene, cam);
    },
    close: () => {
      clear(scene, pieces);
      scene.environment?.dispose();
      pmrem.dispose();
      gl.dispose();
      gl.forceContextLoss();
      canvas.remove();
    },
  };
}

function clear(scene: THREE.Scene, pieces: Piece[]): void {
  for (const p of pieces) {
    scene.remove(p.group);
    p.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}

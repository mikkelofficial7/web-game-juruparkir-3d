// Eyelids for the finished models, which have none: the front of each eyeball once more, in the colour of
// the skin round it. Shown for a moment now and then it is a blink.

import * as THREE from 'three';
import type { CastModel } from './Cast';
import { looseParts, restPoints } from './Decal';

const made = new WeakMap<CastModel, { shape: THREE.BufferGeometry; skin: THREE.Material } | null>();

/** The colour of the texture at these places, on average; null when it cannot be read. */
function colourAt(map: THREE.Texture | null, uv: Array<[number, number]>): THREE.Color | null {
  const img = map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img?.width || typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const c = cv.getContext('2d', { willReadFrequently: true })!, sum = [0, 0, 0];
  for (const [u, v] of uv) {
    c.drawImage(img, Math.min(img.width - 1, Math.max(0, u * img.width)), Math.min(img.height - 1, Math.max(0, (map!.flipY ? 1 - v : v) * img.height)), 1, 1, 0, 0, 1, 1);
    c.getImageData(0, 0, 1, 1).data.slice(0, 3).forEach((x, i) => (sum[i] += x / uv.length));
  }
  return new THREE.Color().setRGB(sum[0] / 255, sum[1] / 255, sum[2] / 255, THREE.SRGBColorSpace);
}

/** To hang on the head of a figure of this model; null for one without eyes of its own. */
export function lidsOf(m: CastModel): THREE.Mesh | null {
  let l = made.get(m);
  if (l === undefined) {
    const index = m.near.index!.array, at = restPoints(m).map((p) => p.at), on = looseParts(at, index), head = new THREE.Vector3(), size = new THREE.Vector3();
    for (let i = m.bones.findIndex((b) => b.name === 'head'); i >= 0; i = m.bones[i].parent) head.add(m.bones[i].at);
    const isEye = at.map((p, i) => { on[i].getSize(size); return p.y > head.y && on[i].max.z > head.z + 0.05 && size.x > 0.02 && size.x < 0.08 && size.y > 0.02 && size.y < 0.08; });
    const pos: number[] = [], uv = m.near.attributes.uv as THREE.BufferAttribute;
    for (let t = 0; t < index.length; t += 3) {
      const tri = [index[t], index[t + 1], index[t + 2]];
      if (tri.every((i) => isEye[i])) for (const i of tri) pos.push(at[i].x - head.x, at[i].y - head.y, at[i].z - head.z + 0.0025);
    }
    if (!pos.length) l = null;
    else {
      // The skin just above either eye.
      const eyes = [...new Set(at.flatMap((_, i) => (isEye[i] ? [on[i]] : [])))];
      const near = eyes.flatMap((b) => {
        const x = (b.min.x + b.max.x) / 2, far = (i: number): number => Math.hypot(at[i].x - x, at[i].y - b.max.y - 0.004, (at[i].z - b.max.z) / 2);
        const i = at.reduce((best, _, k) => (!isEye[k] && (best < 0 || far(k) < far(best)) ? k : best), -1);
        return i < 0 ? [] : [[uv.getX(i), uv.getY(i)] as [number, number]];
      });
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      shape.computeVertexNormals();
      const first = [m.material].flat()[0] as THREE.MeshStandardMaterial;
      l = { shape, skin: new THREE.MeshStandardMaterial({ color: colourAt(first.map, near) ?? 0x8a5c3c, roughness: 0.8 }) };
    }
    made.set(m, l);
  }
  if (!l) return null;
  const mesh = new THREE.Mesh(l.shape, l.skin);
  mesh.visible = false;
  return mesh;
}

const backs = new WeakMap<CastModel, number>();
/** How far the back of somebody reaches behind the joints of the hips: what has to stay in front of a backrest. */
export function backOf(m: CastModel): number {
  let d = backs.get(m);
  if (d === undefined) {
    const high = m.bones.find((b) => b.name === 'hips')!.at;
    d = -restPoints(m).reduce((z, { at: p }) => (p.y > high.y && p.y < high.y + 0.5 && Math.abs(p.x) < 0.14 ? Math.min(z, p.z - high.z) : z), 0);
    backs.set(m, d);
  }
  return d;
}

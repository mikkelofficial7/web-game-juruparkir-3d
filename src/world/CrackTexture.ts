// Cracked house walls: one tiling picture, drawn at startup, of fine cracks and
// small clefts. The plaster shader (SurfaceSkin) lays it, faintly, over the
// walls of houses; it is colour only, with no relief.

import * as THREE from 'three';
import { seededRandom } from '../geo/geometry2d';

const N = 1024;
/** Metres of wall one tile covers. */
export const CRACK_TILE = 5;

/**
 * Wall mark of a house: which of seven shifts of the picture it gets, and how
 * far below the roof edge the point lies (m). Marks are stored as half floats,
 * so the whole range stays under 128. Other walls carry marks of 1 or less.
 */
export const houseMark = (id: number, below: number): number => 16 * (1 + (Math.abs(id) % 7)) + 0.5 + Math.min(15, below);

/** One channel: how dark the crack is. */
export function crackTexture(): THREE.DataTexture {
  const rnd = seededRandom(4711);
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, N, N);
  g.lineCap = 'round';
  g.globalCompositeOperation = 'lighten';
  const wrap = (v: number) => ((v % N) + N) % N;
  /** A jagged line that thins out toward its end and throws off branches. */
  const crack = (x: number, y: number, dir: number, len: number, width: number, depth: number, level: number) => {
    let a = dir;
    for (let gone = 0; gone < len; ) {
      const step = 4 + rnd() * 9;
      a += (dir - a) * 0.35 + (rnd() - 0.5) * 1.25;
      const dx = Math.cos(a) * step, dy = Math.sin(a) * step;
      const k = 1 - gone / len;
      const v = Math.round(255 * depth * (0.35 + 0.65 * k));
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = Math.max(0.8, width * Math.min(1, 1.5 * k) * (0.6 + rnd() * 0.7));
      // Whatever leaves one side comes in at the other.
      const mx = wrap(x), my = wrap(y);
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
        if (Math.abs(mx + ox - N / 2) > N / 2 + 20 || Math.abs(my + oy - N / 2) > N / 2 + 20) continue;
        g.beginPath();
        g.moveTo(mx + ox, my + oy);
        g.lineTo(mx + ox + dx, my + oy + dy);
        g.stroke();
      }
      x += dx;
      y += dy;
      gone += step;
      if (level < 3 && rnd() < 0.12) crack(x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.8), (len - gone) * (0.25 + rnd() * 0.4), width * 0.6, depth * 0.8, level + 1);
    }
  };
  // Clefts run steeply, cracks lean either way, hairlines go anywhere.
  for (let i = 0; i < 5; i++) crack(rnd() * N, rnd() * N, Math.PI / 2 + (rnd() - 0.5) * 1.1, 130 + rnd() * 120, 2.6, 1, 0);
  for (let i = 0; i < 14; i++) crack(rnd() * N, rnd() * N, Math.PI / 2 + (rnd() - 0.5) * 2.4, 90 + rnd() * 120, 1.6, 0.75, 1);
  for (let i = 0; i < 26; i++) crack(rnd() * N, rnd() * N, rnd() * Math.PI * 2, 50 + rnd() * 90, 1, 0.5, 2);

  const px = g.getImageData(0, 0, N, N).data;
  const data = new Uint8Array(N * N);
  for (let i = 0; i < data.length; i++) data[i] = px[i * 4];
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

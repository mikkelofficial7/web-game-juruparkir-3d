// What the decorations of a celebration are made of (Festive.ts): pine needles,
// foil, gift wrap, satin, woven palm leaf, lantern paper, wood, drum hide, ...
// One material for all of them: a stack of small pictures, and the number in the
// fourth colour component (MeshBatch `tag`) says which one a part wears. Its
// relief comes from the same picture. Painted only when there is something to
// celebrate. In a picture the top row is v = 0: the foot of a tube, the top of a ball.

import * as THREE from 'three';
import { LIGHT } from '../game/Light';
import { seededRandom } from '../geo/geometry2d';
import { NIGHT } from './SurfaceSkin';

export const DECOR = {
  needle: 0, fringe: 1, foil: 2, wrap: 3, satin: 4, weave: 5, lantern: 6, wood: 7, hide: 8,
  roof: 9, cloth: 10, leaf: 11, sprig: 12, envelope: 13, palm: 14, glaze: 15, plain: 16, starlit: 17,
} as const;
export type DecorKind = keyof typeof DECOR;
/** Added to a number above: the picture turned a quarter, for grain that runs sideways. */
export const TURNED = 0.5;

/** [roughness, metalness, relief, own light after dark] */
const FEEL: Record<DecorKind, [number, number, number, number]> = {
  needle: [0.9, 0, 0.05, 0], fringe: [0.9, 0, 0.02, 0], foil: [0.26, 0.6, 0.012, 0], wrap: [0.36, 0.05, 0.004, 0],
  satin: [0.38, 0.05, 0.008, 0], weave: [0.62, 0, 0.02, 0], lantern: [0.6, 0, 0.012, 1.5], wood: [0.62, 0, 0.012, 0],
  hide: [0.7, 0, 0.008, 0], roof: [0.72, 0, 0.03, 0], cloth: [0.88, 0, 0.006, 0], leaf: [0.55, 0, 0.03, 0],
  sprig: [0.55, 0, 0.01, 0], envelope: [0.5, 0.05, 0.004, 0], palm: [0.85, 0, 0.02, 0], glaze: [0.18, 0.05, 0.006, 0],
  plain: [0.7, 0, 0.006, 0], starlit: [0.3, 0.45, 0.012, 1.3],
};

type Ctx = CanvasRenderingContext2D;
const N = 256;
/** `c`: the picture; `m`: white where the part's own colour tints it, black where the picture keeps its own. */
type Paint = (c: Ctx, m: Ctx, r: () => number) => void;

const all = (c: Ctx, s: string) => {
  c.fillStyle = s;
  c.fillRect(0, 0, N, N);
};
const grey = (v: number) => `rgb(${v},${v},${v})`;
/** Draws something again on the other side of the edges, so the picture tiles. */
const wrapped = (c: Ctx, x: number, y: number, reach: number, draw: () => void) => {
  const spots = (v: number) => (v < reach ? [v, v + N] : v > N - reach ? [v, v - N] : [v]);
  for (const px of spots(x)) for (const py of spots(y)) {
    c.save();
    c.translate(px, py);
    draw();
    c.restore();
  }
};
const fibres = (c: Ctx, r: () => number, n: number, along: 'x' | 'y', lo: number, hi: number, alpha: number) => {
  for (let i = 0; i < n; i++) {
    const v = lo + r() * (hi - lo);
    c.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    const l = 40 + r() * 160, a = r() * N, b = r() * N;
    along === 'y' ? c.fillRect(a, b - l / 2, 1 + r() * 1.5, l) : c.fillRect(b - l / 2, a, l, 1 + r() * 1.5);
  }
};
const crinkle = (c: Ctx, r: () => number, base: number) => {
  all(c, grey(base));
  for (let i = 0; i < 230; i++) {
    const v = r() < 0.55 ? 255 : 90, x = r() * N, y = r() * N, s = 14 + r() * 34, a = r() * 7;
    c.fillStyle = `rgba(${v},${v},${v},${0.06 + r() * 0.16})`;
    wrapped(c, x, y, 48, () => {
      c.rotate(a);
      c.beginPath();
      c.moveTo(-s, 0);
      c.lineTo(s * 0.3, -s * 0.5);
      c.lineTo(s, s * 0.25);
      c.fill();
    });
  }
};
const leafShape = (c: Ctx, l: number, w: number) => {
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(l * 0.45, -w, l, 0);
  c.quadraticCurveTo(l * 0.45, w, 0, 0);
  c.fill();
};
const greenLeaf = (c: Ctx, r: () => number, l: number) => {
  const v = 0.6 + r() * 0.75;
  c.fillStyle = `rgb(${88 * v},${148 * v},${62 * v})`;
  leafShape(c, l, l * 0.26);
  c.strokeStyle = `rgba(214,232,150,${0.5 * v})`;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(2, 0);
  c.lineTo(l * 0.92, 0);
  c.stroke();
};
/** Five-petalled plum blossom. */
const blossom = (c: Ctx, s: number) => {
  for (let i = 0; i < 5; i++) {
    c.rotate((Math.PI * 2) / 5);
    c.beginPath();
    c.ellipse(0, -s * 0.52, s * 0.29, s * 0.4, 0, 0, 7);
    c.fill();
  }
};

const PICTURES: Record<DecorKind, Paint> = {
  needle: (c, _m, r) => {
    all(c, grey(62));
    for (let i = 0; i < 2300; i++) {
      const x = r() * N, y = r() * N, v = 70 + (i / 2300) * 175, l = 14 + r() * 16, a = -Math.PI / 2 + (r() - 0.5) * 1.5;
      c.strokeStyle = `rgb(${v * 0.92},${v},${v * 0.8})`;
      c.lineWidth = 1.3 + r();
      wrapped(c, x, y, 30, () => {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a) * l, Math.sin(a) * l);
        c.stroke();
      });
    }
  },
  // Black is cut away: twigs of needles hanging from the edge at the top.
  fringe: (c, _m, r) => {
    all(c, '#000');
    // Bushy twigs, tapering to a bright tip, with gaps between them.
    for (let k = 0; k < 6; k++) {
      const x0 = (k + 0.5) * (N / 6), l = 165 + r() * 80, lean = (r() - 0.5) * 60;
      for (let i = 0; i < 150; i++) {
        const t = i / 150, x = x0 + lean * t * t, y = l * t, v = 78 + r() * 60 + t * 85;
        const q = (i % 2 ? 1 : -1) * (30 - t * 20) * (0.7 + r() * 0.5);
        c.strokeStyle = `rgb(${v * 0.94},${v},${v * 0.78})`;
        c.lineWidth = 2.2;
        for (const e of [x - N, x, x + N]) {
          c.beginPath();
          c.moveTo(e, y);
          c.lineTo(e + q, y + 15 + r() * 6);
          c.stroke();
        }
      }
    }
  },
  foil: (c, _m, r) => crinkle(c, r, 205),
  starlit: (c, _m, r) => crinkle(c, r, 215),
  // Gift wrap: gold and white stars and dots on the paper's own colour, a fold down the middle.
  wrap: (c, m, r) => {
    all(c, grey(222));
    fibres(c, r, 120, 'x', 180, 255, 0.12);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64 + 32 + (j % 2 ? 32 : 0), y = j * 64 + 32, star = (i + j) % 2 === 0;
      for (const [g, s] of [[c, star ? '#f3cf62' : '#fbf7ec'], [m, '#000']] as const) {
        g.fillStyle = s;
        for (const px of [x, x - N]) {
          g.beginPath();
          if (star) for (let k = 0; k < 10; k++) g.lineTo(px + Math.sin((k * Math.PI) / 5) * (k % 2 ? 7 : 17), y - Math.cos((k * Math.PI) / 5) * (k % 2 ? 7 : 17));
          else g.arc(px, y, 8, 0, 7);
          g.fill();
        }
      }
    }
    c.fillStyle = 'rgba(0,0,0,0.16)';
    c.fillRect(0, 0, N, 3);
    c.fillRect(0, 0, 3, N);
  },
  satin: (c, _m, r) => {
    const g = c.createLinearGradient(0, 0, N, 0);
    for (const [at, v] of [[0, 150], [0.2, 235], [0.42, 175], [0.62, 255], [0.85, 165], [1, 150]]) g.addColorStop(at, grey(v));
    c.fillStyle = g;
    c.fillRect(0, 0, N, N);
    fibres(c, r, 420, 'y', 90, 255, 0.13);
  },
  // One strip of young palm leaf as it passes over the next: ribbed along, dark where it dives under.
  weave: (c, _m, r) => {
    all(c, grey(226));
    fibres(c, r, 520, 'x', 120, 255, 0.24);
    for (const y of [64, 128, 192]) {
      c.fillStyle = 'rgba(70,84,20,0.32)';
      c.fillRect(0, y - 2, N, 4);
      c.fillStyle = 'rgba(255,255,225,0.4)';
      c.fillRect(0, y + 2, N, 3);
    }
    for (const [x0, y0, x1, y1, a] of [[0, 0, 60, 0, 0.62], [N, 0, N - 60, 0, 0.62], [0, 0, 0, 20, 0.6], [0, N, 0, N - 20, 0.6]]) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(18,30,4,${a})`);
      g.addColorStop(1, 'rgba(18,30,4,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, N, N);
    }
  },
  // Paper over wire hoops, gold bands at the ends, blossoms in between; brighter where the lamp sits.
  lantern: (c, m, r) => {
    const g = c.createLinearGradient(0, 0, 0, N);
    for (const [at, v] of [[0, 120], [0.35, 205], [0.62, 255], [0.85, 200], [1, 130]]) g.addColorStop(at, grey(v));
    c.fillStyle = g;
    c.fillRect(0, 0, N, N);
    fibres(c, r, 160, 'x', 60, 255, 0.1);
    for (const [k, s] of [[c, '#e8b040'], [m, '#000']] as const) {
      k.fillStyle = k.strokeStyle = s;
      for (const y of [44, 206]) k.fillRect(0, y, N, 7);
      for (let i = 0; i < 4; i++) {
        k.save();
        k.translate(i * 64 + 32, 128);
        k.scale(0.62, 1);
        k.lineWidth = 4;
        k.beginPath();
        k.arc(0, 0, 40, 0, 7);
        k.stroke();
        blossom(k, 33);
        k.restore();
      }
    }
    for (let i = 0; i < 16; i++) {
      c.fillStyle = 'rgba(40,0,0,0.55)';
      c.fillRect(i * 16, 0, 2, N);
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.fillRect(i * 16 + 2, 0, 3, N);
    }
  },
  wood: (c, _m, r) => {
    all(c, grey(190));
    fibres(c, r, 900, 'y', 60, 255, 0.16);
    for (let i = 0; i < 5; i++) {
      const x = 20 + r() * 216, y = 30 + r() * 196;
      for (let k = 6; k > 0; k--) {
        c.strokeStyle = `rgba(50,40,30,${0.5 - k * 0.05})`;
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(x, y, k * 2, k * 5.5, 0, 0, 7);
        c.stroke();
      }
    }
    for (const x of [0, 128]) {
      c.fillStyle = 'rgba(20,12,6,0.6)';
      c.fillRect(x, 0, 3, N);
    }
  },
  // Buffalo hide on a drum, seen from the front: tacks round the rim, worn dark in the middle.
  hide: (c, _m, r) => {
    all(c, grey(232));
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(${120 + r() * 60},${90 + r() * 40},50,${0.03 + r() * 0.05})`;
      c.beginPath();
      c.ellipse(r() * N, r() * N, 5 + r() * 26, 3 + r() * 12, r() * 7, 0, 7);
      c.fill();
    }
    const g = c.createRadialGradient(128, 128, 6, 128, 128, 128);
    for (const [at, a] of [[0, 0.42], [0.3, 0.2], [0.5, 0], [0.86, 0], [0.9, 0.4], [1, 0.6]]) g.addColorStop(at, `rgba(70,42,16,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, N, N);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      c.fillStyle = '#4a3218';
      c.beginPath();
      c.arc(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118, 5.5, 0, 7);
      c.fill();
      c.fillStyle = '#f5d27a';
      c.beginPath();
      c.arc(127 + Math.cos(a) * 118, 126 + Math.sin(a) * 118, 2.6, 0, 7);
      c.fill();
    }
  },
  roof: (c, _m, r) => {
    for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) {
      const v = 170 + r() * 60, px = x * 64 + (y % 2) * 32;
      const g = c.createLinearGradient(px, 0, px + 64, 0);
      for (const [at, k] of [[0, 0.5], [0.35, 1.1], [1, 0.6]]) g.addColorStop(at, grey(Math.min(255, v * k)));
      c.fillStyle = g;
      c.fillRect(px, y * 64, 64, 64);
      c.fillStyle = 'rgba(10,14,10,0.6)';
      c.fillRect(px, y * 64, 64, 9);
    }
  },
  // Woven cloth, gathered in soft folds, with a stitched hem along the top.
  cloth: (c, _m, r) => {
    const g = c.createLinearGradient(0, 0, N, 0);
    for (const [at, v] of [[0, 232], [0.18, 205], [0.36, 248], [0.58, 200], [0.8, 244], [1, 232]]) g.addColorStop(at, grey(v));
    c.fillStyle = g;
    c.fillRect(0, 0, N, N);
    for (let i = 0; i < N; i += 4) {
      c.fillStyle = 'rgba(0,0,0,0.05)';
      c.fillRect(i, 0, 1.6, N);
      c.fillRect(0, i, N, 1.6);
    }
    fibres(c, r, 200, 'y', 120, 255, 0.12);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.fillRect(0, 17, N, 3);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let x = 0; x < N; x += 14) c.fillRect(x, 10, 8, 3);
  },
  leaf: (c, _m, r) => {
    all(c, '#1c3512');
    for (let i = 0; i < 420; i++) {
      const x = r() * N, y = r() * N, a = r() * 7, l = 24 + r() * 18;
      wrapped(c, x, y, 44, () => {
        c.rotate(a);
        greenLeaf(c, () => 0.15 + (i / 420) * 0.7, l);
      });
    }
  },
  sprig: (c, _m, r) => {
    all(c, '#000');
    c.lineCap = 'round';
    for (let k = -2; k <= 2; k++) for (let t = 0.12; t <= 1; t += 0.13) {
      const a = -Math.PI / 2 + k * 0.42, d = 206 * t * (1 - Math.abs(k) * 0.1);
      for (const s of [-1, 1]) {
        c.save();
        c.translate(128 + Math.cos(a) * d, 236 + Math.sin(a) * d);
        c.rotate(a + s * 0.7);
        greenLeaf(c, r, 46);
        c.restore();
      }
    }
  },
  // Red envelope: gold border, flap and a blossom.
  envelope: (c, m, r) => {
    all(c, grey(225));
    fibres(c, r, 150, 'y', 170, 255, 0.12);
    for (const [k, s] of [[c, '#f0bf4c'], [m, '#000']] as const) {
      k.strokeStyle = k.fillStyle = s;
      k.lineWidth = 9;
      k.strokeRect(14, 12, N - 28, N - 24);
      k.lineWidth = 6;
      k.beginPath();
      k.moveTo(14, 236);
      k.quadraticCurveTo(128, 150, 242, 236);
      k.stroke();
      k.save();
      k.translate(128, 100);
      k.scale(1, 0.62);
      k.beginPath();
      k.arc(0, 0, 62, 0, 7);
      k.stroke();
      blossom(k, 50);
      k.restore();
    }
  },
  // Areca palm trunk: pale rings where leaves once sat.
  palm: (c, _m, r) => {
    all(c, grey(196));
    fibres(c, r, 600, 'y', 90, 250, 0.14);
    for (let y = 20; y < N; y += 64) {
      c.fillStyle = 'rgba(250,245,225,0.6)';
      c.fillRect(0, y, N, 13);
      c.fillStyle = 'rgba(40,28,14,0.6)';
      c.fillRect(0, y + 13, N, 4);
    }
  },
  // Glazed pot: gold scales under a fretwork band.
  glaze: (c, m, r) => {
    all(c, grey(225));
    fibres(c, r, 50, 'x', 180, 255, 0.08);
    for (const [k, s] of [[c, '#eab64a'], [m, '#000']] as const) {
      k.strokeStyle = s;
      k.lineWidth = 5;
      for (let y = 0; y < 4; y++) for (let x = -1; x <= 4; x++) for (const q of [26, 14]) {
        k.beginPath();
        k.arc(x * 64 + (y % 2) * 32 + 32, 40 + y * 34, q, 0, Math.PI);
        k.stroke();
      }
      for (let x = 0; x < N; x += 64) k.strokeRect(x + 10, 206, 44, 30);
      k.fillStyle = s;
      for (const y of [186, 246]) k.fillRect(0, y, N, 7);
    }
  },
  plain: (c, _m, r) => {
    all(c, grey(226));
    for (let i = 0; i < 2600; i++) {
      const v = r() < 0.5 ? 120 : 255;
      c.fillStyle = `rgba(${v},${v},${v},0.13)`;
      c.fillRect(r() * N, r() * N, 2 + r() * 3, 2 + r() * 3);
    }
  },
};

const sheet = { value: null as THREE.DataArrayTexture | null };

/** Paints the pictures, once; call before anything wearing them is drawn. */
export function paintDecor(): void {
  if (sheet.value) return;
  const size = LIGHT.textures ? 128 : 256;
  const kinds = Object.keys(DECOR) as DecorKind[];
  const data = new Uint8Array(size * size * 4 * kinds.length);
  const canvas = (n: number): Ctx => {
    const el = document.createElement('canvas');
    el.width = el.height = n;
    return el.getContext('2d', { willReadFrequently: true })!;
  };
  for (const kind of kinds) {
    const [c, m] = [canvas(N), canvas(N)];
    all(m, '#fff');
    PICTURES[kind](c, m, seededRandom(4100 + DECOR[kind]));
    const read = (g: Ctx) => {
      if (size === N) return g.getImageData(0, 0, N, N).data;
      const s = canvas(size);
      s.imageSmoothingQuality = 'high';
      s.drawImage(g.canvas, 0, 0, size, size);
      return s.getImageData(0, 0, size, size).data;
    };
    const [rgb, tint] = [read(c), read(m)];
    const at = DECOR[kind] * size * size * 4;
    data.set(rgb, at);
    for (let i = 0; i < size * size; i++) data[at + i * 4 + 3] = tint[i * 4];
  }
  const t = new THREE.DataArrayTexture(data, size, size, kinds.length);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = LIGHT.textures ? 2 : 4;
  t.needsUpdate = true;
  sheet.value = t;
}

const HEAD = /* glsl */ `
varying float vDecor;
varying vec2 vDecorUv;
uniform mediump sampler2DArray uDecor;
uniform vec4 uFeel[${Object.keys(DECOR).length}];
uniform float uNight;
vec4 dcFeel;
vec3 dcCol;
float dcHeight(vec2 uv, float k) { vec3 h = texture(uDecor, vec3(uv, k)).rgb; return dot(h, vec3(0.3, 0.5, 0.2)); }
`;

export function decorMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true });
  const feel = { value: (Object.keys(DECOR) as DecorKind[]).map((k) => new THREE.Vector4(...FEEL[k])) };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uDecor: sheet, uFeel: feel, uNight: NIGHT });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vDecor;\nvarying vec2 vDecorUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDecor = color.a;\nvDecorUv = fract(color.a) > 0.25 ? uv.yx : uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', /* glsl */ `
        float dcK = floor(vDecor + 0.01);
        dcFeel = uFeel[int(dcK)];
        vec4 dcT = texture(uDecor, vec3(vDecorUv, dcK));
        if ((dcK == ${DECOR.fringe}.0 || dcK == ${DECOR.sprig}.0) && max(dcT.r, max(dcT.g, dcT.b)) < 0.2) discard;
        dcCol = pow(dcT.rgb, vec3(2.2)) * mix(vec3(1.0), vColor.rgb * 1.25, dcT.a);
        diffuseColor.rgb = dcCol;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          // Relief from the picture, fading out where its detail is finer than a pixel.
          vec2 dx = dFdx(vDecorUv), dy = dFdy(vDecorUv);
          float soft = 1.0 - smoothstep(0.02, 0.09, max(length(dx), length(dy)));
          float h = dcHeight(vDecorUv, dcK);
          vec2 dH = vec2(dcHeight(vDecorUv + dx, dcK) - h, dcHeight(vDecorUv + dy, dcK) - h) * dcFeel.z * soft;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dcFeel.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = dcFeel.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += dcCol * dcFeel.w * (0.12 + uNight);');
  };
  mat.customProgramCacheKey = () => 'decor';
  return mat;
}

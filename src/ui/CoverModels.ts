// The things on the main menu's cover on a celebration, as real 3D models:
// paper lanterns, woven ketupat, a Christmas tree, a felt hat and cloth pennants.
// Sizes are in tenths of the screen's height. Textures are painted here.

import * as THREE from 'three';
import { TOUCH } from '../app/device';
import { seededRandom } from '../geo/geometry2d';

/** A model and how it moves; `t` in seconds. */
export interface Piece {
  group: THREE.Group;
  move: (t: number) => void;
}

const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ envMapIntensity: 0.55, ...o });
const gold = () => std({ color: 0xe0a83a, metalness: 0.95, roughness: 0.28, envMapIntensity: 1.1 });

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, color = true): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  [el.width, el.height] = [w, h];
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function add(to: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  to.add(m);
  return m;
}

let glowMap: THREE.CanvasTexture | null = null;
function glow(color: number, size: number, opacity: number): THREE.Sprite {
  glowMap ??= paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}

/** Hangs a model of about 1 unit high on a string; it swings from the top edge, its tail a little late. */
export function hanging(make: () => { body: THREE.Group; tail?: THREE.Object3D; live?: (t: number) => void }, rope: number, size: number, seed: number): Piece {
  const group = new THREE.Group();
  const { body, tail, live } = make();
  add(group, new THREE.CylinderGeometry(0.018, 0.018, rope + 0.4, 6), std({ color: 0x3a2416, roughness: 0.9 }), 0, -(rope - 0.4) / 2 + 0.2 - 0.2);
  body.scale.setScalar(size);
  body.position.y = -rope;
  group.add(body);
  const w = 2.1 / Math.sqrt(0.6 + (rope + size) * 0.35), p = seed * 1.7;
  return { group, move: (t) => {
    const gust = 0.7 + 0.3 * Math.sin(t * 0.37 + seed);
    group.rotation.z = Math.sin(t * w + p) * 0.1 * gust;
    group.rotation.x = Math.sin(t * w * 0.83 + p * 2) * 0.06;
    body.rotation.y = Math.sin(t * 0.45 + p) * 0.65;
    if (tail) tail.rotation.z = -Math.sin(t * w + p - 0.9) * 0.16 * gust;
    live?.(t);
  } };
}

// --- Lantern ---------------------------------------------------------------

const lanternParts = () => {
  const RIBS = 16, N = RIBS * 6, M = 26;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= M; j++) {
    const a = 0.32 + (j / M) * (Math.PI - 0.64);
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * Math.PI * 2;
      // Paper stretched between wires: it dips a little between them.
      const r = 0.44 * Math.sin(a) * (0.955 + 0.045 * Math.abs(Math.cos((th * RIBS) / 2)));
      pos.push(Math.cos(th) * r, -0.42 + Math.cos(a) * 0.35, -Math.sin(th) * r);
      uv.push(i / N, 1 - j / M);
      if (i < N && j < M) {
        const k = j * (N + 1) + i;
        idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
      }
    }
  }
  const paper = new THREE.BufferGeometry();
  paper.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  paper.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  paper.setIndex(idx);
  paper.computeVertexNormals();
  const skin = paint(1024, 256, (c) => {
    c.fillStyle = '#c0141a';
    c.fillRect(0, 0, 1024, 256);
    const rnd = seededRandom(5);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(255,120,90,0.05)' : 'rgba(60,0,0,0.06)';
      c.fillRect(rnd() * 1024, rnd() * 256, 20 + rnd() * 60, 1);
    }
    c.fillStyle = '#e2ad3c';
    for (const y of [0, 18, 226, 244]) c.fillRect(0, y, 1024, y === 0 || y === 244 ? 12 : 5);
    c.strokeStyle = 'rgba(80,6,8,0.75)';
    c.lineWidth = 3;
    for (let i = 0; i <= RIBS; i++) {
      c.beginPath();
      c.moveTo((i / RIBS) * 1024, 0);
      c.lineTo((i / RIBS) * 1024, 256);
      c.stroke();
    }
    // A gold blossom on four sides.
    for (let k = 0; k < 4; k++) {
      c.save();
      c.translate(k * 256 + 128, 128);
      c.scale(0.8, 1);
      c.strokeStyle = c.fillStyle = '#f0bd4a';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, 62, 0, 7);
      c.stroke();
      for (let i = 0; i < 5; i++) {
        c.rotate((Math.PI * 2) / 5);
        c.beginPath();
        c.ellipse(0, -28, 14, 19, 0, 0, 7);
        c.fill();
      }
      c.fillStyle = '#c0141a';
      c.beginPath();
      c.arc(0, 0, 9, 0, 7);
      c.fill();
      c.restore();
    }
  });
  // The candle inside shows most through the middle and lower half.
  const light = paint(8, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    for (const [at, v] of [[0, 20], [0.3, 110], [0.6, 235], [0.8, 150], [1, 30]]) g.addColorStop(at, `rgb(${v},${v},${v})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 128);
  });
  return { paper, skin, light };
};
let lanternKit: ReturnType<typeof lanternParts> | null = null;

export function lantern(): { body: THREE.Group; tail: THREE.Object3D; live: (t: number) => void } {
  const kit = (lanternKit ??= lanternParts());
  const body = new THREE.Group();
  const mat = std({ map: kit.skin, roughness: 0.62, side: THREE.DoubleSide, emissive: 0xff3a14, emissiveMap: kit.light, emissiveIntensity: 0.6 });
  add(body, kit.paper, mat);
  const g = gold();
  for (const y of [-0.055, -0.785]) {
    add(body, new THREE.CylinderGeometry(0.155, 0.155, 0.06, 28), g, 0, y);
    add(body, new THREE.TorusGeometry(0.155, 0.018, 8, 28).rotateX(Math.PI / 2), g, 0, y + (y > -0.4 ? -0.03 : 0.03));
  }
  const tail = new THREE.Group();
  tail.position.y = -0.81;
  body.add(tail);
  add(tail, new THREE.SphereGeometry(0.045, 14, 10), g, 0, -0.05);
  const silk = std({ color: 0xe9b23c, roughness: 0.5 });
  const threads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0065, 0.005, 0.36, 4), silk, 44);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, r = 0.052 * Math.sqrt(i / 44);
    m.compose(new THREE.Vector3(Math.cos(a) * r, -0.27, Math.sin(a) * r), q.setFromEuler(e.set(Math.sin(a) * r * 1.2, 0, Math.cos(a) * r * 1.2)), new THREE.Vector3(1, 0.92 + ((i * 7) % 5) * 0.03, 1));
    threads.setMatrixAt(i, m);
  }
  threads.castShadow = threads.receiveShadow = true;
  tail.add(threads);
  const halo = glow(0xff5a28, 1.9, 0.3);
  halo.position.y = -0.42;
  body.add(halo);
  const p = Math.random() * 9;
  return { body, tail, live: (t) => {
    const k = 1 + 0.1 * Math.sin(t * 5.3 + p) * Math.sin(t * 2.1 + p) + 0.05 * Math.sin(t * 11 + p);
    mat.emissiveIntensity = 0.6 * k;
    halo.material.opacity = 0.3 * k;
  } };
}

// --- Ketupat ---------------------------------------------------------------

const ketupatParts = () => {
  const C = 6, P = 512 / C;
  // Basket weave: each strip runs over one and under the next, with the fibres of the leaf along it.
  const weave = (bump: boolean) => paint(512, 512, (c) => {
    const rnd = seededRandom(11);
    for (let i = 0; i < C; i++) for (let j = 0; j < C; j++) {
      const across = (i + j) % 2 === 0;
      c.save();
      c.translate((i + 0.5) * P, (j + 0.5) * P);
      if (!across) c.rotate(Math.PI / 2);
      const g = c.createLinearGradient(-P / 2, 0, P / 2, 0);
      if (bump) for (const [at, v] of [[0, 40], [0.2, 190], [0.5, 255], [0.8, 190], [1, 40]]) g.addColorStop(at, `rgb(${v},${v},${v})`);
      else {
        const [a, b] = across ? ['#7f9a2a', '#c6d65a'] : ['#4f7a24', '#94b53e'];
        for (const [at, v] of [[0, a], [0.35, b], [0.65, b], [1, a]] as const) g.addColorStop(at, v);
      }
      c.fillStyle = g;
      c.fillRect(-P / 2, -P / 2, P, P);
      for (let k = 0; k < 16; k++) {
        const y = -P / 2 + 3 + rnd() * (P - 6);
        c.fillStyle = bump ? `rgba(0,0,0,${0.08 + rnd() * 0.12})` : rnd() < 0.5 ? 'rgba(40,70,10,0.2)' : 'rgba(240,250,170,0.18)';
        c.fillRect(-P / 2, y, P, 1 + rnd() * 1.4);
      }
      c.fillStyle = bump ? '#000' : 'rgba(25,45,8,0.75)';
      c.fillRect(-P / 2, -P / 2, P, 3);
      c.fillRect(-P / 2, P / 2 - 3, P, 3);
      c.restore();
    }
  }, !bump);
  // A cushion on its corner, every crossing a little proud.
  const n = 60;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1;
      const swell = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4)));
      const crossing = Math.abs(Math.sin(((u + 1) / 2) * C * Math.PI) * Math.sin(((v + 1) / 2) * C * Math.PI));
      const pinch = 0.27 * (1 - 0.05 * (1 - swell));
      const x = u * pinch, y = v * pinch, z = side * (0.17 * swell + 0.012 * crossing * swell);
      pos.push((x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2 - 0.5, z);
      uv.push(i / n, j / n);
      if (i < n && j < n) {
        const k = base + j * (n + 1) + i;
        side > 0 ? idx.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1) : idx.push(k, k + n + 2, k + 1, k, k + n + 1, k + n + 2);
      }
    }
  }
  const pouch = new THREE.BufferGeometry();
  pouch.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pouch.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  pouch.setIndex(idx);
  pouch.computeVertexNormals();
  return { pouch, map: weave(false), bump: weave(true) };
};
let ketupatKit: ReturnType<typeof ketupatParts> | null = null;

/** A strip of palm leaf along a curve, folded slightly down its middle. */
function leaf(points: THREE.Vector3[], width: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points), n = 18;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPoint(t), d = curve.getTangent(t);
    const s = new THREE.Vector3(0, 0, 1).cross(d).normalize().multiplyScalar(width * (t < 0.7 ? 1 : (1 - t) / 0.3 + 0.03));
    pos.push(p.x - s.x, p.y - s.y, p.z, p.x, p.y, p.z + width * 0.35, p.x + s.x, p.y + s.y, p.z);
    if (i < n) for (const k of [0, 1]) idx.push(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k, i * 3 + k + 4, i * 3 + k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function ketupat(): { body: THREE.Group; tail: THREE.Object3D } {
  const kit = (ketupatKit ??= ketupatParts());
  const body = new THREE.Group();
  add(body, kit.pouch, std({ map: kit.map, bumpMap: kit.bump, bumpScale: 3, roughness: 0.58 }));
  const palm = std({ color: 0x9db544, roughness: 0.6, side: THREE.DoubleSide });
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  add(body, leaf([v(-0.02, 0, 0), v(-0.03, -0.08, 0.01), v(0, -0.15, 0.02)], 0.018), palm);
  add(body, leaf([v(0.02, 0, 0), v(0.03, -0.08, -0.01), v(0, -0.15, -0.02)], 0.018), palm);
  const tail = new THREE.Group();
  tail.position.y = -0.85;
  body.add(tail);
  for (const [x, y, z, w] of [[-0.17, -0.34, 0.06, 0.024], [0.15, -0.3, 0.05, 0.022], [-0.05, -0.42, -0.05, 0.02], [0.07, -0.38, -0.04, 0.02]]) add(tail, leaf([v(0, 0.02, 0), v(x * 0.25, y * 0.3, z), v(x * 0.8, y * 0.7, z * 1.6), v(x * 1.1, y, z)], w), palm);
  return { body, tail };
}

// --- Christmas tree and hat ------------------------------------------------

export function tree(): Piece {
  const group = new THREE.Group();
  const sway = new THREE.Group();
  group.add(sway);
  const rnd = seededRandom(25);
  const H = 3.7, R = 1.3, foot = 0.5;
  const reach = (h: number) => R * (1 - h) ** 0.86 + 0.05; // h: 0 at the lowest branch, 1 at the top
  add(sway, new THREE.CylinderGeometry(0.05, 0.13, H, 12), std({ color: 0x4a2f1c, roughness: 0.95 }), 0, H / 2);
  add(sway, new THREE.ConeGeometry(R * 0.62, H - foot, 20), std({ color: 0x08210f, roughness: 1 }), 0, foot + (H - foot) / 2);
  // One twig: a stem with needles all round it. Every branch is a few of them.
  const parts: THREE.BufferGeometry[] = [];
  const needles = TOUCH ? 22 : 34;
  for (let i = 0; i < needles; i++) {
    const t = i / needles, a = i * 2.4;
    const g = new THREE.ConeGeometry(0.009, 0.15 * (1 - t * 0.35), 3, 1, true);
    g.translate(0, 0.07, 0);
    g.rotateX(0.95);
    g.rotateY(a);
    g.translate(0, t * 0.4, 0);
    parts.push(g);
  }
  const twig = merge(parts);
  const count = TOUCH ? 620 : 1000;
  const twigs = new THREE.InstancedMesh(twig, std({ color: 0xffffff, roughness: 0.85, envMapIntensity: 0.22, side: THREE.DoubleSide }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const h = 1 - Math.sqrt(1 - (i + 0.5) / count) * 0.999;
    // Whorls: branches come in rings, with darker gaps between.
    const ring = Math.round(h * 13) / 13, hh = THREE.MathUtils.lerp(h, ring, 0.6);
    const a = i * 2.39996 + rnd() * 0.3, out = 0.5 + 0.5 * Math.sqrt(rnd());
    const r = reach(hh) * out;
    dir.set(Math.cos(a), 0.12 - 0.42 * (1 - hh) + (hh > 0.9 ? 1.2 : 0), Math.sin(a)).normalize();
    const s = 0.75 + 0.5 * (1 - hh);
    m.compose(new THREE.Vector3(Math.cos(a) * Math.max(0, r - 0.3 * s), foot + hh * (H - foot) - r * 0.2 + 0.12, Math.sin(a) * Math.max(0, r - 0.3 * s)), q.setFromUnitVectors(up, dir), new THREE.Vector3(s, s, s));
    twigs.setMatrixAt(i, m);
    // Fresh green at the tips, deep inside, a breath of snow here and there.
    col.setHSL(0.31 + rnd() * 0.04, 0.62, 0.07 + 0.12 * out * out + rnd() * 0.04);
    if (rnd() < 0.05) col.lerp(new THREE.Color(0xdfeef2), 0.55);
    twigs.setColorAt(i, col);
  }
  twigs.castShadow = twigs.receiveShadow = true;
  sway.add(twigs);
  const shine = (c: number) => std({ color: c, metalness: 0.85, roughness: 0.14, envMapIntensity: 1.5 });
  const balls = [shine(0xc4101c), shine(0xe0a030), shine(0xd8dde2), shine(0x1c56b8)], ball = new THREE.SphereGeometry(1, 24, 16), cap = gold();
  const spot = (i: number, n: number, k: number) => {
    const h = 0.02 + ((i + 0.5) / n) * 0.86, a = i * 2.39996 + k;
    const r = reach(h) * 0.97;
    return new THREE.Vector3(Math.cos(a) * r, foot + h * (H - foot) - r * 0.2, Math.sin(a) * r);
  };
  for (let i = 0; i < 34; i++) {
    const p = spot(i, 34, 0.4), s = 0.105 - 0.045 * (i / 34);
    add(sway, ball, balls[i % 4], p.x, p.y, p.z).scale.setScalar(s);
    add(sway, new THREE.CylinderGeometry(s * 0.25, s * 0.25, s * 0.35, 10), cap, p.x, p.y + s * 1.05, p.z);
  }
  const lamps: Array<{ m: THREE.MeshBasicMaterial; s: THREE.Sprite }> = [];
  const colors = [0xffc060, 0xff5040, 0x60ff90, 0x70b0ff];
  for (let i = 0; i < 48; i++) {
    const p = spot(i, 48, 2.1);
    const bm = new THREE.MeshBasicMaterial({ color: colors[i % 4] });
    const b = add(sway, ball, bm, p.x, p.y, p.z);
    b.scale.setScalar(0.026);
    b.castShadow = false;
    const s = glow(colors[i % 4], 0.34, 0.8);
    s.position.copy(p).multiplyScalar(1.02);
    sway.add(s);
    lamps.push({ m: bm, s });
  }
  // Star on top.
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5, r = i % 2 ? 0.12 : 0.28;
    i ? shape.lineTo(Math.sin(a) * r, Math.cos(a) * r) : shape.moveTo(0, r);
  }
  shape.closePath();
  const starMat = std({ color: 0xffc23a, metalness: 0.8, roughness: 0.22, emissive: 0xff9a10, emissiveIntensity: 0.45, envMapIntensity: 1.4 });
  const star = add(sway, new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.03, bevelSegments: 1 }).translate(0, 0, -0.015), starMat, 0, H + 0.26);
  const shineStar = glow(0xffb040, 1.3, 0.5);
  shineStar.position.y = H + 0.26;
  sway.add(shineStar);
  // Presents under it.
  const paper = (c: number) => std({ color: c, roughness: 0.42 }), ribbon = (c: number) => std({ color: c, roughness: 0.25, metalness: 0.3 });
  for (const [x, z, s, h, c, r, yaw] of [[-0.75, 0.75, 0.6, 0.42, 0xb3121c, 0xe8b440, 0.4], [0.05, 1.05, 0.44, 0.52, 0x1d4f9e, 0xe9edf0, -0.25], [0.8, 0.7, 0.62, 0.36, 0xe4dcc8, 0xb3121c, 0.7], [-0.2, 0.4, 0.5, 0.7, 0x1c6b3a, 0xe8b440, 0.1]]) {
    const box = new THREE.Group();
    box.position.set(x, 0, z);
    box.rotation.y = yaw;
    group.add(box);
    const rb = ribbon(r);
    add(box, new THREE.BoxGeometry(s, h, s), paper(c), 0, h / 2);
    add(box, new THREE.BoxGeometry(s * 1.012, h * 1.01, s * 0.14), rb, 0, h / 2);
    add(box, new THREE.BoxGeometry(s * 0.14, h * 1.01, s * 1.012), rb, 0, h / 2);
    for (const k of [1, -1]) {
      const loop = add(box, new THREE.TorusGeometry(s * 0.13, s * 0.035, 8, 20), rb, k * s * 0.12, h + s * 0.1);
      loop.scale.z = 1.6;
      loop.rotation.set(0, 0.4 * k, k * 0.5);
    }
  }
  return { group, move: (t) => {
    sway.rotation.z = Math.sin(t * 0.9) * 0.012;
    sway.rotation.y = Math.sin(t * 0.25) * 0.35;
    star.rotation.y = t * 0.9;
    shineStar.material.opacity = 0.45 + 0.15 * Math.sin(t * 2.3);
    lamps.forEach((l, i) => {
      const k = 0.2 + 0.8 * Math.max(0, Math.sin(t * 2.2 + (i % 4) * 1.57 + i * 0.05)) ** 0.7;
      l.s.material.opacity = 0.85 * k;
      l.m.color.setHex(colors[i % 4]).multiplyScalar(0.35 + 0.65 * k);
    });
  } };
}

/** Non-indexed merge of plain geometries (position and normal). */
function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [];
  for (const g0 of list) {
    const g = g0.toNonIndexed();
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
    g.dispose();
    g0.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** White fur standing up from a surface: thousands of tiny hairs. */
function fur(n: number, at: (i: number, p: THREE.Vector3, out: THREE.Vector3) => void, length: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.011, length, 3, 1, true).translate(0, length / 2, 0), std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), n);
  const rnd = seededRandom(3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), o = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    at(i, p, o);
    o.x += (rnd() - 0.5) * 0.9;
    o.y += (rnd() - 0.5) * 0.9 - 0.15;
    o.z += (rnd() - 0.5) * 0.9;
    const s = 0.7 + rnd() * 0.6;
    m.compose(p, q.setFromUnitVectors(up, o.normalize()), new THREE.Vector3(1, s, 1));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setScalar(0.72 + rnd() * 0.28));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A felt hat 1 unit wide, standing on y = 0. */
export function hat(): Piece {
  const group = new THREE.Group();
  const felt = std({
    color: 0xb80f18, roughness: 0.95, side: THREE.DoubleSide, bumpScale: 1.5,
    bumpMap: paint(256, 256, (c) => {
      const rnd = seededRandom(8);
      c.fillStyle = '#808080';
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 9000; i++) {
        const v = Math.floor(rnd() * 255);
        c.fillStyle = `rgba(${v},${v},${v},0.35)`;
        c.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1);
      }
    }, false),
  });
  // The cone flops over to the right, with a few folds.
  const spine = new THREE.CatmullRomCurve3([[0, 0.08, 0], [0.01, 0.34, 0], [0.1, 0.6, 0.02], [0.33, 0.72, 0.05], [0.55, 0.58, 0.09], [0.63, 0.36, 0.12]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const N = 40, M = 34;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= M; j++) {
    const t = j / M, p = spine.getPoint(t), d = spine.getTangent(t);
    const u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), w = new THREE.Vector3().crossVectors(d, u).normalize();
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = (0.4 * (1 - t) ** 0.8 + 0.045) * (1 + 0.05 * Math.sin(t * 21 + Math.cos(a) * 2) * Math.sin(Math.PI * t));
      pos.push(p.x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r);
      uv.push((i / N) * 3, t * 3);
      if (i < N && j < M) {
        const k = j * (N + 1) + i;
        idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
      }
    }
  }
  const cone = new THREE.BufferGeometry();
  cone.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cone.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  cone.setIndex(idx);
  cone.computeVertexNormals();
  add(group, cone, felt);
  const white = std({ color: 0xe9ebee, roughness: 1 });
  add(group, new THREE.TorusGeometry(0.42, 0.085, 14, 48).rotateX(Math.PI / 2), white, 0, 0.09);
  const n = TOUCH ? 1500 : 2600;
  group.add(fur(n, (i, p, o) => {
    const a = i * 2.39996, b = i * 0.754;
    o.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
    p.set(Math.cos(a) * 0.42, 0.09, Math.sin(a) * 0.42).addScaledVector(o, 0.08);
  }, 0.055));
  const pom = new THREE.Group();
  pom.position.set(0.64, 0.3, 0.13);
  group.add(pom);
  add(pom, new THREE.SphereGeometry(0.095, 18, 12), white);
  pom.add(fur(Math.round(n / 3), (i, p, o) => {
    const y = 1 - ((i + 0.5) / (n / 3)) * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
    o.set(Math.cos(a) * r, y, Math.sin(a) * r);
    p.copy(o).multiplyScalar(0.088);
  }, 0.065));
  return { group, move: (t) => {
    group.rotation.z = 0.2 + Math.sin(t * 1.4) * 0.035;
    group.rotation.y = -0.25 + Math.sin(t * 0.8) * 0.18;
    pom.position.x = 0.64 + Math.sin(t * 1.4 - 0.8) * 0.015;
  } };
}

// --- Pennants --------------------------------------------------------------

/** Red and white cloth pennants on ropes from edge to edge of a screen `w` wide. */
export function pennants(w: number): Piece {
  const group = new THREE.Group();
  const cloth = paint(128, 128, (c) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 2) {
      c.fillStyle = i % 4 ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.3)';
      c.fillRect(i, 0, 1, 128);
      c.fillRect(0, i, 128, 1);
    }
  }, false);
  const mats = [0xc01019, 0xf1efe9].map((color) => std({ color, roughness: 0.8, side: THREE.DoubleSide, bumpMap: cloth, bumpScale: 0.6 }));
  // Four shapes of flutter shared by all.
  const U = 8, V = 10, W = 0.62, L = 0.92;
  const shapes = Array.from({ length: 4 }, () => {
    const g = new THREE.PlaneGeometry(1, 1, U, V);
    (g.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return g;
  });
  const spans = Math.max(2, Math.round(w / 6));
  const flags: THREE.Mesh[] = [];
  const rope = std({ color: 0xd8cbb0, roughness: 0.9 });
  for (const [row, y0, z] of [[0, 4.95, 0], [1, 5.0, -0.55]]) {
    const n = spans + row, span = w / (n - row * 0.5);
    for (let s = 0; s < n; s++) {
      const x0 = -w / 2 + (s - row * 0.5) * span;
      const at = (k: number) => new THREE.Vector3(x0 + k * span, y0 - 0.55 * 4 * k * (1 - k), z);
      add(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8))), 24, 0.022, 6), rope);
      const m = Math.round(span / 0.78);
      for (let i = 0; i < m; i++) {
        const p = at((i + 0.5) / m), q = at((i + 0.6) / m);
        const f = add(group, shapes[(i + s) % 4], mats[i % 2], p.x, p.y, p.z);
        f.rotation.z = Math.atan2(q.y - p.y, q.x - p.x);
        flags.push(f);
      }
    }
  }
  return { group, move: (t) => {
    shapes.forEach((g, k) => {
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      const wind = 0.75 + 0.25 * Math.sin(t * 0.6 + k);
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
        const v = j / V, u = (i / U) * 2 - 1;
        const lift = v * wind;
        p.setXYZ(j * (U + 1) + i, (u * W * (1 - v)) / 2, -L * v * (1 - 0.1 * lift), lift * (0.16 * Math.sin(t * 3.4 + k * 1.6 - v * 3.2 + u * 0.9) + 0.13));
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    });
    flags.forEach((f, i) => (f.rotation.y = Math.sin(t * 1.1 + i * 0.9) * 0.16));
  } };
}

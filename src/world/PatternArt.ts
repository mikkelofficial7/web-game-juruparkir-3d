// Wall and dome patterns of the public places on one sheet of 4 x 4 pictures:
// perforated brick, stone, batik, mosque lattice, stained glass and the like.
// Painted pale where the wall's own colour should come through.

import { seededRandom } from '../geo/geometry2d';

type Ctx = CanvasRenderingContext2D;
const N = 4, S = 256;
export const PATTERN_SIZE = N * S;
const ORDER = ['roster', 'stone', 'batik', 'lattice', 'dome', 'glassArt', 'cladding', 'louvre', 'brick', 'woodDoor', 'glassDoor', 'gold', 'goods', 'marble', 'rollDoor', 'deck'] as const;
export type PatternKey = (typeof ORDER)[number];
/** The material a picture is drawn with: some have a light on behind them after dark. */
export const patternMat = (key: PatternKey): 'patterns' | 'patternsLit' => (key === 'glassDoor' || key === 'glassArt' || key === 'goods' || key === 'deck' ? 'patternsLit' : 'patterns');

/** Corners for `MeshBatch.quad`: bottom left, bottom right, top right, top left. */
export function patternUV(key: PatternKey, u0 = 0, u1 = 1, v0 = 0, v1 = 1): number[] {
  const i = ORDER.indexOf(key), e = 0.012, k = 1 - 2 * e;
  const u = (t: number) => ((i % N) + e + t * k) / N, v = (t: number) => 1 - (Math.floor(i / N) + 1 - e - t * k) / N;
  return [u(u0), v(v0), u(u1), v(v0), u(u1), v(v1), u(u0), v(v1)];
}

const R = seededRandom(91);
const grey = (l: number) => `rgb(${l},${l},${l})`;
const fill = (c: Ctx, s: string, x: number, y: number, w: number, h: number) => { c.fillStyle = s; c.fillRect(x, y, w, h); };
const star = (c: Ctx, x: number, y: number, r: number, n: number, k: number) => {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath();
};

const DRAW: Record<PatternKey, (c: Ctx) => void> = {
  // Hollow blocks with the dark of the corridor behind.
  roster: (c) => {
    fill(c, '#e6e3dc', 0, 0, S, S);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64, y = j * 64;
      fill(c, '#9b968c', x, y, 64, 2); fill(c, '#9b968c', x, y, 2, 64);
      for (const [a, b] of [[9, 9], [36, 9], [9, 36], [36, 36]]) { fill(c, '#25211e', x + a, y + b, 20, 20); fill(c, '#6d675e', x + a, y + b + 16, 20, 4); }
    }
  },
  stone: (c) => {
    fill(c, '#3c3b39', 0, 0, S, S);
    for (let y = 0, r = 0; y < S; y += 32, r++) for (let x = r % 2 ? -34 : 0; x < S; x += 68) {
      const l = 105 + R() * 70;
      fill(c, `rgb(${l},${l * 0.97},${l * 0.92})`, x + 2, y + 2, 64, 28);
      for (let k = 0; k < 26; k++) fill(c, `rgba(${R() < 0.5 ? '20,20,20' : '235,232,225'},0.13)`, x + 3 + R() * 58, y + 3 + R() * 24, 1 + R() * 6, 1 + R() * 2);
    }
  },
  batik: (c) => {
    fill(c, '#b5603a', 0, 0, S, S);
    c.strokeStyle = '#7a3420'; c.lineWidth = 5;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64 + 32, y = j * 64 + 32;
      for (const a of [0.785, 2.356, 3.927, 5.498]) { c.beginPath(); c.ellipse(x + Math.cos(a) * 23, y + Math.sin(a) * 23, 20, 9, a, 0, 7); c.stroke(); }
      c.fillStyle = '#e8b98a'; star(c, x, y, 9, 4, 0.45); c.fill();
      c.fillStyle = '#7a3420'; c.beginPath(); c.arc(i * 64, j * 64, 4, 0, 7); c.fill();
    }
    c.strokeStyle = '#33211a'; c.lineWidth = 3; for (let i = 0; i <= 2; i++) { c.strokeRect(i * 128, -4, 128, S + 8); }
  },
  // Eight-pointed stars cut out of a pale screen.
  lattice: (c) => {
    fill(c, '#eeebe2', 0, 0, S, S);
    c.fillStyle = '#28302e';
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { star(c, i * 64, j * 64, 27, 8, 0.62); c.fill(); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { star(c, i * 64 + 32, j * 64 + 32, 17, 4, 0.5); c.fill(); }
  },
  // Enamelled sheets of a mosque dome: lozenges in the dome's own colour.
  dome: (c) => {
    fill(c, '#f4f2e6', 0, 0, S, S);
    for (let i = -1; i < 5; i++) for (let j = -1; j < 5; j++) {
      const x = i * 64 + (j % 2 ? 32 : 0) + 32, y = j * 64 + 32;
      for (const [r, l] of [[44, 150], [32, 235], [20, 110]]) { c.fillStyle = grey(l); c.beginPath(); c.moveTo(x, y - r * 1.45); c.lineTo(x + r * 0.72, y); c.lineTo(x, y + r * 1.45); c.lineTo(x - r * 0.72, y); c.fill(); }
    }
    c.fillStyle = 'rgba(255,255,255,0.10)'; for (let x = 0; x < S; x += 64) c.fillRect(x, 0, 2, S);
  },
  glassArt: (c) => {
    fill(c, '#15171a', 0, 0, S, S);
    const ink = ['#9a2430', '#c98a1f', '#1f4f92', '#2d7a4a', '#7a3d84', '#d9c06a', '#3d86b0'];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { c.fillStyle = ink[(i * 3 + j * 5 + ((i * j) % 2)) % 7]; c.beginPath(); c.moveTo(i * 64 + 4, j * 32 + 3); c.lineTo(i * 64 + 60, j * 32 + (i % 2 ? 3 : 10)); c.lineTo(i * 64 + 60, j * 32 + 29); c.lineTo(i * 64 + 4, j * 32 + (i % 2 ? 22 : 29)); c.fill(); }
    fill(c, '#15171a', 104, 24, 48, 208); fill(c, '#15171a', 64, 72, 128, 48);
    fill(c, '#f0dc9a', 111, 31, 34, 194); fill(c, '#f0dc9a', 71, 79, 114, 34);
  },
  // Aluminium panels with open joints.
  cladding: (c) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
      const l = 232 + R() * 14; fill(c, grey(l), i * 128, j * 64, 128, 64);
      const g = c.createLinearGradient(0, j * 64, 0, j * 64 + 64); g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.07)'); c.fillStyle = g; c.fillRect(i * 128, j * 64, 128, 64);
      fill(c, '#8a8a88', i * 128, j * 64, 128, 3); fill(c, '#8a8a88', i * 128, j * 64, 3, 64);
      c.fillStyle = 'rgba(60,55,45,0.10)'; for (let k = 0; k < 4; k++) c.fillRect(i * 128 + R() * 124, j * 64 + 3, 2, 12 + R() * 40);
    }
  },
  louvre: (c) => { for (let y = 0; y < S; y += 16) { const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#f2f1ec'); g.addColorStop(0.6, '#b9b8b2'); g.addColorStop(0.66, '#2a2b2c'); g.addColorStop(1, '#3a3b3c'); c.fillStyle = g; c.fillRect(0, y, S, 16); } for (const x of [0, 126, 252]) fill(c, '#d9d8d2', x, 0, 4, S); },
  brick: (c) => {
    fill(c, '#b3a898', 0, 0, S, S);
    for (let y = 0, r = 0; y < S; y += 16, r++) for (let x = r % 2 ? -21 : 0; x < S; x += 42.7) { const k = 0.8 + R() * 0.35; fill(c, `rgb(${150 * k},${72 * k},${54 * k})`, x + 1.5, y + 1.5, 39.5, 13); }
  },
  woodDoor: (c) => {
    fill(c, '#5a3520', 0, 0, S, S);
    for (let k = 0; k < 160; k++) fill(c, `rgba(${R() < 0.5 ? '30,14,6' : '150,96,58'},0.16)`, R() * S, 0, 1 + R() * 2, S);
    for (const x of [0, 128]) for (const [y, h] of [[14, 84], [112, 60], [186, 58]]) { fill(c, '#2f1a0e', x + 18, y, 92, h); fill(c, '#7a4a2c', x + 23, y + 5, 82, h - 10); fill(c, '#643b23', x + 32, y + 14, 64, h - 28); }
    fill(c, '#23130a', 125, 0, 6, S); fill(c, '#d9b34a', 112, 128, 6, 26); fill(c, '#d9b34a', 138, 128, 6, 26);
  },
  // Lobby or shop doors, warm light inside.
  glassDoor: (c) => {
    const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#d9c9a0'); g.addColorStop(0.35, '#8a7c62'); g.addColorStop(1, '#3a3630'); c.fillStyle = g; c.fillRect(0, 0, S, S);
    fill(c, '#4a3a2a', 30, 150, 80, 50); fill(c, '#efe2c0', 34, 146, 72, 6); fill(c, '#6a5a44', 150, 120, 60, 90);
    for (const x of [40, 110, 190]) fill(c, '#fff4d0', x, 18, 26, 7);
    c.strokeStyle = '#1d2023'; c.lineWidth = 8; for (let i = 0; i < 4; i++) c.strokeRect(i * 64, 4, 64, S - 6); fill(c, '#1d2023', 0, 58, S, 6);
    for (const x of [54, 68, 182, 196]) fill(c, '#d0d3d5', x, 130, 4, 50);
  },
  gold: (c) => {
    fill(c, '#a8791f', 0, 0, S, S);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#e3b548' : '#c9962f'; star(c, i * 32 + 16, j * 32 + 16, 15, 4, 0.55); c.fill(); c.fillStyle = '#7a2020'; c.beginPath(); c.arc(i * 32 + 16, j * 32 + 16, 3, 0, 7); c.fill(); }
  },
  // Heaped market goods in crates.
  goods: (c) => {
    fill(c, '#1c1713', 0, 0, S, S);
    const ink = ['#c93a24', '#e08a24', '#4f8f34', '#d9c23a', '#8a4a2a', '#e6e0cc', '#6a3b78', '#7fb04a'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 64, y = j * 64, col = ink[(i * 3 + j * 5) % 8];
      for (let k = 0; k < 42; k++) { c.fillStyle = col; c.globalAlpha = 0.65 + R() * 0.35; c.beginPath(); c.arc(x + 8 + R() * 48, y + 16 + R() * 28, 5 + R() * 3, 0, 7); c.fill(); c.globalAlpha = 0.3; c.fillStyle = '#ffffff'; c.fillRect(x + 8 + R() * 46, y + 16 + R() * 26, 2, 2); c.globalAlpha = 1; }
      fill(c, '#9a7446', x + 2, y + 46, 60, 7); fill(c, '#7a5a34', x + 2, y + 55, 60, 7);
    }
  },
  marble: (c) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const l = 226 + R() * 14; fill(c, `rgb(${l},${l - 5},${l - 14})`, i * 128, j * 128, 127, 127); } c.strokeStyle = 'rgba(120,105,85,0.30)'; for (let k = 0; k < 22; k++) { c.lineWidth = 0.6 + R() * 1.6; let x = R() * S, y = R() * S; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 5; q++) c.lineTo((x += (R() - 0.3) * 60), (y += (R() - 0.4) * 60)); c.stroke(); } c.strokeStyle = '#a89c88'; c.lineWidth = 2; c.strokeRect(0, 0, 128, 128); c.strokeRect(128, 128, 128, 128); },
  rollDoor: (c) => { for (let y = 0; y < S; y += 12) { fill(c, '#e2e4e5', 0, y, S, 7); fill(c, '#a7abad', 0, y + 7, S, 3); fill(c, '#63686b', 0, y + 10, S, 2); } c.fillStyle = 'rgba(90,60,35,0.12)'; for (let k = 0; k < 14; k++) c.fillRect(R() * S, R() * 120, 3, 40 + R() * 90); },
  // Inside of a parking deck: lamps, beams, the tops of parked cars.
  deck: (c) => {
    const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#4a4b4c'); g.addColorStop(0.5, '#2b2c2e'); g.addColorStop(1, '#17181a'); c.fillStyle = g; c.fillRect(0, 0, S, S);
    for (const x of [30, 158]) { fill(c, '#dfe6e0', x, 26, 60, 6); fill(c, 'rgba(220,235,220,0.10)', x - 14, 32, 88, 60); }
    for (const x of [0, 126, 250]) fill(c, '#5f6061', x, 0, 9, S);
    const ink = ['#c9cbcc', '#2d3034', '#8f1f22', '#a9adb0'];
    for (let i = 0; i < 4; i++) { const x = i * 64 + 12; c.fillStyle = ink[i]; c.beginPath(); c.moveTo(x, 236); c.lineTo(x, 196); c.lineTo(x + 8, 192); c.lineTo(x + 12, 170); c.lineTo(x + 34, 170); c.lineTo(x + 38, 192); c.lineTo(x + 46, 196); c.lineTo(x + 46, 236); c.fill(); fill(c, '#14171a', x + 13, 174, 20, 17); fill(c, '#e9e3c4', x + 3, 202, 8, 5); fill(c, '#e9e3c4', x + 35, 202, 8, 5); }
  },
};

export function paintPatterns(c: Ctx): void {
  ORDER.forEach((key, i) => {
    c.save();
    c.beginPath(); c.rect((i % N) * S, Math.floor(i / N) * S, S, S); c.clip(); c.translate((i % N) * S, Math.floor(i / N) * S);
    DRAW[key](c);
    c.restore();
  });
}

// What is painted on a gerobak: for every trade a long side panel and a front
// panel (name, a picture of the food, borders), and lettering for the glass.
// All made up here on a canvas; no real stall is copied.

import * as THREE from 'three';
import { VENDOR_TYPES, type VendorType } from '../game/VendorTypes';

type Ctx = CanvasRenderingContext2D;

const COLS = 2;
/** One row per two trades, with the last cell for the TUTUP board. */
const ROWS = Math.ceil((VENDOR_TYPES.length + 1) / COLS);
const SIDE = 640, FRONT = 320, H = 160;
const GLASS_W = 512, GLASS_H = 64;

/** Words stuck on the glass, as cut-out letters. */
const GLASS: Record<string, string> = {
  bakso: 'URAT • TELUR • HALUS • MIE • BIHUN', siomay: 'TAHU • KOL • PARE • KENTANG • TELUR', mieayam: 'MIE AYAM • PANGSIT • CEKER • BAKSO',
  gorengan: 'BAKWAN • TEMPE • TAHU ISI • PISANG', nasgor: 'NASI GORENG • MIE • KWETIAU • CAPCAY', bubur: 'CAKWE • KACANG • TELUR • SATE USUS',
  roti: 'COKLAT • KEJU • KELAPA • SRIKAYA', tahubulat: 'DIGORENG DADAKAN • GURIH • ANGET', cilok: 'BUMBU KACANG • SAOS • KECAP',
  buah: 'SEMANGKA • MELON • NANAS • PEPAYA', batagor: 'BATAGOR • SIOMAY • BUMBU KACANG', ketoprak: 'LONTONG • TAHU • BIHUN • TOGE',
  martabak: 'KEJU • COKLAT • KACANG • WIJEN', telurgulung: 'ORIGINAL • SOSIS • PEDAS MANIS', pempek: 'KAPAL SELAM • LENJER • ADAAN • KULIT', jagung: 'JAGUNG MANIS • KACANG REBUS',
};

const text = (g: Ctx, s: string, x: number, y: number, size: number, max: number, font: string): void => {
  do g.font = font.replace('{}', String(size));
  while (g.measureText(s).width > max && (size -= 2) > 10);
  g.fillText(s, x, y);
};
const shape = (g: Ctx, col: string, pts: Array<[number, number]>): void => {
  g.fillStyle = col;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.stroke();
};
const oval = (g: Ctx, col: string, x: number, y: number, rx: number, ry: number, turn = 0, a0 = 0, a1 = Math.PI * 2): void => {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, a0, a1);
  g.closePath();
  g.fill();
  g.stroke();
};
const line = (g: Ctx, col: string, w: number, pts: Array<[number, number]>): void => {
  g.save();
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.restore();
};

/** Hand-painted picture of the goods, about 1 unit high round (0, 0). */
function picture(g: Ctx, id: string): void {
  const bowl = (fill: string, on: () => void, dish = '#f7f4ea') => {
    oval(g, fill, 0, -0.02, 0.5, 0.17);
    on();
    oval(g, dish, 0, 0, 0.5, 0.42, 0, 0, Math.PI);
    line(g, '#c4161c', 0.03, [[-0.42, 0.13], [0.42, 0.13]]);
    oval(g, '#c4161c', 0, 0.26, 0.07, 0.06);
  };
  const steam = () => { for (const x of [-0.2, 0, 0.2]) line(g, 'rgba(255,255,255,0.75)', 0.035, [[x, -0.24], [x + 0.05, -0.32], [x - 0.03, -0.4], [x + 0.03, -0.48]]); };
  const balls = (cols: string[], r: number, at: Array<[number, number]>) => at.forEach(([x, y], i) => oval(g, cols[i % cols.length], x, y, r, r * 0.92));
  const HEAP: Array<[number, number]> = [[-0.3, 0.22], [0, 0.24], [0.3, 0.22], [-0.15, 0], [0.16, 0], [0, -0.22]];
  const glass = (col: string, x = 0) => {
    shape(g, '#eaf4f4', [[x - 0.26, -0.42], [x + 0.26, -0.42], [x + 0.18, 0.45], [x - 0.18, 0.45]]);
    shape(g, col, [[x - 0.23, -0.18], [x + 0.23, -0.18], [x + 0.17, 0.42], [x - 0.17, 0.42]]);
    line(g, '#d9342b', 0.05, [[x + 0.02, 0.2], [x + 0.2, -0.5]]);
  };
  const bottle = (x: number, col: string) => {
    shape(g, col, [[x - 0.12, 0.45], [x - 0.12, -0.1], [x - 0.05, -0.26], [x - 0.05, -0.42], [x + 0.05, -0.42], [x + 0.05, -0.26], [x + 0.12, -0.1], [x + 0.12, 0.45]]);
    shape(g, '#f7f1dc', [[x - 0.12, 0.24], [x - 0.12, 0], [x + 0.12, 0], [x + 0.12, 0.24]]);
    oval(g, '#8a5a32', x, -0.44, 0.06, 0.05);
  };
  const skewer = (on: (t: number) => void) => { line(g, '#d9b56a', 0.035, [[-0.48, 0.42], [0.46, -0.42]]); for (const t of [0, 1, 2, 3]) on(t); };
  switch (id) {
    case 'bakso': bowl('#d9a45a', () => { balls(['#b08a68', '#a37c5a'], 0.14, [[-0.24, -0.06], [0.02, -0.12], [0.26, -0.05]]); steam(); }); break;
    case 'mieayam': bowl('#e8c04a', () => {
      for (let i = 0; i < 7; i++) line(g, i % 2 ? '#fff0a0' : '#c99a26', 0.035, [[-0.4 + i * 0.1, -0.03], [-0.3 + i * 0.1, -0.13], [-0.2 + i * 0.1, -0.02]]);
      balls(['#8a4a20'], 0.07, [[-0.1, -0.12], [0.05, -0.14], [0.14, -0.08]]);
      oval(g, '#3f9b3a', 0.3, -0.12, 0.13, 0.06, -0.5);
      line(g, '#a4392a', 0.035, [[0.1, -0.05], [0.44, -0.5]]); line(g, '#a4392a', 0.035, [[0.16, -0.03], [0.5, -0.46]]);
    }); break;
    case 'bubur': bowl('#f7efd8', () => { balls(['#d9a03a', '#6aa83a', '#8a4a20'], 0.07, [[-0.2, -0.05], [0, -0.08], [0.16, -0.03], [0.28, -0.06]]); steam(); }); break;
    case 'siomay': case 'batagor': case 'ketoprak': {
      oval(g, '#f7f4ea', 0, 0.2, 0.52, 0.24);
      balls(id === 'siomay' ? ['#efe0bd', '#f6ecd2', '#9cc26a'] : id === 'batagor' ? ['#c98a3a', '#dba24e'] : ['#f3ead0', '#d9b070', '#f3ead0'], 0.16, [[-0.26, 0.1], [0.02, 0.14], [0.28, 0.1], [-0.12, -0.08], [0.15, -0.08]]);
      line(g, '#6a3312', 0.09, [[-0.36, 0.05], [-0.12, -0.12], [0.06, 0.08], [0.28, -0.04]]);
      line(g, '#1d0f08', 0.03, [[-0.3, 0.14], [0, 0], [0.34, 0.12]]);
      break;
    }
    case 'gorengan': balls(['#d9962e', '#c57f22', '#e3ad4c'], 0.19, HEAP); break;
    case 'tahubulat': balls(['#e6a93c', '#d9962e'], 0.17, HEAP); break;
    case 'cilok': skewer((t) => oval(g, '#efe3c8', -0.26 + t * 0.17, 0.23 - t * 0.155, 0.13, 0.12)); line(g, '#7a2f12', 0.07, [[-0.2, 0.1], [0.0, 0.02], [0.12, -0.16], [0.28, -0.24]]); break;
    case 'sate':
      for (const o of [-0.2, 0, 0.2]) {
        g.save();
        g.translate(o * 0.7, o);
        line(g, '#e0c080', 0.03, [[-0.48, 0.12], [0.48, -0.12]]);
        for (const t of [-0.22, -0.05, 0.12, 0.29]) oval(g, '#8a431a', t, -t * 0.25, 0.09, 0.075);
        g.restore();
      }
      break;
    case 'nasgor':
      oval(g, '#f7f4ea', 0, 0.2, 0.54, 0.25);
      oval(g, '#d98a32', 0, 0.06, 0.38, 0.25);
      oval(g, '#ffffff', 0.02, -0.08, 0.25, 0.14);
      oval(g, '#f6b21b', 0.04, -0.1, 0.09, 0.075);
      for (const x of [-0.38, -0.3]) oval(g, '#a4d060', x, 0.22, 0.09, 0.06);
      break;
    case 'roti':
      oval(g, '#c9832e', 0, 0.08, 0.5, 0.3);
      for (const x of [-0.24, 0, 0.24]) line(g, '#f1c987', 0.07, [[x - 0.05, -0.12], [x + 0.07, 0.12]]);
      break;
    case 'eskrim':
      shape(g, '#d9a04e', [[-0.22, 0], [0.22, 0], [0, 0.52]]);
      line(g, '#9c6424', 0.02, [[-0.14, 0.02], [0.05, 0.34]]); line(g, '#9c6424', 0.02, [[0.14, 0.02], [-0.05, 0.34]]);
      balls(['#f7a8c0', '#fff3c8', '#7a4a2c'], 0.19, [[-0.15, -0.1], [0.15, -0.1], [0, -0.32]]);
      break;
    case 'buah':
      oval(g, '#2f8a34', 0, -0.12, 0.5, 0.5, 0, 0, Math.PI);
      oval(g, '#f2f0d8', 0, -0.12, 0.44, 0.43, 0, 0, Math.PI);
      oval(g, '#e2323f', 0, -0.12, 0.39, 0.38, 0, 0, Math.PI);
      for (const [x, y] of [[-0.2, 0], [0, 0.08], [0.2, 0], [-0.08, -0.03], [0.1, -0.04]]) oval(g, '#1d1208', x, y, 0.02, 0.035);
      break;
    case 'gas':
      oval(g, '#46b04f', 0, 0.12, 0.36, 0.34);
      shape(g, '#3a9a44', [[-0.2, -0.16], [-0.2, -0.4], [0.2, -0.4], [0.2, -0.16]]);
      oval(g, '#d9d9d0', 0, -0.28, 0.07, 0.09);
      break;
    case 'galon':
      shape(g, '#6db7ee', [[-0.28, 0.46], [-0.28, -0.12], [-0.1, -0.28], [-0.1, -0.44], [0.1, -0.44], [0.1, -0.28], [0.28, -0.12], [0.28, 0.46]]);
      for (const y of [0, 0.15, 0.3]) line(g, '#dff1ff', 0.03, [[-0.25, y], [0.25, y]]);
      break;
    case 'martabak':
      shape(g, '#d9962e', [[-0.48, 0.3], [0.32, 0.38], [0.48, 0.05], [-0.3, -0.04]]);
      shape(g, '#f0c566', [[-0.3, -0.04], [0.48, 0.05], [0.4, -0.2], [-0.24, -0.28]]);
      shape(g, '#3a1a0c', [[-0.44, 0.17], [0.38, 0.26], [0.42, 0.17], [-0.38, 0.08]]);
      break;
    case 'tahutempe':
      shape(g, '#f7f0d4', [[-0.46, 0.06], [-0.04, 0.12], [-0.04, 0.42], [-0.46, 0.34]]);
      shape(g, '#fffbe8', [[-0.46, 0.06], [-0.18, -0.12], [0.24, -0.06], [-0.04, 0.12]]);
      shape(g, '#c79b56', [[0.02, 0], [0.48, -0.1], [0.48, 0.22], [0.02, 0.34]]);
      for (const [x, y] of [[0.12, 0.1], [0.27, 0.07], [0.4, 0.03], [0.2, 0.2], [0.35, 0.15]]) oval(g, '#e8cf94', x, y, 0.05, 0.035);
      break;
    case 'jamu': bottle(-0.3, '#e0a51c'); bottle(0, '#8a4a1a'); bottle(0.3, '#5d8a2c'); break;
    case 'cendol': glass('#d9c39a'); for (const [x, y] of [[-0.08, 0.1], [0.06, 0.2], [-0.04, 0.3], [0.08, 0.02]]) line(g, '#3f9b3a', 0.06, [[x - 0.05, y], [x + 0.05, y + 0.03]]); break;
    case 'eskelapa':
      oval(g, '#5f9e2f', 0, 0.08, 0.42, 0.4);
      oval(g, '#f4f2e2', 0, -0.2, 0.26, 0.1);
      oval(g, '#cfd9c8', 0, -0.2, 0.18, 0.06);
      line(g, '#e2323f', 0.05, [[0.03, -0.18], [0.22, -0.52]]);
      break;
    case 'telurgulung': skewer((t) => oval(g, t % 2 ? '#f3c63c' : '#e8ae2a', -0.24 + t * 0.16, 0.21 - t * 0.146, 0.16, 0.12, -0.75)); line(g, '#c4161c', 0.04, [[-0.28, 0.14], [-0.1, 0.1], [0.04, -0.08], [0.22, -0.12], [0.3, -0.28]]); break;
    case 'pempek':
      bowl('#3a1c0c', () => { balls(['#e0bd88', '#cfa46a'], 0.15, [[-0.22, -0.08], [0.06, -0.12], [0.28, -0.06]]); for (const x of [-0.1, 0.17]) oval(g, '#8ec25a', x, 0, 0.07, 0.04); });
      break;
    case 'mainan':
      balls(['#ff4f9a', '#ffd23c', '#29a8e0'], 0.2, [[-0.24, -0.2], [0.24, -0.2], [0, -0.3]]);
      for (const x of [-0.24, 0, 0.24]) line(g, '#ffffff', 0.02, [[x, -0.06], [0, 0.48]]);
      break;
    case 'ikan':
      shape(g, '#6d8ea6', [[0.26, 0], [0.5, -0.24], [0.44, 0], [0.5, 0.24]]);
      oval(g, '#8fb0c6', -0.08, 0, 0.4, 0.22);
      oval(g, '#ffffff', -0.32, -0.05, 0.05, 0.05); oval(g, '#101010', -0.32, -0.05, 0.02, 0.02);
      for (const x of [-0.12, 0.02, 0.16]) line(g, '#57788f', 0.025, [[x, -0.11], [x + 0.05, 0], [x, 0.11]]);
      break;
    case 'jagung':
      oval(g, '#f4c22b', 0, -0.06, 0.17, 0.44);
      for (let y = -0.36; y < 0.28; y += 0.1) for (const x of [-0.08, 0, 0.08]) oval(g, '#ffdf6b', x, y, 0.035, 0.04);
      shape(g, '#5a9a2f', [[0, 0.5], [-0.34, -0.1], [-0.1, 0.12]]); shape(g, '#6fb03c', [[0, 0.5], [0.34, -0.1], [0.1, 0.12]]);
      break;
    case 'kerupuk':
      for (const [x, y, r] of [[-0.18, 0.1, 0.3], [0.2, -0.08, 0.28]]) {
        oval(g, '#f8ecd0', x, y, r, r);
        for (let a = 0; a < 6; a += 1.05) line(g, '#dcb77c', 0.035, [[x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3], [x + Math.cos(a + 0.5) * r * 0.72, y + Math.sin(a + 0.5) * r * 0.72]]);
      }
      break;
    case 'sol':
      shape(g, '#7a4a24', [[-0.46, 0.2], [-0.46, -0.24], [-0.14, -0.26], [0.02, -0.02], [0.4, 0.06], [0.48, 0.2]]);
      shape(g, '#1d120a', [[-0.48, 0.2], [0.5, 0.2], [0.5, 0.29], [-0.48, 0.29]]);
      for (const x of [-0.14, -0.06, 0.02]) line(g, '#f2e7c4', 0.03, [[x, -0.16 + (x + 0.14)], [x + 0.1, -0.2 + (x + 0.14)]]);
      break;
    case 'sayur':
      for (const [x, r] of [[-0.24, -0.5], [0, 0], [0.24, 0.5]]) { line(g, '#d8e8b0', 0.05, [[0, 0.44], [x, 0]]); oval(g, '#3f9b3a', x * 1.2, -0.18, 0.15, 0.28, r); }
      shape(g, '#f28c1b', [[0.18, 0.1], [0.42, 0.16], [0.14, 0.5]]);
      oval(g, '#d9342b', -0.28, 0.32, 0.14, 0.13);
      break;
  }
}

/** Frame, ornaments and wear shared by all panels. */
function panel(g: Ctx, t: VendorType, w: number, paint: () => void): void {
  const trim = `#${t.trim.toString(16).padStart(6, '0')}`;
  g.fillStyle = t.signColor;
  g.fillRect(0, 0, w, H);
  // The painter's shading: lighter in the middle, darker at the rim.
  const glow = g.createRadialGradient(w / 2, H * 0.45, 10, w / 2, H * 0.45, w * 0.55);
  glow.addColorStop(0, 'rgba(255,255,255,0.2)');
  glow.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, H);
  // Rows of batik diamonds along top and bottom.
  for (const y of [13, H - 13]) {
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(0, y - 9, w, 18);
    for (let x = 14; x < w; x += 22) {
      for (const [r, c] of [[8, t.signInk], [4, t.signColor]] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x - r, y); g.lineTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r);
        g.fill();
      }
    }
  }
  g.strokeStyle = trim;
  g.lineWidth = 5;
  g.strokeRect(2.5, 2.5, w - 5, H - 5);
  g.strokeStyle = t.signInk;
  g.lineWidth = 2;
  g.strokeRect(9, 26, w - 18, H - 52);
  // Curls in the corners.
  for (const [x, y, sx, sy] of [[12, 29, 1, 1], [w - 12, 29, -1, 1], [12, H - 29, 1, -1], [w - 12, H - 29, -1, -1]]) {
    g.beginPath();
    g.arc(x + 12 * sx, y + 3 * sy, 8, 0, 5);
    g.arc(x + 3 * sx, y + 13 * sy, 6, 0, 5);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  paint();
  // Years on the street: scratches, flakes, rain streaks, mud at the foot.
  for (let k = 0; k < w / 9; k++) {
    const x = Math.random() * w, y = Math.random() * H;
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,250,235' : '40,25,15'},${0.08 + Math.random() * 0.2})`;
    g.lineWidth = 0.6 + Math.random();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 36, y + (Math.random() - 0.5) * 8);
    g.stroke();
  }
  for (let k = 0; k < w / 26; k++) {
    const e = Math.random() < 0.6;
    const x = Math.random() * w, y = e ? (Math.random() < 0.5 ? Math.random() * 10 : H - Math.random() * 10) : Math.random() * H, r = 1 + Math.random() * (e ? 5 : 2.5);
    g.fillStyle = Math.random() < 0.6 ? '#7a5534' : '#cfc3ae';
    g.beginPath();
    for (let a = 0; a < 6; a++) g.lineTo(x + Math.cos(a) * r * (0.6 + Math.random()), y + Math.sin(a) * r * (0.5 + Math.random() * 0.6));
    g.fill();
  }
  for (let k = 0; k < w / 40; k++) {
    const x = Math.random() * w, s = g.createLinearGradient(0, 0, 0, H);
    s.addColorStop(0, 'rgba(45,30,18,0.22)');
    s.addColorStop(0.3 + Math.random() * 0.7, 'rgba(45,30,18,0)');
    g.fillStyle = s;
    g.fillRect(x, 0, 2 + Math.random() * 7, H);
  }
  const mud = g.createLinearGradient(0, H * 0.7, 0, H);
  mud.addColorStop(0, 'rgba(95,75,52,0)');
  mud.addColorStop(1, 'rgba(95,75,52,0.42)');
  g.fillStyle = mud;
  g.fillRect(0, 0, w, H);
}

const cellOf = (i: number): [number, number] => [(i % COLS) * (SIDE + FRONT), Math.floor(i / COLS) * H];

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** The painted panels of every trade in one picture. */
export function panelAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = (SIDE + FRONT) * COLS;
  c.height = H * ROWS;
  const g = c.getContext('2d')!;
  const names = ['Mas Joko', 'Pak Darto', 'Cak Mat', 'Bang Udin', 'Mas Ipul', 'Pak Kumis', 'Kang Asep', 'Mas Bejo'];
  const boasts = ['Rasa Mantap', 'Asli Enak', 'Spesial', 'Langganan', 'Murah Meriah', 'Halal'];
  const BOLD = 'italic 900 {}px "Arial Black", Arial, sans-serif';
  const draw = (x: number, y: number, size: number, id: string) => {
    g.save();
    g.translate(x, y);
    // A pale disc behind it, so the picture stands out on any colour.
    g.fillStyle = 'rgba(255,248,225,0.9)';
    g.beginPath();
    g.arc(0, 0, size * 0.64, 0, 7);
    g.fill();
    g.scale(size, size);
    g.lineWidth = 0.03;
    g.lineJoin = 'round';
    g.strokeStyle = '#2a1a10';
    picture(g, id);
    g.restore();
  };
  const name = (t: VendorType, x: number, y: number, size: number, max: number) => {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    text(g, t.sign, x + 3, y + 4, size, max, BOLD);
    g.fillStyle = t.signInk;
    text(g, t.sign, x, y, size, max, BOLD);
  };
  VENDOR_TYPES.forEach((t, i) => {
    if (!t.sign) return;
    const [x, y] = cellOf(i);
    for (const [at, w, paint] of [
      [x, SIDE, () => {
        draw(74, H / 2, 80, t.id);
        draw(SIDE - 74, H / 2, 80, t.id);
        name(t, SIDE / 2, 70, 62, SIDE - 270);
        g.fillStyle = t.signInk;
        text(g, `${boasts[i % boasts.length]} • ${names[(i * 3) % names.length]}`, SIDE / 2, 113, 21, SIDE - 270, 'bold {}px Arial, sans-serif');
      }],
      [x + SIDE, FRONT, () => {
        draw(66, H / 2, 78, t.id);
        name(t, 214, 66, 38, 176);
        g.fillStyle = t.signInk;
        text(g, t.menu ? `Rp ${t.menu.price.toLocaleString('id-ID')}` : names[(i * 3) % names.length], 214, 106, 26, 170, 'bold {}px Arial, sans-serif');
      }],
    ] as Array<[number, number, () => void]>) {
      g.save();
      g.translate(at, y);
      g.beginPath();
      g.rect(0, 0, w, H);
      g.clip();
      panel(g, t, w, paint);
      g.restore();
    }
  });
  const [x, y] = cellOf(VENDOR_TYPES.length);
  g.fillStyle = '#b8191f';
  g.fillRect(x, y, SIDE, H);
  g.strokeStyle = g.fillStyle = '#ffffff';
  g.lineWidth = 10;
  g.strokeRect(x + 10, y + 10, SIDE - 20, H - 20);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 104px "Arial Black", Arial, sans-serif';
  g.fillText('TUTUP', x + SIDE / 2, y + H * 0.53);
  return texture(c);
}

/** Corners (as for `MeshBatch.quad`) of a trade's side or front panel. */
export function panelUV(t: VendorType | 'tutup', front = false): number[] {
  const [x, y] = cellOf(t === 'tutup' ? VENDOR_TYPES.length : VENDOR_TYPES.indexOf(t));
  const w = (SIDE + FRONT) * COLS, h = H * ROWS;
  const u0 = (x + (front ? SIDE : 0) + 1) / w, u1 = (x + (front ? SIDE + FRONT : SIDE) - 1) / w;
  const v0 = 1 - (y + H - 1) / h, v1 = 1 - (y + 1) / h;
  return [u0, v0, u1, v0, u1, v1, u0, v1];
}

/** Lettering for the glass cases, on clear film. */
export function glassAtlas(): THREE.CanvasTexture {
  const ids = Object.keys(GLASS);
  const c = document.createElement('canvas');
  c.width = GLASS_W;
  c.height = GLASS_H * ids.length;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  ids.forEach((id, i) => {
    const inks = ['#d3161c', '#0f4fa8', '#18753a'];
    g.fillStyle = inks[i % inks.length];
    g.strokeStyle = '#fffdf2';
    g.lineWidth = 7;
    let size = 40;
    do g.font = `900 ${size}px "Arial Narrow", Arial, sans-serif`;
    while (g.measureText(GLASS[id]).width > GLASS_W - 24 && --size > 12);
    g.strokeText(GLASS[id], GLASS_W / 2, GLASS_H * (i + 0.5));
    g.fillText(GLASS[id], GLASS_W / 2, GLASS_H * (i + 0.5));
  });
  return texture(c);
}
export function glassUV(id: string): number[] | null {
  const ids = Object.keys(GLASS), i = ids.indexOf(id);
  if (i < 0) return null;
  const v1 = 1 - i / ids.length, v0 = v1 - 1 / ids.length;
  return [0, v0, 1, v0, 1, v1, 0, v1];
}
